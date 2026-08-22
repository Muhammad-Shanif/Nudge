import { useEffect } from "react";
import { useSession, STEPS } from "./store";
import Landing from "./screens/Landing";
import Login from "./screens/Login";
import Persona from "./screens/Persona";
import DrawdownRoom from "./screens/DrawdownRoom";
import Quiz from "./screens/Quiz";
import Reveal from "./screens/Reveal";

/* Screens land here as they're built. Placeholder keeps the app
   runnable while three people work in parallel. */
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

/* Seeds a persona so the Drawdown Room has money to lose.
   Optional-chained: harmless if your store names the action
   differently — but then fix the name here. */
function seedPersona() {
  const s = useSession.getState();
  (s.setPersona ?? s.updatePersona ?? (() => {}))(DEMO_PERSONA);
}

export default function App() {
  const step = useSession((s) => s.step);
  const goto = useSession((s) => s.goto);
  const reset = useSession((s) => s.reset);
  const name = STEPS[step];
  const Screen = SCREENS[name];

  /* Stage safety valves.
     ?fresh=1  wipes the session
     ?demo=1   seeds a persona and jumps to the quiz (judge mode)
     ?at=room  jumps straight to a screen if you fumble mid-pitch */
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get("fresh")) reset();
    if (p.get("demo")) {
      seedPersona();
      goto("quiz");
    }
    if (p.get("at")) goto(p.get("at"));
  }, [goto, reset]);

  /* Landing and Login run full-bleed: no act rail, no wordmark,
     no paper/ink wrapper. They carry their own chrome. */
  if (name === "landing")
    return (
      <Landing
        onStart={() => goto("login")}
        onSignIn={() => goto("login")}
        onDemo={() => {
          seedPersona();
          goto("persona");
        }}
        onFeature={() => goto("reveal")}
      />
    );

  if (name === "login")
    return (
      <Login
        onAuthed={() => goto("persona")}
        onSkip={() => goto("persona")}
        onBack={() => goto("landing")}
      />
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
          onClick={() => goto("landing")}
          className="eyebrow opacity-70 hover:opacity-100"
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
