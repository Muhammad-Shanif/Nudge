const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

export async function simulate({
  monthlyInvestment,
  annualRatePct,
  tenureYears,
  pauseStartMonth,
  pauseMonths,
}) {
  const res = await fetch(`${API_BASE}/api/simulate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      monthly_investment: monthlyInvestment,
      annual_rate_pct: annualRatePct,
      tenure_years: tenureYears,
      pause_start_month: pauseStartMonth,
      pause_months: pauseMonths,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Simulation failed");
  }
  return res.json();
}

export async function saveSimulation(payload, label) {
  const res = await fetch(`${API_BASE}/api/simulations`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      monthly_investment: payload.monthlyInvestment,
      annual_rate_pct: payload.annualRatePct,
      tenure_years: payload.tenureYears,
      pause_start_month: payload.pauseStartMonth,
      pause_months: payload.pauseMonths,
      label,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Save failed");
  }
  return res.json();
}
