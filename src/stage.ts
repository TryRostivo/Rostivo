import { createContext, useContext, useEffect, useRef, useSyncExternalStore } from 'react';

/** Device pose relative to the viewport centre. x/y are fractions of the viewport height, z is px. */
export type Pose = {
  rx: number;
  ry: number;
  rz: number;
  x: number;
  y: number;
  z: number;
  s: number;
};

/** Entrance progress of the device, written every frame by App without re-rendering React. */
export class StageStore {
  e = 0;
  active = false;
  visible = false;
  private frameSubs = new Set<(e: number) => void>();
  private subs = new Set<() => void>();

  set(e: number) {
    this.e = e;
    const visible = e > 0.001;
    const active = e > 0.72;
    if (visible !== this.visible || active !== this.active) {
      this.visible = visible;
      this.active = active;
      this.subs.forEach((f) => f());
    }
    this.frameSubs.forEach((f) => f(e));
  }
  onFrame(f: (e: number) => void) {
    this.frameSubs.add(f);
    return () => void this.frameSubs.delete(f);
  }
  onFlags = (f: () => void) => {
    this.subs.add(f);
    return () => void this.subs.delete(f);
  };
}

export const StageCtx = createContext<StageStore>(new StageStore());

/** True once the device has nearly settled (starts the panels' intro animations). */
export function useActive() {
  const s = useContext(StageCtx);
  return useSyncExternalStore(
    s.onFlags,
    () => s.active,
    () => false,
  );
}

/** True while the device is on screen (the WebGL scene only renders then). */
export function useVisible() {
  const s = useContext(StageCtx);
  return useSyncExternalStore(
    s.onFlags,
    () => s.visible,
    () => false,
  );
}

/** Per-frame entrance callback (e). */
export function useStageFrame(cb: (e: number) => void) {
  const s = useContext(StageCtx);
  const ref = useRef(cb);
  ref.current = cb;
  useEffect(() => {
    ref.current(s.e);
    return s.onFrame((e) => ref.current(e));
  }, [s]);
}

/* ---------- shared state ---------- */

type Listener = () => void;
export function atom<T>(initial: T) {
  let v = initial;
  const subs = new Set<Listener>();
  return {
    get: () => v,
    set: (n: T) => {
      if (n === v) return;
      v = n;
      subs.forEach((f) => f());
    },
    sub: (f: Listener) => {
      subs.add(f);
      return () => void subs.delete(f);
    },
  };
}

export function useAtom<T>(a: { get: () => T; sub: (f: Listener) => () => void }) {
  return useSyncExternalStore(a.sub, a.get, a.get);
}

export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
/** Normalised position of t inside [a, b], clamped. */
export const range = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
