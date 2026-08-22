"use client";

import { useState } from "react";
import { Loader2, ArrowRight } from "lucide-react";
import { FileDropzone } from "@/components/FileDropzone";

export function UploadForm({ onSubmit, loading, errorMessage }) {
  const [file, setFile] = useState(null);
  const [password, setPassword] = useState("");
  const [goalName, setGoalName] = useState("");
  const [goalAmount, setGoalAmount] = useState("");

  const isPdf = Boolean(file?.name?.toLowerCase().endsWith(".pdf"));
  const canSubmit = Boolean(file) && !loading;

  function handleSubmit(e) {
    e.preventDefault();
    if (!file) return;
    onSubmit({
      file,
      password: password || undefined,
      goalName: goalName || undefined,
      goalAmount: goalAmount ? Number(goalAmount) : undefined,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <FileDropzone onChange={setFile} />

      {file && (
        <div className="animate-fade-up space-y-5">
          {isPdf && (
            <Field label="Statement password (if it has one)">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Leave blank if not password-protected"
                className="input"
              />
            </Field>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Goal">
              <input
                type="text"
                value={goalName}
                onChange={(e) => setGoalName(e.target.value)}
                placeholder="Emergency fund"
                className="input"
              />
            </Field>
            <Field label="Target amount (₹)">
              <input
                type="number"
                min="0"
                value={goalAmount}
                onChange={(e) => setGoalAmount(e.target.value)}
                placeholder="200000"
                className="input"
              />
            </Field>
          </div>

          {errorMessage && (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
              {errorMessage}
            </p>
          )}

          <button type="submit" disabled={!canSubmit} className="btn-primary">
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Reading your statement…
              </>
            ) : (
              <>
                Analyze statement <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      )}
    </form>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="block text-xs uppercase tracking-wide text-ink/60 mb-1">{label}</span>
      {children}
    </label>
  );
}
