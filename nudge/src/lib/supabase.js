import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const authReady = Boolean(url && key);

if (!authReady) {
  console.warn(
    "[nudge] VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY missing. " +
      "Auth is disabled; the rest of the app runs normally."
  );
}

const OFFLINE = { message: "Sign-in is unavailable. Continue without an account." };

/* Fails soft on purpose. A missing env var must never take down the
   landing page, the quiz or the drawdown room — none of which need
   Supabase to run. */
export const supabase = authReady
  ? createClient(url, key)
  : {
      auth: {
        getSession: async () => ({ data: { session: null }, error: null }),
        onAuthStateChange: () => ({
          data: { subscription: { unsubscribe() {} } },
        }),
        signInWithPassword: async () => ({ data: null, error: OFFLINE }),
        signUp: async () => ({ data: null, error: OFFLINE }),
        signInWithOAuth: async () => ({ data: null, error: OFFLINE }),
        signOut: async () => ({ error: null }),
      },
    };
