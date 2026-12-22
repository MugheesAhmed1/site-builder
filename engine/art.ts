// Generative art: small original pictures drawn as inline SVG in the site's own colours (the
// page's --accent, --ink, --surface and --bg), for the places a picture belongs when the person has
// not added a photo of their own yet: stacking cards, opening panels, menu rows. No files, no
// licences, no WebGL (a page can only hold a few WebGL canvases at once), and each one moves a
// little on its own (CSS), and keeps still for visitors who ask for reduced motion.

export type ArtKind = "orbs" | "rings" | "waves" | "halftone" | "arcs" | "rays" | "stripes" | "petals";

export const ART_KINDS: ArtKind[] = ["orbs", "rings", "waves", "halftone", "arcs", "rays", "stripes", "petals"];

/** A small seeded random number generator, so the same site always draws the same pictures. */
function rng(seed: number) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const seedOf = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

const f = (n: number) => +n.toFixed(1);

/** One picture: kind (or one picked by the seed) and a seed. The viewBox is 400 x 300 and the
 * picture covers its box (slice), so it fits a tall panel as well as a wide card. */
export function art(seed: number, kind?: ArtKind): string {
  const r = rng(seed);
  const k = kind ?? ART_KINDS[Math.floor(r() * ART_KINDS.length)];
  const id = `art${k}${seed % 100000}`;
  let body = "";
  switch (k) {
    case "orbs": {
      // Soft glowing spheres in the accent, one in ink, drifting slowly, over grain.
      const orbs = [0, 1, 2].map((i) => `<circle class="${i === 1 ? "i" : "a"} art-drift" style="--t:${14 + i * 5}s;--dx:${f(r() * 30 - 15)}px;--dy:${f(r() * 24 - 12)}px;opacity:${i === 1 ? 0.35 : 0.85 - i * 0.2}" cx="${f(60 + r() * 280)}" cy="${f(60 + r() * 180)}" r="${f(60 + r() * 70)}"/>`).join("");
      body = `<defs><filter id="${id}b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="34"/></filter><filter id="${id}g"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 .5 0"/></filter></defs><g filter="url(#${id}b)">${orbs}</g><rect width="400" height="300" filter="url(#${id}g)" opacity=".35"/>`;
      break;
    }
    case "rings": {
      // Concentric rings round a point off centre, the inner ones in the accent, turning slowly.
      const cx = f(120 + r() * 160);
      const cy = f(80 + r() * 140);
      const n = 9;
      const rings = Array.from({ length: n }, (_, i) => `<circle class="${i < 3 ? "sa" : "si"}" cx="${cx}" cy="${cy}" r="${18 + i * 26}" stroke-width="${i < 3 ? 2.5 : 1}" stroke-dasharray="${i % 2 ? "4 7" : "none"}" opacity="${f(1 - i / (n + 2))}"/>`).join("");
      body = `<g class="art-spin" style="transform-origin:${cx}px ${cy}px;--t:${50 + Math.floor(r() * 30)}s">${rings}</g><circle class="a" cx="${cx}" cy="${cy}" r="10"/>`;
      break;
    }
    case "waves": {
      // Stacked lines, each a gentle wave, the middle one in the accent; they sway.
      const lines = Array.from({ length: 14 }, (_, i) => {
        const y = 20 + i * 20;
        const a = 8 + r() * 18;
        const ph = r() * 400;
        let d = `M-20 ${y}`;
        for (let x = -20; x <= 420; x += 20) d += ` L${x} ${f(y + Math.sin((x + ph) / 52) * a)}`;
        return `<path class="${i === 6 ? "sa" : "si"}" d="${d}" stroke-width="${i === 6 ? 3 : 1.2}" opacity="${i === 6 ? 1 : f(0.25 + (i % 3) * 0.15)}"/>`;
      }).join("");
      body = `<g class="art-sway" style="--t:${9 + Math.floor(r() * 6)}s">${lines}</g>`;
      break;
    }
    case "halftone": {
      // A halftone dot screen: dots grow towards a bright point, accent dots near it.
      const px = 80 + r() * 240;
      const py = 60 + r() * 180;
      let dots = "";
      for (let y = 10; y < 300; y += 18)
        for (let x = 10 + ((y / 18) % 2) * 9; x < 400; x += 18) {
          const d = Math.hypot(x - px, y - py);
          const rad = Math.max(0.6, 7.5 - d / 30);
          dots += `<circle class="${d < 70 ? "a" : "i"}" cx="${f(x)}" cy="${y}" r="${f(rad)}" opacity="${d < 70 ? 1 : 0.55}"/>`;
        }
      body = `<g class="art-pulse" style="transform-origin:${f(px)}px ${f(py)}px;--t:7s">${dots}</g>`;
      break;
    }
    case "arcs": {
      // A grid of quarter circles in the accent and ink, turned at random, as on a poster.
      let tiles = "";
      for (let y = 0; y < 300; y += 75)
        for (let x = 0; x < 400; x += 80) {
          const turn = Math.floor(r() * 4) * 90;
          const cls = r() < 0.3 ? "a" : r() < 0.6 ? "i" : "s";
          tiles += `<path class="${cls}" transform="translate(${x + 40} ${y + 37.5}) rotate(${turn}) translate(-40 -37.5)" d="M0 0 H80 V75 A80 75 0 0 1 0 0 Z" opacity="${cls === "i" ? 0.85 : 1}"/>`;
        }
      body = `<g class="art-breathe" style="--t:12s">${tiles}</g>`;
      break;
    }
    case "rays": {
      // Lines fanning out from a corner, a sun in the accent.
      const cx = r() < 0.5 ? -10 : 410;
      const cy = 310;
      const rays = Array.from({ length: 26 }, (_, i) => {
        const a = (Math.PI / 2) * (i / 25) + (cx < 0 ? -Math.PI / 2 : Math.PI);
        return `<line class="si" x1="${cx}" y1="${cy}" x2="${f(cx + Math.cos(a) * 560)}" y2="${f(cy + Math.sin(a) * 560)}" stroke-width="${i % 4 ? 1 : 2.4}" opacity="${i % 4 ? 0.35 : 0.8}"/>`;
      }).join("");
      body = `${rays}<circle class="a art-rise" style="--t:10s" cx="${cx}" cy="${cy}" r="${f(80 + r() * 40)}"/>`;
      break;
    }
    case "stripes": {
      // Diagonal stripes cut by a disc of the accent.
      const cx = f(110 + r() * 180);
      const cy = f(90 + r() * 120);
      body = `<defs><pattern id="${id}p" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(${r() < 0.5 ? 35 : -35})"><rect width="9" height="22" class="i" opacity=".7"/></pattern></defs><rect width="400" height="300" fill="url(#${id}p)"/><g class="art-rise" style="--t:11s"><circle class="a" cx="${cx}" cy="${cy}" r="${f(70 + r() * 40)}"/><circle class="s" cx="${cx}" cy="${cy}" r="${f(24 + r() * 14)}"/></g>`;
      break;
    }
    case "petals": {
      // A flower of overlapping ellipses round a centre, turning slowly.
      const cx = f(130 + r() * 140);
      const cy = f(100 + r() * 100);
      const n = 8 + Math.floor(r() * 5);
      const petals = Array.from({ length: n }, (_, i) => `<ellipse class="${i % 2 ? "a" : "si"}" cx="${cx}" cy="${f(+cy - 62)}" rx="26" ry="62" transform="rotate(${f((360 / n) * i)} ${cx} ${cy})" opacity="${i % 2 ? 0.75 : 0.9}" stroke-width="1.4"/>`).join("");
      body = `<g class="art-spin" style="transform-origin:${cx}px ${cy}px;--t:${70 + Math.floor(r() * 30)}s">${petals}</g><circle class="i" cx="${cx}" cy="${cy}" r="14"/>`;
      break;
    }
  }
  return `<svg class="art art-${k}" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${body}</svg>`;
}

/** The art's styles: colours from the page's tokens, and its slow motion. */
export const ART_CSS = String.raw`
.art{position:absolute;inset:0;width:100%;height:100%;display:block;background:color-mix(in srgb,var(--surface) 70%,var(--bg));overflow:hidden}
.art .a{fill:var(--accent)}
.art .i{fill:color-mix(in srgb,var(--ink) 70%,transparent)}
.art .s{fill:color-mix(in srgb,var(--ink) 10%,var(--surface))}
.art .sa{fill:none;stroke:var(--accent)}
.art .si{fill:none;stroke:color-mix(in srgb,var(--ink) 60%,transparent)}
.art-petals .si{fill:color-mix(in srgb,var(--surface) 80%,var(--ink))}
.art-drift{animation:art-drift var(--t,14s) ease-in-out infinite alternate}
.art-spin{animation:art-spin var(--t,60s) linear infinite}
.art-sway{animation:art-sway var(--t,10s) ease-in-out infinite alternate}
.art-pulse{animation:art-pulse var(--t,7s) ease-in-out infinite alternate}
.art-breathe{animation:art-breathe var(--t,12s) ease-in-out infinite alternate;transform-origin:50% 50%}
.art-rise{animation:art-rise var(--t,10s) ease-in-out infinite alternate}
@keyframes art-drift{to{transform:translate(var(--dx),var(--dy))}}
@keyframes art-spin{to{rotate:360deg}}
@keyframes art-sway{from{transform:translateX(-12px)}to{transform:translateX(12px)}}
@keyframes art-pulse{from{scale:.94}to{scale:1.06}}
@keyframes art-breathe{from{scale:1}to{scale:1.05}}
@keyframes art-rise{from{translate:0 14px}to{translate:0 -10px}}
`;
