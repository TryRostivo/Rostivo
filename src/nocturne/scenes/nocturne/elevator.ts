// 📖 Docs: obsidian/frontend/nocturne-scenes.md

/**
 * Fourth scene: inside the tower's lift, the hero's arm reaches for the call panel. The fingertip follows
 * the cursor across the panel; a click (tap) presses the button under it; holding 核 down fills a yellow
 * ring round it and, once full, sends the lift (`onCoreHeld`). The Core button (核) is the
 * only yellow thing on the panel; pressing it lights its ring. The yellow coat sleeve lags and wobbles
 * behind the arm (it trails the arm's velocity on a well-damped spring, applied in the vertex shader).
 *
 * Coordinates (three, y up): the lift wall's front is z = 0, the cabin is at z > 0.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

import { damp } from "@/lib/scene/per-frame";

import { grey, roleOf, v3, type Ink, type InkOptions, type SwayUniforms } from "./ink";
import { createFittings } from "./lift-fittings";
import type { SceneFonts } from "./textures";

export const ELEVATOR_URL = "/assets/elevator/nocturne_elevator.glb";

const CAP_FRONT = 0.0179; // front of an unpressed cap (z)
const PRESS_DEPTH = 0.0025; // how far a cap goes in
const HOVER = 0.035; // fingertip distance in front of the caps while moving
const REACH = { x0: -0.13, x1: 0.13, y0: 0.9, y1: 1.55 }; // where the fingertip may go
/**
 * The hand is never quite still (as in the reference): while it hovers it drifts on two slow, unequal
 * waves per axis (m) — a living hand, not a cursor. Off while pressing; off under reduced motion.
 */
const IDLE = { x: 0.016, y: 0.012, z: 0.008 };
/** How fast the fingertip follows the pointer (1/s): soft, so it trails a little, like the reference's. */
const FOLLOW = 6;
const NOMIST = { col: v3(0, 0, 0), y0: -2, y1: -1, near: 1e6, far: 2e6 };
const CAM_PULL = 0.72; // the camera sits at this fraction of the Blender camera's distance to 核, aimed at it
/** The view's height at most (deg): on a tall screen (a phone) less — at 78 the panel was small there and the
 *  yellow button too small a target for a thumb; 58 brings it some 1.4× closer. */
const MAX_VFOV = { wide: 78, tall: 58 };
// sleeve cloth: the fabric trails the arm's velocity (DRAG s → metres of lag per m/s) and settles on an
// under-damped spring (ZETA 0.5: a swing or two, then still — cloth, neither jelly nor stiff); MAX caps it (m)
const CLOTH = { K: 55, ZETA: 0.5, DRAG: 0.13, MAX: 0.06 };

interface Button {
  key: string;
  cap: THREE.Object3D;
  rest: number; // cap z at rest
  radius: number;
  push: number; // 0..1 how far it is pressed in
}

export interface ElevatorEvents {
  /** The Core button was pressed (the "right" button). */
  onCore?: () => void;
  /** The Core button was held down long enough: the lift goes (`nocturne.ts` plays the doors). */
  onCoreHeld?: () => void;
}

/** How long 核 must be held down before the lift goes (s). */
export const CORE_HOLD = 0.8;

export function createElevatorScene(ink: Ink, fonts: SceneFonts, events: ElevatorEvents = {}) {
  const { inkMaterial, makeND, ndMaterial, palette } = ink;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 20);

  /* ---------------- materials: greys; the Core cap, its ring and the sleeve are yellow ---------------- */
  const L = { value: new THREE.Vector3(-0.35, 0.8, 0.55).normalize() };
  const R: InkOptions = { L, mist: NOMIST, fogNear: 2.5, fogFar: 6, fogMax: 0.5, fogCol: v3(0.02, 0.02, 0.022) };
  const sway: SwayUniforms = {
    uSway: { value: new THREE.Vector3() },
    uSwayAxis: { value: new THREE.Vector3(0, 1, 0) },
    uSwayElbow: { value: new THREE.Vector3() },
    uSwayT: { value: 0 },
  };
  const glowOff = palette.Y_DARK.clone().multiplyScalar(1.6);
  const M = {
    wall: inkMaterial(0, { ...R, toneOff: -0.22 }),
    door: inkMaterial(0, { ...R, toneOff: -0.3 }),
    metal: inkMaterial(0, { ...R, toneOff: -0.05 }),
    plate: inkMaterial(0, { ...R, toneOff: 0.12 }),
    bezel: inkMaterial(0, { ...R, toneOff: -0.12, noEngrave: true }),
    cap: inkMaterial(0, { ...R, toneOff: 0.42, noEngrave: true }),
    core: inkMaterial(0, { ...R, tower: true, toneOff: 0.45, noEngrave: true }),
    trim: inkMaterial(0, { ...R, toneOff: 0.0, noEngrave: true }),
    ink: inkMaterial(2, R),
    digits: inkMaterial(1, { ...R, glow: grey(0.72) }),
    ring: inkMaterial(1, { ...R, glow: glowOff.clone() }),
    // (no live strokes on him: on skin they read as scars, his coat has its own)
    skin: inkMaterial(0, { ...R, toneOff: 0.38, noEngrave: true }),
    shirt: inkMaterial(0, { ...R, toneOff: 0.3, noEngrave: true }),
    coat: inkMaterial(0, { ...R, toneOff: 0.06, tower: true, hatch: true, sway, noEngrave: true }),
    coatTrim: inkMaterial(0, { ...R, toneOff: -0.04, tower: true, hatch: true, sway, noEngrave: true }),
  };
  const ndSway = makeND(null, sway);
  // a soft yellow glow over the Core button: it calls for the click, flares when pressed
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      uniforms: { uCol: { value: palette.Y_LIGHT.clone() }, uK: { value: 0.5 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uCol; uniform float uK; varying vec2 vUv;
        void main() {
          float r = length(vUv - 0.5) * 2.0;
          float a = pow(max(1.0 - r, 0.0), 2.4) + 0.35 * pow(max(1.0 - r, 0.0), 8.0);
          gl_FragColor = vec4(uCol * a * uK, 1.0);
        }`,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
    }),
  );
  halo.frustumCulled = false;
  scene.add(halo);
  // the hold: a yellow arc fills round the Core button while it is held down (colour pass only)
  const arc = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      uniforms: { uCol: { value: palette.Y_LIGHT.clone() }, uP: { value: 0 }, uK: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uCol; uniform float uP; uniform float uK; varying vec2 vUv;
        void main() {
          vec2 q = vUv - 0.5;
          float r = length(q) * 2.0;
          float aa = fwidth(r) * 1.2;
          float band = smoothstep(0.78 - aa, 0.78 + aa, r) * (1.0 - smoothstep(0.92 - aa, 0.92 + aa, r));
          float a = fract(atan(q.x, q.y) / 6.2831853 + 1.0);          // from the top, clockwise
          float fill = 1.0 - smoothstep(uP - 0.004, uP + 0.004, a);
          float track = band * 0.18;                                     // the faint empty track
          float glow = exp(-abs(r - 0.85) * 18.0) * 0.5;
          gl_FragColor = vec4(uCol * (band * fill * 1.5 + track + glow * fill) * uK, 1.0);
        }`,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
    }),
  );
  arc.frustumCulled = false;
  arc.visible = false;
  scene.add(arc);
  function materialFor(o: THREE.Mesh): THREE.Material {
    const role = roleOf(o);
    switch (role) {
      case "elev_wall": return M.wall;
      case "elev_door": return M.door;
      case "elev_rail": case "elev_trim": case "elev_jamb": return M.metal;
      case "elev_panel": return o.name === "EL_panel_plate" ? M.plate : M.bezel;
      case "elev_bezel": return M.bezel;
      case "elev_button": return M.cap;
      case "elev_button_core": return M.core;
      case "elev_label": case "elev_screen": return M.ink;
      case "elev_glow": return o.name === "EL_button_core_glow" ? M.ring : M.digits;
      case "skin": return M.skin;
      case "shirt": return M.shirt;
      case "coat": return M.coat;
      case "coat_trim": return M.coatTrim;
      default: return M.metal;
    }
  }

  /* ---------------- load ---------------- */
  const buttons: Button[] = [];
  const restTip = new THREE.Vector3();
  let root: THREE.Object3D | null = null;
  let tip: THREE.Object3D | null = null;
  const rootRest = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() }; // world
  const pivot = new THREE.Vector3(); // far (off-screen) end of the sleeve: the arm swings around it
  let sleeve: THREE.Mesh | null = null;
  let boneUp: THREE.Object3D | null = null, boneLow: THREE.Object3D | null = null; // shoulder, elbow
  const camBase = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
  const camHome = new THREE.Vector3(); // where the camera sits once framed (parallax drifts from it)
  let hfov = 1.24; // radians, replaced from the glTF camera
  let aspect0 = 1.72;
  const outlineMats = new Map<THREE.Mesh, THREE.Material>();
  /** The letters on the caps and the plate: no ink line round them (it ran over the thin strokes, the numbers came out torn). */
  const letters: THREE.Object3D[] = [];
  const pad = new THREE.Group(); // a copy of the buttons' panel, for the ride's cabin
  const cloth: [THREE.Mesh, number][] = [];

  const ready = Promise.all([new GLTFLoader().loadAsync(ELEVATOR_URL), ink.textures.ready()]).then(([gltf]) => {
    const sceneRoot = gltf.scene;
    sceneRoot.updateMatrixWorld(true);
    for (const o of sceneRoot.children) if (/^EL_(panel|btn|lbl|button|display|braille)/.test(o.name)) pad.add(o.clone());
    sceneRoot.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.frustumCulled = false;
      const role = roleOf(o);
      if (role === "coat" || role === "coat_trim") cloth.push([o, role === "coat_trim" ? 0.12 : 1]);
      if (role === "coat") sleeve = o;
      o.material = materialFor(o);
      outlineMats.set(o, role === "coat" || role === "coat_trim" ? ndSway : ndMaterial);
      if (role === "elev_label" || role === "elev_glow" || o.name === "EL_braille") letters.push(o);
      const key: unknown = o.userData.button;
      if (typeof key === "string") {
        o.geometry.computeBoundingSphere();
        buttons.push({ key, cap: o, rest: o.position.z, radius: o.geometry.boundingSphere?.radius ?? 0.015, push: 0 });
      }
    });
    scene.add(sceneRoot);
    furnish();
    root = sceneRoot.getObjectByName("arm_root") ?? null;
    tip = sceneRoot.getObjectByName("EL_arm_tip") ?? null;
    if (!root || !tip) throw new Error("arm_root / EL_arm_tip missing from the elevator glTF");
    root.getWorldPosition(rootRest.pos);
    root.getWorldQuaternion(rootRest.quat);
    tip.getWorldPosition(restTip);
    // sleeve axis (elbow → shoulder), for the ripple and to find the sleeve's far end
    const sh = sceneRoot.getObjectByName("upperarm01R") ?? sceneRoot.getObjectByName("upperarm01.R");
    const el = sceneRoot.getObjectByName("lowerarm01R") ?? sceneRoot.getObjectByName("lowerarm01.R");
    if (!sh || !el) throw new Error("arm bones missing from the elevator glTF");
    boneUp = sh; boneLow = el;
    const elbow = el.getWorldPosition(new THREE.Vector3());
    const axis = sh.getWorldPosition(new THREE.Vector3()).sub(elbow).normalize();
    sway.uSwayAxis.value.copy(axis);
    // the pivot: the sleeve's top end, on the arm's axis (bind positions are world positions here)
    let far = 0.4;
    if (sleeve) {
      const pa = sleeve.geometry.getAttribute("position");
      const q = new THREE.Vector3();
      for (let i = 0; i < pa.count; i++) far = Math.max(far, q.fromBufferAttribute(pa, i).sub(elbow).dot(axis));
    }
    pivot.copy(elbow).addScaledVector(axis, far);
    for (const [m, k] of cloth) addSwayWeights(m, k, elbow, axis);
    // camera
    const cam = sceneRoot.getObjectByProperty("type", "PerspectiveCamera");
    if (cam instanceof THREE.PerspectiveCamera) {
      cam.updateMatrixWorld(true);
      cam.getWorldPosition(camBase.pos);
      cam.getWorldQuaternion(camBase.quat);
      aspect0 = cam.aspect || aspect0;
      hfov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) * aspect0);
    }
    // the Core button in the middle of the frame, the camera a little closer than in Blender
    const coreBtn = buttons.find((b) => b.key === "core");
    if (coreBtn) {
      const c = coreBtn.cap.getWorldPosition(new THREE.Vector3());
      camera.position.copy(camBase.pos).sub(c).multiplyScalar(CAM_PULL).add(c);
      camera.up.set(0, 1, 0);
      camera.lookAt(c);
      halo.position.set(c.x, c.y, CAP_FRONT + 0.004);
      halo.scale.setScalar(0.12);
      arc.position.set(c.x, c.y, CAP_FRONT + 0.005);
      arc.scale.setScalar(coreBtn.radius * 4.4);
    } else {
      camera.position.copy(camBase.pos);
      camera.quaternion.copy(camBase.quat);
    }
    // start hovering just in front of the Core button
    goal.set(restTip.x, restTip.y, CAP_FRONT + HOVER);
    cur.copy(goal);
  });

  /** The wall round the buttons, furnished as in the ride's cabin (`buttonWall` in lift-fittings.ts): it is one lift. */
  function furnish() {
    const wall = createFittings(ink, { ...R, fogMax: 0.2 }, fonts).buttonWall(M.trim);
    wall.traverse((o) => {
      if (o instanceof THREE.Mesh) outlineMats.set(o, ndMaterial);
    });
    scene.add(wall);
  }

  /**
   * Sway weight per vertex. Cloth doesn't move as a block: the tube stays on the arm, the slack does —
   * the underside of the sleeve (where the fabric hangs) trails most, the top barely moves, and the
   * looseness grows away from the elbow cuff. So the folds change shape instead of the sleeve wobbling.
   */
  function addSwayWeights(mesh: THREE.Mesh, scale: number, elbow: THREE.Vector3, axis: THREE.Vector3) {
    const pos = mesh.geometry.getAttribute("position");
    const w = new Float32Array(pos.count);
    const p = new THREE.Vector3(), radial = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).sub(elbow);
      const along = p.dot(axis);
      radial.copy(p).addScaledVector(axis, -along);
      const r = radial.length() || 1;
      const hang = THREE.MathUtils.smoothstep(-radial.y / r, -0.3, 0.9);       // 0 on top .. 1 underneath
      const slack = THREE.MathUtils.smoothstep(along, 0.02, 0.22);             // tight at the cuff
      w[i] = (0.15 + 0.85 * hang) * (0.2 + 0.8 * slack) * scale;
    }
    mesh.geometry.setAttribute("sway", new THREE.BufferAttribute(w, 1));
  }

  /* ---------------- interaction ---------------- */
  const goal = new THREE.Vector3(); // where the fingertip wants to be
  const cur = new THREE.Vector3(); // where it is (eased)
  const ray = new THREE.Raycaster();
  const hoverPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -(CAP_FRONT + HOVER));
  const hit = new THREE.Vector3();
  let press = -1; // press phase (s), -1 = idle
  let pressed: Button | null = null;
  let queued = false; // a press asked for while the hand was still travelling
  let coreLit = 0;
  let coreOn = false;
  let holding = false; // the pointer is down
  let autoHold = false; // keyboard: the press counts as held
  let holdT = 0; // how long 核 has been held down (s)
  let held = false; // fired for this hold
  let idleK = 1; // the hovering drift, faded out while a press runs

  /** Pointer in normalised device coordinates of the section (-1..1, y up). */
  function pointer(nx: number, ny: number) {
    if (press >= 0) return;
    ray.setFromCamera(new THREE.Vector2(nx, ny), camera);
    if (!ray.ray.intersectPlane(hoverPlane, hit)) return;
    goal.set(
      THREE.MathUtils.clamp(hit.x, REACH.x0, REACH.x1),
      THREE.MathUtils.clamp(hit.y, REACH.y0, REACH.y1),
      CAP_FRONT + HOVER,
    );
  }
  /** Press whatever is under the fingertip (after it arrives). */
  function click(nx?: number, ny?: number) {
    if (nx !== undefined && ny !== undefined) pointer(nx, ny);
    queued = true;
  }
  /** Pointer down: press, and keep pressing while it stays down (holding 核 sends the lift). `tap` (a finger,
   *  on a phone or a tablet): a press is enough, as from the keyboard — the button holds itself. */
  function down(nx: number, ny: number, tap = false) {
    holding = true;
    if (tap) autoHold = true;
    if (held) holdT = 0; // a new hold after the lift went starts from empty
    held = false;
    click(nx, ny);
  }
  /** Pointer up / cancelled: let go. */
  function up() {
    holding = false;
  }
  /** Move to the Core button and press it (keyboard / assistive path). */
  function pressCore() {
    const b = buttons.find((x) => x.key === "core");
    if (!b) return;
    const w = b.cap.getWorldPosition(new THREE.Vector3());
    goal.set(w.x, w.y, CAP_FRONT + HOVER);
    queued = true;
    autoHold = true; // there is no holding a key down for this: the press is enough
    if (held) holdT = 0;
    held = false;
  }
  function buttonUnder(p: THREE.Vector3): Button | null {
    let best: Button | null = null, bd = Infinity;
    const w = new THREE.Vector3();
    for (const b of buttons) {
      b.cap.getWorldPosition(w);
      const d = Math.hypot(p.x - w.x, p.y - w.y);
      if (d < b.radius + 0.004 && d < bd) { best = b; bd = d; }
    }
    return best;
  }

  /* ---------------- per frame ---------------- */
  const prevRoot = new THREE.Vector3(), vel = new THREE.Vector3(), velS = new THREE.Vector3();
  const sx = new THREE.Vector3(), sv = new THREE.Vector3(), target = new THREE.Vector3(), tmp = new THREE.Vector3();
  const dRest = new THREE.Vector3(), dGoal = new THREE.Vector3(), wp = new THREE.Vector3();
  const qSwing = new THREE.Quaternion(), wq = new THREE.Quaternion(), pq = new THREE.Quaternion();
  let first = true;

  function resize(aspect: number) {
    camera.aspect = aspect;
    const vfov0 = 2 * Math.atan(Math.tan(hfov / 2) / aspect0);
    // wider than authored: keep the vertical view; narrower: keep the panel's width, up to a sane limit
    const vfov = aspect >= aspect0 ? vfov0 : Math.min(2 * Math.atan(Math.tan(hfov / 2) / aspect), THREE.MathUtils.degToRad(aspect < 1 ? MAX_VFOV.tall : MAX_VFOV.wide));
    camera.fov = THREE.MathUtils.radToDeg(vfov);
    camera.updateProjectionMatrix();
  }

  /** `scroll` −1 … 1: where the shot's panel is on its way across the screen (parallax: a small drift). */
  function update(dt: number, t: number, swayOn: boolean, scroll = 0) {
    if (!root || !tip) return;
    if (camHome.lengthSq() === 0) camHome.copy(camera.position);
    camera.position.set(camHome.x, camHome.y + scroll * 0.035, camHome.z);
    camera.updateMatrixWorld();
    // the hovering drift (faded out while a press runs or waits)
    idleK = damp(idleK, press < 0 && !queued && swayOn ? 1 : 0, 3, dt);
    const ix = (Math.sin(t * 0.83) * 0.6 + Math.sin(t * 1.71 + 1.3) * 0.4) * IDLE.x * idleK;
    const iy = (Math.sin(t * 0.67 + 0.4) * 0.6 + Math.sin(t * 1.29 + 2.1) * 0.4) * IDLE.y * idleK;
    const iz = Math.sin(t * 0.52 + 0.9) * IDLE.z * idleK;
    // press: down to the cap, push it in, hold, come back — as soon as the fingertip is where it is
    // heading (the drifting target: measured against the bare goal, a drifting hand rarely arrived, and
    // presses came late or not at all)
    let z = CAP_FRONT + HOVER;
    if (press < 0 && queued && Math.hypot(cur.x - goal.x - ix, cur.y - goal.y - iy) < 0.006) {
      queued = false; press = 0; pressed = buttonUnder(goal);
    }
    if (press >= 0) {
      press += dt;
      const surf = pressed ? CAP_FRONT : 0.0085;          // a cap, or the bare plate
      const depth = pressed ? PRESS_DEPTH : 0.0;
      const a = 0.12, hold = 0.1, b = 0.18;
      let k: number;
      // a press on 核 stays down while it is held (and, from the keyboard, until the lift goes)
      const keep = pressed?.key === "core" && (holding || autoHold) && !held;
      if (keep && press > a + hold * 0.5) press = a + hold * 0.5;
      if (press < a) k = THREE.MathUtils.smootherstep(press, 0, a);
      else if (press < a + hold) k = 1;
      else k = 1 - THREE.MathUtils.smootherstep(press, a + hold, a + hold + b);
      z = THREE.MathUtils.lerp(CAP_FRONT + HOVER, surf - depth, k);
      if (pressed) {
        pressed.push = THREE.MathUtils.clamp((surf - z) / PRESS_DEPTH, 0, 1);
        if (pressed.key === "core" && pressed.push > 0.9 && !coreOn) { coreOn = true; events.onCore?.(); }
        if (keep && pressed.push > 0.9) {
          holdT += dt * (autoHold ? 1.6 : 1);
          if (holdT >= CORE_HOLD) {
            held = true;
            autoHold = false;
            events.onCoreHeld?.();
          }
        }
      }
      if (press > a + hold + b) { press = -1; if (pressed) pressed.push = 0; pressed = null; }
    }
    // the hold ring empties quickly when let go (and stays full once it has sent the lift)
    const pressingCore = pressed?.key === "core" && (holding || autoHold) && press >= 0;
    if (!pressingCore && !held) holdT = Math.max(0, holdT - dt * 3);
    const hp = held ? 1 : THREE.MathUtils.clamp(holdT / CORE_HOLD, 0, 1);
    const arcK = held ? 1 : Math.min(1, holdT * 6);
    (arc.material as THREE.ShaderMaterial).uniforms.uP.value = hp;
    (arc.material as THREE.ShaderMaterial).uniforms.uK.value = arcK;
    arc.visible = arcK > 0.001;
    for (const b of buttons) b.cap.position.z = b.rest - b.push * PRESS_DEPTH;
    // ease the fingertip towards the goal (a press keeps x/y where it is), drifting while it hovers
    cur.x = damp(cur.x, goal.x + ix, FOLLOW, dt);
    cur.y = damp(cur.y, goal.y + iy, FOLLOW, dt);
    cur.z = press >= 0 ? z : damp(cur.z, z + iz, 12, dt);
    // swing the arm around the off-screen end of its sleeve so the fingertip points at `cur`, then slide
    // it along its own axis for the reach (the far end only moves along the arm, staying off screen)
    dRest.copy(restTip).sub(pivot); dGoal.copy(cur).sub(pivot);
    const reach = dGoal.length() - dRest.length();
    qSwing.setFromUnitVectors(dRest.normalize(), dGoal.normalize());
    wq.copy(qSwing).multiply(rootRest.quat);
    wp.copy(rootRest.pos).sub(pivot).applyQuaternion(qSwing).add(pivot).addScaledVector(dGoal, reach);
    if (root.parent) {
      root.parent.updateWorldMatrix(true, false);
      root.parent.getWorldQuaternion(pq);
      root.quaternion.copy(pq.invert().multiply(wq));
      root.position.copy(root.parent.worldToLocal(wp));
    } else { root.quaternion.copy(wq); root.position.copy(wp); }
    root.updateMatrixWorld(true);
    // Core: its ring and halo breathe softly from the start (the button to press), and blaze once pressed
    coreLit = damp(coreLit, coreOn ? 1 : 0, 6, dt);
    const breathe = 0.5 + 0.5 * Math.sin(t * 2.2);
    const ringK = THREE.MathUtils.lerp(0.55 + 0.3 * breathe, 0.9 + 0.1 * breathe, coreLit);
    (M.ring.uniforms.uGlow.value as THREE.Vector3).copy(glowOff).lerp(palette.Y_LIGHT, ringK);
    const flash = pressed?.key === "core" ? pressed.push : 0;
    (halo.material as THREE.ShaderMaterial).uniforms.uK.value = THREE.MathUtils.lerp(0.32 + 0.18 * breathe, 0.62 + 0.18 * breathe, coreLit) + 0.6 * flash + 0.9 * hp;
    // sleeve: the cloth trails the arm's (smoothed) velocity and settles without bouncing
    root.getWorldPosition(tmp);
    if (first || dt <= 0) { prevRoot.copy(tmp); vel.set(0, 0, 0); velS.set(0, 0, 0); first = false; }
    else {
      vel.copy(tmp).sub(prevRoot).divideScalar(dt);
      prevRoot.copy(tmp);
      velS.x = damp(velS.x, vel.x, 14, dt); velS.y = damp(velS.y, vel.y, 14, dt); velS.z = damp(velS.z, vel.z, 14, dt);
    }
    const { K } = CLOTH;
    const C = 2 * CLOTH.ZETA * Math.sqrt(K);
    // where the cloth wants to be: trailing the arm's motion (nothing when the arm rests)
    target.copy(velS).multiplyScalar(swayOn ? -CLOTH.DRAG : 0).clampLength(0, CLOTH.MAX);
    const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      // x'' = K (target - x) - C x'
      tmp.copy(target).sub(sx).multiplyScalar(K * h);
      sv.add(tmp).addScaledVector(sv, -C * h);
      sx.addScaledVector(sv, h);
    }
    sx.clampLength(0, CLOTH.MAX);
    sway.uSway.value.copy(sx);
    // where the arm is now, so the shader keeps the cloth outside it
    if (boneUp && boneLow) {
      boneLow.getWorldPosition(sway.uSwayElbow.value);
      boneUp.getWorldPosition(sway.uSwayAxis.value).sub(sway.uSwayElbow.value).normalize();
    }
    sway.uSwayT.value = t;
  }

  function draw(renderer: THREE.WebGLRenderer, outline: boolean) {
    halo.visible = !outline;
    const arcOn = arc.visible;
    if (outline) arc.visible = false;
    if (outline) for (const [m, nd] of outlineMats) { m.userData.mat = m.material; m.material = nd; }
    for (const o of letters) o.visible = !outline;
    renderer.render(scene, camera);
    if (outline) for (const m of outlineMats.keys()) m.material = m.userData.mat as THREE.Material;
    halo.visible = true;
    arc.visible = arcOn;
  }

  /** The fingertip on screen, in the section's normalised device coordinates (the hold badge follows it). */
  const _tipW = new THREE.Vector3();
  function tipNdc(out: THREE.Vector2) {
    if (!tip) return false;
    tip.getWorldPosition(_tipW).project(camera);
    out.set(_tipW.x, _tipW.y);
    return true;
  }

  /** Draw only part of a taller picture: `y` / `h` px of a `fw` × `fh` frame (`y` may be negative — the
   *  picture runs on above the section). Cleared after the draw (the pointer and the badge use the
   *  section's own frame). */
  function view(fw: number, fh: number, y: number, h: number) {
    camera.setViewOffset(fw, fh, 0, y, fw, h);
  }
  function clearView() {
    camera.clearViewOffset();
  }
  /** A copy of the buttons' panel (its meshes named as in the model), once `ready`. */
  const keypad = () => pad;
  return { camera, ready, keypad, resize, update, draw, view, clearView, pointer, click, down, up, pressCore, tipNdc, isCoreOn: () => coreOn, isHeld: () => held };
}

export type ElevatorScene = ReturnType<typeof createElevatorScene>;
