"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Stage } from "@/components/engine/Maker";
import "../engine/maker.css";
import "./prompts.css";

// The home page: write a few lines and get a full scroll-film build prompt (Gemini through
// /api/prompt, lib/prompt-gemini.ts, with our rules writer lib/prompt-film-writer.ts as the fallback), then build it free with our own builder
// (/create?film=, lib/film-site.ts) into a site you can edit and download, or take the prompt to
// Claude.

const EXAMPLES = [
  "A rooftop coffee bar in Lahore that turns into a jazz bar at night. Warm, a bit moody.",
  "Portfolio for a wedding photographer in Istanbul, film look, lots of white space.",
  "An AI app that turns voice notes into meeting minutes for small teams.",
  "A luxury desert resort in Oman with private pools and stargazing.",
  "An online store for handmade ceramic mugs, playful and colourful.",
];

// Gemini takes about a minute for a full prompt, so the steps move on every few seconds.
const STEPS = ["Reading your idea", "Choosing the film, the type and the colours", "Gemini is writing every scene and section", "Setting the scroll timing and the phone layout", "Checking the prompt is complete (about a minute in all)"];

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function slugOf(prompt: string): string {
  const t = /^Title:\s*(.+)$/m.exec(prompt)?.[1] ?? /^# ([^:\n]+)/m.exec(prompt)?.[1] ?? "website prompt";
  return (
    t
      .split(" — ")[0]
      .toLowerCase()
      .normalize("NFD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "website-prompt"
  );
}

function Writer() {
  const [idea, setIdea] = useState("");
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  const [out, setOut] = useState<{ prompt: string; source: string; note?: string; idea: string; turn: number } | null>(null);
  const [error, setError] = useState("");
  const [flash, setFlash] = useState("");
  const result = useRef<HTMLDivElement>(null);
  // The Claude builder (/api/build): on only when the server has a key.
  const [builder, setBuilder] = useState(false);
  const [site, setSite] = useState<{ html: string; done: boolean; note: string } | null>(null);
  const building = useRef<AbortController | null>(null);
  useEffect(() => {
    fetch("/api/build")
      .then((r) => r.json())
      .then((d) => setBuilder(!!d?.on))
      .catch(() => {});
  }, []);
  const build = async (prompt: string) => {
    if (building.current) return building.current.abort();
    const stop = new AbortController();
    building.current = stop;
    setSite({ html: "", done: false, note: "Claude is building your site. This takes a few minutes." });
    let html = "";
    try {
      const res = await fetch("/api/build", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ prompt }), signal: stop.signal });
      if (!res.ok || !res.body) {
        const d = await res.json().catch(() => null);
        throw new Error(d?.error || "The builder could not start.");
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        html += dec.decode(value, { stream: true });
        setSite({ html: "", done: false, note: `Claude is building your site: ${Math.round(html.length / 1024)} KB written.` });
      }
      const err = /<!-- builder: (.+?) -->\s*$/.exec(html)?.[1];
      const page = html.slice(Math.max(0, html.indexOf("<!DOCTYPE")), html.lastIndexOf("</html>") + 7);
      if (!page.includes("</html>")) throw new Error(err === "refused" ? "Claude declined this one. Try another idea." : err === "error key" ? "The builder's key is not working. Check ANTHROPIC_API_KEY in Vercel." : err === "error busy" ? "Claude is busy right now. Try again in a minute." : "The site came back unfinished. Try again.");
      setSite({ html: page, done: true, note: "" });
    } catch (e) {
      setSite({ html: "", done: false, note: stop.signal.aborted ? "Stopped." : (e as Error).message });
    } finally {
      building.current = null;
    }
  };

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(""), 1800);
    return () => clearTimeout(t);
  }, [flash]);

  const turn = useRef(0);
  const write = async (text: string, again = false) => {
    const q = text.trim();
    turn.current = again ? turn.current + 1 : 0;
    if (q.length < 8 || busy) return;
    setBusy(true);
    setError("");
    setStep(0);
    const timer = setInterval(() => setStep((s) => Math.min(STEPS.length - 1, s + 1)), 9000);
    try {
      const res = await fetch("/api/prompt", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idea: q, turn: turn.current }) });
      const data = await res.json();
      if (!data?.ok) throw new Error(data?.error || "Something went wrong");
      // A beat so the steps read as work, not a flash.
      await new Promise((r) => setTimeout(r, 900));
      setOut({ prompt: data.prompt, source: data.source, note: data.note, idea: q, turn: turn.current });
      requestAnimationFrame(() => result.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (e) {
      setError((e as Error).message || "Could not write the prompt. Try again.");
    } finally {
      clearInterval(timer);
      setBusy(false);
    }
  };

  // Our own builder makes the site this prompt describes (lib/film-site.ts): the same idea and take.
  const filmHref = out ? `/create?film=${encodeURIComponent(out.idea.slice(0, 400))}&turn=${out.turn}` : "/create";

  return (
    <section className="pp-hero">
      <Stage />
      <div className="mk-veil" />
      <header className="mk-top">
        <Link href="/" className="mk-logo">
          <span className="mk-mark">S</span>Site Builder
        </Link>
        <nav className="hm-nav">
          <Link href="/local" className="hm-navlink">
            Your computer
          </Link>
          <Link href="/create" className="hm-navcta">
            Your site
          </Link>
        </nav>
      </header>
      <div className="pp-intro">
        <p className="mk-pill">
          <span /> Prompt writer · Free
        </p>
        <h1>
          Write a few lines.
          <br />
          <em>Get a prompt that moves.</em>
        </h1>
        <p className="mk-sub">Describe your website in your own words. Gemini, guided by real motionsites-grade prompts, turns it into a complete scroll-film build prompt: the three scenes and two moves to film, every asset to make, fonts, colour tokens, the layer stack, exact copy, scroll timing, phones and an acceptance checklist. Build it here for free with our own builder, or paste it into Claude for its take.</p>
        <form
          className="pp-form"
          onSubmit={(e) => {
            e.preventDefault();
            write(idea);
          }}
        >
          <textarea
            value={idea}
            onChange={(e) => setIdea(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) write(idea);
            }}
            placeholder="A wood-fired pizza place in Karachi. Dark and warm, with the oven glowing. People should be able to book a table and see the menu."
            aria-label="Describe your website"
            maxLength={1200}
            rows={4}
          />
          <div className="pp-formbar">
            <span>{idea.trim().length < 8 ? "A few words about the business, the feel and what visitors should do" : `${idea.trim().split(/\s+/).length} words`}</span>
            <button type="submit" disabled={busy || idea.trim().length < 8}>
              {busy ? "Writing…" : "Write my prompt"} <span>→</span>
            </button>
          </div>
        </form>
        <div className="mk-examples">
          {EXAMPLES.map((x) => (
            <button
              key={x}
              type="button"
              onClick={() => {
                setIdea(x);
                write(x);
              }}
            >
              {x.split(/[.,]/)[0]}
            </button>
          ))}
        </div>
        {busy && (
          <ol className="mk-steps pp-steps" aria-live="polite">
            {STEPS.map((s, i) => (
              <li key={s} className={i < step ? "done" : i === step ? "now" : ""}>
                <i />
                {s}
              </li>
            ))}
          </ol>
        )}
        {error && <p className="pp-error">{error}</p>}
      </div>
      {out && (
        <div className="pp-result" ref={result}>
          <div className="pp-resbar">
            <b>Your prompt</b>
            <span className="pp-src" title={out.note || undefined}>
              {out.prompt.split(/\s+/).length.toLocaleString("en-US")} words · {out.source === "gemini" ? "written by Gemini" : "written by our rules"}
            </span>
            <div className="pp-actions">
              <button
                onClick={async () => setFlash((await copy(out.prompt)) ? "Copied" : "Select the text to copy it")}
              >
                Copy
              </button>
              <button onClick={() => download(`${slugOf(out.prompt)}.md`, out.prompt)}>Download .md</button>
              <button onClick={() => write(idea, true)} disabled={busy}>
                Another take
              </button>
              <button
                title="Copies the prompt and opens Claude in a new tab: paste it there for Claude to build the site"
                onClick={async () => {
                  const ok = await copy(out.prompt);
                  window.open("https://claude.ai/new", "_blank", "noopener");
                  setFlash(ok ? "Copied. Paste it into Claude." : "Select the text to copy it");
                }}
              >
                Open in Claude ↗
              </button>
              {builder && (
                <button onClick={() => build(out.prompt)} title="Claude builds the page from this prompt on our server">
                  {site && !site.done && site.note.startsWith("Claude") ? "Stop" : "Build with Claude"}
                </button>
              )}
              <Link href={`${filmHref}&local=1`} title="AI on your own computer writes every word and makes the film's stills and clips: free, private, a few minutes (setup guide at /local)">
                Build with my computer
              </Link>
              <Link className="pp-primary" href={filmHref} title="Our own builder makes this prompt's site, free, ready to change and download">
                Build it free →
              </Link>
            </div>
          </div>
          {site?.note && <p className="pp-src pp-building" role="status">{site.note}</p>}
          {site?.done && (
            <div className="pp-site">
              <div className="pp-actions">
                <button onClick={() => download(`${slugOf(out.prompt)}.html`, site.html)}>Download .html</button>
                <Link href={filmHref}>Open our build in the editor</Link>
              </div>
              <iframe title="Your site, built by Claude" srcDoc={site.html} sandbox="allow-scripts" />
            </div>
          )}
          <pre className="pp-text">{out.prompt}</pre>
          {flash && <p className="mk-flash">{flash}</p>}
        </div>
      )}
    </section>
  );
}

export default function Prompts() {
  return <Writer />;
}
