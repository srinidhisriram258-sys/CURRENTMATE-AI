from pathlib import Path
from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent.parent
DEV_INSECURE_SECRET = "currentmate-dev-secret-key-change-in-production-2026"


class Settings(BaseSettings):
    APP_NAME: str = "CURRENTMATE AI"
    APP_VERSION: str = "1.0.0"
    APP_ENV: str = "development"  # development | production
    SECRET_KEY: str = DEV_INSECURE_SECRET
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    DATABASE_URL: str = f"sqlite:///{(BASE_DIR / 'currentmate.db').as_posix()}"
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    UPLOAD_DIR: str = str(BASE_DIR / "uploads")
    MAX_UPLOAD_MB: int = 10
    SEED_DEMO_DATA: bool = True

    # Future Authorized TNPDCL API configuration (not active by default)
    TNPDCL_API_BASE_URL: str = ""
    TNPDCL_CLIENT_ID: str = ""
    TNPDCL_CLIENT_SECRET: str = ""

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR.parent / ".env"),
        extra="ignore",
    )

    @model_validator(mode="after")
    def validate_production_secret(self) -> "Settings":
        if self.APP_ENV.lower() == "production":
            if not self.SECRET_KEY or self.SECRET_KEY == DEV_INSECURE_SECRET or len(self.SECRET_KEY) < 32:
                raise ValueError(
                    "In production (APP_ENV=production), SECRET_KEY must be set via environment variable "
                    "to a strong random string of at least 32 characters."
                )
        return self

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


settings = Settings()
Path(settings.UPLOAD_DIR).mkdir(parents=True, exist_ok=True)
