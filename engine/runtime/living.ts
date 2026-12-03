// The living photo (data-living): a real photograph with a depth map, drawn in WebGL so the
// camera can move through it. Near things slide over far ones as the camera drifts, and the
// scroll pushes the camera in, so a still photo plays like a short film (the way motionsites'
// AI films move), with nothing but a photo and a depth map made by a free model
// (Depth Anything V2 Small).
//
// How a pixel is drawn: the photo is a height field (white = near). For each screen pixel the
// shader walks from the nearest depth to the farthest, asking where a point at that depth would
// land after the camera's shift and push, and stops at the first surface it meets. That gives
// real occlusion: an animal's edge passes over the background instead of smearing it.
//
// The <img> underneath stays as it is until the first frame is drawn, and stays for good where
// WebGL or the depth map is missing, or motion is reduced.

const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

const VERT = `attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;

function frag(steps: number): string {
  return `precision highp float;
uniform sampler2D uImg,uDep;
uniform vec2 uCover,uFocus,uCam;
uniform float uZoom,uDolly,uPlane,uHaze;
uniform vec3 uTint;
varying vec2 v;
vec2 at(vec2 s,float h){
  vec2 q=.5+(s-.5)/(uZoom*(1.+uDolly*h))-uCam*(h-uPlane);
  return clamp(uFocus+(q-.5)*uCover,0.,1.);
}
void main(){
  vec2 s=vec2(v.x,1.-v.y);
  float hi=1.,lo=0.;
  vec2 uv=at(s,0.);
  for(int i=1;i<=${steps};i++){
    float h=1.-float(i)/${steps}.;
    vec2 u=at(s,h);
    if(texture2D(uDep,u).r>=h){lo=h;break;}
    hi=h;
  }
  for(int j=0;j<5;j++){
    float m=(hi+lo)*.5;
    if(texture2D(uDep,at(s,m)).r>=m)lo=m;else hi=m;
  }
  uv=at(s,lo);
  vec3 c=texture2D(uImg,uv).rgb;
  float d=texture2D(uDep,uv).r;
  c=mix(c,uTint,uHaze*(1.-d)*(1.-d));
  gl_FragColor=vec4(c,1.);
}`;
}

export interface Living {
  measure(scrollY: number): void;
  frame(y: number, vh: number, dt: number, mouse: [number, number], hp: number): void;
}

/** A picture made in the builder's browser ("made:<id>", Your photo, living) lives in its storage:
 * the sandboxed preview asks the builder for the bytes, as the 3D stage does for a made model. */
function bytesOf(src: string): Promise<string> {
  if (!src.startsWith("made:")) return Promise.resolve(src);
  const id = src.slice(5);
  return new Promise((ok, no) => {
    const got = (e: MessageEvent) => {
      const m = e.data as { type?: string; id?: string; bytes?: ArrayBuffer } | null;
      if (m?.type !== "engine-model" || m.id !== id) return;
      removeEventListener("message", got);
      if (m.bytes) ok(URL.createObjectURL(new Blob([m.bytes])));
      else no(new Error("not in this browser"));
    };
    addEventListener("message", got);
    if (parent !== window) parent.postMessage({ type: "engine-need-model", id }, "*");
    else no(new Error("no builder"));
  });
}

function load(src: string): Promise<HTMLImageElement> {
  return new Promise((ok, no) => {
    const im = new Image();
    im.crossOrigin = "anonymous";
    im.decoding = "async";
    im.onload = () => ok(im);
    im.onerror = no;
    im.src = src;
  });
}

function one(box: HTMLElement, phone: boolean, inHero: boolean): Living | null {
  const canvas = box.querySelector<HTMLCanvasElement>("canvas.lv");
  const photo = box.querySelector<HTMLImageElement>("img");
  const photoSrc = box.dataset.src;
  const depthSrc = box.dataset.depth;
  if (!canvas || !photo || !photoSrc || !depthSrc) return null;
  // The owner's own photo shows even where it never moves.
  const shown = bytesOf(photoSrc).then((url) => {
    if (!photo.getAttribute("src")) photo.src = url;
    return url;
  });
  shown.catch(() => {});
  if (reduced) return null;
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: "high-performance" });
  if (!gl) return null;

  const shader = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  };
  const vs = shader(gl.VERTEX_SHADER, VERT);
  const fs = shader(gl.FRAGMENT_SHADER, frag(phone ? 18 : 30));
  if (!vs || !fs) return null;
  const prog = gl.createProgram()!;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(prog, n);
  const U = { img: u("uImg"), dep: u("uDep"), cover: u("uCover"), focus: u("uFocus"), cam: u("uCam"), zoom: u("uZoom"), dolly: u("uDolly"), plane: u("uPlane"), haze: u("uHaze"), tint: u("uTint") };

  const texture = (unit: number, im: HTMLImageElement) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
  };

  const [fx, fy] = (box.dataset.focus ?? "0.5,0.5").split(",").map(Number);
  const tint = (box.dataset.tint ?? "0.6,0.66,0.74").split(",").map(Number);
  let aspect = 16 / 9;
  let ready = false;
  let near = false;
  let visible = false;
  let w = 0;
  let h = 0;
  let top = 0;
  let height = 1;
  let born = performance.now();
  // Eased camera: shift (x, y), push (zoom, dolly).
  const cam = { x: 0, y: 0, zoom: 1, dolly: 0.3 };
  let last = "";

  const size = () => {
    const r = canvas.getBoundingClientRect();
    // Enough pixels for a sharp photo, capped so a big screen does not pay for every one.
    const dpr = Math.min(devicePixelRatio || 1, phone ? 1.5 : 1.75);
    let cw = Math.max(1, Math.round(r.width * dpr));
    let ch = Math.max(1, Math.round(r.height * dpr));
    const cap = phone ? 1.4e6 : 2.6e6;
    if (cw * ch > cap) {
      const k = Math.sqrt(cap / (cw * ch));
      cw = Math.round(cw * k);
      ch = Math.round(ch * k);
    }
    if (cw !== w || ch !== h) {
      w = canvas.width = cw;
      h = canvas.height = ch;
      gl.viewport(0, 0, w, h);
      last = "";
    }
  };

  const start = () =>
    Promise.all([shown.then(load), bytesOf(depthSrc).then(load)])
      .then(([im, dep]) => {
        if (gl.isContextLost()) return;
        aspect = im.naturalWidth / im.naturalHeight;
        texture(0, im);
        texture(1, dep);
        gl.uniform1i(U.img, 0);
        gl.uniform1i(U.dep, 1);
        gl.uniform1f(U.plane, 0.45);
        gl.uniform1f(U.haze, Number(box.dataset.haze ?? 0.18));
        gl.uniform3f(U.tint, tint[0], tint[1], tint[2]);
        size();
        ready = true;
        // The opening shot starts when the picture is in, not when the page started.
        born = performance.now();
      })
      .catch(() => {
        /* the photo stays as it is */
      });

  new IntersectionObserver(
    ([e], io) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      near = true;
      start();
    },
    { rootMargin: "100% 0px" },
  ).observe(box);
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(box);
  addEventListener("resize", () => ready && size());
  canvas.addEventListener("webglcontextlost", () => {
    ready = false;
    canvas.classList.remove("ok");
  });

  return {
    measure(y) {
      const r = box.getBoundingClientRect();
      top = r.top + y;
      height = r.height;
      if (ready) size();
    },
    frame(y, vh, dt, mouse, hp) {
      if (!ready || !near || !visible || document.hidden) return;
      // Progress: the opening's own (it may be pinned), else how far this picture has travelled.
      const p = inHero ? hp : Math.min(1, Math.max(0, (y + vh - top) / (vh + height)));
      const e = ease(p);
      const t = (performance.now() - born) / 1000;
      // On arrival the camera settles back from a close push, as a film's first shot would.
      const settle = Math.max(0, 1 - t / 2.6);
      const want = {
        x: Math.sin(t * 0.21) * 0.014 + (mouse[0] - 0.5) * 0.03 + (e - 0.5) * 0.035,
        y: Math.sin(t * 0.17 + 1.3) * 0.008 + (mouse[1] - 0.5) * 0.018 - e * 0.012,
        zoom: 1 + e * 0.1,
        dolly: 0.05 + e * 0.17 + ease(settle) * 0.2,
      };
      const k = damp(3.2, dt);
      cam.x += (want.x - cam.x) * k;
      cam.y += (want.y - cam.y) * k;
      cam.zoom += (want.zoom - cam.zoom) * k;
      cam.dolly += (want.dolly - cam.dolly) * k;
      const key = [cam.x, cam.y, cam.zoom, cam.dolly].map((n) => n.toFixed(5)).join();
      if (key === last) return;
      last = key;
      // Cover: the photo fills the frame, with a margin so the camera never shows its edge.
      const view = w / h;
      const over = 1.1;
      const sx = view > aspect ? 1 : view / aspect;
      const sy = view > aspect ? aspect / view : 1;
      const cx = sx / over;
      const cy = sy / over;
      gl.uniform2f(U.cover, cx, cy);
      // The focus point keeps the subject in frame on any screen shape, without passing an edge.
      gl.uniform2f(U.focus, Math.min(1 - cx / 2, Math.max(cx / 2, fx)), Math.min(1 - cy / 2, Math.max(cy / 2, fy)));
      gl.uniform2f(U.cam, cam.x, cam.y);
      gl.uniform1f(U.zoom, cam.zoom);
      gl.uniform1f(U.dolly, cam.dolly);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (!canvas.classList.contains("ok")) canvas.classList.add("ok");
    },
  };
}

/** Every living photo on the page. */
export function livings(phone: boolean): Living[] {
  const out: Living[] = [];
  document.querySelectorAll<HTMLElement>("[data-living]").forEach((box) => {
    const l = one(box, phone, !!box.closest("[data-hero]"));
    if (l) out.push(l);
  });
  return out;
}
