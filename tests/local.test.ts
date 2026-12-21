import { describe, expect, it } from "vitest";
import { applyCopy, copyPrompt, parseCopy } from "@/lib/local-copy";
import { clipGraph, pickModels, stillGraph } from "@/lib/local-workflows";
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
