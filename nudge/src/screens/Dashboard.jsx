import { useSession } from "../store";
import SipCalculator from "../components/SipCalculator";

/* ---------------------------------------------------------------
   DASHBOARD — the post-login hub.

   Three tracks, deliberately unequal. The risk gap is the argument the
   pitch makes, so it gets the numbers. Spend is the second
   measurement. The SIP card is the consequence: it prices, in rupees,
   the pause that a low revealed score predicts you'll take.

   All three show live state when a run exists, so a judge who comes
   back here after the reveal sees a filled dashboard rather than the
   same empty prompts.
   --------------------------------------------------------------- */

const inr = (n) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n || 0);

export default function Dashboard() {
  const { persona, stated, revealed, gap, spend, goto } = useSession();

  const hasRun = stated.score !== null && revealed.score !== null && gap;
  const hasSpend = Boolean(spend);

  return (
    <div className="mx-auto max-w-4xl px-6 pb-24 pt-12">
      <p className="eyebrow">
        {persona.name ? `${persona.name}'s dashboard` : "Dashboard"}
      </p>
      <h1 className="display mt-3 text-[clamp(2rem,5vw,3.4rem)]">
        Two measurements
        <br />
        of the same person.
      </h1>
      <p className="mt-5 max-w-xl leading-relaxed text-mute">
        One reads your statement and tells you how much you can invest. The
        other replays a real crash and tells you how much volatility you'll
        actually hold. Most apps only ask you the second question on a form.
      </p>

      <div className="rule my-12" />

      {/* ---------- primary: the risk gap ---------- */}
      <Card
        n="01"
        title="The risk gap"
        body="Six questions establish what you claim. Then we hand you a portfolio and replay the Nifty 50 through 2020, one trading day at a time, and record what you actually do."
        cta={hasRun ? "See your gap" : "Start the run"}
        onClick={() => goto(hasRun ? "reveal" : "quiz")}
        primary
      >
        {hasRun && (
          <div className="mt-7 flex flex-wrap gap-10">
            <Stat label="You said" value={stated.score} color="var(--color-stated)" />
            <Stat label="You did" value={revealed.score} color="var(--color-revealed)" />
            <Stat label="Gap" value={`${Math.abs(gap.delta)} pts`} />
            <Stat label="Archetype" value={gap.archetype} small />
          </div>
        )}
      </Card>

      {/* ---------- secondary: spend ---------- */}
      <Card
        n="02"
        title="Spending analysis"
        body="Upload a bank or UPI statement. We separate recurring commitments from discretionary spend and surface the real monthly surplus you could commit to a goal."
        cta={hasSpend ? "See your surplus" : "Upload a statement"}
        onClick={() => goto("spend")}
      >
        {hasSpend && (
          <div className="mt-7 flex flex-wrap gap-10">
            <Stat
              label="Monthly surplus"
              value={inr(spend.surplus.true_monthly_surplus)}
              color="var(--color-gain)"
            />
            <Stat label="Months covered" value={spend.surplus.months_covered} />
            <Stat label="Recurring found" value={spend.recurring_count} />
          </div>
        )}
      </Card>

      {/* ---------- third: what a pause costs ----------
          No CTA. This one isn't a door to another screen — it's a
          live instrument, and it belongs where the numbers it argues
          about already are. */}
      <Card
        n="03"
        title="What a pause actually costs"
        body="Nobody sells everything. They stop the SIP for a few months and tell themselves they'll restart. Drag the slider and watch the two lines separate — the gap at the end is the price of that decision."
      >
        <div className="mt-7">
          <SipCalculator />
        </div>
      </Card>

      {/* ---------- the join, only once both exist ---------- */}
      {hasRun && hasSpend && (
        <>
          <div className="rule my-12" />
          <p className="eyebrow">Both together</p>
          <p className="display mt-3 max-w-2xl text-2xl">
            {inr(spend.surplus.true_monthly_surplus)} a month you can invest, at
            a risk level of {revealed.score} — not the {stated.score} you'd have
            been sold.
          </p>
          <p className="mt-4 max-w-xl text-sm text-mute">
            Capacity comes from the statement. Tolerance comes from the replay.
            A platform that only has the first number puts you in a portfolio
            you'll abandon in the first drawdown — and the card above prices
            exactly what abandoning it costs.
          </p>
        </>
      )}
    </div>
  );
}

function Card({ n, title, body, cta, onClick, primary, children }) {
  return (
    <section
      className={`mt-8 border p-8 transition ${
        primary ? "border-ink bg-paper-2" : "border-paper-3 hover:border-ink"
      }`}
    >
      <div className="flex items-baseline gap-4">
        <span className="num text-xs text-mute">{n}</span>
        <h2 className="display text-2xl">{title}</h2>
      </div>
      <p className="mt-4 max-w-2xl leading-relaxed text-mute">{body}</p>
      {children}
      {cta && (
        <button
          onClick={onClick}
          className={`group mt-8 inline-flex items-center gap-3 px-6 py-3 ${
            primary ? "bg-ink text-paper" : "border border-ink text-ink"
          }`}
        >
          <span className="text-[15px]">{cta}</span>
          <span className="num text-xs opacity-60 transition group-hover:translate-x-1">
            →
          </span>
        </button>
      )}
    </section>
  );
}

function Stat({ label, value, color, small }) {
  return (
    <div>
      <p className="eyebrow">{label}</p>
      <p
        className={small ? "display mt-1 text-lg" : "num mt-1 text-3xl"}
        style={{ color }}
      >
        {value}
      </p>
    </div>
  );
}
