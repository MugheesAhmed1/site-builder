import { categoryById } from "@/lib/categories";
import { plain } from "./kit";
import { renderSite } from "./render";
import { LIMITS, listOf, mentions, placeholders, siteUrl, topicOf } from "./seo-head";
import type { Media, SiteSpec } from "./types";

// The SEO tool: checks every section of a generated page the way a search engine reads it, fixes
// what rules can fix in the site's own words before the person sees the site, and reports the rest
// (the few things only the person knows, like a real phone number or the site's address).
//
// It checks the rendered HTML, the same page the preview shows and the download ships, so what it
// passes is what search engines get. Checks follow Lighthouse's SEO audits (title, description,
// crawlable links, descriptive link text, image alt, canonical, robots) and SEOrd's content rules
// (github.com/Bishwas-py/seord, MIT: title and description lengths, one h1, h2 and h3 present, the
// search phrase in the title, description and headings). tests/seo.test.ts runs SEOrd itself on
// the result as a second opinion.

/** One change the automatic pass made, and the check it was for. */
export type Fix = { section: string; check: string; note: string };

export type CheckStatus = "pass" | "fixed" | "warn" | "you";

export interface Check {
  id: string;
  label: string;
  status: CheckStatus;
  /** What was found, or what to do. */
  note: string;
  weight: number;
}

export interface SectionReport {
  /** The section's id in the page ("top", "features", ...), "page" for the head, "nav", "footer". */
  id: string;
  name: string;
  score: number;
  checks: Check[];
}

export interface SeoReport {
  score: number;
  topic: string;
  sections: SectionReport[];
  /** Counts by status, for a summary line. */
  counts: Record<CheckStatus, number>;
}

/** What the person sees each part of the page called. */
export const PART_NAMES: Record<string, string> = {
  page: "Search listing",
  nav: "Menu",
  top: "Opening film",
  marquee: "Word strip",
  intro: "Statement",
  film: "Scroll clip",
  features: "Services",
  inside: "Gallery",
  process: "Steps",
  numbers: "Numbers",
  voices: "Quote",
  faq: "Questions",
  contact: "Contact",
  footer: "Footer",
};

/** Link words that tell a reader (and a search engine) nothing, from Lighthouse's link-text audit. */
const GENERIC_LINK = /^(click here|click this|go|here|information|learn more|more|more info|more information|right here|read more|see more|start|this|link|details|continue|next|submit|ok)$/i;

// ---------------------------------------------------------------------------------------------
// Reading the page

interface Part {
  id: string;
  headings: { level: number; text: string }[];
  images: { alt: string | null; src: string }[];
  videos: { label: string | null }[];
  frames: { title: string | null }[];
  links: { href: string | null; text: string; label: string | null }[];
  text: string[];
  ids: string[];
}

interface Page {
  lang: string;
  head: { title: string | null; metas: Record<string, string>; links: { rel: string; href: string }[]; jsonld: string[] };
  parts: Part[];
}

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);

const decode = (s: string) =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, "&");

function attrs(src: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of src.matchAll(/([^\s=/"'>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) out[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4] ?? "");
  return out;
}

/** A small HTML reader for the pages our renderer writes: the head, then each part of the body
 * (the menu, every section, the footer) with its headings, pictures, links and visible words. */
export function readPage(html: string): Page {
  const page: Page = { lang: "", head: { title: null, metas: {}, links: [], jsonld: [] }, parts: [] };
  const stack: { tag: string; hidden: boolean }[] = [];
  let part: Part | null = null;
  let partDepth = -1;
  let inHead = false;
  // Text being collected for an open heading, link or title.
  let heading: { level: number; text: string } | null = null;
  let link: { href: string | null; text: string; label: string | null } | null = null;
  let title: string | null = null;
  const re = /<!--[\s\S]*?-->|<(script|style)\b([^>]*)>([\s\S]*?)<\/\1\s*>|<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>|([^<]+)/g;
  const newPart = (id: string): Part => ({ id, headings: [], images: [], videos: [], frames: [], links: [], text: [], ids: [] });
  for (const m of html.matchAll(re)) {
    if (m[1]) {
      const a = attrs(m[2] ?? "");
      if (m[1].toLowerCase() === "script" && a.type === "application/ld+json") page.head.jsonld.push(m[3]);
      continue;
    }
    if (m[7] !== undefined) {
      const t = decode(m[7]);
      if (title !== null) title += t;
      if (!part) continue;
      const hidden = stack.some((x) => x.hidden);
      if (heading) heading.text += t;
      if (link) link.text += t;
      if (!hidden) part.text.push(t);
      continue;
    }
    if (m[5] === undefined) continue;
    const tag = m[5].toLowerCase();
    const closing = m[4] === "/";
    if (!closing) {
      const a = attrs(m[6] ?? "");
      if (tag === "html") page.lang = a.lang ?? "";
      if (tag === "head") inHead = true;
      if (inHead) {
        if (tag === "title") title = "";
        if (tag === "meta") {
          const key = (a.name ?? a.property ?? (a.charset !== undefined ? "charset" : "")).toLowerCase();
          if (key) page.head.metas[key] = a.content ?? a.charset ?? "";
        }
        if (tag === "link") page.head.links.push({ rel: (a.rel ?? "").toLowerCase(), href: a.href ?? "" });
      }
      // A new part starts at the menu, each top-level section and the footer.
      if (!part && (tag === "header" || tag === "section" || tag === "footer")) {
        const id = tag === "header" ? "nav" : tag === "footer" ? "footer" : a.id || (a.class ?? "").split(/\s+/)[0] || "section";
        part = newPart(id);
        page.parts.push(part);
        partDepth = stack.length;
      }
      if (part) {
        if (a.id) part.ids.push(a.id);
        if (/^h[1-6]$/.test(tag)) heading = { level: Number(tag[1]), text: "" };
        if (tag === "a") link = { href: a.href ?? null, text: "", label: a["aria-label"] ?? null };
        if (tag === "img") part.images.push({ alt: a.alt ?? null, src: a.src ?? (a["data-local"] ? "local:" + a["data-local"] : "") });
        if (tag === "video" && a["aria-hidden"] !== "true") part.videos.push({ label: a["aria-label"] ?? a.title ?? null });
        if (tag === "iframe") part.frames.push({ title: a.title ?? null });
      }
      if (!VOID.has(tag)) stack.push({ tag, hidden: a["aria-hidden"] === "true" || a.hidden !== undefined });
      continue;
    }
    // A closing tag: pop to its opener.
    let i = stack.length - 1;
    while (i >= 0 && stack[i].tag !== tag) i--;
    if (i < 0) continue;
    stack.length = i;
    if (tag === "head") inHead = false;
    if (tag === "title" && title !== null) {
      page.head.title = title.trim();
      title = null;
    }
    if (part) {
      if (/^h[1-6]$/.test(tag) && heading) {
        part.headings.push({ level: heading.level, text: heading.text.replace(/\s+/g, " ").trim() });
        heading = null;
      }
      if (tag === "a" && link) {
        part.links.push({ ...link, text: link.text.replace(/\s+/g, " ").trim() });
        link = null;
      }
      if (stack.length === partDepth) {
        part = null;
        partDepth = -1;
      }
    }
  }
  return page;
}

// ---------------------------------------------------------------------------------------------
// Checking it

const words = (t: string) => t.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? [];
const fileLike = (alt: string) => /\.(jpe?g|png|webp|gif|avif|mp4|webm|mov)$/i.test(alt) || /^(img|image|photo|picture|video|dsc|screenshot)[\s_-]*\d*$/i.test(alt);
const EMAIL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

/** Parts that say what they are without a heading of their own. */
const NO_HEADING = new Set(["nav", "marquee", "voices", "footer"]);

/** A check as found, before the pass's fixes are marked. */
type Found = { id: string; label: string; weight: number; ok: boolean; note: string; you?: boolean };

function grade(checks: Check[]): number {
  const total = checks.reduce((n, c) => n + c.weight, 0);
  if (!total) return 100;
  const got = checks.reduce((n, c) => n + (c.status === "pass" || c.status === "fixed" ? c.weight : c.status === "you" ? c.weight * 0.5 : 0), 0);
  return Math.round((got / total) * 100);
}

/** Checks a rendered page part by part. `fixes` marks the checks the automatic pass fixed. */
export function auditHtml(html: string, spec: SiteSpec, fixes: Fix[] = []): SeoReport {
  const page = readPage(html);
  const topic = topicOf(spec);
  const fixed = new Set((fixes ?? []).map((f) => `${f.section}:${f.check}`));
  const sections: SectionReport[] = [];
  const add = (_part: string, c: Found) => c;

  // The head: what a search result and a link preview show.
  const h = page.head;
  const allHeadings = page.parts.flatMap((p) => p.headings.map((x) => ({ ...x, part: p.id })));
  const visible = page.parts.filter((p) => p.id !== "footer").flatMap((p) => p.text).join(" ");
  const wordCount = words(visible).length;
  const title = h.title ?? "";
  const desc = h.metas.description ?? "";
  const url = siteUrl(spec);
  const canonical = h.links.find((l) => l.rel === "canonical")?.href ?? "";
  let schemaOk = h.jsonld.length > 0;
  let schemaTypes: string[] = [];
  try {
    schemaTypes = h.jsonld.flatMap((j) => {
      const d = JSON.parse(j);
      return (d["@graph"] ?? [d]).map((x: { "@type"?: string }) => x["@type"] ?? "");
    });
    schemaOk = schemaOk && schemaTypes.every(Boolean);
  } catch {
    schemaOk = false;
  }
  const ids = page.parts.flatMap((p) => p.ids);
  const dupIds = [...new Set(ids.filter((x, i) => ids.indexOf(x) !== i))];
  const h1s = allHeadings.filter((x) => x.level === 1);
  let jump = "";
  allHeadings.reduce((prev, x) => {
    if (!jump && x.level > prev + 1) jump = `h${prev} is followed by h${x.level} ("${x.text.slice(0, 40)}")`;
    return x.level;
  }, 1);
  const ph = placeholders(spec);
  const missing = (Object.keys(ph) as (keyof typeof ph)[]).filter((k) => ph[k] && (k !== "phone" || spec.contact.phone) && (k !== "address" || spec.contact.address) && (k !== "hours" || spec.contact.hours));
  const headChecks = [
    add("page", { id: "title", label: "Page title", weight: 3, ok: title.length >= LIMITS.title[0] && title.length <= LIMITS.title[1], note: title ? `"${title}" (${title.length} characters; ${LIMITS.title[0]} to ${LIMITS.title[1]} show in full)` : "No title" }),
    add("page", { id: "title-topic", label: "Search phrase in the title", weight: 2, ok: !topic || mentions(title, topic), note: topic ? `"${topic}"` : "No search phrase" }),
    add("page", { id: "description", label: "Description", weight: 3, ok: desc.length >= 70 && desc.length <= LIMITS.description[1], note: desc ? `${desc.length} characters (70 to ${LIMITS.description[1]} show in full)` : "No description" }),
    add("page", { id: "description-topic", label: "Search phrase in the description", weight: 2, ok: !topic || mentions(desc, topic), note: topic ? `"${topic}"` : "No search phrase" }),
    add("page", { id: "crawlable", label: "Search engines may list it", weight: 3, ok: !/noindex/i.test(h.metas.robots ?? ""), note: h.metas.robots ? `robots: ${h.metas.robots}` : "No robots rule (allowed)" }),
    add("page", { id: "lang", label: "Language set", weight: 1, ok: !!page.lang, note: page.lang ? `lang="${page.lang}"` : "No lang on <html>" }),
    add("page", { id: "viewport", label: "Fits phones", weight: 2, ok: /width=device-width/.test(h.metas.viewport ?? ""), note: "viewport meta" }),
    add("page", { id: "h1", label: "One main headline (h1)", weight: 3, ok: h1s.length === 1, note: h1s.length === 1 ? `"${h1s[0].text}"` : `${h1s.length} h1 headings` }),
    add("page", { id: "heading-order", label: "Headings in order", weight: 1, ok: !jump, note: jump || "No skipped levels" }),
    add("page", { id: "schema", label: "Business data (schema.org)", weight: 2, ok: schemaOk, note: schemaOk ? schemaTypes.join(", ") : "Missing or broken JSON-LD" }),
    add("page", { id: "social", label: "Link previews", weight: 1, ok: !!(h.metas["og:title"] && h.metas["og:description"] && h.metas["twitter:card"]), note: "Open Graph and Twitter card" }),
    add("page", { id: "icon", label: "Site icon", weight: 1, ok: h.links.some((l) => l.rel.split(/\s+/).includes("icon")), note: "Shown beside the result" }),
    add("page", { id: "words", label: "Enough words to rank", weight: 1, ok: wordCount >= 250, you: true, note: wordCount >= 250 ? `${wordCount} words on the page` : `${wordCount} words on the page: 250 or more ranks better, so say more about what you do in your own words (rules never invent it)` }),
    add("page", { id: "ids", label: "Unique anchors", weight: 1, ok: !dupIds.length, note: dupIds.length ? `Repeated: ${dupIds.join(", ")}` : "Every id is unique" }),
    add("page", { id: "canonical", label: "Main address (canonical)", weight: 1, ok: !!url && canonical.startsWith(url), you: !url, note: url ? canonical || "Missing" : "Add your site's address under SEO so search engines know the main copy (also writes sitemap.xml)" }),
    add("page", { id: "contact", label: "Real contact details", weight: 2, ok: !missing.length, you: true, note: missing.length ? `Placeholder ${missing.join(", ")}: add your own under Sections & words (kept out of search data until then)` : "Your own details" }),
  ];
  sections.push(finish("page", headChecks));

  const seen = new Map<string, string>();
  // One description for two different pictures; the same picture shown twice may share it.
  const alts = new Map<string, Set<string>>();
  for (const p of page.parts) for (const im of p.images) if (im.alt) alts.set(im.alt.toLowerCase(), (alts.get(im.alt.toLowerCase()) ?? new Set()).add(im.src));

  for (const p of page.parts) {
    const list: Found[] = [];
    const heads = p.headings;
    const main = heads.filter((x) => x.level <= 2);
    if (!NO_HEADING.has(p.id)) list.push(add(p.id, { id: "heading", label: "Has a heading", weight: 2, ok: main.length > 0, note: main.length ? `"${main[0].text}"` : "No h1 or h2 in this section" }));
    const empty = heads.filter((x) => !x.text);
    const long = heads.filter((x) => x.text.length > LIMITS.heading);
    if (heads.length) {
      list.push(add(p.id, { id: "heading-text", label: "Headings have words", weight: 2, ok: !empty.length, note: empty.length ? `${empty.length} empty heading(s)` : `${heads.length} heading(s)` }));
      list.push(add(p.id, { id: "heading-length", label: "Headings are short", weight: 1, ok: !long.length, note: long.length ? `"${long[0].text.slice(0, 50)}…" is ${long[0].text.length} characters (keep under ${LIMITS.heading})` : `All under ${LIMITS.heading} characters` }));
      const dup = main.find((x) => x.text && seen.has(x.text.toLowerCase()) && seen.get(x.text.toLowerCase()) !== p.id);
      list.push(add(p.id, { id: "heading-unique", label: "Headings not repeated", weight: 1, ok: !dup, note: dup ? `"${dup.text}" is also in ${PART_NAMES[seen.get(dup.text.toLowerCase())!] ?? "another section"}` : "Unique on the page" }));
      for (const x of main) if (x.text && !seen.has(x.text.toLowerCase())) seen.set(x.text.toLowerCase(), p.id);
    }
    if (p.images.length) {
      const bad = p.images.filter((im) => !im.alt || !im.alt.trim() || fileLike(im.alt) || im.alt.length > LIMITS.alt);
      const twice = p.images.filter((im) => im.alt && (alts.get(im.alt.toLowerCase())?.size ?? 0) > 1);
      list.push(add(p.id, { id: "alt", label: "Pictures described (alt)", weight: 3, ok: !bad.length && !twice.length, note: bad.length ? `${bad.length} picture(s) without a useful description` : twice.length ? `"${twice[0].alt}" describes more than one picture` : `${p.images.length} picture(s) described` }));
    }
    if (p.videos.length || p.frames.length) {
      const bad = p.videos.filter((v) => !v.label?.trim()).length + p.frames.filter((f) => !f.title?.trim()).length;
      list.push(add(p.id, { id: "media-label", label: "Videos and 3D scenes named", weight: 2, ok: !bad, note: bad ? `${bad} without a name` : "Named for screen readers and search" }));
    }
    if (p.links.length) {
      const blind = p.links.filter((l) => !l.href || /^(javascript:|#$)/i.test(l.href.trim()));
      const vague = p.links.filter((l) => !(l.label ?? "").trim() && (!l.text.replace(/[→↑↓←›»\s]/g, "") || GENERIC_LINK.test(l.text.replace(/[→↑↓←›»]/g, "").trim())));
      const mails = p.links.filter((l) => l.href?.startsWith("mailto:") && !EMAIL.test(l.href.slice(7)));
      list.push(add(p.id, { id: "crawlable-links", label: "Links can be followed", weight: 2, ok: !blind.length, note: blind.length ? `${blind.length} link(s) with no address` : `${p.links.length} link(s)` }));
      list.push(add(p.id, { id: "link-text", label: "Link words say where they go", weight: 2, ok: !vague.length, note: vague.length ? `"${vague[0].text || "(no words)"}" says nothing about where it goes` : "Descriptive" }));
      if (p.links.some((l) => l.href?.startsWith("mailto:"))) list.push(add(p.id, { id: "email", label: "Email address works", weight: 1, ok: !mails.length, note: mails.length ? `${mails[0].href} is not a valid address` : "Valid address" }));
    }
    if (p.id === "top" && topic) {
      const t = p.text.join(" ");
      list.push(add(p.id, { id: "topic", label: "Says what you do", weight: 3, ok: mentions(t, topic), note: `"${topic}" ${mentions(t, topic) ? "is in the opening" : "is not in the opening's words"}` }));
    }
    if (p.id === "faq") {
      const n = spec.faq.filter((f) => f.q.trim() && f.a.trim()).length;
      list.push(add(p.id, { id: "faq-count", label: "Enough questions answered", weight: 1, ok: n >= 3, note: `${n} question(s) (3 or more; they also go into search data)` }));
    }
    if (p.id === "features" || p.id === "intro") {
      const t = p.text.join(" ");
      const name = plain(spec.brand.name);
      list.push(add(p.id, { id: "topic", label: "Names the business or what it does", weight: 1, ok: namesBusiness(t, topic, name), note: topic ? `"${topic}" or "${name}"` : name }));
    }
    if (list.length) sections.push(finish(p.id, list));
  }

  function finish(id: string, list: Found[]): SectionReport {
    const checks: Check[] = list.map((c) => {
      const status: CheckStatus = c.ok ? (fixed.has(`${id}:${c.id}`) ? "fixed" : "pass") : c.you ? "you" : "warn";
      return { id: c.id, label: c.label, status, note: c.note, weight: c.weight };
    });
    return { id, name: PART_NAMES[id] ?? id, score: grade(checks), checks };
  }

  const all = sections.flatMap((s) => s.checks);
  const counts = { pass: 0, fixed: 0, warn: 0, you: 0 } as Record<CheckStatus, number>;
  for (const c of all) counts[c.status]++;
  return { score: grade(all), topic, sections, counts };
}

/** The text names the business or what it does. */
function namesBusiness(t: string, topic: string, name: string): boolean {
  return (!!topic && mentions(t, topic)) || (!!name && t.toLowerCase().includes(name.toLowerCase())) || stemsOverlap(t, topic);
}

/** Any of the phrase's words appear (for sections where one mention of the trade is enough). */
function stemsOverlap(text: string, phrase: string): boolean {
  if (!phrase) return false;
  const want = phrase.toLowerCase().match(/[\p{L}]{4,}/gu) ?? [];
  const t = text.toLowerCase();
  return want.some((w) => t.includes(w.replace(/s$/, "")));
}

// ---------------------------------------------------------------------------------------------
// Fixing it

const upperFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The part of the page a media slot sits in. */
function partOf(slot: string): string {
  if (slot === "hero" || slot.startsWith("scene.")) return "top";
  if (slot === "feature") return "features";
  if (slot === "film") return "film";
  if (slot === "gallery.2") return "contact";
  return "inside";
}

/** A description for the picture, clip or 3D scene in a slot, from what the scene shows. */
export function altFor(s: SiteSpec, slot: string, kind: Media["kind"] = "image"): string {
  const name = plain(s.brand.name).trim();
  const topic = topicOf(s);
  const who = topic && !mentions(name, topic) ? `${name}, ${topic}${s.city ? ` in ${s.city}` : ""}` : name + (s.city ? ` in ${s.city}` : "");
  const clause = (t: string) => t.split(/[,;]| with | while /)[0].trim().replace(/\.$/, "");
  let what = "";
  if (slot === "hero" || slot.startsWith("scene.")) {
    const i = slot === "hero" ? 0 : Number(slot.split(".")[1]) || 0;
    what = s.shoot?.stills[i] ? clause(s.shoot.stills[i]) : plain(s.scenes?.[i]?.name ?? "");
  } else if (slot === "feature") what = plain(s.features.items[0]?.title ?? "");
  else if (slot === "film") what = s.shoot ? clause(s.shoot.moves[0]) : "";
  else if (slot.startsWith("gallery.")) {
    const i = Number(slot.split(".")[1]) || 0;
    what = plain(s.features.items[(i + 1) % Math.max(1, s.features.items.length)]?.title ?? s.marquee[i] ?? "");
  }
  const lead = kind === "video" ? "Film of " : kind === "scene" ? "3D scene of " : "";
  const out = what ? `${lead}${lead ? what.charAt(0).toLowerCase() + what.slice(1) : upperFirst(what)} · ${who}` : `${lead ? lead.trim() + " " : ""}${who}`;
  return out.length > LIMITS.alt ? out.slice(0, LIMITS.alt - 1).replace(/\s+\S*$/, "") : out;
}

/** Every filled media slot of a site, with its slot name. */
function slots(m: SiteSpec["media"]): { slot: string; media: Exclude<Media, { kind: "shader" }> }[] {
  const all: [string, Media | null | undefined][] = [
    ["hero", m.hero],
    ["feature", m.feature],
    ["film", m.film],
    ...m.gallery.map((x, i) => [`gallery.${i}`, x] as [string, Media]),
    ...(m.scenes ?? []).map((x, i) => [`scene.${i}`, i ? x : null] as [string, Media | null]),
  ];
  return all.filter((x): x is [string, Exclude<Media, { kind: "shader" }>] => !!x[1] && x[1].kind !== "shader").map(([slot, media]) => ({ slot, media }));
}

/** Fixes what rules can fix in the site's own words, and says what it changed. Idempotent: a
 * fixed site comes back unchanged. The person's own words are kept wherever they already pass. */
export function fixSite(input: SiteSpec): { spec: SiteSpec; fixes: Fix[] } {
  const s: SiteSpec = JSON.parse(JSON.stringify(input));
  const fixes: Fix[] = [];
  const topic = topicOf(s);
  const name = plain(s.brand.name).trim();
  const cat = categoryById(s.business);

  // The opening says what the business is and where: the line above the headline carries it.
  if (topic && !/^portfolio$/i.test(topic)) {
    const opening = [s.hero.eyebrow, s.hero.title, s.hero.sub].join(" ");
    if (!mentions(opening, topic)) {
      s.hero.eyebrow = `${upperFirst(topic)}${s.city ? ` · ${s.city}` : ""}`;
      fixes.push({ section: "top", check: "topic", note: `The line above the headline now says "${s.hero.eyebrow}"` });
    }
  }

  // The statement and the services name the business (in their small label, if nowhere else).
  // Read as the page shows them (each layout shows a section's words its own way).
  const shown = new Map(readPage(renderSite(s, { runtime: "" })).parts.map((p) => [p.id, p.text.join(" ")]));
  const lacks = (id: string) => shown.has(id) && !namesBusiness(shown.get(id)!, topic, name);
  if (name && lacks("intro")) {
    s.intro.kicker = `About ${name}`;
    fixes.push({ section: "intro", check: "topic", note: `The statement's label now says "${s.intro.kicker}"` });
  }
  if (name && lacks("features")) {
    s.features.kicker = s.kind === "portfolio" ? `What ${name} does` : `What ${name} offers`;
    fixes.push({ section: "features", check: "topic", note: `The services label now says "${s.features.kicker}"` });
  }

  // Headings with no words get a plain one, from the business's own name.
  const fill: [string, () => string, (v: string) => void, string][] = [
    ["top", () => s.hero.title, (v) => (s.hero.title = v), name || upperFirst(topic)],
    ["intro", () => s.intro.title, (v) => (s.intro.title = v), `About ${name}`],
    ["features", () => s.features.title, (v) => (s.features.title = v), `What ${name} offers`],
    ["process", () => s.process.title, (v) => (s.process.title = v), "How it works"],
    ["contact", () => s.cta.title, (v) => (s.cta.title = v), `Get in touch with ${name}`],
  ];
  for (const [section, get, put, value] of fill)
    if (!plain(get()).trim()) {
      put(value);
      fixes.push({ section, check: section === "top" ? "heading-text" : "heading", note: `Empty heading now reads "${value}"` });
    }
  (s.scenes ?? []).forEach((sc, i) => {
    if (i && !plain(sc.title).trim()) {
      sc.title = plain(sc.name).trim() || name;
      fixes.push({ section: "top", check: "heading-text", note: `Scene ${i + 1} heading was empty; it now reads "${sc.title}"` });
    }
  });
  s.features.items.forEach((it, i) => {
    if (!plain(it.title).trim() && plain(it.body).trim()) {
      it.title = plain(it.body).split(/[.,]/)[0].split(" ").slice(0, 4).join(" ");
      fixes.push({ section: "features", check: "heading-text", note: `Service ${i + 1} had no title; it now reads "${it.title}"` });
    }
  });

  // Buttons and menu links that say where they go.
  const cta = cat.primaryCta || "Get in touch";
  const linkFix: [string, () => string, (v: string) => void, string, string][] = [
    ["top", () => s.hero.cta, (v) => (s.hero.cta = v), cta, "Main button"],
    ["top", () => s.hero.cta2 ?? "", (v) => (s.hero.cta2 = v), "How it works", "Second button"],
    ["contact", () => s.cta.button, (v) => (s.cta.button = v), cta, "Closing button"],
    ["nav", () => s.nav.cta, (v) => (s.nav.cta = v), cta, "Menu button"],
  ];
  for (const [section, get, put, value, what] of linkFix) {
    const v = plain(get()).replace(/[→↑↓←›»]/g, "").trim();
    if (get() !== undefined && (s.hero.cta2 !== undefined || what !== "Second button") && (!v || GENERIC_LINK.test(v))) {
      put(value);
      fixes.push({ section, check: "link-text", note: `${what} "${v || "(no words)"}" now says "${value}"` });
    }
  }
  const navNames = ["About", "Services", "How it works"];
  s.nav.links = s.nav.links.map((l, i) => {
    const v = plain(l).trim();
    if (v && !GENERIC_LINK.test(v)) return l;
    fixes.push({ section: "nav", check: "link-text", note: `Menu link "${v || "(no words)"}" now says "${navNames[i] ?? "Contact"}"` });
    return navNames[i] ?? "Contact";
  });

  // Every picture, clip and 3D scene described, each in its own words.
  const used = new Map<string, number>();
  for (const { media } of slots(s.media)) used.set(media.alt.trim().toLowerCase(), (used.get(media.alt.trim().toLowerCase()) ?? 0) + 1);
  const done = new Set<string>();
  for (const { slot, media } of slots(s.media)) {
    const alt = media.alt.trim();
    const key = alt.toLowerCase();
    const weak = !alt || fileLike(alt) || alt.length > LIMITS.alt || key === name.toLowerCase() || key === `${name} in 3d`.toLowerCase() || ((used.get(key) ?? 0) > 1 && done.has(key));
    done.add(key);
    if (!weak) continue;
    media.alt = altFor(s, slot, media.kind);
    fixes.push({ section: partOf(slot), check: media.kind === "image" ? "alt" : "media-label", note: `${media.kind === "image" ? "Picture" : media.kind === "video" ? "Video" : "3D scene"} described as "${media.alt}"` });
  }
  // The same file in two slots is one picture: give the copies the first one's words.
  const bySrc = new Map<string, string>();
  for (const { media } of slots(s.media)) {
    const first = bySrc.get(media.src);
    if (first === undefined) bySrc.set(media.src, media.alt);
    else media.alt = first;
  }

  // At least three questions, answered from what the page already says (never invented facts).
  const faq = s.faq.filter((f) => plain(f.q).trim() && plain(f.a).trim());
  if (faq.length !== s.faq.length) s.faq = faq;
  const services = s.features.items.map((x) => plain(x.title).trim().toLowerCase()).filter(Boolean);
  const ph = placeholders(s);
  const reach = !ph.email ? ` or write to ${s.contact.email}` : "";
  const extra: { q: string; a: string }[] = [
    ...(services.length ? [{ q: s.kind === "portfolio" ? `What does ${name} do?` : `What does ${name} offer?`, a: `${upperFirst(listOf(services))}${s.city ? `, in ${s.city}` : ""}.` }] : []),
    ...(s.city ? [{ q: `Where is ${name}?`, a: `${name} is in ${s.city}${!ph.address ? `, at ${s.contact.address}` : ""}.${!ph.hours ? ` Open ${s.contact.hours}.` : ""}` }] : []),
    { q: `How do I ${howTo(plain(s.hero.cta), name)}?`, a: `Use the "${plain(s.hero.cta)}" button on this page${reach}.` },
  ];
  if (s.faq.length < 3) {
    const before = s.faq.length;
    for (const x of extra) {
      if (s.faq.length >= 3) break;
      if (s.faq.some((f) => f.q.toLowerCase() === x.q.toLowerCase())) continue;
      s.faq.push(x);
    }
    if (s.faq.length > before) fixes.push({ section: "faq", check: "faq-count", note: `Added ${s.faq.length - before} question(s) answered from your own page` });
  }
  return { spec: s, fixes };
}

/** A button's words as a question: "Book a call" -> "book a call", "Shop now" -> "order". */
function howTo(cta: string, name: string): string {
  const t = cta.trim().replace(/\s+(now|today)$/i, "").toLowerCase();
  if (/^shop$/.test(t)) return "order";
  return t.replace(/\bme\b/, name).replace(/\bmy\b/, `${name}'s`) || "get in touch";
}

/** The whole SEO pass: fix, then check the page as it will be shown. The fixes are kept on the
 * site (spec.seo.fixes) so the SEO panel can say what changed. */
export function seoPass(input: SiteSpec): { spec: SiteSpec; report: SeoReport } {
  const { spec, fixes } = fixSite(input);
  const keep = [...(input.seo?.fixes ?? []), ...fixes].filter((f, i, all) => all.findIndex((x) => x.section === f.section && x.check === f.check && x.note === f.note) === i).slice(-24);
  const out: SiteSpec = { ...spec, seo: { ...(spec.seo ?? {}), fixes: keep } };
  const html = renderSite(out, { runtime: "/engine/runtime.js" });
  return { spec: out, report: auditHtml(html, out, keep) };
}
