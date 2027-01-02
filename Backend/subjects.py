from database import get_connection

def create_subject(user_id, name, description):
    conn = get_connection()
    cur = conn.cursor()

    cur.execute(
        """
        INSERT INTO subjects (user_id, name, description)
        VALUES (%s, %s, %s)
        RETURNING id, user_id, name, description, created_at;
        """,
        (user_id, name, description)
    )

    subject = cur.fetchone()

    conn.commit()
    cur.close()
    conn.close()

    return subject


def get_subjects(user_id):
    conn = get_connection()
    cur = conn.cursor()

    cur.execute(
        """
        SELECT id, user_id, name, description, created_at
        FROM subjects
        WHERE user_id = %s
        ORDER BY created_at DESC;
        """,
        (user_id,)
    )

    subjects = cur.fetchall()

    cur.close()
    conn.close()

    return subjects


def delete_subject(subject_id, user_id):
    conn = get_connection()
    cur = conn.cursor()

    cur.execute(
        """
        DELETE FROM subjects
        WHERE id = %s AND user_id = %s
        RETURNING id;
        """,
        (subject_id, user_id)
    )

    deleted = cur.fetchone()

    conn.commit()
    cur.close()
    conn.close()

    return deleted

def update_subject(subject_id, user_id, name, description):
    conn = get_connection()
    cur = conn.cursor()

    cur.execute(
        """
        UPDATE subjects
        SET name = %s,
            description = %s
        WHERE id = %s AND user_id = %s
        RETURNING id, user_id, name, description, created_at;
        """,
        (name, description, subject_id, user_id)
    )

    subject = cur.fetchone()

    conn.commit()
    cur.close()
    conn.close()

    return subject


def get_subject_owner(subject_id):
    conn = get_connection()
    cur = conn.cursor()

    cur.execute("SELECT user_id FROM subjects WHERE id = %s;", (subject_id,))
    row = cur.fetchone()

    cur.close()
    conn.close()

    return row[0] if row else None

def get_subject_progress(user_id):
    conn = get_connection()
    cur = conn.cursor()

    cur.execute(
        """
        SELECT
            s.id,
            COUNT(t.id) AS total_tasks,
            COUNT(t.id) FILTER (
                WHERE t.status = 'completed'
            ) AS completed_tasks,
            COUNT(t.id) FILTER (
                WHERE t.status = 'pending'
            ) AS pending_tasks
        FROM subjects s
        LEFT JOIN tasks t
            ON t.subject_id = s.id
            AND t.user_id = s.user_id
        WHERE s.user_id = %s
        GROUP BY s.id;
        """,
        (user_id,)
    )

    progress = cur.fetchall()

    cur.close()
    conn.close()

    return progress