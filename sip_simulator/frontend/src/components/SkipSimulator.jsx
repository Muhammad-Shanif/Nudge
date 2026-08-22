import { motion, AnimatePresence } from "framer-motion";
import GrowthChart from "./GrowthChart.jsx";
import GapTicker from "./GapTicker.jsx";

export default function SkipSimulator({
  inputs,
  onChange,
  result,
  loading,
  error,
  onSave,
  saveState,
}) {
  const maxStartMonth = Math.max(1, inputs.tenureYears * 12 - inputs.pauseMonths + 1);

  const setPauseMonths = (e) => {
    onChange({ ...inputs, pauseMonths: Number(e.target.value) });
  };

  const setPauseStart = (e) => {
    onChange({ ...inputs, pauseStartMonth: Number(e.target.value) });
  };

  return (
    <div className="card">
      <h2>What if I paused my SIP for a while?</h2>

      <div style={{ marginBottom: 22 }}>
        <div className="slider-row">
          <label htmlFor="pauseMonths" style={{ margin: 0 }}>
            Pause duration
          </label>
          <span className="value">
            {inputs.pauseMonths} {inputs.pauseMonths === 1 ? "month" : "months"}
          </span>
        </div>
        <input
          id="pauseMonths"
          type="range"
          min="0"
          max="12"
          step="1"
          value={inputs.pauseMonths}
          onChange={setPauseMonths}
        />
        <div className="slider-caption">
          Drag to see how skipping contributions changes the outcome.
        </div>
      </div>

      <div style={{ marginBottom: 6 }}>
        <div className="slider-row">
          <label htmlFor="pauseStart" style={{ margin: 0 }}>
            Pause starts at month
          </label>
          <span className="value">{inputs.pauseStartMonth}</span>
        </div>
        <input
          id="pauseStart"
          type="range"
          min="1"
          max={maxStartMonth}
          step="1"
          value={Math.min(inputs.pauseStartMonth, maxStartMonth)}
          onChange={setPauseStart}
        />
      </div>

      {error && <div className="status-msg">⚠ {error}</div>}

      <AnimatePresence mode="wait">
        {result && (
          <motion.div
            key={`${inputs.pauseMonths}-${inputs.pauseStartMonth}-${inputs.monthlyInvestment}-${inputs.annualRatePct}-${inputs.tenureYears}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            <GrowthChart
              months={result.months}
              continued={result.continued}
              paused={result.paused}
              pauseStartMonth={inputs.pauseStartMonth}
              pauseMonths={inputs.pauseMonths}
            />

            <div className="gap-ticker">
              <GapTicker value={result.summary.final_gap} label="The pause costs you, at the end of your tenure" />
            </div>

            <div className="stat-strip">
              <div className="stat growth">
                <div className="label">If you kept investing</div>
                <div className="value">
                  ₹{Math.round(result.summary.final_continued).toLocaleString("en-IN")}
                </div>
              </div>
              <div className="stat gap">
                <div className="label">If you paused</div>
                <div className="value">
                  ₹{Math.round(result.summary.final_paused).toLocaleString("en-IN")}
                </div>
              </div>
              <div className="stat">
                <div className="label">Contributions skipped</div>
                <div className="value">
                  ₹{Math.round(result.summary.skipped_contribution).toLocaleString("en-IN")}
                </div>
              </div>
              <div className="stat">
                <div className="label">Growth lost to the pause</div>
                <div className="value">
                  ₹{Math.round(result.summary.growth_lost_to_pause).toLocaleString("en-IN")}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      
    </div>
  );
}
