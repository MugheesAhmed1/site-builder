"""Films the library again the way the bake-off chose (gpu/bakeoff.py, 2026-12-23), on our Modal
workspace's free monthly credit:

- Keyframes by editing: still 1 stays the library's own (Z-Image, already checked for brand marks);
  stills 2 and 3 are Qwen-Image-Edit-2511 edits of it, so the backdrop, light and lens hold through
  the whole film instead of drifting between three separate shots.
- Moves: Wan 2.2 A14B first-to-last frame at 1280 x 720 (the deployed site-builder-film Clip, on an
  H100 because 720p does not fit its L40S), 81 frames at 16 fps.
- Checks, each with one retake: an edit whose backdrop drifts from still 1 is made again, and a move
  that cross-fades (part of the picture is only a blend of how it looked a moment before and a
  moment after: a ghost) is filmed again. The better of the two is kept.

The shot lists come from gpu/refilm-shots.json (the site's own, lib/film-library.ts libraryJobs).
Results are kept in the volume (refilm/<subject>/) and copied to <out>/<subject>/: still-1..3.png,
move-1/2.mp4 and report.json. About $0.70 of credit a subject.

    modal run gpu/refilm.py --out /mnt/project-files/motion-gap/refilm
    modal run gpu/refilm.py --only hotel --reuse "coffee:key-2,key-3,move-1"
    modal run gpu/refilm.py --only fitness --redo "fitness:still-3.png,move-2.mp4"

--tall films the upright phone version of installed films instead (720 x 1280, results in
refilm-tall/<subject>/): the landscape stills are cut to the part that holds the subject in all
three (720 to 1000 px wide), Qwen fills in the backdrop above and below it, and Wan films the moves between them. All
three use the same square, so the camera stays still. It reads the stills from --inputs (public/films by default).

    modal run gpu/refilm.py --tall --only coffee,honey --out /mnt/project-files/motion-gap/tall

First pilot (2027-01-01, coffee, honey, dental, about $3.40): none usable. With a part per still
the moves cut or dissolved into the last still, stretched edge rows left smears in the bands, and
Qwen redrew the middle in 7 of 9 stills. This version fixes those, but the landscape shot lists put
the subject at two thirds of the width by the last still, so one part that holds every still is
often 1000 px wide and the subject ends up small in a mostly empty frame. Upright films likely need
shot lists of their own (subject centred, moving up and down) rather than crops of these.

--reuse takes a subject's files from an earlier bake-off run (bakeoff/<subject>/ in the volume:
key-N.png, and wan-N.mp4 as move-N.mp4) when its shot list has not changed; they are checked like
new ones.
"""

import io
import json
import os
import tempfile
import time

import modal

app = modal.App("site-builder-refilm")
ROOT = "/models"
volume = modal.Volume.from_name("site-builder-models", create_if_missing=True)

EDIT_REPO, EDIT_REV = "Qwen/Qwen-Image-Edit-2511", "6f3ccc0b56e431dc6a0c2b2039706d7d26f22cb9"

image = (
    modal.Image.debian_slim(python_version="3.11")
    .uv_pip_install(
        "torch==2.11.0",
        "torchvision==0.26.0",
        "diffusers==0.43.0",
        "transformers==5.27.1",
        "accelerate==1.13.0",
        "huggingface-hub>=2.4,<3",
        "safetensors>=0.8.0",
        "sentencepiece",
        "pillow",
        "numpy",
    )
    .uv_pip_install("av==18.1.1")  # 19.x needs Python 3.12
    .env({"HF_HOME": f"{ROOT}/hf", "TOKENIZERS_PARALLELISM": "false", "PYTORCH_CUDA_ALLOC_CONF": "expandable_segments:True"})
)

# The same words the site adds to every move (lib/cloud-ai.ts).
MOTION = "slow motion, locked-off camera, smooth continuous movement, photorealistic"
KEEP = (
    "Keep exactly the same backdrop colour and texture, the same lighting direction and softness, the same camera angle, "
    "lens and framing, and the same colour grade. No text, no logos, no brand marks. Change only this: "
)
RESULTS = f"{ROOT}/refilm"
TALL_RESULTS = f"{ROOT}/refilm-tall"
# The phone version: 720 x 1280, the part of the landscape still that holds the subject in the middle.
TALL_W, TALL_H = 720, 1280
OUTPAINT = (
    "This is one photo with soft blurred bands at the top and bottom. Replace the blurred bands with the rest of the same photo: "
    "continue the same seamless backdrop, the same floor, light and shadows, and any part of the subject that the bands cut off, "
    "so it reads as one tall photo. Keep the sharp middle exactly as it is. No text, no logos, no brand marks, nothing new."
)
BAKEOFF = f"{ROOT}/bakeoff"
CHUNK = 1 << 20
# Limits, measured on the bake-off: clean edits drift 1 to 3 (of 255) at the corners, clean moves
# score 0 to 0.6 ghost patches, cross-fades 7 to 15.
MAX_DRIFT = 10.0
MAX_GHOST = 2.5


# ----- checks (numpy only, so they run anywhere) -----


def grey(img, w: int = 160):
    import numpy as np
    from PIL import Image

    img = img.convert("L")
    return np.asarray(img.resize((w, round(img.height * w / img.width))), dtype=np.float32)


def drift(a: bytes, b: bytes) -> float:
    """How far the backdrop moved between two stills: mean colour change of the four corners."""
    import numpy as np
    from PIL import Image

    def corners(data: bytes):
        x = np.asarray(Image.open(io.BytesIO(data)).convert("RGB").resize((320, 180)), dtype=np.float32)
        return np.stack([x[:22, :40], x[:22, -40:], x[-22:, :40], x[-22:, -40:]]).reshape(4, -1, 3).mean(axis=1)

    return float(np.abs(corners(a) - corners(b)).mean())


def video_frames(data: bytes):
    import av
    import numpy as np

    with tempfile.NamedTemporaryFile(suffix=".mp4") as f:
        f.write(data)
        f.flush()
        with av.open(f.name) as box:
            return np.stack([grey(fr.to_image()) for fr in box.decode(video=0)])


def ghost(data: bytes, patch: int = 10) -> float:
    """Cross-fade patches per window of the move: patches that change a lot, but whose middle frame
    is just a blend of the window's two ends (a ghost) instead of something moving."""
    import numpy as np

    f = video_frames(data)
    n, h, w = f.shape
    span = max(8, n // 5)
    hits = 0
    for s in range(0, n - span, max(1, span // 3)):
        a, b, mid = f[s], f[s + span], f[s + span // 2]
        for y in range(0, h - patch + 1, patch):
            for x in range(0, w - patch + 1, patch):
                pa, pb, pm = (v[y : y + patch, x : x + patch].ravel() for v in (a, b, mid))
                d = pb - pa
                dn = float(d @ d)
                if dn / pa.size < 400:  # too little change to tell
                    continue
                al = float(np.clip((pm - pa) @ d / dn, 0, 1))
                res = pm - (pa + al * d)
                if 0.25 < al < 0.75 and np.sqrt(res @ res / dn) < 0.12:
                    hits += 1
    return hits / (n / span)


# ----- the phone version (numpy and Pillow only) -----


def tall_window(imgs, widest: int = 1000) -> tuple[int, int]:
    """The part of the stills the phone version shows, as (x0, width), the full height: wide
    enough (720 px at least, at most widest) to hold the subject in all three stills, so one part
    serves the whole film and its moves film a still camera, not a pan the prompt forbids (the
    first pilot's part per still made Wan cut or dissolve). Seamless backdrops are smooth, so the
    subject is where the detail is (as in gpu/focus.py)."""
    import numpy as np
    from PIL import Image, ImageFilter

    w = imgs[0].width
    if w <= TALL_W:
        return 0, w
    ends = []
    for img in imgs:
        a = np.asarray(img.convert("L").resize((320, 180), Image.BILINEAR).filter(ImageFilter.GaussianBlur(1.0)), dtype=np.float32)
        g = np.hypot(np.abs(np.diff(a, axis=1))[:-1], np.abs(np.diff(a, axis=0))[:, :-1])
        g[: int(g.shape[0] * 0.05)] = 0
        g = np.where(g > max(6.0, float(np.percentile(g, 97)) * 0.35), g, 0)
        cols = g.sum(0)
        if cols.sum() <= 0:
            continue
        c = np.cumsum(cols) / cols.sum()
        k = w / cols.size
        ends.append((np.searchsorted(c, 0.04) * k, (np.searchsorted(c, 0.96) + 1) * k))
    if not ends:
        return (w - TALL_W) // 2, TALL_W
    lo, hi = min(e[0] for e in ends), max(e[1] for e in ends)
    cw = int(min(widest, w, max(TALL_W, (hi - lo) * 1.1)))
    return int(min(max(0, round((lo + hi) / 2 - cw / 2)), w - cw)), cw


def tall_canvas(img, x0: int, cw: int = TALL_W):
    """The still's part (x0, width cw) scaled to 720 across on a 720 x 1280 page, with the bands
    above and below it painted in the backdrop's own colours (the median of its top and bottom 40
    rows, smoothed across), so nothing the edge cuts through (a pour, a jar) is smeared into them:
    the picture Qwen is asked to finish. Returns the page and where the still's part sits on it."""
    import numpy as np
    from PIL import Image

    img = img.convert("RGB")
    mh = round(TALL_W * img.height / cw)
    part = img.crop((x0, 0, x0 + cw, img.height)).resize((TALL_W, mh), Image.LANCZOS)
    a = np.asarray(part, dtype=np.float32)
    top = (TALL_H - mh) // 2

    def band(rows, n):
        row = np.median(rows, axis=0)  # one colour per column
        k = 181
        pad = np.pad(row, ((k // 2, k // 2), (0, 0)), mode="edge")
        row = np.stack([np.convolve(pad[:, c], np.ones(k) / k, "valid") for c in range(3)], axis=1)
        return np.repeat(row[None], n, axis=0)

    page = np.zeros((TALL_H, TALL_W, 3), np.float32)
    page[:top] = band(a[:40], top)
    page[top + mh :] = band(a[-40:], TALL_H - top - mh)
    page[top : top + mh] = a
    return Image.fromarray(page.round().clip(0, 255).astype(np.uint8)), (top, top + mh)


def keep_middle(made, canvas, part: tuple[int, int], feather: int = 48):
    """The finished page with the still's own part put back where Qwen kept it in place (so the
    subject is the reviewed one), blended in over feather px; as made where Qwen moved it."""
    import numpy as np
    from PIL import Image

    top, bot = part
    m = np.asarray(made.convert("RGB").resize((TALL_W, TALL_H)), dtype=np.float32)
    c = np.asarray(canvas.convert("RGB"), dtype=np.float32)
    if float(np.abs(m[top + feather : bot - feather] - c[top + feather : bot - feather]).mean()) > 8:
        return made.convert("RGB").resize((TALL_W, TALL_H)), False
    a = np.zeros((TALL_H, 1, 1), np.float32)
    ramp = np.linspace(0, 1, feather, dtype=np.float32)[:, None, None]
    a[top : top + feather] = ramp
    a[top + feather : bot - feather] = 1
    a[bot - feather : bot] = ramp[::-1]
    return Image.fromarray((m * (1 - a) + c * a).round().clip(0, 255).astype(np.uint8)), True


# ----- GPU -----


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
            negative_prompt="text, logo, brand mark, watermark, blurry, low quality, different background, different lighting",
            true_cfg_scale=4.0,
            num_inference_steps=40,
            width=width,
            height=height,
            generator=torch.Generator("cuda").manual_seed(seed),
        ).images[0]
        buf = io.BytesIO()
        out.save(buf, "PNG")
        return buf.getvalue()

    @modal.method()
    def outpaint(self, still: bytes, window: tuple[int, int], seed: int) -> tuple[bytes, dict]:
        """A landscape still as its upright phone version (720 x 1280), from its part (x0, width)."""
        import torch
        from PIL import Image

        src = Image.open(io.BytesIO(still)).convert("RGB")
        page, part = tall_canvas(src, *window)
        made = self.pipe(
            image=[page],
            prompt=OUTPAINT,
            negative_prompt="blur, smear, streaks, stretched pixels, text, logo, brand mark, watermark, frame, border, split image, collage",
            true_cfg_scale=4.0,
            num_inference_steps=40,
            width=TALL_W,
            height=TALL_H,
            generator=torch.Generator("cuda").manual_seed(seed),
        ).images[0]
        out, kept = keep_middle(made, page, part)
        buf = io.BytesIO()
        out.save(buf, "PNG")
        return buf.getvalue(), {"window": list(window), "kept_middle": kept}


@app.function(image=image, volumes={ROOT: volume}, cpu=2.0, memory=4096, timeout=3 * 3600)
def film_tall(sid: str, moves: list[str], stills: list[bytes], seed: int) -> dict:
    """One subject's phone version, checked like the landscape one, kept in refilm-tall/<sid>/."""
    d = os.path.join(TALL_RESULTS, sid)
    os.makedirs(d, exist_ok=True)
    path = lambda name: os.path.join(d, name)  # noqa: E731
    have = lambda name: os.path.exists(path(name)) and os.path.getsize(path(name)) > 0  # noqa: E731
    report_path = path("report.json")
    report = json.load(open(report_path)) if os.path.exists(report_path) else {}

    def save(name: str, data: bytes, note: dict):
        open(path(name), "wb").write(data)
        report[name] = note
        json.dump(report, open(report_path, "w"), indent=1)
        volume.commit()

    from PIL import Image

    window = tall_window([Image.open(io.BytesIO(b)) for b in stills])
    keys: list[bytes] = []
    for i in range(3):
        name = f"still-{i + 1}.png"
        if have(name) and name in report:
            keys.append(open(path(name), "rb").read())
            continue
        takes: list[tuple[bytes, dict]] = []
        while True:
            t = time.time()
            takes.append(Edit().outpaint.remote(stills[i], window, seed + i + 10 * len(takes)))
            print(sid, "tall", name, f"in {time.time() - t:.0f} s", flush=True)
            # Still 1 sets the backdrop; the others keep to it.
            scores = [drift(keys[0], k) if keys else 0.0 for k, _ in takes]
            best = min(range(len(takes)), key=lambda j: scores[j])
            if scores[best] <= MAX_DRIFT or len(takes) >= 2:
                break
        data, note = takes[best]
        save(name, data, {**note, "drift": round(scores[best], 2), "takes": len(takes), "all": [round(s, 2) for s in scores]})
        keys.append(data)

    wan = modal.Cls.from_name("site-builder-film", "Clip").with_options(gpu="H100")()
    for i in (0, 1):
        name = f"move-{i + 1}.mp4"
        if have(name) and "ghost" in report.get(name, {}):
            continue
        prompt = f"{moves[i]}, {MOTION}"
        takes = []
        while True:
            t = time.time()
            takes.append(wan.make.remote(keys[i], keys[i + 1], prompt, seed + 100 * len(takes), "720p-tall"))
            print(sid, "tall", name, f"filmed in {time.time() - t:.0f} s", flush=True)
            scores = [ghost(m) for m in takes]
            best = min(range(len(takes)), key=lambda j: scores[j])
            if scores[best] <= MAX_GHOST or len(takes) >= 2:
                break
        save(name, takes[best], {"ghost": round(scores[best], 2), "takes": len(takes), "all": [round(s, 2) for s in scores], "prompt": prompt})
    return report


@app.function(image=image, volumes={ROOT: volume}, cpu=2.0, memory=4096, timeout=3 * 3600)
def film_subject(sid: str, shots: dict, still1: bytes, seed: int, reuse: list[str]) -> dict:
    """One subject's keyframes and moves, checked, kept in the volume (refilm/<sid>/). A file
    already there is kept, so a run that stopped half-way resumes."""
    import shutil

    from PIL import Image

    d = os.path.join(RESULTS, sid)
    os.makedirs(d, exist_ok=True)
    path = lambda name: os.path.join(d, name)  # noqa: E731
    have = lambda name: os.path.exists(path(name)) and os.path.getsize(path(name)) > 0  # noqa: E731
    report_path = path("report.json")
    report = json.load(open(report_path)) if os.path.exists(report_path) else {}

    def save(name: str, data: bytes, note: dict):
        open(path(name), "wb").write(data)
        report[name] = note
        json.dump(report, open(report_path, "w"), indent=1)
        volume.commit()

    # Files kept from the bake-off, where the shot list is the same.
    for name in reuse:
        src = os.path.join(BAKEOFF, sid, name.replace("move-", "wan-") + (".png" if name.startswith("key") else ".mp4"))
        dst = name.replace("key-", "still-") + (".png" if name.startswith("key") else ".mp4")
        if os.path.exists(src) and not have(dst):
            shutil.copyfile(src, path(dst))
            report[dst] = {"from": "bake-off"}

    if not have("still-1.png"):
        buf = io.BytesIO()
        Image.open(io.BytesIO(still1)).convert("RGB").save(buf, "PNG")
        save("still-1.png", buf.getvalue(), {"from": "library still 1"})
    keys = [open(path("still-1.png"), "rb").read()]

    for i in (1, 2):
        name = f"still-{i + 1}.png"
        if have(name) and "drift" in report.get(name, {}):
            keys.append(open(path(name), "rb").read())
            continue
        takes = [open(path(name), "rb").read()] if have(name) else []
        tries = 0
        while True:
            if not takes:
                t = time.time()
                takes.append(Edit().make.remote(keys[0], shots["stills"][i], seed + i + 10 * tries))
                print(sid, name, f"edit in {time.time() - t:.0f} s", flush=True)
            scores = [drift(keys[0], k) for k in takes]
            best = min(range(len(takes)), key=lambda j: scores[j])
            if scores[best] <= MAX_DRIFT or len(takes) >= 2:
                break
            tries += 1
            takes.append(Edit().make.remote(keys[0], shots["stills"][i], seed + i + 10 * tries))
        save(name, takes[best], {"drift": round(scores[best], 2), "takes": len(takes), "all": [round(s, 2) for s in scores]})
        keys.append(takes[best])

    wan = modal.Cls.from_name("site-builder-film", "Clip").with_options(gpu="H100")()
    for i in (0, 1):
        name = f"move-{i + 1}.mp4"
        if have(name) and "ghost" in report.get(name, {}):
            continue
        prompt = f"{shots['moves'][i]}, {MOTION}"
        takes = [open(path(name), "rb").read()] if have(name) else []
        while True:
            if not takes:
                t = time.time()
                takes.append(wan.make.remote(keys[i], keys[i + 1], prompt, seed, "720p"))
                print(sid, name, f"filmed in {time.time() - t:.0f} s", flush=True)
            scores = [ghost(m) for m in takes]
            best = min(range(len(takes)), key=lambda j: scores[j])
            if scores[best] <= MAX_GHOST or len(takes) >= 2:
                break
            t = time.time()
            takes.append(wan.make.remote(keys[i], keys[i + 1], prompt, seed + 100 * len(takes), "720p"))
            print(sid, name, f"retake in {time.time() - t:.0f} s", flush=True)
        save(name, takes[best], {"ghost": round(scores[best], 2), "takes": len(takes), "all": [round(s, 2) for s in scores]})
    return report


@app.function(image=image, volumes={ROOT: volume}, cpu=1.0, memory=1024, timeout=600)
def drop(sid: str, names: list[str], root: str = RESULTS) -> None:
    """Forgets files of a subject so the next run makes them again."""
    d = os.path.join(root, sid)
    report_path = os.path.join(d, "report.json")
    report = json.load(open(report_path)) if os.path.exists(report_path) else {}
    for name in names:
        if os.path.exists(os.path.join(d, name)):
            os.remove(os.path.join(d, name))
        report.pop(name, None)
    json.dump(report, open(report_path, "w"), indent=1)
    volume.commit()


@app.function(image=image, volumes={ROOT: volume}, cpu=1.0, memory=1024, timeout=600)
def chunk(rel: str, offset: int, root: str = RESULTS) -> bytes:
    """A piece of a result file (1 MiB), small enough to come back inline."""
    volume.reload()
    with open(os.path.join(root, rel), "rb") as f:
        f.seek(offset)
        return f.read(CHUNK)


@app.local_entrypoint()
def main(out: str = "refilm", only: str = "", reuse: str = "", redo: str = "", seed: int = 7, tall: bool = False, inputs: str = "public/films", shots_file: str = "gpu/refilm-shots.json"):
    shots = json.load(open(shots_file))
    root = TALL_RESULTS if tall else RESULTS

    def per_subject(arg: str) -> dict[str, list[str]]:
        found: dict[str, list[str]] = {}
        for part in [p for p in arg.split(";") if p]:
            sid, names = part.split(":")
            found[sid] = [n for n in names.split(",") if n]
        return found

    keep = per_subject(reuse)
    # Files made earlier to be made again (a changed shot), e.g. "fitness:still-3.png,move-2.mp4".
    for sid, names in per_subject(redo).items():
        drop.remote(sid, names, root)
    for sid in [s for s in only.split(",") if s] or list(shots):
        if tall:
            stills = [open(f"{inputs}/{sid}/still-{i}.webp", "rb").read() for i in (1, 2, 3)]
            report = film_tall.remote(sid, shots[sid]["moves"], stills, seed)
        else:
            still1 = open(f"{inputs}/{sid}/still-1.webp", "rb").read()
            report = film_subject.remote(sid, shots[sid], still1, seed, keep.get(sid, []))
        d = os.path.join(out, sid)
        os.makedirs(d, exist_ok=True)
        for name in sorted(report) + ["report.json"]:
            data, off = b"", 0
            while True:
                piece = chunk.remote(f"{sid}/{name}", off, root)
                data += piece
                off += len(piece)
                if len(piece) < CHUNK:
                    break
            open(os.path.join(d, name), "wb").write(data)
        print(sid, json.dumps(report), flush=True)
    print("done:", out)
