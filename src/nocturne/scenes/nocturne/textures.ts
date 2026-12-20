// 📖 Docs: obsidian/frontend/nocturne-scenes.md

/**
 * Procedural sign / screen textures, drawn in two tones only (ink + paper):
 * the shaders read luminance, so colours here are just "dark" and "light".
 * Font families come in from `next/font` (their names are hashed).
 */
import * as THREE from "three";

export interface SceneFonts {
  /** Latin display face first, the Japanese one as its fallback. */
  display: string;
  /** Rounded bold label face. */
  label: string;
  /** The page's title face (the hero's, `--font-nocturne-display`): the services' title and cards. */
  title?: string;
  /** The page's caption face (the plates', `--font-nocturne-caption`): the services' cards. */
  caption?: string;
}

interface TextOptions {
  w?: number;
  h?: number;
  inverse?: boolean;
}

export interface Textures {
  hText(text: string, o?: TextOptions & { font?: string }): THREE.CanvasTexture;
  vText(text: string, o?: TextOptions): THREE.CanvasTexture;
  stripes(o?: { w?: number; h?: number; n?: number }): THREE.CanvasTexture;
  badge(text: string, sub?: string, o?: { w?: number; h?: number }): THREE.CanvasTexture;
  textureFor(name: string): THREE.CanvasTexture;
  /** Wait for the faces the canvases draw with (rejections are ignored). */
  ready(): Promise<void>;
}

const INK = "black";
const PAPER = "white";

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  if (!g) throw new Error("2D canvas unavailable");
  return [c, g];
}

function tex(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.flipY = false; // glTF UV convention (v = 0 at the top of the image)
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

function frame(g: CanvasRenderingContext2D, w: number, h: number, inset: number, lw: number, color: string) {
  g.strokeStyle = color;
  g.lineWidth = lw;
  g.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
}

/** Largest size (from maxH down) at which `text` fits `maxW`. `font` holds `{s}` for the size. */
function fitText(g: CanvasRenderingContext2D, text: string, font: string, maxW: number, maxH: number): number {
  // (the same answer as stepping down from maxH by 2, with 1–3 measures instead of up to ~90: the width
  //  grows with the size, so the steps above an estimate a few px over the fit are skipped — optimization
  //  pass 1, the tower atlas cost ~120 ms on a 4× slower phone)
  g.font = font.replace("{s}", String(maxH));
  const full = g.measureText(text).width;
  let size = maxH;
  if (full > maxW) {
    const skip = Math.floor((maxH - (maxH * maxW) / full - 4) / 2) * 2;
    if (skip > 0) {
      g.font = font.replace("{s}", String(maxH - skip));
      if (g.measureText(text).width > maxW) size = maxH - skip; // (else: not linear here — the full walk)
    }
  }
  do {
    g.font = font.replace("{s}", String(size));
    size -= 2;
  } while (g.measureText(text).width > maxW && size > 8);
  return size;
}

export function createTextures({ display: DISPLAY, label: LABEL }: SceneFonts): Textures {
  function hText(text: string, { w = 1024, h = 256, inverse = false, font = DISPLAY }: TextOptions & { font?: string } = {}) {
    const [c, g] = canvas(w, h);
    g.fillStyle = inverse ? PAPER : INK;
    g.fillRect(0, 0, w, h);
    frame(g, w, h, h * 0.07, h * 0.035, inverse ? INK : PAPER);
    g.fillStyle = inverse ? INK : PAPER;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const s = fitText(g, text, `400 {s}px ${font}`, w * 0.84, h * 0.62);
    g.font = `400 ${s}px ${font}`;
    g.fillText(text, w / 2, h / 2 + s * 0.04);
    return tex(c);
  }

  function vText(text: string, { w = 256, h = 1024, inverse = false }: TextOptions = {}) {
    const [c, g] = canvas(w, h);
    g.fillStyle = inverse ? PAPER : INK;
    g.fillRect(0, 0, w, h);
    frame(g, w, h, w * 0.08, w * 0.04, inverse ? INK : PAPER);
    g.fillStyle = inverse ? INK : PAPER;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const letters = [...text.replace(/ー/g, "丨")]; // long-vowel mark is vertical in tategaki
    const step = (h * 0.84) / letters.length;
    const size = Math.min(step * 0.92, w * 0.7);
    g.font = `400 ${size}px ${DISPLAY}`;
    letters.forEach((ch, i) => g.fillText(ch, w / 2, h * 0.08 + step * (i + 0.5)));
    return tex(c);
  }

  function stripes({ w = 512, h = 512, n = 9 }: { w?: number; h?: number; n?: number } = {}) {
    const [c, g] = canvas(w, h);
    g.fillStyle = PAPER;
    g.fillRect(0, 0, w, h);
    g.fillStyle = INK;
    for (let i = 0; i < n; i += 2) g.fillRect((i / n) * w, 0, w / n, h);
    return tex(c);
  }

  function badge(text: string, sub = "", { w = 1024, h = 768 }: { w?: number; h?: number } = {}) {
    const [c, g] = canvas(w, h);
    g.fillStyle = INK;
    g.fillRect(0, 0, w, h);
    g.fillStyle = PAPER;
    g.beginPath();
    g.arc(w * 0.3, h * 0.5, h * 0.36, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = INK;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `400 ${h * 0.3}px ${DISPLAY}`;
    g.fillText(text, w * 0.3, h * 0.52);
    g.fillStyle = PAPER;
    g.textAlign = "left";
    g.font = `800 ${h * 0.09}px ${LABEL}`;
    sub.split("\n").forEach((line, i) => g.fillText(line, w * 0.62, h * (0.38 + i * 0.14)));
    return tex(c);
  }

  function roadSign() {
    const [c, g] = canvas(256, 256);
    g.fillStyle = PAPER;
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = INK;
    g.beginPath();
    g.arc(128, 128, 112, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = PAPER;
    g.beginPath();
    g.moveTo(60, 128);
    g.lineTo(150, 60);
    g.lineTo(150, 100);
    g.lineTo(200, 100);
    g.lineTo(200, 156);
    g.lineTo(150, 156);
    g.lineTo(150, 196);
    g.closePath();
    g.fill();
    return tex(c);
  }

  /** Tower screens: a 4 × 8 atlas of tiny posters. */
  function towerAtlas() {
    const COLS = 4,
      ROWS = 8,
      CW = 256,
      CH = 256;
    const [c, g] = canvas(COLS * CW, ROWS * CH);
    const words = ["ROSTIVO", "DRAFT", "24/7", "R", "R", "99", "WEEKLY", "R.01", "R.02", "R.03", "R.04", "R.05", "5X", "SCORE", "SCORE", "PRO"];
    let k = 0;
    const cx = (x: number) => x + CW / 2;
    const cy = (y: number) => y + CH / 2;
    const designs: ((x: number, y: number) => void)[] = [
      // big word, inverted
      (x, y) => {
        g.fillStyle = PAPER;
        g.fillRect(x, y, CW, CH);
        g.fillStyle = INK;
        g.textAlign = "center";
        g.textBaseline = "middle";
        const w = words[k++ % words.length];
        const s = fitText(g, w, `400 {s}px ${DISPLAY}`, CW * 0.86, CH * 0.5);
        g.font = `400 ${s}px ${DISPLAY}`;
        g.fillText(w, cx(x), cy(y));
      },
      // circle target
      (x, y) => {
        g.fillStyle = INK;
        g.fillRect(x, y, CW, CH);
        g.strokeStyle = PAPER;
        for (let r = 18; r < 110; r += 22) {
          g.lineWidth = 9;
          g.beginPath();
          g.arc(cx(x), cy(y), r, 0, Math.PI * 2);
          g.stroke();
        }
      },
      // eye
      (x, y) => {
        g.fillStyle = INK;
        g.fillRect(x, y, CW, CH);
        g.fillStyle = PAPER;
        g.beginPath();
        g.ellipse(cx(x), cy(y), 104, 54, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = INK;
        g.beginPath();
        g.arc(cx(x), cy(y), 38, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = PAPER;
        g.beginPath();
        g.arc(cx(x) + 12, cy(y) - 12, 10, 0, Math.PI * 2);
        g.fill();
      },
      // diagonal stripes + label
      (x, y) => {
        g.save();
        g.beginPath();
        g.rect(x, y, CW, CH);
        g.clip();
        g.fillStyle = PAPER;
        g.fillRect(x, y, CW, CH);
        g.fillStyle = INK;
        for (let i = -CH; i < CW; i += 36) {
          g.beginPath();
          g.moveTo(x + i, y + CH);
          g.lineTo(x + i + 18, y + CH);
          g.lineTo(x + i + 18 + CH, y);
          g.lineTo(x + i + CH, y);
          g.fill();
        }
        g.fillStyle = INK;
        g.fillRect(x + 30, cy(y) - 34, CW - 60, 68);
        g.fillStyle = PAPER;
        g.font = `800 34px ${LABEL}`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(words[k++ % words.length], cx(x), cy(y) + 2);
        g.restore();
      },
      // crystal (the Core)
      (x, y) => {
        g.fillStyle = INK;
        g.fillRect(x, y, CW, CH);
        g.fillStyle = PAPER;
        g.beginPath();
        g.moveTo(cx(x), y + 22);
        g.lineTo(cx(x) + 58, cy(y));
        g.lineTo(cx(x), y + CH - 22);
        g.lineTo(cx(x) - 58, cy(y));
        g.closePath();
        g.fill();
        g.strokeStyle = INK;
        g.lineWidth = 6;
        g.beginPath();
        g.moveTo(cx(x), y + 22);
        g.lineTo(cx(x), y + CH - 22);
        g.moveTo(cx(x) - 58, cy(y));
        g.lineTo(cx(x) + 58, cy(y));
        g.stroke();
      },
      // tall number
      (x, y) => {
        g.fillStyle = INK;
        g.fillRect(x, y, CW, CH);
        g.strokeStyle = PAPER;
        g.lineWidth = 6;
        g.strokeRect(x + 14, y + 14, CW - 28, CH - 28);
        g.fillStyle = PAPER;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.font = `400 150px ${DISPLAY}`;
        g.fillText(String(7 + ((k++ * 13) % 92)), cx(x), cy(y) + 8);
      },
      // horizontal bars (equaliser)
      (x, y) => {
        g.fillStyle = PAPER;
        g.fillRect(x, y, CW, CH);
        g.fillStyle = INK;
        for (let i = 0; i < 9; i++) {
          const hh = 30 + ((i * 37 + k * 11) % 160);
          g.fillRect(x + 18 + i * 25, y + CH - 20 - hh, 16, hh);
        }
        k++;
      },
    ];
    for (let r = 0; r < ROWS; r++)
      for (let col = 0; col < COLS; col++) {
        designs[(r * 3 + col * 5) % designs.length](col * CW, r * CH);
        g.strokeStyle = INK;
        g.lineWidth = 8;
        g.strokeRect(col * CW + 4, r * CH + 4, CW - 8, CH - 8);
      }
    return tex(c);
  }

  /** Object name → its texture, drawn once per name (both towers' screens share one atlas). */
  const drawn = new Map<string, THREE.CanvasTexture>();
  function textureFor(name: string) {
    const key = name === "TWR_screens_L" ? "TWR_screens_F" : name;
    let t = drawn.get(key);
    if (!t) drawn.set(key, (t = drawTexture(key)));
    return t;
  }
  function drawTexture(name: string) {
    switch (name) {
      case "TWR_screens_F":
      case "TWR_screens_L":
        return towerAtlas();
      case "SGN_blade_R01_face":
        return vText("PICK");
      case "SGN_arrow_face":
        return hText("7 DAYS", { inverse: true, w: 1024, h: 320 });
      case "SGN_bridge_main_panel":
        return hText("ROSTIVO · 24/7", { w: 2048, h: 320 });
      case "SGN_bridge2_panels":
        return hText("DRAFT", { inverse: true, w: 768, h: 256 });
      case "SGN_end_screen":
        return hText("99 →", { w: 768, h: 384 });
      case "SGN_billboard_A":
        return stripes();
      case "SGN_billboard_B":
        return badge("R.05", "CAP\n5X\nX1.5");
      case "SGN_small_B":
        return hText("B", { w: 256, h: 256, inverse: true });
      case "FG_hanging_sign_faces":
        return hText("LEAGUE", { w: 1024, h: 384 });
      case "FG_banner_faces":
        return vText("5X", { inverse: true });
      case "FG_corner_sign_faces":
        return vText("LEAGUE");
      case "FG_upper_sign_faces":
        return vText("CAP");
      case "FG_street_sign_faces":
        return roadSign();
      default:
        return hText("ROSTIVO");
    }
  }

  async function ready() {
    await Promise.all([
      document.fonts.load(`400 64px ${DISPLAY}`, "ROSTIVO DRAFT SCORE 24/7 R.05"),
      document.fonts.load(`800 64px ${DISPLAY}`, "PICK 7 DAYS CAP LEAGUE ROSTIVO 99 WEEKLY SCORE PRO"),
      document.fonts.load(`800 32px ${LABEL}`, "CAPRFTWEEKLYSCOREPROR99 DRAFT"),
    ]).catch(() => undefined);
  }

  return { hText, vText, stripes, badge, textureFor, ready };
}
