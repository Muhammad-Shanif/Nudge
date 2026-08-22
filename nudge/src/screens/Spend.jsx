import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { useSession } from "../store";
import { uploadStatement } from "../lib/spend";

/* ---------------------------------------------------------------
   SPEND — the statement side of the product.

   Same backend contract as the standalone Next.js version; the UI is
   rewritten in the app's own tokens (.eyebrow / .display / .num /
   .rule) so it doesn't read as a bolted-on second product. Nothing
   from tailwind.config.js's moss/marigold palette survives — those
   map to --color-gain and --color-stated here.
   --------------------------------------------------------------- */

const inr = (n) =>
  n == null
    ? "—"
    : new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0,
      }).format(n);

export default function Spend() {
  const goto = useSession((s) => s.goto);
  const setSpend = useSession((s) => s.setSpend);
  const result = useSession((s) => s.spend);

  const [file, setFile] = useState(null);
  const [password, setPassword] = useState("");
  const [goalName, setGoalName] = useState("");
  const [goalAmount, setGoalAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const inputRef = useRef(null);

  const isPdf = Boolean(file?.name?.toLowerCase().endsWith(".pdf"));

  async function submit() {
    if (!file || busy) return;
    setBusy(true);
    setErr(null);
    try {
      const data = await uploadStatement({
        file,
        password: password || undefined,
        goalName: goalName || undefined,
        goalAmount: goalAmount ? Number(goalAmount) : undefined,
      });
      setSpend(data);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-6 pb-24 pt-12">
      {/* Spend is a parallel track, so it isn't in the acts rail and
          had no exit — you arrived from the dashboard and then had to
          use the browser's back button to leave. */}
      <button
        onClick={() => goto("dashboard")}
        className="group mb-7 inline-flex items-center gap-2 text-sm text-mute transition hover:text-ink"
      >
        <span className="num text-xs transition group-hover:-translate-x-1">←</span>
        <span>Back to your dashboard</span>
      </button>

      <p className="eyebrow">Statement → surplus → goal</p>
      <h1 className="display mt-3 text-[clamp(2rem,4.5vw,3rem)]">
        See what's actually
        <br />
        left over.
      </h1>
      <p className="mt-4 max-w-xl leading-relaxed text-mute">
        Upload a bank or UPI statement. We separate recurring commitments from
        discretionary spend and give you the real monthly surplus you could
        commit to a goal. The file itself is parsed in memory and never
        written anywhere; only the derived figures are kept.
      </p>

      <div className="rule my-10" />

      {/* ---------- upload ---------- */}
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const f = e.dataTransfer.files?.[0];
          if (f) setFile(f);
        }}
        className="cursor-pointer border border-dashed border-ink/30 px-6 py-12 text-center transition hover:border-ink"
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.csv"
          hidden
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
        {file ? (
          <>
            <p className="num text-[15px]">{file.name}</p>
            <p className="eyebrow mt-2">Click to replace</p>
          </>
        ) : (
          <>
            <p className="text-[17px]">Drop a statement here, or click to pick one</p>
            <p className="eyebrow mt-2">PDF or CSV</p>
          </>
        )}
      </div>

      {file && (
        <div className="mt-8 space-y-7">
          {isPdf && (
            <Field label="Statement password" hint="Leave blank if it isn't protected.">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full max-w-sm border-b border-ink/25 bg-transparent pb-2 text-xl outline-none focus:border-ink"
              />
            </Field>
          )}

          <div className="grid gap-7 sm:grid-cols-2">
            <Field label="Goal">
              <input
                value={goalName}
                onChange={(e) => setGoalName(e.target.value)}
                placeholder="Emergency fund"
                className="w-full border-b border-ink/25 bg-transparent pb-2 text-xl outline-none placeholder:text-paper-3 focus:border-ink"
              />
            </Field>
            <Field label="Target amount">
              <input
                inputMode="numeric"
                value={goalAmount}
                onChange={(e) => setGoalAmount(e.target.value.replace(/\D/g, ""))}
                placeholder="300000"
                className="num w-full border-b border-ink/25 bg-transparent pb-2 text-xl outline-none placeholder:text-paper-3 focus:border-ink"
              />
            </Field>
          </div>

          <button
            onClick={submit}
            disabled={busy}
            className="bg-ink px-7 py-3.5 text-paper transition disabled:bg-paper-3 disabled:text-mute"
          >
            {busy ? "Reading the statement…" : "Find my surplus"}
          </button>
        </div>
      )}

      {err && <p className="mt-6 max-w-xl text-sm text-loss">{err}</p>}

      {/* ---------- result ---------- */}
      {result && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-14"
        >
          <div className="rule mb-10" />
          <p className="eyebrow">
            {result.surplus.months_covered} months · {result.transaction_count}{" "}
            transactions · {result.recurring_count} recurring
          </p>
          <h2 className="display mt-3 text-2xl">What's actually left over</h2>

          <dl className="mt-7 space-y-3">
            {[
              ["Average monthly income", result.surplus.avg_monthly_income],
              ["Average monthly expense", result.surplus.avg_monthly_expense],
              ["Recurring commitments", result.surplus.avg_recurring_expense],
              ["Discretionary spend", result.surplus.avg_discretionary_expense],
            ].map(([label, v]) => (
              <div key={label} className="flex items-baseline justify-between border-b border-paper-3 pb-2">
                <dt className="text-sm text-mute">{label}</dt>
                <dd className="num text-sm">{inr(v)}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-8 flex items-end justify-between">
            <p className="display text-lg">True monthly surplus</p>
            <p className="num text-4xl text-gain">
              {inr(result.surplus.true_monthly_surplus)}
            </p>
          </div>

          {result.goal_mapping && (
            <div className="mt-10 border-l-2 border-ink/30 pl-5">
              {result.goal_mapping.feasible ? (
                <>
                  <p className="eyebrow">Suggested monthly allocation</p>
                  <p className="num mt-1 text-3xl text-stated">
                    {inr(result.goal_mapping.suggested_monthly_allocation)}
                  </p>
                  <p className="mt-3 max-w-md text-sm text-mute">
                    At that pace you'd reach{" "}
                    {goalName || "this goal"} in{" "}
                    <span className="num">{result.goal_mapping.months_to_goal}</span>{" "}
                    months.
                  </p>
                </>
              ) : (
                <p className="max-w-md text-sm text-mute">
                  This statement doesn't show a positive surplus to allocate yet.
                </p>
              )}
            </div>
          )}

          <div className="rule my-12" />

          <p className="max-w-xl leading-relaxed text-mute">
            This is capacity, not tolerance. It tells you how much you could
            invest each month — not how much volatility you'll actually sit
            through. That's the other half.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-6">
            <button
              onClick={() => goto("quiz")}
              className="group inline-flex items-center gap-3 bg-ink px-7 py-3.5 text-paper"
            >
              <span className="text-[15px]">Measure your risk gap</span>
              <span className="num text-xs opacity-60 transition group-hover:translate-x-1">
                01 →
              </span>
            </button>
            <button
              onClick={() => goto("dashboard")}
              className="text-sm text-mute underline-offset-4 hover:underline"
            >
              Back to your dashboard
            </button>
          </div>
        </motion.section>
      )}
    </div>
  );
}

function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="eyebrow">{label}</span>
      <div className="mt-2.5">{children}</div>
      {hint && <p className="mt-2 text-[13px] text-mute">{hint}</p>}
    </label>
  );
}
