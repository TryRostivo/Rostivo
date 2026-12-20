import { useContext, createContext, useState, useEffect, ReactNode } from 'react';
import { Store, draftWindow, week, pool, label, points, cost, total, fmt } from './league';
import { Medal, url, download } from './ui';
import { ArrowUpRight, Crown, CalendarClock, Plus, X } from 'lucide-react';
export type Desk = {
  s: Store;
  update: (change: Partial<Store>, msg?: string) => void;
  tip: (msg: string) => void;
  verify: (id: number) => void;
  inspect: (id: number) => void;
};
export const Context = createContext<Desk>(null!);
export const useDesk = () => useContext(Context);
export const toggle = (list: number[], id: number) =>
  list.includes(id) ? list.filter((x) => x !== id) : list.concat(id);
export function useTime() {
  const [n, set] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => set(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return n;
}
export function Clock() {
  const now = useTime(),
    w = draftWindow(new Date(now)),
    d = Math.max(0, Math.ceil(((w.open ? w.start : w.opens) - now) / 1000));
  const pad = (n: number) => String(Math.floor(n)).padStart(2, '0');
  return (
    <span className="time">
      <CalendarClock size={15} />
      {w.open ? 'Lock in' : 'Opens in'}{' '}
      <strong>
        {Math.floor(d / 86400)}d {pad((d % 86400) / 3600)}:{pad((d % 3600) / 60)}:{pad(d % 60)}
      </strong>
    </span>
  );
}
export function Person({
  id,
  size = 39,
  onSelect,
}: {
  id: number;
  size?: number;
  onSelect?: (id: number) => void;
}) {
  const { inspect } = useDesk(),
    t = pool[id];
  return (
    <button className="person" onClick={() => (onSelect ?? inspect)(id)}>
      <Medal id={id} size={size} />
      <span>
        {t.name}
        <small>{label(t)}</small>
      </span>
    </button>
  );
}
export function Fields({ pairs }: { pairs: (string | number | ReactNode)[][] }) {
  return (
    <dl className="dataRows">
      {pairs.map(([k, v], i) => (
        <div key={i}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
export function Roster({ edit = false }: { edit?: boolean }) {
  const { s, update } = useDesk(),
    { ids, cap, entry } = s;
  const allow = edit && !entry;
  function remove(id: number) {
    const rest = ids.filter((n) => id !== n);
    update(
      { ids: rest, cap: id === cap ? (rest[0] ?? -1) : cap, alerts: s.alerts.filter((i) => i !== id) },
      pool[id].name + ' removed',
    );
  }
  return (
    <div className="roster">
      <div className="line">
        <h3>{edit ? 'Pick Five' : 'Your lineup'}</h3>
        {edit ? (
          <span className="micro">{ids.length}/5 selected</span>
        ) : (
          <a className="quiet" href={url('draft')}>
            {entry ? 'View entry' : 'Edit lineup'}
            <ArrowUpRight size={16} />
          </a>
        )}
      </div>
      {Array.from({ length: 5 }, (_, i) => {
        const id = ids[i],
          t = pool[id];
        return t ? (
          <div key={id} className="drow">
            <Person id={id} />
            {(allow || cap === id) && (
              <button
                title={cap === id ? 'Captain · 1.5×' : 'Make captain'}
                aria-label={'Captain ' + t.name}
                aria-pressed={cap === id}
                className={'crown ' + (id === cap ? 'on' : '')}
                disabled={!allow}
                onClick={() => update({ cap: id }, t.name + ' is captain')}
              >
                <Crown size={17} />
              </button>
            )}
            <span className="decimal">
              {fmt(points(id, cap))}
              <small>
                {t.cost} cr{id === cap ? ' · 1.5×' : ''}
              </small>
            </span>
            {allow && (
              <button className="xbtn" aria-label={'Remove ' + t.name} onClick={() => remove(id)}>
                <X size={16} />
              </button>
            )}
          </div>
        ) : (
          <a
            key={'space' + i}
            className="drow emptyrow"
            href={url('draft')}
            onClick={(e) => {
              if (edit) {
                e.preventDefault();
                document.getElementById('pool-list')?.scrollIntoView();
              }
            }}
          >
            <Plus size={17} />
            Choose trader {i + 1}
          </a>
        );
      })}
      <div className="meter">
        <div style={{ width: cost(ids) + '%' }} />
      </div>
      <div className="line micro">
        <span>{100 - cost(ids)} credits left</span>
        <span>{cost(ids)} / 100</span>
      </div>
    </div>
  );
}
export function exportLineup(s: Store) {
  const target = s.entry?.weekId ?? draftWindow().id;
  download('Rostivo-Week-' + week(new Date(target * 1000)).number + '.json', {
    team: s.name,
    week: target,
    scoreWeek: week().id,
    scoresAsOf: new Date().toISOString(),
    lineup: s.ids.map((id) => ({
      name: pool[id].name,
      address: pool[id].address,
      captain: s.cap === id,
      points: points(id, s.cap),
      credits: pool[id].cost,
    })),
    credits: cost(s.ids),
    score: total(s.ids, s.cap),
    entry: s.entry,
  });
}
