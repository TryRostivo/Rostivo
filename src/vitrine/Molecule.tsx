import { useEffect, useRef } from 'react';
import { CPK, molecule, type El } from './data';

/* Ball-and-stick on Canvas2D: depth-sorted shaded spheres, two-tone cylinders, double bonds, depth fog.
   The attestation network assembles node by node, auto-rotates and can be dragged. */

const shade = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) =>
    Math.round(Math.max(0, Math.min(255, k >= 0 ? v + (255 - v) * k : v * (1 + k))));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
};
const FOG = '#153139';
const mixHex = (a: string, b: string, t: number) => {
  const p = parseInt(a.slice(1), 16);
  const q = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((p >> s) & 255) * (1 - t) + ((q >> s) & 255) * t);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0')}`;
};

export function MoleculeView({
  row,
  w,
  h,
  on,
  hideH,
}: {
  row: string;
  w: number;
  h: number;
  on: boolean;
  hideH?: boolean;
}) {
  const cv = useRef<HTMLCanvasElement>(null);
  const st = useRef({
    yaw: 0.6,
    pitch: -0.35,
    vyaw: 0.35,
    drag: null as null | { x: number; y: number; yaw: number; pitch: number },
    build: 0,
    row: '',
    hover: -1,
  });

  useEffect(() => {
    if (st.current.row !== row) {
      st.current.row = row;
      st.current.build = 0;
    }
  }, [row]);

  useEffect(() => {
    const c = cv.current;
    if (!c) return;
    const ctx = c.getContext('2d')!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = w * dpr;
    c.height = h * dpr;
    let raf = 0;
    let last = performance.now();
    const graph = molecule(row);
    const frame = (now: number) => {
      if (on) raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = st.current;
      if (!s.drag) s.yaw += s.vyaw * dt;
      s.build = !on ? 1 : Math.min(1, s.build + dt / 1.1);
      const mol = graph;
      const atoms = mol.atoms;
      // fit: max extent
      // fit: yaw spins about y, so the horizontal reach is the xz radius and the vertical reach is |y|
      let ext = 0;
      let exz = 0;
      let ey = 0;
      atoms.forEach((a) => {
        ext = Math.max(ext, Math.hypot(a.p[0], a.p[1], a.p[2]));
        exz = Math.max(exz, Math.hypot(a.p[0], a.p[2]));
        ey = Math.max(ey, Math.abs(a.p[1]));
      });
      const scale = Math.min((w / 2 - 12) / (exz + 0.6), (h / 2 - 12) / (ey + 1.2));
      const cy = Math.cos(s.yaw);
      const sy = Math.sin(s.yaw);
      const cp = Math.cos(s.pitch);
      const sp = Math.sin(s.pitch);
      const P = atoms.map((a) => {
        const [x0, y0, z0] = a.p;
        const x1 = x0 * cy + z0 * sy;
        const z1 = -x0 * sy + z0 * cy;
        const y2 = y0 * cp - z1 * sp;
        const z2 = y0 * sp + z1 * cp;
        const persp = 1 / (1 - z2 / (ext * 5.5));
        return { x: w / 2 + x1 * scale * persp, y: h / 2 - y2 * scale * persp, z: z2, k: persp };
      });
      const order = atoms.map((_, i) => i);
      // appear in index order (rings first, then substituents, then hydrogens)
      const shown = (i: number) =>
        Math.max(0, Math.min(1, s.build * (atoms.length + 8) - i * 0.85)) *
        (hideH && (atoms[i].el === 'H' || atoms[i].el === 'leaf') ? 0 : 1);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      // soft floor shadow
      const g = ctx.createRadialGradient(w / 2, h - 18, 4, w / 2, h - 18, w * 0.36);
      g.addColorStop(0, 'rgba(90,60,110,.16)');
      g.addColorStop(1, 'rgba(90,60,110,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(w / 2, h - 18, w * 0.36, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      // draw items back-to-front: bonds at their midpoint depth, atoms at theirs
      type It = { z: number; f: () => void };
      const items: It[] = [];
      const zmin = -ext;
      const fog = (z: number) => Math.max(0, Math.min(0.3, ((ext - z) / (2 * ext)) * 0.3));
      for (const [ia, ib, o] of mol.bonds) {
        const A = P[ia];
        const B = P[ib];
        const va = shown(ia);
        const vb = shown(ib);
        if (va <= 0 || vb <= 0) continue;
        items.push({
          z: (A.z + B.z) / 2 - 0.01,
          f: () => {
            const mx = (A.x + B.x) / 2;
            const my = (A.y + B.y) / 2;
            const dx = B.x - A.x;
            const dy = B.y - A.y;
            const L = Math.hypot(dx, dy) || 1;
            const nx = -dy / L;
            const ny = dx / L;
            const fz = fog((A.z + B.z) / 2);
            const width = 0.047 * scale * ((A.k + B.k) / 2) * Math.min(va, vb);
            const offs = o === 2 ? [-0.6, 0.6] : [0];
            const half = (x0: number, y0: number, x1: number, y1: number, el: El) => {
              const col = mixHex(el === 'H' ? '#c9ced6' : CPK[el].c, FOG, fz);
              for (const off of offs) {
                const ox = nx * off * width * 1.25;
                const oy = ny * off * width * 1.25;
                const ww = o === 2 ? width * 0.62 : width;
                ctx.lineCap = 'round';
                ctx.strokeStyle = shade(col, -0.35);
                ctx.lineWidth = ww;
                ctx.beginPath();
                ctx.moveTo(x0 + ox, y0 + oy);
                ctx.lineTo(x1 + ox, y1 + oy);
                ctx.stroke();
                ctx.strokeStyle = shade(col, 0.28);
                ctx.lineWidth = ww * 0.38;
                ctx.beginPath();
                ctx.moveTo(x0 + ox - nx * ww * 0.16, y0 + oy - ny * ww * 0.16);
                ctx.lineTo(x1 + ox - nx * ww * 0.16, y1 + oy - ny * ww * 0.16);
                ctx.stroke();
              }
            };
            half(A.x, A.y, mx, my, atoms[ia].el);
            half(mx, my, B.x, B.y, atoms[ib].el);
          },
        });
      }
      atoms.forEach((a, i) => {
        const v = shown(i);
        if (v <= 0) return;
        const p = P[i];
        items.push({
          z: p.z,
          f: () => {
            const pop = v < 1 ? 1 + Math.sin(v * Math.PI) * 0.35 : 1;
            const r = CPK[a.el].r * scale * 1.4 * p.k * v * pop;
            const base = mixHex(CPK[a.el].c, FOG, fog(p.z));
            const gr = ctx.createRadialGradient(p.x - r * 0.38, p.y - r * 0.42, r * 0.08, p.x, p.y, r);
            gr.addColorStop(0, shade(base, 0.75));
            gr.addColorStop(0.35, shade(base, 0.12));
            gr.addColorStop(0.85, shade(base, -0.28));
            gr.addColorStop(1, shade(base, -0.5));
            ctx.fillStyle = gr;
            ctx.beginPath();
            ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
            ctx.fill();
            if (s.hover === i) {
              ctx.strokeStyle = '#ffdb92';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(p.x, p.y, r + 3, 0, Math.PI * 2);
              ctx.stroke();
            }
          },
        });
      });
      void zmin;
      items.sort((a, b) => a.z - b.z).forEach((it) => it.f());
      // hit test for hover (front-most atom under the pointer)
      (c as unknown as { __hit?: (x: number, y: number) => number }).__hit = (x, y) => {
        let best = -1;
        let bz = -1e9;
        order.forEach((i) => {
          const p = P[i];
          const r = CPK[atoms[i].el].r * scale * 1.4 * p.k + 3;
          if ((x - p.x) ** 2 + (y - p.y) ** 2 < r * r && p.z > bz && shown(i) > 0.9) {
            bz = p.z;
            best = i;
          }
        });
        return best;
      };
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [on, w, h, row, hideH]);

  const local = (e: React.PointerEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const k = r.width / w;
    return [(e.clientX - r.left) / k, ((e.clientY - r.top) * h) / r.height] as const;
  };
  return (
    <canvas
      ref={cv}
      width={w}
      height={h}
      className="block cursor-grab touch-none active:cursor-grabbing"
      style={{ width: '100%', height: '100%' }}
      aria-label="Drag to rotate the score verification network"
      onPointerDown={(e) => {
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
        const s = st.current;
        s.drag = { x: e.clientX, y: e.clientY, yaw: s.yaw, pitch: s.pitch };
      }}
      onPointerMove={(e) => {
        const s = st.current;
        if (s.drag) {
          s.yaw = s.drag.yaw + (e.clientX - s.drag.x) * 0.012;
          s.pitch = Math.max(-1.3, Math.min(1.3, s.drag.pitch + (e.clientY - s.drag.y) * 0.012));
          return;
        }
        const [x, y] = local(e);
        const hit = (cv.current as unknown as { __hit?: (x: number, y: number) => number })?.__hit;
        s.hover = hit ? hit(x, y) : -1;
      }}
      onPointerCancel={() => void (st.current.drag = null)}
      onPointerUp={() => void (st.current.drag = null)}
      onPointerLeave={() => void (st.current.hover = -1)}
    />
  );
}
