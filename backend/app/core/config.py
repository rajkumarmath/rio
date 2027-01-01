from typing import Optional
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    # Database
    DATABASE_URL: str = "postgresql+psycopg2://postgres:postgres@localhost:5432/alumnidb"
    
    # Environment & Security
    ENVIRONMENT: str = "production"
    SECRET_KEY: str = "placeholder_secret_key_change_in_production_32chars"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 24 hours (alumni)
    ADMIN_ACCESS_TOKEN_EXPIRE_MINUTES: int = 120  # 2 hours (admin)
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30

    # Webhooks (optional; disabled if empty)
    WEBHOOK_URL: Optional[str] = None
    WEBHOOK_SECRET: str = ""

    # CORS
    FRONTEND_URL: str = "http://localhost:3000"
    BACKEND_CORS_ORIGINS: str = ""

    # Optional Email Configuration (Brevo HTTPS API preferred on Render, SMTP fallback)
    BREVO_API_KEY: Optional[str] = None
    SMTP_HOST: Optional[str] = None
    SMTP_PORT: int = 587
    SMTP_USER: Optional[str] = None
    SMTP_PASSWORD: Optional[str] = None
    SMTP_FROM_EMAIL: Optional[str] = None

    # Optional GitHub & LinkedIn Enrichment / OAuth
    GITHUB_TOKEN: Optional[str] = None
    PROXYCURL_API_KEY: Optional[str] = None
    SERPAPI_KEY: Optional[str] = None
    LINKEDIN_CLIENT_ID: Optional[str] = None
    LINKEDIN_CLIENT_SECRET: Optional[str] = None
    LINKEDIN_REDIRECT_URI: Optional[str] = None
    
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

settings = Settings()
