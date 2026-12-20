// 📖 Docs: obsidian/frontend/nocturne-scenes.md

/**
 * The ink look shared by every Nocturne scene: palette, global uniforms, the
 * ink material (tone steps, glows, hatching, wind), the normal/depth material
 * of the outline pass, and the post-process composite.
 *
 * One `createInk()` per renderer — a rebuilt scene (lost WebGL context) gets a
 * fresh set, nothing is shared across contexts.
 */
import * as THREE from "three";

import { CUTS, FRAG, POST_FRAG, VERT, VERT_COMMON, VERT_SKIN } from "./shaders";
import { createTextures, type SceneFonts, type Textures } from "./textures";

export interface Uniform<T> {
  value: T;
}

export interface Globals {
  uBlack: Uniform<THREE.Vector3>;
  uYDark: Uniform<THREE.Vector3>;
  uYMid: Uniform<THREE.Vector3>;
  uYLight: Uniform<THREE.Vector3>;
  uL: Uniform<THREE.Vector3>;
  uDpr: Uniform<number>;
  uSpacing: Uniform<number>;
  uTime: Uniform<number>;
  /** The night sky's own clock (s): its gusts of wind start from GUSTS_FULL. */
  uGust: Uniform<number>;
  /** 0 … 1: the engraving over the hall's surfaces (the burst page; after santionispirits' columns). */
  uEngrave: Uniform<number>;
  /** (angle where it starts, how far past it at most; radians): what is far above the lens's axis turned
   *  down towards it (warpView in shaders.ts) — on only while the touch draws. */
  uWarp: Uniform<THREE.Vector2>;
  /** 0 … 1: the same live strokes on the scenes outside the hall, over their own dark tones. */
  uStroke: Uniform<number>;
  uMoonDir: Uniform<THREE.Vector3>;
  uTowerDir: Uniform<THREE.Vector3>;
  uCorePos: Uniform<THREE.Vector3>;
  uMistCol: Uniform<THREE.Vector3>;
  uMistY0: Uniform<number>;
  uMistY1: Uniform<number>;
  uMistNear: Uniform<number>;
  uMistFar: Uniform<number>;
}

/** The coat's wind: amplitude, direction (model space, behind the walker) and the shared clock. */
export interface WindUniforms {
  uWind: Uniform<number>;
  uWindDir: Uniform<THREE.Vector3>;
  uTime: Uniform<number>;
}

/** The elevator sleeve's sway: lag offset (model space), the sleeve's axis, its own clock. */
export interface SwayUniforms {
  uSway: Uniform<THREE.Vector3>;
  uSwayAxis: Uniform<THREE.Vector3>;
  /** The elbow in the current pose (model space): with the axis, where the arm is inside the sleeve. */
  uSwayElbow: Uniform<THREE.Vector3>;
  uSwayT: Uniform<number>;
}

/** Overrides of the warm ground mist (the walk and tower scenes have their own). */
export interface MistOptions {
  col: THREE.Vector3;
  y0: number;
  y1: number;
  near: number;
  far: number;
}

export interface InkOptions {
  /** Never engraved (the hero: strokes on his skin and clothes read as scars). */
  noEngrave?: boolean;
  /** How far from the camera the live strokes (`uStroke`) reach (m). */
  strokeFar?: number;
  /** Own street-offset uniform (scrolling scenery keeps its noise glued on). */
  shift?: Uniform<THREE.Vector3>;
  /** Own light direction. */
  L?: Uniform<THREE.Vector3>;
  wind?: WindUniforms;
  /** Cloth that lags behind a moving arm (needs a `sway` vertex attribute). */
  sway?: SwayUniforms;
  /** Engraving anchored to the object (the coat). */
  hatch?: boolean;
  mist?: MistOptions;
  fogNear?: number;
  fogFar?: number;
  fogMax?: number;
  fogCol?: THREE.Vector3;
  toneOff?: number;
  glow?: THREE.Vector3;
  vary?: boolean;
  map?: THREE.Texture | null;
  lines?: boolean;
  yChance?: number;
  /** Yellow tower palette instead of the greys. */
  tower?: boolean;
  /** Procedural night windows on vertical faces (MODE 0): the share of lit cells (glow colour = `glow`). */
  windows?: number;
  side?: THREE.Side;
  /** Cut away all but what is near an axis (see `uKeep` in the fragment shader). */
  keep?: { value: THREE.Vector4 };
  /** Darken into the page's black towards the camera along world z (see `uFadeZ`). */
  fadeZ?: { value: THREE.Vector3 };
  /** The Core mode's colour (default the tower's mid yellow): each new crystal of the burst its own. */
  coreCol?: THREE.Vector3;
  /** End the floor in whole tiles / the ceiling in a skyline on the black page (see CUTS in shaders.ts). */
  cuts?: Cuts;
  /** Mode 1 only: the hero's lenses mirroring a picture (`map`, see LENS in the fragment shader). */
  lens?: boolean;
}

/** The cut-outs' uniforms (CUTS in shaders.ts), shared by a scene's ink and outline materials. */
export interface Cuts {
  /** (direction x, z, from, span): floor tiles past from + span × random go. */
  tile: { value: THREE.Vector4 };
  /** (axis x, z, from, span): the hall above from + span × random (per sector round the axis) goes. */
  sky: { value: THREE.Vector4 };
  /** The skyline cuts only beyond this radius from the axis (m). */
  skyIn: { value: number };
  /** Everything above this height goes, round the axis too (m; 0: off). */
  roof: { value: number };
  /** (x, z, r, y): as `hub`, a second time (the ring's beams over its drums; r 0: off). */
  rim: { value: THREE.Vector4 };
  /** (off the axis along x, height, radius, z off the axis): the drums `rim` leaves whole. */
  drum: { value: THREE.Vector4 };
  /** (axis x, z, radius, height): what hangs over the axis — within the radius, above the height — goes (radius 0: off). */
  hub: { value: THREE.Vector4 };
}

/**
 * MODE — 0 tone steps · 1 glow · 2 black · 3 texture · 4 puddle · 5 sky · 6 the Core.
 */
export type InkMode = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface Ink {
  G: Globals;
  palette: { BLACK: THREE.Vector3; Y_DARK: THREE.Vector3; Y_MID: THREE.Vector3; Y_LIGHT: THREE.Vector3 };
  textures: Textures;
  inkMaterial(mode: InkMode, o?: InkOptions): THREE.ShaderMaterial;
  /** Outline-pass material; with `wind` / `sway`, it follows the cloth's motion. */
  makeND(wind: WindUniforms | null, sway?: SwayUniforms, keep?: { value: THREE.Vector4 }, cuts?: Cuts): THREE.ShaderMaterial;
  ndMaterial: THREE.ShaderMaterial;
}

export const v3 = (r: number, g: number, b: number) => new THREE.Vector3(r, g, b);
export const grey = (g: number) => v3(g, g, g);

/** The outline pass encodes log depth up to this distance. */
export const ND_FAR = 6000;

/**
 * The gusts in the sky come and go with time, and at their zero its left half is empty for half a minute:
 * from here it stays full for a minute and a half (measured on the hero's frame, 15 minutes of wind).
 */
export const GUSTS_FULL = 366;

export function createInk(fonts: SceneFonts): Ink {
  const BLACK = v3(0.012, 0.067, 0.085);
  const Y_DARK = v3(0.13, 0.086, 0.048);
  const Y_MID = v3(0.72, 0.515, 0.247);
  const Y_LIGHT = v3(1.0, 0.89, 0.66);

  const G: Globals = {
    uBlack: { value: BLACK },
    uYDark: { value: Y_DARK },
    uYMid: { value: Y_MID },
    uYLight: { value: Y_LIGHT },
    uL: { value: new THREE.Vector3(-0.6, 0.55, 0.45).normalize() },
    uDpr: { value: 1 },
    uSpacing: { value: 14.0 },
    uTime: { value: 0 },
    uGust: { value: GUSTS_FULL },
    uEngrave: { value: 0 },
    uWarp: { value: new THREE.Vector2(0, 0) },
    uStroke: { value: 0 },
    uMoonDir: { value: new THREE.Vector3(0, 1, 0) },
    uTowerDir: { value: new THREE.Vector3(0, 0, -1) },
    uCorePos: { value: new THREE.Vector3(0, 1840, -900) },
    uMistCol: { value: v3(0.3, 0.235, 0.07) }, // warm, yellowish mist
    uMistY0: { value: 380 },
    uMistY1: { value: 820 },
    uMistNear: { value: 170 },
    uMistFar: { value: 750 },
  };
  const ZERO_SHIFT: Uniform<THREE.Vector3> = { value: new THREE.Vector3() };

  function inkMaterial(mode: InkMode, o: InkOptions = {}): THREE.ShaderMaterial {
    const defines: Record<string, number> = { MODE: mode, TOWER: o.tower ? 1 : 0 };
    if (o.wind) defines.WIND = 1;
    if (o.sway) defines.SWAY = 1;
    if (o.hatch) defines.HATCHOBJ = 1;
    if (o.windows) defines.CITYWIN = 1;
    if (o.keep) defines.KEEP = 1;
    if (o.fadeZ) defines.FADEZ = 1;
    if (o.lens) defines.LENS = 1;
    if (o.noEngrave) defines.NOENGRAVE = 1;
    if (o.cuts) Object.assign(defines, { TILECUT: 1, SKYCUT: 1 });
    const mist = o.mist
      ? {
          uMistCol: { value: o.mist.col },
          uMistY0: { value: o.mist.y0 },
          uMistY1: { value: o.mist.y1 },
          uMistNear: { value: o.mist.near },
          uMistFar: { value: o.mist.far },
        }
      : {};
    return new THREE.ShaderMaterial({
      defines,
      uniforms: {
        ...G,
        uFogNear: { value: o.fogNear ?? 35 },
        uFogFar: { value: o.fogFar ?? 260 },
        uFogMax: { value: o.fogMax ?? 0.92 },
        uFogCol: { value: o.fogCol ?? v3(0.055, 0.055, 0.06) },
        uToneOff: { value: o.toneOff ?? 0 },
        uGlow: { value: o.glow ?? v3(0.6, 0.6, 0.6) },
        uVary: { value: o.vary ? 1 : 0 },
        uMap: { value: o.map ?? null },
        uLines: { value: o.lines ? 1 : 0 },
        uYChance: { value: o.yChance ?? 0 },
        uWinRate: { value: o.windows ?? 0 },
        uStrokeFar: { value: o.strokeFar ?? 150 },
        uShift: o.shift ?? ZERO_SHIFT,
        uCoreCol: o.coreCol ? { value: o.coreCol } : G.uYMid,
        ...(o.L ? { uL: o.L } : {}),
        ...(o.keep ? { uKeep: o.keep } : {}),
        ...(o.fadeZ ? { uFadeZ: o.fadeZ } : {}),
        ...(o.cuts ? { uTileCut: o.cuts.tile, uSkyCut: o.cuts.sky, uSkyIn: o.cuts.skyIn, uSkyRoof: o.cuts.roof, uHubCut: o.cuts.hub, uRimCut: o.cuts.rim, uRimDrum: o.cuts.drum } : {}),
        ...(o.wind ?? {}),
        ...(o.sway ?? {}),
        ...mist,
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      side: o.side ?? THREE.DoubleSide,
    });
  }

  function makeND(wind: WindUniforms | null, sway?: SwayUniforms, keep?: { value: THREE.Vector4 }, cuts?: Cuts): THREE.ShaderMaterial {
    const defines: Record<string, number> = {};
    if (wind) defines.WIND = 1;
    if (sway) defines.SWAY = 1;
    if (keep) defines.KEEP = 1;
    if (cuts) Object.assign(defines, { TILECUT: 1, SKYCUT: 1 });
    return new THREE.ShaderMaterial({
      defines,
      uniforms: { uFar: { value: ND_FAR }, uWarp: G.uWarp, ...(wind ?? {}), ...(sway ?? {}), ...(keep ? { uKeep: keep } : {}), ...(cuts ? { uTileCut: cuts.tile, uSkyCut: cuts.sky, uSkyIn: cuts.skyIn, uSkyRoof: cuts.roof, uHubCut: cuts.hub, uRimCut: cuts.rim, uRimDrum: cuts.drum } : {}) },
      vertexShader:
        VERT_COMMON +
        `
      varying vec3 vVN; varying float vZ; varying vec3 vKP;
      void main(){` +
        VERT_SKIN +
        `
        vKP = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vec4 mv = warpView(modelViewMatrix * vec4(transformed, 1.0)); vZ = -mv.z; vVN = normalize(normalMatrix * objectNormal); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uFar; varying vec3 vVN; varying float vZ; varying vec3 vKP;
      #ifdef KEEP
      uniform vec4 uKeep;
      #endif
      ` + CUTS + `
      void main(){
      #ifdef KEEP
        if (uKeep.z > 0.0 && (length(vKP.xz - uKeep.xy) > uKeep.z || vKP.y > uKeep.w)) discard;
      #endif
      #if defined(TILECUT) || defined(SKYCUT)
        if (cutAway(vKP)) discard;
      #endif
        vec3 n = normalize(vVN); if(!gl_FrontFacing) n = -n; gl_FragColor = vec4(n*0.5+0.5, log2(vZ+1.0)/log2(uFar+1.0)); }`,
      side: THREE.DoubleSide,
    });
  }

  let textures: Textures | null = null;
  return {
    G,
    palette: { BLACK, Y_DARK, Y_MID, Y_LIGHT },
    // (drawn when first asked for: the footer's head needs none of the city's signs)
    get textures() {
      return (textures ??= createTextures(fonts));
    },
    inkMaterial,
    makeND,
    ndMaterial: makeND(null),
  };
}

/** The manga beats a composite can carry (the Core hall): all 0 = the plain ink composite. */
export interface PostFx {
  invert: number;
  /** The burst's light swelling from the focus point: 0 → 1 fills the frame. */
  flash: number;
  focus: number;
  /** The burst's golden glow (grade + bloom from the focus point). */
  glow: number;
  /** The hole opening from the centre in the burst's light (`flash`, 0 → 1 fills the frame): 0 → 1 clears it. */
  hole: number;
  /** Where the focus lines converge, in frame uv (0..1, y up). */
  focusX: number;
  focusY: number;
  /** How much the ink line thins out with the distance (0.6: as everywhere; 1: none on the horizon). */
  farInk?: number;
}
export const NO_FX: PostFx = { invert: 0, flash: 0, focus: 0, glow: 0, hole: 0, focusX: 0.5, focusY: 0.5 };

/** Composite: outlines from the normal/depth target, grain, vignette. */
export function createPost(G: Globals) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      tColor: { value: null as THREE.Texture | null },
      tND: { value: null as THREE.Texture | null },
      uRes: { value: new THREE.Vector2(1, 1) },
      uPart: { value: new THREE.Vector2(1, 1) },
      uAnchor: { value: 0 },
      uFarInk: { value: 0.6 },
      uDpr: G.uDpr,
      uYMid: G.uYMid,
      uTime: G.uTime,
      uInvert: { value: 0 },
      uFlash: { value: 0 },
      uFocus: { value: 0 },
      uFocusC: { value: new THREE.Vector2(0.5, 0.5) },
      uGlow: { value: 0 },
      uHole: { value: 0 },
      uOpacity: { value: 1 },
      uVis: { value: new THREE.Vector2(0, 1) },
      uFadeTop: { value: 0 },
      uCrop: { value: new THREE.Vector4(0, 0, 1, 1) },
      uQuadOn: { value: 0 },
      uQuadA: { value: new THREE.Vector4() },
      uQuadB: { value: new THREE.Vector4() },
      uRect: { value: new THREE.Vector2(1, 1) },
      uHudA: { value: new THREE.Vector4() },
      uHudB: { value: new THREE.Vector4() },
      uHudS: { value: new THREE.Vector2(1, 1) },
      uStreak: { value: new THREE.Vector4() },
      uStreakB: { value: new THREE.Vector2() },
      uFadeB: { value: new THREE.Vector2() },
      uFadeT: { value: new THREE.Vector3() },
      uCutout: { value: 0 },
      uGlitch: { value: 0 },
      uDisc: { value: new THREE.Vector4() },
      uDiscPad: { value: 0 },
      uYLight: G.uYLight,
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: POST_FRAG,
    depthTest: false,
    depthWrite: false,
    transparent: true, // opaque at uOpacity 1; a fading panel blends over the shot
  });
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));
  return { scene, camera: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), material };
}

/** Copy a tower-core mesh's vertex colours into the `aTone` luminance the Core shader reads. */
export function bakeTone(mesh: THREE.Mesh): void {
  const col = mesh.geometry.getAttribute("color");
  if (!col) return;
  const tone = new Float32Array(col.count);
  for (let i = 0; i < col.count; i++) tone[i] = 0.3 * col.getX(i) + 0.59 * col.getY(i) + 0.11 * col.getZ(i);
  mesh.geometry.setAttribute("aTone", new THREE.BufferAttribute(tone, 1));
}

/** The glTF `role` custom property of a node (empty when absent). */
export const roleOf = (o: THREE.Object3D): string => {
  const role: unknown = o.userData.role;
  return typeof role === "string" ? role : "";
};
