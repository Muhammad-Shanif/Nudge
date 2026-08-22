import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useSession } from "../store";
import { sendChat, toChatContext } from "../lib/chat";

/* ---------------------------------------------------------------
   COACH DOCK — the Coach screen, reachable from anywhere.

   Mounted in App.jsx rather than in a screen, which is the whole
   point: App never unmounts, so the conversation survives moving
   between the dashboard, the spend screen and the reveal. Put this
   inside a screen and every navigation would wipe the thread.

   It appears only once a run exists. Before that it has nothing to
   hold the user to and would answer generically, which is exactly
   what the Coach screen refuses to do.
   --------------------------------------------------------------- */

const OPENERS = [
  "Why did I score what I scored?",
  "Everyone on my feed says now's the moment.",
  "Should I increase my SIP this month?",
];

export default function CoachDock({ hidden = false }) {
  const gap = useSession((s) => s.gap);
  const goto = useSession((s) => s.goto);

  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs, busy, open]);

  useEffect(() => {
    const esc = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);

  if (!gap || hidden) return null;

  async function send(text) {
    const clean = text.trim();
    if (!clean || busy) return;
    const next = [...msgs, { role: "user", content: clean }];
    setMsgs(next);
    setDraft("");
    setBusy(true);
    const { reply } = await sendChat(next, toChatContext(useSession.getState()));
    setMsgs((m) => [...m, { role: "assistant", content: reply }]);
    setBusy(false);
    inputRef.current?.focus();
  }

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.aside
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="fixed bottom-24 right-6 z-50 flex max-h-[68vh] w-[min(26rem,calc(100vw-3rem))] flex-col border border-paper-4 bg-paper-2 shadow-[0_18px_40px_-18px_rgba(30,42,36,0.45)]"
          >
            <div className="flex items-center justify-between border-b border-paper-3 px-5 py-3.5">
              <div>
                <p className="eyebrow">Hype check</p>
                <p className="mt-0.5 text-[13px] text-mute">
                  Holds you to your own run.
                </p>
              </div>
              <button
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="num px-2 text-lg text-mute hover:text-ink"
              >
                ×
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
              {msgs.length === 0 && (
                <div className="space-y-2">
                  {OPENERS.map((o) => (
                    <button
                      key={o}
                      onClick={() => send(o)}
                      className="block w-full border border-ink/20 px-3.5 py-2.5 text-left text-[14px] text-mute transition hover:border-ink hover:text-ink"
                    >
                      {o}
                    </button>
                  ))}
                </div>
              )}

              {msgs.map((m, k) =>
                m.role === "user" ? (
                  <div key={k} className="flex justify-end">
                    <p className="max-w-[85%] bg-ink px-4 py-2.5 text-[15px] leading-relaxed text-paper">
                      {m.content}
                    </p>
                  </div>
                ) : (
                  <div key={k}>
                    <p className="eyebrow mb-1.5">Nudge</p>
                    <p className="text-[15px] leading-relaxed">{m.content}</p>
                  </div>
                )
              )}

              {busy && (
                <div>
                  <p className="eyebrow mb-1.5">Nudge</p>
                  <p className="num text-sm text-mute">reading your run…</p>
                </div>
              )}
              <div ref={endRef} />
            </div>

            <div className="border-t border-paper-3 px-5 py-4">
              <div className="flex items-end gap-2.5">
                <textarea
                  ref={inputRef}
                  rows={1}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      send(draft);
                    }
                  }}
                  placeholder="What are you tempted to do?"
                  className="flex-1 resize-none border-b border-ink/25 bg-transparent pb-1.5 text-[15px] leading-relaxed outline-none placeholder:text-paper-4 focus:border-ink"
                />
                <button
                  onClick={() => send(draft)}
                  disabled={busy || !draft.trim()}
                  className="bg-ink px-4 py-2 text-[14px] text-paper transition disabled:bg-paper-3 disabled:text-mute"
                >
                  Ask
                </button>
              </div>
              <button
                onClick={() => {
                  setOpen(false);
                  goto("coach");
                }}
                className="mt-3 text-[13px] text-mute underline-offset-4 hover:underline"
              >
                Open the full screen
              </button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      <button
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Close hype check" : "Open hype check"}
        className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-ink text-paper shadow-[0_10px_24px_-8px_rgba(30,42,36,0.6)] transition hover:scale-105"
      >
        {/* Speech mark rather than a generic robot: the pitch is that
            this thing has no opinion about assets, only about you. */}
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M4 5.5h16v10.5H9.5L4 20V5.5Z"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path d="M8 10.2h8M8 13.2h5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      </button>
    </>
  );
}
