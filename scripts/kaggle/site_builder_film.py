# %% [markdown]
# # Site Builder film maker (free, on Kaggle)
#
# This notebook runs ComfyUI on Kaggle's two free T4 graphics cards and makes your site's film:
# **Z-Image Turbo** paints a photoreal still for each of the three scenes, then **Wan 2.2 14B**
# (the 4-step distilled pair) films the move from each still to the next. Everything here is free
# and open: no account other than Kaggle, no keys, no paid service.
#
# **Before you start** (right-hand panel, "Session options"): Accelerator **GPU T4 x2**, and
# Internet **on** (Kaggle asks for a one-time phone check before it lets a notebook use the
# internet).
#
# **Way 1, a film job (recommended).** In the Site Builder editor open *Your media*, press
# **Copy film job for Kaggle**, paste it into the cell below, then press **Save Version** and pick
# **Save & Run All**. It runs by itself (you can close the tab), about 25 to 40 minutes for one
# site. When it has finished, open the notebook's **Output** and download the zip, then press
# **Add the film from Kaggle** in the editor.
#
# **Way 2, a live link.** Leave the cell empty and press **Run All**. When the last cell prints a
# link, open it: the builder then sends its work straight to these two cards. Keep this tab open
# while you build; stop the session when you are done so it does not use up your weekly hours.
#
# Made by `scripts/kaggle/site_builder_film.py` in the Site Builder repository
# (`npm run kits` writes this notebook). Model files and licences: `lib/ai-models.json`.

# %%
# Paste the film job (or several, one after another) between the quotes. Empty = live link.
JOBS = r"""
"""

# The Site Builder address the live link opens (only that site may send work to these cards).
SITE = "https://site-builder-xi-green.vercel.app"

# %%
import json, os, re, shutil, subprocess, sys, time, urllib.parse, urllib.request, zipfile
from concurrent.futures import ThreadPoolExecutor

COMFY_REPO = "https://github.com/comfyanonymous/ComfyUI"
COMFY_SHA = "{{COMFY_SHA}}"
GGUF_REPO = "https://github.com/city96/ComfyUI-GGUF"
GGUF_SHA = "{{GGUF_SHA}}"
MODELS = {{MODELS}}

ROOT = "/tmp/site-builder"  # not /kaggle/working: only the finished zips go there
COMFY = f"{ROOT}/ComfyUI"
OUT = "/kaggle/working" if os.path.isdir("/kaggle/working") else os.path.abspath("film-output")
os.makedirs(OUT, exist_ok=True)


def sh(cmd, **kw):
    """Runs a command; shows its last lines when it fails."""
    r = subprocess.run(cmd, shell=isinstance(cmd, str), capture_output=True, text=True, **kw)
    if r.returncode:
        print((r.stdout + r.stderr)[-3000:])
        raise RuntimeError(f"Failed: {cmd if isinstance(cmd, str) else ' '.join(cmd)}")
    return r.stdout


def read_jobs(text):
    """The pasted jobs: one JSON object after another (or a list of them)."""
    text, jobs, i = text.strip(), [], 0
    dec = json.JSONDecoder()
    while i < len(text):
        if text[i] in " \t\r\n,":
            i += 1
            continue
        obj, i = dec.raw_decode(text, i)
        jobs += obj if isinstance(obj, list) else [obj]
    for j in jobs:
        if j.get("v") != 1 or j.get("kit") != "kaggle" or not j.get("stills"):
            raise ValueError("That is not a film job from the Site Builder editor. Copy it again from Your media.")
    return jobs


jobs = read_jobs(JOBS)
LIVE = not jobs
if LIVE and os.environ.get("KAGGLE_KERNEL_RUN_TYPE") == "Batch":
    raise SystemExit("Save & Run All needs a film job: paste one into the cell above. For the live link use Run All instead.")
gpus = [l for l in sh("nvidia-smi --query-gpu=name,memory.total --format=csv,noheader").strip().splitlines() if l]
print("Graphics cards:", gpus or "none")
if not gpus:
    raise SystemExit("No graphics card. In Session options set Accelerator to GPU T4 x2, then run again.")
print("Mode:", "live link" if LIVE else f"{len(jobs)} film job(s): " + ", ".join(j.get("name", "?") for j in jobs))

# %%
# ComfyUI and the GGUF loaders, pinned to versions the builder's graphs were checked against.
t0 = time.time()
os.makedirs(ROOT, exist_ok=True)


def checkout(repo, sha, path):
    if os.path.isdir(f"{path}/.git"):
        return
    os.makedirs(path, exist_ok=True)
    sh(["git", "init", "-q", path])
    sh(["git", "-C", path, "remote", "add", "origin", repo])
    sh(["git", "-C", path, "fetch", "-q", "--depth", "1", "origin", sha])
    sh(["git", "-C", path, "checkout", "-q", "FETCH_HEAD"])


checkout(COMFY_REPO, COMFY_SHA, COMFY)
checkout(GGUF_REPO, GGUF_SHA, f"{COMFY}/custom_nodes/ComfyUI-GGUF")
# Keep Kaggle's own torch (it matches the card's driver): pin it while the rest installs.
pins = sh([sys.executable, "-m", "pip", "list", "--format=freeze"])
keep = [l for l in pins.splitlines() if re.match(r"^(torch|torchvision|torchaudio)==", l)]
open(f"{ROOT}/constraints.txt", "w").write("\n".join(keep) + "\n")
sh([sys.executable, "-m", "pip", "install", "-q", "-r", f"{COMFY}/requirements.txt", "gguf>=0.13", "-c", f"{ROOT}/constraints.txt"])
print(f"ComfyUI ready ({round(time.time() - t0)} s). torch kept at:", ", ".join(keep) or "as installed")

# %%
# The model files (about 40 GB for everything; a job downloads only what its graphs use).
def wanted():
    if LIVE:
        return list(MODELS.values())
    text = json.dumps(jobs)
    return [m for name, m in MODELS.items() if f'"{name}"' in text]


need = wanted()
free = shutil.disk_usage(ROOT).free / 1e9
size = sum(m["gb"] for m in need)
print(f"Downloading {len(need)} files, {size:.0f} GB ({free:.0f} GB free).")
if size > free - 3:
    raise SystemExit("Not enough disk space. Restart the session (Run > Restart & clear cell outputs) and run again.")


def fetch(m):
    path = f"{COMFY}/models/{m['dir']}/{m['name']}"
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if os.path.exists(path) and os.path.getsize(path) > m["gb"] * 0.9e9:
        return m["name"], "already here"
    t = time.time()
    sh(["curl", "-sSfL", "--retry", "5", "--retry-delay", "5", "-o", path + ".part", m["url"]])
    os.replace(path + ".part", path)
    return m["name"], f"{round(time.time() - t)} s"


t0 = time.time()
with ThreadPoolExecutor(4) as ex:
    for name, how in ex.map(fetch, need):
        print(" ", name, how)
print(f"Models ready ({round(time.time() - t0)} s).")

# %%
# One ComfyUI per graphics card. Each has its own output folder; they share the models and inputs.
procs, servers = [], []
for i in range(len(gpus)):
    port = 8188 + i
    env = dict(os.environ, CUDA_VISIBLE_DEVICES=str(i))
    log = open(f"{ROOT}/comfy-{i}.log", "w")
    args = [sys.executable, "main.py", "--listen", "127.0.0.1", "--port", str(port), "--disable-auto-launch",
            "--output-directory", f"{ROOT}/out-{i}", "--input-directory", f"{ROOT}/input"]
    if LIVE:
        args += ["--enable-cors-header", SITE]
    procs.append(subprocess.Popen(args, cwd=COMFY, env=env, stdout=log, stderr=subprocess.STDOUT))
    servers.append(f"http://127.0.0.1:{port}")


def call(base, path, body=None, timeout=60):
    data = None if body is None else json.dumps(body).encode()
    req = urllib.request.Request(base + path, data=data, headers={"content-type": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        raw = r.read()
    return json.loads(raw) if raw else {}


for i, base in enumerate(servers):
    for _ in range(180):
        if procs[i].poll() is not None:
            print(open(f"{ROOT}/comfy-{i}.log").read()[-3000:])
            raise SystemExit(f"ComfyUI on card {i + 1} stopped while starting (its log is above).")
        try:
            call(base, "/system_stats", timeout=5)
            break
        except Exception:
            time.sleep(2)
    print(f"ComfyUI is running on card {i + 1}: {base}")

# %%
# Way 1: run each film job and zip what it makes.
def run(base, graph, label):
    """Queues one graph, waits for it, and returns the path of the file it saved."""
    r = call(base, "/prompt", {"prompt": graph, "client_id": "site-builder-kaggle"})
    if r.get("node_errors"):
        raise RuntimeError(f"{label}: ComfyUI refused the job: {json.dumps(r['node_errors'])[:800]}")
    pid, t = r["prompt_id"], time.time()
    while True:
        time.sleep(5)
        h = call(base, f"/history/{pid}").get(pid)
        if not h:
            continue
        st = h.get("status", {})
        if st.get("status_str") == "error":
            msg = next((m[1].get("exception_message", "") for m in st.get("messages", []) if m[0] == "execution_error"), "")
            raise RuntimeError(f"{label}: ComfyUI stopped with an error: {msg.strip()[:600]}")
        for out in h.get("outputs", {}).values():
            for files in out.values():
                if isinstance(files, list) and files and isinstance(files[0], dict) and files[0].get("filename"):
                    f = files[0]
                    i = servers.index(base)
                    print(f"  {label}: done in {round(time.time() - t)} s")
                    return os.path.join(f"{ROOT}/out-{i}", f.get("subfolder", ""), f["filename"])
        if st.get("status_str") == "success":
            raise RuntimeError(f"{label}: ComfyUI finished without saving a file.")


def make(job):
    t0 = time.time()
    painter = servers[-1]
    media = []
    os.makedirs(f"{ROOT}/input", exist_ok=True)
    print(f"\n{job.get('name', 'Your site')}: painting {len(job['stills'])} stills")
    for st in job["stills"]:
        path = run(painter, st["graph"], f"still for scene {st['scene'] + 1}")
        shutil.copy(path, f"{ROOT}/input/{st['input']}")
        media.append({"scene": st["scene"], "kind": "image", "file": f"scene-{st['scene'] + 1}.png", "path": path})
    if job["clips"]:
        if len(servers) > 1:
            call(painter, "/free", {"unload_models": True, "free_memory": True})
        print(f"  filming {len(job['clips'])} moves on {len(servers)} card(s) (about 10 to 20 minutes each)")
        with ThreadPoolExecutor(len(servers)) as ex:
            paths = list(ex.map(lambda ic: run(servers[ic[0] % len(servers)], ic[1]["graph"], f"move {ic[1]['scene'] + 1} to {ic[1]['scene'] + 2}"), enumerate(job["clips"])))
        for c, path in zip(job["clips"], paths):
            media.append({"scene": c["scene"], "kind": "video", "file": f"move-{c['scene'] + 1}.webm", "path": path})
    slug = re.sub(r"[^a-z0-9]+", "-", job.get("name", "site").lower()).strip("-")[:40] or "site"
    zpath = f"{OUT}/film-{slug}-{job.get('seed', 0)}.zip"
    manifest = {"v": 1, "name": job.get("name"), "seed": job.get("seed"), "media": [{k: m[k] for k in ("scene", "kind", "file")} for m in media]}
    with zipfile.ZipFile(zpath, "w") as z:
        z.writestr("manifest.json", json.dumps(manifest, indent=1))
        for m in media:
            z.write(m["path"], m["file"])
    print(f"  saved {zpath} ({os.path.getsize(zpath) / 1e6:.1f} MB) in {round((time.time() - t0) / 60)} min")


if not LIVE:
    for job in jobs:
        try:
            make(job)
        except Exception as e:
            print("  this film could not be made:", e)
            for i in range(len(servers)):
                print(f"  --- card {i + 1} log ---\n" + open(f"{ROOT}/comfy-{i}.log").read()[-1500:])
    print("\nAll done. Download the zip from the notebook's Output, then press 'Add the film from Kaggle' in the editor.")

# %%
# Way 2: a live link for the builder (only when no job was pasted). Keeps running until you stop it.
if LIVE:
    cf = f"{ROOT}/cloudflared"
    if not os.path.exists(cf):
        sh(["curl", "-sSfL", "-o", cf, "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64"])
        os.chmod(cf, 0o755)
    urls = []
    for base in servers:
        log = f"{ROOT}/tunnel-{len(urls)}.log"
        subprocess.Popen([cf, "tunnel", "--no-autoupdate", "--url", base], stdout=open(log, "w"), stderr=subprocess.STDOUT)
        for _ in range(60):
            time.sleep(2)
            m = re.search(r"https://[a-z0-9-]+\.trycloudflare\.com", open(log).read())
            if m:
                urls.append(m.group(0))
                break
        else:
            raise SystemExit("The free tunnel did not start. Run this cell again.")
    q = urllib.parse.urlencode({"comfy": urls[0], **({"comfy2": urls[1]} if len(urls) > 1 else {})})
    print("\nOpen this link, press Check now, then build as usual (keep this tab open):\n")
    print(f"  {SITE}/local?{q}\n")
    print("Only the Site Builder site may send work here, and the addresses change every session.")
    try:
        while all(p.poll() is None for p in procs):
            time.sleep(60)
    except KeyboardInterrupt:
        pass
    print("Stopped.")
