"""
Seeds ~300 synthetic runs so the cohort comparison has something to compare to.

Run this ONCE, early: `python seed.py`

Say in the pitch that the cohort is seeded and synthetic. A judge who discovers
it themselves thinks you lied; a judge you told thinks you're careful.

The generative model encodes the actual thesis: most people overstate, and the
gap widens the more aggressive they claim to be.
"""

import os
import random

from dotenv import load_dotenv
from supabase import create_client

load_dotenv()
supabase = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SERVICE_KEY"])

N = 300
random.seed(7)


def band_for(score: int) -> str:
    return "Conservative" if score <= 33 else "Balanced" if score <= 66 else "Aggressive"


rows = []
for _ in range(N):
    stated = max(5, min(100, int(random.gauss(62, 20))))

    # The core finding: people overstate, and overstate more the bolder they claim to be.
    bias = 6 + (stated / 100) * 26
    gap = random.gauss(bias, 16)
    revealed = max(0, min(100, int(stated - gap)))
    delta = stated - revealed

    if delta > 12:
        direction = "overstated"
    elif delta < -12:
        direction = "understated"
    else:
        direction = "calibrated"

    # Lower revealed score => flinched at a shallower drawdown.
    if revealed >= 72:
        first_action, exited = None, None          # held the whole way
    else:
        first_action = round(max(2.0, min(38.0, random.gauss(6 + revealed * 0.28, 5))), 1)
        exited = random.randint(30, 60)

    rows.append({
        "age": random.randint(21, 46),
        "portfolio_value": random.choice([200000, 500000, 1000000, 2500000]),
        "stated_score": stated,
        "stated_band": band_for(stated),
        "revealed_score": revealed,
        "revealed_band": band_for(revealed),
        "gap_delta": delta,
        "direction": direction,
        "first_action_at_drawdown": first_action,
        "exited_at": exited,
        "reentered": first_action is not None and random.random() < 0.22,
        "survived_to_end": first_action is None,
        "synthetic": True,
    })

for i in range(0, len(rows), 100):
    supabase.table("runs").insert(rows[i:i + 100]).execute()

held = sum(1 for r in rows if r["first_action_at_drawdown"] is None)
over = sum(1 for r in rows if r["direction"] == "overstated")
print(f"seeded {len(rows)} runs — {over} overstated, {held} held throughout")
