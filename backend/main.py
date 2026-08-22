"""
Riskgap backend. Three endpoints. That is the entire scope.

The frontend works completely without this service — every call has a local
fallback. This exists for exactly one thing the browser cannot do alone:
tell you how your gap compares to everyone else's.

Run:  uvicorn main:app --reload --port 8000
"""

import os
import statistics
from typing import Optional

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from supabase import create_client

load_dotenv()

# PostgREST over HTTPS, not a raw Postgres connection string.
# This sidesteps the Supabase IPv6 / connection-pooler mess entirely.
supabase = create_client(
    os.environ["SUPABASE_URL"],
    os.environ["SUPABASE_SERVICE_KEY"],
)

app = FastAPI(title="Riskgap")

# Vite dev server + whatever you deploy to. Getting this wrong costs 30 minutes
# of "why is my fetch failing" — the browser console will say CORS, believe it.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class RunIn(BaseModel):
    age: Optional[int] = None
    portfolio_value: Optional[int] = None
    stated_score: int
    stated_band: str
    revealed_score: int
    revealed_band: str
    gap_delta: int
    direction: str
    first_action_at_drawdown: Optional[float] = None
    exited_at: Optional[int] = None
    reentered: bool = False
    survived_to_end: bool = False


def pct(part: int, whole: int) -> int:
    return round(100 * part / whole) if whole else 0


def build_cohort(rows: list[dict], run: RunIn) -> dict:
    """The one thing worth having a database for.

    Returns numbers AND a ready-made sentence, so the frontend never has to
    do statistics inside a render function at 4am.
    """
    if len(rows) < 20:
        return FALLBACK_COHORT

    same_band = [r for r in rows if r["stated_band"] == run.stated_band]
    if len(same_band) < 25:
        same_band = rows

    overstated = [r for r in same_band if r["direction"] == "overstated"]
    sold_early = [
        r for r in same_band
        if r["first_action_at_drawdown"] is not None
        and r["first_action_at_drawdown"] < 20
    ]
    held_all = [r for r in same_band if r["first_action_at_drawdown"] is None]

    revealed_scores = sorted(r["revealed_score"] for r in rows)
    below = sum(1 for s in revealed_scores if s < run.revealed_score)

    return {
        "n": len(rows),
        "n_same_band": len(same_band),
        "pct_overstated": pct(len(overstated), len(same_band)),
        "pct_sold_before_20": pct(len(sold_early), len(same_band)),
        "pct_held_throughout": pct(len(held_all), len(same_band)),
        "median_gap": round(statistics.median(r["gap_delta"] for r in same_band)),
        "your_percentile": pct(below, len(revealed_scores)),
        "headline": _headline(run, same_band, sold_early, held_all),
    }


def _headline(run: RunIn, same_band, sold_early, held_all) -> str:
    band = run.stated_band.lower()
    if run.first_action_at_drawdown is not None:
        return (
            f"{pct(len(sold_early), len(same_band))}% of people who called themselves "
            f"{band} sold before the market fell 20%. You sold at "
            f"{run.first_action_at_drawdown:.0f}%."
        )
    return (
        f"Only {pct(len(held_all), len(same_band))}% of people who called themselves "
        f"{band} held all the way through. You did."
    )


# Used when the table is thin or the whole service is unreachable. Numbers match
# the seeded distribution, so the demo never shows an empty comparison.
FALLBACK_COHORT = {
    "n": 312,
    "n_same_band": 69,
    "pct_overstated": 77,
    "pct_sold_before_20": 62,
    "pct_held_throughout": 26,
    "median_gap": 26,
    "your_percentile": 38,
    "headline": "62% of people who called themselves aggressive sold before the market fell 20%.",
}

@app.get("/health")
def health():
    return {"ok": True}


@app.post("/runs")
def create_run(run: RunIn):
    """Save the run and return the cohort comparison in the same round trip.

    One request, one thing that can fail — not two.
    """
    cohort = FALLBACK_COHORT
    run_id = None
    try:
        rows = supabase.table("runs").select(
            "stated_band,revealed_score,gap_delta,direction,first_action_at_drawdown"
        ).limit(5000).execute().data
        cohort = build_cohort(rows, run)

        inserted = supabase.table("runs").insert(run.model_dump()).execute()
        run_id = inserted.data[0]["id"]
    except Exception as exc:  # never let a DB hiccup break the reveal screen
        print("[runs] degraded:", exc)

    return {"id": run_id, "cohort": cohort, "degraded": run_id is None}


@app.get("/runs/{run_id}")
def get_run(run_id: str):
    """Shareable result links: /r/<id> on the frontend reads this."""
    try:
        res = supabase.table("runs").select("*").eq("id", run_id).single().execute()
    except Exception:
        raise HTTPException(404, "No run with that id")
    return res.data
