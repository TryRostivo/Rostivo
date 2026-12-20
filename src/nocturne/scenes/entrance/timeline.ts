// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The entrance"

/**
 * The entrance as one take, in ms: the loading's moon climbs the tower, its disc opens onto the city, the
 * camera falls into the street, the title and the interface come out of the mist. Every part starts before
 * the one before it has ended, so nothing ever stands still between them.
 */
export const ENTRANCE = {
  /** The moon climbs, the windows light. */
  rise: [0, 2900],
  /** The light climbs the tower: up to the spire before the camera moves, so it stands there all yellow. */
  light: [0, 2450],
  /** The percent in the corner, full by then, fades before the moon's window opens. */
  count: [2700, 3000],
  /** The drawn camera comes up to the tower. */
  near: [2500, 3500],
  /** The shadow leaves the moon: its disc is a window onto the city. */
  open: [3050, 3750],
  /** The moon flies into the logo, the window grows over the screen. */
  go: [3400, 4700],
  /** The scene's camera falls down the tower into the street. */
  fly: [3000, 6000],
  /** The hero's frame runs round the screen from the logo; its line calms down until `calm`. */
  frame: 4650,
  /** The title clears out of the mist (it took 1.9 s: the page then sat still and unscrollable for its last second). */
  mist: [4950, 6050],
  /** The menu, the words and the button appear. */
  ui: 5650,
  /** The entrance is over: the page scrolls. */
  end: 6050,
} as const;

/** Until the page is ready the loading's clock glides to a stop between these (ms), by how much has loaded. */
export const HOLD = [1400, 2100] as const;

export type Range = readonly [number, number];
export const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const span = (x: number, [a, b]: Range): number => clamp01((x - a) / (b - a));
export const smooth = (t: number): number => t * t * (3 - 2 * t);
/** Softer at both ends than `smooth`. */
export const glide = (t: number): number => t * t * t * (t * (6 * t - 15) + 10);

/** Where the drawn crescent lands: the centre and the radius of the logo's moon on the screen (CSS px). */
export interface Spot {
  x: number;
  y: number;
  r: number;
}
export interface View {
  w: number;
  h: number;
  dpr: number;
  logo: Spot;
  /** The logo's top left corner (CSS px): the percent stands there while the page loads. */
  corner: { x: number; y: number };
}

/** Page → the loading's drawing. */
export type ToPicture =
  | { type: "start"; canvas: OffscreenCanvas; view: View }
  | { type: "view"; view: View }
  /** How much of the page's loading is done (0–1); at 1 the clock runs to the end. */
  | { type: "loaded"; part: number };
/** Back: the clock now runs freely, its zero was at `epoch` (ms, `performance.timeOrigin` + now). */
export interface FromPicture {
  epoch: number;
}
