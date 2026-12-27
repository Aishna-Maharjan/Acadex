"""User 2 must not reach user 1's data. Run: pytest test_access.py"""
import pytest
from fastapi.testclient import TestClient

import main
from auth import create_access_token

client = TestClient(main.app)
intruder = {"Authorization": "Bearer " + create_access_token({"id": 2, "username": "b"})}
body = {"subject_id": 10, "title": "x", "description": "x",
        "resource_type": "Link", "resource_url": "https://example.com"}


@pytest.fixture(autouse=True)
def subject_belongs_to_user_1(monkeypatch):
    monkeypatch.setattr(main, "get_subject_owner", lambda subject_id: 1)


@pytest.mark.parametrize("method,url,data", [
    ("GET", "/resources/10", None),
    ("GET", "/resources/10/search?keyword=x", None),
    ("POST", "/resources", body),
    ("PUT", "/resources/5", body),
    ("PUT", "/resources/5/favorite?subject_id=10", None),
    ("DELETE", "/resources/5?subject_id=10", None),
    ("GET", "/users/1", None),
])
def test_other_user_is_refused(method, url, data):
    response = client.request(method, url, json=data, headers=intruder)
    assert response.status_code == 403
