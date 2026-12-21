"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Stage } from "@/components/engine/Maker";
import "../engine/maker.css";
import "./prompts.css";

// /prompts: write a few lines and get a full scroll-film build prompt (our own rules writer,
// lib/prompt-film-writer.ts, through /api/prompt), or
// pick one of the fifty library prompts: read it, copy it, download it, or open it as a finished
// template on the engine (/create?template=<id>).

export interface Card {
  id: string;
  folder: string;
  file: string;
  title: string;
  brand: string;
  type: string;
  tags: string[];
  mood: string;
  words: number;
  headline: string;
  eyebrow: string;
  look: string;
  layout: string;
  colors: { bg: string; ink: string; muted: string; glow: [string, string, string]; accent: string };
}

const EXAMPLES = [
  "A rooftop coffee bar in Lahore that turns into a jazz bar at night. Warm, a bit moody.",
  "Portfolio for a wedding photographer in Istanbul, film look, lots of white space.",
  "An AI app that turns voice notes into meeting minutes for small teams.",
  "A luxury desert resort in Oman with private pools and stargazing.",
  "An online store for handmade ceramic mugs, playful and colourful.",
];

const STEPS = ["Reading your idea", "Choosing the film and the type", "Writing every scene and section", "Setting the scroll timing"];

/** Words between *stars* in the accent face, the rest as written. */
function Accent({ text }: { text: string }) {
  const parts = text.split(/\*([^*]+)\*/g);
  return (
    <>
      {parts.map((p, i) => (i % 2 ? <em key={i}>{p}</em> : <span key={i}>{p}</span>))}
    </>
  );
}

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

function Writer({ cards, onOpen }: { cards: Card[]; onOpen: (c: Card) => void }) {
  const [idea, setIdea] = useState("");
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  const [out, setOut] = useState<{ prompt: string; source: string; like: { id: string; title: string }[]; idea: string; turn: number } | null>(null);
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
    const timer = setInterval(() => setStep((s) => Math.min(STEPS.length - 1, s + 1)), 260);
    try {
      const res = await fetch("/api/prompt", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idea: q, turn: turn.current }) });
      const data = await res.json();
      if (!data?.ok) throw new Error(data?.error || "Something went wrong");
      // A beat so the steps read as work, not a flash.
      await new Promise((r) => setTimeout(r, 900));
      setOut({ prompt: data.prompt, source: data.source, like: data.like ?? [], idea: q, turn: turn.current });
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
  const like = out ? out.like.map((l) => cards.find((c) => c.id === l.id)).filter(Boolean) as Card[] : [];

  return (
    <section className="pp-hero">
      <Stage />
      <div className="mk-veil" />
      <header className="mk-top">
        <Link href="/" className="mk-logo">
          <span className="mk-mark">S</span>Site Builder
        </Link>
        <nav className="hm-nav">
          <a href="#library">Library</a>
          <Link href="/create" className="hm-navcta">
            Make a site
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
        <p className="mk-sub">Describe your website in your own words. We turn it into a complete scroll-film build prompt: the three scenes and two moves to film, every asset to make, fonts, colour tokens, the layer stack, exact copy, scroll timing, phones and an acceptance checklist. Build it here for free with our own builder, or paste it into Claude for its take.</p>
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
            <span className="pp-src">{out.prompt.split(/\s+/).length.toLocaleString("en-US")} words</span>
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
          {like.length > 0 && (
            <div className="pp-like">
              <span>Templates in the same spirit</span>
              {like.map((c) => (
                <button key={c.id} onClick={() => onOpen(c)}>
                  {c.title}
                </button>
              ))}
            </div>
          )}
          {flash && <p className="mk-flash">{flash}</p>}
        </div>
      )}
    </section>
  );
}

function Poster({ c }: { c: Card }) {
  const [g0, g1, g2] = c.colors.glow;
  return (
    <span
      className="pp-poster"
      style={{
        background: `radial-gradient(120% 90% at 85% 0%, ${g2}55, transparent 55%), radial-gradient(90% 80% at 0% 100%, ${g1}, transparent 70%), ${c.colors.bg || g0}`,
        color: c.colors.ink,
        ["--acc" as string]: c.colors.accent,
      }}
    >
      <small style={{ color: c.colors.muted }}>{c.eyebrow}</small>
      <strong>
        <Accent text={c.headline} />
      </strong>
      <i className="pp-dot" />
    </span>
  );
}

function Reader({ card, onClose }: { card: Card; onClose: () => void }) {
  const [text, setText] = useState("");
  const [flash, setFlash] = useState("");
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    let live = true;
    fetch(`/prompts/${card.file}`)
      .then((r) => (r.ok ? r.text() : Promise.reject()))
      .then((t) => live && setText(t))
      .catch(() => live && setText("This prompt could not be loaded. Try again in a moment."));
    close.current?.focus();
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", key);
    document.documentElement.style.overflow = "hidden";
    return () => {
      live = false;
      removeEventListener("keydown", key);
      document.documentElement.style.overflow = "";
    };
  }, [card, onClose]);
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(""), 1800);
    return () => clearTimeout(t);
  }, [flash]);
  return (
    <div className="pp-modal" role="dialog" aria-modal="true" aria-label={card.title} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="pp-sheet">
        <div className="pp-sheethead">
          <Poster c={card} />
          <div>
            <p className="pp-kicker">{card.type}</p>
            <h2>{card.title}</h2>
            <p className="pp-mood">{card.mood}</p>
            <p className="pp-meta">
              Template: {card.look} look · {card.layout} layout · {card.words} words
            </p>
            <div className="pp-actions">
              <Link className="pp-primary" href={`/create?template=${card.id}`}>
                Use as template →
              </Link>
              <button disabled={!text} onClick={async () => setFlash((await copy(text)) ? "Copied" : "Select the text to copy it")}>
                Copy prompt
              </button>
              <a href={`/prompts/${card.file}`} download>
                Download .txt
              </a>
            </div>
          </div>
          <button className="pp-close" ref={close} onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <pre className="pp-text">{text || "Loading…"}</pre>
        {flash && <p className="mk-flash">{flash}</p>}
      </div>
    </div>
  );
}

export default function Prompts({ cards, categories }: { cards: Card[]; categories: { id: string; name: string }[] }) {
  const [cat, setCat] = useState("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Card | null>(null);
  const shut = useCallback(() => setOpen(null), []);
  const counts = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, cards.filter((x) => x.folder === c.id).length])), [cards, categories]);
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return cards.filter((c) => (cat === "all" || c.folder === cat) && (!s || `${c.title} ${c.type} ${c.tags.join(" ")} ${c.mood}`.toLowerCase().includes(s)));
  }, [cards, cat, q]);

  return (
    <div className="pp">
      <Writer cards={cards} onOpen={setOpen} />

      <section className="pp-lib" id="library">
        <div className="pp-libhead">
          <div>
            <p className="pp-kicker">The library</p>
            <h2>
              Fifty prompts. <em>Fifty templates.</em>
            </h2>
            <p>Every prompt is original and filed by business. Read it, copy it into any AI builder, or open it here as a finished site you can change and download.</p>
          </div>
          <a className="pp-zip" href="/prompts/motion-prompts.zip" download>
            Download all 50 (.zip)
          </a>
        </div>
        <div className="pp-filters">
          <div className="pp-chips" role="tablist" aria-label="Categories">
            <button role="tab" aria-selected={cat === "all"} className={cat === "all" ? "on" : ""} onClick={() => setCat("all")}>
              All <span>{cards.length}</span>
            </button>
            {categories.map((c) => (
              <button key={c.id} role="tab" aria-selected={cat === c.id} className={cat === c.id ? "on" : ""} onClick={() => setCat(c.id)}>
                {c.name} <span>{counts[c.id]}</span>
              </button>
            ))}
          </div>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: dark, 3D, booking…" aria-label="Search prompts" />
        </div>
        <div className="pp-grid">
          {shown.map((c) => (
            <article key={c.id} className="pp-card">
              <button className="pp-open" onClick={() => setOpen(c)} aria-label={`Read the ${c.title} prompt`}>
                <Poster c={c} />
              </button>
              <div className="pp-cardbody">
                <p className="pp-kicker">{categories.find((x) => x.id === c.folder)?.name}</p>
                <h3>{c.title}</h3>
                <p className="pp-mood">{c.mood}</p>
                <div className="pp-tags">
                  {c.tags.slice(0, 4).map((t) => (
                    <span key={t}>{t}</span>
                  ))}
                </div>
                <div className="pp-cardactions">
                  <button onClick={() => setOpen(c)}>Read prompt</button>
                  <Link href={`/create?template=${c.id}`}>Use as template →</Link>
                </div>
              </div>
            </article>
          ))}
          {!shown.length && <p className="pp-none">Nothing matches that. Try another word, or write your own prompt above.</p>}
        </div>
      </section>
      {open && <Reader card={open} onClose={shut} />}
    </div>
  );
}
