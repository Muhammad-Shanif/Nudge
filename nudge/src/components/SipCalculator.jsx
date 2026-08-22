import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import GrowthChart from "./GrowthChart";
import GapTicker from "./GapTicker";
import { simulate, inr } from "../lib/sip";
import { useSession } from "../store";

/* ---------------------------------------------------------------
   SIP SKIP CALCULATOR

   Merges the standalone simulator's three components into one, and
   drops the debounced fetch: the math is synchronous now, so the
   result is derived state, not fetched state. No loading flicker, no
   error branch, no third backend to start before a demo.

   The seed is the one piece of real integration. If the statement has
   already been read, the default monthly figure is the surplus we
   found, not a round number — so the pause this card prices is the
   user's own SIP, not a hypothetical one.
   --------------------------------------------------------------- */

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

export default function SipCalculator() {
  const spend = useSession((s) => s.spend);

  const seededMonthly = useMemo(() => {
    const s = spend?.surplus?.true_monthly_surplus;
    if (!s || s < 500) return 10000;
    return Math.max(500, Math.round(s / 500) * 500);
  }, [spend]);

  const [inputs, setInputs] = useState({
    monthlyInvestment: seededMonthly,
    annualRatePct: 12,
    tenureYears: 4,
    pauseStartMonth: 6,
    pauseMonths: 3,
  });

  const result = useMemo(() => simulate(inputs), [inputs]);

  const set = (key, min, max) => (e) => {
    const v = Number(e.target.value);
    setInputs((p) => ({
      ...p,
      [key]: Number.isNaN(v) ? min : clamp(v, min, max),
    }));
  };

  const maxStart = Math.max(
    1,
    inputs.tenureYears * 12 - inputs.pauseMonths + 1
  );
  const startValue = Math.min(inputs.pauseStartMonth, maxStart);

  const seeded = Boolean(spend?.surplus?.true_monthly_surplus);

  return (
    <div>
      <div className="field-grid">
        <div className="field">
          <label htmlFor="sip-monthly">Monthly investment</label>
          <input
            id="sip-monthly"
            type="number"
            min="500"
            step="500"
            value={inputs.monthlyInvestment}
            onChange={set("monthlyInvestment", 500, 10000000)}
          />
        </div>
        <div className="field">
          <label htmlFor="sip-rate">Expected annual return (%)</label>
          <input
            id="sip-rate"
            type="number"
            min="1"
            max="30"
            step="0.5"
            value={inputs.annualRatePct}
            onChange={set("annualRatePct", 1, 30)}
          />
        </div>
        <div className="field">
          <label htmlFor="sip-tenure">Tenure (years)</label>
          <input
            id="sip-tenure"
            type="number"
            min="1"
            max="40"
            step="1"
            value={inputs.tenureYears}
            onChange={set("tenureYears", 1, 40)}
          />
        </div>
      </div>

      {seeded && (
        <p className="slider-caption" style={{ marginTop: 14 }}>
          Seeded from your statement: ₹{inr(seededMonthly)} a month is the
          surplus we found.
        </p>
      )}

      <div style={{ marginTop: 26, marginBottom: 22 }}>
        <div className="slider-row">
          <label htmlFor="sip-pause-months" style={{ margin: 0 }}>
            Pause duration
          </label>
          <span className="value">
            {inputs.pauseMonths} {inputs.pauseMonths === 1 ? "month" : "months"}
          </span>
        </div>
        <input
          id="sip-pause-months"
          type="range"
          min="0"
          max="12"
          step="1"
          value={inputs.pauseMonths}
          onChange={set("pauseMonths", 0, 12)}
        />
        <div className="slider-caption">
          Drag to see how skipping contributions changes the outcome.
        </div>
      </div>

      <div>
        <div className="slider-row">
          <label htmlFor="sip-pause-start" style={{ margin: 0 }}>
            Pause starts at month
          </label>
          <span className="value">{startValue}</span>
        </div>
        <input
          id="sip-pause-start"
          type="range"
          min="1"
          max={maxStart}
          step="1"
          value={startValue}
          onChange={set("pauseStartMonth", 1, maxStart)}
        />
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={`${inputs.pauseMonths}-${startValue}-${inputs.tenureYears}`}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          style={{ marginTop: 18 }}
        >
          <GrowthChart
            months={result.months}
            continued={result.continued}
            paused={result.paused}
            pauseStartMonth={result.pauseStartMonth}
            pauseMonths={result.pauseMonths}
          />

          <div className="gap-ticker">
            <GapTicker
              value={result.summary.finalGap}
              label="The pause costs you, at the end of your tenure"
            />
          </div>

          <div className="stat-strip">
            <div className="stat growth">
              <div className="label">If you kept investing</div>
              <div className="value">₹{inr(result.summary.finalContinued)}</div>
            </div>
            <div className="stat gap">
              <div className="label">If you paused</div>
              <div className="value">₹{inr(result.summary.finalPaused)}</div>
            </div>
            <div className="stat">
              <div className="label">Contributions skipped</div>
              <div className="value">
                ₹{inr(result.summary.skippedContribution)}
              </div>
            </div>
            <div className="stat">
              <div className="label">Growth lost to the pause</div>
              <div className="value">
                ₹{inr(result.summary.growthLostToPause)}
              </div>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>

      <p className="slider-caption" style={{ marginTop: 22 }}>
        Illustrative only. Assumes a constant annual return and is not
        investment advice.
      </p>
    </div>
  );
}
