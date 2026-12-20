// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The Core hall story"

/**
 * Sixth scene: the Core's chamber at the top of the tower — a round machine hall, a huge ring hung from
 * the ceiling hub on two arms, and under it the Core, a split quartz crystal, levitating.
 *
 * The scroll tells a story here (the section is tall; its frame sticks to the screen):
 *
 * 1. **Enter** — the hero steps out of the lift and walks up to the Core (the walk clip is scrubbed by the
 *    distance walked, so the feet never slide). Comic inset: his profile in the Core's light.
 * 2. **Reach** — he stops and looks up; the Core sinks towards him, its seams blaze, the shards draw in.
 *    He raises his hand. Insets: his eyes behind the yellow glasses; the hand nearing the crystal.
 * 3. **Touch** — an impact frame (inverted), a paper-white flash with focus lines.
 * 4. **Burst** — the Core breaks into seven new crystals (`core-burst.ts`); the blast throws the hero
 *    back across the hall towards the camera. Inset: his face, mid-flight.
 * 5. **After** — he stands far back, looking up at the new crystals ringing the empty cradle.
 *
 * Every beat is a pure function of the (eased) progress, so scrolling back plays it in reverse. Camera
 * shots cut between beats, like comic panels. Insets are the same scene from a second camera, drawn by
 * `nocturne.ts` into framed panels over the shot (`insets()`); the manga beats go to the composite
 * (`fx`). Greys; the Core, its seams, the light strips, the coat and the glasses in the tower's yellow.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

import { damp } from "@/lib/scene/per-frame";

import { createCoreBurst, withFacetTones } from "./core-burst";
import { createHero, makeNDSwap } from "./hero";
import { grey, NO_FX, roleOf, v3, type Cuts, type Ink, type InkOptions, type PostFx } from "./ink";
import { rotateBoneWorld, rotateBoneWorldQ, twoBoneIK } from "./pose";
import { createServiceCards } from "./service-cards";
import type { Pointer } from "./walk";

export const CORE_HALL_URL = "/assets/core/nocturne_core_hall.glb";

const NOMIST = { col: v3(0, 0, 0), y0: -2, y1: -1, near: 1e6, far: 2e6 };
const MAX_VFOV = THREE.MathUtils.degToRad(80);

/** The story beats, in hall-run progress (0 → 1 while the frame is pinned). */
export const BEAT = {
  arrive: 0.3, // the hero reaches the Core
  reach: 0.33, // his hand starts to rise
  touch: 0.445, // the fingers meet the crystal: it cracks, light pours out of it
  burst: 0.475, // the light fills the frame (the camera cuts under it); the Core breaks
  land: 0.62, // the hero hits the floor
  blackout: 0.675, // the frame closes to black from top and bottom (lids)
  after: 0.7, // it opens again: he sits up and gets to his feet, looking up at the new crystals
  awe: 0.84, // the camera circles behind him: the ring of crystals above; his face in awe in a panel
} as const;

/**
 * The hall is six scenes in six tall sections that scroll like the rest of the page (nothing is held):
 * each scene's frame is its whole section, about two screens tall, and plays its stretch of the story
 * as it crosses the screen (`v` 0 as its top enters at the bottom, 1 as its bottom leaves at the top);
 * neighbours overlap and melt into each other. Frame sizes: `HALL_LAYOUT` in `nocturne.ts`.
 */
export const HALL_SCENES: readonly { from: number; to: number; v?: readonly [number, number] }[] = [
  { from: 0, to: BEAT.arrive - 0.05 }, // 1 — he stands in the hall, the Core before him
  // 2 — he reaches up and his fingers meet the crystal — and it stops there: no light, no streaks (the
  // burst's light is the burst page's alone); played early in its pass (`v`), while it is well in view
  { from: BEAT.arrive + 0.02, to: BEAT.touch - 0.001, v: [0.08, 0.58] },
  // 3 — the burst: a looped page of its own (`flightStory`, not the scroll), he hangs in mid-air
  { from: BEAT.burst, to: BEAT.land - 0.01 },
  { from: BEAT.land - 0.01, to: BEAT.blackout - 0.02 }, // 4 — he lies where he fell; the crystals settle
  { from: BEAT.after + 0.02, to: BEAT.awe - 0.004 }, // 5 — he comes to and props himself up
  { from: BEAT.awe + 0.001, to: 1 }, // 6 — on his feet, off to the side, he looks up at the ring
  { from: 1, to: 1 }, // 7 — the services: on his feet again, he stands before the cards (its own pose)
];

/**
 * The burst page loops in time, not with the scroll: he hangs in mid-air, thrown back by the blast, and
 * drifts — the flight's moment swings softly about FLIGHT.at (by FLIGHT.swing, a FLIGHT.period s loop),
 * so his fold, his limbs and the flung crystals breathe with it. Still under reduced motion.
 */
const FLIGHT = { at: 0.3, swing: 0.05, period: 11 };
/** The burst page's circle camera is rolled this much (rad): he flies across the circle on a slant. */
const FLIGHT_ROLL = 0.24;
export function flightStory(t: number, sway: number): number {
  const f = FLIGHT.at + FLIGHT.swing * Math.sin((t * Math.PI * 2) / FLIGHT.period) * sway;
  return BEAT.burst + (BEAT.land - BEAT.burst) * f;
}

/** A scene's story progress for how far its frame has crossed the screen (`v` 0 → 1; a scene plays over
 *  its own `v` window, 0.14 … 0.86 by default). */
export function sceneStory(i: number, v: number): number {
  const sc = HALL_SCENES[i];
  const [v0, v1] = sc.v ?? [0.14, 0.86];
  const k = Math.min(Math.max((v - v0) / (v1 - v0), 0), 1);
  return sc.from + (sc.to - sc.from) * k * k * (3 - 2 * k);
}


const HIP = 1.0; // the hero's pivot height: he tilts about his hips in flight
const Z_HALL = 3.2; // scene 1: he stands in the hall, near the dais, the Core ahead
/**
 * The services (scene 7, its own block after the story, after the reference's figure from behind in a
 * colonnade): he stands on his feet again, seen from behind, before the cards floating over the dais
 * (service-cards.ts); the Core is gone, the empty cradle and the ceiling's ring above it stand cut out
 * on the block's dark (`keep`: R m round the axis, up to `top` m — the walls and the far floor go).
 * `hero` where he stands, `cam` / `aim` the low shot behind him, `fovK` its lens; the camera comes down
 * `high` m (its aim `drop` × that) as the block scrolls past, like the other scenes.
 */
export const SERVICES_SCENE = 6;
const SERVICES = {
  hero: new THREE.Vector3(1.35, 0, 6.3), // (right of the middle card: the carousel's middle stays clear)
  /** On a tall screen he stands a little less far right (the screen is narrow), clear of the count. */
  heroTall: new THREE.Vector3(0.7, 0, 6.3),
  cam: new THREE.Vector3(0, 1.15, 8.9),
  aim: new THREE.Vector3(0, 2.45, -0.6),
  fovK: 0.9,
  high: 2.4,
  drop: 0.45,
  keep: { r: 8.6, top: 12.5 },
  roof: 9.5,
};
/**
 * The ring of new crystals (scene 6): he is on his feet again, off to the left, from behind and a little
 * from the side (`yaw` turns him towards the empty cradle), looking up at them. `eye`: where the camera
 * looks from (it was right behind his head when he lay there: the crystals' picture is unchanged).
 */
const GAZE = { hero: new THREE.Vector3(-2.2, 0, 6.5), heroTall: new THREE.Vector3(-1.5, 0, 6.2), yaw: -0.45, eye: new THREE.Vector3(-0.85, 0.22, 9.49) };
/** The cut-out shot (scene 2): what is kept round the Core's axis — the radius and the height (m). */
const KEEP_R = 5.0, KEEP_TOP = 8.0;
/**
 * The cranes: every scene's camera comes down evenly for as long as any of its picture is on screen —
 * `pose`'s `v` runs 0 → 1 from the picture's first row coming in to its last row leaving (the picture,
 * not the section: the touch's floor runs on below its section, and the camera used to stop there while
 * the floor was still in view). Nothing clamps on the way: a camera that reaches its lowest early stands
 * still for the rest. `high` → `low`: m above (below) the scene's own shot; `aim`: the aim's share of it.
 */
const STAND_CRANE = { high: 4.4, dip: 1.35 }; // (its aim goes the other way, `dip` m lower at first: it looks down)
const TOUCH_CRANE = { high: 2.65, low: -0.75, aim: 0.6 };
const BURST_CRANE = { high: 1.3, low: -0.05, aim: 0.4 };
const GAZE_CRANE = { high: 0.55, low: -0.3, aim: 0.42 };
/** The camera never goes lower than this over the floor (m), wherever the pointer steers it. */
const CAM_FLOOR = 0.2;
/** About half the Core crystal's height (m), for its radiance's size. */
const CORE_HALF = 1.1;
/** The touch's floor ends in whole tiles towards the camera (instead of a gradient): a tile goes when its
 *  centre along `dir` (the shot's way back towards the camera, xz) is past `from` + `span` × its random share. */
const TOUCH_TILES = { dir: [0.45, 0.89] as const, from: -1.0, span: 1.0 };
/** The first scene's floor ends along its tiles' own joint, one across the whole hall (z, m): the walkway's slab
 *  and the tiles beside it each at its own edge, as their joints are drawn. No random share. */
const STAND_TILES = { dir: [0, 1] as const, from: 7, span: 0 };
/** The services and the last scene: the ceiling ends above the ring, whole, at `GAZE_ROOF`. */
/** The Core's pieces: the body bobs (`amp`, m; phases rad) and the crown and the base breathe out from it,
 *  up to `crownAmp` / `baseAmp` (× the gap, which grows as it charges); the seams halfway. */
const PIECE_BOB = { amp: 0.05, body: 1.8, crown: 3.6, crownAmp: 0.13, base: 0.0, baseAmp: 0.1 };
const GAZE_SCENE = 5;
/** …and what hangs over its axis goes: within `r` of it, above `y` (m) — the block over the empty cradle. */
const GAZE_HUB = { r: 3, y: 6.5 };
const GAZE_ROOF = 11.2;
/** The ring's arms end at their round drums (services and the last scene): the beams that climb on from the
 *  drums up to the ceiling (cut by the roof, their ends read as sliced off) go — all within `r` of the axis
 *  above `y` (the ring itself hangs below 8.5 m) but the two drums, cylinders across the arms (`drum`: their
 *  axes' distance from the hall's axis along x, height, radius, and z off the axis; measured in the model). */
const RING_ARMS = { r: 9.9, y: 9.55, drum: new THREE.Vector4(8.8, 9.8, 0.98, 0.3) };
/** The burst page (scene 2) follows the pointer far more than the others (after santionispirits): its room
 *  camera's pointer parallax × BURST_PARALLAX, the circle's camera swinging FLIGHT_PARALLAX m round him. */
const BURST_HALL = 2, BURST_PARALLAX = 6;
const FLIGHT_PARALLAX = { x: 1.1, y: 0.55 };
let parallaxK = 1;
/** The touch (scene 2) stands over a grey card; he stands in the hall (scene 1) on the black page. */
export const CUTOUT_SCENE = 1;
/** The scenes drawn cut out (walls, ring and panels gone, the background clear). The touch keeps its
 *  walls: they fade into the black at its top and bottom instead. */
export const CUTOUT_SCENES: readonly number[] = [0];
const Z_STAND = -1.15; // where he stops, on the dais under the Core
const DESCEND = 0.15; // how far the Core sinks to meet his hand (the dais is raised: it hangs at his face)
const FLY = 9.2; // how far the blast throws him (towards the camera)
const DRIFT = -0.9; // and sideways, so he flies past it on the left
const SLIDE = 0.7; // and how far he slides once down
const LIE_Y = 0.16; // his hips' height above the floor, lying on his back

export type InsetSlot = "a" | "b" | "c";
export interface InsetView {
  /** Re-pose the scene for this panel before it draws (none does now; the hook stays for a re-posed panel). */
  before?: () => void;
  slot: InsetSlot;
  /** 0 closed → 1 open: the panel wipes open left to right. */
  open: number;
  camera: THREE.PerspectiveCamera;
}

/**
 * The Core's nine shards hover at its two sides and never pass through it, through its arms, or even in
 * front of it: both its cameras (the first scene's straight ahead, the touch's 27° to the right) see a
 * gap between each of them and the crystal — in front of it, the same colour, they read as stuck in it.
 * `at`: the angle round its axis (degrees, 0 towards him), swinging `swing` each way; `y` m above its
 * centre (the arms, at ±60° and 180°, end 0.1 above it); `out`: further out than the nearest by this (m).
 */
const SHARDS: readonly { at: number; y: number; swing: number; out: number }[] = [
  { at: -84, y: 0.78, swing: 12, out: 0.18 },
  { at: 104, y: -0.88, swing: 10, out: 0.1 },
  { at: 98, y: 0.86, swing: 11, out: 0 },
  { at: 110, y: 1.82, swing: 14, out: 0.1 },
  { at: 108, y: 0.02, swing: 9, out: 0.2 },
  { at: -97, y: -0.98, swing: 7, out: 0.3 },
  { at: -94, y: 1.74, swing: 12, out: 0 },
  { at: -98, y: -0.08, swing: 5, out: 0 },
  { at: 88, y: 1.4, swing: 9, out: 1.2 },
];
/** The crystal's widest reach from its axis (m; its corners, as it turns), with a little air. */
const CORE_R = 1.06;
/** How much further out they hover before the Core calls them in (m). */
const SHARD_FAR = 0.3;
/** The touch camera's angle round the Core's axis (degrees). */
const TOUCH_SIDE = 27;
/** The nearest a shard may hover (m from the axis): clear of the crystal for both cameras, all its swing. */
function shardNear(S: (typeof SHARDS)[number], size: number): number {
  const sides = [-S.swing, S.swing].flatMap((d) => [S.at + d, S.at + d - TOUCH_SIDE]);
  return (CORE_R + size) / Math.min(...sides.map((a) => Math.abs(Math.sin(THREE.MathUtils.degToRad(a)))));
}

/**
 * The floor's height under a grid of points: for each (x, z), the highest surface at or below `top` that a ray
 * cast straight down from `top` would hit — what `Raycaster.intersectObjects` gave, sides honoured (a one-sided
 * face counts only facing the ray). Each triangle is visited once and tested only against the points under its
 * footprint: 688 raycasts over the hall's ~14k floor triangles took 9 s in WebKit (longer on an iPhone, which
 * froze the preloader at 77 %); this takes milliseconds. `out[zi][xi]`: -Infinity where nothing is hit.
 */
function floorHeights(meshes: THREE.Mesh[], xs: number[], z0: number, dz: number, nz: number, top: number): number[][] {
  const out = Array.from({ length: nz }, () => xs.map(() => -Infinity));
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (const m of meshes) {
    const material = Array.isArray(m.material) ? m.material[0] : m.material;
    const side = material?.side ?? THREE.FrontSide;
    const pos = m.geometry.getAttribute("position");
    const index = m.geometry.index;
    const tris = (index ? index.count : pos.count) / 3;
    // (a mirrored mesh turns its faces over)
    const flip = m.matrixWorld.determinant() < 0;
    for (let t = 0; t < tris; t++) {
      const i0 = index ? index.getX(3 * t) : 3 * t, i1 = index ? index.getX(3 * t + 1) : 3 * t + 1, i2 = index ? index.getX(3 * t + 2) : 3 * t + 2;
      a.fromBufferAttribute(pos, i0).applyMatrix4(m.matrixWorld);
      b.fromBufferAttribute(pos, i1).applyMatrix4(m.matrixWorld);
      c.fromBufferAttribute(pos, i2).applyMatrix4(m.matrixWorld);
      // the face's normal's height (cross product's y): > 0 faces up, towards a ray coming down
      const ny = ((c.z - a.z) * (b.x - a.x) - (c.x - a.x) * (b.z - a.z)) * (flip ? -1 : 1);
      if (ny === 0) continue; // (an upright face: a ray straight down never hits it)
      if (side === THREE.FrontSide && ny < 0) continue;
      if (side === THREE.BackSide && ny > 0) continue;
      const zMin = Math.min(a.z, b.z, c.z), zMax = Math.max(a.z, b.z, c.z);
      const xMin = Math.min(a.x, b.x, c.x), xMax = Math.max(a.x, b.x, c.x);
      const k0 = Math.max(0, Math.ceil((zMin - z0) / dz - 1e-9)), k1 = Math.min(nz - 1, Math.floor((zMax - z0) / dz + 1e-9));
      for (let k = k0; k <= k1; k++) {
        const z = z0 + k * dz;
        for (let j = 0; j < xs.length; j++) {
          const x = xs[j];
          if (x < xMin || x > xMax) continue;
          // barycentric weights in the floor's plane (x, z)
          const d = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
          const u = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / d;
          const v = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / d;
          const w = 1 - u - v;
          if (u < -1e-9 || v < -1e-9 || w < -1e-9) continue;
          const y = u * a.y + v * b.y + w * c.y;
          if (y <= top && y > out[k][j]) out[k][j] = y;
        }
      }
    }
  }
  return out;
}

/**
 * Leave only the largest of a mesh's separate pieces (drops the others' triangles): the Core's body came
 * with three small crystals modelled half sunk into its faces — they read as stuck inside the big one.
 */
function largestPiece(geometry: THREE.BufferGeometry) {
  const at = geometry.getAttribute("position"), index = geometry.getIndex();
  if (!index) return;
  const ids = new Map<string, number>();
  const up: number[] = []; // union-find over the corners, welded by place
  const root = (x: number): number => (up[x] === x ? x : (up[x] = root(up[x])));
  const corner = Array.from({ length: at.count }, (_, v) => {
    const key = `${at.getX(v).toFixed(4)},${at.getY(v).toFixed(4)},${at.getZ(v).toFixed(4)}`;
    let id = ids.get(key);
    if (id === undefined) {
      id = up.length;
      ids.set(key, id);
      up.push(id);
    }
    return id;
  });
  for (let i = 0; i < index.count; i += 3) {
    const to = root(corner[index.getX(i)]);
    up[root(corner[index.getX(i + 1)])] = to;
    up[root(corner[index.getX(i + 2)])] = to;
  }
  const boxes = new Map<number, THREE.Box3>();
  const p = new THREE.Vector3();
  for (let v = 0; v < at.count; v++) {
    const r = root(corner[v]);
    const box = boxes.get(r) ?? new THREE.Box3();
    box.expandByPoint(p.fromBufferAttribute(at, v));
    boxes.set(r, box);
  }
  const reach = (box: THREE.Box3) => box.getSize(p).length();
  const [main] = [...boxes].reduce((a, b) => (reach(b[1]) > reach(a[1]) ? b : a));
  const kept: number[] = [];
  for (let i = 0; i < index.count; i++) if (root(corner[index.getX(i)]) === main) kept.push(index.getX(i));
  geometry.setIndex(kept);
}

interface Floater {
  node: THREE.Object3D; // a pivot group the part hangs in
  kind: string;
  phase: number;
  amp: number;
  spin: number;
  shard: number; // shards: its place in SHARDS (-1: a piece of the Core)
  near: number; // shards: the nearest it may come to the axis (m)
  tumble: THREE.Vector3; // shards: own rotation speed
  tumbler?: THREE.Object3D; // shards: the group turning about the shard's own centre
}

const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1);
const ramp = (a: number, b: number, x: number) => clamp01((x - a) / (b - a));
const smooth = (x: number) => x * x * (3 - 2 * x);
const easeOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

export function createCoreHallScene(ink: Ink, fonts: { title: string; caption: string }) {
  const { inkMaterial, palette, G } = ink;
  const scene = new THREE.Scene();
  // (near 0.1 m: a tall picture looks steeply down at the floor from under a metre up — at 0.3 the floor
  // was clipped away in a straight line across the bottom of the burst page's panels)
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 120);

  /* ---------------- materials ---------------- */
  const L = { value: new THREE.Vector3(-0.3, 0.75, 0.6).normalize() };
  /**
   * The cut-out shot (scene 2, the touch, after the reference: its figure stands over a flat colour
   * card): all but the floor and what stands near the Core's axis — the dais, its pillars and arms, the
   * Core, him — is cut away (walls, the ring, the panels), the background left clear. KEEP_R / KEEP_TOP:
   * the radius round the axis and the height kept. Off (radius 0) for the other scenes.
   */
  const keep = { value: new THREE.Vector4() };
  /** Scenes that end in their own shapes on the black page (CUTS in shaders.ts): the touch's floor in whole
   *  tiles at its bottom (TOUCH_TILES), the services' and the last scene's ceilings above `SERVICES.roof`. */
  const cuts: Cuts = { tile: { value: new THREE.Vector4(0, 0, 1e6, 0) }, sky: { value: new THREE.Vector4(0, 0, 1e6, 0) }, skyIn: { value: 0 }, roof: { value: 0 }, hub: { value: new THREE.Vector4() }, rim: { value: new THREE.Vector4() }, drum: { value: new THREE.Vector4() } };
  // (everything at floor level is cut by the same tiles — the dark plane under the tiles, the rails —
  // or the floor goes on past the cut: TILECUT keeps the walkway one whole column, no slivers)
  const R: InkOptions = { L, mist: NOMIST, fogNear: 14, fogFar: 40, fogMax: 0.5, fogCol: v3(0.02, 0.02, 0.022), keep, cuts };
  const M = {
    wall: inkMaterial(0, { ...R, toneOff: -0.28 }),
    panel: inkMaterial(0, { ...R, toneOff: -0.12 }),
    metal: inkMaterial(0, { ...R, toneOff: 0.0 }),
    dark: inkMaterial(0, { ...R, toneOff: -0.4 }),
    floor: inkMaterial(0, { ...R, toneOff: -0.3, keep: undefined, cuts }), // never cut by the axis; its tiles by TILECUT
    cable: inkMaterial(0, { ...R, toneOff: -0.45 }),
    light: inkMaterial(1, { ...R, glow: palette.Y_LIGHT.clone().multiplyScalar(0.85), fogMax: 0.2 }),
    white: inkMaterial(1, { ...R, glow: grey(0.8), fogMax: 0.2 }),
    // (the crystals are never cut)
    seam: inkMaterial(1, { ...R, cuts: undefined, glow: v3(1.0, 0.95, 0.8), fogMax: 0 }),
    core: inkMaterial(6, { ...R, cuts: undefined, tower: true, fogMax: 0 }),
  };
  const lightGlow = (M.light.uniforms.uGlow.value as THREE.Vector3).clone();
  function materialFor(o: THREE.Mesh): THREE.Material {
    switch (roleOf(o)) {
      case "hall_wall": return M.wall;
      case "hall_panel": return M.panel;
      case "hall_metal": return M.metal;
      case "hall_dark": return M.dark;
      case "hall_floor": return M.floor;
      case "hall_cable": return M.cable;
      case "hall_light": return M.light;
      case "hall_light_white": return M.white;
      case "core_glow": return M.seam;
      case "core_crystal": case "core_shard": return M.core;
      default: return M.metal;
    }
  }

  // a soft glow around the Core (additive, colour pass only)
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      uniforms: { uCol: { value: palette.Y_MID.clone() }, uHot: { value: palette.Y_LIGHT.clone() }, uK: { value: 1 }, uTime: G.uTime },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uCol; uniform vec3 uHot; uniform float uK; uniform float uTime; varying vec2 vUv;
        void main() {
          vec2 p = (vUv - 0.5) * vec2(1.0, 0.7);
          float r = length(p) * 2.0;
          float a = atan(p.y, p.x);
          float soft = pow(max(1.0 - r, 0.0), 2.2) * 0.55;
          float core = pow(max(1.0 - r * 1.8, 0.0), 3.0);
          float rays = pow(max(cos(a * 5.0 + uTime * 0.25), 0.0), 24.0) * pow(max(1.0 - r, 0.0), 1.5) * 0.3;
          // (squashed vertically, the glow had not died out at the quad's top and bottom: it ended there in
          // a hard line — fade it out towards every edge of the quad)
          vec2 e = min(vUv, 1.0 - vUv);
          float edge = smoothstep(0.0, 0.22, e.x) * smoothstep(0.0, 0.22, e.y);
          vec3 c = (uCol * (soft + rays) + uHot * core * 0.6) * uK * edge;
          gl_FragColor = vec4(c, clamp(max(c.r, max(c.g, c.b)) * 1.5, 0.0, 1.0));
        }`,
      // added light, leaving the alpha alone: a cut-out shot adds its glow over the page (see present)
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
      depthWrite: false,
      transparent: true,
    }),
  );
  halo.frustumCulled = false;

  /* ---------------- the hero ---------------- */
  const hero = createHero(ink, { clip: "LookUp", light: new THREE.Vector3(0.15, 0.55, -0.82), wind: 0.12 });
  const heroPivot = new THREE.Group(); // at his hips: the body tilts about it in flight
  hero.group.rotation.y = Math.PI; // the model faces +Z; he walks to the Core (−Z)
  hero.group.position.y = -HIP;
  heroPivot.add(hero.group);
  scene.add(heroPivot);
  // the outline pass: the cut-out's ND cuts the same way; the floor (never cut) keeps the plain one
  // (and the cut-outs too: the ink line follows the cut tiles and the skyline; the crystals keep the
  // plain cut-by-axis one)
  const ndKeep = ink.makeND(null, undefined, keep, cuts);
  const ndCrystal = ink.makeND(null, undefined, keep);
  const ndFloor = ink.makeND(null, undefined, undefined, cuts);
  const ndSwap = makeNDSwap(scene, ndKeep, hero);
  // (he is never cut by the axis in the colour pass, so neither is his outline: he stands just past the
  // first scene's radius — cut there, the floor's lines were drawn straight through him, as if he were glass)
  const heroAll: THREE.Mesh[] = [];
  const floorAll: THREE.Mesh[] = [];
  const crystalAll: THREE.Mesh[] = [];
  const outlinePass = (on: boolean) => {
    ndSwap(on);
    if (on) for (const m of floorAll) m.material = ndFloor;
    if (on) for (const m of crystalAll) m.material = ndCrystal;
    if (on) for (const m of heroAll) m.material = hero.ndFor(m, ink.ndMaterial);
  };
  const bones: Record<string, THREE.Object3D> = {};
  const eyeLocal = new THREE.Vector3(); // the eyes / a point in front of them, in the head bone's space
  const gazeLocal = new THREE.Vector3();

  /* ---------------- the burst ---------------- */
  const burst = createCoreBurst(ink, M.core);
  burst.group.traverse((o) => { if (o instanceof THREE.Mesh) crystalAll.push(o); });

  /* ---------------- the services' cards (scene 7 only) ---------------- */
  const cards = createServiceCards(ink, M.core, fonts);
  cards.group.visible = false;
  scene.add(cards.group);
  const cardsAim = new THREE.Vector3(0, 2.6, 1.2); // where he looks: the middle card

  /* ---------------- load ---------------- */
  const centre = new THREE.Vector3();
  const coreSpin = new THREE.Group(); // the whole Core turns slowly
  const floaters: Floater[] = [];
  const coreParts: THREE.Object3D[] = []; // hidden once the Core bursts
  const camBase = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
  const ground: number[] = []; // floor height under the hero's path, every 10 cm from Z_GROUND0
  const touchMeshes: THREE.Mesh[] = []; // the Core's lower pieces: where his hand lands
  const Z_GROUND0 = -4;
  let hfov = 1.36;
  let aspect0 = 16 / 9;
  const hallReady = new GLTFLoader().loadAsync(CORE_HALL_URL).then((gltf) => {
    const root = gltf.scene;
    root.updateMatrixWorld(true);
    root.getObjectByName("CH_core_centre")?.getWorldPosition(centre);
    const parts: THREE.Mesh[] = [];
    const floorMeshes: THREE.Mesh[] = [];
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.frustumCulled = false;
      const role = roleOf(o);
      if (o.userData.core_part === "body") largestPiece(o.geometry);
      if (role === "core_crystal" || role === "core_shard") withFacetTones(o.geometry);
      o.material = materialFor(o);
      if (typeof o.userData.core_part === "string") parts.push(o);
      if (o.userData.core_part === "base" || o.userData.core_part === "body") touchMeshes.push(o);
      else if (role === "core_crystal" || role === "core_glow") coreParts.push(o);
      if (/^hall_(floor|metal|dark|panel)$/.test(role)) floorMeshes.push(o);
      if (role === "hall_floor") floorAll.push(o);
      if (o.material === M.core || o.material === M.seam) crystalAll.push(o);
    });
    scene.add(root);
    coreSpin.position.copy(centre);
    scene.add(coreSpin);
    let shardIdx = 0;
    for (const m of parts) {
      const kind = m.userData.core_part as string;
      const pivot = new THREE.Group();
      coreSpin.add(pivot);
      if (kind === "shard") {
        // orbit around the Core's axis; tumble about the shard's own centre
        m.geometry.computeBoundingBox();
        const c = m.geometry.boundingBox?.getCenter(new THREE.Vector3()) ?? new THREE.Vector3();
        const at = m.geometry.getAttribute("position");
        let size = 0; // (its farthest corner from the point it turns about)
        for (let v = 0; v < at.count; v++) size = Math.max(size, _a.fromBufferAttribute(at, v).distanceTo(c));
        const tumbler = new THREE.Group();
        tumbler.position.copy(c).sub(centre);
        pivot.add(tumbler);
        tumbler.attach(m);
        const k = shardIdx++;
        floaters.push({
          node: pivot, kind, phase: k * 1.7, amp: 0.05 + 0.02 * (k % 3), spin: 0,
          shard: k % SHARDS.length, near: shardNear(SHARDS[k % SHARDS.length], size),
          tumble: new THREE.Vector3(0.3 + 0.1 * (k % 4), 0.5 - 0.07 * k, 0.2 + 0.05 * k),
          tumbler,
        });
      } else {
        pivot.attach(m);
        coreParts.push(pivot);
        const order = { base: 0, seam_lo: 1, body: 2, seam_hi: 3, crown: 4 }[kind] ?? 2;
        floaters.push({
          node: pivot, kind, phase: order * 0.9, amp: [0.07, 0.05, 0.05, 0.05, 0.09][order],
          spin: [0.08, 0, -0.05, 0, 0.11][order], shard: -1, near: 0, tumble: new THREE.Vector3(),
        });
      }
    }
    halo.position.copy(centre);
    halo.scale.setScalar(9);
    scene.add(halo);
    burst.group.position.copy(centre);
    scene.add(burst.group);
    // the floor along the hero's path (the dais under the Core is raised)
    // the highest hit under either foot (a rail groove runs down the middle of the hall: a ray on the
    // centre line alone sank him into it), then smoothed over ±20 cm so the dais steps read as a rise
    // (`floorHeights`: the same heights as 688 raycasts, in one pass — those took 9 s and froze phones)
    const raw: number[] = [];
    const FOOT_X = [-0.24, -0.12, 0.12, 0.24];
    const nz = Math.floor((13 - Z_GROUND0) / 0.1 + 1e-6) + 1;
    const heights = floorHeights(floorMeshes, FOOT_X, Z_GROUND0, 0.1, nz, 1.3);
    for (const row of heights) raw.push(Math.max(0, ...row));
    for (let i = 0; i < raw.length; i++) {
      let sum = 0, n = 0;
      for (let j = Math.max(0, i - 2); j <= Math.min(raw.length - 1, i + 2); j++) {
        sum += raw[j];
        n++;
      }
      ground.push(Math.max(sum / n, raw[i] - 0.02)); // never noticeably below the real floor
    }
    const cam = root.getObjectByProperty("type", "PerspectiveCamera");
    if (!(cam instanceof THREE.PerspectiveCamera)) throw new Error("CAM_core_hall missing from the hall glTF");
    cam.updateMatrixWorld(true);
    cam.getWorldPosition(camBase.pos);
    cam.getWorldQuaternion(camBase.quat);
    aspect0 = cam.aspect || aspect0;
    hfov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) * aspect0);
  });
  const ready = Promise.all([hallReady, hero.ready, cards.ready]).then(() => {
    for (const n of ["head", "spine03", "neck02", "upperarm01.R", "lowerarm01.R", "wrist.R", "finger2-3.R", "upperarm01.L", "lowerarm01.L", "wrist.L", "upperleg01.L", "lowerleg01.L", "foot.L", "upperleg01.R", "lowerleg01.R", "foot.R"]) {
      const b = hero.bone(n);
      if (!b) throw new Error(`hero bone ${n} missing`);
      bones[n] = b;
    }
    hero.group.traverse((o) => { if (o instanceof THREE.Mesh) heroAll.push(o); });
    // the eyes in the head bone's space, measured in the rest pose (model space: eyes at y 1.79, z 0.15)
    heroPivot.updateMatrixWorld(true);
    const head = bones.head;
    eyeLocal.copy(head.worldToLocal(hero.group.localToWorld(new THREE.Vector3(0, 1.788, 0.15))));
    gazeLocal.copy(head.worldToLocal(hero.group.localToWorld(new THREE.Vector3(0, 1.788, 0.6))));
  });

  const groundAt = (z: number) => {
    if (!ground.length) return 0;
    const f = THREE.MathUtils.clamp((z - Z_GROUND0) / 0.1, 0, ground.length - 1);
    const i = Math.floor(f);
    const j = Math.min(i + 1, ground.length - 1);
    return ground[i] + (ground[j] - ground[i]) * (f - i);
  };

  /* ---------------- sizes ---------------- */
  let baseVfov = THREE.MathUtils.degToRad(50);
  function resize(aspect: number) {
    fitAspect(aspect);
  }
  /** The main camera for a panel of this aspect (the Blender shot's width kept, capped height). */
  function fitAspect(aspect: number) {
    if (Math.abs(camera.aspect - aspect) < 1e-4 && baseVfov > 0) return;
    camera.aspect = aspect;
    const vfov0 = 2 * Math.atan(Math.tan(hfov / 2) / aspect0);
    baseVfov = aspect >= aspect0 ? vfov0 : Math.min(2 * Math.atan(Math.tan(hfov / 2) / aspect), MAX_VFOV);
    camera.fov = THREE.MathUtils.radToDeg(baseVfov);
    camera.updateProjectionMatrix();
  }
  /** Narrow the shot's field of view by `k` (1 = the Blender shot). */
  function setFov(cam: THREE.PerspectiveCamera, vfov: number) {
    const deg = THREE.MathUtils.radToDeg(vfov);
    if (Math.abs(cam.fov - deg) > 1e-4) {
      cam.fov = deg;
      cam.updateProjectionMatrix();
    }
  }

  /* ---------------- insets (comic panels from other angles) ---------------- */
  interface InsetSpec {
    scene: number;
    slot: InsetSlot;
    before?: () => void;
    from: number;
    to: number;
    fov: number; // vertical, degrees
    aim(cam: THREE.PerspectiveCamera, k: number): void; // k 0 → 1 across the panel's life (a slow push)
  }
  const insetCams = new Map<InsetSpec, THREE.PerspectiveCamera>();
  const _eye = new THREE.Vector3(),
    _gaze = new THREE.Vector3(),
    _fwd = new THREE.Vector3(),
    _side = new THREE.Vector3(),
    _tip = new THREE.Vector3(),
    _m = new THREE.Vector3();
  /** The hand's panel follows the hand and its side of the hall softly (per s): aimed afresh each frame from the
   *  main camera — which flies down through the hall with the scroll — its view swung round with every step of
   *  the scroll and the hand jerked about in it (seen on a phone). A jump (a new panel, a scroll far away) is
   *  taken at once. */
  const HAND_FOLLOW = { k: 5, jump: 0.5 };
  const handAt = new THREE.Vector3(), handFrom = new THREE.Vector3();
  let handT = -1;
  function eyes() {
    bones.head.localToWorld(_eye.copy(eyeLocal));
    bones.head.localToWorld(_gaze.copy(gazeLocal));
    _fwd.copy(_gaze).sub(_eye).normalize(); // where he looks
    _side.set(0, 1, 0).cross(_fwd).normalize(); // his left (he faces −Z: his left is −X)
    return _eye;
  }
  const INSETS: InsetSpec[] = [
    {
      // his profile, lit by the Core (bottom right: the text plate takes the top left)
      scene: 0, slot: "c", from: 0.1, to: 0.26, fov: 26,
      aim(cam, k) {
        const e = eyes();
        _m.set(_fwd.x, 0, _fwd.z).normalize(); // his heading
        _tip.set(0, 1, 0).cross(_m).normalize(); // his left
        cam.position.copy(e).addScaledVector(_tip, -0.8 + 0.1 * k).addScaledVector(_m, 0.2);
        cam.position.y -= 0.02;
        cam.lookAt(e.x + _m.x * 0.1, e.y - 0.03, e.z + _m.z * 0.1);
      },
    },
    {
      // the hand nearing the crystal — seen from the main camera's side, only close: the same hand
      // (from below, its palm side read as a different hand)
      scene: 1, slot: "a", from: 0.39, to: BEAT.touch, fov: 30,
      aim(cam, k) {
        bones["finger2-3.R"].getWorldPosition(_tip);
        _m.subVectors(camera.position, _tip).normalize();
        const dt = T - handT;
        handT = T;
        if (dt <= 0 || dt > HAND_FOLLOW.jump || handAt.distanceTo(_tip) > HAND_FOLLOW.jump) {
          handAt.copy(_tip);
          handFrom.copy(_m);
        } else {
          const f = 1 - Math.exp(-HAND_FOLLOW.k * dt);
          handAt.lerp(_tip, f);
          handFrom.lerp(_m, f).normalize();
        }
        cam.position.copy(handAt).addScaledVector(handFrom, 0.75 - 0.12 * k);
        cam.lookAt(handAt.x - 0.04, handAt.y + 0.06, handAt.z - 0.08);
      },
    },
    {
      // his face mid-flight, the blast behind the camera
      scene: 2, slot: "a", from: 0.5, to: 0.6, fov: 36,
      aim(cam, k) {
        // in front of his face, the way he looks (he is thrown on his back: up and towards the Core)
        const e = eyes();
        bones.spine03.getWorldPosition(_m);
        cam.position.copy(e).addScaledVector(_fwd, 0.95 - 0.12 * k).addScaledVector(_side, -0.12);
        cam.up.copy(e).sub(_m).normalize(); // his head stays at the top of the panel as he tips over
        cam.lookAt(_m.lerp(e, 0.75));
      },
    },
  ];
  for (const s of INSETS) insetCams.set(s, new THREE.PerspectiveCamera(s.fov, 1, 0.02, 120));
  const shownInsets: InsetView[] = [];
  const panelEase = new Map<InsetSpec, number>();

  /* ---------------- per frame ---------------- */
  let lookT = 0; // the clock for the idle clips
  let T = 0; // the scene clock (s)
  const fx: PostFx = { ...NO_FX };
  const contact = new THREE.Vector3();
  const _r = new THREE.Vector3(),
    _u = new THREE.Vector3(),
    _q = new THREE.Quaternion(),
    _target = new THREE.Vector3(),
    _pos = new THREE.Vector3(),
    _a = new THREE.Vector3(),
    _b = new THREE.Vector3(),
    _proj = new THREE.Vector3(),
    _bx = new THREE.Vector3(),
    _bf = new THREE.Vector3(),
    _bu = new THREE.Vector3(),
    _c = new THREE.Vector3(),
    _fly = new THREE.Vector3();
  const AX_X = new THREE.Vector3(1, 0, 0);

  interface Shot {
    pos: THREE.Vector3;
    target: THREE.Vector3;
    fovK: number;
  }
  const shotA: Shot = { pos: new THREE.Vector3(), target: new THREE.Vector3(), fovK: 1 };
  const shotB: Shot = { pos: new THREE.Vector3(), target: new THREE.Vector3(), fovK: 1 };
  /** Shot `i` at progress `p` (each clamps `p` to its own beat, so a neighbour can be asked too). */
  function shotAt(i: number, p: number, _t: number, _motion: number, o: Shot) {
    o.fovK = 1;
    if (i === 0) {
      // low behind him, square on (he is in the middle), looking up at the Core: it towers over him
      const k = easeInOut(ramp(0, BEAT.arrive, p));
      // (far back and narrow: from down here a near camera would put his head over the Core)
      o.pos.set(0, 0.45, 10.8 - 0.5 * k);
      o.target.set(0, 2.55 + 0.1 * k, -1.6);
      o.fovK = 0.64;
    } else if (i === 1) {
      // wide, three-quarter: all of him on the dais, the Core sinking to his raised hand between its
      // arms (the cut-out shot: the walls are gone, a grey card stands behind)
      const k = easeInOut(ramp(BEAT.arrive, BEAT.touch, p));
      o.pos.set(3.9 - 0.5 * k, 1.35, 6.2 - 0.8 * k);
      o.target.set(0, 2.5 + 0.1 * k, -1.4);
      o.fovK = 1.0 - 0.06 * k;
    } else if (i === 2) {
      // closer on the touch: the crystal cracks under his fingers
      const k = ramp(BEAT.touch, BEAT.burst, p);
      o.pos.copy(contact).add(_a.set(1.35 - 0.15 * k, -0.35, 1.25 - 0.12 * k));
      o.target.copy(contact);
      o.fovK = 0.72;
    } else if (i === 3) {
      // wide, low, facing the blast: he is thrown at the camera
      const k = easeOutCubic(ramp(BEAT.burst, BEAT.after, p));
      // (as he lands the camera pans left and tilts down a little: he lies whole in the frame)
      const land = smooth(ramp(BEAT.land - 0.04, BEAT.land + 0.05, p));
      o.pos.set(1.3 + 0.3 * k - 1.6 * land, 0.55 + 0.2 * k, 11.0 + 0.8 * k);
      o.target.set(-0.2 - 2.2 * land, 2.9 - 0.3 * k - 1.0 * land, -1.8);
      o.fovK = 1.06;
      // (no shake: it read as a fault)
    } else if (i === 4) {
      // scene 3 — beside him, on his left: he comes to and props himself up, lit by the crystals
      const k = easeInOut(ramp(BEAT.after, BEAT.awe, p));
      const hx = DRIFT * Math.min(1, camera.aspect), hz = Z_STAND + FLY + SLIDE;
      // (from his side at his own height: his outline reads; from down by his boots it was all feet)
      o.pos.set(hx - 2.5 + 0.3 * k, 0.55, hz - 0.55 - 0.15 * k);
      o.target.set(hx, 0.42 + 0.08 * k, hz - 0.3);
      o.fovK = 0.9;
    } else if (i === SERVICES_SCENE) {
      // the services: low behind him, a little to his left — he stands right of the middle, the cards
      // beyond him over the dais
      o.pos.copy(SERVICES.cam);
      o.target.copy(SERVICES.aim);
      o.fovK = SERVICES.fovK;
    } else {
      // the last scene — low in the hall, looking up past him at the ring of crystals (from below,
      // close: a narrow lens)
      const k = easeInOut(ramp(BEAT.awe, 1, p));
      _c.copy(GAZE.eye);
      o.pos.set(_c.x + 0.05, _c.y + 0.28 + 0.06 * k, _c.z + 0.75 - 0.1 * k);
      o.target.set(centre.x * 0.6 + _c.x * 0.4, centre.y + 1.0 + 0.4 * k, centre.z);
      o.fovK = 0.78;
    }
  }
  /**
   * Moves between shots are continuous (the camera swings, pushes in or circles him); the only cuts
   * happen where nothing can be seen — under the burst's light and under the black between the fall
   * and getting up.
   */
  const MOVES: [number, number, number, number, "lerp" | "orbit"][] = [
    [0, 1, BEAT.arrive - 0.04, BEAT.arrive + 0.02, "lerp"],
  ];
  function shot(p: number, t: number, pointer: Pointer, motion: number, v = 0.5, own?: number) {
    // (no push-in on the touch: the wide shot holds while he reaches and touches; the shot changes under
    // the burst's light)
    const i = own ?? (p < BEAT.arrive ? 0 : p < BEAT.burst ? 1 : p < BEAT.after ? 3 : p < BEAT.awe ? 4 : 5);
    shotAt(i, p, t, motion, shotA);
    for (const [from, to, w0, w1, kind] of own === undefined ? MOVES : []) {
      if (p <= w0 || p >= w1) continue;
      shotAt(from, p, t, motion, shotA);
      shotAt(to, p, t, motion, shotB);
      const w = smooth(ramp(w0, w1, p));
      if (kind === "orbit") {
        // circle round him: angle, radius and height blend, never a straight line through him
        const cx = heroPivot.position.x, cz = heroPivot.position.z;
        const a0 = Math.atan2(shotA.pos.x - cx, shotA.pos.z - cz), a1 = Math.atan2(shotB.pos.x - cx, shotB.pos.z - cz);
        let da = a1 - a0;
        if (da > Math.PI) da -= Math.PI * 2;
        if (da < -Math.PI) da += Math.PI * 2;
        const r0 = Math.hypot(shotA.pos.x - cx, shotA.pos.z - cz), r1 = Math.hypot(shotB.pos.x - cx, shotB.pos.z - cz);
        const a = a0 + da * w, r = r0 + (r1 - r0) * w;
        shotA.pos.set(cx + Math.sin(a) * r, shotA.pos.y + (shotB.pos.y - shotA.pos.y) * w, cz + Math.cos(a) * r);
        // keep him in frame while circling; tilt up to the crystals only on the way out
        shotA.target.set(cx, 1.5, cz).lerp(shotA.target, 1 - smooth(clamp01(w * 3)));
        shotA.target.lerp(shotB.target, smooth(ramp(0.45, 1, w)));
      } else {
        shotA.pos.lerp(shotB.pos, w);
        shotA.target.lerp(shotB.target, w);
      }
      shotA.fovK += (shotB.fovK - shotA.fovK) * w;
    }
    _pos.copy(shotA.pos);
    _target.copy(shotA.target);
    // the camera flies down through the scene as its section is scrolled: high as it arrives, low as
    // it goes (the angle changes, the hall has volume) — more for wide shots, little for close ones
    if (i === 0) {
      // he stands in the hall (after the reference): the camera starts high, looking down on him and the
      // dais, and comes all the way down to the floor as the scene scrolls — the angle visibly changes
      // (evenly over the whole pass: it never stops while the scene is on screen)
      const down = THREE.MathUtils.clamp(v, 0, 1);
      _pos.y += STAND_CRANE.high * (1 - down);
      _target.y -= STAND_CRANE.dip * (1 - down);
    } else if (i === SERVICES_SCENE) {
      // the services: down through the block as it passes, like the touch
      const up = SERVICES.high * (1 - THREE.MathUtils.clamp(v, 0, 1));
      _pos.y += up;
      _target.y += up * SERVICES.drop;
    } else if (i === 1 || i === 3 || i === 5) {
      // the touch, the burst's room and the ring: down through them too, evenly over the whole pass; the
      // aim comes down less (from up there it looks down on the dais a little)
      const C = i === 1 ? TOUCH_CRANE : i === 3 ? BURST_CRANE : GAZE_CRANE;
      const up = THREE.MathUtils.lerp(C.high, C.low, THREE.MathUtils.clamp(v, 0, 1));
      _pos.y += up;
      _target.y += up * C.aim;
    } else {
      const crane = (0.5 - v) * 2 * ([1.0, 0.25, 0.2, 0.9, 0.25, 0.8][i] ?? 0.6);
      _pos.y = Math.max(_pos.y + crane * 0.6, 0.22);
      _target.y += crane * 0.25;
    }
    // a little pointer parallax and idle sway
    _r.subVectors(_target, _pos).normalize();
    _u.set(0, 1, 0).cross(_r).normalize(); // camera left
    _pos.addScaledVector(_u, -(pointer.x * 0.12 * parallaxK + Math.sin(t * 0.17) * 0.03 * motion));
    _pos.y = Math.max(_pos.y - pointer.y * 0.06 * parallaxK + Math.sin(t * 0.23) * 0.015 * motion, CAM_FLOOR);
    camera.position.copy(_pos);
    camera.lookAt(_target);
    setFov(camera, Math.min(2 * Math.atan(Math.tan(baseVfov / 2) * shotA.fovK), MAX_VFOV));
  }

  const _lookQ = new THREE.Quaternion();
  const touchRay = new THREE.Raycaster();
  /** Turn his neck and head so his eyes look at `at` (the neck takes a share), by `weight`. */
  function lookAt(at: THREE.Vector3, weight: number) {
    if (weight <= 0) return;
    for (const [bone, share] of [[bones.neck02, 0.4], [bones.head, 1]] as const) {
      const e = eyes();
      _r.copy(at).sub(e).normalize();
      _lookQ.setFromUnitVectors(_a.copy(_fwd), _r);
      rotateBoneWorldQ(bone, _lookQ, share * weight);
    }
  }

  /** The hero for progress `p`: where he is, which clip, the hand on the crystal, the blast. */
  function poseHero(p: number, services = false, gaze = false) {
    if (gaze) {
      hero.face(0);
      const at = camera.aspect < 1 ? GAZE.heroTall : GAZE.hero;
      heroPivot.position.set(at.x, groundAt(at.z) + HIP, at.z);
      heroPivot.rotation.set(0, GAZE.yaw, 0);
      heroPivot.updateMatrixWorld(true);
      hero.pose("LookUp", lookT);
      lookAt(_b.copy(centre).setY(centre.y + 1.2), 0.6);
      hero.wind.uWind.value = 0.16;
      return;
    }
    if (services) {
      // the services: on his feet again, looking at the cards
      hero.face(0);
      const at = camera.aspect < 1 ? SERVICES.heroTall : SERVICES.hero;
      heroPivot.position.set(at.x, groundAt(at.z) + HIP, at.z);
      heroPivot.rotation.set(0, 0, 0);
      heroPivot.updateMatrixWorld(true);
      hero.pose("LookUp", lookT);
      lookAt(cardsAim, 0.5);
      hero.wind.uWind.value = 0.16;
      return;
    }
    if (p < BEAT.after) hero.face(0);
    _b.copy(centre).setY(coreSpin.position.y - 1.2); // where he looks: the Core's lower point
    if (p < BEAT.arrive) {
      // scene 1: he stands mid-hall, looking at the Core
      heroPivot.position.set(0, groundAt(Z_HALL) + HIP, Z_HALL);
      heroPivot.rotation.set(0, 0, 0);
      heroPivot.updateMatrixWorld(true);
      hero.pose("LookUp", lookT);
      lookAt(_b, 0.55);
      hero.wind.uWind.value = 0.1;
      return;
    }
    if (p < BEAT.burst) {
      const z = Z_STAND;
      heroPivot.position.set(0, groundAt(z) + HIP, z);
      heroPivot.rotation.set(0, 0, 0);
      heroPivot.updateMatrixWorld(true);
      hero.pose("LookUp", lookT);
      lookAt(_b, 0.6);
      // lean in a touch and reach: the fingertip goes to the crystal
      const reach = smooth(ramp(BEAT.reach, BEAT.touch, p));
      rotateBoneWorld(bones.spine03, AX_X, -0.1 * reach);
      // where his fingers land: a ray from his shoulder to the Core's lower point, on its real surface
      bones["upperarm01.R"].getWorldPosition(_c);
      coreSpin.updateMatrixWorld(true);
      _a.set(coreSpin.position.x, coreSpin.position.y - 1.45, coreSpin.position.z).sub(_c).normalize();
      touchRay.set(_c, _a);
      const hit = touchRay.intersectObjects(touchMeshes, false)[0];
      if (hit) contact.copy(hit.point);
      _target.copy(contact);
      // the wrist stops a hand's length short, so the fingertips are on the crystal
      _target.addScaledVector(_a, -0.16);
      twoBoneIK(bones["upperarm01.R"], bones["lowerarm01.R"], bones["wrist.R"], _target, _r.set(0.7, -0.6, 0.4), reach);
      hero.wind.uWind.value = 0.14 + 0.5 * ramp(BEAT.touch, BEAT.burst, p);
      return;
    }
    {
      // thrown back like a body, not a glider: hit in the chest he folds forward, arms and legs trailing
      // towards the blast; the arc tips him over backwards so he comes down flat on his back; a bounce,
      // a short slide, then he lies sprawled — arms out on the floor, a knee up, his head rolled aside.
      // After (the last scene) he still lies there, but looks up at the ring of new crystals, in awe.
      const gazing = p >= BEAT.after;
      const pf = gazing ? BEAT.after - 0.001 : p;
      const f = ramp(BEAT.burst, BEAT.land, pf);
      const slRaw = ramp(BEAT.land, BEAT.after - 0.03, pf);
      const sl = easeOutCubic(slRaw);
      const lie = 0.35 * smooth(ramp(0.8, 1, f)) + 0.65 * smooth(ramp(0, 0.55, slRaw)); // 0 in the air → 1 settled
      const air = 1 - lie;
      const z = Z_STAND + FLY * easeOutCubic(f) + SLIDE * sl;
      const x = DRIFT * Math.min(1, camera.aspect) * (easeOutCubic(f) * 0.85 + 0.15 * sl); // less on a tall screen
      const tilt = (Math.PI / 2) * Math.pow(smooth(f), 0.85);
      const arc = 1.45 * Math.sin(Math.PI * f) * (1 - 0.3 * f);
      const bounce = slRaw > 0 ? 0.09 * Math.sin(Math.PI * ramp(0, 0.3, slRaw)) : 0;
      const hipY = HIP + (LIE_Y - HIP) * smooth(Math.pow(f, 1.4));
      heroPivot.position.set(x, groundAt(z) + hipY + arc + bounce, z);
      heroPivot.rotation.set(tilt, 0.15 * easeOutCubic(f), 0.1 * Math.sin(Math.PI * f));
      heroPivot.updateMatrixWorld(true);
      hero.pose("LookUp", lookT);
      heroPivot.getWorldQuaternion(_q);
      _bx.set(1, 0, 0).applyQuaternion(_q); // his right
      _bf.set(0, 0, -1).applyQuaternion(_q); // his front (up, once on his back)
      _bu.set(0, 1, 0).applyQuaternion(_q); // his up (towards his head)
      const hit = Math.sin(Math.PI * Math.min(f * 1.25, 1)); // the fold, strongest early in the flight
      rotateBoneWorld(bones.spine03, _bx, -0.45 * hit * air);
      rotateBoneWorld(bones.neck02, _bx, -0.5 * hit * air);
      // legs trail forward in the air (hips flexed, knees bent), lie flat once down
      rotateBoneWorld(bones["upperleg01.R"], _bx, 0.95 * hit * air);
      rotateBoneWorld(bones["lowerleg01.R"], _bx, -0.8 * hit * air);
      rotateBoneWorld(bones["upperleg01.L"], _bx, 0.7 * hit * air);
      rotateBoneWorld(bones["lowerleg01.L"], _bx, -1.1 * hit * air);
      // lying: the left knee drawn up, the foot flat on the floor
      if (lie > 0) {
        bones["upperleg01.L"].getWorldPosition(_c);
        _target.copy(_c).addScaledVector(_bu, -0.6).addScaledVector(_bx, -0.08);
        _target.y = Math.min(_target.y, groundAt(_target.z) + 0.1);
        twoBoneIK(bones["upperleg01.L"], bones["lowerleg01.L"], bones["foot.L"], _target, _bf, lie);
      }
      // arms: flung at the blast in the air, then out on the floor beside him
      bones.spine03.getWorldPosition(_b);
      for (const side of ["R", "L"] as const) {
        const sg = side === "R" ? 1 : -1;
        // trailing towards the blast, spread and loose (thrown backwards the arms lag in front of him)
        _fly.copy(_b).addScaledVector(_bf, 0.36).addScaledVector(_bx, 0.45 * sg).addScaledVector(_bu, -0.06 + (side === "R" ? 0.05 : -0.04));
        bones[`upperarm01.${side}`].getWorldPosition(_c);
        _target.copy(_c).addScaledVector(_bx, (side === "R" ? 0.42 : 0.3) * sg).addScaledVector(_bu, side === "R" ? -0.3 : 0.05);
        _target.y = groundAt(_target.z) + 0.1; // the hand rests on the floor, never through it
        _target.lerpVectors(_fly, _target, lie);
        // elbows: down and out in the air; out and lifted off the floor once lying
        _r.copy(_bx).multiplyScalar(0.6 * sg).addScaledVector(_bu, -0.6).addScaledVector(_bf, 0.2).lerp(_m.copy(_bx).multiplyScalar(sg).addScaledVector(_bf, 0.35), lie);
        twoBoneIK(bones[`upperarm01.${side}`], bones[`lowerarm01.${side}`], bones[`wrist.${side}`], _target, _r, 1);
      }
      if (!gazing) rotateBoneWorld(bones.head, _bu, 0.55 * lie); // his head rolls aside
      hero.wind.uWind.value = (1.3 * (1 - 0.5 * f) + 0.2) * air + 0.05 * lie;
      if (gazing) {
        // eyes wide open on the crystals turning above him
        lookAt(_b.copy(centre).setY(centre.y + 1.2), 0.9);
        hero.face(1);
      }
    }
  }

  /**
   * Once a frame: the clock and everything that runs on it (the Core's spin, the shards' orbits and
   * tumble, the comic panels' fade-ins). `sway` 0 under reduced motion: slower and smaller.
   */
  let lastCall = 0, lastCharge = 0;
  const panelOn = new Set<InsetSpec>(); // panels some scene wanted open in the last drawn frame
  const posed = new Set<number>(); // the scenes drawn in the last drawn frame
  let panelDt = 0;
  function tick(dt: number, t: number, sway: number) {
    T = t;
    lookT += dt;
    cards.update(t, sway, dt);
    const k = 0.35 + 0.65 * sway;
    coreSpin.rotation.y += dt * 0.12 * k * (1 + 3 * lastCall + 10 * lastCharge);
    for (const f of floaters) {
      if (f.kind === "shard") {
        if (f.tumbler) {
          f.tumbler.rotation.x += dt * f.tumble.x * k * (1 + 4 * lastCharge);
          f.tumbler.rotation.y += dt * f.tumble.y * k;
          f.tumbler.rotation.z += dt * f.tumble.z * k;
        }
      } else f.node.rotation.y += dt * f.spin * k;
    }
    // a panel fades in over ~half a second of time (not scroll), once; then it stays in its scene and
    // scrolls away with it, either way (closed with its stretch, it vanished as the page went back up).
    // Only from frames that drew (the desktop draw gate skips some): a skipped frame posed nothing.
    panelDt += dt;
    if (posed.size) {
      for (const spec of INSETS) {
        const was = panelEase.get(spec) ?? 0;
        panelEase.set(spec, panelOn.has(spec) ? Math.min(1, damp(Math.max(was, 0.003), 1, 6, panelDt) + 0.0005) : was);
      }
      panelOn.clear();
      posed.clear();
      panelDt = 0;
    }
  }

  /**
   * Set the hall to story progress `p` for scene `scene` (several scenes may be drawn in one frame,
   * each posed just before it draws). `v` how far the scene's picture has crossed the screen (see the
   * cranes): its camera flies down through the hall with it. Leaves `fx` and `insets()` for this scene. `lying`: the last scene with him
   * still on his back (his eyes' close-up) instead of on his feet.
   */
  function pose(p: number, scene: number, v: number, pointer: Pointer, sway: number, aspect: number, lying = false) {
    parallaxK = scene === BURST_HALL ? BURST_PARALLAX : 1;
    const t = T;
    if (camera.view?.enabled) camera.clearViewOffset();
    const tiles = scene === CUTOUT_SCENE ? TOUCH_TILES : scene === 0 ? STAND_TILES : null;
    if (tiles) cuts.tile.value.set(tiles.dir[0], tiles.dir[1], tiles.from, tiles.span);
    else cuts.tile.value.set(0, 0, 1e6, 0);
    burst.colours(scene === GAZE_SCENE); // the new crystals take their colours only in the last scene
    // (the last scene's ceiling ends as the services' does — the ring whole, what hangs over it gone: cut in
    // a skyline per sector the ring came apart in pieces, with the cradle's hub alone in the middle)
    cuts.roof.value = scene === SERVICES_SCENE || scene === GAZE_SCENE ? GAZE_ROOF : 0;
    cuts.sky.value.set(0, 0, 1e6, 0);
    // (and the block that hangs over the empty cradle: alone in the ring's middle it read as a stray piece)
    if (scene === GAZE_SCENE) cuts.hub.value.set(centre.x, centre.z, GAZE_HUB.r, GAZE_HUB.y);
    else cuts.hub.value.set(0, 0, 0, 0);
    if (scene === GAZE_SCENE || scene === SERVICES_SCENE) cuts.rim.value.set(centre.x, centre.z, RING_ARMS.r, RING_ARMS.y);
    else cuts.rim.value.set(0, 0, 0, 0);
    cuts.drum.value.copy(RING_ARMS.drum);
    const services = scene === SERVICES_SCENE;
    if (CUTOUT_SCENES.includes(scene)) keep.value.set(centre.x, centre.z, KEEP_R, KEEP_TOP);
    else if (services) keep.value.set(centre.x, centre.z, SERVICES.keep.r, SERVICES.keep.top);
    else keep.value.set(0, 0, 0, 0);
    cards.group.visible = services;
    coreSpin.visible = !services; // the Core and its shards are gone: the crystals are the cards' now
    fitAspect(aspect);
    const k = 0.35 + 0.65 * sway;

    /* the Core: it calls (sinks, blazes, draws its shards in), then bursts */
    const call = smooth(ramp(BEAT.arrive - 0.04, BEAT.touch, p));
    const charge = ramp(BEAT.touch, BEAT.burst, p);
    lastCall = call;
    lastCharge = charge;
    const broken = p >= BEAT.burst;
    coreSpin.position.y = centre.y - DESCEND * call;
    coreSpin.position.x = centre.x;
    coreSpin.position.z = centre.z;
    for (const o of coreParts) o.visible = !broken;
    const s = ramp(BEAT.burst, BEAT.after - 0.02, p);
    for (const f of floaters) {
      if (f.kind === "shard") {
        f.node.position.y = Math.sin(t * 0.7 * k + f.phase) * f.amp;
        // hovering at its sides (SHARDS; the Core's own turn taken out), drawn in as it calls — never
        // into it —, flung out when it bursts
        const S = SHARDS[f.shard];
        f.node.rotation.y = THREE.MathUtils.degToRad(S.at + S.swing * Math.sin(t * 0.24 * k + f.phase)) - coreSpin.rotation.y;
        const fling = 1 + 2.2 * easeOutCubic(s);
        if (f.tumbler) f.tumbler.position.set(0, S.y * fling, (f.near + S.out + SHARD_FAR * (1 - call)) * fling);
      } else {
        // the pieces bob together with the body and breathe apart from it, the crown up and the base down,
        // each on its own beat — wider as the Core charges. Never towards it: bobbing each on its own (up to
        // ±0.6 m charged), the crown came down into the body and the two read as one stone.
        const gap = 1 + 1.5 * call + 2 * charge;
        const body = Math.sin(t * 0.9 * k + PIECE_BOB.body) * PIECE_BOB.amp * gap;
        const open = (phase: number, amp: number) => (0.5 + 0.5 * Math.sin(t * 0.9 * k + phase)) * amp * gap;
        const up = open(PIECE_BOB.crown, PIECE_BOB.crownAmp), down = open(PIECE_BOB.base, PIECE_BOB.baseAmp);
        f.node.position.y = body + (f.kind === "crown" ? up : f.kind === "seam_hi" ? up * 0.45 : f.kind === "base" ? -down : f.kind === "seam_lo" ? -down * 0.45 : 0);
      }
    }
    burst.update(s, t, sway);
    if (services) burst.group.visible = false;
    // the light: the seams and halo blaze as it calls; the hall's strips flicker after the burst
    const pulse = 0.85 + 0.15 * Math.sin(t * (1.6 + 6 * call));
    (M.seam.uniforms.uGlow.value as THREE.Vector3).set(1.0, 0.95, 0.8).multiplyScalar((0.75 + 0.25 * pulse) * (1 + 0.6 * call));
    (halo.material as THREE.ShaderMaterial).uniforms.uK.value = broken ? 0 : 0.8 * pulse * (1 + 0.35 * call + 1.5 * charge);
    halo.position.y = coreSpin.position.y;
    const flicker = broken ? 0.7 + 0.3 * Math.sin(t * 1.3 + Math.sin(t * 0.7)) : 1; // a slow breath, never a strobe
    (M.light.uniforms.uGlow.value as THREE.Vector3).copy(lightGlow).multiplyScalar(Math.max(flicker * (1 - 0.6 * (1 - s) * Number(broken)), 0.25));

    // where his fingers meet the crystal: the front of its lower point, as it sinks
    contact.set(0.04, 2.88 - DESCEND * call, -1.64);

    poseHero(p, services, scene === GAZE_SCENE && !lying);
    shot(p, t, pointer, sway, v, services ? SERVICES_SCENE : undefined);

    /* the burst, in light: the cracked crystal pours light that swells until it fills the frame, then a
       hole opens in the light from the centre — the blast front passing the camera — onto the hall
       washed warm. Bright streaks race out from the Core throughout. */
    fx.invert = 0;
    fx.flash = Math.pow(ramp(BEAT.touch + 0.004, BEAT.burst, p), 1.7) * (sway ? 1 : 0.75);
    fx.hole = p < BEAT.burst + 0.002 ? 0 : easeOutCubic(ramp(BEAT.burst + 0.002, BEAT.burst + 0.048, p));
    if (fx.hole >= 1) fx.flash = 0;
    // under the light only a warm tint: a strong gold grade read as a second layer of light
    fx.glow = Math.max(0.3 * fx.flash, p >= BEAT.burst ? 0.5 * Math.pow(1 - ramp(BEAT.burst, BEAT.burst + 0.12, p), 1.3) + 0.12 * (1 - ramp(BEAT.land, BEAT.blackout, p)) : 0);
    fx.focus = p < BEAT.touch ? 0 : p < BEAT.burst ? 0.35 + 0.65 * ramp(BEAT.touch, BEAT.burst, p) : 1 - ramp(BEAT.burst + 0.02, BEAT.burst + 0.11, p);
    camera.updateMatrixWorld();
    _proj.copy(centre).setY(coreSpin.position.y - (p < BEAT.burst ? 1.2 : 0)).project(camera);
    fx.focusX = _proj.x * 0.5 + 0.5;
    fx.focusY = _proj.y * 0.5 + 0.5;
    if (p < BEAT.burst && p >= BEAT.touch) {
      // before the burst the light comes from under his fingers
      _proj.copy(contact).project(camera);
      fx.focusX = _proj.x * 0.5 + 0.5;
      fx.focusY = _proj.y * 0.5 + 0.5;
    }

    /* this scene's comic panels */
    posed.add(scene);
    shownInsets.length = 0;
    for (const spec of INSETS) {
      if (spec.scene !== scene || (p < spec.from && !panelEase.get(spec))) continue;
      panelOn.add(spec);
      const open = panelEase.get(spec) ?? 0;
      if (open <= 0.002) continue;
      const cam = insetCams.get(spec);
      if (!cam) continue;
      spec.aim(cam, ramp(spec.from, spec.to, p));
      cam.updateMatrixWorld();
      shownInsets.push({ slot: spec.slot, open, camera: cam, before: spec.before });
    }
  }

  /** Size an inset's camera to its panel. */
  function fitInset(cam: THREE.PerspectiveCamera, aspect: number) {
    if (Math.abs(cam.aspect - aspect) > 1e-4) {
      cam.aspect = aspect;
      cam.updateProjectionMatrix();
    }
  }

  const unculled: THREE.Object3D[] = [];
  function draw(renderer: THREE.WebGLRenderer, outline: boolean, cam: THREE.PerspectiveCamera = camera) {
    halo.visible = !outline;
    halo.quaternion.copy(cam.quaternion);
    burst.prepare(cam, outline);
    cards.prepare(cam, outline);
    if (outline) outlinePass(true);
    renderer.render(scene, cam);
    if (outline) outlinePass(false);
    halo.visible = true;
  }

  /* ---------------- his eyes, close up (the block above the last scene) ---------------- */
  const eyesCam = new THREE.PerspectiveCamera(15, 2.7, 0.02, 20);
  /** Aim the close-up at his eyes (after `pose`): straight down the way he looks — he lies on his back,
   *  looking up at the crystals, so he looks into the lens — his brows across the top of the frame. */
  function drawEyes(renderer: THREE.WebGLRenderer, outline: boolean) {
    hero.lensDark(true);
    draw(renderer, outline, eyesCam);
    hero.lensDark(false);
  }
  function aimEyes(aspect: number) {
    const e = eyes();
    bones.head.getWorldPosition(_m);
    _tip.copy(e).sub(_m).normalize(); // his head's up (from its pivot to his eyes)
    eyesCam.position.copy(e).addScaledVector(_fwd, 0.27).addScaledVector(_tip, 0.02);
    eyesCam.up.copy(_tip);
    eyesCam.lookAt(_m.copy(e).addScaledVector(_tip, 0.02));
    if (Math.abs(eyesCam.aspect - aspect) > 1e-4) {
      eyesCam.aspect = aspect;
      eyesCam.updateProjectionMatrix();
    }
    eyesCam.updateMatrixWorld();
  }

  /* ---------------- the burst page: the bursting crystal and him, in mid-air ---------------- */
  const flightCam = new THREE.PerspectiveCamera(40, 1, 0.05, 120);
  const _core = new THREE.Vector3();
  /**
   * Aim the burst page's circle camera (after `pose`): on the line from the Core through him, beyond him
   * — so he is seen from behind with the bursting crystal right behind him (after the reference's figure
   * before the sun), a little off to his side so the crystal shows past him. It floats slowly (a slow
   * roll and drift — soft, never a shake); FLIGHT_ROLL tips the shot so he flies across it on a slant.
   */
  function aimFlight(t: number, sway: number, pointer: Pointer = { x: 0, y: 0 }) {
    bones.spine03.getWorldPosition(_m);
    _core.copy(coreSpin.position);
    const s = sway ? 1 : 0;
    _fwd.subVectors(_m, _core).normalize(); // from the Core through him
    _side.set(0, 1, 0).cross(_fwd).normalize();
    // (and it swings round him after the pointer, FLIGHT_PARALLAX — the circle's scene moves with it)
    flightCam.position.copy(_m).addScaledVector(_fwd, 4.4)
      .addScaledVector(_side, 0.9 + 0.15 * Math.sin(t * 0.29) * s - pointer.x * FLIGHT_PARALLAX.x);
    flightCam.position.y += 0.25 + 0.12 * Math.sin(t * 0.41 + 1) * s - pointer.y * FLIGHT_PARALLAX.y;
    const roll = FLIGHT_ROLL + 0.06 * Math.sin(t * 0.23) * s;
    flightCam.up.set(Math.sin(roll), Math.cos(roll), 0);
    flightCam.lookAt(_tip.lerpVectors(_m, _core, 0.22));
    flightCam.updateMatrixWorld();
  }
  /** Draw only him and the Core breaking apart (its pieces drift apart, the new crystals fly out) — no
   *  room, no halo: over the blast in the burst page's circle. */
  function drawFlight(renderer: THREE.WebGLRenderer, outline: boolean) {
    const hidden: THREE.Object3D[] = [];
    for (const c of scene.children) {
      if (c === heroPivot || c === coreSpin || c === burst.group || !c.visible) continue;
      c.visible = false;
      hidden.push(c);
    }
    const shown: THREE.Object3D[] = [];
    for (const o of coreParts) if (!o.visible) { o.visible = true; shown.push(o); }
    burst.prepare(flightCam, outline, false);
    if (outline) outlinePass(true);
    renderer.render(scene, flightCam);
    if (outline) outlinePass(false);
    for (const o of shown) o.visible = false;
    for (const c of hidden) c.visible = true;
  }
  /** The Core's centre seen by the circle camera (NDC), into `c`: the blast's source. */
  function flightCoreNdc(c: THREE.Vector3) {
    c.copy(coreSpin.position).project(flightCam);
  }

  return {
    camera,
    ready: ready.then(() => undefined),
    flightCam,
    aimFlight,
    eyesCam,
    aimEyes,
    /** The close-up itself: his brows over the dark lenses of his glasses. */
    drawEyes,
    drawFlight,
    flightCoreNdc,
    /** The services' carousel: step / drag / release it, its middle card's corners (to place the arrows). */
    services: cards,
    /** Show or hide him (the burst page's panels show the room without him: he is in the circle). */
    heroShown(on: boolean) {
      heroPivot.visible = on;
    },
    resize,
    tick,
    pose,
    /** Draw everything, not only what the lens sees (on while the touch's ceiling is turned down into
     *  view: what it brings in lies outside the lens's own frustum). */
    seeAll(on: boolean) {
      if (on) {
        scene.traverse((o) => {
          if (o.frustumCulled) {
            o.frustumCulled = false;
            unculled.push(o);
          }
        });
      } else {
        for (const o of unculled) o.frustumCulled = true;
        unculled.length = 0;
      }
    },
    /**
     * Draw only part of the picture: `y` / `h` px of a `fw` × `fh` picture (after `pose`, posed for a
     * screen-tall frame); a picture `tall` times the screen's height sees that much more of the hall.
     * Returns the tan of the angle up from the lens's axis at the whole picture's top edge.
     */
    view(fw: number, fh: number, y: number, h: number, tall = 1): number {
      if (tall !== 1) {
        camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * tall));
        camera.aspect = fw / Math.max(fh, 1);
      }
      camera.setViewOffset(fw, fh, 0, y, fw, h);
      return Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    },
    draw,
    fx,
    /** The Core's centre and the top of its crystal, projected with the current view (NDC), into `c` / `top`. */
    coreNdc(c: THREE.Vector3, top: THREE.Vector3) {
      camera.updateMatrixWorld();
      c.copy(coreSpin.position).project(camera);
      top.copy(coreSpin.position).setY(coreSpin.position.y + CORE_HALF).project(camera);
    },
    /** The first scene's floor's end (the foot of its last tiles), projected with the current view: NDC y. */
    floorEndNdc() {
      camera.updateMatrixWorld();
      return _a.set(0, 0, STAND_TILES.from - 0.02).project(camera).y;
    },
    /** Where the touch's floor runs out towards the camera, in its middle (its tiles go from there): NDC y, for
     *  the panel that hangs under it on a phone. */
    touchEdgeNdc() {
      camera.updateMatrixWorld();
      const along = TOUCH_TILES.from + TOUCH_TILES.span / 2;
      return _a.set(TOUCH_TILES.dir[0] * along, 0, TOUCH_TILES.dir[1] * along).project(camera).y;
    },
    /** The comic panels open this frame (at most one per slot). */
    insets: () => shownInsets,
    fitInset,
  };
}

export type CoreHallScene = ReturnType<typeof createCoreHallScene>;
