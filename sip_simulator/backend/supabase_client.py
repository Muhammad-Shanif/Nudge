import os
from functools import lru_cache

from supabase import create_client, Client

SUPABASE_URL = os.environ.get("SUPABASE_URL")
SUPABASE_KEY = os.environ.get("SUPABASE_SERVICE_KEY")  # server-side key, never exposed to the frontend


@lru_cache
def get_supabase() -> Client | None:
    """Lazily creates the Supabase client. Returns None if env vars aren't set,
    so the API can still run (saving/history just gets disabled) without a DB."""
    if not SUPABASE_URL or not SUPABASE_KEY:
        return None
    return create_client(SUPABASE_URL, SUPABASE_KEY)
