import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceArea,
  CartesianGrid,
} from "recharts";

function formatCompactRupees(n) {
  if (n >= 10000000) return `₹${(n / 10000000).toFixed(2)}Cr`;
  if (n >= 100000) return `₹${(n / 100000).toFixed(1)}L`;
  if (n >= 1000) return `₹${(n / 1000).toFixed(0)}K`;
  return `₹${Math.round(n)}`;
}

function monthLabel(m) {
  if (m % 12 === 0) return `Yr ${m / 12}`;
  return "";
}

export default function GrowthChart({ months, continued, paused, pauseStartMonth, pauseMonths }) {
  const data = months.map((m, i) => ({
    month: m,
    continued: continued[i],
    paused: paused[i],
  }));

  const pauseEndMonth = pauseStartMonth + pauseMonths - 1;

  return (
    <div>
      <div className="chart-legend">
        <span>
          <span className="swatch" style={{ background: "var(--growth)" }} />
          Kept investing
        </span>
        <span>
          <span className="swatch" style={{ background: "var(--gap)" }} />
          Paused {pauseMonths > 0 ? `${pauseMonths} mo` : ""}
        </span>
      </div>
      <ResponsiveContainer width="100%" height={320}>
        <ComposedChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="var(--rule)" vertical={false} />
          <XAxis
            dataKey="month"
            tickFormatter={monthLabel}
            tick={{ fontFamily: "IBM Plex Mono", fontSize: 11, fill: "var(--ink-soft)" }}
            axisLine={{ stroke: "var(--rule-strong)" }}
            tickLine={false}
          />
          <YAxis
            tickFormatter={formatCompactRupees}
            tick={{ fontFamily: "IBM Plex Mono", fontSize: 11, fill: "var(--ink-soft)" }}
            axisLine={false}
            tickLine={false}
            width={64}
          />
          {pauseMonths > 0 && (
            <ReferenceArea
              x1={pauseStartMonth}
              x2={pauseEndMonth}
              fill="var(--gap)"
              fillOpacity={0.08}
              stroke="var(--gap)"
              strokeOpacity={0.3}
              strokeDasharray="3 3"
            />
          )}
          <Tooltip
            formatter={(value, name) => [
              `₹${Math.round(value).toLocaleString("en-IN")}`,
              name === "continued" ? "Kept investing" : "Paused",
            ]}
            labelFormatter={(m) => `Month ${m}`}
            contentStyle={{
              background: "var(--paper-raised)",
              border: "1px solid var(--rule-strong)",
              borderRadius: 4,
              fontFamily: "IBM Plex Mono",
              fontSize: 12,
            }}
          />
          <Line
            type="monotone"
            dataKey="continued"
            stroke="var(--growth)"
            strokeWidth={2.5}
            dot={false}
            isAnimationActive
            animationDuration={600}
            animationEasing="ease-out"
          />
          <Line
            type="monotone"
            dataKey="paused"
            stroke="var(--gap)"
            strokeWidth={2.5}
            dot={false}
            isAnimationActive
            animationDuration={600}
            animationEasing="ease-out"
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
