// A clip's frames for the scroll film (runtime/reel.ts), decoded once by the frame maker
// (runtime/clip-worker.ts, public/engine/clips.js) and kept as JPEGs. Only the frames near the
// playhead are turned into bitmaps, in the direction the scroll is going, so a film of any length
// costs a few MB. When the browser cannot do this (no WebCodecs, a WebM file, a page opened from
// disk), decodeClip answers null and the reel captures frames by seeking the <video> instead.

export interface ClipFrames {
  /** How many frames the clip has (the file's count until it is decoded, then the frames kept,
   * which leaves out repeats) and their size; done says n is final. */
  n: number;
  w: number;
  h: number;
  done: boolean;
  /** The frame as a bitmap, if it is ready now. */
  get(i: number): ImageBitmap | undefined;
  /** The nearest frame that is ready, or -1. */
  nearest(i: number): number;
  /** Asks for the frames around i (more of them ahead, in the scroll's direction). */
  want(i: number, dir: number): void;
}

type Msg = { type: string; w?: number; h?: number; n?: number; i?: number; blob?: Blob };
/** Starts the frame maker on a clip's bytes; it answers through the callback, and stop() ends it. */
type Maker = (bytes: ArrayBuffer, maxW: number, on: (m: Msg) => void) => { stop(): void };

/** A page with no origin of its own (the builder's sandboxed preview) can start workers only from
 * blobs, and those are not secure contexts, so they have no video decoder: there the frame maker
 * runs on the page, loaded as a plain script. Everywhere else it runs in a worker. */
const opaque = () => self.origin === "null";

let maker: Promise<Maker> | null = null;
const getMaker = (src: string) =>
  (maker ??= opaque()
    ? new Promise<Maker>((ok, no) => {
        const s = document.createElement("script");
        s.src = src;
        s.async = true;
        s.onload = () => {
          const start = (window as unknown as { __clipFrames?: (b: ArrayBuffer, w: number, post: (m: Msg) => void) => Promise<void> }).__clipFrames;
          if (!start) return no(new Error("no frame maker"));
          ok((bytes, maxW, on) => {
            let live = true;
            start(bytes, maxW, (m) => live && on(m));
            return { stop: () => (live = false) };
          });
        };
        s.onerror = () => no(new Error("frame maker did not load"));
        document.head.append(s);
      })
    : fetch(src)
        .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
        // A blob address, so the worker starts whatever origin the clip and the page have.
        .then((code) => URL.createObjectURL(new Blob([code], { type: "text/javascript" })))
        .then((url): Maker => (bytes, maxW, on) => {
          const w = new Worker(url);
          w.onmessage = (e: MessageEvent<Msg>) => on(e.data);
          w.onerror = () => on({ type: "fail" });
          w.postMessage({ bytes, maxW }, [bytes]);
          return { stop: () => w.terminate() };
        }));

export const canDecode = () =>
  typeof Worker !== "undefined" && typeof OffscreenCanvas !== "undefined" && typeof VideoDecoder !== "undefined" && "createImageBitmap" in window && location.protocol !== "file:";

/**
 * Decodes the clip at url into frames at most maxW wide. Resolves once the first frame is in (or
 * null if this browser or file cannot be decoded); fresh() is called whenever a frame the page
 * asked for becomes ready.
 */
export async function decodeClip(url: string, maxW: number, worker: string, cap: number, fresh: () => void): Promise<ClipFrames | null> {
  if (!canDecode() || !worker || /\.webm(\?|$)/i.test(url)) return null;
  let bytes: ArrayBuffer;
  let make: Maker;
  try {
    [bytes, make] = await Promise.all([fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))), getMaker(worker)]);
  } catch {
    return null;
  }
  const blobs: Blob[] = [];
  const maps = new Map<number, ImageBitmap>();
  const pending = new Set<number>();
  let at = 0;
  const frames: ClipFrames = {
    n: 0,
    w: 0,
    h: 0,
    done: false,
    get: (i) => maps.get(i),
    nearest(i) {
      if (maps.has(i)) return i;
      for (let d = 1; d < frames.n; d++) {
        if (maps.has(i - d)) return i - d;
        if (maps.has(i + d)) return i + d;
      }
      return -1;
    },
    want(i, dir) {
      at = i;
      const list = [i, i + 1, i - 1];
      for (let d = 2; d <= 7; d++) list.push(i + d * (dir < 0 ? -1 : 1));
      list.push(i + (dir < 0 ? 2 : -2));
      for (const j of list) load(j);
    },
  };
  /** Makes frame j a bitmap; keeps at most cap of them, dropping those furthest from the playhead. */
  const load = (j: number) => {
    if (j < 0 || j >= blobs.length || !blobs[j] || maps.has(j) || pending.has(j)) return;
    pending.add(j);
    createImageBitmap(blobs[j])
      .then((b) => {
        pending.delete(j);
        maps.set(j, b);
        if (maps.size > cap) {
          const far = [...maps.keys()].sort((a, c) => Math.abs(c - at) - Math.abs(a - at));
          for (const k of far.slice(0, maps.size - cap)) {
            maps.get(k)?.close();
            maps.delete(k);
          }
        }
        if (Math.abs(j - at) <= 1) fresh();
      })
      .catch(() => pending.delete(j));
  };

  return new Promise((ok) => {
    let first = false;
    let job: { stop(): void } | null = null;
    const end = () => {
      job?.stop();
      if (!first) ok(null);
    };
    const on = (m: Msg) => {
      if (m.type === "meta") {
        frames.w = m.w!;
        frames.h = m.h!;
        frames.n = m.n!;
      } else if (m.type === "frame") {
        blobs[m.i!] = m.blob!;
        frames.n = Math.max(frames.n, m.i! + 1);
        // The first frame, and every frame near the playhead, as soon as they arrive.
        if (m.i! <= 1 || Math.abs(m.i! - at) <= 8) load(m.i!);
        if (!first) {
          first = true;
          ok(frames);
        }
      } else if (m.type === "done") {
        frames.n = m.n!;
        frames.done = true;
        fresh();
        end();
      } else end();
    };
    try {
      job = make(bytes, maxW, on);
    } catch {
      ok(null);
    }
  });
}
