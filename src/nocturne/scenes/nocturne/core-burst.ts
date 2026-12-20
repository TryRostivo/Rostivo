// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The Core hall story"

/**
 * The Core bursting (shot 6, the touch): the split crystal is replaced by seven new crystals that fly
 * out, overshoot and settle into a slowly turning ring around the empty cradle; a spray of small
 * splinters flies far and falls; a ring of light runs out through the hall and a glow blooms and fades.
 *
 * Everything is a pure function of the burst progress `s` (0 → 1, from the scroll) plus the clock for
 * the idle hover, so scrolling back reassembles the Core exactly.
 */
import * as THREE from "three";

import type { Ink } from "./ink";

const CRYSTALS = 7;
const SPLINTERS = 34;

/** A crystal: a six-sided prism with pointed ends, flat-shaded, each facet its own tone. */
export function crystalGeometry(radius: number, height: number, tipTop: number, tipBottom: number): THREE.BufferGeometry {
  const h = height / 2;
  const pts = [
    new THREE.Vector2(0, -h - tipBottom),
    new THREE.Vector2(radius, -h),
    new THREE.Vector2(radius * 0.92, h),
    new THREE.Vector2(0, h + tipTop),
  ];
  const lathe = new THREE.LatheGeometry(pts, 6);
  const g = lathe.index ? lathe.toNonIndexed() : lathe;
  g.computeVertexNormals();
  return withFacetTones(g);
}

/** The Core shader (ink MODE 6) shades by `aTone`: one value per facet, hashed from its normal. */
export function withFacetTones(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const n = g.getAttribute("normal");
  const tone = new Float32Array(n.count);
  for (let i = 0; i < n.count; i++) {
    const v = Math.sin(n.getX(i) * 12.9898 + n.getY(i) * 78.233 + n.getZ(i) * 37.719) * 43758.5453;
    tone[i] = 0.35 + 0.65 * (v - Math.floor(v));
  }
  g.setAttribute("aTone", new THREE.BufferAttribute(tone, 1));
  return g;
}

/** A seeded random in [0, 1) — the same burst on every visit. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const easeOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
const easeOutExpo = (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1);

interface Flier {
  mesh: THREE.Mesh;
  out: THREE.Vector3; // where the flight overshoots to (relative to the centre)
  slot: THREE.Vector3; // where it settles
  axis: THREE.Vector3;
  turns: number;
  rest: THREE.Quaternion; // its settled tilt
  bob: number;
}
interface Splinter {
  mesh: THREE.Mesh;
  dir: THREE.Vector3;
  dist: number;
  size: number;
  axis: THREE.Vector3;
  turns: number;
}

/**
 * The seven new crystals' colours: one keeps the tower's yellow, the others are new — each is a light of
 * its own, glowing in its colour (no glow at the empty cradle any more).
 */
export const CRYSTAL_COLS = [
  [0.91,0.64,0.28], [0.39,0.75,0.76], [0.74,0.44,0.23], [0.99,0.92,0.72],
  [0.13,0.52,0.56], [0.85,0.69,0.50], [0.37,0.54,0.61],
] as const;

/** The settled ring's size: its radius × RING_SPREAD (wide, out over the hall), RING_LIFT m higher — kept
 *  below the hanging units under the ceiling. */
const RING_SPREAD = 1.55, RING_LIFT = 0;

export function createCoreBurst(ink: Ink, coreMaterial: THREE.Material) {
  const { palette, G } = ink;
  const group = new THREE.Group(); // placed at the Core's centre
  const ring = new THREE.Group(); // the settled crystals turn slowly with it
  group.add(ring);
  const rand = rng(99);

  const fliers: Flier[] = [];
  for (let i = 0; i < CRYSTALS; i++) {
    const big = i === 0 ? 1.25 : 0.7 + rand() * 0.45;
    const g = crystalGeometry(0.26 * big, 0.9 * big, 0.55 * big, 0.38 * big);
    // its own colour: the Core's material with its own uCoreCol (the other uniforms shared, not copied —
    // the clock and the light must stay live)
    const col = CRYSTAL_COLS[i % CRYSTAL_COLS.length];
    const base = coreMaterial as THREE.ShaderMaterial;
    const mat = base.clone();
    for (const k of Object.keys(base.uniforms)) mat.uniforms[k] = base.uniforms[k];
    mat.uniforms.uCoreCol = { value: new THREE.Vector3(col[0], col[1], col[2]) };
    const mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false;
    const a = (i / CRYSTALS) * Math.PI * 2 + rand() * 0.5;
    // (a wide ring: they turn out over the hall, not close round the empty cradle)
    const r = (3.0 + rand() * 1.4) * RING_SPREAD;
    // (a low band: higher, they flew through the hanging machinery under the ceiling)
    const y = -0.5 + rand() * 1.5 + RING_LIFT;
    const slot = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    const out = slot.clone().multiplyScalar(1.55 + rand() * 0.35).add(new THREE.Vector3(0, 0.8 + rand() * 1.4, 0));
    const tilt = new THREE.Euler((rand() - 0.5) * 0.5, rand() * Math.PI, (rand() - 0.5) * 0.5);
    fliers.push({
      mesh,
      out,
      slot,
      axis: new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(),
      turns: 2.5 + rand() * 4,
      rest: new THREE.Quaternion().setFromEuler(tilt),
      bob: rand() * 6.28,
    });
    ring.add(mesh);
  }

  const splinters: Splinter[] = [];
  const splinterGeo = withFacetTones(new THREE.OctahedronGeometry(1, 0));
  for (let i = 0; i < SPLINTERS; i++) {
    const mesh = new THREE.Mesh(splinterGeo, coreMaterial);
    mesh.frustumCulled = false;
    const dir = new THREE.Vector3(rand() - 0.5, (rand() - 0.25) * 0.9, rand() - 0.5).normalize();
    // a share flies at the camera side (+Z), so the burst reaches the viewer
    if (i % 4 === 0) dir.set(dir.x * 0.6, dir.y, Math.abs(dir.z) + 0.6).normalize();
    splinters.push({
      mesh,
      dir,
      dist: 7 + rand() * 9,
      size: 0.05 + rand() * rand() * 0.16,
      axis: new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(),
      turns: 4 + rand() * 10,
    });
    group.add(mesh);
  }

  // a ring of light running out through the hall, and the bloom (colour pass only, additive)
  const wave = new THREE.Mesh(
    new THREE.RingGeometry(0.86, 1, 96, 1),
    new THREE.ShaderMaterial({
      uniforms: { uCol: { value: palette.Y_LIGHT.clone() }, uK: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `uniform vec3 uCol; uniform float uK; varying vec2 vUv;
        void main(){ float r = length(vUv - 0.5) * 2.0; float a = smoothstep(0.86, 0.95, r) * (1.0 - smoothstep(0.95, 1.0, r));
          gl_FragColor = vec4(uCol * a * uK, 1.0); }`,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      side: THREE.DoubleSide,
    }),
  );
  wave.rotation.x = -Math.PI / 2;
  wave.frustumCulled = false;
  group.add(wave);

  const bloom = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      uniforms: { uCol: { value: palette.Y_MID.clone() }, uHot: { value: palette.Y_LIGHT.clone() }, uK: { value: 0 }, uTime: G.uTime },
      // (it dies out under the ceiling, vTop: it stands in the room, and the ceiling cut it in a hard line)
      vertexShader: `varying vec2 vUv; varying float vTop; void main(){ vUv = uv; vTop = 1.0 - smoothstep(5.2, 8.6, (modelMatrix * vec4(position, 1.0)).y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `uniform vec3 uCol; uniform vec3 uHot; uniform float uK; uniform float uTime; varying vec2 vUv; varying float vTop;
        void main(){ vec2 p = vUv - 0.5; float r = length(p) * 2.0; float a = atan(p.y, p.x);
          float rays = pow(max(cos(a * 9.0 + uTime * 0.4), 0.0), 18.0) * pow(max(1.0 - r, 0.0), 0.8);
          float soft = pow(max(1.0 - r, 0.0), 2.0);
          gl_FragColor = vec4((uCol * (soft * 0.8 + rays * 0.9) + uHot * pow(max(1.0 - r * 1.6, 0.0), 3.0)) * uK * vTop, 1.0); }`,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
    }),
  );
  bloom.frustumCulled = false;
  group.add(bloom);

  // each new crystal's own glow, in its colour (colour pass only, additive), facing the camera
  const glowMat = (c: readonly [number, number, number]) =>
    new THREE.ShaderMaterial({
      uniforms: { uCol: { value: new THREE.Vector3(c[0], c[1], c[2]) }, uK: { value: 0 }, uTime: G.uTime, uSeed: { value: Math.random() * 6.28 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `uniform vec3 uCol; uniform float uK; uniform float uTime; uniform float uSeed; varying vec2 vUv;
        void main(){ vec2 p = vUv - 0.5; float r = length(p) * 2.0; float a = atan(p.y, p.x);
          float soft = pow(max(1.0 - r, 0.0), 2.2) * 0.75;
          float core = pow(max(1.0 - r * 2.4, 0.0), 2.5);
          // the rays turn slowly round the crystal, each crystal its own way (about 14° a second)
          float spin = (uSeed > 3.14 ? 1.0 : -1.0) * uTime * 0.25;
          float rays = pow(max(cos((a + spin) * 5.0 + uSeed), 0.0), 26.0) * pow(max(1.0 - r, 0.0), 1.3) * 0.6;
          vec3 c = (uCol * (soft + rays) + mix(uCol, vec3(1.0), 0.6) * core * 0.5) * uK;
          gl_FragColor = vec4(c, 1.0); }`,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
    });
  const glows = fliers.map((f, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glowMat(CRYSTAL_COLS[i % CRYSTAL_COLS.length]));
    m.frustumCulled = false;
    m.scale.setScalar(2.6 * (f.mesh.geometry.boundingSphere?.radius ?? 0.6) + 1.6);
    group.add(m);
    return m;
  });

  const _q = new THREE.Quaternion(),
    _q2 = new THREE.Quaternion(),
    _v = new THREE.Vector3();

  /**
   * `s` 0 → 1: the burst (0 = whole Core, nothing shown). `t` the clock (idle hover). `motion` 0 under
   * reduced motion: the ring still settles, but hovers stiller.
   */
  function update(s: number, t: number, motion: number) {
    const on = s > 0;
    group.visible = on;
    if (!on) return;
    const fly = easeOutCubic(clamp01(s / 0.55));
    const settle = easeInOut(clamp01((s - 0.45) / 0.55));
    ring.rotation.y = t * 0.05 * (0.4 + 0.6 * motion) + settle * 0.4;
    for (const f of fliers) {
      _v.copy(f.out).multiplyScalar(fly);
      f.mesh.position.copy(_v).lerp(f.slot, settle);
      f.mesh.position.y += Math.sin(t * 0.8 + f.bob) * 0.12 * settle * (0.3 + 0.7 * motion);
      _q.setFromAxisAngle(f.axis, f.turns * Math.PI * 2 * fly);
      _q2.setFromAxisAngle(_v.set(0, 1, 0), t * 0.35 * motion + f.bob).premultiply(f.rest);
      f.mesh.quaternion.copy(_q).slerp(_q2, settle);
      f.mesh.scale.setScalar(0.55 + 0.45 * clamp01(s / 0.12));
    }
    const out = easeOutExpo(clamp01(s / 0.7));
    for (const sp of splinters) {
      sp.mesh.position.copy(sp.dir).multiplyScalar(sp.dist * out);
      sp.mesh.position.y -= 3.2 * s * s; // they fall as they slow
      sp.mesh.quaternion.setFromAxisAngle(sp.axis, sp.turns * out * Math.PI * 2);
      sp.mesh.scale.setScalar(sp.size * (1 - THREE.MathUtils.smoothstep(s, 0.55, 0.95)));
    }
    const w = clamp01(s / 0.5);
    wave.scale.setScalar(0.6 + 22 * easeOutCubic(w));
    (wave.material as THREE.ShaderMaterial).uniforms.uK.value = (1 - w) * (1 - w) * 1.6;
    wave.visible = w < 1;
    // the bloom: a blinding spike, dying out as the crystals fly (nothing glows at the empty cradle)
    const spike = Math.exp(-s * 14) * 2.2 + 0.25 * (1 - settle);
    // each crystal glows in its own colour, about it
    ring.updateMatrixWorld(true);
    glows.forEach((g, i) => {
      fliers[i].mesh.getWorldPosition(_v);
      g.position.copy(group.worldToLocal(_v));
      (g.material as THREE.ShaderMaterial).uniforms.uK.value = (0.35 + 0.65 * settle) * (0.9 + 0.1 * Math.sin(t * 1.3 + fliers[i].bob));
    });
    (bloom.material as THREE.ShaderMaterial).uniforms.uK.value = spike;
    bloom.scale.setScalar(6 + 30 * easeOutCubic(clamp01(s / 0.3)) * (1 - 0.6 * settle));
  }

  /** Their colours show only in the last scene (`on`); before it (the burst page) they are all the
   *  Core's yellow, without their own glows. */
  const yellow = new THREE.Vector3(CRYSTAL_COLS[0][0], CRYSTAL_COLS[0][1], CRYSTAL_COLS[0][2]);
  let coloured = true;
  function colours(on: boolean) {
    coloured = on;
    fliers.forEach((f, i) => {
      const c = CRYSTAL_COLS[i % CRYSTAL_COLS.length];
      ((f.mesh.material as THREE.ShaderMaterial).uniforms.uCoreCol.value as THREE.Vector3).set(c[0], c[1], c[2]);
      if (!on) ((f.mesh.material as THREE.ShaderMaterial).uniforms.uCoreCol.value as THREE.Vector3).copy(yellow);
    });
  }
  /** Billboards face the camera that draws; additive parts stay out of the outline pass — and out of a
   *  cut-out draw (`glow` false: the burst page's circle, whose blast is its own light; added over a
   *  clear background they veiled it). */
  function prepare(camera: THREE.Camera, outline: boolean, glow = true) {
    bloom.quaternion.copy(camera.quaternion);
    bloom.visible = !outline && glow;
    for (const g of glows) {
      g.quaternion.copy(camera.quaternion);
      g.visible = !outline && glow && coloured;
    }
    wave.visible = !outline && glow && (wave.material as THREE.ShaderMaterial).uniforms.uK.value > 0.001;
  }

  /** The settled crystals' world positions (the aftermath shot frames them). */
  const crystals = fliers.map((f) => f.mesh);

  return { group, update, prepare, colours, crystals };
}

export type CoreBurst = ReturnType<typeof createCoreBurst>;
