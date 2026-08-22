/* Talks to the spend-analysis FastAPI service. Separate base URL from
   VITE_API_URL on purpose: it is a second process on a second port.
   No fallback here — an upload either parses or it doesn't, and a fake
   surplus number would be worse than an error message. */

const BASE = import.meta.env.VITE_SPEND_API ?? "http://localhost:8001";

export async function uploadStatement({ file, password, goalName, goalAmount }) {
  const fd = new FormData();
  fd.append("file", file);
  if (password) fd.append("password", password);
  if (goalName) fd.append("goal_name", goalName);
  if (goalAmount) fd.append("goal_amount", String(goalAmount));

  const res = await fetch(`${BASE}/upload`, { method: "POST", body: fd });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.detail || `Upload failed (${res.status})`);
  return data;
}
