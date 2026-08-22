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

/* Colours and type come from the theme tokens, not literals, so this
   chart follows the app if the palette ever moves again. */
const MONO = "IBM Plex Mono, ui-monospace, monospace";

function compactRupees(n) {
  if (n >= 1e7) return `₹${(n / 1e7).toFixed(2)}Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(1)}L`;
  if (n >= 1e3) return `₹${(n / 1e3).toFixed(0)}K`;
  return `₹${Math.round(n)}`;
}

const yearTick = (m) => (m % 12 === 0 ? `Yr ${m / 12}` : "");

export default function GrowthChart({
  months,
  continued,
  paused,
  pauseStartMonth,
  pauseMonths,
}) {
  const data = months.map((m, i) => ({
    month: m,
    continued: continued[i],
    paused: paused[i],
  }));

  const pauseEndMonth = pauseStartMonth + pauseMonths - 1;
  const tick = { fontFamily: MONO, fontSize: 11, fill: "var(--color-mute)" };

  return (
    <div>
      <div className="chart-legend">
        <span>
          <span className="swatch" style={{ background: "var(--color-stated)" }} />
          Kept investing
        </span>
        <span>
          <span className="swatch" style={{ background: "var(--color-revealed)" }} />
          Paused {pauseMonths > 0 ? `${pauseMonths} mo` : ""}
        </span>
      </div>

      <ResponsiveContainer width="100%" height={300}>
        <ComposedChart data={data} margin={{ top: 8, right: 28, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="var(--color-paper-3)" vertical={false} />
          <XAxis
            dataKey="month"
            tickFormatter={yearTick}
            /* Without an explicit interval recharts thins the axis and
               drops most of the year marks, leaving one lonely label
               clipped at the right edge. 11 = every 12th month. */
            interval={11}
            tick={tick}
            axisLine={{ stroke: "var(--color-paper-4)" }}
            tickLine={false}
          />
          <YAxis
            tickFormatter={compactRupees}
            tick={tick}
            axisLine={false}
            tickLine={false}
            width={64}
          />
          {pauseMonths > 0 && (
            <ReferenceArea
              x1={pauseStartMonth}
              x2={pauseEndMonth}
              fill="var(--color-revealed)"
              fillOpacity={0.08}
              stroke="var(--color-revealed)"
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
              background: "var(--color-paper-2)",
              border: "1px solid var(--color-paper-4)",
              borderRadius: 4,
              fontFamily: MONO,
              fontSize: 12,
            }}
          />
          <Line
            type="monotone"
            dataKey="continued"
            stroke="var(--color-stated)"
            strokeWidth={2.5}
            dot={false}
            animationDuration={600}
            animationEasing="ease-out"
          />
          <Line
            type="monotone"
            dataKey="paused"
            stroke="var(--color-revealed)"
            strokeWidth={2.5}
            dot={false}
            animationDuration={600}
            animationEasing="ease-out"
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
