import { useEffect, useRef, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { NIFTY_2020 } from "../data/nifty2020";
import { useSession } from "../store";

/* ---------------------------------------------------------------
   THE DRAWDOWN ROOM

   PRESSURE = "pause"  → the replay stops dead at each decision.
                         Calm, deliberate, no cost to thinking.
   PRESSURE = "drift"  → the replay slows to a quarter speed but keeps
                         running. No clock, no timeout — but the price
                         keeps moving while you decide, and you watch
                         your own money fall as you deliberate.

   Flip the constant, reload, feel both. Then pick.

   Either way latency is measured silently — a 1.2s panic sell and an
   11s deliberation are different animals, and scoring.js already
   knows that. The user is never shown anything about timing.

   ?fast=1 runs it at 12x for testing. Use it on every code change.
   --------------------------------------------------------------- */

const PRESSURE = "drift";        // "pause" | "drift"
const DAY_MS = 170;   // 263 trading days -> ~45s
const DRIFT_SLOWDOWN = 4;
const CHECKPOINTS = [-5, -12, -20, -28, -35];
const REENTRY_GAIN = 22;
const MAX_TOPUPS = 2;            // you cannot deposit your way out of a drawdown

const EVENTS = {
  "2020-02-28": "Global markets sell off as the virus spreads beyond China.",
  "2020-03-12": "WHO declares a pandemic. Nifty posts its worst day since 2008.",
  "2020-03-13": "Circuit breaker triggered — Indian markets halted for 45 minutes.",
  "2020-03-23": "Nifty closes at 7,610 — down 38% from January.",
  "2020-03-24": "A nationwide lockdown is announced, effective midnight.",
  "2020-06-01": "Markets have recovered a third of the fall. Most sellers are still out.",
  "2020-11-09": "Nifty closes above its January peak for the first time. The fall is fully erased.",
  "2021-01-21": "The index is trading well clear of where this simulation started.",
};

const inr = (n) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Math.round(n));

const CLOSES = NIFTY_2020.map((d) => d.c);
const LO = Math.min(...CLOSES) * 0.97;
const HI = Math.max(...CLOSES) * 1.01;
const W = 1000;
const H = 300;
const LAST = NIFTY_2020.length - 1;
const xAt = (i) => (i / LAST) * W;
const yAt = (c) => H - ((c - LO) / (HI - LO)) * H;

export default function DrawdownRoom() {
  const persona = useSession((s) => s.persona);
  const logEvent = useSession((s) => s.logEvent);
  const commitRevealed = useSession((s) => s.commitRevealed);
  const commitGap = useSession((s) => s.commitGap);
  const next = useSession((s) => s.next);

  const fast = new URLSearchParams(window.location.search).has("fast");
  const baseMs = fast ? DAY_MS / 12 : DAY_MS;

  const startUnits = persona.portfolioValue / NIFTY_2020[0].c;

  const [i, setI] = useState(0);
  const [units, setUnits] = useState(startUnits);
  const [cash, setCash] = useState(0);
  const [added, setAdded] = useState(0);
  const [topUps, setTopUps] = useState(0);
  const [marks, setMarks] = useState([]);
  const [prompt, setPrompt] = useState(null);
  const [done, setDone] = useState(false);

  const firedRef = useRef(new Set());
  const askedReentryRef = useRef(false);
  const promptStartRef = useRef(0);
  const valueAtPromptRef = useRef(0);
  const exitedAtRef = useRef(null);
  const reenteredRef = useRef(false);

  const day = NIFTY_2020[i];
  const dd = day.dd;   // drawdown from the running peak — drives CHECKPOINTS only
  // What the user actually experiences: change since their money went in.
  // dd is wrong to display once the series runs past the crash, because the
  // running peak becomes the Jan 2021 high and the last frame reads "-6.9%"
  // even though anyone who held is up 11%.
  const sinceStart = (day.c / NIFTY_2020[0].c - 1) * 100;
  const value = cash + units * day.c;
  const invested = persona.portfolioValue + added;
  // The shadow: your STARTING balance invested on day one and never touched.
  // Any money you top up later stays on its books as idle cash — it does not
  // deploy it, because the shadow does nothing.
  //
  // The cash has to stay counted. Drop it and you beat the shadow simply by
  // depositing more, which measures your bank balance rather than your nerve.
  const holdValue = startUnits * day.c + added;

  const drifting = prompt !== null && PRESSURE === "drift";
  const halted = done || (prompt !== null && PRESSURE === "pause");
  const tickMs = drifting ? baseMs * DRIFT_SLOWDOWN : baseMs;

  /* --- playback ------------------------------------------------- */
  useEffect(() => {
    if (halted) return;
    const id = setInterval(() => {
      setI((prev) => (prev >= LAST ? prev : prev + 1));
    }, tickMs);
    return () => clearInterval(id);
  }, [halted, tickMs]);

  const decide = useCallback(
    (action) => {
      const latencyMs = promptStartRef.current
        ? Math.round(performance.now() - promptStartRef.current)
        : null;

      if (action === "trim") {
        setCash((c) => c + units * 0.5 * day.c);
        setUnits((u) => u * 0.5);
      } else if (action === "exit") {
        setCash((c) => c + units * day.c);
        setUnits(0);
        if (exitedAtRef.current === null) exitedAtRef.current = i;
      } else if (action === "add") {
        const top = persona.portfolioValue * 0.2;
        setAdded((a) => a + top);
        setTopUps((t) => t + 1);
        setUnits((u) => u + top / day.c);
      } else if (action === "buyback") {
        setUnits((u) => u + cash / day.c);
        setCash(0);
        reenteredRef.current = true;
      }

      if (action !== "hold") setMarks((m) => [...m, { i, action }]);

      logEvent({
        dayIndex: i,
        date: day.d,
        drawdownPct: dd,
        action: action === "buyback" ? "add" : action,
        latencyMs,
      });

      promptStartRef.current = 0;
      setPrompt(null);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [i, units, cash, added]
  );

  function openPrompt(p) {
    promptStartRef.current = performance.now();
    valueAtPromptRef.current = value;
    setPrompt(p);
  }

  function finish() {
    setDone(true);
    const last = NIFTY_2020[LAST];
    commitRevealed({
      exitedAt: exitedAtRef.current,
      reentered: reenteredRef.current,
      survivedToEnd: exitedAtRef.current === null,
      finalValue: Math.round(cash + units * last.c),
      holdValue: Math.round(startUnits * last.c + added),
      invested: Math.round(invested),
    });
    commitGap();
  }

  /* --- checkpoints ---------------------------------------------- */
  useEffect(() => {
    if (done) return;

    if (i >= LAST) {
      if (prompt) decide("hold");   // holding changes nothing, safe to resolve
      finish();
      return;
    }
    if (prompt) return;

    for (const t of CHECKPOINTS) {
      if (dd <= t && !firedRef.current.has(t)) {
        firedRef.current.add(t);
        if (units > 0) return openPrompt({ kind: "drawdown", threshold: t });
      }
    }

    const low = Math.min(...NIFTY_2020.slice(0, i + 1).map((d) => d.c));
    const offLow = ((day.c - low) / low) * 100;
    if (units === 0 && cash > 0 && offLow >= REENTRY_GAIN && !askedReentryRef.current) {
      askedReentryRef.current = true;
      openPrompt({ kind: "reentry", offLow: Math.round(offLow) });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);

  const path = NIFTY_2020.slice(0, i + 1)
    .map((d, k) => `${k ? "L" : "M"}${xAt(k).toFixed(1)},${yAt(d.c).toFixed(1)}`)
    .join(" ");

  const pnl = value - invested;
  const slippage = valueAtPromptRef.current - value;

  return (
    <div className="mx-auto max-w-5xl px-6 pb-16 pt-10">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="eyebrow">Your portfolio</p>
          <p className="num mt-1 text-5xl tracking-tight">{inr(value)}</p>
          <p className={`num mt-1 text-sm ${pnl < 0 ? "text-loss" : "text-gain"}`}>
            {pnl >= 0 ? "+" : ""}
            {inr(pnl)}
          </p>
          {cash > 0 && (
            <p className="num mt-2 text-xs text-white/50">
              {inr(units * day.c)} invested · {inr(cash)} in cash
            </p>
          )}
        </div>
        <div className="text-right">
          <p className="eyebrow">Nifty 50 · {day.d}</p>
          <p className="num mt-1 text-3xl">{day.c.toLocaleString("en-IN")}</p>
          <p className={`num mt-1 text-sm ${sinceStart < 0 ? "text-loss" : "text-gain"}`}>
            {sinceStart >= 0 ? "+" : ""}
            {sinceStart.toFixed(1)}% since you invested
          </p>
        </div>
      </div>

      <div className="mt-6 h-px w-full bg-white/12">
        <div
          className="h-px bg-white/50 transition-[width] duration-200"
          style={{ width: `${(i / LAST) * 100}%` }}
        />
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="mt-4 w-full" preserveAspectRatio="none">
        <line x1="0" y1={yAt(NIFTY_2020[0].c)} x2={W} y2={yAt(NIFTY_2020[0].c)}
              stroke="currentColor" strokeOpacity="0.18" strokeDasharray="3 5" />
        <path d={path} fill="none" stroke="var(--color-loss)" strokeWidth="2"
              vectorEffect="non-scaling-stroke" />
        {marks.map((m, k) => (
          <circle key={k} cx={xAt(m.i)} cy={yAt(NIFTY_2020[m.i].c)} r="4"
                  fill="var(--color-revealed)" />
        ))}
        <circle cx={xAt(i)} cy={yAt(day.c)} r="4" fill="var(--color-loss)" />
      </svg>

      <div className="mt-3 h-6">
        <AnimatePresence mode="wait">
          {EVENTS[day.d] && (
            <motion.p key={day.d} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }} className="text-sm text-white/70">
              <span className="num mr-2 text-white/40">{day.d}</span>
              {EVENTS[day.d]}
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      {!done && !prompt && units > 0 && (
        <div className="mt-8 flex flex-wrap gap-2">
          <Btn onClick={() => decide("trim")}>Sell half</Btn>
          <Btn onClick={() => decide("exit")}>Sell everything</Btn>
          {topUps < MAX_TOPUPS && (
            <Btn onClick={() => decide("add")}>Invest 20% more</Btn>
          )}
        </div>
      )}

      <AnimatePresence>
        {prompt && (
          <motion.div initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
                      exit={{ opacity: 0 }} className="mt-8 border border-white/20 p-6">
            <p className="eyebrow" style={{ color: "#fff" }}>
              {prompt.kind === "reentry" ? "The market is recovering" : "Your move"}
            </p>

            <p className="display mt-3 text-3xl">
              {prompt.kind === "reentry"
                ? `Nifty is up ${prompt.offLow}% off the low. You're holding ${inr(cash)} in cash.`
                : `You're down ${Math.abs(sinceStart).toFixed(0)}%. That's ${inr(invested - value)} gone.`}
            </p>

            <div className="mt-5 flex flex-wrap gap-2">
              {prompt.kind === "reentry" ? (
                <>
                  <Btn onClick={() => decide("buyback")}>Buy back in</Btn>
                  <Btn onClick={() => decide("hold")}>Stay in cash</Btn>
                </>
              ) : (
                <>
                  <Btn onClick={() => decide("hold")}>Do nothing</Btn>
                  <Btn onClick={() => decide("trim")}>Sell half</Btn>
                  <Btn onClick={() => decide("exit")}>Sell everything</Btn>
                  {topUps < MAX_TOPUPS && (
                    <Btn onClick={() => decide("add")}>Invest 20% more</Btn>
                  )}
                </>
              )}
            </div>

            {PRESSURE === "drift" && slippage > 0 && (
              <p className="num mt-4 text-xs text-loss/80">
                −{inr(slippage)} since this decision appeared. The market isn't waiting.
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {done && (
        <div className="mt-10">
          <p className="eyebrow" style={{ color: "#fff" }}>29 January 2021</p>
          <p className="display mt-2 text-4xl">You finished with {inr(value)}.</p>
          <p className="mt-2 text-white/60">
            Had you done nothing: {inr(holdValue)}.
          </p>
          <button onClick={next} className="mt-7 bg-paper px-7 py-3.5 text-ink">
            See the gap <span className="num text-xs opacity-60">03 →</span>
          </button>
        </div>
      )}
    </div>
  );
}

function Btn({ children, onClick }) {
  return (
    <button onClick={onClick}
            className="border border-white/30 px-4 py-2.5 text-sm text-white transition hover:bg-white hover:text-ink">
      {children}
    </button>
  );
}
