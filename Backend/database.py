import os
from threading import Lock
from psycopg2.pool import ThreadedConnectionPool
from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"))


def _create_pool():

    required_variables = [
        "DB_HOST",
        "DB_PORT",
        "DB_NAME",
        "DB_USER",
        "DB_PASSWORD"
    ]

    missing = [
        variable for variable in required_variables
        if not os.getenv(variable)
    ]

    if missing:
        raise ValueError(
            f"Missing database environment variables: {', '.join(missing)}"
        )

    return ThreadedConnectionPool(
        1, 60,
        host=os.getenv("DB_HOST"),
        port=os.getenv("DB_PORT"),
        dbname=os.getenv("DB_NAME"),
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD")
    )


_pool = None
_lock = Lock()



class PooledConnection:
    """Behaves like a connection, but close() returns it to the pool."""

    def __init__(self, conn):
        self._conn = conn

    def __getattr__(self, name):
        return getattr(self._conn, name)

    def __enter__(self):
        if self._conn is None:
            raise RuntimeError("Database connection is already closed.")

        self._conn.__enter__()
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        try:
            return self._conn.__exit__(
                exc_type,
                exc_value,
                traceback
            )
        finally:
            self.close()

    def close(self):
        if self._conn is not None:
            _pool.putconn(self._conn)
            self._conn = None

    __del__ = close


def get_connection():
    global _pool
    with _lock:
        if _pool is None:
            _pool = _create_pool()
    return PooledConnection(_pool.getconn())
