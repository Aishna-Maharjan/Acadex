import os
import re
from datetime import datetime, timedelta, timezone

import jwt
import requests
from dotenv import load_dotenv
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
from pwdlib import PasswordHash
from database import get_connection

load_dotenv()

password_hasher = PasswordHash.recommended()
security_scheme = HTTPBearer(auto_error=False)

SECRET_KEY = os.getenv("JWT_SECRET_KEY", "dev-only-insecure-secret-change-me")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("JWT_EXPIRE_MINUTES", "1440"))
RECAPTCHA_SECRET_KEY = os.getenv("RECAPTCHA_SECRET_KEY", "")
GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "")

PASSWORD_REQUIREMENTS = (
    "Password must be at least 8 characters and include an uppercase letter, "
    "a lowercase letter, a number, and a special character."
)


class WeakPasswordError(Exception):
    """Password doesn't meet the complexity policy."""


class CaptchaError(Exception):
    """reCAPTCHA verification failed or is missing."""


class GoogleAuthError(Exception):
    """Google ID token failed verification."""


class PasswordValidator:
    RULES = [
        (r".{8}", "Password must be at least 8 characters long."),
        (r"[A-Z]", "Password must include at least one uppercase letter."),
        (r"[a-z]", "Password must include at least one lowercase letter."),
        (r"[0-9]", "Password must include at least one number."),
        (r"[^A-Za-z0-9]", "Password must include at least one special character."),
    ]

    def validate(self, password: str) -> None:
        for pattern, message in self.RULES:
            if not re.search(pattern, password, re.DOTALL):
                raise WeakPasswordError(message)


class CaptchaVerifier:
    def verify(self, token: str | None) -> None:
        if not RECAPTCHA_SECRET_KEY:
            return
        if not token:
            raise CaptchaError("Please complete the CAPTCHA.")
        try:
            result = requests.post(
                "https://www.google.com/recaptcha/api/siteverify",
                data={"secret": RECAPTCHA_SECRET_KEY, "response": token},
                timeout=5,
            ).json()
        except requests.RequestException as exc:
            raise CaptchaError("Could not verify CAPTCHA. Please try again.") from exc
        if not result.get("success"):
            raise CaptchaError("CAPTCHA verification failed. Please try again.")


class GoogleAuthenticator:
    def verify(self, credential: str) -> dict:
        if not GOOGLE_CLIENT_ID:
            raise GoogleAuthError("Google Sign-In is not configured on this server.")
        try:
            payload = google_id_token.verify_oauth2_token(
                credential, google_requests.Request(), GOOGLE_CLIENT_ID
            )
        except ValueError as exc:
            raise GoogleAuthError("Invalid Google credential.") from exc
        if not payload.get("email"):
            raise GoogleAuthError("Google account has no verified email.")
        return payload


class TokenManager:
    def create(self, user: dict) -> str:
        now = datetime.now(timezone.utc)
        payload = {
            "sub": str(user["id"]),
            "username": user["username"],
            "role": user.get("role", "user"),
            "exp": now + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
            "iat": now,
        }
        return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)

    def decode(self, token: str) -> dict:
        return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])


class AuthService:
    def login(self, username: str, password: str) -> dict | None:
        conn = get_connection()
        cur = conn.cursor()
        cur.execute(
            "SELECT id, name, username, email, password_hash, role "
            "FROM users WHERE username = %s;",
            (username,),
        )
        user = cur.fetchone()
        cur.close()
        conn.close()

        if user is None or not password_hasher.verify(password, user[4]):
            return None
        return {"id": user[0], "name": user[1], "username": user[2],
                "email": user[3], "role": user[5]}


class AccessControl:
    def __init__(self, tokens: TokenManager):
        self.tokens = tokens

    def _unauthorized(self, detail: str) -> HTTPException:
        return HTTPException(401, detail, headers={"WWW-Authenticate": "Bearer"})

    def get_current_user(
        self,
        credentials: HTTPAuthorizationCredentials = Depends(security_scheme),
    ) -> dict:
        if credentials is None or not credentials.credentials:
            raise self._unauthorized("Not authenticated. Please log in.")
        try:
            payload = self.tokens.decode(credentials.credentials)
        except jwt.ExpiredSignatureError as exc:
            raise self._unauthorized("Session expired. Please log in again.") from exc
        except jwt.InvalidTokenError as exc:
            raise self._unauthorized("Invalid authentication token.") from exc

        if payload.get("sub") is None:
            raise self._unauthorized("Invalid authentication token.")
        return {"id": int(payload["sub"]), "username": payload.get("username"),
                "role": payload.get("role", "user")}

    def require_self_or_admin(self, user_id: int, current_user: dict) -> None:
        if current_user["id"] != user_id and current_user.get("role") != "admin":
            raise HTTPException(403, "You are not authorized to perform this action.")

    def require_admin(self, current_user: dict) -> None:
        if current_user.get("role") != "admin":
            raise HTTPException(403, "Admin access required.")


# Objects, plus the old function names so your other files still work
token_manager = TokenManager()
access_control = AccessControl(token_manager)

validate_password_strength = PasswordValidator().validate
verify_recaptcha = CaptchaVerifier().verify
verify_google_token = GoogleAuthenticator().verify
create_access_token = token_manager.create
decode_access_token = token_manager.decode
login_user = AuthService().login
get_current_user = access_control.get_current_user
require_self_or_admin = access_control.require_self_or_admin
require_admin = access_control.require_admin