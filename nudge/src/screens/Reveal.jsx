import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { useSession } from "../store";
import { correctedAllocation } from "../lib/scoring";
import { submitRun } from "../lib/api";

/* ---------------------------------------------------------------
   ACT 03 — THE GAP

   Hero is the shared axis: both scores on ONE 0-100 line with the
   distance between them drawn as a hatched span. Two separate gauges
   would make the viewer do subtraction in their head; this makes the
   gap a physical distance you can point at.

   Everything below the axis answers one judge question each:
     so what?          -> the rupee cost
     is this just me?  -> the cohort line
     what do I do?     -> allocation from the REVEALED score
     isn't this advice? -> the user writes their own rule, not us

   The rule lives in the store, not in local state. Coach reads it
   back after navigation, and a rule that evaporated on the way to
   the next screen would make that screen generic.
   --------------------------------------------------------------- */

/* Must stay in sync with BANDS in lib/scoring.js. Ticks are the band
   boundaries; labels sit at the midpoint of each band, not at the ticks. */
const BAND_TICKS = [25, 50, 75];
const BAND_LABELS = [
  { at: 12.5, label: "Conservative" },
  { at: 37.5, label: "Moderate" },
  { at: 62.5, label: "Growth" },
  { at: 87.5, label: "Aggressive" },
];

const inr = (n) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Math.round(n || 0));

export default function Reveal() {
  const session = useSession();
  const { stated, revealed, gap, rule, setRule, goto, reset } = session;

  const [cohort, setCohort] = useState(null);
  const sentRef = useRef(false);

  const usable = stated.score !== null && revealed.score !== null && gap;

  /* Fire once. StrictMode double-invokes effects in dev and we do not
     want two rows in the cohort table for one run. */
  useEffect(() => {
    if (!usable || sentRef.current) return;
    sentRef.current = true;
    submitRun(useSession.getState()).then((r) => setCohort(r.cohort));
  }, [usable]);

  /* Seeds a first draft only. `rule` is persisted now, so coming back
     from Coach finds the user's own edit already there and this is a
     no-op — which is the point. reset() clears it to "" and re-seeds. */
  useEffect(() => {
    if (!usable || rule) return;
    const d = revealed.firstActionAtDrawdown;
    setRule(
      d
        ? `If my portfolio falls more than ${Math.round(d)}%, I will wait 7 days before selling anything.`
        : `If my portfolio falls more than 30%, I will add to it rather than sell.`
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usable]);

  if (!usable) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-32">
        <p className="eyebrow">Incomplete run</p>
        <h2 className="display mt-3 text-3xl">
          There's no stated score to compare against.
        </h2>
        <p className="mt-4 text-mute">
          You reached this screen without answering the questions — most likely
          via <span className="num">?at=room</span>. The gap is meaningless
          without both measurements, so nothing is shown rather than something
          wrong.
        </p>
        <button
          onClick={() => goto("quiz")}
          className="mt-8 bg-ink px-6 py-3 text-paper"
        >
          Take the questions
        </button>
      </div>
    );
  }

  const alloc = correctedAllocation(stated, revealed);
  const lo = Math.min(stated.score, revealed.score);
  const hi = Math.max(stated.score, revealed.score);
  const near = hi - lo < 18;          // labels would collide, so stagger them
  const cost = (revealed.holdValue || 0) - (revealed.finalValue || 0);
  const negligible = Math.abs(cost) < 500;   // a big green zero looks like a crash

  return (
    <div className="mx-auto max-w-4xl px-6 pb-28 pt-12">
      <p className="eyebrow">The gap</p>
      <motion.h1
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="display mt-3 text-[clamp(2.2rem,5.5vw,3.6rem)]"
      >
        {gap.archetype}
      </motion.h1>
      <p className="mt-3 max-w-xl text-[19px] leading-relaxed">{gap.headline}</p>

      {/* ---------- HERO: the shared axis ---------- */}
      <div className="relative mt-16 h-44">
        {/* the gap itself, drawn */}
        <motion.div
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ delay: 0.7, duration: 0.5, ease: "easeOut" }}
          className="absolute bottom-10 h-16 origin-left"
          style={{
            left: `${lo}%`,
            width: `${hi - lo}%`,
            background:
              "repeating-linear-gradient(45deg, transparent, transparent 5px, var(--color-paper-3) 5px, var(--color-paper-3) 6px)",
          }}
        />

        <div className="absolute bottom-10 h-px w-full bg-ink/25" />
        {BAND_TICKS.map((t) => (
          <div key={t} className="absolute bottom-10 h-2 w-px bg-ink/20" style={{ left: `${t}%` }} />
        ))}

        <Marker pos={stated.score} color="var(--color-stated)" label="You said" value={stated.score} top={0} delay={0.25} />
        <Marker pos={revealed.score} color="var(--color-revealed)" label="You did" value={revealed.score} top={62} delay={0.5} />

        {hi - lo > 4 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.15 }}
            className={`absolute whitespace-nowrap ${near ? "bottom-[11.2rem]" : "bottom-[6.9rem]"}`}
            style={{
              left: `${Math.min(88, Math.max(12, (lo + hi) / 2))}%`,
              transform: "translateX(-50%)",
            }}
          >
            <span className="num bg-paper px-2 text-sm">
              {Math.abs(gap.delta)} points
            </span>
          </motion.div>
        )}

        <div className="absolute bottom-2 w-full">
          {BAND_LABELS.map(({ at, label }) => (
            <span
              key={label}
              className="eyebrow absolute whitespace-nowrap text-[10px]"
              style={{ left: `${at}%`, transform: "translateX(-50%)" }}
            >
              {label}
            </span>
          ))}
        </div>
      </div>

      <p className="mt-8 max-w-2xl leading-relaxed text-mute">{gap.detail}</p>

      <div className="rule my-12" />

      {/* ---------- so what: the rupee cost ---------- */}
      <section>
        <p className="eyebrow">
          {negligible
            ? "How it compared"
            : cost > 0
            ? "What it cost you"
            : "What it earned you"}
        </p>
        <div className="mt-5 flex flex-wrap items-end gap-12">
          <Stat label="You finished with" value={inr(revealed.finalValue)} />
          <Stat label="Had you done nothing" value={inr(revealed.holdValue)} />
          {!negligible && (
            <Stat
              label={cost > 0 ? "Your timing cost you" : "Your timing gained you"}
              value={inr(Math.abs(cost))}
              tone={cost > 0 ? "loss" : "gain"}
            />
          )}
        </div>

        <p className="mt-5 max-w-xl text-sm text-mute">
          {negligible
            ? "Nothing you did moved the outcome — which, this time, was the right call. The comparison is against the same money placed on day one and left alone; you matched it."
            : "Same money on both sides. The benchmark left your starting balance invested from day one and never touched it; anything you added later just sat there in cash."}
        </p>
      </section>

      <div className="rule my-12" />

      {/* ---------- is this just me: the cohort ---------- */}
      <section>
        <p className="eyebrow">Everyone else</p>
        {cohort ? (
          <>
            <p className="display mt-4 max-w-2xl text-2xl">{cohort.headline}</p>
            <p className="num mt-4 text-sm text-mute">
              {cohort.n} runs · median gap {cohort.median_gap} points ·
              you sat above {cohort.your_percentile}% of them
            </p>
          </>
        ) : (
          <p className="mt-4 text-mute">Comparing against previous runs…</p>
        )}
      </section>

      <div className="rule my-12" />

      {/* ---------- what do I do: allocation ---------- */}
      <section>
        <p className="eyebrow">A mix you'd actually hold</p>
        <div className="mt-5 flex h-12 w-full overflow-hidden">
          <Seg pct={alloc.equity} label="Equity" bg="var(--color-ink)" fg="var(--color-paper)" />
          <Seg pct={alloc.debt} label="Debt" bg="var(--color-paper-3)" fg="var(--color-ink)" />
          <Seg pct={alloc.cash} label="Cash" bg="var(--color-paper-2)" fg="var(--color-ink)" />
        </div>
        <p className="mt-4 max-w-xl text-sm text-mute">
          Built from your revealed score of{" "}
          <span className="num">{alloc.bindingScore}</span> — what you did, not
          what you said. The questionnaire is a claim; the drawdown is evidence.
          When they disagree, the evidence wins.
        </p>
      </section>

      <div className="rule my-12" />

      {/* ---------- the pre-commitment ---------- */}
      <section>
        <p className="eyebrow">Your rule, in your words</p>
        <p className="mt-3 max-w-xl text-mute">
          Written now, while nothing is falling. This is the only instruction on
          this page, and you're the one writing it.
        </p>
        <textarea
          value={rule}
          onChange={(e) => setRule(e.target.value)}
          rows={3}
          className="mt-5 w-full max-w-2xl resize-none border border-ink/25 bg-transparent p-4 text-[17px] leading-relaxed outline-none focus:border-ink"
        />
      </section>

      <div className="rule my-12" />

      <div className="flex flex-wrap items-center gap-6">
        <button
          onClick={() => goto("coach")}
          className="group inline-flex items-center gap-3 bg-ink px-7 py-3.5 text-paper"
        >
          <span className="text-[15px]">Talk it through</span>
          <span className="num text-xs opacity-60 transition group-hover:translate-x-1">
            04 →
          </span>
        </button>
        <button
          onClick={() => {
            reset();
            goto("persona");
          }}
          className="text-sm text-mute underline-offset-4 hover:underline"
        >
          Run it again
        </button>
        <button
          onClick={() => goto("dashboard")}
          className="text-sm text-mute underline-offset-4 hover:underline"
        >
          Your dashboard
        </button>
        <p className="max-w-sm text-xs text-mute">
          An educational measurement of your own behaviour. Not investment
          advice, and no recommendation of any specific security or fund.
        </p>
      </div>
    </div>
  );
}

function Marker({ pos, color, label, value, top, delay }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay }}
      className="absolute bottom-10"
      style={{ left: `${pos}%`, top }}
    >
      <div className="absolute bottom-0 w-px" style={{ background: color, height: `${110 - top}px` }} />
      <div className="absolute -bottom-1 -left-[3px] h-[7px] w-[7px] rounded-full" style={{ background: color }} />
      <div
        className="absolute whitespace-nowrap"
        style={{
          bottom: `${112 - top}px`,
          transform: `translateX(${pos < 8 ? "-10%" : pos > 92 ? "-90%" : "-50%"})`,
        }}
      >
        <p className="eyebrow" style={{ color }}>{label}</p>
        <p className="num text-3xl" style={{ color }}>{value}</p>
      </div>
    </motion.div>
  );
}

function Stat({ label, value, tone }) {
  const color =
    tone === "loss" ? "var(--color-loss)" : tone === "gain" ? "var(--color-gain)" : undefined;
  return (
    <div>
      <p className="eyebrow">{label}</p>
      <p className="num mt-1 text-3xl" style={{ color }}>{value}</p>
    </div>
  );
}

function Seg({ pct, label, bg, fg }) {
  if (pct <= 0) return null;
  return (
    <div
      className="flex items-center justify-center text-xs"
      style={{ width: `${pct}%`, background: bg, color: fg }}
    >
      <span className="num">{label} {pct}%</span>
    </div>
  );
}
