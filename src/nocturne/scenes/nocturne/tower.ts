// 📖 Docs: obsidian/frontend/nocturne-scenes.md

/**
 * Third scene: the tower seen from the hero's feet, looking up; the hero from
 * behind, head thrown back. Geometry comes from the tower glTF (only what the
 * Blender camera can see), camera = `CAM_tower_up`. Pure black sky. Drawn in
 * two layers — the tower (near plane 5 m) and the hero on top (near plane
 * 5 cm) — so the far geometry keeps a precise depth buffer.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

import { createHero, makeNDSwap } from "./hero";
import { rotateBoneWorld } from "./pose";
import { bakeTone, grey, roleOf, v3, type Ink, type InkOptions } from "./ink";
import type { Pointer } from "./walk";

export const TOWER_URL = "/assets/tower/nocturne_tower.glb";

// The exported geometry was culled for this view (Blender: 36 mm sensor,
// 19 mm lens, horizontal, plus a 12% margin): never show more than that.
const TAN_H_MAX = 18 / 19; // ~87° across
const TAN_V_MAX = 0.89; // ~83° up/down (portrait screens)
/** The scroll's crane on the panel's camera: it starts CRANE_TOP m above its rest height and comes down to
 *  CRANE_LOW (never further: lower, it went under the walkway and his soles hung in the air), tilting up
 *  (CRANE_TILT rad each way). */
const CRANE_TOP = 1.0, CRANE_LOW = -0.2, CRANE_TILT = 0.12;
/** On a tall screen (a phone) the panel sees further down: the crane stops this much higher there. */
const CRANE_LOW_TALL = 0.2;
/** The face panel's camera off his head bone (m): to his right, up, ahead; where it looks (up from the bone). */
const FACE_SIDE = 1.05, FACE_UP = 0.02, FACE_FWD = 0.22, FACE_LOOK_UP = 0.02, FACE_LOOK_FWD = 0.16;
/** In the face panel his head is lowered from the LookUp clip's steep angle (rad, neck takes a share). */
const FACE_LOWER = 0.42, FACE_LOWER_NECK = 0.4;
/** The ride's panel: his head comes down level (rad, from the LookUp clip); the camera off his head
 *  bone (m: to his right, up, ahead — he faces −Z) and where it looks; the window's light from ahead. */
const LOOK_LOWER = 0.72, LOOK_CAM = [0.32, 0.06, -0.62] as const, LOOK_AT = [0, 0.075, -0.08] as const;
const LOOK_LIGHT = new THREE.Vector3(0.25, 0.35, -1).normalize();
/** The face panel lights him from ahead and above — the tower's glow on his raised face. */
const FACE_LIGHT = new THREE.Vector3(0.8, 0.55, -0.3).normalize();

export function createTowerScene(ink: Ink) {
  const { inkMaterial, ndMaterial, textures, palette } = ink;
  const far = new THREE.Scene();
  const near = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 5, 6000);

  /* ---------------- materials (no ground mist, black sky) ---------------- */
  const NOMIST = { col: v3(0, 0, 0), y0: -2, y1: -1, near: 1e6, far: 2e6 };
  const TF: InkOptions = { fogNear: 400, fogFar: 2400, fogMax: 0.35, fogCol: v3(0.03, 0.022, 0.006), mist: NOMIST };
  const CF: InkOptions = { fogNear: 80, fogFar: 700, fogMax: 0.6, fogCol: v3(0, 0, 0), mist: NOMIST };
  const M = {
    tower: inkMaterial(0, { tower: true, toneOff: 0.06, ...TF }), // a touch darker than in the city, so the coat reads
    glow: inkMaterial(1, { glow: palette.Y_LIGHT, ...TF, fogMax: 0.1 }),
    black: inkMaterial(2, TF),
    core: inkMaterial(6, { tower: true, ...TF, fogMax: 0.1 }),
    building: inkMaterial(0, CF),
    winLit: inkMaterial(1, { glow: grey(0.42), vary: true, yChance: 0.03, ...CF }),
  };
  function materialFor(o: THREE.Mesh): THREE.Material {
    const role = roleOf(o);
    if (o.name.startsWith("TWR")) {
      if (role === "tower_core") return M.core;
      if (role === "tower_screen")
        return inkMaterial(3, { glow: palette.Y_LIGHT, map: textures.textureFor(o.name.replace(/^TWR3_/, "TWR_")), ...TF, fogMax: 0.15 });
      if (role === "tower_halo" || role === "tower_strip" || role === "tower_elevator") return M.glow;
      if (role === "window_dark" || role === "cable") return M.black;
      return M.tower;
    }
    if (role === "window_lit") return M.winLit;
    return M.building;
  }

  /* ---------------- load the tower + camera ---------------- */
  const base = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
  /** The buildings round the tower (hidden for the part of the tower that breaks out of its frame). */
  const around: THREE.Mesh[] = [];
  function towerOnly(on: boolean) {
    for (const m of around) m.visible = !on;
  }
  const towerReady = new GLTFLoader().loadAsync(TOWER_URL).then((gltf) => {
    const root = gltf.scene;
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      if (roleOf(o) === "tower_core") bakeTone(o);
      o.material = materialFor(o);
      // (the buildings' dark windows and the cables are exported in TWR3_d_* meshes)
      const r = roleOf(o);
      if (!o.name.startsWith("TWR") || r === "window_dark" || r === "cable") around.push(o);
    });
    far.add(root);
    const camNode = root.getObjectByName("CAM_tower_up");
    if (!camNode) throw new Error("CAM_tower_up missing from the tower glTF");
    camNode.getWorldPosition(base.pos);
    camNode.getWorldQuaternion(base.quat);
  });

  /* ---------------- hero: Blender (0, 743, 0) facing +Y → three (0, 0, -743), turned 180° ---------------- */
  const hero = createHero(ink, { clip: "LookUp", light: new THREE.Vector3(-0.3, 0.45, 0.85), wind: 0.22 });
  hero.group.position.set(0, 0, -743);
  hero.group.rotation.y = Math.PI;
  near.add(hero.group);
  const outlineNear = makeNDSwap(near, ndMaterial, hero);

  /* ---------------- per frame ---------------- */
  function resize(aspect: number) {
    camera.aspect = aspect;
    const tanV = Math.min(TAN_H_MAX / aspect, TAN_V_MAX);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(tanV));
    camera.updateProjectionMatrix();
  }
  const _r = new THREE.Vector3(),
    _u = new THREE.Vector3(),
    _q = new THREE.Quaternion(),
    _e = new THREE.Euler();
  /** `scroll` 1 … −1: where the shot's panel is on its way across the screen. All the way across, the
   * camera comes down (CRANE_TOP … CRANE_LOW m along its up) and tilts up towards the tower (CRANE_TILT rad):
   * higher at first, lower and looking up more as the page goes on — the perspective changes. */
  function update(dt: number, t: number, pointer: Pointer, sway: number, scroll = 0) {
    hero.update(dt);
    // small sway that stays inside the region the geometry was kept for (±0.35 m, a degree or so)
    _r.set(1, 0, 0).applyQuaternion(base.quat);
    _u.set(0, 1, 0).applyQuaternion(base.quat);
    camera.position
      .copy(base.pos)
      .addScaledVector(_r, pointer.x * 0.22 + Math.sin(t * 0.19) * 0.04 * sway)
      .addScaledVector(_u, -pointer.y * 0.08 + Math.sin(t * 0.27) * 0.02 * sway + THREE.MathUtils.lerp(camera.aspect < 1 ? CRANE_LOW_TALL : CRANE_LOW, CRANE_TOP, (scroll + 1) / 2));
    _q.setFromEuler(_e.set(-pointer.y * 0.012 + Math.sin(t * 0.23) * 0.003 * sway - scroll * CRANE_TILT, -pointer.x * 0.02, 0));
    camera.quaternion.copy(base.quat).multiply(_q);
  }
  /**
   * The panel's picture: `fw` × `fh` CSS px, `tall` times the screen's height (it scrolls up slower than
   * its frame — parallax — so it is taller than the screen). The vertical view widens with it (within
   * the culled region's cap) and only the part on screen (`y`, `h`) is drawn.
   */
  function view(fw: number, fh: number, tall: number, y: number, h: number) {
    camera.aspect = fw / Math.max(fh, 1);
    const tanV = Math.min(TAN_H_MAX / (camera.aspect * tall), TAN_V_MAX) * tall;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(tanV));
    camera.setViewOffset(fw, fh, 0, y, fw, h);
    camera.updateProjectionMatrix();
  }

  /* ---------------- the face panel: his profile, close, as he looks up ---------------- */
  const faceCam = new THREE.PerspectiveCamera(24, 2, 0.03, 60);
  const _h = new THREE.Vector3();
  /** Aim the face panel's camera (`aspect` its panel's). He faces −Z (the tower); his right is +X. */
  function aimFace(aspect: number) {
    const head = hero.bone("head");
    if (!head) return;
    head.getWorldPosition(_h);
    faceCam.aspect = aspect;
    faceCam.position.set(_h.x + FACE_SIDE, _h.y + FACE_UP, _h.z - FACE_FWD);
    faceCam.lookAt(_h.x, _h.y + FACE_LOOK_UP, _h.z - FACE_LOOK_FWD);
    faceCam.updateProjectionMatrix();
  }

  /** Colour or outline pass into the bound target: tower first, then the hero over a fresh depth buffer. */
  function drawWith(renderer: THREE.WebGLRenderer, outline: boolean, cam: THREE.PerspectiveCamera) {
    const n0 = cam.near, f0 = cam.far;
    cam.near = 5;
    cam.far = 6000;
    cam.updateProjectionMatrix();
    if (outline) far.overrideMaterial = ndMaterial;
    renderer.render(far, cam);
    far.overrideMaterial = null;
    renderer.autoClear = false;
    renderer.clearDepth();
    cam.near = 0.03;
    cam.far = 60;
    cam.updateProjectionMatrix();
    if (outline) outlineNear(true);
    renderer.render(near, cam);
    if (outline) outlineNear(false);
    renderer.autoClear = true;
    cam.near = n0;
    cam.far = f0;
    cam.updateProjectionMatrix();
  }
  const draw = (renderer: THREE.WebGLRenderer, outline: boolean) => drawWith(renderer, outline, camera);
  const _l = new THREE.Vector3(), _qh = new THREE.Quaternion(), _qn = new THREE.Quaternion();
  const RIGHT = new THREE.Vector3(1, 0, 0); // his right (he faces −Z): turning about it lowers his chin
  const drawFace = (renderer: THREE.WebGLRenderer, outline: boolean) => {
    const head = hero.bone("head"), neck = hero.bone("neck02");
    _l.copy(hero.light.value);
    hero.light.value.copy(FACE_LIGHT);
    // lower his gaze for this panel only (the main shot keeps the clip's look up the tower)
    if (head) _qh.copy(head.quaternion);
    if (neck) _qn.copy(neck.quaternion);
    if (neck) rotateBoneWorld(neck, RIGHT, -FACE_LOWER * FACE_LOWER_NECK);
    if (head) rotateBoneWorld(head, RIGHT, -FACE_LOWER * (1 - FACE_LOWER_NECK));
    (neck ?? head)?.updateMatrixWorld(true);
    drawWith(renderer, outline, faceCam);
    if (head) head.quaternion.copy(_qh);
    if (neck) neck.quaternion.copy(_qn);
    (neck ?? head)?.updateMatrixWorld(true);
    hero.light.value.copy(_l);
  };
  /* ---------------- the ride's panel: he looks out of the lift's window, the city in his glasses ---------------- */
  const lookCam = new THREE.PerspectiveCamera(22, 1.6, 0.03, 60);
  /** Aim it: in front of him and to his right, at his eyes (he faces −Z), framed for `aspect`. */
  function aimLook(aspect: number) {
    const head = hero.bone("head");
    if (!head) return;
    head.getWorldPosition(_h);
    lookCam.aspect = aspect;
    lookCam.position.set(_h.x + LOOK_CAM[0], _h.y + LOOK_CAM[1], _h.z + LOOK_CAM[2]);
    lookCam.lookAt(_h.x, _h.y + LOOK_AT[1], _h.z + LOOK_AT[2]);
    lookCam.updateProjectionMatrix();
  }
  /**
   * Only him (no tower, no street: the cabin's dark behind), his head brought down level — he looks
   * out of the window — lit from the window, his lenses mirroring `city` (the ride's picture).
   */
  const drawLook = (renderer: THREE.WebGLRenderer, outline: boolean, city: THREE.Texture | null) => {
    const head = hero.bone("head"), neck = hero.bone("neck02");
    _l.copy(hero.light.value);
    hero.light.value.copy(LOOK_LIGHT);
    if (head) _qh.copy(head.quaternion);
    if (neck) _qn.copy(neck.quaternion);
    if (neck) rotateBoneWorld(neck, RIGHT, -LOOK_LOWER * FACE_LOWER_NECK);
    if (head) rotateBoneWorld(head, RIGHT, -LOOK_LOWER * (1 - FACE_LOWER_NECK));
    (neck ?? head)?.updateMatrixWorld(true);
    aimLook(lookCam.aspect);
    if (!outline) hero.lensReflect(city);
    if (outline) outlineNear(true);
    renderer.render(near, lookCam);
    if (outline) outlineNear(false);
    hero.lensReflect(null);
    if (head) head.quaternion.copy(_qh);
    if (neck) neck.quaternion.copy(_qn);
    (neck ?? head)?.updateMatrixWorld(true);
    hero.light.value.copy(_l);
  };
  function fitLook(aspect: number) {
    if (Math.abs(lookCam.aspect - aspect) > 1e-4) {
      lookCam.aspect = aspect;
      lookCam.updateProjectionMatrix();
    }
  }
  return { camera, ready: Promise.all([towerReady, hero.ready]).then(() => undefined), resize, update, view, draw, aimFace, drawFace, towerOnly, fitLook, drawLook };
}

export type TowerScene = ReturnType<typeof createTowerScene>;
