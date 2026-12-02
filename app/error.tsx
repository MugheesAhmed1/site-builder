"use client";

import { useEffect } from "react";

// Shown when a page crashes: the person can try again or go back to the start.
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="plain">
      <div role="alert">
        <h1>Something went wrong on this page</h1>
        <p>Try again. If it keeps happening, go back to the start and make the site again.</p>
        <div className="plain-row">
          <button className="plain-btn primary" onClick={reset}>
            Try again
          </button>
          <a className="plain-btn" href="/">
            Go to the start
          </a>
        </div>
      </div>
    </main>
  );
}
