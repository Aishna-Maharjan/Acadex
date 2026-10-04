import os
import psycopg2
from dotenv import load_dotenv

load_dotenv()

VALID_ROLES = ("user", "admin")


class UserNotFoundError(Exception):
    """Raised when the target user_id doesn't exist."""


class InvalidRoleError(Exception):
    """Raised when a role isn't one of VALID_ROLES."""


class CannotDemoteSelfError(Exception):
    """Raised when an admin tries to remove their own admin access."""


class CannotDeleteSelfError(Exception):
    """Raised when an admin tries to delete their own account."""


def get_connection():
    return psycopg2.connect(
        host=os.getenv("DB_HOST"),
        port=os.getenv("DB_PORT"),
        dbname=os.getenv("DB_NAME"),
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD")
    )

def get_all_users():
    conn = get_connection()
    cur = conn.cursor()
    cur.execute(
        """
        SELECT id, name, username, email, role, created_at
        FROM users
        ORDER BY created_at DESC;
        """
    )
    users = cur.fetchall()
    cur.close()
    conn.close()
    return users


def update_user_role(user_id, role, acting_admin_id):
    if role not in VALID_ROLES:
        raise InvalidRoleError(f"Role must be one of {VALID_ROLES}.")

    if user_id == acting_admin_id and role != "admin":
        raise CannotDemoteSelfError("You can't remove your own admin access.")

    conn = get_connection()
    cur = conn.cursor()

    cur.execute(
        """
        UPDATE users
        SET role = %s
        WHERE id = %s
        RETURNING id, name, username, email, role, created_at;
        """,
        (role, user_id),
    )

    user = cur.fetchone()

    if user is None:
        conn.rollback()
        cur.close()
        conn.close()
        raise UserNotFoundError(f"User {user_id} does not exist.")

    conn.commit()
    cur.close()
    conn.close()

    return user


def admin_delete_user(user_id, acting_admin_id):
    if user_id == acting_admin_id:
        raise CannotDeleteSelfError("You can't delete your own account.")

    conn = get_connection()
    cur = conn.cursor()

    cur.execute(
        "DELETE FROM users WHERE id = %s RETURNING id;",
        (user_id,),
    )

    deleted = cur.fetchone()

    conn.commit()
    cur.close()
    conn.close()

    return deleted


def admin_delete_post(post_id):
    conn = get_connection()
    cur = conn.cursor()
    cur.execute(
        """
        DELETE FROM community_posts
        WHERE id = %s
        RETURNING id;
        """,
        (post_id,)
    )
    deleted = cur.fetchone()
    conn.commit()
    cur.close()
    conn.close()
    return deleted


def get_all_posts_admin():
    """All community posts with like/comment counts, for the admin posts table."""
    conn = get_connection()
    cur = conn.cursor()
    cur.execute(
        """
        SELECT cp.id,
               cp.user_id,
               u.username,
               cp.title,
               cp.resource_type,
               cp.created_at,
               COALESCE(likes.like_count, 0) AS like_count,
               COALESCE(comments.comment_count, 0) AS comment_count
        FROM community_posts cp
        JOIN users u ON cp.user_id = u.id
        LEFT JOIN (
            SELECT post_id, COUNT(*) AS like_count
            FROM post_likes
            GROUP BY post_id
        ) likes ON likes.post_id = cp.id
        LEFT JOIN (
            SELECT post_id, COUNT(*) AS comment_count
            FROM comments
            GROUP BY post_id
        ) comments ON comments.post_id = cp.id
        ORDER BY cp.created_at DESC;
        """
    )
    posts = cur.fetchall()
    cur.close()
    conn.close()
    return posts


def get_dashboard_stats():
    conn = get_connection()
    cur = conn.cursor()

    cur.execute("SELECT COUNT(*) FROM users;")
    total_users = cur.fetchone()[0]

    cur.execute("SELECT COUNT(*) FROM subjects;")
    total_subjects = cur.fetchone()[0]

    cur.execute("SELECT COUNT(*) FROM resources;")
    total_resources = cur.fetchone()[0]

    cur.execute("SELECT COUNT(*) FROM community_posts;")
    total_posts = cur.fetchone()[0]

    try:
        cur.execute("SELECT COUNT(*) FROM reports WHERE status = 'pending';")
        pending_reports = cur.fetchone()[0]
    except psycopg2.errors.UndefinedTable:
        conn.rollback()
        pending_reports = 0

    cur.close()
    conn.close()
    return {
        "total_users": total_users,
        "total_subjects": total_subjects,
        "total_resources": total_resources,
        "total_posts": total_posts,
        "pending_reports": pending_reports,
    }
