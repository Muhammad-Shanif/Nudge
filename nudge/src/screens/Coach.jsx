import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useSession } from "../store";
import { sendChat, toChatContext } from "../lib/chat";

/* ---------------------------------------------------------------
   ACT 04 — THE RULE

   The only screen where the user talks back. It exists because
   Reveal ends with a rule the user writes and then nothing ever
   reads it again. This reads it.

   The bot never evaluates an asset. It holds the user's own
   numbers — stated, revealed, the drawdown they flinched at, and
   the rule in their own words — against whatever they bring it.
   That constraint is the pitch line, not an apology:
     "The only AI here is the one that refuses to tell you what to
      buy. It only tells you what you already told us."
   --------------------------------------------------------------- */

const OPENERS = [
  "Why did I score what I scored?",
  "Everyone on my feed is saying this is the moment to go all in.",
  "Should I put more into my SIP this month?",
];

export default function Coach() {
  const session = useSession();
  const { stated, revealed, gap, rule, goto, reset } = session;

  const [msgs, setMsgs] = useState([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef(null);
  const inputRef = useRef(null);

  const usable = stated.score !== null && revealed.score !== null && gap;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs, busy]);

  async function send(text) {
    const clean = text.trim();
    if (!clean || busy) return;
    const nextMsgs = [...msgs, { role: "user", content: clean }];
    setMsgs(nextMsgs);
    setDraft("");
    setBusy(true);
    const { reply } = await sendChat(nextMsgs, toChatContext(useSession.getState()));
    setMsgs((m) => [...m, { role: "assistant", content: reply }]);
    setBusy(false);
    inputRef.current?.focus();
  }

  if (!usable) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-32">
        <p className="eyebrow">Nothing to talk about yet</p>
        <h2 className="display mt-3 text-3xl">
          There's no run behind this conversation.
        </h2>
        <p className="mt-4 text-mute">
          This screen only knows what your own run measured. Without both
          scores it has nothing to hold you to, so it says nothing rather than
          something generic.
        </p>
        <button
          onClick={() => goto("quiz")}
          className="mt-8 bg-ink px-6 py-3 text-paper"
        >
          Take the questions
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-6 pb-24 pt-12">
      <p className="eyebrow">Hype check</p>
      <h1 className="display mt-3 text-[clamp(2rem,4.5vw,3rem)]">
        Bring it the thing
        <br />
        you're tempted by.
      </h1>
      <p className="mt-4 max-w-xl leading-relaxed text-mute">
        It won't tell you whether an asset is good — it has no prices and no
        opinion about any fund. It has one thing: your run. Two scores, every
        decision you made with the timestamp, and the rule you just wrote.
      </p>

      {/* the standing evidence, always visible above the conversation */}
      <div className="mt-9 grid grid-cols-2 gap-6 border-y border-paper-3 py-5 sm:grid-cols-4">
        <Fact label="You said" value={stated.score} color="var(--color-stated)" />
        <Fact label="You did" value={revealed.score} color="var(--color-revealed)" />
        <Fact
          label="Flinched at"
          value={
            revealed.firstActionAtDrawdown != null
              ? `${Math.round(revealed.firstActionAtDrawdown)}%`
              : "never"
          }
        />
        <Fact label="Archetype" value={gap.archetype} small />
      </div>

      {rule && (
        <p className="mt-5 max-w-2xl border-l-2 border-ink/30 pl-4 text-[15px] leading-relaxed">
          <span className="eyebrow mb-1 block">Your rule</span>
          {rule}
        </p>
      )}

      {/* conversation */}
      <div className="mt-10 space-y-6">
        <AnimatePresence initial={false}>
          {msgs.map((m, k) => (
            <motion.div
              key={k}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className={m.role === "user" ? "flex justify-end" : ""}
            >
              {m.role === "user" ? (
                <p className="max-w-[85%] bg-ink px-5 py-3 text-[16px] leading-relaxed text-paper">
                  {m.content}
                </p>
              ) : (
                <div className="max-w-[92%]">
                  <p className="eyebrow mb-2">Nudge</p>
                  <p className="text-[17px] leading-relaxed">{m.content}</p>
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>

        {busy && (
          <div>
            <p className="eyebrow mb-2">Nudge</p>
            <p className="num text-sm text-mute">reading your run…</p>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {msgs.length === 0 && (
        <div className="mt-8 flex flex-wrap gap-2">
          {OPENERS.map((o) => (
            <button
              key={o}
              onClick={() => send(o)}
              className="border border-ink/25 px-4 py-2.5 text-left text-[14px] text-mute transition hover:border-ink hover:text-ink"
            >
              {o}
            </button>
          ))}
        </div>
      )}

      <div className="mt-10 flex items-end gap-3 border-t border-paper-3 pt-5">
        <textarea
          ref={inputRef}
          rows={2}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(draft);
            }
          }}
          placeholder="Type what you're actually thinking of doing."
          className="flex-1 resize-none border-b border-ink/25 bg-transparent pb-2 text-[17px] leading-relaxed outline-none placeholder:text-paper-3 focus:border-ink"
        />
        <button
          onClick={() => send(draft)}
          disabled={busy || !draft.trim()}
          className="bg-ink px-5 py-3 text-[15px] text-paper transition disabled:bg-paper-3 disabled:text-mute"
        >
          Ask
        </button>
      </div>

      <div className="rule my-12" />

      <div className="flex flex-wrap items-center gap-6">
        <button
          onClick={() => goto("reveal")}
          className="text-sm text-mute underline-offset-4 hover:underline"
        >
          Back to the gap
        </button>
        <button
          onClick={() => {
            reset();
            goto("persona");
          }}
          className="text-sm text-mute underline-offset-4 hover:underline"
        >
          Run it again
        </button>
        <button
          onClick={() => goto("dashboard")}
          className="text-sm text-mute underline-offset-4 hover:underline"
        >
          Your dashboard
        </button>
        <p className="max-w-sm text-xs text-mute">
          This does not evaluate securities and gives no investment advice. It
          compares what you're saying now against what you did in the replay.
        </p>
      </div>
    </div>
  );
}

function Fact({ label, value, color, small }) {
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
