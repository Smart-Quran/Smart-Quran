import httpx
from config import get_settings

settings = get_settings()

BASE = settings.quran_api_base
HEADERS = {"Accept": "application/json"}
TIMEOUT = 15.0  # increased from 10s — quran.com can be slow

# Shared client (reuse connections across requests)
_client: httpx.AsyncClient | None = None


def get_client() -> httpx.AsyncClient:
    global _client
    if _client is None or _client.is_closed:
        _client = httpx.AsyncClient(
            timeout=TIMEOUT,
            headers=HEADERS,
            limits=httpx.Limits(max_connections=20, max_keepalive_connections=10),
        )
    return _client


async def close_client():
    global _client
    if _client and not _client.is_closed:
        await _client.aclose()
        _client = None


async def _get(url: str, params: dict | None = None) -> dict:
    client = get_client()
    r = await client.get(url, params=params)
    r.raise_for_status()
    return r.json()


async def get_tafseer_list() -> dict:
    return await _get(f"{BASE}/resources/tafsirs")


async def get_tafseer(tafseer_id: int, verse_key: str) -> dict:
    return await _get(f"{BASE}/tafsirs/{tafseer_id}/by_ayah/{verse_key}")


async def get_reciters() -> dict:
    return await _get(f"{BASE}/resources/recitations")


async def get_ayah_audio(recitation_id: int, verse_key: str) -> dict:
    return await _get(f"{BASE}/recitations/{recitation_id}/by_ayah/{verse_key}")


async def get_surah_audio(recitation_id: int, surah_id: int) -> dict:
    return await _get(f"{BASE}/recitations/{recitation_id}/by_chapter/{surah_id}")


async def get_translations() -> dict:
    """All available translations from quran.com."""
    return await _get(f"{BASE}/resources/translations")


async def get_juzs() -> dict:
    return await _get(f"{BASE}/juzs")


async def get_juz_ayahs(juz_number: int, page: int = 1, translation_id: int = 131) -> dict:
    params = {
        "translations": translation_id,
        "page": page,
        "per_page": 50,
        "fields": "text_uthmani,verse_key,verse_number",
    }
    return await _get(f"{BASE}/verses/by_juz/{juz_number}", params)


async def get_verse_words(verse_key: str) -> dict:
    """
    Word-by-word data. Tries Quran MCP first for morphology,
    falls back to quran.com REST words endpoint.
    """
    # MCP attempt
    try:
        from services.mcp_client import get_word_analysis
        mcp_result = await get_word_analysis(verse_key)
        if mcp_result:
            return {"source": "mcp", "data": mcp_result}
    except Exception:
        pass

    # REST fallback
    params = {
        "words": "true",
        "word_fields": "text_uthmani,transliteration,translation,text_qpc_hafs",
        "fields": "text_uthmani",
    }
    data = await _get(f"{BASE}/verses/by_key/{verse_key}", params)
    words = data.get("verse", {}).get("words", [])
    return {"source": "rest", "data": words}


async def get_surahs() -> dict:
    return await _get(f"{BASE}/chapters")


async def get_surah(surah_id: int) -> dict:
    return await _get(f"{BASE}/chapters/{surah_id}")


async def get_ayahs(surah_id: int, page: int = 1, translation_id: int = 131) -> dict:
    params = {
        "translations": translation_id,
        "page": page,
        "per_page": 50,
        "fields": "text_uthmani,verse_key,verse_number",
    }
    return await _get(f"{BASE}/verses/by_chapter/{surah_id}", params)


async def search_quran(q: str, page: int = 1, translation_id: int = 131) -> dict:
    params = {"q": q, "page": page, "size": 20, "translations": translation_id}
    return await _get(f"{BASE}/search", params)


async def get_ayah(verse_key: str, translation_id: int = 131) -> dict:
    params = {
        "translations": translation_id,
        "fields": "text_uthmani,verse_key,verse_number",
    }
    return await _get(f"{BASE}/verses/by_key/{verse_key}", params)


# ── quranenc.com integration (Ethiopian + other languages) ───────────────────
QURANENC_BASE = "https://quranenc.com/api/v1"

# Verified Ethiopian language translations on quranenc.com
QURANENC_ETHIOPIAN = [
    {"key": "amharic_zain",  "name": "Amharic — Zain",          "language": "amharic"},
    {"key": "amharic_sadiq", "name": "Amharic — Muhammad Sadiq", "language": "amharic"},
    {"key": "oromo_haji",    "name": "Oromo (Afaan Oromoo)",     "language": "oromo"},
]


async def get_quranenc_ayah(translation_key: str, surah: int, ayah: int) -> dict:
    """
    Fetch a single ayah from quranenc.com.
    Completely isolated from the quran.com flow.
    Returns {'translation': str, 'footnotes': str, 'source': 'quranenc'}
    """
    data = await _get(
        f"{QURANENC_BASE}/translation/aya/{translation_key}/{surah}/{ayah}"
    )
    return {
        "translation": data.get("result", {}).get("translation", ""),
        "footnotes":   data.get("result", {}).get("footnotes", ""),
        "source":      "quranenc",
        "key":         translation_key,
    }
