"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DIRECTIONS } from "@/engine/directions";
import { buildZip } from "@/engine/export";
import { renamed } from "@/lib/rename";
import { LAYOUTS, LAYOUT_IDS, SECTION_NAMES, fitsFor, isLayout, pickLayout, shapeOf, shapeWords, type LayoutId, type SectionId } from "@/engine/layouts";
import { filmSite } from "@/lib/film-site";
import { renderSite, sectionsOf } from "@/engine/render";
import { scenesOf } from "@/engine/openings";
import { isLocal, keepFile, keepOnly, readFile } from "@/lib/local-media";
import { comfyStatus, filmJob, llmStatus, loadSettings, makeMedia, readManifest, writeCopy } from "@/lib/local-ai";
import { cloudCopy, makeCloudMedia } from "@/lib/cloud-ai";
import { backdrop } from "@/engine/runtime/shader";
import type { Media, SiteSpec } from "@/engine/types";
import { altFor, seoPass } from "@/engine/seo";
import { colorways, exploreOf } from "@/engine/explore";
import { accentFor, themed } from "@/engine/directions";
import { extractHints } from "@/lib/categories";
import SeoPanel from "./SeoPanel";
import "./maker.css";

// /create: the editor for the site our own builder made from a build prompt (lib/film-site.ts).
// It arrives as ?film=<idea>&turn=<n> from the home page's prompt writer; the site is kept in this
// browser. Every edit changes the site spec, so the design stays whole: words in place, each film
// scene, sections added, removed and reordered, and your own media for each scene. Nothing is
// fetched for you: each scene has a video prompt to copy (for Open Higgsfield AI or any
// image-to-video tool) and the film a 3D prompt for Claude chat; what you make comes back in here
// as a video, a photo or a 3D scene (one HTML page). The engine renders the same page for the
// preview and the download.

const STEPS = ["Reading your prompt", "Setting its fonts and colours", "Laying out the three scenes", "Setting the motion"];
const AI_STEPS = ["Reading your prompt", "Drafting the site with our rules", "Gemini is writing every word", "Opening the editor: the film's stills and clips follow"];
const KEY = "engine:site:v1";

type Phase = "idle" | "working" | "ready";

/** Every address the site's media uses, and its own 3D model's. */
const srcsOf = (m: SiteSpec["media"], model?: SiteSpec["model"]) => [
  ...[m.hero, m.feature, m.film, ...m.gallery, ...(m.scenes ?? [])].flatMap((x) => (x && x.kind !== "shader" ? [x.src] : [])),
  ...(model ? [model.src] : []),
];

/** Media a site saved before this version fetched for itself (stock clips, found photos) is
 * dropped: only the person's own files, our film library's films and the light backdrops stay. */
function ownMedia(m: SiteSpec["media"]): SiteSpec["media"] {
  const own = (x: Media | null | undefined) => (x && (x.kind === "shader" || isLocal(x.src) || x.src.startsWith("data:") || x.src.startsWith("/films/")) ? x : undefined);
  return {
    hero: own(m.hero) ?? { kind: "shader", preset: m.hero.kind === "shader" ? m.hero.preset : "silk" },
    feature: own(m.feature),
    film: own(m.film),
    gallery: m.gallery.map(own).filter((x): x is Media => !!x),
    scenes: m.scenes?.map((x) => own(x) ?? null),
  };
}

/** The accent colour a site wears (its theme's, its own pick, or its look's). */
const accentOf = (s: SiteSpec) => accentFor(themed(DIRECTIONS[s.direction] ?? DIRECTIONS.nocturne, s.theme), s.theme && !s.accent ? 0 : s.seed, s.accent);

const KINDS: Record<Media["kind"], string> = { shader: "Light backdrop", image: "Your photo", video: "Your video", scene: "Your 3D scene" };

/** A prompt for one scene's clip, for Open Higgsfield AI or any image-to-video model. */
function videoPrompt(s: SiteSpec, i: number): string {
  const sh = s.shoot;
  if (!sh) return `A slow, cinematic shot for ${s.brand.name}: ${s.look.video || s.look.photo}. Locked-off camera, slow motion, no text, no logos.`;
  const move = i < 2 ? `Then ${sh.moves[i]}.` : "The subject barely moves: a slow, gentle drift and a soft shift of light.";
  return `${sh.stills[i]}. ${move} Slow motion, locked-off camera, 5 to 8 seconds, 16:9 (make a 9:16 one too for phones), no sound. ${sh.look}.`;
}

/** A prompt for Claude chat: one HTML page with the whole film as a 3D scene that plays with the scroll. */
function scenePrompt(s: SiteSpec): string {
  const sh = s.shoot;
  const t = s.theme;
  const story = sh ? `At progress 0: ${sh.stills[0]}. From 0 to 0.5: ${sh.moves[0]}, arriving at: ${sh.stills[1]}. From 0.5 to 1: ${sh.moves[1]}, arriving at: ${sh.stills[2]}.` : `A slow 3D scene for ${s.brand.name} (${s.look.photo}) that changes in three steps as progress runs from 0 to 1.`;
  return [
    `Make me one self-contained HTML file: a realistic 3D scene with three.js (load it from https://unpkg.com/three@0.170.0 with an import map; no other files) that fills the whole window. It is the moving background behind a website's headline for ${s.brand.name}, so draw no text, buttons or UI, keep the upper-left third calm for the words, and keep it light enough to run at 60 fps on a laptop.`,
    t ? `Colours: background ${t.bg}, highlights ${t.accent}, soft studio light, gentle shadows. The page around it is ${t.bg} with ${t.ink} text.` : "",
    `The page tells the scene how far the visitor has scrolled with window "message" events: { type: "scroll", progress, page }, where progress runs 0 to 1 through the opening film and page 0 to 1 through the whole page. Drive the animation from progress, easing toward it every frame so it stays smooth, and render a still first frame before any message arrives. ${story}`,
    "Respect prefers-reduced-motion (hold the progress-0 frame), resize with the window, use devicePixelRatio up to 2, and give me only the HTML file.",
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** What the building screen calls the site: the business's own name when the idea gives one, else
 * the start of the idea, cut short (never the whole idea as a headline). */
function workingTitle(line: string): { name: string; idea: string } {
  const name = extractHints(line).name;
  const first = line.split(/(?<=[.!?])\s/)[0].replace(/\s+/g, " ").trim();
  const idea = first.length > 120 ? first.slice(0, 117).replace(/\s+\S*$/, "") + "…" : first;
  return { name, idea };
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
/** Width over height of a photo or video file, so the layout can fit its frame to it. */
async function aspectOf(file: File): Promise<number | undefined> {
  const url = URL.createObjectURL(file);
  try {
    if (file.type.startsWith("image/")) {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img.naturalWidth / img.naturalHeight || undefined;
    }
    const v = document.createElement("video");
    v.muted = true;
    v.preload = "metadata";
    v.src = url;
    await new Promise((ok, no) => {
      v.onloadedmetadata = ok;
      v.onerror = no;
      setTimeout(no, 8000);
    });
    return v.videoWidth / v.videoHeight || undefined;
  } catch {
    return undefined;
  } finally {
    URL.revokeObjectURL(url);
  }
}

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
  const [steps, setSteps] = useState(STEPS);
  // A free AI job (lib/cloud-ai.ts, or lib/local-ai.ts on the person's own computer): what it is
  // doing, and how far it is. `local` puts the setup guide link on its errors.
  const [job, setJob] = useState<{ text: string; done: number; total: number; error?: boolean; local?: boolean } | null>(null);
  const jobCtl = useRef<AbortController | null>(null);
  // The name as it was when the person started typing a new one (see renamed()).
  const nameAt = useRef("");
  const [spec, setSpec] = useState<SiteSpec | null>(null);
  const [device, setDevice] = useState<"desktop" | "phone">("desktop");
  const [editing, setEditing] = useState(false);
  const [details, setDetails] = useState(false);
  const [mediaPanel, setMediaPanel] = useState(false);
  const [seoOpen, setSeoOpen] = useState(false);
  const [busy, setBusy] = useState("");
  const [origin, setOrigin] = useState("");
  const [note, setNote] = useState("");
  // The first build's building screen stays over the editor until the site's first frame has
  // painted, so the person sees one wait, not a building screen and then an empty editor.
  const [cover, setCover] = useState<"" | "on" | "out">("");
  const coverSince = useRef(0);
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(""), 6000);
    return () => clearTimeout(t);
  }, [note]);

  useEffect(() => {
    setOrigin(location.origin);
    // A build prompt from the home page arrives as ?film= (and ?turn=): our own builder makes its site.
    const film = new URLSearchParams(location.search).get("film");
    if (film && film.trim().length >= 3) {
      const turn = Number(new URLSearchParams(location.search).get("turn")) || 0;
      // ?ai=1 is "Build with free AI" (older links said ?local=1; that runs in the cloud now too).
      const p = new URLSearchParams(location.search);
      const ai = p.get("ai") === "1" || p.get("local") === "1";
      history.replaceState(null, "", "/create");
      setLine(film);
      makeFilm(film, turn, undefined, ai);
      return;
    }
    // A line typed on the home page arrives as ?q=
    const q = new URLSearchParams(location.search).get("q");
    if (q && q.trim().length >= 3) {
      history.replaceState(null, "", "/create");
      setLine(q);
      makeFilm(q);
      return;
    }
    try {
      const saved = localStorage.getItem(KEY);
      if (saved) {
        const s = JSON.parse(saved) as SiteSpec;
        if (s && s.v === 2) {
          // Sites saved before the scroll film was the only opening keep their words and open on it;
          // sites saved before media became the person's own keep only what they added.
          if (!isLayout(s.layout)) Object.assign(s, { layout: "film", sections: undefined });
          s.media = ownMedia(s.media);
          delete (s as { footage?: boolean }).footage;
          delete (s as { clips?: string[] }).clips;
          // Sites saved before the SEO tool get its pass once.
          if (!s.seo) Object.assign(s, seoPass(s).spec);
          // Sites saved before the 3D explorer get its words, so they can be edited in place.
          if (!s.explore && (s.studio || s.model)) s.explore = exploreOf(s);
          setSpec(s);
          setLine(s.query);
          setPhase("ready");
        }
      } else location.replace("/");
    } catch {
      location.replace("/");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Our own builder: the build prompt's plan for an idea (lib/film-site.ts) as an editable site,
   * opening on the scroll film with the prompt's words, fonts and colours. A rewrite keeps the
   * person's own media. */
  const makeFilm = useCallback(async (text: string, turn = 0, keep?: SiteSpec["media"], ai = false, ownLayout?: LayoutId) => {
    const q = text.trim();
    if (q.length < 3) return;
    // A new take on a site already open is made in place: the editor stays, and the new site fades
    // in over the old one once it has painted. Only the first build shows the building screen.
    const inPlace = !!keep && !ai && !!specRef.current;
    if (!inPlace) {
      setPhase("working");
      setStep(0);
      setSteps(ai ? AI_STEPS : STEPS);
      setEditing(false);
    }
    scrollY.current = 0;
    const made = filmSite(q, turn);
    // A rewrite keeps the person's own media and 3D model.
    let next = keep ? { ...made, media: keep, model: specRef.current?.model } : made;
    // The layout suits the person's own media too; one they picked themselves stays.
    if (keep) next = ownLayout ? { ...next, layout: ownLayout, layoutOwn: true } : { ...next, layout: pickLayout(next) };
    if (ai) {
      // Our rules draft first, then Gemini on our server rewrites every word.
      setStep(1);
      await new Promise((r) => setTimeout(r, 400));
      setStep(2);
      try {
        next = await cloudCopy(next);
      } catch (e) {
        setJob({ text: `The words stayed our own draft: ${(e as Error).message}`, done: 0, total: 0, error: true });
      }
      setStep(3);
    } else if (!inPlace) {
      coverSince.current = performance.now();
      setCover("on");
    }
    // The SEO pass checks every section and fixes what rules can before the site is shown.
    next = seoPass(next).spec;
    if (ai || inPlace) setStep(99);
    setSpec(next);
    save(next);
    setPhase("ready");
    if (inPlace) setNote("A new take on your idea. Your own media stayed.");
    if (ai) setTimeout(() => filmWithAI(), 50);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** A piece of the film arrives: kept in this browser, then shown in its scene. */
  const putAI = async (i: number, kind: "image" | "video", file: Blob) => {
    const src = await keepFile(file);
    cache.current.set(src, file);
    putMedia(`scene.${i}`, { kind, src, alt: specRef.current?.brand.name ?? "" });
  };

  /** The film's stills and clips, made by free AI through our server (lib/cloud-ai.ts). Each
   * still shows as soon as it is painted; each clip then takes its scene's place. */
  const filmWithAI = async () => {
    if (jobCtl.current) return;
    const s0 = specRef.current;
    if (!s0) return;
    const ctl = new AbortController();
    jobCtl.current = ctl;
    setJob({ text: "Starting the free AI", done: 0, total: 5 });
    try {
      await makeCloudMedia(s0, { signal: ctl.signal, onStep: (text, done, total) => setJob({ text, done, total }), onMedia: putAI });
      setJob(null);
      setNote("Your film is ready");
    } catch (e) {
      if ((e as Error).name === "AbortError") setJob(null);
      else setJob({ text: (e as Error).message, done: 0, total: 0, error: true });
    } finally {
      jobCtl.current = null;
    }
  };

  /** Gemini on our server rewrites the words of the site as it is now (the media stays). */
  const rewriteWithAI = async () => {
    const s0 = specRef.current;
    if (!s0 || jobCtl.current) return;
    const ctl = new AbortController();
    jobCtl.current = ctl;
    setJob({ text: "Gemini is writing every word", done: 0, total: 1 });
    try {
      const next = seoPass(await cloudCopy(s0, ctl.signal)).spec;
      update({ ...next, media: specRef.current?.media ?? next.media });
      setJob(null);
      setNote("New words from Gemini");
    } catch (e) {
      if ((e as Error).name === "AbortError") setJob(null);
      else setJob({ text: (e as Error).message, done: 0, total: 0, error: true });
    } finally {
      jobCtl.current = null;
    }
  };

  /** The film's stills and clips, made by ComfyUI on the person's computer (or a Kaggle link). */
  const filmLocally = async () => {
    if (jobCtl.current) return;
    const ctl = new AbortController();
    jobCtl.current = ctl;
    setJob({ text: "Finding ComfyUI on your computer", done: 0, total: 5, local: true });
    try {
      const settings = loadSettings();
      const cs = await comfyStatus(settings);
      if (!cs.ok || !cs.still) throw new Error(cs.error ?? "ComfyUI is running but has no image model yet.");
      const s0 = specRef.current;
      if (!s0) return;
      await makeMedia(settings, cs, s0, {
        signal: ctl.signal,
        onStep: (text, done, total) => setJob({ text, done, total, local: true }),
        onMedia: putAI,
      });
      setJob(cs.clip ? null : { text: "Stills are in. ComfyUI has no video model yet, so the scenes stay still (see the setup guide).", done: 3, total: 3, error: true, local: true });
      if (cs.clip) setNote("Your film is ready");
    } catch (e) {
      if ((e as Error).name === "AbortError") setJob(null);
      else setJob({ text: (e as Error).message, done: 0, total: 0, error: true, local: true });
    } finally {
      jobCtl.current = null;
    }
  };

  /** The local model rewrites the words of the site as it is now (the media stays). */
  const rewriteLocally = async () => {
    const s0 = specRef.current;
    if (!s0 || jobCtl.current) return;
    setJob({ text: "Writing every word on your computer", done: 0, total: 1, local: true });
    try {
      const settings = loadSettings();
      const st = await llmStatus(settings);
      if (!st.ok) throw new Error(st.error);
      const next = seoPass(await writeCopy(settings, st, s0)).spec;
      update({ ...next, media: specRef.current?.media ?? next.media });
      setJob(null);
      setNote("New words from your computer");
    } catch (e) {
      setJob({ text: (e as Error).message, done: 0, total: 0, error: true, local: true });
    }
  };

  const update = (s: SiteSpec) => {
    // Read at once by the next change (AI stills and clips can land back to back, before a render).
    specRef.current = s;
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
  useEffect(() => {
    if (cover !== "on") return;
    const t = setInterval(() => setStep((s) => Math.min(STEPS.length - 1, s + 1)), 700);
    return () => clearInterval(t);
  }, [cover]);
  useEffect(() => {
    if (cover !== "on" || !liveId) return;
    // Long enough for the steps to read as work, then every step done and the site shows.
    const wait = Math.max(0, coverSince.current + 1300 - performance.now());
    const a = setTimeout(() => setStep(99), wait);
    const b = setTimeout(() => setCover("out"), wait + 320);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [cover, liveId]);
  useEffect(() => {
    if (cover !== "out") return;
    const t = setTimeout(() => setCover(""), 520);
    return () => clearTimeout(t);
  }, [cover]);
  const liveRef = useRef(0);
  const lookOf = useRef(new Map<number, string>());
  const bufId = useRef(0);
  const frames = useRef(new Map<number, HTMLIFrameElement>());
  const liveWin = () => frames.current.get(liveRef.current)?.contentWindow ?? null;
  useEffect(() => {
    if (!frameHtml) return;
    const id = ++bufId.current;
    lookOf.current.set(id, specRef.current?.direction ?? "");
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
        win.postMessage({ type: "engine-scroll", y: scrollY.current, instant: !first && !(newLook && scrollY.current < 40) }, "*");
        if (editingRef.current) win.postMessage({ type: "engine-edit", on: true }, "*");
        if (specRef.current) sendFiles(win, specRef.current);
        // In case the page never says it has painted (it waits for fonts and its 3D subject, a few
        // seconds at most).
        setTimeout(() => promote.current(id), 5000);
      }
      if (m.type === "engine-painted") promote.current(id);
      if (id !== liveRef.current) return;
      if (m.type === "engine-at") scrollY.current = m.y ?? 0;
      if (m.type === "engine-text" && m.key && typeof m.value === "string" && specRef.current) {
        silent.current = true;
        update(setPath(specRef.current, m.key, m.value));
      }
      if (m.type === "engine-photo" && m.slot) pick(m.slot);
      // The person's own model is in the 3D explorer: its numbered parts take the model's own
      // names, once per model (after that the words are the person's).
      const names = (e.data as { names?: unknown }).names;
      if (m.type === "engine-model-parts" && Array.isArray(names) && specRef.current?.model) {
        const s = specRef.current;
        const x = exploreOf(s);
        if (x.from === s.model!.src) return;
        const LINES = ["Turn it round to see this part from every side.", "Open it up to see how this part fits with the rest.", "Look closer: every detail here is part of the design."];
        const spots = names.slice(0, 3).map((n, i) => ({ title: typeof n === "string" && n ? n : `Part ${i + 1}`, body: LINES[i] }));
        update({ ...s, explore: { ...x, spots, from: s.model!.src } });
        setNote("The 3D explorer's numbered parts are named after your model. Click their words on the page to rename them.");
      }
    };
    addEventListener("message", on);
    return () => removeEventListener("message", on);
  }, []);

  useEffect(() => {
    liveWin()?.postMessage({ type: "engine-edit", on: editing }, "*");
  }, [editing]);

  /** Opens the file picker for a slot ("scene.1", "film", ...), for one kind of file or any. */
  const pick = (slot: string, accept = "video/*,image/*,.html,.htm") => {
    photoSlot.current = slot;
    if (fileInput.current) {
      fileInput.current.accept = accept;
      fileInput.current.click();
    }
  };

  /** Puts media in a slot and forgets the files nothing uses any more. */
  const putMedia = (slot: string, m: Media | null) => {
    const s = specRef.current;
    if (!s) return;
    const media = { ...s.media, gallery: [...s.media.gallery], scenes: [...(s.media.scenes ?? [null, null, null])] };
    const backdrop: Media = { kind: "shader", preset: DIRECTIONS[s.direction].backdrop };
    let next: SiteSpec = { ...s, media };
    if (slot === "hero" || slot === "scene.0") {
      media.hero = m ?? backdrop;
      // A new first shot re-fits the layout to its shape (a tall clip gets a tall frame), unless
      // the person picked the layout themselves.
      if (!s.layoutOwn) {
        const layout = pickLayout(next);
        if (layout !== (s.layout ?? "film")) {
          next = { ...next, layout };
          setNote(`Layout: ${LAYOUTS[layout].name}, to fit ${shapeWords(shapeOf(media.hero))}`);
        }
      }
    } else if (slot.startsWith("scene.")) media.scenes[Number(slot.split(".")[1])] = m;
    else if (slot === "film") media.film = m ?? undefined;
    else if (slot === "feature") media.feature = m ?? undefined;
    else if (slot.startsWith("gallery.")) media.gallery[Number(slot.split(".")[1])] = m ?? backdrop;
    update(next);
    keepOnly(srcsOf(media, s.model));
  };

  /** A file from the person's device: a photo (made small and kept in the site), a video or a 3D
   * scene's HTML page (kept in this browser until the download). */
  const putFile = async (file: File) => {
    const s = specRef.current;
    if (!s) return;
    const slot = photoSlot.current;
    const alt = altFor(s, slot);
    if (slot === "kaggle") return importFilm(file);
    try {
      if (slot === "model") return putModel(file);
      if (file.type.startsWith("image/")) return putMedia(slot, { kind: "image", src: await shrink(file), alt, aspect: await aspectOf(file) });
      if (file.type.startsWith("video/")) {
        if (file.size > 200 * 1024 * 1024) return setNote("That video is over 200 MB. Export it shorter or smaller (8 seconds of 1080p is plenty) and add it again.");
        setNote("Adding your video");
        const src = await keepFile(file);
        cache.current.set(src, file);
        const aspect = await aspectOf(file);
        setNote("");
        return putMedia(slot, { kind: "video", src, alt, aspect });
      }
      if (/\.html?$/i.test(file.name) || file.type === "text/html") {
        const html = await file.text();
        if (!/<(canvas|script|html|body|svg)/i.test(html)) return setNote("That file has no page in it. Add the HTML file Claude made for the 3D scene.");
        const src = await keepFile(html);
        cache.current.set(src, html);
        return putMedia(slot, { kind: "scene", src, alt: `${alt} in 3D` });
      }
      setNote("Add a video (MP4 or WebM), a photo, or a 3D scene's HTML file.");
    } catch {
      setNote("This browser could not keep that file. Try a smaller one, or another browser.");
    }
  };

  /** The zip the Kaggle notebook made from a copied film job: its stills and clips go into their
   * scenes in one change (a clip over its own scene's still). */
  const importFilm = async (file: File) => {
    const s = specRef.current;
    if (!s) return;
    try {
      setNote("Adding the film from Kaggle");
      const { default: JSZip } = await import("jszip");
      const zip = await JSZip.loadAsync(file);
      const text = await zip.file("manifest.json")?.async("string");
      if (!text) throw new Error("This zip has no film from the notebook in it.");
      const manifest = readManifest(text);
      const media = { ...s.media, gallery: [...s.media.gallery], scenes: [...(s.media.scenes ?? [null, null, null])] };
      let n = 0;
      for (const m of manifest.media) {
        const entry = zip.file(m.file);
        if (!entry) continue;
        const blob = new Blob([await entry.async("arraybuffer")], { type: m.kind === "video" ? "video/webm" : "image/png" });
        const src = await keepFile(blob);
        cache.current.set(src, blob);
        const item: Media = { kind: m.kind, src, alt: s.brand.name };
        if (m.scene === 0) media.hero = item;
        else media.scenes[m.scene] = item;
        n++;
      }
      if (!n) throw new Error("This zip has no stills or clips in it.");
      update({ ...s, media });
      keepOnly(srcsOf(media));
      setNote(manifest.seed !== undefined && manifest.seed !== s.seed ? "Film added (it was made for another version of this site)" : "Your film from Kaggle is in");
    } catch (e) {
      setNote((e as Error).message || "That zip could not be read.");
    }
  };

  /** The person's own 3D model (.glb): it stands in for our built subject in the opening's 3D film
   * and the 3D explorer, kept in this browser until the download. */
  const putModel = async (file: File) => {
    const s = specRef.current;
    if (!s) return;
    if (!/\.glb$/i.test(file.name)) return setNote("Add a 3D model as one .glb file (in Blender: File, Export, glTF 2.0, format glTF Binary).");
    if (file.size > 60 * 1024 * 1024) return setNote("That model is over 60 MB, too heavy for a web page. Export it smaller (fewer polygons, 1K or 2K textures) and add it again.");
    const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
    if (String.fromCharCode(...head) !== "glTF") return setNote("That file is not a glTF Binary model. Export it again as .glb.");
    setNote("Adding your 3D model");
    const src = await keepFile(file);
    cache.current.set(src, file);
    const name = file.name.replace(/\.glb$/i, "").replace(/[_-]+/g, " ").trim().slice(0, 60);
    const next: SiteSpec = { ...s, model: { src, name }, studioOff: s.media.hero.kind === "shader" ? false : s.studioOff };
    update(next);
    keepOnly(srcsOf(next.media, next.model));
    setNote(`${s.media.hero.kind === "shader" ? "The opening and the 3D explorer" : "The 3D explorer"} now show your 3D model`);
  };
  const dropModel = () => {
    const s = specRef.current;
    if (!s) return;
    const next = { ...s, model: undefined };
    update(next);
    keepOnly(srcsOf(next.media));
  };
  /** One colourway swatch of the 3D explorer, changed. */
  const setColor = (i: number, color: string) => {
    const s = specRef.current;
    if (!s) return;
    const x = exploreOf(s);
    const colors = [...(x.colors?.length ? x.colors : colorways(accentOf(s)))];
    colors[i] = color;
    update({ ...s, explore: { ...x, colors } });
  };
  /** The 3D explorer section on or off. */
  const toggleExplore = () => {
    const s = specRef.current;
    if (!s) return;
    const list = sectionsOf(s);
    const sections: SectionId[] = list.includes("explore") ? list.filter((x) => x !== "explore") : [...list.slice(0, 2), "explore", ...list.slice(2)];
    update({ ...s, sections });
  };

  // The person's own files, read once from this browser and handed to each new preview frame.
  const cache = useRef(new Map<string, Blob | string>());
  const sendFiles = async (win: Window, s: SiteSpec) => {
    const files: Record<string, Blob | string> = {};
    for (const src of srcsOf(s.media, s.model).filter(isLocal)) {
      const f = cache.current.get(src) ?? (await readFile(src));
      if (f === undefined) continue;
      cache.current.set(src, f);
      files[src.slice(6)] = f;
    }
    if (Object.keys(files).length) win.postMessage({ type: "engine-files", files }, "*");
  };

  /** Picks a layout; the person's own pick stays whatever they add later. */
  const setLayout = (layout: LayoutId) => {
    const s = specRef.current;
    if (!s) return;
    update({ ...s, layout, layoutOwn: true });
  };
  /** The next layout that suits the site's subject and media (any layout once those run out). */
  const nextLayout = () => {
    const s = specRef.current;
    if (!s) return;
    const fits = fitsFor(s);
    const ring = [...fits, ...LAYOUT_IDS.filter((id) => !fits.includes(id))];
    const at = ring.indexOf(s.layout ?? "film");
    const layout = ring[(at + 1) % ring.length];
    setLayout(layout);
    setNote(`Layout: ${LAYOUTS[layout].name}${fits.includes(layout) ? "" : ` (not the closest fit for ${shapeWords(shapeOf(s.media.hero))})`}`);
  };

  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setNote(`${what} copied`);
    } catch {
      setNote("Your browser blocked copying. Select the prompt in the panel instead.");
    }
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

  // Before this browser's site is read (or while it goes back to the home page when there is none):
  // a quiet dark screen, never the building screen of a site nobody is building.
  if (phase === "idle" || (phase === "ready" && !spec)) {
    return (
      <div className="mk mk-idle mk-wait" aria-busy="true">
        <span className="mk-spin" aria-hidden="true" />
      </div>
    );
  }

  const working = (extra = "") => {
    const title = workingTitle(line);
    return (
      <div className={`mk mk-idle${extra}`}>
        <Stage />
        <div className="mk-veil" />
        <header className="mk-top">
          <Link href="/" className="mk-logo">
            <span className="mk-mark">S</span>Site Builder
          </Link>
        </header>
        <main className="mk-hero mk-working" aria-live="polite">
          <h1>
            Building <em>{title.name || "your site"}</em>
          </h1>
          {title.idea && <p className="mk-idea">{title.idea}</p>}
          <ol className="mk-steps">
            {steps.map((s, i) => (
              <li key={s} className={i < step ? "done" : i === step ? "now" : ""}>
                <i />
                {s}
              </li>
            ))}
          </ol>
        </main>
      </div>
    );
  };

  if (phase !== "ready" || !spec) return working();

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
        <button className="mk-logo" onClick={() => { save(null); location.assign("/"); }} title="Start a new site from a new prompt">
          <span className="mk-mark">S</span>
          <span className="mk-hide-sm">New site</span>
        </button>
        <div className="mk-tools">
          <button onClick={() => makeFilm(spec.query, spec.seed + 1, spec.media, false, spec.layoutOwn ? spec.layout : undefined)} title="Another take on the same prompt: other words, fonts, colours and layout. Your own media stays.">
            Rewrite
          </button>
          <button onClick={() => nextLayout()} title="Another layout that suits your subject and your media">
            Next layout
          </button>
          <span className="mk-sep" />
          <button className={device === "phone" ? "on" : ""} onClick={() => setDevice(device === "phone" ? "desktop" : "phone")}>
            {device === "phone" ? "Desktop" : "Phone"}
          </button>
          <button className={editing ? "on" : ""} onClick={() => setEditing(!editing)} aria-pressed={editing}>
            {editing ? "Done editing" : "Edit text"}
          </button>
          <button className={mediaPanel ? "on" : ""} onClick={() => { setMediaPanel(!mediaPanel); setDetails(false); setSeoOpen(false); }} title="Your own video, photo or 3D scene for each scene, and the prompts to make them">
            Your media
          </button>
          <button className={details ? "on" : ""} onClick={() => { setDetails(!details); setMediaPanel(false); setSeoOpen(false); }} title="Sections, scenes, words, contact details and colour">
            Sections &amp; words
          </button>
          <button className={seoOpen ? "on" : ""} onClick={() => { setSeoOpen(!seoOpen); setDetails(false); setMediaPanel(false); }} title="How search engines see every section, what was fixed for you, and the title and description in search results">
            SEO
          </button>
          <button className="mk-primary" onClick={download} disabled={!!busy}>
            {busy || "Download"}
          </button>
        </div>
      </header>
      {job && (
        <div className={`mk-job${job.error ? " err" : ""}`} role="status">
          <span>{job.text}</span>
          {!job.error && job.total > 0 && (
            <i aria-hidden="true">
              <b style={{ width: `${Math.max(4, (job.done / job.total) * 100)}%` }} />
            </i>
          )}
          {job.error ? (
            <>
              {job.local && <a href="/local" target="_blank" rel="noopener">Setup guide</a>}
              <button onClick={() => setJob(null)}>Close</button>
            </>
          ) : (
            <button onClick={() => jobCtl.current?.abort()}>Stop</button>
          )}
        </div>
      )}
      {note && (
        <p className="mk-flash" role="status">
          {note}
        </p>
      )}
      <div className="mk-body">
        <div className={`mk-frame ${device}`}>
          <div className="mk-screen">
            {!liveId && (
              <p className="mk-loading" aria-live="polite">
                <span className="mk-spin" aria-hidden="true" />
                Opening your site
              </p>
            )}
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
          <input ref={fileInput} type="file" accept="video/*,image/*,.html,.htm,.glb,.zip" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) putFile(f); e.target.value = ""; }} />
          {editing && !note && <p className="mk-hint">Click any words to type over them. Click a scene&apos;s background to add your own video, photo or 3D scene.</p>}
        </div>
        {mediaPanel && (
          <aside className="mk-edit" aria-label="Your media">
            <div className="mk-group mk-media">
              <span className="mk-label">Free AI</span>
              <p className="mk-note">Nothing to install. Free AI paints a photo for each scene and films the moves between them (about 5 minutes), or Gemini rewrites every word. There is a free daily allowance.</p>
              <div className="mk-row">
                <button onClick={filmWithAI} disabled={!!jobCtl.current || !spec.shoot}>Make the film</button>
                <button onClick={rewriteWithAI} disabled={!!jobCtl.current}>Rewrite the words</button>
              </div>
              <details className="mk-more">
                <summary>Or use AI on your own computer</summary>
                <p className="mk-note">Private, no daily limit. Needs Ollama and ComfyUI running, or the free Kaggle notebook (<a href="/local" target="_blank" rel="noopener">setup guide</a>).</p>
                <div className="mk-row">
                  <button onClick={filmLocally} disabled={!!jobCtl.current || !spec.shoot}>Make the film on my computer</button>
                  <button onClick={rewriteLocally} disabled={!!jobCtl.current}>Rewrite on my computer</button>
                </div>
              </details>
            </div>
            <div className="mk-group mk-media">
              <span className="mk-label">On Kaggle&apos;s free graphics cards</span>
              <p className="mk-note">No graphics card, or an old one? Copy this film job into our Kaggle notebook: it paints the three stills and films the moves on two free cards, then gives you a zip to add here (<a href="/local#kaggle" target="_blank" rel="noopener">how</a>).</p>
              <div className="mk-row">
                <button onClick={() => { const job = filmJob(spec, loadSettings().quality === "best" ? "best" : "fast"); if (job) copy(JSON.stringify(job), "Film job"); }} disabled={!spec.shoot}>Copy film job for Kaggle</button>
                <button onClick={() => pick("kaggle", ".zip,application/zip")}>Add the film from Kaggle</button>
              </div>
            </div>
            <div className="mk-group mk-media mk-3d">
              <span className="mk-label">
                Your subject in 3D <em>{spec.model ? `Your model: ${spec.model.name}` : spec.studio ? "Built for you" : "Add a model"}</em>
              </span>
              <p className="mk-note">
                Visitors drag it round in the opening (a tap spins it), and the 3D explorer section lets them turn it, zoom in, take it apart and read what each numbered part does. Your own 3D model (.glb) takes its place everywhere: export one from Blender (free) or any 3D app.
              </p>
              <div className="mk-row">
                <button onClick={() => pick("model", ".glb,model/gltf-binary")}>{spec.model ? "Change 3D model" : "Add 3D model (.glb)"}</button>
                {spec.model && <button onClick={dropModel}>Remove model</button>}
                {(spec.studio || spec.model) && (
                  <button aria-pressed={!spec.studioOff} onClick={() => update({ ...spec, studioOff: !spec.studioOff })} title="The 3D subject in the opening, until you add a film of your own for scene 1">
                    {spec.studioOff ? "3D opening: off" : "3D opening: on"}
                  </button>
                )}
                {(spec.studio || spec.model) && (
                  <button aria-pressed={sectionsOf(spec).includes("explore")} onClick={toggleExplore}>
                    {sectionsOf(spec).includes("explore") ? "3D explorer: on" : "3D explorer: off"}
                  </button>
                )}
              </div>
              {(spec.studio || spec.model) && sectionsOf(spec).includes("explore") && !spec.model && (
                <div className="mk-row mk-swatches" role="group" aria-label="Colourways in the 3D explorer">
                  <span className="mk-note">Colourways</span>
                  {(exploreOf(spec).colors?.length ? exploreOf(spec).colors! : colorways(accentOf(spec))).map((c, i) => (
                    <label key={i} className="mk-swatch" style={{ background: c }} title={i ? `Colourway ${i + 1}` : "Your site's own colour"}>
                      <input type="color" value={c} onChange={(e) => setColor(i, e.target.value)} aria-label={i ? `Colourway ${i + 1}` : "Your site's own colour"} />
                    </label>
                  ))}
                </div>
              )}
              {spec.media.hero.kind !== "shader" && <p className="mk-note">Scene 1 has a film or photo, so the opening shows that; the 3D explorer still shows the 3D subject. Remove it to open on the 3D subject.</p>}
            </div>
            <p className="mk-note">
              Every shot can be your own. Copy a scene&apos;s video prompt into Open Higgsfield AI (open source, on GitHub) or any image-to-video tool, or copy the 3D prompt into Claude chat, which gives you one HTML file. Then add what you made here.
            </p>
            {scenesOf(spec).map((sc, i) => {
              const slot = `scene.${i}`;
              const m = i ? spec.media.scenes?.[i] : spec.media.hero;
              const own = m && m.kind !== "shader" ? m : null;
              return (
                <div key={i} className="mk-group mk-media">
                  <span className="mk-label">
                    Scene {i + 1}: {sc.name} <em>{own ? KINDS[own.kind] : i && spec.media.hero.kind !== "shader" ? "Holds the shot before" : KINDS.shader}</em>
                  </span>
                  <div className="mk-row">
                    <button onClick={() => pick(slot, "video/*")}>Add video</button>
                    <button onClick={() => pick(slot, "image/*")}>Add photo</button>
                    <button onClick={() => pick(slot, ".html,.htm,text/html")}>Add 3D scene</button>
                    {own && <button onClick={() => putMedia(slot, null)} aria-label={`Remove scene ${i + 1} media`}>Remove</button>}
                  </div>
                  <details>
                    <summary>Video prompt for this scene</summary>
                    <p className="mk-prompt">{videoPrompt(spec, i)}</p>
                    <button onClick={() => copy(videoPrompt(spec, i), `Scene ${i + 1} video prompt`)}>Copy video prompt</button>
                  </details>
                </div>
              );
            })}
            <div className="mk-group mk-media">
              <span className="mk-label">The whole film in 3D</span>
              <p className="mk-note">One 3D scene that plays all three scenes as you scroll. Make it in Claude chat, then add the HTML file to scene 1.</p>
              <div className="mk-row">
                <button onClick={() => copy(scenePrompt(spec), "3D prompt")}>Copy 3D prompt</button>
                <a className="mk-btn" href="https://claude.ai/new" target="_blank" rel="noopener">Open Claude ↗</a>
              </div>
            </div>
            {sectionsOf(spec).includes("film") && (
              <div className="mk-group mk-media">
                <span className="mk-label">
                  Scroll clip <em>{spec.media.film && spec.media.film.kind === "video" ? KINDS.video : "Hidden until you add a video"}</em>
                </span>
                <div className="mk-row">
                  <button onClick={() => pick("film", "video/*")}>Add video</button>
                  {spec.media.film && <button onClick={() => putMedia("film", null)}>Remove</button>}
                </div>
              </div>
            )}
          </aside>
        )}
        {details && (
          <aside className="mk-edit" aria-label="Edit your site">
            <div className="mk-group" role="group" aria-label="Layout">
              <span className="mk-label">Layout</span>
              <p className="mk-note">Picked to fit {shapeWords(shapeOf(spec.media.hero))}. Marked ones suit it best.</p>
              <div className="mk-row mk-pick">
                {LAYOUT_IDS.map((id) => (
                  <button key={id} aria-pressed={(spec.layout ?? "film") === id} className={(spec.layout ?? "film") === id ? "on" : ""} onClick={() => setLayout(id)} title={LAYOUTS[id].note}>
                    {LAYOUTS[id].name}
                    {fitsFor(spec).includes(id) && <em> · suits</em>}
                  </button>
                ))}
              </div>
            </div>
            <div className="mk-sections" role="group" aria-label="Sections">
              <span className="mk-label">Sections after the opening</span>
              <ol>
                {sectionsOf(spec).map((id, i, all) => {
                  const move = (to: number) => {
                    const list = [...all];
                    list.splice(i, 1);
                    if (to >= 0) list.splice(to, 0, id);
                    return { ...spec, sections: list.length ? list : all };
                  };
                  return (
                    <li key={id}>
                      <span>{SECTION_NAMES[id]}</span>
                      <button disabled={i === 0} onClick={() => update(move(i - 1))} aria-label={`Move ${SECTION_NAMES[id]} up`}>↑</button>
                      <button disabled={i === all.length - 1} onClick={() => update(move(i + 1))} aria-label={`Move ${SECTION_NAMES[id]} down`}>↓</button>
                      <button disabled={all.length < 2} onClick={() => update(move(-1))} aria-label={`Remove ${SECTION_NAMES[id]}`}>×</button>
                    </li>
                  );
                })}
              </ol>
              <select
                value=""
                aria-label="Add a section"
                onChange={(e) => {
                  const id = e.target.value as SectionId;
                  if (!id) return;
                  // A new section goes before the closing contact card, never after it.
                  const now = sectionsOf(spec);
                  const end = now.indexOf("cta");
                  const sections = end < 0 ? [...now, id] : [...now.slice(0, end), id, ...now.slice(end)];
                  update({ ...spec, sections });
                }}
              >
                <option value="">+ Add a section</option>
                {(Object.keys(SECTION_NAMES) as SectionId[])
                  .filter((id) => !sectionsOf(spec).includes(id))
                  .map((id) => (
                    <option key={id} value={id}>
                      {SECTION_NAMES[id]}
                    </option>
                  ))}
              </select>
              {sectionsOf(spec).includes("film") && spec.media.film?.kind !== "video" && <p className="mk-note">The scroll clip shows once you add its video under Your media.</p>}
            </div>
            <p className="mk-note">Put *stars* around words to set them in the accent face.</p>
            <label className="mk-field">
              <span>Name</span>
              <input
                value={spec.brand.name}
                onFocus={() => (nameAt.current = spec.brand.name)}
                onChange={(e) => update({ ...spec, brand: { ...spec.brand, name: e.target.value }, quote: { ...spec.quote, name: e.target.value } })}
                onBlur={() => {
                  const s = specRef.current;
                  if (s && nameAt.current && s.brand.name.trim() && nameAt.current !== s.brand.name) update(renamed({ ...s, brand: { ...s.brand, name: nameAt.current } }, nameAt.current, s.brand.name));
                  nameAt.current = "";
                }}
              />
            </label>
            {field("Headline", spec.hero.title, (v) => ({ ...spec, hero: { ...spec.hero, title: v } }))}
            {field("Under the headline", spec.hero.sub, (v) => ({ ...spec, hero: { ...spec.hero, sub: v } }), true)}
            {field("Main button", spec.hero.cta, (v) => ({ ...spec, hero: { ...spec.hero, cta: v }, cta: { ...spec.cta, button: v }, nav: { ...spec.nav, cta: v } }))}
            {scenesOf(spec).slice(1).map((sc, j) => {
                const i = j + 1;
                const put = (part: "name" | "title" | "sub" | "price", v: string) => {
                  const scenes = scenesOf(spec).map((x) => ({ ...x }));
                  scenes[i] = { ...scenes[i], [part]: v };
                  return { ...spec, scenes };
                };
                return (
                  <div key={i} className="mk-group">
                    {field(`Scene ${i + 1}: name`, sc.name, (v) => put("name", v))}
                    {field(`Scene ${i + 1}: headline`, sc.title, (v) => put("title", v))}
                    {field(`Scene ${i + 1}: sentence`, sc.sub, (v) => put("sub", v), true)}
                    {i === 2 && field("Price (leave empty for none)", sc.price ?? "", (v) => put("price", v))}
                  </div>
                );
              })}
            {field("Statement", spec.intro.title, (v) => ({ ...spec, intro: { ...spec.intro, title: v } }), true)}
            {field("Closing line", spec.cta.title, (v) => ({ ...spec, cta: { ...spec.cta, title: v } }))}
            {field("Email", spec.contact.email, (v) => ({ ...spec, contact: { ...spec.contact, email: v } }))}
            {field("Phone", spec.contact.phone, (v) => ({ ...spec, contact: { ...spec.contact, phone: v } }))}
            {field("Address", spec.contact.address, (v) => ({ ...spec, contact: { ...spec.contact, address: v } }))}
            {field("Hours", spec.contact.hours, (v) => ({ ...spec, contact: { ...spec.contact, hours: v } }))}
            <label className="mk-field">
              <span>Accent colour</span>
              <input type="color" value={spec.accent ?? spec.theme?.accent ?? DIRECTIONS[spec.direction].colors.accents[spec.seed % 4]} onChange={(e) => update({ ...spec, accent: e.target.value })} />
            </label>
          </aside>
        )}
        {seoOpen && <SeoPanel spec={spec} html={html} update={update} />}
      </div>
      {cover && working(cover === "out" ? " mk-cover out" : " mk-cover")}
    </div>
  );
}
