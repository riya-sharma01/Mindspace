"use client";
import { useEffect } from "react";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="mx-auto mt-10 max-w-md space-y-3 rounded-3xl bg-surface p-6 text-center shadow-raised">
      <h1 className="font-display text-2xl">Something went wrong</h1>
      <p className="text-meta text-muted">That page could not load. Your saves are safe. Try again, and if it keeps happening, refresh the app.</p>
      <button type="button" onClick={reset} className="btn-primary">Try again</button>
    </div>
  );
}
