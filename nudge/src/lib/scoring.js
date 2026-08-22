/* ---------------------------------------------------------------
   Everything here is deliberately explainable. If a judge asks
   "how did you get 34?", you show them this file. No black box.
   Constants are tunable — that's the point, they're all at the top.
   --------------------------------------------------------------- */

import { QUESTIONS } from "./quiz";

export const BANDS = [
  { max: 25,  label: "Conservative" },
  { max: 50,  label: "Moderate" },
  { max: 75,  label: "Growth" },
  { max: 100, label: "Aggressive" },
];
export const bandFor = (score) =>
  BANDS.find((b) => score <= b.max)?.label ?? "Aggressive";

/* --- Act 01 ------------------------------------------------------
   Weighted average of option scores. Questions that ask directly
   about behaviour under loss carry more weight, because those are
   the ones the Drawdown Room actually tests.
   ---------------------------------------------------------------- */
export function scoreStated(answers) {
  let weighted = 0;
  let totalWeight = 0;

  for (const q of QUESTIONS) {
    const idx = answers[q.id];
    if (idx === undefined) continue;
    weighted += q.options[idx].score * q.weight;
    totalWeight += q.weight;
  }

  const score = totalWeight ? Math.round(weighted / totalWeight) : 0;
  return { score, band: bandFor(score) };
}

/* --- Act 02 ------------------------------------------------------
   Revealed score starts at a neutral 50 and moves on what you did.

     + you held through a deep drawdown       (the strongest signal)
     + you added money while it was falling
     - you sold, weighted by how severe the sale was
     - you sold early (shallow drawdown = low tolerance)
     - you decided fast (snap reaction = emotional, not considered)
   ---------------------------------------------------------------- */
const SEVERITY = { hold: 0, trim: 18, exit: 38, add: -14 }; // add = negative penalty i.e. a bonus
const FAST_DECISION_MS = 2500;
const FAST_PENALTY = 6;

export function scoreRevealed(r) {
  const events = r.events ?? [];
  let score = 50;

  const sells = events.filter((e) => e.action === "trim" || e.action === "exit");
  const adds = events.filter((e) => e.action === "add");
  const firstSell = sells[0] ?? null;
  const firstActionAtDrawdown = firstSell ? Math.abs(firstSell.drawdownPct) : null;

  // Severity of what you actually did.
  for (const e of events) score -= SEVERITY[e.action] ?? 0;

  // How deep you let it fall before flinching. 0% = flinched instantly.
  if (firstSell) {
    const depth = Math.abs(firstSell.drawdownPct);       // 0..38
    score -= Math.max(0, (20 - depth)) * 1.1;            // bailing at -5% hurts a lot
  } else {
    const deepest = Math.max(0, ...events.map((e) => Math.abs(e.drawdownPct)), 0);
    score += Math.min(30, deepest * 0.8);                // held through the whole fall
  }

  // Snap decisions read as emotional rather than considered.
    const snap = events.filter(
    (e) => e.latencyMs != null && e.latencyMs < FAST_DECISION_MS && e.action !== "hold"
     ).length;
  score -= snap * FAST_PENALTY;

  if (r.reentered) score += 8;        // bought back in — recovered nerve
  if (adds.length) score += 4;

  score = Math.max(3, Math.min(97, Math.round(score)));   // a flat 0 or 100 reads as a bug
  return { score, band: bandFor(score), firstActionAtDrawdown };
}

/* --- Act 03 ------------------------------------------------------
   The reveal must be interesting in ALL THREE directions. There is
   no "no result" outcome — that would kill the demo on stage.
   ---------------------------------------------------------------- */
const MATCH_TOLERANCE = 12;

export function computeGap(stated, revealed) {
  const delta = (stated.score ?? 0) - (revealed.score ?? 0);

  if (delta > MATCH_TOLERANCE) {
    return {
      delta,
      direction: "overstated",
      archetype: "Paper Tiger",
      headline: "You bought risk on the form and sold it in the fall.",
      detail:
        `Your answers placed you in the ${stated.band} band. Under a real -38% drawdown you behaved like someone in the ${revealed.band} one. ` +
        `That gap is where returns go to die: the portfolio you picked isn't the portfolio you can hold.`,
    };
  }

  if (delta < -MATCH_TOLERANCE) {
    return {
      delta,
      direction: "understated",
      archetype: "Understated Nerve",
      headline: "You held more than you claimed you could.",
      detail:
        `Your answers placed you in the ${stated.band} band, but you sat through a fall that shook out most people. ` +
        `Under-rating your own nerve has a cost too — it parks you in an allocation that quietly underperforms your actual tolerance.`,
    };
  }

  return {
    delta,
    direction: "calibrated",
    archetype: "Calibrated",
    headline: "Rare: your answers and your hands agreed.",
    detail:
      `Stated ${stated.score}, revealed ${revealed.score}. Most people move 20+ points between the questionnaire and the drawdown. ` +
      `You didn't — which means your ${stated.band} allocation is one you'll actually stay invested in.`,
  };
}

/* Allocation driven by REVEALED behaviour, not the questionnaire.
   Using min() of the two looked conservative but produced a contradiction:
   an Understated Nerve was told their timid answers were costing them, then
   handed the timid allocation. Behaviour wins in both directions. */
export function correctedAllocation(stated, revealed) {
  const binding = revealed.score ?? stated.score ?? 50;
  const equity = Math.round(30 + (binding / 100) * 55);   // 30% .. 85%
  return {
    bindingScore: binding,
    equity,
    debt: Math.round((100 - equity) * 0.75),
    cash: 100 - equity - Math.round((100 - equity) * 0.75),
  };
}
