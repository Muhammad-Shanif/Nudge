import { useEffect, useRef, useState } from "react";
import SIPCalculatorForm from "./components/SIPCalculatorForm.jsx";
import SkipSimulator from "./components/SkipSimulator.jsx";
import { simulate, saveSimulation } from "./api.js";

const DEFAULT_INPUTS = {
  monthlyInvestment: 10000,
  annualRatePct: 12,
  tenureYears: 4,
  pauseStartMonth: 6,
  pauseMonths: 3,
};

export default function App() {
  const [inputs, setInputs] = useState(DEFAULT_INPUTS);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [saveState, setSaveState] = useState("idle");
  const debounceRef = useRef(null);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setLoading(true);
    debounceRef.current = setTimeout(async () => {
      try {
        setError(null);
        const data = await simulate(inputs);
        setResult(data);
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => clearTimeout(debounceRef.current);
  }, [inputs]);

  const handleSave = async () => {
    setSaveState("saving");
    try {
      await saveSimulation(inputs, `${inputs.pauseMonths}mo pause`);
      setSaveState("saved");
      setTimeout(() => setSaveState("idle"), 2500);
    } catch {
      setSaveState("error");
      setTimeout(() => setSaveState("idle"), 3000);
    }
  };

  return (
    <div className="app-shell">
      <header className="masthead">
        <div className="masthead-eyebrow">
          <span>SIP Ledger</span>
          <span>Skip Simulator</span>
        </div>
        <h1>What does a 3‑month pause actually cost you?</h1>
        <p>
          Set up your monthly SIP, then drag the slider to skip a few contributions.
          Watch the two lines drift apart, and see the exact rupee gap it leaves
          by the end of your tenure.
        </p>
      </header>

      <SIPCalculatorForm inputs={inputs} onChange={setInputs} />

      <SkipSimulator
        inputs={inputs}
        onChange={setInputs}
        result={result}
        loading={loading}
        error={error}
        onSave={handleSave}
        saveState={saveState}
      />

      <p className="footer-note">
        Figures are illustrative, assume a constant annual return, and aren't investment advice.
      </p>
    </div>
  );
}
