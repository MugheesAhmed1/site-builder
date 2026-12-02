import Link from "next/link";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="plain">
      <div>
        <h1>This page doesn&apos;t exist</h1>
        <p>The link may be old. Make a new site in one line from the start page.</p>
        <div className="plain-row">
          <Link className="plain-btn primary" href="/create">
            Make a site
          </Link>
          <Link className="plain-btn" href="/">
            Go to the start
          </Link>
        </div>
      </div>
    </main>
  );
}
