// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The entrance"

/**
 * The loading's picture, flat 2D, drawn in a worker (`picture.worker.ts`) so it moves while the page's main
 * thread builds the 3D scene: the moon, the site's tower, two rows of houses. Everything is a function of
 * the entrance's time. No DOM and no fonts here (the tower's labels are outlines).
 */
import { DIGITS } from "./digits";
import { clamp01, ENTRANCE, glide, lerp, smooth, span, type View } from "./timeline";

export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

const TAU = Math.PI * 2;
// (a canvas takes no CSS variables: the same inks as --raw-color-ink-950, -plate-panel, -plate-bar, -tower-500)
const INK = "#031116", PAPER = "#f6ead4", SIGNAL = "#efbc74", GOLD = "#d6a45d", GLOW = "#ffe9ae", DARK = "#0d0d0d", CRATER = "#cfcdc4";
const THIN = "rgb(236 235 230 / 0.34)";
const hash = (n: number): number => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/* ---------------- the moon: two perfect circles; `cover` 0 = full, 1 = exactly the logo's crescent ---------------- */
// (the logo's moon in its 100-unit box: the outer circle r 52, the inner r 41, through the same two points)
const centre = (r: number): [number, number] => {
  const [x1, y1, x2, y2] = [70.5, 3.2, 98.5, 29.5];
  const dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy), h = Math.sqrt(r * r - (d * d) / 4);
  return [(x1 + x2) / 2 - (dy * h) / d, (y1 + y2) / 2 + (dx * h) / d];
};
const OUTER = centre(52), INNER = centre(41);
/** The moon's centre in the logo's box (cap height 100). */
export const LOGO_MOON = { x: OUTER[0], y: OUTER[1], r: 52 };
const SHADE_R = 41 / 52;
const SX = (INNER[0] - OUTER[0]) / 52, SY = (INNER[1] - OUTER[1]) / 52, FAR = Math.hypot(SX, SY);
const shade = (cover: number) => {
  const d = lerp(1 + SHADE_R + 0.02, FAR, cover);
  return { x: (SX / FAR) * d, y: (SY / FAR) * d };
};
// (all on the side the shadow takes: the crescent ends up clean)
const CRATERS = [[0.36, -0.42, 0.2], [0.62, -0.02, 0.11], [0.02, -0.7, 0.1], [0.2, 0.02, 0.085], [-0.08, -0.34, 0.06]];

function moon(g: Ctx, x: number, y: number, R: number, cover: number) {
  const s = shade(cover), d = Math.hypot(s.x, s.y), r = SHADE_R;
  g.beginPath();
  if (d >= 1 + r) g.arc(x, y, R, 0, TAU);
  else {
    const a = Math.atan2(s.y, s.x);
    const h = Math.acos(Math.min(1, Math.max(-1, (d * d + 1 - r * r) / (2 * d))));
    const i = Math.acos(Math.min(1, Math.max(-1, (d * d + r * r - 1) / (2 * d * r))));
    g.arc(x, y, R, a + h, a - h + TAU); // the moon's own edge
    g.arc(x + s.x * R, y + s.y * R, r * R, a + Math.PI + i, a + Math.PI - i, true); // the shadow's edge, back
    g.closePath();
  }
  g.fillStyle = PAPER;
  g.fill();
  if (R < 24) return;
  g.save();
  g.clip();
  g.fillStyle = CRATER;
  for (const [cx, cy, cr] of CRATERS) {
    g.beginPath();
    g.arc(x + cx * R, y + cy * R, cr * R, 0, TAU);
    g.fill();
  }
  g.restore();
}

/**
 * How much has loaded, in the screen's top left corner, where the logo comes afterwards: the share of the
 * tower the light has climbed. `of`: the type's size, a share of the screen's width and height, whichever is
 * less, within `min` … `max` px; the rest in the type's size. Every figure after the first keeps a place of one
 * width, so the number does not jump as it counts. On a phone (`ofTall`, `minTall`) a little smaller: at 0.24 of
 * its width it stood too big there.
 */
const COUNT = { of: [0.24, 0.17], ofTall: 0.19, min: 76, minTall: 60, max: 180, place: 0.64, sign: 0.6, gap: 0.04, left: 0.04, top: 0.62 };
const figure = new Map<string, Path2D>();
function count(g: Ctx, x: number, y: number, size: number, value: number, alpha: number) {
  if (alpha <= 0) return;
  const print = (c: string, at: number, k: number) => {
    let path = figure.get(c);
    if (!path) figure.set(c, (path = new Path2D(DIGITS[c].d)));
    g.save();
    g.translate(x + (at - COUNT.left) * size, y + COUNT.top * size);
    g.scale(size * k, size * k);
    g.fill(path);
    g.restore();
  };
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = PAPER;
  let at = 0;
  const figures = [...String(Math.round(value * 100))];
  figures.forEach((c, i) => {
    const w = DIGITS[c].w;
    // (a leading 1 is narrow: in a full place it stood apart from the next figure)
    const place = i === 0 && c === "1" && figures.length > 1 ? w : COUNT.place;
    print(c, i === 0 ? at : at + (place - w) / 2, 1);
    at += place;
  });
  print("%", at + COUNT.gap, COUNT.sign);
  g.restore();
}

/* ---------------- the tower: the site's own, flat; units are px of the hero's picture, x from its axis ---------------- */
interface Tier {
  y: number;
  to: number;
  /** Half width at the top, at the bottom, of the tiles' band. */
  a: number;
  b: number;
  w: number;
  tile: number;
  from: number;
  set: string[];
  collar?: [number, number];
}
const TIERS: Tier[] = [
  { y: 36, to: 157, a: 24, b: 26, w: 13, tile: 26, from: 47, set: ["19", "eye", "diamond", "bars"] },
  { y: 157, to: 505, a: 31, b: 34, w: 16, tile: 30, from: 203, set: ["diamond", "eye", "diamond", "bars", "rings", "bars", "rings", "hatch", "45", "19"], collar: [36, 48] },
  // (the shaft runs on below the screen: its foot never shows)
  { y: 505, to: 2100, a: 42, b: 66, w: 23, tile: 46, from: 584, set: Array.from({ length: 32 }, (_, i) => ["N.01", "eye", "hatch", "rings", "diamond", "eye", "bars"][i % 7]), collar: [52, 62] },
];
const TOP = -232, BASE = 900, LAMP = -58;
const TILES = TIERS.flatMap((t) => t.set.map((s, i) => ({ s, y: t.from + (i + 0.5) * t.tile, d: t.tile, w: t.w })));

/** The tiles' labels as outlines (Cinzel Decorative 700, centred on 0, a unit = the tile's width). */
const LABELS: Record<string, string> = {
  19: "M-0.214 0.163L-0.214 0.163L-0.214-0.102Q-0.214-0.118-0.230-0.127L-0.230-0.127Q-0.237-0.131-0.246-0.131L-0.246-0.131L-0.257-0.131L-0.257-0.137L-0.088-0.137L-0.088-0.131L-0.100-0.131Q-0.117-0.131-0.126-0.117L-0.126-0.117Q-0.131-0.109-0.131-0.102L-0.131-0.102L-0.131 0.163Q-0.131 0.181-0.115 0.190L-0.115 0.190Q-0.108 0.194-0.100 0.194L-0.100 0.194L-0.088 0.194L-0.088 0.199L-0.257 0.199L-0.257 0.194L-0.245 0.194Q-0.233 0.194-0.223 0.185Q-0.214 0.176-0.214 0.163ZM0.097 0.075L0.097 0.075Q0.120 0.075 0.136 0.059L0.136 0.059L0.140 0.064Q0.130 0.080 0.112 0.092L0.112 0.092Q0.087 0.108 0.057 0.108L0.057 0.108Q0.022 0.108-0.008 0.085L-0.008 0.085Q-0.025 0.073-0.036 0.048Q-0.046 0.024-0.046-0.008L-0.046-0.008Q-0.046-0.069-0.008-0.106L-0.008-0.106Q0.031-0.143 0.102-0.143Q0.174-0.143 0.213-0.099Q0.253-0.056 0.253 0.032L0.253 0.032Q0.253 0.141 0.191 0.210L0.191 0.210Q0.161 0.244 0.116 0.261Q0.072 0.277 0.022 0.277L0.022 0.277Q0.013 0.277 0.003 0.276L0.003 0.276L0.000 0.272Q0.078 0.249 0.116 0.202L0.116 0.202Q0.149 0.163 0.157 0.094L0.157 0.094Q0.160 0.065 0.160 0.027L0.160 0.027Q0.160-0.047 0.147-0.082Q0.134-0.116 0.100-0.116L0.100-0.116Q0.078-0.116 0.064-0.102L0.064-0.102Q0.040-0.077 0.040-0.019L0.040-0.019Q0.040 0.068 0.087 0.074L0.087 0.074Q0.092 0.075 0.097 0.075Z",
  45: "M-0.015 0.136L-0.064 0.136L-0.064 0.220Q-0.063 0.238-0.046 0.247L-0.046 0.247Q-0.040 0.250-0.032 0.250L-0.032 0.250L-0.027 0.250L-0.026 0.255L-0.185 0.255L-0.185 0.250L-0.179 0.250Q-0.166 0.250-0.157 0.241Q-0.148 0.233-0.148 0.220L-0.148 0.220L-0.148 0.136L-0.325 0.136L-0.325 0.131L-0.069-0.145L-0.064-0.145L-0.064 0.088L-0.039 0.088Q-0.025 0.088-0.018 0.084Q-0.011 0.080-0.005 0.070L-0.005 0.070L0.001 0.070L-0.015 0.136ZM-0.251 0.088L-0.148 0.088L-0.148-0.022L-0.251 0.088ZM0.159 0.003L0.159 0.003Q0.207 0.003 0.241 0.025L0.241 0.025Q0.295 0.058 0.295 0.126L0.295 0.126Q0.295 0.163 0.280 0.192Q0.264 0.221 0.242 0.239L0.242 0.239Q0.183 0.285 0.102 0.285L0.102 0.285Q0.061 0.285 0.032 0.272L0.032 0.272L0.034 0.267Q0.035 0.267 0.043 0.267Q0.051 0.267 0.070 0.263Q0.089 0.259 0.112 0.249Q0.136 0.239 0.155 0.225Q0.175 0.211 0.189 0.189L0.189 0.189Q0.204 0.164 0.204 0.135Q0.204 0.106 0.185 0.085L0.185 0.085Q0.164 0.063 0.127 0.063Q0.091 0.063 0.053 0.076L0.053 0.076L0.048 0.074L0.093-0.117L0.237-0.128Q0.268-0.128 0.282-0.156L0.282-0.156L0.288-0.156L0.266-0.063L0.110-0.051L0.094 0.012Q0.129 0.003 0.159 0.003Z",
  "N.01": "M-0.045 0.176Q-0.039 0.180-0.032 0.183Q-0.024 0.186-0.017 0.187Q-0.010 0.188-0.002 0.188Q0.007 0.188 0.016 0.186L0.016 0.186L0.017 0.190Q-0.003 0.200-0.023 0.200L-0.023 0.200Q-0.071 0.200-0.120 0.147L-0.120 0.147L-0.290-0.034L-0.290 0.114Q-0.290 0.123-0.284 0.129Q-0.277 0.135-0.268 0.135L-0.268 0.135L-0.261 0.135L-0.261 0.139L-0.370 0.139L-0.370 0.135L-0.364 0.135Q-0.355 0.135-0.348 0.129Q-0.342 0.123-0.342 0.113L-0.342 0.113L-0.342-0.089Q-0.359-0.109-0.368-0.117Q-0.377-0.125-0.384-0.131Q-0.391-0.136-0.398-0.140L-0.398-0.140Q-0.413-0.148-0.422-0.150Q-0.431-0.151-0.439-0.151Q-0.447-0.151-0.457-0.148L-0.457-0.148L-0.458-0.151Q-0.438-0.163-0.418-0.163L-0.418-0.163Q-0.372-0.163-0.321-0.109L-0.321-0.109L-0.161 0.062L-0.161-0.088Q-0.161-0.097-0.167-0.103Q-0.174-0.110-0.183-0.110L-0.183-0.110L-0.189-0.110L-0.189-0.113L-0.080-0.113L-0.080-0.110L-0.087-0.110Q-0.096-0.110-0.103-0.103Q-0.109-0.097-0.109-0.088L-0.109-0.088L-0.109 0.117L-0.104 0.123Q-0.102 0.125-0.097 0.130Q-0.093 0.135-0.089 0.139Q-0.085 0.143-0.080 0.148Q-0.074 0.154-0.069 0.159Q-0.064 0.163-0.058 0.168Q-0.051 0.173-0.045 0.176ZM-0.015 0.135Q-0.022 0.142-0.033 0.142Q-0.044 0.142-0.051 0.135Q-0.059 0.127-0.059 0.116Q-0.059 0.106-0.051 0.098Q-0.044 0.090-0.033 0.090Q-0.022 0.090-0.015 0.098Q-0.007 0.106-0.007 0.116Q-0.007 0.127-0.015 0.135ZM0.041-0.052Q0.070-0.082 0.120-0.082Q0.170-0.082 0.199-0.052Q0.228-0.021 0.228 0.031Q0.228 0.083 0.199 0.113Q0.170 0.144 0.120 0.144L0.120 0.144Q0.087 0.144 0.063 0.130Q0.038 0.116 0.025 0.091Q0.012 0.065 0.012 0.031L0.012 0.031Q0.012-0.021 0.041-0.052ZM0.148-0.055Q0.136-0.067 0.120-0.067Q0.104-0.067 0.093-0.055L0.093-0.055Q0.068-0.031 0.068 0.031L0.068 0.031Q0.068 0.076 0.082 0.102Q0.096 0.129 0.120 0.129Q0.144 0.129 0.159 0.102Q0.173 0.076 0.173 0.031L0.173 0.031Q0.173-0.031 0.148-0.055L0.148-0.055ZM0.287 0.116L0.287 0.116L0.287-0.055Q0.287-0.065 0.276-0.071L0.276-0.071Q0.272-0.074 0.266-0.074L0.266-0.074L0.259-0.074L0.259-0.077L0.368-0.077L0.368-0.074L0.360-0.074Q0.349-0.074 0.343-0.064L0.343-0.064Q0.340-0.060 0.340-0.055L0.340-0.055L0.340 0.116Q0.340 0.127 0.350 0.133L0.350 0.133Q0.355 0.135 0.360 0.135L0.360 0.135L0.368 0.135L0.368 0.139L0.259 0.139L0.259 0.135L0.267 0.135Q0.275 0.135 0.281 0.129Q0.287 0.124 0.287 0.116Z",
};
const label = new Map<string, Path2D>();
const SIGNS: Record<string, (g: Ctx, ink: string) => void> = {
  diamond: (g) => {
    g.beginPath();
    g.moveTo(0, -0.36);
    g.lineTo(0.22, 0);
    g.lineTo(0, 0.36);
    g.lineTo(-0.22, 0);
    g.fill();
  },
  eye: (g, ink) => {
    g.beginPath();
    g.moveTo(-0.4, 0);
    g.quadraticCurveTo(0, -0.42, 0.4, 0);
    g.quadraticCurveTo(0, 0.42, -0.4, 0);
    g.fill();
    g.fillStyle = ink;
    g.beginPath();
    g.arc(0, 0, 0.12, 0, TAU);
    g.fill();
  },
  bars: (g) => [0.3, 0.5, 0.38, 0.7, 0.55].forEach((h, i) => g.fillRect(-0.36 + i * 0.155, 0.36 - h, 0.09, h)),
  rings: (g) => {
    g.lineWidth = 0.06;
    for (const r of [0.1, 0.23, 0.36]) {
      g.beginPath();
      g.arc(0, 0, r, 0, TAU);
      g.stroke();
    }
  },
  hatch: (g) => {
    g.save();
    g.beginPath();
    g.rect(-0.4, -0.36, 0.8, 0.72);
    g.clip();
    g.lineWidth = 0.085;
    g.beginPath();
    for (let i = -5; i < 6; i++) {
      g.moveTo(i * 0.2 - 0.4, 0.4);
      g.lineTo(i * 0.2 + 0.4, -0.4);
    }
    g.stroke();
    g.restore();
  },
};

function shaft(g: Ctx, on: boolean) {
  const line = on ? INK : THIN;
  g.lineJoin = "miter";
  g.lineWidth = 1.5;
  g.strokeStyle = line;
  for (const t of TIERS) {
    const side = (a: [number, number], b: [number, number], fill: string) => {
      g.beginPath();
      g.moveTo(a[0], t.y);
      g.lineTo(a[1], t.y);
      g.lineTo(b[1], t.to);
      g.lineTo(b[0], t.to);
      g.closePath();
      g.fillStyle = fill;
      g.fill();
    };
    side([-t.a, t.a], [-t.b, t.b], on ? GOLD : DARK);
    if (on) side([t.w + 2, t.a], [t.w + 2, t.b], SIGNAL);
    g.beginPath();
    for (const s of [-1, 1]) {
      g.moveTo(s * t.a, t.y);
      g.lineTo(s * t.b, t.to);
      g.moveTo(s * (t.w + 2), t.y);
      g.lineTo(s * (t.w + 2), t.to);
    }
    g.stroke();
  }
  // collars: a wide lip, its taper, a half ring on each side
  for (const t of TIERS) {
    if (!t.collar) continue;
    const [w, h] = t.collar;
    g.beginPath();
    g.moveTo(-w, t.y);
    g.lineTo(w, t.y);
    g.lineTo(t.a, t.y + h);
    g.lineTo(-t.a, t.y + h);
    g.closePath();
    g.fillStyle = on ? SIGNAL : DARK;
    g.fill();
    g.stroke();
    g.beginPath();
    for (const s of [-1, 1]) {
      g.moveTo(s * w * 0.62, t.y + 5);
      g.lineTo(s * (t.w + 2), t.y + h);
    }
    g.stroke();
    g.save();
    g.lineWidth = on ? 3.5 : 1.5;
    g.strokeStyle = on ? GLOW : line;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.arc(s * (w - 6), t.y + h * 0.82, w * 0.33, s < 0 ? Math.PI * 0.62 : -Math.PI * 0.38, s < 0 ? Math.PI * 1.38 : Math.PI * 0.38);
      g.stroke();
    }
    g.restore();
    g.fillStyle = on ? GLOW : "#1c1c1c";
    g.fillRect(-w, t.y - 4, w * 2, 4);
    g.strokeRect(-w, t.y - 4, w * 2, 4);
  }
}

// the crown, as on the site: a faceted cage (straight ribs, level hoops) round the crystal, a spire over it. [y, half width]
const CAGE = [[30, 22], [-4, 37], [-54, 47], [-102, 41], [-152, 21]];
const rib = (g: Ctx, f: number) => CAGE.forEach(([y, w], i) => (i ? g.lineTo(w * f, y) : g.moveTo(w * f, y)));
function crown(g: Ctx, on: boolean) {
  const line = on ? SIGNAL : THIN;
  const half = (left: boolean) => {
    g.beginPath();
    g.moveTo(0, LAMP - 58);
    g.lineTo(19, LAMP);
    g.lineTo(0, LAMP + 54);
    if (left) g.lineTo(-19, LAMP);
    g.closePath();
  };
  half(true);
  g.fillStyle = on ? GLOW : DARK;
  g.fill();
  if (on) {
    half(false);
    g.fillStyle = SIGNAL;
    g.fill();
  } else {
    g.lineWidth = 1.5;
    g.strokeStyle = line;
    g.stroke();
  }
  g.strokeStyle = line;
  g.lineJoin = "bevel";
  g.lineWidth = on ? 2.4 : 1.5;
  g.beginPath();
  for (const f of [-1, 1]) rib(g, f);
  for (const [y, w] of CAGE) {
    g.moveTo(-w, y);
    g.lineTo(w, y);
  }
  g.stroke();
  g.lineWidth = on ? 1.6 : 1;
  g.beginPath();
  for (const f of [-0.55, 0.55]) rib(g, f);
  g.stroke();
  g.beginPath();
  ([[-21, -152], [-5, -166], [-1.2, TOP], [1.2, TOP], [5, -166], [21, -152]] as const).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fillStyle = on ? SIGNAL : DARK;
  g.fill();
  g.lineWidth = 1.5;
  if (!on) g.stroke();
  g.fillStyle = on ? GLOW : "#1c1c1c";
  g.fillRect(-30, 30, 60, 6);
  g.strokeStyle = on ? INK : line;
  g.strokeRect(-30, 30, 60, 6);
}

interface Cam {
  x: number;
  y: number;
  s: number;
}
/** How far the tower's dark silhouette stands out round it. */
const EDGE = 4;
/** The share of the light's way that is the shaft; the rest is the crown. */
const SHAFT = 0.8;
/** `level`: how high the light stands (0 the ground … 1 the spire's tip); the tiles light one by one. */
function tower(g: Ctx, cam: Cam, level: number) {
  g.save();
  g.translate(cam.x, cam.y);
  g.scale(cam.s, cam.s);
  g.fillStyle = INK;
  for (const t of TIERS) {
    const w = t.collar ? t.collar[0] : t.a;
    g.fillRect(-w - EDGE, t.y - 4 - EDGE, (w + EDGE) * 2, (t.collar ? t.collar[1] : 0) + 4 + EDGE);
    g.beginPath();
    g.moveTo(-t.a - EDGE, t.y);
    g.lineTo(t.a + EDGE, t.y);
    g.lineTo(t.b + EDGE, t.to);
    g.lineTo(-t.b - EDGE, t.to);
    g.fill();
  }
  g.beginPath();
  CAGE.forEach(([y, w], i) => (i ? g.lineTo(w + EDGE, y) : g.moveTo(w + EDGE, y)));
  for (const [y, w] of [...CAGE].reverse()) g.lineTo(-w - EDGE, y);
  g.fill();

  const y = level < SHAFT ? lerp(BASE, 30, level / SHAFT) : lerp(30, TOP, (level - SHAFT) / (1 - SHAFT));
  shaft(g, false);
  crown(g, false);
  if (level > 0) {
    g.save();
    g.beginPath();
    g.rect(-90, y, 180, 2200);
    g.clip();
    shaft(g, true);
    if (level > SHAFT) crown(g, true);
    g.restore();
  }
  for (const t of TILES) {
    if ((t.y - t.d) * cam.s + cam.y > bottom) continue; // (below the screen)
    const lit = smooth(clamp01((t.y + t.d / 2 - y) / t.d)), on = lit > 0.5, w = t.w * 2;
    const flip = on && (t.s === "bars" || t.s === "N.01"); // (some are dark on light, as on the site)
    g.save();
    g.translate(0, t.y);
    g.fillStyle = flip ? GLOW : INK;
    g.fillRect(-t.w, -t.d / 2 + 1, w, t.d - 2);
    g.globalAlpha = lerp(0.22, 1, lit);
    g.fillStyle = g.strokeStyle = flip ? INK : on ? GLOW : PAPER;
    g.scale(w, w);
    const sign = SIGNS[t.s];
    if (sign) sign(g, flip ? GLOW : INK);
    else {
      let path = label.get(t.s);
      if (!path) label.set(t.s, (path = new Path2D(LABELS[t.s])));
      g.fill(path);
    }
    g.restore();
  }
  g.restore();
}
let bottom = Infinity; // the screen's bottom edge (px)

/* ---------------- the houses below: two rows, the same on every load ---------------- */
/** How many of their windows ever light. */
const LIT_SHARE = 0.15;
interface House {
  x: number;
  w: number;
  h: number;
  cap: number;
  s: number;
  windows: { x: number; y: number; at: number; tone: number }[];
}
function houses(W: number, H: number): House[][] {
  const u = Math.max(26, W / 44), s = u * 0.5;
  return [0, 1].map((row) => {
    const list: House[] = [];
    let x = -u * 2, i = row * 60 + 1;
    while (x < W + u * 2) {
      const n = 3 + Math.round(hash(i * 3.1) * 3), w = n * s, mid = Math.abs(x + w / 2 - W / 2) / (W / 2);
      const share = row ? 0.1 + hash(i * 5.7) * 0.11 : 0.19 + hash(i * 5.7) * 0.15;
      const h = Math.round((H * share * (0.72 + 0.5 * mid)) / (s * 1.3)) * s * 1.3;
      const windows: House["windows"] = [];
      for (let j = 0; (j + 1) * s * 1.3 < h; j++) {
        for (let c = 0; c < n; c++) {
          const q = i * 31 + j * 7.7 + c * 3.3;
          if (hash(q) < LIT_SHARE) windows.push({ x: c * s + s * 0.29, y: s * 0.55 + j * s * 1.3, at: clamp01(0.06 + 0.86 * hash(q + 9) ** 0.8), tone: hash(q + 21) });
        }
      }
      list.push({ x, w, h, cap: Math.floor(hash(i * 7.3) * 4), s, windows });
      x += w;
      i++;
    }
    return list;
  });
}
function outline(g: Ctx, { w, h, cap, s }: House) {
  const c = s * 0.6;
  const points: [number, number][] =
    cap === 1 ? [[0, -h], [c, -h], [c, -h - c], [2 * c, -h - c], [2 * c, -h - 2 * c], [w - 2 * c, -h - 2 * c], [w - 2 * c, -h - c], [w - c, -h - c], [w - c, -h], [w, -h]]
    : cap === 2 ? [[0, -h], [w / 2 - 1, -h], [w / 2 - 1, -h - s * 1.8], [w / 2 + 1, -h - s * 1.8], [w / 2 + 1, -h], [w, -h]]
    : cap === 3 ? [[0, -h], [w, -h - s * 0.9]]
    : [[0, -h], [w, -h]];
  g.beginPath();
  g.moveTo(0, 0);
  for (const [x, y] of points) g.lineTo(x, y);
  g.lineTo(w, 0);
  g.closePath();
}

/* ---------------- the picture ---------------- */
/** The camera that lays the flat tower on the hero's own. */
const heroCam = (W: number, H: number): Cam => {
  if (W / H <= 0.8) {
    const s = Math.max(W / 1170, H / 2532);
    return { x: W / 2, y: H / 2 - 1349 * s, s: s * 1.695 };
  }
  const s = Math.max(W / 2560, H / 1440);
  return { x: W / 2, y: H / 2 - 720 * s, s };
};
/** The whole tower on the screen: its tip at `top`, its foot at `foot` (shares of the height). */
const wholeCam = (W: number, H: number, top: number, foot: number): Cam => {
  const s = (H * (foot - top)) / (BASE - TOP);
  return { x: W / 2, y: H * top - TOP * s, s };
};

export interface Picture {
  resize(view: View): void;
  /** The whole picture at `t` ms of the entrance. */
  frame(t: number): void;
  /** The finished loading, still (reduced motion). */
  still(): void;
}

/** `g` the screen's context, `sheet` a spare one the moon is cut on (both sized here). */
export function createPicture(g: Ctx, sheet: Ctx): Picture {
  let W = 0, H = 0, R = 0, peak = 0, floor = 0, type = 0;
  let view: View;
  let from: Cam, to: Cam;
  let town: House[][] = [];

  function resize(next: View) {
    view = next;
    W = next.w;
    H = next.h;
    for (const c of [g, sheet]) {
      c.canvas.width = Math.round(W * next.dpr);
      c.canvas.height = Math.round(H * next.dpr);
      c.setTransform(next.dpr, 0, 0, next.dpr, 0, 0);
    }
    const phone = W < H;
    bottom = H;
    R = Math.min(H * 0.2, W * 0.34);
    type = phone
      ? Math.min(Math.max(Math.min(W * COUNT.ofTall, H * COUNT.of[1]), COUNT.minTall), COUNT.max)
      : Math.min(Math.max(Math.min(W * COUNT.of[0], H * COUNT.of[1]), COUNT.min), COUNT.max);
    from = wholeCam(W, H, phone ? 0.24 : 0.17, phone ? 1 : 1.06);
    to = heroCam(W, H);
    peak = from.y + LAMP * from.s;
    floor = clamp01((BASE - (H - from.y) / from.s) / (BASE - 30)) * SHAFT; // the light starts at the screen's bottom edge
    town = houses(W, H);
  }

  /** `p`: how far the evening has gone (windows lit); `near`: the camera comes up, the houses go down. */
  function paintTown(p: number, near: number) {
    const z = lerp(1, 1.9, near), y = H + 2 + H * 0.8 * near;
    town.forEach((row, r) => {
      for (const b of row) {
        const x = W / 2 + (b.x - W / 2) * z;
        if (x > W || x + b.w * z < 0) continue;
        g.save();
        g.translate(x, y);
        g.scale(z, z);
        outline(g, b);
        g.fillStyle = r ? "#0e0e0e" : "#061b20";
        g.fill();
        g.lineWidth = 1 / z;
        g.strokeStyle = r ? "rgb(236 235 230 / 0.2)" : "rgb(236 235 230 / 0.13)";
        g.stroke();
        for (const o of b.windows) {
          const on = (p - o.at) / 0.05;
          if (on <= 0) continue;
          g.globalAlpha = Math.min(1, on) * (r ? 1 : 0.72);
          g.fillStyle = o.tone < 0.66 ? SIGNAL : o.tone < 0.9 ? GOLD : GLOW;
          g.fillRect(o.x, -b.h + o.y, b.s * 0.42, b.s * 0.62);
        }
        g.restore();
      }
    });
  }
  /** What is drawn is cut out of the dark: the page is behind it. */
  function cut(c: Ctx, draw: () => void) {
    c.save();
    c.globalCompositeOperation = "destination-out";
    c.fillStyle = "#000";
    draw();
    c.restore();
  }
  const disc = (x: number, y: number, r: number) => {
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
  };

  function frame(t: number, risen?: number) {
    const T = ENTRANCE, { logo } = view;
    const x0 = span(t, T.rise), p = risen ?? smooth(1 - (1 - x0) ** 1.35);
    const light = risen ?? smooth(span(t, T.light));
    const near = smooth(span(t, T.near)), go = glide(span(t, T.go));
    const cam: Cam = { x: lerp(from.x, to.x, near), y: lerp(from.y, to.y, near), s: from.s * (to.s / from.s) ** near };
    const cover = smooth(span(t, T.open)), s = shade(cover), whole = smooth(span(cover, [0.75, 1])), open = t > T.open[0];
    const x = lerp(W / 2, logo.x, go), y = lerp(lerp(H * 0.98, peak, p), logo.y, go);
    const r = R * (logo.r / R) ** smooth(span(t, T.go)), hole = lerp(R, Math.hypot(W - logo.x, H - logo.y) + 4, go);

    g.clearRect(0, 0, W, H);
    g.globalAlpha = 1;
    g.fillStyle = INK;
    g.fillRect(0, 0, W, H);
    g.lineWidth = 1.5;
    g.strokeStyle = PAPER;
    for (let i = 1; i <= 4; i++) {
      g.globalAlpha = smooth(span(p, [0.2 * i - 0.1, 0.2 * i + 0.15])) * (0.4 - i * 0.075) * (1 - 0.7 * go);
      disc(x, y, hole * (1 + i * 0.28 * (1 - 0.45 * go)));
      g.stroke();
    }
    g.globalAlpha = 1;
    if (!open) moon(g, x, y, r, 0); // (until its window opens the moon is behind the houses)
    if (near < 1) paintTown(p, near);
    tower(g, cam, lerp(floor, 1, light));
    if (!open) {
      // (not on the still picture: it stands finished from the start, whatever has loaded)
      if (risen === undefined) count(g, view.corner.x, view.corner.y, type, light, 1 - smooth(span(t, T.count)));
      return;
    }

    // first only the moon's shadow is a window, then the whole disc
    if (whole < 1) {
      cut(g, () => {
        disc(x, y, hole);
        g.clip();
        disc(x + s.x * r, y + s.y * r, SHADE_R * r);
        g.fill();
      });
    }
    if (whole > 0) {
      cut(g, () => {
        g.globalAlpha = whole;
        disc(x, y, hole);
        g.fill();
      });
    }
    g.lineWidth = 2;
    g.strokeStyle = PAPER;
    g.globalAlpha = cover;
    disc(x, y, hole);
    g.stroke();
    g.globalAlpha = 1;
    // the moon passes behind the tower, the drawn one and the real one alike
    if (x + r > W / 2 - 64 * cam.s) {
      sheet.clearRect(0, 0, W, H);
      moon(sheet, x, y, r, cover);
      cut(sheet, () => tower(sheet, cam, 1));
      g.drawImage(sheet.canvas, 0, 0, W, H);
    } else moon(g, x, y, r, cover);
  }

  return { resize, frame, still: () => frame(0, 1) };
}
