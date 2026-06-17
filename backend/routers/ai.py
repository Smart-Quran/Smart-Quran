"""
Verse Insights endpoint.

- Uses Quran MCP (mcp.quran.ai) as primary knowledge source
- Falls back to quran.com REST for tafseer + word analysis
- Anthropic is OPTIONAL — works fully without it
  - With key    → Claude summarises MCP data into natural language
  - Without key → MCP/REST data formatted and streamed directly
"""

import json
import logging
import re

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, field_validator

from config import get_settings
from middleware.auth import get_current_user, get_current_user_no_guest
from middleware.rate_limit import limiter
from models.user import User
from services.verse_insights import (
    build_verse_insights,
    stream_insights_plain,
    stream_insights_with_claude,
)

settings = get_settings()
logger   = logging.getLogger("smart_quran.ai")
router   = APIRouter(prefix="/ai", tags=["ai"])

_INJECTION = re.compile(
    r"(ignore previous|disregard|new instruction|system prompt|you are now|jailbreak|act as)",
    re.IGNORECASE,
)

_RATE_KEY_PREFIX = "ai:"


def _rate_key(request: Request) -> str:
    auth = request.headers.get("authorization", "")
    if auth.startswith("Bearer "):
        return f"{_RATE_KEY_PREFIX}{auth[7:27]}"
    return f"{_RATE_KEY_PREFIX}{request.client.host}"


class InsightRequest(BaseModel):
    verse_key: str
    verse_text: str
    translation: str
    tafseer_context: str = ""

    @field_validator("verse_key")
    @classmethod
    def validate_key(cls, v: str) -> str:
        parts = v.strip().split(":")
        if len(parts) != 2 or not all(p.isdigit() for p in parts):
            raise ValueError("Invalid verse key")
        s, a = int(parts[0]), int(parts[1])
        if not (1 <= s <= 114) or a < 1:
            raise ValueError("Verse key out of range")
        return v.strip()

    @field_validator("verse_text", "translation")
    @classmethod
    def not_empty(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Field required")
        if _INJECTION.search(v):
            raise ValueError("Invalid content")
        return v[:2000]

    @field_validator("tafseer_context")
    @classmethod
    def cap_context(cls, v: str) -> str:
        v = v.strip()
        return "" if (_INJECTION.search(v) if v else False) else v[:3000]


@router.post("/explain")
@limiter.limit("15/minute", key_func=_rate_key)
async def explain(
    request: Request,
    body: InsightRequest,
    user: User = Depends(get_current_user_no_guest),
):
    async def stream():
        try:
            # 1. Gather all verse context (MCP + REST in parallel)
            data = await build_verse_insights(
                verse_key=body.verse_key,
                verse_text=body.verse_text,
                translation=body.translation,
                tafseer_context=body.tafseer_context,
            )

            # 2. Stream — with Claude if key available, plain otherwise
            if settings.anthropic_api_key:
                async for chunk in stream_insights_with_claude(data, settings.anthropic_api_key):
                    yield chunk
            else:
                async for chunk in stream_insights_plain(data):
                    yield chunk

        except Exception as e:
            logger.exception("Insight stream error for %s", body.verse_key)
            yield f"data: {json.dumps({'error': 'Failed to generate insights'})}\n\n"
            yield "data: [DONE]\n\n"

    return StreamingResponse(
        stream(),
        media_type="text/event-stream",
        headers={"X-Accel-Buffering": "no", "Cache-Control": "no-cache"},
    )
