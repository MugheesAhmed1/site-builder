import { describe, expect, it } from "vitest";
import { TOP_SPEED, follow } from "@/engine/runtime/film";
import { briefFromLine } from "@/engine/brief";
import { renderSite } from "@/engine/render";

// The scroll film's story follows the scroll smoothly and never races, however hard the wheel is flicked.

const run = (from: number, to: number, seconds: number, fps = 60) => {
  let v = from;
  const path = [v];
  for (let i = 0; i < seconds * fps; i++) path.push((v = follow(v, to, 1 / fps)));
  return path;
};

describe("scroll film", () => {
  it("glides through a sudden jump at no more than its top speed", () => {
    const path = run(0, 1, 3);
    for (let i = 1; i < path.length; i++) expect(path[i] - path[i - 1]).toBeLessThanOrEqual(TOP_SPEED / 60 + 1e-9);
    // Half a second after a flick to the end, the story is still in its first half...
    expect(path[30]).toBeLessThan(0.5);
    // ...and it arrives soon after, without overshooting.
    expect(path.at(-1)).toBeGreaterThan(0.99);
    expect(Math.max(...path)).toBeLessThanOrEqual(1);
  });

  it("goes back the same way, and settles on small moves", () => {
    const back = run(1, 0, 3);
    for (let i = 1; i < back.length; i++) expect(back[i - 1] - back[i]).toBeLessThanOrEqual(TOP_SPEED / 60 + 1e-9);
    expect(back.at(-1)).toBeLessThan(0.01);
    const nudge = run(0.4, 0.42, 1);
    expect(nudge.at(-1)).toBeCloseTo(0.42, 4);
  });

  it("is the same at 30 and 120 frames a second", () => {
    expect(run(0, 1, 0.5, 30).at(-1)).toBeCloseTo(run(0, 1, 0.5, 120).at(-1)!, 2);
  });

  it("ships the clip looped and muted, with no playhead tied to the scroll", () => {
    const s = { ...briefFromLine("Hearth Kitchen, a restaurant in Lahore"), sections: ["film" as const] };
    s.media.film = { kind: "video", src: "/clip.mp4", alt: "x", credit: "Video: Test on Pixabay", creditUrl: "#" };
    const html = renderSite(s, { runtime: "/r.js" });
    expect(html).toMatch(/<video data-film="[^"]+" muted loop playsinline/);
  });
});
