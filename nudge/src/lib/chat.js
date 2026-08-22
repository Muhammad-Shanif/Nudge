/* ---------------------------------------------------------------
   The file Coach.jsx has been importing since it was written.
   Its absence is why the screen never rendered: Vite fails the
   module graph on an unresolved import, so nothing downstream mounts.

   Unlike lib/api.js this one may NOT use a 2.5s timeout. An LLM
   round trip is 5-15s. It gets its own budget and its own fallback
   sentence, so a dead key degrades to a flat answer instead of a
   spinner that never resolves.
   --------------------------------------------------------------- */

const BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8000";
const TIMEOUT_MS = 30000;

const OFFLINE_REPLY =
  "The coach is offline right now, so I can't reason over your run. " +
  "Everything on the previous screen is still yours: your stated score, " +
  "your revealed score, and the rule you wrote.";

/** Turns the session store into the flat block the backend's ChatCtx expects. */
export function toChatContext({ stated, revealed, gap, rule }) {
  return {
    stated_score: stated.score,
    stated_band: stated.band,
    revealed_score: revealed.score,
    revealed_band: revealed.band,
    gap_delta: gap?.delta ?? null,
    direction: gap?.direction ?? null,
    archetype: gap?.archetype ?? null,
    rule: rule || null,
    first_action_at_drawdown: revealed.firstActionAtDrawdown,
    survived_to_end: Boolean(revealed.survivedToEnd),
    reentered: Boolean(revealed.reentered),
    final_value: revealed.finalValue ?? null,
    hold_value: revealed.holdValue ?? null,
        beats: (revealed.events ?? []).map((e) => {
      const when =
        e.latencyMs != null
          ? `, decided in ${(e.latencyMs / 1000).toFixed(1)}s`
          : "";
      return `${e.date}: ${VERB[e.action] ?? e.action} at ${Math.abs(
        e.drawdownPct
      ).toFixed(0)}% below peak${when}`;
    }),
  };
}

const VERB = {
  hold: "held",
  trim: "sold half",
  exit: "sold everything",
  add: "added 20% more",
};

/** Always resolves. Never throws. Never leaves the Coach spinning. */
export async function sendChat(messages, context) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(BASE + "/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: messages.map(({ role, content }) => ({ role, content })),
        context,
      }),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(res.status);
    return await res.json();
  } catch (e) {
    console.warn("[chat] offline:", e.message);
    return { reply: OFFLINE_REPLY, degraded: true };
  } finally {
    clearTimeout(timer);
  }
}
