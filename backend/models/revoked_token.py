from sqlalchemy import Column, String, DateTime, BigInteger
from sqlalchemy.sql import func
from database import Base


class RevokedToken(Base):
    __tablename__ = "revoked_tokens"

    jti        = Column(String(64), primary_key=True)   # JWT ID
    user_id    = Column(BigInteger, nullable=False, index=True)
    revoked_at = Column(DateTime(timezone=True), server_default=func.now())
    expires_at = Column(DateTime(timezone=True), nullable=False)  # so we can clean up
