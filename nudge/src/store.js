import { create } from "zustand";
import { persist } from "zustand/middleware";
import { scoreStated, scoreRevealed, computeGap } from "./lib/scoring";

/* ---------------------------------------------------------------
   ONE owner for this file. Everyone else reads from it and calls
   the actions. Do not add screen-local state here.
   Persisted to localStorage so a refresh mid-pitch doesn't wipe you.
   --------------------------------------------------------------- */

/* landing and login sit outside the numbered acts (00–03) but inside
   the step sequence, so next()/back()/reset() all still work. */
export const STEPS = ["landing","login","dashboard","persona","quiz","room","reveal","coach","spend"];

const blank = {
  step: 0,
  user: null,            // supabase user, or null for anonymous runs
  persona: { name: "", age: "", portfolioValue: 500000 },
  stated: { answers: {}, score: null, band: null },
  revealed: {
    events: [],          // { dayIndex, date, drawdownPct, action, latencyMs }
    score: null,
    band: null,
    firstActionAtDrawdown: null,
    exitedAt: null,      // dayIndex of first sell, null if never sold
    reentered: false,
    survivedToEnd: false,
  },
  gap: null,             // { delta, direction, archetype, headline, detail }
  rule: "",
  spend: null,
};

export const useSession = create(
  persist(
    (set, get) => ({
      ...blank,

      next: () => set((s) => ({ step: Math.min(s.step + 1, STEPS.length - 1) })),
      back: () => set((s) => ({ step: Math.max(s.step - 1, 0) })),
      goto: (name) => set({ step: Math.max(0, STEPS.indexOf(name)) }),
      reset: () => set({ ...blank }),

      setUser: (user) => set({ user }),

      setPersona: (patch) =>
        set((s) => ({ persona: { ...s.persona, ...patch } })),

            setPersona: (patch) =>
        set((s) => ({ persona: { ...s.persona, ...patch } })),

      /* Reveal writes the user's rule here instead of holding it in
         local state, because Coach reads it back after navigation. */
      setRule: (rule) => set({ rule }),

      /* Spend result from the statement upload. Persisted so the
         dashboard stays filled if you refresh mid-pitch. */
      setSpend: (spend) => set({ spend }),

      /* --- Act 01: stated ------------------------------------- */
      answer: (qid, optionIndex) =>
        set((s) => ({
          stated: { ...s.stated, answers: { ...s.stated.answers, [qid]: optionIndex } },
        })),

      commitStated: () => {
        const { score, band } = scoreStated(get().stated.answers);
        set((s) => ({ stated: { ...s.stated, score, band } }));
      },

      /* --- Act 02: revealed ----------------------------------- */
      // Called by the Drawdown Room on every user decision.
      logEvent: (e) =>
        set((s) => ({
          revealed: { ...s.revealed, events: [...s.revealed.events, e] },
        })),

      // Called once when the replay finishes or the user fully exits.
      commitRevealed: (meta = {}) => {
        const r = { ...get().revealed, ...meta };
        const { score, band, firstActionAtDrawdown } = scoreRevealed(r);
        set({ revealed: { ...r, score, band, firstActionAtDrawdown } });
      },

      /* --- Act 03: gap ---------------------------------------- */
      commitGap: () => {
        const { stated, revealed } = get();
        set({ gap: computeGap(stated, revealed) });
      },
    }),
    /* Key renamed: old sessions stored step as an index into the
       four-item STEPS array. Reusing the key would reopen saved
       sessions two screens off. A new key retires them cleanly. */
    { name: "nudge-session-v3" }
  )
);
