import { useEffect, useMemo, useState, useRef, useId, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowUpRight, ChevronDown, X, Check, Menu, Play, Pause, RotateCcw } from 'lucide-react';
import {
  fmt,
  parts,
  points,
  pool,
  label,
  matchesReceipt,
  receipt,
  week,
  weekdays,
  round,
} from './league';
import { linePath, useIntro, type Pt } from './kit';
export const url = (tab = 'overview') => '/dashboard' + (tab === 'overview' ? '' : '#' + tab);
export function Medal({ id, size = 40 }: { id: number; size?: number }) {
  const i = id % 6;
  return (
    <i
      className="medallion"
      style={{
        width: size,
        height: size,
        backgroundPosition: [['2.4%', '50%', '97.6%'][i % 3], i >= 3 ? '93.8%' : '1.1%'].join(' '),
        filter: 'saturate(.67) brightness(1.1) hue-rotate(' + (Math.floor(id / 6) % 4) * 9 + 'deg)',
      }}
    />
  );
}
export function Mark() {
  return (
    <a href="/" aria-label="Rostivo home" className="brand">
      <img src="/Lyre.png" alt="" />
      <img src="/Rostivo.png" alt="Rostivo" />
    </a>
  );
}
export function Modal({
  title,
  children,
  close,
  klass = '',
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  klass?: string;
}) {
  const d = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = d.current!,
      old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    el.showModal();
    return () => {
      el.close();
      document.body.style.overflow = old;
    };
  }, []);
  return createPortal(
    <dialog
      data-lenis-prevent=""
      ref={d}
      aria-label={title}
      className={'modal ' + klass}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === d.current) close();
      }}
    >
      <div className="modalin">
        <button className="round close" aria-label="Close" onClick={close}>
          <X size={19} />
        </button>
        {children}
      </div>
    </dialog>,
    document.body,
  );
}
export const icons = {
  X: 'M18.9 2H22l-7.4 8.47L23.3 22h-6.8l-5.33-6.98L5.08 22H1.9l7.79-8.9L1.34 2h7l4.81 6.36L18.9 2Zm-1.13 17.97h1.77L7.38 3.91H5.47Z',
  GitHub:
    'M12 .7a11.6 11.6 0 0 0-3.66 22.6c.58.1.79-.26.79-.56v-2.16c-3.21.7-3.89-1.36-3.89-1.36-.52-1.34-1.28-1.7-1.28-1.7-1.05-.71.08-.7.08-.7 1.16.09 1.77 1.2 1.77 1.2 1.03 1.77 2.71 1.26 3.37.96.1-.74.4-1.26.73-1.55-2.56-.29-5.26-1.29-5.26-5.72 0-1.26.45-2.29 1.19-3.1-.12-.3-.52-1.47.12-3.05 0 0 .96-.32 3.18 1.18a11 11 0 0 1 5.78 0c2.21-1.5 3.18-1.18 3.18-1.18.64 1.58.24 2.75.12 3.05.74.81 1.19 1.84 1.19 3.1 0 4.44-2.7 5.42-5.28 5.71.42.36.78 1.06.78 2.14v3.18c0 .3.21.66.8.55A11.6 11.6 0 0 0 12 .7Z',
  Telegram:
    'M21.9 2.9c.95-.4 1.74.2 1.42 1.75l-3.65 16.5c-.26 1.17-1 1.42-1.99.87l-5.55-4.1-2.68 2.58c-.3.3-.55.55-1.13.55l.4-5.65L19 6.12c.44-.39-.1-.62-.68-.23l-12.7 8.02-5.49-1.72c-1.2-.37-1.21-1.2.26-1.78Z',
};
export function Socials() {
  const [which, pick] = useState('');
  return (
    <div className="socials">
      {Object.entries(icons).map(([k, v]) => (
        <button key={k} onClick={() => pick(k)} aria-label={k} title={k}>
          <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor">
            <path d={v} />
          </svg>
        </button>
      ))}
      {which && (
        <Modal title={which + ' coming soon'} close={() => pick('')} klass="socialmodal">
          <div className="halo">
            <b />
            <b />
            <b />
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d={icons[which as keyof typeof icons]} />
            </svg>
          </div>
          <span className="eyebrow">Rostivo on {which}</span>
          <h2>Coming soon</h2>
          <p>
            Our {which} {which === 'GitHub' ? 'repository' : 'channel'} will open here.
          </p>
          <button className="gold" onClick={() => pick('')}>
            Got it <Check size={17} />
          </button>
        </Modal>
      )}
    </div>
  );
}
export function MenuButton({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mobmenu">
      <button className="round" onClick={() => setOpen(true)} aria-label="Open menu">
        <Menu size={22} />
      </button>
      {open && (
        <Modal title="Navigation" close={() => setOpen(false)} klass="navpop">
          <Mark />
          <nav
            onClick={(e) => {
              if ((e.target as HTMLElement).closest('a,button')) setOpen(false);
            }}
          >
            {children}
          </nav>
          <Socials />
        </Modal>
      )}
    </div>
  );
}
export function Seg({
  items,
  value,
  set,
}: {
  items: string[];
  value: string;
  set: (n: string) => void;
}) {
  const id = useId();
  return (
    <div className="seg">
      {items.map((o) => (
        <button type="button" key={o} aria-pressed={value === o} onClick={() => set(o)}>
          {value === o && (
            <motion.span layoutId={id} transition={{ type: 'spring', stiffness: 520, damping: 40 }} />
          )}
          <b>{o}</b>
        </button>
      ))}
    </div>
  );
}
import { Select } from './Select';
export { Select };
export function Controls({
  pause,
  toggle,
  replay,
}: {
  pause: boolean;
  toggle: () => void;
  replay?: () => void;
}) {
  return (
    <div className="controls">
      {replay && (
        <button className="round" aria-label="Replay entrance" title="Replay entrance" onClick={replay}>
          <RotateCcw size={17} />
        </button>
      )}
      <button
        className="round"
        onClick={toggle}
        title={pause ? 'Resume motion' : 'Pause motion'}
        aria-label={pause ? 'Resume motion' : 'Pause motion'}
      >
        {pause ? <Play size={16} /> : <Pause size={16} />}
      </button>
    </div>
  );
}
export function Next({ text, to = 'overview' }: { text: string; to?: string }) {
  return (
    <a className="gold" href={url(to)}>
      {text}
      <ArrowUpRight size={18} />
    </a>
  );
}
export function Chart({ ids, cap, active = true }: { ids: number[]; cap: number; active?: boolean }) {
  const [range, set] = useState('7D'),
    [hov, hover] = useState<number | null>(null);
  const t = useIntro(active, 1200, 150),
    uid = useId();
  const vals = Array.from({ length: 7 }, (_, j) =>
    round(
      ids.reduce((s, i) => {
        const a = pool[i];
        return (
          s +
          Math.trunc(
            Math.round(
              100 *
                parts({
                  ...a,
                  daily: a.daily.slice(0, j + 1),
                  drawdown: (a.drawdown * (j + 1)) / 7,
                  liqs: j === 6 ? a.liqs : 0,
                }).score,
            ) * (i === cap ? 1.5 : 1),
          ) /
            100
        );
      }, 0),
    ),
  );
  vals[6] = round(ids.reduce((s, i) => s + points(i, cap), 0));
  const data = range === '7D' ? vals : vals.slice(-3);
  const mn = Math.min(...data, 0),
    mx = Math.max(...data, 1);
  const path: Pt[] = [];
  for (let i = 0; i < data.length - 1; i++) {
    for (let j = 0; j < 10; j++) {
      const p = j / 10,
        a = data[i],
        b = data[i + 1],
        x = 12 + ((i + p) / (data.length - 1)) * 450;
      const v = a + (b - a) * p;
      path.push([x, 130 - ((v - mn) / (mx - mn)) * 110]);
    }
  }
  path.push([462, 130 - ((data[data.length - 1] - mn) / (mx - mn)) * 110]);
  const d = linePath(path),
    idx = Math.min(hov ?? path.length - 1, path.length - 1),
    h = path[idx];
  return (
    <div className="chart">
      <div className="line">
        <span className="eyebrow">
          {hov === null ? 'Roster score' : weekdays[7 - data.length + Math.round(idx / 10)] + ' score'}
        </span>
        <Seg
          items={['3D', '7D']}
          value={range}
          set={(n) => {
            set(n);
            hover(null);
          }}
        />
      </div>
      <div className="score">
        {fmt(hov == null ? vals[6] : data[Math.round(idx / 10)])} <small>pts</small>
      </div>
      <svg
        viewBox="0 0 476 164"
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect(),
            x = ((e.clientX - rect.left) * 476) / rect.width;
          hover(
            Math.max(0, Math.min(data.length - 1, Math.round(((x - 12) / 450) * (data.length - 1)))) *
              10,
          );
        }}
        onPointerLeave={() => hover(null)}
        role="img"
        aria-label={'Weekly roster points ' + vals.join(', ')}
      >
        <defs>
          <linearGradient id={'gr' + uid} x2="0" y2="1">
            <stop stopColor="#ecc076" stopOpacity=".35" />
            <stop offset="1" stopColor="#c0914b" stopOpacity="0" />
          </linearGradient>
          <clipPath id={'cp' + uid}>
            <rect width={active ? t * 480 : 480} height="150" />
          </clipPath>
        </defs>
        {[20, 56, 93, 130].map((y) => (
          <path key={y} d={'M12 ' + y + 'h450'} stroke="#cffaff22" strokeDasharray="3 5" />
        ))}
        <g clipPath={'url(#cp' + uid + ')'}>
          <path d={d + 'L462 135H12Z'} fill={'url(#gr' + uid + ')'} />
          <path d={d} stroke="#efc987" strokeWidth="2.6" strokeLinejoin="round" fill="none" />
          {hov != null && <path d={'M' + h[0] + ' 5v130'} stroke="#ffe3bd80" />}
          <circle cx={h[0]} cy={h[1]} r="10" fill="#ffda8833" />
          <circle cx={h[0]} cy={h[1]} r="4" fill="#ffdb92" />
        </g>
        {data.map((_, i) => (
          <text
            key={i}
            x={12 + (i * 450) / (data.length - 1)}
            y="157"
            fill="#a2b8ba"
            fontSize="13"
            textAnchor="middle"
          >
            {weekdays[7 - data.length + i]}
          </text>
        ))}
      </svg>
    </div>
  );
}
export function Verification({ id, close }: { id: number; close: () => void }) {
  const [idx, pick] = useState(id),
    [verified, verify] = useState(false);
  const weekId = week().id;
  const r = useMemo(() => receipt(idx, weekId), [idx, weekId]);
  return (
    <Modal title="Score receipt" close={close}>
      <span className="eyebrow">Weekly score receipt</span>
      <h2>Verify a score</h2>
      <p>
        Rebuild the Merkle path from this week’s local score file. The check compares two hashes on your
        device.
      </p>
      <Select
        label="Trader"
        value={pool[idx].name}
        options={pool.map((t) => t.name)}
        onChange={(n) => {
          pick(pool.findIndex((p) => p.name === n));
          verify(false);
        }}
      />
      <dl className="dataRows">
        {[
          ['Trader', label(pool[idx])],
          ['Score', fmt(r.score) + ' pts'],
          ['Proof depth', r.proof.length + ' hashes'],
          ['Local root', shorter(r.root)],
        ].map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <details className="hashpath">
        <summary>
          View hash path <ChevronDown size={17} aria-hidden />
        </summary>
        <code>
          {r.leaf}
          <br />
          {r.proof.join(' → ')}
          <br />
          Root {r.root}
        </code>
      </details>
      <button className="gold full" onClick={() => verify(matchesReceipt(r))}>
        {verified ? (
          <>
            <Check size={17} /> Merkle path matches
          </>
        ) : (
          'Recompute proof'
        )}
      </button>
      <button className="download" onClick={() => download('score-' + idx + '.json', r)}>
        Download score receipt ↓
      </button>
    </Modal>
  );
}
export const shorter = (s: string) => s.slice(0, 10) + '…' + s.slice(-8);
export function download(name: string, data: unknown) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
export function AlertNote() {
  return (
    <p className="risk">
      Following a trader can cost you your entire trading balance. A stop may fill beyond its trigger.
      Plans saved here stay on your device and never send orders.
    </p>
  );
}
export function Fold({ items }: { items: [string, ReactNode][] }) {
  const [current, set] = useState(-1);
  return (
    <div className="fold">
      {items.map(([q, a], i) => (
        <div key={q}>
          <button aria-expanded={current === i} onClick={() => set(current === i ? -1 : i)}>
            {q}
            <span>{current === i ? '−' : '+'}</span>
          </button>
          <AnimatePresence initial={false}>
            {current === i && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
              >
                <div className="answer">{a}</div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ))}
    </div>
  );
}
