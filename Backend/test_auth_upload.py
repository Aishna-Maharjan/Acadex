"""Login tokens, password rules and upload checks. Run: pytest"""
from datetime import datetime, timedelta, timezone

import jwt
import pytest
from fastapi.testclient import TestClient

import auth
import main

client = TestClient(main.app)
user = {"Authorization": "Bearer " + auth.create_access_token({"id": 2, "username": "b"})}


def upload(name, content=b"data", headers=user, data=None):
    return client.post("/upload-resource", files={"file": (name, content)},
                       data=data, headers=headers)


@pytest.fixture(autouse=True)
def temp_uploads(monkeypatch, tmp_path):
    monkeypatch.setattr(main, "get_upload_folder", lambda *args: str(tmp_path))


def test_upload_needs_login():
    assert upload("a.pdf", headers={}).status_code == 401


def test_expired_and_forged_tokens_are_refused():
    past = datetime.now(timezone.utc) - timedelta(minutes=1)
    expired = jwt.encode({"sub": "2", "exp": past}, auth.SECRET_KEY, algorithm="HS256")
    forged = jwt.encode({"sub": "2"}, "not-the-real-secret-" * 3, algorithm="HS256")
    for token in (expired, forged):
        headers = {"Authorization": f"Bearer {token}"}
        assert upload("a.pdf", headers=headers).status_code == 401


@pytest.mark.parametrize("password", ["short1!", "alllowercase1!", "NoNumber!!", "NoSpecial123"])
def test_weak_passwords_are_refused(password):
    with pytest.raises(auth.WeakPasswordError):
        auth.validate_password_strength(password)


def test_allowed_file_is_saved(tmp_path):
    assert upload("a.pdf").status_code == 200
    assert len(list(tmp_path.iterdir())) == 1


def test_unsupported_type_is_refused():
    assert upload("virus.exe").status_code == 400


def test_too_large_file_is_refused(monkeypatch, tmp_path):
    monkeypatch.setattr(main, "MAX_UPLOAD_MB", 1)
    assert upload("a.pdf", b"x" * (1024 * 1024 + 1)).status_code == 413
    assert not list(tmp_path.iterdir())


def test_cannot_upload_into_another_users_subject(monkeypatch):
    monkeypatch.setattr(main, "get_subject_owner", lambda subject_id: 1)
    assert upload("a.pdf", data={"subject_id": "10"}).status_code == 403
