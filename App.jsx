import { useCallback, useEffect } from "react";
import { useSession, STEPS } from "./store";
import { supabase } from "./lib/supabase";
import Landing from "./screens/Landing";
import Login from "./screens/Login";
import Persona from "./screens/Persona";
import DrawdownRoom from "./screens/DrawdownRoom";
import Quiz from "./screens/Quiz";
import Reveal from "./screens/Reveal";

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
  persona: Persona,
  quiz: Quiz,
  room: DrawdownRoom,
  reveal: Reveal,
};

const ACTS = [
  { at: "persona", n: "00", label: "Setup" },
  { at: "quiz", n: "01", label: "Stated" },
  { at: "room", n: "02", label: "Revealed" },
  { at: "reveal", n: "03", label: "Gap" },
];

const DEMO_PERSONA = { name: "Guest", age: 28, portfolioValue: 500000 };

function seedPersona() {
  useSession.getState().setPersona(DEMO_PERSONA);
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
  const reset = useSession((s) => s.reset);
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
      if (STEPS[useSession.getState().step] === "login") goto("persona");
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
     ?fresh=1  wipes the session and signs out
     ?demo=1   seeds a persona and jumps to the quiz (judge mode)
     ?at=room  jumps straight to a screen if you fumble mid-pitch */
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get("fresh")) {
      supabase.auth.signOut();
      reset();
    }
    if (p.get("demo")) {
      seedPersona();
      goto("quiz");
    }
    if (p.get("at")) goto(p.get("at"));
  }, [goto, reset]);

  const toLogin = useCallback(() => goto("login"), [goto]);
  const toLanding = useCallback(() => goto("landing"), [goto]);
  const toPersona = useCallback(() => goto("persona"), [goto]);
  const toReveal = useCallback(() => goto("reveal"), [goto]);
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
      />
    );

  if (name === "login")
    return (
      <Login onAuthed={toPersona} onSkip={toPersona} onBack={toLanding} />
    );

  const dark = name === "room";

  return (
    <div
      className={`min-h-full transition-colors duration-700 ${
        dark ? "bg-ink-2 text-paper" : "bg-paper text-ink"
      }`}
    >
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 pt-6">
        <button
          onClick={toLanding}
          className="eyebrow transition hover:opacity-100"
          style={{ opacity: 0.7 }}
        >
          Nudge
        </button>
        <nav className="flex gap-5">
          {ACTS.map((a) => {
            const active = a.at === name;
            return (
              <span
                key={a.n}
                className={`eyebrow flex items-baseline gap-1.5 ${
                  active ? (dark ? "text-paper" : "text-ink") : ""
                }`}
              >
                <span>{a.n}</span>
                <span>{a.label}</span>
              </span>
            );
          })}
        </nav>
      </header>

      <main>{Screen ? <Screen /> : <Placeholder name={name ?? "Unknown"} />}</main>
    </div>
  );
}
