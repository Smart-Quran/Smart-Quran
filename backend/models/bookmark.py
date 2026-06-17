from sqlalchemy import Column, BigInteger, String, DateTime, ForeignKey, UniqueConstraint
from sqlalchemy.sql import func
from database import Base


class Bookmark(Base):
    __tablename__ = "bookmarks"

    id         = Column(BigInteger, primary_key=True, autoincrement=True)
    user_id    = Column(BigInteger, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    verse_key  = Column(String(16), nullable=False)
    surah_id   = Column(BigInteger, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    __table_args__ = (UniqueConstraint("user_id", "verse_key", name="uq_bookmark"),)


class LastRead(Base):
    __tablename__ = "last_read"

    user_id    = Column(BigInteger, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    verse_key  = Column(String(16), nullable=False)
    surah_id   = Column(BigInteger, nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
