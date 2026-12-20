import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { easeInOut, easeOut, lerp, range, useStageFrame, type Pose } from '../stage';
import { PANELS } from './layout';
import './vitrine.css';

// Keep the Vitrine blueprint and glass reflection during entry only.
const panelNames: Record<string, string[]> = {
  Draft: ['Trader pool', 'Pick Five', 'Commitment', 'Roster score', 'Schedule', 'Shortlist'],
  Leagues: ['Leagues', 'Lineups', 'Room', 'Draft', 'League details', 'Rules and ranks'],
  Scores: ['Rankings', 'Trader', 'Score proof', 'Roster score', 'Score breakdown', 'Team'],
  'Tap-in': ['Tap-in feed', 'Order sizing', 'Exposure', 'Trader alerts', 'Order limits', 'Trading risk'],
};
export function Frame({ children, page }: { children: ReactNode; page: string }) {
  const names = panelNames[page];
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const dev = root.current?.parentElement;
    if (!dev) return;
    dev.style.transformStyle = 'preserve-3d';
    return () => void (dev.style.transformStyle = '');
  }, []);
  useStageFrame((e) => {
    const k = 1 - easeInOut(range(e, 0.34, 0.96));
    root.current?.style.setProperty('--k', k.toFixed(4));
  });
  const W = 1440;

  return (
    <div
      ref={root}
      className="relative shell"
      style={{ transformStyle: 'preserve-3d', ['--k' as string]: 1 }}
    >
      {/* the live screen */}
      <div className="live-surface relative">{children}</div>
      {/* blueprint: the panel layout drawn as a wireframe, lifted off the screen */}
      <div
        aria-hidden="true"
        className="wire pointer-events-none absolute inset-0"
        style={{
          transform: 'translateZ(calc(var(--k) * 150px + 0.5px))',
          opacity: 'calc(var(--k) * 2.2 - 0.35)',
        }}
      >
        <svg
          viewBox="0 0 1440 900"
          width="100%"
          height="100%"
          preserveAspectRatio="none"
          className="absolute inset-0 overflow-visible"
        >
          <rect
            x={24}
            y={18}
            width={W - 48}
            height={44}
            rx={22}
            fill="none"
            stroke="#edd49b"
            strokeOpacity=".45"
            strokeDasharray="4 5"
          />
          {Object.values(PANELS).map((p, index) => (
            <g key={p.tag}>
              <rect
                x={p.x}
                y={p.y}
                width={p.w}
                height={p.h}
                rx={24}
                fill="rgba(230,194,122,.035)"
                stroke="#edd49b"
                strokeWidth="1.4"
              />
              {[
                [p.x, p.y, 1, 1],
                [p.x + p.w, p.y, -1, 1],
                [p.x, p.y + p.h, 1, -1],
                [p.x + p.w, p.y + p.h, -1, -1],
              ].map(([x, y, dx, dy], i) => (
                <path
                  key={i}
                  d={`M${x - dx * 8} ${y} h${dx * 22} M${x} ${y - dy * 8} v${dy * 22}`}
                  stroke="#edd49b"
                  strokeWidth="2"
                />
              ))}
              <text x={p.x + 18} y={p.y + 30} fontFamily="var(--font-vtm)" fontSize="15" fill="#fae3b5">
                {names ? '0' + (index + 1) + ' / ' + names[index] : p.tag}
              </text>
              <text
                x={p.x + 18}
                y={p.y + 50}
                fontFamily="var(--font-vtm)"
                fontSize="12"
                fill="#fae3b5"
                opacity=".65"
              >
                {p.w} × {p.h}
              </text>
            </g>
          ))}
        </svg>
      </div>
      {/* cover glass: a thin sheet with a specular sweep; at rest it is the screen's own reflection */}
      <div
        className="cover pointer-events-none absolute inset-0"
        style={{
          transform: 'translateZ(calc(var(--k) * 300px + 1px))',
          background:
            'linear-gradient(118deg, rgba(255,255,255,calc(.015 + var(--k) * .35)) 0%, rgba(255,255,255,0) 24%, rgba(255,255,255,0) 58%, rgba(255,255,255,calc(.012 + var(--k) * .2)) 66%, rgba(255,255,255,0) 74%)',
          boxShadow:
            'inset 0 0 0 1px rgba(255,255,255,calc(.07 + var(--k) * .6)), inset 0 1.5px 0 rgba(240,222,192,.19)',
          backgroundColor: 'rgba(240,244,250,calc(var(--k) * .22))',
        }}
      />
    </div>
  );
}

/* ---------- pose: an axonometric exploded stack that swings frontal while the layers close ---------- */

/** Device pose at entrance progress e (0 → 1, eased in App during the entrance). */
export function pose(e: number): Pose {
  const rise = easeOut(range(e, 0, 0.5));
  const turn = easeInOut(range(e, 0.18, 0.96));
  return {
    rx: lerp(27, 0, turn),
    ry: 0,
    rz: lerp(-10, 0, turn),
    x: 0,
    y: lerp(0.1, 0.0, rise),
    z: lerp(-170, 0, rise),
    s: lerp(0.82, 1, turn),
  };
}

/** Perspective distance (px) for the entrance tilt. */
export const PERSPECTIVE = 2600;

/** Page colour under the backdrop. */
export const PAGE_BG = '#031217';
