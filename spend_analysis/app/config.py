from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # Project Settings -> API in the Supabase dashboard
    supabase_url: str
    supabase_key: str  # use the service_role key here — backend only, never expose to a browser/frontend

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
