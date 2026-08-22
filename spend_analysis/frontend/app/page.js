"use client";

import { useState } from "react";
import { UploadForm } from "@/components/UploadForm";
import { ResultsPanel } from "@/components/ResultsPanel";
import { uploadStatement } from "@/lib/api";

export default function Home() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  async function handleSubmit(values) {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const data = await uploadStatement(values);
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen px-4 py-16 sm:py-24">
      <div className="max-w-xl mx-auto">
        <header className="mb-10">
          <p className="font-mono text-xs uppercase tracking-widest text-moss mb-3">
            Statement → Surplus → Goal
          </p>
          <h1 className="font-display text-4xl sm:text-5xl leading-tight mb-4">
            See what&apos;s actually left over.
          </h1>
          <p className="text-ink/70 leading-relaxed">
            Upload a bank or UPI statement. We&apos;ll find your recurring spend and the real
            monthly surplus you can commit to a goal — the statement itself is read once and
            never stored.
          </p>
        </header>

        <UploadForm onSubmit={handleSubmit} loading={loading} errorMessage={error} />

        {result && (
          <div className="mt-10">
            <ResultsPanel result={result} />
          </div>
        )}
      </div>
    </main>
  );
}
