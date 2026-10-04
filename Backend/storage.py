import os
from typing import Optional
from urllib.parse import unquote, urlparse

# Absolute path so the folder doesn't depend on where uvicorn is started from.
UPLOAD_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)

PUBLIC_BASE_URL = os.getenv("PUBLIC_BASE_URL", "http://127.0.0.1:8000").rstrip("/")

YOUTUBE_HOSTS = {
    "youtube.com",
    "m.youtube.com",
    "music.youtube.com",
    "youtu.be",
    "youtube-nocookie.com",
}


def _host(url: str) -> str:
    try:
        host = urlparse(url).hostname or ""
    except ValueError:
        return ""
    host = host.lower()
    return host[4:] if host.startswith("www.") else host


def is_youtube_url(url: Optional[str]) -> bool:
    return _host(url or "") in YOUTUBE_HOSTS


def get_upload_folder(user_id: int, subject_id: Optional[int] = None) -> str:
    """uploads/user_<id>/subject_<id>/  (or uploads/user_<id>/general/)."""
    subject_part = f"subject_{int(subject_id)}" if subject_id else "general"
    folder = os.path.join(UPLOAD_DIR, f"user_{int(user_id)}", subject_part)
    os.makedirs(folder, exist_ok=True)
    return folder


def build_file_url(user_id: int, subject_id: Optional[int], filename: str) -> str:
    subject_part = f"subject_{int(subject_id)}" if subject_id else "general"
    return f"{PUBLIC_BASE_URL}/uploads/user_{int(user_id)}/{subject_part}/{filename}"


def url_to_local_path(url: Optional[str]) -> Optional[str]:
    """Map a stored resource_url back to a file inside UPLOAD_DIR.

    Returns None if the URL is not one of our uploaded files (external link,
    different host, path escaping the uploads folder, missing file).
    Works for both the new nested layout and old flat uploads/<uuid>.ext files.
    """
    if not url:
        return None

    parsed = urlparse(url)

    if _host(url) != _host(PUBLIC_BASE_URL):
        return None

    path = unquote(parsed.path)
    if not path.startswith("/uploads/"):
        return None

    root = os.path.realpath(UPLOAD_DIR)
    full = os.path.realpath(os.path.join(root, path[len("/uploads/"):]))

    if os.path.commonpath([full, root]) != root or not os.path.isfile(full):
        return None

    return full
