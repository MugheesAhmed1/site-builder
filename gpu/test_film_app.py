"""Checks the parts of film_app.py that need no GPU and no Modal account:
    pip install modal==1.7.1 fastapi==0.115.12 httpx pillow numpy imageio==2.37.0 imageio-ffmpeg==0.6.0 pytest
    python -m pytest gpu -q
"""

import base64
import io
import os
import sys

import numpy as np
import pytest
from fastapi.testclient import TestClient
from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
import film_app as fa  # noqa: E402


def jpeg(w=640, h=480, colour=(200, 120, 40)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (w, h), colour).save(buf, "JPEG")
    return buf.getvalue()


class Jobs:
    def __init__(self):
        self.calls = []
        self.results = {}

    def still(self, prompt, seed, w, h):
        self.calls.append(("still", prompt, seed, w, h))
        return f"fc-still{len(self.calls):04d}"

    def clip(self, first, last, prompt, seed, size):
        self.calls.append(("clip", len(first), last and len(last), prompt, seed, size))
        return f"fc-clip{len(self.calls):04d}"

    def result(self, job):
        r = self.results.get(job)
        if r is None:
            raise TimeoutError()
        if isinstance(r, Exception):
            raise r
        return r


@pytest.fixture
def web():
    jobs, store = Jobs(), {}
    client = TestClient(fa.make_api(jobs.still, jobs.clip, jobs.result, store))
    return client, jobs, store


def test_kind_of():
    assert fa.kind_of(jpeg()) == "image/jpeg"
    buf = io.BytesIO()
    Image.new("RGB", (8, 8)).save(buf, "WEBP")
    assert fa.kind_of(buf.getvalue()) == "image/webp"
    assert fa.kind_of(b"\x00\x00\x00\x18ftypisom") == "video/mp4"
    assert fa.kind_of(b"hello") == "application/octet-stream"


def test_fit_crops_to_the_shape_then_scales():
    # A tall red picture with a blue band in the middle keeps the band when cut to 16:9.
    img = Image.new("RGB", (600, 900), (255, 0, 0))
    img.paste((0, 0, 255), (0, 300, 600, 600))
    buf = io.BytesIO()
    img.save(buf, "PNG")
    out = fa.fit(buf.getvalue(), 832, 480)
    assert out.size == (832, 480)
    assert out.getpixel((416, 240))[2] > 200


def test_mp4_is_a_playable_h264_file():
    frames = np.zeros((17, 480, 832, 3), dtype=np.float32)
    frames[:, :, :416] = 1.0
    data = fa.mp4(frames)
    assert data[4:8] == b"ftyp"
    import imageio.v2 as imageio

    path = "/tmp/film_app_test.mp4"
    open(path, "wb").write(data)
    r = imageio.get_reader(path)
    meta = r.get_meta_data()
    assert meta["fps"] == 16
    assert tuple(meta["size"]) == (832, 480)
    assert r.count_frames() == 17
    # faststart: the index (moov) comes before the pictures (mdat)
    assert data.index(b"moov") < data.index(b"mdat")


def test_month_and_day_keys():
    import datetime as dt

    t = dt.datetime(2026, 12, 22, 23, 0, tzinfo=dt.timezone.utc)
    assert fa.month_key(t) == "gpu:2026-12"
    assert fa.day_key(t) == "jobs:2026-12-22"


def test_spend_adds_up():
    store = {}
    fa.spend(10.5, store)
    fa.spend(4.5, store)
    fa.spend(-3, store)
    assert store[fa.month_key()] == 15.0


def test_still_starts_a_job(web):
    client, jobs, store = web
    r = client.post("/still", json={"prompt": "a cup of tea on linen", "seed": 42})
    assert r.status_code == 202
    assert r.json() == {"ok": True, "job": "fc-still0001"}
    assert jobs.calls[0] == ("still", "a cup of tea on linen", 42, 1280, 720)
    assert store[fa.day_key()] == 1


def test_still_refuses_bad_asks(web):
    client, jobs, _ = web
    assert client.post("/still", json={"prompt": "x"}).status_code == 400
    assert client.post("/still", json={"prompt": "a cup", "width": 4000, "height": 100}).status_code == 400
    assert client.post("/still", content=b"not json", headers={"content-type": "application/json"}).status_code == 400
    assert jobs.calls == []


def test_clip_starts_a_job_with_both_frames(web):
    client, jobs, _ = web
    a, b = jpeg(), jpeg(colour=(10, 20, 30))
    r = client.post("/clip", json={"first": base64.b64encode(a).decode(), "last": base64.b64encode(b).decode(), "prompt": "the cup turns", "seed": 7})
    assert r.status_code == 202
    assert r.json()["job"] == "fc-clip0001"
    assert jobs.calls[0] == ("clip", len(a), len(b), "the cup turns", 7, "480p")


def test_clip_refuses_a_broken_frame(web):
    client, jobs, _ = web
    good = base64.b64encode(jpeg()).decode()
    assert client.post("/clip", json={"first": "!!!", "prompt": "the cup turns"}).status_code == 400
    assert client.post("/clip", json={"first": base64.b64encode(b"text, not a picture").decode(), "prompt": "the cup turns"}).status_code == 400
    assert client.post("/clip", json={"first": good, "last": "!!!", "prompt": "the cup turns"}).status_code == 400
    assert client.post("/clip", json={"first": good, "prompt": "the cup turns", "size": "4k"}).status_code == 400
    assert jobs.calls == []


def test_budget_and_daily_cap(web):
    client, jobs, store = web
    store[fa.month_key()] = fa.BUDGET_SECONDS
    r = client.post("/still", json={"prompt": "a cup of tea"})
    assert r.status_code == 429 and r.json()["kind"] == "quota"
    store[fa.month_key()] = 0
    store[fa.day_key()] = fa.JOBS_PER_DAY
    assert client.post("/still", json={"prompt": "a cup of tea"}).status_code == 429
    assert jobs.calls == []


def test_jobs_answers_pending_then_the_file(web):
    client, jobs, _ = web
    assert client.get("/jobs/fc-still0001").status_code == 202
    jobs.results["fc-still0001"] = jpeg()
    r = client.get("/jobs/fc-still0001")
    assert r.status_code == 200 and r.headers["content-type"] == "image/jpeg"
    jobs.results["fc-still0002"] = RuntimeError("CUDA out of memory")
    r = client.get("/jobs/fc-still0002")
    assert r.status_code == 502 and "out of memory" in r.json()["error"]
    assert client.get("/jobs/not-a-job").status_code == 400


def test_health(web):
    client, _, store = web
    store[fa.month_key()] = 1234.4
    assert client.get("/health").json() == {"ok": True, "month": fa.month_key()[4:], "used": 1234, "budget": fa.BUDGET_SECONDS}
