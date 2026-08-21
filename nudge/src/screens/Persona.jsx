import { useSession } from "../store";

const PRESETS = [200000, 500000, 1000000, 2500000];

const inr = (n) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n);

export default function Persona() {
  const { persona, setPersona, next } = useSession();
  const ready = persona.name.trim().length > 0 && persona.portfolioValue > 0;

  return (
    <div className="mx-auto max-w-3xl px-6 pb-24 pt-10">
      <p className="eyebrow">Two measurements, one gap</p>

      <h1 className="display mt-4 text-[clamp(1.9rem,4vw,3rem)]">
        A risk quiz measures
        <br />
        what you <span className="text-stated">say</span>.
        <br />
        We also measure what
        <br />
        you <span className="text-revealed">do</span>.
      </h1>

      <p className="mt-7 max-w-lg text-[17px] leading-relaxed text-mute">
        You'll answer six questions, then sit through the Indian market between
        January and August 2020 — real Nifty 50 closes, a real 38% fall — with
        your money on the line and a clock running. Then we show you the
        distance between the two.
      </p>

      <div className="rule my-8" />

      <div className="grid gap-9 sm:grid-cols-[1fr_auto]">
        <div className="space-y-8">
          <Field label="Your name">
            <input
              autoFocus
              value={persona.name}
              onChange={(e) => setPersona({ name: e.target.value })}
              placeholder="Ananya"
              className="w-full border-b border-ink/25 bg-transparent pb-2 text-2xl outline-none placeholder:text-paper-3 focus:border-ink"
            />
          </Field>

          <Field label="Age" hint="Used only to frame your time horizon.">
            <input
              inputMode="numeric"
              value={persona.age}
              onChange={(e) =>
                setPersona({ age: e.target.value.replace(/\D/g, "").slice(0, 2) })
              }
              placeholder="24"
              className="num w-24 border-b border-ink/25 bg-transparent pb-2 text-2xl outline-none placeholder:text-paper-3 focus:border-ink"
            />
          </Field>

          <Field
            label="Portfolio you'll be risking"
            hint="Simulated money. Pick an amount that would make you flinch."
          >
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((v) => (
                <button
                  key={v}
                  onClick={() => setPersona({ portfolioValue: v })}
                  className={`num border px-3.5 py-2 text-sm transition ${
                    persona.portfolioValue === v
                      ? "border-ink bg-ink text-paper"
                      : "border-ink/25 hover:border-ink"
                  }`}
                >
                  {inr(v)}
                </button>
              ))}
            </div>
          </Field>
        </div>

        <aside className="border-l border-paper-3 pl-6 text-sm text-mute sm:max-w-[15rem]">
          <p className="eyebrow mb-3">On the data</p>
          <p className="leading-relaxed">
            Market prices are real, pulled from the NSE Nifty 50 index. Your
            holdings are simulated. We don't ask for a single real account.
          </p>
          <p className="mt-4 leading-relaxed">
            Nothing here is investment advice — it's a measurement of your own
            behaviour.
          </p>
        </aside>
      </div>

      <div className="rule my-12" />

      <button
        disabled={!ready}
        onClick={next}
        className="group inline-flex items-center gap-3 bg-ink px-7 py-3.5 text-paper transition disabled:cursor-not-allowed disabled:bg-paper-3 disabled:text-mute"
      >
        <span className="text-[15px]">Start with the questions</span>
        <span className="num text-xs opacity-60 transition group-hover:translate-x-1">
          01 →
        </span>
      </button>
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
