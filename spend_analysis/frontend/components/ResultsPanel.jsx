"use client";

import { formatINR } from "@/lib/format";
import { useCountUp } from "./CountUpNumber";

export function ResultsPanel({ result }) {
  const { surplus, goal_mapping: goalMapping, transaction_count: transactionCount, recurring_count: recurringCount } =
    result;
  const animatedSurplus = useCountUp(surplus.true_monthly_surplus);

  const rows = [
    { label: "Avg. monthly income", value: surplus.avg_monthly_income },
    { label: "Avg. monthly expense", value: surplus.avg_monthly_expense },
    { label: "Recurring commitments", value: surplus.avg_recurring_expense },
    { label: "Discretionary spend", value: surplus.avg_discretionary_expense },
  ];

  return (
    <div className="animate-fade-up">
      <div className="receipt-edge" aria-hidden="true" />
      <div className="bg-[#FBFAF7] border border-line border-t-0 rounded-b-lg px-6 sm:px-8 py-8 shadow-sm">
        <p className="font-mono text-xs uppercase tracking-widest text-ink/50 mb-1">
          {surplus.months_covered} month{surplus.months_covered === 1 ? "" : "s"} covered · {transactionCount}{" "}
          transactions · {recurringCount} recurring
        </p>
        <h2 className="font-display text-2xl mb-6">What&apos;s actually left over</h2>

        <dl className="space-y-3 mb-8">
          {rows.map((row) => (
            <div key={row.label} className="flex items-baseline">
              <dt className="text-sm text-ink/70">{row.label}</dt>
              <span className="leader" aria-hidden="true" />
              <dd className="font-mono text-sm tabular-nums">{formatINR(row.value)}</dd>
            </div>
          ))}
        </dl>

        <div className="border-t border-line pt-6 flex items-baseline justify-between">
          <span className="font-display text-lg">True monthly surplus</span>
          <span className="font-mono text-3xl text-marigold tabular-nums">{formatINR(animatedSurplus)}</span>
        </div>

        {goalMapping && (
          <div className="mt-8 bg-moss/5 border border-moss/20 rounded-md px-5 py-5">
            {goalMapping.feasible ? (
              <>
                <p className="text-sm text-ink/70 mb-1">Suggested monthly allocation</p>
                <p className="font-mono text-2xl text-moss mb-3 tabular-nums">
                  {formatINR(goalMapping.suggested_monthly_allocation)}
                </p>
                <p className="text-sm text-ink/70">
                  At that pace, you&apos;d reach this goal in{" "}
                  <span className="font-medium text-ink">{goalMapping.months_to_goal} months</span>.
                </p>
              </>
            ) : (
              <p className="text-sm text-ink/70">
                This statement doesn&apos;t show a positive surplus to allocate toward a goal yet.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
