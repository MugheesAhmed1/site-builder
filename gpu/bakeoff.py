"""Film model bake-off on our Modal workspace (free monthly credit): which way of filming a subject's
two moves looks best on a site, before the whole library is filmed again.

For each subject (default coffee, sneaker, hotel), starting from its library still 1:

- Keyframes by editing: Qwen-Image-Edit-2511 (Qwen, Apache 2.0) turns still 1 into stills 2 and 3
  with the same backdrop, light and lens, so a move no longer has to dissolve one photo into
  another (the library's stills are three separate text-to-image shots).
- Moves, A: Wan 2.2 A14B first-to-last frame, as the library now, but at 1280 x 720 (the deployed
  site-builder-film app's Clip, 81 frames at 16 fps).
- Moves, B: LTX-2.3 distilled (Lightricks, LTX-2 open licence, free under $10M revenue) first-to-last
  frame, 1280 x 704, 121 frames at 24 fps, 8 steps.

Everything comes back to the machine that runs it, in <out>/<subject>/: key-1..3.png and
wan-1/2.mp4, ltx-1/2.mp4. About $3 of credit for three subjects.

    modal run gpu/bakeoff.py::prepare                     # once: downloads the models (CPU only)
    modal run gpu/bakeoff.py --out /mnt/project-files/motion-gap/bakeoff
    modal run gpu/bakeoff.py --only coffee --skip-wan     # one subject, LTX only
"""

import io
import json
import os
import time

import modal

app = modal.App("site-builder-bakeoff")
ROOT = "/models"
volume = modal.Volume.from_name("site-builder-models", create_if_missing=True)

# Pinned to the commits read on 2026-12-23. Neither repo is gated.
EDIT_REPO, EDIT_REV = "Qwen/Qwen-Image-Edit-2511", "6f3ccc0b56e431dc6a0c2b2039706d7d26f22cb9"
LTX_REPO, LTX_REV = "diffusers/LTX-2.3-Distilled-Diffusers", "432e0d3c2d1769aaa4d295f9243f7062bf6b47ee"

image = (
    modal.Image.debian_slim(python_version="3.11")
    .uv_pip_install(
        "torch==2.11.0",
        "torchvision==0.26.0",
        "diffusers==0.43.0",
        "transformers==5.27.1",
        "accelerate==1.13.0",
        "huggingface-hub>=1.32,<2",
        "safetensors>=0.8.0",
        "sentencepiece",
        "pillow",
        "imageio==2.37.0",
        "imageio-ffmpeg==0.6.0",
    )
    .env({"HF_HOME": f"{ROOT}/hf", "TOKENIZERS_PARALLELISM": "false", "PYTORCH_CUDA_ALLOC_CONF": "expandable_segments:True"})
)

# The same words the site adds to every move (lib/cloud-ai.ts), and what an edit must keep.
MOTION = "slow motion, locked-off camera, smooth continuous movement, photorealistic"
KEEP = (
    "Keep exactly the same backdrop colour and texture, the same lighting direction and softness, the same camera angle, "
    "lens and framing, and the same colour grade. Change only this: "
)


def mp4(frames, fps: float, crf: int = 18) -> bytes:
    """uint8 frames (F, H, W, 3) to an H.264 MP4 that every browser plays."""
    import tempfile

    import imageio.v3 as iio

    with tempfile.NamedTemporaryFile(suffix=".mp4") as f:
        iio.imwrite(f.name, frames, fps=fps, codec="libx264", pixelformat="yuv420p", macro_block_size=16, output_params=["-crf", str(crf), "-preset", "slow", "-movflags", "+faststart"])
        return open(f.name, "rb").read()


@app.function(image=image, volumes={ROOT: volume}, cpu=8.0, memory=32_768, timeout=3 * 3600)
def prepare() -> str:
    """Downloads both models into the shared volume, so no GPU waits on a download."""
    from huggingface_hub import snapshot_download

    t = time.time()
    for repo, rev in ((EDIT_REPO, EDIT_REV), (LTX_REPO, LTX_REV)):
        snapshot_download(repo, revision=rev, max_workers=16)
        volume.commit()
    return f"models ready in {time.time() - t:.0f} s"


@app.cls(image=image, gpu="H100", volumes={ROOT: volume}, memory=65_536, timeout=1800, scaledown_window=60, max_containers=1)
class Edit:
    @modal.enter()
    def load(self):
        import torch
        from diffusers import QwenImageEditPlusPipeline

        self.pipe = QwenImageEditPlusPipeline.from_pretrained(EDIT_REPO, revision=EDIT_REV, torch_dtype=torch.bfloat16).to("cuda")
        self.pipe.set_progress_bar_config(disable=True)

    @modal.method()
    def make(self, still: bytes, change: str, seed: int, width: int = 1280, height: int = 720) -> bytes:
        import torch
        from PIL import Image

        src = Image.open(io.BytesIO(still)).convert("RGB").resize((width, height), Image.LANCZOS)
        out = self.pipe(
            image=[src],
            prompt=KEEP + change,
            negative_prompt="text, logo, watermark, blurry, low quality, different background, different lighting",
            true_cfg_scale=4.0,
            num_inference_steps=40,
            width=width,
            height=height,
            generator=torch.Generator("cuda").manual_seed(seed),
        ).images[0]
        buf = io.BytesIO()
        out.save(buf, "PNG")
        return buf.getvalue()


@app.cls(image=image, gpu="H100", volumes={ROOT: volume}, memory=98_304, timeout=3600, scaledown_window=60, max_containers=1)
class Ltx:
    @modal.enter()
    def load(self):
        import torch
        from diffusers import LTX2ConditionPipeline

        self.pipe = LTX2ConditionPipeline.from_pretrained(LTX_REPO, revision=LTX_REV, torch_dtype=torch.bfloat16)
        # The 22B video model and the 12B text encoder do not fit the GPU together: each comes in
        # for its turn.
        self.pipe.enable_model_cpu_offload()
        self.pipe.vae.enable_tiling()
        self.pipe.set_progress_bar_config(disable=True)

    @modal.method()
    def make(self, first: bytes, last: bytes, prompt: str, seed: int, width: int = 1280, height: int = 704, frames: int = 121) -> bytes:
        import numpy as np
        import torch
        from diffusers.pipelines.ltx2.pipeline_ltx2_condition import LTX2VideoCondition
        from diffusers.pipelines.ltx2.utils import DISTILLED_SIGMA_VALUES
        from PIL import Image

        def pic(b: bytes):
            return Image.open(io.BytesIO(b)).convert("RGB").resize((width, height), Image.LANCZOS)

        t = time.time()
        out = self.pipe(
            conditions=[LTX2VideoCondition(frames=pic(first), index=0, strength=1.0), LTX2VideoCondition(frames=pic(last), index=-1, strength=1.0)],
            prompt=prompt,
            width=width,
            height=height,
            num_frames=frames,
            frame_rate=24.0,
            num_inference_steps=len(DISTILLED_SIGMA_VALUES),
            sigmas=DISTILLED_SIGMA_VALUES,
            guidance_scale=1.0,
            generator=torch.Generator("cuda").manual_seed(seed),
            output_type="np",
            return_dict=False,
        )
        video = np.asarray(out[0][0])
        if video.dtype != np.uint8:
            video = (np.clip(video, 0, 1) * 255).round().astype(np.uint8)
        print(f"ltx {width}x{height} {frames} frames in {time.time() - t:.0f} s")
        return mp4(video, 24.0)


@app.local_entrypoint()
def main(out: str = "bakeoff", only: str = "coffee,sneaker,hotel", skip_wan: bool = False, skip_ltx: bool = False, seed: int = 7):
    lib = json.load(open("lib/film-library.json"))["films"]
    wan = None if skip_wan else modal.Cls.from_name("site-builder-film", "Clip")()
    for sid in [s for s in only.split(",") if s]:
        film = lib[sid]
        d = os.path.join(out, sid)
        os.makedirs(d, exist_ok=True)
        save = lambda name, data: open(os.path.join(d, name), "wb").write(data)  # noqa: E731
        # Keyframe 1 is the library's own still; 2 and 3 are edits of it.
        still1 = open(f"public/films/{sid}/still-1.webp", "rb").read()
        from PIL import Image

        buf = io.BytesIO()
        Image.open(io.BytesIO(still1)).convert("RGB").save(buf, "PNG")
        keys = [buf.getvalue()]
        save("key-1.png", keys[0])
        for i in (1, 2):
            t = time.time()
            keys.append(Edit().make.remote(still1, film["stills"][i], seed + i))
            save(f"key-{i + 1}.png", keys[-1])
            print(sid, f"key {i + 1} in {time.time() - t:.0f} s")
        for i in (0, 1):
            prompt = f"{film['moves'][i]}, {MOTION}"
            if wan:
                t = time.time()
                save(f"wan-{i + 1}.mp4", wan.make.remote(keys[i], keys[i + 1], prompt, seed, "720p"))
                print(sid, f"wan move {i + 1} in {time.time() - t:.0f} s")
            if not skip_ltx:
                t = time.time()
                save(f"ltx-{i + 1}.mp4", Ltx().make.remote(keys[i], keys[i + 1], prompt, seed))
                print(sid, f"ltx move {i + 1} in {time.time() - t:.0f} s")
    print("done:", out)
