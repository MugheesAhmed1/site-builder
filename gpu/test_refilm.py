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
