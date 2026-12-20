// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The footer"

import { STROKES } from "@/scenes/contact/shaders";

/**
 * The footer's dark, above the sheet: the page's faint flowing strokes, the same as under the contact block's
 * crystals (STROKES). One canvas with plain WebGL (no three.js), under the halftone light.
 */

const VERT = "attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }";

const FRAG = `precision highp float; uniform vec2 R; uniform float D, T;
${STROKES}
void main() { vec2 p = gl_FragCoord.xy / D; float k = clamp(R.x / D / 1440., .6, 1.3); gl_FragColor = vec4(mix(PAGE, STROKE, strokes(p, k, T, 0.)), 1.); }`;

export interface Strokes {
  gl: WebGLRenderingContext;
  /** The buffer for a box `w` × `h` CSS px at `dpr`. */
  size(w: number, h: number, dpr: number): void;
  /** Draws them at `time` (s). */
  draw(time: number): void;
}

/** Null where there is no WebGL: the footer's dark stays plain. */
export function createStrokes(canvas: HTMLCanvasElement): Strokes | null {
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false });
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
  const ratio = gl.getUniformLocation(program, "D");
  const clock = gl.getUniformLocation(program, "T");

  return {
    gl,
    size(w, h, dpr) {
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(res, canvas.width, canvas.height);
      gl.uniform1f(ratio, dpr);
    },
    draw(time) {
      gl.uniform1f(clock, time);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
