// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The lift's cabin"

/**
 * The lift's cabin on the ride: the window wall, both side walls, the ceiling and the floor, whole — the
 * model it replaces had no ceiling and no walls past the window's corner, and the night sky showed there.
 * World coordinates at floor 99 (m): we stand at x 43.5 facing +x, the cabin's axis is z −900, its floor
 * y 1280. The buttons' panel is the very one of the scene before (`mountKeypad`), its display counting.
 */
import * as THREE from "three";

import { grey, type Ink, type InkOptions } from "./ink";
import { createFittings, moulding, piece, rivet, slab } from "./lift-fittings";
import type { SceneFonts } from "./textures";

const AX = -900, Y0 = 1280, TOP = 1282.55;
const WALL = 1.2; // the side walls' faces, each way from the axis
const FRONT = 45.6; // the window wall's face
const BACK = 42.4;
/**
 * The middle of the buttons' panel along the left wall. Everything round it stands where it does in the
 * buttons' own scene, in the same sizes (m from it): the intercom, the plan, the plate (`buttonWall` in
 * lift-fittings.ts, up to the window), the wall's joints every 0.3, the dado, the doors and their jamb.
 */
const KEYPAD = 44.78;
/** The handrail all round the cabin (the model's). */
const RAIL = { y: 0.82, r: 0.02 };

export function createCabin(ink: Ink, base: InkOptions, fonts: SceneFonts) {
  const { inkMaterial, palette } = ink;
  const group = new THREE.Group();
  const M = {
    wall: inkMaterial(0, { ...base, toneOff: 0.16 }),
    frame: inkMaterial(0, { ...base, toneOff: 0.25 }),
    trim: inkMaterial(0, { ...base, toneOff: 0.46, noEngrave: true }),
    ceiling: inkMaterial(0, { ...base, toneOff: 0.42 }),
    coffer: inkMaterial(0, { ...base, toneOff: 0.56, noEngrave: true }),
    floor: inkMaterial(0, { ...base, toneOff: -0.12 }),
    lamp: inkMaterial(1, { ...base, glow: grey(0.62) }),
    black: inkMaterial(2, base),
    // the buttons' panel, in the tones it has in its own scene
    plate: inkMaterial(0, { ...base, toneOff: 0.34 }),
    bezel: inkMaterial(0, { ...base, toneOff: 0.1, noEngrave: true }),
    cap: inkMaterial(0, { ...base, toneOff: 0.62, noEngrave: true }),
    core: inkMaterial(0, { ...base, tower: true, toneOff: 0.6, noEngrave: true }),
    ring: inkMaterial(1, { ...base, glow: palette.Y_LIGHT.clone() }),
  };
  // the right wall faces away from the scene's light and stood almost black: it has the light's mirror image,
  // so both walls are in the same tones
  const { x: lx, y: ly, z: lz } = (base.L ?? ink.G.uL).value;
  const mirrored: InkOptions = { ...base, L: { value: new THREE.Vector3(lx, ly, -lz) } };
  const R = {
    wall: inkMaterial(0, { ...mirrored, toneOff: 0.16 }),
    trim: inkMaterial(0, { ...mirrored, toneOff: 0.46, noEngrave: true }),
  };
  const add = (...o: THREE.Object3D[]) => group.add(...o);
  const letters: THREE.Object3D[] = []; // the numbers on the buttons: no ink line round them (see elevator.ts)

  /* ---------------- the window wall ---------------- */
  {
    const z = (v: number) => AX + v;
    const parts = [
      slab(FRONT, FRONT + 0.12, Y0, Y0 + 0.35, z(-1.4), z(1.4)), // under the window
      slab(FRONT, FRONT + 0.12, Y0 + 2.2, TOP + 0.1, z(-1.4), z(1.4)), // over it
    ];
    for (const m of [-1.2, -0.4, 0.4, 1.2]) parts.push(slab(FRONT, FRONT + 0.12, Y0 + 0.35, Y0 + 2.2, z(m - 0.03), z(m + 0.03)));
    add(piece(parts, M.frame));
    add(piece([slab(FRONT, FRONT + 0.1, Y0 + 0.3, TOP, z(-1.6), z(-1.22)), slab(FRONT, FRONT + 0.1, Y0 + 0.3, TOP, z(1.22), z(1.6))], M.black));
    const trim = [
      slab(FRONT - 0.06, FRONT + 0.1, Y0 + 0.35, Y0 + 0.385, z(-WALL), z(WALL)), // the sill
      slab(FRONT - 0.025, FRONT, Y0 + 2.17, Y0 + 2.2, z(-WALL), z(WALL)), // the window's upper edge
      slab(FRONT - 0.03, FRONT, TOP - 0.045, TOP, z(-WALL), z(WALL)), // under the ceiling
      // the handrail on its two brackets
      new THREE.CylinderGeometry(RAIL.r, RAIL.r, 2.36, 14).rotateX(Math.PI / 2).translate(FRONT - 0.125, Y0 + RAIL.y, AX),
      ...[-0.95, -0.4, 0.4, 0.95].map((v) => slab(FRONT - 0.125, FRONT, Y0 + RAIL.y - 0.01, Y0 + RAIL.y + 0.01, z(v - 0.008), z(v + 0.008))),
    ];
    add(piece(trim, M.trim));
    // in the wall's own frame: rivets along the header, a grille each side of the display, the panels below
    const face = new THREE.Group();
    face.position.set(FRONT, Y0, AX);
    face.rotation.y = -Math.PI / 2;
    const rivets: THREE.BufferGeometry[] = [];
    for (let i = 0; i <= 12; i++) {
      const x = -1.14 + i * 0.19;
      if (Math.abs(x) > 0.36) rivets.push(rivet(x, 2.465, 0.008));
      rivets.push(rivet(x, 0.07, 0.008));
    }
    face.add(piece(rivets, M.trim));
    const slats: THREE.BufferGeometry[] = [], edges: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1]) {
      for (let k = 0; k < 4; k++) slats.push(slab(side * 0.72 - 0.2, side * 0.72 + 0.2, 2.262 + k * 0.034, 2.276 + k * 0.034, 0, 0.004));
      edges.push(...moulding(side * 0.72 - 0.24, side * 0.72 + 0.24, 2.235, 2.415, 0.025, 0.012, 0.012));
    }
    for (const x of [-0.8, 0, 0.8]) edges.push(...moulding(x - 0.33, x + 0.33, 0.12, 0.3, 0.03, 0.012, 0.012));
    face.add(piece(slats, M.black), piece(edges, M.trim));
    add(face);
  }

  /* ---------------- the side walls ---------------- */
  const panels: [number, number][] = [[44.94, 45.58], [44.26, 44.9], [43.58, 44.22], [42.9, 43.54]];
  const wallFace = (side: -1 | 1) => {
    // (the wall's own frame: x along it, z out of it into the cabin; the right wall is the left one turned)
    const g = new THREE.Group();
    g.position.set(side < 0 ? 0 : 2 * 44, Y0, AX + side * WALL);
    if (side > 0) g.rotation.y = Math.PI;
    return g;
  };
  for (const side of [-1, 1] as const) {
    const g = wallFace(side);
    // (turned about x 44, the right wall's panels run mirrored: 88 − x)
    const at = (x: number) => (side < 0 ? x : 88 - x);
    const span = (a: number, b: number): [number, number] => [Math.min(at(a), at(b)), Math.max(at(a), at(b))];
    const [w0, w1] = span(BACK, FRONT + 0.1);
    g.add(piece([slab(w0, w1, 0, TOP - Y0, -0.06, -0.025)], M.black)); // the joints' dark, and no crack to the city
    const sheets: THREE.BufferGeometry[] = [], lines: THREE.BufferGeometry[] = [], rivets: THREE.BufferGeometry[] = [];
    if (side < 0) {
      const K = KEYPAD;
      for (const x of [-0.4, -0.1, 0.2, 0.5]) {
        sheets.push(slab(K + x + 0.005, K + x + 0.295, 0.2, 2.24, -0.03, 0));
        lines.push(...moulding(K + x + 0.028, K + x + 0.272, 0.28, 0.72, 0.03, 0.005, 0.005));
      }
      lines.push(slab(K - 0.4, K + 0.8, 0.785, 0.815, -0.01, 0.005)); // the dado
      sheets.push(slab(K - 0.47, K - 0.4, 0, 2.2, -0.03, 0.051)); // the jamb, and the doors past it
      sheets.push(slab(K - 1.475, K - 0.47, 0, 2.2, -0.03, -0.02), slab(BACK, K - 1.475, 0, 2.2, -0.03, 0));
    }
    if (side > 0) panels.forEach(([a, b]) => {
      const [x0, x1] = span(a, b);
      sheets.push(slab(x0, x1, 0.2, 2.24, -0.03, 0));
      lines.push(...moulding(x0 + 0.07, x1 - 0.07, 0.3, 2.14, 0.06, 0.014, 0.012));
      for (const x of [x0 + 0.03, x1 - 0.03]) for (let y = 0.28; y < 2.2; y += 0.3) rivets.push(rivet(x, y, 0.007));
    });
    sheets.push(slab(w0, w1, 2.27, TOP - Y0, -0.03, 0), slab(w0, w1, 0, 0.17, -0.03, 0.012));
    lines.push(slab(w0, w1, 2.25, 2.275, -0.02, 0.018), slab(w0, w1, TOP - Y0 - 0.045, TOP - Y0, -0.02, 0.03));
    for (const x of [44.6, 44.75, 44.9, 45.05, 45.2, 45.35, 45.5]) rivets.push(rivet(at(x), 2.39, 0.008));
    const { wall, trim } = side > 0 ? R : M;
    g.add(piece(sheets, wall), piece(lines, trim), piece(rivets, trim));
    // a lamp down the corner by the window
    const [l0, l1] = span(45.545, 45.565);
    g.add(piece([slab(l0, l1, 0.42, 2.16, 0, 0.02)], M.lamp));
    {
      // the handrail goes on along both walls (on the left from the jamb, under the buttons)
      const [r0, r1] = side > 0 ? span(42.6, 45.5) : [KEYPAD - 0.38, 45.5];
      const rail = new THREE.CylinderGeometry(RAIL.r, RAIL.r, r1 - r0, 14).rotateZ(Math.PI / 2).translate((r0 + r1) / 2, RAIL.y, 0.072);
      g.add(piece([rail, ...(side > 0 ? [45.35, 44.58, 43.9] : [45.4, 44.46]).map((x) => slab(at(x) - 0.008, at(x) + 0.008, RAIL.y - 0.01, RAIL.y + 0.01, 0, 0.072))], trim));
    }
    add(g);
  }

  /* ---------------- the ceiling ---------------- */
  {
    const z = (v: number) => AX + v;
    add(piece([slab(BACK, FRONT + 0.12, TOP, TOP + 0.08, z(-1.4), z(1.4))], M.ceiling));
    // a wide light in the middle behind its louvres, coffers round it, a round lamp in the side ones
    const bars: THREE.BufferGeometry[] = [];
    const bar = (x0: number, x1: number, z0: number, z1: number, d = 0.05) => bars.push(slab(x0, x1, TOP - d, TOP, z(z0), z(z1)));
    for (const v of [-0.55, 0.55]) bar(BACK, FRONT, v - 0.025, v + 0.025);
    for (const x of [45.3, 44.5, 43.7]) bar(x - 0.025, x + 0.025, -WALL, WALL);
    add(piece([slab(44.56, 45.24, TOP - 0.02, TOP - 0.012, z(-0.49), z(0.49)), slab(43.76, 44.44, TOP - 0.02, TOP - 0.012, z(-0.49), z(0.49))], M.lamp));
    for (let k = 1; k < 6; k++) bar(44.525, 45.275, -0.525 + k * 0.175 - 0.007, -0.525 + k * 0.175 + 0.007, 0.045);
    for (const x of [44.75, 45.05]) bar(x - 0.007, x + 0.007, -0.525, 0.525, 0.045);
    add(piece(bars, M.coffer));
    const rims: THREE.BufferGeometry[] = [], discs: THREE.BufferGeometry[] = [];
    for (const x of [44.9, 44.1])
      for (const v of [-0.87, 0.87]) {
        rims.push(new THREE.TorusGeometry(0.1, 0.014, 8, 40).rotateX(Math.PI / 2).translate(x, TOP - 0.008, z(v)));
        discs.push(new THREE.CircleGeometry(0.09, 40).rotateX(Math.PI / 2).translate(x, TOP - 0.006, z(v)));
      }
    add(piece(rims, M.coffer), piece(discs, M.lamp));
  }

  /* ---------------- the floor ---------------- */
  add(piece([slab(BACK, FRONT, Y0 - 0.12, Y0, AX - 1.4, AX + 1.4)], M.floor));
  {
    const inlay: THREE.BufferGeometry[] = [];
    for (const d of [0.14, 0.19]) {
      inlay.push(slab(BACK, FRONT - d, Y0, Y0 + 0.002, AX - WALL + d, AX - WALL + d + 0.012));
      inlay.push(slab(BACK, FRONT - d, Y0, Y0 + 0.002, AX + WALL - d - 0.012, AX + WALL - d));
      inlay.push(slab(FRONT - d - 0.012, FRONT - d, Y0, Y0 + 0.002, AX - WALL + d, AX + WALL - d));
    }
    add(piece(inlay, M.trim));
  }

  /* ---------------- the fittings: the same as round the buttons in the scene before ---------------- */
  function hang() {
    const wall = createFittings(ink, { ...base }, fonts).buttonWall(M.trim, 45.58 - KEYPAD);
    const left = wallFace(-1);
    wall.position.x = KEYPAD;
    left.add(wall);
    add(left);
  }

  /**
   * The buttons' panel of the scene before (`elevator.keypad()`), on the left wall; 核 lit, as it was left.
   * `shown`: the live floor, in place of the panel's still "07".
   */
  function mountKeypad(pad: THREE.Object3D, shown: THREE.Material) {
    const g = wallFace(-1);
    pad.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.frustumCulled = false;
      const n = o.name;
      if (n.startsWith("EL_lbl") || n === "EL_panel_engraving") letters.push(o);
      o.material = n === "EL_panel_plate" ? M.plate
        : n === "EL_button_core_glow" ? M.ring
        : n === "EL_btn_core" ? M.core
        : n.startsWith("EL_btn") ? M.cap
        : n.startsWith("EL_lbl") || n === "EL_panel_engraving" || n === "EL_display_screen" ? M.black
        : M.bezel;
      // (a few px across here: its braille and its still digits are left out)
      if (n === "EL_display_digits" || n === "EL_braille") o.visible = false;
    });
    const digits = new THREE.Mesh(new THREE.PlaneGeometry(0.128, 0.044), shown);
    const uv = digits.geometry.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    digits.position.set(0, 1.445, 0.0142);
    digits.frustumCulled = false;
    const panel = new THREE.Group();
    panel.add(pad, digits);
    panel.position.set(KEYPAD, 0, 0);
    g.add(panel);
    add(g);
  }

  function lettersShown(on: boolean) {
    for (const o of letters) o.visible = on;
  }

  return { group, hang, mountKeypad, lettersShown };
}
