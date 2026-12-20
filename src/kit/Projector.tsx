import { useFrame } from '@react-three/fiber';
import { useMemo, type ReactNode, type RefObject } from 'react';
import * as THREE from 'three';

/** A DOM pin anchored to a (possibly moving) world point. */
export type LivePin = {
  id: string;
  /** Write the current world position into `out`. */
  get: (out: THREE.Vector3) => void;
};

export type PinEls = RefObject<Map<string, HTMLElement>>;

/** Ray-sphere test: is `p` hidden behind a sphere of radius r at the origin? */
export function behindSphere(p: THREE.Vector3, cam: THREE.Vector3, r: number) {
  const dx = p.x - cam.x;
  const dy = p.y - cam.y;
  const dz = p.z - cam.z;
  const len = Math.hypot(dx, dy, dz);
  const ux = dx / len;
  const uy = dy / len;
  const uz = dz / len;
  const b = cam.x * ux + cam.y * uy + cam.z * uz;
  const c = cam.x * cam.x + cam.y * cam.y + cam.z * cam.z - r * r;
  const disc = b * b - c;
  if (disc < 0) return false;
  const t = -b - Math.sqrt(disc);
  return t > 0 && t < len - 1e-3;
}

/**
 * Inside a <Canvas>: projects each pin to canvas pixels every frame and moves its DOM element
 * (looked up in `els`). Mount it last so moving anchors are already updated. Canvas must use
 * resize={{offsetSize:true}}. (A positive useFrame priority would take over R3F's render loop.)
 */
export function Projector({
  pins,
  els,
  occlude,
}: {
  pins: LivePin[];
  els: PinEls;
  occlude?: (world: THREE.Vector3, cam: THREE.Vector3) => boolean;
}) {
  const v = useMemo(() => new THREE.Vector3(), []);
  const w = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, size }) => {
    camera.updateMatrixWorld();
    for (const p of pins) {
      const el = els.current?.get(p.id);
      if (!el) continue;
      p.get(w);
      v.copy(w).project(camera);
      // Keep the label inside the glass on a narrow screen, without moving the 3D model.
      const inset = Math.min(32, size.width / 2);
      const x = Math.max(inset, Math.min(size.width - inset, ((v.x + 1) / 2) * size.width));
      const y = ((1 - v.y) / 2) * size.height;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      const hidden = v.z > 1 || (occlude ? occlude(w, camera.position) : false);
      el.style.opacity = hidden ? '0' : '1';
    }
  });
  return null;
}

/** DOM side: absolutely positioned anchors registered into `els`. */
export function PinLayer({
  ids,
  els,
  children,
}: {
  ids: string[];
  els: PinEls;
  children: (id: string) => ReactNode;
}) {
  return (
    <div className="pointer-events-none absolute inset-0">
      {ids.map((id) => (
        <div
          key={id}
          ref={(el) => {
            if (el) els.current?.set(id, el);
            else els.current?.delete(id);
          }}
          className="absolute top-0 left-0"
          style={{ width: 0, opacity: 0, willChange: 'transform', transition: 'opacity .25s' }}
        >
          {children(id)}
        </div>
      ))}
    </div>
  );
}
