from database import get_connection

def create_post(
    user_id,
    title,
    description,
    resource_type,
    resource_url
):
    conn = get_connection()
    cur = conn.cursor()

    cur.execute(
        """
        INSERT INTO community_posts
        (user_id, title, description, resource_type, resource_url)
        VALUES (%s, %s, %s, %s, %s)
        RETURNING id, user_id, title, description,
                  resource_type, resource_url, created_at;
        """,
        (
            user_id,
            title,
            description,
            resource_type,
            resource_url
        )
    )

    post = cur.fetchone()

    conn.commit()
    cur.close()
    conn.close()

    return post


def get_posts(user_id, keyword=None):
    """All posts with their counts, in a single query."""
    where, params = "", [user_id, user_id]

    if keyword:
        where = """WHERE cp.title ILIKE %s
           OR cp.description ILIKE %s
           OR cp.resource_type ILIKE %s"""
        params += [f"%{keyword}%"] * 3

    conn = get_connection()
    cur = conn.cursor()

    cur.execute(
        f"""
        SELECT cp.id, cp.user_id, u.username, cp.title, cp.description,
               cp.resource_type, cp.resource_url, cp.created_at,
               (SELECT COUNT(*) FROM post_likes l WHERE l.post_id = cp.id),
               (SELECT COUNT(*) FROM comments c WHERE c.post_id = cp.id),
               (SELECT COALESCE(ROUND(AVG(r.rating), 1), 0)::float
                  FROM post_ratings r WHERE r.post_id = cp.id),
               (SELECT COUNT(*) FROM post_ratings r WHERE r.post_id = cp.id),
               (SELECT r.rating FROM post_ratings r
                  WHERE r.post_id = cp.id AND r.user_id = %s),
               EXISTS (SELECT 1 FROM post_likes l
                         WHERE l.post_id = cp.id AND l.user_id = %s)
        FROM community_posts cp
        JOIN users u ON cp.user_id = u.id
        {where}
        ORDER BY cp.created_at DESC;
        """,
        params
    )

    keys = ("id", "user_id", "username", "title", "description",
            "resource_type", "resource_url", "created_at", "likes",
            "comment_count", "average_rating", "rating_count",
            "your_rating", "liked")
    posts = [dict(zip(keys, row)) for row in cur.fetchall()]

    cur.close()
    conn.close()

    return posts


def delete_post(post_id, user_id):
    conn = get_connection()
    cur = conn.cursor()

    cur.execute(
        """
        DELETE FROM community_posts
        WHERE id = %s AND user_id = %s
        RETURNING id;
        """,
        (post_id, user_id)
    )

    deleted = cur.fetchone()

    conn.commit()
    cur.close()
    conn.close()

    return deleted

def update_post(
    post_id,
    user_id,
    title,
    description,
    resource_type,
    resource_url
):
    conn = get_connection()
    cur = conn.cursor()

    cur.execute(
        """
        UPDATE community_posts
        SET title = %s,
            description = %s,
            resource_type = %s,
            resource_url = %s
        WHERE id = %s AND user_id = %s
        RETURNING id, user_id, title, description,
                  resource_type, resource_url, created_at;
        """,
        (
            title,
            description,
            resource_type,
            resource_url,
            post_id,
            user_id
        )
    )

    post = cur.fetchone()

    conn.commit()
    cur.close()
    conn.close()

    return post

def get_post_by_id(post_id):
    conn = get_connection()
    cur = conn.cursor()

    cur.execute(
        """
        SELECT id, title, resource_type, resource_url
        FROM community_posts
        WHERE id = %s;
        """,
        (post_id,)
    )

    post = cur.fetchone()

    cur.close()
    conn.close()

    return post
