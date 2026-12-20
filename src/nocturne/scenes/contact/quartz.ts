// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The contact block"

import * as THREE from "three";

import { MAX_PLANES } from "./shaders";

/** A small seeded random: the same seed always cuts the same stone. */
export const seeded = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

export interface QuartzShape {
  /** Its radius and half its length. */
  r: number;
  h: number;
  sides: number;
  /** How blunt its points are. */
  tip: number;
  bevels: number;
}

export interface Quartz {
  geometry: THREE.BufferGeometry;
  /** Its facets' planes (normal, distance), for the light traced inside it. */
  planes: THREE.Vector4[];
  /** Point to point. */
  length: number;
}

/** A quartz: the space between planes (its sides, two uneven points, a few bevels), so every facet is truly flat. */
export function cutQuartz(seed: number, { r, h, sides, tip, bevels }: QuartzShape): Quartz {
  const random = seeded(seed);
  const planes: { n: THREE.Vector3; d: number }[] = [];
  const add = (n: THREE.Vector3, d: number) => planes.push({ n: n.normalize(), d });
  const around = (i: number) => ((i + (random() - 0.5) * 0.34) / sides) * Math.PI * 2;
  for (let i = 0; i < sides; i++) {
    const a = around(i);
    add(new THREE.Vector3(Math.cos(a), (random() - 0.5) * 0.05, Math.sin(a)), r * (0.84 + random() * 0.26));
  }
  for (const end of [1, -1]) {
    for (let i = 0; i < sides; i++) {
      const a = around(i);
      const k = tip * (0.82 + random() * 0.4);
      const n = new THREE.Vector3(Math.cos(a), end * k, Math.sin(a));
      const l = n.length();
      add(n, ((h * (end > 0 ? 1 : 0.9) + r * (0.55 + random() * 0.75)) * k) / l);
    }
  }
  for (let i = 0; i < bevels; i++) {
    const a = random() * Math.PI * 2;
    const end = random() < 0.5 ? 1 : -1;
    add(new THREE.Vector3(Math.cos(a), end * (0.35 + random() * 0.5), Math.sin(a)), r * (1.02 + random() * 0.16) + h * 0.3);
  }

  // its corners: every three planes' meeting point that no other plane cuts off
  const corners: THREE.Vector3[][] = planes.map(() => []);
  const m = new THREE.Matrix3();
  for (let i = 0; i < planes.length; i++) {
    for (let j = i + 1; j < planes.length; j++) {
      for (let k = j + 1; k < planes.length; k++) {
        const [a, b, c] = [planes[i], planes[j], planes[k]];
        m.set(a.n.x, a.n.y, a.n.z, b.n.x, b.n.y, b.n.z, c.n.x, c.n.y, c.n.z);
        if (Math.abs(m.determinant()) < 1e-5) continue;
        const p = new THREE.Vector3(a.d, b.d, c.d).applyMatrix3(m.invert());
        if (!planes.every((q) => q.n.dot(p) <= q.d + 1e-4)) continue;
        for (const f of [i, j, k]) if (!corners[f].some((o) => o.distanceTo(p) < 1e-3)) corners[f].push(p);
      }
    }
  }

  const position: number[] = [];
  const normal: number[] = [];
  planes.forEach((plane, f) => {
    const ring = corners[f];
    if (ring.length < 3) return;
    const c = ring.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(ring.length);
    const u = ring[0].clone().sub(c).normalize();
    const w = plane.n.clone().cross(u);
    const angle = (p: THREE.Vector3) => {
      const o = p.clone().sub(c);
      return Math.atan2(o.dot(w), o.dot(u));
    };
    ring.sort((a, b) => angle(a) - angle(b));
    for (let i = 1; i < ring.length - 1; i++) {
      for (const p of [ring[0], ring[i], ring[i + 1]]) {
        position.push(p.x, p.y, p.z);
        normal.push(plane.n.x, plane.n.y, plane.n.z);
      }
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  const ys = position.filter((_, i) => i % 3 === 1);
  return {
    geometry,
    planes: Array.from({ length: MAX_PLANES }, (_, i) =>
      planes[i] ? new THREE.Vector4(planes[i].n.x, planes[i].n.y, planes[i].n.z, planes[i].d) : new THREE.Vector4(0, 1, 0, 1e3),
    ),
    length: Math.max(...ys) - Math.min(...ys),
  };
}
