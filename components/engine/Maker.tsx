"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { briefFromLine, withDirection } from "@/engine/brief";
import { DIRECTIONS, DIRECTION_IDS } from "@/engine/directions";
import { buildZip } from "@/engine/export";
import { hasPhotos, withPhotos, withoutPhotos } from "@/engine/media";
import { renderSite } from "@/engine/render";
import { backdrop } from "@/engine/runtime/shader";
import type { DirectionId, SiteSpec } from "@/engine/types";
import "./maker.css";

// /create: one line in, a finished site out. The AI director writes the words and picks the art
// direction, Gemini shoots the photographs, and the engine renders the page the person downloads.
// Everything after the first line is optional.

const EXAMPLES = ["A dentist clinic in Islamabad", "An AI startup that reads contracts", "A fire-cooked restaurant in Lahore", "Portfolio for a motion designer", "A boutique hotel by the sea", "A boxing gym in Karachi"];
const STEPS = ["Reading your idea", "Writing every word", "Choosing the art direction", "Shooting the photographs", "Setting the motion"];
const KEY = "engine:site:v1";

type Phase = "idle" | "working" | "ready";

function Stage() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const b = backdrop(el, 0.5);
    if (!b) return;
    const mouse: [number, number] = [0.5, 0.4];
    const eased: [number, number] = [0.5, 0.4];
    const move = (e: PointerEvent) => {
      mouse[0] = e.clientX / innerWidth;
      mouse[1] = e.clientY / innerHeight;
    };
    addEventListener("pointermove", move);
    let raf = 0;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tick = (t: number) => {
      eased[0] += (mouse[0] - eased[0]) * 0.04;
      eased[1] += (mouse[1] - eased[1]) * 0.04;
      b.frame(t, eased, 0);
      if (!still) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("pointermove", move);
    };
  }, []);
  return <canvas ref={ref} className="mk-stage" data-backdrop="silk" data-colors="#060608,#251f3a,#e9c27b" aria-hidden="true" />;
}

function save(spec: SiteSpec | null) {
  try {
    if (spec) localStorage.setItem(KEY, JSON.stringify(spec));
    else localStorage.removeItem(KEY);
  } catch {
    /* storage full or blocked: the site still works in this tab */
  }
}

export default function Maker() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [line, setLine] = useState("");
  const [step, setStep] = useState(0);
  const [spec, setSpec] = useState<SiteSpec | null>(null);
  const [source, setSource] = useState("");
  const [device, setDevice] = useState<"desktop" | "phone">("desktop");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState("");
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(location.origin);
    // A line typed on the home page arrives as ?q=
    const q = new URLSearchParams(location.search).get("q");
    if (q && q.trim().length >= 3) {
      history.replaceState(null, "", "/create");
      setLine(q);
      make(q);
      return;
    }
    try {
      const saved = localStorage.getItem(KEY);
      if (saved) {
        const s = JSON.parse(saved) as SiteSpec;
        if (s && s.v === 2) {
          setSpec(s);
          setLine(s.query);
          setPhase("ready");
        }
      }
    } catch {
      /* nothing saved */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const make = useCallback(async (text: string, seed = 0) => {
    const q = text.trim();
    if (q.length < 3) return;
    setPhase("working");
    setStep(0);
    setEditing(false);
    const timer = setInterval(() => setStep((s) => Math.min(STEPS.length - 1, s + 1)), 1100);
    let next = briefFromLine(q, seed);
    let src = "rules";
    try {
      const res = await fetch("/api/brief", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ line: q, seed }) });
      const data = await res.json();
      if (data?.ok && data.spec) {
        next = data.spec as SiteSpec;
        src = data.source;
      }
    } catch {
      /* offline: the rules site stands */
    }
    next = withPhotos(next);
    await new Promise((r) => setTimeout(r, 900));
    clearInterval(timer);
    setStep(STEPS.length);
    setSpec(next);
    setSource(src);
    save(next);
    setPhase("ready");
  }, []);

  const update = (s: SiteSpec) => {
    setSpec(s);
    save(s);
  };

  const html = useMemo(() => (spec && origin ? renderSite(spec, { runtime: origin + "/engine/runtime.js", origin }) : ""), [spec, origin]);

  // Text edits re-render the frame; wait until typing pauses.
  const [frameHtml, setFrameHtml] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setFrameHtml(html), editing ? 450 : 0);
    return () => clearTimeout(t);
  }, [html, editing]);

  const download = async () => {
    if (!spec) return;
    setBusy("Packing your site");
    try {
      const { blob, name } = await buildZip(spec);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } finally {
      setBusy("");
    }
  };

  if (phase !== "ready" || !spec) {
    return (
      <div className="mk mk-idle">
        <Stage />
        <div className="mk-veil" />
        <header className="mk-top">
          <Link href="/" className="mk-logo">
            <span className="mk-mark">S</span>Site Builder
          </Link>
          <Link href="/create/classic" className="mk-link">
            Classic builder
          </Link>
        </header>
        {phase === "idle" ? (
          <main className="mk-hero">
            <p className="mk-pill">
              <span /> Free · No account · Your files to keep
            </p>
            <h1>
              Say it in one line.
              <br />
              <em>Get a site that moves.</em>
            </h1>
            <p className="mk-sub">AI writes every word, shoots real photographs and sets the motion. You download a finished website.</p>
            <form
              className="mk-form"
              onSubmit={(e) => {
                e.preventDefault();
                make(line);
              }}
            >
              <input autoFocus value={line} onChange={(e) => setLine(e.target.value)} placeholder="A dentist clinic in Islamabad" aria-label="What is your website for?" maxLength={400} />
              <button type="submit" disabled={line.trim().length < 3}>
                Make my site <span>→</span>
              </button>
            </form>
            <div className="mk-examples">
              {EXAMPLES.map((x) => (
                <button key={x} type="button" onClick={() => { setLine(x); make(x); }}>
                  {x}
                </button>
              ))}
            </div>
          </main>
        ) : (
          <main className="mk-hero mk-working" aria-live="polite">
            <h1>
              Making <em>{line}</em>
            </h1>
            <ol className="mk-steps">
              {STEPS.map((s, i) => (
                <li key={s} className={i < step ? "done" : i === step ? "now" : ""}>
                  <i />
                  {s}
                </li>
              ))}
            </ol>
          </main>
        )}
      </div>
    );
  }

  const set = (path: (s: SiteSpec) => SiteSpec) => update(path(spec));
  const field = (label: string, value: string, put: (v: string) => SiteSpec, long = false) => (
    <label className="mk-field">
      <span>{label}</span>
      {long ? <textarea value={value} rows={3} onChange={(e) => update(put(e.target.value))} /> : <input value={value} onChange={(e) => update(put(e.target.value))} />}
    </label>
  );

  return (
    <div className="mk mk-ready">
      <header className="mk-bar">
        <button className="mk-logo" onClick={() => { setPhase("idle"); setSpec(null); save(null); }} title="Start a new site">
          <span className="mk-mark">S</span>
          <span className="mk-hide-sm">New site</span>
        </button>
        <div className="mk-dirs" role="radiogroup" aria-label="Art direction">
          {DIRECTION_IDS.map((id) => (
            <button key={id} role="radio" aria-checked={spec.direction === id} className={spec.direction === id ? "on" : ""} onClick={() => set((s) => { const n = withDirection(s, id as DirectionId); return hasPhotos(s) ? withPhotos(n) : n; })} title={DIRECTIONS[id].note}>
              <i style={{ background: DIRECTIONS[id].colors.accents[0], boxShadow: `inset 0 0 0 3px ${DIRECTIONS[id].colors.bg}` }} />
              {DIRECTIONS[id].name}
            </button>
          ))}
        </div>
        <div className="mk-tools">
          <button onClick={() => set((s) => { const n = { ...s, seed: s.seed + 1, accent: undefined }; return hasPhotos(s) ? withPhotos(n) : n; })} title="New accent colour and photographs">
            Remix
          </button>
          <button onClick={() => set((s) => (hasPhotos(s) ? withoutPhotos(s) : withPhotos(s)))} title="Photographs or light only">
            {hasPhotos(spec) ? "Light only" : "Photos"}
          </button>
          <button onClick={() => make(spec.query, spec.seed + 7)} title="Ask the AI to write it again">
            Rewrite
          </button>
          <span className="mk-sep" />
          <button className={device === "phone" ? "on" : ""} onClick={() => setDevice(device === "phone" ? "desktop" : "phone")}>
            {device === "phone" ? "Desktop" : "Phone"}
          </button>
          <button className={editing ? "on" : ""} onClick={() => setEditing(!editing)}>
            Edit
          </button>
          <button className="mk-primary" onClick={download} disabled={!!busy}>
            {busy || "Download"}
          </button>
        </div>
      </header>
      <div className="mk-body">
        <div className={`mk-frame ${device}`}>
          <iframe title={`${spec.brand.name} preview`} srcDoc={frameHtml} sandbox="allow-scripts allow-popups" />
        </div>
        {editing && (
          <aside className="mk-edit" aria-label="Edit your site">
            <p className="mk-note">{source === "gemini" ? "Written by the AI director." : "Written by the rules (the AI was not available)."} Put *stars* around words to set them in the accent face.</p>
            {field("Name", spec.brand.name, (v) => ({ ...spec, brand: { ...spec.brand, name: v }, quote: { ...spec.quote, name: v } }))}
            {field("Headline", spec.hero.title, (v) => ({ ...spec, hero: { ...spec.hero, title: v } }))}
            {field("Under the headline", spec.hero.sub, (v) => ({ ...spec, hero: { ...spec.hero, sub: v } }), true)}
            {field("Main button", spec.hero.cta, (v) => ({ ...spec, hero: { ...spec.hero, cta: v }, cta: { ...spec.cta, button: v }, nav: { ...spec.nav, cta: v } }))}
            {field("Statement", spec.intro.title, (v) => ({ ...spec, intro: { ...spec.intro, title: v } }), true)}
            {field("Closing line", spec.cta.title, (v) => ({ ...spec, cta: { ...spec.cta, title: v } }))}
            {field("Email", spec.contact.email, (v) => ({ ...spec, contact: { ...spec.contact, email: v } }))}
            {field("Phone", spec.contact.phone, (v) => ({ ...spec, contact: { ...spec.contact, phone: v } }))}
            {field("Address", spec.contact.address, (v) => ({ ...spec, contact: { ...spec.contact, address: v } }))}
            {field("Hours", spec.contact.hours, (v) => ({ ...spec, contact: { ...spec.contact, hours: v } }))}
            <label className="mk-field">
              <span>Accent colour</span>
              <input type="color" value={spec.accent ?? DIRECTIONS[spec.direction].colors.accents[spec.seed % 4]} onChange={(e) => update({ ...spec, accent: e.target.value })} />
            </label>
          </aside>
        )}
      </div>
    </div>
  );
}
