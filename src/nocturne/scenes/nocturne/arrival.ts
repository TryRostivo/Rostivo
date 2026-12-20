// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The entrance"

/** The hero's part of the entrance: the camera's fall into the street, and the title coming out of the mist. */
import * as THREE from "three";

import { ENTRANCE, smooth, span } from "@/scenes/entrance/timeline";

/** How high over its place the fall starts (m), how far back, how much lower it looks (degrees). */
const FALL = { high: 1150, back: 34, down: 15, die: 5.6 };
/** After the entrance the camera's sway and the pointer come in over this long (ms). */
const SETTLE = 2500;

const dir = new THREE.Vector3();
/**
 * Moves the hero's camera (already at rest) to where it is `t` ms into the entrance: the height goes off
 * fast and dies away softly, the look levels out on the way. False once it has landed.
 */
export function fall(camera: THREE.Camera, t: number): boolean {
  const u = span(t, ENTRANCE.fly);
  if (u >= 1) return false;
  const s = 1 - (1 - u) ** 1.55, end = Math.exp(-FALL.die), level = smooth(1 - span(u, [0.3, 1]));
  camera.getWorldDirection(dir);
  const a = Math.asin(dir.y) - THREE.MathUtils.degToRad(FALL.down * level);
  camera.position.y += (FALL.high * (Math.exp(-FALL.die * s) - end)) / (1 - end);
  camera.position.z += FALL.back * level;
  camera.lookAt(camera.position.x, camera.position.y + Math.sin(a) * 100, camera.position.z - Math.cos(a) * 100);
  camera.updateMatrixWorld();
  return true;
}

/** How much of the sway and the pointer the hero feels (0 during the entrance … 1). */
export const settled = (t: number | null): number => (t === null ? 1 : smooth(span(t, [ENTRANCE.end, ENTRANCE.end + SETTLE])));
/** The entrance has nothing more to do here. */
export const arrived = (t: number | null): boolean => t === null || t > ENTRANCE.end + SETTLE;

/** The mist's reach round the title (CSS px). */
const PAD = 110;

/** The title's letters on a canvas, exactly where the page sets them, drawn by a shader as the mist thins. */
export function createTitleMist(title: HTMLElement) {
  const canvas = document.createElement("canvas");
  const g = canvas.getContext("2d");
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  const material = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: texture }, uSize: { value: new THREE.Vector2(1, 1) }, uK: { value: 2 }, uU: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform vec2 uSize; uniform float uK, uU; varying vec2 vUv;
      float h2(vec2 v) { return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 v) { vec2 i = floor(v), f = fract(v); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      /* q, r: CSS px from the box's top left */
      float mask(vec2 q, float l) { return textureLod(uMap, vec2(q.x, uSize.y - q.y) / uSize, l).a; }
      float blur(vec2 q, float r) {
        if (r < 0.6) return mask(q, 0.0);
        float l = max(0.0, log2(r * 0.275 * uK)), a = 0.0, n = 0.0;
        for (int i = 0; i < 24; i++) { float d = sqrt((float(i) + 0.5) / 24.0), t = float(i) * 2.39996, w = exp(-d * d * 1.8); a += mask(q + r * d * vec2(cos(t), sin(t)), l) * w; n += w; }
        return a / n;
      }
      void main() {
        vec2 q = vec2(vUv.x, 1.0 - vUv.y) * uSize, c = uSize * 0.5;
        float W = uSize.x - ${(PAD * 2).toFixed(1)}, s = max(W / 880.0, 0.5), u = uU;
        vec2 f = (q - c) / (170.0 * s);
        float mist = noise(f * vec2(0.8, 1.4) + vec2(u * 0.7, -u * 0.25)) * 0.7 + noise(f * vec2(1.7, 2.9) - vec2(u * 0.5, 0.0)) * 0.3, far = abs(q.x - c.x) / (W * 0.5);
        /* it thins from the tower outwards: p is how far this spot has cleared */
        float p = clamp((u * 2.15 - far * 0.62 - (mist - 0.32) * 1.05) / 0.95, 0.0, 1.0), e = p * p * (3.0 - 2.0 * p), off = 1.0 - e;
        vec2 w = vec2(noise(f * 2.2 + u * 1.6) - 0.5, noise(f * 2.2 + 9.0 - u * 1.3) - 0.5) * off * off * 34.0 * s;
        float R = off * off * 46.0 * s, m = blur(q + w, R), soft = blur(q + w * 0.6, R * 1.5 + 26.0 * s * off);
        float a = mix(min(1.0, soft * 1.5) * 0.62 * smoothstep(0.0, 0.35, p), m, smoothstep(0.45, 1.0, e)) * smoothstep(0.0, 0.3, p);
        vec3 col = mix(vec3(0.62, 0.48, 0.16), vec3(0.929), smoothstep(0.35, 0.95, e));
        gl_FragColor = vec4(col * a, a);
      }`,
    transparent: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    depthTest: false,
    depthWrite: false,
  });
  const geometry = new THREE.PlaneGeometry(2, 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  let box = { left: 0, top: 0, width: 0, height: 0 };

  /** Set the letters again (a new size, the font's arrival); the title must stand untransformed. */
  function measure(origin: { left: number; top: number }) {
    const r = title.getBoundingClientRect(), k = Math.min(window.devicePixelRatio || 1, 2);
    box = { left: r.left - origin.left - PAD, top: r.top - origin.top - PAD, width: r.width + 2 * PAD, height: r.height + 2 * PAD };
    texture.dispose(); // (its storage is fixed at the old size)
    canvas.width = Math.round(box.width * k);
    canvas.height = Math.round(box.height * k);
    material.uniforms.uSize.value.set(box.width, box.height);
    material.uniforms.uK.value = k;
    texture.needsUpdate = true;
    if (!g) return;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.fillStyle = "#fff";
    const range = document.createRange();
    for (const line of title.querySelectorAll<HTMLElement>(":scope > [lang]")) {
      const css = getComputedStyle(line);
      range.selectNodeContents(line);
      const b = range.getBoundingClientRect();
      g.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
      const text = (line.textContent ?? "").trim().toUpperCase();
      g.fillText(text, b.left - r.left + PAD, b.top - r.top + PAD + g.measureText(text).fontBoundingBoxAscent);
    }
  }

  return {
    measure,
    /** How far it has cleared `t` ms into the entrance, and where (CSS px). */
    prepare(t: number) {
      material.uniforms.uU.value = span(t, ENTRANCE.mist);
      return box;
    },
    scene,
    dispose() {
      texture.dispose();
      material.dispose();
      geometry.dispose();
    },
  };
}
