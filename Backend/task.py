from contextlib import closing
from datetime import date
from psycopg2.extras import RealDictCursor
from database import get_connection


class TaskService:
    OWN_SUBJECT = "(SELECT id FROM subjects WHERE id = %s AND user_id = %s)"

    def _run(self, query, params=None, fetch=True):
        conn = get_connection()

        try:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(query, params or ())

                if fetch:
                    result = cur.fetchall()
                else:
                    result = cur.rowcount

                conn.commit()
                return result

        except Exception:
            conn.rollback()
            raise

        finally:
            conn.close()
    def _score(self, task):
        days = (task["due_date"] - date.today()).days
        deadline = 5 if days <= 0 else 3 if days <= 3 else 1 if days <= 7 else 0
        priority = {"high": 3, "medium": 2, "low": 1}[task["priority"]]
        age = (date.today() - task["created_at"].date()).days
        waiting = 1 if task["status"] == "pending" and age > 7 else 0
        return deadline + priority + waiting

    def list(self, user_id):
        tasks = self._run("SELECT * FROM tasks WHERE user_id = %s;", (user_id,))
        for t in tasks:
            t["score"] = 0 if t["status"] == "completed" else self._score(t)
        return sorted(tasks, key=lambda t: (-t["score"], t["due_date"]))

    def create(self, user_id, d):
        return self._run(
            "INSERT INTO tasks (user_id, subject_id, title, due_date, priority, status) "
            f"VALUES (%s, {self.OWN_SUBJECT}, %s, %s, %s, %s) RETURNING *;",
            (user_id, d.subject_id, user_id, d.title, d.due_date, d.priority, d.status),
        )[0]

    def update(self, user_id, task_id, d):
        rows = self._run(
            f"UPDATE tasks SET subject_id = {self.OWN_SUBJECT}, title = %s, due_date = %s, "
            "priority = %s, status = %s WHERE id = %s AND user_id = %s RETURNING *;",
            (d.subject_id, user_id, d.title, d.due_date, d.priority, d.status, task_id, user_id),
        )
        return rows[0] if rows else None

    def delete(self, user_id, task_id):
        return bool(self._run(
            "DELETE FROM tasks WHERE id = %s AND user_id = %s RETURNING id;",
            (task_id, user_id),
        ))