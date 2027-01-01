"""Where the subject sits across each library still, for cropping on tall screens.

A library film is landscape; a phone held upright shows about a quarter of its width (its
upright version, where it has one, is framed around the subject already, and gets its own). The page
crops around the subject instead of the middle (engine/runtime/reel.ts `aim`), and this finds it:
seamless studio backdrops stay smooth even under graded light, so the subject is where the detail
is. The answer is the centre of that detail across the frame, 0 (left) to 1 (right).

    python3 gpu/focus.py                # every film in lib/film-library.json
    python3 gpu/focus.py coffee,hotel   # some of them

Needs numpy and Pillow; runs on the CPU in a second or two.
"""

import json
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

LIBRARY = "lib/film-library.json"


def focus(img: Image.Image) -> float:
    """The centre of the picture's detail across its width, 0 to 1 (0.5 when it has none)."""
    a = np.asarray(img.convert("L").resize((320, 180), Image.BILINEAR).filter(ImageFilter.GaussianBlur(1.0)), dtype=np.float32)
    g = np.hypot(np.abs(np.diff(a, axis=1))[:-1], np.abs(np.diff(a, axis=0))[:, :-1])
    g[: int(g.shape[0] * 0.05)] = 0  # a light leak along the top edge is not the subject
    g = np.where(g > max(6.0, float(np.percentile(g, 97)) * 0.35), g, 0)
    cols = g.sum(0)
    if cols.sum() <= 0:
        return 0.5
    x = (np.arange(cols.size) + 0.5) / cols.size
    return round(float((cols * x).sum() / cols.sum()), 3)


def main(ids: list[str]) -> None:
    lib = json.load(open(LIBRARY))
    for sid, film in lib["films"].items():
        if ids and sid not in ids:
            continue
        film["focus"] = [focus(Image.open("public" + p)) for p in film["files"]["stills"]]
        print(sid, film["focus"])
        # Its upright phone version (gpu/refilm.py --tall) keeps the subject near the middle.
        if film.get("tall"):
            film["tall"]["focus"] = [focus(Image.open("public" + p)) for p in film["tall"]["files"]["stills"]]
            print(sid, "tall", film["tall"]["focus"])
    with open(LIBRARY, "w") as f:
        json.dump(lib, f, indent=2, ensure_ascii=False)
        f.write("\n")


if __name__ == "__main__":
    main([s for s in (sys.argv[1] if len(sys.argv) > 1 else "").split(",") if s])
