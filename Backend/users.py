import secrets
from contextlib import closing

import psycopg2
from pwdlib import PasswordHash
from database import get_connection

password_hasher = PasswordHash.recommended()


class UserNotFoundError(Exception):
    """The requested user doesn't exist."""


class UsernameTakenError(Exception):
    """Username already belongs to someone else."""


class EmailTakenError(Exception):
    """Email already belongs to someone else."""


class IncorrectPasswordError(Exception):
    """Wrong current password."""


class UserService:
    FIELDS = ("id", "name", "username", "email", "role")
    COLUMNS = ", ".join(FIELDS)

    def _to_dict(self, row) -> dict:
        return dict(zip(self.FIELDS, row))

    def _duplicate_error(self, exc, email_message):
        constraint = getattr(exc.diag, "constraint_name", "") or ""
        if "username" in constraint:
            return UsernameTakenError("That username is already taken.")
        if "email" in constraint:
            return EmailTakenError(email_message)
        return UsernameTakenError("That username or email is already taken.")

    def _insert(self, cur, name, username, email, password_hash):
        cur.execute(
            "INSERT INTO users (name, username, email, password_hash) "
            f"VALUES (%s, %s, %s, %s) RETURNING {self.COLUMNS};",
            (name, username, email, password_hash),
        )
        return cur.fetchone()

    def create_user(self, name, username, email, password_hash):
        with closing(get_connection()) as conn, conn.cursor() as cur:
            try:
                row = self._insert(cur, name, username, email, password_hash)
            except psycopg2.errors.UniqueViolation as exc:
                conn.rollback()
                raise self._duplicate_error(exc, "That email is already registered.") from exc
            conn.commit()
            return self._to_dict(row)

    def get_user_by_email(self, email):
        with closing(get_connection()) as conn, conn.cursor() as cur:
            cur.execute(f"SELECT {self.COLUMNS} FROM users WHERE email = %s;", (email,))
            row = cur.fetchone()
            return None if row is None else self._to_dict(row)

    def get_or_create_google_user(self, name, email):
        existing = self.get_user_by_email(email)
        if existing is not None:
            return existing

        base = "".join(c for c in email.split("@")[0].lower() if c.isalnum()) or "user"
        unusable_hash = password_hasher.hash(secrets.token_urlsafe(32))

        with closing(get_connection()) as conn, conn.cursor() as cur:
            for suffix in range(51):
                username = f"{base}{suffix or ''}"
                try:
                    row = self._insert(cur, name, username, email, unusable_hash)
                except psycopg2.errors.UniqueViolation as exc:
                    conn.rollback()
                    if "email" in (exc.diag.constraint_name or ""):
                        return self.get_user_by_email(email)
                    continue
                conn.commit()
                return self._to_dict(row)
        raise UsernameTakenError("Could not generate a unique username for this account.")

    def get_user_profile(self, user_id):
        queries = {
            "subjects": "SELECT COUNT(*) FROM subjects WHERE user_id = %s;",
            "resources": "SELECT COUNT(*) FROM resources r JOIN subjects s "
                         "ON r.subject_id = s.id WHERE s.user_id = %s;",
            "community_posts": "SELECT COUNT(*) FROM community_posts WHERE user_id = %s;",
            "likes_received": "SELECT COUNT(*) FROM post_likes pl JOIN community_posts cp "
                              "ON pl.post_id = cp.id WHERE cp.user_id = %s;",
        }
        with closing(get_connection()) as conn, conn.cursor() as cur:
            cur.execute(f"SELECT {self.COLUMNS} FROM users WHERE id = %s;", (user_id,))
            row = cur.fetchone()
            if row is None:
                raise UserNotFoundError(f"User {user_id} does not exist.")
            stats = {}
            for key, sql in queries.items():
                cur.execute(sql, (user_id,))
                stats[key] = cur.fetchone()[0]
            return {**self._to_dict(row), "stats": stats}

    def update_user_profile(self, user_id, name, username, email):
        with closing(get_connection()) as conn, conn.cursor() as cur:
            try:
                cur.execute(
                    "UPDATE users SET name = %s, username = %s, email = %s "
                    f"WHERE id = %s RETURNING {self.COLUMNS};",
                    (name, username, email, user_id),
                )
            except psycopg2.errors.UniqueViolation as exc:
                conn.rollback()
                raise self._duplicate_error(exc, "That email is already in use.") from exc
            row = cur.fetchone()
            if row is None:
                raise UserNotFoundError(f"User {user_id} does not exist.")
            conn.commit()
            return self._to_dict(row)

    def change_password(self, user_id, current_password, new_password):
        with closing(get_connection()) as conn, conn.cursor() as cur:
            cur.execute("SELECT password_hash FROM users WHERE id = %s;", (user_id,))
            row = cur.fetchone()
            if row is None:
                raise UserNotFoundError(f"User {user_id} does not exist.")
            if not password_hasher.verify(current_password, row[0]):
                raise IncorrectPasswordError("Current password is incorrect.")
            cur.execute(
                "UPDATE users SET password_hash = %s WHERE id = %s;",
                (password_hasher.hash(new_password), user_id),
            )
            conn.commit()


# Old function names, so your routes still work
user_service = UserService()
create_user = user_service.create_user
get_user_by_email = user_service.get_user_by_email
get_or_create_google_user = user_service.get_or_create_google_user
get_user_profile = user_service.get_user_profile
update_user_profile = user_service.update_user_profile
change_password = user_service.change_password