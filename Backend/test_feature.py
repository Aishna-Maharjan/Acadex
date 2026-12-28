"""Community, notification, recommendation and admin tests.

Creates a new database, "acadex_pytest", on your PostgreSQL server and deletes
it afterwards. Your real database is not touched.
    pip install pytest httpx
    pytest -v
"""
import os
from pathlib import Path

import psycopg2
import pytest
from fastapi.testclient import TestClient

import auth
import database
import main

SCHEMA = Path(__file__).resolve().parent.parent / "DB" / "schema.sql"


TEST_DB = "acadex_pytest"


def admin_sql(statement):
    conn = psycopg2.connect(
        host=os.getenv("DB_HOST"), port=os.getenv("DB_PORT"), dbname="postgres",
        user=os.getenv("DB_USER"), password=os.getenv("DB_PASSWORD"))
    conn.autocommit = True
    conn.cursor().execute(statement)
    conn.close()


@pytest.fixture(scope="module")
def client():
    # Fails if the database already exists, so nothing is ever overwritten.
    admin_sql(f"CREATE DATABASE {TEST_DB}")
    try:
        with pytest.MonkeyPatch.context() as env:
            env.setenv("DB_NAME", TEST_DB)
            env.setattr(database, "_pool", None)
            conn = database.get_connection()
            cur = conn.cursor()
            cur.execute(SCHEMA.read_text(encoding="utf-8"))
            cur.execute("insert into users(name,username,email,password_hash) values"
                        "('A','a','a@x.com','x'),('B','b','b@x.com','x')")
            conn.commit()
            conn.close()
            try:
                yield TestClient(main.app)
            finally:
                database._pool.closeall()
    finally:
        admin_sql(f"DROP DATABASE {TEST_DB}")


def token(user_id):
    value = auth.create_access_token({"id": user_id, "username": "u", "role": "user"})
    return {"Authorization": f"Bearer {value}"}


A, B = token(1), token(2)
ADMIN_URL = "/admin/users"


def new_post(client, title="Python database notes"):
    response = client.post("/community", headers=A, json={
        "user_id": 1, "title": title, "description": title,
        "resource_type": "Link", "resource_url": "https://example.com"})
    assert response.status_code == 200
    return max(p["id"] for p in client.get("/community", headers=A).json()["posts"])


def post(client, post_id):
    return next(p for p in client.get("/community", headers=B).json()["posts"]
                if p["id"] == post_id)


def test_ut10_create_post(client):
    assert post(client, new_post(client))["title"] == "Python database notes"


def test_ut11_add_comment(client):
    pid = new_post(client)
    client.post(f"/community/{pid}/comments", headers=B, json={"user_id": 2, "comment": "Good"})
    assert post(client, pid)["comment_count"] == 1


def test_ut12_duplicate_like_is_prevented(client):
    pid = new_post(client)
    for _ in range(2):
        client.post(f"/community/{pid}/like", headers=B, json={"user_id": 2})
    assert post(client, pid)["likes"] == 1


def test_ut13_rating_out_of_range_is_rejected(client):
    pid = new_post(client)
    response = client.post(f"/community/{pid}/rating", headers=B, json={"user_id": 2, "rating": 9})
    assert response.status_code in (400, 422)


def test_ut14_report_post(client):
    pid = new_post(client)
    response = client.post(f"/community/{pid}/report", headers=B,
                           json={"user_id": 2, "reason": "spam"})
    assert response.status_code == 200


def test_ut15_like_notifies_and_can_be_marked_read(client):
    pid = new_post(client)
    client.put("/notifications/1/read-all", headers=A)
    client.post(f"/community/{pid}/like", headers=B, json={"user_id": 2})
    assert client.get("/notifications/1/unread-count", headers=A).json()["unread_count"] == 1
    client.put("/notifications/1/read-all", headers=A)
    assert client.get("/notifications/1/unread-count", headers=A).json()["unread_count"] == 0


def test_ut16_relevant_post_is_ranked_first(client):
    relevant = new_post(client, "Human anatomy basics")
    other = new_post(client, "Web technology basics")
    client.post("/subjects", headers=B,
                json={"user_id": 2, "name": "Human Anatomy", "description": ""})
    ranking = client.get("/community/recommended", headers=B).json()["ranking"]
    assert ranking.index(relevant) < ranking.index(other)


def test_ut17_normal_user_cannot_open_admin(client):
    assert client.get(ADMIN_URL, headers=B).status_code == 403