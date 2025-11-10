"""Configuration management for the scraper."""
import os
from pydantic import BaseModel, Field
from dotenv import load_dotenv

load_dotenv()


class Config(BaseModel):
    """Application configuration."""

    database_url: str = Field(
        default_factory=lambda: os.getenv(
            "DATABASE_URL",
            "postgresql://jobscraper:devpassword@localhost:5432/jobs"
        )
    )

    hiring_cafe_days_back: int = Field(
        default_factory=lambda: int(os.getenv("HIRING_CAFE_DAYS_BACK", "60"))
    )

    search_query: str = Field(
        default_factory=lambda: os.getenv("SEARCH_QUERY", "")
    )

    retry_attempts: int = Field(
        default_factory=lambda: int(os.getenv("RETRY_ATTEMPTS", "3"))
    )

    page_size: int = 40  # hiring.cafe uses 40

    hiring_cafe_url: str = "https://hiring.cafe"
    hiring_cafe_api: str = "https://hiring.cafe/api/search-jobs"


config = Config()
