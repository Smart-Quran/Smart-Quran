from pydantic_settings import BaseSettings
from functools import lru_cache
import secrets


class Settings(BaseSettings):
    database_url: str = "postgresql+asyncpg://postgres:password@localhost:5432/smart_quran"
    secret_key: str = secrets.token_hex(32)
    telegram_bot_token: str = ""
    quran_api_base: str = "https://api.quran.com/api/v4"
    # Optional — Verse Insights works without this
    anthropic_api_key: str = ""
    allowed_origins: str = "http://localhost:3000"
    environment: str = "development"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 60 * 24 * 30  # 30 days

    @property
    def resolved_database_url(self) -> str:
        url = self.database_url
        if "supabase.co" in url and "ssl" not in url:
            url += "?ssl=require"
        return url

    @property
    def origins_list(self) -> list[str]:
        return [o.strip() for o in self.allowed_origins.split(",")]

    @property
    def ai_enhanced(self) -> bool:
        """True when Claude enhancement is available."""
        return bool(self.anthropic_api_key)

    def validate_production(self) -> None:
        if self.environment == "production":
            if not self.telegram_bot_token:
                raise RuntimeError("TELEGRAM_BOT_TOKEN is required in production")
            if len(self.secret_key) < 32:
                raise RuntimeError("SECRET_KEY too short — run: python -c \"import secrets; print(secrets.token_hex(32))\"")

    class Config:
        env_file = ".env"


@lru_cache()
def get_settings() -> Settings:
    s = Settings()
    s.validate_production()
    return s
