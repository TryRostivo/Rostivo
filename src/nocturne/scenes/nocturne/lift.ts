// 📖 Docs: obsidian/frontend/nocturne-scenes.md

/**
 * Fifth scene: the tower's outside lift rises from the street to floor 99. We stand in the cabin (cabin.ts)
 * facing its window; below and to the horizon, the night city (skyline.ts). The display over the window and
 * the one on the buttons' panel count 01 → 99. Greys, the numbers, 核 and some of the city's lights in the
 * tower's yellow. Everything here is built in code: no model to load.
 *
 * Drawn in two layers like the tower shot: the city (near plane NEAR_CITY, far 30 km), then the cabin over a
 * fresh depth buffer (near 5 cm).
 */
import * as THREE from "three";

import { createCabin } from "./cabin";
import { v3, type Ink, type InkOptions } from "./ink";
import { createSkyline, LIFT_AT } from "./skyline";
import type { SceneFonts } from "./textures";

const RISE = 1260; // metres from the first floor to floor 99
const NOMIST = { col: v3(0, 0, 0), y0: -2, y1: -1, near: 1e6, far: 2e6 };
/** How far the camera sinks while the page scrolls past (m). */
const SINK = 0.7;
const MAX_VFOV = THREE.MathUtils.degToRad(75);
/** Nothing of the city is closer than its first block (85 m): a near plane this far out keeps the depth
 *  buffer exact to the horizon (at 1 m, surfaces a kilometre off fought for the same depth and flickered). */
const NEAR_CITY = 30;
/** Where we stand at floor 99, and the view: `down` rad below level; its half-angles' tangents — across, and
 *  never less than `tall` up and down, so the ceiling is in the picture on any window, however wide. */
const EYE = new THREE.Vector3(43.15, 1281.65, LIFT_AT.z);
const VIEW = { down: 0.065, across: 0.9, tall: 0.55, upTall: 0.1 };
/* (`upTall`: on a tall screen — a phone — the view is 75° high, and looking level its lower half was all
   floor, a screen of it under the window: there it looks up this many rad instead, the window lower.) */


export function createLiftScene(ink: Ink, fonts: SceneFonts) {
  const { inkMaterial, ndMaterial, palette, textures } = ink;
  const far = new THREE.Scene();
  const near = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, NEAR_CITY, 30000);
  camera.rotation.set(-VIEW.down, -Math.PI / 2, 0, "YXZ");

  const city = createSkyline(ink);
  far.add(city.group);

  const L = { value: new THREE.Vector3(-0.45, 0.75, 0.35).normalize() };
  const Cb: InkOptions = { L, mist: NOMIST, fogNear: 50, fogFar: 60, fogMax: 0, shift: { value: new THREE.Vector3(-EYE.x, -1280, -EYE.z) } }; // (the ink's noise and strokes measured from here: a kilometre up they ran out of digits)
  const cabin = createCabin(ink, Cb, fonts);
  near.add(cabin.group);

  /* ---------------- the live floor: over the window, and on the buttons' panel ---------------- */
  const shown = inkMaterial(3, { ...Cb, glow: palette.Y_LIGHT.clone() });
  const display = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.19), shown);
  {
    const uv = display.geometry.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); // the sign textures have their top at 0
  }
  display.position.set(45.565, 1282.37, LIFT_AT.z);
  display.rotation.y = -Math.PI / 2;
  display.frustumCulled = false;
  near.add(display);
  let floorShown = -1;
  function showFloor(n: number, arrived: boolean) {
    const key = arrived ? 100 : n;
    if (key === floorShown) return;
    floorShown = key;
    (shown.uniforms.uMap.value as THREE.Texture | null)?.dispose();
    shown.uniforms.uMap.value = textures.hText(`${arrived ? "" : "▲ "}${String(n).padStart(2, "0")}`, { w: 512, h: 224 });
  }

  const ready = textures.ready().then(() => {
    cabin.hang(); // (its signs are drawn with the page's faces)
    showFloor(1, false);
  });

  /* ---------------- per frame ---------------- */
  function resize(aspect: number) {
    camera.aspect = aspect;
    camera.fov = THREE.MathUtils.radToDeg(Math.min(2 * Math.atan(Math.max(VIEW.across / aspect, VIEW.tall)), MAX_VFOV));
    camera.rotation.x = aspect < 1 ? VIEW.upTall : -VIEW.down;
    camera.updateProjectionMatrix();
  }
  /** How far below floor 99 we are (m, ≤ 0). */
  let below = -RISE, clock = 0, eye = EYE.y;
  /** `progress` 0..1 = how far the ride has got; `past` 0..1 = how far the page has scrolled past the block:
   *  the camera sinks with it, like the other scenes'. (No hum of the cabin: the small buttons flickered in it.) */
  function update(t: number, progress: number, past: number) {
    eye = EYE.y - SINK * past;
    // (`progress` comes eased — `climb` in nocturne.ts: a second ease here held the cabin still for a second)
    const e = THREE.MathUtils.clamp(progress, 0, 1);
    below = -(1 - e) * RISE;
    clock = t;
    showFloor(1 + Math.floor(e * 98.999), e > 0.9995);
  }

  function draw(renderer: THREE.WebGLRenderer, outline: boolean) {
    // only the camera rises past the city; the cabin is drawn where it stands at 99, seen from there —
    // moved up a kilometre, its ink (drawn by world position) ran over the walls and the button panel
    camera.position.copy(EYE).setY(eye + below);
    city.place(camera.position, clock);
    camera.near = NEAR_CITY; camera.far = 30000; camera.updateProjectionMatrix();
    if (outline) far.overrideMaterial = ndMaterial;
    renderer.render(far, camera);
    far.overrideMaterial = null;
    renderer.autoClear = false;
    renderer.clearDepth();
    camera.position.copy(EYE).setY(eye);
    camera.near = 0.05; camera.far = 20; camera.updateProjectionMatrix();
    if (outline) near.overrideMaterial = ndMaterial;
    cabin.lettersShown(!outline);
    renderer.render(near, camera);
    near.overrideMaterial = null;
    renderer.autoClear = true;
  }

  /** Draw only part of the picture: `y` / `h` px of a `fw` × `fh` picture (its edges scroll with the panel). */
  function view(fw: number, fh: number, y: number, h: number) {
    const aspect = fw / Math.max(fh, 1);
    if (Math.abs(camera.aspect - aspect) > 1e-4) resize(aspect);
    camera.setViewOffset(fw, fh, 0, y, fw, h);
  }

  return {
    camera, ready, resize, update, view, draw,
    /** The buttons' panel of the scene before, on this cabin's wall. */
    mountKeypad: (pad: THREE.Object3D) => cabin.mountKeypad(pad, shown),
  };
}

export type LiftScene = ReturnType<typeof createLiftScene>;
