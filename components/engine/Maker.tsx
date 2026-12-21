"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { briefFromLine, withDirection } from "@/engine/brief";
import { DIRECTIONS, DIRECTION_IDS, accentFor } from "@/engine/directions";
import { buildZip } from "@/engine/export";
import { footageWords, hasPhotos, withPhotos, withoutPhotos } from "@/engine/media";
import { hasObject, nextObject, objectsFor, withObject } from "@/engine/objects";
import { LAYOUTS, LAYOUT_IDS, flatLayoutFor, type LayoutId } from "@/engine/layouts";
import { MADE, MASCOT, PHOTO, castFor, isCharacter, nextStar, starOf } from "@/engine/cast";
import { livingFor, livingOf, nextLiving } from "@/engine/living";
import { getModel, putModel } from "@/lib/model-store";
import { applyTemplate, promptOf, templateOf } from "@/lib/prompt-templates";
import { photoTo3D } from "@/lib/photo3d";
import { makeLiving } from "@/lib/living-maker";
import { layoutOf, renderSite } from "@/engine/render";
import { backdrop } from "@/engine/runtime/shader";
import type { DirectionId, Media, SiteSpec } from "@/engine/types";
import { LayoutIcon } from "./LayoutIcon";
import "./maker.css";

// /create: one line in, a finished site out. The AI director writes the words and picks the art
// direction, Gemini shoots the photographs, and the engine renders the page the person downloads.
// Everything after the first line is optional.

const EXAMPLES = ["A dentist clinic in Islamabad", "An AI startup that reads contracts", "A fire-cooked restaurant in Lahore", "Portfolio for a motion designer", "A boutique hotel by the sea", "A boxing gym in Karachi"];
const STEPS = ["Reading your idea", "Writing every word", "Choosing the art direction", "Shooting the photographs", "Setting the motion"];
const KEY = "engine:site:v1";

type Phase = "idle" | "working" | "ready";

const OBJECT_FIRST = new Set(["product", "shop", "auto", "agency", "portfolio", "general"]);

/** A real stock clip (/api/video: Pexels or Pixabay) for the business, or null when none is found or video is off. */
async function findClip(spec: SiteSpec, pick: number): Promise<Media | null> {
  try {
    const res = await fetch(`/api/video?json=1&q=${encodeURIComponent(footageWords(spec, pick))}&s=${spec.seed + Math.floor(pick / 3)}`);
    if (!res.ok) return null;
    const v = (await res.json()) as { src?: string; poster?: string; credit?: string; creditUrl?: string };
    if (!v.src) return null;
    return { kind: "video", src: v.src, poster: v.poster, alt: spec.brand.name, credit: v.credit, creditUrl: v.creditUrl };
  } catch {
    return null;
  }
}

/** Footage for the opening. */
async function withVideo(spec: SiteSpec, pick = 0): Promise<SiteSpec | null> {
  const hero = await findClip(spec, pick);
  return hero ? { ...spec, media: { ...spec.media, hero } } : null;
}

/** A second clip for the scroll film section (its playhead follows the scroll). */
async function withFilm(spec: SiteSpec, pick = 1): Promise<SiteSpec> {
  const film = await findClip(spec, pick);
  return film ? { ...spec, media: { ...spec.media, film } } : spec;
}

export function Stage() {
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

/** Sets one value inside the spec by its path ("features.items.0.title"). */
function setPath(spec: SiteSpec, path: string, value: string): SiteSpec {
  const next = JSON.parse(JSON.stringify(spec)) as Record<string, unknown>;
  const keys = path.split(".");
  let at: Record<string, unknown> = next;
  for (const k of keys.slice(0, -1)) {
    if (at[k] === undefined || typeof at[k] !== "object") return spec;
    at = at[k] as Record<string, unknown>;
  }
  at[keys[keys.length - 1]] = value.slice(0, 400);
  const out = next as unknown as SiteSpec;
  if (path === "brand.name") out.quote.name = value;
  return out;
}

/** A photo from the person's device, scaled to at most 1600 px and saved as JPEG. */
async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * k);
    c.height = Math.round(img.naturalHeight * k);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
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
  const [details, setDetails] = useState(false);
  const [layouts, setLayouts] = useState(false);
  const [busy, setBusy] = useState("");
  const [origin, setOrigin] = useState("");
  // Whether stock video is switched on (a PEXELS_API_KEY on the server), and which clip is showing.
  const [videoOn, setVideoOn] = useState(false);
  const videoPick = useRef(0);
  const filmPick = useRef(1);
  const videoOnRef = useRef(false);
  // Asked once; make() waits for the answer, so a line sent from the home page still gets footage.
  const videoStatus = useRef<Promise<boolean> | null>(null);
  const footageOn = () =>
    (videoStatus.current ??= fetch("/api/video?status=1")
      .then((r) => r.json())
      .then((d) => {
        setVideoOn(!!d?.on);
        videoOnRef.current = !!d?.on;
        return !!d?.on;
      })
      .catch(() => false));
  useEffect(() => {
    footageOn();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Whether the AI sculptor is switched on (a GEMINI_API_KEY on the server), and a short note when
  // it could not make a mascot.
  const [sculptOn, setSculptOn] = useState(false);
  const sculptTurn = useRef(0);
  const [note, setNote] = useState("");
  // Long jobs (Photo to 3D) keep their progress on screen until they finish.
  const holdNote = useRef(false);
  useEffect(() => {
    fetch("/api/sculpt")
      .then((r) => r.json())
      .then((d) => setSculptOn(!!d?.enabled))
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (!note || holdNote.current) return;
    const t = setTimeout(() => setNote(""), 6000);
    return () => clearTimeout(t);
  }, [note]);

  useEffect(() => {
    setOrigin(location.origin);
    // A template picked in the prompt library (/prompts) arrives as ?template=
    const tid = new URLSearchParams(location.search).get("template");
    const tpl = tid ? templateOf(tid) : undefined;
    if (tid && tpl) {
      history.replaceState(null, "", "/create");
      setLine(promptOf(tid)?.brand ?? tpl.line);
      make(tpl.line, 0, undefined, tid);
      return;
    }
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
          // A site saved before footage was switched on gets its clips now (once).
          if (!s.footage)
            footageOn().then(async (on) => {
              if (!on) return;
              let n: SiteSpec = { ...s, footage: true };
              if (n.media.hero.kind !== "video") n = (await withVideo(n)) ?? n;
              if (!n.media.film) n = await withFilm(n);
              setSpec(n);
              save(n);
            });
        }
      }
    } catch {
      /* nothing saved */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const make = useCallback(async (text: string, seed = 0, keepLayout?: LayoutId, template?: string) => {
    const q = text.trim();
    if (q.length < 3) return;
    setPhase("working");
    setStep(0);
    setEditing(false);
    scrollY.current = 0;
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
    // A prompt-library template keeps its brand, opening words, look, layout and footage.
    if (template) next = applyTemplate(next, template);
    if (keepLayout) next = { ...next, layout: keepLayout };
    next = withPhotos(next);
    // Video first: every site opens on real footage when video is switched on. Without a clip,
    // businesses that sell a thing (or ideas) open on a turning 3D object, the rest on a photo.
    const on = await footageOn();
    const clip = on ? await withVideo(next) : null;
    if (clip) next = clip;
    else if (OBJECT_FIRST.has(next.kind === "portfolio" ? "portfolio" : next.business)) next = withObject(next);
    // Every site gets a scroll film when footage is available.
    if (on) next = { ...(await withFilm(next)), footage: true };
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

  // Words typed in the drawer re-render the frame once typing pauses. Words typed in the page
  // itself are already on screen, so they change the spec without a re-render.
  const [frameHtml, setFrameHtml] = useState("");
  const silent = useRef(false);
  useEffect(() => {
    if (silent.current) {
      silent.current = false;
      return;
    }
    const t = setTimeout(() => setFrameHtml(html), details ? 450 : 0);
    return () => clearTimeout(t);
  }, [html, details]);

  // Two frames: a change renders into a hidden frame that takes the reader's place and fades in
  // over the old one once it has painted, so the preview never flashes blank. Only a new look
  // replays the opening (and only at the top); other changes swap in place.
  const [bufs, setBufs] = useState<{ id: number; html: string }[]>([]);
  const [liveId, setLiveId] = useState(0);
  const liveRef = useRef(0);
  const lookOf = useRef(new Map<number, string>());
  const layoutOfBuf = useRef(new Map<number, string>());
  const bufId = useRef(0);
  const frames = useRef(new Map<number, HTMLIFrameElement>());
  const liveWin = () => frames.current.get(liveRef.current)?.contentWindow ?? null;
  useEffect(() => {
    if (!frameHtml) return;
    const id = ++bufId.current;
    lookOf.current.set(id, specRef.current?.direction ?? "");
    layoutOfBuf.current.set(id, specRef.current ? layoutOf(specRef.current) : "");
    setBufs((b) => [...b.filter((x) => x.id === liveRef.current), { id, html: frameHtml }]);
  }, [frameHtml]);
  const promote = useRef((id: number) => {
    if (id === liveRef.current || !frames.current.has(id)) return;
    liveRef.current = id;
    setLiveId(id);
    setTimeout(() => setBufs((b) => b.filter((x) => x.id >= id)), 340);
  });
  const scrollY = useRef(0);
  const photoSlot = useRef("");
  const fileInput = useRef<HTMLInputElement>(null);
  // Photo to 3D: the owner's photo becomes the model the 3D site is built around.
  const modelInput = useRef<HTMLInputElement>(null);
  const making = useRef<AbortController | null>(null);
  const [makingModel, setMakingModel] = useState(false);
  const makeModel = async (file: File) => {
    if (!file.type.startsWith("image/") || making.current) return;
    const stop = new AbortController();
    making.current = stop;
    setMakingModel(true);
    setBusy("Making 3D");
    holdNote.current = true;
    try {
      const made = await photoTo3D(file, (st) => st && setNote(st), stop.signal);
      holdNote.current = false;
      const id = `photo-${Date.now().toString(36)}`;
      // The photo's own name when it says something ("red-sneaker.jpg"), else the brand's.
      const base = file.name.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").trim().slice(0, 40);
      const name = base && !/^(img|image|photo|pic|dsc|pxl|screenshot|whatsapp|\d)/i.test(base) ? base : `${(specRef.current?.brand.name ?? "Your").replace(/\*/g, "")} in 3D`;
      await putModel({ id, bytes: made.bytes, name, credit: made.credit, made: Date.now() });
      const now = specRef.current;
      // It goes on stage: a 3D layout keeps its own layout, any other becomes Orbit (objects turn there).
      if (now) update({ ...now, photo3d: { id, name, credit: made.credit }, star: PHOTO, layout: LAYOUTS[layoutOf(now)].three ? layoutOf(now) : "orbit" });
      setNote(`Your 3D model is on stage (${(made.bytes.byteLength / 1048576).toFixed(1)} MB).`);
    } catch (e) {
      holdNote.current = false;
      if (!stop.signal.aborted) {
        const tried = (e as Error & { tried?: string[] }).tried;
        if (tried) console.warn("Photo to 3D:", tried.join(" | "));
        setNote((e as Error).message || "The 3D makers could not be reached. Try again.");
      } else setNote("Stopped.");
    } finally {
      holdNote.current = false;
      making.current = null;
      setMakingModel(false);
      setBusy("");
    }
  };
  // Your photo, living: the owner's photo gets a depth map in this browser and opens the site.
  const liveInput = useRef<HTMLInputElement>(null);
  const makeLive = async (file: File) => {
    if (!file.type.startsWith("image/") || busy) return;
    setBusy("Making it living");
    holdNote.current = true;
    try {
      const made = await makeLiving(file, (st) => setNote(st));
      const id = `living-${Date.now().toString(36)}`;
      const now = Date.now();
      await putModel({ id, bytes: await made.photo.arrayBuffer(), name: file.name, credit: "", made: now });
      await putModel({ id: id + "-depth", bytes: await made.depth.arrayBuffer(), name: file.name, credit: "", made: now });
      const s = specRef.current;
      const alt = (s?.brand.name ?? "Our place").replace(/\*/g, "");
      if (s) update({ ...s, layout: "living", media: { ...s.media, hero: { kind: "living", src: MADE + id, depth: MADE + id + "-depth", alt, focus: made.focus, tint: made.tint } } });
      holdNote.current = false;
      setNote("Your photo is living: scroll the opening to move through it.");
    } catch (e) {
      holdNote.current = false;
      setNote((e as Error).message ? `Could not make it living: ${(e as Error).message}` : "Could not make it living. Try again.");
    } finally {
      holdNote.current = false;
      setBusy("");
    }
  };
  const specRef = useRef(spec);
  specRef.current = spec;
  const editingRef = useRef(editing);
  editingRef.current = editing;

  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (!e.data) return;
      let id = 0;
      frames.current.forEach((f, k) => f.contentWindow === e.source && (id = k));
      if (!id) return;
      const win = frames.current.get(id)!.contentWindow!;
      const m = e.data as { type: string; key?: string; value?: string; slot?: string; y?: number; id?: string };
      if (m.type === "engine-ready") {
        const first = liveRef.current === 0;
        const newLook = lookOf.current.get(id) !== lookOf.current.get(liveRef.current);
        // Another layout is another page: it starts at the top and plays its opening.
        const newLayout = !first && layoutOfBuf.current.get(id) !== layoutOfBuf.current.get(liveRef.current);
        if (newLayout) scrollY.current = 0;
        win.postMessage({ type: "engine-scroll", y: scrollY.current, instant: !first && !newLayout && !(newLook && scrollY.current < 40) }, "*");
        if (editingRef.current) win.postMessage({ type: "engine-edit", on: true }, "*");
        // In case the page never says it has painted.
        setTimeout(() => promote.current(id), 1400);
      }
      if (m.type === "engine-painted") promote.current(id);
      // A model made from the owner's photo: the sandboxed preview asks for its bytes.
      if (m.type === "engine-need-model" && typeof m.id === "string") {
        const want = m.id;
        getModel(want).then((got) => win.postMessage({ type: "engine-model", id: want, bytes: got?.bytes.slice(0) }, "*"));
      }
      if (id !== liveRef.current) return;
      if (m.type === "engine-at") scrollY.current = m.y ?? 0;
      if (m.type === "engine-text" && m.key && typeof m.value === "string" && specRef.current) {
        silent.current = true;
        update(setPath(specRef.current, m.key, m.value));
      }
      if (m.type === "engine-photo" && m.slot) {
        photoSlot.current = m.slot;
        fileInput.current?.click();
      }
    };
    addEventListener("message", on);
    return () => removeEventListener("message", on);
  }, []);

  useEffect(() => {
    liveWin()?.postMessage({ type: "engine-edit", on: editing }, "*");
  }, [editing]);

  const putPhoto = async (file: File) => {
    const s = specRef.current;
    if (!s || !file.type.startsWith("image/")) return;
    const src = await shrink(file);
    const m = { kind: "image" as const, src, alt: s.brand.name };
    const slot = photoSlot.current;
    const media = { ...s.media, gallery: [...s.media.gallery] };
    if (slot === "hero") media.hero = m;
    else if (slot === "feature") media.feature = m;
    else if (slot.startsWith("gallery.")) media.gallery[Number(slot.split(".")[1])] = m;
    update({ ...s, media });
  };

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
          <Link href="/prompts" className="mk-link">
            Prompts and templates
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
  // A 3D layout builds the page around one model, so the opening's own media buttons step aside.
  const staged = !!LAYOUTS[layoutOf(spec)].three;
  const living = layoutOf(spec) === "living";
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
          <button className={`mk-keep${layouts ? " on" : ""}`} onClick={() => setLayouts(!layouts)} aria-expanded={layouts} aria-controls="mk-layouts">
            Layout
          </button>
          <button onClick={() => set((s) => { const n = { ...s, seed: s.seed + 1, accent: undefined }; return hasPhotos(s) ? withPhotos(n) : n; })} title="New accent colour and photographs">
            Remix
          </button>
          <button onClick={() => set((s) => (hasPhotos(s) ? withoutPhotos(s) : withPhotos(s)))} title="Photographs or light only">
            {hasPhotos(spec) ? "Light only" : "Photos"}
          </button>
          <button
            className={staged ? "on" : ""}
            onClick={() => set((s) => ({ ...s, layout: LAYOUTS[layoutOf(s)].three ? flatLayoutFor(s.business, s.kind, s.seed) : isCharacter(starOf(s)) ? "stage" : "orbit" }))}
            title="Build the whole page around one 3D character or object"
          >
            3D site
          </button>
          <button
            className={living ? "on" : ""}
            onClick={() => set((s) => ({ ...s, layout: layoutOf(s) === "living" ? flatLayoutFor(s.business, s.kind, s.seed, "living") : "living" }))}
            title="Open on a real photo turned 3D: the camera glides into it as the page scrolls"
          >
            Living photo
          </button>
          {living && livingFor(spec).length > 1 && (
            <button onClick={() => set(nextLiving)} title={`Show the next living photo (now: ${livingOf(spec).name})`}>
              Next photo
            </button>
          )}
          {living && (
            <button disabled={!!busy} onClick={() => liveInput.current?.click()} title="Turn your own photo (your place, your view, your pet) into a living photo, free, in this browser">
              Your photo, living
            </button>
          )}
          {sculptOn && (
            <button
              className={spec.star === MASCOT ? "on" : ""}
              disabled={!!busy}
              title="The AI designs a 3D mascot for this business, built and animated right in the page"
              onClick={async () => {
                setBusy("Sculpting a mascot");
                const d = DIRECTIONS[spec.direction];
                try {
                  const res = await fetch("/api/sculpt", {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({ line: spec.query, business: spec.business, name: spec.brand.name.replace(/\*/g, ""), accent: accentFor(d, spec.seed, spec.accent), bg: d.colors.bg, ink: d.colors.ink, dark: d.mode === "dark", turn: sculptTurn.current++ }),
                  });
                  const data = await res.json();
                  // The mascot goes on stage: a 3D layout keeps its own, any other becomes Stage.
                  const now = specRef.current ?? spec;
                  if (data?.ok && data.spec) update({ ...now, sculpt: data.spec, star: MASCOT, layout: LAYOUTS[layoutOf(now)].three ? layoutOf(now) : "stage" });
                  else setNote(data?.error || "The sculptor could not make a mascot. Try again.");
                } catch {
                  setNote("The sculptor could not be reached. Try again.");
                }
                setBusy("");
              }}
            >
              {spec.sculpt ? "New mascot" : "AI mascot"}
            </button>
          )}
          <button
            className={spec.star === PHOTO ? "on" : ""}
            disabled={!!busy && !makingModel}
            title={makingModel ? "Stop making the 3D model" : "Turn a photo of your product, logo or pet into a 3D model and build the page around it (free, takes a few minutes)"}
            onClick={() => (making.current ? making.current.abort() : modelInput.current?.click())}
          >
            {makingModel ? "Stop" : "Photo to 3D"}
          </button>
          {staged && castFor(spec).length > 1 && (
            <button onClick={() => set(nextStar)} title={`Put the next 3D model on stage (now: ${starOf(spec).name})`}>
              Next model
            </button>
          )}
          {!staged && (
            <button className={hasObject(spec) ? "on" : ""} onClick={() => set((s) => (hasObject(s) ? withPhotos({ ...s, media: { ...s.media, hero: { kind: "shader", preset: DIRECTIONS[s.direction].backdrop } } }) : withObject(s)))} title="Open on a turning 3D object">
              3D
            </button>
          )}
          {videoOn && !staged && (
            <button
              className={spec.media.hero.kind === "video" ? "on" : ""}
              disabled={busy === "video"}
              title="Open on real video footage"
              onClick={async () => {
                if (spec.media.hero.kind === "video") {
                  videoPick.current += 1;
                } else videoPick.current = 0;
                setBusy("video");
                const n = await withVideo(spec, videoPick.current);
                setBusy("");
                if (n) set(() => n);
              }}
            >
              {spec.media.hero.kind === "video" ? "Next video" : "Video"}
            </button>
          )}
          {videoOn && (
            <button
              className={spec.media.film ? "on" : ""}
              disabled={busy === "film"}
              title="A section where the video plays as you scroll"
              onClick={async () => {
                if (spec.media.film) {
                  filmPick.current += 1;
                  setBusy("film");
                  const n = await withFilm(spec, filmPick.current);
                  setBusy("");
                  set(() => n);
                } else {
                  filmPick.current = 1;
                  setBusy("film");
                  const n = await withFilm(spec, 1);
                  setBusy("");
                  set(() => n);
                }
              }}
            >
              {spec.media.film ? "Next scroll film" : "Scroll film"}
            </button>
          )}
          {!staged && hasObject(spec) && objectsFor(spec).length > 1 && (
            <button onClick={() => set(nextObject)} title="Show the next 3D object">
              Next object
            </button>
          )}
          <button onClick={() => make(spec.query, spec.seed + 7, spec.layout, spec.template)} title="Ask the AI to write it again">
            Rewrite
          </button>
          <span className="mk-sep" />
          <button className={device === "phone" ? "on" : ""} onClick={() => setDevice(device === "phone" ? "desktop" : "phone")}>
            {device === "phone" ? "Desktop" : "Phone"}
          </button>
          <button className={editing ? "on" : ""} onClick={() => setEditing(!editing)} aria-pressed={editing}>
            {editing ? "Done editing" : "Edit text"}
          </button>
          <button className={details ? "on" : ""} onClick={() => setDetails(!details)} title="Name, contact details and colour">
            Details
          </button>
          <button className="mk-primary" onClick={download} disabled={!!busy}>
            {busy || "Download"}
          </button>
        </div>
      </header>
      {note && (
        <p className="mk-flash" role="status">
          {note}
        </p>
      )}
      {layouts && (
        <div className="mk-layouts" id="mk-layouts" role="radiogroup" aria-label="Page layout">
          {LAYOUT_IDS.map((id) => {
            const on = layoutOf(spec) === id;
            return (
              <button key={id} role="radio" aria-checked={on} className={on ? "on" : ""} onClick={() => set((s) => ({ ...s, layout: id }))} title={LAYOUTS[id].note}>
                <LayoutIcon id={id} />
                <span>{LAYOUTS[id].name}</span>
              </button>
            );
          })}
        </div>
      )}
      <div className="mk-body">
        <div className={`mk-frame ${device}`}>
          <div className="mk-screen">
            {bufs.map((b) => (
              <iframe
                key={b.id}
                ref={(el) => {
                  if (el) frames.current.set(b.id, el);
                  else frames.current.delete(b.id);
                }}
                className={b.id === liveId ? "live" : b.id > liveId ? "next" : "old"}
                title={`${spec.brand.name} preview`}
                srcDoc={b.html}
                sandbox="allow-scripts allow-popups"
                aria-hidden={b.id !== liveId}
                tabIndex={b.id === liveId ? 0 : -1}
              />
            ))}
          </div>
          <input ref={liveInput} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) makeLive(f); e.target.value = ""; }} />
          <input ref={modelInput} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) makeModel(f); e.target.value = ""; }} />
          <input ref={fileInput} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) putPhoto(f); e.target.value = ""; }} />
          {editing && <p className="mk-hint">Click any words to type over them. Click a photo to use your own.</p>}
        </div>
        {details && (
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
