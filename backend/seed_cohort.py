"""
seed_cohort.py — generate a synthetic cohort of runs for Nudge's cohort line.

Usage (PowerShell, from backend/ with your venv active):

    $env:SUPABASE_URL="https://xxxx.supabase.co"
    $env:SUPABASE_SERVICE_KEY="eyJ..."

    python seed_cohort.py --dry-run     # prints the distribution, writes nothing
    python seed_cohort.py               # inserts into Supabase

Assumed columns on `runs`. If yours differ, edit row() at the bottom only.
    id                uuid  default gen_random_uuid()
    stated_score      int
    revealed_score    int
    delta             int
    direction         text    'overstated' | 'calibrated' | 'understated'
    exit_drawdown     numeric nullable   -- % drawdown at which they sold, null = never sold
    synthetic         boolean default false
    created_at        timestamptz
"""

import argparse
import os
import random
import sys
from datetime import datetime, timedelta, timezone

from pathlib import Path


def load_env():
    p = Path(__file__).with_name(".env")
    if not p.exists():
        return
    for line in p.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ[k.strip()] = v.strip().strip('"').strip("'")


load_env()

N_RUNS = 312           # matches the hardcoded fallback in lib/api.js
SEED = 7               # reproducible: same cohort every time you re-seed
MATCH_TOLERANCE = 12   # must match scoring.js

BATCH = 100

random.seed(SEED)


def clamp(x, lo=0, hi=100):
    return max(lo, min(hi, x))


# ---------------------------------------------------------------------------
# CHECK THESE TWO AGAINST src/lib/scoring.js BEFORE INSERTING.
# The band strings must match exactly, or your cohort GROUP BY stated_band
# splits into buckets the frontend never asks for.
# ---------------------------------------------------------------------------
BANDS = [(25, "Conservative"), (50, "Moderate"), (75, "Growth"), (100, "Aggressive")]
AGGRESSIVE_BAND = "Aggressive"


def band(score):
    for ceiling, name in BANDS:
        if score <= ceiling:
            return name
    return BANDS[-1][1]


def drawdown_to_day(drawdown_pct):
    """
    Approximate day index of the sell, given how deep the drawdown was.
    The Nifty 2020 slide ran roughly from day 30 to the trough near day 58.
    Approximate on purpose — swap for a real lookup against nifty2020.js
    if you ever need exit day to be exact.
    """
    frac = min(max(drawdown_pct / 38.0, 0.0), 1.0)
    return int(round(30 + frac * 28 + random.uniform(-2, 2)))


def make_run():
    """One synthetic participant."""
    # What people SAY. Self-reported risk skews moderate-to-aggressive.
    stated = clamp(round(random.gauss(62, 18)))

    # The gap. Overconfidence rises with self-declared appetite: the louder the
    # claim, the more likely behaviour fails to back it up.
    p_overstate = 0.36 + 0.46 * (stated / 100)   # ~0.36 at score 0 -> ~0.82 at 100

    r = random.random()
    if r < p_overstate:
        gap = random.gauss(30, 12)      # paper tigers: claimed nerve they didn't have
    elif r < p_overstate + 0.7 * (1 - p_overstate):
        gap = random.gauss(2, 6)        # calibrated
    else:
        gap = random.gauss(-22, 9)      # understated nerve: held more than they claimed

    revealed = clamp(round(stated - gap), 3, 97)
    delta = stated - revealed

    if delta > MATCH_TOLERANCE:
        direction = "overstated"
    elif delta < -MATCH_TOLERANCE:
        direction = "understated"
    else:
        direction = "calibrated"

    # Did they sell, and at what drawdown? Nifty 2020 bottomed near -38%.
    # Paper tigers bail early and shallow; understated-nerve users mostly hold.
    if direction == "overstated":
        sold = random.random() < 0.86
        depth = random.gauss(13, 4.5)
    elif direction == "calibrated":
        sold = random.random() < 0.34
        depth = random.gauss(23, 6)
    else:
        sold = random.random() < 0.10
        depth = random.gauss(30, 5)

    if sold:
        drawdown = round(min(max(depth, 3.0), 38.0), 1)
        exited_at = drawdown_to_day(drawdown)
        reentered = random.random() < 0.28
        survived = reentered
    else:
        drawdown = None
        exited_at = None
        reentered = False
        survived = True

    return {
        "age": random.choice([22, 24, 25, 26, 27, 29, 31, 33, 34, 36, 38, 41, 45, 52]),
        "portfolio_value": random.choice(
            [50_000, 100_000, 150_000, 250_000, 300_000, 500_000, 750_000, 1_000_000]
        ),
        "stated_score": stated,
        "stated_band": band(stated),
        "revealed_score": revealed,
        "revealed_band": band(revealed),
        "gap_delta": delta,
        "direction": direction,
        "first_action_at_drawdown": drawdown,
        "exited_at": exited_at,
        "reentered": reentered,
        "survived_to_end": survived,
    }


def stagger_created_at(i, n, days=11):
    """Spread rows over the past ~11 days so they don't all share one timestamp."""
    now = datetime.now(timezone.utc)
    offset_days = (1 - i / n) * days
    jitter = random.uniform(0, 20) * 3600
    return (now - timedelta(days=offset_days, seconds=jitter)).isoformat()


def summarise(runs):
    n = len(runs)
    by_dir = {}
    for r in runs:
        by_dir[r["direction"]] = by_dir.get(r["direction"], 0) + 1

    aggressive = [r for r in runs if r["stated_band"] == AGGRESSIVE_BAND]
    bailed_early = [
        r for r in aggressive
        if r["first_action_at_drawdown"] is not None
        and r["first_action_at_drawdown"] < 20
    ]
    pct = round(100 * len(bailed_early) / len(aggressive)) if aggressive else 0

    print(f"\n  n = {n}")
    for k in ("overstated", "calibrated", "understated"):
        c = by_dir.get(k, 0)
        print(f"  {k:<13} {c:>4}  ({round(100*c/n)}%)")

    print("\n  stated_band spread:")
    for _, name in BANDS:
        c = sum(1 for r in runs if r["stated_band"] == name)
        print(f"    {name:<13} {c:>4}")

    print(f"\n  stated_band = '{AGGRESSIVE_BAND}': {len(aggressive)}")
    print(f"  ...of whom sold before -20%: {len(bailed_early)}  -> {pct}%")
    print(f"\n  THE COHORT LINE: \"{pct}% of people who called themselves aggressive")
    print(f"  sold before the market fell 20%.\"\n")
    return pct


def insert(runs):
    import requests

    url = os.environ.get("SUPABASE_URL", "").rstrip("/")
    key = os.environ.get("SUPABASE_SERVICE_KEY", "")
    if not url or not key:
        sys.exit("Set SUPABASE_URL and SUPABASE_SERVICE_KEY first.")

    headers = {
        "apikey": key,
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
        "Prefer": "return=minimal",
    }

    # Guard against double-seeding.
    check = requests.get(
        f"{url}/rest/v1/runs?synthetic=eq.true&select=id",
        headers={**headers, "Prefer": "count=exact", "Range": "0-0"},
        timeout=10,
    )
    existing = check.headers.get("content-range", "*/0").split("/")[-1]
    if existing not in ("0", "*"):
        sys.exit(
            f"{existing} synthetic rows already present. "
            f"Delete them first:\n"
            f"  delete from runs where synthetic = true;"
        )

    n = len(runs)
    rows = [
        {**r, "synthetic": True, "created_at": stagger_created_at(i, n)}
        for i, r in enumerate(runs)
    ]

    for i in range(0, n, BATCH):
        batch = rows[i:i + BATCH]
        resp = requests.post(f"{url}/rest/v1/runs", headers=headers, json=batch, timeout=30)
        if resp.status_code >= 300:
            sys.exit(f"Insert failed ({resp.status_code}): {resp.text[:400]}")
        print(f"  inserted {i + len(batch)}/{n}")

    print("\nDone. Seeded rows are flagged synthetic = true.")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("-n", type=int, default=N_RUNS)
    args = ap.parse_args()

    runs = [make_run() for _ in range(args.n)]
    summarise(runs)

    if args.dry_run:
        print("  (dry run — nothing written)")
        for r in runs[:5]:
            print("   ", r)
    else:
        insert(runs)
