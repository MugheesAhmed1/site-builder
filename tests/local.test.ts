import { describe, expect, it } from "vitest";
import { applyCopy, copyPrompt, parseCopy } from "@/lib/local-copy";
import { clipGraph, pickModels, stillGraph, type Graph } from "@/lib/local-workflows";
import { filmJob, filmPlan, kitStatus, readManifest } from "@/lib/local-ai";
import { filmSite } from "@/lib/film-site";
import { renderSite } from "@/engine/render";

const reply = {
  brand: { name: "Nimbu & Co.", tagline: "Cold-pressed in Lahore" },
  nav: { links: ["Juices", "Press", "Order"], cta: "Order a box" },
  hero: { eyebrow: "Cold-pressed · Lahore", cta: "Order a box", cta2: "See the juices" },
  scenes: [
    { name: "Fruit", title: "Pressed *this morning*.", sub: "Whole fruit from Punjab farms, pressed cold before the city wakes." },
    { name: "Press", title: "Nothing *added*.", sub: "No sugar, no water, no heat. Just the fruit." },
    { name: "Bottle", title: "Cold, clean, *yours*.", sub: "Six bottles at your door by nine." },
  ],
  price: "Rs 2,400",
  stats: [{ value: "6", label: "Juices" }, { value: "3", label: "Steps" }, { value: "1", label: "City" }],
  marquee: ["Orange", "Pomegranate", "Mint lemon", "Carrot", "Beet", "Green"],
  intro: { kicker: "Why us", title: "Juice the way it *should taste*.", body: "We press every bottle the morning it ships." },
  features: { kicker: "Juices", title: "Six bottles, *six moods*.", items: [{ title: "Orange", body: "Bright." }, { title: "Beet", body: "Earthy." }, { title: "Green", body: "Clean." }] },
  process: { kicker: "How", title: "Farm to *door*.", steps: [{ title: "Pick", body: "At dawn." }, { title: "Press", body: "Cold." }, { title: "Deliver", body: "By nine." }] },
  quote: { text: "If we wouldn't drink it, we don't bottle it.", role: "Our promise" },
  faq: [{ q: "How long does it keep?", a: "Three days, cold." }, { q: "Do you deliver?", a: "Across Lahore." }, { q: "Glass or plastic?", a: "Glass, returned." }],
  cta: { title: "Your first *box*.", sub: "Pick six, we press them tomorrow.", button: "Order a box" },
  shoot: { stills: ["an orange in mid-air", "the orange bursting into juice", "a glass bottle of orange juice"], moves: ["the orange cracks and juice bursts out", "the juice spirals into the bottle"] },
};

describe("Build with my computer: the words", () => {
  it("asks with the owner's brief and the draft, and reads a reply through thinking and fences", () => {
    const s = filmSite("A cold-pressed juice brand in Lahore");
    expect(copyPrompt(s)).toContain('"A cold-pressed juice brand in Lahore"');
    expect(copyPrompt(s)).toContain('"shoot"');
    expect(parseCopy("<think>hmm {not json}</think>\n```json\n{\"a\":1}\n```")).toEqual({ a: 1 });
    expect(() => parseCopy("no json here")).toThrow();
  });

  it("lays the model's words over the draft and renders them", () => {
    const s = applyCopy(filmSite("A cold-pressed juice brand in Lahore"), reply);
    expect(s.brand.name).toBe("Nimbu & Co.");
    expect(s.hero.title).toBe("Pressed *this morning*.");
    expect(s.scenes?.[2].price).toBe("Rs 2,400");
    expect(s.shoot?.moves[1]).toBe("the juice spirals into the bottle");
    expect(s.quote.name).toBe("Nimbu & Co.");
    const html = renderSite(s, { runtime: "/r.js" });
    expect(html).toContain('Pressed <em class="acc">this morning</em>.');
    expect(html).toContain("Nimbu &amp; Co.");
  });

  it("keeps the draft wherever the reply is missing, empty or the wrong shape", () => {
    const base = filmSite("A boutique hotel by the sea in Cape Town");
    const s = applyCopy(base, { brand: { name: "" }, scenes: [{ title: "only one" }], stats: "four", faq: [], shoot: { stills: ["a"], moves: [] }, price: "" });
    expect(s.brand.name).toBe(base.brand.name);
    expect(s.scenes).toEqual(base.scenes?.map(({ price, ...x }) => x));
    expect(s.hero.stats).toEqual(base.hero.stats);
    expect(s.faq).toEqual(base.faq);
    expect(s.shoot).toEqual(base.shoot);
    expect(applyCopy(base, null).intro).toEqual(base.intro);
  });
});

describe("Build with my computer: the pictures", () => {
  const files = {
    unets: ["z_image_turbo_bf16.safetensors", "wan2.2_i2v_high_noise_14B_fp8_scaled.safetensors", "wan2.2_i2v_low_noise_14B_fp8_scaled.safetensors", "wan2.2_ti2v_5B_fp16.safetensors"],
    clips: ["qwen_3_4b.safetensors", "umt5_xxl_fp8_e4m3fn_scaled.safetensors"],
    vaes: ["ae.safetensors", "wan_2.1_vae.safetensors", "wan2.2_vae.safetensors"],
    loras: ["wan2.2_i2v_lightx2v_4steps_lora_v1_high_noise.safetensors", "wan2.2_i2v_lightx2v_4steps_lora_v1_low_noise.safetensors"],
    ckpts: [],
  };

  it("picks the best models ComfyUI has", () => {
    const m = pickModels(files);
    expect(m.still).toMatchObject({ kind: "zimage", unet: "z_image_turbo_bf16.safetensors", clip: "qwen_3_4b.safetensors", vae: "ae.safetensors" });
    expect(m.clip).toMatchObject({ kind: "wan14", vae: "wan_2.1_vae.safetensors", loraHigh: files.loras[0] });
    const small = pickModels({ ...files, unets: ["wan2.2_ti2v_5B_fp16.safetensors"], ckpts: ["flux1-schnell-fp8.safetensors"] });
    expect(small.still).toEqual({ kind: "flux", ckpt: "flux1-schnell-fp8.safetensors" });
    expect(small.clip).toMatchObject({ kind: "wan5", vae: "wan2.2_vae.safetensors" });
    expect(pickModels({ unets: [], clips: [], vaes: [], loras: [], ckpts: [] })).toEqual({ still: null, clip: null });
  });

  it("writes graphs whose every link points at a node that exists", () => {
    const m = pickModels(files);
    const graphs = [stillGraph(m.still!, "a pear", 1, 1280, 720), clipGraph(m.clip!, "it falls", "a.png", "b.png", 2, 832, 480, 81), clipGraph({ ...m.clip!, loraHigh: undefined, loraLow: undefined }, "it falls", "a.png", null, 2, 832, 480, 81), clipGraph(pickModels({ ...files, unets: ["wan2.2_ti2v_5B_fp16.safetensors"] }).clip!, "x", "a.png", null, 3, 960, 544, 121)];
    for (const g of graphs) {
      for (const n of Object.values(g))
        for (const v of Object.values(n.inputs)) if (Array.isArray(v)) expect(g[v[0] as string], JSON.stringify(v)).toBeTruthy();
      expect(Object.values(g).some((n) => /^Save/.test(n.class_type))).toBe(true);
    }
    const flf = graphs[1];
    expect(flf["16"].class_type).toBe("WanFirstLastFrameToVideo");
    expect(flf["16"].inputs.end_image).toEqual(["6", 0]);
    expect(flf["17"].inputs).toMatchObject({ steps: 4, cfg: 1, end_at_step: 2 });
    expect(graphs[2]["17"].inputs).toMatchObject({ steps: 20, end_at_step: 10 });
  });
});

const linked = (g: Graph) => {
  for (const n of Object.values(g))
    for (const v of Object.values(n.inputs)) if (Array.isArray(v)) expect(g[v[0] as string], JSON.stringify(v)).toBeTruthy();
  expect(Object.values(g).some((n) => /^Save/.test(n.class_type))).toBe(true);
};

describe("Free models: Kaggle's cards and old laptops", () => {
  const spec = filmSite("A cold-pressed juice brand in Lahore");

  it("reads the Kaggle kit as Z-Image Turbo and the 4-step Wan 2.2 pair, all through the GGUF loaders", () => {
    const k = kitStatus("kaggle");
    expect(k.still).toMatchObject({ kind: "zimage", unet: "z-image-turbo-Q8_0.gguf", clip: "Qwen3-4B-Q8_0.gguf" });
    expect(k.clip).toMatchObject({ kind: "wan14", distilled: true, clip: "umt5-xxl-encoder-Q8_0.gguf" });
    const g = clipGraph(k.clip!, "it falls", "a.png", "b.png", 2, 832, 480, 81);
    linked(g);
    expect(g["10"]).toEqual({ class_type: "UnetLoaderGGUF", inputs: { unet_name: k.clip!.high } });
    expect(g["1"].class_type).toBe("CLIPLoaderGGUF");
    expect(g["12"]).toBeUndefined(); // the 4 steps are baked in: no LoRA
    expect(g["17"].inputs).toMatchObject({ steps: 4, cfg: 1, end_at_step: 2 });
    expect(stillGraph(k.still!, "a pear", 1, 1280, 720)["1"].class_type).toBe("UnetLoaderGGUF");
  });

  it("reads the light kit as Z-Image (4-bit) and LTX-Video 2B, sized for a small card", () => {
    const l = kitStatus("light");
    expect(l.still).toMatchObject({ kind: "zimage", unet: "z-image-turbo-Q4_K_M.gguf" });
    expect(l.clip).toMatchObject({ kind: "ltxv", clip: "t5-v1_1-xxl-encoder-Q4_K_M.gguf", vae: "LTX-Video-0.9.6-VAE-BF16.safetensors" });
    const plan = filmPlan(l, spec, "light", (i) => `s${i}.png`)!;
    expect(plan.stills).toHaveLength(3);
    expect(plan.stills[0].graph["7"].inputs).toMatchObject({ width: 1024, height: 576 });
    expect(plan.clips.map((c) => c.needs)).toEqual([[0], [1]]);
    const g = plan.clips[0].graph;
    linked(g);
    expect(g["11"].inputs).toMatchObject({ width: 768, height: 416, length: 97, image: ["5", 0] });
    expect(g["5"].inputs.image).toBe("s0.png");
    // An odd size or length snaps to what LTX-Video takes.
    const odd = clipGraph(l.clip!, "x", "a.png", null, 1, 770, 430, 90)["11"].inputs;
    expect([odd.width, odd.height, (odd.length as number) % 8]).toEqual([768, 416, 1]);
  });

  it("keeps the T5 encoder apart from Wan's umt5 when it picks LTX-Video", () => {
    const m = pickModels({ unets: ["ltxv-2b-0.9.6-distilled-04-25-Q8_0.gguf"], clips: ["umt5_xxl_fp8_e4m3fn_scaled.safetensors", "t5xxl_fp16.safetensors"], vaes: ["LTX-Video-0.9.6-VAE-BF16.safetensors"], loras: [], ckpts: [] });
    expect(m.clip).toMatchObject({ kind: "ltxv", clip: "t5xxl_fp16.safetensors" });
  });

  it("writes a film job the notebook can run on its own", () => {
    const job = filmJob(spec)!;
    expect(job).toMatchObject({ v: 1, kit: "kaggle", seed: spec.seed });
    expect(job.stills.map((s) => s.input)).toEqual([1, 2, 3].map((i) => `site-builder-${spec.seed}-${i}.png`));
    // Each move films from its still to the next one, by the names the notebook saves them under.
    expect(job.clips[0].graph["5"].inputs.image).toBe(job.stills[0].input);
    expect(job.clips[1].graph["6"].inputs.image).toBe(job.stills[2].input);
    for (const g of [...job.stills, ...job.clips].map((x) => x.graph)) linked(g);
    expect(JSON.stringify(job).length).toBeLessThan(20000);
    expect(filmJob({ ...spec, shoot: undefined })).toBeNull();
  });

  it("reads the notebook's zip manifest stills first, and refuses anything else", () => {
    const m = readManifest(JSON.stringify({ v: 1, seed: 4, media: [{ scene: 0, kind: "video", file: "move-1.webm" }, { scene: 2, kind: "image", file: "scene-3.png" }, { scene: 0, kind: "image", file: "scene-1.png" }, { scene: 7, kind: "image", file: "x.png" }] }));
    expect(m.media.map((x) => x.file)).toEqual(["scene-1.png", "scene-3.png", "move-1.webm"]);
    expect(() => readManifest('{"files":[]}')).toThrow();
  });
});
