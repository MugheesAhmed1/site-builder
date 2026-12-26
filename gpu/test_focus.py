"""Finding the subject across a still: pytest gpu/test_focus.py"""

import os
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
import focus  # noqa: E402


def still(x0: int) -> Image.Image:
    """A 1280 x 720 backdrop graded from left to right, with a textured subject from x0."""
    a = np.tile(np.linspace(60, 140, 1280, dtype=np.float32), (720, 1))
    rng = np.random.default_rng(1)
    a[200:600, x0 : x0 + 260] = 200 + rng.normal(0, 30, (400, 260))
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).convert("RGB")


def test_finds_a_subject_on_the_right():
    assert 0.68 < focus.focus(still(800)) < 0.78


def test_finds_a_subject_in_the_middle():
    assert 0.45 < focus.focus(still(510)) < 0.55


def test_a_bare_backdrop_is_the_middle():
    a = np.tile(np.linspace(60, 140, 1280, dtype=np.uint8), (720, 1))
    assert focus.focus(Image.fromarray(a)) == 0.5
