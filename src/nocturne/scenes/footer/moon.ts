// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The footer"

/**
 * The moon of the wordmark as a thing: a thick yellow crescent with craters, inked. One small canvas with
 * plain WebGL (no three.js): a ray per pixel, 2 × 2 samples, through a distance field — a flattened ball
 * with a bite out of it and nine pits.
 */

const VERT = "attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }";

const FRAG = `precision highp float; uniform vec2 R; uniform mat3 M; uniform float Z;
const vec2 C = vec2(.199, .212); const float FLAT = .42; // the bite sits a little further out than in the flat logo: the horns stay apart
vec4 K[9];
float smax(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return max(a, b) + h * h * k * .25; }
float ball(vec3 q) { vec3 e = vec3(q.xy, q.z / FLAT); float l = length(e); return (l - 1.) * l / length(vec3(q.xy, q.z / (FLAT * FLAT))); }
float bite(vec3 q) { return (.79 + .75 * q.z * q.z - length(q.xy - C)) * .86; }
float pit(vec3 q, vec4 k) { return k.w - length(vec3(q.xy, abs(q.z)) - k.xyz); }
float map(vec3 q) { float d = smax(ball(q), bite(q), .05); for (int i = 0; i < 9; i++) d = smax(d, pit(q, K[i]), .025); return d; }
vec3 nor(vec3 q) { vec2 e = vec2(.003, 0.); return normalize(vec3(map(q + e.xyy) - map(q - e.xyy), map(q + e.yxy) - map(q - e.yxy), map(q + e.yyx) - map(q - e.yyx))); }
void crater(int i, float a, float r, float s) { a = radians(a); vec2 p = vec2(cos(a), sin(a)) * r; vec4 k = vec4(p, FLAT * sqrt(max(1. - r * r, 0.)) + s * .5, s); if (i == 0) K[0] = k; if (i == 1) K[1] = k; if (i == 2) K[2] = k; if (i == 3) K[3] = k; if (i == 4) K[4] = k; if (i == 5) K[5] = k; if (i == 6) K[6] = k; if (i == 7) K[7] = k; if (i == 8) K[8] = k; }
vec4 shade(vec2 f) {
  vec2 uv = (f / R * 2. - 1.) * Z; vec3 o = M * vec3(uv, 2.), v = M * vec3(0., 0., -1.); float t = .7, near = 1.; bool hit = false;
  for (int i = 0; i < 60; i++) { float d = map(o + v * t); near = min(near, d); if (d < .002) { hit = true; break; } t += d * .85; if (t > 3.3) break; }
  if (!hit) return near < .03 ? vec4(.02, .02, .02, 1.) : vec4(0.);
  vec3 q = o + v * t, n = nor(q), l = M * normalize(vec3(-.5, .62, .6)); float b = dot(n, l) * .5 + .5, deep = 0.;
  for (int i = 0; i < 9; i++) { float k = pit(q, K[i]); deep = max(deep, smoothstep(-.004, .004, k)); }
  // the dots of the wall: they carry the light into the shade
  vec2 g = mat2(.7071, -.7071, .7071, .7071) * uv * 19.; float dot_ = length(fract(g) - .5) * 1.5;
  vec3 hi = vec3(1., .91, .6), mid = vec3(1., .76, .1), low = vec3(.76, .49, .03), ink = vec3(.02);
  vec3 c = mix(low, mid, step(dot_, smoothstep(.34, .66, b) * 1.15)); c = mix(c, hi, step(dot_, smoothstep(.8, 1.02, b) * 1.15));
  c = mix(c, b > .86 ? hi : b > .66 ? vec3(.93, .64, .06) : b > .5 ? vec3(.6, .37, .02) : ink, deep); // a crater: its near wall in ink, its far wall in the light
  float edge = 1. - smoothstep(.012, .02, abs(ball(q) - bite(q))); // the rim of the bite
  return vec4(mix(c, ink, max(edge, step(b, .08))), 1.); }
void main() { crater(0, 229., .74, .15); crater(1, 201., .8, .1); crater(2, 257., .78, .11); crater(3, 178., .86, .06); crater(4, 281., .86, .065); crater(5, 214., .92, .05); crater(6, 244., .93, .045); crater(7, 297., .92, .035); crater(8, 188., .93, .035);
  vec4 s = vec4(0.); for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) s += shade(gl_FragCoord.xy + vec2(float(x), float(y)) * .5 - .25); gl_FragColor = vec4(s.rgb, s.a) * .25; if (s.a > 0.) gl_FragColor = vec4(s.rgb * .25, s.a * .25); }`;

/** The canvas's half side in the moon's radii: room for the ink line and the turning horns. */
export const MOON_ZOOM = 1.3;

export interface Moon {
  gl: WebGLRenderingContext;
  /** The buffer's side (px). */
  size(side: number): void;
  /** Draws it turned by `yaw` and `pitch` (rad). */
  turn(yaw: number, pitch: number): void;
}

/** Null where there is no WebGL: the wordmark's flat moon stays. */
export function createMoon(canvas: HTMLCanvasElement): Moon | null {
  const gl = canvas.getContext("webgl", { antialias: false, premultipliedAlpha: true });
  const program = gl?.createProgram();
  if (!gl || !program) return null;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERT],
    [gl.FRAGMENT_SHADER, FRAG],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "a");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const res = gl.getUniformLocation(program, "R");
  const turned = gl.getUniformLocation(program, "M");
  gl.uniform1f(gl.getUniformLocation(program, "Z"), MOON_ZOOM);

  return {
    gl,
    size(side) {
      canvas.width = canvas.height = side;
      gl.viewport(0, 0, side, side);
      gl.uniform2f(res, side, side);
    },
    turn(yaw, pitch) {
      // the ray turns the other way: the inverse of yaw · pitch
      const a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(pitch), d = Math.sin(pitch);
      gl.uniformMatrix3fv(turned, false, [a, 0, b, b * d, c, -a * d, -b * c, d, a * c]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
