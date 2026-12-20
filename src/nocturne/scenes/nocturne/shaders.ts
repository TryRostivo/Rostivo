// 📖 Docs: obsidian/frontend/nocturne-scenes.md
// GLSL of the ink look (ported unchanged from the prototype in ../site/main.js).

export const VERT_COMMON = /* glsl */`
  #include <common>
  #include <skinning_pars_vertex>
  // A picture run on far above its lens's axis (the touch's ceiling, up to the first scene's floor): a plain
  // lens stretches what is high up there into a tall oval. Past uWarp.x (the angle up from the axis where
  // it starts, radians; 0 = off) all is turned down towards the axis, smoothly (no kink at the start), the
  // angle past it eased into at most uWarp.y more — like a wide lens looking up: the ceiling's round closes
  // into a round over the picture. Distances stay, so the depth's order does too. Past straight up the turn
  // eases off again (gone by WARP_BACK): what lies well behind the lens stays there — turned forward, the walls
  // and floor behind it ran in slivers across the dais.
  uniform vec2 uWarp;
  const float WARP_BACK = 2.1;
  vec4 warpView(vec4 mv) {
    if (uWarp.x <= 0.0) return mv;
    float a = atan(mv.y, -mv.z);
    if (a <= uWarp.x || a >= WARP_BACK) return mv;
    float b = uWarp.x + uWarp.y * (1.0 - exp(-(a - uWarp.x) / uWarp.y));
    b = mix(b, a, smoothstep(1.5707963, WARP_BACK, a));
    float r = length(mv.yz);
    mv.y = r * sin(b);
    mv.z = -r * cos(b);
    return mv;
  }
  #ifdef WIND
    attribute vec4 wind;
    uniform float uWind; uniform vec3 uWindDir; uniform float uTime;
    // model space: uWindDir points behind the walker. The back panels trail behind him,
    // the front panels open sideways (so they never cut through the legs), ripples run down to the hem.
    vec3 windOffset(vec3 p, float w) {
      vec2 r = normalize(vec2(p.x, p.z) + vec2(1e-4));
      vec3 back = normalize(uWindDir);
      vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), back)) * sign(dot(vec3(p.x, 0.0, p.z), cross(vec3(0.0, 1.0, 0.0), back)) + 1e-4);
      float front = smoothstep(-0.15, 0.65, dot(r, -back.xz));
      vec3 dir = normalize(mix(back, side * 0.85 + back * 0.55, front));
      float ph = uTime * 3.4 - w * 5.5 + atan(p.x, p.z) * 1.5;
      float flap = 0.6 * sin(ph) + 0.4 * sin(uTime * 5.7 - w * 9.0 + p.y * 4.0);
      float gust = 0.75 + 0.25 * sin(uTime * 0.37) * sin(uTime * 0.23 + 1.0);
      vec3 d = dir * (0.8 + 0.35 * flap) + vec3(0.0, 0.1 + 0.2 * flap, 0.0) + side * 0.12 * flap * (1.0 - front);
      return d * uWind * gust * w * w;
    }
  #endif
  #ifdef SWAY
    // the elevator sleeve: uSway = how far the cloth trails the moving arm (a damped spring on the CPU);
    // each vertex takes its share (its slack), with a ripple running along the sleeve. The cloth may move
    // outwards or slide around the arm, never inwards: the arm (posed axis uSwayElbow + uSwayAxis) never
    // shows through it.
    attribute float sway;                  // 0 where the arm holds the cloth tight .. 1 at the loosest fold
    uniform vec3 uSway; uniform vec3 uSwayAxis; uniform vec3 uSwayElbow; uniform float uSwayT;
    vec3 swayOffset(vec3 rest, vec3 p, float w) {
      float along = dot(rest, uSwayAxis);
      float rip = sin(along * 24.0 - uSwayT * 7.0);
      vec3 d = uSway * w * (1.0 + 0.35 * rip);
      vec3 rel = p - uSwayElbow;
      vec3 rad = rel - uSwayAxis * dot(rel, uSwayAxis);
      vec3 rn = rad / max(length(rad), 1e-4);
      float inward = dot(d, rn);
      d -= rn * min(inward, 0.0);           // drop the part that would push the cloth into the arm
      d += rn * length(d) * 0.25;           // and let it billow a little instead
      return d;
    }
  #endif`;

export const VERT_SKIN = /* glsl */`
    #include <skinbase_vertex>
    #include <beginnormal_vertex>
    #include <skinnormal_vertex>
    #include <begin_vertex>
    #include <skinning_vertex>
    #ifdef WIND
      transformed += windOffset(position, wind.r);
    #endif
    #ifdef SWAY
      transformed += swayOffset(position, transformed, sway);
    #endif`;

export const VERT = VERT_COMMON + /* glsl */`
  attribute float aTone;
  uniform vec3 uShift;
  varying vec3 vWP; varying vec3 vSP; varying vec3 vOP; varying vec3 vN; varying vec2 vUv; varying float vTone;
  void main() {` + VERT_SKIN + /* glsl */`
    vec4 wp = modelMatrix * vec4(transformed, 1.0);
    vWP = wp.xyz; vSP = wp.xyz + uShift; vOP = position; vN = normalize(mat3(modelMatrix) * objectNormal); vUv = uv; vTone = aTone;
    gl_Position = projectionMatrix * warpView(viewMatrix * wp);
  }`;

/**
 * Cut-outs that end a scene in its own shapes on the black page (like the walk's buildings) instead of a
 * gradient. TILECUT — the floor ends in whole tiles (2 m, edges on odd metres; floor level only): a tile goes when its
 * centre, measured along the direction (uTileCut.xy), is past uTileCut.z + uTileCut.w × its own random
 * share — a stepped edge of tiles. SKYCUT — the hall ends at its top in a skyline: round the hall's axis
 * (uSkyCut.xy) in 28 sectors, each cut off above its own height, uSkyCut.z + uSkyCut.w × random — the
 * ceiling and the upper walls in pieces, like the walk's buildings. Off: .z far out (1e6). Used by the
 * ink and the outline (ND) passes alike, so the ink line follows.
 */
export const CUTS = /* glsl */`
  #ifdef TILECUT
  uniform vec4 uTileCut;
  #endif
  #ifdef SKYCUT
  uniform vec4 uSkyCut;
  uniform float uSkyIn; // only beyond this radius from the axis (the touch: the outer walls alone)
  uniform float uSkyRoof; // everything above this height goes, round the axis too (0: off)
  uniform vec4 uHubCut;   // (x, z, r, y): what hangs over the axis, within r and above y, goes (r 0: off)
  uniform vec4 uRimCut;   // (x, z, r, y): the same, a second time (the ring's beams over its drums)…
  uniform vec4 uRimDrum;  // …but for its two drums: (off the axis along x, height, radius, z off the axis), 1 m deep each way
  #endif
  float cutHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
  bool cutAway(vec3 wp) {
  #ifdef TILECUT
    // (floor level only: the dais and whatever stands on the tiles are never cut)
    vec2 tile = floor((wp.xz + 1.0) * 0.5);
    // (the walkway down the middle is 3 m wide, its tiles across the 2 m grid: one column, cut whole —
    // split at the grid it left thin slivers that shimmered)
    if (abs(wp.x) < 1.5) tile.x = 0.0;
    // (while tiles are cut, the dark plane under them goes whole: cut by the tiles its edge ran through
    // pixels, jagged, with an ink line along it that crawled as the camera swayed — the flicker)
    // (a straight cut, share 0, runs far in front of what is left of that plane: it stays, round the dais)
    if (uTileCut.z < 1e5 && uTileCut.w > 0.0 && wp.y < -0.01) return true;
    if (wp.y < 0.25 && dot(tile * 2.0, uTileCut.xy) > uTileCut.z + uTileCut.w * cutHash(tile)) return true;
  #endif
  #ifdef SKYCUT
    vec2 r = wp.xz - uSkyCut.xy;
    // (the roof: the ceiling's disc and what hangs over the camera, unlit, went off past the picture's top
    // in a dark band — gone, what hangs from it stands whole on the black)
    if (uSkyRoof > 0.0 && wp.y > uSkyRoof) return true;
    if (uHubCut.z > 0.0 && wp.y > uHubCut.w && length(wp.xz - uHubCut.xy) < uHubCut.z) return true;
    if (uRimCut.z > 0.0 && wp.y > uRimCut.w && length(wp.xz - uRimCut.xy) < uRimCut.z) {
      vec3 d = vec3(abs(wp.x - uRimCut.x) - uRimDrum.x, wp.y - uRimDrum.y, wp.z - uRimCut.y - uRimDrum.w);
      if (length(d.xy) > uRimDrum.z || abs(d.z) > 1.0) return true;
    }
    if (length(r) > uSkyIn) {
    float sec = floor((atan(r.y, r.x) + 3.14159265) * 28.0 / 6.2831853);
    if (wp.y > uSkyCut.z + uSkyCut.w * cutHash(vec2(sec, 7.0))) return true;
    }
  #endif
    return false;
  }`;

export const FRAG = /* glsl */`
  uniform vec3 uBlack; uniform vec3 uYDark; uniform vec3 uYMid; uniform vec3 uYLight; uniform vec3 uL;
  uniform float uDpr; uniform float uSpacing; uniform float uTime; uniform float uGust; uniform float uEngrave;
  uniform float uStroke; uniform float uStrokeFar;
  uniform float uFogNear; uniform float uFogFar; uniform float uFogMax; uniform vec3 uFogCol;
  uniform float uToneOff; uniform vec3 uGlow; uniform float uVary; uniform float uLines; uniform float uYChance;
  uniform float uWinRate;
  uniform sampler2D uMap; uniform vec3 uMoonDir; uniform vec3 uTowerDir;
  uniform vec3 uCorePos;
  uniform vec3 uCoreCol; // the Core mode's colour (the tower's yellow; each new crystal its own)
  uniform vec3 uMistCol; uniform float uMistY0; uniform float uMistY1; uniform float uMistNear; uniform float uMistFar;
  varying vec3 vWP; varying vec3 vSP; varying vec3 vOP; varying vec3 vN; varying vec2 vUv; varying float vTone;
  #ifdef KEEP
  // a cut-out scene keeps only what is near an axis: (axis x, axis z, radius, top); radius 0 = all
  uniform vec4 uKeep;
  #endif
  #ifdef FADEZ
  // the floor darkens into the page's black towards the camera: from world z .x to .y, by .z (0 = off)
  uniform vec3 uFadeZ;
  #endif
` + CUTS + /* glsl */`

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float vnoise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0; float a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * vnoise(p); p *= 2.03; a *= 0.5; }
    return v;
  }
  // ground mist: thick low down and far away (hides the tower base), gone near the camera
  vec3 mist(vec3 c, float dist) {
    float h = 1.0 - smoothstep(uMistY0, uMistY1, vWP.y);
    float d = smoothstep(uMistNear, uMistFar, dist);
    float n = vnoise(vec2(vSP.x * 0.02 + vSP.z * 0.01, vSP.y * 0.012)) - 0.5;   // uneven edge
    h = clamp(h + n * 0.25, 0.0, 1.0);
    return mix(c, uMistCol, h * d);
  }
  float lm(float x, float aa, float th) {
    float d = abs(fract(x + 0.5) - 0.5);
    return (1.0 - smoothstep(th * 0.5 - aa, th * 0.5 + aa, d)) * smoothstep(0.0, 0.06, th);
  }
  // world-anchored lines with a constant on-screen spacing
  float hatch(float c, float th) {
    float fw = max(fwidth(c), 1e-6);
    float lvl = log2(fw * uSpacing * uDpr);
    float l0 = floor(lvl); float t = lvl - l0;
    float s0 = exp2(l0);
    return mix(lm(c / s0, fw / s0, th), lm(c / (s0 * 2.0), fw / (s0 * 2.0), th), t);
  }
  // the same, at a spacing of its own (px): the engraving's finer lines
  float hatchAt(float c, float th, float spacing) {
    float fw = max(fwidth(c), 1e-6);
    float lvl = log2(fw * spacing * uDpr);
    float l0 = floor(lvl); float t = lvl - l0;
    float s0 = exp2(l0);
    return mix(lm(c / s0, fw / s0, th), lm(c / (s0 * 2.0), fw / (s0 * 2.0), th), t);
  }
  // the burst page's engraving: the blast's own strokes (BLAST_FRAG) on the room's surfaces — thin dark
  // lines 6 px apart across the slant, each broken by noise along its length into dashes some 24 px
  // long, thicker in the shadow, slowly travelling across (the blast's drift outwards); at one scale sc
  float blastStrokes(float u, float v, float sc, float fw, float fvw, float dark, float drift) {
    float rr = u / sc - drift;
    float id = floor(rr);
    float thick = 0.1;                                   // (one weight everywhere: in the shade they went thick)
    float lineD = abs(fract(rr) - 0.5) * 2.0;
    float aa = fw / sc * 2.0;
    float h = 1.0 - smoothstep(thick - aa, thick + aa, lineD);
    // alive, smoothly: each line's breaks slide along it at its own pace and way, and its dashes slowly
    // lengthen and shorten (a breathing threshold) — never a jump, never a tremble
    float pace = (hash(vec2(id, 2.9)) - 0.5) * 2.4;
    float breathe = 0.06 * sin(uTime * 0.6 + id * 1.37);
    // (the breaks' edges are a pixel soft, and where a wall runs away from us and a dash is under a pixel
    // long they melt into an even line: cut hard, they sparkled as the camera moved)
    float fv = fvw / sc * 0.26;
    float w = clamp(fv, 0.015, 0.5);
    float gap = smoothstep(0.38 + breathe - w, 0.38 + breathe + w, vnoise(vec2(v / sc * 0.26 - uTime * pace, id * 3.7)));
    return h * mix(gap, 0.62, smoothstep(0.35, 1.0, fv));
  }
  float blastStrokesAt(float u, float v, float dark, float drift) {
    float fw = max(fwidth(u), 1e-6);
    float fvw = fwidth(v);
    float lvl = log2(fw * 6.0 * uDpr);
    float l0 = floor(lvl); float t = lvl - l0;
    float s0 = exp2(l0);
    // (both levels drift alike: at half the drift the coarse one, the next level's fine one jumped where
    // the levels meet, and the seam crawled over the walls as the camera moved)
    return mix(blastStrokes(u, v, s0, fw, fvw, dark, drift), blastStrokes(u, v, s0 * 2.0, fw, fvw, dark, drift), t);
  }
  #ifdef CITYWIN
  // one level of the city's windows: cells 2^l times the base ones; premultiplied colour, cover
  vec4 cityWin(vec2 wc, float l, float px, vec3 an) {
    float k = exp2(l);
    vec2 c = wc / k; float w = clamp(px / k, 0.02, 0.5);
    vec2 cell = floor(c); vec2 f = fract(c);
    float pane = smoothstep(0.2 - w, 0.2 + w, f.x) * (1.0 - smoothstep(0.78 - w, 0.78 + w, f.x))
               * smoothstep(0.28 - w, 0.28 + w, f.y) * (1.0 - smoothstep(0.8 - w, 0.8 + w, f.y));
    vec2 block = floor(vSP.xz / 120.0) + step(an.x, an.z) * 3.0;
    float rate = uWinRate * (0.25 + 1.5 * hash(block + 4.7));        // some buildings are darker
    // (a floor lit from end to end now and then)
    float whole = step(0.94, hash(vec2(cell.y, block.x + block.y * 7.0 + l)));
    float on = max(step(1.0 - rate, hash(cell + block * 7.3 + l * 13.1)), whole * step(0.2, hash(cell + 2.2)));
    vec3 g = uGlow * (0.45 + 0.55 * hash(cell + 3.1));
    if (hash(cell + block + 9.7) < uYChance) g = mix(uYMid, uYLight, hash(cell + 1.3));
    float a = pane * on;
    return vec4(g * a, a);
  }
  #endif
  #if MODE == 6
  // what a crystal sees, as the contact block's quartz does (contact/shaders.ts): a dark room with three long
  // lamps, by direction
  float gemRoom(vec3 d) {
    float a = atan(d.z, d.x), v = d.y; float l = 0.1 + 0.16 * smoothstep(-0.6, 0.9, v);
    l += 0.95 * smoothstep(0.3, 0.42, sin(a * 2.0 + v * 2.1 + 0.6)) * smoothstep(-0.75, -0.2, v);
    l += 0.7 * smoothstep(0.72, 0.8, sin(a * 3.0 - v * 3.4 + 2.0));
    l -= 0.35 * smoothstep(0.5, 0.62, sin(a * 5.0 + v * 1.7));
    return l;
  }
  #endif
  // posterised tone: a few flat grey steps give the volume
  float steps4(float t) {
    float x = t * 4.0; float f = fract(x);
    return (floor(x) + smoothstep(0.46, 0.54, f)) / 4.0;
  }

  void main() {
  #ifdef KEEP
    if (uKeep.z > 0.0 && (length(vWP.xz - uKeep.xy) > uKeep.z || vWP.y > uKeep.w)) discard;
  #endif
  #if defined(TILECUT) || defined(SKYCUT)
    if (cutAway(vWP)) discard;
  #endif
    vec3 N = normalize(vN);
    if (!gl_FrontFacing) N = -N;
    float dist = length(vWP - cameraPosition);
    float fog = smoothstep(uFogNear, uFogFar, dist) * uFogMax;
    vec3 col;

  #if MODE == 0 || MODE == 6
    float diff = dot(N, uL);
    float key = smoothstep(-0.3, 0.9, diff);
    float street = (1.0 - smoothstep(0.5, 9.0, vWP.y)) * (1.0 - abs(N.y)) * 0.18;
    float t = key * 0.85 + max(N.y, 0.0) * 0.15 + street + uToneOff;
    t += (vnoise(vSP.xy * 0.07 + vSP.zz * 0.05) - 0.5) * 0.08;
    #if MODE == 6
      t = 0.45 + vTone * 0.55 + diff * 0.15;
    #endif
    t = clamp(t, 0.0, 1.0);
    vec3 an = abs(N);
    // on a face seen almost edge-on (a far floor) the strokes are packed line on line and beat against the
    // scroll's steps: they melt towards their even tone there instead of flickering
    float face = mix(0.22, 1.0, smoothstep(0.05, 0.3, abs(dot(N, (cameraPosition - vWP) / max(dist, 1e-3)))));
    float c1; float c2;
    if (an.y > 0.6)       { c1 = vSP.z + vSP.x * 0.08; c2 = vSP.x - vSP.z * 0.2; }
    else if (an.x > an.z) { c1 = vSP.z + vSP.y * 0.22; c2 = vSP.y - vSP.z * 0.25; }
    else                  { c1 = vSP.x + vSP.y * 0.22; c2 = vSP.y - vSP.x * 0.25; }
    float q = steps4(t);
    // scratchboard: light is scratched out of black with lines, thicker where brighter
    // sparse, single-direction lines: only on lit walls close to the camera, none on the ground
    float th1 = clamp((t - 0.55) / 0.45, 0.0, 1.0) * 0.22;
    float near = 1.0 - smoothstep(45.0, 110.0, dist);
    // only on building materials (uLines) and only on street-facing walls (normal along X)
    float lines = hatch(c1, th1) * near * uLines * step(0.8, an.x);
    #if TOWER == 1
      vec3 base = mix(uYDark, uYMid, q);
      col = mix(base, uYLight, lines * 0.9);
      // the Core lights up its own cage
      float cg = 1.0 - smoothstep(25.0, 170.0, distance(vWP, uCorePos));
      col = mix(col, uYLight, cg * 0.7);
    #else
      vec3 base = vec3(mix(0.018, 0.30, q * q));
      col = mix(base, vec3(0.62), lines * 0.8);
    #ifndef NOENGRAVE
      if (uEngrave > 0.0) {
        // the blast's thin dark strokes over the room (the user's pick): the room keeps its own drawing,
        // the strokes lie over it at the blast's weight (half-mixed dark ink)
        float tc = clamp(key * 0.85 + max(N.y, 0.0) * 0.15 + street + uToneOff, 0.0, 1.0);
        float dark = smoothstep(0.2, 1.0, 1.0 - tc);
        // (one direction on every wall and column: near-level strokes with a slight slant — lines of
        // height, tipped a little along the wall; the floor's run along its depth)
        float cE = an.y > 0.6 ? vSP.z : an.x > an.z ? vSP.z : vSP.x;
        float cA = an.y > 0.6 ? vSP.x : vSP.y;
        float u = cA * 0.97 + cE * 0.24, v = cE * 0.97 - cA * 0.24;
        float st = mix(0.12, blastStrokesAt(u, v, dark, uTime * 0.12), face);
        // (on a lifted ground, as the blast's bright one: dark strokes vanished on the dark room)
        vec3 ground = mix(col, vec3(mix(0.2, 0.7, smoothstep(0.04, 0.85, tc))), 0.75);
        col = mix(col, mix(ground, vec3(0.03, 0.028, 0.025), 0.55 * st), uEngrave);
      }
    #endif
    #endif
    #ifndef NOENGRAVE
      if (uStroke > 0.0) {
        // the same live strokes on the scenes outside the hall (the street, the tower, the lift), which keep
        // their own dark tones: no lifted ground — a dark line on a lit face, a faint light one on a face in
        // the shade (scratched out of the black). They end uStrokeFar m away.
        float cE = an.y > 0.6 ? vSP.z : an.x > an.z ? vSP.z : vSP.x;
        float cA = an.y > 0.6 ? vSP.x : vSP.y;
        float st = mix(0.12, blastStrokesAt(cA * 0.97 + cE * 0.24, cE * 0.97 - cA * 0.24, 0.5, uTime * 0.12), face);
        float lum = dot(col, vec3(0.3, 0.59, 0.11));
        vec3 pen = mix(col * 1.5 + 0.075, col * 0.12, smoothstep(0.045, 0.075, lum));
        col = mix(col, pen, 0.8 * st * uStroke * (1.0 - smoothstep(uStrokeFar * 0.4, uStrokeFar, dist)));
      }
    #endif
    #ifdef HATCHOBJ
      // engraving on cloth, anchored to the garment: light lines along the folds on the lit side,
      // dark cross lines in the shadows
      float ang = atan(vOP.x, vOP.z) * 0.3;
      float thL = clamp((t - 0.48) / 0.52, 0.0, 1.0) * 0.42;
      float thD = clamp((0.56 - t) / 0.56, 0.0, 1.0) * 0.5;
      float hl = hatch(ang + vOP.y * 0.15, thL);
      float hd = hatch(vOP.y * 0.9 - ang * 0.6, thD);
      col = mix(col, uYLight, hl * 0.85);
      col = mix(col, uYDark * 0.35, hd * 0.9);
    #endif
    #if MODE == 6
      // every crystal (the Core, its shards, the new coloured ones, the services' title and cards): cut and
      // deep like the contact block's quartz — what it shows through itself off a far facet (each facet its
      // own, by its tone) and its mirror at the rim, in its own colour's five tones: ink-dark, amber, an
      // engraved half tone into gold, the colour itself, cream at the brightest; slowly pulsing
      vec3 gV = normalize(cameraPosition - vWP);
      float gFace = clamp(dot(gV, N), 0.0, 1.0);
      vec3 gIn = refract(-gV, N, 1.0 / 1.62);
      vec3 gBack = normalize(-N + vec3(sin(vTone * 17.0 + 1.3), cos(vTone * 23.0), sin(vTone * 31.0 + 0.7)) * 0.6);
      vec3 gOut = refract(gIn, -gBack, 1.62);
      float gSum = dot(gOut, gOut) > 0.01 ? gemRoom(gOut) * 0.8 : 0.0;
      gSum += gemRoom(reflect(gIn, -gBack)) * 0.32;
      float gFr = pow(1.0 - gFace, 3.0);
      float gl = gSum * 0.74 + mix(0.1, 0.95, gFr) * gemRoom(reflect(-gV, N)) + max(diff, 0.0) * 0.22;
      gl = gl * 1.08 + (vTone - 0.5) * 0.2 + 0.05 * sin(uTime * 1.7) + 0.17;
      float gAa = max(fwidth(gl) * 0.8, 0.004);
      vec3 gC = uCoreCol;
      vec3 gInk = gC * 0.05 + vec3(0.018), gAmb = gC * 0.26, gGold = gC * 0.8, gCream = mix(gC, vec3(1.0), 0.72);
      vec3 gem = mix(gInk, gAmb, smoothstep(0.2 - gAa, 0.2 + gAa, gl));
      // (the half tone between amber and gold is engraved, not mixed: lines some 5 px apart)
      float gHw = clamp((gl - 0.3) / 0.3, 0.0, 1.0);
      gem = mix(gem, gGold, hatchAt(dot(vOP, vec3(0.32, 1.0, 0.18)), gHw, 5.0) * step(0.02, gHw));
      gem = mix(gem, gGold, smoothstep(0.58 - gAa, 0.58 + gAa, gl));
      gem = mix(gem, gC, smoothstep(0.72 - gAa, 0.72 + gAa, gl));
      gem = mix(gem, gCream, smoothstep(0.94 - gAa, 0.94 + gAa, gl));
      col = gem;
    #endif
    #ifdef CITYWIN
      // night windows on the walls of the far city: a world-space grid of cells, a share of them lit (grey,
      // some the tower's yellow). The grid's cells double with the distance (two levels, cross-faded), so a
      // lit window is never under a few pixels: near or far the city glitters, and never shimmers.
      if (an.y < 0.4) {
        vec2 wc = vec2(an.x > an.z ? vSP.z : vSP.x, vSP.y) / vec2(4.0, 3.6);
        float px = max(max(fwidth(wc.x), fwidth(wc.y)), 1e-4);
        float lvl = max(log2(px * 4.5), 0.0);
        float l0 = floor(lvl);
        vec4 w = mix(cityWin(wc, l0, px, an), cityWin(wc, l0 + 1.0, px, an), smoothstep(0.0, 1.0, lvl - l0));
        col = col * (1.0 - w.a) + w.rgb;
      }
    #endif
    col = mix(col, uFogCol, fog);

  #elif MODE == 1
    // glowing parts (windows, lamps, tower lights)
    float k = 1.0;
    vec3 cell = floor(vSP * vec3(0.55, 0.3, 0.55));
    if (uVary > 0.5) k = 0.45 + 0.55 * hash3(cell);
    vec3 g = uGlow * k;
    // a rare warm light, in the same yellow range as the tower
    if (hash3(cell + 17.31) < uYChance) g = mix(uYMid * 0.85, uYLight * 0.92, k);
    col = mix(g, uFogCol, fog * 0.7);
  #ifdef LENS
    // his lenses mirror the city out of the window (uMap: the ride's picture): each lens shows it from
    // its inner edge out, a little squeezed, under the glass's yellow
    vec2 ruv = vec2(0.5 + (abs(vOP.x) - 0.034) / 0.055, 0.5 + (vOP.y - 1.788) / 0.045);
    // (the whole window in a lens a few dozen px wide: averaged over its footprint — one sample of it was noise
    // that flickered with every metre of the rise)
    vec2 at = vec2(0.22 + 0.56 * clamp(ruv.x, 0.0, 1.0), 0.28 + 0.5 * clamp(ruv.y, 0.0, 1.0));
    vec2 foot = clamp(fwidth(ruv) * vec2(0.56, 0.5), 0.0, 0.08) / 6.0;
    vec3 refl = vec3(0.0);
    for (int i = 0; i < 6; i++) for (int k = 0; k < 6; k++) refl += texture2D(uMap, at + (vec2(float(i), float(k)) - 2.5) * foot).rgb / 36.0;
    col = uGlow * 0.22 + refl * 1.9 + uGlow * 0.5 * smoothstep(0.72, 0.95, ruv.y);
  #endif

  #elif MODE == 2
    col = mix(uBlack, uFogCol, fog);

  #elif MODE == 3
    float l = texture2D(uMap, vUv).r;
    float aa = fwidth(l) * 0.6 + 0.02;
    col = mix(uBlack, uGlow, smoothstep(0.5 - aa, 0.5 + aa, l));
    col = mix(col, uFogCol, fog * 0.6);

  #elif MODE == 4
    // puddle: black with thin grey glints
    // puddle: a touch darker than the road, a few thin grey glints, fades with the road
    float yy = gl_FragCoord.y / (4.0 * uDpr);
    float s = lm(yy, 0.25, 0.3);
    float m = step(0.72, vnoise(vec2(vSP.x * 1.1, floor(yy) * 0.7)));
    col = mix(vec3(0.012), vec3(0.2), s * m * (1.0 - fog));
    col = mix(col, uFogCol, fog);

  #elif MODE == 5
    // night sky: drifting wave-like brush strokes, each made of crisp thin lines following the wave
    vec3 dir = normalize(vWP - cameraPosition);
    float el = asin(clamp(dir.y, -1.0, 1.0));
    float g = 0.012 + 0.07 * (1.0 - smoothstep(0.0, 0.7, el));
    float moon = smoothstep(0.975, 0.997, dot(dir, uMoonDir));
    g += moon * 0.16;
    col = vec3(g) + vec3(.0,.042,.056);
    float azi = atan(dir.x, -dir.z);
    float drift = uGust * 0.035;
    float wav = sin(azi * 3.0 + el * 4.0 + uGust * 0.35) * 0.07;
    float region = smoothstep(0.1, 0.32, el) * (1.0 - smoothstep(1.15, 1.45, el));
    // where the strokes are (same wave pattern as before)
    float band = fbm(vec2(azi * 1.6 - drift, (el + wav) * 7.0 + uGust * 0.04));
    float mask = smoothstep(0.46, 0.6, band) * region;
    // crisp parallel lines inside the strokes, bent by the same wave
    // fewer, bolder lines (bigger spacing) so the sky reads calmer
    float rowc = (el + wav) * 55.0 + (vnoise(vec2(azi * 2.5 - drift, el * 6.0)) - 0.5) * 0.35;
    float fw = fwidth(rowc) * 1.1 + 1e-4;
    float half_ = mix(0.09, 0.28, mask);                                  // thicker where the stroke is dense
    float lines = 1.0 - smoothstep(half_ - fw, half_ + fw, abs(fract(rowc) - 0.5));
    // dry-brush gaps along each line: long dashes, not fine flicker
    float gaps = step(0.28, vnoise(vec2(azi * 2.6 - drift * 1.4, floor(rowc) * 0.9)));
    col += vec3(0.15) * lines * gaps * step(0.02, mask) * (1.0 - moon);
    // a second, slower and softer layer behind for depth
    float band2 = fbm(vec2(azi * 0.9 - drift * 0.5 + 3.7, el * 4.0 - uGust * 0.02));
    col += vec3(0.045) * smoothstep(0.55, 0.7, band2) * region;
    // mist band along the horizon, matching the ground mist on far objects
    // same height-mist as on far objects, evaluated at the tower's distance -> seamless fog bank
    float yAtTower = cameraPosition.y + 900.0 * tan(clamp(el, -0.5, 1.4));
    float mh = 1.0 - smoothstep(uMistY0, uMistY1, yAtTower);
    float mn = vnoise(vec2(atan(dir.x, -dir.z) * 18.0, yAtTower * 0.012)) - 0.5;
    col = mix(col, uMistCol, clamp(mh + mn * 0.25, 0.0, 1.0));
  #endif

  #if MODE != 5
    col = mist(col, dist);
  #endif
  #ifdef FADEZ
    col = mix(col, vec3(0.012,0.067,0.086), smoothstep(uFadeZ.x, uFadeZ.y, vWP.z) * uFadeZ.z);
  #endif
    gl_FragColor = vec4(col, 1.0);
  }`;

/**
 * The reference's ink melt between two tones (its white page running into black, its red columns rising
 * out of the black): above an edge the upper tone, below it the lower one, and in between vertical pen
 * lines (a line screen) that thicken downwards and drip in uneven tongues — no straight border. Needs
 * `hash` / `vnoise`. `x` CSS px across the canvas, `dy` CSS px below the edge, `band` the melt's height,
 * `k` the screen's scale (1 at a 900 px screen); returns the lower tone's cover 0 … 1, anti-aliased.
 */
export const STREAKS = /* glsl */`
    float streaks(float x, float dy, float band, float k, float dpr, float seed) {
      vec2 s = vec2(x, dy) / k;
      const float P = 10.0;                                  // the lines' pitch
      float lane = floor(s.x / P);
      // a pen line is never straight: slow sways, and a dry brush's jitter
      float wob = 1.6 * sin(s.y * 0.07 + hash(vec2(lane, seed)) * 6.283)
                + 2.4 * sin(s.y * 0.017 + s.x * 0.011 + seed)
                + 1.6 * (vnoise(vec2(lane * 3.1 + seed, s.y * 0.3)) - 0.5);
      float xx = s.x + wob;
      float id = floor(xx / P);
      float d = abs(fract(xx / P) - 0.5) * 2.0;              // 0 on a line's axis, 1 between two
      // the tongues: big soft blobs stretched down the lines, and each line its own length
      float n = vnoise(vec2(s.x * 0.0065, s.y * 0.0032 + seed * 7.0)) * 0.7
              + vnoise(vec2(s.x * 0.03, s.y * 0.01 + seed * 3.0)) * 0.3 - 0.5;
      float c = mix(-0.7, 1.9, clamp(dy / band, 0.0, 1.0)) + n * 1.2 + (hash(vec2(id, seed + 3.1)) - 0.5) * 0.35;
      float aa = 1.2 / (P * k * dpr);
      // where a line is thin the pen skips: it breaks into dashes
      float w = clamp(c, 0.0, 1.0);
      w *= mix(0.4 + 0.6 * vnoise(vec2(id * 1.7, s.y * 0.06)), 1.0, w);
      w = c >= 1.0 ? 1.0 + aa : w;
      return clamp((w - d) / (2.0 * aa) + 0.5, 0.0, 1.0) * smoothstep(0.0, aa, w);
    }`;

/**
 * A tone melting into another below an edge (`STREAKS`): the grey ground the Core hall rises out of.
 * `uEdge` the melt's top (CSS px from the canvas's bottom), `uBand` its height.
 */
export const MELT_FRAG = /* glsl */`
    uniform float uEdge; uniform float uBand; uniform float uK; uniform float uDpr; uniform float uSeed;
    uniform vec3 uTop; uniform vec3 uBottom;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vnoise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
      return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y); }
    ${STREAKS}
    void main() {
      vec2 p = gl_FragCoord.xy / uDpr;
      gl_FragColor = vec4(mix(uTop, uBottom, streaks(p.x, uEdge - p.y, uBand, uK, uDpr, uSeed)), 1.0);
    }`;

/**
 * The lift's doors, in ink, over the block (the press → the ride): two brushed steel leaves slide in from
 * the sides and meet (`uClose` 0 → 1), a thread of the cabin's yellow light burns in the seam (`uSeam`),
 * and they part again on the ride. Each leaf carries its grooves and kick plate with it; its leading
 * edge has an ink line and a yellow glint; ahead of it a soft shadow falls on the picture. `uSize`: the
 * rect in CSS px.
 */
export const DOORS_FRAG = /* glsl */`
    uniform float uClose; uniform float uSeam; uniform vec2 uSize; uniform float uDpr;
    uniform vec3 uSteel; uniform vec3 uGlow;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vnoise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
      return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y); }
    float inkLine(float d, float w) { return 1.0 - smoothstep(w * 0.5, w * 0.5 + 1.0, abs(d)); }
    void main() {
      vec2 p = vUv * uSize;                                  // CSS px in the rect, y up
      float halfW = 0.5 * uSize.x * uClose;                  // how far each leaf has come in
      float leftIn = halfW - p.x, rightIn = p.x - (uSize.x - halfW);
      float inLeaf = max(leftIn, rightIn);                   // > 0: on a leaf (px past its edge)
      // the seam's light (only once they meet)
      float seam = uSeam * exp(-abs(p.x - 0.5 * uSize.x) / 2.2) * smoothstep(0.96, 1.0, uClose);
      if (inLeaf <= 0.0) {
        // the shadow a leaf throws ahead of it on the picture
        float sh = exp(inLeaf / 26.0) * 0.55 * smoothstep(0.0, 0.08, uClose);
        gl_FragColor = vec4(uGlow * seam, max(sh, seam));
        return;
      }
      // the leaf's own coordinate: px from its leading edge, and across it
      float u = inLeaf;                                      // 0 at the leading edge
      float leafW = 0.5 * uSize.x;
      vec3 c = uSteel;
      c *= 0.82 + 0.18 * vnoise(vec2(p.x * 0.6 / max(uDpr, 1.0) + (leftIn > 0.0 ? -halfW : halfW) * 0.6, p.y * 0.004));  // brushed
      c *= 0.75 + 0.25 * smoothstep(0.0, uSize.y, p.y);     // the cabin's light from above
      float ink = 0.0;
      ink = max(ink, inkLine(u - 1.5, 3.0));                 // the leading edge
      ink = max(ink, inkLine(u - leafW * 0.34, 2.0));        // grooves
      ink = max(ink, inkLine(u - leafW * 0.68, 2.0));
      ink = max(ink, inkLine(p.y - uSize.y * 0.14, 2.0) * step(6.0, u));  // the kick plate
      c = mix(c, vec3(0.012), ink * 0.9);
      c += uGlow * 0.55 * exp(-abs(u - 5.0) / 1.4);         // a glint along the edge
      c += uGlow * seam * 1.4;
      gl_FragColor = vec4(c, 1.0);
    }`;

/**
 * The Core's radiance, after the reference's emanation strokes: short white pen dashes radiating from the
 * crystal (`uC`, CSS px from the canvas's bottom-left; `uR` its radius in px), some of them broken, in
 * sparse rays re-dealt a few times a second (`uTick`). Drawn over the card, under the cut-out scene.
 */
export const RAYS_FRAG = /* glsl */`
    uniform vec2 uC; uniform float uR; uniform float uTick; uniform float uDpr; uniform float uK; uniform vec3 uInk;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main() {
      vec2 p = gl_FragCoord.xy / uDpr - uC;
      float r = length(p);
      if (r < uR * 0.6) discard;
      const float N = 34.0;
      float id = floor(atan(p.y, p.x) / 6.2831853 * N);
      float a = 0.0;
      for (int k = -1; k <= 1; k++) {
        float b = id + float(k);
        float on = step(0.5, hash(vec2(b, uTick)));
        float ang = (b + 0.15 + 0.7 * hash(vec2(b, uTick + 1.3))) / N * 6.2831853;
        vec2 dir = vec2(cos(ang), sin(ang));
        float along = dot(p, dir);
        float perp = abs(dot(p, vec2(-dir.y, dir.x)));
        float r0 = uR * (0.95 + 1.5 * hash(vec2(b, uTick + 2.7)));
        float len = uK * (34.0 + 90.0 * hash(vec2(b, uTick + 4.1)));
        float seg = step(r0, along) * step(along, r0 + len);
        // some dashes break in two
        seg *= 1.0 - step(0.55, hash(vec2(b, uTick + 5.9))) * step(r0 + len * 0.42, along) * step(along, r0 + len * 0.62);
        float w = max(1.5, uK * 2.4);
        a = max(a, on * seg * (1.0 - smoothstep(w * 0.5, w * 0.5 + 1.0, perp)));
      }
      if (a <= 0.0) discard;
      gl_FragColor = vec4(uInk, a * 0.92);
    }`;

/**
 * The hall's yellow card as a curved cinema screen: its top edge sags towards the middle by `uBow` px
 * (the screen curves away from us), its sides stand tall. Volume: it darkens towards its sides (the
 * curve turning away from the light), a warm pool of light spreads behind the crystal (`uGlow`, px from
 * the rect's bottom-left) and a comic halftone of dots creeps over the darker sides. The white ink line
 * runs along its curved top and its sides (its bottom is hidden under the floor). `uRect`: the drawn rect
 * (CSS px; x, y from the canvas's bottom-left, w, h).
 */
export const CARD_FRAG = /* glsl */`
    uniform vec4 uRect; uniform float uBow; uniform vec2 uGlow; uniform float uDpr; uniform float uK;
    uniform vec3 uColor; uniform vec3 uHot; uniform vec3 uInk;
    void main() {
      vec2 p = gl_FragCoord.xy / uDpr - uRect.xy;          // CSS px in the rect, y up
      float u = p.x / uRect.z;
      float c = 1.0 - pow(2.0 * u - 1.0, 2.0);             // 1 in the middle, 0 at the sides
      float topY = uRect.w - uBow * c;
      float dTop = topY - p.y, dL = p.x, dR = uRect.z - p.x;
      float d = min(dTop, min(dL, dR));
      float aa = 0.75;
      float inside = smoothstep(-aa, aa, d);
      if (inside <= 0.0) discard;
      float lw = max(2.0, 3.0 * uK);
      float line = 1.0 - smoothstep(lw - aa, lw + aa, d);
      // the curved surface: lit in the middle, falling off towards the sides and the top
      float v = clamp(p.y / uRect.w, 0.0, 1.0);
      float shade = mix(0.55, 1.08, pow(c, 0.7)) * mix(1.0, 0.82, smoothstep(0.55, 1.0, v));
      vec3 col = uColor * shade;
      // the light behind the crystal
      float r = length((p - uGlow) / vec2(uRect.z * 0.32, uRect.w * 0.42));
      col = mix(col, uHot, 0.55 * exp(-r * r * 1.6));
      // a halftone over the darker sides
      float dark = smoothstep(0.92, 0.6, shade);
      vec2 cell = p / (7.0 * uK);
      vec2 g = fract(cell) - 0.5;
      float dot = 1.0 - smoothstep(0.18 * dark, 0.18 * dark + 0.06, length(g) * 1.0) ;
      col *= 1.0 - 0.35 * dot * step(0.02, dark);
      col = mix(col, uInk, line);
      gl_FragColor = vec4(col, inside);
    }`;

/**
 * The burst page's window is a crystal, not a circle: an upright hexagon pointed at the top and the bottom
 * (half-width 0.62 r, half-height r, its points 0.42 r tall). Signed distance in CSS px, negative inside;
 * `p`, `c` in CSS px. The panels keep their gap round it by offsetting this distance.
 */
export const CRYSTAL_SD = /* glsl */`
    float crystalSd(vec2 p, vec2 c, float r) {
      vec2 q = abs(p - c);
      float w = 0.62 * r, h = r, k = 0.42 * r;
      vec2 n = normalize(vec2(k, w));
      return max(q.x - w, dot(q, n) - h * n.y);
    }`;

/**
 * The burst page's crystal window (after the reference's red sun behind the figure): the Core's blast in the
 * tower's yellow, white-hot at its source (`uSrc`), deeper towards the rim. Soft beams turn slowly round
 * the source, broken ink rings travel out from it, and fine engraved strokes ring it, thicker towards the
 * rim, drifting outwards — the blast moves a little, always the same way, never shaking. `uDisc`: the
 * circle (CSS px from the canvas's bottom-left; x, y, radius). `uTime` stands still under reduced motion.
 */
export const BLAST_FRAG = /* glsl */`
    uniform vec3 uDisc; uniform vec2 uSrc; uniform float uTime; uniform float uDpr; uniform float uK;
    uniform vec3 uColor; uniform vec3 uHot; uniform vec3 uDeep; uniform vec3 uInk;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vnoise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
      return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y); }
` + CRYSTAL_SD + /* glsl */`
    // noise round a circle (no seam where the angle wraps): n cells round it
    float around(vec2 dir, float n, float seed) { return vnoise(dir * n * 0.32 + seed); }
    void main() {
      vec2 p = gl_FragCoord.xy / uDpr;
      float edge = -crystalSd(p, uDisc.xy, uDisc.z);
      float inside = smoothstep(-0.75, 0.75, edge);
      if (inside <= 0.0) discard;
      vec2 q = (p - uSrc) / uDisc.z;                       // from the source, in the circle's radii
      float r = length(q);
      vec2 dir = q / max(r, 1e-4);
      // the light: white-hot at the source, the tower's yellow, deeper to the rim
      vec3 col = mix(uHot, uColor, smoothstep(0.04, 0.6, r));
      col = mix(col, uDeep, smoothstep(0.75, 1.7, r));
      // soft beams turning slowly round the source
      float beams = 0.6 * around(dir, 9.0, uTime * 0.05) + 0.4 * around(dir, 23.0, 5.0 - uTime * 0.07);
      col = mix(col, uHot, 0.4 * smoothstep(0.5, 0.85, beams) * (1.0 - smoothstep(0.2, 1.5, r)));
      // engraved strokes ringing the source, thicker to the rim, drifting outwards; broken here and there
      float step6 = 6.0 * uK;
      float rr = r * uDisc.z / step6 - uTime * 0.35;
      float thick = 0.06 + 0.5 * smoothstep(0.35, 1.6, r);
      float lineD = abs(fract(rr) - 0.5) * 2.0;           // 0 on a stroke's middle, 1 between strokes
      float aa = 0.6 / step6 * 2.0;
      float hatch = 1.0 - smoothstep(thick - aa, thick + aa, lineD);
      hatch *= step(0.38, around(dir, 40.0, floor(rr) * 3.7));
      hatch *= smoothstep(0.18, 0.5, r);                   // the hot heart stays clean
      // shock rings travelling outwards, one after another (a loop)
      float rings = 0.0;
      for (int i = 0; i < 3; i++) {
        float ph = fract(uTime * 0.06 + float(i) / 3.0);
        float at = 0.2 + ph * 1.4;
        float w = (2.0 + 4.0 * ph) * uK / uDisc.z;
        float ring = 1.0 - smoothstep(w, w + 1.5 / uDisc.z, abs(r - at));
        ring *= step(0.4, around(dir, 16.0, float(i) * 7.0 + floor(uTime * 0.06 + float(i) / 3.0) * 2.3));
        rings += ring * smoothstep(0.0, 0.12, ph) * (1.0 - smoothstep(0.7, 1.0, ph));
      }
      col = mix(col, uInk, clamp(0.5 * hatch + 0.85 * rings, 0.0, 1.0));
      gl_FragColor = vec4(col, inside);
    }`;

/**
 * The burst page's frame lines (white ink on the black page, like the comic frames): `uMode` 0 — a
 * panel's border along the inside of its quad (CSS px from the canvas's bottom-left, y up: uQuadA = TL, TR;
 * uQuadB = BR, BL — the cut POST_FRAG gives its picture),
 * following the crystal hole `uHole` (x, y, size r; CRYSTAL_SD) widened by `uPad` px; `uMode` 1 — the
 * line round the crystal window `uHole`. `uW`: the line's width (CSS px).
 */
export const COMIC_LINE_FRAG = /* glsl */`
    uniform vec4 uQuadA; uniform vec4 uQuadB; uniform vec3 uHole; uniform float uPad; uniform float uMode; uniform float uW; uniform float uDpr; uniform vec3 uInk;
` + CRYSTAL_SD + /* glsl */`
    float edgeIn(vec2 p, vec2 a, vec2 b) { vec2 e = b - a; vec2 d = p - a; return (d.x * e.y - d.y * e.x) / max(length(e), 1e-4); }
    void main() {
      vec2 p = gl_FragCoord.xy / uDpr;
      float d;
      if (uMode < 0.5) {
        float inQuad = min(min(edgeIn(p, uQuadA.xy, uQuadA.zw), edgeIn(p, uQuadA.zw, uQuadB.xy)),
                           min(edgeIn(p, uQuadB.xy, uQuadB.zw), edgeIn(p, uQuadB.zw, uQuadA.xy)));
        float outHole = crystalSd(p, uHole.xy, uHole.z) - uPad;
        d = min(inQuad, outHole);                          // > 0 inside the panel
      } else {
        d = -crystalSd(p, uHole.xy, uHole.z);              // > 0 inside the crystal
      }
      float a = smoothstep(-0.75, 0.75, d) * (1.0 - smoothstep(uW - 0.75, uW + 0.75, d));
      if (a <= 0.0) discard;
      gl_FragColor = vec4(uInk, a);
    }`;

/**
 * A soft grey glow on the black page behind a cut-out scene (the walk's street): an ellipse centred at
 * `uC` (CSS px from the canvas's bottom-left), `uR.x` wide each way, `uR.y` tall above its centre and
 * `uDown` below (it dies out sooner downwards), `uK` strong at its heart. It gives the street depth and
 * sets its roofs off against the night. Dithered (no banding on a dark gradient).
 */
export const GLOW_FRAG = /* glsl */`
    uniform vec2 uC; uniform vec2 uR; uniform float uDown; uniform float uK; uniform float uDpr; uniform vec3 uCol;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main() {
      vec2 p = gl_FragCoord.xy / uDpr - uC;
      float d = length(vec2(p.x / uR.x, p.y / (p.y > 0.0 ? uR.y : uDown)));
      float a = uK * pow(max(1.0 - d, 0.0), 1.7);
      a += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
      if (a <= 0.0) discard;
      gl_FragColor = vec4(uCol, clamp(a, 0.0, 1.0));
    }`;

export const POST_FRAG = /* glsl */`
    uniform sampler2D tColor; uniform sampler2D tND; uniform vec2 uRes; uniform float uDpr; uniform vec3 uYMid;
    // the picture's part of the targets (a frame partly off the screen is drawn at its own size, not
    // squeezed into a whole target: squeezed, it was resampled anew on every scrolled pixel and shimmered),
    // uAnchor the picture's own px at the part's bottom: the hand's wobble stays on the picture, not the screen
    uniform vec2 uPart; uniform float uAnchor; uniform float uFarInk;
    // manga beats (the Core hall), all 0 elsewhere: an impact frame (inverted, hard black and white),
    // a paper-white flash, and focus lines radiating to uFocusC (frame uv), redrawn 12 times a second
    // and the burst's glow: a golden grade with a yellow bloom spreading from uFocusC
    uniform float uInvert; uniform float uFlash; uniform float uFocus; uniform vec2 uFocusC; uniform float uTime;
    uniform float uGlow; uniform vec3 uYLight; uniform float uHole;
    uniform float uOpacity; // 1, or less while a comic panel fades in
    // a tall frame drawn in part: uVis = (bottom of the drawn part, its height) as shares of the frame;
    // its top uFadeTop of the frame fades in over what is under it (scenes melt into each other)
    uniform vec2 uVis; uniform float uFadeTop;
    // the part of the picture the frame shows (uv x0, y0, w, h): a frame narrower than its picture
    // (the hero closing in) crops it instead of squeezing it
    uniform vec4 uCrop;
    // a framed shot cut to its quad (see frameQuad): corners in the drawn rect's px, y up, clockwise from
    // the top-left (A = TL, TR; B = BR, BL); uRect the rect's size in px
    uniform float uQuadOn; uniform vec4 uQuadA; uniform vec4 uQuadB; uniform vec2 uRect;
    // the quad's HUD frame cut (frameLine in nocturne.ts), in the frame's own px (y down, uHudS its size):
    // uHudA = (tab drop, tab start, tab end, top-right cut), uHudB = (bottom step, bottom-left cut, step x, -)
    uniform vec4 uHudA; uniform vec4 uHudB; uniform vec2 uHudS;
    // a frame whose top melts in (STREAKS) over what is under it: (its edge, CSS px from the canvas's
    // bottom; the melt's height, 0 = off; the screen's scale; a seed)
    uniform vec4 uStreak;
    // and its bottom melting out into what is under it: (the melt's top edge, CSS px from the canvas's
    // bottom; its height, 0 = off)
    uniform vec2 uStreakB;
    // or a plain fade out at the bottom instead: (its top edge, CSS px from the canvas's bottom; height)
    uniform vec2 uFadeB;
    // and a plain fade in at the top: (its top edge, CSS px from the canvas's bottom; height)
    // (z 1: quick at first, the picture is there right under that edge)
    uniform vec3 uFadeT;
    // a cut-out picture (the scene drawn on a clear background): only what was drawn, and its ink line
    uniform float uCutout;
    // a panel booting up (1 → 0): a bright scan line sweeps down it, the picture shown above the line
    uniform float uGlitch;
    // a crystal-shaped cut (the burst page, CRYSTAL_SD): (centre x, y in CSS px from the canvas's
    // bottom-left, size, mode) — mode 1 keeps the inside, -1 the outside widened by uDiscPad px (a panel
    // round the window), 0 off
    uniform vec4 uDisc; uniform float uDiscPad;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
` + CRYSTAL_SD + /* glsl */`
    float vnoise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
      return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y); }
    float warm(vec3 c) { return max(c.r - c.b, 0.0); }      // only the tower is yellow
    float cross2(vec2 a, vec2 b) { return a.x * b.y - a.y * b.x; }
    // (the point's place in the quad a (top-left), b, c, d (bottom-left): u along the top, v down — the
    // inverse of the bilinear map frameLine lays the frame out with)
    vec2 invBilinear(vec2 p, vec2 a, vec2 b, vec2 c, vec2 d) {
      vec2 e = b - a, f = d - a, g = a - b + c - d, h = p - a;
      float k2 = cross2(g, f), k1 = cross2(e, f) + cross2(h, g), k0 = cross2(h, e);
      // (the stable root: for a near-parallelogram k2 is tiny and the textbook formula loses the answer —
      // half a frame went black; q = -(k1 + sign(k1)·√disc)/2, the root wanted is k0 / q)
      float disc = max(k1 * k1 - 4.0 * k0 * k2, 0.0);
      float q = -0.5 * (k1 + (k1 < 0.0 ? -1.0 : 1.0) * sqrt(disc));
      float v = abs(q) > 1e-6 ? k0 / q : 0.0;
      if ((v < 0.0 || v > 1.0) && abs(k2) > 1e-6) v = q / k2;
      vec2 den = e + g * v;
      float u = abs(den.x) > abs(den.y) ? (h.x - f.x * v) / den.x : (h.y - f.y * v) / den.y;
      return vec2(u, v);
    }
    // (how far inside the HUD frame's shape a point of the frame's px is: < 0 out, in px)
    float hudIn(vec2 q) {
      float t = uHudA.x, x0 = uHudA.y, x1 = uHudA.z, cr = uHudA.w, b2 = uHudB.x, cl = uHudB.y, xs = uHudB.z;
      float fw = uHudS.x, fh = uHudS.y, r = 0.7071;
      float m = max(q.y - t, (q.x + q.y - x0) * r);                       // the notch left of the tab
      m = min(m, max(q.y - t, (x1 + q.y - q.x) * r));                    // right of the tab
      m = min(m, ((q.y - t) - (q.x - (fw - cr))) * r);                   // the top-right cut
      m = min(m, max((fh - b2) - q.y, (q.x - xs - q.y + fh - b2) * r));  // the bottom step
      m = min(m, (q.x - (q.y - (fh - b2 - cl))) * r);                    // the bottom-left cut
      return m;
    }
    float edgeIn(vec2 p, vec2 a, vec2 b) { vec2 e = b - a; vec2 d = p - a; return (d.x * e.y - d.y * e.x) / max(length(e), 1e-4); }
    ${STREAKS}
    vec2 at(vec2 uv) { vec2 h = 0.5 / uRes; return clamp(uv, h, 1.0 - h) * uPart; }
    void main() {
      vec2 px = 1.0 / uRes;
      // the boot (cyberpunk, in ink): a scan line sweeps down from the top; above it the picture is
      // on, below it nothing yet; just above the line a narrow band is still torn (its strips jump
      // sideways) and the line itself burns yellow-white
      vec2 gUv = vUv;
      float gShow = 1.0, gTear = 0.0, gLine = 0.0;
      if (uGlitch > 0.0) {
        float q = 1.0 - uGlitch;
        float scan = 1.0 - q * 1.08;                        // the line's height in the frame (1 = top)
        float above = vUv.y - scan;                         // > 0: already scanned
        float px1 = uDpr / uRes.y;                          // one CSS px in uv
        gShow = smoothstep(0.0, px1 * 1.5, above);
        gTear = gShow * (1.0 - smoothstep(0.0, 0.07, above)); // the fresh band just above the line
        float strip = floor(vUv.y * uRes.y / (6.0 * uDpr));
        gUv.x += (hash(vec2(strip, floor(uTime * 30.0))) - 0.5) * 0.05 * gTear;
        gLine = exp(-abs(above) / (px1 * 2.5)) * step(scan, 1.0);
      }
      vec2 tUv = uCrop.xy + gUv * uCrop.zw;
      vec2 q = vec2(tUv.x * uRes.x, uAnchor - tUv.y * uRes.y) / (36.0 * uDpr);
      vec2 uv = tUv + (vec2(vnoise(q), vnoise(q + 17.3)) - 0.5) * 1.6 * uDpr * px;
      vec3 col = texture2D(tColor, at(uv)).rgb;
      vec4 c = texture2D(tND, at(uv));
      vec3 nc = c.xyz * 2.0 - 1.0;
      float r = mix(2.0, 1.0, smoothstep(0.3, 0.62, c.a)) * uDpr;
      vec2 offs[8];
      offs[0] = vec2(1,0); offs[1] = vec2(-1,0); offs[2] = vec2(0,1); offs[3] = vec2(0,-1);
      offs[4] = vec2(0.7,0.7); offs[5] = vec2(-0.7,0.7); offs[6] = vec2(0.7,-0.7); offs[7] = vec2(-0.7,-0.7);
      vec4 s[8];
      float e = 0.0;
      for (int i = 0; i < 8; i++) {
        s[i] = texture2D(tND, at(uv + offs[i] * r * px));
        // a joint thinner than the ink itself (a far floor's tiles, a wall's panels): past it the same face
        // goes on. No ink there: caught on one frame and missed on the next, its whole line blinked as the
        // page scrolled; the picture's own thin shade of it stays, steady
        vec4 b = texture2D(tND, at(uv + offs[i] * r * 2.4 * px));
        float mid = (c.a + b.a) * 0.5;
        float joint = smoothstep(0.95, 0.985, dot(nc, b.xyz * 2.0 - 1.0)) * smoothstep(0.0, 0.0006, s[i].a - mid)
                    * (1.0 - smoothstep(0.004, 0.012, abs(b.a - c.a)));
        s[i].a = mix(s[i].a, mid, joint);
        e = max(e, smoothstep(0.32, 0.6, 1.0 - dot(nc, s[i].xyz * 2.0 - 1.0)) * 0.9 * (1.0 - joint));
      }
      // (and standing in such a joint: the faces on both its sides are one)
      float inJoint = 0.0;
      for (int i = 0; i < 4; i++) {
        vec4 p1 = i < 2 ? s[i * 2] : i == 2 ? s[4] : s[5];
        vec4 p2 = i < 2 ? s[i * 2 + 1] : i == 2 ? s[7] : s[6];
        inJoint = max(inJoint, smoothstep(0.95, 0.985, dot(p1.xyz * 2.0 - 1.0, p2.xyz * 2.0 - 1.0)) * smoothstep(0.0, 0.0006, c.a - (p1.a + p2.a) * 0.5)
                             * (1.0 - smoothstep(0.006, 0.02, abs(p1.a - p2.a))));
      }
      e *= 1.0 - inJoint;
      // depth edges from the 2nd derivative: a flat floor seen at a grazing angle has ~0 curvature,
      // so it no longer produces false lines; only real steps (silhouettes) do.
      e = max(e, smoothstep(0.003, 0.008, s[0].a + s[1].a - 2.0 * c.a));
      e = max(e, smoothstep(0.003, 0.008, s[2].a + s[3].a - 2.0 * c.a));
      e = max(e, smoothstep(0.003, 0.008, s[4].a + s[7].a - 2.0 * c.a));
      e = max(e, smoothstep(0.003, 0.008, s[5].a + s[6].a - 2.0 * c.a));
      float line = e;
      e *= 1.0 - smoothstep(0.80, 0.97, c.a) * uFarInk;
      col = mix(col, vec3(0.0), e * 0.92);
      // grain + vignette
      col += (hash(floor(gl_FragCoord.xy) + fract(c.a)) - 0.5) * 0.012;
      vec2 d = vUv - 0.5;
      col *= 1.0 - smoothstep(0.35, 0.85, length(d * vec2(1.0, 1.15))) * 0.55;
      vec3 paper = vec3(0.93, 0.92, 0.88);
      if (uInvert > 0.0) {
        float l = dot(col, vec3(0.3, 0.59, 0.11));
        vec3 inv = paper * (1.0 - smoothstep(0.06, 0.2, l));   // shadows and outlines go white, light goes black
        col = mix(col, inv, uInvert);
      }
      if (uGlow > 0.0) {
        vec2 gp = (vUv - uFocusC) * vec2(uRes.x / uRes.y, 1.0);
        float gr = length(gp);
        col = mix(col, col * vec3(1.35, 1.1, 0.5) + uYLight * 0.06, uGlow);            // gold grade
        col += uYLight * uGlow * (exp(-gr * 2.4) * 1.3 + exp(-gr * 0.7) * 0.35);      // the bloom
      }
      // the burst's light: it swells out of the focus point until it fills the frame (a ragged, boiling
      // rim), then a hole opens in it from the centre — the blast front passing the camera
      if (uFlash > 0.0) {
        vec2 lp = (vUv - uFocusC) * vec2(uRes.x / uRes.y, 1.0);
        float lr = length(lp);
        float la = atan(lp.y, lp.x);
        float R = mix(0.03, 2.7, uFlash * uFlash);
        float rim = (vnoise(vec2(la * 5.0, floor(uTime * 10.0) * 0.7)) - 0.5) * 0.1 * R;
        float cover = 1.0 - smoothstep(R * 0.85 + rim, R + rim, lr);
        float H = uHole * 2.9;
        float open = uHole > 0.0 ? smoothstep(H * 0.7, H, lr) : 1.0;
        vec3 hot = vec3(1.0, 0.93, 0.62);
        col = mix(col, hot, cover * open);
        col += uYLight * 0.25 * exp(-lr / max(R, 0.05) * 2.2) * uFlash * open * (1.0 - uHole); // a little glow round it
        col += uYLight * 1.2 * exp(-abs(lr - H) * 9.0) * uHole * (1.0 - uHole) * 3.0;  // the front's edge
      }
      if (uFocus > 0.0) {
        vec2 fp = (vUv - uFocusC) * vec2(uRes.x / uRes.y, 1.0);
        float rad = length(fp);
        float boil = floor(uTime * 12.0);
        float k = (atan(fp.y, fp.x) / 6.2831853 + 0.5) * 220.0;
        float id = floor(k);
        float keep = step(0.45, hash(vec2(id, boil * 0.37 + 1.0)));
        float w = 0.08 + 0.35 * hash(vec2(id, 7.7 + boil * 0.11));
        float start = 0.22 + 0.45 * hash(vec2(id, 3.1 + boil * 0.07));
        float wedge = w * smoothstep(start, start + 0.45, rad);       // thin near the centre, thick at the rim
        float aa = min(fwidth(k), 0.5) * 0.8;                        // (the atan seam has a huge derivative)
        float line = keep * (1.0 - smoothstep(wedge * 0.5 - aa, wedge * 0.5 + aa, abs(fract(k) - 0.5)));
        // light streaks racing out of the focus point (added light, never dark ink)
        col += uYLight * line * uFocus * (0.55 + 0.45 * smoothstep(0.1, 0.8, rad));
      }
      float fy = uVis.x + vUv.y * uVis.y;
      float melt = uFadeTop > 0.0 ? 1.0 - smoothstep(1.0 - uFadeTop, 1.0, fy) : 1.0;
      float cut = 1.0;
      if (uQuadOn > 0.0) {
        vec2 P = vUv * uRect;
        float d = min(min(edgeIn(P, uQuadA.xy, uQuadA.zw), edgeIn(P, uQuadA.zw, uQuadB.xy)),
                      min(edgeIn(P, uQuadB.xy, uQuadB.zw), edgeIn(P, uQuadB.zw, uQuadA.xy)));
        vec2 uv = invBilinear(P, uQuadA.xy, uQuadA.zw, uQuadB.xy, uQuadB.zw);
        // (rect px are y up, the quad's corners given top-left first: v runs down the frame)
        if (uHudS.x > 0.0) d = min(d, hudIn(uv * uHudS));
        cut = clamp(d + 0.5, 0.0, 1.0);
      }
      if (uStreak.y > 0.0) {
        vec2 sp = gl_FragCoord.xy / uDpr;
        cut *= streaks(sp.x, uStreak.x - sp.y, uStreak.y, uStreak.z, uDpr, uStreak.w);
      }
      if (uFadeT.y > 0.0) {
        float ft = clamp((uFadeT.x - gl_FragCoord.y / uDpr) / uFadeT.y, 0.0, 1.0);
        cut *= uFadeT.z > 0.0 ? 1.0 - (1.0 - ft) * (1.0 - ft) : smoothstep(0.0, 1.0, ft);
      }
      if (uFadeB.y > 0.0) {
        float fb = clamp((uFadeB.x - gl_FragCoord.y / uDpr) / uFadeB.y, 0.0, 1.0);
        cut *= 1.0 - smoothstep(0.0, 1.0, fb);
      }
      if (uStreakB.y > 0.0) {
        vec2 sp = gl_FragCoord.xy / uDpr;
        cut *= 1.0 - streaks(sp.x, uStreakB.x - sp.y, uStreakB.y, uStreak.z, uDpr, uStreak.w + 9.1);
      }
      if (uDisc.w != 0.0) {
        float sd = crystalSd(gl_FragCoord.xy / uDpr, uDisc.xy, uDisc.z);
        float dd = uDisc.w > 0.0 ? -sd : sd - uDiscPad;
        cut *= clamp(dd + 0.5, 0.0, 1.0);
      }
      // a cut-out: what was drawn (and its ink line) covers what is under it; the rest (a glow, added
      // light) is added over it — premultiplied, see present()
      float mask = uCutout > 0.0 ? max(clamp(texture2D(tColor, at(uv)).a, 0.0, 1.0), line) : 1.0;
      if (uGlitch > 0.0) {
        col *= 1.0 - 0.3 * gTear * step(0.5, fract(gl_FragCoord.y / (3.0 * uDpr)));   // scanlines in the fresh band
        col = mix(col, uYLight, 0.25 * gTear);
        col = mix(col, mix(uYLight, vec3(1.0), 0.5), gLine);                            // the scan line
        cut *= max(gShow, gLine);
      }
      float k = uOpacity * melt * cut;
      // Split tone the printed shadows and midtones, retaining highlights, linework and alpha.
      float density = clamp(dot(col,vec3(.26,.62,.12)),0.,1.);
      float neutral = (1. - smoothstep(.04,.20,abs(col.r-col.b)))*mask;
      col += neutral*(vec3(-.014,.049,.055)*(1.-smoothstep(.08,.48,density)) + vec3(.034,.012,-.024)*smoothstep(.38,.9,density));
      gl_FragColor = uCutout > 0.0 ? vec4(max(col, 0.0) * k, k * mask) : vec4(max(col, 0.0), k);
    }`;

export const DEBRIS_SHAPE = /* glsl */`
  float debrisShape(vec2 uv, float seed) {
    vec2 p = uv - 0.5;
    float leaf = step(seed, 0.55);
    float inLeaf = step(abs(p.x), 0.38 * sin(3.14159 * uv.y));                 // pointed leaf
    float torn = step(abs(p.y), 0.42 - 0.06 * sin(p.x * 23.0 + seed * 40.0));   // torn paper
    return mix(torn, inLeaf, leaf);
  }`;

/**
 * The blast's echo on the page, behind his eyes' panel: straight strokes in sheaves, running out from the panel
 * (`uBox`: its centre and half size, CSS px, origin bottom-left) and thin at their inner ends, and between them
 * the crystal's splinters — blades of two facets like the site's arrow, pointing away from him (`uShard`: x, y
 * from the centre, length, turn; `uShardInk`: lit, shaded, yellow or not). Both drift slowly outwards (`uGust`).
 * In the band `uBand` as the wind; `uTop`: they fade out under this height, but for beyond this far from the
 * middle (the burst page's panels are there). `uRows` strokes to the whole turn.
 */
export const ECHO_SHARDS = 9;
export const ECHO_FRAG = /* glsl */`
    #define ECHO_FLOW 0.2
    uniform vec4 uBand; uniform vec4 uBox; uniform vec2 uTop; uniform float uDpr; uniform float uK; uniform float uRows;
    uniform float uGust; uniform vec3 uInk; uniform float uFew; uniform vec2 uFade;
    uniform vec4 uShard[${ECHO_SHARDS}]; uniform float uShardGold[${ECHO_SHARDS}];
    uniform vec3 uLit; uniform vec3 uShade; uniform vec3 uGold;
    float hash(float n) { return fract(sin(n * 91.17) * 43758.5453); }
    float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
    float noise3(vec3 p) { vec3 i = floor(p); vec3 f = fract(p); vec3 u = f*f*(3.0-2.0*f);
      return mix(mix(mix(hash3(i), hash3(i+vec3(1,0,0)), u.x), mix(hash3(i+vec3(0,1,0)), hash3(i+vec3(1,1,0)), u.x), u.y),
        mix(mix(hash3(i+vec3(0,0,1)), hash3(i+vec3(1,0,1)), u.x), mix(hash3(i+vec3(0,1,1)), hash3(i+vec3(1,1,1)), u.x), u.y), u.z); }
    void main() {
      vec2 px = gl_FragCoord.xy / uDpr;
      vec2 p = px - uBox.xy;                                // from the panel's centre, y up
      float r = length(p);
      vec2 dir = p / max(r, 1.0);
      vec2 e = abs(p) - uBox.zw;
      float away = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0); // how far from the panel's edge
      // the strokes: one to a row of the turn, in sheaves (noise round the turn, moving out along it)
      float rowc = (atan(p.y, p.x) / 6.2831853 + 0.5) * uRows;
      float id = floor(rowc);
      // (they stream out: the sheaves and the breaks along the strokes run outwards — at 0.03 they stood still)
      float out_ = r / (520.0 * uK) - uGust * ECHO_FLOW;
      vec3 q = vec3(dir * 2.6, out_ * 0.9);
      float sheaf = noise3(q) * 0.62 + noise3(q * 2.1 + 7.0) * 0.38;
      float mask = smoothstep(uFew, uFew + 0.16, sheaf);
      float from = (26.0 + 150.0 * hash(id)) * uK;          // each begins at its own distance from the frame
      float len = smoothstep(from, from + 260.0 * uK, away);
      float pitch = 6.2831853 * r / uRows;                  // px between two strokes here
      float half_ = min(mix(0.05, 0.2, mask * len) * pitch, 2.6 * uK);
      float lines = 1.0 - smoothstep(half_ - 0.5, half_ + 0.5, abs(fract(rowc) - 0.5) * pitch);
      float gaps = smoothstep(0.3, 0.36, noise3(vec3(id * 0.91, out_ * 2.6, 3.0)));
      float a = lines * gaps * smoothstep(0.0, 0.3, mask) * smoothstep(from, from + 40.0 * uK, away);
      vec3 col = uInk;
      // the splinters
      for (int i = 0; i < ${ECHO_SHARDS}; i++) {
        vec4 s = uShard[i];
        vec2 d = p - s.xy;
        if (dot(d, d) > s.z * s.z) continue;
        float c = cos(s.w), n = sin(s.w);
        vec2 l = vec2(c * d.x + n * d.y, -n * d.x + c * d.y) / s.z; // along it (its point at +0.5), across it
        float w = 0.13 * (l.x < -0.22 ? (l.x + 0.5) / 0.28 : (0.5 - l.x) / 0.72);
        float in_ = clamp((w - abs(l.y)) * s.z + 0.5, 0.0, 1.0);
        if (in_ <= 0.0) continue;
        vec3 facet = l.y > 0.0 ? mix(uLit, uGold, uShardGold[i]) : mix(uShade, uGold * 0.6, uShardGold[i]);
        col = mix(col, facet, in_); a = max(a, in_);
      }
      float v = (px.y - uBand.y) / uBand.w;
      a *= smoothstep(0.0, uFade.x, v) * (1.0 - smoothstep(1.0 - uFade.y, 1.0, v));
      a *= max(1.0 - smoothstep(uTop.x - 130.0 * uK, uTop.x, px.y), smoothstep(uTop.y, uTop.y + 160.0 * uK, abs(p.x)));
      if (a <= 0.004) discard;
      gl_FragColor = vec4(col, a);
    }`;

/**
 * The night wind on the page, behind the tower panel and in the sky over the street: the hero's sky, carried on down the page — the same
 * brush strokes of thin parallel lines (MODE 5 in FRAG), bent by the same slow wave, sweeping in wide arcs round
 * a point above the band. Drawn in the band `uBand` (CSS px: left, bottom, width, height, origin bottom-left),
 * fading at its bottom and top (`uFade`); `uFew` how few strokes, `uX` the arcs' centre (a share of the width). `uK` scales with the screen; `uGust` the sky's clock; `uLift` moves the field
 * against the scroll (CSS px).
 */
export const WIND_FRAG = /* glsl */`
    uniform vec4 uBand; uniform float uDpr; uniform float uK; uniform float uGust; uniform float uLift; uniform vec3 uInk;
    uniform float uAlpha; uniform float uFew; uniform float uX; uniform vec2 uFade; uniform vec2 uSides;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vnoise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
      return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y); }
    float fbm(vec2 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 4; i++) { v += a * vnoise(p); p *= 2.03; a *= 0.5; } return v; }
    void main() {
      vec2 p = gl_FragCoord.xy / uDpr - uBand.xy;          // CSS px in the band, y up
      // round the arcs' centre, in the sky's units: el along the radius, azi along the arc
      vec2 q = vec2(p.x - uX * uBand.z, uBand.w + 420.0 * uK - p.y - uLift) / (680.0 * uK);
      float el = length(q);
      float azi = atan(q.x, q.y) * 1.25;
      float drift = uGust * 0.035;
      float wav = sin(azi * 3.0 + el * 4.0 + uGust * 0.35) * 0.07;
      float band = fbm(vec2(azi * 1.6 - drift, (el + wav) * 5.0 + uGust * 0.04));
      float mask = smoothstep(uFew, uFew + 0.14, band);
      float rowc = (el + wav) * 46.0 + (vnoise(vec2(azi * 2.5 - drift, el * 6.0)) - 0.5) * 0.35;
      float fw = fwidth(rowc) * 1.1 + 1e-4;
      float half_ = mix(0.07, 0.25, mask);                 // thicker where the stroke is dense
      float lines = 1.0 - smoothstep(half_ - fw, half_ + fw, abs(fract(rowc) - 0.5));
      float gaps = smoothstep(0.26, 0.3, vnoise(vec2(azi * 2.6 - drift * 1.4, floor(rowc) * 0.9)));
      float a = lines * gaps * smoothstep(0.0, 0.25, mask);
      float v = p.y / uBand.w;
      a *= smoothstep(0.0, uFade.x, v) * (1.0 - smoothstep(1.0 - uFade.y, 1.0, v)) * uAlpha;
      a *= smoothstep(uSides.x, uSides.y, abs(p.x / uBand.z - 0.5)); // (only towards the screen's sides)
      if (a <= 0.004) discard;
      gl_FragColor = vec4(uInk, a);
    }`;
