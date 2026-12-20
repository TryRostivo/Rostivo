// 📖 Docs: obsidian/frontend/nocturne-scenes.md

/**
 * Procedural pose layers over a baked clip (the hero in the Core hall): turn a bone about a world axis,
 * aim it, and a two-bone IK that puts a hand on a target. Each works in world space on bones whose
 * world matrices are current, and leaves the chain's world matrices current again — call them in
 * order from the root out, after the mixer has posed the skeleton and `updateMatrixWorld(true)` ran.
 */
import * as THREE from "three";

const _pw = new THREE.Quaternion(),
  _bw = new THREE.Quaternion(),
  _q = new THREE.Quaternion(),
  _a = new THREE.Vector3(),
  _b = new THREE.Vector3(),
  _c = new THREE.Vector3(),
  _t = new THREE.Vector3(),
  _n = new THREE.Vector3(),
  _e = new THREE.Vector3();

/** Apply a world-space rotation `q` to `bone` (weight 0..1), keeping its parent; refresh its subtree. */
export function rotateBoneWorldQ(bone: THREE.Object3D, q: THREE.Quaternion, weight = 1): void {
  if (weight <= 0) return;
  const parent = bone.parent;
  if (parent) parent.getWorldQuaternion(_pw);
  else _pw.identity();
  bone.getWorldQuaternion(_bw);
  _q.identity().slerp(q, Math.min(weight, 1));
  // new local = parentWorld⁻¹ · q · boneWorld
  bone.quaternion.copy(_pw.invert()).multiply(_q).multiply(_bw);
  bone.updateMatrixWorld(true);
}

/** Turn `bone` by `angle` (rad) about a world axis. */
export function rotateBoneWorld(bone: THREE.Object3D, axis: THREE.Vector3, angle: number, weight = 1): void {
  rotateBoneWorldQ(bone, _q.setFromAxisAngle(axis, angle).clone(), weight);
}

/** Turn `bone` so the direction from it to `child` points along `dir` (world), by `weight`. */
export function aimBone(bone: THREE.Object3D, child: THREE.Object3D, dir: THREE.Vector3, weight = 1): void {
  bone.getWorldPosition(_a);
  child.getWorldPosition(_b);
  const from = _b.sub(_a).normalize();
  rotateBoneWorldQ(bone, new THREE.Quaternion().setFromUnitVectors(from, _c.copy(dir).normalize()), weight);
}

/**
 * Two-bone IK: `upper` (shoulder joint) → `lower` (elbow) → `end` (wrist or fingertip). Bends in the
 * plane holding `pole` (a world direction the elbow points to), puts `end` on `target` (or as close as
 * the arm reaches), blended by `weight`.
 */
export function twoBoneIK(
  upper: THREE.Object3D,
  lower: THREE.Object3D,
  end: THREE.Object3D,
  target: THREE.Vector3,
  pole: THREE.Vector3,
  weight = 1,
): void {
  if (weight <= 0) return;
  const S = upper.getWorldPosition(new THREE.Vector3());
  const E = lower.getWorldPosition(new THREE.Vector3());
  const W = end.getWorldPosition(new THREE.Vector3());
  const a = S.distanceTo(E);
  const b = E.distanceTo(W);
  _t.copy(target).sub(S);
  const d = THREE.MathUtils.clamp(_t.length(), Math.abs(a - b) + 1e-3, (a + b) * 0.999);
  const dir = _t.normalize();
  // the elbow: law of cosines, in the plane of (dir, pole)
  const cosA = (a * a + d * d - b * b) / (2 * a * d);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  _n.copy(pole).addScaledVector(dir, -pole.dot(dir));
  if (_n.lengthSq() < 1e-8) _n.set(0, -1, 0).addScaledVector(dir, dir.y);
  _n.normalize();
  const elbow = _e.copy(S).addScaledVector(dir, a * cosA).addScaledVector(_n, a * sinA);
  aimBone(upper, lower, elbow.clone().sub(S), weight);
  // then the forearm onto the target
  const E2 = lower.getWorldPosition(new THREE.Vector3());
  const T2 = S.clone().addScaledVector(dir, d);
  aimBone(lower, end, T2.sub(E2), weight);
}
