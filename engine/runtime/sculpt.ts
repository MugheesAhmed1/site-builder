import {
  AnimationClip,
  Box3,
  CapsuleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  Group,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  Quaternion,
  QuaternionKeyframeTrack,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  VectorKeyframeTrack,
  type BufferGeometry,
  type KeyframeTrack,
  type Material,
  type Object3D,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { SculptPart, SculptSpec } from "../sculpt";

// An AI-sculpted mascot (engine/sculpt.ts) built in three.js: one group per part, so it can move,
// with arms, legs, wings and tails turning at the joint where they meet the body. It comes with
// three clips made here, named like a rigged model's: "idle" (breathing, a nod, swinging arms,
// flapping wings), "hello" (a wave) and "yes" (a cheer, both arms up and a hop), so the stage plays
// it exactly like an animated GLB. The way of building a model from a part tree is img2threejs
// (https://github.com/img2threejs/img2threejs, Apache-2.0).

const D2R = Math.PI / 180;

function geometryFor(p: SculptPart): { geo: BufferGeometry; scale: [number, number, number] } {
  const [sx, sy, sz] = p.size;
  switch (p.shape) {
    case "box": {
      const r = Math.min(0.5, Math.max(0, p.round ?? 0.08)) * Math.min(sx, sy, sz);
      return { geo: new RoundedBoxGeometry(sx, sy, sz, r > 0.001 ? 4 : 1, r), scale: [1, 1, 1] };
    }
    case "capsule": {
      // A unit-wide capsule whose straight part keeps the caps round, stretched to the size.
      const wide = Math.max(0.01, Math.min(sx, sz));
      const len = Math.max(0, sy / wide - 1);
      return { geo: new CapsuleGeometry(0.5, len, 8, 24), scale: [sx, sy / (1 + len), sz] };
    }
    case "cylinder":
      return { geo: new CylinderGeometry(0.5 * Math.max(0, Math.min(3, p.taper ?? 1)), 0.5, 1, 32), scale: [sx, sy, sz] };
    case "cone":
      return { geo: new ConeGeometry(0.5, 1, 32), scale: [sx, sy, sz] };
    case "torus": {
      const tube = Math.min(0.45, Math.max(0.03, sz / Math.max(sx, sy, 0.01) / 2));
      return { geo: new TorusGeometry(0.5 - tube, tube, 16, 48, (p.arc ?? 360) * D2R), scale: [sx, sy, Math.max(sx, sy)] };
    }
    case "lathe": {
      const pts = (p.profile ?? [[0, 0], [0.5, 0.1], [0.45, 0.9], [0, 1]]).map(([r, h]) => new Vector2(Math.max(0, r) * 0.5, h - 0.5));
      return { geo: new LatheGeometry(pts, 32), scale: [sx, sy, sz] };
    }
    default:
      return { geo: new SphereGeometry(0.5, 32, 20), scale: [sx, sy, sz] };
  }
}

function materialsFor(spec: SculptSpec): Map<string, Material> {
  const out = new Map<string, Material>();
  for (const m of spec.materials) {
    const plastic = m.metalness < 0.5 && (m.opacity ?? 1) >= 1;
    out.set(
      m.id,
      new MeshPhysicalMaterial({
        name: m.id,
        color: new Color(m.color),
        roughness: m.roughness,
        metalness: m.metalness,
        // A soft toy finish: a thin clear coat and a little sheen at the edges.
        clearcoat: plastic ? (m.roughness < 0.45 ? 0.7 : 0.25) : 0,
        clearcoatRoughness: 0.35,
        sheen: plastic && m.roughness > 0.6 ? 0.4 : 0,
        emissive: m.emissive ? new Color(m.emissive) : new Color(0x000000),
        emissiveIntensity: m.emissive ? 1.2 : 0,
        transparent: (m.opacity ?? 1) < 1,
        opacity: m.opacity ?? 1,
      }),
    );
  }
  return out;
}

/** Where a limb turns: the top of an arm or leg, the end of a wing or tail nearest its parent. */
function joint(p: SculptPart): Vector3 | null {
  const [w, h, d] = p.size;
  if (p.role === "arm" || p.role === "leg") return new Vector3(0, h / 2, 0);
  if (p.role === "wing" || p.role === "tail") {
    const [x, y, z] = p.position;
    const c = (v: number, s: number) => Math.max(-s / 2, Math.min(s / 2, -v));
    return new Vector3(c(x, w), c(y, h), c(z, d));
  }
  return null;
}

/** Mirrors a built part across the model's middle (x to -x), with everything hanging from it. */
function mirrorTree(node: Object3D) {
  node.traverse((o) => {
    if (o.name) o.name += "_m";
    if (o.type !== "Group") return;
    o.position.x *= -1;
    o.rotation.y *= -1;
    o.rotation.z *= -1;
  });
}

const q = (x: number, y: number, z: number) => new Quaternion().setFromEuler(new Euler(x * D2R, y * D2R, z * D2R));

/** A rotation track around a node's resting turn: angles (degrees, about one axis) at times. */
function turnTrack(node: Object3D, axis: 0 | 1 | 2, times: number[], degs: number[]): QuaternionKeyframeTrack {
  const rest = node.quaternion.clone();
  const values: number[] = [];
  for (const a of degs) {
    const r = rest.clone().multiply(q(axis === 0 ? a : 0, axis === 1 ? a : 0, axis === 2 ? a : 0));
    values.push(r.x, r.y, r.z, r.w);
  }
  return new QuaternionKeyframeTrack(`${node.name}.quaternion`, times, values);
}

/** A looping wobble: n keys over one period. */
function wobble(node: Object3D, axis: 0 | 1 | 2, deg: number, period: number, phase = 0): QuaternionKeyframeTrack {
  const times: number[] = [];
  const degs: number[] = [];
  for (let i = 0; i <= 8; i++) {
    times.push((i / 8) * period);
    degs.push(Math.sin((i / 8) * Math.PI * 2 + phase) * deg);
  }
  return turnTrack(node, axis, times, degs);
}

/**
 * The model for a spec, standing on the ground, centred, about 2 units tall, with its clips.
 * The root's children are named, so the clips find their parts.
 */
export function buildSculpt(spec: SculptSpec): { scene: Group; animations: AnimationClip[] } {
  const mats = materialsFor(spec);
  const pivots = new Map<string, Group>();
  const inners = new Map<string, Group>();
  const model = new Group();
  model.name = "model";
  for (const p of spec.parts) {
    const pivot = new Group();
    pivot.name = p.id;
    const inner = new Group();
    inner.name = p.id + "-in";
    if (p.rotation) pivot.rotation.set(p.rotation[0] * D2R, p.rotation[1] * D2R, p.rotation[2] * D2R);
    // Limbs turn at their joint: the pivot sits at the joint, the part hangs from it.
    const j = joint(p);
    const at = new Vector3(...p.position);
    if (j) {
      at.add(j.clone().applyEuler(pivot.rotation));
      inner.position.copy(j).multiplyScalar(-1);
    }
    pivot.position.copy(at);
    const { geo, scale } = geometryFor(p);
    const mesh = new Mesh(geo, mats.get(p.material) ?? [...mats.values()][0]);
    mesh.name = p.id + "-mesh";
    mesh.scale.set(...scale);
    inner.add(mesh);
    pivot.add(inner);
    pivots.set(p.id, pivot);
    inners.set(p.id, inner);
  }
  for (const p of spec.parts) (p.parent && inners.get(p.parent) ? inners.get(p.parent)! : model).add(pivots.get(p.id)!);
  // Mirrored twins, made after the tree so each twin carries its own children.
  const byId = new Map(spec.parts.map((p) => [p.id, p]));
  const underMirror = (p: SculptPart) => {
    let up = p.parent ? byId.get(p.parent) : undefined;
    for (let i = 0; up && i < 64; i++) {
      if (up.mirror) return true;
      up = up.parent ? byId.get(up.parent) : undefined;
    }
    return false;
  };
  for (const p of spec.parts) {
    if (!p.mirror || underMirror(p)) continue;
    const src = pivots.get(p.id)!;
    const twin = src.clone(true);
    mirrorTree(twin);
    src.parent!.add(twin);
  }
  // A prop held in one hand stays out of the other.
  for (const p of spec.parts) if (p.only) model.getObjectByName(p.id + "_m")?.removeFromParent();
  // Stand it on the ground, centred, 2 units tall.
  model.updateMatrixWorld(true);
  const box = new Box3().setFromObject(model);
  const size = box.getSize(new Vector3());
  const c = box.getCenter(new Vector3());
  model.position.set(-c.x, -box.min.y, -c.z);
  const holder = new Group();
  holder.name = "holder";
  holder.scale.setScalar(2 / Math.max(size.y, size.x * 0.8, size.z * 0.8, 0.01));
  holder.add(model);
  const scene = new Group();
  scene.name = "mascot";
  scene.add(holder);
  return { scene, animations: clips(spec, scene) };
}

/** Idle, hello and yes, made from what each part is. */
function clips(spec: SculptSpec, root: Group): AnimationClip[] {
  const holder = root.getObjectByName("holder")!;
  const nodes = new Map<string, Object3D>();
  root.traverse((o) => o.name && nodes.set(o.name, o));
  const of = (role: SculptPart["role"]) =>
    spec.parts
      .filter((p) => p.role === role)
      .flatMap((p) => [nodes.get(p.id), nodes.get(p.id + "_m")])
      .filter((n): n is Object3D => !!n);
  // Which side of the middle a limb hangs on (the viewer's right is +1), from where it really is,
  // so a limb the AI wrote on the left still raises outward.
  root.updateMatrixWorld(true);
  const mid = new Box3().setFromObject(root).getCenter(new Vector3()).x;
  const side = (n: Object3D) => (n.getWorldPosition(new Vector3()).x >= mid ? 1 : -1);
  const heads = of("head").slice(0, 1);
  const arms = of("arm");
  // The waving arm: the first one on the viewer's right. Its twin (if any) stays down.
  const right = arms.filter((n) => side(n) > 0).slice(0, 1);
  const left = arms.filter((n) => side(n) < 0).slice(0, 1);
  const hop = (times: number[], ups: number[]) =>
    new VectorKeyframeTrack(`${holder.name}.position`, times, ups.flatMap((u) => [0, u, 0]));

  // Idle: breathing bob (or sway), a slow nod, arms swinging a little, wings flapping, tails swishing.
  const P = spec.idle === "flap" ? 2.4 : 4.8;
  const idle: KeyframeTrack[] = [hop([0, P / 2, P], [0, 0.05, 0])];
  if (spec.idle === "sway") idle.push(wobble(holder, 2, 3, P));
  for (const n of heads) idle.push(wobble(n, 0, 4, P, 0.6));
  for (const n of arms) idle.push(wobble(n, 0, 7 * side(n), P, side(n) > 0 ? 0 : Math.PI));
  for (const n of of("wing")) idle.push(wobble(n, 2, 22 * side(n), P / 4));
  for (const n of of("tail")) idle.push(wobble(n, 1, 14, P / 2));

  // Hello: the right arm goes up and waves three times; the head tilts toward it.
  const hello: KeyframeTrack[] = [];
  if (right.length) {
    const t = [0, 0.32, 0.55, 0.8, 1.05, 1.3, 1.55, 1.95];
    hello.push(turnTrack(right[0], 2, t, [0, 150, 122, 158, 122, 158, 140, 0]));
    for (const n of left) hello.push(turnTrack(n, 2, [0, 0.5, 1.95], [0, -8, 0]));
    for (const n of heads) hello.push(turnTrack(n, 2, [0, 0.4, 1.5, 1.95], [0, 9, 9, 0]));
    hello.push(hop([0, 0.25, 0.5, 1.95], [0, 0.06, 0, 0]));
  } else {
    // No arms: a little hop and a full turn.
    hello.push(hop([0, 0.3, 0.6, 1.4], [0, 0.22, 0, 0]));
    hello.push(turnTrack(holder, 1, [0, 0.35, 0.7, 1.05, 1.4], [0, 90, 180, 270, 360]));
  }
  for (const n of of("wing")) hello.push(turnTrack(n, 2, [0, 0.2, 0.4, 0.6, 0.8, 1.95], [0, 34, 0, 34, 0, 0].map((a) => a * side(n))));

  // Yes: both arms up, two hops.
  const yes: KeyframeTrack[] = [hop([0, 0.3, 0.55, 0.8, 1.05, 1.6], [0, 0.26, 0, 0.16, 0, 0])];
  for (const n of arms) yes.push(turnTrack(n, 2, [0, 0.25, 0.55, 0.8, 1.25, 1.6], [0, 160, 145, 160, 150, 0].map((a) => a * side(n))));
  for (const n of heads) yes.push(turnTrack(n, 0, [0, 0.3, 1.2, 1.6], [0, -8, -8, 0]));
  for (const n of of("wing")) yes.push(turnTrack(n, 2, [0, 0.15, 0.3, 0.45, 0.6, 1.6], [0, 36, 0, 36, 0, 0].map((a) => a * side(n))));

  return [new AnimationClip("idle", P, idle), new AnimationClip("hello", 1.95, hello), new AnimationClip("yes", 1.6, yes)];
}
