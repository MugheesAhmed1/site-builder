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
  const [kaggle, setKaggle] = useState(false);
  useEffect(() => {
    setOrigin(location.origin);
    // The Kaggle notebook's live link: /local?comfy=<card 1>&comfy2=<card 2>. Keep the addresses and check at once.
    const q = new URLSearchParams(location.search);
    const a = q.get("comfy");
    if (a && /^https:\/\/[a-z0-9-]+\.trycloudflare\.com\/?$/i.test(a)) {
      const b = q.get("comfy2") ?? "";
      const n = { ...loadSettings(), comfy: a, comfy2: /^https:\/\/[a-z0-9-]+\.trycloudflare\.com\/?$/i.test(b) ? b : "", quality: loadSettings().quality === "light" ? ("fast" as const) : loadSettings().quality };
      saveSettings(n);
      setS(n);
      setKaggle(true);
      history.replaceState(null, "", "/local");
      setBusy(true);
      Promise.all([llmStatus(n), comfyStatus(n)]).then(([x, y]) => {
        setLlm(x);
        setComfy(y);
        setBusy(false);
      });
      return;
    }
    setS(loadSettings());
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
            <span>Second ComfyUI (optional)</span>
            <input value={s.comfy2} onChange={(e) => put({ comfy2: e.target.value })} placeholder="Empty: one ComfyUI does everything" spellCheck={false} />
          </label>
          <label>
            <span>Picture size</span>
            <select value={s.quality} onChange={(e) => put({ quality: e.target.value as LocalSettings["quality"] })}>
              <option value="light">Light: old or small cards, 2 to 6 GB (GTX 960M)</option>
              <option value="fast">Fast: clips 832 × 480 (Kaggle, 8 GB or more)</option>
              <option value="best">Best: 1280 × 720 (24 GB or more)</option>
            </select>
          </label>
        </div>
        <button className="lc-primary" onClick={check} disabled={busy}>
          {busy ? "Checking" : "Check now"}
        </button>
        {kaggle && <p className="lc-note">Connected to your Kaggle notebook{s.comfy2 ? " (two cards: one paints, then both film at once)" : ""}. Keep its tab open while you build. Words still come from your own computer if Ollama is running; otherwise our rules write them.</p>}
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
              {ok(!!comfy.clip)} {comfy.clip ? (comfy.clip.kind === "wan14" ? `Wan 2.2 14B, start to end frame${comfy.clip.loraHigh || comfy.clip.distilled ? ", 4-step" : ""}` : comfy.clip.kind === "wan5" ? "Wan 2.2 5B, from the start frame" : "LTX-Video 2B, from the start frame (light)") : comfy.ok ? "Add a video model (step 3). Without one the scenes stay still." : ""}
            </dd>
          </dl>
        )}
        {comfy?.still && !llm?.ok && <p className="lc-note">Pictures are ready. Without a language model the words stay our own draft, which is fine.</p>}
        {llm?.ok && comfy?.still && <p className="lc-note">All set. Build your site, then in the editor open <b>Your media</b> and press <b>Make the film on my computer</b>.</p>}
      </section>

      <section className="lc-card" id="kaggle">
        <h2>No graphics card? Kaggle&apos;s free ones</h2>
        <p>
          Kaggle gives every account about 30 free hours a week on two NVIDIA T4 cards. Our notebook installs ComfyUI there with Z-Image Turbo for the stills and Wan 2.2 14B (the 4-step version) for the clips, the closest free match to paid video tools. It costs nothing; it is slower than a paid service, about 25 to 40 minutes for one site&apos;s film.
        </p>
        <ol className="lc-steps">
          <li>Make a free account at <a href="https://www.kaggle.com" target="_blank" rel="noopener">kaggle.com</a> and verify your phone number (Settings, Phone verification). Kaggle needs it before a notebook may use the internet or a graphics card.</li>
          <li><a href="/kits/site-builder-film.ipynb" download>Download our notebook</a>. On Kaggle press Create, New Notebook, then File, Import Notebook, and pick the file.</li>
          <li>In the panel on the right, Session options: Accelerator <b>GPU T4 x2</b>, Internet <b>on</b>.</li>
        </ol>
        <p><b>Way 1, film job (recommended):</b> in the editor, Your media, press <b>Copy film job for Kaggle</b> and paste it into the notebook&apos;s first code cell. Press <b>Save Version</b>, choose <b>Save &amp; Run All</b>, and close the tab if you like. When the version has finished, open its Output, download the zip, and press <b>Add the film from Kaggle</b> in the editor.</p>
        <p><b>Way 2, live:</b> leave the cell empty and press <b>Run All</b>. The last cell prints a link to this page; open it, and the builder sends its work straight to the two cards (one paints the stills, then both film at once). Keep the Kaggle tab open, and stop the session when you are done so it does not use up your hours.</p>
        <p className="lc-note">The first run downloads about 40 GB of models (Kaggle&apos;s network is fast: a few minutes) and they are fetched again each session. Kaggle&apos;s rules are its own: use it for your own sites, and keep within its weekly hours.</p>
      </section>

      <section className="lc-card" id="light">
        <h2>Old or small graphics card (2 to 6 GB, such as a GTX 960M)</h2>
        <p>
          It works, slowly, with smaller models: Z-Image Turbo in a 4-bit file for the stills and LTX-Video 2B for the clips, plus a small model for the words. On Windows, <a href="/kits/setup-light.ps1" download>download our setup script</a> and run it in PowerShell; it installs everything into one folder (about 20 GB with the tools) and makes <code>start-comfyui.bat</code>.
        </p>
        <pre>{`powershell -ExecutionPolicy Bypass -File "$HOME\\Downloads\\setup-light.ps1"`}</pre>
        <p>Then double-click <code>start-comfyui.bat</code>, set Picture size to <b>Light</b> above, and press Check now.</p>
        <p className="lc-note">
          What to expect on a GTX 960M: a still takes about 3 to 8 minutes and a clip about 5 to 15 minutes, so one site&apos;s film is about half an hour to an hour. Clips are shorter and softer than Wan 2.2 (4 seconds from the start frame, 768 × 416). Maxwell cards need PyTorch 2.14 with CUDA 12.6, the last build that supports them (the script installs it) and the latest NVIDIA driver your card gets. For the best film use Kaggle; the laptop is for words and quick stills.
        </p>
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
            <tr><td>Under 8 GB, or no card</td><td><code>ollama pull qwen3:4b</code> (runs on the processor too)</td></tr>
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
