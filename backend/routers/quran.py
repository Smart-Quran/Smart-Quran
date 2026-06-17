from fastapi import APIRouter, HTTPException, Query, Depends, Request
from fastapi.responses import JSONResponse
import httpx

from services.quran_service import (
    get_surahs, get_surah, get_ayahs, get_ayah, search_quran,
    get_reciters, get_ayah_audio, get_surah_audio,
    get_tafseer_list, get_tafseer,
    get_juzs, get_juz_ayahs, get_verse_words,
    get_translations,
    get_quranenc_ayah, QURANENC_ETHIOPIAN,
)
from middleware.auth import get_current_user, get_current_user_optional, get_current_user_no_guest
from middleware.rate_limit import limiter
from models.user import User

router = APIRouter(prefix="/quran", tags=["quran"])

CACHE_1H = {"Cache-Control": "public, max-age=3600"}
CACHE_5M = {"Cache-Control": "public, max-age=300"}


def _quran_error(e: httpx.HTTPStatusError):
    raise HTTPException(status_code=e.response.status_code, detail="Quran API error")


# ── PUBLIC endpoints (no auth required) ──────────────────────────────────────

@router.get("/surahs")
@limiter.limit("120/minute")
async def surahs(request: Request):
    try:
        return JSONResponse(content=await get_surahs(), headers=CACHE_1H)
    except httpx.HTTPStatusError as e:
        _quran_error(e)


@router.get("/surahs/{surah_id}")
@limiter.limit("120/minute")
async def surah(request: Request, surah_id: int):
    if not 1 <= surah_id <= 114:
        raise HTTPException(status_code=400, detail="Surah ID must be 1-114")
    try:
        return JSONResponse(content=await get_surah(surah_id), headers=CACHE_1H)
    except httpx.HTTPStatusError as e:
        _quran_error(e)


@router.get("/surahs/{surah_id}/ayahs")
@limiter.limit("120/minute")
async def ayahs(
    request: Request,
    surah_id: int,
    page: int = Query(1, ge=1, le=20),
    translation_id: int = Query(131, ge=1),
):
    if not 1 <= surah_id <= 114:
        raise HTTPException(status_code=400, detail="Surah ID must be 1-114")
    try:
        return JSONResponse(content=await get_ayahs(surah_id, page, translation_id), headers=CACHE_5M)
    except httpx.HTTPStatusError as e:
        _quran_error(e)


@router.get("/ayahs/{verse_key}")
@limiter.limit("120/minute")
async def ayah(
    request: Request,
    verse_key: str,
    translation_id: int = Query(131, ge=1),
):
    parts = verse_key.split(":")
    if len(parts) != 2 or not all(p.isdigit() for p in parts):
        raise HTTPException(status_code=400, detail="Invalid verse key format (e.g. 2:255)")
    try:
        return JSONResponse(content=await get_ayah(verse_key, translation_id), headers=CACHE_5M)
    except httpx.HTTPStatusError as e:
        _quran_error(e)


@router.get("/search")
@limiter.limit("60/minute")
async def search(
    request: Request,
    q: str = Query(..., min_length=2, max_length=100),
    page: int = Query(1, ge=1, le=50),
    translation_id: int = Query(131, ge=1),
):
    q = " ".join(q.split()).strip()
    if len(q) < 2:
        raise HTTPException(status_code=400, detail="Query too short")
    try:
        return JSONResponse(content=await search_quran(q, page, translation_id), headers=CACHE_5M)
    except httpx.HTTPStatusError as e:
        _quran_error(e)


@router.get("/tafseer")
@limiter.limit("60/minute")
async def tafseer_list(request: Request):
    try:
        return JSONResponse(content=await get_tafseer_list(), headers=CACHE_1H)
    except httpx.HTTPStatusError as e:
        _quran_error(e)


@router.get("/tafseer/{tafseer_id}/{verse_key}")
@limiter.limit("60/minute")
async def tafseer(request: Request, tafseer_id: int, verse_key: str):
    parts = verse_key.split(":")
    if len(parts) != 2 or not all(p.isdigit() for p in parts):
        raise HTTPException(status_code=400, detail="Invalid verse key")
    try:
        return JSONResponse(content=await get_tafseer(tafseer_id, verse_key), headers=CACHE_1H)
    except httpx.HTTPStatusError as e:
        _quran_error(e)


@router.get("/translations")
@limiter.limit("30/minute")
async def translations(request: Request):
    try:
        return JSONResponse(content=await get_translations(), headers=CACHE_1H)
    except httpx.HTTPStatusError as e:
        _quran_error(e)


@router.get("/translations/ethiopian")
@limiter.limit("30/minute")
async def ethiopian_translations(request: Request):
    """Returns the verified Ethiopian language translations from quranenc.com."""
    return JSONResponse(content={"translations": QURANENC_ETHIOPIAN}, headers=CACHE_1H)


@router.get("/translations/external/{translation_key}/{verse_key}")
@limiter.limit("60/minute")
async def external_translation(
    request: Request,
    translation_key: str,
    verse_key: str,
):
    """
    Fetch a single ayah from quranenc.com.
    Completely isolated — never touches the quran.com flow.
    """
    # Validate key — only allow alphanumeric + underscore
    import re
    if not re.match(r'^[a-z][a-z0-9_]{2,50}$', translation_key):
        raise HTTPException(status_code=400, detail="Invalid translation key")

    parts = verse_key.split(":")
    if len(parts) != 2 or not all(p.isdigit() for p in parts):
        raise HTTPException(status_code=400, detail="Invalid verse key")

    surah, ayah = int(parts[0]), int(parts[1])
    if not (1 <= surah <= 114) or not (1 <= ayah <= 286):
        raise HTTPException(status_code=400, detail="Verse key out of range")

    try:
        data = await get_quranenc_ayah(translation_key, surah, ayah)
        return JSONResponse(content=data, headers=CACHE_1H)
    except httpx.HTTPStatusError as e:
        raise HTTPException(
            status_code=503,
            detail=f"External translation service unavailable ({e.response.status_code})"
        )


@router.get("/juzs")
@limiter.limit("60/minute")
async def juzs(request: Request):
    try:
        return JSONResponse(content=await get_juzs(), headers=CACHE_1H)
    except httpx.HTTPStatusError as e:
        _quran_error(e)


@router.get("/juzs/{juz_number}/ayahs")
@limiter.limit("120/minute")
async def juz_ayahs(
    request: Request,
    juz_number: int,
    page: int = Query(1, ge=1, le=20),
    translation_id: int = Query(131, ge=1),
):
    if not 1 <= juz_number <= 30:
        raise HTTPException(status_code=400, detail="Juz number must be 1-30")
    try:
        return JSONResponse(content=await get_juz_ayahs(juz_number, page, translation_id), headers=CACHE_5M)
    except httpx.HTTPStatusError as e:
        _quran_error(e)


@router.get("/words/{verse_key}")
@limiter.limit("120/minute")
async def verse_words(request: Request, verse_key: str):
    parts = verse_key.split(":")
    if len(parts) != 2 or not all(p.isdigit() for p in parts):
        raise HTTPException(status_code=400, detail="Invalid verse key")
    try:
        return JSONResponse(content=await get_verse_words(verse_key), headers=CACHE_1H)
    except httpx.HTTPStatusError as e:
        _quran_error(e)


# ── AUTH-REQUIRED endpoints ───────────────────────────────────────────────────

@router.get("/reciters")
async def reciters(_: User = Depends(get_current_user_no_guest)):
    try:
        return JSONResponse(content=await get_reciters(), headers=CACHE_1H)
    except httpx.HTTPStatusError as e:
        _quran_error(e)


@router.get("/audio/{recitation_id}/ayah/{verse_key}")
async def audio_ayah(
    recitation_id: int,
    verse_key: str,
    _: User = Depends(get_current_user_no_guest),
):
    parts = verse_key.split(":")
    if len(parts) != 2 or not all(p.isdigit() for p in parts):
        raise HTTPException(status_code=400, detail="Invalid verse key")
    try:
        return JSONResponse(content=await get_ayah_audio(recitation_id, verse_key), headers=CACHE_1H)
    except httpx.HTTPStatusError as e:
        _quran_error(e)


@router.get("/audio/{recitation_id}/surah/{surah_id}")
async def audio_surah(
    recitation_id: int,
    surah_id: int,
    _: User = Depends(get_current_user_no_guest),
):
    if not 1 <= surah_id <= 114:
        raise HTTPException(status_code=400, detail="Surah ID must be 1-114")
    try:
        return JSONResponse(content=await get_surah_audio(recitation_id, surah_id), headers=CACHE_1H)
    except httpx.HTTPStatusError as e:
        _quran_error(e)
