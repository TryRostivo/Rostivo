// 📖 Docs: obsidian/frontend/nocturne-scenes.md

/**
 * The Nocturne page renderer: one fixed canvas, six scenes. Each frame every
 * scene whose section is on screen renders into colour + normal/depth targets,
 * and the composite (outlines, grain, vignette) is drawn into that section's
 * rectangle with a scissor. Built and torn down by `keepSceneAlive` (a lost
 * WebGL context is rebuilt on a fresh canvas).
 */
import * as THREE from "three";

import { useScroll } from "@/hooks/smooth-scroll/use-scroll";
import { createDrawGate, createFrameClock, perFrame } from "@/lib/scene/per-frame";
import { watchContext } from "@/lib/scene/webgl-context";
import { isTouchViewport } from "@/utils/stable-viewport";

import { entranceClock } from "@/scenes/entrance/entrance";
import { ENTRANCE } from "@/scenes/entrance/timeline";

import { arrived, createTitleMist, fall, settled } from "./arrival";
import { createCityScene } from "./city";
import { createCoreHallScene, CUTOUT_SCENE, CUTOUT_SCENES, flightStory, sceneStory, SERVICES_SCENE, type InsetSlot } from "./corehall";
import { createElevatorScene } from "./elevator";
import { createLiftScene } from "./lift";
import { createInk, GUSTS_FULL, createPost, NO_FX, type PostFx } from "./ink";
import { BLAST_FRAG, CARD_FRAG, COMIC_LINE_FRAG, DOORS_FRAG, ECHO_FRAG, ECHO_SHARDS, GLOW_FRAG, RAYS_FRAG, WIND_FRAG } from "./shaders";
import { HALL_TITLE } from "@/data/hall";

import { SERVICE_CARDS, SERVICES_TITLE } from "@/data/services";

import { createBlockTitle, TITLE_REVEAL, type BlockTitle } from "./services-title";
import type { SceneFonts } from "./textures";
import { createTowerScene } from "./tower";
import { createWalkScene, type Pointer } from "./walk";

export interface NocturneSections {
  city: Element;
  /** The 3:4 card the walk scene fills. */
  walk: Element;
  tower: Element;
  /** The lift: the hand follows the pointer over it, a click presses a button; holding 核 plays the
   *  ride in its place (the page is held here until then). */
  elevator: HTMLElement;
  /**
   * The Core's chamber, right after the ride: six scenes, six screen-tall sections one under the other
   * (he stands in the hall; the touch; the burst; the fall; he comes to; from behind). They scroll.
   */
  hall: Element[];
  /** The gap between the lift and the hall: the hall's big title (HALL_HEADING). */
  title: Element;
  /** His eyes close up: a panel of its own between the burst and the last scene. */
  eyes: Element;
}

export interface NocturneOptions {
  container: HTMLElement;
  sections: NocturneSections;
  fonts: SceneFonts;
  /** False under reduced motion: the idle camera sway stops (the pointer still steers). */
  sway: boolean;
  onContextChange: () => void;
  /** A part of the scenes is in (0–1); 1 once the hero's first frame is drawn. */
  onLoaded?: (part: number) => void;
}

export interface NocturneHandle {
  canvas: HTMLCanvasElement;
  gl: WebGLRenderingContext | WebGL2RenderingContext;
  frames(): number;
  dispose(): void;
}

/** WebKit's (Safari, every iOS browser) cap: its compositor is fill-bound at 1.5 on a Retina Mac — desktop
 *  Safari dropped 2–3 % of frames at 1.5, 0.4–0.55 % at 1.25 (optimization pass 1, real Safari, the deploy). */
const MAX_DPR_WEBKIT = 1.25;
const MAX_DPR = typeof navigator !== "undefined" && navigator.vendor === "Apple Computer, Inc." ? MAX_DPR_WEBKIT : 1.5;
/**
 * The lift block holds the page until 核 is held down (`ride`: wait → go → done). Then, in seconds from
 * the hold: the lift's doors slide shut over the hand and the panel (`shut`), a thread of light burns in
 * the seam; behind them the picture becomes the ride (`swap`); they part on it (`open`), the cabin rises
 * (`rise`), and the moment it reaches 99 (`end`) the page lets go — the block stays the ride's last
 * frame, full width, no frame. ELEV_EXT: its picture runs on that share of a screen above and below the
 * section, fading in and out of the black there (off screen while it holds the page). Rejected: an
 * impact (nothing explodes here); a frame closing in with a line at the end; a long hold after 99.
 */
/** Each smooth scroll's own wheel / touch hook, as it was before any scene hooked it (see hookScroll). */
const ORIGINAL_HOOK = new WeakMap<object, unknown>();
/** A finger's tap on the lift: it lifts within `move` CSS px of where it touched, within `ms`. */
const TAP = { move: 12, ms: 600 } as const;
const RIDE = { shut: [0.15, 1.05], swap: 1.15, open: [1.45, 2.3], rise: [1.05, 4.65], look: [2.3, 4.2], end: 4.8 } as const;
/** The cabin's way up, 0 → 1 over `RIDE.rise`: it gets going over the first `start` of the time — behind the
 *  doors, which open on it already at speed — goes on even, and comes to rest at 99 over the last `stop`, slowing
 *  evenly (a constant brake: no lurch). (A smootherstep, and then a short speed-up in view, read as a lift that
 *  stood still with its doors open, then went slow, then fast.) */
const RIDE_EASE = { start: 0.08, stop: 0.3 };
function climb(u: number): number {
  const { start: a, stop: d } = RIDE_EASE, v = 1 / (1 - a / 2 - d / 2);
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  if (u < a) return (0.5 * v * u * u) / a;
  if (u < 1 - d) return 0.5 * v * a + v * (u - a);
  return 1 - (0.5 * v * (1 - u) * (1 - u)) / d;
}
/** The panel at floor 99 (the tower's crown): its width (× the screen's; on a tall one at most `hTall` of its height tall), its centre's height (on a tall one `liftTall` px higher still, clear of its plate), the gap on its right, its drift against the page (× the screen's height; on a wide screen the plate beside it drifts `plateWide` and the panel, past where the ride stops, `driftWide`). */
const CROWN_PANEL = { w: 0.28, wTall: 0.62, hTall: 0.175, aspect: 1.55, y: 0.25, yTall: 0.4, liftTall: 115, right: 0.07, drift: 0.06, driftWide: 0.2, plateWide: 0.02 };
const DOOR_STEEL = new THREE.Color(0.16, 0.16, 0.165);
const ELEV_EXT = 0.3;
/** Below the block on a tall screen (a phone) it runs on only this far: there the 0.3 was a screen of floor. */
const ELEV_EXT_DOWN_TALL = 0.06;
const PAPER = new THREE.Color(0.965, 0.918, 0.83);
/**
 * The hall's scenes as panels on the black page (the reference's comic page, on black): separate, with
 * black gaps between them. A panel is its section (x / w of the screen's width); inside it the picture
 * is at most one screen tall, its edges scroll with the panel's, and in between the camera flies down
 * through the scene. The first (he stands in the hall) is not held: it scrolls with the page, its
 * picture its whole section (the camera comes down through it), and it is cut out: the walls gone, the Core, its
 * dais and arms, him and the floor stand on the black page (CUTOUT_SCENES in corehall.ts).
 */
const HALL_LAYOUT: { x: number; w: number }[] = [
  { x: 0, w: 1 }, // he stands in the hall
  { x: 0, w: 1 }, // the touch: cut out on the black page
  { x: 0, w: 1 }, // the burst (its own page: BURST_PAGE)
  { x: 0, w: 1 }, // the fall
  { x: 0, w: 1 }, // he comes to
  { x: 0, w: 1 }, // from behind, the ring: full width, no frame (its ceiling cut into a skyline)
  { x: 0, w: 1 }, // the services: its own framed block (SERVICES_BLOCK)
];
/** The hall's comic panels in a scene's picture: left as a share of its width, top / size as shares of the screen. */
/**
 * The card (after the reference's figure over a red card): a yellow framed panel — x / w of the screen's
 * width, top / h of its section's height — scrolls up with the page behind the first hall scene, whose
 * cut-out figure (him, the dais and its arms, the Core, the floor) scrolls slower: the card slides up
 * behind him. Its bottom is always under the figure's opaque floor (CARD_BOTTOM). The touch (scene 2) is cut out on the
 * black page, pictured as its whole section like the first (its crystal is never cut by a picture edge).
 */
const TOUCH_CARD = { x: 0.08, w: 0.84, top: 0.06, h: 0.85 };
/** The card stands behind the first hall scene (he stands under the Core), in yellow. */
const CARD_SCENE = 0;
/** It rises into place from `below` screens under the section's top, while the section's top goes
 *  from `from` to `to` screens past the screen's bottom (`fromTall` / `toTall` on a tall screen: there it
 *  was still climbing with the title already gone and the scene half in view). */
/** (on a tall screen it starts nearer and rises over more of the scroll — 1.35 screens in 0.6 ran at more than
 *  twice the page's speed there and read as a jerk) */
const CARD_RISE = { below: 1.35, from: 0.25, to: 1.2, belowTall: 1, fromTall: 0, toTall: 0.85 };
/** Its bottom stays CARD_BOTTOM screens above the section's bottom: always under the opaque floor,
 *  never in the floor's fade into the black. */
const CARD_BOTTOM = 0.45;
const CARD_YELLOW = new THREE.Color(0.84, 0.64, 0.365); // a clean yellow (a duller one read as dirty)
/** The card's light behind the crystal (CARD_GLOW_Y screens under its top), and how far its top edge
 *  sags in the middle (a share of its width) — a curved cinema screen. */
const CARD_HOT = new THREE.Color(1.0, 0.86, 0.42);
const CARD_GLOW_Y = 0.38, CARD_BOW = 0.045;
/** The Core's radiance over the card (white dashes, `RAYS_FRAG`): re-dealt RAYS_RATE times a second. */
const RAYS_RATE = 2.5;
/** The touch scrolls with the page, pictured as its whole section like the first scene; its picture runs
 *  on above the section, up into the hall's ceiling, as far as the first scene's floor (`touchUp`). Its bottom ends in whole floor
 *  tiles on the black (TOUCH_TILES in corehall.ts), no gradient. */
const TOUCH_DOWN = 0.7, STAND_UP = 0.5;
/** On a tall screen (a phone) its gap under it is 30 lvh (`--raw-size-touch-gap`): its floor runs on less, so it
 *  never reaches over the burst page under it. */
const TOUCH_DOWN_TALL = 0.24;
/** The first scene's picture runs on STAND_DOWN of a screen below its section, past its floor's end: the floor
 *  ends along its tiles' joint (STAND_TILES in corehall.ts) on the page's black. */
const STAND_DOWN = 0.3;
/** Under it, right from that edge, the touch's ceiling comes out of the black: it fades in over TOUCH_FADE of a
 *  screen, its drawing sharp all the way (a blur there was rejected). Its picture runs on up behind the floor: that edge lies up to
 *  TOUCH_OVER screens above the first section's bottom (`tall` on a narrow screen: the picture is taller there). */
/** (on a tall screen the ceiling is short now — TOUCH_OVER.tall — and a 0.6 fade left a band of black under the floor) */
const TOUCH_FADE_TALL = 0.2;
/** On a phone a band of the page's black (px) between the first scene's floor and the touch's ceiling, which
 *  fades in under it over TOUCH_FADE_PHONE of a screen: floor running straight into ceiling read as one mash of
 *  hatching (60 px and a 0.2 fade still showed most of the ceiling, the fade too short to read as soft; 200 px
 *  hid too much of it; 140 px and a 0.36 fade hid the ceiling down to the plate). There the fade starts soft too
 *  (`quick` off): the quick curve's start read as an edge. */
const TOUCH_SEAM_PHONE = 90;
const TOUCH_FADE_PHONE = 0.26;
const TOUCH_FADE = 0.6, TOUCH_OVER = { wide: 0.18, tall: 0.04 }; // (tall was 0.46: a phone's whole screen of ceiling)
/** Above its section that picture looks far up: a plain lens stretched the ceiling's round up into a tall
 *  oval. From the section's top edge up all is turned down towards the lens's axis, smoothly, at most
 *  TOUCH_WARP radians past that edge (warpView in shaders.ts): the round closes over the picture. */
const TOUCH_WARP = 0.45;
/** The first scene's glow fades out over STAND_GLOW_FADE of a screen at the top of its picture's run above
 *  the section (it reached that edge and was cut there in a hard line). */
const STAND_GLOW_FADE = 0.32;
/** The burst is a page of its own (after the reference's figure in a red sun between four panels): the
 *  room in four panels round a circle, in the circle the yellow blast and him in mid-air, looping in time
 *  (`flightStory`). BURST_SCENE is its hall scene. */
const BURST_SCENE = 2;
/**
 * The burst page's layout, in its section: the panels' block is `w` of the screen's width (`wTall` on a
 * tall screen), split by a `gutter` (a share of its width) down the middle and across at `split` of its
 * height (the middle, level with the window's centre: four equal panels); the window — a crystal (CRYSTAL_SD in shaders.ts), half as tall as `r` of the block's width
 * (`rTall`), at most `rMax` of its height, 0.62 of that wide — sits at `cy` of its height, and the panels
 * keep the gutter clear round it too (the same black between all the frames).
 */
/** The burst page's frames drift after the pointer (CSS px at a 900 px screen, each way): the panels, and
 *  the circle further — layers at different depths. */
const BURST_DRIFT = { panels: 10, circle: 18 };
const BURST_PAGE = { w: 0.72, wTall: 0.88, gutter: 0.016, split: 0.5, cy: 0.5, r: 0.4, rTall: 0.62, rMax: 0.44 };
/**
 * The page's slant: the four panels stand in one leaning frame. Its top edge climbs to the right by `rise` of
 * the block's width, its bottom edge falls to the right by as much, and both its sides lean the same way: to
 * the left by `lean` of the height from top to bottom (at most `most` of the black beside the block, so they
 * stay on a narrow screen). The edges between the panels stay straight.
 */
const BURST_SLANT = { rise: 0.024, lean: 0.056, most: 1.6 };
/** How far the burst page's panels may reach past its section (a share of the screen): the slant, the drift. */
const BURST_OVER = 0.05;
/** The blast: the tower's yellow, white-hot at the source, a deep amber at the rim; ink for its strokes. */
const BLAST_HOT = new THREE.Color(1.0, 0.93, 0.66), BLAST_DEEP = new THREE.Color(0.62, 0.33, 0.05), BLAST_INK = new THREE.Color(0.07, 0.05, 0.03);
/** The last scene (from behind, the ring): pictured as its whole section, no frame; its top ends in a
 *  skyline (GAZE_SKY in corehall.ts). Above it, its own block: his eyes close up (a comic panel of the
 *  hall seen by `hall.eyesCam`, the hall posed as in the last scene). */
const GAZE_HALL = 5;
/** The last scene's picture is framed as if it ran on GAZE_DOWN of a screen below its section (the picture's
 *  axis goes down with it: he sits higher in it, more of him shows). Its floor runs on further still, whole,
 *  right down to the services' white line. */
const GAZE_DOWN = 0.32;
/** Its top comes out of the page's black over GAZE_RISE of a screen. */
const GAZE_RISE = 0.2;
/** His eyes' panel: the crystals' warm light on his face (the composite's gold grade). */
const EYES_LIGHT: PostFx = { ...NO_FX, glow: 0.4, focusX: 0.5, focusY: 1.6 }; // (from well above the frame: an even wash, no hot spot)
// (b: top left, small — unused now: the last scene's eyes are drawn, EYES_FRAG)
const HALL_SLOTS: Record<InsetSlot, [number, number, number, number]> = { a: [0.6, 0.08, 0.34, 0.34], b: [0.04, 0.07, 0.3, 0.26], c: [0.6, 0.5, 0.34, 0.34] };
/** On a phone the touch's panel stands on the scene's floor, under him (the plate takes the top: half-way
 *  down, it covered him), across the grid and a little narrower than the plate: its width, height
 *  (screens), and how much of its height stands above where the floor runs out (`touchEdgeNdc`): it moves with
 *  the picture; then `down` px lower (it covered him). */
const TOUCH_PANEL_TALL = { w: 0.8, h: 0.24, up: 0.75, down: 50 };
/** Below this width (CSS px, Tailwind's `md`) the touch's plate is the phone's (half-way down, across the grid). */
/** An upright tablet's interface pixel (`--raw-size-wide` there, globals.css): the service cards' words grow by it. */
const TABLET_UI = 1.3;
const PHONE_W = 1101; // (an upright tablet takes the phone's layout too: `md:` in globals.css)
/**
 * The services block (after the reference's "The … Experience" page, its red sky our dark): a band the
 * screen's full width (`inset` 0; it was a framed panel 3.5 % in from each side), filled with `bg`, its
 * top and bottom edges a hand-drawn white line. Its title rises slower than the page (`lag` of its speed), so the panel's top edge, coming up,
 * uncovers it from its top down (the reference's reveal); the title is `w` of the panel's width wide
 * (`wTall`), its centre `at` of a screen down once the panel's top is `rest` screens from the screen's.
 * Under it the hall (scene 7): its picture starts `room` screens below the panel's top, cut out on the
 * dark — the ceiling's ring comes up over the title's bottom as the page goes on; the room ends at the
 * panel's bottom edge. `glow`: a grey glow on the dark behind the ring, so it reads as a silhouette.
 */
const SERVICES_BLOCK = {
  inset: 0, insetTall: 0, bg: new THREE.Color(0.034, 0.034, 0.038),
  title: { w: 0.5, wTall: 0.99, at: 0.47, rest: 0.12, lag: 0.55 }, // (0.8 of the panel read as gigantic; on a phone its letters span the grid)
  // (`liftTall` px: on a phone the hall starts that much higher under the title, still far from it at roomTall alone)
  room: 0.72, roomTall: 0.3, liftTall: 60, up: 0.6,
  // (on a tall screen the picture is framed as if it ran on `downTall` screens below the block, not drawn:
  // its view grew with the block and its last half screen was floor)
  downTall: 0.4, // (on a phone the ring sits lower in the hall's tall picture: it starts higher)
  /** The scroll turns the carousel by `cards` over the block's whole pass, none at `mid` of it. */
  leaf: { mid: 0.58, cards: 3 }, // (a card to more than a screen of scroll: at 6 they flew by unread)
  glow: { col: new THREE.Color(0.2, 0.2, 0.215), y: 0.35, rx: 0.55, up: 0.4, down: 0.55, k: 0.8 },
};
/**
 * The hall's title, in the gap between the lift and the hall, drawn like the services': `w` of the screen's
 * width wide (`wTall`), at `lag` of the page's speed, under the lift's picture (drawn after it) — so the
 * picture's bottom edge uncovers it as the page goes on, and the crystal and its card rise over it later.
 * `late`: it stands in the middle this much of a screen later than a place `under` of its own height
 * under the lift's picture would.
 */
const HALL_HEADING = { w: 0.5, wTall: 0.99, lagTall: 0.8, lag: 0.55, under: 0.14, late: 0.04, reach: 0.6 };
/** The hand-drawn line round a framed shot (the hero once it closes in, the walk card): white on the black page. */
const FRAME_LINE = new THREE.Color(0.965, 0.918, 0.83);
/** The glow under the hero and the street (GLOW_FRAG): a clean yellow, centred `y` of the street band's height above
 *  the band's bottom, `rx` of the screen's width wide each way, `up` / `down` of the band's height tall
 *  above / below its centre, `k` strong at its heart — yellow low down, reaching up past the hero's
 *  bottom, the page's black above. */
// (down 0.3: it ends above the street's bottom — below, it hung in the gap over the tower panel)
// (a clean yellow, no blue in it: the tower's (0.8, 0.6, 0.12) went olive-brown over the black)
const WALK_GLOW = { col: new THREE.Color(0.93, 0.66, 0.28), y: 0.35, rx: 0.85, up: 2.6, down: 0.3, k: 0.85 };
/**
 * The hero's sky strokes on the page (WIND_FRAG), twice, a few each time. `ink` at `alpha`; `few`: where the
 * strokes' field begins (0.46 as dense as the hero's sky; more — fewer); `x`: the arcs' centre, a share of the
 * width; `fade`: how much of the band fades at its bottom and its top; `sides`: how far from the screen's middle
 * (shares of its width) the strokes begin and are full. Moved WIND_SCROLL against the scroll
 * (CSS px at a 900 px screen).
 */
interface Wind {
  ink: THREE.Color;
  alpha: number;
  few: number;
  x: number;
  fade: readonly [number, number];
  sides: readonly [number, number];
}
const WIND_SCROLL = 140;
/** Beside the tower panel, at the screen's two edges (none over it: the black above the tower is empty): from `up` of a screen above it (well clear of the street's end) to `end` above its
 *  bottom (shares of the screen). */
const TOWER_WIND: Wind & { up: number; end: number } = { ink: new THREE.Color(0.2, 0.2, 0.21), alpha: 1, few: 0.55, x: 0.56, fade: [0.22, 0.2], sides: [0.36, 0.44], up: 0.3, end: 0.06 };
/** In the sky behind the street's houses, over its yellow glow: from `up` of a screen above the walk's section
 *  to `end` below its top. */
const WALK_WIND: Wind & { up: number; end: number } = { ink: new THREE.Color(0.8, 0.72, 0.5), alpha: 0.17, few: 0.53, x: 0.86, fade: [0.2, 0.35], sides: [-1, -0.5], up: 0.85, end: 0.3 };
/**
 * Behind his eyes' panel, in the wind's place: the blast's echo (ECHO_FRAG) — sheaves of straight strokes out of
 * the panel and a few of the crystal's splinters. From `up` of a screen above the burst page's bottom (beside its
 * panels) to `down` below the last scene's top. `shards`: where each stands round the panel (turn in degrees from
 * the right, anticlockwise; how far past its edge, in its half widths), its length (CSS px at a 900 px screen),
 * yellow or not. They move out by `drift` (px) over the panel's pass, the longer the further.
 */
const ECHO = {
  up: 0.24, down: 0.22, few: 0.44, fade: [0.2, 0.16], drift: 60,
  /** The splinters' own motion: out and back (px at a 900 px screen), a rock (rad), the pace (rad/s). */
  sway: { px: 16, rock: 0.09, speed: 0.9 },
  ink: new THREE.Color(0.2, 0.2, 0.21), lit: new THREE.Color(0.62, 0.61, 0.58), shade: new THREE.Color(0.27, 0.27, 0.27), gold: new THREE.Color(1.0, 0.74, 0.1),
  shards: [
    [152, 0.42, 74, 0], [170, 0.8, 46, 1], [186, 0.45, 58, 0], [197, 0.95, 88, 0], [118, 0.26, 40, 1],
    [61, 0.28, 52, 0], [24, 0.62, 92, 0], [4, 0.98, 50, 0], [-17, 0.5, 62, 1],
  ] satisfies [number, number, number, 0 | 1][],
} as const;
/**
 * The walk, cut out: no frame and no sky — the street runs the screen's width, its buildings standing
 * on the black page, whole (the near row is kept low: see MAX_FLOORS in walk.ts). The picture is the
 * walk section's band plus WALK_ABOVE of the band's height above it, where the roofs are — the hero
 * gap (`--hero-gap`) is that much plus 150 px, so the roofs stay clear of the hero. The road fades into
 * the black over WALK_BOTTOM of a screen (a plain gradient: the floor runs on into the page).
 */
const WALK_ABOVE = 0.42, WALK_BOTTOM = 0.28;
/** The street runs on WALK_DOWN CSS px below its section (the road, before it fades out). */
const WALK_DOWN = 180;
/**
 * The hero: a section a screen and a half tall. While it covers the screen its frame closes in — HERO_IN
 * of the width on each side (its bottom edge stays the section's: the gap below it is exact) — and its
 * picture scrolls up at
 * HERO_LAG of the page's speed (parallax: the city sinks behind the frame), so the picture is taller than
 * the screen by HERO_LAG of the section's extra height.
 */
const HERO_IN = 0.14, HERO_LAG = 0.3;
/** On a tall screen (a phone, a tablet upright) it closes in to this many CSS px from each side instead:
 *  14 % of a narrow width squeezed the picture under the title, and the title spilled out of it. */
const HERO_IN_TALL = 28;
/** The title hangs this far (m) down the street from the camera's start (see placeTitle). */
const TITLE_DEPTH = 15;
/** The pointer at rest (centred). */
const REST = { x: 0, y: 0 } as const;
/** The frames drawn before the page counts as loaded: every program of the hero is compiled by then. */
const WARM = 3;
/** Where the count stands when every part is ready and the warm-up tour starts (it takes it on to 100 %). */
const TOURED_FROM = 0.9;
/**
 * The CSS `matrix3d` (column-major) mapping a `w` × `h` box (origin top-left) onto a quad `q` (x, y of its
 * top-left, top-right, bottom-right, bottom-left corners): the square-to-quad projective map, scaled.
 */
function boxToQuad(w: number, h: number, q: number[]): number[] {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = q;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1 || 1e-9;
  const g = (dx3 * dy2 - dx2 * dy3) / den, hh = (dx1 * dy3 - dx3 * dy1) / den;
  const a = x1 - x0 + g * x1, b = x3 - x0 + hh * x3, c = x0;
  const d = y1 - y0 + g * y1, e = y3 - y0 + hh * y3, f = y0;
  return [a / w, d / w, 0, g / w, b / h, e / h, 0, hh / h, 0, 0, 1, 0, c, f, 0, 1];
}
/**
 * The tower breaks out of its frame (as the reference's head does): the frame's top edge sits TOWER_POP
 * of a screen below the section's top, and above it the tower alone is drawn cut out (no sky, no
 * buildings: they end at the frame's line) over the line, whole — the picture reaches TOWER_UP of a
 * screen above the section.
 */
const TOWER_POP = 0.3, TOWER_UP = 0.3;
/** The tower panel's camera axis, this share of a screen above its picture's middle (see the panel). */
const TOWER_AXIS = 0.12;
/**
 * The tower block's comic panels, after the reference (its sphere and its walking feet): where each sits
 * on the panel (x share of the panel's width; y: 0 = the panel's top edge, 1 = its bottom edge, the
 * panel's centre on that edge), its width (share of the screen's width, wide / tall screens) and shape
 * (width ÷ height), and how far it drifts against the panel over its pass (share of the screen's height).
 */
/** The tower's yellow light on his face (the face panel): the gold grade, the glow from up ahead (top right). */
const TOWER_LIGHT: PostFx = { ...NO_FX, glow: 0.38, focusX: 1.0, focusY: 0.95 };
const TOWER_INSETS = {
  // (on a phone they were too small to read: 0.5 and 0.56 of its width)
  face: { x: 0.63, y: 0.3, w: [0.24, 0.74], aspect: 2, drift: 0.06, centre: 0.5 },
  feet: { x: 0.69, y: 1, w: [0.29, 0.8], aspect: 2.5, drift: 0.05, centre: 0.75 },
} as const;
/**
 * A framed shot's frame is not a rectangle but a quad that changes as its panel crosses the screen (as in
 * the reference): it grows by FRAME_GROW while it rises, and its sides lean — the bottom narrower by
 * FRAME_LEAN px on entering, the top narrower on leaving. The picture is cut to it and the line runs on
 * its edges. FRAME_JIT: each corner's own small, fixed irregularity (hand-drawn). Px at a 900 px screen.
 */
const FRAME_GROW = 0.045, FRAME_LEAN = 10;
const FRAME_JIT: [number, number][] = [[2, 1], [1, 3], [3, 0], [0, 2]];
/** The line's width (CSS px at a 900 px screen) and each edge's share of it — a pen line is never even. */
const LINE_W = 3, LINE_EDGE = [1.0, 0.85, 1.15, 0.92];
/**
 * The framed shots' HUD frame (frameLine), in shares of the frame's shorter side × `scale`: the tab's
 * drop (`tab`), where it starts (`tabAt`) and how long it runs (`tabLen`); the top-right cut; the bottom
 * step's height (`step`) and how far from the right it sits (`stepAt`); the bottom-left cut; the hazard
 * stripes' width; the yellow square; the glints' half-height.
 */
const HUD_FRAME = { scale: 0.8, tab: 0.064, tabAt: 0.22, tabLen: 0.4, cut: 0.2, step: 0.07, stepAt: 0.83, cutLow: 0.065, stripe: 0.022, square: 0.018, glint: 0.02 };
/** The glints' bright cores on the frame's line, and the clean yellow of its stripes (the plates' bars'). */
const HUD_GLINT = new THREE.Color(1, 1, 1);
const PLATE_YELLOW = new THREE.Color(0.94, 0.735, 0.455);

export async function createNocturne({ container, sections, fonts, sway, onContextChange, onLoaded }: NocturneOptions): Promise<NocturneHandle> {
  THREE.ColorManagement.enabled = false;

  const canvas = document.createElement("canvas");
  canvas.className = "block size-full";
  canvas.setAttribute("aria-hidden", "true");
  container.appendChild(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  // (in production three does not read each program's status and log right after linking it: that made the main
  // thread wait for the GPU's compile of every shader, the warm-up under the cover included)
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  const gl = renderer.getContext();
  const unwatch = watchContext(canvas, onContextChange);

  const ink = createInk(fonts);
  ink.G.uStroke.value = 1; // (off while the hall draws: it has its own engraving)
  const post = createPost(ink.G);
  post.material.blendSrc = THREE.OneFactor;
  post.material.blendDst = THREE.OneMinusSrcAlphaFactor;
  post.material.blendSrcAlpha = THREE.OneFactor;
  post.material.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
  // (one scene a task: built in one go this was a ~490 ms task on a 4× slower phone, the walk alone ~225 ms —
  //  optimization pass 1; the cover is up all the while, and the loads start in the same order)
  const breathe = () => new Promise<void>((r) => setTimeout(r, 0));
  const city = createCityScene(ink);
  await breathe();
  const walk = createWalkScene(ink);
  await breathe();
  const tower = createTowerScene(ink);
  await breathe();
  const lift = createLiftScene(ink, fonts);
  await breathe();
  const hall = createCoreHallScene(ink, { title: fonts.title ?? fonts.display, caption: fonts.caption ?? fonts.label });
  await breathe();
  const servicesTitle = createBlockTitle(ink, { title: fonts.title ?? fonts.display }, SERVICES_TITLE);
  const hallTitle = createBlockTitle(ink, { title: fonts.title ?? fonts.display }, HALL_TITLE, false);
  await breathe();
  const elevator = createElevatorScene(ink, fonts, {
    onCore: () => sections.elevator.dispatchEvent(new CustomEvent("nocturne:core")),
    onCoreHeld: () => {
      sections.elevator.dispatchEvent(new CustomEvent("nocturne:core-held"));
      if (ride !== "wait") return;
      setRide("go");
      rideT = 0;
      // bring the block flush with the screen if it is not yet (the hook below keeps the user's scroll out)
      const lenis = useScroll.getState().lenis;
      if (lenis) lenis.scrollTo(pinY, { duration: 0.6, force: true });
      else window.scrollTo({ top: pinY, behavior: "smooth" });
    },
  });

  /* ---------------- the lift block holds the page until 核 is held (see RIDE) ---------------- */
  type Ride = "wait" | "go" | "done";
  // (the state lives on the section too: a rebuilt scene — a lost GPU context — picks it up; one lost during
  // the ride counts it as played, or the page was held at the block again, the lift already gone)
  let ride: Ride = sections.elevator.dataset.ride === "wait" || !sections.elevator.dataset.ride ? "wait" : "done";
  let rideT: number = ride === "done" ? RIDE.end : 0;
  if (ride === "done") sections.elevator.dataset.ride = "done";
  let pinY = 0; // the page's scroll at which the block fills the screen
  function setRide(r: Ride) {
    ride = r;
    sections.elevator.dataset.ride = r;
  }
  /** The section says the ride has played (another copy of the scene saw it through): so it has here. */
  function syncRide() {
    if (ride !== "done" && sections.elevator.dataset.ride === "done") {
      ride = "done";
      rideT = RIDE.end;
    }
  }
  // the page's smooth scroll (the store, outside React): its wheel / touch steps past the block are
  // dropped while it waits for the press (and all of them during the ride)
  type Lenis = NonNullable<ReturnType<typeof useScroll.getState>["lenis"]>;
  type ScrollHook = Lenis["options"]["virtualScroll"];
  let hooked: Lenis | null = null;
  let prevHook: ScrollHook;
  let ownHook: ScrollHook;
  function hookScroll(l: Lenis) {
    hooked = l;
    // (always the page's own hook, never another scene's: a scene rebuilt over one not yet torn down — a lost
    // GPU context, a hot reload — chained to the old one's, which still waited for the press and held the
    // page at the block for good, the lift long gone: on a phone «it won't scroll past the lift»)
    if (!ORIGINAL_HOOK.has(l)) ORIGINAL_HOOK.set(l, l.options.virtualScroll);
    prevHook = ORIGINAL_HOOK.get(l) as ScrollHook;
    l.options.virtualScroll = ownHook = (data) => {
      syncRide();
      // the step that would carry the page past the block is trimmed to end on it — the wheel keeps its
      // own speed and smoothing right up to the block (dropping that step and easing in with a separate
      // scrollTo made the last stretch crawl for a second and a half: the scroll felt stuck)
      if (ride === "wait" && data.deltaY > 0 && l.targetScroll + data.deltaY > pinY - 0.5) {
        const left = pinY - l.targetScroll;
        if (left > 0.5) {
          data.deltaY = left; // Lenis reads the step after this hook
          return prevHook ? prevHook(data) : true;
        }
      }
      const past = ride === "go" || (ride === "wait" && data.deltaY > 0 && l.targetScroll + data.deltaY > pinY - 0.5);
      if (past) {
        if (data.event.cancelable) data.event.preventDefault();
        return false;
      }
      return prevHook ? prevHook(data) : true;
    };
  }

  const rtColor = new THREE.WebGLRenderTarget(4, 4, { samples: 4 });
  // (4 samples here too: with one, a joint or a ledge thinner than a pixel was caught by it on one frame and
  // missed on the next, and its whole ink line blinked as the page scrolled; 2 on a phone, for its memory)
  const rtND = new THREE.WebGLRenderTarget(4, 4, {
    samples: window.matchMedia("(pointer: coarse)").matches ? 2 : 4,
    type: THREE.HalfFloatType,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
  });
  const rtColor2 = rtColor.clone(); // the walk scene's card
  const rtND2 = rtND.clone();
  // the tower block's two comic panels (sized to their rectangles when drawn)
  const rtInset = {
    face: { c: rtColor.clone(), n: rtND.clone(), w: 0, h: 0 },
    feet: { c: rtColor.clone(), n: rtND.clone(), w: 0, h: 0 },
    look: { c: rtColor.clone(), n: rtND.clone(), w: 0, h: 0 }, // the ride's: he looks out, the city in his glasses
    crown: { c: rtColor.clone(), n: rtND.clone(), w: 0, h: 0 }, // the ride's: he looks out, the city in his glasses
    eyes: { c: rtColor.clone(), n: rtND.clone(), w: 0, h: 0 }, // his eyes, close up, above the last scene
  };
  // one pair per comic panel slot (sized with the canvas)
  const rtPanel: Record<InsetSlot, { c: THREE.WebGLRenderTarget; n: THREE.WebGLRenderTarget }> = {
    a: { c: rtColor.clone(), n: rtND.clone() },
    b: { c: rtColor.clone(), n: rtND.clone() },
    c: { c: rtColor.clone(), n: rtND.clone() },
  };

  const clearBlack = new THREE.Color(0.012, 0.067, 0.086);
  const clearND = new THREE.Color(0.5, 0.5, 1.0);
  const clearSky = new THREE.Color(0, 0, 0);
  const pageBg = new THREE.Color(0.012, 0.067, 0.086); // the page ground, between the scenes

  /* ---------------- pointer (eased per frame, in [-1, 1]) ---------------- */
  const pointer: Pointer = { x: 0, y: 0 };
  const eased: Pointer = { x: 0, y: 0 };
  const onPointer = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return; // touch drags scroll the page; don't jerk the camera
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  };
  window.addEventListener("pointermove", onPointer, { passive: true });

  /* ---------------- the lift: the fingertip follows the pointer, a press pushes a button ---------------- */
  const liftNdc = (e: PointerEvent): [number, number] => {
    const r = sections.elevator.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1)];
  };
  // (only a mouse moves the hand: on a phone or a tablet it stays by the yellow button — a finger sliding over
  // the block dragged it, and the badge with it, all over the panel)
  const onLiftMove = (e: PointerEvent) => {
    if (e.pointerType === "mouse") elevator.pointer(...liftNdc(e));
  };
  // a finger (a phone, a tablet) presses with a tap: once, as from the keyboard — the button holds itself, and
  // it is the yellow one, where the hand waits. Only a real tap, on its lifting: a swipe that starts on the
  // block is the page's scroll, not a press.
  let tapFrom: { x: number; y: number; t: number } | null = null;
  const onLiftDown = (e: PointerEvent) => {
    if (ride !== "wait") return;
    if (e.button !== 0) return;
    if (e.pointerType === "mouse") elevator.down(...liftNdc(e));
    else tapFrom = { x: e.clientX, y: e.clientY, t: e.timeStamp };
  };
  const onLiftUp = (e: PointerEvent) => {
    const from = tapFrom;
    tapFrom = null;
    if (from && e.type === "pointerup" && ride === "wait" && Math.hypot(e.clientX - from.x, e.clientY - from.y) < TAP.move && e.timeStamp - from.t < TAP.ms) {
      elevator.pressCore();
    }
    elevator.up();
  };
  const onLiftCore = () => elevator.pressCore();
  sections.elevator.addEventListener("pointermove", onLiftMove, { passive: true });
  sections.elevator.addEventListener("pointerdown", onLiftDown);
  for (const type of ["pointerup", "pointercancel", "pointerleave"] as const) sections.elevator.addEventListener(type, onLiftUp);
  sections.elevator.addEventListener("nocturne:press-core", onLiftCore);
  /* ---------------- the hero's title hangs in the city (see placeTitle) ---------------- */
  const titleEl = sections.city.querySelector<HTMLElement>("[data-hero-title]");
  let titleAnchor: THREE.Vector3[] | null = null; // its corners in the city (world space)
  let titleBox = { ox: 0, oy: 0, w: 0, h: 0 }; // its untransformed box in its section (CSS px)
  let titleKey = "";
  /* ---------------- the entrance: the camera falls into the street, the title clears (arrival.ts) ---------------- */
  const mist = titleEl && entranceClock.time() !== null ? createTitleMist(titleEl) : null;
  let mistKey = "", mistOn = false;
  let warm = 0; // frames drawn under the cover, so everything is compiled before it opens
  /** The title's share of the hero's frame at `t`: the letters in the mist, then the page's own. */
  function arrive(t: number, origin: DOMRect) {
    if (!mist || !titleEl) return;
    const key = `${W}x${H}${fontsOk}`;
    if (key !== mistKey) {
      mistKey = key;
      titleEl.style.transform = "";
      titleKey = "";
      mist.measure(origin);
    }
    const own = THREE.MathUtils.smoothstep(t, ENTRANCE.mist[1] - 160, ENTRANCE.mist[1]); // (over the mist's, not instead of it)
    mistOn = own < 1;
    titleEl.style.opacity = mistOn ? own.toFixed(3) : "";
    if (!mistOn || (t < ENTRANCE.mist[0] && t >= 0)) return;
    const b = mist.prepare(t < 0 ? (ENTRANCE.mist[0] + ENTRANCE.mist[1]) / 2 : t);
    renderer.setRenderTarget(null);
    renderer.setViewport(b.left, H - (b.top + b.height), b.width, b.height);
    renderer.autoClear = false;
    renderer.render(mist.scene, post.camera);
    renderer.autoClear = true;
    renderer.setViewport(0, 0, W, H);
  }
  let fontsOk = typeof document === "undefined" || !document.fonts;
  document.fonts?.ready.then(() => {
    fontsOk = true;
    titleAnchor = null; // measure it in its own face
  });
  const _tv = new THREE.Vector3(), _tf = new THREE.Vector3(), _tq: number[] = [0, 0, 0, 0, 0, 0, 0, 0];
  /**
   * The title as a sign in the city: the first time the hero is drawn, its four corners are sent out
   * from the camera to TITLE_DEPTH m into the street (where they sit on screen); every frame after, they
   * are projected back with the city's camera — craning down, tilting up, the pointer's sway — and the
   * title's CSS `matrix3d` maps its box onto that quad, so it goes away up with the buildings' perspective.
   * `view`: the drawn rows of the hero's picture (the camera's view offset), `sec`: its section on screen.
   */
  function placeTitle(view: { left: number; width: number; top: number; height: number }, sec: { left: number; top: number }, atRest: (on: boolean) => void) {
    if (!titleEl || !fontsOk) return;
    const cam = city.camera;
    if (!titleAnchor) {
      // measured against the camera at rest — the top of the page, the pointer centred, no sway — so
      // at rest it sits exactly where the page lays it out (centred)
      titleEl.style.transform = "";
      titleKey = "";
      const r = titleEl.getBoundingClientRect();
      const o = canvas.getBoundingClientRect();
      titleBox = { ox: r.left - o.left - sec.left, oy: r.top - o.top - sec.top, w: r.width, h: r.height };
      atRest(true);
      cam.updateMatrixWorld();
      cam.getWorldDirection(_tf);
      titleAnchor = [
        [titleBox.ox, titleBox.oy],
        [titleBox.ox + titleBox.w, titleBox.oy],
        [titleBox.ox + titleBox.w, titleBox.oy + titleBox.h],
        [titleBox.ox, titleBox.oy + titleBox.h],
      ].map(([x, y]) => {
        // at rest the section's top is the screen's, and the picture's first screen is on it
        const nx = (x / view.width) * 2 - 1, ny = 1 - (y / H) * 2;
        _tv.set(nx, ny, 0.5).unproject(cam).sub(cam.position).normalize();
        return cam.position.clone().addScaledVector(_tv, TITLE_DEPTH / Math.max(_tv.dot(_tf), 0.05));
      });
      atRest(false);
    }
    cam.updateMatrixWorld();
    const ox = sec.left + titleBox.ox, oy = sec.top + titleBox.oy;
    for (let i = 0; i < 4; i++) {
      _tv.copy(titleAnchor[i]).applyMatrix4(cam.matrixWorldInverse);
      if (_tv.z > -0.1) return; // behind the camera: leave it where it was
      _tv.copy(titleAnchor[i]).project(cam);
      _tq[i * 2] = view.left + ((_tv.x + 1) / 2) * view.width - ox;
      _tq[i * 2 + 1] = view.top + ((1 - _tv.y) / 2) * view.height - oy;
    }
    const m = boxToQuad(titleBox.w, titleBox.h, _tq);
    const key = `matrix3d(${m.map((v) => v.toFixed(6)).join(",")})`;
    if (key !== titleKey) {
      titleKey = key;
      titleEl.style.transform = key;
    }
  }
  // the round "press & hold" badge rides by the fingertip (as the reference's "hold & move"): the canvas
  // knows where the fingertip is, so it places it — one transform on one small element, only on change
  const badge = sections.elevator.querySelector<HTMLElement>("[data-hold-badge]");
  const _tipN = new THREE.Vector2();
  let badgeKey = "";

  /* ---------------- sizes: resize only on a real change ---------------- */
  let W = 0,
    H = 0,
    dpr = 0,
    cardW = 0,
    cardH = 0,
    cardExt = 0;
  function sizeCanvas(): boolean {
    const w = container.clientWidth,
      h = container.clientHeight;
    const d = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    if (w === W && h === H && d === dpr) return false;
    W = w;
    H = h;
    dpr = d;
    renderer.setPixelRatio(d);
    renderer.setSize(w, h, false);
    rtColor.setSize(Math.round(w * d), Math.round(h * d));
    rtND.setSize(Math.round(w * d), Math.round(h * d));
    ink.G.uDpr.value = d;
    for (const slot of ["a", "b", "c"] as const) {
      const tallA = slot === "a" && w < h && w < PHONE_W; // (the touch's panel, over its plate on a phone)
      const pw = Math.round((tallA ? TOUCH_PANEL_TALL.w : HALL_SLOTS[slot][2]) * w * d), ph = Math.round((tallA ? TOUCH_PANEL_TALL.h : HALL_SLOTS[slot][3]) * h * d);
      rtPanel[slot].c.setSize(Math.max(1, pw), Math.max(1, ph));
      rtPanel[slot].n.setSize(Math.max(1, pw), Math.max(1, ph));
    }
    cardW = 0; // the card's targets follow the new DPR too
    city.resize(w / Math.max(h, 1));
    tower.resize(w / Math.max(h, 1));
    elevator.resize(w / Math.max(h, 1));
    lift.resize(w / Math.max(h, 1));
    hall.resize(w / Math.max(h, 1));
    return true;
  }
  /** The walk's picture: the screen's width, its band `r`'s height plus `ext` above it. */
  function sizeCard(r: DOMRect, ext: number): boolean {
    if (W === cardW && r.height === cardH && ext === cardExt) return false;
    cardW = W;
    cardH = r.height;
    cardExt = ext;
    const w = Math.max(1, Math.round(cardW * dpr)), h = Math.max(1, Math.round((cardH + ext + WALK_DOWN) * dpr));
    rtColor2.setSize(w, h);
    rtND2.setSize(w, h);
    walk.resize(cardW, cardH, ext, WALK_DOWN);
    return true;
  }

  /* ---------------- composite into a section's rectangle ---------------- */
  // (the top on a whole device pixel: the smooth scroll stops between them, and a still picture drawn half a
  // pixel off on every other frame twinkled in all its thin lines)
  const local = (r: DOMRect, origin: DOMRect) => {
    const top = Math.round((r.top - origin.top) * dpr) / dpr;
    return { left: r.left - origin.left, top, width: r.width, height: r.height, bottom: top + r.height };
  };
  type Rect = ReturnType<typeof local>;
  const FULL = { x: 0, y: 0, w: 1, h: 1 };
  /**
   * A small framed panel (a comic inset; the big shots never do) boots up the first time it comes into view (cyberpunk, in our ink): a bright scan
   * line sweeps down it and the picture is on above the line (`uGlitch` 1 → 0 over REVEAL_SEC); its
   * line fades in meanwhile. Once seen, it stays. `reveal(key, inView)` → 1 hidden … 0 settled.
   */
  const REVEAL_SEC = 0.9;
  const seenAt = new Map<string, number>();
  let touring = false; // (the warm-up under the cover, `tour`)
  let clockT = 0; // the frame clock's time (s), for the reveals
  function reveal(key: string, inView: boolean): number {
    if (touring) return 0; // (the warm-up draws every panel booted, and marks none as seen)
    let at = seenAt.get(key);
    if (at === undefined) {
      if (!inView) return 1;
      at = clockT;
      seenAt.set(key, at);
    }
    return 1 - THREE.MathUtils.clamp((clockT - at) / REVEAL_SEC, 0, 1);
  }
  /** The line of a booting panel: it fades in as the scan goes down (no flicker). */
  const lineFlicker = (g: number) => THREE.MathUtils.smoothstep(1 - g, 0.15, 0.85);
  function present(r: Rect, rtC: THREE.WebGLRenderTarget, rtN: THREE.WebGLRenderTarget, fx: PostFx = NO_FX, opacity = 1, vis: { y0: number; h: number; melt: number; glitch?: number } = { y0: 0, h: 1, melt: 0 }, crop = FULL, quad: THREE.Vector2[] | null = null, streak: { top: number; band: number; bottom: number; bottomBand: number; soft?: boolean; quick?: boolean } | null = null, cutout = false, disc: { x: number; y: number; r: number; inside: boolean; pad?: number } | null = null, hud = true) {
    const y = H - r.bottom;
    const u = post.material.uniforms;
    u.tColor.value = rtC.texture;
    u.tND.value = rtN.texture;
    const pt = parts.get(rtC) ?? { w: rtC.width, h: rtC.height, y: 0 };
    u.uRes.value.set(pt.w, pt.h);
    u.uPart.value.set(pt.w / rtC.width, pt.h / rtC.height);
    u.uAnchor.value = pt.y + pt.h;
    u.uFarInk.value = fx.farInk ?? 0.6;
    u.uInvert.value = fx.invert;
    u.uFlash.value = fx.flash;
    u.uFocus.value = fx.focus;
    u.uGlow.value = fx.glow;
    u.uHole.value = fx.hole;
    u.uOpacity.value = opacity;
    u.uVis.value.set(vis.y0, vis.h);
    u.uFadeTop.value = vis.melt;
    u.uCrop.value.set(crop.x, crop.y, crop.w, crop.h);
    // the frame's quad (canvas CSS px) → the drawn rect's px, y up: the picture is cut to it
    // a top melting in pen lines (STREAKS): its edge in GL px from the canvas's bottom
    const soft = !!streak?.soft;
    u.uStreak.value.set(streak && !soft ? H - streak.top : 0, streak && !soft ? streak.band : 0, meltK(), 2.7);
    u.uFadeT.value.set(streak && soft ? H - streak.top : 0, streak && soft ? streak.band : 0, streak?.quick ? 1 : 0);
    // and a bottom melting into what is under it: the melt's top edge (GL px) and its height
    // (`soft`: a plain gradient instead of pen lines)
    u.uStreakB.value.set(streak && !soft ? H - streak.bottom + streak.bottomBand : 0, streak && !soft ? streak.bottomBand : 0);
    u.uFadeB.value.set(streak && soft ? H - streak.bottom + streak.bottomBand : 0, streak && soft ? streak.bottomBand : 0);
    u.uCutout.value = cutout ? 1 : 0;
    // a cut-out composites premultiplied: its glow adds over the page (a plain blend darkened it, dirty)
    post.material.blending = cutout ? THREE.CustomBlending : THREE.NormalBlending;
    u.uGlitch.value = vis.glitch ?? 0;
    // a round cut (the burst page): its centre in CSS px from the canvas's bottom-left
    u.uDisc.value.set(disc ? disc.x : 0, disc ? H - disc.y : 0, disc ? disc.r : 0, disc ? (disc.inside ? 1 : -1) : 0);
    u.uDiscPad.value = disc?.pad ?? 0;
    u.uQuadOn.value = quad ? 1 : 0;
    if (quad) {
      const qx = (i: number) => quad[i].x - r.left, qy = (i: number) => r.height - (quad[i].y - r.top);
      u.uQuadA.value.set(qx(0), qy(0), qx(1), qy(1));
      u.uQuadB.value.set(qx(2), qy(2), qx(3), qy(3));
      u.uRect.value.set(r.width, r.height);
      // (the shots' HUD cut; the hero is no shot: its quad stays plain, uHudS 0 turns the cut off)
      const hf = hudFrame(quad);
      u.uHudA.value.set(hf.t, hf.x0, hf.x1, hf.cr);
      u.uHudB.value.set(hf.b2, hf.cl, hf.xs, 0);
      u.uHudS.value.set(hud ? hf.w : 0, hf.h);
    }
    // the effects' centre is in the whole frame's uv: into the drawn part's
    u.uFocusC.value.set(fx.focusX, (fx.focusY - vis.y0) / Math.max(vis.h, 1e-4));
    renderer.setRenderTarget(null);
    renderer.setViewport(r.left, y, r.width, r.height);
    renderer.setScissor(r.left, y, r.width, r.height);
    renderer.setScissorTest(true);
    // a fading panel, a melting frame or a quad-cut one blends over what is there
    renderer.autoClear = opacity >= 1 && vis.melt <= 0 && !quad && !streak && !cutout && !vis.glitch && !disc;
    renderer.render(post.scene, post.camera);
    renderer.autoClear = true;
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, W, H);
  }
  /** Fill a rectangle with a colour at some opacity — a panel's paper rim and ink border. */
  const fillMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color() }, uAlpha: { value: 1 } },
    vertexShader: `void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `uniform vec3 uColor; uniform float uAlpha; void main(){ gl_FragColor = vec4(uColor, uAlpha); }`,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide, // (the frame's fans and lines wind either way once mapped onto a quad)
  });
  const fillScene = new THREE.Scene();
  fillScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), fillMat));
  /** Clear a quad (canvas CSS px, TL TR BR BL) to nothing: the page under the canvas shows there. */
  const cutGeo = new THREE.BufferGeometry();
  cutGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(12), 3));
  cutGeo.setIndex([0, 1, 2, 0, 2, 3]);
  const cutMat = new THREE.ShaderMaterial({
    vertexShader: `void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `void main(){ gl_FragColor = vec4(0.0); }`,
    blending: THREE.NoBlending,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const cutScene = new THREE.Scene();
  const cutMesh = new THREE.Mesh(cutGeo, cutMat);
  cutMesh.frustumCulled = false;
  cutScene.add(cutMesh);
  function cutAway(q: readonly (readonly [number, number])[]) {
    const pos = cutGeo.attributes.position as THREE.BufferAttribute;
    q.forEach(([x, y], k) => pos.setXYZ(k, (x / W) * 2 - 1, 1 - (y / H) * 2, 0));
    pos.needsUpdate = true;
    renderer.setRenderTarget(null);
    renderer.setViewport(0, 0, W, H);
    renderer.autoClear = false;
    renderer.render(cutScene, post.camera);
    renderer.autoClear = true;
  }
  function fill(left: number, top: number, width: number, height: number, color: THREE.Color, alpha: number) {
    if (width <= 0 || height <= 0) return;
    fillMat.uniforms.uColor.value.copy(color);
    fillMat.uniforms.uAlpha.value = alpha;
    const y = H - (top + height);
    renderer.setRenderTarget(null);
    renderer.setViewport(left, y, width, height);
    renderer.setScissor(left, y, width, height);
    renderer.setScissorTest(true);
    renderer.autoClear = false;
    renderer.render(fillScene, post.camera);
    renderer.autoClear = true;
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, W, H);
  }
  /**
   * A framed shot's frame (see FRAME_GROW): the quad for rect `r` at `p` 0 → 1 of its pass across the
   * screen (entering → leaving); `amount` 0 … 1 scales the change (the hero eases into it). Corners only
   * move inwards, so the quad stays inside `r`. Order: top-left, top-right, bottom-right, bottom-left.
   */
  let floorEnd: number | null = null; // the first scene's floor's edge from its section's bottom (screens), as last drawn
  const _coreC = new THREE.Vector3(), _coreT = new THREE.Vector3();
  const _q = [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()];
  function frameQuad(r: { left: number; top: number; width: number; height: number }, p: number, amount = 1) {
    const k = Math.min(W, H) / 900;
    const gx = (r.width / 2) * FRAME_GROW * (1 - p), gy = (r.height / 2) * FRAME_GROW * (1 - p);
    const topIn = FRAME_LEAN * k * p, botIn = FRAME_LEAN * k * (1 - p);
    const x0 = r.left, y0 = r.top, x1 = r.left + r.width, y1 = r.top + r.height;
    const J = FRAME_JIT;
    _q[0].set(x0 + (gx + topIn + J[0][0] * k) * amount, y0 + (gy + J[0][1] * k) * amount);
    _q[1].set(x1 - (gx + topIn + J[1][0] * k) * amount, y0 + (gy + J[1][1] * k) * amount);
    _q[2].set(x1 - (gx + botIn + J[2][0] * k) * amount, y1 - (gy + J[2][1] * k) * amount);
    _q[3].set(x0 + (gx + botIn + J[3][0] * k) * amount, y1 - (gy + J[3][1] * k) * amount);
    return _q;
  }
  /**
   * A small shot's HUD frame (the comic insets: comicInset; after the reference the user gave) — the hero
   * and the tower panel are no shots and keep the plain white line (`hud` false) — laid on the quad `c` (its
   * corners: top-left, top-right, bottom-right, bottom-left): in the frame's own px (w × h, mapped onto
   * the quad bilinearly, so it leans with it) the shape steps up into a tab at the top left (a notch of
   * yellow hazard stripes left of it), is cut at the top right and the bottom left, and steps down at the
   * bottom. The picture is cut to it in the composite (present: the quad's inverse map, hudIn); here the
   * white line round it, the stripes, a small yellow square inside the bottom right and two soft white
   * glints on its top and bottom edges. Sizes follow the frame's shorter side (HUD_FRAME).
   */
  const hudGeo = new THREE.BufferGeometry();
  const hudPos = new Float32Array(600 * 3);
  hudGeo.setAttribute("position", new THREE.BufferAttribute(hudPos, 3));
  const hudScene = new THREE.Scene();
  const hudMesh = new THREE.Mesh(hudGeo, fillMat);
  hudMesh.frustumCulled = false;
  hudScene.add(hudMesh);
  let hudN = 0;
  const hudTri = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => {
    for (const [x, y] of [[ax, ay], [bx, by], [cx, cy]]) {
      hudPos[hudN++] = (x / W) * 2 - 1;
      hudPos[hudN++] = 1 - (y / H) * 2;
      hudPos[hudN++] = 0;
    }
  };
  const hudDraw = (color: THREE.Color, alpha: number) => {
    if (hudN === 0) return;
    hudGeo.attributes.position.needsUpdate = true;
    hudGeo.setDrawRange(0, hudN / 3);
    fillMat.uniforms.uColor.value.copy(color);
    fillMat.uniforms.uAlpha.value = alpha;
    renderer.setRenderTarget(null);
    renderer.setViewport(0, 0, W, H);
    renderer.autoClear = false;
    renderer.render(hudScene, post.camera);
    renderer.autoClear = true;
    hudN = 0;
  };
  // (a polygon given in the frame's px, mapped onto the quad, filled as a fan from its first point)
  function hudFan(pts: number[][], map: (x: number, y: number) => [number, number]) {
    const m = pts.map(([x, y]) => map(x, y));
    for (let i = 1; i < m.length - 1; i++) hudTri(m[0][0], m[0][1], m[i][0], m[i][1], m[i + 1][0], m[i + 1][1]);
  }
  // (a closed line through the mapped points, `t` px wide, square ends overlapping at the corners)
  function hudLine(pts: [number, number][], t: number, closed = true) {
    const n = pts.length;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const [ax0, ay0] = pts[i], [bx0, by0] = pts[(i + 1) % n];
      const len = Math.max(Math.hypot(bx0 - ax0, by0 - ay0), 1e-3);
      const ux = (bx0 - ax0) / len, uy = (by0 - ay0) / len;
      const px = (-uy * t) / 2, py = (ux * t) / 2;
      const ax = ax0 - (ux * t) / 2, ay = ay0 - (uy * t) / 2, bx = bx0 + (ux * t) / 2, by = by0 + (uy * t) / 2;
      hudTri(ax + px, ay + py, bx + px, by + py, bx - px, by - py);
      hudTri(ax + px, ay + py, bx - px, by - py, ax - px, ay - py);
    }
  }
  /** The HUD frame's measures for the quad `c` (its own px: w × h, and the shape's cuts, see HUD_FRAME). */
  function hudFrame(c: THREE.Vector2[]) {
    const w = Math.max((c[0].distanceTo(c[1]) + c[3].distanceTo(c[2])) / 2, 1);
    const h = Math.max((c[0].distanceTo(c[3]) + c[1].distanceTo(c[2])) / 2, 1);
    const F = HUD_FRAME, sc = Math.min(w, h) * F.scale;
    const t = F.tab * sc, x0 = F.tabAt * sc;
    return { w, h, sc, t, x0, x1: x0 + F.tabLen * sc, cr: F.cut * sc, b2: F.step * sc, cl: F.cutLow * sc, xs: Math.max(w - F.stepAt * sc, 0.3 * w) };
  }
  function frameLine(c: THREE.Vector2[], alpha: number, hud = true) {
    if (alpha <= 0.002) return;
    const k = Math.min(W, H) / 900;
    if (!hud) {
      // the plain frame (the hero): the white line on the quad's edges, each a little its own width
      for (let i = 0; i < 4; i++) hudLine([[c[i].x, c[i].y], [c[(i + 1) % 4].x, c[(i + 1) % 4].y]], Math.max(2, LINE_W * k) * LINE_EDGE[i], false);
      hudDraw(FRAME_LINE, alpha);
      return;
    }
    const { w, h, sc, t, x0, x1, cr, b2, cl, xs } = hudFrame(c);
    const F = HUD_FRAME;
    const map = (x: number, y: number): [number, number] => {
      const u = x / w, v = y / h;
      const tx = c[0].x + (c[1].x - c[0].x) * u, ty = c[0].y + (c[1].y - c[0].y) * u;
      const bx = c[3].x + (c[2].x - c[3].x) * u, by = c[3].y + (c[2].y - c[3].y) * u;
      return [tx + (bx - tx) * v, ty + (by - ty) * v];
    };
    // the shape, clockwise from the left end of its top
    const shape: number[][] = [[0, t], [x0 - t, t], [x0, 0], [x1, 0], [x1 + t, t], [w - cr, t], [w, t + cr], [w, h], [xs + b2, h], [xs, h - b2], [cl, h - b2], [0, h - b2 - cl]];
    // (the picture is cut to the shape in the composite, present(): uHudA/B/S)
    // 1. soft white glints on the top and bottom edges (under the line)
    const glint = (x: number, y: number, len: number) => {
      const [gx, gy] = map(x, y);
      const u = glowMat.uniforms;
      u.uCol.value.setRGB(1, 1, 1);
      u.uC.value.set(gx, H - gy);
      u.uR.value.set(len, F.glint * sc);
      u.uDown.value = F.glint * sc;
      u.uK.value = 0.55 * alpha;
      overlay(glowScene);
    };
    glint((x1 + t + w - cr) / 2, t, (w - cr - x1 - t) * 0.35);
    glint((xs + b2 + w) / 2 + 0.1 * (w - xs), h, (w - xs - b2) * 0.3);
    // 2. the white line round the shape, and the glints' bright cores on it
    const lt = Math.max(2, LINE_W * k);
    hudLine(shape.map(([x, y]) => map(x, y)), lt);
    hudDraw(FRAME_LINE, alpha);
    const core = (xa: number, xb: number, y: number) => hudLine([map(xa, y), map(xb, y)], lt * 1.6, false);
    core(x1 + t + (w - cr - x1 - t) * 0.3, x1 + t + (w - cr - x1 - t) * 0.7, t);
    core(xs + b2 + (w - xs - b2) * 0.35, xs + b2 + (w - xs - b2) * 0.8, h);
    hudDraw(HUD_GLINT, alpha);
    // 3. yellow: hazard stripes in the notch left of the tab, a small square inside the bottom right
    const sh = t * 0.62, sy = (t - sh) / 2, sw = F.stripe * sc, gap = F.stripe * sc * 0.6;
    for (let i = 0, x = F.stripe * sc * 0.8; i < 4 && x + sw + sh < x0 - t; i++, x += sw + gap) {
      hudFan([[x + sh, sy], [x + sh + sw, sy], [x + sw, sy + sh], [x, sy + sh]], map);
    }
    const q = F.square * sc, m = F.square * sc * 1.1;
    hudFan([[w - m - q, h - m - q], [w - m, h - m - q], [w - m, h - m], [w - m - q, h - m]], map);
    hudDraw(PLATE_YELLOW, alpha);
  }
  /** The Core's radiance (`RAYS_FRAG`): white dashes round the crystal at `x`, `y` (canvas CSS px), radius `r`. */
  const raysMat = new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Vector2() }, uR: { value: 1 }, uTick: { value: 0 }, uDpr: ink.G.uDpr, uK: { value: 1 }, uInk: { value: FRAME_LINE.clone() } },
    vertexShader: `void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: RAYS_FRAG,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const raysScene = new THREE.Scene();
  raysScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), raysMat));
  function rays(x: number, y: number, r: number, t: number) {
    raysMat.uniforms.uC.value.set(x, H - y);
    raysMat.uniforms.uR.value = r;
    raysMat.uniforms.uK.value = Math.min(W, H) / 900;
    raysMat.uniforms.uTick.value = swayK ? Math.floor(t * RAYS_RATE) : 0; // still under reduced motion
    renderer.setRenderTarget(null);
    renderer.setViewport(0, 0, W, H);
    renderer.autoClear = false;
    renderer.render(raysScene, post.camera);
    renderer.autoClear = true;
  }
  /** The burst page's blast (`BLAST_FRAG`) in the circle at `x`, `y` (canvas CSS px), radius `r`; its source at `sx`, `sy`. */
  const blastMat = new THREE.ShaderMaterial({
    uniforms: {
      uDisc: { value: new THREE.Vector3() },
      uSrc: { value: new THREE.Vector2() },
      uTime: { value: 0 },
      uDpr: ink.G.uDpr,
      uK: { value: 1 },
      uColor: { value: CARD_YELLOW.clone() },
      uHot: { value: BLAST_HOT.clone() },
      uDeep: { value: BLAST_DEEP.clone() },
      uInk: { value: BLAST_INK.clone() },
    },
    vertexShader: `void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: BLAST_FRAG,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const blastScene = new THREE.Scene();
  blastScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blastMat));
  /** The burst page's white frame lines (`COMIC_LINE_FRAG`): a panel round a hole, or the circle's ring. */
  const comicLineMat = new THREE.ShaderMaterial({
    uniforms: {
      uQuadA: { value: new THREE.Vector4() },
      uQuadB: { value: new THREE.Vector4() },
      uHole: { value: new THREE.Vector3() },
      uPad: { value: 0 },
      uMode: { value: 0 },
      uW: { value: 2 },
      uDpr: ink.G.uDpr,
      uInk: { value: FRAME_LINE.clone() },
    },
    vertexShader: `void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: COMIC_LINE_FRAG,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const comicLineScene = new THREE.Scene();
  comicLineScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), comicLineMat));
  /** Draw a full-canvas overlay pass (the blast, the frame lines) over what is there. */
  function overlay(sc: THREE.Scene) {
    renderer.setRenderTarget(null);
    renderer.setViewport(0, 0, W, H);
    renderer.autoClear = false;
    renderer.render(sc, post.camera);
    renderer.autoClear = true;
  }
  function blast(x: number, y: number, r: number, sx: number, sy: number, t: number) {
    blastMat.uniforms.uDisc.value.set(x, H - y, r);
    blastMat.uniforms.uSrc.value.set(sx, H - sy);
    blastMat.uniforms.uTime.value = swayK ? t : 0; // still under reduced motion
    blastMat.uniforms.uK.value = Math.min(W, H) / 900;
    overlay(blastScene);
  }
  /** A panel's frame line (`quad`: its corners in CSS px, TL TR BR BL; the crystal window `hole` cut out of it with `pad` px round it),
   *  or (`quad` null) the line round the crystal window. */
  function comicLine(quad: readonly (readonly number[])[] | null, hole: { x: number; y: number; r: number }, pad = 0) {
    const u = comicLineMat.uniforms;
    if (quad) {
      u.uQuadA.value.set(quad[0][0], H - quad[0][1], quad[1][0], H - quad[1][1]);
      u.uQuadB.value.set(quad[2][0], H - quad[2][1], quad[3][0], H - quad[3][1]);
    }
    u.uHole.value.set(hole.x, H - hole.y, hole.r);
    u.uPad.value = pad;
    u.uMode.value = quad ? 0 : 1;
    u.uW.value = Math.max(2, 3 * Math.min(W, H) / 900);
    overlay(comicLineScene);
  }
  /** A soft glow on the page behind a cut-out scene (`GLOW_FRAG`). */
  const glowMat = new THREE.ShaderMaterial({
    uniforms: {
      uC: { value: new THREE.Vector2() },
      uR: { value: new THREE.Vector2(1, 1) },
      uDown: { value: 1 },
      uK: { value: 1 },
      uDpr: ink.G.uDpr,
      uCol: { value: WALK_GLOW.col.clone() },
    },
    vertexShader: `void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: GLOW_FRAG,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const glowScene = new THREE.Scene();
  glowScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), glowMat));
  /** The lift's doors over the block (`DOORS_FRAG`): `close` 0 open … 1 shut, `seam` the light between. */
  const doorsMat = new THREE.ShaderMaterial({
    uniforms: {
      uClose: { value: 0 },
      uSeam: { value: 0 },
      uSize: { value: new THREE.Vector2(1, 1) },
      uDpr: ink.G.uDpr,
      uSteel: { value: DOOR_STEEL.clone() },
      uGlow: { value: ink.G.uYLight.value.clone() },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: DOORS_FRAG,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const doorsScene = new THREE.Scene();
  doorsScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), doorsMat));
  function doors(r: { left: number; top: number; width: number; height: number }, close: number, seam: number) {
    if (close <= 0.001) return;
    doorsMat.uniforms.uClose.value = close;
    doorsMat.uniforms.uSeam.value = seam;
    doorsMat.uniforms.uSize.value.set(r.width, r.height);
    const y = H - (r.top + r.height);
    renderer.setRenderTarget(null);
    renderer.setViewport(r.left, y, r.width, r.height);
    renderer.setScissor(r.left, y, r.width, r.height);
    renderer.setScissorTest(true);
    renderer.autoClear = false;
    renderer.render(doorsScene, post.camera);
    renderer.autoClear = true;
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, W, H);
  }
  /** The hall's yellow card, a curved cinema screen (`CARD_FRAG`), over rectangle `r` (CSS px). */
  const cardMat = new THREE.ShaderMaterial({
    uniforms: {
      uRect: { value: new THREE.Vector4() },
      uBow: { value: 0 },
      uGlow: { value: new THREE.Vector2() },
      uDpr: ink.G.uDpr,
      uK: { value: 1 },
      uColor: { value: CARD_YELLOW.clone() },
      uHot: { value: CARD_HOT.clone() },
      uInk: { value: FRAME_LINE.clone() },
    },
    vertexShader: `void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: CARD_FRAG,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const cardScene = new THREE.Scene();
  cardScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), cardMat));
  function cardDraw(r: { left: number; top: number; width: number; height: number }) {
    const y = H - (r.top + r.height);
    cardMat.uniforms.uRect.value.set(r.left, y, r.width, r.height);
    cardMat.uniforms.uBow.value = CARD_BOW * r.width;
    cardMat.uniforms.uGlow.value.set(r.width / 2, r.height - CARD_GLOW_Y * H);
    cardMat.uniforms.uK.value = Math.min(W, H) / 900;
    renderer.setRenderTarget(null);
    renderer.setViewport(r.left, y, r.width, r.height);
    renderer.setScissor(r.left, y, r.width, r.height);
    renderer.setScissorTest(true);
    renderer.autoClear = false;
    renderer.render(cardScene, post.camera);
    renderer.autoClear = true;
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, W, H);
  }
  /**
   * A comic panel of the tower block: its own camera's picture in rectangle `r`, cut to a quad that
   * leans with the pass (`p`), with the ink line on it — the same frame as the big panels, smaller.
   */
  function comicInset(r: { left: number; top: number; width: number; height: number }, t: { c: THREE.WebGLRenderTarget; n: THREE.WebGLRenderTarget; w: number; h: number }, p: number, draw: (outline: boolean) => void, fx: PostFx = NO_FX, glitch = 0) {
    if (glitch >= 1) return; // not booted yet
    if (r.top + r.height <= 0 || r.top >= H) return;
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (w !== t.w || h !== t.h) {
      t.c.setSize(w, h);
      t.n.setSize(w, h);
      t.w = w;
      t.h = h;
    }
    pass(t.c, clearBlack, () => draw(false));
    pass(t.n, clearND, () => draw(true));
    const rect = { left: r.left, top: r.top, width: r.width, height: r.height, bottom: r.top + r.height };
present(rect, t.c, t.n, fx, 1, { y0: 0, h: 1, melt: 0, glitch }, FULL, frameQuad(rect, p, 0.6));
    frameLine(frameQuad(rect, p, 0.6), lineFlicker(glitch));
  }
  /** Gusts of wind on the page behind a shot (`WIND_FRAG`). */
  const windMat = new THREE.ShaderMaterial({
    uniforms: {
      uBand: { value: new THREE.Vector4() },
      uDpr: ink.G.uDpr,
      uK: { value: 1 },
      uGust: { value: 0 },
      uLift: { value: 0 },
      uInk: { value: new THREE.Color() },
      uAlpha: { value: 1 },
      uFew: { value: 0.46 },
      uX: { value: 0.5 },
      uFade: { value: new THREE.Vector2() },
      uSides: { value: new THREE.Vector2() },
    },
    vertexShader: `void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: WIND_FRAG,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const windScene = new THREE.Scene();
  windScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), windMat));
  /** The pen-line melt's scale: its pitch follows the screen, never finer than on a small phone. */
  const meltK = () => Math.max(Math.min(W, H) / 900, 0.6);
  /** The strokes `w` in the band from `from` to `to` (CSS px down the canvas); `u` −1 … 1 its block's pass. */
  function wind(w: Wind, from: number, to: number, u: number, t: number) {
    const top = Math.max(Math.round(from), 0), bottom = Math.min(Math.round(to), H);
    if (bottom <= top) return;
    const k = Math.min(W, H) / 900;
    windMat.uniforms.uBand.value.set(0, H - to, W, to - from); // (GL origin: bottom-left)
    windMat.uniforms.uInk.value.copy(w.ink);
    windMat.uniforms.uAlpha.value = w.alpha;
    windMat.uniforms.uFew.value = w.few;
    windMat.uniforms.uX.value = w.x;
    windMat.uniforms.uFade.value.set(w.fade[0], w.fade[1]);
    windMat.uniforms.uSides.value.set(w.sides[0], w.sides[1]);
    windMat.uniforms.uK.value = k;
    windMat.uniforms.uGust.value = GUSTS_FULL + t * swayK;
    windMat.uniforms.uLift.value = u * WIND_SCROLL * k;
    const y = H - bottom;
    renderer.setRenderTarget(null);
    renderer.setViewport(0, y, W, bottom - top);
    renderer.setScissor(0, y, W, bottom - top);
    renderer.setScissorTest(true);
    renderer.autoClear = false;
    renderer.render(windScene, post.camera);
    renderer.autoClear = true;
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, W, H);
  }
  /** The blast's echo round his eyes' panel (`ECHO_FRAG`). */
  const echoMat = new THREE.ShaderMaterial({
    uniforms: {
      uBand: { value: new THREE.Vector4() },
      uBox: { value: new THREE.Vector4() },
      uTop: { value: new THREE.Vector2() },
      uDpr: ink.G.uDpr,
      uK: { value: 1 },
      uRows: { value: 300 },
      uGust: { value: 0 },
      uInk: { value: ECHO.ink },
      uFew: { value: ECHO.few },
      uFade: { value: new THREE.Vector2(...ECHO.fade) },
      uShard: { value: Array.from({ length: ECHO_SHARDS }, () => new THREE.Vector4()) },
      uShardGold: { value: ECHO.shards.map((s) => s[3]) },
      uLit: { value: ECHO.lit },
      uShade: { value: ECHO.shade },
      uGold: { value: ECHO.gold },
    },
    vertexShader: `void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: ECHO_FRAG,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const echoScene = new THREE.Scene();
  echoScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), echoMat));
  /** The echo in the band `from` … `to` (CSS px down the canvas) round the panel `r`; above `clear` only beyond
   *  `beside` px from the middle; `u` −1 … 1 the panel's pass. */
  function echo(r: { left: number; top: number; width: number; height: number }, from: number, to: number, clear: number, beside: number, u: number, t: number, part: [number, number] = [from, to]) {
    const top = Math.max(Math.round(part[0]), 0), bottom = Math.min(Math.round(part[1]), H);
    if (bottom <= top) return;
    const k = Math.min(W, H) / 900, hw = r.width / 2, hh = r.height / 2;
    const U = echoMat.uniforms;
    U.uBand.value.set(0, H - to, W, to - from);
    U.uBox.value.set(r.left + hw, H - r.top - hh, hw, hh);
    U.uTop.value.set(H - clear, beside);
    U.uK.value = Math.max(k, 0.6);
    U.uRows.value = Math.round(THREE.MathUtils.clamp(hw * 0.78, 110, 340));
    U.uGust.value = t * swayK;
    ECHO.shards.forEach(([deg, off, size], i) => {
      const a = THREE.MathUtils.degToRad(deg), c = Math.cos(a), s = Math.sin(a);
      // (from the panel's edge that way, out; a slow breath of its own)
      const edge = Math.min(hw / Math.max(Math.abs(c), 1e-3), hh / Math.max(Math.abs(s), 1e-3));
      const long = size * Math.max(k, 0.6);
      // (each one breathes out and back and rocks a little, on its own clock: at 5 px they looked stuck)
      const breath = ECHO.sway.px * Math.sin(t * ECHO.sway.speed + i * 2.1) * swayK;
      const d = edge + Math.max(off * hw + (ECHO.drift * u * (size / 60) + breath) * k, 0.5 * long + 16 * k); // (never under the frame)
      U.uShard.value[i].set(c * d, s * d, long, a + 0.12 * Math.sin(i * 4.7) + ECHO.sway.rock * Math.sin(t * ECHO.sway.speed * 1.3 + i * 1.7) * swayK);
    });
    const y = H - bottom;
    renderer.setRenderTarget(null);
    renderer.setViewport(0, y, W, bottom - top);
    renderer.setScissor(0, y, W, bottom - top);
    renderer.setScissorTest(true);
    renderer.autoClear = false;
    renderer.render(echoScene, post.camera);
    renderer.autoClear = true;
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, W, H);
  }
  /** A comic panel over the frame `f`: the scene from the panel's camera in a small shot's HUD frame. */
  const _pq = [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()];
  function panel(s: { left: number; top: number; width: number; height: number }, slot: InsetSlot, open: number, draw: (outline: boolean) => void) {
    // it fades in and grows a little from its centre (`open` is eased in time by the scene)
    const k = 0.94 + 0.06 * open;
    const w = Math.round(s.width * k), h = Math.round(s.height * k);
    const left = Math.round(s.left + (s.width - w) / 2), top = Math.round(s.top + (s.height - h) / 2);
    const r = { left, top, width: w, height: h, bottom: top + h };
    // (a small shot: the HUD frame, the picture cut to it — no paper rim and ink border any more)
    _pq[0].set(r.left, r.top);
    _pq[1].set(r.left + r.width, r.top);
    _pq[2].set(r.left + r.width, r.bottom);
    _pq[3].set(r.left, r.bottom);
    const t = rtPanel[slot];
    pass(t.c, clearBlack, () => draw(false));
    pass(t.n, clearND, () => draw(true));
    present(r, t.c, t.n, NO_FX, open, { y0: 0, h: 1, melt: 0, glitch: 1 - open }, FULL, _pq);
    frameLine(_pq, open);
  }
  /**
   * Draw into a target. `part`: the picture is `w` × `h` CSS px, its top row `y` px down the whole picture —
   * drawn at that very size in the target's corner, so what is on screen while a block scrolls in or out is
   * the same pixels (see uPart in POST_FRAG). Without it the picture fills the target.
   */
  const parts = new Map<THREE.WebGLRenderTarget, { w: number; h: number; y: number }>();
  function pass(target: THREE.WebGLRenderTarget, clear: THREE.Color, draw: () => void, alpha = 1, part?: { w: number; h: number; y: number }) {
    const w = part ? Math.min(Math.max(Math.round(part.w * dpr), 1), target.width) : target.width;
    const h = part ? Math.min(Math.max(Math.round(part.h * dpr), 1), target.height) : target.height;
    target.viewport.set(0, 0, w, h);
    parts.set(target, { w, h, y: part ? part.y * dpr : 0 });
    // (a cut-out's clear is black: its colour is added over what is under it, see the composite)
    renderer.setClearColor(alpha === 0 ? clearSky : clear, alpha);
    renderer.setRenderTarget(target);
    renderer.clear();
    draw();
  }

  /* ---------------- the services' carousel: drag it, or step it with the arrows ---------------- */
  // (the band over the cards is the section's `[data-carousel]`; the canvas places it each frame)
  const carousel = sections.hall[SERVICES_SCENE]?.querySelector<HTMLElement>("[data-carousel]") ?? null;
  // (the contact block's picture under the services: its top runs on a slant, the services' bottom is cut along it)
  const contactStrip = document.querySelector<HTMLElement>("#contact .contact-strip");
  const contactPage = document.querySelector<HTMLElement>("#contact .contact-page");
  // the «Floor 99» plate, moved with the crown's panel over it
  const ridePlate = sections.elevator.querySelector<HTMLElement>("[data-ride-plate]");
  let ridePlateY = NaN;
  const carouselCount = carousel?.querySelector<HTMLElement>("[data-carousel-count]") ?? null;
  let cardPx = 300; // the middle card's width on screen (one step of a drag)
  let carouselKey = "", countShown = -1;
  const drag = { id: -1, x: 0, t: 0, v: 0 };
  const onCarouselDown = (e: PointerEvent) => {
    if (!carousel || (e.target as Element).closest("button") || (e.pointerType === "mouse" && e.button !== 0)) return;
    drag.id = e.pointerId;
    drag.x = e.clientX;
    drag.t = e.timeStamp;
    drag.v = 0;
    carousel.setPointerCapture(e.pointerId);
  };
  const onCarouselMove = (e: PointerEvent) => {
    if (e.pointerId !== drag.id) return;
    const steps = -(e.clientX - drag.x) / Math.max(cardPx, 1);
    const dt = Math.max((e.timeStamp - drag.t) / 1000, 1e-3);
    drag.v = drag.v * 0.6 + (steps / dt) * 0.4; // cards a second, smoothed
    drag.x = e.clientX;
    drag.t = e.timeStamp;
    hall.services.drag(steps);
  };
  const onCarouselUp = (e: PointerEvent) => {
    if (e.pointerId !== drag.id) return;
    drag.id = -1;
    hall.services.release(drag.v * 0.12);
  };
  const onPrev = () => hall.services.step(-1);
  const onNext = () => hall.services.step(1);
  // (on a phone or a tablet: no arrows, a pagination under the front card — and the scroll does not turn it)
  const dots = [...(carousel?.querySelectorAll<HTMLButtonElement>("[data-carousel-dot]") ?? [])];
  const onDot = (e: Event) => hall.services.goTo(Number((e.currentTarget as HTMLElement).dataset.carouselDot));
  for (const d of dots) d.addEventListener("click", onDot);
  const touchUI = window.matchMedia("(pointer: coarse)");
  const prevBtn = carousel?.querySelector("[data-carousel-prev]") ?? null, nextBtn = carousel?.querySelector("[data-carousel-next]") ?? null;
  carousel?.addEventListener("pointerdown", onCarouselDown);
  carousel?.addEventListener("pointermove", onCarouselMove);
  for (const type of ["pointerup", "pointercancel"] as const) carousel?.addEventListener(type, onCarouselUp);
  prevBtn?.addEventListener("click", onPrev);
  nextBtn?.addEventListener("click", onNext);
  const _cc = new THREE.Vector3();
  /** Place the carousel's band over the front card (its arrows outside the side cards) (after the hall's view is set for the drawn part
   *  `vis`; `secTop` the section's top on the canvas) and keep its count current. */
  let carouselLock = ""; // the screen size the band is held at (a phone, a tablet)
  function placeCarousel(vis: { left: number; top: number; width: number; height: number }, secTop: number) {
    if (!carousel) return;
    const cam = hall.camera;
    cam.updateMatrixWorld();
    hall.services.setTall(W < H, W < H && W > 640 && W < PHONE_W ? TABLET_UI : 1);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const c of hall.services.corners) {
      _cc.copy(c).project(cam);
      const x = vis.left + ((_cc.x + 1) / 2) * vis.width, y = vis.top + ((1 - _cc.y) / 2) * vis.height;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    cardPx = x1 - x0;
    hall.services.fit(cardPx);
    // (the arrows stand outside the two side cards: the span between their outer edges, about the middle)
    let span = cardPx;
    for (const c of hall.services.sides) {
      _cc.copy(c).project(cam);
      span = Math.max(span, 2 * Math.abs(vis.left + ((_cc.x + 1) / 2) * vis.width - (x0 + x1) / 2));
    }
    // (on a phone or a tablet the band follows the card only until the card first stands about the screen's
    //  middle, then stays put for that screen size: following the card as the camera moves through the hall,
    //  the pagination under it crept a pixel or two on every scrolled frame; placed once, off screen, it stood
    //  50px off the card)
    if (carouselLock !== `${W}x${H}`) carouselLock = "";
    if (touchUI.matches && !carouselLock && Math.abs((y0 + y1) / 2 - H / 2) < 0.04 * H) carouselLock = `${W}x${H}`;
    const key = touchUI.matches && carouselLock && carouselKey ? carouselKey : `${Math.round(y0 - secTop)},${Math.round(y1 - y0)},${Math.round(span)}`;
    if (key !== carouselKey) {
      carouselKey = key;
      carousel.style.transform = `translate3d(0, ${Math.round(y0 - secTop)}px, 0)`;
      carousel.style.height = `${Math.round(y1 - y0)}px`;
      carousel.style.setProperty("--carousel-span", `${Math.round(span)}px`);
      carousel.dataset.placed = "true";
    }
    const i = hall.services.current();
    if (i !== countShown && carouselCount) {
      countShown = i;
      const n = hall.services.count;
      carouselCount.textContent = `${String(i + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")} · ${SERVICE_CARDS[i].title}`;
      dots.forEach((d, k) => {
        d.dataset.on = String(k === i);
        if (k === i) d.setAttribute("aria-current", "true");
        else d.removeAttribute("aria-current");
      });
    }
  }

  /* ---------------- the services block (SERVICES_BLOCK) ---------------- */
  const _sq = [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()];
  /** A block title's texture into rect `r` (CSS px), drawn only inside `clip`. */
  function titleDraw(title: BlockTitle, r: { left: number; top: number; width: number; height: number }, clip: { top: number; bottom: number; left: number; right: number }) {
    const top = Math.max(r.top, clip.top, 0), bottom = Math.min(r.top + r.height, clip.bottom, H);
    const left = Math.max(r.left, clip.left, 0), right = Math.min(r.left + r.width, clip.right, W);
    if (bottom <= top || right <= left) return;
    renderer.setRenderTarget(null);
    renderer.setViewport(r.left, H - (r.top + r.height), r.width, r.height);
    renderer.setScissor(left, H - bottom, right - left, bottom - top);
    renderer.setScissorTest(true);
    renderer.autoClear = false;
    renderer.render(title.titleScene, post.camera);
    renderer.autoClear = true;
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, W, H);
  }
  /** One layer of a title's crystals (`front` or behind its letters), in `clip` (after its `view`). */
  function titleCrystals(title: BlockTitle, clip: Rect, front: boolean) {
    const drawn = { w: clip.width, h: clip.height, y: clip.top };
    pass(rtColor, clearBlack, () => title.draw(renderer, false, front), 0, drawn);
    pass(rtND, clearND, () => title.draw(renderer, true, front), 1, drawn);
    present(clip, rtColor, rtND, NO_FX, 1, undefined, FULL, null, null, true);
  }
  /** The hall's title in the gap `g` between the lift and the hall (HALL_HEADING), on the black page, below
   *  the lift's picture (`lift`: its bottom); the crystal and its card, drawn after it, rise over it. */
  function heading(g: Rect, lift: number) {
    const T = HALL_HEADING;
    const w = Math.round((W < H ? T.wTall : T.w) * W), h = Math.round(w / hallTitle.aspect);
    const held = lift + (0.5 + T.under) * h; // a place right under the lift, with the page
    const rise = held + T.late * H - H / 2; // how far that is from the middle of the screen (> 0 below)
    // (on a tall screen it lags less: its gap is short there, and at 0.55 it rode over the first scene's top)
    const cy = H / 2 + rise * (W < H ? T.lagTall : T.lag); // (higher while below: under the lift's picture)
    hallTitle.reveal(cy < TITLE_REVEAL.on * H, cy - h / 2 > H, titleDt, !swayK, dpr);
    if (cy - h / 2 > H || cy + h / 2 < 0 || g.top > H + T.reach * H || g.bottom < -T.reach * H) return;
    titleDraw(hallTitle, { left: Math.round((W - w) / 2), top: Math.round(cy - h / 2), width: w, height: h }, { top: 0, bottom: H, left: 0, right: W });
  }
  function services(f: { left: number; top: number; width: number; height: number; bottom: number }, v: number, t: number, origin: DOMRect) {
    const B = SERVICES_BLOCK;
    const tall = W < H;
    const inset = Math.round((tall ? B.insetTall : B.inset) * W);
    const box = { left: inset, top: f.top, width: W - 2 * inset, height: f.height, bottom: f.bottom };
    const clipTop = Math.max(box.top, 0), clipBottom = Math.min(box.bottom, H);
    if (clipBottom <= clipTop) return;
    const clip = { left: box.left, top: clipTop, width: box.width, height: clipBottom - clipTop, bottom: clipBottom };
    fill(box.left, clipTop, box.width, clipBottom - clipTop, B.bg, 1);
    // the grey glow behind the ring (under everything)
    const picTop = Math.round(box.top + (tall ? B.roomTall * H - B.liftTall : B.room * H));
    {
      const u = glowMat.uniforms;
      const gc = picTop + B.glow.y * H;
      u.uCol.value.copy(B.glow.col);
      u.uC.value.set(box.left + box.width / 2, H - gc);
      u.uR.value.set(B.glow.rx * W, B.glow.up * H);
      u.uDown.value = B.glow.down * H;
      u.uK.value = B.glow.k;
      if (gc - B.glow.up * H < clipBottom && gc + B.glow.down * H > clipTop) {
        renderer.setScissor(box.left, H - clipBottom, box.width, clipBottom - clipTop);
        renderer.setScissorTest(true);
        overlay(glowScene);
        renderer.setScissorTest(false);
      }
    }
    // the title: slower than the page, so the panel's top edge uncovers it as it comes up
    const T = B.title;
    const tw = Math.round((tall ? T.wTall : T.w) * box.width), th = Math.round(tw / servicesTitle.aspect);
    const rise = box.top - T.rest * H; // how far the panel is from its rest (> 0 below it)
    const cy = T.at * H + rise * T.lag;
    const tb = { cx: box.left + box.width / 2, cy, w: tw, h: th };
    // it comes in engraved, its crystals popping in behind the same pass (TITLE_REVEAL)
    servicesTitle.reveal(cy < TITLE_REVEAL.on * H, cy - th / 2 > clipBottom || clipTop >= H, titleDt, !swayK, dpr);
    // the crystals rise with the page at their own speeds, the front ones faster than the title
    servicesTitle.update(tb, rise, T.lag, t, swayK, tall);
    servicesTitle.view(clip);
    const titleOn = cy - th < clipBottom && cy + th > clipTop;
    if (titleOn) titleCrystals(servicesTitle, clip, false);
    titleDraw(servicesTitle, { left: Math.round(tb.cx - tw / 2), top: Math.round(cy - th / 2), width: tw, height: th }, { top: clipTop, bottom: clipBottom, left: box.left, right: box.left + box.width });
    // the hall: him from behind before the cards, the ring above, cut out on the dark
    // (the picture runs on B.up screens above its top — the same picture, a taller window onto it: drawn as
    // the middle of one 2 × up taller, so nothing in it moves — the ring's top boxes were cut by its edge)
    // (the scroll leafs through the cards a little, back as it goes back; not under reduced motion)
    if (swayK && !touchUI.matches) hall.services.scroll((v - B.leaf.mid) * B.leaf.cards);
    const picH = box.bottom - picTop;
    const up = Math.round(B.up * H), virtTop = picTop - up, virtH = picH + 2 * up + (tall ? Math.round(B.downTall * H) : 0);
    const visTop = Math.max(virtTop, clipTop), visBottom = clipBottom;
    if (visBottom > visTop && picH > 0) {
      hall.pose(1, SERVICES_SCENE, v, eased, swayK, box.width / H);
      hall.view(box.width, virtH, visTop - virtTop, visBottom - visTop, virtH / H);
      const drawn = { w: box.width, h: visBottom - visTop, y: visTop - virtTop };
      pass(rtColor, clearBlack, () => hall.draw(renderer, false), 0, drawn);
      pass(rtND, clearND, () => hall.draw(renderer, true), 1, drawn);
      const vis = { left: box.left, top: visTop, width: box.width, height: visBottom - visTop, bottom: visBottom };
      const part = { y0: (virtTop + virtH - visBottom) / virtH, h: vis.height / virtH, melt: 0 };
      present(vis, rtColor, rtND, hall.fx, 1, part, FULL, null, null, true);
      placeCarousel(vis, box.top);
    }
    if (titleOn) titleCrystals(servicesTitle, clip, true);
    // the bottom cut on the slant of the contact picture's top, a gutter above it (as wide as the one at its
    // right, where the picture's top meets its page): the corner under it is the page's black
    let cutL = box.bottom, cutR = box.bottom;
    if (contactStrip && contactPage) {
      const sr = contactStrip.getBoundingClientRect(), pr = contactPage.getBoundingClientRect();
      const drop = pr.top - sr.top, gap = pr.top - origin.top - box.bottom, sTop = sr.top - origin.top - gap, sLeft = sr.left - origin.left;
      const at = (x: number) => sTop + (drop * (x - sLeft)) / Math.max(sr.width, 1);
      if (drop > 0) {
        cutL = Math.min(at(box.left), box.bottom);
        cutR = Math.min(at(box.left + box.width), box.bottom);
        if (cutL < clipBottom && cutL < box.bottom)
          cutAway([[box.left, cutL], [box.left + box.width, cutR], [box.left + box.width, box.bottom + 1], [box.left, box.bottom + 1]]);
      }
    }
    // the band's top and bottom edges: a hand-drawn white line, each a little its own width (full width:
    // no side lines)
    const k = Math.min(W, H) / 900;
    const lw = Math.max(2, LINE_W * k);
    _sq[0].set(box.left, box.top + FRAME_JIT[0][1] * k);
    _sq[1].set(box.left + box.width, box.top + FRAME_JIT[1][1] * k);
    _sq[2].set(box.left + box.width, cutR - FRAME_JIT[2][1] * k);
    _sq[3].set(box.left, cutL - FRAME_JIT[3][1] * k);
    hudLine([[_sq[0].x, _sq[0].y], [_sq[1].x, _sq[1].y]], lw * LINE_EDGE[0], false);
    hudLine([[_sq[3].x, _sq[3].y], [_sq[2].x, _sq[2].y]], lw * LINE_EDGE[2], false);
    hudDraw(FRAME_LINE, 1);
  }

  /* ---------------- the loop ---------------- */
  const clock = createFrameClock();
  /** This frame's step (s), for the titles' reveals (TITLE_REVEAL). */
  let titleDt = 0;
  const gate = createDrawGate(!isTouchViewport());
  const swayK = sway ? 1 : 0;
  let frames = 0;
  let gustZero = 0;
  let raf = 0;
  let alive = true;

  /**
   * Every shot drawn once under the cover, before the page counts as loaded: one stop per frame — the page
   * scrolled to the next quarter screen, a frame drawn there, the page put back, all in that frame's task —
   * so nothing is painted scrolled, no observer sees it, and the cover (drawn in a worker) keeps its pace.
   * Before it only the hero's programs were compiled under the cover and 60 more while the visitor scrolled:
   * an iPhone 15 Pro stalled 180–670 ms each time a new scene came in. (Done in one task, 0.4 s in WebKit on a
   * Mac and more on a phone, it froze the cover's picture, which then jumped: in WebKit a worker's canvas is
   * shown through the page's own frames.)
   */
  let toured = false, tourY = 0;
  function tourStep(now: number): boolean {
    const from = window.scrollY, H = window.innerHeight;
    const end = document.documentElement.scrollHeight - H;
    // (as if the lift had been ridden: the page is not held at it and the hall is drawn as it will be;
    // the visitor's own ride is put back after)
    const wasRide = ride, wasT = rideT;
    ride = "done";
    rideT = RIDE.end;
    touring = true;
    try {
      window.scrollTo({ top: Math.min(tourY, end), behavior: "instant" });
      drawFrame(now);
    } finally {
      window.scrollTo({ top: from, behavior: "instant" });
      setRide(wasRide);
      rideT = wasT;
      touring = false;
    }
    tourY += H / 4;
    const done = tourY > end + 1;
    if (done) titleAnchor = null; // (measured again at rest)
    else onLoaded?.(TOURED_FROM + (1 - TOURED_FROM) * (tourY / Math.max(end, 1)) * 0.99);
    return done;
  }
  function frame(now: number) {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    if (!toured && warm === WARM - 1) toured = tourStep(now);
    drawFrame(now);
  }
  function drawFrame(now: number) {
    const { dt, t } = clock.tick(now);
    titleDt = dt;
    clockT = t;
    ink.G.uTime.value = t;
    const k = perFrame(0.06, dt);
    eased.x += (pointer.x - eased.x) * k;
    eased.y += (pointer.y - eased.y) * k;

    // the entrance (null: none, or long over): under the cover only the first frames are drawn
    const clockMs = entranceClock.time();
    const enter = arrived(clockMs) ? null : clockMs;
    // (the sky's wind starts with the first look at it, however long the loading took)
    if (enter !== null && enter < ENTRANCE.fly[0]) gustZero = t;
    ink.G.uGust.value = GUSTS_FULL + t - gustZero;
    if (clockMs !== null && enter === null) entranceClock.stop();
    if (enter !== null && enter < ENTRANCE.fly[0] - 60 && warm >= WARM) {
      frames++; // (alive, though nothing is drawn)
      return;
    }
    if (enter === null && mistOn && titleEl) {
      mistOn = false; // (cut short: the title simply stands)
      titleEl.style.opacity = "";
    }
    const calm = settled(enter), heroSway = swayK * calm;
    const look = calm < 1 ? { x: eased.x * calm, y: eased.y * calm } : eased;

    const origin = canvas.getBoundingClientRect();
    const rc = sections.city.getBoundingClientRect();
    const rw = sections.walk.getBoundingClientRect();
    const rt = sections.tower.getBoundingClientRect();
    const re = sections.elevator.getBoundingClientRect();
    // every block scrolls with the page, at its speed (Lenis smooths the page itself); only the lift
    // block holds it, until 核 is held down and the ride has played
    const rhs = sections.hall.map((e) => e.getBoundingClientRect());
    const hBottom = rhs[rhs.length - 1].bottom - origin.top;
    pinY = Math.round(re.top - origin.top + window.scrollY);
    const lenis = useScroll.getState().lenis;
    if (lenis && lenis !== hooked) hookScroll(lenis);
    syncRide();
    // far past the block (a reload further down — the browser restores the scroll after the first
    // frames —, an anchor, the End key): it does not pull the page back, the ride counts as seen
    if (ride === "wait" && window.scrollY > pinY + H) {
      setRide("done");
      rideT = RIDE.end;
    }
    if (ride === "go") {
      rideT += dt;
      if (rideT >= RIDE.end) setRide("done");
    }
    // keys, the scrollbar, a native touch scroll: past the block while it holds → back to it
    if (ride !== "done" && window.scrollY > pinY + 1) {
      if (lenis) lenis.scrollTo(pinY, { immediate: true, force: true });
      else window.scrollTo(0, pinY);
    }
    // the ride: the cabin rises (01 → 99) in the block's place, then the frame closes in
    const rise = ride === "done" ? 1 : ride === "go" ? climb((rideT - RIDE.rise[0]) / (RIDE.rise[1] - RIDE.rise[0])) : 0;
    // each hall scene: its frame is its section (only the first is held, while the doors part), with
    // framed ones sliding a little faster than the page; `v` how far it has crossed the screen
    const tall = W < H;
    // (how far the last scene's floor runs on below its section, in screens: to the services' top line)
    const touchOver = THREE.MathUtils.lerp(TOUCH_OVER.tall, TOUCH_OVER.wide, THREE.MathUtils.smoothstep(W / H, 0.9, 1.6));
    // (up to the first scene's floor, wherever it ends: on a phone it ends above its section's bottom, and a
    // touch reaching only to that bottom left a band of black between them)
    const touchUp = (rhs[CUTOUT_SCENE].top - rhs[0].bottom) / H + Math.max(0, -(floorEnd ?? 0)) + touchOver;
    const gazeDown = (rhs[SERVICES_SCENE].top - rhs[GAZE_HALL].bottom) / H;
    // (the titles' reveals are set to play again once their blocks are off the screen below — where they
    // are not drawn at all, so their own draws never saw it)
    if (rhs[SERVICES_SCENE].top - origin.top > H) servicesTitle.reveal(false, true, 0, !swayK, dpr);
    if (sections.title.getBoundingClientRect().top - origin.top > H) hallTitle.reveal(false, true, 0, !swayK, dpr);
    const hallScenes = rhs.map((r, i) => {
      const L = HALL_LAYOUT[i];
      const sTop = r.top - origin.top;
      const height = Math.round(r.height);
      const framed = L.w < 1;
      const w = Math.round((framed && tall ? 0.94 : L.w) * W);
      const v = THREE.MathUtils.clamp((H - sTop) / (H + height), 0, 1);
      const top = Math.round(sTop);
      const left = Math.round(r.left - origin.left + (framed && tall ? (W - w) / 2 : L.x * W));
      const frame = { left, top, width: w, height, bottom: top + height };
      // (shown while its picture is on screen, not only its section: the touch's runs touchUp above it
      // and TOUCH_DOWN below, the first's STAND_UP above — tested on the section alone, those parts
      // popped in and out all at once as the section's edge crossed the screen's)
      const up = i === CUTOUT_SCENE ? touchUp : i === 0 ? STAND_UP : i === BURST_SCENE ? BURST_OVER : 0;
      const down = i === CUTOUT_SCENE ? (W < H ? TOUCH_DOWN_TALL : TOUCH_DOWN) : i === 0 ? STAND_DOWN : i === GAZE_HALL ? gazeDown : i === BURST_SCENE ? BURST_OVER : 0;
      // (`c`: the same for the whole picture — the camera's way down, which must last as long as it is seen)
      const c = THREE.MathUtils.clamp((H - sTop + up * H) / (H + height + (up + down) * H), 0, 1);
      return { frame, v, c, framed, shown: frame.bottom + down * H > 0 && frame.top - up * H < H };
    });
    const showHall = hallScenes.some((sc) => sc.shown);
    const hallLive = showHall && hBottom > 0;
    const canvasResized = sizeCanvas();
    const walkExt = Math.round(WALK_ABOVE * rw.height);
    const cardResized = sizeCard(rw, walkExt);
    if (canvasResized || cardResized) gate.force(); // a reallocated buffer is blank: draw now
    if (canvasResized) titleAnchor = null; // the title is measured again for the new screen

    // parallax: where each shot's panel is on its way across the screen (+1 entering … −1 leaving)
    const across = (r: DOMRect) => 1 - 2 * THREE.MathUtils.clamp((H - (r.top - origin.top)) / (H + r.height), 0, 1);
    // the hero: as the page scrolls away from it, its camera cranes down to the street and tilts up to
    // the tower, and the frame closes in from the sides and the bottom (a white line drawn round it)
    const heroS = Math.max(0, -(rc.top - origin.top)); // scrolled into the hero
    const heroRun = Math.max(rc.height - H, 1); // the scroll while it covers the screen
    const heroP = THREE.MathUtils.clamp(heroS / heroRun, 0, 1);
    const heroIn = THREE.MathUtils.smootherstep(heroP, 0, 1);
    const heroDown = THREE.MathUtils.clamp(heroS / Math.max(rc.height, 1), 0, 1); // (until its last row is gone)
    city.update(dt, t, look, heroSway, heroDown);
    walk.update(dt, t, eased, swayK, across(rw));
    tower.update(dt, t, eased, swayK, across(rt));
    elevator.update(dt, t, sway, across(re));
    if (badge && re.bottom > 0 && re.top < H && elevator.tipNdc(_tipN)) {
      const bx = Math.round((_tipN.x * 0.5 + 0.5) * re.width), by = Math.round((0.5 - _tipN.y * 0.5) * re.height);
      const gone = elevator.isHeld() || ride !== "wait";
      const key = `${bx},${by},${gone ? 1 : 0}`;
      if (key !== badgeKey) {
        badgeKey = key;
        // (its right edge stays clear of the button; on a phone never past the screen's left edge)
        badge.style.transform = `translate3d(max(0.75rem, calc(${bx}px - 165%)), ${by}px, 0) translateY(-50%)`;
        badge.dataset.done = gone ? "true" : "false";
      }
    }
    if (ride !== "wait") lift.update(t, rise, THREE.MathUtils.clamp((origin.top - re.top) / H, 0, 1));
    if (hallLive) hall.tick(dt, t, swayK);
    if (!gate.shouldDraw(dt)) return;

    renderer.setRenderTarget(null);
    renderer.setClearColor(pageBg, 1);
    renderer.clear();
    const on = (r: DOMRect) => r.bottom > origin.top && r.top < origin.bottom;
    {
      // the yellow glow between the hero and the street, drawn first of all: under the hero and the
      // street alike (they cover it), it rises from the street's roofs up past the hero's bottom
      const band = local(rw, origin);
      const gc = band.bottom - WALK_GLOW.y * band.height, gUp = WALK_GLOW.up * band.height, gDown = WALK_GLOW.down * band.height;
      if (gc - gUp < H && gc + gDown > 0) {
        const u = glowMat.uniforms;
        u.uCol.value.copy(WALK_GLOW.col);
        u.uC.value.set(W / 2, H - gc);
        u.uR.value.set(WALK_GLOW.rx * W, gUp);
        u.uDown.value = gDown;
        u.uK.value = WALK_GLOW.k;
        overlay(glowScene);
      }
      // a few of the hero sky's strokes on it, behind the houses (and the hero)
      wind(WALK_WIND, band.top - WALK_WIND.up * H, band.top + WALK_WIND.end * H, across(rw), t);
    }
    if (on(rc)) {
      // the frame is the section, closing in; the picture behind it is the screen's width (the frame
      // crops it, never squeezes it) and scrolls up slower than the frame
      const full = local(rc, origin);
      const inX = Math.round(heroIn * (W < H ? HERO_IN_TALL : HERO_IN * W));
      const f = { left: full.left + inX, top: full.top, width: full.width - 2 * inX, height: full.height, bottom: full.bottom };
      const picH = Math.round(H + HERO_LAG * heroRun);
      const picTop = full.top > 0 ? full.top : full.top * HERO_LAG;
      const visTop = Math.max(f.top, 0), visBottom = Math.min(f.bottom, H, picTop + picH);
      if (visBottom > visTop) {
        city.view(full.width, picH, picH / H, visTop - picTop, visBottom - visTop);
        const falling = enter !== null && fall(city.camera, enter);
        const part = { w: full.width, h: visBottom - visTop, y: visTop - picTop };
        pass(rtColor, clearBlack, () => city.draw(renderer, false), 1, part);
        pass(rtND, clearND, () => city.draw(renderer, true), 1, part);
        const vis = { left: f.left, top: visTop, width: f.width, height: visBottom - visTop, bottom: visBottom };
        present(vis, rtColor, rtND, NO_FX, 1, undefined, { x: inX / full.width, y: 0, w: f.width / full.width, h: 1 }, frameQuad(f, heroP, heroIn), null, false, null, false);
        if (enter !== null && (mistOn || enter < ENTRANCE.end)) arrive(enter, origin);
        if (!falling) placeTitle({ left: full.left, width: full.width, top: visTop, height: visBottom - visTop }, full, (rest) => {
          if (rest) {
            city.update(0, t, REST, 0, 0);
            city.view(full.width, picH, picH / H, 0, H);
          } else {
            city.update(0, t, look, heroSway, heroDown);
            city.view(full.width, picH, picH / H, visTop - picTop, visBottom - visTop);
          }
        });
      }
      // (the hero is no shot: its frame is the plain white line, not the shots' HUD frame)
      frameLine(frameQuad(f, heroP, heroIn), THREE.MathUtils.smoothstep(heroIn, 0.02, 0.3), false);
    }
    {
      // the street, cut out: the screen's width, its roofs below the hero with a gap
      const band = local(rw, origin);
      const pic = { left: 0, top: band.top - walkExt, width: W, height: band.height + walkExt + WALK_DOWN, bottom: band.bottom + WALK_DOWN };
      if (pic.bottom > 0 && pic.top < H) {
        ink.G.uMoonDir.value.copy(walk.moonPos).sub(walk.camera.position).normalize();
        walk.cutout(true);
        pass(rtColor2, clearBlack, () => renderer.render(walk.scene, walk.camera), 0);
        walk.outlinePass(true);
        pass(rtND2, clearND, () => renderer.render(walk.scene, walk.camera));
        walk.outlinePass(false);
        walk.cutout(false);
        present(pic, rtColor2, rtND2, NO_FX, 1, undefined, FULL, null, { top: pic.top, band: 0, bottom: pic.bottom, bottomBand: WALK_BOTTOM * H, soft: true }, true);
      }
    }
    // the wind blows behind the tower panel (it stands still under reduced motion)
    const rtl = local(rt, origin);
    wind(TOWER_WIND, rtl.top - TOWER_WIND.up * H, rtl.bottom - TOWER_WIND.end * H, across(rt), t);
    {
      // the tower panel: taller than the screen, its picture lagging behind the frame (parallax), cut to
      // the leaning quad with the ink line; then its two comic panels across its top and bottom edges
      const f = local(rt, origin);
      const p = (1 - across(rt)) / 2;
      if (on(rt)) {
        // (the picture is the whole section and moves with its frame — no parallax: a lagging picture
        // slid the tower down in its frame; the scroll moves the camera instead, see tower.update)
        const picH = f.height;
        const picTop = f.top;
        // (the camera's axis sits TOWER_AXIS of a screen above the picture's middle — the tower breaks out
        // over the frame's top: the picture is drawn as the top of a taller one, 2 × lift more below)
        const lift = Math.round(TOWER_AXIS * H), virtH = picH + 2 * lift;
        // the frame starts TOWER_POP below the section's top; the picture still starts at the section's
        const fr = { left: f.left, top: f.top + Math.round(TOWER_POP * H), width: f.width, height: f.height - Math.round(TOWER_POP * H) };
        const visTop = Math.max(fr.top, 0), visBottom = Math.min(f.bottom, H, picTop + picH);
        if (visBottom > visTop) {
          tower.view(f.width, virtH, virtH / H, 2 * lift + visTop - picTop, visBottom - visTop);
          const part = { w: f.width, h: visBottom - visTop, y: visTop - picTop };
          pass(rtColor, clearSky, () => tower.draw(renderer, false), 1, part);
          pass(rtND, clearND, () => tower.draw(renderer, true), 1, part);
          const vis = { left: f.left, top: visTop, width: f.width, height: visBottom - visTop, bottom: visBottom };
          present(vis, rtColor, rtND, NO_FX, 1, undefined, FULL, frameQuad(fr, p), null, false, null, false);
        }
        // (a big panel, not a small shot: the plain white line; the HUD frame is the small shots')
        frameLine(frameQuad(fr, p), 1, false);
        // above the frame (and over its top line): the tower alone, cut out
        const qt = frameQuad(fr, p);
        const popTop = Math.max(f.top - Math.round(TOWER_UP * H), 0);
        const popBottom = Math.min(Math.ceil(Math.max(qt[0].y, qt[1].y) + (LINE_W + 3) * Math.min(W, H) / 900), H);
        if (popBottom > popTop) {
          tower.view(f.width, virtH, virtH / H, 2 * lift + popTop - picTop, popBottom - popTop);
          tower.towerOnly(true);
          const part = { w: f.width, h: popBottom - popTop, y: popTop - picTop };
          pass(rtColor, clearSky, () => tower.draw(renderer, false), 0, part);
          pass(rtND, clearND, () => tower.draw(renderer, true), 1, part);
          tower.towerOnly(false);
          const pop = { left: f.left, top: popTop, width: f.width, height: popBottom - popTop, bottom: popBottom };
          present(pop, rtColor, rtND, NO_FX, 1, undefined, FULL, null, null, true);
        }
      }
      const insetRect = (s: (typeof TOWER_INSETS)["face" | "feet"]) => {
        const w = Math.round(W * s.w[W < H ? 1 : 0]), h = Math.round(w / s.aspect);
        const left = Math.round(Math.min(f.left + f.width * s.x, W - w - 8));
        const top = Math.round(f.top + f.height * s.y - h * s.centre - across(rt) * -s.drift * H);
        return { left, top, width: w, height: h };
      };
      const face = insetRect(TOWER_INSETS.face);
      comicInset(face, rtInset.face, p, (outline) => {
        tower.aimFace(face.width / Math.max(face.height, 1));
        tower.drawFace(renderer, outline);
      }, TOWER_LIGHT, reveal("tower-face", face.top < 0.88 * H));
      const feet = insetRect(TOWER_INSETS.feet);
      comicInset(feet, rtInset.feet, p, (outline) => {
        walk.aimFeet(feet.width / Math.max(feet.height, 1));
        ink.G.uMoonDir.value.copy(walk.moonPos).sub(walk.feetCam.position).normalize();
        if (outline) walk.outlinePass(true);
        renderer.render(walk.scene, walk.feetCam);
        if (outline) walk.outlinePass(false);
      }, NO_FX, reveal("tower-feet", feet.top < 0.88 * H));
    }
    // the hall's scenes are engraved: the blast's live strokes on their surfaces (uEngrave, FRAG)
    ink.G.uEngrave.value = 1;
    ink.G.uStroke.value = 0;
    heading(local(sections.title.getBoundingClientRect(), origin), re.bottom - origin.top + (W < H ? ELEV_EXT_DOWN_TALL : ELEV_EXT) * H);
    if (showHall) {
      // behind the burst page and his eyes' panel: the blast's echo on the black between them and the last scene
      const rq = sections.eyes.getBoundingClientRect();
      const burstEnd = rhs[BURST_SCENE].bottom - origin.top, gazeTop = rhs[GAZE_HALL].top - origin.top;
      // (in two parts: above the last scene's top under the burst page's panels, below it over the last
      // scene's dark top, after it — so the strokes run on under the eyes' panel too)
      const echoArgs = [local(rq, origin), burstEnd - ECHO.up * H, gazeTop + ECHO.down * H, burstEnd, ((tall ? BURST_PAGE.wTall : BURST_PAGE.w) * W) / 2, -across(rq), t] as const;
      echo(...echoArgs, [echoArgs[1], gazeTop]);
      hallScenes.forEach((sc, i) => {
        if (!sc.shown) return;
        const f = sc.frame;
        if (i === SERVICES_SCENE) {
          services(sc.frame, sc.v, t, origin);
          return;
        }
        if (i === BURST_SCENE) {
          // the burst page (BURST_PAGE, after the reference's figure in a red sun): the room in four
          // panels round a circle; in the circle the blast and him in mid-air, looping in time — the
          // page scrolls with the others, its camera coming down through the room as it passes
          const L = BURST_PAGE;
          const bw = Math.round((tall ? L.wTall : L.w) * W);
          const box = { left: Math.round((W - bw) / 2), top: f.top, width: bw, height: f.height, bottom: f.bottom };
          // (after santionispirits: the frames drift after the pointer, the circle further — layers —
          // and the room's picture stays put behind them, so the panels slide over it)
          const kPx = Math.min(W, H) / 900;
          const drX = Math.round(eased.x * BURST_DRIFT.panels * kPx), drY = Math.round(-eased.y * BURST_DRIFT.panels * 0.6 * kPx);
          const dcX = Math.round(eased.x * BURST_DRIFT.circle * kPx), dcY = Math.round(-eased.y * BURST_DRIFT.circle * 0.6 * kPx);
          const g = Math.max(8, Math.round(L.gutter * bw)), g2 = Math.round(g / 2);
          const splitY = Math.round(box.top + L.split * box.height);
          const half = Math.round((bw - g) / 2);
          // (each a quad, TL TR BR BL, cut out of the one leaning frame: `up` its edges' climb at x, `by` its sides' lean at y)
          // (on a tall screen — a phone — the panels stand straight: the slant read as cut corners there)
          const slant = W < H ? 0 : 1;
          const rise = Math.round((slant * BURST_SLANT.rise * bw) / 2), lean = slant * Math.min(BURST_SLANT.lean * box.height, (BURST_SLANT.most * (W - bw)) / 2);
          const x0 = box.left + drX, x1 = x0 + half, x3 = x0 + bw, x2 = x3 - half;
          const y0 = box.top + drY, y1 = splitY - g2 + drY, y2 = splitY + g2 + drY, y3 = box.bottom + drY;
          const up = (x: number) => Math.round(rise * ((2 * (x - x0)) / bw - 1));
          const by = (y: number) => Math.round(lean * (0.5 - (y - y0) / box.height));
          const tl = x0 + by(y0), tr = x3 + by(y0), bl = x0 + by(y3), br = x3 + by(y3);
          const quads = [
            [[tl, y0 - up(tl)], [x1, y0 - up(x1)], [x1, y1], [x0 + by(y1), y1]],
            [[x2, y0 - up(x2)], [tr, y0 - up(tr)], [x3 + by(y1), y1], [x2, y1]],
            [[x0 + by(y2), y2], [x1, y2], [x1, y3 + up(x1)], [bl, y3 + up(bl)]],
            [[x2, y2], [x3 + by(y2), y2], [br, y3 + up(br)], [x2, y3 + up(x2)]],
          ];
          const R = Math.round(Math.min((tall ? L.rTall : L.r) * bw, L.rMax * box.height));
          const disc = { x: Math.round(box.left + bw / 2) + dcX, y: Math.round(box.top + L.cy * box.height) + dcY, r: R };
          const pad = g;
          hall.pose(flightStory(t, swayK), i, sc.c, eased, swayK, bw / H);
          // the room without him (he is in the circle): one picture over the block, seen through the panels
          // (the room's picture reaches past the block by the drift, so a shifted panel never shows its edge)
          const mx = Math.abs(drX) + Math.ceil(lean / 2) + 2, my = Math.abs(drY) + 2 * rise + 2;
          const visTop = Math.max(box.top - my, 0), visBottom = Math.min(box.bottom + my, H);
          if (visBottom > visTop) {
            const vis = { left: box.left - mx, top: visTop, width: bw + 2 * mx, height: visBottom - visTop, bottom: visBottom };
            hall.view(vis.width, box.height + 2 * my, visTop - (box.top - my), vis.height, (box.height + 2 * my) / H);
            hall.heroShown(false);
            pass(rtColor, clearBlack, () => hall.draw(renderer, false));
            pass(rtND, clearND, () => hall.draw(renderer, true));
            hall.heroShown(true);
            for (const q of quads) {
              const left = Math.min(q[0][0], q[3][0]), right = Math.max(q[1][0], q[2][0]);
              const top = Math.max(Math.min(q[0][1], q[1][1]), visTop), bottom = Math.min(Math.max(q[2][1], q[3][1]), visBottom);
              if (bottom <= top) continue;
              const pr = { left, top, width: right - left, height: bottom - top, bottom };
              for (let k = 0; k < 4; k++) _pq[k].set(q[k][0], q[k][1]);
              const crop = { x: (pr.left - vis.left) / vis.width, y: (vis.bottom - pr.bottom) / vis.height, w: pr.width / vis.width, h: pr.height / vis.height };
              // (the room stays grey: no gold grade over the panels — the light is the circle's alone)
              present(pr, rtColor, rtND, NO_FX, 1, undefined, crop, _pq, null, false, { ...disc, inside: false, pad }, false);
            }
          }
          for (const q of quads) if (Math.min(q[0][1], q[1][1]) < H && Math.max(q[2][1], q[3][1]) > 0) comicLine(q, disc, pad);
          if (disc.y - R < H && disc.y + R > 0) {
            // the circle's camera: behind him, the Core beyond him; the blast pours out of the Core
            hall.aimFlight(t, swayK, eased);
            hall.flightCoreNdc(_coreC);
            const sx = disc.x + _coreC.x * R, sy = disc.y - _coreC.y * R;
            blast(disc.x, disc.y, R, sx, sy, t);
            // over it the crystal breaking apart and him thrown towards us, from behind
            const sq = { left: disc.x - R, top: disc.y - R, width: 2 * R, height: 2 * R, bottom: disc.y + R };
            pass(rtColor, clearBlack, () => hall.drawFlight(renderer, false), 0);
            pass(rtND, clearND, () => hall.drawFlight(renderer, true));
            present(sq, rtColor, rtND, NO_FX, 1, undefined, FULL, null, null, true, { ...disc, inside: true });
            comicLine(null, disc);
          }
          return;
        }
        // every other scene scrolls with the page, its picture its whole section (the camera flies down
        // through it); only the last (from behind, the ring) keeps a one-screen picture in its framed panel
        const first = i === 0;
        const cut = i === CUTOUT_SCENE; // the touch
        const carded = i === CARD_SCENE;
        const whole = first || cut || i === GAZE_HALL;
        // (the touch's picture runs on TOUCH_DOWN of a screen below its section too: its dais stands whole,
        // never cut by the picture's bottom edge; the floor round it ends in cut tiles above that)
        const down = cut ? Math.round((W < H ? TOUCH_DOWN_TALL : TOUCH_DOWN) * H) : i === GAZE_HALL ? Math.round(GAZE_DOWN * H) : 0;
        const picH = whole ? f.height + down : Math.min(f.height, H);
        const imgTop = whole ? f.top : f.top > 0 ? f.top : f.bottom < picH ? f.bottom - picH : 0;
        // (the touch's picture runs on touchUp screens above the section — the crystal is never cut
        // by an edge; the first's runs on STAND_UP: its Core's glow fades out by itself up there)
        const upTop = cut ? imgTop - Math.round(touchUp * H) : first ? imgTop - Math.round(STAND_UP * H) : imgTop;
        if (carded) {
          // it rises from below — out from behind the dais and the floor — faster than the page while the
          // scene comes in (CARD_RISE), then rests in its place in the section and scrolls with it
          const rise = THREE.MathUtils.smootherstep((H - f.top) / H, W < H ? CARD_RISE.fromTall : CARD_RISE.from, W < H ? CARD_RISE.toTall : CARD_RISE.to);
          const offset = THREE.MathUtils.lerp((W < H ? CARD_RISE.belowTall : CARD_RISE.below) * H, TOUCH_CARD.top * f.height, rise);
          const cardTop = Math.round(f.top + offset), cardBottom = Math.round(f.bottom - CARD_BOTTOM * H);
          const card = { left: Math.round(TOUCH_CARD.x * W), top: cardTop, width: Math.round(TOUCH_CARD.w * W), height: Math.max(cardBottom - cardTop, 0) };
          if (card.top < H && card.top + card.height > 0) {
            // a curved cinema screen; the floor (drawn over it, opaque, full width) hides its bottom
            cardDraw(card);
          }
        }
        // (the first scene's floor and the last one's run on below their pictures: the framing stays, the window
        // onto it only reaches further down)
        const visTop = Math.max(cut || first ? upTop : f.top, 0, upTop), visBottom = first ? Math.min(f.bottom + Math.round(STAND_DOWN * H), H) : i === GAZE_HALL ? Math.min(f.bottom + Math.round(gazeDown * H), H) : Math.min(f.bottom + down, H, imgTop + picH);
        if (visBottom <= visTop) return;
        const vis = { left: f.left, top: visTop, width: f.width, height: visBottom - visTop, bottom: visBottom };
        // each scene is posed just before it draws (two scenes on screen are two moments of the story)
        hall.pose(sceneStory(i, sc.v), i, sc.c, eased, swayK, f.width / Math.max(whole ? H : picH, 1));
        const edgeTan = hall.view(f.width, picH, visTop - imgTop, vis.height, whole ? picH / H : 1);
        // the Core's radiance: over the card, under the scene (the crystal covers its middle), not cut
        // by the card's edges
        if (carded) {
          hall.coreNdc(_coreC, _coreT);
          const cx = f.left + ((_coreC.x + 1) / 2) * f.width, cy = visTop + ((1 - _coreC.y) / 2) * vis.height;
          const ty = visTop + ((1 - _coreT.y) / 2) * vis.height;
          if (_coreC.z < 1) rays(cx, cy, Math.max(Math.abs(cy - ty), 8), t);
        }
        if (sc.framed) {
          const b = Math.max(2, Math.round(2 * dpr));
          fill(f.left - b, visTop - b, f.width + 2 * b, vis.height + 2 * b, PAPER, 1);
        }
        // the cut-out scene (the first) is drawn on a clear background; the touch too: its ceiling comes out of
        // the black under the first scene's floor, and its own floor ends in cut tiles on the black
        const cutout = CUTOUT_SCENES.includes(i) || cut;
        const drawn = { w: f.width, h: vis.height, y: visTop - imgTop };
        // (the touch's run above its section drawn less tall: its ceiling's round stays round)
        if (cut) {
          ink.G.uWarp.value.set(Math.atan(edgeTan), TOUCH_WARP);
          hall.seeAll(true);
        }
        pass(rtColor, clearBlack, () => hall.draw(renderer, false), cutout ? 0 : 1, drawn);
        pass(rtND, clearND, () => hall.draw(renderer, true), 1, drawn);
        if (cut) {
          ink.G.uWarp.value.set(0, 0);
          hall.seeAll(false);
        }
        if (first) floorEnd = (visTop + ((1 - hall.floorEndNdc()) / 2) * vis.height - f.bottom) / H;
        const touchEdge = cut ? visTop + ((1 - hall.touchEdgeNdc()) / 2) * vis.height : 0;
        const streak = first
          ? { top: upTop, band: STAND_GLOW_FADE * H, bottom: 0, bottomBand: 0, soft: true }
          // (the touch's ceiling comes out of the black; its floor ends in whole tiles on the black, TOUCH_TILES)
          : cut ? { top: rhs[0].bottom - origin.top + (floorEnd ?? 0.12 - touchOver) * H + (W < H && W < PHONE_W ? TOUCH_SEAM_PHONE : 0), band: (W < H && W < PHONE_W ? TOUCH_FADE_PHONE : W < H ? TOUCH_FADE_TALL : TOUCH_FADE) * H, bottom: 0, bottomBand: 0, soft: true, quick: !(W < H && W < PHONE_W) }
          // (the last one's dark is a shade darker than the page: its empty top comes out of the page's black, no edge)
          : i === GAZE_HALL ? { top: f.top, band: GAZE_RISE * H, bottom: 0, bottomBand: 0, soft: true } : null;
        const part = { y0: (imgTop + picH - visBottom) / picH, h: vis.height / picH, melt: 0 };
        present(vis, rtColor, rtND, hall.fx, 1, part, FULL, null, streak, cutout);
        // comic panels inside the frame (they scroll with it); those that re-pose it (the feet) draw last
        for (const inset of [...hall.insets()].sort((a, b) => Number(!!a.before) - Number(!!b.before))) {
          const [sx, sy, sw, sh] = HALL_SLOTS[inset.slot];
          // placed in the picture, drifting against it a little (parallax)
          // (the touch's section is taller than the screen: its panel sits halfway down it, by his hand)
          const drift = Math.round((0.5 - sc.v) * 0.1 * H) + (cut ? Math.round((f.height - H) / 2) : 0);
          const phone = W < H && W < PHONE_W;
          // (on a phone the first scene shows no profile: slot c — the yellow card and the plate fill it)
          if (phone && inset.slot === "c") continue;
          const onFloor = cut && phone && inset.slot === "a";
          const r = onFloor
            ? (() => {
                // (on the floor below his feet, hung from where it runs out: it goes up with the picture — tied to
                // the section it lagged behind the camera's way down and slid off the floor onto the black)
                const pw = Math.round(TOUCH_PANEL_TALL.w * W), ph = Math.round(TOUCH_PANEL_TALL.h * H);
                const top = Math.round(touchEdge - TOUCH_PANEL_TALL.up * ph + TOUCH_PANEL_TALL.down);
                return { left: Math.round((W - pw) / 2), top, width: pw, height: ph };
              })()
            : { left: Math.round(f.left + sx * f.width), top: Math.round(imgTop + sy * H + drift), width: Math.round(sw * W), height: Math.round(sh * H) };
          if (r.top + r.height < 0 || r.top > H) continue;
          hall.fitInset(inset.camera, r.width / Math.max(r.height, 1));
          inset.before?.();
          panel(r, inset.slot, inset.open, (outline) => hall.draw(renderer, outline, inset.camera));
        }
      });
      echo(...echoArgs, [gazeTop, echoArgs[2]]);
    }
    {
      // his eyes, close up — a panel of its own above the last scene: the hall posed as there (he lies on
      // his back, looking up at the crystals), seen from just above his face
      const r = local(sections.eyes.getBoundingClientRect(), origin);
      if (r.top < H && r.bottom > 0) {
        hall.pose(sceneStory(GAZE_HALL, 0.5), GAZE_HALL, 0.5, eased, swayK, r.width / Math.max(r.height, 1), true);
        hall.aimEyes(r.width / Math.max(r.height, 1));
        // (his face in the crystals' warm light: the gold grade, from above his brows)
        comicInset(r, rtInset.eyes, 0.5, (outline) => hall.drawEyes(renderer, outline), EYES_LIGHT, reveal("eyes", r.top < 0.88 * H));
      }
    }
    ink.G.uEngrave.value = 0;
    ink.G.uStroke.value = 1; // (every scene outside the hall: the same strokes over their own dark tones)
    // the lift block: its picture runs on ELEV_EXT of a screen above and below the section, fading in out
    // of the black above (off screen while the block holds the page); below it ends in a hard edge with the
    // hand-drawn white line, and the hall's title comes out from under it (heading)
    const sec = local(re, origin);
    const ext = Math.round(ELEV_EXT * H);
    const pic = { top: sec.top - ext, bottom: sec.bottom + (W < H ? Math.round(ELEV_EXT_DOWN_TALL * H) : ext) };
    const picTop = Math.max(pic.top, 0), picBottom = Math.min(pic.bottom, H);
    if (picBottom > picTop) {
      const vis = { left: sec.left, top: picTop, width: sec.width, height: picBottom - picTop, bottom: picBottom };
      const fade = { top: pic.top, band: ext, bottom: pic.bottom, bottomBand: 0, soft: true };
      const part = { w: sec.width, h: picBottom - picTop, y: picTop - pic.top };
      // the hand and the panel — until the doors have shut over them
      if (ride === "wait" || rideT < RIDE.swap) {
        elevator.view(sec.width, sec.height, picTop - sec.top, picBottom - picTop);
        pass(rtColor, clearBlack, () => elevator.draw(renderer, false), 1, part);
        pass(rtND, clearND, () => elevator.draw(renderer, true), 1, part);
        elevator.clearView();
        // the cabin's light warms a little as the button takes (the yellow of 核)
        const warm = ride === "go" ? 0.3 * THREE.MathUtils.smoothstep(rideT, 0, RIDE.shut[1]) : 0;
        const tip = elevator.tipNdc(_tipN);
        const fx: PostFx = { ...NO_FX, glow: warm, focusX: tip ? _tipN.x * 0.5 + 0.5 : 0.5, focusY: tip ? _tipN.y * 0.5 + 0.5 : 0.5 };
        present(vis, rtColor, rtND, fx, 1, undefined, FULL, null, fade);
      }
      // the ride, in the block's place: the doors part on it and the cabin rises; after, it scrolls
      // away with the page like the rest, fading in and out of the black the same way
      if (ride !== "wait" && rideT >= RIDE.swap) {
        lift.view(sec.width, sec.height, picTop - sec.top, picBottom - picTop);
        pass(rtColor, clearBlack, () => lift.draw(renderer, false), 1, part);
        pass(rtND, clearND, () => lift.draw(renderer, true), 1, part);
        present(vis, rtColor, rtND, { ...NO_FX, farInk: 1 }, 1, undefined, FULL, null, fade);
        // while it rises, a comic panel: he looks out of the window, the city in his glasses (it scans
        // in once the doors are open and out again just before 99; the lenses mirror this very picture)
        if (ride === "go") {
          const g = Math.max(1 - THREE.MathUtils.clamp((rideT - RIDE.look[0]) / 0.9, 0, 1), THREE.MathUtils.clamp((rideT - RIDE.look[1]) / 0.45, 0, 1));
          if (g < 1) {
            const w = Math.round(W * (W < H ? 0.6 : 0.3)), h = Math.round(w / 1.7);
            const r = { left: Math.round(sec.left + sec.width - w - 0.06 * W), top: Math.round(sec.top + 0.62 * H - h / 2), width: w, height: h };
            const city = rtColor.texture;
            comicInset(r, rtInset.look, 0.5, (outline) => {
              tower.fitLook(r.width / Math.max(r.height, 1));
              tower.drawLook(renderer, outline, city);
            }, NO_FX, g);
          }
        } else {
          // at 99, over the plate: the tower's crown from outside, the Core burning in its cage — what
          // waits behind the doors (it scans in as the plate comes up, then scrolls away with the block)
          const tallS = W < H;
          // (on a tall screen it fits between the floor's number and the plate)
          const w = Math.round(tallS ? Math.min(W * CROWN_PANEL.wTall, H * CROWN_PANEL.hTall * CROWN_PANEL.aspect) : W * CROWN_PANEL.w), h = Math.round(w / CROWN_PANEL.aspect);
          // the plate under it: on a tall screen it drifts with the panel (stacked, apart they slid into each
          // other); on a wide one the panel pulls away from it, faster, from where the ride left the page on
          // (the section's top at the screen's: above that they move together, so never into each other)
          const ac = across(re);
          const plateDrift = Math.round(-ac * (tallS ? CROWN_PANEL.drift : CROWN_PANEL.plateWide) * H);
          const atRest = 1 - 2 * THREE.MathUtils.clamp(H / (H + re.height), 0, 1);
          const drift = tallS ? plateDrift : plateDrift + Math.round(Math.min(0, atRest - ac) * (CROWN_PANEL.driftWide - CROWN_PANEL.plateWide) * H);
          const cy = (tallS ? CROWN_PANEL.yTall * H - CROWN_PANEL.liftTall : CROWN_PANEL.y * H) + drift;
          if (ridePlate && plateDrift !== ridePlateY) {
            ridePlateY = plateDrift;
            ridePlate.style.translate = `0 ${plateDrift}px`;
          }
          const r = { left: Math.round(sec.left + sec.width - w - CROWN_PANEL.right * W), top: Math.round(sec.top + cy - h / 2), width: w, height: h };
          comicInset(r, rtInset.crown, 0.5, (outline) => {
            city.aimCrown(r.width / Math.max(r.height, 1), t, swayK);
            city.drawCrown(renderer, outline);
          }, NO_FX, reveal("lift-crown", true));
        }
      }
      // the doors: they slide shut over the hand, a thread of light in the seam, and part on the ride
      if (ride === "go") {
        const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
        const shut = ease(THREE.MathUtils.clamp((rideT - RIDE.shut[0]) / (RIDE.shut[1] - RIDE.shut[0]), 0, 1));
        const part = ease(THREE.MathUtils.clamp((rideT - RIDE.open[0]) / (RIDE.open[1] - RIDE.open[0]), 0, 1));
        const seam = THREE.MathUtils.smoothstep(rideT, RIDE.shut[1] - 0.05, RIDE.shut[1] + 0.15) * (1 - THREE.MathUtils.smoothstep(rideT, RIDE.open[0], RIDE.open[0] + 0.25));
        doors(sec, shut * (1 - part), seam);
      }
      if (pic.bottom <= H) {
        const k = Math.min(W, H) / 900;
        const y = pic.bottom - 0.5 * Math.max(2, LINE_W * k);
        hudLine([[sec.left, y - FRAME_JIT[3][1] * k], [sec.left + sec.width, y - FRAME_JIT[2][1] * k]], Math.max(2, LINE_W * k) * LINE_EDGE[2], false);
        hudDraw(FRAME_LINE, 1);
      }
    }
    frames++;
    // (the last warm frame waits for the tour)
    if (!touring && warm < WARM && (toured || warm < WARM - 1) && ++warm === WARM) onLoaded?.(1);
  }

  function dispose() {
    alive = false;
    cancelAnimationFrame(raf);
    window.removeEventListener("pointermove", onPointer);
    sections.elevator.removeEventListener("pointermove", onLiftMove);
    sections.elevator.removeEventListener("pointerdown", onLiftDown);
    for (const type of ["pointerup", "pointercancel", "pointerleave"] as const) sections.elevator.removeEventListener(type, onLiftUp);
    sections.elevator.removeEventListener("nocturne:press-core", onLiftCore);
    carousel?.removeEventListener("pointerdown", onCarouselDown);
    carousel?.removeEventListener("pointermove", onCarouselMove);
    for (const type of ["pointerup", "pointercancel"] as const) carousel?.removeEventListener(type, onCarouselUp);
    for (const d of dots) d.removeEventListener("click", onDot);
    prevBtn?.removeEventListener("click", onPrev);
    nextBtn?.removeEventListener("click", onNext);
    if (hooked && hooked.options.virtualScroll === ownHook) hooked.options.virtualScroll = prevHook; // the page's scroll is its own again
    unwatch();
    for (const rt of [rtColor, rtND, rtColor2, rtND2, rtPanel.a.c, rtPanel.a.n, rtPanel.b.c, rtPanel.b.n, rtPanel.c.c, rtPanel.c.n, rtInset.face.c, rtInset.face.n, rtInset.feet.c, rtInset.feet.n, rtInset.look.c, rtInset.look.n, rtInset.crown.c, rtInset.crown.n, rtInset.eyes.c, rtInset.eyes.n]) rt.dispose();
    fillMat.dispose();
    cutMat.dispose();
    cutGeo.dispose();
    windMat.dispose();
    echoMat.dispose();
    cardMat.dispose();
    glowMat.dispose();
    hudGeo.dispose();
    doorsMat.dispose();
    raysMat.dispose();
    blastMat.dispose();
    comicLineMat.dispose();
    servicesTitle.dispose();
    hallTitle.dispose();
    mist?.dispose();
    if (titleEl) titleEl.style.opacity = "";
    renderer.dispose();
    renderer.forceContextLoss(); // hand the GPU memory back now (releaseContext)
    canvas.remove();
  }

  try {
    // (the ride's cabin has the very panel the hand presses)
    const panel = elevator.ready.then(() => lift.mountKeypad(elevator.keypad()));
    const parts: Promise<unknown>[] = [city.ready, walk.ready, tower.ready, panel, lift.ready, hall.ready, servicesTitle.ready, hallTitle.ready];
    if (mist) parts.push(document.fonts.ready);
    let here = 0;
    // (a part that fails is reported by `Promise.all` below)
    parts.forEach((part) => void part.then(() => onLoaded?.(++here / (parts.length + 1)), () => undefined));
    await Promise.all(parts);
  } catch (error) {
    dispose();
    throw error;
  }
  sizeCanvas();
  raf = requestAnimationFrame(frame);

  return { canvas, gl, frames: () => frames, dispose };
}
