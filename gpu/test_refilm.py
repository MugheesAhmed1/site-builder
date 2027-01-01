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


def test_the_phone_part_holds_the_subject_in_every_still():
    for x in (40, 500, 940):
        x0, cw = refilm.tall_window([still_with_square(x)])
        assert cw == 720 and x0 <= x and x + 300 <= x0 + cw, (x, x0)
    # One part for a film whose subject moves right: wider, and it holds both places.
    x0, cw = refilm.tall_window([still_with_square(300), still_with_square(700)])
    assert 720 < cw <= 1000 and x0 <= 300 and 1000 <= x0 + cw, (x0, cw)


def test_the_phone_page_is_upright_with_the_part_in_the_middle():
    img = still_with_square(500)
    x0, cw = refilm.tall_window([img])
    page, (top, bot) = refilm.tall_canvas(img, x0, cw)
    assert page.size == (720, 1280) and (top, bot) == (280, 1000)
    assert np.array_equal(np.asarray(page)[top:bot], np.asarray(img)[:, x0 : x0 + 720])
    # The bands are the backdrop's colour, nothing of the subject.
    assert np.abs(np.asarray(page, np.int16)[:top] - 120).max() <= 1
    # A wider part is scaled down to fit, with taller bands.
    page, (top, bot) = refilm.tall_canvas(img, 100, 900)
    assert page.size == (720, 1280) and bot - top == 576


def test_the_still_is_kept_where_qwen_left_it_in_place():
    img = still_with_square(500)
    page, part = refilm.tall_canvas(img, *refilm.tall_window([img]))
    # Qwen's version: the same page, a little brighter everywhere.
    made = Image.fromarray(np.clip(np.asarray(page, np.int16) + 3, 0, 255).astype(np.uint8))
    out, kept = refilm.keep_middle(made, page, part)
    assert kept and np.array_equal(np.asarray(out)[400:880], np.asarray(page)[400:880])
    # Moved: kept as made.
    moved = Image.fromarray(np.roll(np.asarray(page), 60, axis=1))
    out, kept = refilm.keep_middle(moved, page, part)
    assert not kept and np.array_equal(np.asarray(out), np.asarray(moved))
