"""
Verse Insights builder.

Priority:
  1. Quran MCP (mcp.quran.ai)  — rich word analysis, multiple sources
  2. Quran.com REST API         — tafseer + translations fallback
  3. Structured display         — always returns something useful

If ANTHROPIC_API_KEY is set, Claude summarises everything into
plain-language paragraphs. Otherwise the structured data is
returned as clean readable text — still high quality, zero cost.
"""

import asyncio
import json
import logging
import re
from typing import AsyncGenerator

import httpx

from services.mcp_client import fetch_all_verse_context
from services.quran_service import get_tafseer, get_ayah

logger = logging.getLogger("smart_quran.insights")

BASE = "https://api.quran.com/api/v4"
TIMEOUT = 12.0


# ── Fallback REST data ────────────────────────────────────────────────────────

async def _rest_word_analysis(verse_key: str) -> list[dict]:
    """Fetch word-by-word data from quran.com REST."""
    try:
        async with httpx.AsyncClient(timeout=TIMEOUT) as c:
            r = await c.get(
                f"{BASE}/verses/by_key/{verse_key}",
                params={"words": "true", "word_fields": "text_uthmani,transliteration,translation"},
                headers={"Accept": "application/json"},
            )
            r.raise_for_status()
            return r.json().get("verse", {}).get("words", [])
    except Exception:
        return []


async def _rest_tafseer(verse_key: str, tafseer_id: int = 169) -> str:
    """Fetch tafseer text from quran.com REST."""
    try:
        data = await get_tafseer(tafseer_id, verse_key)
        text = data.get("tafsir", {}).get("text", "")
        return re.sub(r"<[^>]+>", " ", text).strip()
    except Exception:
        return ""


async def _rest_extra_translations(verse_key: str) -> list[dict]:
    """Fetch a second translation (Yusuf Ali) for comparison."""
    try:
        async with httpx.AsyncClient(timeout=TIMEOUT) as c:
            r = await c.get(
                f"{BASE}/verses/by_key/{verse_key}",
                params={"translations": "20", "fields": ""},  # 20 = Yusuf Ali
                headers={"Accept": "application/json"},
            )
            r.raise_for_status()
            return r.json().get("verse", {}).get("translations", [])
    except Exception:
        return []


# ── Extract helpers ───────────────────────────────────────────────────────────

def _extract_text(obj, *keys) -> str:
    """Safely dig into nested dicts/lists and return first non-empty string."""
    if not obj:
        return ""
    if isinstance(obj, str):
        return obj.strip()
    if isinstance(obj, list):
        # try first item
        return _extract_text(obj[0], *keys) if obj else ""
    if isinstance(obj, dict):
        for k in keys:
            v = obj.get(k)
            if v:
                return _extract_text(v)
    return ""


def _extract_words(mcp_words, rest_words) -> list[dict]:
    """Normalise word data from either MCP or REST."""
    words = []
    source = mcp_words or rest_words
    if not source:
        return words

    if isinstance(source, dict):
        source = source.get("words") or source.get("data") or []
    if not isinstance(source, list):
        return words

    for w in source[:50]:  # cap at 50 words
        if isinstance(w, dict):
            arabic = (
                w.get("text_uthmani") or w.get("text") or
                w.get("arabic") or w.get("qpc_uthmani_hafs") or ""
            )
            translit = (
                w.get("transliteration", {}).get("text") if isinstance(w.get("transliteration"), dict)
                else w.get("transliteration") or w.get("transliteration_plain") or ""
            )
            meaning = (
                w.get("translation", {}).get("text") if isinstance(w.get("translation"), dict)
                else w.get("translation") or w.get("meaning") or ""
            )
            if arabic or meaning:
                words.append({
                    "arabic": arabic,
                    "transliteration": translit,
                    "meaning": meaning,
                })
    return words


# ── Main builder ──────────────────────────────────────────────────────────────

async def build_verse_insights(
    verse_key: str,
    verse_text: str,
    translation: str,
    tafseer_context: str = "",
) -> dict:
    """
    Gather all data sources in parallel and return a structured insight dict.
    Never raises — always returns something.
    """
    # Run MCP + REST fetches concurrently
    mcp_task   = fetch_all_verse_context(verse_key)
    words_task = _rest_word_analysis(verse_key)
    tafseer_task = _rest_tafseer(verse_key)
    extra_tr_task = _rest_extra_translations(verse_key)

    mcp_data, rest_words, tafseer_text, extra_translations = await asyncio.gather(
        mcp_task, words_task, tafseer_task, extra_tr_task,
        return_exceptions=True,
    )

    def safe_dict(r): return r if isinstance(r, dict) else {}
    def safe_list(r): return r if isinstance(r, list) else []

    mcp   = safe_dict(mcp_data)
    words = _extract_words(mcp.get("words"), safe_list(rest_words))

    # Tafseer: prefer MCP, fallback to REST
    tafseer = _extract_text(mcp.get("tafseer"), "text", "content") or (
        tafseer_text if isinstance(tafseer_text, str) else ""
    ) or tafseer_context

    # Extra translation
    extra_tr_list = safe_list(extra_translations)
    extra_tr = ""
    if extra_tr_list:
        first = extra_tr_list[0]
        extra_tr = first.get("text", "") if isinstance(first, dict) else ""

    return {
        "verse_key":     verse_key,
        "arabic":        verse_text,
        "translation":   translation,
        "extra_translation": extra_tr,
        "words":         words,
        "tafseer":       tafseer[:2000] if tafseer else "",
        "mcp_available": bool(mcp.get("verse") or mcp.get("words") or mcp.get("tafseer")),
    }


# ── Plain-text formatter (no LLM path) ───────────────────────────────────────

def format_insights_as_text(data: dict) -> str:
    """
    Format the structured insight dict into clean readable text.
    Used when no Anthropic key is configured.
    """
    parts = []

    parts.append(f"━━ Verse {data['verse_key']} ━━\n")
    parts.append(f"Arabic:  {data['arabic']}\n")
    parts.append(f"Translation:  {data['translation']}\n")

    if data.get("extra_translation"):
        parts.append(f"Alternative (Yusuf Ali):  {data['extra_translation']}\n")

    if data.get("words"):
        parts.append("\n📖 Word-by-Word Analysis\n")
        for w in data["words"]:
            if w.get("arabic") and (w.get("meaning") or w.get("transliteration")):
                line = f"  {w['arabic']}"
                if w.get("transliteration"):
                    line += f" ({w['transliteration']})"
                if w.get("meaning"):
                    line += f" — {w['meaning']}"
                parts.append(line)

    if data.get("tafseer"):
        parts.append(f"\n📚 Commentary (Ibn Kathir)\n{data['tafseer'][:1200]}")
        if len(data["tafseer"]) > 1200:
            parts.append("…")

    if data["mcp_available"]:
        parts.append("\n\n🌐 Data source: Quran MCP (mcp.quran.ai)")

    return "\n".join(parts)


# ── SSE streaming helpers ─────────────────────────────────────────────────────

async def stream_insights_plain(data: dict) -> AsyncGenerator[str, None]:
    """Stream the plain-text insight line by line as SSE."""
    import json as _json
    text = format_insights_as_text(data)
    # Stream in small chunks so the frontend shows progressive output
    chunk_size = 80
    for i in range(0, len(text), chunk_size):
        chunk = text[i : i + chunk_size]
        yield f"data: {_json.dumps({'text': chunk})}\n\n"
        await asyncio.sleep(0.01)
    yield "data: [DONE]\n\n"


async def stream_insights_with_claude(
    data: dict,
    api_key: str,
) -> AsyncGenerator[str, None]:
    """
    Use Claude to summarise the MCP data into natural language.
    Falls back to plain streaming if Claude fails.
    """
    import json as _json
    try:
        import anthropic
    except ImportError:
        logger.warning("anthropic package not installed — falling back to plain insights")
        async for chunk in stream_insights_plain(data):
            yield chunk
        return

    try:
        system = (
            "You are a knowledgeable Islamic scholar assistant. "
            "Using ONLY the provided verse data, write a clear 150-200 word explanation "
            "of this Quran verse for someone learning about Islam. "
            "Structure your response in short paragraphs: meaning, context, lesson. "
            "Never invent information. Never issue fatwas. "
            "End with: 'Note: This is a scholarly aid, not a religious ruling.'"
        )

        words_text = ""
        if data.get("words"):
            words_text = "\nWord analysis:\n" + "\n".join(
                f"  {w.get('arabic','')} ({w.get('transliteration','')}) = {w.get('meaning','')}"
                for w in data["words"][:15]
            )

        user_msg = (
            f"Verse {data['verse_key']}:\n"
            f"Arabic: {data['arabic']}\n"
            f"Translation: {data['translation']}\n"
            f"{words_text}\n"
            f"Commentary: {data.get('tafseer','')[:800]}\n\n"
            "Please explain this verse clearly."
        )

        client = anthropic.Anthropic(api_key=api_key)
        with client.messages.stream(
            model="claude-haiku-4-5-20251001",
            max_tokens=400,
            system=system,
            messages=[{"role": "user", "content": user_msg}],
        ) as s:
            for text in s.text_stream:
                yield f"data: {_json.dumps({'text': text})}\n\n"
        yield "data: [DONE]\n\n"

    except Exception as e:
        logger.warning("Claude stream failed, falling back to plain: %s", e)
        async for chunk in stream_insights_plain(data):
            yield chunk
