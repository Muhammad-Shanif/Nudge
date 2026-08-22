const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";

/**
 * Uploads a statement file (plus optional password/goal fields) to the backend
 * and returns the parsed surplus + goal mapping result.
 * Throws an Error whose message is the backend's `detail` string on failure,
 * so callers can show it directly — the backend's error messages are written
 * to be read by a human, not just logged.
 */
export async function uploadStatement({ file, password, goalName, goalAmount, userId }) {
  const formData = new FormData();
  formData.append("file", file);
  if (password) formData.append("password", password);
  if (goalName) formData.append("goal_name", goalName);
  if (goalAmount) formData.append("goal_amount", String(goalAmount));
  if (userId) formData.append("user_id", userId);

  const res = await fetch(`${API_BASE_URL}/upload`, {
    method: "POST",
    body: formData,
  });

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    const message = data?.detail || `Request failed with status ${res.status}`;
    throw new Error(message);
  }

  return data;
}
