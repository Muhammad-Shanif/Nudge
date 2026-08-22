from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

ENV_FILE = Path(__file__).resolve().parent / ".env"


class Settings(BaseSettings):
    # Project Settings -> API in the Supabase dashboard
    supabase_url: str
    supabase_key: str  # use the service_role key here — backend only, never expose to a browser/frontend

    model_config = SettingsConfigDict(
        env_file=ENV_FILE
    )


settings = Settings()
