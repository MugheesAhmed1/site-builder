"""Free AI film for site-builder, on Modal's free monthly GPU credit.

Two open models, the same ones the free Hugging Face path uses, run on our own Modal workspace
so a film no longer waits on a shared queue or a few minutes of free GPU a day:

- Stills: Z-Image Turbo (Tongyi-MAI, Apache 2.0), 1280 x 720, 8 steps.
- Moves: Wan 2.2 image-to-video A14B (Wan-AI, Apache 2.0) with the Lightx2v step-distill LoRA
  fused in, from a start frame to an end frame, 81 frames at 16 fps (5 s). Both experts run in
  fp8 on one L40S.

Our Vercel routes (app/api/cloud/*) call the web API at the bottom with Modal proxy-auth headers
(Modal-Key / Modal-Secret). Every call is a job: POST returns {"job": id} at once, and
GET /jobs/<id> answers 202 until the file is ready. A monthly GPU budget (BUDGET_SECONDS) keeps
the work inside the free credit.

Setup and deploy: docs/FREE-GPU.md. In short:
    modal run gpu/film_app.py::prepare      # once: downloads the models and fuses the LoRA
    modal deploy gpu/film_app.py            # the web API; prints its https://...modal.run address
"""

import base64
import datetime as _dt
import io
import os
import time

import modal

APP_NAME = "site-builder-film"
app = modal.App(APP_NAME)

ROOT = "/models"
volume = modal.Volume.from_name("site-builder-models", create_if_missing=True)
usage = modal.Dict.from_name("site-builder-film-usage", create_if_missing=True)

# Models, pinned to the commits read on 2026-12-22.
STILL_REPO, STILL_REV = "Tongyi-MAI/Z-Image-Turbo", "f332072aa78be7aecdf3ee76d5c247082da564a6"
WAN_REPO, WAN_REV = "Wan-AI/Wan2.2-I2V-A14B-Diffusers", "596658fd9ca6b7b71d5057529bbf319ecbc61d74"
# The official repo keeps both experts in fp32 (57 GB each); this copy holds the same weights in bf16.
WAN_BF16_REPO, WAN_BF16_REV = "cbensimon/Wan2.2-I2V-A14B-bf16-Diffusers", "1f424b0caf6617cfb63822bb0298331bcf44e0e1"
LORA_REPO, LORA_REV = "Kijai/WanVideo_comfy", "8260d429d19fd7a72304cad059160b95d843913f"
LORA_FILE = "Lightx2v/lightx2v_I2V_14B_480p_cfg_step_distill_rank128_bf16.safetensors"
# Wan 2.2 with the LoRA fused in, saved once by prepare() so a cold start only loads it.
FUSED = f"{ROOT}/wan22-i2v-lightx2v"

# Modal's Starter plan gives $30 of credit a month. An L40S hour is $1.99, and its container's CPU
# and memory bring a busy hour to about $2.60 (measured while filming the library), so 9 GPU hours
# (about $24) leaves room for the web API. Each GPU start (loading and its final idle wait) and each
# still or clip adds its time; new jobs are refused once the month's budget is used.
BUDGET_SECONDS = 9 * 3600
# A second guard against a flood of requests: at most this many jobs a day.
JOBS_PER_DAY = 400

GPU = "L40S"
# Seconds a GPU stays up with nothing to do before it shuts down. Billed too, so each start adds it
# to the month's count once (every container ends with one such wait).
STILL_IDLE = 90
CLIP_IDLE = 120
STILL_SIZES = {(1280, 720), (720, 1280), (1024, 1024)}
# "720p-tall" films the upright phone version of a library film (gpu/tall.py).
CLIP_SIZES = {"480p": (832, 480), "720p": (1280, 720), "720p-tall": (720, 1280)}
CLIP_FRAMES = 81  # Wan wants 4k + 1 frames: 81 at 16 fps is the 5 s the site's reel expects.
CLIP_FPS = 16
CLIP_STEPS = 6
MAX_IMAGE_BYTES = 3_000_000
# Vercel passes a file on only up to 4.5 MB.
MAX_CLIP_BYTES = 4_000_000

# Wan's own recommended negative prompt, plus words and logos. Unused while guidance is 1 (the
# step-distilled model needs none); kept for a run with guidance above 1.
NEGATIVE = (
    "色调艳丽, 过曝, 静态, 细节模糊不清, 字幕, 风格, 作品, 画作, 画面, 静止, 整体发灰, 最差质量, 低质量, "
    "JPEG压缩残留, 丑陋的, 残缺的, 多余的手指, 画得不好的手部, 画得不好的脸部, 畸形的, 毁容的, 形态畸形的肢体, "
    "手指融合, 静止不动的画面, 杂乱的背景, 三条腿, 背景人很多, 倒着走, text, watermark, logo"
)

gpu_image = (
    modal.Image.debian_slim(python_version="3.11")
    # The set the public Wan 2.2 fp8 Space runs on, known to work together.
    .uv_pip_install(
        "torch==2.11.0",
        "torchvision==0.26.0",
        "torchao==0.17.0",
        "diffusers==0.38.0",
        "transformers==4.57.6",
        "accelerate==1.13.0",
        "peft==0.19.1",
        "huggingface-hub==0.36.0",
        "safetensors",
        "sentencepiece",
        "ftfy",
        "pillow",
        "imageio==2.37.0",
        "imageio-ffmpeg==0.6.0",
    )
    # expandable_segments: the video model fills most of the L40S, so memory must not fragment.
    .env({"HF_HOME": f"{ROOT}/hf", "TOKENIZERS_PARALLELISM": "false", "PYTORCH_CUDA_ALLOC_CONF": "expandable_segments:True"})
)
api_image = modal.Image.debian_slim(python_version="3.11").uv_pip_install("fastapi[standard]==0.115.12")


# ----- small pure helpers (tested in gpu/test_film_app.py without a GPU) -----


def month_key(now: _dt.datetime | None = None) -> str:
    return "gpu:" + (now or _dt.datetime.now(_dt.timezone.utc)).strftime("%Y-%m")


def day_key(now: _dt.datetime | None = None) -> str:
    return "jobs:" + (now or _dt.datetime.now(_dt.timezone.utc)).strftime("%Y-%m-%d")


def spend(seconds: float, store=None) -> None:
    """Adds GPU seconds to this month's count (a race between containers only loses a little)."""
    store = usage if store is None else store
    key = month_key()
    store[key] = float(store.get(key, 0.0)) + max(0.0, seconds)


def kind_of(data: bytes) -> str:
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    if data[4:8] == b"ftyp":
        return "video/mp4"
    if data[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    return "application/octet-stream"


def fit(data: bytes, width: int, height: int):
    """The still as an RGB picture of exactly width x height: cropped to the shape, then scaled."""
    from PIL import Image

    img = Image.open(io.BytesIO(data)).convert("RGB")
    w, h = img.size
    want = width / height
    if w / h > want:
        nw = round(h * want)
        img = img.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
    elif w / h < want:
        nh = round(w / want)
        img = img.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
    return img.resize((width, height), Image.LANCZOS)


def mp4(frames, fps: int = CLIP_FPS, crf: int = 20) -> bytes:
    """Frames (T, H, W, 3), floats 0..1 or bytes, as an H.264 MP4 that starts playing at once."""
    import tempfile

    import imageio.v2 as imageio
    import numpy as np

    arr = np.asarray(frames)
    if arr.dtype != np.uint8:
        arr = (np.clip(arr, 0.0, 1.0) * 255.0 + 0.5).astype(np.uint8)
    with tempfile.NamedTemporaryFile(suffix=".mp4") as f:
        w = imageio.get_writer(
            f.name,
            fps=fps,
            codec="libx264",
            quality=None,
            macro_block_size=16,
            pixelformat="yuv420p",
            ffmpeg_params=["-crf", str(crf), "-preset", "slow", "-movflags", "+faststart"],
        )
        for frame in arr:
            w.append_data(frame)
        w.close()
        return open(f.name, "rb").read()


# ----- one-time setup -----


def _fuse() -> None:
    """Wan 2.2 A14B (bf16) with the Lightx2v step-distill LoRA fused in, saved to the volume.
    Runs on CPU with plenty of memory: both experts in bf16 are about 56 GB."""
    import shutil

    import torch
    from diffusers import WanImageToVideoPipeline, WanTransformer3DModel
    from huggingface_hub import snapshot_download

    base = snapshot_download(WAN_REPO, revision=WAN_REV, ignore_patterns=["transformer/*", "transformer_2/*", "examples/*", "assets/*"])
    experts = snapshot_download(WAN_BF16_REPO, revision=WAN_BF16_REV)
    t1 = WanTransformer3DModel.from_pretrained(experts, subfolder="transformer", torch_dtype=torch.bfloat16)
    t2 = WanTransformer3DModel.from_pretrained(experts, subfolder="transformer_2", torch_dtype=torch.bfloat16)
    pipe = WanImageToVideoPipeline.from_pretrained(base, transformer=t1, transformer_2=t2, torch_dtype=torch.bfloat16)
    # The recipe of the public "Wan 2.2 14B fast" Space: the LoRA at 3 on the high-noise expert, 1 on the low.
    pipe.load_lora_weights(LORA_REPO, revision=LORA_REV, weight_name=LORA_FILE, adapter_name="lightx2v")
    pipe.load_lora_weights(LORA_REPO, revision=LORA_REV, weight_name=LORA_FILE, adapter_name="lightx2v_2", load_into_transformer_2=True)
    pipe.set_adapters(["lightx2v", "lightx2v_2"], adapter_weights=[1.0, 1.0])
    pipe.fuse_lora(adapter_names=["lightx2v"], lora_scale=3.0, components=["transformer"])
    pipe.fuse_lora(adapter_names=["lightx2v_2"], lora_scale=1.0, components=["transformer_2"])
    pipe.unload_lora_weights()
    tmp = FUSED + ".partial"
    shutil.rmtree(tmp, ignore_errors=True)
    pipe.save_pretrained(tmp, max_shard_size="5GB")
    shutil.rmtree(FUSED, ignore_errors=True)
    os.rename(tmp, FUSED)
    # The bf16 download is no longer needed once fused.
    shutil.rmtree(os.path.join(os.environ["HF_HOME"], "hub", "models--" + WAN_BF16_REPO.replace("/", "--")), ignore_errors=True)
    open(os.path.join(FUSED, "READY"), "w").write(f"{WAN_REV} {WAN_BF16_REV} {LORA_REV}\n")


@app.function(image=gpu_image, volumes={ROOT: volume}, cpu=8.0, memory=114_688, timeout=3 * 3600)
def prepare() -> str:
    """Downloads both models into the volume and fuses the LoRA (about 30 minutes, once)."""
    from huggingface_hub import snapshot_download

    snapshot_download(STILL_REPO, revision=STILL_REV)
    volume.commit()
    if not os.path.exists(os.path.join(FUSED, "READY")):
        _fuse()
        volume.commit()
    return "ready"


# ----- the GPU workers -----


@app.cls(image=gpu_image, gpu=GPU, volumes={ROOT: volume}, timeout=900, scaledown_window=STILL_IDLE, max_containers=1)
class Still:
    @modal.enter()
    def load(self):
        import torch
        from diffusers import ZImagePipeline

        t0 = time.time()
        self.pipe = ZImagePipeline.from_pretrained(STILL_REPO, revision=STILL_REV, torch_dtype=torch.bfloat16).to("cuda")
        spend(time.time() - t0 + STILL_IDLE)

    @modal.method()
    def make(self, prompt: str, seed: int, width: int = 1280, height: int = 720) -> bytes:
        import torch

        t0 = time.time()
        try:
            img = self.pipe(
                prompt=prompt,
                width=width,
                height=height,
                # Z-Image Turbo: 8 real steps (the last of 9 is the end point), no guidance.
                num_inference_steps=9,
                guidance_scale=0.0,
                generator=torch.Generator("cuda").manual_seed(int(seed)),
            ).images[0]
            buf = io.BytesIO()
            img.save(buf, "WEBP", quality=90, method=6)
            return buf.getvalue()
        finally:
            spend(time.time() - t0)


# 32 GiB of RAM: the text encoder (11 GB in bf16) waits there between moves. Memory is billed too.
@app.cls(image=gpu_image, gpu=GPU, volumes={ROOT: volume}, memory=32_768, timeout=1800, scaledown_window=CLIP_IDLE, max_containers=1)
class Clip:
    @modal.enter()
    def load(self):
        import torch
        from diffusers import WanImageToVideoPipeline, WanTransformer3DModel
        from torchao.quantization import Float8DynamicActivationFloat8WeightConfig, quantize_

        class Pipe(WanImageToVideoPipeline):
            # The text encoder waits on the CPU between moves (see make), so the pipeline must not
            # take the device from it.
            @property
            def _execution_device(self):
                return torch.device("cuda")

        t0 = time.time()
        if not os.path.exists(os.path.join(FUSED, "READY")):
            raise RuntimeError("The video model is not prepared yet: run `modal run gpu/film_app.py::prepare` once.")
        # One expert at a time onto the GPU and straight to fp8, so the bf16 pair (56 GB) never
        # has to fit in the L40S's 48 GB at once. Both fp8 experts take about 29 GB.
        experts = []
        for sub in ("transformer", "transformer_2"):
            t = WanTransformer3DModel.from_pretrained(FUSED, subfolder=sub, torch_dtype=torch.bfloat16, device_map="cuda")
            quantize_(t, Float8DynamicActivationFloat8WeightConfig())
            torch.cuda.empty_cache()
            experts.append(t)
            print(f"{sub} in fp8: {torch.cuda.memory_allocated() / 2**30:.1f} GiB on the GPU", flush=True)
        pipe = Pipe.from_pretrained(FUSED, transformer=experts[0], transformer_2=experts[1], torch_dtype=torch.bfloat16)
        pipe.vae.to("cuda")
        torch.cuda.empty_cache()
        self.pipe = pipe
        # The month's budget counts L40S seconds; an H100 second costs about 2.2 of them.
        self.weight = 2.2 if "H100" in torch.cuda.get_device_name() else 1.0
        spend((time.time() - t0 + CLIP_IDLE) * self.weight)

    @modal.method()
    def make(self, first: bytes, last: bytes | None, prompt: str, seed: int, size: str = "480p") -> bytes:
        import torch

        t0 = time.time()
        try:
            width, height = CLIP_SIZES.get(size, CLIP_SIZES["480p"])
            # The text encoder (11 GB) visits the GPU only to read the prompt, which leaves the room
            # the experts need to film. With guidance at 1 there is no negative prompt to read.
            te = self.pipe.text_encoder
            te.to("cuda")
            try:
                with torch.no_grad():
                    embeds, _ = self.pipe.encode_prompt(prompt=prompt, do_classifier_free_guidance=False, max_sequence_length=512, device=torch.device("cuda"))
            finally:
                te.to("cpu")
                torch.cuda.empty_cache()
            frames = self.pipe(
                image=fit(first, width, height),
                last_image=fit(last, width, height) if last else None,
                prompt_embeds=embeds,
                width=width,
                height=height,
                num_frames=CLIP_FRAMES,
                guidance_scale=1.0,
                guidance_scale_2=1.0,
                num_inference_steps=CLIP_STEPS,
                generator=torch.Generator("cuda").manual_seed(int(seed)),
                output_type="np",
            ).frames[0]
            out = mp4(frames)
            # Kept under what Vercel passes on: a busy scene is encoded once more, a little softer.
            for crf in (24, 28):
                if len(out) <= MAX_CLIP_BYTES:
                    break
                out = mp4(frames, crf=crf)
            return out
        finally:
            spend((time.time() - t0) * getattr(self, "weight", 1.0))


# ----- the web API our Vercel routes call -----


def make_api(start_still, start_clip, result_of, store):
    """The FastAPI app, built from four parts so it can be tested without Modal:
    start_still(prompt, seed, w, h) -> job id; start_clip(first, last, prompt, seed, size) -> job id;
    result_of(job) -> bytes, raising TimeoutError while running; store: a dict for the budget."""
    import re

    from fastapi import FastAPI, Request
    from fastapi.responses import JSONResponse, Response

    web = FastAPI(title="site-builder film", docs_url=None, redoc_url=None, openapi_url=None)

    def refuse(status: int, kind: str, error: str):
        return JSONResponse({"ok": False, "kind": kind, "error": error}, status_code=status)

    def room():
        """None when a new job may start, else the refusal."""
        used = float(store.get(month_key(), 0.0))
        if used >= BUDGET_SECONDS:
            return refuse(429, "quota", "This month's free GPU time is used up. It comes back on the 1st.")
        dk = day_key()
        n = int(store.get(dk, 0))
        if n >= JOBS_PER_DAY:
            return refuse(429, "quota", "Today's films are used up. Try again tomorrow.")
        store[dk] = n + 1
        return None

    async def body_of(req: Request):
        try:
            b = await req.json()
            return b if isinstance(b, dict) else None
        except Exception:
            return None

    def text(b: dict, key: str, most: int = 1500) -> str:
        v = b.get(key)
        return v.strip()[:most] if isinstance(v, str) else ""

    def num(b: dict, key: str) -> int:
        try:
            return abs(int(b.get(key) or 0)) % 2**31
        except (TypeError, ValueError):
            return 0

    def picture(b: dict, key: str):
        v = b.get(key)
        if not isinstance(v, str) or not v:
            return None
        try:
            data = base64.b64decode(v, validate=True)
        except Exception:
            return None
        return data if 0 < len(data) <= MAX_IMAGE_BYTES and kind_of(data).startswith("image/") else None

    @web.get("/health")
    def health():
        return {"ok": True, "month": month_key()[4:], "used": round(float(store.get(month_key(), 0.0))), "budget": BUDGET_SECONDS}

    @web.post("/still")
    async def still(req: Request):
        b = await body_of(req)
        if b is None:
            return refuse(400, "refused", "Send JSON")
        prompt = text(b, "prompt")
        w, h = num(b, "width") or 1280, num(b, "height") or 720
        if len(prompt) < 3:
            return refuse(400, "refused", "Say what the still shows")
        if (w, h) not in STILL_SIZES:
            return refuse(400, "refused", "Unknown size")
        no = room()
        if no:
            return no
        return JSONResponse({"ok": True, "job": start_still(prompt, num(b, "seed"), w, h)}, status_code=202)

    @web.post("/clip")
    async def clip(req: Request):
        b = await body_of(req)
        if b is None:
            return refuse(400, "refused", "Send JSON")
        first, last = picture(b, "first"), picture(b, "last")
        prompt, size = text(b, "prompt"), text(b, "size", 8) or "480p"
        if first is None or (b.get("last") and last is None) or len(prompt) < 3:
            return refuse(400, "refused", "Send a first still (an image under 3 MB) and the move")
        if size not in CLIP_SIZES:
            return refuse(400, "refused", "Unknown size")
        no = room()
        if no:
            return no
        return JSONResponse({"ok": True, "job": start_clip(first, last, prompt, num(b, "seed"), size)}, status_code=202)

    @web.get("/jobs/{job}")
    def job(job: str):
        if not re.fullmatch(r"fc-[A-Za-z0-9]{6,64}", job):
            return refuse(400, "refused", "Unknown job")
        try:
            data = result_of(job)
        except TimeoutError:
            return JSONResponse({"ok": True, "pending": True}, status_code=202)
        except Exception as e:  # the job failed, or its result is gone
            return refuse(502, "busy", f"The job failed: {str(e)[:200]}")
        return Response(content=data, media_type=kind_of(data), headers={"cache-control": "no-store"})

    return web


@app.function(image=api_image, scaledown_window=300, timeout=60)
@modal.concurrent(max_inputs=40)
@modal.asgi_app(requires_proxy_auth=True, label=APP_NAME)
def api():
    def result_of(job: str) -> bytes:
        return modal.FunctionCall.from_id(job).get(timeout=0)

    return make_api(
        start_still=lambda p, s, w, h: Still().make.spawn(p, s, w, h).object_id,
        # 720p does not fit the L40S (it ran out of memory in the 2026-12-23 bake-off): those clips
        # run on an H100, which the month's count weighs at its price (see Clip.load).
        start_clip=lambda a, b, p, s, z: (Clip.with_options(gpu="H100") if z.startswith("720p") else Clip)().make.spawn(a, b, p, s, z).object_id,
        result_of=result_of,
        store=usage,
    )
