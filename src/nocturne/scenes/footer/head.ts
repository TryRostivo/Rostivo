// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The footer"

/**
 * His head over the footer's sheet, live: the page's own hero (`nocturne/hero.ts`) with the page's own ink,
 * cut out on nothing, in a small canvas of its own. He looks where he is told (`look`).
 */
import * as THREE from "three";

import { createHero, makeNDSwap } from "@/scenes/nocturne/hero";
import { createInk, createPost } from "@/scenes/nocturne/ink";
import { rotateBoneWorld } from "@/scenes/nocturne/pose";

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);

/** The picture's size in the ink's units: its lines and dots keep their weight at any buffer size. */
const VIEW = { width: 560, height: 470 };
/** The buffer is drawn a little finer than the screen, up to this wide (px). */
const FINER = 1.4;
const MAX_WIDTH = 1500;
/** The model looks up in its clip: his head bowed back down to the page (rad). */
const BOW = 1.08;

export interface Head {
  gl: WebGLRenderingContext | WebGL2RenderingContext;
  size(cssWidth: number, dpr: number): void;
  /** Draws him at `t` (s: his hair and collar in the wind), turned by `yaw` and `pitch` (rad). */
  look(yaw: number, pitch: number, t: number): void;
  dispose(): void;
}

export async function createHead(canvas: HTMLCanvasElement): Promise<Head> {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, premultipliedAlpha: true });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setPixelRatio(1);
  const ink = createInk({ display: "serif", label: "sans-serif" });
  const post = createPost(ink.G);
  const scene = new THREE.Scene();
  const hero = createHero(ink, { clip: "LookUp", wind: 0.2 });
  scene.add(hero.group);
  const outline = makeNDSwap(scene, ink.ndMaterial, hero);
  const camera = new THREE.PerspectiveCamera(17, VIEW.width / VIEW.height, 0.9, 12);
  camera.position.set(0, 1.84, 2.3);
  camera.lookAt(0, 1.79, 0);
  const colour = new THREE.WebGLRenderTarget(4, 4, { samples: 4 });
  const normals = new THREE.WebGLRenderTarget(4, 4, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const { uniforms } = post.material;
  uniforms.uCutout.value = 1;
  uniforms.uDisc.value.set(0, 0, 0, 0); // (its default keeps the inside of a circle of no size: nothing)
  uniforms.uRect.value.set(VIEW.width, VIEW.height);
  uniforms.tColor.value = colour.texture;
  uniforms.tND.value = normals.texture;
  post.material.blending = THREE.NoBlending;

  const dispose = () => {
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      for (const m of [o.material].flat()) m.dispose();
    });
    ink.ndMaterial.dispose();
    post.material.dispose();
    colour.dispose();
    normals.dispose();
    renderer.dispose();
  };

  try {
    await hero.ready;
    // the programs are built off the main thread, before his first frame
    await renderer.compileAsync(scene, camera);
    outline(true);
    const outlined = renderer.compileAsync(scene, camera);
    outline(false);
    await Promise.all([outlined, renderer.compileAsync(post.scene, post.camera)]);
  } catch (error) {
    dispose();
    throw error;
  }

  const turn = (bone: string, axis: THREE.Vector3, angle: number) => {
    const node = hero.bone(bone);
    if (node) rotateBoneWorld(node, axis, angle);
  };

  return {
    gl: renderer.getContext(),
    size(cssWidth, dpr) {
      const w = Math.round(Math.min(cssWidth * dpr * FINER, MAX_WIDTH));
      const h = Math.round((w * VIEW.height) / VIEW.width);
      renderer.setSize(w, h, false);
      colour.setSize(w, h);
      normals.setSize(w, h);
      uniforms.uRes.value.set(w, h);
      ink.G.uDpr.value = w / VIEW.width;
    },
    look(yaw, pitch, t) {
      hero.pose("LookUp", 0);
      const nod = BOW - 0.1 * Math.abs(yaw) + pitch;
      turn("neck01", X, nod * 0.35);
      turn("head", X, nod * 0.65);
      turn("neck01", Y, yaw * 0.3);
      turn("head", Y, yaw * 0.52);
      turn("head", Z, -yaw * 0.06);
      ink.G.uTime.value = t;
      hero.group.updateMatrixWorld(true);
      renderer.setRenderTarget(colour);
      renderer.setClearColor(0, 0);
      renderer.clear();
      renderer.render(scene, camera);
      outline(true);
      renderer.setRenderTarget(normals);
      renderer.setClearColor(0x8080ff, 1);
      renderer.clear();
      renderer.render(scene, camera);
      outline(false);
      renderer.setRenderTarget(null);
      renderer.setClearColor(0, 0);
      renderer.clear();
      renderer.render(post.scene, post.camera);
    },
    dispose,
  };
}
