// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The services"

/**
 * The services block's cards (after the reference's HUD panels in a hall, IT Empire): five glass panels
 * floating on a ring round the Core's empty cradle, a carousel — three in front (the middle one square
 * on, the two beside it turned towards him), two behind, small and far. Dragged (or stepped with the
 * arrows) the ring turns: the next one comes round to the front. Each is a cyberpunk HUD
 * card in our ink (a dark glass, a white line with cut corners, a tab, yellow hazard stripes) with its
 * words drawn into its texture, and in its middle a crystal of its own colour turning slowly (the burst's
 * new crystals, as services), its glow behind it; a soft beam of light stands behind the middle one.
 * They stand in the hall's own scene, so he stands in front of them.
 */
import * as THREE from "three";

import { SERVICE_CARDS, type ServiceCard } from "@/data/services";

import { crystalGeometry, CRYSTAL_COLS } from "./core-burst";
import type { Ink } from "./ink";

/**
 * The carousel (m): the five cards stand on a ring round the Core's empty cradle (`centre`, radius `r`),
 * after IT Empire's — three in front (the middle one square on, the two beside it turned towards him)
 * and two behind, small and far, seen between them. Dragged, the whole ring turns. A card `θ` round the
 * ring from the front faces outwards while in the front half and turns back to face him in the back half
 * (its yaw `yaw` × sign θ · min(|θ|, π − |θ|): continuous at the sides; facing straight out, the side
 * ones stood edge-on to him), so all show their faces. `h`
 * the cards' height (0.75 of that wide); the back ones stand up to `lift` m higher (seen over the front
 * ones). The crystals stand `ahead` m in front of their card's face. `start`: the card in front at first.
 */
const CAROUSEL = { centre: new THREE.Vector3(0, 2.95, -2.0), r: 3.9, h: 2.9, lift: 1.0, yaw: 0.5, ahead: 0.18, start: 2 };
/** How fast the carousel settles on its card (per second, `damp`): after the arrows and the hand, and (calmer)
 *  after the scroll. */
const SETTLE = { hand: 7, scroll: 3.2 };
/** The scroll turns the carousel a little as the block passes (`scroll`); once the page has stood still for
 *  this long (s), it settles on the nearest card. */
const SCROLL_REST = 0.18;
/** The card's texture (px) and its glass, line and type colours. */
const TEX = { w: 768, h: 1024 };
const GLASS = "rgba(3, 19, 24, 0.92)";
const LINE = "rgba(249, 239, 215, 0.95)";
const DIM = "rgba(249, 239, 215, 0.78)";
const YELLOW = "#efbc74";

/** The type's size on the front card, as it is read on the screen (CSS px): the words, the tags and the
 *  tab's labels. `least`: never under this in the texture (px), however large the card stands. */
const TYPE = { text: 15, tags: 15, label: 14, least: 30 };
/** The crystal's reticle at its full size: its radius (× the card's width). It stands between the tab's labels and
 *  the highest title of the five; where the type needs the room (a phone), it and the crystal are smaller. */
const RETICLE = { r: 0.23, gap: 26 };
/** On a tall screen (a phone) the cards are this much larger: the ring stands far off there, its type had no room
 *  (at 1.32 the front card was half the screen's width: small to read; 1.95 too large), and their type this much
 *  larger too. Past `RISE_FROM` they stand higher by what they grow: at their centre's height the larger card's
 *  foot went into the floor and cut its tags off. */
const TALL_SCALE = 1.8;
/** (the words and the tags stay at TYPE's size there — at 1.4× they read huge on a phone.) On a phone only
 *  some 2.5 m either side of the front card's middle is on the screen, the card taking 1.7 of it: the cards
 *  beside it stand `TALL_SPREAD` × the ring's offset across, `TALL_NEAR` of the way forward to it, at
 *  `TALL_SIDE` × its size and turned only `TALL_YAW` — a strip of each at the screen's edges, a gap between.
 *  (Spread out to 1.5 and more, set back round the ring, they went past the screen's edges altogether;
 *  at the ring's own place, size and yaw they touched the front card.) */
const TALL_TYPE = 1.4;
const TALL_SPREAD = 1.04;
const TALL_SIDE = 0.8;
const TALL_YAW = 0.12;
const TALL_NEAR = 0.7;
const RISE_FROM = 1.32;
/** The title on the card (texture px): its size and line height. */
const TITLE = { size: 64, line: 68 };

/** The card's HUD outline (texture px): its top-left tab, the top-right and bottom-left cuts. */
function hudPath(g: CanvasRenderingContext2D, w: number, h: number, inset: number) {
  const i = inset, t = 22, x0 = w * 0.16, x1 = w * 0.46, cr = 70, cl = 46;
  g.beginPath();
  g.moveTo(i, i + t);
  g.lineTo(x0 - t, i + t);
  g.lineTo(x0, i);
  g.lineTo(x1, i);
  g.lineTo(x1 + t, i + t);
  g.lineTo(w - i - cr, i + t);
  g.lineTo(w - i, i + t + cr);
  g.lineTo(w - i, h - i);
  g.lineTo(i + cl, h - i);
  g.lineTo(i, h - i - cl);
  g.closePath();
}

/** Lines of `text` that fit `maxW` in the context's current font. */
function wrap(g: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (g.measureText(next).width > maxW && line) {
      out.push(line);
      line = word;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

/** Where a card's words stand (texture px), its type `k` texture px per CSS px of the front card on the screen
 *  (× `typeK` on a phone: the tab's labels grow by it, the words and the tags stay at TYPE's size; × `ui` on an
 *  upright tablet — the interface's larger pixel there). */
function layout(g: CanvasRenderingContext2D, card: ServiceCard, caption: string, k: number, typeK: number, ui: number) {
  const { w, h } = TEX;
  const size = (css: number) => Math.round(Math.max(css * k, TYPE.least));
  const text = size((TYPE.text * ui) / typeK), label = size(TYPE.label), leading = Math.round(text * 1.3);
  // (between the title and the words: 22 texture px, and on a phone 6 CSS px more — they read cramped there)
  const gap = 22 + (typeK > 1 ? Math.round((6 * ui * k) / typeK) : 0);
  let tags = size((TYPE.tags * ui) / typeK);
  // (the title and the tags never run out of the card: they give way to its width)
  g.letterSpacing = "0px";
  g.font = `700 ${tags}px ${caption}`;
  tags = Math.floor(tags * Math.min(1, (w - 84) / g.measureText(card.tags.toUpperCase()).width));
  const rule = h - 62 - Math.round(tags * 1.35);
  g.font = `700 ${TITLE.size}px ${caption}`;
  g.letterSpacing = "3px";
  const title = wrap(g, card.title.toUpperCase(), w - 110);
  g.font = `500 ${text}px ${caption}`;
  g.letterSpacing = "0px";
  const lines = wrap(g, card.text, w - (k > 3 ? 84 : 120));
  // from under the reticle down; moved up if the words would run into the rule over the tags
  const tall = (title.length - 1) * TITLE.line + TITLE.size / 2 + gap + lines.length * leading;
  const y = Math.min(h * 0.6, rule - 14 - tall);
  return { text, tags, label, leading, gap, rule, title, lines, y };
}
type Layout = ReturnType<typeof layout>;
/** The crystal's place, the same on all the cards: its centre's height and the reticle's radius (texture px). */
function crystalSpot(all: readonly Layout[]) {
  const top = 64 + all[0].label / 2 + RETICLE.gap;
  const bottom = Math.min(...all.map((l) => l.y)) - TITLE.size / 2 - RETICLE.gap;
  const r = Math.min(TEX.w * RETICLE.r, (bottom - top) / 2);
  return { y: (top + bottom) / 2, r };
}

/** Draw a card's face. */
function drawCard(c: HTMLCanvasElement, card: ServiceCard, caption: string, l: Layout, spot: { y: number; r: number }) {
  const g = c.getContext("2d");
  if (!g) return;
  const { w, h } = TEX;
  g.clearRect(0, 0, w, h);
  // the glass, darker at the bottom
  hudPath(g, w, h, 6);
  const glass = g.createLinearGradient(0, 0, 0, h);
  glass.addColorStop(0, "rgba(13, 43, 46, 0.86)");
  glass.addColorStop(1, GLASS);
  g.fillStyle = glass;
  g.fill();
  // fine scan lines across the glass
  g.save();
  hudPath(g, w, h, 6);
  g.clip();
  g.fillStyle = "rgba(255, 255, 255, 0.025)";
  for (let y = 0; y < h; y += 6) g.fillRect(0, y, w, 2);
  g.restore();
  // the white line round it
  g.lineJoin = "miter";
  g.strokeStyle = LINE;
  g.lineWidth = 5;
  hudPath(g, w, h, 6);
  g.stroke();
  // yellow: hazard stripes in the notch left of the tab, a small square in the bottom right
  g.fillStyle = YELLOW;
  for (let i = 0, x = 26; i < 3; i++, x += 26) {
    g.beginPath();
    g.moveTo(x + 12, 12);
    g.lineTo(x + 26, 12);
    g.lineTo(x + 14, 24);
    g.lineTo(x, 24);
    g.closePath();
    g.fill();
  }
  g.fillRect(w - 44, h - 44, 18, 18);
  // the number in the tab, and a label on the right
  g.textBaseline = "middle";
  g.font = `700 ${l.label}px ${caption}`;
  g.fillStyle = YELLOW;
  g.textAlign = "left";
  g.fillText(`N°${card.no}`, w * 0.16 + 14, 64);
  g.fillStyle = DIM;
  g.textAlign = "right";
  g.fillText("// LEAGUE", w - 92, 64);
  // the crystal's place (the 3D crystal turns in front of it): a reticle
  const cx = w / 2, cy = spot.y, r = spot.r;
  g.strokeStyle = "rgba(249, 239, 215, 0.28)";
  g.lineWidth = 2;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([6, 10]);
  g.beginPath();
  g.arc(cx, cy, r * 0.78, 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([]);
  g.strokeStyle = LINE;
  g.lineWidth = 4;
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * (r - 14), cy + Math.sin(a) * (r - 14));
    g.lineTo(cx + Math.cos(a) * (r + 14), cy + Math.sin(a) * (r + 14));
    g.stroke();
  }
  // the title (the hero's display face), the words, the tags
  g.textAlign = "center";
  g.fillStyle = LINE;
  // (the caption face, bold and spaced: the hero's decorative face read badly this small)
  g.font = `700 ${TITLE.size}px ${caption}`;
  g.letterSpacing = "3px";
  let y = l.y;
  for (const line of l.title) {
    g.fillText(line, cx, y);
    y += TITLE.line;
  }
  g.letterSpacing = "0px";
  g.font = `500 ${l.text}px ${caption}`;
  g.fillStyle = DIM;
  y += TITLE.size / 2 + l.gap - TITLE.line + Math.round(l.leading / 2);
  for (const line of l.lines) {
    g.fillText(line, cx, y);
    y += l.leading;
  }
  g.strokeStyle = "rgba(249, 239, 215, 0.3)";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(70, l.rule);
  g.lineTo(w - 70, l.rule);
  g.stroke();
  g.font = `700 ${l.tags}px ${caption}`;
  g.fillStyle = YELLOW;
  g.fillText(card.tags.toUpperCase(), cx, Math.round((l.rule + h - 10) / 2));
}

const CARD_VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
/** The glass: the card's texture, premultiplied (a cut-out composite adds what is drawn over the page),
 *  a faint shimmer running down it. */
const CARD_FRAG = /* glsl */ `
  uniform sampler2D uMap; uniform float uTime; uniform float uSeed; uniform float uAlpha; varying vec2 vUv;
  void main() {
    vec4 c = texture2D(uMap, vUv);
    float band = exp(-pow((fract(vUv.y * 0.6 - uTime * 0.05 + uSeed) - 0.5) * 9.0, 2.0)) * 0.06;
    c.rgb += band * c.a;
    gl_FragColor = vec4(c.rgb * c.a, c.a) * uAlpha;
  }`;
/** A crystal's glow behind it (additive, colour pass only). */
const GLOW_FRAG = /* glsl */ `
  uniform vec3 uCol; uniform float uK; varying vec2 vUv;
  void main() {
    float r = length(vUv - 0.5) * 2.0;
    vec3 c = uCol * (pow(max(1.0 - r, 0.0), 2.4) * 0.8 + pow(max(1.0 - r * 2.2, 0.0), 2.0) * 0.6) * uK;
    gl_FragColor = vec4(c, 0.0);
  }`;

/** The beam behind the middle card (additive, colour pass only): a soft vertical shaft of warm light. */
const BEAM_FRAG = /* glsl */ `
  uniform vec3 uCol; uniform float uK; varying vec2 vUv;
  void main() {
    float x = abs(vUv.x - 0.5) * 2.0;
    float a = pow(max(1.0 - x, 0.0), 3.0) * smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
    gl_FragColor = vec4(uCol * a * uK, 0.0);
  }`;

const wrapSteps = (d: number, n: number) => ((((d + n / 2) % n) + n) % n) - n / 2;

export function createServiceCards(ink: Ink, coreMaterial: THREE.Material, fonts: { title: string; caption: string }) {
  const group = new THREE.Group();
  const cards: THREE.Mesh[] = [];
  const crystals: THREE.Mesh[] = [];
  const glows: THREE.Mesh[] = [];
  const canvases: HTMLCanvasElement[] = [];
  const textures: THREE.CanvasTexture[] = [];
  SERVICE_CARDS.forEach((card, i) => {
    const c = document.createElement("canvas");
    c.width = TEX.w;
    c.height = TEX.h;
    canvases.push(c);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = 8;
    textures.push(tex);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: tex }, uTime: ink.G.uTime, uSeed: { value: i * 0.37 }, uAlpha: { value: 1 } },
      vertexShader: CARD_VERT,
      fragmentShader: CARD_FRAG,
      transparent: true,
      premultipliedAlpha: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    // (sized 1 = the middle card; place() scales and places it)
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(CAROUSEL.h * (TEX.w / TEX.h), CAROUSEL.h), mat);
    mesh.frustumCulled = false;
    group.add(mesh);
    cards.push(mesh);
    // its crystal, in front of the reticle (crystalSpot)
    const col = CRYSTAL_COLS[card.col % CRYSTAL_COLS.length];
    const base = coreMaterial as THREE.ShaderMaterial;
    const cm = base.clone();
    for (const key of Object.keys(base.uniforms)) cm.uniforms[key] = base.uniforms[key];
    cm.uniforms.uCoreCol = { value: new THREE.Vector3(col[0], col[1], col[2]) };
    const crystal = new THREE.Mesh(crystalGeometry(0.2 * 0.62, 0.62 * 0.62, 0.4 * 0.62, 0.3 * 0.62), cm);
    crystal.frustumCulled = false;
    crystal.userData.base = new THREE.Vector3();
    group.add(crystal);
    crystals.push(crystal);
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.ShaderMaterial({
        uniforms: { uCol: { value: new THREE.Vector3(col[0], col[1], col[2]) }, uK: { value: 1 } },
        vertexShader: CARD_VERT,
        fragmentShader: GLOW_FRAG,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
      }),
    );
    glow.frustumCulled = false;
    group.add(glow);
    glows.push(glow);
  });

  // the beam of light behind the middle card
  const beam = new THREE.Mesh(
    new THREE.PlaneGeometry(1.6, 7),
    new THREE.ShaderMaterial({
      uniforms: { uCol: { value: new THREE.Vector3(1.0, 0.86, 0.5) }, uK: { value: 0.32 } },
      vertexShader: CARD_VERT,
      fragmentShader: BEAM_FRAG,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
    }),
  );
  beam.frustumCulled = false;
  beam.position.set(CAROUSEL.centre.x, CAROUSEL.centre.y + 0.6, CAROUSEL.centre.z + CAROUSEL.r - 0.25);
  group.add(beam);

  /* ---------------- the carousel ---------------- */
  const N = SERVICE_CARDS.length;
  let pos = CAROUSEL.start; // the card in the middle (fractions while sliding); unbounded, wrapped per card
  let target = CAROUSEL.start; // where the arrows and the hand have brought it
  let turned = 0; // and how far the page's scroll has turned it besides (cards)
  let still = 1; // s since the scroll last turned it
  let held = false;
  let byScroll = false; // what moved it last
  /** Where it is going: with the scroll while the page moves, a whole card once it stands. */
  const goal = () => (held || still < SCROLL_REST ? target + turned : Math.round(target + turned));
  let scale = 1; // the cards' size (TALL_SCALE on a tall screen)
  let typeK = 1; // their type's (TALL_TYPE there)
  let ui = 1; // the words' and tags' scale (an upright tablet's larger interface pixel)
  let spread = 1; // how far apart round the ring (TALL_SPREAD there)
  let side = 1; // the other cards' size against the front one's (TALL_SIDE there)
  let near = 0; // how far the side cards come forward (TALL_NEAR there)
  let yawK = CAROUSEL.yaw; // how far the cards turn with their place round the ring (TALL_YAW there)
  /** A card's offset across (m), `steps` round the ring from the front (`th` its angle). On a phone the ones
   *  beside the front one stand `spread` × out, and those behind go on out past them, off the screen (round the
   *  ring they stood in the gap between the front card and the side ones). */
  const across = (steps: number, th: number) => {
    if (spread === 1) return CAROUSEL.r * Math.sin(th);
    const a = Math.abs(steps);
    return Math.sign(steps) * CAROUSEL.r * spread * (a <= 1 ? Math.abs(Math.sin(th)) : Math.sin((Math.PI * 2) / N) + (a - 1));
  };
  /** Its depth (m from the ring's centre): on a phone the ones beside the front card come `near` of the way
   *  forward to it — set back round the ring, they went behind the hall's columns at the screen's edges. */
  const deep = (steps: number, th: number) =>
    CAROUSEL.r * (Math.cos(th) + near * (1 - Math.cos((Math.min(Math.abs(steps), 1) * Math.PI * 2) / N)));
  /** A card's size `steps` (fractions) round the ring from the front. */
  const sized = (steps: number) => scale * (1 - (1 - side) * Math.min(Math.abs(steps), 1));
  const rise = () => (Math.max(0, scale - RISE_FROM) * CAROUSEL.h) / 2;
  let spot = { y: TEX.h * 0.33, r: TEX.w * RETICLE.r }; // the crystals' place on them (crystalSpot)
  const _fwd = new THREE.Vector3();
  /** Place every card for the carousel's position (`d` steps from the middle each). */
  function place() {
    cards.forEach((mesh, i) => {
      const st = wrapSteps(i - pos, N);
      const th = (st * Math.PI * 2) / N; // its angle round the ring from the front
      const sz = sized(st);
      const a = Math.abs(th), sg = Math.sign(th);
      const back = (1 - Math.cos(th)) / 2; // 0 in front … 1 straight behind
      mesh.position.set(
        CAROUSEL.centre.x + across(st, th),
        CAROUSEL.centre.y + rise() + CAROUSEL.lift * back,
        CAROUSEL.centre.z + deep(st, th),
      );
      mesh.rotation.set(0, yawK * sg * Math.min(a, Math.PI - a), 0);
      mesh.scale.setScalar(sz);
      (mesh.material as THREE.ShaderMaterial).uniforms.uAlpha.value = 1 - 0.25 * back;
      mesh.visible = true;
      // the crystal in front of the reticle (crystalSpot), its glow behind it
      _fwd.set(0, 0, 1).applyEuler(mesh.rotation);
      const c = crystals[i];
      const size = sz * (spot.r / (TEX.w * RETICLE.r));
      c.scale.setScalar(1.15 * size);
      (c.userData.base as THREE.Vector3).copy(mesh.position).addScaledVector(_fwd, CAROUSEL.ahead).setY(mesh.position.y + CAROUSEL.h * sz * (0.5 - spot.y / TEX.h));
      c.position.copy(c.userData.base as THREE.Vector3);
      c.visible = true;
      glows[i].scale.setScalar(1.6 * size);
      glows[i].position.copy(c.position).addScaledVector(_fwd, -0.12);
      (glows[i].material as THREE.ShaderMaterial).uniforms.uK.value = 1 - 0.6 * back;
      glows[i].userData.fade = 1;
    });
  }
  place();
  /** The arrows: one card on (`dir` ±1). */
  function step(dir: number) {
    byScroll = false;
    target = Math.round(target + turned) + dir - turned;
  }
  /** Straight to card `i` (the pagination), the short way round the ring. */
  function goTo(i: number) {
    let d = (((i - current()) % N) + N) % N;
    if (d > N / 2) d -= N;
    if (d) step(d);
  }
  /** A drag: `steps` cards (fractions) under the pointer — the carousel follows the hand. */
  function drag(steps: number) {
    held = true;
    byScroll = false;
    target += steps;
    pos = target + turned;
  }
  /** Let go: it settles on the nearest card (a flick carries it one on). */
  function release(flick: number) {
    held = false;
    target = Math.round(target + turned + THREE.MathUtils.clamp(flick, -0.6, 0.6)) - turned;
  }
  /** The page's scroll turns it too: `steps` cards in all from the block's middle (back as it scrolls back). */
  function scroll(steps: number) {
    if (Math.abs(steps - turned) < 1e-4) return;
    turned = steps;
    still = 0;
    byScroll = true;
  }
  /** The card in the middle now (0 … N − 1). */
  const current = () => ((Math.round(target + turned) % N) + N) % N;
  /** The front card's corners in the hall (its slot on the ring: never moves), for the page to place the
   *  arrows; and the outer edges of the two cards beside it (their slots, mid-height): the arrows stand
   *  outside them. */
  const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const sides = [new THREE.Vector3(), new THREE.Vector3()];
  function measure() {
    const hh = (CAROUSEL.h * scale) / 2, hw = hh * (TEX.w / TEX.h), z = CAROUSEL.centre.z + CAROUSEL.r, cy = CAROUSEL.centre.y + rise();
    corners[0].set(CAROUSEL.centre.x - hw, cy + hh, z);
    corners[1].set(CAROUSEL.centre.x + hw, cy + hh, z);
    corners[2].set(CAROUSEL.centre.x + hw, cy - hh, z);
    corners[3].set(CAROUSEL.centre.x - hw, cy - hh, z);
    const th = (Math.PI * 2) / N;
    for (const [i, sg] of [[0, -1], [1, 1]] as const) {
      const yaw = yawK * sg * Math.min(th, Math.PI - th);
      const sw = hw * (sized(1) / scale);
      sides[i].set(
        CAROUSEL.centre.x + sg * across(1, th) + sg * sw * Math.cos(yaw),
        cy + CAROUSEL.lift * ((1 - Math.cos(th)) / 2),
        CAROUSEL.centre.z + deep(1, th) - sg * sw * Math.sin(yaw),
      );
    }
  }
  measure();
  /** A tall screen (a phone) has larger cards. */
  function setTall(tall: boolean, uiScale = 1) {
    const next = tall ? TALL_SCALE : 1;
    if (uiScale !== ui) {
      ui = uiScale;
      paint();
    }
    if (next === scale) return;
    scale = next;
    typeK = tall ? TALL_TYPE : 1;
    spread = tall ? TALL_SPREAD : 1;
    side = tall ? TALL_SIDE : 1;
    yawK = tall ? TALL_YAW : CAROUSEL.yaw;
    near = tall ? TALL_NEAR : 0;
    measure();
    place();
  }

  let k = TEX.w / 290;
  /** Draw the cards' faces in the page's faces (again once the faces have loaded, or the screen changed). */
  function paint() {
    const g = canvases[0].getContext("2d");
    if (!g) return;
    const all = SERVICE_CARDS.map((card) => layout(g, card, fonts.caption, k, typeK, ui));
    spot = crystalSpot(all);
    SERVICE_CARDS.forEach((card, i) => {
      drawCard(canvases[i], card, fonts.caption, all[i], spot);
      textures[i].needsUpdate = true;
    });
  }
  paint();
  const ready = (typeof document !== "undefined" && document.fonts
    ? Promise.all([document.fonts.load(`700 62px ${fonts.title}`, "WEB"), document.fonts.load(`500 31px ${fonts.caption}`, "Web"), document.fonts.load(`700 31px ${fonts.caption}`, "N°")]).catch(() => undefined)
    : Promise.resolve()
  ).then(paint);

  /** The front card stands `px` CSS px wide on the screen: its type keeps its size there (TYPE). */
  function fit(px: number) {
    const next = TEX.w / Math.max(px / typeK, 1);
    if (Math.abs(next / k - 1) < 0.03) return;
    k = next;
    paint();
  }

  /** The carousel settles (`dt` s); the crystals turn and bob (still under reduced motion: `sway` 0). */
  function update(t: number, sway: number, dt = 0) {
    still += dt;
    const to = goal();
    if (!held && Math.abs(to - pos) > 1e-4) {
      pos += (to - pos) * (1 - Math.exp(-(byScroll ? SETTLE.scroll : SETTLE.hand) * dt));
      if (Math.abs(to - pos) < 1e-3) pos = to;
    }
    place();
    crystals.forEach((c, i) => {
      c.rotation.y = t * 0.45 * (0.3 + 0.7 * sway) + i * 1.3;
      c.rotation.z = 0.12 * Math.sin(i * 2.1);
      c.position.y = (c.userData.base as THREE.Vector3).y + 0.06 * Math.sin(t * 0.9 + i * 1.7) * sway;
      (glows[i].material as THREE.ShaderMaterial).uniforms.uK.value *= 0.85 + 0.15 * Math.sin(t * 1.3 + i);
    });
  }
  /** Glows face the drawing camera and stay out of the outline pass. */
  function prepare(camera: THREE.Camera, outline: boolean) {
    for (const g of glows) {
      g.quaternion.copy(camera.quaternion);
      g.visible = !outline && (g.userData.fade ?? 1) > 0.01;
    }
    beam.visible = !outline;
  }
  function dispose() {
    for (const t of textures) t.dispose();
  }
  return { group, update, prepare, fit, setTall, ready, dispose, step, goTo, drag, release, scroll, current, corners, sides, count: N };
}

export type ServiceCards = ReturnType<typeof createServiceCards>;
