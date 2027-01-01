"""The re-film checks, without a GPU: pytest gpu/test_refilm.py"""

import io
import os
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
import refilm  # noqa: E402


def scene(x: int) -> np.ndarray:
    """A 160 x 90 grey frame with a bright square whose left edge is at x."""
    f = np.full((90, 160), 40, np.float32)
    f[30:60, x : x + 30] = 220
    return f


def test_a_move_is_not_a_ghost(monkeypatch):
    frames = np.stack([scene(10 + i) for i in range(81)])
    monkeypatch.setattr(refilm, "video_frames", lambda _: frames)
    assert refilm.ghost(b"") < 0.5


def test_a_cross_fade_is_a_ghost(monkeypatch):
    a, b = scene(10), scene(110)
    frames = np.stack([a + (b - a) * (i / 80) for i in range(81)])
    monkeypatch.setattr(refilm, "video_frames", lambda _: frames)
    assert refilm.ghost(b"") > refilm.MAX_GHOST


def png(colour) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (1280, 720), colour).save(buf, "PNG")
    return buf.getvalue()


def test_drift_is_the_backdrop_change():
    assert refilm.drift(png((40, 30, 20)), png((40, 30, 20))) == 0
    assert refilm.drift(png((40, 30, 20)), png((70, 30, 20))) == 10
    assert refilm.drift(png((40, 30, 20)), png((80, 60, 20))) > refilm.MAX_DRIFT


def still_with_square(x: int):
    """A 1280 x 720 smooth backdrop with a detailed 300 px square whose left edge is at x."""
    rng = np.random.default_rng(1)
    f = np.full((720, 1280, 3), 120, np.uint8)
    f[200:500, x : x + 300] = rng.integers(0, 255, (300, 300, 3), dtype=np.uint8)
    return Image.fromarray(f)


def test_the_phone_square_holds_the_subject():
    for x in (40, 500, 940):
        x0 = refilm.tall_window(still_with_square(x))
        assert x0 <= x and x + 300 <= x0 + 720, (x, x0)


def test_the_phone_page_is_upright_with_the_square_in_the_middle():
    img = still_with_square(500)
    x0 = refilm.tall_window(img)
    page = refilm.tall_canvas(img, x0)
    assert page.size == (720, 1280)
    mid = np.asarray(page)[280:1000]
    assert np.array_equal(mid, np.asarray(img)[:, x0 : x0 + 720])


def test_the_still_is_kept_where_qwen_left_it_in_place():
    img = still_with_square(500)
    page = refilm.tall_canvas(img, refilm.tall_window(img))
    # Qwen's version: the same page, a little brighter everywhere.
    made = Image.fromarray(np.clip(np.asarray(page, np.int16) + 3, 0, 255).astype(np.uint8))
    out, kept = refilm.keep_middle(made, page)
    assert kept and np.array_equal(np.asarray(out)[400:880], np.asarray(page)[400:880])
    # Moved: kept as made.
    moved = Image.fromarray(np.roll(np.asarray(page), 60, axis=1))
    out, kept = refilm.keep_middle(moved, page)
    assert not kept and np.array_equal(np.asarray(out), np.asarray(moved))


def test_phone_moves_do_not_glide_sideways():
    assert refilm.tall_move("the ribbons wind back into the glass knot as it drifts to the right and settles") == "the ribbons wind back into the glass knot as it settles"
    assert refilm.tall_move("honey pours, the jar fills as everything glides to the right") == "honey pours, the jar fills"
    assert refilm.tall_move("the tooth glides to the right as water gathers") == "the tooth holds its place as water gathers"
    assert refilm.tall_move("the flower turns slowly and drifts to the right as a ribbon winds") == "the flower turns slowly as a ribbon winds"
    assert refilm.tall_move("a bowl glides up beneath the swirl") == "a bowl glides up beneath the swirl"
