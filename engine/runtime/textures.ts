// Surface patterns for the 3D subjects (forms.ts), drawn in the browser on small canvases, so a
// subject reads as made of something: wood grain, a baked crust, a speckled glaze, woven cloth,
// terry loops, pebbled leather, veined marble, a brick's face, a leaf's veins, the fat lines in a
// slice of salmon, a crema poured into a rosetta, a printed label with the site's own name.
//
// Two kinds. A "detail" pattern is grey (values up to 1) and multiplies the part's own colour, so
// the colourway swatches still recolour it; it doubles as the bump map. A "print" pattern carries
// its own colours (label, screen, cover, sleeve, latte, matcha, salmon, sauce, comb, veins drawn
// from the part's colour), so the part's material is white under it.
//
// Every pattern is seeded (the same subject looks the same on every visit) and drawn once.
import * as THREE from "three";

export type TexKind =
  | "wood" | "crust" | "speckle" | "weave" | "terry" | "leather" | "marble" | "brick" | "sponge" | "patty" | "rice" | "tread" | "grooves" | "coin" | "veins" | "stone" | "knit" | "pages" | "milled"
  | "label" | "screen" | "cover" | "sleeve" | "latte" | "matcha" | "salmon" | "sauce" | "comb" | "tag" | "citrus" | "card";

/** Patterns that carry their own colours (the part's material is white under them). */
export const PRINTS = new Set<TexKind>(["label", "screen", "cover", "sleeve", "latte", "matcha", "salmon", "sauce", "comb", "tag", "citrus", "card"]);

export interface TexPal {
  bg: string;
  accent: string;
  ink: string;
  pop: [string, string, string];
  /** The brand's name, for labels and covers. */
  name: string;
  /** The site's display face, for the name. */
  font: string;
}

const rng = (seed: number) => {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

const canvas = (w: number, h = w) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
};

/** Smooth value noise at `res` cells per side, tiling, as a canvas n wide (drawn three by three
 * and the middle kept, so its edges meet). */
function noise(res: number, n: number, seed: number) {
  const r = rng(seed);
  const [small, sg] = canvas(res);
  const img = sg.createImageData(res, res);
  for (let i = 0; i < res * res; i++) {
    const v = Math.round(r() * 255);
    img.data.set([v, v, v, 255], i * 4);
  }
  sg.putImageData(img, 0, 0);
  const [big, bg] = canvas(n);
  bg.imageSmoothingEnabled = true;
  bg.imageSmoothingQuality = "high";
  for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) bg.drawImage(small, x * n, y * n, n, n);
  return big;
}

/** Grey fill, then noise layers over it (overlay), each [cells, weight]. */
function mottle(g: CanvasRenderingContext2D, n: number, base: number, layers: [number, number][], seed: number) {
  g.fillStyle = `rgb(${base},${base},${base})`;
  g.fillRect(0, 0, n, n);
  layers.forEach(([res, w], i) => {
    g.globalAlpha = w;
    g.globalCompositeOperation = "multiply";
    g.drawImage(noise(res, n, seed + i * 31), 0, 0);
  });
  g.globalAlpha = 1;
  g.globalCompositeOperation = "source-over";
}

const mix = (a: string, b: string, t: number) => "#" + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
const light = (c: string) => new THREE.Color(c).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace).l;
/** Ink that reads on a colour. */
const on = (c: string) => (light(c) > 0.55 ? "#17130f" : "#fbf7f0");

/** Writes a name to fit a width. */
function fitText(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, size: number, font: string, weight = 700) {
  let s = size;
  do {
    g.font = `${weight} ${s}px ${font}`;
    if (g.measureText(text).width <= maxW) break;
    s -= 2;
  } while (s > 10);
  g.fillText(text, x, y);
}

type Draw = (g: CanvasRenderingContext2D, n: number, color: string, p: TexPal) => void;

const DETAIL: Partial<Record<TexKind, Draw>> = {
  wood: (g, n) => {
    const r = rng(7);
    g.fillStyle = "#e9e9e9";
    g.fillRect(0, 0, n, n);
    // Long grain lines that wander a little, darker in bands, and two knots.
    for (let i = 0; i < 90; i++) {
      const y0 = r() * n;
      const a = 0.06 + r() * 0.22;
      g.strokeStyle = `rgba(60,40,25,${a})`;
      g.lineWidth = 0.6 + r() * 2.4;
      g.beginPath();
      for (let x = -4; x <= n + 4; x += 8) {
        const y = y0 + Math.sin((x / n) * Math.PI * 2 * (1 + (i % 3)) + i) * 3 + Math.sin(x * 0.05 + i) * 1.2;
        x < 0 ? g.moveTo(x, y) : g.lineTo(x, y);
      }
      g.stroke();
    }
    for (let k = 0; k < 2; k++) {
      const x = n * (0.25 + k * 0.5);
      const y = n * (0.3 + r() * 0.4);
      for (let j = 6; j > 0; j--) {
        g.strokeStyle = `rgba(50,30,18,${0.08 + j * 0.03})`;
        g.lineWidth = 1.4;
        g.beginPath();
        g.ellipse(x, y, j * 6, j * 2.4, 0, 0, Math.PI * 2);
        g.stroke();
      }
    }
  },
  crust: (g, n) => {
    mottle(g, n, 255, [[6, 0.32], [22, 0.3], [90, 0.22]], 11);
    // Darker caramelised cracks.
    const r = rng(12);
    for (let i = 0; i < 40; i++) {
      g.strokeStyle = `rgba(70,35,10,${0.1 + r() * 0.2})`;
      g.lineWidth = 1 + r() * 2;
      g.beginPath();
      let x = r() * n;
      let y = r() * n;
      g.moveTo(x, y);
      for (let j = 0; j < 5; j++) g.lineTo((x += (r() - 0.5) * 40), (y += (r() - 0.5) * 40));
      g.stroke();
    }
  },
  speckle: (g, n) => {
    mottle(g, n, 255, [[5, 0.12]], 21);
    const r = rng(22);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(40,30,25,${0.25 + r() * 0.5})`;
      g.beginPath();
      g.arc(r() * n, r() * n, 0.4 + r() * r() * 2.2, 0, Math.PI * 2);
      g.fill();
    }
  },
  weave: (g, n) => {
    g.fillStyle = "#f2f2f2";
    g.fillRect(0, 0, n, n);
    const step = n / 96;
    for (let i = 0; i < 96; i++) {
      g.fillStyle = `rgba(0,0,0,${i % 2 ? 0.16 : 0.08})`;
      g.fillRect(0, i * step, n, step * 0.45);
      g.fillStyle = `rgba(0,0,0,${i % 2 ? 0.08 : 0.14})`;
      g.fillRect(i * step, 0, step * 0.45, n);
    }
    g.globalAlpha = 0.35;
    g.globalCompositeOperation = "multiply";
    g.drawImage(noise(12, n, 31), 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  },
  knit: (g, n) => {
    g.fillStyle = "#f4f4f4";
    g.fillRect(0, 0, n, n);
    const s = n / 32;
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 32; x++) {
        g.strokeStyle = "rgba(0,0,0,.22)";
        g.lineWidth = s * 0.18;
        g.beginPath();
        g.moveTo(x * s + s * 0.1, y * s);
        g.quadraticCurveTo(x * s + s * 0.5, y * s + s * 1.1, x * s + s * 0.9, y * s);
        g.stroke();
      }
  },
  terry: (g, n) => {
    mottle(g, n, 250, [[128, 0.55], [256, 0.4]], 41);
    // A woven border band across, as on a real towel.
    for (const y of [0.12, 0.2]) {
      g.fillStyle = "rgba(0,0,0,.18)";
      g.fillRect(0, n * y, n, n * 0.012);
    }
    g.fillStyle = "rgba(0,0,0,.08)";
    g.fillRect(0, n * 0.132, n, n * 0.068);
  },
  leather: (g, n) => {
    g.fillStyle = "#f0f0f0";
    g.fillRect(0, 0, n, n);
    const r = rng(51);
    for (let i = 0; i < 1400; i++) {
      const x = r() * n;
      const y = r() * n;
      const s = 2 + r() * 5;
      g.strokeStyle = `rgba(0,0,0,${0.12 + r() * 0.12})`;
      g.lineWidth = 0.8;
      g.beginPath();
      g.ellipse(x, y, s, s * (0.6 + r() * 0.4), r() * 3, 0, Math.PI * 2);
      g.stroke();
    }
  },
  marble: (g, n) => {
    mottle(g, n, 255, [[4, 0.1]], 61);
    const r = rng(62);
    for (let i = 0; i < 14; i++) {
      g.strokeStyle = `rgba(60,60,70,${0.1 + r() * 0.3})`;
      g.lineWidth = 0.6 + r() * 2.2;
      g.beginPath();
      let x = r() * n;
      let y = -10;
      g.moveTo(x, y);
      while (y < n + 10) g.lineTo((x += (r() - 0.45) * 26), (y += 8 + r() * 18));
      g.stroke();
    }
  },
  stone: (g, n) => mottle(g, n, 255, [[5, 0.35], [24, 0.3], [128, 0.3]], 71),
  brick: (g, n) => {
    mottle(g, n, 245, [[8, 0.35], [40, 0.35], [160, 0.3]], 81);
    const r = rng(82);
    for (let i = 0; i < 160; i++) {
      g.fillStyle = `rgba(30,10,0,${0.2 + r() * 0.3})`;
      g.beginPath();
      g.arc(r() * n, r() * n, 0.6 + r() * 2, 0, Math.PI * 2);
      g.fill();
    }
    // Worn darker edges.
    const e = g.createLinearGradient(0, 0, 0, n);
    e.addColorStop(0, "rgba(0,0,0,.28)");
    e.addColorStop(0.08, "rgba(0,0,0,0)");
    e.addColorStop(0.92, "rgba(0,0,0,0)");
    e.addColorStop(1, "rgba(0,0,0,.28)");
    g.fillStyle = e;
    g.fillRect(0, 0, n, n);
  },
  sponge: (g, n) => {
    mottle(g, n, 255, [[10, 0.2]], 91);
    const r = rng(92);
    for (let i = 0; i < 700; i++) {
      g.fillStyle = `rgba(90,50,10,${0.15 + r() * 0.35})`;
      g.beginPath();
      g.ellipse(r() * n, r() * n, 1 + r() * 3.4, 0.8 + r() * 2.2, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
  },
  patty: (g, n) => {
    mottle(g, n, 255, [[10, 0.5], [60, 0.55], [200, 0.4]], 101);
    const r = rng(102);
    for (let i = 0; i < 30; i++) {
      g.strokeStyle = `rgba(10,5,0,${0.25 + r() * 0.3})`;
      g.lineWidth = 3 + r() * 6;
      const y = r() * n;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(n, y + (r() - 0.5) * 30);
      g.stroke();
    }
  },
  rice: (g, n) => {
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, n, n);
    const r = rng(111);
    for (let i = 0; i < 520; i++) {
      g.strokeStyle = `rgba(0,0,0,${0.08 + r() * 0.14})`;
      g.fillStyle = `rgba(255,255,255,1)`;
      g.lineWidth = 1.2;
      g.beginPath();
      g.ellipse(r() * n, r() * n, 9 + r() * 4, 4 + r() * 1.5, r() * Math.PI, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
  },
  tread: (g, n) => {
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, n, n);
    // Around the tyre (u): blocks; across (v): grooves in the tread's middle band.
    g.fillStyle = "rgba(0,0,0,.55)";
    for (let i = 0; i < 64; i++) {
      const x = (i / 64) * n;
      g.fillRect(x, n * 0.36, n / 160, n * 0.28);
      g.beginPath();
      g.moveTo(x, n * 0.36);
      g.lineTo(x + n / 64, n * 0.5);
      g.lineTo(x + n / 64 + 2, n * 0.5);
      g.lineTo(x + 2, n * 0.36);
      g.fill();
    }
    g.fillRect(0, n * 0.44, n, n * 0.012);
    g.fillRect(0, n * 0.56, n, n * 0.012);
  },
  grooves: (g, n) => {
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, n, n);
    // Cylinder caps map round: rings round the middle, the run-out near the label.
    for (let r = n * 0.18; r < n * 0.5; r += 1.6) {
      g.strokeStyle = `rgba(0,0,0,${0.15 + (Math.sin(r * 0.9) + 1) * 0.12 + (r % 37 < 2 ? 0.35 : 0)})`;
      g.lineWidth = 0.8;
      g.beginPath();
      g.arc(n / 2, n / 2, r, 0, Math.PI * 2);
      g.stroke();
    }
  },
  coin: (g, n) => {
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, n, n);
    const c = n / 2;
    // Milled edge round the side (u), a raised rim and a star on the face.
    g.fillStyle = "rgba(0,0,0,.25)";
    for (let i = 0; i < 160; i++) g.fillRect((i / 160) * n, 0, 1.4, n * 0.06);
    g.strokeStyle = "rgba(0,0,0,.4)";
    g.lineWidth = n * 0.012;
    for (const r of [0.46, 0.4]) {
      g.beginPath();
      g.arc(c, c, n * r, 0, Math.PI * 2);
      g.stroke();
    }
    g.fillStyle = "rgba(0,0,0,.28)";
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rr = n * (i % 2 ? 0.1 : 0.24);
      g.lineTo(c + Math.cos(a) * rr, c + Math.sin(a) * rr);
    }
    g.fill();
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      g.fillRect(c + Math.cos(a) * n * 0.43 - 1.5, c + Math.sin(a) * n * 0.43 - 1.5, 3, 3);
    }
  },
  milled: (g, n) => {
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, n, n);
    // A coin's edge: fine upright ridges all the way round.
    for (let i = 0; i < 128; i++) {
      g.fillStyle = "rgba(0,0,0,.35)";
      g.fillRect((i / 128) * n, 0, n / 256, n);
    }
  },
  pages: (g, n) => {
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, n, n);
    // A book block's edge: fine page lines, a little uneven.
    const r = rng(161);
    for (let y = 0; y < n; y += 3) {
      g.fillStyle = `rgba(80,60,30,${0.06 + r() * 0.12})`;
      g.fillRect(0, y, n, 1);
    }
  },
  veins: (g, n) => {
    // In the leaf's own outline space (u across, v up the leaf): a midrib and paired side veins,
    // lighter than the leaf (the base is a shade darker than its colour).
    g.fillStyle = "#c4c4c4";
    g.fillRect(0, 0, n, n);
    g.globalAlpha = 0.5;
    g.globalCompositeOperation = "multiply";
    g.drawImage(noise(8, n, 121), 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    g.strokeStyle = "#ffffff";
    g.lineCap = "round";
    g.lineWidth = n * 0.014;
    g.beginPath();
    g.moveTo(n / 2, n);
    g.lineTo(n / 2, n * 0.02);
    g.stroke();
    for (let i = 1; i < 11; i++) {
      const y = n * (1 - i / 11.5);
      const w = Math.sin((i / 11) * Math.PI) * n * 0.34;
      g.lineWidth = n * 0.006;
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(n / 2, y);
        g.quadraticCurveTo(n / 2 + s * w * 0.5, y - n * 0.03, n / 2 + s * w, y - n * 0.09);
        g.stroke();
      }
    }
  },
};

const PRINT: Partial<Record<TexKind, (g: CanvasRenderingContext2D, w: number, h: number, color: string, p: TexPal) => void>> = {
  // A wrap-round label: the middle of the canvas faces the front of a bottle or jar.
  label: (g, w, h, color, p) => {
    const ink = on(color);
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
    g.globalAlpha = 0.18;
    g.globalCompositeOperation = "multiply";
    g.drawImage(noise(24, w, 131), 0, 0, w, h);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    g.fillStyle = ink;
    g.strokeStyle = ink;
    g.fillRect(0, h * 0.09, w, h * 0.012);
    g.fillRect(0, h * 0.9, w, h * 0.012);
    const cx = w / 2;
    g.lineWidth = 3;
    g.beginPath();
    g.arc(cx, h * 0.33, h * 0.12, 0, Math.PI * 2);
    g.stroke();
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `700 ${Math.round(h * 0.13)}px ${p.font}`;
    g.fillText(p.name.charAt(0).toUpperCase(), cx, h * 0.335);
    fitText(g, p.name.toUpperCase(), cx, h * 0.62, w * 0.22, Math.round(h * 0.16), p.font, 800);
    g.fillStyle = p.pop[0] === color ? ink : p.pop[0];
    g.fillRect(cx - w * 0.04, h * 0.76, w * 0.08, h * 0.03);
  },
  // A small hanging tag (a room key's leather tag, a price tag): the name across it.
  tag: (g, w, h, color, p) => {
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = on(color);
    g.globalAlpha = 0.6;
    g.setLineDash([6, 6]);
    g.lineWidth = 3;
    g.strokeRect(w * 0.06, h * 0.1, w * 0.88, h * 0.8);
    g.setLineDash([]);
    g.globalAlpha = 1;
    g.fillStyle = on(color);
    g.textAlign = "center";
    g.textBaseline = "middle";
    fitText(g, p.name.toUpperCase(), w / 2, h / 2, w * 0.8, Math.round(h * 0.34), p.font, 800);
  },
  // A phone screen: a gradient, the brand's name, cards and a chart, like an app's home.
  screen: (g, w, h, color, p) => {
    const grad = g.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, mix(p.accent, p.pop[1], 0.25));
    grad.addColorStop(1, mix(p.bg, "#000000", 0.35));
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    const ink = "rgba(255,255,255,.92)";
    g.fillStyle = "rgba(255,255,255,.7)";
    g.fillRect(w * 0.08, h * 0.035, w * 0.16, h * 0.012);
    g.fillRect(w * 0.78, h * 0.035, w * 0.14, h * 0.012);
    g.fillStyle = ink;
    g.textBaseline = "alphabetic";
    fitText(g, p.name, w * 0.08, h * 0.15, w * 0.8, Math.round(w * 0.14), p.font, 700);
    const card = (x: number, y: number, cw: number, ch: number, a: number) => {
      g.fillStyle = `rgba(255,255,255,${a})`;
      g.beginPath();
      g.roundRect(x, y, cw, ch, w * 0.05);
      g.fill();
    };
    card(w * 0.08, h * 0.2, w * 0.84, h * 0.24, 0.16);
    // A rising line chart in the big card.
    g.strokeStyle = p.pop[0];
    g.lineWidth = w * 0.018;
    g.lineJoin = "round";
    g.beginPath();
    [0.38, 0.34, 0.36, 0.3, 0.31, 0.26, 0.24].forEach((y, i) => g.lineTo(w * (0.14 + i * 0.12), h * y + h * 0.02));
    g.stroke();
    card(w * 0.08, h * 0.47, w * 0.4, h * 0.16, 0.12);
    card(w * 0.52, h * 0.47, w * 0.4, h * 0.16, 0.22);
    g.fillStyle = p.pop[2];
    g.beginPath();
    g.arc(w * 0.72, h * 0.55, w * 0.07, 0, Math.PI * 2);
    g.fill();
    for (let i = 0; i < 3; i++) {
      card(w * 0.08, h * (0.66 + i * 0.075), w * 0.84, h * 0.06, 0.1);
      g.fillStyle = "rgba(255,255,255,.55)";
      g.fillRect(w * 0.2, h * (0.685 + i * 0.075), w * (0.4 - i * 0.08), h * 0.01);
      g.fillStyle = [p.pop[0], p.pop[1], p.accent][i];
      g.beginPath();
      g.arc(w * 0.14, h * (0.69 + i * 0.075), w * 0.025, 0, Math.PI * 2);
      g.fill();
    }
    card(w * 0.08, h * 0.9, w * 0.84, h * 0.06, 0.95);
  },
  // A book's cover (the top board): a colour field, rules and the brand's name.
  cover: (g, w, h, color, p) => {
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
    const ink = on(color);
    g.fillStyle = p.pop[0] === color ? p.pop[1] : p.pop[0];
    g.fillRect(0, h * 0.62, w, h * 0.16);
    g.fillStyle = ink;
    g.fillRect(w * 0.12, h * 0.16, w * 0.76, h * 0.008);
    g.textAlign = "center";
    g.textBaseline = "middle";
    fitText(g, p.name, w / 2, h * 0.34, w * 0.72, Math.round(h * 0.11), p.font, 700);
    g.beginPath();
    g.arc(w / 2, h * 0.7, h * 0.04, 0, Math.PI * 2);
    g.fillStyle = ink;
    g.fill();
  },
  // A record sleeve: bold circles in the site's colours.
  sleeve: (g, w, h, color, p) => {
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
    const cs = [p.pop[0], p.pop[1], p.pop[2], on(color)];
    for (let i = 0; i < 4; i++) {
      g.fillStyle = cs[i];
      g.globalAlpha = 0.9;
      g.beginPath();
      g.arc(w * (0.3 + (i % 2) * 0.34), h * (0.32 + Math.floor(i / 2) * 0.3), w * (0.26 - i * 0.04), 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    g.fillStyle = on(color);
    g.textBaseline = "alphabetic";
    fitText(g, p.name.toUpperCase(), w * 0.07, h * 0.93, w * 0.86, Math.round(h * 0.08), p.font, 800);
  },
  // A cup's crema with a rosetta poured into it (cylinder caps map round the middle).
  latte: (g, w, h) => {
    const c = w / 2;
    const r = g.createRadialGradient(c, c, 0, c, c, c);
    r.addColorStop(0, "#c98d55");
    r.addColorStop(0.7, "#a8693a");
    r.addColorStop(0.95, "#6e3d1c");
    g.fillStyle = r;
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#f3e3c8";
    // Stacked hearts down the middle, then the line pulled through.
    for (let i = 0; i < 6; i++) {
      const y = c - w * 0.22 + i * w * 0.075;
      const s = w * (0.2 - i * 0.024);
      g.beginPath();
      g.ellipse(c, y, s, s * 0.42, 0, Math.PI, 0, true);
      g.fill();
      g.fillStyle = i % 2 ? "#f3e3c8" : "#e9d2b0";
    }
    g.fillStyle = "#f6e9d4";
    g.beginPath();
    g.ellipse(c, c - w * 0.27, w * 0.11, w * 0.08, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#f6e9d4";
    g.lineWidth = w * 0.012;
    g.beginPath();
    g.moveTo(c, c - w * 0.3);
    g.lineTo(c, c + w * 0.28);
    g.stroke();
  },
  matcha: (g, w, h) => {
    const c = w / 2;
    const r = g.createRadialGradient(c, c, 0, c, c, c);
    r.addColorStop(0, "#b6d36a");
    r.addColorStop(0.8, "#8fb046");
    r.addColorStop(1, "#5f7f2a");
    g.fillStyle = r;
    g.fillRect(0, 0, w, h);
    const rr = rng(141);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(240,255,200,${0.12 + rr() * 0.3})`;
      g.beginPath();
      g.arc(rr() * w, rr() * h, 0.6 + rr() * 2.2, 0, Math.PI * 2);
      g.fill();
    }
  },
  salmon: (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, "#f2703f");
    grad.addColorStop(0.5, "#f7845a");
    grad.addColorStop(1, "#ee6236");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    // The white fat lines, curved across the slice.
    for (let i = -4; i < 14; i++) {
      g.strokeStyle = `rgba(255,236,222,${0.55 + (i % 2) * 0.2})`;
      g.lineWidth = w * 0.018;
      g.beginPath();
      g.moveTo(i * w * 0.09, 0);
      g.bezierCurveTo(i * w * 0.09 + w * 0.12, h * 0.35, i * w * 0.09 - w * 0.02, h * 0.7, i * w * 0.09 + w * 0.15, h);
      g.stroke();
    }
  },
  // Tomato sauce with melted cheese and a few charred spots (a pizza's top).
  sauce: (g, w, h) => {
    g.fillStyle = "#b3261e";
    g.fillRect(0, 0, w, h);
    const r = rng(151);
    for (let i = 0; i < 26; i++) {
      g.fillStyle = `rgba(250,226,150,${0.75 + r() * 0.25})`;
      g.beginPath();
      const x = w * (0.15 + r() * 0.7);
      const y = h * (0.15 + r() * 0.7);
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * Math.PI * 2;
        const rr = w * (0.035 + r() * 0.04);
        g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      g.fill();
    }
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(60,20,5,${0.3 + r() * 0.4})`;
      g.beginPath();
      g.arc(w * (0.1 + r() * 0.8), h * (0.1 + r() * 0.8), 1 + r() * 4, 0, Math.PI * 2);
      g.fill();
    }
  },
  // A citrus slice: rind, pith, segments round a pale middle (cylinder caps map round).
  citrus: (g, w, h, color) => {
    const c = w / 2;
    const flesh = color === "#ffffff" ? "#F7A21B" : color;
    g.fillStyle = mix(flesh, "#8a3b00", 0.25);
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#FFF3DC";
    g.beginPath();
    g.arc(c, c, c * 0.92, 0, Math.PI * 2);
    g.fill();
    const n = 10;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2 + 0.03;
      const a1 = ((i + 1) / n) * Math.PI * 2 - 0.03;
      const grad = g.createRadialGradient(c, c, c * 0.1, c, c, c * 0.84);
      grad.addColorStop(0, mix(flesh, "#ffffff", 0.35));
      grad.addColorStop(1, flesh);
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(c + Math.cos((a0 + a1) / 2) * c * 0.1, c + Math.sin((a0 + a1) / 2) * c * 0.1);
      g.arc(c, c, c * 0.84, a0, a1);
      g.closePath();
      g.fill();
    }
    const r = rng(171);
    for (let i = 0; i < 160; i++) {
      const a = r() * Math.PI * 2;
      const d = c * (0.2 + r() * 0.6);
      g.fillStyle = "rgba(255,255,255,.35)";
      g.beginPath();
      g.ellipse(c + Math.cos(a) * d, c + Math.sin(a) * d, 4, 1.5, a, 0, Math.PI * 2);
      g.fill();
    }
  },
  // A bank card: a gradient in the part's colour, a chip, the brand's name.
  card: (g, w, h, color, p) => {
    const grad = g.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, mix(color, "#ffffff", 0.18));
    grad.addColorStop(1, mix(color, "#000000", 0.35));
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    g.globalAlpha = 0.18;
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.arc(w * 0.85, h * 0.1, w * 0.45, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
    const chip = g.createLinearGradient(0, h * 0.38, 0, h * 0.58);
    chip.addColorStop(0, "#f3d48a");
    chip.addColorStop(1, "#b88a2c");
    g.fillStyle = chip;
    g.beginPath();
    g.roundRect(w * 0.09, h * 0.38, w * 0.13, h * 0.2, w * 0.015);
    g.fill();
    g.fillStyle = on(color);
    g.textBaseline = "alphabetic";
    fitText(g, p.name, w * 0.09, h * 0.24, w * 0.6, Math.round(h * 0.12), p.font, 700);
    g.globalAlpha = 0.7;
    for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) g.fillRect(w * (0.09 + i * 0.13 + k * 0.024), h * 0.78, w * 0.014, h * 0.03);
    g.globalAlpha = 1;
  },
  // Honeycomb cells: golden, darker at the walls, light caught in the wax.
  comb: (g, w, h) => {
    g.fillStyle = "#8a4f08";
    g.fillRect(0, 0, w, h);
    const s = w / 9;
    for (let row = -1; row < 12; row++)
      for (let col = -1; col < 11; col++) {
        const x = col * s * 1.0 + (row % 2 ? s / 2 : 0);
        const y = row * s * 0.866;
        const grad = g.createRadialGradient(x, y, 0, x, y, s * 0.5);
        grad.addColorStop(0, "#ffd25a");
        grad.addColorStop(0.7, "#e59a1c");
        grad.addColorStop(1, "#a8620c");
        g.fillStyle = grad;
        g.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
          g.lineTo(x + Math.cos(a) * s * 0.46, y + Math.sin(a) * s * 0.46);
        }
        g.fill();
      }
  },
};

/** A pattern's textures, drawn once per kind and colour. */
export function texturer(p: TexPal) {
  const made = new Map<string, { map: THREE.CanvasTexture; bump: THREE.CanvasTexture | null; print: boolean }>();
  return (kind: TexKind, color: string, repeat = 1) => {
    const key = `${kind}|${color}|${repeat}`;
    const hit = made.get(key);
    if (hit) return hit;
    const print = PRINTS.has(kind);
    let c: HTMLCanvasElement;
    if (print) {
      const wide = kind === "label" ? [1024, 256] : kind === "screen" ? [256, 512] : kind === "tag" ? [256, 128] : kind === "card" ? [512, 320] : [512, 512];
      const [cv, g] = canvas(wide[0], wide[1]);
      PRINT[kind]!(g, wide[0], wide[1], color, p);
      c = cv;
    } else {
      const [cv, g] = canvas(512);
      DETAIL[kind]!(g, 512, color, p);
      c = cv;
    }
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(repeat, repeat);
    map.anisotropy = 8;
    // A label's front (the canvas middle) faces the front of the bottle (u 0 on a lathe).
    if (kind === "label") map.offset.x = 0.5;
    let bump: THREE.CanvasTexture | null = null;
    if (!print || kind === "comb" || kind === "salmon") {
      bump = new THREE.CanvasTexture(c);
      bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
      bump.repeat.copy(map.repeat);
    }
    const out = { map, bump, print };
    made.set(key, out);
    return out;
  };
}

/** Pop colours that sit well with a site: its accent when it is a real colour, else a colour
 * chosen against the backdrop, then a neighbour and a soft counterpoint. */
export function popsOf(bg: string, accent: string): [string, string, string] {
  // Hue, saturation and lightness as the eye sees them on the page (sRGB, not linear light).
  const a = new THREE.Color(accent).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
  const b = new THREE.Color(bg).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
  let h: number;
  if (a.s > 0.3 && a.l > 0.18 && a.l < 0.88) h = a.h;
  else if (b.s > 0.22 && b.l > 0.08) h = (b.h + 0.45) % 1;
  else h = 0.07;
  const darkBg = b.l < 0.45;
  const c = (hh: number, s: number, l: number) => "#" + new THREE.Color().setHSL(((hh % 1) + 1) % 1, s, l, THREE.SRGBColorSpace).getHexString();
  // Keep a pop away from the backdrop when they share a hue.
  const near = Math.min(Math.abs(h - b.h), 1 - Math.abs(h - b.h)) < 0.06 && b.s > 0.25;
  const l0 = near ? (darkBg ? 0.68 : 0.36) : darkBg ? 0.58 : 0.5;
  return [c(h, 0.72, l0), c(h + 0.09, 0.78, Math.min(0.72, l0 + 0.1)), c(h - 0.4, 0.42, darkBg ? 0.62 : 0.44)];
}
