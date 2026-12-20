// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The entrance"

import { createPicture, type Ctx } from "./picture";
import { ENTRANCE, HOLD, lerp, type View } from "./timeline";

export interface Player {
  resize(view: View): void;
  loaded(part: number): void;
  stop(): void;
}

/** The landed moon is drawn a moment longer, until the page has shown the logo's own in its place. */
const OVERLAP = 80;

/**
 * Runs the loading's picture — in the worker, or on the page where a canvas can't leave it. Its clock keeps
 * real time while the page loads in time; on a slow load it glides to a near stop with the moon almost at
 * the top (HOLD), and picks up speed again once everything is there. From then on it is plain time:
 * `onEpoch` hands the page its zero, so the 3D camera and the interface play in step with the picture.
 */
export function playPicture(g: Ctx, sheet: Ctx, first: View, onEpoch: (epoch: number) => void): Player {
  const picture = createPicture(g, sheet);
  picture.resize(first);
  const next = typeof requestAnimationFrame === "function" ? requestAnimationFrame : (f: FrameRequestCallback) => Number(setTimeout(() => f(performance.now()), 16));
  const drop = typeof cancelAnimationFrame === "function" ? cancelAnimationFrame : clearTimeout;
  let id = 0, last = -1, t = 0, rate = 1, part = 0;
  let zero: number | null = null; // performance.now() at t = 0, once the clock runs freely

  const tick = () => {
    const now = performance.now();
    const dt = last < 0 ? 0 : Math.min(now - last, 50);
    last = now;
    if (zero !== null) t = now - zero;
    else {
      const want = part >= 1 ? 1 : Math.min(1, Math.max(0, (lerp(HOLD[0], HOLD[1], part) - t) / 450));
      rate += (want - rate) * (1 - Math.exp(-dt / 120));
      if (part >= 1 && rate > 0.99) rate = 1;
      t += dt * rate;
      if (part >= 1 && rate === 1) {
        zero = now - t;
        onEpoch(performance.timeOrigin + zero);
      }
    }
    picture.frame(t);
    if (t < ENTRANCE.go[1] + OVERLAP) id = next(tick);
  };
  id = next(tick);

  return {
    resize(view) {
      picture.resize(view);
      picture.frame(t);
    },
    loaded: (p) => {
      part = p;
    },
    stop: () => drop(id),
  };
}
