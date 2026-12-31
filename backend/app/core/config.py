from pathlib import Path
from typing import Literal

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

PROJECT_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    # Application
    APP_NAME: str = "VaxInfo"
    APP_ENV: Literal["development", "test", "production"] = "development"
    DEBUG: bool = False
    SQL_ECHO: bool = False

    # PostgreSQL
    DB_HOST: str = "localhost"
    DB_PORT: int = 5432
    DB_NAME: str = "vaccine_ai"
    DB_USER: str = "postgres"
    DB_PASSWORD: str | None = None
    DB_SSL_MODE: str = "prefer"
    # Hosted PostgreSQL providers such as Neon expose a complete connection URL.
    # Keep the DB_* fields as a local-development fallback.
    DATABASE_URL: str | None = None

    # Authentication and security
    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    JWT_ISSUER: str = "VaxInfo-api"
    JWT_AUDIENCE: str = "VaxInfo-mobile"
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30
    PASSWORD_RESET_EXPIRE_MINUTES: int = 30
    INVITATION_EXPIRE_HOURS: int = 24
    EMAIL_VERIFICATION_EXPIRE_MINUTES: int = 10
    LOGIN_CODE_EXPIRE_MINUTES: int = 10
    LOGIN_CODE_MAX_ATTEMPTS: int = 5
    ALLOW_COMMUNITY_REGISTRATION: bool = True

    # Email delivery
    # Leave unset when the native mobile deep link is the only client entry point.
    ACCOUNT_ACTION_BASE_URL: str | None = None
    MOBILE_DEEP_LINK_BASE_URL: str | None = "VaxInfo://"
    SMTP_HOST: str | None = None
    SMTP_PORT: int = 587
    SMTP_USER: str | None = None
    SMTP_PASSWORD: str | None = None
    SMTP_FROM: str | None = None
    SMTP_USE_TLS: bool = True

    # Expo push delivery. Keep disabled until the deployment explicitly opts in.
    REDIS_URL: str | None = None
    OTEL_EXPORTER_OTLP_TRACES_ENDPOINT: str | None = None
    EXPO_PUSH_ENABLED: bool = False
    EXPO_PUSH_URL: str = "https://exp.host/--/api/v2/push/send"
    EXPO_PUSH_TIMEOUT_SECONDS: float = 10.0

    # Rate limiting
    RATE_LIMIT_ENABLED: bool = True
    LOGIN_RATE_LIMIT: int = 10
    REGISTER_RATE_LIMIT: int = 5
    INVITATION_RATE_LIMIT: int = 10
    RESET_RATE_LIMIT: int = 5
    NARRATIVE_RATE_LIMIT: int = 10
    GUEST_EXPERT_QUESTIONS_ENABLED: bool = False
    GUEST_QUESTION_TRACKING_ENABLED: bool = False
    GUEST_EMAIL_ALERTS_ENABLED: bool = False
    GUEST_CASE_FOLLOWUP_ENABLED: bool = False
    NARRATIVE_TRACK_RATE_LIMIT: int = 10
    ARTICLE_REPORT_RATE_LIMIT: int = 5
    QUESTION_RATE_LIMIT: int = 10
    ANALYSIS_RATE_LIMIT: int = 10
    RATE_LIMIT_WINDOW_SECONDS: int = 60
    RATE_LIMIT_CLEANUP_BATCH_SIZE: int = 500
    RATE_LIMIT_CLEANUP_MAX_BATCHES: int = 10

    # Browser clients are optional; native mobile clients do not need CORS.
    CORS_ALLOWED_ORIGINS: str = ""

    # Phase 5 analytical artifacts. Paths may be absolute or relative to the
    # repository/deployment project root.
    ANALYSIS_MODEL_PATH: str = str(
        PROJECT_ROOT / "models/archive/external_vaccine_hesitancy/models/phase3/model_pipeline.joblib"
    )
    ANALYSIS_PHASE2_DATASET_PATH: str = str(
        PROJECT_ROOT
        / "data/archive/legacy_external_vaccine_hesitancy/processed/phase2/cleaned_dataset.csv"
    )
    ANALYSIS_PHASE2_SUMMARY_PATH: str = str(
        PROJECT_ROOT
        / "data/archive/legacy_external_vaccine_hesitancy/processed/phase2/phase2_summary.json"
    )
    ANALYSIS_PHASE3_SUMMARY_PATH: str = str(
        PROJECT_ROOT
        / "models/archive/external_vaccine_hesitancy/models/phase3/phase3_summary.json"
    )
    ANALYSIS_PHASE4_GLOBAL_PATH: str = str(
        PROJECT_ROOT
        / "models/archive/external_vaccine_hesitancy/models/phase4/global_explanation.json"
    )
    ANALYSIS_PHASE4_SUMMARY_PATH: str = str(
        PROJECT_ROOT / "models/archive/external_vaccine_hesitancy/models/phase4/phase4_summary.json"
    )
    ANALYSIS_BACKGROUND_ROWS: int = 64
    ANALYSIS_MAX_TEXT_LENGTH: int = 5000
    ANALYSIS_TOP_K_MAX: int = 20

    # Authoritative VaxInfo package and locally trained retrieval/classification
    # artifacts.  This package is the source used by the question-answering flow.
    VAXINFO_DATASET_ROOT: str = str(
        PROJECT_ROOT / "data/authoritative/VaxInfo_Dataset"
    )
    VAXINFO_MODEL_DIR: str = str(PROJECT_ROOT / "models/vaxinfo")
    VAXINFO_MIN_RETRIEVAL_SCORE: float = 0.08

    # LLM question-answering providers. Keys are optional; providers without a
    # key are skipped and the configured order is used for automatic failover.
    LLM_ENABLED: bool = True
    LLM_PROVIDER_ORDER: str = "nvidia,openai,gemini,groq,openrouter"
    LLM_TIMEOUT_SECONDS: float = 30.0
    # Prevent sequential provider failures from keeping a mobile request open
    # for multiple provider timeout windows.
    LLM_TOTAL_TIMEOUT_SECONDS: float = 15.0
    LLM_MAX_OUTPUT_TOKENS: int = 1800
    NVIDIA_API_KEY: str | None = None
    NVIDIA_BASE_URL: str = "https://integrate.api.nvidia.com/v1"
    NVIDIA_MODEL: str = "nvidia/nemotron-3.5-bolt-e4b"
    OPENAI_API_KEY: str | None = None
    OPENAI_BASE_URL: str = "https://api.openai.com/v1"
    OPENAI_MODEL: str = "gpt-4o-mini"
    GEMINI_API_KEY: str | None = None
    GEMINI_MODEL: str = "gemini-flash-lite-latest"
    GROQ_API_KEY: str | None = None
    GROQ_BASE_URL: str = "https://api.groq.com/openai/v1"
    GROQ_MODEL: str = "openai/gpt-oss-20b"
    OPENROUTER_API_KEY: str | None = None
    OPENROUTER_BASE_URL: str = "https://openrouter.ai/api/v1"
    OPENROUTER_MODEL: str = "particle-ai/particle-1:free"
    OPENROUTER_SITE_URL: str = "https://VaxInfo.local"

    model_config = SettingsConfigDict(
        env_file=PROJECT_ROOT / ".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    @model_validator(mode="after")
    def validate_security_settings(self):
        if len(self.SECRET_KEY) < 32:
            raise ValueError("SECRET_KEY must contain at least 32 characters")
        if not self.DATABASE_URL and not self.DB_PASSWORD:
            raise ValueError("DATABASE_URL or DB_PASSWORD must be configured")
        if self.ALGORITHM != "HS256":
            raise ValueError("Only the configured HS256 JWT algorithm is supported")
        if self.APP_ENV == "production" and self.DEBUG:
            raise ValueError("DEBUG must be false in production")
        if self.APP_ENV == "production" and self.DB_SSL_MODE != "require":
            raise ValueError("DB_SSL_MODE must be require in production")
        if self.APP_ENV == "production" and (not self.SMTP_HOST or not self.SMTP_FROM):
            raise ValueError("SMTP_HOST and SMTP_FROM are required in production")
        if self.APP_ENV == "production" and not self.SMTP_USE_TLS:
            raise ValueError("SMTP_USE_TLS must be true in production")
        if self.APP_ENV == "production":
            if self.ACCOUNT_ACTION_BASE_URL and not self.ACCOUNT_ACTION_BASE_URL.startswith(
                "https://"
            ):
                raise ValueError("ACCOUNT_ACTION_BASE_URL must use HTTPS in production")
            if not self.ACCOUNT_ACTION_BASE_URL and not self.MOBILE_DEEP_LINK_BASE_URL:
                raise ValueError(
                    "At least one account action URL must be configured in production"
                )
        if self.APP_ENV == "production" and not self.RATE_LIMIT_ENABLED:
            raise ValueError("RATE_LIMIT_ENABLED must be true in production")
        if self.LLM_TIMEOUT_SECONDS <= 0:
            raise ValueError("LLM_TIMEOUT_SECONDS must be positive")
        if self.LLM_TOTAL_TIMEOUT_SECONDS <= 0:
            raise ValueError("LLM_TOTAL_TIMEOUT_SECONDS must be positive")
        if self.LLM_MAX_OUTPUT_TOKENS < 128:
            raise ValueError("LLM_MAX_OUTPUT_TOKENS must be at least 128")
        return self


settings = Settings()
