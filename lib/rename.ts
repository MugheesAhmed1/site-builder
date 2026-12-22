import type { SiteSpec } from "@/engine/types";

/** A new name, carried through every line that used the old one (the opening's sentence, the
 * quote, the footer, the email), so the site still reads as one business. Media and the prompt
 * the site came from are left alone. Whole words only, so "Bean" never touches "Beans". */
export function renamed(spec: SiteSpec, from: string, to: string): SiteSpec {
  const a = from.trim();
  const b = to.trim();
  if (a.length < 2 || !b || a === b) return spec;
  const re = new RegExp(`(?<![\\p{L}\\p{N}])${a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "gu");
  const slug = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, "") || "studio";
  const walk = (v: unknown, key = ""): unknown => {
    if (typeof v === "string") return key === "email" ? v.replace(`@${slug(a)}.`, `@${slug(b)}.`) : v.replace(re, b);
    if (Array.isArray(v)) return v.map((x) => walk(x));
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, ["media", "query", "shoot", "theme", "model"].includes(k) ? x : walk(x, k)]));
    return v;
  };
  return walk(spec) as SiteSpec;
}
