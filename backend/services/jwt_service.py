from datetime import datetime, timedelta
import secrets
from jose import JWTError, jwt
from config import get_settings

settings = get_settings()


def create_access_token(user_id: int, is_guest: bool = False) -> str:
    expire = datetime.utcnow() + timedelta(minutes=settings.jwt_expire_minutes)
    payload = {
        "sub": str(user_id),
        "exp": expire,
        "iat": datetime.utcnow(),
        "jti": secrets.token_hex(16),   # unique token ID for revocation
        "is_guest": is_guest,
    }
    return jwt.encode(payload, settings.secret_key, algorithm=settings.jwt_algorithm)


def decode_token(token: str) -> dict:
    try:
        return jwt.decode(
            token, settings.secret_key, algorithms=[settings.jwt_algorithm]
        )
    except JWTError:
        raise ValueError("Invalid token")
