import { useEffect } from "react";
import { useSession, STEPS } from "./store";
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

export default function App() {
  const step = useSession((s) => s.step);
  const goto = useSession((s) => s.goto);
  const reset = useSession((s) => s.reset);
  const name = STEPS[step];
  const Screen = SCREENS[name];

  /* Stage safety valves. ?fresh=1 wipes the session, ?at=room jumps
     straight to a screen if you fumble mid-pitch. */
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get("fresh")) reset();
    if (p.get("at")) goto(p.get("at"));
  }, [goto, reset]);

  const dark = name === "room";

  return (
    <div
      className={`min-h-full transition-colors duration-700 ${
        dark ? "bg-ink-2 text-paper" : "bg-paper text-ink"
      }`}
    >
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 pt-6">
        <span className="eyebrow">Riskgap</span>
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

      <main>
        <Screen />
      </main>
    </div>
  );
}
