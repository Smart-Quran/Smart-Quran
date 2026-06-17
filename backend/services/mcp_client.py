"""
MCP client for https://mcp.quran.ai/

The MCP HTTP/SSE transport works in two steps:
  1. GET /sse  → server sends an "endpoint" event containing a POST URL
  2. POST that URL with a JSON-RPC 2.0 request body
  3. Response comes back as an SSE "message" event on the same stream

We open the SSE stream, capture the endpoint, send the RPC call,
then read the response event.  All via httpx async.
"""

import asyncio
import json
import logging
import httpx

logger = logging.getLogger("smart_quran.mcp")

MCP_BASE = "https://mcp.quran.ai"
TIMEOUT  = 20.0


async def _call_tool(tool_name: str, arguments: dict) -> dict | None:
    """Call a single MCP tool and return the result content, or None on failure."""
    try:
        async with httpx.AsyncClient(timeout=TIMEOUT) as client:
            # Step 1 — open SSE stream and grab the endpoint URL
            endpoint_url: str | None = None
            session_id: str | None = None

            async with client.stream("GET", f"{MCP_BASE}/sse", timeout=httpx.Timeout(connect=5.0, read=8.0, write=5.0, pool=5.0)) as sse:
                async for line in sse.aiter_lines():
                    if line.startswith("event: endpoint"):
                        continue
                    if line.startswith("data: ") and endpoint_url is None:
                        raw = line[6:].strip()
                        # endpoint is either a full URL or a path
                        if raw.startswith("http"):
                            endpoint_url = raw
                        else:
                            endpoint_url = MCP_BASE + raw
                        break

            if not endpoint_url:
                logger.warning("MCP: no endpoint received")
                return None

            # Step 2 — send JSON-RPC tool call
            payload = {
                "jsonrpc": "2.0",
                "id": 1,
                "method": "tools/call",
                "params": {
                    "name": tool_name,
                    "arguments": arguments,
                },
            }
            resp = await client.post(
                endpoint_url,
                json=payload,
                headers={"Content-Type": "application/json"},
                timeout=TIMEOUT,
            )
            resp.raise_for_status()
            data = resp.json()

            if "result" in data:
                return data["result"]
            if "error" in data:
                logger.warning("MCP tool error: %s", data["error"])
                return None

    except Exception as e:
        logger.warning("MCP call failed (%s %s): %s", tool_name, arguments, e)
        return None


async def _list_tools() -> list[str]:
    """Return the list of tool names the MCP server exposes."""
    try:
        async with httpx.AsyncClient(timeout=TIMEOUT) as client:
            endpoint_url: str | None = None

            async with client.stream("GET", f"{MCP_BASE}/sse", timeout=httpx.Timeout(connect=5.0, read=8.0, write=5.0, pool=5.0)) as sse:
                async for line in sse.aiter_lines():
                    if line.startswith("data: ") and endpoint_url is None:
                        raw = line[6:].strip()
                        endpoint_url = MCP_BASE + raw if not raw.startswith("http") else raw
                        break

            if not endpoint_url:
                return []

            payload = {"jsonrpc": "2.0", "id": 1, "method": "tools/list", "params": {}}
            resp = await client.post(endpoint_url, json=payload, headers={"Content-Type": "application/json"})
            resp.raise_for_status()
            data = resp.json()
            tools = data.get("result", {}).get("tools", [])
            return [t["name"] for t in tools]
    except Exception as e:
        logger.warning("MCP list_tools failed: %s", e)
        return []


# ── High-level helpers ────────────────────────────────────────────────────────

async def get_verse_data(verse_key: str) -> dict | None:
    """Try common MCP tool names for fetching a verse."""
    surah, ayah = verse_key.split(":")
    for tool in ("get_verse", "verse", "getVerse"):
        result = await _call_tool(tool, {"verse_key": verse_key, "surah": int(surah), "ayah": int(ayah)})
        if result:
            return result
    return None


async def get_word_analysis(verse_key: str) -> dict | None:
    """Word-by-word morphological analysis."""
    for tool in ("word_by_word", "get_words", "morphology"):
        result = await _call_tool(tool, {"verse_key": verse_key})
        if result:
            return result
    return None


async def get_mcp_tafseer(verse_key: str, tafseer_id: int = 169) -> dict | None:
    """Tafseer via MCP."""
    for tool in ("get_tafseer", "tafseer", "getTafseer"):
        result = await _call_tool(tool, {"verse_key": verse_key, "tafseer_id": tafseer_id})
        if result:
            return result
    return None


async def get_mcp_translations(verse_key: str) -> dict | None:
    """Multiple translations via MCP."""
    for tool in ("get_translations", "translations", "getTranslations"):
        result = await _call_tool(tool, {"verse_key": verse_key})
        if result:
            return result
    return None


async def fetch_all_verse_context(verse_key: str) -> dict:
    """
    Fetch all available context for a verse from MCP in parallel.
    Returns whatever succeeded; gracefully handles partial failures.
    """
    results = await asyncio.gather(
        get_verse_data(verse_key),
        get_word_analysis(verse_key),
        get_mcp_tafseer(verse_key),
        get_mcp_translations(verse_key),
        return_exceptions=True,
    )

    def safe(r):
        return r if isinstance(r, dict) else None

    return {
        "verse":        safe(results[0]),
        "words":        safe(results[1]),
        "tafseer":      safe(results[2]),
        "translations": safe(results[3]),
    }
