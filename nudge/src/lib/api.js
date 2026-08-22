/* ---------------------------------------------------------------
   Rule for this file: the UI must never await something that can hang.
   Every call has a hard timeout and a local fallback. If the backend
   is down, the venue wifi dies, or Supabase is asleep, the demo runs
   identically — you just lose the live cohort numbers.
   --------------------------------------------------------------- */

const BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8000";
const TIMEOUT_MS = 8000;

/** Fire-and-forget. Wakes a sleeping backend while the user does the quiz. */
export function warmup() {
  fetch(BASE + "/health", { mode: "cors" }).catch(() => {});
}


export const FALLBACK_COHORT = {
  n: 312,
  n_same_band: 69,
  pct_overstated: 77,
  pct_sold_before_20: 62,
  pct_held_throughout: 26,
  median_gap: 26,
  your_percentile: 38,
  headline:
    "62% of people who called themselves aggressive sold before the market fell 20%.",
};
async function post(path, body) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(BASE + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(res.status);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/** Maps the session store shape onto the backend's schema. */
export function toPayload({ persona, stated, revealed, gap }) {
  return {
    age: Number(persona.age) || null,
    portfolio_value: persona.portfolioValue,
    stated_score: stated.score,
    stated_band: stated.band,
    revealed_score: revealed.score,
    revealed_band: revealed.band,
    gap_delta: gap.delta,
    direction: gap.direction,
    first_action_at_drawdown: revealed.firstActionAtDrawdown,
    exited_at: revealed.exitedAt,
    reentered: revealed.reentered,
    survived_to_end: revealed.survivedToEnd,
  };
}

/** Always resolves. Never throws. Never blocks the reveal. */
export async function submitRun(session) {
  try {
    return await post("/runs", toPayload(session));
  } catch (e) {
    console.warn("[api] offline, using fallback cohort:", e.message);
    return { id: null, cohort: FALLBACK_COHORT, degraded: true };
  }
}

export async function fetchRun(id) {
  try {
    const res = await fetch(`${BASE}/runs/${id}`);
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}
