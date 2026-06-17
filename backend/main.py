from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi.errors import RateLimitExceeded
from starlette.middleware.base import BaseHTTPMiddleware
from contextlib import asynccontextmanager
import logging

from config import get_settings
from database import init_db, get_db
from middleware.rate_limit import limiter
from routers import auth, quran, ai, user
from services.quran_service import close_client
from sqlalchemy import text, delete as sql_delete
from sqlalchemy.ext.asyncio import AsyncSession, AsyncEngine
from fastapi import Depends
from datetime import datetime, timezone

settings = get_settings()
logging.basicConfig(
    level=logging.INFO if settings.environment == "production" else logging.DEBUG,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)
logger = logging.getLogger("smart_quran")


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting Smart Quran API [%s]", settings.environment)
    await init_db()
    try:
        from models.revoked_token import RevokedToken
        from database import AsyncSessionLocal
        async with AsyncSessionLocal() as session:
            await session.execute(
                sql_delete(RevokedToken).where(
                    RevokedToken.expires_at < datetime.now(tz=timezone.utc)
                )
            )
            await session.commit()
        logger.info("Expired revoked tokens purged")
    except Exception as e:
        logger.warning("Could not purge revoked tokens: %s", e)

    # Purge guest accounts older than 7 days to prevent DB bloat
    try:
        from models.user import User
        from datetime import timedelta
        async with AsyncSessionLocal() as session:
            cutoff = datetime.now(tz=timezone.utc) - timedelta(days=7)
            await session.execute(
                sql_delete(User).where(
                    User.is_guest == True,  # noqa: E712
                    User.created_at < cutoff,
                )
            )
            await session.commit()
        logger.info("Old guest accounts purged")
    except Exception as e:
        logger.warning("Could not purge guest accounts: %s", e)

    yield
    await close_client()
    logger.info("Shutdown complete")


app = FastAPI(
    title="Smart Quran API",
    version="1.0.0",
    docs_url="/docs" if settings.environment == "development" else None,
    redoc_url=None,
    lifespan=lifespan,
)

# ── Rate limiter ──────────────────────────────────────────────────────────────
app.state.limiter = limiter


@app.exception_handler(RateLimitExceeded)
async def rate_limit_handler(request: Request, exc: RateLimitExceeded):
    return JSONResponse(status_code=429, content={"detail": "Too many requests"})


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error: %s %s", request.method, request.url.path)
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


# ── Security headers ──────────────────────────────────────────────────────────
class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-XSS-Protection"] = "1; mode=block"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "geolocation=(), camera=(), microphone=()"
        if settings.environment == "production":
            response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
        return response


# ── Body size limit ───────────────────────────────────────────────────────────
class RequestSizeLimitMiddleware(BaseHTTPMiddleware):
    MAX_BODY = 1024 * 1024  # 1 MB

    async def dispatch(self, request: Request, call_next):
        cl = request.headers.get("content-length")
        if cl and int(cl) > self.MAX_BODY:
            return JSONResponse(status_code=413, content={"detail": "Request too large"})
        return await call_next(request)


app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(RequestSizeLimitMiddleware)

# ── CORS ──────────────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type"],
    expose_headers=["X-RateLimit-Limit", "X-RateLimit-Remaining"],
)

# ── Routers ───────────────────────────────────────────────────────────────────
app.include_router(auth.router)
app.include_router(quran.router)
app.include_router(ai.router)
app.include_router(user.router)


@app.get("/health", include_in_schema=False)
async def health(db: AsyncSession = Depends(get_db)):
    try:
        await db.execute(text("SELECT 1"))
        db_status = "ok"
    except Exception:
        db_status = "unreachable"
    return {
        "status": "ok" if db_status == "ok" else "degraded",
        "db": db_status,
        "version": "1.0.0",
        "env": settings.environment,
    }
