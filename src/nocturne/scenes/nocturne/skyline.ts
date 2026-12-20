// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The ride's city"

/**
 * The night city the lift rises over: streets on a grid, downtowns swelling out of it, a dozen towers taller
 * than floor 99 against the glow on the horizon, the moon behind them, a river of car lights running straight
 * away from the window. Built in code from a fixed seed (always the same city), a wedge in front of the
 * window only. The ground is ONE plane with its streets and lights painted in its shader: the model it
 * replaces laid ground, road and water a few centimetres apart, and from a kilometre up they flickered
 * through each other with every move.
 */
import * as THREE from "three";

import { grey, v3, type Ink, type InkOptions } from "./ink";

/** The lift (we look along +x from here). */
export const LIFT_AT = { x: 43.5, z: -900 };
const PITCH = 120, STREET = 26; // a block and its street (m)
const AVENUE = 74; // the wide street straight ahead
const NEAR_END = 4600, FAR_END = 14000;
const SPREAD = 0.95; // the wedge's half-width, × the distance

/** Downtowns: where, how wide, how much taller. */
const CENTRES = [
  { x: 1150, z: -1500, s: 300, h: 330 }, { x: 1700, z: -420, s: 330, h: 360 }, { x: 2900, z: -1900, s: 600, h: 520 },
  { x: 3600, z: -150, s: 620, h: 540 }, { x: 5600, z: -1300, s: 900, h: 620 }, { x: 8200, z: -3300, s: 1300, h: 760 },
  { x: 9000, z: 900, s: 1400, h: 800 },
];
/** The towers that stand over the horizon: distance, angle from straight ahead (°, − left), width, height. */
const GIANTS: [number, number, number, number, "steps" | "blade" | "twin"][] = [
  [1250, -21, 92, 1640, "steps"], [2150, -13, 96, 1700, "blade"], [3300, -24, 150, 1780, "twin"], [2700, -5.6, 110, 1610, "steps"],
  [4600, -9.5, 170, 1900, "blade"], [5200, 4.4, 180, 1840, "steps"], [3000, 7.6, 120, 1760, "twin"], [1750, 14.5, 96, 1600, "blade"],
  [4200, 17, 170, 1880, "steps"], [2500, 25, 120, 1720, "steps"], [7200, -17, 260, 2100, "steps"], [7600, 11, 260, 2060, "blade"],
];
/** The glow over the horizon and in the far streets; what the far city fades into. */
const HAZE = v3(0.3, 0.222, 0.045);

function random(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Boxes gathered into one geometry: four walls and a roof each (nobody sees their feet). */
class Masses {
  private p: number[] = [];
  private n: number[] = [];
  private i: number[] = [];
  /** A block `w` × `d` round (x, z), from `y0` to `y1`, its top `k` of its foot. */
  add(x: number, z: number, w: number, d: number, y0: number, y1: number, k = 1) {
    const a = w / 2, b = d / 2, A = a * k, B = b * k;
    const foot = [[x - a, z - b], [x + a, z - b], [x + a, z + b], [x - a, z + b]];
    const top = [[x - A, z - B], [x + A, z - B], [x + A, z + B], [x - A, z + B]];
    const normal = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]];
    for (let s = 0; s < 4; s++) {
      const t = (s + 1) % 4, at = this.p.length / 3;
      this.p.push(foot[s][0], y0, foot[s][1], foot[t][0], y0, foot[t][1], top[t][0], y1, top[t][1], top[s][0], y1, top[s][1]);
      for (let v = 0; v < 4; v++) this.n.push(...normal[s]);
      this.i.push(at, at + 2, at + 1, at, at + 3, at + 2);
    }
    if (k > 0.02) {
      const at = this.p.length / 3;
      for (const [tx, tz] of top) {
        this.p.push(tx, y1, tz);
        this.n.push(0, 1, 0);
      }
      this.i.push(at, at + 2, at + 1, at, at + 3, at + 2);
    }
  }
  mesh(material: THREE.Material): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3));
    g.setIndex(this.i);
    const m = new THREE.Mesh(g, material);
    m.frustumCulled = false;
    return m;
  }
}

const GROUND_FRAG = /* glsl */ `
  uniform float uTime; uniform float uDpr; uniform vec3 uHaze; uniform vec3 uYLight;
  varying vec3 vP;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  // a line of half-width w at distance d, never thinner than a pixel but dimmer instead (no twinkling)
  float line(float d, float w, float px) { float e = max(w, px); return (1.0 - smoothstep(e * 0.6, e * 1.4, d)) * min(1.0, w / px); }
  // car lights along s in a lane: dashes running at v m/s; too small to tell apart they melt into their mean
  float cars(float s, float lane, float v, float px) {
    float q = (s - uTime * v) / 26.0;
    float on = step(0.45, hash(vec2(floor(q), lane)));
    float f = fract(q);
    float len = clamp(0.13 + px * 0.05, 0.13, 0.42), soft = clamp(px / 26.0, 0.004, 0.1);
    float dash = on * smoothstep(0.0, soft, f) * (1.0 - smoothstep(len, len + soft, f));
    return mix(dash, 0.2, smoothstep(5.0, 13.0, px));
  }
  void main() {
    vec2 p = vP.xz;
    float dist = length(vP - cameraPosition);
    vec2 fw = max(fwidth(p), vec2(1e-3));
    float px = max(fw.x, fw.y);
    vec3 col = vec3(0.03, 0.03, 0.032);
    // the streets between the blocks: along x at rows of z, along z at rows of x
    float az = abs(p.y - (${LIFT_AT.z.toFixed(1)}));
    float row = (az - ${((AVENUE + PITCH - STREET) / 2).toFixed(1)}) / ${PITCH.toFixed(1)};       // whole numbers: a block's middle
    float dz = abs(fract(row) - 0.5) * ${PITCH.toFixed(1)};
    float rx = (p.x - 130.0) / ${PITCH.toFixed(1)};
    float dx = abs(fract(rx + 0.5 + ${((PITCH - STREET) / 2 / PITCH).toFixed(4)}) - 0.5) * ${PITCH.toFixed(1)};
    float far = 1.0 - smoothstep(2500.0, 6500.0, dist);
    float glow = 0.0; float warmth = 0.0;
    float idz = floor(row), idx = floor(rx);
    float busyZ = step(0.6, hash(vec2(idz, 3.0 + sign(p.y + 900.0)))), busyX = step(0.62, hash(vec2(idx, 8.0)));
    glow += line(dz, 1.6, fw.y) * (0.16 + 0.5 * busyZ) * far;
    glow += line(dx, 1.6, fw.x) * (0.16 + 0.5 * busyX) * far;
    // the avenue straight ahead: eight lanes, half of them coming, half going, to the horizon
    if (az < ${(AVENUE / 2 + 12).toFixed(1)}) {
      for (int i = 0; i < 4; i++) {
        float at = 7.0 + float(i) * 7.0;
        // (up close a car is its two lamps, far off one line of light)
        float lamps = mix(line(abs(abs(az - at) - 0.75), 0.3, fw.y), line(abs(az - at), 1.5, fw.y), smoothstep(0.3, 1.0, fw.y));
        float c = lamps * cars(p.x * (p.y > ${LIFT_AT.z.toFixed(1)} ? 1.0 : -1.0), float(i) + step(0.0, p.y + 900.0) * 9.0, 26.0 + 5.0 * float(i), fw.x);
        glow += c * 2.4; warmth += c * (p.y > ${LIFT_AT.z.toFixed(1)} ? 2.4 : 0.6);
      }
      glow += line(abs(az - ${(AVENUE / 2).toFixed(1)}), 0.35, fw.y) * 0.4 + line(abs(az - 1.2), 0.25, fw.y) * 0.3;
    }
    // the ring road, a great arc across the city
    float ring = abs(length(p - vec2(5200.0, -2300.0)) - 3300.0);
    float ringPx = px;
    float rc = line(abs(ring - 9.0), 4.0, ringPx);
    glow += rc * 1.1; warmth += rc * 0.9;
    vec3 light = mix(vec3(0.7), uYLight, clamp(warmth / max(glow, 1e-3), 0.0, 1.0));
    col += light * min(glow, 1.2);
    float fog = smoothstep(1500.0, 11000.0, dist);
    col = mix(col, uHaze, fog * 0.92);
    gl_FragColor = vec4(col, 1.0);
  }`;

export function createSkyline(ink: Ink) {
  const { inkMaterial, palette, G } = ink;
  const group = new THREE.Group();
  const L = { value: new THREE.Vector3(-0.45, 0.75, 0.35).normalize() };
  // (the streets fill with the glow far off: the roofs stand out of it)
  const mist = { col: HAZE, y0: -60, y1: 230, near: 700, far: 5200 };
  const F: InkOptions = { L, mist, fogNear: 2200, fogFar: 13000, fogMax: 0.8, fogCol: HAZE, strokeFar: 2600 };
  const M = {
    building: inkMaterial(0, { ...F, toneOff: 0.1, windows: 0.3, glow: grey(0.72), yChance: 0.16 }),
    giant: inkMaterial(0, { ...F, toneOff: -0.02, windows: 0.34, glow: grey(0.8), yChance: 0.3, fogMax: 0.6 }),
    crown: inkMaterial(1, { ...F, glow: palette.Y_LIGHT.clone(), fogMax: 0.35 }),
    edge: inkMaterial(1, { ...F, glow: grey(0.85), fogMax: 0.5 }),
    beacon: inkMaterial(1, { ...F, glow: grey(0.95), fogMax: 0.2 }),
    moon: inkMaterial(1, { glow: grey(0.8), fogMax: 0, mist: { ...mist, near: 1e6, far: 2e6 } }),
  };
  const rnd = random(99);
  const low = new Masses(), high = new Masses(), crowns = new Masses(), edges = new Masses(), beacons = new Masses();

  const rise = (x: number, z: number) => {
    let h = 0;
    for (const c of CENTRES) h += c.h * Math.exp(-((x - c.x) ** 2 + (z - c.z) ** 2) / (2 * c.s * c.s));
    return h;
  };
  const clear = (x: number, z: number, r: number) => giants.every((g) => Math.hypot(x - g.x, z - g.z) > g.w * 0.8 + r);

  /* ---------------- the towers over the horizon ---------------- */
  const giants = GIANTS.map(([d, deg, w, h, kind]) => ({
    x: LIFT_AT.x + d, z: LIFT_AT.z + d * Math.tan(THREE.MathUtils.degToRad(deg)), w, h, kind,
  }));
  const tower = (x: number, z: number, w: number, h: number, kind: "steps" | "blade") => {
    if (kind === "steps") {
      // storeys set back one after another, the last one lit
      const cuts = [0, 0.34, 0.58, 0.76, 0.88, 0.95];
      let side = w;
      for (let i = 0; i < 5; i++) {
        high.add(x, z, side, side, h * cuts[i], h * cuts[i + 1]);
        crowns.add(x, z, side * 1.015, side * 1.015, h * cuts[i + 1] - (i === 4 ? 14 : 5), h * cuts[i + 1] - 1);
        // ribs up the face we see
        for (const r of [-0.3, 0, 0.3]) high.add(x - side / 2, z + r * side, side * 0.05, side * 0.07, h * cuts[i], h * cuts[i + 1] + side * 0.12);
        side *= 0.78;
      }
      high.add(x, z, side, side, h * 0.95, h * 1.0, 0.25);
      high.add(x, z, side * 0.14, side * 0.14, h, h * 1.1, 0.1);
      beacons.add(x, z, side * 0.3, side * 0.3, h * 1.095, h * 1.1 + 5);
    } else {
      // a blade narrowing to the top, a lit seam up its middle
      high.add(x, z, w * 0.8, w, 0, h * 0.62, 0.86);
      high.add(x, z, w * 0.69, w * 0.86, h * 0.62, h * 0.95, 0.62);
      high.add(x, z + w * 0.1, w * 0.3, w * 0.26, h * 0.95, h * 1.07, 0.3);
      edges.add(x - w * 0.36, z, w * 0.16, w * 0.035, h * 0.12, h * 0.94, 0.9);
      crowns.add(x, z, w * 0.44, w * 0.55, h * 0.936, h * 0.945);
      beacons.add(x, z + w * 0.1, w * 0.05, w * 0.05, h * 1.07, h * 1.07 + 6);
    }
  };
  for (const g of giants) {
    if (g.kind === "twin") {
      // two, joined by bridges
      const s = g.w * 0.62;
      tower(g.x, g.z - s, g.w * 0.62, g.h, "steps");
      tower(g.x, g.z + s, g.w * 0.62, g.h * 0.9, "steps");
      for (const y of [0.3, 0.5, 0.68]) {
        high.add(g.x, g.z, g.w * 0.16, s * 2 - g.w * 0.3, g.h * y, g.h * y + 16);
        crowns.add(g.x, g.z, g.w * 0.17, s * 2 - g.w * 0.3, g.h * y + 5, g.h * y + 9);
      }
    } else tower(g.x, g.z, g.w, g.h, g.kind);
  }

  /* ---------------- the blocks ---------------- */
  const lot = PITCH - STREET;
  function house(x: number, z: number, w: number, d: number, near: boolean) {
    const up = rise(x, z);
    const h = 16 + 58 * rnd() ** 2 + up * (0.22 + 0.85 * rnd() ** 1.6);
    if (h > 150) {
      const k = 0.5 + 0.25 * rnd(), a = 0.55 + 0.2 * rnd();
      low.add(x, z, w, d, 0, h * k);
      low.add(x, z, w * a, d * a, h * k, h);
      if (rnd() < 0.5) low.add(x, z, w * 0.06, w * 0.06, h, h * (1.08 + 0.1 * rnd()), 0.2);
      if (rnd() < 0.16) crowns.add(x, z, w * a * 1.02, d * a * 1.02, h - 7, h - 3);
      if (h > 330) beacons.add(x, z, 5, 5, h, h + 5);
    } else {
      low.add(x, z, w, d, 0, h);
      if (near) {
        // what stands on a roof: a hut, a tank
        low.add(x + (rnd() - 0.5) * w * 0.5, z + (rnd() - 0.5) * d * 0.5, w * 0.22, d * 0.28, h, h + 5 + 4 * rnd());
        if (rnd() < 0.5) low.add(x + (rnd() - 0.5) * w * 0.6, z + (rnd() - 0.5) * d * 0.6, 5, 5, h, h + 9);
      }
    }
  }
  for (let i = 0; 130 + i * PITCH < NEAR_END; i++) {
    const x = 130 + lot / 2 + i * PITCH, half = (x - LIFT_AT.x) * SPREAD + 160;
    for (let j = 0; (j + 0.5) * PITCH < half; j++)
      for (const side of [-1, 1]) {
        const z = LIFT_AT.z + side * (AVENUE / 2 + lot / 2 + j * PITCH);
        if (!clear(x, z, lot * 0.6)) continue;
        const near = x < 1500;
        // a block: one big building, two, or four
        const cut = x > 2600 ? 0 : rnd();
        if (cut < 0.3) house(x, z, lot * (0.7 + 0.3 * rnd()), lot * (0.7 + 0.3 * rnd()), near);
        else if (cut < 0.65) for (const s of [-1, 1]) house(x, z + (s * lot) / 4, lot * (0.8 + 0.2 * rnd()), lot * 0.46, near);
        else for (const a of [-1, 1]) for (const b of [-1, 1]) house(x + (a * lot) / 4, z + (b * lot) / 4, lot * 0.46, lot * 0.46, near);
      }
  }
  for (let x = NEAR_END + 100; x < FAR_END; x += 250) {
    const half = (x - LIFT_AT.x) * 0.8;
    for (let z = LIFT_AT.z - half; z < LIFT_AT.z + half; z += 210) {
      if (Math.abs(z - LIFT_AT.z) < 130 || !clear(x, z, 100)) continue;
      const up = rise(x, z), h = 30 + 90 * rnd() ** 2 + up * (0.3 + 0.8 * rnd());
      low.add(x + (rnd() - 0.5) * 90, z + (rnd() - 0.5) * 70, 110 + 60 * rnd(), 90 + 60 * rnd(), 0, h);
    }
  }
  group.add(low.mesh(M.building), high.mesh(M.giant), crowns.mesh(M.crown), edges.mesh(M.edge), beacons.mesh(M.beacon));

  /* ---------------- the ground ---------------- */
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(40000, 40000).rotateX(-Math.PI / 2).translate(19000, 0, LIFT_AT.z),
    new THREE.ShaderMaterial({
      uniforms: { uTime: G.uTime, uDpr: G.uDpr, uHaze: { value: HAZE }, uYLight: G.uYLight },
      vertexShader: `varying vec3 vP; void main(){ vP = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`,
      fragmentShader: GROUND_FRAG,
    }),
  );
  ground.frustumCulled = false;
  group.add(ground);

  /* ---------------- the sky: the glow on the horizon, the moon low behind the towers ---------------- */
  const skyMist = { col: HAZE, y0: 0, y1: 1, near: 1e6, far: 2e6 };
  const skyMat = inkMaterial(5, { side: THREE.BackSide, mist: skyMist });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(20000, 48, 24), skyMat);
  sky.frustumCulled = false;
  const MOON = { az: -17.5, el: 10.5, r: 820, d: 18000 };
  const moonDir = new THREE.Vector3(1, Math.tan(THREE.MathUtils.degToRad(MOON.el)), Math.tan(THREE.MathUtils.degToRad(MOON.az))).normalize();
  const moon = new THREE.Mesh(new THREE.CircleGeometry(MOON.r, 64), M.moon);
  moon.frustumCulled = false;
  const hang = new THREE.Group(); // (the sky and the moon stand still round us however high we are)
  moon.position.copy(moonDir).multiplyScalar(MOON.d);
  moon.lookAt(0, 0, 0);
  hang.add(sky, moon);
  group.add(hang);

  /** Before each picture: where we are. */
  function place(camera: THREE.Vector3, t: number) {
    hang.position.copy(camera);
    // (the glow's height is the sky's at the hero's tower's distance, see MODE 5: from the horizon up)
    skyMat.uniforms.uMistY0.value = camera.y - 60;
    skyMat.uniforms.uMistY1.value = camera.y + 250;
    G.uMoonDir.value.copy(moonDir);
    // the beacons breathe slowly (they went on and off at once: a flicker all over the far city)
    (M.beacon.uniforms.uGlow.value as THREE.Vector3).setScalar(0.5 + 0.4 * Math.sin(t * 1.3));
  }
  return { group, place };
}
