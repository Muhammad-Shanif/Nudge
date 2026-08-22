import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { QUESTIONS } from "../lib/quiz";
import { useSession } from "../store";

/* ---------------------------------------------------------------
   ACT 01 — STATED

   No timer. Generous space. That is a deliberate design decision,
   not an oversight: a calm, unhurried form is exactly the condition
   under which people overestimate their own nerve. In the Drawdown
   Room the market keeps moving while you decide; that contrast is
   what makes the point. Do not add urgency to this screen.

   Press 1-4 to answer without the mouse — useful when you're
   demoing and want to move fast.
   --------------------------------------------------------------- */

export default function Quiz() {
  const answers = useSession((s) => s.stated.answers);
  const stated = useSession((s) => s.stated);
  const answer = useSession((s) => s.answer);
  const commitStated = useSession((s) => s.commitStated);
  const next = useSession((s) => s.next);

  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState("questions");
  const q = QUESTIONS[idx];
  const chosen = answers[q?.id];

  function choose(optionIndex) {
    answer(q.id, optionIndex);
    setTimeout(() => {
      if (idx === QUESTIONS.length - 1) {
        commitStated();
        setPhase("result");
      } else {
        setIdx((n) => n + 1);
      }
    }, 220);
  }

  useEffect(() => {
    if (phase !== "questions") return;
    const onKey = (e) => {
      const n = Number(e.key);
      if (n >= 1 && n <= q.options.length) choose(n - 1);
      if (e.key === "Backspace" && idx > 0) setIdx((v) => v - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, idx, q]);

  if (phase === "result") return <Result stated={stated} onNext={next} />;

  return (
    <div className="mx-auto max-w-3xl px-6 pb-24 pt-12">
      {/* six ticks, one per question — the measurement rule again */}
      <div className="flex items-center gap-2">
        {QUESTIONS.map((item, k) => (
          <span
            key={item.id}
            className={`h-px flex-1 ${
              k < idx ? "bg-ink" : k === idx ? "bg-ink/50" : "bg-paper-3"
            }`}
          />
        ))}
      </div>

      <p className="eyebrow mt-5">
        Question {String(idx + 1).padStart(2, "0")} of{" "}
        {String(QUESTIONS.length).padStart(2, "0")}
      </p>

      <AnimatePresence mode="wait">
        <motion.div
          key={q.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.22 }}
        >
          <h2 className="display mt-4 max-w-2xl text-[clamp(1.6rem,3.4vw,2.5rem)]">
            {q.prompt}
          </h2>
          {q.note && <p className="mt-3 text-[15px] text-mute">{q.note}</p>}

          <div className="mt-10 border-t border-paper-3">
            {q.options.map((opt, k) => (
              <button
                key={opt.label}
                onClick={() => choose(k)}
                className={`group flex w-full items-center gap-5 border-b border-paper-3 px-1 py-5 text-left transition ${
                  chosen === k ? "bg-ink text-paper" : "hover:bg-paper-2"
                }`}
              >
                <span
                  className={`num text-xs ${
                    chosen === k ? "text-paper/60" : "text-mute"
                  }`}
                >
                  {k + 1}
                </span>
                <span className="text-[17px]">{opt.label}</span>
              </button>
            ))}
          </div>
        </motion.div>
      </AnimatePresence>

      <div className="mt-8 flex items-center justify-between">
        <button
          onClick={() => setIdx((v) => Math.max(0, v - 1))}
          disabled={idx === 0}
          className="text-sm text-mute underline-offset-4 hover:underline disabled:opacity-40"
        >
          Back
        </button>
        <p className="text-xs text-mute">Press 1–4 to answer</p>
      </div>
    </div>
  );
}

function Result({ stated, onNext }) {
  return (
    <div className="mx-auto max-w-3xl px-6 pb-24 pt-16">
      <p className="eyebrow">What you say</p>

      <motion.h2
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="display mt-4 text-[clamp(2.4rem,6vw,4rem)]"
      >
        You call yourself
        <br />
        <span className="text-stated">{stated.band}</span>.
      </motion.h2>

      <div className="mt-9 flex items-end gap-10">
        <div>
          <p className="eyebrow">Stated score</p>
          <p className="num mt-1 text-6xl text-stated">{stated.score}</p>
        </div>
        <div className="mb-2 flex-1">
          <div className="relative h-px w-full bg-paper-3">
            <div
              className="absolute -top-1.5 h-3 w-0.5 bg-stated"
              style={{ left: `${stated.score}%` }}
            />
          </div>
          <div className="mt-2 flex justify-between">
            <span className="eyebrow">Conservative</span>
            <span className="eyebrow">Aggressive</span>
          </div>
        </div>
      </div>

      <div className="rule my-10" />

      <p className="max-w-xl text-[17px] leading-relaxed text-mute">
        That's the answer a risk questionnaire would file you under, and it's
        the answer most platforms would build your portfolio from. It was given
        sitting still, with no money moving and no clock running.
      </p>

      <p className="display mt-8 max-w-xl text-2xl">
        Now we find out whether it's true.
      </p>

      <button
        onClick={onNext}
        className="group mt-9 inline-flex items-center gap-3 bg-ink px-7 py-3.5 text-paper"
      >
        <span className="text-[15px]">Enter the Drawdown Room</span>
        <span className="num text-xs opacity-60 transition group-hover:translate-x-1">
          02 →
        </span>
      </button>
    </div>
  );
}
