from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "Medajal AI"
    app_env: str = "development"
    api_prefix: str = "/api"
    database_url: str = "postgresql+psycopg://USERNAME:PASSWORD@127.0.0.1:5432/medajal_ai"
    jwt_secret: str = "change-this-in-real-env"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 1440
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000"
    ai_provider: str = "none"
    ai_api_key: str = ""
    ai_model: str = ""
    ai_base_url: str = ""
    report_output_dir: str = "./generated_reports"

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    def validate_runtime(self) -> None:
        weak = {"", "change-this-in-real-env", "your_jwt_secret_here", "default_secret"}
        is_test = self.app_env.lower() == "test"
        if not is_test and not self.database_url.startswith("postgresql+psycopg://"):
            raise RuntimeError(
                "DATABASE_URL must use PostgreSQL for runtime. Expected format: "
                "postgresql+psycopg://USERNAME:PASSWORD@127.0.0.1:5432/DATABASE_NAME"
            )
        if self.app_env.lower() == "production" and (self.jwt_secret in weak or len(self.jwt_secret) < 32):
            raise RuntimeError("JWT_SECRET must be set to a strong secret in production.")


@lru_cache
def get_settings() -> Settings:
    settings = Settings()
    settings.validate_runtime()
    return settings
