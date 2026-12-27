"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Stage } from "@/components/engine/Maker";
import "../engine/maker.css";
import "./prompts.css";
import { EMPTY_BRIEF, FEATURES, INDUSTRIES, LIMITS, THEMES, briefReady, briefToIdea, type Brief } from "@/lib/brief-form";
import { FILMED_EXAMPLES } from "@/lib/filmed-examples";

// The home page: fill in the brief form (lib/brief-form.ts) and build an interactive 3D website from them, free, with our own
// builder (/create?film=, lib/film-site.ts): a scroll film around a 3D subject visitors turn, open
// up and explore, ready to edit and download. Or get the full scroll-film build prompt first (Gemini
// through /api/prompt, lib/prompt-gemini.ts, with our rules writer lib/prompt-film-writer.ts as the
// fallback) and build it here or take it to
// Claude.

// Filled-in briefs to start from: a tap fills the form.
const EXAMPLES: { label: string; brief: Brief }[] = [
  { label: "Rooftop coffee and jazz bar, Lahore", brief: { ...EMPTY_BRIEF, name: "Upstairs", industry: "cafe", kind: "rooftop coffee bar that turns into a jazz bar at night", city: "Lahore", offer: "Single-origin pour-overs and cardamom lattes by day, live jazz trios and mocktails from 9 pm. Seats 60 under string lights.", features: ["menu", "booking", "map"], theme: "dark", colours: "", notes: "Warm, a bit moody." } },
  { label: "Wedding photographer, Istanbul", brief: { ...EMPTY_BRIEF, name: "Selin Aydın", industry: "photography", city: "Istanbul", offer: "Wedding and elopement photography on 35mm film and digital, Bosphorus and Cappadocia shoots, albums printed by hand.", audience: "couples planning a wedding in Türkiye", features: ["gallery", "pricing", "contact", "reviews"], theme: "editorial", notes: "Film look, lots of white space." } },
  { label: "AI meeting notes app", brief: { ...EMPTY_BRIEF, name: "Minutely", industry: "ai", offer: "Turns voice notes and calls into clean meeting minutes with action items, owners and deadlines, in 30 seconds.", audience: "small teams of 3 to 30", features: ["pricing", "faq", "reviews"], theme: "techy" } },
  { label: "Desert resort, Oman", brief: { ...EMPTY_BRIEF, industry: "hotel", kind: "luxury desert resort", city: "Oman", offer: "Twelve villas with private plunge pools, guided stargazing, dune dinners and a spa.", features: ["booking", "gallery", "map"], theme: "luxury" } },
  { label: "Handmade ceramic mugs shop", brief: { ...EMPTY_BRIEF, name: "Kiln & Co", industry: "product", kind: "handmade ceramic mugs", offer: "Small-batch stoneware mugs glazed by hand, each one a little different, shipped worldwide.", features: ["shop", "reviews", "faq"], theme: "playful" } },
];

const SAVED = "sb-brief";

// Gemini takes about a minute for a full prompt, so the steps move on every few seconds.
const STEPS = ["Reading your brief", "Choosing the film, the type and the colours", "Gemini is writing every scene and section", "Setting the scroll timing and the phone layout", "Checking the prompt is complete (about a minute in all)"];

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
  const [brief, setBrief] = useState<Brief>(EMPTY_BRIEF);
  const set = <K extends keyof Brief>(k: K, v: Brief[K]) => setBrief((b) => ({ ...b, [k]: v }));
  // The form is kept in this browser, so a refresh or a trip to the editor loses nothing.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(SAVED);
      if (saved) setBrief({ ...EMPTY_BRIEF, ...JSON.parse(saved) });
    } catch {}
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(SAVED, JSON.stringify(brief));
    } catch {}
  }, [brief]);
  const ready = briefReady(brief);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  const [out, setOut] = useState<{ prompt: string; source: string; note?: string; idea: string; turn: number } | null>(null);
  const [error, setError] = useState("");
  const [flash, setFlash] = useState("");
  const result = useRef<HTMLDivElement>(null);
  const go = useRef<HTMLButtonElement>(null);
  const [nudge, setNudge] = useState(false);
  /** A filmed example fills the form, and the build button comes into view, ready to press. */
  const tryFilmed = (b: Brief) => {
    setBrief(b);
    setError("");
    setTimeout(() => {
      go.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      go.current?.focus({ preventScroll: true });
      setNudge(true);
    }, 60);
  };
  useEffect(() => {
    if (!nudge) return;
    const t = setTimeout(() => setNudge(false), 1800);
    return () => clearTimeout(t);
  }, [nudge]);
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
  /** Straight to the site: our own builder makes it from the idea, in the editor. */
  const build3d = (b: Brief, ai = false) => {
    if (!briefReady(b)) return setError("Pick an industry and say in a few words what you offer.");
    // With free AI, Gemini writes every word and free cloud GPUs make the film's photos and clips.
    location.assign(`/create?film=${encodeURIComponent(briefToIdea(b))}${ai ? "&ai=1" : ""}`);
  };
  const write = async (b: Brief, again = false) => {
    turn.current = again ? turn.current + 1 : 0;
    if (busy) return;
    if (!briefReady(b)) return setError("Pick an industry and say in a few words what you offer.");
    setBusy(true);
    setError("");
    setStep(0);
    const timer = setInterval(() => setStep((s) => Math.min(STEPS.length - 1, s + 1)), 9000);
    try {
      const res = await fetch("/api/prompt", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ brief: b, turn: turn.current }) });
      const data = await res.json();
      if (!data?.ok) throw new Error(data?.error || "Something went wrong");
      // A beat so the steps read as work, not a flash.
      await new Promise((r) => setTimeout(r, 900));
      setOut({ prompt: data.prompt, source: data.source, note: data.note, idea: data.idea || briefToIdea(b), turn: turn.current });
      requestAnimationFrame(() => result.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (e) {
      setError((e as Error).message || "Could not write the prompt. Try again.");
    } finally {
      clearInterval(timer);
      setBusy(false);
    }
  };

  // Our own builder makes the site this prompt describes (lib/film-site.ts): the same idea and take.
  const filmHref = out ? `/create?film=${encodeURIComponent(out.idea.slice(0, 1200))}&turn=${out.turn}` : "/create";

  return (
    <section className="pp-hero">
      <Stage />
      <div className="mk-veil" />
      <header className="mk-top">
        <Link href="/" className="mk-logo">
          <span className="mk-mark">S</span>Site Builder
        </Link>
        <nav className="hm-nav">
          <Link href="/create" className="hm-navcta">
            Your site
          </Link>
        </nav>
      </header>
      <div className="pp-intro">
        <p className="mk-pill">
          <span /> Interactive 3D sites · Free
        </p>
        <h1>
          Tell us about your business.
          <br />
          <em>Get a 3D website that moves.</em>
        </h1>
        <p className="mk-sub">Fill in a few fields about your business. We build a scroll-film website around a 3D model of what you do: visitors turn it, open it up and explore every part, and the whole page moves as they scroll. Eight layouts, search-ready, yours to edit and download. Add your own 3D model, video or photos any time, or get the full build prompt (written by Gemini, guided by real motionsites-grade prompts) to take to Claude.</p>
        <form
          className="pp-form pp-brief"
          onSubmit={(e) => {
            e.preventDefault();
            build3d(brief);
          }}
        >
          <div className="pp-fields">
            <label>
              <span>Business name</span>
              <input value={brief.name} maxLength={LIMITS.name} onChange={(e) => set("name", e.target.value)} placeholder="Ember & Ash" />
            </label>
            <label>
              <span>
                Industry <i>required</i>
              </span>
              <select value={brief.industry} onChange={(e) => set("industry", e.target.value)} required>
                <option value="">Choose one</option>
                {INDUSTRIES.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>City or area</span>
              <input value={brief.city} maxLength={LIMITS.city} onChange={(e) => set("city", e.target.value)} placeholder="Karachi" />
            </label>
            <label>
              <span>{brief.industry === "other" ? "What kind of business" : "More exactly (optional)"}</span>
              <input value={brief.kind} maxLength={LIMITS.kind} onChange={(e) => set("kind", e.target.value)} placeholder="Wood-fired pizzeria" />
            </label>
            <label className="pp-wide">
              <span>
                What you offer <i>required</i>
              </span>
              <textarea
                value={brief.offer}
                maxLength={LIMITS.offer}
                rows={3}
                onChange={(e) => set("offer", e.target.value)}
                placeholder="Neapolitan pizzas from a 450°C oven, house-made burrata, natural wines. Open 6 pm to midnight, 80 seats."
              />
            </label>
            <label className="pp-wide">
              <span>Who it is for</span>
              <input value={brief.audience} maxLength={LIMITS.audience} onChange={(e) => set("audience", e.target.value)} placeholder="Couples and friends looking for a night out" />
            </label>
            <fieldset className="pp-wide">
              <legend>Visitors should be able to see or do</legend>
              <div className="pp-chipset">
                {FEATURES.map((f) => {
                  const on = brief.features.includes(f.id);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={on}
                      className={on ? "on" : ""}
                      onClick={() => set("features", on ? brief.features.filter((x) => x !== f.id) : [...brief.features, f.id])}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <label>
              <span>Theme</span>
              <select value={brief.theme} onChange={(e) => set("theme", e.target.value)}>
                <option value="">Let us choose</option>
                {THEMES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Colours</span>
              <input value={brief.colours} maxLength={LIMITS.colours} onChange={(e) => set("colours", e.target.value)} placeholder="Charcoal and ember orange" />
            </label>
            <label className="pp-wide">
              <span>Notes</span>
              <textarea value={brief.notes} maxLength={LIMITS.notes} rows={2} onChange={(e) => set("notes", e.target.value)} placeholder="Anything else: the feel, what to avoid, a site you like, prices, opening hours" />
            </label>
          </div>
          <div className="pp-formbar">
            <span>{ready ? "Ready. Build the site, or get the prompt first." : "Pick an industry and say what you offer"}</span>
            <div className="pp-acts">
              <button type="button" className="pp-alt" disabled={busy || !ready} onClick={() => write(brief)} title="A complete scroll-film build prompt, written by Gemini, to build here or take to Claude">
                {busy ? "Writing…" : "Just the prompt"}
              </button>
              <button type="button" className="pp-alt pp-ai" disabled={busy || !ready} onClick={() => build3d(brief, true)} title="Gemini writes every word and free AI makes the film's photos and clips. Nothing to install, about 4 minutes, free daily allowance">
                ✦ Build with free AI
              </button>
              <button type="submit" ref={go} className={nudge ? "pp-nudge" : undefined} disabled={busy || !ready}>
                Build my 3D site <span>→</span>
              </button>
            </div>
          </div>
        </form>
        <div className="mk-examples">
          {EXAMPLES.map((x) => (
            <button
              key={x.label}
              type="button"
              title="Fill the form with this example"
              onClick={() => {
                setBrief(x.brief);
                setError("");
              }}
            >
              {x.label}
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
              <button onClick={() => write(brief, true)} disabled={busy}>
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
              <Link href={`${filmHref}&ai=1`} title="Gemini writes every word and free AI paints the film's stills and clips. Nothing to install, about 5 minutes, free daily allowance">
                Build with free AI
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
      <section className="pp-filmed" aria-labelledby="pp-filmed-h">
        <h2 id="pp-filmed-h">Sites on our new films</h2>
        <p>Each of these opens on one of our sharpest AI films. Click one to fill the form, then press Build my 3D site.</p>
        <ul>
          {FILMED_EXAMPLES.map((x) => (
            <li key={x.film}>
              <button type="button" aria-pressed={brief.name === x.brief.name && brief.offer === x.brief.offer} onClick={() => tryFilmed(x.brief)} title={`Fill the form with ${x.brief.name}`}>
                <img src={`/films/${x.film}/still-1.webp`} alt="" loading="lazy" decoding="async" width={1280} height={720} />
                <span>{x.line}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </section>
  );
}

export default function Prompts() {
  // .pp carries the page's colours, font and button reset (components/prompts/prompts.css).
  return (
    <div className="pp">
      <Writer />
    </div>
  );
}
