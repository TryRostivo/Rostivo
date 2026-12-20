// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The entrance"

import { create } from "zustand";

/**
 * What of the page has come in. `off`: no entrance on this visit (a client navigation, a link to a section,
 * the robot form) — everything simply stands; `wait`: the loading covers the page.
 */
export const STAGES = ["wait", "frame", "ui", "done", "off"] as const;
export type Stage = (typeof STAGES)[number];

interface EntranceStore {
  stage: Stage;
  setStage: (stage: Stage) => void;
}
export const useEntrance = create<EntranceStore>((set) => ({ stage: "off", setStage: (stage) => set({ stage }) }));

/** True once `stage` has been reached (or there is no entrance at all). */
export const reached = (now: Stage, stage: Stage): boolean => STAGES.indexOf(now) >= STAGES.indexOf(stage);

/**
 * The entrance's clock for the 3D scene, read every frame outside React: null when nothing plays, −1 while
 * the loading still waits, then ms since its start.
 */
let epoch: number | null = null;
let waiting = false;
export const entranceClock = {
  wait() {
    waiting = true;
    epoch = null;
  },
  run(at: number) {
    epoch = at;
  },
  stop() {
    waiting = false;
    epoch = null;
  },
  time(): number | null {
    if (epoch !== null) return performance.timeOrigin + performance.now() - epoch;
    return waiting ? -1 : null;
  },
};

/** How far the page has loaded (0–1; 1 = the first frame of the scene is drawn), or null: it failed. */
type Loaded = (part: number | null) => void;
let listener: Loaded | null = null;
let last: number | null = 0;
export const pageLoaded = (part: number | null): void => {
  last = part;
  listener?.(part);
};
export const onPageLoaded = (f: Loaded): (() => void) => {
  listener = f;
  if (last !== 0) f(last);
  return () => {
    if (listener === f) listener = null;
  };
};
