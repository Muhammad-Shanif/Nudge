export default function SIPCalculatorForm({ inputs, onChange }) {
  const set = (key) => (e) => {
    const v = Number(e.target.value);
    onChange({ ...inputs, [key]: Number.isNaN(v) ? 0 : v });
  };

  return (
    <div className="card">
      <h2>Set up your SIP</h2>
      <div className="field-grid">
        <div className="field">
          <label htmlFor="monthly">Monthly investment</label>
          <input
            id="monthly"
            type="number"
            min="500"
            step="500"
            value={inputs.monthlyInvestment}
            onChange={set("monthlyInvestment")}
          />
        </div>
        <div className="field">
          <label htmlFor="rate">Expected annual return (%)</label>
          <input
            id="rate"
            type="number"
            min="1"
            max="30"
            step="0.5"
            value={inputs.annualRatePct}
            onChange={set("annualRatePct")}
          />
        </div>
        <div className="field">
          <label htmlFor="tenure">Tenure (years)</label>
          <input
            id="tenure"
            type="number"
            min="1"
            max="40"
            step="1"
            value={inputs.tenureYears}
            onChange={set("tenureYears")}
          />
        </div>
      </div>
    </div>
  );
}
