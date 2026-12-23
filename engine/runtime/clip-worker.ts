// The scroll film's frame maker (built into public/engine/clips.js, started by runtime/clips.ts).
// It does what the best scroll films do (the reference prompts' "decode once" step): the clip's
// bytes are split into its encoded frames (mp4box) and decoded once with the browser's own video
// decoder (WebCodecs). Each frame is drawn at the size the page needs and kept as a JPEG, so a
// whole clip costs a few MB instead of hundreds of MB of bitmaps, and the page scrubs real frames
// instead of seeking a <video> (slow, and it repeats frames). Frames that repeat the one before
// (a 24-to-30 fps conversion leaves one about every fifth frame) are left out: they make a scrub
// hitch.
//
// In:  { bytes, maxW }          Out: { type: "meta", w, h, n } once the clip is read
//                                    { type: "frame", i, blob } for every frame kept, in order
//                                    { type: "done", n } or { type: "fail", why }
//
// A worker started from a page with no origin of its own (the builder's sandboxed preview) is not
// a secure context, so it has no video decoder. There the page loads this file as a plain script
// and runs the same steps itself: they hand frames back as they go, so the page stays responsive.

import { createFile, DataStream, Endianness, MP4BoxBuffer, type Sample } from "mp4box";

type Out = { type: "meta"; w: number; h: number; n: number } | { type: "frame"; i: number; blob: Blob } | { type: "done"; n: number } | { type: "fail"; why: string };

type Post = (m: Out) => void;

/** The codec's own setup bytes (avcC, hvcC, vpcC or av1C), which the decoder needs. */
function description(entry: Record<string, unknown>): Uint8Array | undefined {
  for (const key of ["avcC", "hvcC", "vpcC", "av1C"]) {
    const box = entry[key] as { write?: (s: DataStream) => void } | undefined;
    if (!box?.write) continue;
    const s = new DataStream(undefined, 0, Endianness.BIG_ENDIAN);
    box.write(s);
    return new Uint8Array((s as unknown as { buffer: ArrayBuffer }).buffer, 8);
  }
  return undefined;
}

async function run(bytes: ArrayBuffer, maxW: number, post: Post) {
  if (typeof VideoDecoder === "undefined" || typeof OffscreenCanvas === "undefined") return post({ type: "fail", why: "no decoder" });

  // Read the file: its video track and every encoded frame (asked for as soon as the track is
  // known, so they arrive while the bytes are read).
  type T = { id: number; codec: string; timescale: number; video?: { width: number; height: number }; nb_samples: number };
  const file = createFile();
  let track: T | null = null;
  let error = "";
  const samples: Sample[] = [];
  file.onError = (_m: string, e: string) => (error = e);
  file.onReady = (info) => {
    track = (info.videoTracks[0] as T | undefined) ?? null;
    if (!track) return;
    file.setExtractionOptions(track.id, null, { nbSamples: Infinity });
    file.start();
  };
  file.onSamples = (_id, _user, list) => {
    for (const s of list) samples.push(s);
  };
  file.appendBuffer(MP4BoxBuffer.fromArrayBuffer(bytes, 0), true);
  file.flush();
  if (!track) return post({ type: "fail", why: error || "no video" });
  if (!samples.length) return post({ type: "fail", why: "no frames" });
  const tk: T = track;
  samples.sort((a, b) => a.number - b.number);

  const trak = file.getTrackById(tk.id) as unknown as { mdia: { minf: { stbl: { stsd: { entries: Record<string, unknown>[] } } } } };
  const config: VideoDecoderConfig = {
    codec: tk.codec.startsWith("vp08") ? "vp8" : tk.codec,
    codedWidth: tk.video?.width,
    codedHeight: tk.video?.height,
    description: description(trak.mdia.minf.stbl.stsd.entries[0] ?? {}),
    optimizeForLatency: false,
  };
  const ok = await VideoDecoder.isConfigSupported(config).catch(() => ({ supported: false }));
  if (!ok.supported) return post({ type: "fail", why: `codec ${tk.codec}` });

  const vw = tk.video?.width || 1280;
  const vh = tk.video?.height || 720;
  const k = Math.min(1, maxW / vw);
  const w = Math.max(2, Math.round(vw * k));
  const h = Math.max(2, Math.round(vh * k));
  post({ type: "meta", w, h, n: samples.length });

  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext("2d", { alpha: false })!;
  // A small grey copy of each frame, to spot one that repeats the frame before it.
  const probe = new OffscreenCanvas(48, 27);
  const pctx = probe.getContext("2d", { willReadFrequently: true })!;
  let last: Uint8ClampedArray | null = null;
  let kept = 0;
  let queue = Promise.resolve();
  let waiting = 0;

  const repeats = (frame: VideoFrame) => {
    pctx.drawImage(frame, 0, 0, 48, 27);
    const d = pctx.getImageData(0, 0, 48, 27).data;
    let diff = 0;
    if (last) for (let i = 0; i < d.length; i += 4) diff += Math.abs(d[i] - last[i]) + Math.abs(d[i + 1] - last[i + 1]) + Math.abs(d[i + 2] - last[i + 2]);
    const same = !!last && diff / (48 * 27 * 3) < 0.25;
    last = d;
    return same;
  };

  const decoder = new VideoDecoder({
    // Frames come out in the order they are shown.
    output: (frame) => {
      if (repeats(frame)) {
        frame.close();
        return;
      }
      ctx.drawImage(frame, 0, 0, w, h);
      frame.close();
      const i = kept++;
      waiting++;
      const blob = canvas.convertToBlob({ type: "image/jpeg", quality: 0.86 });
      queue = queue.then(async () => {
        post({ type: "frame", i, blob: await blob });
        waiting--;
      });
    },
    error: (e) => post({ type: "fail", why: String(e?.message ?? e) }),
  });
  decoder.configure(config);
  for (const s of samples) {
    // Keep only a few frames in flight, so a long clip never floods memory.
    while (decoder.decodeQueueSize > 6 || waiting > 6) await new Promise((r) => setTimeout(r, 4));
    decoder.decode(new EncodedVideoChunk({ type: s.is_sync ? "key" : "delta", timestamp: (1e6 * s.cts) / s.timescale, duration: (1e6 * s.duration) / s.timescale, data: s.data! }));
  }
  await decoder.flush();
  decoder.close();
  await queue;
  post({ type: "done", n: kept });
}

const start = (bytes: ArrayBuffer, maxW: number, post: Post) =>
  run(bytes, maxW, post).catch((err) => post({ type: "fail", why: String(err?.message ?? err) }));

if (typeof window === "undefined") {
  self.onmessage = (e: MessageEvent<{ bytes: ArrayBuffer; maxW: number }>) =>
    start(e.data.bytes, e.data.maxW, (m) => (self as unknown as Worker).postMessage(m));
} else {
  (window as unknown as { __clipFrames: typeof start }).__clipFrames = start;
}
