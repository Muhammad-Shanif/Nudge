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

/* If the user signed in with Google we already know their name — there
   is no reason to show a blank dashboard because they skipped the
   persona form. Falls back through the two shapes Supabase uses for
   OAuth metadata, then to the local part of the email. */
function nameFromAuth(user) {
  if (!user) return "";
  const m = user.user_metadata ?? {};
  return (
    m.full_name ||
    m.name ||
    (user.email ? user.email.split("@")[0] : "")
  );
}

export default function Dashboard() {
  const { persona, user, stated, revealed, gap, spend, history, goto, setPersona } =
    useSession();

  const hasRun = stated.score !== null && revealed.score !== null && gap;
  const hasSpend = Boolean(spend);
  const runs = history ?? [];
  const authName = nameFromAuth(user);

  return (
    <div className="mx-auto max-w-4xl px-6 pb-24 pt-12">
      <p className="eyebrow">Dashboard</p>

      {/* The name is an input rather than text. It was previously
          buried in the eyebrow at 11px, and it disappeared entirely
          for anyone who reached this screen without going through the
          persona form. Editable here means it can be fixed where it's
          wrong instead of only at setup. */}
      <input
        value={persona.name}
        onChange={(e) => setPersona({ name: e.target.value })}
        placeholder={authName || "Your name"}
        aria-label="Your name"
        spellCheck={false}
        className="display mt-3 w-full border-b border-transparent bg-transparent pb-1 text-[clamp(2rem,5vw,3.4rem)] outline-none transition placeholder:text-paper-4 hover:border-paper-4 focus:border-ink"
      />

      <p className="mt-5 max-w-xl leading-relaxed text-mute">
        Three measurements of the same person. One reads your statement and tells
        you how much you can invest. The other replays a real crash and tells
        you how much volatility you'll actually hold. The third prices what
        walking away costs.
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

      {/* ---------- previous runs ----------
          Kept in the browser, not the database: schema.sql stores no
          name and no identifier on purpose. The cost of that choice is
          that this list is per-browser and starts empty in incognito. */}
      {runs.length > 0 && (
        <>
          <div className="rule my-12" />
          <div className="flex items-baseline justify-between">
            <p className="eyebrow">Previous runs</p>
            <p className="eyebrow">{runs.length} on this device</p>
          </div>

          <div className="mt-5 border-t border-paper-3">
            {runs.map((r) => (
              <div
                key={r.id}
                className="grid grid-cols-2 items-baseline gap-x-6 gap-y-2 border-b border-paper-3 py-4 sm:grid-cols-[10rem_1fr_1fr_1fr]"
              >
                <span className="num text-[13px] text-mute">
                  {new Date(r.at).toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                  })}
                  {" · "}
                  {new Date(r.at).toLocaleTimeString("en-IN", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
                <span className="num text-[15px]">
                  <span style={{ color: "var(--color-stated)" }}>{r.stated}</span>
                  <span className="text-mute"> → </span>
                  <span style={{ color: "var(--color-revealed)" }}>{r.revealed}</span>
                </span>
                <span className="num text-[15px] text-mute">
                  {Math.abs(r.delta)} pts {r.direction}
                </span>
                <span className="display text-[15px]">{r.archetype}</span>
              </div>
            ))}
          </div>

          <p className="mt-4 text-xs text-mute">
            Stored in this browser only. Nothing identifying about a run is
            ever written to the database.
          </p>
        </>
      )}
    </div>
  );
}

function Card({ n, title, body, cta, onClick, primary, children }) {
  return (
    <section
      className={`mt-8 border bg-paper-2 p-8 transition ${
        primary ? "border-ink" : "border-paper-3 hover:border-ink"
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
