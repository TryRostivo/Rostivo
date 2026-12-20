// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The services"

/**
 * A block's big title — the services', and the Core hall's under the lift, which has no crystals (after the reference's "The … Experience" over its red sky, here on the
 * block's dark): the title drawn into a texture in the hero's face, and small yellow crystals tumbling
 * round it in an ortho scene in CSS px — some behind the letters, some in front, each drifting up at
 * its own speed as the block scrolls (layers), so they pass the words. The canvas draws both (the
 * crystals must cross the letters), the section keeps the real heading for readers and robots.
 */
import * as THREE from "three";

import { crystalGeometry, withFacetTones } from "./core-burst";
import type { Ink } from "./ink";

/** The title's texture (px), its kicker and lines' sizes there, and the gap between the lines. */
const TEX = { w: 2048, h: 1000, kicker: 132, line: 330, lead: 0.94 };
const PAPER = "rgb(237, 235, 230)";

/**
 * How a title comes in (the first time it reaches `on` of the screen, again after it has gone off below):
 * engraved in by a slanted pass from the top left — first thin hatching, thickening into the solid letter,
 * with the signal yellow running along the pass's edge like a light caught in fresh ink — the letters rising
 * `lift` of their height as they fill. `time` (s) the whole pass; the crystals come in behind the same edge,
 * each from nothing with an overshoot and a quarter turn. Reduced motion: already there.
 */
export const TITLE_REVEAL = { on: 0.82, time: 1.7, lift: 0.035, hatch: 7, edge: 0.16, crystal: 0.42, turn: 1.6 };
/** easeOutBack: past 1 and back (the crystals' pop). */
const pop = (x: number) => {
  const c = 1.9;
  return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
};
/** Where the reveal's slanted edge stands for a point of the title (shares of its box, from its top left). */
const along = (x: number, y: number) => x * 0.78 + y * 0.32;
/** The edge runs past the whole title (`along` up to 1.1) and its soft width as the reveal goes 0 → 1. */
const SWEEP = 1.1 + 0.35;

/**
 * The crystals round the title, in the title's box (x, y: shares of its width / height from its centre,
 * y down), their size (a share of its height), whether they are in `front` of the letters, and `lag`:
 * how fast they rise with the block against the title's own (1 = with the page; the title is slower,
 * see SERVICES_LAG in nocturne.ts). `shard`: a small splinter, not a crystal. `tall`: its place on a tall
 * screen (a phone), where the title is narrow and the crystals, sized by its height, covered the words —
 * there most go above and below it, two stay on the letters; `null` there: not shown.
 */
/** The furthest a crystal falls behind the title as the block rises on (a share of the title's height). */
const LAG_DOWN = 0.3;
type Spot = { x: number; y: number };
const FLOAT: { x: number; y: number; size: number; front: boolean; lag: number; shard?: boolean; tall: Spot | null }[] = [
  { x: -0.3, y: -0.12, size: 0.2, front: true, lag: 0.78, tall: { x: -0.3, y: -0.92 } },
  { x: 0.24, y: 0.16, size: 0.15, front: true, lag: 0.86, tall: { x: 0.4, y: -0.04 } },
  { x: -0.06, y: 0.5, size: 0.12, front: true, lag: 0.92, tall: { x: -0.12, y: 0.82 } },
  { x: 0.47, y: -0.38, size: 0.09, front: true, lag: 0.7, tall: { x: 0.36, y: -0.88 } },
  { x: -0.56, y: 0.34, size: 0.1, front: true, lag: 0.95, tall: { x: -0.4, y: 0.72 } },
  { x: 0.06, y: -0.6, size: 0.11, front: false, lag: 0.45, tall: { x: 0.06, y: -1.08 } },
  { x: 0.4, y: 0.46, size: 0.13, front: false, lag: 0.5, tall: { x: 0.3, y: 0.86 } },
  { x: -0.46, y: -0.32, size: 0.08, front: false, lag: 0.4, tall: null },
  { x: 0.6, y: 0.06, size: 0.07, front: false, lag: 0.42, tall: null },
  { x: -0.2, y: -0.5, size: 0.035, front: true, lag: 1.0, shard: true, tall: { x: -0.1, y: -0.7 } },
  { x: 0.33, y: -0.2, size: 0.03, front: true, lag: 1.05, shard: true, tall: { x: 0.2, y: -0.66 } },
  { x: 0.12, y: 0.32, size: 0.028, front: false, lag: 0.55, shard: true, tall: { x: 0.12, y: 0.66 } },
  { x: -0.38, y: 0.12, size: 0.032, front: true, lag: 1.1, shard: true, tall: { x: -0.36, y: 0.08 } },
  { x: 0.55, y: 0.36, size: 0.026, front: true, lag: 0.98, shard: true, tall: { x: 0.44, y: 0.6 } },
];

export interface TitleBox {
  /** Its centre on the canvas (CSS px) and its size. */
  cx: number;
  cy: number;
  w: number;
  h: number;
}

export interface TitleWords {
  kicker: string;
  lines: readonly string[];
}

/** `crystals`: false for the words alone. */
export function createBlockTitle(ink: Ink, fonts: { title: string }, words: TitleWords, crystals = true) {
  const floats = crystals ? FLOAT : [];
  /* ---------------- the title, in a texture ---------------- */
  const c = document.createElement("canvas");
  c.width = TEX.w;
  c.height = TEX.h;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 4;
  function paint() {
    const g = c.getContext("2d");
    if (!g) return;
    g.clearRect(0, 0, TEX.w, TEX.h);
    g.fillStyle = PAPER;
    g.textAlign = "center";
    g.textBaseline = "alphabetic";
    // (each big line fitted to the width: the reference's two lines run nearly the same width; by its ink too —
    // the last letter's tail runs on past its advance, and was cut flat at the texture's edge)
    const half = (text: string) => {
      const m = g.measureText(text);
      return Math.max(m.width * 0.51, m.actualBoundingBoxLeft, m.actualBoundingBoxRight);
    };
    const fit = (text: string, size: number) => {
      let s = size;
      g.font = `700 ${s}px ${fonts.title}`;
      while (half(text) > TEX.w * 0.49 && s > 40) {
        s -= 6;
        g.font = `700 ${s}px ${fonts.title}`;
      }
      return s;
    };
    const k = fit(words.kicker.toUpperCase(), TEX.kicker);
    g.font = `700 ${k}px ${fonts.title}`;
    let y = k;
    g.fillText(words.kicker.toUpperCase(), TEX.w / 2, y);
    for (const line of words.lines) {
      const s = fit(line.toUpperCase(), TEX.line);
      g.font = `700 ${s}px ${fonts.title}`;
      y += s * TEX.lead;
      g.fillText(line.toUpperCase(), TEX.w / 2, y);
    }
    tex.needsUpdate = true;
  }
  paint();
  const ready = (typeof document !== "undefined" && document.fonts ? document.fonts.load(`700 120px ${fonts.title}`, [words.kicker, ...words.lines].join(" ").toUpperCase()).catch(() => undefined) : Promise.resolve()).then(paint);

  const titleMat = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: tex }, uAlpha: { value: 1 }, uReveal: { value: 1 }, uDpr: { value: 1 }, uSignal: { value: new THREE.Color(1.0, 0.761, 0.102) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    // (a little grain eats into the letters' edges: printed, not vector-clean)
    // (the reveal, TITLE_REVEAL: e > 0 behind the slanted edge; hatching 45° that thickens to solid as e
    // grows, the letters rising into place, the yellow light along the edge; a ragged, inky edge)
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform float uAlpha; uniform float uReveal; uniform float uDpr; uniform vec3 uSignal; varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec2 uv = vUv;
        float w = uv.x * 0.78 + (1.0 - uv.y) * 0.32;
        float e = uReveal * ${SWEEP.toFixed(2)} - w + (vn(uv * vec2(38.0, 14.0)) - 0.5) * 0.06;
        float l = clamp(e / 0.35, 0.0, 1.0);
        if (e <= 0.0) discard;
        uv.y += (1.0 - l) * (1.0 - l) * ${TITLE_REVEAL.lift.toFixed(3)};
        vec4 c = texture2D(uMap, uv);
        float h = abs(fract((gl_FragCoord.x + gl_FragCoord.y) / (${TITLE_REVEAL.hatch.toFixed(1)} * uDpr)) - 0.5) * 2.0;
        float ink = smoothstep(1.0 - l * 1.08 - 0.06, 1.0 - l * 1.08 + 0.06, h);
        float a = c.a * ink * (0.92 + 0.08 * hash(floor(gl_FragCoord.xy)));
        float glow = smoothstep(0.0, 0.03, e) * (1.0 - smoothstep(0.03, ${TITLE_REVEAL.edge.toFixed(2)}, e));
        gl_FragColor = vec4(mix(c.rgb, uSignal, glow * 0.9), a * uAlpha);
      }`,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const titleScene = new THREE.Scene();
  titleScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), titleMat));
  /** The title's aspect (width ÷ height). */
  const aspect = TEX.w / TEX.h;

  /* ---------------- the crystals round it ---------------- */
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(0, 1, 0, -1, 1, 4000);
  camera.position.set(0, 0, 2000);
  // (lit from the front; a deeper yellow than the burst's — the facets' light tones whiten it)
  // (no mist: its distances are the city's, and the ortho camera stands 2 km off — it greyed them out)
  const mat = ink.inkMaterial(6, { tower: true, fogMax: 0, mist: { col: new THREE.Vector3(), y0: -2, y1: -1, near: 1e6, far: 2e6 }, L: { value: new THREE.Vector3(-0.3, 0.45, 0.85).normalize() }, coreCol: new THREE.Vector3(1.0, 0.74, 0.06) });
  // (stubbier than the burst's: long ones read as leaves or seeds)
  const crystalGeo = crystalGeometry(0.34, 0.62, 0.42, 0.3);
  const shardGeo = withFacetTones(new THREE.OctahedronGeometry(0.6, 0));
  const back = new THREE.Group(), front = new THREE.Group();
  scene.add(back, front);
  const meshes = floats.map((f, i) => {
    const m = new THREE.Mesh(f.shard ? shardGeo : crystalGeo, mat);
    m.frustumCulled = false;
    m.userData.spin = new THREE.Vector3(0.2 + ((i * 0.37) % 0.4), 0.35 + ((i * 0.23) % 0.5), 0.1 + ((i * 0.51) % 0.3));
    m.rotation.set(i * 1.1, i * 2.3, i * 0.7);
    (f.front ? front : back).add(m);
    return m;
  });
  const ndSaved = new Map<THREE.Mesh, THREE.Material>();

  /**
   * Place the crystals for this frame: the title's box `b`; `rise` how far (CSS px) the block is below
   * its rest, of which the title has gone `titleLag` and each crystal its own `lag`; the clock; `tall`: the
   * phone's places (FLOAT `tall`).
   */
  /** The reveal (TITLE_REVEAL), 0 … 1, as it went in time and eased. */
  let shown = 1, eased = 1;
  function update(b: TitleBox, rise: number, titleLag: number, t: number, sway: number, tall = false) {
    const R = TITLE_REVEAL;
    floats.forEach((f, i) => {
      const m = meshes[i];
      const at = tall ? f.tall : f;
      // (each comes in when the reveal's edge reaches its place, from nothing, past its size and back, turning)
      if (!at) {
        m.visible = false;
        return;
      }
      const come = Math.min(Math.max((eased * SWEEP - along(0.5 + at.x * 0.9, 0.5 + at.y * 0.9)) / R.crystal, 0), 1);
      m.visible = come > 0;
      if (come <= 0) return;
      const s = f.size * b.h * 2.1 * pop(come); // (sized by the title's height: kept as big as before the title shrank)
      m.scale.setScalar(s / 1.4);
      const x = b.cx + at.x * b.w + Math.sin(t * 0.3 + i) * 0.006 * b.w * sway;
      // (the slow ones behind the letters fall behind the title as the block goes on up — but only so far: the
      // slowest, left to it, sank a whole screen and hung alone over the hall's ring)
      const behind = Math.min(rise * (f.lag - titleLag), LAG_DOWN * b.h);
      const y = b.cy + at.y * b.h + behind + Math.sin(t * 0.5 + i * 1.7) * 0.03 * b.h * sway;
      m.position.set(x, -y, f.front ? 200 + i : -200 - i);
      const sp = m.userData.spin as THREE.Vector3;
      const turn = (1 - come) * (1 - come) * R.turn * (i % 2 ? -1 : 1);
      m.rotation.set(i * 1.1 + t * sp.x * sway + turn, i * 2.3 + t * sp.y * (0.3 + 0.7 * sway) + turn * 0.6, i * 0.7 + t * sp.z * sway);
    });
  }
  /**
   * Step the reveal: `on` it plays in over `time`; `gone` (off the screen below) it is ready to play again;
   * `still` (reduced motion): there at once. `dpr` for the hatching's spacing.
   */
  function reveal(on: boolean, gone: boolean, dt: number, still: boolean, dpr: number) {
    if (still) shown = 1;
    else if (gone) shown = 0;
    else if (on) shown = Math.min(shown + dt / TITLE_REVEAL.time, 1);
    // (eased: quick at first, settling into place)
    const p = 1 - Math.pow(1 - shown, 2.2);
    titleMat.uniforms.uReveal.value = p;
    titleMat.uniforms.uDpr.value = dpr;
    eased = p;
  }

  /** Fit the ortho camera to a rect of the canvas (CSS px). */
  function view(r: { left: number; top: number; width: number; height: number }) {
    camera.left = r.left;
    camera.right = r.left + r.width;
    camera.top = -r.top;
    camera.bottom = -(r.top + r.height);
    camera.updateProjectionMatrix();
  }
  /** Draw one layer (`front` or behind the letters); `outline`: the outline pass. */
  function draw(renderer: THREE.WebGLRenderer, outline: boolean, isFront: boolean) {
    front.visible = isFront;
    back.visible = !isFront;
    if (outline) for (const m of meshes) {
      ndSaved.set(m, m.material as THREE.Material);
      m.material = ink.ndMaterial;
    }
    renderer.render(scene, camera);
    if (outline) for (const [m, was] of ndSaved) m.material = was;
    ndSaved.clear();
    front.visible = back.visible = true;
  }
  function dispose() {
    tex.dispose();
    titleMat.dispose();
    mat.dispose();
    crystalGeo.dispose();
    shardGeo.dispose();
  }
  return { titleScene, aspect, ready, update, reveal, view, draw, dispose };
}

export type BlockTitle = ReturnType<typeof createBlockTitle>;
