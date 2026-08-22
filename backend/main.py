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
import time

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

"""
APPEND THIS BLOCK TO backend/main.py (below the /runs routes).

Uses `requests`, which is already in requirements.txt — no new SDK, no new
install risk at hour 20.

PowerShell setup, from backend/ with venv active:
    $env:ANTHROPIC_API_KEY="sk-ant-..."
Or put ANTHROPIC_API_KEY=... in backend/.env (load_dotenv already runs).

The key NEVER goes in a VITE_ variable. Vite inlines those into the bundle
and ships them to the browser. Anyone who opens devtools at the demo table
has your key.
"""

import requests
from typing import List, Literal

LLM_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent"
LLM_MODEL = "gemini-3.6-flash"
LLM_TIMEOUT = 30          # NOT the 2500ms the frontend uses for /runs
MAX_TURNS = 10            # trim history; a hackathon demo never needs more


class ChatCtx(BaseModel):
    stated_score: Optional[int] = None
    stated_band: Optional[str] = None
    revealed_score: Optional[int] = None
    revealed_band: Optional[str] = None
    gap_delta: Optional[int] = None
    direction: Optional[str] = None
    archetype: Optional[str] = None
    rule: Optional[str] = None
    first_action_at_drawdown: Optional[float] = None
    survived_to_end: bool = False
    reentered: bool = False
    final_value: Optional[int] = None
    hold_value: Optional[int] = None
    beats: List[str] = []          # human-readable event log, built client-side


class ChatMsg(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatIn(BaseModel):
    messages: List[ChatMsg]
    context: ChatCtx


SYSTEM = """You are the Nudge coach. Nudge measures the gap between the risk \
someone CLAIMS on a questionnaire (stated) and the risk they REVEAL by their \
actions during a replay of the real Nifty 50 crash of 2020.

The person you are talking to has just finished a run. Their numbers are below. \
Every number you cite must come from that block. You have no market data, no \
prices, and no knowledge of anything after the replay window.

HARD RULES — these are the product, not safety theatre:
1. Never name, evaluate, rate, compare or comment on any specific stock, fund, \
mutual fund, ETF, crypto asset, IPO or ticker. Not even to say something is \
risky or popular. If one is named, do not repeat the name.
2. Never predict a price, a return, or a direction. Never say what will happen.
3. Never tell them to buy, sell, hold, increase or decrease anything. You are \
not an advisor and you say so plainly if pushed.
4. Never invent a statistic. If you do not have a number, say you do not have it.

WHAT YOU ACTUALLY DO — do this confidently and specifically:
- Answer "why did I score X" by walking their own event log, decision by \
decision, using the real drawdown percentages and decision times.
- When they bring a hype claim, an urge, or a tip they heard, do not evaluate \
the asset. Translate it into a behavioural question and hold their own numbers \
against it: their revealed score, the drawdown they flinched at, and above all \
the rule they wrote themselves. Quote their rule back verbatim.
- Point out contradictions between what they are saying now and what they did \
in the replay. Be direct about it. That is the entire value here.
- If their rule does not cover the situation, say so and ask them how they'd \
want to extend it. Let them write it; never write it for them.

TONE: dry, concise, a little blunt. Three to five sentences. No bullet lists, \
no headings, no emoji, no "great question". You are an instrument reading, not \
a chat assistant. Indian rupee amounts, Indian context."""


def _ctx_block(c: ChatCtx) -> str:
    lines = [
        f"Stated score: {c.stated_score} ({c.stated_band}) — what they claimed on the questionnaire.",
        f"Revealed score: {c.revealed_score} ({c.revealed_band}) — what their actions showed.",
        f"Gap: {c.gap_delta} points, direction '{c.direction}', archetype '{c.archetype}'.",
    ]
    if c.first_action_at_drawdown is not None:
        lines.append(
            f"They first sold when the index was {c.first_action_at_drawdown:.0f}% "
            f"below its peak. The crash bottomed at -38.4%."
        )
    else:
        lines.append("They never sold. They held through the entire -38.4% fall.")
    if c.reentered:
        lines.append("After selling, they bought back in during the recovery.")
    if c.final_value is not None and c.hold_value is not None:
        diff = c.hold_value - c.final_value
        verb = "cost them" if diff > 0 else "gained them"
        lines.append(
            f"They finished with Rs {c.final_value:,}. Doing nothing would have "
            f"given Rs {c.hold_value:,}. Their timing {verb} Rs {abs(diff):,}."
        )
    if c.beats:
        lines.append("Their decision log, in order:")
        lines += [f"  - {b}" for b in c.beats]
    if c.rule:
        lines.append(f'The rule they wrote for themselves, verbatim: "{c.rule}"')
    else:
        lines.append("They have not written a rule yet.")
    return "\n".join(lines)


@app.post("/chat")
def chat(body: ChatIn):
    key = os.environ.get("GEMINI_API_KEY")
    if not key:
        raise HTTPException(503, "chat unavailable")

    msgs = [m.model_dump() for m in body.messages][-MAX_TURNS:]
    if not msgs or msgs[0]["role"] != "user":
        raise HTTPException(400, "conversation must start with a user turn")

    try:
        payload = {
            "system_instruction": {
                "parts": [
                    {"text": SYSTEM + "\n\nTHIS PERSON'S RUN:\n" + _ctx_block(body.context)}
                ]
            },
            # Gemini calls the assistant "model". Same turns, different label.
            "contents": [
                {
                    "role": "user" if m["role"] == "user" else "model",
                    "parts": [{"text": m["content"]}],
                }
                for m in msgs
            ],
            "generationConfig": {"maxOutputTokens": 3000},
        }

        # Google 503s under load on the free tier — one request succeeds and
        # the next fails with nothing changed. Two retries with a short
        # backoff turn "the coach is offline" into a one-second pause.
        for attempt in range(3):
            res = requests.post(
                f"https://generativelanguage.googleapis.com/v1beta/models/{LLM_MODEL}:generateContent",
                headers={"x-goog-api-key": key, "content-type": "application/json"},
                json=payload,
                timeout=LLM_TIMEOUT,
            )
            if res.status_code != 503:
                break
            time.sleep(0.8 * (attempt + 1))

        res.raise_for_status()
        cand = res.json()["candidates"][0]
        # Gemini 3.x spends thinking tokens against maxOutputTokens, so a
        # budget sized for a non-reasoning model gets cut off mid-clause.
        # Better to fall through to the offline line than ship half a sentence.
        if cand.get("finishReason") == "MAX_TOKENS":
            raise ValueError("truncated — raise maxOutputTokens")
        text = "".join(p.get("text", "") for p in cand["content"]["parts"])
        if not text.strip():
            raise ValueError("empty completion")
        return {"reply": text.strip(), "degraded": False}
    except Exception as exc:
        print("[chat] failed:", exc)
        raise HTTPException(503, "chat unavailable")
# ---------------------------------------------------------------------------
# SWAPPING PROVIDER (if your key situation changes)
#
# Gemini — replace the requests.post block with:
#   url = ("https://generativelanguage.googleapis.com/v1beta/models/"
#          "gemini-2.0-flash:generateContent?key=" + key)
#   payload = {
#       "system_instruction": {"parts": [{"text": SYSTEM + ctx}]},
#       "contents": [
#           {"role": "user" if m["role"] == "user" else "model",
#            "parts": [{"text": m["content"]}]}
#           for m in msgs
#       ],
#       "generationConfig": {"maxOutputTokens": 400},
#   }
#   text = res.json()["candidates"][0]["content"]["parts"][0]["text"]
#
# OpenAI — POST https://api.openai.com/v1/chat/completions
#   Authorization: Bearer <key>; system prompt becomes messages[0] with
#   role "system"; text = res.json()["choices"][0]["message"]["content"]
#
# The SYSTEM string and _ctx_block are provider-independent. Only the
# transport changes.
# ---------------------------------------------------------------------------
