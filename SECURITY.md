# Security Model

## Authentication
- Telegram initData validated with HMAC-SHA256 (official Telegram spec)
- Replay window: **5 minutes** — initData older than 5 min is rejected
- JWT tokens signed with HS256, 30-day expiry
- Guest sessions are restricted — cannot access audio, AI, or bookmarks

## Access Control

| Endpoint group         | Public | Guest token | Telegram login |
|------------------------|--------|-------------|----------------|
| Surah / Ayah browsing  | ✅     | ✅          | ✅             |
| Search                 | ✅     | ✅          | ✅             |
| Tafseer                | ✅     | ✅          | ✅             |
| Audio recitation       | ❌     | ❌          | ✅             |
| Verse Insights (AI)    | ❌     | ❌          | ✅             |
| Bookmarks / Last read  | ❌     | ✅          | ✅             |

## Rate Limits
- Global: 200 req/min per IP
- Auth endpoints: 20/min (Telegram), 10/min (Guest)
- Search: 60/min
- AI/Insights: 15/min per token prefix
- Bookmark write: 30/min
- Public Quran reads: 120/min

## Input Validation
- All verse keys validated: format `^\\d{1,3}:\\d{1,3}$`, range surah 1-114 ayah 1-286
- Search query: 2-100 chars, control characters stripped
- AI inputs: length-capped (2000/3000 chars), injection pattern detection
- Request body max: 1 MB
- String fields in user table: length-capped before DB write

## Transport Security
- HTTPS enforced in production (HSTS: max-age=31536000)
- CORS restricted to configured origins only
- Security headers on every response: X-Frame-Options, X-Content-Type-Options, XSS-Protection, Referrer-Policy

## Secrets
- Never commit `.env` — it is gitignored
- `SECRET_KEY` must be set **once** in Render and never rotated (rotating invalidates all JWTs)
- Generate with: `python -c "import secrets; print(secrets.token_hex(32))"`
- `ANTHROPIC_API_KEY` is optional — platform works without it

## Token Revocation
- Every JWT contains a unique `jti` (JWT ID) claim
- On logout, the `jti` is written to the `revoked_tokens` table in Postgres
- Every authenticated request checks the revocation table — stolen tokens are immediately invalidated on logout
- Expired JTIs are purged from the table on each server startup
- The revocation table is indexed on `jti` (primary key) and `user_id` for fast lookups

## Known Limitations
- No 2FA beyond Telegram's own auth
- MCP data source (mcp.quran.ai) is third-party — unavailability degrades Insights but never breaks the platform

## Reporting Vulnerabilities
Open a private GitHub issue or email the maintainer directly.
