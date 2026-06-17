from datetime import datetime, timezone
from fastapi import Depends, HTTPException, Security
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from database import get_db
from models.user import User
from models.revoked_token import RevokedToken
from services.jwt_service import decode_token

bearer_scheme = HTTPBearer(auto_error=False)


async def _resolve_user(
    credentials: HTTPAuthorizationCredentials,
    db: AsyncSession,
    allow_guest: bool = True,
) -> User:
    if credentials is None:
        raise HTTPException(status_code=401, detail="Not authenticated")

    try:
        payload  = decode_token(credentials.credentials)
        user_id  = int(payload["sub"])
        is_guest = payload.get("is_guest", False)
        jti      = payload.get("jti")
    except (ValueError, KeyError):
        raise HTTPException(status_code=401, detail="Invalid token")

    if not allow_guest and is_guest:
        raise HTTPException(
            status_code=403,
            detail="Sign in with Telegram to access this feature",
        )

    # Check revocation list
    if jti:
        revoked = await db.execute(
            select(RevokedToken).where(RevokedToken.jti == jti)
        )
        if revoked.scalar_one_or_none():
            raise HTTPException(status_code=401, detail="Token has been revoked")

    result = await db.execute(select(User).where(User.id == user_id))
    user   = result.scalar_one_or_none()
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="User not found")

    return user


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Security(bearer_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    """Requires a valid non-revoked JWT. Guests allowed."""
    return await _resolve_user(credentials, db, allow_guest=True)


async def get_current_user_no_guest(
    credentials: HTTPAuthorizationCredentials = Security(bearer_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    """Requires a real Telegram login — guest tokens and revoked tokens rejected."""
    return await _resolve_user(credentials, db, allow_guest=False)


async def get_current_user_optional(
    credentials: HTTPAuthorizationCredentials = Security(bearer_scheme),
    db: AsyncSession = Depends(get_db),
) -> User | None:
    if credentials is None:
        return None
    try:
        return await _resolve_user(credentials, db, allow_guest=True)
    except HTTPException:
        return None
