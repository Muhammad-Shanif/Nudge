import { useCallback, useEffect } from "react";
import { useSession, STEPS } from "./store";
import { supabase } from "./lib/supabase";
import Landing from "./screens/Landing";
import Login from "./screens/Login";
import Dashboard from "./screens/Dashboard";
import Persona from "./screens/Persona";
import DrawdownRoom from "./screens/DrawdownRoom";
import Quiz from "./screens/Quiz";
import Reveal from "./screens/Reveal";
import Coach from "./screens/Coach";
import Spend from "./screens/Spend";
import CoachDock from "./components/CoachDock";
import { warmup } from "./lib/api";

const Placeholder = ({ name }) => (
  <div className="mx-auto max-w-2xl px-6 py-32 text-center">
    <p className="eyebrow">Not built yet</p>
    <h2 className="display mt-3 text-4xl">{name}</h2>
    <button
      onClick={() => useSession.getState().next()}
      className="mt-8 border border-current px-5 py-2 text-sm opacity-70 hover:opacity-100"
    >
      Skip ahead
    </button>
  </div>
);

const SCREENS = {
  dashboard: Dashboard,
  persona: Persona,
  quiz: Quiz,
  room: DrawdownRoom,
  reveal: Reveal,
  coach: Coach,
  spend: Spend,
};

/* The numbered rail is the drawdown sequence only. Dashboard is the
   hub above it and Spend is a parallel track — putting either in the
   rail would imply the risk flow runs through them. */
const ACTS = [
  { at: "persona", n: "00", label: "Setup" },
  { at: "quiz", n: "01", label: "Stated" },
  { at: "room", n: "02", label: "Revealed" },
  { at: "reveal", n: "03", label: "Gap" },
  { at: "coach", n: "04", label: "Rule" },
];

const DEMO_PERSONA = { name: "Guest", age: 28, portfolioValue: 500000 };

function seedPersona() {
  useSession.getState().setPersona(DEMO_PERSONA);
}

/* Where a signed-in user belongs. The dashboard only makes sense once
   there's something behind it — before that it's two empty prompts and
   a headline, which is a worse first screen than the setup form.
   Read fresh from getState() on every call: a user who signs in, runs
   the flow, and comes back through the wordmark should land somewhere
   different the second time. */
function entryPoint() {
  const { stated, revealed, gap, spend } = useSession.getState();
  const hasRun = stated.score !== null && revealed.score !== null && gap;
  return hasRun || spend ? "dashboard" : "persona";
}

export default function App() {
  const step = useSession((s) => s.step);
  const name = STEPS[step];
  const Screen = SCREENS[name];

  /* Actions come off the store object, so these references are stable
     for the life of the app. That matters: an unstable callback in a
     dependency array was tearing the auth listener down and back up on
     every render, which is what swallowed the OAuth return. */
  const goto = useSession((s) => s.goto);
  const hardReset = useSession((s) => s.hardReset);
  const setUser = useSession((s) => s.setUser);

  /* ---- AUTH LIVES HERE, NOT IN <Login> --------------------------
     App is always mounted. Login is not: the Google redirect
     remounts the whole tree, and any listener that only exists
     inside Login races its own unmount. Empty dep array, one
     subscription, for the entire session. */
  useEffect(() => {
    let alive = true;

    const arrive = (session) => {
      if (!alive || !session) return;
      setUser(session.user);
      // Only advance if the user is actually waiting on the login
      // screen. Never yank someone out of the quiz or the room.
      // entryPoint(), not a literal: an OAuth return must land in the
      // same place a password sign-in does.
      if (STEPS[useSession.getState().step] === "login") goto(entryPoint());
    };

    supabase.auth.getSession().then(({ data }) => arrive(data.session));

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) =>
      arrive(session)
    );

    /* Supabase parses the OAuth response out of the URL, but PKCE
       leaves ?code= behind. Strip it so a refresh doesn't retry a
       one-time code and throw. */
    const u = new URL(window.location.href);
    if (u.searchParams.has("code") || u.hash.includes("access_token")) {
      u.searchParams.delete("code");
      u.hash = "";
      window.history.replaceState({}, "", u.pathname + u.search);
    }

    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, [goto, setUser]);

  /* Stage safety valves.
     ?fresh=1     wipes the session and signs out — use this, not a hard
                  reload, which restores the persisted step every time
     ?demo=1      seeds a persona and starts the run (judge mode)
     ?at=spend    jumps straight to a screen if you fumble mid-pitch */
    useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get("fresh")) {
      supabase.auth.signOut().finally(() => hardReset());
      return;
    }
    if (p.get("demo")) {
      seedPersona();
      goto("quiz");
    }
    if (p.get("at")) goto(p.get("at"));
  }, [goto, hardReset]);

  useEffect(() => {
    warmup();
  }, []);

  const toLogin = useCallback(() => goto("login"), [goto]);
  const toLanding = useCallback(() => goto("landing"), [goto]);
  const toEntry = useCallback(() => goto(entryPoint()), [goto]);
  const toReveal = useCallback(() => goto("reveal"), [goto]);
  const toSpend = useCallback(() => goto("spend"), [goto]);
  /* "Skip sign-in" on the landing page: a guest has no run behind them,
     so they go to setup, never to an empty dashboard. */
  const demo = useCallback(() => {
    seedPersona();
    goto("persona");
  }, [goto]);

  /* Landing and Login run full-bleed: no act rail, no wordmark. */
  if (name === "landing")
    return (
      <Landing
        onStart={toLogin}
        onSignIn={toLogin}
        onDemo={demo}
        onFeature={toReveal}
        onSpend={toSpend}
      />
    );

  if (name === "login")
    return <Login onAuthed={toEntry} onSkip={toEntry} onBack={toLanding} />;

  const dark = name === "room";

  return (
    <div
      className={`min-h-full transition-colors duration-700 ${
        dark ? "bg-ink-2 text-paper" : "bg-paper text-ink"
      }`}
    >
      <header className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-y-3 px-6 pt-6">
        <button
          onClick={toEntry}
          className="navmark transition hover:opacity-100"
          style={{ opacity: 0.75 }}
        >
          Nudge
        </button>

        <div className="flex flex-wrap items-center gap-x-7 gap-y-3">
          <nav className="flex gap-5">
            {ACTS.map((a) => {
              const active = a.at === name;
              return (
                <span
                  key={a.n}
                  className={`navlink flex items-baseline gap-1.5 ${
                    active ? (dark ? "text-paper" : "text-ink") : ""
                  }`}
                >
                  <span>{a.n}</span>
                  <span>{a.label}</span>
                </span>
              );
            })}
          </nav>

          {/* The acts rail is a progress indicator, not navigation —
              nothing in it is clickable, which left no way back to the
              dashboard or out to the landing page from inside a run. */}
          <div
            className={`flex items-center gap-5 border-l pl-6 ${
              dark ? "border-paper/25" : "border-paper-4"
            }`}
          >
            <button
              onClick={toEntry}
              className={`navlink transition ${
                dark ? "hover:text-paper" : "hover:text-ink"
              } ${name === "dashboard" ? (dark ? "text-paper" : "text-ink") : ""}`}
            >
              Dashboard
            </button>
            <button
              onClick={toLanding}
              className={`navlink transition ${
                dark ? "hover:text-paper" : "hover:text-ink"
              }`}
            >
              Home
            </button>
          </div>
        </div>
      </header>

      <main>{Screen ? <Screen /> : <Placeholder name={name ?? "Unknown"} />}</main>

      {/* Hidden in the Drawdown Room. That screen's whole design is
          being alone with a falling number and a clock — an advice
          button sitting in the corner undoes it. Hidden on Coach too,
          where it would just be a smaller copy of the page. */}
      <CoachDock hidden={dark || name === "coach"} />
    </div>
  );
}
