"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { comfyStatus, DEFAULT_SETTINGS, llmStatus, loadSettings, saveSettings, type ComfyStatus, type LlmStatus, type LocalSettings } from "@/lib/local-ai";
import "./local.css";

// /local: how to run the free AI on the person's own computer (the editor's "Or use AI on your own
// computer"; "Build with free AI" runs the same models in the cloud, lib/cloud-ai.ts), and a check that the browser can reach the AI on
// this machine. Nothing is checked until the person asks, so no page knocks on their machine
// unasked (browsers ask before a site may talk to the local network).

const HF = "https://huggingface.co/Comfy-Org";
const MODELS = {
  zimage: [
    ["diffusion_models", "z_image_turbo_bf16.safetensors", `${HF}/z_image_turbo/resolve/main/split_files/diffusion_models/z_image_turbo_bf16.safetensors`],
    ["text_encoders", "qwen_3_4b.safetensors", `${HF}/z_image_turbo/resolve/main/split_files/text_encoders/qwen_3_4b.safetensors`],
    ["vae", "ae.safetensors", `${HF}/z_image_turbo/resolve/main/split_files/vae/ae.safetensors`],
  ],
  wan14: [
    ["diffusion_models", "wan2.2_i2v_high_noise_14B_fp8_scaled.safetensors", `${HF}/Wan_2.2_ComfyUI_Repackaged/resolve/main/split_files/diffusion_models/wan2.2_i2v_high_noise_14B_fp8_scaled.safetensors`],
    ["diffusion_models", "wan2.2_i2v_low_noise_14B_fp8_scaled.safetensors", `${HF}/Wan_2.2_ComfyUI_Repackaged/resolve/main/split_files/diffusion_models/wan2.2_i2v_low_noise_14B_fp8_scaled.safetensors`],
    ["loras", "wan2.2_i2v_lightx2v_4steps_lora_v1_high_noise.safetensors", `${HF}/Wan_2.2_ComfyUI_Repackaged/resolve/main/split_files/loras/wan2.2_i2v_lightx2v_4steps_lora_v1_high_noise.safetensors`],
    ["loras", "wan2.2_i2v_lightx2v_4steps_lora_v1_low_noise.safetensors", `${HF}/Wan_2.2_ComfyUI_Repackaged/resolve/main/split_files/loras/wan2.2_i2v_lightx2v_4steps_lora_v1_low_noise.safetensors`],
    ["text_encoders", "umt5_xxl_fp8_e4m3fn_scaled.safetensors", `${HF}/Wan_2.1_ComfyUI_repackaged/resolve/main/split_files/text_encoders/umt5_xxl_fp8_e4m3fn_scaled.safetensors`],
    ["vae", "wan_2.1_vae.safetensors", `${HF}/Wan_2.2_ComfyUI_Repackaged/resolve/main/split_files/vae/wan_2.1_vae.safetensors`],
  ],
  wan5: [
    ["diffusion_models", "wan2.2_ti2v_5B_fp16.safetensors", `${HF}/Wan_2.2_ComfyUI_Repackaged/resolve/main/split_files/diffusion_models/wan2.2_ti2v_5B_fp16.safetensors`],
    ["text_encoders", "umt5_xxl_fp8_e4m3fn_scaled.safetensors", `${HF}/Wan_2.1_ComfyUI_repackaged/resolve/main/split_files/text_encoders/umt5_xxl_fp8_e4m3fn_scaled.safetensors`],
    ["vae", "wan2.2_vae.safetensors", `${HF}/Wan_2.2_ComfyUI_Repackaged/resolve/main/split_files/vae/wan2.2_vae.safetensors`],
  ],
} as const;

function Files({ list }: { list: readonly (readonly [string, string, string])[] }) {
  return (
    <ul className="lc-files">
      {list.map(([dir, name, url]) => (
        <li key={name}>
          <code>models/{dir}/</code>
          <a href={url} target="_blank" rel="noopener">
            {name}
          </a>
        </li>
      ))}
    </ul>
  );
}

export default function LocalSetup() {
  const [s, setS] = useState<LocalSettings>(DEFAULT_SETTINGS);
  const [origin, setOrigin] = useState("https://site-builder-xi-green.vercel.app");
  const [llm, setLlm] = useState<LlmStatus | null>(null);
  const [comfy, setComfy] = useState<ComfyStatus | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setS(loadSettings());
    setOrigin(location.origin);
  }, []);
  const put = (p: Partial<LocalSettings>) => {
    const n = { ...s, ...p };
    setS(n);
    saveSettings(n);
  };
  const check = async () => {
    setBusy(true);
    const [a, b] = await Promise.all([llmStatus(s), comfyStatus(s)]);
    setLlm(a);
    setComfy(b);
    setBusy(false);
  };
  const ok = (v: boolean) => <b className={v ? "lc-ok" : "lc-no"}>{v ? "Ready" : "Not yet"}</b>;

  return (
    <main className="lc">
      <header className="lc-top">
        <Link href="/" className="lc-logo">
          <span>S</span>Site Builder
        </Link>
        <Link href="/">Write a prompt</Link>
      </header>
      <section className="lc-hero">
        <p className="lc-kicker">AI on your own computer</p>
        <h1>Your own AI makes the whole site, free and private.</h1>
        <p>
          A language model on your machine writes every word and the film&apos;s shot list. ComfyUI paints a photoreal still for each of the three scenes, then films the moves between them, start frame to end frame, the way the best scroll sites are made. Nothing leaves your computer and nothing costs money. Our engine adds the layout, the scroll motion and the editor.
        </p>
        <p className="lc-note">
          You don&apos;t need any of this to get the AI film: <b>Build with free AI</b> on the <Link href="/">home page</Link> runs the same open models in the cloud, nothing to install. This page is for running them on your own graphics card or Kaggle, privately and with no daily limit.
        </p>
      </section>

      <section className="lc-card lc-check">
        <h2>Check your computer</h2>
        <div className="lc-fields">
          <label>
            <span>Language model server</span>
            <input value={s.llm} onChange={(e) => put({ llm: e.target.value })} spellCheck={false} />
          </label>
          <label>
            <span>Model (empty picks the best)</span>
            <input value={s.model} onChange={(e) => put({ model: e.target.value })} placeholder={llm?.model ?? "qwen3-coder:30b"} spellCheck={false} list="lc-models" />
            <datalist id="lc-models">{llm?.models.map((m) => <option key={m} value={m} />)}</datalist>
          </label>
          <label>
            <span>ComfyUI</span>
            <input value={s.comfy} onChange={(e) => put({ comfy: e.target.value })} spellCheck={false} />
          </label>
          <label>
            <span>Clip size</span>
            <select value={s.quality} onChange={(e) => put({ quality: e.target.value as LocalSettings["quality"] })}>
              <option value="fast">Fast: 832 × 480</option>
              <option value="best">Best: 1280 × 720 (24 GB or more)</option>
            </select>
          </label>
        </div>
        <button className="lc-primary" onClick={check} disabled={busy}>
          {busy ? "Checking" : "Check now"}
        </button>
        {llm && comfy && (
          <dl className="lc-status">
            <dt>Words</dt>
            <dd>
              {ok(llm.ok)} {llm.ok ? `${llm.model} on ${llm.kind === "ollama" ? "Ollama" : "an OpenAI-style server"}` : llm.error}
            </dd>
            <dt>Stills</dt>
            <dd>
              {ok(!!comfy.still)} {comfy.still ? (comfy.still.kind === "zimage" ? "Z-Image Turbo" : "FLUX.1 schnell") : (comfy.error ?? "ComfyUI is running; add an image model (step 2).")}
            </dd>
            <dt>Clips</dt>
            <dd>
              {ok(!!comfy.clip)} {comfy.clip ? (comfy.clip.kind === "wan14" ? `Wan 2.2 14B, start to end frame${comfy.clip.loraHigh ? ", 4-step" : ""}` : "Wan 2.2 5B, from the start frame") : comfy.ok ? "Add a video model (step 3). Without one the scenes stay still." : ""}
            </dd>
          </dl>
        )}
        {llm?.ok && comfy?.still && <p className="lc-note">All set. Build your site, then in the editor open <b>Your media</b> and press <b>Make the film on my computer</b>.</p>}
      </section>

      <section className="lc-card">
        <h2>1. Words: Ollama and a model</h2>
        <p>
          Install <a href="https://ollama.com/download" target="_blank" rel="noopener">Ollama</a>, then pull one model that fits your graphics card (or Mac memory):
        </p>
        <table className="lc-table">
          <tbody>
            <tr><td>24 GB or more, or a 32 GB Mac</td><td><code>ollama pull qwen3-coder:30b</code> or <code>devstral:24b</code></td></tr>
            <tr><td>16 GB</td><td><code>ollama pull qwen2.5-coder:14b</code></td></tr>
            <tr><td>8 to 12 GB</td><td><code>ollama pull qwen2.5-coder:7b</code></td></tr>
          </tbody>
        </table>
        <p>Let this site talk to Ollama, then quit and reopen Ollama:</p>
        <pre>{`# Windows (PowerShell)
setx OLLAMA_ORIGINS "${origin}"
# macOS
launchctl setenv OLLAMA_ORIGINS "${origin}"
# Linux (systemd): add Environment="OLLAMA_ORIGINS=${origin}" with
sudo systemctl edit ollama`}</pre>
        <p className="lc-note">LM Studio or llama.cpp work too: start their server with CORS on and put its address (ending in /v1) above.</p>
      </section>

      <section className="lc-card">
        <h2>2. Stills: ComfyUI and Z-Image Turbo</h2>
        <p>
          Install <a href="https://www.comfy.org/download" target="_blank" rel="noopener">ComfyUI</a> (the desktop app, or the portable build). Put these files in its <code>models</code> folders (about 20 GB; 16 GB of graphics memory or more). Z-Image Turbo is free for commercial use.
        </p>
        <Files list={MODELS.zimage} />
        <p className="lc-note">On 8 to 12 GB, FLUX.1 schnell (the fp8 checkpoint in <code>models/checkpoints</code>) works too.</p>
        <p>Start ComfyUI so this site may send it work:</p>
        <pre>{`python main.py --enable-cors-header "${origin}"`}</pre>
        <p className="lc-note">In the desktop app, look under Settings, Server-Config for the CORS header and set it to {origin}; if your version has no such setting, use the portable build with the command above.</p>
      </section>

      <section className="lc-card">
        <h2>3. Clips: Wan 2.2</h2>
        <p>
          <b>Best (24 GB or more, about 1 to 2 minutes a clip on a 4090):</b> the 14B image-to-video pair films from each scene&apos;s still to the next one, so the joins are invisible. The two 4-step files make it about seven times faster.
        </p>
        <Files list={MODELS.wan14} />
        <p>
          <b>Smaller cards (8 to 16 GB, a few minutes a clip):</b> the 5B model films forward from each still.
        </p>
        <Files list={MODELS.wan5} />
      </section>

      <section className="lc-card">
        <h2>4. Build</h2>
        <p>
          Use Chrome or Edge, and allow access to your local network if the browser asks. Build your site from the <Link href="/">home page</Link>, then in the editor open <b>Your media</b>, then <b>Or use AI on your own computer</b>, and press <b>Make the film on my computer</b> or <b>Rewrite on my computer</b>. Each scene&apos;s still appears as it is painted, and the clips take their place as they finish. Keep the tab open until the bar at the top says the film is ready.
        </p>
        <p className="lc-note">Prefer to run the whole builder on your machine? <code>git clone</code> the project, <code>npm install</code>, <code>npm run dev</code>, and use <code>http://localhost:3000</code> as the origin in steps 1 and 2.</p>
      </section>
    </main>
  );
}
