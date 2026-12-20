// 📖 Docs: obsidian/frontend/nocturne-scenes.md

/**
 * First scene: the night street with the yellow tower at its end. Geometry and
 * camera come from the city glTF; on top, an overlay of wind-blown leaves and
 * the Core's halo.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

import { bakeTone, grey, ND_FAR, roleOf, v3, type Ink, type InkOptions } from "./ink";
import { DEBRIS_SHAPE } from "./shaders";
import type { Pointer } from "./walk";

export const CITY_URL = "/assets/city/nocturne_city.glb";

const DEBRIS = 10;

/** The crown's close-up (m): the camera level with the Core (y 1740 … 1940), the moon left of it. */
const CROWN = { pos: new THREE.Vector3(900, 1885, -735), aim: new THREE.Vector3(0, 1845, -845), fov: 21, halo: 400 };

interface Leaf {
  a: THREE.Vector3;
  b: THREE.Vector3;
  len: number;
  speed: number;
  s: number;
  size: number;
  amp: number;
  freq: number;
  ph: number;
  sx: number;
  sy: number;
  sz: number;
}

export function createCityScene(ink: Ink) {
  const { inkMaterial, ndMaterial, textures, palette, G } = ink;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(56, 1, 0.5, 6000);

  const sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 64, 32), inkMaterial(5, { side: THREE.BackSide }));
  sky.frustumCulled = false;
  scene.add(sky);

  /* ---------------- overlay: flying debris + the Core's halo ---------------- */
  const fxScene = new THREE.Scene();
  const debrisGeo = new THREE.PlaneGeometry(1, 1);
  const dSeed = new Float32Array(DEBRIS);
  for (let i = 0; i < DEBRIS; i++) dSeed[i] = Math.random();
  debrisGeo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(dSeed, 1));

  const debrisColorMat = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      attribute float aSeed; varying vec2 vUv; varying float vSeed; varying float vDist;
      void main() {
        vUv = uv; vSeed = aSeed;
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vDist = length(wp.xyz - cameraPosition);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader:
      DEBRIS_SHAPE +
      /* glsl */ `
      varying vec2 vUv; varying float vSeed; varying float vDist;
      void main() {
        if (debrisShape(vUv, vSeed) < 0.5) discard;
        vec2 p = vUv - 0.5;
        float leaf = step(vSeed, 0.55);
        float rib = step(abs(p.x), 0.03) * step(0.08, vUv.y) * step(vUv.y, 0.92);
        float tone = mix(0.42, 0.85, fract(vSeed * 7.13));
        vec3 c = vec3(tone);
        c = mix(c, c * 0.45, rib * leaf);
        c *= 1.0 - smoothstep(18.0, 45.0, vDist) * 0.65;
        gl_FragColor = vec4(c, 1.0);
      }`,
    side: THREE.DoubleSide,
  });
  // same shape in the normal/depth pass, so buildings' outlines don't draw over the leaves
  const debrisNDMat = new THREE.ShaderMaterial({
    uniforms: { uFar: { value: ND_FAR } },
    vertexShader: /* glsl */ `
      attribute float aSeed; varying vec2 vUv; varying float vSeed; varying vec3 vVN; varying float vZ;
      void main() {
        vUv = uv; vSeed = aSeed;
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        vZ = -mv.z;
        vVN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader:
      DEBRIS_SHAPE +
      /* glsl */ `
      uniform float uFar; varying vec2 vUv; varying float vSeed; varying vec3 vVN; varying float vZ;
      void main() {
        if (debrisShape(vUv, vSeed) < 0.5) discard;
        vec3 n = normalize(vVN); if (!gl_FrontFacing) n = -n;
        gl_FragColor = vec4(n * 0.5 + 0.5, log2(vZ + 1.0) / log2(uFar + 1.0));
      }`,
    side: THREE.DoubleSide,
  });
  const debris = new THREE.InstancedMesh(debrisGeo, debrisColorMat, DEBRIS);
  debris.frustumCulled = false;
  fxScene.add(debris);

  // soft halo around the Core (no outline, additive)
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      uniforms: { uYLight: G.uYLight, uYMid: G.uYMid, uTime: G.uTime },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uYLight; uniform vec3 uYMid; uniform float uTime; varying vec2 vUv;
        void main() {
          vec2 p = vUv - 0.5; float r = length(p) * 2.0;
          float a = atan(p.y, p.x);
          float core = pow(max(1.0 - r, 0.0), 4.0);
          float soft = pow(max(1.0 - r, 0.0), 1.6) * 0.5;
          float rays = pow(max(cos(a * 6.0 + uTime * 0.4), 0.0), 18.0) * pow(max(1.0 - r, 0.0), 2.0) * 0.35;
          float pulse = 0.85 + 0.15 * sin(uTime * 1.7);
          vec3 c = uYLight * core * 1.25 + uYMid * (soft + rays);
          gl_FragColor = vec4(c * pulse, 1.0);
        }`,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
    }),
  );
  halo.frustumCulled = false;
  fxScene.add(halo);

  const dRand = (a: number, b: number) => a + Math.random() * (b - a);
  // Leaves ride the wind from deep down the street towards the camera and to the
  // right: they start tiny and far away (never out of a wall) and leave past the right edge.
  function spawnLeaf(anywhere: boolean): Leaf {
    const a = new THREE.Vector3(dRand(-7, -2), dRand(1.5, 8), dRand(-50, -38)); // far, left of centre
    const b = new THREE.Vector3(dRand(7, 9.5), a.y + dRand(-1.5, 1.5), dRand(-1, 1.5)); // near camera, right
    return {
      a,
      b,
      len: a.distanceTo(b),
      speed: dRand(2.0, 3.0), // m/s
      s: anywhere ? Math.random() : 0, // progress along the path
      size: dRand(0.22, 0.42),
      amp: dRand(0.25, 0.7),
      freq: dRand(0.4, 1.0),
      ph: dRand(0, 6.28),
      sx: dRand(-2, 2),
      sy: dRand(-3, 3),
      sz: dRand(-2, 2),
    };
  }
  const leaves = Array.from({ length: DEBRIS }, () => spawnLeaf(true));
  const dM = new THREE.Matrix4(),
    dQ = new THREE.Quaternion(),
    dE = new THREE.Euler(),
    dP = new THREE.Vector3(),
    dS = new THREE.Vector3();
  function updateDebris(dt: number, t: number) {
    for (let i = 0; i < DEBRIS; i++) {
      let d = leaves[i];
      const gust = 1 + 0.3 * Math.sin(t * 0.35 + i);
      d.s += (d.speed * gust * dt) / d.len;
      if (d.s >= 1) d = leaves[i] = spawnLeaf(false);
      dP.copy(d.a).lerp(d.b, d.s);
      dP.y += Math.sin(t * d.freq + d.ph) * d.amp; // flutter up and down
      dP.x += Math.sin(t * d.freq * 0.7 + d.ph * 2.0) * d.amp * 0.6; // and a little sideways
      // fade in from nothing at the far end; shrink right before leaving
      const grow = THREE.MathUtils.smoothstep(d.s, 0.0, 0.12) * (1 - THREE.MathUtils.smoothstep(d.s, 0.93, 1.0));
      const s = d.size * Math.max(grow, 0.001);
      dQ.setFromEuler(dE.set(t * d.sx + d.ph, t * d.sy, t * d.sz));
      dS.set(s, s * 1.6, s);
      dM.compose(dP, dQ, dS);
      debris.setMatrixAt(i, dM);
    }
    debris.instanceMatrix.needsUpdate = true;
  }

  /* ---------------- role → material ---------------- */
  const TOWER_FOG: InkOptions = { fogNear: 300, fogFar: 1800, fogMax: 0.3, fogCol: v3(0.09, 0.07, 0.02) };
  const mats = {
    city: inkMaterial(0),
    building: inkMaterial(0), // tone steps + outline only, no hatching on facades
    road: inkMaterial(0, { toneOff: -0.08, fogNear: 25, fogFar: 170 }),
    crown: inkMaterial(0, { toneOff: -0.25 }),
    bg: inkMaterial(0, { fogNear: 60, fogFar: 330, toneOff: -0.05 }),
    winLit: inkMaterial(1, { glow: grey(0.42), vary: true, fogNear: 60, fogFar: 600, fogMax: 0.75, yChance: 0.03 }),
    shop: inkMaterial(1, { glow: grey(0.26), vary: true, yChance: 0.05 }),
    lamp: inkMaterial(1, { glow: grey(0.7), yChance: 0.06 }),
    marking: inkMaterial(1, { glow: grey(0.26), fogNear: 20, fogFar: 140 }),
    moon: inkMaterial(1, { glow: grey(0.78), fogMax: 0 }),
    black: inkMaterial(2),
    puddle: inkMaterial(4, { fogNear: 25, fogFar: 170 }),
    tower: inkMaterial(0, { tower: true, toneOff: 0.18, ...TOWER_FOG }),
    towerGlow: inkMaterial(1, { glow: palette.Y_LIGHT, ...TOWER_FOG, fogMax: 0.1 }),
    towerBlack: inkMaterial(2, TOWER_FOG),
    core: inkMaterial(6, { tower: true, ...TOWER_FOG, fogMax: 0.1 }),
  };
  function materialFor(mesh: THREE.Mesh, role: string): THREE.Material {
    if (mesh.name.startsWith("TWR")) {
      if (role === "tower_core") return mats.core;
      if (role === "tower_screen") return inkMaterial(3, { glow: palette.Y_LIGHT, map: textures.textureFor(mesh.name), ...TOWER_FOG, fogMax: 0.15 });
      if (role === "tower_halo" || role === "tower_strip" || role === "tower_elevator") return mats.towerGlow;
      if (role === "window_dark" || role === "cable") return mats.towerBlack;
      return mats.tower;
    }
    if (role === "window_lit") return mats.winLit;
    if (role === "shop_glass") return mats.shop;
    if (role.startsWith("emissive") || role === "sign_neon_small") return mats.lamp;
    if (role.startsWith("marking")) return mats.marking;
    if (role === "moon") return mats.moon;
    if (role === "road") return mats.road;
    if (role === "tree_crown") return mats.crown;
    if (role === "building_bg") return mats.bg;
    if (role === "puddle") return mats.puddle;
    if (role === "window_dark" || role === "cable") return mats.black;
    if (role === "sign_neon" || role === "sign_screen") return inkMaterial(3, { glow: grey(0.3), map: textures.textureFor(mesh.name) });
    if (role === "building") return mats.building;
    return mats.city;
  }

  /* ---------------- load ---------------- */
  let core: THREE.Mesh | null = null;
  let cabin: { mesh: THREE.Mesh; y0: number } | null = null;
  const towerPos = new THREE.Vector3(0, 900, -900);
  const moonPos = new THREE.Vector3();
  const base = { pos: new THREE.Vector3(), target: new THREE.Vector3() };

  function recenter(mesh: THREE.Mesh) {
    mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox;
    if (!box) return;
    const c = box.getCenter(new THREE.Vector3());
    mesh.geometry.translate(-c.x, -c.y, -c.z);
    mesh.position.add(c);
    mesh.geometry.computeBoundingSphere();
  }

  /**
   * One background block close on the left (80 m) walled off the sky's glow there from the crane's high
   * start: it is lowered to LOW_K of its height, its lit windows with it (both meshes, world = local).
   */
  const LOW_BOX = { x: [-51, -33], z: [-25, -7] }, LOW_K = 0.37;
  function lowerBlock(mesh: THREE.Mesh) {
    const p = mesh.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      if (x > LOW_BOX.x[0] && x < LOW_BOX.x[1] && z > LOW_BOX.z[0] && z < LOW_BOX.z[1]) p.setY(i, p.getY(i) * LOW_K);
    }
    p.needsUpdate = true;
    mesh.geometry.computeBoundingBox();
    mesh.geometry.computeBoundingSphere();
  }

  const ready = textures
    .ready()
    .then(() => new GLTFLoader().loadAsync(CITY_URL))
    .then((gltf) => {
      const root = gltf.scene;
      root.updateMatrixWorld(true);
      root.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const role = roleOf(o);
        if (role === "fx_haze" || role === "fx_steam") {
          o.visible = false;
          return;
        }
        if (role === "tower_core") {
          bakeTone(o);
          recenter(o);
          core = o;
          G.uCorePos.value.copy(o.position);
        }
        if (o.name === "TWR_elevator_cabin") {
          recenter(o);
          cabin = { mesh: o, y0: o.position.y };
        }
        if (o.name === "TWR_body") {
          o.geometry.computeBoundingBox();
          o.geometry.boundingBox?.getCenter(towerPos);
        }
        if (role === "moon") o.getWorldPosition(moonPos);
        if (o.name === "BLD_bg_blocks" || o.name === "BLD_bg_win_lit") lowerBlock(o);
        o.material = materialFor(o, role);
      });
      scene.add(root);
      const camNode = root.getObjectByName("CAM_Street_Desktop") ?? root.getObjectByName("CAM_Street");
      if (!camNode) throw new Error("CAM_Street missing from the city glTF");
      camNode.getWorldPosition(base.pos);
      aim();
    });

  /* Shot framing: the whole tower (mist at its base .. tip of the spire, ~68° up)
     must fit. Tilt is set by hand, independent of the Blender camera's rotation. */
  const SHOT = { wide: { fov: 76, pitch: 32 }, tall: { fov: 92, pitch: 24 } };
  /** The hero's crane: at the top of the page the camera is CRANE m above the street, looking PITCH_UP°
   *  lower; scrolling away it comes down to eye level and tilts up to the tower. */
  const CRANE = 14, PITCH_UP = 4;
  /** How far past the picture's pan the camera has tilted up by the end of the crane (× pitchShift). */
  const TILT_END = 1.8;
  let pitch = SHOT.wide.pitch;
  /** The hero's picture is taller than the screen; its view is tilted down by this so the screen's
   *  top part of it is framed as authored (degrees). */
  let pitchShift = 0;
  function aim() {
    const s = camera.aspect >= 1 ? SHOT.wide : SHOT.tall;
    camera.fov = s.fov;
    pitch = s.pitch;
    const a = THREE.MathUtils.degToRad(s.pitch);
    base.target.copy(base.pos).add(new THREE.Vector3(0, Math.sin(a), -Math.cos(a)).multiplyScalar(100));
    camera.updateProjectionMatrix();
  }
  function resize(aspect: number) {
    camera.aspect = aspect;
    aim();
  }

  const tmpP = new THREE.Vector3(),
    tmpT = new THREE.Vector3();
  /** `descend` 0 → 1 all the while the hero is on screen: the crane comes down with every pixel of the scroll
   *  (see CRANE) — it once arrived a third of the way and the rest of the hero left standing still. */
  function update(dt: number, t: number, pointer: Pointer, sway: number, descend = 1) {
    const up = 1 - descend * (1.3 - 0.3 * descend);
    tmpP.copy(base.pos);
    tmpP.x += pointer.x * 0.35 + Math.sin(t * 0.21) * 0.08 * sway;
    tmpP.y += -pointer.y * 0.15 + Math.sin(t * 0.33) * 0.04 * sway + up * CRANE;
    // the picture pans down as it lags behind its frame; the camera tilts up past it while the crane comes
    // down, so the hero ends at street level looking up at the tower
    const a = THREE.MathUtils.degToRad(pitch - pitchShift * (1 - TILT_END * (1 - up)) - up * PITCH_UP);
    tmpT.set(0, Math.sin(a), -Math.cos(a)).multiplyScalar(100).add(tmpP);
    tmpT.x += pointer.x * 2.0;
    tmpT.y -= pointer.y * 1.0;
    camera.position.copy(tmpP);
    camera.lookAt(tmpT);
    sky.position.copy(camera.position);
    if (core) core.rotation.y += dt * 0.7;
    if (cabin) cabin.mesh.position.y = cabin.y0 + (Math.sin(t * 0.12) * 0.5 + 0.5) * 900;
    updateDebris(dt, t);
    if (core) {
      halo.position.copy(core.position);
      halo.quaternion.copy(camera.quaternion);
      halo.scale.setScalar(560);
    }
  }

  /** Colour or outline pass into the bound target: the city, then leaves (+ halo in colour) on top. */
  function draw(renderer: THREE.WebGLRenderer, outline: boolean) {
    G.uMoonDir.value.copy(moonPos).sub(camera.position).normalize();
    G.uTowerDir.value.copy(towerPos).sub(camera.position).normalize();
    if (outline) scene.overrideMaterial = ndMaterial;
    renderer.render(scene, camera);
    scene.overrideMaterial = null;
    halo.visible = !outline;
    debris.material = outline ? debrisNDMat : debrisColorMat;
    renderer.autoClear = false;
    renderer.render(fxScene, camera);
    renderer.autoClear = true;
    halo.visible = true;
    debris.material = debrisColorMat;
  }

  /**
   * The hero's picture: `fw` × `fh` CSS px, `tall` times the screen's height (it scrolls up slower than
   * its frame — parallax — so it is taller than the screen). The vertical view widens with it so the
   * screen sees the authored framing at the top of the page; `y`, `h` = the part of it on screen.
   */
  function view(fw: number, fh: number, tall: number, y: number, h: number) {
    const aspect = fw / Math.max(fh, 1);
    const s = aspect * tall >= 1 ? SHOT.wide : SHOT.tall;
    const tanS = Math.tan(THREE.MathUtils.degToRad(s.fov / 2));
    camera.aspect = aspect;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(tanS * tall));
    pitch = s.pitch;
    // the screen's centre sits (tall − 1) / tall of the half-picture above the picture's centre
    pitchShift = THREE.MathUtils.radToDeg(Math.atan(tanS * (tall - 1)));
    camera.setViewOffset(fw, fh, 0, y, fw, h);
    camera.updateProjectionMatrix();
  }

  /* ---------------- the lift's panel at floor 99: the tower's crown from outside, close ---------------- */
  const crownCam = new THREE.PerspectiveCamera(CROWN.fov, 1.7, 5, 6000);
  /** The crown seen level from the air, the Core burning in its cage, the moon beyond (drifting slowly). */
  function aimCrown(aspect: number, t: number, sway: number) {
    if (Math.abs(crownCam.aspect - aspect) > 1e-4) {
      crownCam.aspect = aspect;
      crownCam.updateProjectionMatrix();
    }
    crownCam.position.copy(CROWN.pos);
    crownCam.position.z += Math.sin(t * 0.16) * 14 * sway;
    crownCam.position.y += Math.sin(t * 0.21 + 1) * 5 * sway;
    crownCam.lookAt(CROWN.aim);
    crownCam.updateMatrixWorld();
  }
  function drawCrown(renderer: THREE.WebGLRenderer, outline: boolean) {
    G.uMoonDir.value.copy(moonPos).sub(crownCam.position).normalize();
    G.uTowerDir.value.copy(towerPos).sub(crownCam.position).normalize();
    sky.position.copy(crownCam.position);
    if (outline) scene.overrideMaterial = ndMaterial;
    renderer.render(scene, crownCam);
    scene.overrideMaterial = null;
    if (!outline) {
      halo.quaternion.copy(crownCam.quaternion);
      halo.scale.setScalar(CROWN.halo);
      debris.visible = false;
      renderer.autoClear = false;
      renderer.render(fxScene, crownCam);
      renderer.autoClear = true;
      debris.visible = true;
    }
  }

  return { camera, ready, resize, update, view, draw, aimCrown, drawCrown };
}

export type CityScene = ReturnType<typeof createCityScene>;
