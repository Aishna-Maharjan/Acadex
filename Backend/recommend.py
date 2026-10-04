import math
import re
from collections import Counter

from community import get_connection

# ---- tuning knobs ---------------------------------------------------------
HALF_LIFE_DAYS = 14        # a post loses half its freshness score every 14 days
RATING_PRIOR_WEIGHT = 3    # how many "average" ratings a new post starts with
PRIOR_MEAN = 3.0

# (relevance, quality, engagement, freshness) - each component is 0..1
WEIGHTS_PERSONAL = (0.45, 0.20, 0.15, 0.20)
WEIGHTS_COLD_START = (0.00, 0.35, 0.30, 0.35)   # user has no interests/likes yet

ALREADY_SEEN_FACTOR = 0.6   # posts the user already liked / rated
REPORT_FACTOR = 0.5         # multiplied once per pending report
SAME_AUTHOR_FACTOR = 0.85   # diversity penalty per already-picked post
SAME_TYPE_FACTOR = 0.90

SIMILARITY_SATURATION = 0.3  # cosine >= 0.3 counts as a fully on-topic post

STOPWORDS = {
    "the", "and", "for", "with", "from", "this", "that", "notes", "note",
    "pdf", "doc", "video", "link", "resource", "about", "your", "are",
}


def _terms(text):
    return [
        t for t in re.findall(r"[a-z0-9]+", (text or "").lower())
        if len(t) >= 3 and t not in STOPWORDS
    ]


def _vector(terms, idf, default_idf, weight=1.0):
    """Sparse TF-IDF vector as {term: weight}; sublinear TF = 1 + ln(count)."""
    return {
        t: (1 + math.log(c)) * idf.get(t, default_idf) * weight
        for t, c in Counter(terms).items()
    }


def _cosine(a, b):
    dot = sum(v * b.get(t, 0.0) for t, v in a.items())
    norm = math.sqrt(sum(v * v for v in a.values())) * math.sqrt(sum(v * v for v in b.values()))
    return dot / norm if norm else 0.0


def _fetch(user_id):
    conn = get_connection()
    cur = conn.cursor()

    cur.execute(
        """
        SELECT cp.id, cp.user_id, cp.title, cp.description, cp.resource_type,
               EXTRACT(EPOCH FROM (NOW() - cp.created_at)) / 86400.0,
               (SELECT COUNT(*) FROM post_likes l WHERE l.post_id = cp.id),
               (SELECT COUNT(*) FROM comments c WHERE c.post_id = cp.id),
               (SELECT COALESCE(SUM(r.rating), 0) FROM post_ratings r WHERE r.post_id = cp.id),
               (SELECT COUNT(*) FROM post_ratings r WHERE r.post_id = cp.id),
               (SELECT COUNT(*) FROM reports rp
                  WHERE rp.post_id = cp.id AND rp.status = 'pending'),
               EXISTS (SELECT 1 FROM post_likes l
                         WHERE l.post_id = cp.id AND l.user_id = %s),
               (SELECT r.rating FROM post_ratings r
                  WHERE r.post_id = cp.id AND r.user_id = %s)
        FROM community_posts cp;
        """,
        (user_id, user_id),
    )
    posts = cur.fetchall()

    cur.execute("SELECT name, description FROM subjects WHERE user_id = %s;", (user_id,))
    subjects = cur.fetchall()

    cur.close()
    conn.close()
    return posts, subjects


def get_recommended_ranking(user_id):
    """Return every community post id, best recommendation first.

    score = w_rel*relevance + w_q*quality + w_e*engagement + w_f*freshness
    where relevance is the TF-IDF cosine similarity between the post and the
    user's interest profile. Then penalised for reports / already-seen and
    re-ranked for diversity.
    """
    rows, subjects = _fetch(user_id)
    if not rows:
        return []

    # ---- TF-IDF over all posts (title counted twice: it's the strongest signal)
    docs = {
        r[0]: _terms(f"{r[2]} {r[2]} {r[3]}") for r in rows
    }
    n_docs = len(docs)
    df = Counter(t for terms in docs.values() for t in set(terms))
    idf = {t: math.log((1 + n_docs) / (1 + d)) + 1 for t, d in df.items()}
    default_idf = math.log(1 + n_docs) + 1
    post_vec = {pid: _vector(terms, idf, default_idf) for pid, terms in docs.items()}

    # ---- user profile vector: subjects + posts the user liked / rated 4+
    profile = Counter()
    liked_types = Counter()
    liked_authors = set()

    for name, description in subjects:
        profile.update(_vector(_terms(name), idf, default_idf, weight=3))
        profile.update(_vector(_terms(description), idf, default_idf, weight=1))

    for (pid, author, _, _, rtype, _, _, _, _, _, _, liked, my_rating) in rows:
        if liked or (my_rating or 0) >= 4:
            profile.update(post_vec[pid])
            liked_types[(rtype or "").upper()] += 1
            liked_authors.add(author)

    similarity = {pid: _cosine(profile, vec) for pid, vec in post_vec.items()}

    personal = bool(profile)
    w_rel, w_q, w_e, w_f = WEIGHTS_PERSONAL if personal else WEIGHTS_COLD_START
    total_liked = sum(liked_types.values()) or 1

    max_engagement = max(
        math.log1p(r[6] + 2 * r[7] + r[9]) for r in rows
    ) or 1.0

    candidates = []
    for (pid, author, title, desc, rtype, age_days, likes, comments,
         rating_sum, rating_count, reports, liked, my_rating) in rows:

        if author == user_id:           # don't recommend your own posts
            continue

        rtype = (rtype or "").upper()

        # quality: Bayesian average so one 5-star vote doesn't beat 40 4.6s
        bayes = (RATING_PRIOR_WEIGHT * PRIOR_MEAN + float(rating_sum)) / (
            RATING_PRIOR_WEIGHT + rating_count
        )
        quality = (bayes - 1) / 4

        engagement = math.log1p(likes + 2 * comments + rating_count) / max_engagement
        freshness = 0.5 ** (max(float(age_days), 0) / HALF_LIFE_DAYS)

        relevance = 0.0
        if personal:
            topic_score = min(1.0, similarity[pid] / SIMILARITY_SATURATION)
            type_score = liked_types[rtype] / total_liked
            author_score = 1.0 if author in liked_authors else 0.0
            relevance = 0.7 * topic_score + 0.2 * type_score + 0.1 * author_score

        score = w_rel * relevance + w_q * quality + w_e * engagement + w_f * freshness
        score *= REPORT_FACTOR ** reports
        if liked or my_rating:
            score *= ALREADY_SEEN_FACTOR

        candidates.append((score, pid, author, rtype))

    # ---- diversity re-rank: greedily pick the best, discounting repeats
    ranked, authors, types = [], Counter(), Counter()
    remaining = candidates
    while remaining:
        best = max(
            remaining,
            key=lambda c: c[0]
            * SAME_AUTHOR_FACTOR ** authors[c[2]]
            * SAME_TYPE_FACTOR ** types[c[3]],
        )
        remaining.remove(best)
        ranked.append(best[1])
        authors[best[2]] += 1
        types[best[3]] += 1

    return ranked
