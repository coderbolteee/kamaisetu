from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    app_name: str = "KamaiSetu API"
    app_env: str = "development"
    app_version: str = "0.1.0"
    frontend_url: str = "http://localhost:5173"

    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""
    supabase_jwt_secret: str = ""
    demo_jwt_secret: str = "kamaisetu-local-judge-demo-secret-key-32bytes"

    llm_provider: str = "mock"
    llm_api_key: str = ""
    vapid_public_key: str = ""
    vapid_private_key: str = ""
    vapid_subject: str = "mailto:support@kamaisetu.in"
    referral_rewards_enabled: bool = False
    sentry_dsn: str = ""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
