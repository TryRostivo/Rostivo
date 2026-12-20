// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The lift's cabin"

/**
 * What hangs on the lift's walls, shared by the two lift scenes (the buttons close up, the ride), so it is
 * one and the same cabin: the plan of the tower, the intercom, the rating plate, the wall panels' mouldings and
 * rivets. Every piece is built in a wall's own frame: x to the right, y up, z out of the wall (m). Greys only —
 * R stays the one yellow thing on the wall.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { grey, type Ink, type InkOptions } from "./ink";
import type { SceneFonts } from "./textures";

/** A box by its extents. */
export function slab(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  return new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
}

/** Several geometries as one mesh, never culled (the scenes draw in strips). */
export function piece(parts: THREE.BufferGeometry[], material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(mergeGeometries(parts), material);
  mesh.frustumCulled = false;
  for (const p of parts) p.dispose();
  return mesh;
}

/** A raised line round a panel with its corners cut, as the plates and the HUD frames are cut. */
export function moulding(x0: number, x1: number, y0: number, y1: number, cut: number, w: number, d: number): THREE.BufferGeometry[] {
  const pts: [number, number][] = [
    [x0 + cut, y0], [x1, y0], [x1, y1 - cut], [x1 - cut, y1], [x0, y1], [x0, y0 + cut],
  ];
  return pts.map(([ax, ay], i) => {
    const [bx, by] = pts[(i + 1) % pts.length];
    const len = Math.hypot(bx - ax, by - ay);
    return new THREE.BoxGeometry(len + w, w, d).rotateZ(Math.atan2(by - ay, bx - ax)).translate((ax + bx) / 2, (ay + by) / 2, d / 2);
  });
}

export const rivet = (x: number, y: number, r: number): THREE.BufferGeometry =>
  new THREE.CylinderGeometry(r * 0.75, r, r * 0.7, 10).rotateX(Math.PI / 2).translate(x, y, r * 0.35);

type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;

export function createFittings(ink: Ink, base: InkOptions, fonts: SceneFonts) {
  const { inkMaterial } = ink;
  const M = {
    body: inkMaterial(0, { ...base, toneOff: 0.06, noEngrave: true }),
    rim: inkMaterial(0, { ...base, toneOff: 0.26, noEngrave: true }),
    black: inkMaterial(2, base),
  };

  /** A flat two-tone drawing (white on black), `w` × `h` m, `px` canvas px to the metre. */
  function drawing(w: number, h: number, px: number, tone: number, draw: Draw): THREE.Mesh {
    const c = document.createElement("canvas");
    c.width = Math.round(w * px);
    c.height = Math.round(h * px);
    const g = c.getContext("2d");
    if (!g) throw new Error("2D canvas unavailable");
    g.fillStyle = "black";
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = g.strokeStyle = "white";
    draw(g, c.width, c.height);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.NoColorSpace;
    map.anisotropy = 8;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), inkMaterial(3, { ...base, glow: grey(tone), map }));
    mesh.frustumCulled = false;
    return mesh;
  }

  /** The plan of the tower in its frame, 0.26 × 0.4: its outline, the floors, the crystal at the top. */
  function towerPlan(): THREE.Group {
    const W = 0.26, H = 0.4, out = new THREE.Group();
    out.add(piece([slab(-W / 2, W / 2, -H / 2, H / 2, 0, 0.008)], M.body));
    out.add(piece(moulding(-W / 2, W / 2, -H / 2, H / 2, 0.02, 0.009, 0.014), M.rim));
    out.add(piece([[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => rivet(x * (W / 2 - 0.02), y * (H / 2 - 0.02), 0.004).translate(0, 0, 0.008)), M.rim));
    const plan = drawing(W - 0.06, H - 0.06, 2600, 0.5, (g, w, h) => {
      const cx = w * 0.6, base = h * 0.9, u = h / 100;
      g.lineWidth = 0.42 * u;
      g.lineJoin = "round";
      const line = (...p: number[]) => {
        g.beginPath();
        for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
        g.stroke();
      };
      const both = (...p: number[]) => {
        line(...p.map((v, i) => (i % 2 ? base - v * u : cx + v * u)));
        line(...p.map((v, i) => (i % 2 ? base - v * u : cx - v * u)));
      };
      // the legs, the shaft, its decks
      both(17, 0, 9, 12, 5.4, 26, 4.2, 40, 3.5, 60, 3.2, 66);
      both(11, 0, 5, 11, 3, 20);
      line(cx - 22 * u, base, cx + 22 * u, base);
      for (const [y, r] of [[26, 8], [40, 6.4], [60, 5.6]]) {
        both(0, y, r, y, r * 0.8, y + 2.2, 0, y + 2.2);
      }
      for (let y = 4; y < 66; y += 2.4) line(cx - 1.5 * u, base - y * u, cx + 1.5 * u, base - y * u);
      // the cage and the crystal
      both(3.2, 66, 6, 70, 6.2, 75, 3.4, 81, 0, 84);
      both(1.8, 66.5, 3, 72, 2.2, 79, 0, 84);
      g.beginPath();
      g.moveTo(cx, base - 81 * u);
      g.lineTo(cx + 2.4 * u, base - 75 * u);
      g.lineTo(cx, base - 68.5 * u);
      g.lineTo(cx - 2.4 * u, base - 75 * u);
      g.fill();
      line(cx, base - 84 * u, cx, base - 88 * u);
      // the floors: a short rule and its number
      g.textAlign = "left";
      g.textBaseline = "middle";
      g.font = `700 ${4.6 * u}px ${fonts.label}`;
      for (const [y, n] of [[75, "99"], [61, "66"], [41, "33"], [5, "1"]] as const) {
        line(cx - (y < 10 ? 18 : 8) * u, base - y * u, w * 0.2, base - y * u);
        g.fillText(n, w * 0.03, base - y * u);
      }
      g.textAlign = "center";
      g.font = `400 ${5.6 * u}px ${fonts.display}`;
      g.fillText("ROSTIVO TOWER", w / 2, h * 0.958, w * 0.96);
    });
    plan.position.z = 0.0086;
    out.add(plan);
    return out;
  }

  /** The intercom, 0.13 × 0.2: a speaker behind its holes, a dead lamp, the word under it. */
  function intercom(): THREE.Group {
    const W = 0.13, H = 0.19, out = new THREE.Group();
    out.add(piece([slab(-W / 2, W / 2, -H / 2, H / 2, 0, 0.007)], M.body));
    out.add(piece(moulding(-W / 2, W / 2, -H / 2, H / 2, 0.014, 0.006, 0.011), M.rim));
    const ring = new THREE.TorusGeometry(0.046, 0.004, 8, 48).translate(0, 0.026, 0.008);
    const holes: THREE.BufferGeometry[] = [new THREE.CircleGeometry(0.0034, 12).translate(0, 0.026, 0.0078)];
    for (let k = 1; k < 5; k++)
      for (let i = 0; i < k * 6; i++) {
        const a = (i / (k * 6)) * Math.PI * 2;
        holes.push(new THREE.CircleGeometry(0.0034, 12).translate(Math.cos(a) * k * 0.0092, 0.026 + Math.sin(a) * k * 0.0092, 0.0078));
      }
    out.add(piece([ring], M.rim), piece(holes, M.black));
    out.add(piece([[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => rivet(x * (W / 2 - 0.012), y * (H / 2 - 0.012), 0.003).translate(0, 0, 0.007)), M.rim));
    const word = drawing(0.085, 0.024, 5200, 0.5, (g, w, h) => {
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `700 ${h * 0.72}px ${fonts.label}`;
      g.fillText("SPEAK", w / 2, h * 0.55, w * 0.9);
    });
    word.position.set(0, -0.056, 0.0078);
    out.add(word);
    return out;
  }

  /** The rating plate, 0.2 × 0.062. */
  function rating(): THREE.Group {
    const out = new THREE.Group();
    out.add(piece([slab(-0.1, 0.1, -0.031, 0.031, 0, 0.005)], M.rim));
    const text = drawing(0.19, 0.052, 4200, 0.52, (g, w, h) => {
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `400 ${h * 0.4}px ${fonts.display}`;
      g.fillText("99 FLOORS", w / 2, h * 0.3, w * 0.9);
      g.font = `700 ${h * 0.25}px ${fonts.label}`;
      g.fillText("13 PERSONS  1000 KG", w / 2, h * 0.75, w * 0.9);
    });
    text.position.z = 0.0056;
    out.add(text);
    return out;
  }

  /**
   * All that hangs round the buttons, about their panel's middle (x 0, the floor at y 0): the intercom on the
   * left, the tower's plan and the rating plate on the right, a rail with rivets over them, mouldings and
   * rivets along the wall's joints (every 0.3 m from x −0.4). The wall ends at `to`.
   */
  function buttonWall(trim: THREE.Material, to = 1.1): THREE.Group {
    const wall = new THREE.Group();
    const lines: THREE.BufferGeometry[] = [slab(-0.4, to, 1.735, 1.747, 0, 0.012), slab(-0.4, to, 1.79, 1.802, 0, 0.012)];
    for (const x of [-0.4, 0.2, 0.5, 0.8]) if (x < to) lines.push(...moulding(x + 0.028, x + 0.272, 0.9, 1.7, 0.03, 0.005, 0.005));
    const rivets: THREE.BufferGeometry[] = [];
    for (let x = -0.385; x < to; x += 0.1) rivets.push(rivet(x, 1.768, 0.0055));
    for (const x of [-0.1, 0.2, 0.5, 0.8])
      for (const s of [-0.013, 0.013]) if (x + s < to) for (let y = 0.87; y < 1.72; y += 0.12) rivets.push(rivet(x + s, y, 0.0036));
    const plan = towerPlan(), speak = intercom(), plate = rating();
    plan.position.set(0.35, 1.5, 0);
    speak.position.set(-0.25, 1.36, 0);
    plate.position.set(0.65, 1.6, 0);
    wall.add(piece(lines, trim), piece(rivets, trim), plan, speak, plate);
    return wall;
  }

  return { buttonWall };
}

export type Fittings = ReturnType<typeof createFittings>;
