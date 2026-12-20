// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The contact block"

import * as THREE from "three";

import { createDrawGate, createFrameClock, damp } from "@/lib/scene/per-frame";
import { releaseContext, watchContext } from "@/lib/scene/webgl-context";
import { isTouchViewport } from "@/utils/stable-viewport";

import { cutQuartz, seeded } from "./quartz";
import { FLAT_VERT, GROUND_FRAG, LINES_FRAG, PEN_FRAG, STONE_FRAG, STONE_VERT } from "./shaders";

/** Where the stone is: `x`, `y` 0…1 from the top left, `size` its length as a share of the box's height, `tilt` (rad). */
interface Place {
  x: number;
  y: number;
  size: number;
  tilt: number;
}

/** The stacked layout (`.contact` in globals.css turns to it at the same width). */
const STACKED = "(max-width: 1100px) and (orientation: portrait)";

/** In the left frame, whole: the cut between the frames never crosses it. */
const inFrame = (w: number, h: number, stacked: boolean): Place =>
  stacked ? { x: 0.33, y: 0.45, size: 0.8, tilt: -0.3 } : { x: 0.262, y: 0.425, size: Math.min(1.16, (w * 0.42) / h), tilt: -1.2 };
/** The cut closed (the message has gone): nearer the middle, a little bigger. */
const inOpen = (w: number, h: number, stacked: boolean): Place =>
  stacked ? { x: 0.42, y: 0.45, size: 0.86, tilt: -0.3 } : { x: 0.4, y: 0.44, size: Math.min(1.24, (w * 0.5) / h), tilt: -1.2 };

/** The right frame's splinters: x, y (0…1 from the top left), length as a share of the box's height, roll, kind. */
type Splinter = readonly [number, number, number, number, number];
const SPLINTERS: readonly Splinter[] = [
  [0.705, 0.45, 0.66, -0.62, 0],
  [0.868, 0.4, 0.5, 0.36, 2],
  [0.94, 0.77, 0.3, -0.75, 1],
  [0.79, 0.8, 0.2, 0.9, 1],
  [0.585, 0.72, 0.15, -0.2, 0],
  [0.64, 0.24, 0.12, 1.1, 2],
  [0.955, 0.27, 0.17, -1, 1],
];
const SPLINTERS_STACKED: readonly Splinter[] = [
  [0.84, 0.3, 0.3, -0.35, 1],
  [0.78, 0.62, 0.17, 0.5, 0],
  [0.93, 0.72, 0.2, -0.2, 2],
  [0.93, 0.15, 0.09, 0.9, 2],
  [0.69, 0.84, 0.08, -0.9, 0],
];

/**
 * As the block comes on the screen (`appear`): the stones are there already and turn — the big one `turn` (rad,
 * most of a full turn: 2.2 went unseen) on its axis and rocks `tilt` over and back, each splinter its own share
 * of the turn either way and `roll` over and back — eased in and out over `time` (s); the strokes come in under
 * them over `strokes` (s). Reduced motion: neither.
 */
const APPEAR = { time: 2.4, turn: 4.1, splinter: [1.2, -1.5, 1.35, -1.1, 1.6, -1.4, 1.0], roll: 0.6, tilt: 0.28, strokes: 1.6 };
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1);
/** Out, past the end by a little, and back (`s` the overshoot). */
const backOut = (x: number, s = 1.6) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2);
const cubicOut = (x: number) => 1 - Math.pow(1 - x, 3);

/**
 * How the stones fly in as the block comes on the screen: each from beyond the box's edge nearest it, along the
 * line from the box's middle through its place, spinning, and settles with a small overshoot — the big one first
 * (over `first` s), then each splinter `delay` s after the one before (over `time` s). (Chosen over a burst out of
 * the big stone and a flight up from far behind.)
 */
const FLY = { delay: 0.09, time: 1.35, first: 1.1 };

const FOV = 22;
const DISTANCE = 18;
const MAX_DPR = 1.75;

export interface CrystalScene {
  gl: WebGLRenderingContext | WebGL2RenderingContext;
  frames(): number;
  /** How much light is in the stone, 0…1 and a little over. */
  light(value: number): void;
  /** The frames' cut is closed: the stone comes to the middle with a slow turn (and back). */
  open(value: boolean): void;
  /** The block has come on the screen: the stones turn and the strokes come in under them (APPEAR). */
  appear(): void;
  dispose(): void;
}

interface Stone {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  ink: THREE.ShaderMaterial;
  lines: THREE.ShaderMaterial;
  inv: THREE.Matrix4;
  turn: THREE.Matrix3;
  length: number;
}

/**
 * The contact block's crystal, its own small scene (none of the page's others): a cut quartz in the left
 * frame and splinters in the right one, in the page's ink — flat tones, engraved half tones, pen lines. It turns
 * slowly and after the pointer. Draws only while its box is on the screen; `still` (reduced motion): only on a change.
 */
export async function createCrystal({ container, still, onContextChange }: { container: HTMLElement; still: boolean; onContextChange: () => void }): Promise<CrystalScene> {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "display:block;width:100%;height:100%";
  const unwatch = watchContext(canvas, onContextChange);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 60);
  camera.position.z = DISTANCE;
  /** The height of what the camera sees at the stones. */
  const full = 2 * Math.tan((FOV * Math.PI) / 360) * DISTANCE;

  const stacked = window.matchMedia(STACKED);
  const glow = { value: 0.25 };
  const dpr = { value: 1 };
  const eye = { value: camera.position };
  const stones: Stone[] = [];
  const addStone = (seed: number, shape: Parameters<typeof cutQuartz>[1]): Stone => {
    const { geometry, planes, length } = cutQuartz(seed, shape);
    const inv = new THREE.Matrix4();
    const turn = new THREE.Matrix3();
    const uniforms = { planes: { value: planes }, inv: { value: inv }, turn: { value: turn }, id: { value: stones.length * 3 }, glow, eye };
    const ink = new THREE.ShaderMaterial({ vertexShader: STONE_VERT, fragmentShader: STONE_FRAG, uniforms });
    const lines = new THREE.ShaderMaterial({ vertexShader: STONE_VERT, fragmentShader: LINES_FRAG, uniforms });
    const mesh = new THREE.Mesh(geometry, ink);
    mesh.frustumCulled = false;
    scene.add(mesh);
    const stone = { mesh, ink, lines, inv, turn, length };
    stones.push(stone);
    return stone;
  };

  const main = addStone(31, { r: 1.02, h: 1.7, sides: 6, tip: 0.62, bevels: 3 });
  const kinds: [number, Parameters<typeof cutQuartz>[1]][] = [
    [5, { r: 0.5, h: 0.95, sides: 5, tip: 0.36, bevels: 0 }],
    [8, { r: 0.42, h: 1.3, sides: 5, tip: 0.3, bevels: 0 }],
    [23, { r: 0.55, h: 0.7, sides: 6, tip: 0.34, bevels: 0 }],
  ];
  const random = seeded(218);
  // (as many as the fuller of the two layouts has; the rest are hidden)
  const splinters = SPLINTERS.map((_, i) => {
    const stacks = SPLINTERS_STACKED[i];
    const make = (kind: number) => addStone(...kinds[kind]);
    const wide = make(SPLINTERS[i][4]);
    return { wide, narrow: !stacks ? null : stacks[4] === SPLINTERS[i][4] ? wide : make(stacks[4]), bob: random() * 6, yaw: random() * 6, speed: (i % 2 ? -1 : 1) * (0.1 + random() * 0.08) };
  });

  const flat = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => {
    const s = new THREE.Scene();
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: FLAT_VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false }));
    mesh.frustumCulled = false;
    s.add(mesh);
    return { scene: s, dispose: () => (mesh.geometry.dispose(), mesh.material.dispose()) };
  };
  const res = { value: new THREE.Vector2() };
  const mid = { value: new THREE.Vector2(0.5, 0.5) };
  const time = { value: 0 };
  const strokesIn = { value: still ? 1 : 0 };
  const colour = new THREE.WebGLRenderTarget(4, 4, { samples: 4, type: THREE.HalfFloatType });
  const normals = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const ground = flat(GROUND_FRAG, { res, mid, time, glow, dpr, strokesIn });
  const pen = flat(PEN_FRAG, { res, dpr, col: { value: colour.texture }, nd: { value: normals.texture } });
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  let width = 0;
  let height = 0;
  let ratio = 0;
  let opened = false;
  let at: Place = { x: 0.5, y: 0.5, size: 1, tilt: 0 };
  let to: Place = at;
  let home = 0.5;
  let light = glow.value;
  let spin = 0;
  let spinTo = 0;
  let t = 0;
  let drawn = 0;
  /** The appearance (APPEAR): how far it has gone in time (s; -1 not yet), and its turn now, eased. */
  let appearT = -1;
  let turnIn = 0;
  const pointer = { x: 0, y: 0, toX: 0, toY: 0 };

  const aim = () => {
    to = (opened ? inOpen : inFrame)(width, height, stacked.matches);
  };
  /** Fits the buffers to the box; false when nothing changed. */
  const size = (): boolean => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    const d = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    if (!w || !h || (w === width && h === height && d === ratio)) return false;
    width = w;
    height = h;
    ratio = d;
    renderer.setPixelRatio(d);
    renderer.setSize(w, h, false);
    const pw = Math.round(w * d);
    const ph = Math.round(h * d);
    colour.setSize(pw, ph);
    normals.setSize(pw, ph);
    res.value.set(pw, ph);
    dpr.value = d;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    home = inFrame(w, h, stacked.matches).x;
    aim();
    at = { ...to };
    return true;
  };

  const tiltQ = new THREE.Quaternion();
  const spinQ = new THREE.Quaternion();
  const Y = new THREE.Vector3(0, 1, 0);
  const Z = new THREE.Vector3(0, 0, 1);
  const pose = () => {
    const { mesh } = main;
    mesh.position.set((at.x - 0.5) * full * camera.aspect, (0.5 - at.y) * full, 0);
    mesh.scale.setScalar((at.size * full) / 5);
    tiltQ.setFromAxisAngle(Z, at.tilt - pointer.x * 0.05 + Math.sin(turnIn * Math.PI) * APPEAR.tilt);
    spinQ.setFromAxisAngle(Y, 0.55 + t * 0.1 + spin + turnIn * APPEAR.turn + pointer.x * 0.5);
    mesh.quaternion.copy(tiltQ).multiply(spinQ);
    mesh.rotateX(pointer.y * 0.12);

    const layout = stacked.matches ? SPLINTERS_STACKED : SPLINTERS;
    splinters.forEach(({ wide, narrow, bob, yaw, speed }, i) => {
      const stone = stacked.matches ? narrow : wide;
      wide.mesh.visible = stone === wide;
      if (narrow) narrow.mesh.visible = stone === narrow;
      const spot = layout[i];
      if (!stone || !spot) return;
      const [x, y, length, roll] = spot;
      stone.mesh.position.set((x - 0.5 + (at.x - home) * 0.4) * full * camera.aspect + pointer.x * 0.06, (0.5 - y) * full + Math.sin(t * 0.5 + bob) * 0.05 - pointer.y * 0.05, 0);
      stone.mesh.scale.setScalar((length * full) / stone.length);
      const own = APPEAR.splinter[i % APPEAR.splinter.length];
      stone.mesh.rotation.set(0, 0, roll - pointer.x * 0.05 + Math.sin(turnIn * Math.PI) * APPEAR.roll * Math.sign(own));
      stone.mesh.rotateY(yaw + t * speed + spin * 0.5 + turnIn * APPEAR.turn * own + pointer.x * 0.4);
    });

    flyIn(layout);
    for (const { mesh: m, inv, turn } of stones) {
      m.updateWorldMatrix(true, false);
      inv.copy(m.matrixWorld).invert();
      turn.setFromMatrix4(m.matrixWorld).multiplyScalar(1 / m.scale.x);
    }
  };

  /** The flight in (FLY): where each stone is on its way to its pose (set just before). */
  const flyIn = (layout: readonly Splinter[]) => {
    if (still) return;
    const at0 = appearT < 0 ? 0 : appearT;
    const halfW = (full * camera.aspect) / 2, halfH = full / 2;
    const shown = [main.mesh, ...splinters.map(({ wide, narrow }) => (stacked.matches ? narrow : wide)?.mesh)].filter(
      (m, i): m is THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> => !!m && (i === 0 || !!layout[i - 1]),
    );
    shown.forEach((m, i) => {
      const p = clamp01((at0 - (i === 0 ? 0 : 0.25 + (i - 1) * FLY.delay)) / (i === 0 ? FLY.first : FLY.time));
      if (p >= 1) return;
      const home = m.position.clone();
      const sign = i % 2 ? 1 : -1;
      // from beyond the nearest edge, along the line from the box's middle through its place
      dir.set(home.x / halfW, home.y / halfH);
      if (dir.lengthSq() < 0.01) dir.set(-1, 0.3);
      dir.normalize();
      const far = 1.35 / Math.max(Math.abs(dir.x), Math.abs(dir.y));
      from.set(dir.x * halfW * far, dir.y * halfH * far - halfH * 0.25, 0);
      m.position.lerpVectors(from, home, backOut(p, 0.9));
      m.rotateY(sign * (1 - cubicOut(p)) * 8.0);
      m.rotateZ(sign * (1 - cubicOut(p)) * 1.4);
    });
  };
  const dir = new THREE.Vector2();
  const from = new THREE.Vector3();

  const draw = () => {
    if (!width) return;
    pose();
    mid.value.set(at.x, 1 - at.y);
    time.value = t;
    renderer.autoClear = true;
    renderer.setRenderTarget(colour);
    renderer.render(ground.scene, ortho);
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(scene, camera);
    for (const s of stones) s.mesh.material = s.lines;
    renderer.setRenderTarget(normals);
    renderer.setClearColor(0, 1);
    renderer.clear();
    renderer.render(scene, camera);
    for (const s of stones) s.mesh.material = s.ink;
    renderer.setRenderTarget(null);
    renderer.render(pen.scene, ortho);
    drawn += 1;
  };
  /** Reduced motion: no loop, the change shows at once. */
  const settle = () => {
    at = { ...to };
    glow.value = light;
    spin = spinTo;
    draw();
  };

  /* ---------------- the loop: only while the box is on the screen ---------------- */
  const clock = createFrameClock();
  const gate = createDrawGate(!isTouchViewport());
  let raf = 0;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const { dt } = clock.tick(now);
    t += dt;
    pointer.x = damp(pointer.x, pointer.toX, 3.2, dt);
    pointer.y = damp(pointer.y, pointer.toY, 3.2, dt);
    at = { x: damp(at.x, to.x, 1.9, dt), y: damp(at.y, to.y, 1.9, dt), size: damp(at.size, to.size, 1.9, dt), tilt: damp(at.tilt, to.tilt, 1.9, dt) };
    glow.value = damp(glow.value, light, 2.4, dt);
    spin = damp(spin, spinTo, 1.9, dt);
    if (appearT >= 0) {
      appearT += dt;
      turnIn = easeInOut(Math.min(appearT / APPEAR.time, 1));
      strokesIn.value = Math.min(appearT / APPEAR.strokes, 1);
    }
    if (gate.shouldDraw(dt)) draw();
  };
  const onPointer = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    pointer.toX = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.toY = (event.clientY / window.innerHeight) * 2 - 1;
  };

  size();
  // the programs are built off the main thread, before the first frame: no hitch while the page scrolls to it
  for (const s of stones) s.mesh.material = s.lines;
  await renderer.compileAsync(scene, camera);
  for (const s of stones) s.mesh.material = s.ink;
  await Promise.all([renderer.compileAsync(scene, camera), renderer.compileAsync(ground.scene, ortho), renderer.compileAsync(pen.scene, ortho)]);
  draw();
  container.append(canvas);

  // (a reallocated buffer is blank: draw at once)
  const resized = new ResizeObserver(() => {
    if (size()) draw();
  });
  resized.observe(container);
  const seen = new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting && !raf) {
        clock.reset();
        raf = requestAnimationFrame(frame);
      } else if (!entry.isIntersecting && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    },
    { rootMargin: "80px" },
  );
  if (!still) {
    window.addEventListener("pointermove", onPointer, { passive: true });
    seen.observe(container);
  }

  return {
    gl: renderer.getContext(),
    frames: () => drawn,
    light(value) {
      light = value;
      if (still) settle();
    },
    appear() {
      if (still || appearT >= 0) return;
      appearT = 0;
    },
    open(value) {
      if (opened === value) return;
      opened = value;
      if (value) spinTo += Math.PI * 1.15;
      aim();
      if (still) settle();
    },
    dispose() {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onPointer);
      seen.disconnect();
      resized.disconnect();
      unwatch();
      for (const s of stones) {
        s.mesh.geometry.dispose();
        s.ink.dispose();
        s.lines.dispose();
      }
      ground.dispose();
      pen.dispose();
      colour.dispose();
      normals.dispose();
      const gl = renderer.getContext();
      renderer.dispose();
      releaseContext(gl);
      canvas.remove();
    },
  };
}
