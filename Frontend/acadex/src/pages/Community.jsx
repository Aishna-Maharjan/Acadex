import { readCache, writeCache } from "../utils/cache";
import Skeleton from "../components/common/Skeleton";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./Community.css";
import Navbar from "../components/layout/Navbar";
import like from "../assets/like.png";
import unlike from "../assets/unlike.png";
import pdf from "../assets/pdf.png";
import doc from "../assets/doc.png";
import notes from "../assets/notes.png";
import video from "../assets/video.png";
import link from "../assets/link.png";
import empty from "../assets/empty.png";
import cmt from "../assets/cmt.png";
import search from "../assets/search.png";
import StarRating from "../components/common/StarRating";
import ReportModal from "../components/resources/ReportModal";
import { getAvatarColor } from "../utils/notifications";
import { getTypeColor } from "../utils/resourceType";
import { downloadPostFile, isDownloadable } from "../utils/download";
import { apiFetch, API_URL } from "../utils/api";


export default function Community() {
  const navigate = useNavigate();

  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [likedPosts, setLikedPosts] = useState([]);
  const [likeCounts, setLikeCounts] = useState({});
  const [commentCounts, setCommentCounts] = useState({});
  const [ratings, setRatings] = useState({});
  const [myRatings, setMyRatings] = useState({});
  const [searchQuery, setSearchQuery] = useState("");
  const [tab, setTab] = useState("foryou");
  const [type, setType] = useState("All");
  const [visible, setVisible] = useState(12);
  const [matchIds, setMatchIds] = useState(null); // null = not searching
  const [ranking, setRanking] = useState([]);
  const [reportTargetId, setReportTargetId] = useState(null);
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportError, setReportError] = useState("");
  const [reportedPosts, setReportedPosts] = useState([]);

  const userId = Number(localStorage.getItem("userId"));

  useEffect(() => {
    fetchPosts();
  }, []);

  function loadPostCounts(fetchedPosts) {
    const byId = (pick) =>
      Object.fromEntries(fetchedPosts.map((post) => [post.id, pick(post)]));

    setLikeCounts(byId((p) => p.likes));
    setCommentCounts(byId((p) => p.comment_count));
    setRatings(byId((p) => ({ average: p.average_rating, count: p.rating_count })));
    setMyRatings(byId((p) => p.your_rating || 0));
    setLikedPosts(fetchedPosts.filter((p) => p.liked).map((p) => p.id));
  }

  async function loadRanking() {
    try {
      const response = await apiFetch(`${API_URL}/community/recommended`);

      if (response.ok) {
        const data = await response.json();
        setRanking(data.ranking || []);
        writeCache("ranking", data.ranking || []);
      }
    } catch (error) {
      console.error("Recommendation error:", error);
    }
  }

  async function fetchPosts() {
    setError("");

    // Show the last loaded posts right away, then refresh them.
    const cached = readCache("posts");
    if (cached) {
      setPosts(cached);
      loadPostCounts(cached);
      setRanking(readCache("ranking") || []);
      setLoading(false);
    }

    try {
      const response = await apiFetch(`${API_URL}/community`);

      if (!response.ok) {
        throw new Error("Failed to fetch community posts");
      }

      const data = await response.json();
      const fetchedPosts = data.posts || [];

      setPosts(fetchedPosts);
      loadPostCounts(fetchedPosts);
      writeCache("posts", fetchedPosts);
      loadRanking(); // not awaited: posts show while this is calculated
    } catch (error) {
      console.error("Community fetch error:", error);
      setError(error.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const keyword = searchQuery.trim();
    setVisible(12);
    if (!keyword) {
      setMatchIds(null);
      return;
    }

    let outdated = false;
    const timer = setTimeout(async () => {
      try {
        const response = await apiFetch(
          `${API_URL}/community/search?keyword=${encodeURIComponent(keyword)}`,
        );
        if (!response.ok) throw new Error("Search failed");
        const data = await response.json();
        if (!outdated) setMatchIds(new Set(data.posts.map((p) => p.id)));
      } catch (error) {
        console.error("Search error:", error);
      }
    }, 300);

    return () => {
      outdated = true;
      clearTimeout(timer);
    };
  }, [searchQuery]);


  async function handleLike(postId) {
    try {
      if (likedPosts.includes(postId)) {
        const response = await apiFetch(
          `${API_URL}/community/${postId}/like?user_id=${userId}`,
          {
            method: "DELETE",
          },
        );

        if (!response.ok) {
          throw new Error("Failed to unlike resource");
        }

        setLikedPosts((prev) => prev.filter((id) => id !== postId));

        setLikeCounts((prev) => ({
          ...prev,
          [postId]: Math.max((prev[postId] || 1) - 1, 0),
        }));
      } else {
        const response = await apiFetch(`${API_URL}/community/${postId}/like`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            user_id: userId,
          }),
        });

        if (!response.ok) {
          throw new Error("Failed to like resource");
        }

        setLikedPosts((prev) => [...prev, postId]);

        setLikeCounts((prev) => ({
          ...prev,
          [postId]: (prev[postId] || 0) + 1,
        }));
      }
    } catch (error) {
      console.error("Like error:", error);
    }
  }

  async function handleRate(postId, value) {
    if (!userId) {
      alert("Please log in to rate resources.");
      return;
    }

    const previousMyRating = myRatings[postId] || 0;
    const previousSummary = ratings[postId] || { average: 0, count: 0 };

    setMyRatings((prev) => ({ ...prev, [postId]: value }));

    try {
      const response = await apiFetch(`${API_URL}/community/${postId}/rating`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          user_id: userId,
          rating: value,
        }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.detail || "Failed to submit rating");
      }

      const data = await response.json();

      setRatings((prev) => ({
        ...prev,
        [postId]: {
          average: data.average_rating,
          count: data.rating_count,
        },
      }));
    } catch (error) {
      console.error("Rating error:", error);
      setMyRatings((prev) => ({ ...prev, [postId]: previousMyRating }));
      setRatings((prev) => ({ ...prev, [postId]: previousSummary }));
      alert(error.message);
    }
  }

  async function handleDeletePost(postId) {
    const confirmed = window.confirm("Delete this resource from Community?");

    if (!confirmed) return;

    try {
      const response = await apiFetch(
        `${API_URL}/community/${postId}?user_id=${userId}`,
        {
          method: "DELETE",
        },
      );

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.detail || "Failed to delete resource");
      }

      setPosts((prev) => prev.filter((post) => post.id !== postId));
      setLikeCounts((prev) => {
        const updated = { ...prev };
        delete updated[postId];
        return updated;
      });

      setCommentCounts((prev) => {
        const updated = { ...prev };
        delete updated[postId];
        return updated;
      });

      setRatings((prev) => {
        const updated = { ...prev };
        delete updated[postId];
        return updated;
      });

      setMyRatings((prev) => {
        const updated = { ...prev };
        delete updated[postId];
        return updated;
      });

      setLikedPosts((prev) => prev.filter((id) => id !== postId));
    } catch (error) {
      console.error("Delete community post error:", error);
      alert(error.message);
    }
  }

  function openReportModal(postId) {
    if (!userId) {
      alert("Please log in to report a post.");
      return;
    }
    setReportError("");
    setReportTargetId(postId);
  }

  async function handleSubmitReport(reason, details) {
    if (!reportTargetId) return;

    setReportSubmitting(true);
    setReportError("");

    try {
      const response = await apiFetch(
        `${API_URL}/community/${reportTargetId}/report`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ user_id: userId, reason, details }),
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.detail || "Failed to submit report");
      }

      setReportedPosts((prev) => [...prev, reportTargetId]);
      setReportTargetId(null);
    } catch (error) {
      console.error("Report error:", error);
      setReportError(error.message);
    } finally {
      setReportSubmitting(false);
    }
  }

  function getResourceIcon(type) {
    switch ((type || "").toUpperCase()) {
      case "PDF":
        return pdf;
      case "DOC":
        return doc;
      case "VIDEO":
        return video;
      case "NOTES":
        return notes;
      case "LINK":
        return link;
      default:
        return notes;
    }
  }

  function getSortedPosts(list) {
    return [...list].sort((a, b) => {
      const dateA = new Date(a.created_at || a.createdAt || 0);
      const dateB = new Date(b.created_at || b.createdAt || 0);

      return dateB - dateA;
    });
  }

  const sortedPosts = useMemo(() => getSortedPosts(posts), [posts]);

  const types = ["All", ...new Set(posts.map((p) => p.resource_type).filter(Boolean))];

  const tabPosts = useMemo(() => {
    if (tab === "popular") {
      return [...sortedPosts].sort(
        (a, b) => (likeCounts[b.id] || 0) - (likeCounts[a.id] || 0),
      );
    }
    if (tab === "foryou") {
      // Ranked posts first; unranked ones (like your own) stay newest first.
      const position = new Map(ranking.map((id, index) => [id, index]));
      const rank = (p) => position.get(p.id) ?? ranking.length;
      return [...sortedPosts].sort((a, b) => rank(a) - rank(b));
    }
    return sortedPosts;
  }, [tab, sortedPosts, ranking, likeCounts]);

  const filteredPosts = tabPosts.filter(
    (p) =>
      (type === "All" || p.resource_type === type) &&
      (!matchIds || matchIds.has(p.id)),
  );

  function renderCard(post) {
    const typeColor = getTypeColor(post.resource_type);
    const authorInitial = (post.username || "S").charAt(0).toUpperCase();

    return (
      <article className="community-resource-card" key={post.id}>
        <div className="resource-card-top">
          <div className="resource-icon">
            <img
              src={getResourceIcon(post.resource_type)}
              alt={post.resource_type || "Resource"}
            />
          </div>

          <span
            className="resource-type"
            style={{
              background: typeColor.bg,
              color: typeColor.text,
              borderColor: typeColor.border,
            }}
          >
            {post.resource_type || "RESOURCE"}
          </span>
        </div>

        <h3>{post.title}</h3>

        <p className="resource-shared-by">
          <span
            className="resource-shared-by-avatar"
            style={{ background: getAvatarColor(post.username || post.user_id) }}
          >
            {authorInitial}
          </span>
          Shared by <strong>@{post.username || "student"}</strong>
        </p>

        <p className="resource-description">
          {post.description ||
            "A useful academic resource shared with the community."}
        </p>

        <div className="resource-rating-row">
          <StarRating
            value={myRatings[post.id] || ratings[post.id]?.average || 0}
            count={ratings[post.id]?.count || 0}
            size={13}
            onRate={(value) => handleRate(post.id, value)}
          />
        </div>

        <div className="resource-card-footer">
          <div className="resource-stats">
            <button
              type="button"
              onClick={() => handleLike(post.id)}
              className={
                likedPosts.includes(post.id)
                  ? "resource-stat liked"
                  : "resource-stat"
              }
            >
              <img src={likedPosts.includes(post.id) ? like : unlike} alt="" />

              <span>{likeCounts[post.id] || 0}</span>
            </button>

            <span className="resource-stat">
              <span className="comment-symbol"><img src={cmt} alt="comments" /></span>
              {commentCounts[post.id] || 0}
            </span>
          </div>

          <div className="community-card-actions">
            {post.user_id === userId ? (
              <button
                type="button"
                className="delete-community-button"
                onClick={() => handleDeletePost(post.id)}
              >
                Delete
              </button>
            ) : (
              <button
                type="button"
                className="report-community-button"
                onClick={() => openReportModal(post.id)}
                disabled={reportedPosts.includes(post.id)}
              >
                {reportedPosts.includes(post.id) ? "Reported" : "Report"}
              </button>
            )}

            {isDownloadable(post) && (
              <button
                type="button"
                className="view-resource-button"
                onClick={() =>
                  downloadPostFile(post).catch((err) => alert(err.message))
                }
              >
                Download
              </button>
            )}

            <button
              type="button"
              className="view-resource-button"
              onClick={() => navigate(`/community/resource/${post.id}`)}
            >
              View Resource
            </button>
          </div>
        </div>
      </article>
    );
  }

  if (loading) {
    return (
      <div className="community-page">
        <Navbar />
        <Skeleton />
      </div>
    );
  }

  if (error) {
    return (
      <div className="community-page">
        <Navbar />

        <div className="community-error">
          <h2>Unable to load Community</h2>
          <p>{error}</p>

          <button onClick={fetchPosts}>Try Again</button>
        </div>
      </div>
    );
  }

  return (
    <div className="community-page">
      <Navbar />

      <main className="community-main">
        <section className="community-header">
          <h1>Learn together.</h1>

          <p>
            Discover useful academic resources shared by students across Acadex.
          </p>
        </section>

        <section className="community-search-section">
          <div className="community-search">
            <span><img src={search} alt="Search" /></span>

            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, description or type..."
            />
          </div>
        </section>

        <section className="community-section">
          <div className="community-tabs">
            {[["foryou", "For you"], ["popular", "Popular"], ["recent", "Recent"]].map(
              ([id, label]) => (
                <button
                  type="button"
                  key={id}
                  className={tab === id ? "active" : ""}
                  onClick={() => { setTab(id); setVisible(12); }}
                >
                  {label}
                </button>
              ),
            )}
          </div>

          <div className="community-filters">
            {types.map((t) => (
              <button
                type="button"
                key={t}
                className={type === t ? "active" : ""}
                onClick={() => { setType(t); setVisible(12); }}
              >
                {t}
              </button>
            ))}
          </div>

          {filteredPosts.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="resource-grid">
              {filteredPosts.slice(0, visible).map(renderCard)}
            </div>
          )}

          {filteredPosts.length > visible && (
            <div className="show-more-container">
              <button
                type="button"
                className="show-more-button"
                onClick={() => setVisible((v) => v + 12)}
              >
                Load more
              </button>
            </div>
          )}
        </section>
      </main>

      <ReportModal
        open={reportTargetId !== null}
        onClose={() => setReportTargetId(null)}
        onSubmit={handleSubmitReport}
        submitting={reportSubmitting}
        error={reportError}
      />
    </div>
  );
}

function EmptyState() {
  return (
    <div className="community-empty">
      <div className="empty-icon">
        <img src={empty} alt="No resources" />
      </div>

      <h3>No resources found</h3>

      <p>Try a different search or check back later for new resources.</p>
    </div>
  );
}
