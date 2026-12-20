import { Suspense, useRef, useMemo } from 'react';
import { Canvas, useFrame, useLoader } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { Projector, PinLayer } from '../kit/Projector';
import { timing } from './data';
const smooth = (n: number) => {
  const t = Math.max(0, Math.min(1, n));
  return t * t * (3 - 2 * t);
};
const segment = (s: number, a: number, b: number) => smooth((s - a) / (b - a));
const markers = ['Wallet', 'Scorer', 'Root'];
const positions = [
  [-12, 0, 6],
  [0, 0, 10],
  [12, 0, 6],
];
function Machine() {
  const model = useLoader(GLTFLoader, '/pc.glb', (loader) => loader.setMeshoptDecoder(MeshoptDecoder));
  const pc = useMemo(() => {
    const scene = model.scene.clone(true);
    const bounds = new THREE.Box3().setFromObject(scene),
      center = bounds.getCenter(new THREE.Vector3()),
      size = bounds.getSize(new THREE.Vector3());
    scene.position.sub(center);
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const mat = obj.material.clone();
        mat.color.set('#d6b885');
        mat.metalness = 0.26;
        mat.roughness = 0.48;
        obj.material = mat;
      }
    });
    return { scene, scale: 18 / Math.max(size.x, size.y, size.z) };
  }, [model]);
  const pcRoot = useRef<THREE.Group>(null);
  useFrame(({ clock, pointer }) => {
    const g = pcRoot.current;
    if (g) {
      g.rotation.y = 0.39 + Math.sin(clock.elapsedTime * 0.34) * 0.1 + pointer.x * 0.26;
      g.position.y = 4 + Math.sin(clock.elapsedTime * 1.1) * 0.35;
    }
  });
  return (
    <group ref={pcRoot} position={[0, 4, -4]} rotation={[-0.2, 0.3, 0]} scale={pc.scale}>
      <primitive object={pc.scene} />
    </group>
  );
}
type View = { step: number; pick: (n: number) => void };
function Scene({ step, pick }: View) {
  const pulseRing = useRef<THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>>(null);
  const root = useRef<THREE.Group>(null),
    dots = useRef<THREE.Group>(null);
  const accumulator = useRef(6.5);
  const records = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => {
        const a = (i / 11 - 0.5) * 1.7;
        return [14 * Math.sin(a), -4.4, -14 * Math.cos(a)] as const;
      }),
    [],
  );
  const cursor = useRef<THREE.Group>(null);
  const pulse = useRef<THREE.Mesh>(null);
  const goal = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock, camera, pointer }, dt) => {
    const time = clock.elapsedTime,
      drift = Math.sin(time * 0.12);
    camera.position.set(pointer.x * 1.4 + drift, 30 - pointer.y * 1.2, 52);
    camera.lookAt(0, 1, 0);
    dt = Math.min(dt, 0.05);
    accumulator.current += dt;
    const { local: L, swap, column, handoff: f } = timing(accumulator.current);
    const jump = (a: number, b: number) =>
      Math.sin(Math.PI * Math.min(1, Math.max(0, (L - a) / (b - a))));
    // Vitrine’s four moves and 4.2s handoff, with a score packet and root taking the place of lab equipment.
    const x = swap
      ? -12
      : -12 + 12 * segment(L, 0.62, 0.92) + 12 * segment(L, 1.3, 1.62) - 24 * segment(L, 2.15, 2.45);
    const deposit = segment(L, 1.62, 1.72) * (1 - segment(L, 1.98, 2.15));
    const h = swap
      ? 2
      : 1.6 - 2.7 * (jump(0.32, 0.62) + jump(0.92, 1.3) + deposit) - 1.4 * jump(2.45, 2.8);
    goal.set(x, h, 6 + 4 * (1 - Math.abs(x) / 12));
    if (pulseRing.current) {
      const q = swap ? 1 : Math.min(1, Math.max(0, (L - 1.76) / 0.5));
      pulseRing.current.scale.setScalar(0.3 + q * 2.9);
      pulseRing.current.material.opacity = q > 0 ? 0.85 * (1 - q) : 0;
    }
    if (root.current) {
      if (swap && f < 0.42)
        root.current.position.set(12 + segment(f, 0.1, 0.42) * 38, -3 + segment(f, 0, 0.1) * 6.2, 6);
      else if (swap) {
        const k = Math.max(0, Math.min(1, (f - 0.45) / 0.5));
        root.current.position.set(
          12 * segment(k, 0.2, 0.78),
          -3 + 3.2 * segment(k, 0, 0.2) * (1 - segment(k, 0.78, 1)),
          6,
        );
      } else root.current.position.set(12, -3, 6);
    }
    if (dots.current) {
      dots.current.position.y = swap && f > 0.55 ? (1 - segment(f, 0.55, 0.85)) * 14 : 0;
      dots.current.children.forEach((n, i) =>
        n.scale.setScalar((swap ? f < 0.55 : i < column || (i === column && L > 1.8)) ? 1 : 0.42),
      );
    }
    if (cursor.current) cursor.current.position.lerp(goal, Math.min(1, dt * 16));
    if (pulse.current) pulse.current.scale.setScalar(1 + segment(L, 1.62, 2.15) * 0.22 + column / 70);
  });
  return (
    <>
      <hemisphereLight args={['#edfbff', '#466064', 1.7]} />
      <directionalLight intensity={3.6} position={[15, 22, 24]} color="#fff1cb" />
      <directionalLight intensity={4.8} position={[-10, 8, -8]} color="#7fd9eb" />
      <Machine />
      <mesh ref={pulseRing} position={[12, -2.29, 6]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.92, 1, 60]} />
        <meshBasicMaterial color="#ffe3ac" transparent opacity={0} />
      </mesh>
      <group ref={dots}>
        {records.map(([x, y, z], i) => (
          <mesh key={i} position={[x, y, z]}>
            <sphereGeometry args={[0.26, 10, 8]} />
            <meshBasicMaterial color="#f9d797" />
          </mesh>
        ))}
      </group>
      <group position={[0, -5, 1]}>
        <mesh>
          <cylinderGeometry args={[16, 17, 0.9, 96]} />
          <meshStandardMaterial color="#1b383c" metalness={0.44} />
        </mesh>
        {[10, 13, 16].map((n) => (
          <mesh rotation-x={-Math.PI / 2} position-y={0.55} key={n}>
            <ringGeometry args={[n - 0.06, n, 100]} />
            <meshBasicMaterial color="#cdb180" />
          </mesh>
        ))}
      </group>
      {positions.map(([x, , z], i) => (
        <group ref={i === 2 ? root : undefined} key={i} position={[x, -3, z]} onClick={() => pick(i)}>
          <mesh>
            <cylinderGeometry args={[2.45, 2.7, 1.25, 56]} />
            <meshStandardMaterial color="#b4884c" />
          </mesh>
          <mesh rotation-x={-Math.PI / 2} position-y={0.65}>
            <ringGeometry args={[1.8, 1.96, 64]} />
            <meshBasicMaterial color={i === step ? '#fffffc' : '#e6bb74'} />
          </mesh>
        </group>
      ))}
      <group ref={cursor}>
        <mesh ref={pulse}>
          <icosahedronGeometry args={[0.91, 1]} />
          <meshStandardMaterial color="#ffdf92" emissive="#a06018" flatShading />
        </mesh>
        <pointLight intensity={27} distance={6} color="#ffd699" />
      </group>
    </>
  );
}
export default function DeckCanvas({ running, step, pick }: { running: boolean } & View) {
  const pins = useMemo(
    () =>
      positions.map(([x, , z], i) => ({
        id: markers[i],
        get: (out: THREE.Vector3) => {
          out.set(x, -5, z + 3.3);
        },
      })),
    [],
  );
  const pinEls = useRef(new Map<string, HTMLElement>());
  const supported = useMemo(() => !!document.createElement('canvas').getContext('webgl2'), []);
  return (
    <div className="device3d">
      {supported ? (
        <>
          <Canvas
            resize={{ offsetSize: true }}
            dpr={[1, 1.65]}
            frameloop={running ? 'always' : 'demand'}
            camera={{ position: [0, 30, 52], fov: 33, near: 1, far: 200 }}
            gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
            onCreated={({ gl }) => {
              gl.toneMapping = THREE.NeutralToneMapping;
            }}
          >
            <Suspense fallback={null}>
              <Scene step={step} pick={pick} />
              <Projector pins={pins} els={pinEls} />
            </Suspense>
          </Canvas>
          <PinLayer ids={markers} els={pinEls}>
            {(id) => (
              <button
                className="pin"
                aria-label={'Explain ' + id}
                aria-pressed={markers[step] === id}
                onClick={() => pick(markers.indexOf(id))}
              >
                {id}
              </button>
            )}
          </PinLayer>
        </>
      ) : (
        <img alt="" src="/profile.webp" />
      )}
    </div>
  );
}
