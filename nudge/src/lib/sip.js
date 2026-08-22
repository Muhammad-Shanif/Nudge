/* ---------------------------------------------------------------
   SIP compounding math — a direct port of sip_simulator/backend/
   sip_math.py.

   This ran as a FastAPI service on port 8000, which is the same port
   the Nudge backend already occupies, and it was fetched on a 220ms
   debounce off every slider tick. It is a thirty-line arithmetic loop.
   Running it in the browser makes the slider instant, removes a third
   process from the demo, and means the calculator cannot break during
   judging.

   Model: at the start of every month a contribution (if any) is added
   to the corpus, then the whole corpus compounds for that month. This
   is the contribution-then-grow convention used by essentially every
   Indian SIP calculator. A "paused" run is identical except that
   contributions are zero inside the pause window — the existing corpus
   keeps compounding, it just stops receiving new money.
   --------------------------------------------------------------- */

const r2 = (n) => Math.round(n * 100) / 100;

function buildSeries(monthly, annualRatePct, totalMonths, pauseStart = 0, pauseMonths = 0) {
  const r = annualRatePct / 100 / 12;
  const pauseEnd = pauseStart + pauseMonths; // exclusive
  let corpus = 0;
  const series = [];

  for (let month = 1; month <= totalMonths; month++) {
    const paused = pauseMonths > 0 && month >= pauseStart && month < pauseEnd;
    corpus = (corpus + (paused ? 0 : monthly)) * (1 + r);
    series.push(r2(corpus));
  }
  return series;
}

function totalInvested(monthly, totalMonths, pauseStart = 0, pauseMonths = 0) {
  const pauseEnd = pauseStart + pauseMonths;
  let months = 0;
  for (let month = 1; month <= totalMonths; month++) {
    const paused = pauseMonths > 0 && month >= pauseStart && month < pauseEnd;
    if (!paused) months++;
  }
  return r2(months * monthly);
}

export function simulate({
  monthlyInvestment,
  annualRatePct,
  tenureYears,
  pauseStartMonth,
  pauseMonths,
}) {
  const totalMonths = Math.max(1, Math.round(tenureYears * 12));

  /* The Python service 400'd when the pause ran past the tenure. A
     thrown error on a slider drag is a dead demo, so clamp instead. */
  const months = Math.max(0, Math.min(pauseMonths, totalMonths));
  const start = Math.max(1, Math.min(pauseStartMonth, totalMonths - months + 1));

  const continued = buildSeries(monthlyInvestment, annualRatePct, totalMonths);
  const paused = buildSeries(monthlyInvestment, annualRatePct, totalMonths, start, months);

  const gapSeries = continued.map((c, i) => r2(c - paused[i]));

  const investedContinued = totalInvested(monthlyInvestment, totalMonths);
  const investedPaused = totalInvested(monthlyInvestment, totalMonths, start, months);
  const finalGap = gapSeries.at(-1) ?? 0;

  return {
    months: Array.from({ length: totalMonths }, (_, i) => i + 1),
    continued,
    paused,
    gapSeries,
    pauseStartMonth: start,
    pauseMonths: months,
    summary: {
      finalContinued: continued.at(-1) ?? 0,
      finalPaused: paused.at(-1) ?? 0,
      finalGap,
      investedContinued,
      investedPaused,
      skippedContribution: r2(investedContinued - investedPaused),
      growthLostToPause: r2(finalGap - (investedContinued - investedPaused)),
    },
  };
}

export const inr = (n) => Math.round(n || 0).toLocaleString("en-IN");
