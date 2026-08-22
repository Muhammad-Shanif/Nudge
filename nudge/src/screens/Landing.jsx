import { motion } from "framer-motion";
import { NIFTY_2020 } from "../data/nifty2020";
import { useEffect } from "react";

/* ---------------------------------------------------------------
   ACT 00 — LANDING

   Same instrument as every other screen: paper, hairline rules,
   mono numbers, one blue and one pink carrying meaning. No
   illustration. The hero image is the index itself, drawn the way
   the Drawdown Room draws it — because the claim this page makes
   is a claim about data, and the data is already in the repo.
   --------------------------------------------------------------- */

const W = 1200;
const H = 260;
const PAD_TOP = 26;
const PAD_BOT = 34;

const closes = NIFTY_2020.map((r) => r.c);
const LO = Math.min(...closes);
const HI = Math.max(...closes);
const x = (i) => (i / (NIFTY_2020.length - 1)) * W;
const y = (c) => PAD_TOP + (1 - (c - LO) / (HI - LO)) * (H - PAD_TOP - PAD_BOT);

const LINE = NIFTY_2020.map((r, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(r.c).toFixed(1)}`).join(" ");

const iPeak = NIFTY_2020.findIndex((r) => r.d === "2020-01-14");
const iTrough = NIFTY_2020.findIndex((r) => r.d === "2020-03-23");
const iLast = NIFTY_2020.length - 1;

export default function Landing({
  onStart = () => {},
  onSignIn = () => {},
  onDemo = () => {},
  onFeature = () => {},
  onSpend = () => {},
}) {
  return (
    <div className="min-h-full paper-ruled text-ink">
      {/* header mirrors the act rail's geometry so the jump into the
          app doesn't shift the wordmark */}
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 pt-6">
        <span className="eyebrow">Nudge</span>
        <nav className="flex items-center gap-6">
          <button onClick={onSignIn} className="eyebrow hover:text-ink">
            Sign in
          </button>
          <button
            onClick={onStart}
            className="bg-ink px-4 py-2 text-[13px] text-paper"
          >
            Start
          </button>
        </nav>
      </header>

      {/* ── hero ───────────────────────────────────────────── */}
      <section className="mx-auto max-w-5xl px-6 pt-16">
        <p className="eyebrow">
          <span className="text-stated">Stated</span> risk ·{" "}
          <span className="text-revealed">Revealed</span> risk
        </p>

        <motion.h1
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="display mt-5 max-w-4xl text-[clamp(2.6rem,7vw,5.2rem)]"
        >
          You said you could
          <br />
          stomach a 30% fall.
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.08 }}
          className="mt-7 max-w-xl text-[17px] leading-relaxed text-mute"
        >
          Six questions establish what you claim. Then we hand you a portfolio
          and replay the 2020 crash around it, one trading day at a time, and
          record what you actually do. The distance between the two is the
          only number on this site that means anything.
        </motion.p>

        <div className="mt-10 flex flex-wrap items-center gap-3">
          <button
            onClick={onStart}
            className="group inline-flex items-center gap-3 bg-ink px-7 py-3.5 text-paper"
          >
            <span className="text-[15px]">Take the test</span>
            <span className="num text-xs opacity-60 transition group-hover:translate-x-1">
              01 →
            </span>
          </button>
          <button
            onClick={onDemo}
            className="border border-paper-3 px-6 py-3.5 text-[15px] text-mute transition hover:border-ink hover:text-ink"
          >
            Skip sign-in
          </button>
        </div>
      </section>

      {/* ── the index, as the hero image ───────────────────── */}
      <section className="mx-auto mt-20 max-w-5xl px-6">
        <div className="flex items-baseline justify-between">
          <p className="eyebrow">Nifty 50 · 10 Jan 2020 — 29 Jan 2021</p>
          <p className="eyebrow">263 trading days · real closes</p>
        </div>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="mt-4 w-full"
          preserveAspectRatio="none"
          role="img"
          aria-label="Nifty 50 daily closes through the 2020 crash and recovery"
        >
          <line x1="0" y1={H - PAD_BOT} x2={W} y2={H - PAD_BOT} stroke="var(--color-paper-3)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          <line x1={x(iTrough)} y1={PAD_TOP} x2={x(iTrough)} y2={H - PAD_BOT} stroke="var(--color-paper-3)" strokeWidth="1" vectorEffect="non-scaling-stroke" />

          <motion.path
            d={LINE}
            fill="none"
            stroke="var(--color-ink)"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 1.6, ease: "easeInOut", delay: 0.2 }}
          />

          <circle cx={x(iPeak)} cy={y(NIFTY_2020[iPeak].c)} r="3" fill="var(--color-ink)" />
          <circle cx={x(iTrough)} cy={y(NIFTY_2020[iTrough].c)} r="3.5" fill="var(--color-loss)" />
          <circle cx={x(iLast)} cy={y(NIFTY_2020[iLast].c)} r="3" fill="var(--color-gain)" />
        </svg>

        <div className="mt-3 grid grid-cols-3 border-t border-paper-3 pt-3">
          <div>
            <p className="eyebrow">14 Jan 20 · peak</p>
            <p className="num mt-1 text-lg">12,362</p>
          </div>
          <div className="text-center">
            <p className="eyebrow">23 Mar 20 · trough</p>
            <p className="num mt-1 text-lg text-loss">−38.4%</p>
          </div>
          <div className="text-right">
            <p className="eyebrow">29 Jan 21 · held</p>
            <p className="num mt-1 text-lg text-gain">+11.2%</p>
          </div>
        </div>

        <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-mute">
          Anyone who held recovered and finished ahead. The test is whether you
          would have, and a questionnaire asked on a calm afternoon is not
          evidence either way.
        </p>
      </section>

      {/* ── the product, in one axis ───────────────────────── */}
      <section className="mx-auto mt-24 max-w-5xl px-6">
        <p className="eyebrow">A finished run</p>
        <h2 className="display mt-4 text-[clamp(1.8rem,4vw,3rem)]">
          Two scores. One axis.
        </h2>

        <div className="mt-12">
          <div className="relative h-px w-full bg-paper-3">
            <Marker pct={78} tone="stated" label="Stated" value="78" band="Aggressive" />
            <Marker pct={41} tone="revealed" label="Revealed" value="41" band="Cautious" below />
            <div
              className="absolute -top-px h-px bg-ink"
              style={{ left: "41%", width: "37%" }}
            />
          </div>
          <div className="mt-3 flex justify-between">
            <span className="eyebrow">Conservative</span>
            <span className="eyebrow">Aggressive</span>
          </div>
        </div>

        <p className="mt-24 max-w-xl text-[15px] leading-relaxed text-mute">
          Thirty-seven points of overstated nerve. Sold half at a 19% drawdown,
          on day nineteen, four weeks before the bottom. The allocation you get
          at the end is built from the second number, not the first.
        </p>
      </section>
              {/* ── the second measurement ─────────────────────────── */}
      <section className="mx-auto mt-24 max-w-5xl px-6">
        <div className="rule" />
        <div className="mt-8 grid gap-10 sm:grid-cols-[1fr_1fr]">
          <div>
            <p className="eyebrow">The other half</p>
            <h2 className="display mt-4 text-[clamp(1.6rem,3.5vw,2.4rem)]">
              How much you can invest
              <br />
              is a different question.
            </h2>
          </div>
          <div>
            <p className="text-[15px] leading-relaxed text-mute">
              Upload a bank or UPI statement and we separate recurring
              commitments from discretionary spend to find the surplus you
              could actually commit each month. Capacity from the statement,
              tolerance from the replay — a platform holding only the first
              number puts you in a portfolio you'll abandon in the first
              drawdown.
            </p>
            <button
              onClick={onSpend}
              className="mt-6 border border-paper-3 px-6 py-3 text-[15px] text-mute transition hover:border-ink hover:text-ink"
            >
              See the spend analysis →
            </button>
          </div>
        </div>
      </section>

      {/* ── the four acts ──────────────────────────────────── */}
      <section className="mx-auto mt-24 max-w-5xl px-6">
        <div className="rule" />
        {ACTS.map((a) => (
          <div
            key={a.n}
            className="flex items-baseline gap-6 border-b border-paper-3 py-6"
          >
            <span className="num w-8 shrink-0 text-xs text-mute">{a.n}</span>
            <h3 className="display w-44 shrink-0 text-xl">{a.title}</h3>
            <p className="text-[15px] leading-relaxed text-mute">{a.body}</p>
          </div>
        ))}
      </section>

      {/* ── footer ─────────────────────────────────────────── */}
      <footer className="mx-auto mt-20 max-w-5xl px-6 pb-20">
        <div className="rule" />
        <div className="mt-5 flex flex-wrap items-baseline justify-between gap-4">
          <button onClick={onFeature} className="eyebrow hover:text-ink">
            See a completed run →
          </button>
          <p className="max-w-lg text-right text-xs leading-relaxed text-mute">
            Market data: NSE Nifty 50 daily closes, Jan 2020 – Jan 2021.
            Holdings are synthetic and labelled throughout. Runs are stored
            without a name or identifier.
          </p>
        </div>
      </footer>
    </div>
  );
}

function Marker({ pct, tone, label, value, band, below }) {
  const color = tone === "stated" ? "bg-stated" : "bg-revealed";
  const text = tone === "stated" ? "text-stated" : "text-revealed";
  return (
    <div className="absolute" style={{ left: `${pct}%` }}>
      <div className={`absolute -top-1.5 h-3 w-0.5 ${color}`} />
      <div
        className={`absolute ${below ? "top-5" : "bottom-5"} -translate-x-1/2 whitespace-nowrap text-center`}
      >
        <p className="eyebrow">{label}</p>
        <p className={`num text-4xl ${text}`}>{value}</p>
        <p className="text-xs text-mute">{band}</p>
      </div>
    </div>
  );
}

const ACTS = [
  {
    n: "00",
    title: "Setup",
    body: "A name, an age, a portfolio value. Synthetic money, so nothing is at stake except your honesty.",
  },
  {
    n: "01",
    title: "Stated",
    body: "Six questions, no timer, nothing moving. The condition under which people reliably overestimate their own nerve.",
  },
  {
    n: "02",
    title: "Revealed",
    body: "The room goes dark and the index starts moving. Hold, trim, exit or add — the market does not wait for you to decide.",
  },
  {
    n: "03",
    title: "Gap",
    body: "Both scores on one axis, a corrected allocation, and a panic rule you write in your own words while it still stings.",
  },
];
