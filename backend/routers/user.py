import re
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete
from pydantic import BaseModel, field_validator

from database import get_db
from middleware.auth import get_current_user
from middleware.rate_limit import limiter
from models.user import User
from models.bookmark import Bookmark, LastRead

router = APIRouter(prefix="/user", tags=["user"])

_VERSE_KEY_RE = re.compile(r"^\d{1,3}:\d{1,3}$")


def _validate_key(verse_key: str) -> str:
    key = verse_key.strip()
    if not _VERSE_KEY_RE.match(key):
        raise HTTPException(status_code=400, detail="Invalid verse key")
    s, a = map(int, key.split(":"))
    if not (1 <= s <= 114) or a < 1 or a > 286:
        raise HTTPException(status_code=400, detail="Verse key out of range")
    return key


class VerseBody(BaseModel):
    verse_key: str
    surah_id: int

    @field_validator("verse_key")
    @classmethod
    def valid_key(cls, v: str) -> str:
        v = v.strip()
        if not _VERSE_KEY_RE.match(v):
            raise ValueError("Invalid verse key")
        s, a = map(int, v.split(":"))
        if not (1 <= s <= 114) or a < 1 or a > 286:
            raise ValueError("Verse key out of range")
        return v

    @field_validator("surah_id")
    @classmethod
    def valid_surah(cls, v: int) -> int:
        if not 1 <= v <= 114:
            raise ValueError("Surah ID must be 1-114")
        return v


# ── Bookmarks ─────────────────────────────────────────────────────────────────

@router.get("/bookmarks")
@limiter.limit("60/minute")
async def list_bookmarks(
    request: Request,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rows = await db.execute(
        select(Bookmark)
        .where(Bookmark.user_id == user.id)
        .order_by(Bookmark.created_at.desc())
        .limit(200)
    )
    items = rows.scalars().all()
    return [
        {"verse_key": b.verse_key, "surah_id": b.surah_id, "created_at": str(b.created_at)}
        for b in items
    ]


@router.post("/bookmarks")
@limiter.limit("30/minute")
async def add_bookmark(
    request: Request,
    body: VerseBody,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    existing = await db.execute(
        select(Bookmark).where(
            Bookmark.user_id == user.id,
            Bookmark.verse_key == body.verse_key,
        )
    )
    if existing.scalar_one_or_none():
        return {"status": "already_exists"}
    db.add(Bookmark(user_id=user.id, verse_key=body.verse_key, surah_id=body.surah_id))
    await db.commit()
    return {"status": "added"}


@router.delete("/bookmarks/{verse_key:path}")
@limiter.limit("30/minute")
async def remove_bookmark(
    request: Request,
    verse_key: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    key = _validate_key(verse_key)
    await db.execute(
        delete(Bookmark).where(
            Bookmark.user_id == user.id,
            Bookmark.verse_key == key,
        )
    )
    await db.commit()
    return {"status": "removed"}


# ── Last read ─────────────────────────────────────────────────────────────────

@router.get("/last-read")
@limiter.limit("60/minute")
async def get_last_read(
    request: Request,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    row = await db.execute(select(LastRead).where(LastRead.user_id == user.id))
    lr  = row.scalar_one_or_none()
    if not lr:
        return {"verse_key": None, "surah_id": None}
    return {"verse_key": lr.verse_key, "surah_id": lr.surah_id}


@router.post("/last-read")
@limiter.limit("60/minute")
async def update_last_read(
    request: Request,
    body: VerseBody,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    row = await db.execute(select(LastRead).where(LastRead.user_id == user.id))
    lr  = row.scalar_one_or_none()
    if lr:
        lr.verse_key = body.verse_key
        lr.surah_id  = body.surah_id
    else:
        db.add(LastRead(user_id=user.id, verse_key=body.verse_key, surah_id=body.surah_id))
    await db.commit()
    return {"status": "saved"}
