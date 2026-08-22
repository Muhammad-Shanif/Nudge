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

const newId = () =>
  globalThis.crypto?.randomUUID?.() ?? `run_${Date.now()}`;

const blank = {
  step: 0,
  user: null,            // supabase user, or null for anonymous runs
  runId: null,           // minted at commitStated, retired by hardReset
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

/* History is NOT part of `blank`. Everything in blank describes one
   run and gets wiped when you start another; history is the ledger of
   runs already finished and has to outlive reset(). Kept separate so
   it's impossible to spread `...blank` and quietly erase it.

   It lives here rather than in Postgres on purpose: schema.sql stores
   no name and no identifier, which is a claim worth being able to
   make. A user_id column on `runs` would buy cross-device history at
   the cost of that sentence. Consequence to be aware of: this is
   per-browser, and an incognito window starts empty. */
const blankHistory = { history: [] };

export const useSession = create(
  persist(
    (set, get) => ({
      ...blank,
      ...blankHistory,

      next: () => set((s) => ({ step: Math.min(s.step + 1, STEPS.length - 1) })),
      back: () => set((s) => ({ step: Math.max(s.step - 1, 0) })),
      goto: (name) => set({ step: Math.max(0, STEPS.indexOf(name)) }),

      /* "Run it again". Clears the run, keeps the person: their name,
         age and chosen portfolio, who they're signed in as, the spend
         analysis, and every run they've already finished. The old
         version spread `...blank` and wiped all of it, which is why a
         second run started with an empty name field and a dashboard
         that had forgotten who it belonged to. */
      reset: () =>
        set((s) => ({
          ...blank,
          step: s.step,
          user: s.user,
          persona: s.persona,
          spend: s.spend,
        })),

      /* ?fresh=1 only. The genuine wipe — used when handing the laptop
         to the next judge. */
      hardReset: () => set({ ...blank, ...blankHistory }),

      clearHistory: () => set({ ...blankHistory }),

      setUser: (user) => set({ user }),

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
        /* The run gets its identity here, at its first irreversible
           step. commitGap can then upsert into history by id, so a
           remount of Reveal updates the same entry instead of
           appending a duplicate. */
        set((s) => ({
          stated: { ...s.stated, score, band },
          runId: s.runId ?? newId(),
        }));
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
        const { stated, revealed, persona, runId, history } = get();
        const gap = computeGap(stated, revealed);
        const id = runId ?? newId();

        const entry = {
          id,
          at: Date.now(),
          name: persona.name,
          stated: stated.score,
          statedBand: stated.band,
          revealed: revealed.score,
          revealedBand: revealed.band,
          delta: gap.delta,
          direction: gap.direction,
          archetype: gap.archetype,
          firstActionAtDrawdown: revealed.firstActionAtDrawdown,
          finalValue: revealed.finalValue ?? null,
          holdValue: revealed.holdValue ?? null,
        };

        /* Upsert, not push. Reveal calls this on mount and React
           remounts screens more often than you'd think — a push here
           fills the dashboard with copies of one run. */
        const rest = (history ?? []).filter((h) => h.id !== id);
        set({ gap, runId: id, history: [entry, ...rest].slice(0, 20) });
      },
    }),
    /* Key renamed: old sessions stored step as an index into the
       four-item STEPS array. Reusing the key would reopen saved
       sessions two screens off. A new key retires them cleanly. */
    { name: "nudge-session-v3" }
  )
);
