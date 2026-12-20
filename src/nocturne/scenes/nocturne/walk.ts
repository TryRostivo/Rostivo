// 📖 Docs: obsidian/frontend/nocturne-scenes.md

/**
 * Second scene: the hero walks (in place, looped) along a night street seen
 * from the side. The street scrolls past at the walking speed, so his feet
 * stay planted. Everything is procedural, black and white, drawn with the ink
 * shader; only the coat and glasses are yellow.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { createHero, makeNDSwap } from "./hero";
import { grey, v3, type Ink, type InkOptions, type Uniform } from "./ink";

const SPEED = 0.486; // m/s, measured from the baked walk (planted foot speed)
const L = 160; // length of one street tile (m); 3 copies are scrolled and wrapped
/**
 * The near row's height (floors over the shop floor): the street is cut out on the black page, below
 * the hero with a gap, so nothing may rise past the picture's top (WALK_ABOVE in nocturne.ts); the
 * antennas on its roofs, the mid row and the far skyline are kept lower than the near roofs on screen.
 */
const MAX_FLOORS = 2;
/** The cut-out street's pavement fades into the black from z -0.3 (at his feet) to 3.2 (by the camera): a long ramp, so it reads as a gradient at every camera height. */
const FADE_Z = [-0.3, 3.2] as const;

/** Deterministic PRNG (mulberry32): the street is the same on every visit. */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Pointer {
  x: number;
  y: number;
}

export function createWalkScene(ink: Ink) {
  const { inkMaterial, ndMaterial, textures } = ink;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.3, 3000);
  const shift: Uniform<THREE.Vector3> = { value: new THREE.Vector3() }; // keeps shader noise glued to the scenery

  /* ---------------- materials ---------------- */
  // fog by distance from the camera: near street / facades / mid row / far skyline
  /**
   * The pavement darkens into the black towards the camera in the world (z FADE_Z[0] … [1]; he walks at
   * z 0, the camera stands at ~4.3): the street's bottom fades with its perspective as the camera comes
   * down. On only for the page's cut-out street (`cutout`), not the feet panel.
   */
  const fadeZ = { value: new THREE.Vector3(FADE_Z[0], FADE_Z[1], 0) };
  const NEAR: InkOptions = { fogNear: 18, fogFar: 120, fogMax: 0.6, shift, fadeZ };
  const MID: InkOptions = { fogNear: 18, fogFar: 110, fogMax: 0.75, shift };
  const FAR: InkOptions = { fogNear: 30, fogFar: 170, fogMax: 0.88, shift };
  const SKY_MIST = { col: v3(0.085, 0.085, 0.09), y0: -40, y1: 260, near: 140, far: 400 }; // neutral grey
  const M = {
    ground: inkMaterial(0, { ...NEAR, toneOff: -0.04 }),
    road: inkMaterial(0, { ...NEAR, toneOff: -0.16 }),
    curb: inkMaterial(0, { ...NEAR, toneOff: 0.05 }),
    bld: inkMaterial(0, NEAR),
    bldDark: inkMaterial(0, { ...NEAR, toneOff: -0.22 }),
    mid: inkMaterial(0, { ...MID, toneOff: -0.06 }),
    far: inkMaterial(0, { ...FAR, toneOff: -0.12 }),
    black: inkMaterial(2, NEAR),
    joint: inkMaterial(0, { ...NEAR, toneOff: -0.3 }),
    blackFar: inkMaterial(2, FAR),
    winHi: inkMaterial(1, { ...NEAR, glow: grey(0.46) }),
    winLo: inkMaterial(1, { ...NEAR, glow: grey(0.24) }),
    winY: inkMaterial(1, { ...NEAR, glow: grey(0.62) }),
    winMid: inkMaterial(1, { ...MID, glow: grey(0.3) }),
    winMidY: inkMaterial(1, { ...MID, glow: grey(0.45) }),
    winFar: inkMaterial(1, { ...FAR, glow: grey(0.26) }),
    shop: inkMaterial(1, { ...NEAR, glow: grey(0.3) }),
    shopY: inkMaterial(1, { ...NEAR, glow: grey(0.5) }),
    lamp: inkMaterial(1, { ...NEAR, glow: grey(0.72) }),
    bulbY: inkMaterial(1, { ...NEAR, glow: grey(0.9) }),
    marking: inkMaterial(1, { ...NEAR, glow: grey(0.24) }),
    puddle: inkMaterial(4, NEAR),
  };
  type Key = keyof typeof M;

  const sky = new THREE.Mesh(new THREE.SphereGeometry(2500, 64, 32), inkMaterial(5, { side: THREE.BackSide, mist: SKY_MIST }));
  sky.frustumCulled = false;
  scene.add(sky);
  const moonPos = new THREE.Vector3(-380, 620, -1400);
  const moon = new THREE.Mesh(new THREE.CircleGeometry(34, 48), inkMaterial(1, { glow: grey(0.78), fogMax: 0 }));
  moon.position.copy(moonPos);
  moon.lookAt(0, 0, 0);
  scene.add(moon);

  /* ---------------- geometry bins (merged per material) ---------------- */
  const bins: Partial<Record<Key, THREE.BufferGeometry[]>> = {};
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitPlane = new THREE.PlaneGeometry(1, 1);
  const _m = new THREE.Matrix4(),
    _q = new THREE.Quaternion(),
    _e = new THREE.Euler(),
    _p = new THREE.Vector3(),
    _s = new THREE.Vector3();
  function put(key: Key, geo: THREE.BufferGeometry, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
    (bins[key] ??= []).push(geo.clone().applyMatrix4(_m));
  }
  // box by its min corner + size (y from the ground up)
  const box = (key: Key, x: number, y: number, z: number, w: number, h: number, d: number) =>
    put(key, unitBox, x + w / 2, y + h / 2, z + d / 2, w, h, d);
  // flat quad facing +Z
  const quad = (key: Key, x: number, y: number, z: number, w: number, h: number) => put(key, unitPlane, x, y, z, w, h, 1);
  const flat = (key: Key, x: number, z: number, w: number, d: number, y = 0) => put(key, unitPlane, x, y, z, w, d, 1, -Math.PI / 2, 0, 0);

  const signs: THREE.Mesh[] = []; // textured signs stay separate meshes (one texture each)
  const texCache = new Map<string, THREE.ShaderMaterial>();
  function sign(kind: "v" | "h" | "badge" | "stripes", text: string, x: number, y: number, z: number, w: number, h: number) {
    const k = kind + text;
    let mat = texCache.get(k);
    if (!mat) {
      const t =
        kind === "v"
          ? textures.vText(text, { inverse: text.length % 2 === 0 })
          : kind === "h"
            ? textures.hText(text, { inverse: text.length % 3 === 0, w: 1024, h: 320 })
            : kind === "badge"
              ? textures.badge("R.05", "CAP\n5X\nX1.5")
              : textures.stripes();
      mat = inkMaterial(3, { ...NEAR, glow: grey(0.32), map: t });
      texCache.set(k, mat);
    }
    const g = unitPlane.clone();
    const uv = g.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); // textures use the glTF (top = 0) convention
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, 1);
    signs.push(mesh);
  }

  const R = rng(20251101);
  const rr = (a: number, b: number) => a + R() * (b - a);
  const cursor = new Map<readonly string[], number>();
  const pick = (arr: readonly string[]) => {
    const i = cursor.get(arr) ?? Math.floor(R() * arr.length);
    cursor.set(arr, i + 1);
    return arr[i % arr.length];
  };
  const WORDS_V = ["5X", "LEAGUE", "CAP", "PICK", "PRO", "SCORE", "R", "TEAM"] as const;
  const WORDS_H = ["ROSTIVO", "DRAFT", "7 DAYS", "SCORE", "LEAGUE", "R.05", "99 →", "WEEKLY"] as const;

  /* ---------------- street: ground, curbs, markings, puddles ---------------- */
  // near sidewalk (hero walks at z = 0) .. road .. far sidewalk .. facades at z = -13
  flat("ground", L / 2, 3.5, L, 15);
  box("curb", 0, -0.05, -4.3, L, 0.17, 0.3);
  flat("road", L / 2, -7.5, L, 6.4, -0.05);
  box("curb", 0, -0.05, -11.0, L, 0.17, 0.3);
  flat("ground", L / 2, -12.6, L, 3.2, 0.08);
  // and the ground runs on behind the facades, under the mid row and the far skyline, to z -125: in the
  // gaps between the buildings the street's ground goes on, the glow behind is only sky above it
  flat("mid", L / 2, -69.6, L, 111, -0.02);
  // paving joints every metre: they make the ground's motion read clearly
  for (let x = 0; x < L; x += 1.0) flat("joint", x, 3.0, 0.025, 14, 0.004);
  for (const z of [-2.5, -1.0, 0.5, 2.0, 3.5, 5.0, 6.5, 8.0]) flat("joint", L / 2, z, L, 0.025, 0.004);
  for (let x = 0; x < L; x += 6) flat("marking", x + 1.5, -7.5, 3, 0.14, -0.04);
  for (let i = 0; i < 16; i++) {
    put("puddle", new THREE.CircleGeometry(1, 20), rr(0, L), -0.035, rr(-10.2, -4.8), rr(0.8, 2.6), rr(0.25, 0.6), 1, -Math.PI / 2, 0, 0);
  }
  for (let i = 0; i < 7; i++) {
    put("puddle", new THREE.CircleGeometry(1, 20), rr(0, L), 0.006, rr(-3.5, 4), rr(0.5, 1.4), rr(0.2, 0.4), 1, -Math.PI / 2, 0, 0);
  }

  /* ---------------- near row of buildings (across the road) ---------------- */
  const FACADE = -14;
  let x = 0;
  while (x < L - 4) {
    const w = rr(6, 13);
    if (x + w > L) break;
    const floors = Math.min(1 + Math.floor(R() * R() * 4.5), MAX_FLOORS);
    const fh = 3.2;
    const h = 4.2 + floors * fh;
    const z0 = FACADE - rr(0, 1.2);
    const dark = R() < 0.3;
    box(dark ? "bldDark" : "bld", x, 0, z0 - 10, w, h, 10);
    box("bldDark", x - 0.15, h, z0 - 0.4, w + 0.3, 0.35, 0.8); // cornice
    // ground floor: shop window, awning, sign
    const shopW = w - 1.6;
    if (R() < 0.3) {
      // closed: roller shutter
      quad("bldDark", x + w / 2, 1.35, z0 + 0.03, shopW, 2.3);
      for (let k = 0; k < 8; k++) box("black", x + 0.8, 0.35 + k * 0.28, z0 + 0.04, shopW, 0.03, 0.02);
    } else {
      quad(R() < 0.07 ? "shopY" : "shop", x + w / 2, 1.35, z0 + 0.03, shopW, 2.3);
      const n = Math.max(2, Math.round(shopW / 1.4));
      for (let k = 1; k < n; k++) box("black", x + 0.8 + (shopW * k) / n - 0.04, 0.2, z0 + 0.04, 0.08, 2.3, 0.04);
      box("black", x + 0.8, 2.05, z0 + 0.04, shopW, 0.07, 0.04);
    }
    box("black", x + 0.6, 0, z0 + 0.01, 0.2, 2.6, 0.12); // door frame / pillar
    if (R() < 0.6) put("bldDark", unitBox, x + w / 2, 3.0, z0 + 0.55, shopW + 0.4, 0.12, 1.2, 0.18, 0, 0);
    if (R() < 0.7) sign("h", pick(WORDS_H), x + w / 2, 3.7, z0 + 0.06, Math.min(shopW, 4.2), 0.9);
    // upper floors: windows in bays, balconies, AC units, pipes
    const bays = Math.max(2, Math.round(w / 2.4));
    const bw = w / bays;
    for (let f = 0; f < floors; f++) {
      const y = 4.2 + f * fh + 1.5;
      const balcony = R() < 0.3;
      for (let b = 0; b < bays; b++) {
        const cx = x + bw * (b + 0.5);
        const r = R();
        const key: Key = r < 0.025 ? "winY" : r < 0.28 ? "winHi" : r < 0.5 ? "winLo" : "black";
        quad(key, cx, y, z0 + 0.03, bw * 0.55, 1.5);
        if (!balcony && R() < 0.14) box("bldDark", cx - 0.4, y - 1.25, z0, 0.8, 0.55, 0.45); // AC unit
      }
      if (balcony) {
        box("bldDark", x + 0.3, y - 1.5, z0, w - 0.6, 0.12, 0.9);
        box("bld", x + 0.3, y - 1.4, z0 + 0.85, w - 0.6, 0.85, 0.05);
      }
    }
    if (R() < 0.5) box("black", x + w - 0.35, 0, z0 + 0.02, 0.1, h, 0.1); // drain pipe
    if (R() < 0.55 && floors >= 3)
      sign("v", pick(WORDS_V), x + (R() < 0.5 ? 0.8 : w - 0.8), 4.2 + fh * 1.3, z0 + 0.35, 0.95, Math.min(floors * fh - 1.5, 5.2));
    // rooftop clutter
    if (R() < 0.5) put("bldDark", new THREE.CylinderGeometry(0.8, 0.8, 1.6, 12), x + rr(1.5, w - 1.5), h + 0.8, z0 - rr(2, 6));
    if (R() < 0.4) box("black", x + rr(1, w - 1), h, z0 - 3, 0.06, rr(1, 1.8), 0.06);
    if (R() < 0.15 && floors >= 4) sign(R() < 0.5 ? "badge" : "stripes", "", x + w / 2, h + 2.2, z0 - 1, 4.2, 3.1);
    x += w + (R() < 0.45 ? rr(1.5, 4) : 0);
  }

  /* ---------------- mid row: taller blocks behind ---------------- */
  x = rr(-4, 0);
  while (x < L - 6) {
    const w = rr(9, 18);
    if (x + w > L) break;
    const h = R() < 0.2 ? rr(14, 19) : rr(8, 15); // (cut out over the hero: no towering slab)
    const z0 = -34 - rr(0, 6);
    box("mid", x, 0, z0 - 12, w, h, 12);
    const cols = Math.round(w / 2.2),
      rows = Math.floor((h - 6) / 3.1);
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const q = R();
        if (q > 0.24) continue;
        quad(q < 0.025 ? "winMidY" : "winMid", x + ((c + 0.5) * w) / cols, 6 + r * 3.1, z0 + 0.04, 1.1, 1.4);
      }
    if (R() < 0.5) box("blackFar", x + w * 0.3, h, z0 - 4, 0.1, rr(2, 4), 0.1);
    if (R() < 0.4) put("mid", new THREE.CylinderGeometry(1.1, 1.1, 2.2, 12), x + w * 0.7, h + 1.1, z0 - 5);
    x += w + (R() < 0.5 ? rr(4, 12) : rr(0.5, 2));
  }

  /* ---------------- far skyline ---------------- */
  x = rr(-8, 0);
  while (x < L - 8) {
    const w = rr(10, 22);
    if (x + w > L) break;
    const h = R() < 0.2 ? rr(22, 30) : rr(12, 24); // (low: they rise over the hero's bottom, a little)
    const z0 = -70 - rr(0, 30);
    box("far", x, 0, z0 - 15, w, h, 15);
    const cols = Math.round(w / 3),
      rows = Math.floor(h / 4);
    for (let r = 2; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        if (R() > 0.1) continue;
        quad("winFar", x + ((c + 0.5) * w) / cols, r * 4, z0 + 0.05, 1.4, 1.8);
      }
    if (R() < 0.35) box("blackFar", x + w / 2, h, z0 - 7, 0.25, rr(3, 8), 0.25);
    x += w + rr(6, 24);
  }

  /* ---------------- street furniture: lamps, utility poles, cables with bulbs ---------------- */
  for (let lx = 3; lx < L; lx += 16) {
    // lamp post at the kerb behind him, arm over the road
    box("black", lx, 0, -3.9, 0.16, 5.6, 0.16);
    box("black", lx - 0.05, 5.5, -5.0, 0.1, 0.1, 1.2);
    box("lamp", lx - 0.2, 5.25, -5.25, 0.4, 0.12, 0.5);
    box("bldDark", lx - 0.04, 0, -3.94, 0.24, 0.35, 0.24);
  }
  const poles: number[] = [];
  for (let px = 8; px < L; px += 20) {
    poles.push(px);
    box("black", px, 0, -11.9, 0.22, 8.5, 0.22);
    box("black", px - 0.8, 7.6, -11.9, 1.8, 0.1, 0.1);
  }
  poles.push(poles[0] + L); // continue into the next tile seamlessly
  function cable(key: Key, xa: number, xb: number, ya: number, yb: number, z: number, sag: number, r: number) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      pts.push(new THREE.Vector3(xa + (xb - xa) * t, ya + (yb - ya) * t - sag * 4 * t * (1 - t), z));
    }
    put(key, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, r, 4, false), 0, 0, 0);
    return pts;
  }
  for (let i = 0; i < poles.length - 1; i++) {
    const a = poles[i],
      b = poles[i + 1];
    cable("black", a, b, 7.6, 7.6, -11.6, 0.7, 0.025);
    cable("black", a - 0.7, b - 0.7, 7.55, 7.55, -11.55, 0.9, 0.02);
    const pts = cable("black", a + 0.6, b + 0.6, 7.2, 7.2, -11.2, 1.3, 0.018);
    for (let k = 1; k < 16; k += 2) {
      const p = pts[k];
      put(k % 6 === 1 ? "bulbY" : "lamp", new THREE.SphereGeometry(0.09, 8, 6), p.x, p.y - 0.12, p.z);
    }
  }

  /* ---------------- build one tile, then two more copies ---------------- */
  const tile = new THREE.Group();
  for (const [key, list] of Object.entries(bins) as [Key, THREE.BufferGeometry[]][]) {
    // all pieces share position/normal/uv; drop anything else so merging never fails
    for (const g of list) for (const a of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(a)) g.deleteAttribute(a);
    const merged = mergeGeometries(
      list.map((g) => (g.index ? g.toNonIndexed() : g)),
      false,
    );
    const mesh = new THREE.Mesh(merged, M[key]);
    mesh.frustumCulled = false;
    tile.add(mesh);
  }
  for (const s of signs) tile.add(s);
  const street = new THREE.Group();
  const tiles = [tile, tile.clone(), tile.clone()];
  tiles.forEach((t) => street.add(t));
  scene.add(street);

  /* ---------------- hero ---------------- */
  const heroRig = createHero(ink, { clip: "Walk" });
  const hero = heroRig.group;
  hero.rotation.y = Math.PI / 2; // the model faces +Z; walk towards +X (screen right)
  scene.add(hero);

  /* ---------------- per frame ---------------- */
  let offset = 0;
  /** The feet panel's camera (m, he is at the origin walking to +X) and the point it looks at. */
  const FEET_CAM = [-0.86, 0.17, 0.42], FEET_LOOK = [0.08, 0.17, 0];
  /** How far the camera travels (m) each side of its rest height while the card crosses the screen. */
  const CAM_DROP = 0.75;
  const _look = new THREE.Vector3();
  const base = { pos: new THREE.Vector3(), target: new THREE.Vector3() };
  /**
   * Frame the street for a band `fw` × `bandH` px (he fills ~60% of its height) and a picture that
   * reaches `ext` px above it (the buildings rise past the band; the sky is cut away): the projection
   * is the band's widened evenly up and down, only `down` px (≤ `ext`) of the bottom extension drawn.
   */
  function resize(fw: number, bandH: number, ext = 0, down = 0) {
    const aspect = fw / Math.max(bandH, 1);
    camera.aspect = aspect;
    camera.fov = 40;
    const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    // he fills ~60% of the card's height; on a wider card keep the same street width around him
    const d = Math.max(4.3, 1.25 / (tanH * aspect));
    const camY = 1.0;
    const tilt = Math.atan2(camY, d) - THREE.MathUtils.degToRad(camera.fov / 2) * 0.72;
    base.pos.set(0, camY, d);
    base.target.set(0, camY - Math.tan(tilt) * d, 0);
    const fh = bandH + 2 * ext;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(tanH * (fh / Math.max(bandH, 1))));
    camera.aspect = fw / Math.max(fh, 1);
    if (ext > 0) camera.setViewOffset(fw, fh, 0, 0, fw, bandH + ext + Math.min(down, ext));
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  /** The cut-out walk (the page's second block): no sky, no moon — the street over the black page. */
  function cutout(on: boolean) {
    sky.visible = !on;
    moon.visible = !on;
    fadeZ.value.z = on ? 1 : 0;
  }
  /**
   * `sway` scales the idle camera motion (0 under reduced motion). `scroll` +1 … −1 while the card
   * crosses the screen: the camera comes down from above his head to his knees, still looking at him,
   * so the angle on him changes as the page scrolls.
   */
  function update(dt: number, t: number, pointer: Pointer, sway: number, scroll = 0) {
    offset += SPEED * dt;
    shift.value.x = offset;
    const p = -(offset % L) - L;
    tiles.forEach((tl, i) => {
      tl.position.x = p + i * L;
    });
    heroRig.update(dt);
    camera.position.copy(base.pos);
    // gentle parallax that orbits around him, so he stays in the centre
    camera.position.x += pointer.x * 0.3 + Math.sin(t * 0.21) * 0.04 * sway;
    camera.position.y += -pointer.y * 0.1 + Math.sin(t * 0.33) * 0.02 * sway + scroll * CAM_DROP;
    _look.copy(base.target);
    _look.y += scroll * CAM_DROP * 0.35;
    camera.lookAt(_look);
    sky.position.copy(camera.position);
  }
  /* ---------------- the feet panel (the tower block): his stride, close, low, from behind ---------------- */
  const feetCam = new THREE.PerspectiveCamera(32, 2.4, 0.03, 200);
  /** Low by the pavement, behind him and a little to his side (he walks to +X): heel, stride, the hem. */
  function aimFeet(aspect: number) {
    feetCam.aspect = aspect;
    feetCam.position.set(FEET_CAM[0], FEET_CAM[1], FEET_CAM[2]);
    feetCam.lookAt(FEET_LOOK[0], FEET_LOOK[1], FEET_LOOK[2]);
    feetCam.updateProjectionMatrix();
  }

  // before the outline pass: the coat needs the wind-aware outline material
  const outlinePass = makeNDSwap(scene, ndMaterial, heroRig);
  return { scene, camera, ready: heroRig.ready, resize, cutout, update, outlinePass, moonPos, feetCam, aimFeet };
}

export type WalkScene = ReturnType<typeof createWalkScene>;
