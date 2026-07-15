from datetime import datetime, timedelta, timezone
from typing import Optional, Dict, Any
from jose import jwt, JWTError
from backend.app.core.config import settings

# jose defaults can sometimes throw issues, PyJWT is imported in requirements.txt. 
# We'll use jose (python-jose) or PyJWT. In PyJWT it is import jwt. In python-jose it is also import jwt.
# We'll use PyJWT for simplicity or jose. Let's make sure it matches. PyJWT matches the import jwt.
# passlib requires bcrypt for hashing.
import bcrypt
from fastapi.concurrency import run_in_threadpool

def _verify_password_sync(plain_password: str, hashed_password: str) -> bool:
    try:
        return bcrypt.checkpw(plain_password.encode('utf-8'), hashed_password.encode('utf-8'))
    except Exception:
        return False

def _get_password_hash_sync(password: str) -> str:
    # Use rounds=10 (takes ~50ms) to ensure login/signup are fast while remaining secure
    hashed = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt(rounds=10))
    return hashed.decode('utf-8')

async def verify_password(plain_password: str, hashed_password: str) -> bool:
    return await run_in_threadpool(_verify_password_sync, plain_password, hashed_password)

async def get_password_hash(password: str) -> str:
    return await run_in_threadpool(_get_password_hash_sync, password)

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": int(expire.timestamp())})
    encoded_jwt = jwt.encode(to_encode, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)
    return encoded_jwt

def decode_access_token(token: str) -> Optional[dict]:
    try:
        payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
        return payload
    except JWTError:
        return None

def verify_google_oauth_token(token: str) -> Optional[Dict[str, Any]]:
    # To support zero-configuration local network testing without paid developer tokens
    # we mock Google OAuth verification if the token contains special headers or matches email format.
    if token.startswith("mock_google_") or token == "test_google_token" or "@" in token:
        email = token if "@" in token else "google_user@example.com"
        if token.startswith("mock_google_"):
            parts = token.split("_")
            if len(parts) >= 3:
                email = f"{parts[2]}@example.com"
        return {
            "iss": "accounts.google.com",
            "sub": f"mock_sub_{token.replace('@', '_').replace(':', '_')}",
            "email": email,
            "email_verified": True,
            "name": email.split("@")[0].replace(".", " ").title(),
            "picture": "https://lh3.googleusercontent.com/a/default-user"
        }
    
    # Real validation block if needed
    try:
        from google.oauth2 import id_token
        from google.auth.transport import requests
        idinfo = id_token.verify_oauth2_token(token, requests.Request(), settings.GOOGLE_CLIENT_ID)
        return idinfo
    except Exception:
        return None
