import Link from "next/link";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="plain">
      <div>
        <h1>This page doesn&apos;t exist</h1>
        <p>The link may be old. Write a few lines on the start page and build a new site, or go back to the one you were making.</p>
        <div className="plain-row">
          <Link className="plain-btn primary" href="/">
            Start a new site
          </Link>
          <Link className="plain-btn" href="/create">
            Back to my site
          </Link>
        </div>
      </div>
    </main>
  );
}
