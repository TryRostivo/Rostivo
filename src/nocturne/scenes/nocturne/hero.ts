// 📖 Docs: obsidian/frontend/nocturne-scenes.md

/**
 * The hero (shared by the walk and tower scenes): grey ink body, yellow
 * engraved coat that flutters in the wind, yellow glasses. Plays one clip of
 * the hero glTF by name.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

import type { Ink, WindUniforms } from "./ink";

export const HERO_URL = "/assets/hero/nocturne_hero.glb";
/** His dark lenses' glint (the eyes' close-up): a bright stretch runs up and down each of its two stripes over `round` s,
 *  `apart` rad out of step, as far as `reach` along them; the stripes lean `lean` across after it (lens radii). */
const GLINT = { round: 3, apart: 2.2, reach: 0.55, lean: 0.03 };

export type HeroClip = "Walk" | "LookUp";

export interface HeroOptions {
  clip: HeroClip;
  light?: THREE.Vector3;
  wind?: number;
  /** False: start without glasses (see `Hero.glasses`). */
  glasses?: boolean;
}

export interface Hero {
  group: THREE.Group;
  ready: Promise<void>;
  /** The coat's wind (its amplitude may be driven per frame). */
  wind: WindUniforms;
  /** The direction his shading is lit from (world space, normalised) — a close-up may relight him. */
  light: { value: THREE.Vector3 };
  update(dt: number): void;
  /**
   * Scrubbed instead of played: the skeleton at rest, then `clip` at `time` (s, it loops), its world
   * matrices refreshed (procedural layers go on top, see `pose.ts`). The same arguments always give the
   * same pose, however often it is called in a frame (the mixer does not: see `moving`).
   */
  pose(clip: HeroClip, time: number): void;
  /**
   * Awe on his face, 0 → 1 (the model has no face rig): the jaw drops into an open "o", the brows go up
   * (the inner ends most), the lenses flare. Edits the bind-pose vertices, only when the value changes.
   */
  face(awe: number): void;
  /** Show or hide his glasses (the Core hall: the blast tears them off). */
  glasses(on: boolean): void;
  /** His lenses mirror `map` (a picture of what he looks at), or `null` for the plain yellow glass. */
  lensReflect(map: THREE.Texture | null): void;
  /** Dark lenses, nothing seen through them (the close-up of his face), or back to the plain glass. */
  lensDark(on: boolean): void;
  /** A bone (or any node) of the loaded rig by its Blender name. */
  bone(name: string): THREE.Object3D | undefined;
  /** The outline-pass material for one of the hero's meshes. */
  ndFor(mesh: THREE.Mesh, fallback: THREE.Material): THREE.Material;
}

/** The tracks of `clip` whose value changes, bound to their nodes under `root`. */
function movingTracks(clip: THREE.AnimationClip, root: THREE.Object3D) {
  const out: { node: THREE.Object3D; prop: "position" | "quaternion" | "scale"; at: THREE.Interpolant }[] = [];
  for (const track of clip.tracks) {
    const size = track.getValueSize();
    if (!track.values.some((v, i) => Math.abs(v - track.values[i % size]) > 1e-6)) continue;
    const { nodeName, propertyName } = THREE.PropertyBinding.parseTrackName(track.name);
    const node = root.getObjectByName(nodeName);
    if (!node || (propertyName !== "position" && propertyName !== "quaternion" && propertyName !== "scale")) continue;
    out.push({ node, prop: propertyName, at: track.InterpolantFactoryMethodLinear(new Float32Array(size)) });
  }
  return out;
}

export function createHero(ink: Ink, { clip, light, wind: windAmp = 0.3, glasses = true }: HeroOptions): Hero {
  const { inkMaterial, makeND, G, palette } = ink;
  const wind: WindUniforms = {
    uWind: { value: windAmp },
    uWindDir: { value: new THREE.Vector3(0.05, 0, -1).normalize() },
    uTime: G.uTime,
  };
  const heroL = { value: (light ?? new THREE.Vector3(-0.35, 0.6, 0.72)).clone().normalize() };
  const HM = (toneOff: number, extra: Parameters<Ink["inkMaterial"]>[1] = {}) =>
    inkMaterial(0, { toneOff, fogNear: 30, fogFar: 200, fogMax: 0.3, L: heroL, noEngrave: true, ...extra });
  const mats = {
    skin: HM(0.18),
    hair: HM(-0.3),
    shirt: HM(0.06),
    coat: HM(-0.12, { wind, tower: true, hatch: true }),
    coatTrim: HM(-0.2, { tower: true, hatch: true }),
    frame: HM(0.2, { tower: true }),
    metal: HM(0.3),
    pants: HM(-0.2),
    boots: HM(-0.24),
    sole: HM(-0.4),
    lace: HM(-0.05),
    eyeW: HM(0.25),
    black: inkMaterial(2, { fogMax: 0 }),
    iris: HM(0.05, { tower: true }), // the tower's yellow (it reads in a close-up of his eyes)
    lens: inkMaterial(1, { glow: palette.Y_LIGHT.clone().multiplyScalar(0.9), fogMax: 0 }),
  };
  function material(name: string): THREE.Material {
    const n = name.replace(/^HERO_/, "");
    if (n === "coat") return mats.coat;
    if (n === "body") return mats.skin;
    if (/^(hair|brows|lashes)/.test(n)) return mats.hair;
    if (n === "glasses") return mats.frame;
    if (/^iris/.test(n)) return mats.iris;
    if (/^pupil/.test(n)) return mats.black;
    if (n === "glasses_lens") return mats.lens;
    if (n === "eyes") return mats.eyeW;
    if (n === "shirt") return mats.shirt;
    if (/hardware|buckle|eyelets/.test(n)) return n.startsWith("coat") ? mats.frame : mats.metal;
    if (/^coat_/.test(n)) return mats.coatTrim;
    if (/^pants/.test(n)) return n === "pants_belt" ? mats.boots : mats.pants;
    if (/^(sole|welt)/.test(n)) return mats.sole;
    if (/^laces/.test(n)) return mats.lace;
    return mats.boots; // boot, toecap, collar, strap, tab
  }
  const ndWind = makeND(wind); // the coat's outline follows the wind too
  const group = new THREE.Group();
  let mixer: THREE.AnimationMixer | null = null;
  let rig: THREE.Object3D | null = null;
  const rest: [THREE.Object3D, THREE.Vector3, THREE.Quaternion, THREE.Vector3][] = [];
  const faceParts: { attr: THREE.BufferAttribute; base: Float32Array; delta: Float32Array }[] = [];
  let faceShown = 0;
  const lensGlow = (mats.lens.uniforms.uGlow.value as THREE.Vector3).clone();
  const lensRefl = inkMaterial(1, { glow: palette.Y_LIGHT.clone().multiplyScalar(0.9), fogMax: 0, lens: true });
  // the dark glass, drawn as a comic draws it: black, a little lighter towards its lower edge; across it two
  // slanting glints in paper white, the wide one split by an ink stroke (like the Core's white seams), a
  // bright stretch running up and down them, and a crescent of light along its lower rim (model space: both lenses lie in the XY plane, their centres at ±LENS_X). (The seven
  // crystals mirrored in it, small and coloured, were rejected: blurred dots, not a drawing.)
  const lensGlass = new THREE.ShaderMaterial({
    uniforms: {
      uMid: { value: new THREE.Vector2(0.034, 1.788) },
      uR: { value: 0.02 },
      uTime: ink.G.uTime,
    },
    vertexShader: `#include <common>
      #include <skinning_pars_vertex>
      varying vec3 vOP;
      void main(){
        #include <skinbase_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        vOP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0); }`,
    fragmentShader: /* glsl */ `uniform vec2 uMid; uniform float uR; uniform float uTime; varying vec3 vOP;
      float band(float s, float a, float b, float w) { return smoothstep(a - w, a + w, s) * (1.0 - smoothstep(b - w, b + w, s)); }
      void main(){
        vec2 q = vec2(abs(vOP.x) - uMid.x, vOP.y - uMid.y) / uR;
        vec2 l = vec2((vOP.x - sign(vOP.x) * uMid.x) / uR, q.y); // (not mirrored: the same light in both)
        float s = l.x * 0.82 + q.y * 0.57;
        float w = fwidth(s);
        vec3 glass = mix(vec3(0.012), vec3(0.055, 0.052, 0.046), 1.0 - smoothstep(-1.0, 0.3, q.y));
        // the glint: two stripes (a wide one split by an ink stroke), tapering off at their ends. A bright
        // stretch runs up and down each, the two out of step (a 3 s round), and the stripes lean a little
        // after it — the outer never closer to the inner than they sit at rest (both lenses alike)
        float along = l.x * -0.57 + q.y * 0.82;
        float taper = 1.0 - smoothstep(0.62, 0.9, abs(along + 0.05));
        float ph = 6.2832 * uTime / ${GLINT.round.toFixed(1)};
        float offI = ${GLINT.lean.toFixed(2)} * sin(ph), offO = max(${GLINT.lean.toFixed(2)} * sin(ph + ${GLINT.apart.toFixed(1)}), offI);
        float si = band(s - offI, 0.24, 0.355, w) * taper, so = band(s - offO, 0.385, 0.5, w) * taper;
        float gi = exp(-pow((along - ${GLINT.reach.toFixed(2)} * sin(ph)) / 0.3, 2.0));
        float go = exp(-pow((along - ${GLINT.reach.toFixed(2)} * sin(ph + ${GLINT.apart.toFixed(1)})) / 0.3, 2.0));
        float glint = max(si * mix(0.45, 1.0, gi), so * mix(0.45, 1.0, go));
        float spot = si > so ? gi : go;
        // a crescent of light along the lower right rim
        float r = length(l);
        float ang = atan(l.y, l.x);
        float rim = band(r, 0.7, 0.8, fwidth(r)) * band(ang, -1.25, -0.1, 0.12) * smoothstep(0.0, 0.5, -0.1 - ang) * smoothstep(0.0, 0.4, ang + 1.25);
        glint = max(glint, rim);
        vec3 lit = mix(vec3(0.93, 0.91, 0.86), vec3(1.0), spot);
        gl_FragColor = vec4(mix(glass, lit, glint), 1.0);
      }`,
    side: THREE.DoubleSide, // (one lens is the other's mirror: its faces wind the other way)
  });
  const ndGlass = ink.ndMaterial.clone(); // (and so in the outline pass: no line of his eyes through it)
  ndGlass.side = THREE.DoubleSide;
  const ss = THREE.MathUtils.smoothstep;
  const eyeL = new THREE.Vector2(), eyeR = new THREE.Vector2(); // the irises' centres (model space)
  const glassMeshes: THREE.Mesh[] = [];
  let glassesOn = glasses;
  /** Bind-pose offsets of the expression (model space, metres). */
  function faceDelta(name: string, x: number, y: number, z: number): [number, number, number] | null {
    if (name === "HERO_brows") return [0, 0.011 + 0.008 * (1 - Math.min(Math.abs(x) / 0.05, 1)), 0.002];
    // (the irises keep their size: shrunk inside wide-open lids they stared, ringed in white)
    if ((name === "HERO_body" || name === "HERO_lashes") && z > 0.115 && y > 1.765 && y < 1.806) {
      // shock: the eyes wide open, white all round the irises — the upper lid's edge (1 mm over the iris's
      // centre at rest) goes up past the iris's top, the skin above folding into the crease; the lower
      // lid's edge (4.5 mm under) drops. The corners stay.
      const c = x < 0 ? eyeL : eyeR;
      const dx = Math.abs(x - c.x), dy = y - c.y;
      const wx = Math.max(1 - (dx / 0.017) ** 2, 0);
      if (wx <= 0) return null;
      // (the lashes ride on the lids: left behind, they drew a second lid line across the irises)
      // (open, not bulging: the upper lid still just covers the iris's top, a little white shows below)
      if (dy > 0 && dy < 0.017) return [0, 0.0034 * wx * (1 - ss(dy, 0.005, 0.016)), -0.0002 * wx];
      if (dy <= 0 && dy > -0.018) return [0, -0.0015 * wx * (1 - ss(-dy, 0.006, 0.016)), 0];
      return null;
    }
    if (name === "HERO_body" && Math.abs(x) < 0.05 && y > 1.63 && y < 1.713 && z > 0.06) {
      // the lower lip and the chin drop (the mouth line is at y 1.712), the upper lip stays
      const w = (1 - ss(Math.abs(x), 0.02, 0.05)) * (1 - ss(y, 1.704, 1.713)) * ss(z, 0.06, 0.12);
      return [0, -0.016 * w, -0.004 * w];
    }
    return null;
  }
  /**
   * Each clip's tracks that move, for `pose`. Not through the mixer: it writes a bone only when its value
   * changed since its last update, so posed twice at one time (two scenes on screen) the second pose kept
   * the rest transforms — his arms flung out in the bind pose. (The still tracks — curled fingers — stay
   * out: his hands are open in these scenes.)
   */
  const moving = new Map<HeroClip, { duration: number; tracks: { node: THREE.Object3D; prop: "position" | "quaternion" | "scale"; at: THREE.Interpolant }[] }>();
  const ready = new GLTFLoader().loadAsync(HERO_URL).then((gltf) => {
    gltf.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.frustumCulled = false;
      o.material = material(o.name);
      if (o.name === "HERO_coat") {
        const c = o.geometry.getAttribute("color");
        if (c) o.geometry.setAttribute("wind", c);
      }
      if (/^HERO_glasses/.test(o.name)) {
        glassMeshes.push(o);
        o.visible = glassesOn;
      }
      if (/^HERO_iris/.test(o.name)) {
        // the eye centres, for the shrinking pupils
        const pos = o.geometry.getAttribute("position");
        let nl = 0, nr = 0;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i), y = pos.getY(i);
          if (x < 0) { eyeL.x += x; eyeL.y += y; nl++; } else { eyeR.x += x; eyeR.y += y; nr++; }
        }
        eyeL.divideScalar(Math.max(nl, 1));
        eyeR.divideScalar(Math.max(nr, 1));
      }
    });
    gltf.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      if (o.name === "HERO_brows" || o.name === "HERO_body" || o.name === "HERO_lashes" || /^HERO_(iris|pupil)/.test(o.name)) {
        const attr = o.geometry.getAttribute("position");
        if (attr instanceof THREE.BufferAttribute) {
          const base = Float32Array.from(attr.array as ArrayLike<number>);
          const delta = new Float32Array(base.length);
          let any = false;
          for (let i = 0; i < attr.count; i++) {
            const d = faceDelta(o.name, base[i * 3], base[i * 3 + 1], base[i * 3 + 2]);
            if (!d) continue;
            delta.set(d, i * 3);
            any = true;
          }
          if (any) faceParts.push({ attr, base, delta });
        }
      }
    });
    group.add(gltf.scene);
    rig = gltf.scene;
    // every node's rest transform: `pose` starts from it, so the procedural layers of one pose (an arm
    // raised to the crystal, legs bent in flight) never carry over to the next (a clip leaves the bones it
    // does not animate as they were — he turned up broken in other scenes)
    gltf.scene.traverse((o) => rest.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]));
    mixer = new THREE.AnimationMixer(gltf.scene);
    for (const name of ["Walk", "LookUp"] as const) {
      const c = THREE.AnimationClip.findByName(gltf.animations, name);
      if (c) moving.set(name, { duration: c.duration, tracks: movingTracks(c, gltf.scene) });
    }
    const played = THREE.AnimationClip.findByName(gltf.animations, clip) ?? gltf.animations[0];
    if (played) mixer.clipAction(played).play();
  });
  return {
    group,
    ready,
    wind,
    light: heroL,
    update(dt) {
      mixer?.update(dt);
    },
    pose(name, time) {
      const c = moving.get(name);
      if (!rig || !c) return;
      for (const [o, p, q, sc] of rest) {
        o.position.copy(p);
        o.quaternion.copy(q);
        o.scale.copy(sc);
      }
      const at = ((time % c.duration) + c.duration) % c.duration;
      for (const { node, prop, at: track } of c.tracks) node[prop].fromArray(track.evaluate(at) as Float32Array);
      rig.updateMatrixWorld(true);
    },
    face(awe) {
      const e = Math.min(Math.max(awe, 0), 1);
      if (Math.abs(e - faceShown) < 0.004 || !faceParts.length) return;
      faceShown = e;
      for (const { attr, base, delta } of faceParts) {
        const a = attr.array as Float32Array;
        for (let i = 0; i < a.length; i++) a[i] = base[i] + delta[i] * e;
        attr.needsUpdate = true;
      }
      (mats.lens.uniforms.uGlow.value as THREE.Vector3).copy(lensGlow).multiplyScalar(1 + 0.45 * e);
    },
    lensReflect(map) {
      lensRefl.uniforms.uMap.value = map;
      for (const m of glassMeshes) if (m.name === "HERO_glasses_lens") m.material = map ? lensRefl : mats.lens;
    },
    lensDark(on) {
      for (const m of glassMeshes) if (m.name === "HERO_glasses_lens") m.material = on ? lensGlass : mats.lens;
    },
    glasses(on) {
      if (on === glassesOn) return;
      glassesOn = on;
      for (const m of glassMeshes) m.visible = on;
    },
    bone(name) {
      // GLTFLoader sanitises node names ("upperarm01.R" → "upperarm01R")
      return rig?.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(name));
    },
    ndFor(mesh, fallback) {
      return mesh.name === "HERO_coat" ? ndWind : mesh.name === "HERO_glasses_lens" ? ndGlass : fallback;
    },
  };
}

/** Swap every mesh of a scene to its outline-pass material (`on`) and back. */
export function makeNDSwap(scene: THREE.Scene, ndMaterial: THREE.Material, hero: Hero) {
  const saved: [THREE.Mesh, THREE.Material | THREE.Material[]][] = [];
  return function outlinePass(on: boolean): void {
    if (on) {
      saved.length = 0;
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          saved.push([o, o.material]);
          o.material = hero.ndFor(o, ndMaterial);
        }
      });
    } else {
      for (const [o, m] of saved) o.material = m;
    }
  };
}
