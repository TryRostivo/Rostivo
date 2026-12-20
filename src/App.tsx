import { Component, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { Frame, PERSPECTIVE, pose } from './vitrine/Device';
import { Screen, type PanelProps } from './vitrine/Screen';
import { clamp, StageCtx, StageStore } from './stage';

import Board from './Board';
class Boundary extends Component<{ children: ReactNode }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) {
    return { err };
  }
  componentDidCatch(err: Error) {
    console.error('[Vitrine]', err);
  }
  render() {
    if (this.state.err)
      return (
        <div className="grid h-full w-full place-items-center bg-neutral-900 text-sm text-neutral-400">
          Rostivo could not open. {this.state.err.message}
        </div>
      );
    return this.props.children;
  }
}

const INTRO_MS = 1280;

function Stage(props: PanelProps) {
  const store = useMemo(() => new StageStore(), []);
  const stageRef = useRef<HTMLElement>(null);
  const devRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const stage = stageRef.current!;
    const dev = devRef.current!;
    const reduce = props.paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const start = performance.now();
    let raf = 0;
    const setE = (v: number) => {
      store.set(v);
      if (v >= 1) {
        stage.classList.add('settled');
        dev.style.transform = '';
        return;
      }
      const o = pose(v);
      const narrow = window.innerWidth < 1100;
      dev.style.transform = narrow
        ? 'translateY(' + (1 - v) * 14 + 'px)'
        : 'translate3d(0,' +
          o.y * window.innerHeight +
          'px,' +
          o.z +
          'px) rotateX(' +
          o.rx +
          'deg) rotateZ(' +
          o.rz +
          'deg) scale(' +
          o.s +
          ')';
    };
    const tick = (now: number) => {
      const v = clamp((now - start) / INTRO_MS);
      setE(v);
      if (v < 1) raf = requestAnimationFrame(tick);
    };
    if (reduce) setE(1);
    else {
      setE(0);
      raf = requestAnimationFrame(tick);
    }
    return () => cancelAnimationFrame(raf);
  }, [store]);

  return (
    <main id="top" ref={stageRef} className="stage relative w-full">
      <StageCtx.Provider value={store}>
        <Boundary>
          <div className="perspective relative" style={{ perspective: `${PERSPECTIVE}px` }}>
            <div ref={devRef} className="dev">
              <Frame page={props.page}>
                <div className="screen">
                  <Screen {...props} />
                </div>
              </Frame>
            </div>
          </div>
        </Boundary>
      </StageCtx.Provider>
    </main>
  );
}

export default function App() {
  return (
    <Boundary>
      <Board Stage={Stage} />
    </Boundary>
  );
}
