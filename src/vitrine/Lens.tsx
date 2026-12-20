import { useEffect, useRef } from 'react';
import { Medal } from '../ui';
export function Lens({ id, on, zoom }: { id: number; on: boolean; zoom: number }) {
  const lens = useRef<HTMLDivElement>(null);
  const st = useRef({ x: 0, y: 0, z: 1, focus: 1, drag: null as null | [number, number] });
  useEffect(() => {
    st.current.focus = 1;
  }, [id, zoom]);
  useEffect(() => {
    const c = lens.current!;
    if (!on) {
      c.style.filter = '';
      c.style.transform = 'scale(' + zoom + ')';
      return;
    }
    let raf = 0,
      last = performance.now();
    function frame(now: number) {
      const s = st.current,
        dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!s.drag) {
        s.x *= 1 - dt * 3.2;
        s.y *= 1 - dt * 3.2;
      }
      s.z += (zoom - s.z) * Math.min(1, dt * 5);
      s.focus = Math.max(0, s.focus - dt * 1.1);
      const f = s.focus,
        osc = f * Math.cos((1 - f) * Math.PI * 2.5);
      c.style.transform = 'translate(' + s.x + 'px,' + s.y + 'px) scale(' + (s.z + 0.042 * osc) + ')';
      c.style.filter = f ? 'blur(' + Math.abs(osc * 5.5) + 'px)' : '';
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [on, zoom]);
  return (
    <div
      className="lens"
      aria-label="Inspect the selected trader’s crest"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        st.current.drag = [e.clientX, e.clientY];
      }}
      onPointerMove={(e) => {
        const s = st.current;
        if (!s.drag) return;
        const cap = 22 + (zoom - 1) * 50;
        s.x = Math.max(-cap, Math.min(cap, e.clientX - s.drag[0]));
        s.y = Math.max(-cap, Math.min(cap, e.clientY - s.drag[1]));
      }}
      onLostPointerCapture={() => {
        st.current.drag = null;
        st.current.focus = 0.35;
      }}
    >
      <div ref={lens}>
        <Medal id={id} size={296} />
      </div>
      <i />
    </div>
  );
}
