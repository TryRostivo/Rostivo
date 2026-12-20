// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The footer"

/**
 * What moves in the footer: the sheet's slanted top coming level, the light behind it, his hands over its
 * edge, his head after them (his eyes on the pointer; too close, and he ducks), the moon of the wordmark.
 * The words are React's (site-footer.tsx). Everything eases by critically damped springs, scaled by `dt`.
 */
import { createDrawGate, createFrameClock } from "@/lib/scene/per-frame";
import { releaseContext, watchContext } from "@/lib/scene/webgl-context";
import { isTouchViewport } from "@/utils/stable-viewport";

import { createHead } from "./head";
import { createMoon } from "./moon";
import { createStrokes } from "./strokes";

const HANDS_URL = "/assets/footer/hands.webp";
/** The picture of the hands: his fingers come up behind the edge, hook over it and lie down, top to bottom. */
const HAND_FRAMES = 14;
/** One hand's way over the edge and back behind it (s). */
const HAND_IN = 0.5;
const HAND_OUT = 0.4;
/** How far the footer is in (0 … 1) when the sheet's top starts to level and is level; */
const LEVEL = [0.34, 0.7] as const;
/** when each hand comes (his right one, on our left, second), and below what he lets go. */
const GRAB = [0.78, 0.72] as const;
const LET_GO = 0.42;
/** On a tall screen (a phone) all of it this much sooner: the footer is taller than the screen there, and
 *  with the desktop's marks he came up only once its top had nearly reached the screen's. */
const SOONER_TALL = 0.7;
/** How long he stays down once the pointer is on him (s). */
const DUCK = 1.1;
/** A hand's weight on the sheet: the push it gives it (px/s). */
const PUSH = 190;
/** The moon comes up turning: this much still to go (rad). */
const MOON_TURN = 5.2;
/** The light's dots: their grid (px), how big the biggest gets, the light's radius in widths of the head. */
const DOT = { step: 11, most: 0.55, radius: 0.62 };
const MAX_DPR = 2;
const TAU = Math.PI * 2;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (v: number) => {
  const t = clamp(v);
  return t * t * (3 - 2 * t);
};

/** A critically damped spring to `to`; `w`: how quick (1/s). */
const spring = (x: number, w: number) => ({
  x,
  v: 0,
  to: x,
  w,
  step(dt: number) {
    const fall = Math.exp(-this.w * dt);
    const d = this.x - this.to;
    const t = (this.v + this.w * d) * dt;
    this.v = (this.v - this.w * t) * fall;
    this.x = this.to + (d + t) * fall;
  },
});

export interface PeekParts {
  footer: HTMLElement;
  /** Boxes the canvases are put in. */
  light: HTMLElement;
  head: HTMLElement;
  moon: HTMLElement;
  sheet: HTMLElement;
  hands: HTMLElement;
  /** Over his head: the pointer here makes him duck. */
  reach: HTMLElement;
}

export interface Peek {
  isBroken(): boolean;
  frames(): number;
  /** The wordmark's moon comes up: it turns as it does, once. */
  rise(): void;
  dispose(): void;
}

const addCanvas = (box: HTMLElement) => {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  box.append(canvas);
  return canvas;
};

export async function createPeek(parts: PeekParts, { still, settled, onContextChange }: { still: boolean; settled: boolean; onContextChange: () => void }): Promise<Peek> {
  const { footer, sheet, hands } = parts;
  const paws = [...hands.children].filter((node): node is HTMLElement => node instanceof HTMLElement);
  // (under the light: the page's faint strokes, as under the contact block's crystals)
  const lines = addCanvas(parts.light);
  const strokes = createStrokes(lines);
  const dots = addCanvas(parts.light);
  const face = addCanvas(parts.head);
  const disc = addCanvas(parts.moon);
  const moon = createMoon(disc);
  const paint = dots.getContext("2d");

  const picture = new Image();
  picture.src = HANDS_URL;
  const [head] = await Promise.all([
    createHead(face).catch((error: unknown) => {
      // without him: the sheet, the words and the moon still are a footer
      console.error("The footer's head failed to build", error);
      return null;
    }),
    picture.decode().catch(() => undefined),
  ]);
  for (const paw of paws) paw.style.backgroundImage = `url(${HANDS_URL})`;
  if (moon) parts.moon.dataset.live = "";

  const come = spring(0, 12); // how far the footer is in
  const down = spring(1, 8); // his head: 1, behind the sheet
  const yaw = spring(0, 4.2);
  const nod = spring(0, 4.2);
  const tiltX = spring(0, 4);
  const tiltY = spring(0, 4);
  const spin = spring(settled || still ? 0 : -MOON_TURN, 2.6);
  const light = spring(0, 3);
  const press = spring(0, 15);
  const grip: [number, number] = [0, 0];
  const pointer = { x: 0, y: 0, inside: false };
  let level = settled || still ? 1 : 0;
  let holding = false;
  let duck = 0;
  let lit = -1;
  let t = 0;
  let flow = 0; // the strokes' clock (s): it stands still under reduced motion
  let drawn = 0;
  let width = 0;
  let height = 0;
  let view = 1;
  let dpr = 1;

  const where = () => clamp((view - footer.getBoundingClientRect().top) / Math.min(height, view));

  const size = () => {
    const w = footer.clientWidth;
    const h = footer.clientHeight;
    const d = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    view = window.innerHeight;
    if (w === width && h === height && d === dpr) return false;
    [width, height, dpr] = [w, h, d];
    head?.size(parts.head.offsetWidth, d);
    moon?.size(Math.round(disc.clientWidth * d));
    strokes?.size(lines.clientWidth, lines.clientHeight, d);
    dots.width = Math.round(dots.clientWidth * d);
    dots.height = Math.round(dots.clientHeight * d);
    lit = -1;
    return true;
  };

  /** The halftone light he comes up in: dots on a diagonal grid, smaller the further from him. */
  const shine = (k: number) => {
    if (!paint || k === lit) return;
    lit = k;
    const w = dots.clientWidth;
    const h = dots.clientHeight; // (runs on below the edge, behind the sheet's slant)
    const edge = parts.head.offsetTop;
    const x0 = parts.head.offsetLeft;
    const r = parts.head.offsetWidth * DOT.radius * (0.35 + 0.65 * k);
    const { step } = DOT;
    paint.setTransform(dpr, 0, 0, dpr, 0, 0);
    paint.clearRect(0, 0, w, h);
    paint.fillStyle = getComputedStyle(dots).color;
    paint.beginPath();
    for (let row = Math.max(0, Math.floor(((edge - r) * 2) / step)); row * step * 0.5 < h + step; row++) {
      const y = row * step * 0.5;
      const shift = (row % 2) * step * 0.5;
      for (let x = Math.max(0, Math.floor((x0 - r) / step)) * step + shift; x < Math.min(w + step, x0 + r); x += step) {
        const size = clamp(0.66 * k * (1 - Math.hypot(x - x0, y - edge) / r), 0, DOT.most) * step * 0.5;
        if (size <= 0.35) continue;
        paint.moveTo(x + size, y);
        paint.arc(x, y, size, 0, TAU);
      }
    }
    paint.fill();
  };

  const advance = (dt: number) => {
    t += dt;
    flow += dt;
    come.to = where();
    come.step(dt);
    const p = come.x;
    // once level, the sheet stays level
    const k = view > width ? SOONER_TALL : 1;
    level = Math.max(level, smooth((p - LEVEL[0] * k) / ((LEVEL[1] - LEVEL[0]) * k)));
    light.to = level > 0.6 ? 1 : 0;

    // his hands first (only once he is there himself), then his head
    if (p > GRAB[1] * k) holding = true;
    else if (p < LET_GO * k) holding = false;
    grip.forEach((was, i) => {
      const on = !!head && holding && (was > 0 || p > GRAB[i] * k);
      const now = clamp(was + (on ? dt / HAND_IN : -dt / HAND_OUT));
      grip[i] = now;
      // the fingers are over the edge: the sheet gives a little
      if (was < 0.7 && now >= 0.7) press.v += PUSH;
    });
    press.step(dt);
    duck = Math.max(0, duck - dt);
    down.to = grip[0] < 0.8 || duck > 0 ? 1 : 0;
    down.w = duck > 0 ? 17 : 8;
    down.step(dt);

    // his eyes follow the pointer; with none he looks about, slowly
    const { x, y, inside } = pointer;
    const x0 = parts.head.offsetLeft;
    const y0 = parts.head.offsetTop - parts.head.offsetHeight * 0.2;
    yaw.to = inside ? clamp((x - x0) / (width * 0.42), -1.15, 1.15) : -0.35 + 0.6 * Math.sin(t * 0.5) * Math.cos(t * 0.21);
    nod.to = inside ? clamp((y - y0) / height, -0.4, 0.6) * 0.42 : 0.04 * Math.sin(t * 0.7);
    tiltX.to = inside ? ((x / width) * 2 - 1) * 0.42 : 0.2 * Math.sin(t * 0.6);
    tiltY.to = inside ? ((y / height) * 2 - 1) * 0.3 : 0.08 * Math.sin(t * 0.43);
    for (const s of [yaw, nod, tiltX, tiltY, spin, light]) s.step(dt);
  };

  const show = () => {
    footer.style.setProperty("--tilt", (1 - level).toFixed(4));
    const dip = `0 ${press.x.toFixed(2)}px`;
    sheet.style.translate = dip;
    hands.style.setProperty("--dip", `${press.x.toFixed(2)}px`);
    grip.forEach((k, i) => {
      if (paws[i]) paws[i].style.backgroundPositionY = `${(Math.round(k * (HAND_FRAMES - 1)) / (HAND_FRAMES - 1)) * 100}%`;
    });
    parts.head.style.setProperty("--down", down.x.toFixed(4));
    shine(light.x > 0.998 ? 1 : Math.round(light.x * 500) / 500);
    strokes?.draw(flow);
    if (head && down.x < 0.98) head.look(yaw.x, nod.x, t);
    moon?.turn(-0.3 + tiltX.x + spin.x, 0.14 + tiltY.x);
    drawn += 1;
  };

  /** Reduced motion: no loop, everything in its place. */
  const settle = () => {
    level = light.x = 1;
    if (head) grip.fill(1);
    down.x = head ? 0 : 1;
    yaw.x = -0.4;
    t = 2;
    show();
  };

  const clock = createFrameClock();
  const gate = createDrawGate(!isTouchViewport());
  let raf = 0;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const { dt } = clock.tick(now);
    advance(dt);
    if (gate.shouldDraw(dt)) show();
  };

  const onMove = (event: PointerEvent) => {
    const box = footer.getBoundingClientRect();
    pointer.x = event.clientX - box.left;
    pointer.y = event.clientY - box.top;
    pointer.inside = event.pointerType === "mouse";
  };
  const onLeave = () => {
    pointer.inside = false;
  };
  const onReach = () => {
    duck = DUCK;
  };
  const onMoon = () => {
    spin.to = Math.round(spin.x / TAU + 1) * TAU;
    spin.w = 3.2;
  };

  size();
  come.x = come.to = where();
  if (still) settle();
  else show();

  // (a reallocated buffer is blank: draw at once)
  const resized = new ResizeObserver(() => {
    if (size()) (still ? settle : show)();
  });
  resized.observe(footer);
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
  const events = new AbortController();
  if (!still) {
    const { signal } = events;
    seen.observe(footer);
    footer.addEventListener("pointermove", onMove, { passive: true, signal });
    footer.addEventListener("pointerleave", onLeave, { signal });
    for (const type of ["pointerenter", "pointerdown"] as const) {
      parts.reach.addEventListener(type, onReach, { signal });
      disc.addEventListener(type, onMoon, { signal });
    }
  }
  const unwatch = [face, disc, lines].map((canvas) => watchContext(canvas, onContextChange));

  return {
    isBroken: () => !!head?.gl.isContextLost() || !!moon?.gl.isContextLost() || !!strokes?.gl.isContextLost(),
    frames: () => drawn,
    rise() {
      spin.to = 0;
    },
    dispose() {
      cancelAnimationFrame(raf);
      events.abort();
      seen.disconnect();
      resized.disconnect();
      for (const stop of unwatch) stop();
      delete parts.moon.dataset.live;
      head?.dispose();
      releaseContext(head?.gl);
      releaseContext(moon?.gl);
      releaseContext(strokes?.gl);
      for (const canvas of [lines, dots, face, disc]) canvas.remove();
    },
  };
}
