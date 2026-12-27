from database import get_connection

def create_resource(subject_id, title, description, resource_type, resource_url):
    conn = get_connection()
    cur = conn.cursor()

    try:
        cur.execute(
            """
            INSERT INTO resources
            (subject_id, title, description, resource_type, resource_url)
            VALUES (%s, %s, %s, %s, %s)
            RETURNING id, subject_id, title, description,
                      resource_type, resource_url, is_favorite, created_at;
            """,
            (
                subject_id,
                title,
                description,
                resource_type,
                resource_url
            )
        )

        resource = cur.fetchone()

        conn.commit()

        return resource

    except Exception as e:
        conn.rollback()
        print("CREATE RESOURCE ERROR:", e)
        raise

    finally:
        cur.close()
        conn.close()
def get_resources(subject_id):

    conn = get_connection()
    cur = conn.cursor()

    cur.execute(
        """
        SELECT id, subject_id, title, description,
               resource_type, resource_url, is_favorite, created_at
        FROM resources
        WHERE subject_id = %s
        ORDER BY created_at DESC;
        """,
        (subject_id,)
    )

    resources = cur.fetchall()

    cur.close()
    conn.close()

    return resources


def get_resources_by_user(user_id):
    """All of a user's resources in one query, grouped by subject id."""
    conn = get_connection()
    cur = conn.cursor()

    cur.execute(
        """
        SELECT r.id, r.subject_id, r.title, r.description,
               r.resource_type, r.resource_url, r.is_favorite, r.created_at
        FROM resources r
        JOIN subjects s ON s.id = r.subject_id
        WHERE s.user_id = %s
        ORDER BY r.created_at DESC;
        """,
        (user_id,)
    )

    keys = ("id", "subject_id", "title", "description", "resource_type",
            "resource_url", "is_favorite", "created_at")
    grouped = {}
    for row in cur.fetchall():
        grouped.setdefault(row[1], []).append(dict(zip(keys, row)))

    cur.close()
    conn.close()

    return grouped


def update_resource(
    resource_id,
    subject_id,
    title,
    description,
    resource_type,
    resource_url
):

    conn = get_connection()
    cur = conn.cursor()

    cur.execute(
        """
        UPDATE resources
        SET title = %s,
            description = %s,
            resource_type = %s,
            resource_url = %s
        WHERE id = %s AND subject_id = %s
        RETURNING id, subject_id, title, description,
                  resource_type, resource_url, is_favorite, created_at;
        """,
        (
            title,
            description,
            resource_type,
            resource_url,
            resource_id,
            subject_id
        )
    )

    resource = cur.fetchone()

    conn.commit()
    cur.close()
    conn.close()

    return resource


def delete_resource(resource_id, subject_id):

    conn = get_connection()
    cur = conn.cursor()

    cur.execute(
        """
        DELETE FROM resources
        WHERE id = %s AND subject_id = %s
        RETURNING id;
        """,
        (resource_id, subject_id)
    )

    deleted = cur.fetchone()

    conn.commit()
    cur.close()
    conn.close()

    return deleted

def toggle_favorite(resource_id, subject_id):

    conn = get_connection()
    cur = conn.cursor()

    cur.execute(
        """
        UPDATE resources
        SET is_favorite = NOT is_favorite
        WHERE id = %s AND subject_id = %s
        RETURNING id, subject_id, title, is_favorite;
        """,
        (resource_id, subject_id)
    )

    resource = cur.fetchone()

    conn.commit()
    cur.close()
    conn.close()

    return resource

def search_resources(subject_id, keyword):
    conn = get_connection()
    cur = conn.cursor()

    cur.execute(
        """
        SELECT id, subject_id, title, description,
               resource_type, resource_url,
               is_favorite, created_at
        FROM resources
        WHERE subject_id = %s
        AND (
            title ILIKE %s
            OR description ILIKE %s
            OR resource_type ILIKE %s
        )
        ORDER BY created_at DESC;
        """,
        (
            subject_id,
            f"%{keyword}%",
            f"%{keyword}%",
            f"%{keyword}%"
        )
    )

    resources = cur.fetchall()

    cur.close()
    conn.close()

    return resources