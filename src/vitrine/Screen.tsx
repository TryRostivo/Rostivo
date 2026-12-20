import { useMemo, useEffect, useRef, useState, type ReactNode } from 'react';

import {
  ArrowUpRight,
  ChevronRight,
  ChevronLeft,
  Bell,
  Download,
  Crown,
  ShieldCheck,
} from 'lucide-react';
import { Lens } from './Lens';
import { MoleculeView } from './Molecule';
import { useActive, useVisible } from '../stage';
import { useTicker } from '../kit';

import { Mark, Controls, Chart, Modal, Socials, Seg, MenuButton, url } from '../ui';
import { week, pool, fmt, label, points, cost, parts, short, sum, receipt } from '../league';
import { useDesk, exportLineup } from '../desk';
import { pipeline } from '../guide';
import DeckCanvas from './Deck';
import { timing } from './data';

import { Tile } from './Tile';
import { Rulebook } from '../Rulebook';
import { draftWindow } from '../league';
export function Weekly({ running, upcoming = false }: { running: boolean; upcoming?: boolean }) {
  const tick = useTicker(150, running),
    curr = upcoming ? draftWindow() : week();
  useTicker(30000, !running);
  const [hov, hover] = useState<number | null>(null);
  const now = (Date.now() - curr.start) / 86400000 + 4;
  const tasks: [string, string, number, number, string][] = [
    ['Pool freeze', 'Thu · 00:00', 0, 0.5, 'Eligibility and prices use the last 28 days.'],
    ['Open draft', 'Thu · 12:00', 0.5, 4, 'Choose five traders for up to 100 credits.'],
    ['Scoring', 'Mon · 00:00', 4, 11, 'Seven days of provisional league scores.'],
    ['Challenges', 'Mon · by 06:00', 11.25, 12.25, 'An 18-hour challenge window starts when scores post.'],
    ['Settlement', 'After finality', 12.25, 13, 'Rankings and claims follow the final root.'],
  ];
  const phase = timing(tick * 0.15);
  return (
    <div className="calendar">
      <div className="line">
        <span className="eyebrow">Season calendar</span>
        <span className="micro">UTC</span>
      </div>
      <div className="line">
        <h3>Week {curr.number}</h3>
        <span className="micro">{curr.range}</span>
      </div>
      <div className="schedule">
        <div className="days">
          {['Th', 'F', 'Sa', 'S', 'M', 'T', 'W', 'Th', 'F', 'Sa', 'S', 'M', 'T'].map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>
        {tasks.map(([name, , a, b], i) => (
          <button
            key={i}
            className={'barrow ' + (hov === i ? 'focused' : '')}
            onMouseEnter={() => hover(i)}
            onMouseLeave={() => hover(null)}
            onFocus={() => hover(i)}
            onBlur={() => hover(null)}
            onClick={() => hover(i)}
          >
            <span>{name}</span>
            <i>
              <b
                className={b <= now ? 'past' : a <= now ? 'ongoing' : 'future'}
                style={{ left: (a / 13) * 100 + '%', width: ((b - a) / 13) * 100 + '%' }}
              >
                {a <= now && now < b && <em style={{ width: ((now - a) / (b - a)) * 100 + '%' }} />}
              </b>
              {now >= 0 && <strong style={{ left: (now / 13) * 100 + '%' }} />}
            </i>
          </button>
        ))}
        <div className="schedule-note">
          {hov == null ? (
            <>
              <span>
                <i className="pulse" />
                {upcoming
                  ? now < 0
                    ? 'Planning'
                    : now < 0.5
                      ? 'Pool freeze'
                      : 'Draft open'
                  : 'Scoring week'}
              </span>
              <span>Next lock · Monday 00:00</span>
            </>
          ) : (
            <>
              <span>{tasks[hov][1]}</span>
              <span>{tasks[hov][4]}</span>
            </>
          )}
        </div>
      </div>
      <i className="time-glow" style={{ left: phase.progress * 100 + '%' }} />
    </div>
  );
}

function Sparks({ ids, cap }: { ids: number[]; cap: number }) {
  const row = ids.map((n) => pool[n].daily);
  const days = Array.from({ length: 7 }, (_, j) => sum(row.map((r) => r[j])) / Math.max(ids.length, 1));
  return (
    <div className="sparks">
      {[days, pool[cap]?.daily ?? days.map(() => 0)].map((values, i) => {
        const limit = Math.max(...values.map(Math.abs), 1);
        return (
          <div key={i}>
            <span>{i ? 'Captain' : 'Avg.'}</span>
            <b>{ids.length ? fmt(values[6], true) + '%' : '—'}</b>
            <svg
              viewBox="0 0 110 25"
              role="img"
              aria-label={(i ? 'Captain' : 'Lineup average') + ' daily returns, ending Sunday'}
            >
              <path d="M0 12.5 H110" stroke="#e6e3d32b" strokeDasharray="2 3" />
              <polyline
                fill="none"
                stroke={i ? '#edc581' : '#91c8bd'}
                strokeWidth="1.65"
                strokeLinejoin="round"
                points={values.map((n, j) => [j * 18 + 1, 12.5 - (10 * n) / limit].join(',')).join(' ')}
              />
            </svg>
          </div>
        );
      })}
      <small>Daily returns · Mon – Sun</small>
    </div>
  );
}
export type PanelProps = {
  page: string;
  tabs: string[];
  children?: ReactNode;
  paused: boolean;
  toggle: () => void;
  profile: () => void;
  replay: () => void;
};
function UtcClock() {
  useTicker(1000);
  return <time>{new Date().toISOString().slice(11, 19)} UTC</time>;
}
function Progress({ paused, running, page }: { paused: boolean; running: boolean; page: string }) {
  const { s } = useDesk();
  useTicker(60000, page === 'Scores');
  const t = useTicker(150, page === 'Overview' && running),
    phase = timing(6.5 + t * 0.15);
  const name = phase.swap
    ? 'Score root'
    : phase.column < 4
      ? 'Wallets'
      : phase.column < 8
        ? 'Scoring'
        : 'Proofs';
  const room = s.room,
    snake = room?.mode === 'Snake draft',
    weekly = week(),
    count = snake ? room.order.length : room?.order.length === 10 ? 5 : s.ids.length,
    max = snake ? room.players * 6 : 5;
  const active = sum(s.orders.filter((o) => !o.closed).map((o) => o.amount)),
    limit = s.budget * s.leverage;
  const [status, detail, progress] =
    page === 'Draft'
      ? ['Credits', cost(s.ids) + ' / 100', cost(s.ids) / 100]
      : page === 'Leagues'
        ? [snake ? 'Draft' : 'Lineup', count + ' / ' + max, count / max]
        : page === 'Tap-in'
          ? ['Exposure', fmt((active / limit) * 100) + '%', Math.min(1, active / limit)]
          : page === 'Scores'
            ? [
                'Week ' + weekly.number,
                'Day ' + (new Date().getUTCDay() || 7) + '/7',
                (Date.now() - weekly.start) / 604800000,
              ]
            : [
                name,
                'W' + weekly.number + ' · ' + String(phase.column + 1).padStart(2, '0') + '/12',
                phase.progress,
              ];
  return (
    <>
      <div className="vtmeter">
        <i className={paused ? '' : 'pulse'} />
        <b>{paused ? 'Paused' : status}</b>
        <span>{detail}</span>
        <div>
          <i style={{ width: Number(progress) * 100 + '%' }} />
        </div>
      </div>
      <UtcClock />
    </>
  );
}
function Engine({ running }: { running: boolean }) {
  const [step, pick] = useState(0);
  const { s } = useDesk();
  return (
    <>
      <div className="engine-label line">
        <div>
          <span className="eyebrow">Lighter · Robinhood Chain · W{week().number}</span>
          <h3>Score engine</h3>
        </div>
        <div className="toolgroup">
          <Seg
            items={pipeline.map((p) => p[0])}
            value={pipeline[step][0]}
            set={(name) => pick(pipeline.findIndex((p) => p[0] === name))}
          />
          <button
            className="round"
            aria-label="Export lineup"
            title="Export lineup"
            disabled={!s.ids.length}
            onClick={() => exportLineup(s)}
          >
            <Download size={16} />
          </button>
        </div>
      </div>
      <DeckCanvas running={running} step={step} pick={pick} />
      <div className="engine-foot">
        <p key={step}>{pipeline[step][1]}</p>
        <a className="gold" href={step === 0 ? '#draft' : '#scores'}>
          {['Draft team', 'Scores', 'Verify scores'][step]} <ArrowUpRight size={16} />
        </a>
      </div>
    </>
  );
}
export function Screen({ paused, toggle, profile, replay, page, tabs, children }: PanelProps) {
  const { s: state } = useDesk(),
    active = useActive(),
    visible = useVisible();
  const ids = state.ids,
    cap = state.cap;
  const [idx, set] = useState(Math.max(0, ids.indexOf(cap))),
    id = ids[idx] ?? ids[0] ?? 0,
    player = pool[id];
  const [zoom, magnify] = useState('1×'),
    [notice, notify] = useState(false),
    [mode, setMode] = useState('Points');
  const [onScreen, view] = useState(true),
    root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => view(e.isIntersecting));
    o.observe(root.current!);
    return () => o.disconnect();
  }, []);
  const run = visible && onScreen && !paused && !notice;

  useEffect(() => {
    set(Math.max(0, ids.indexOf(cap)));
  }, [cap, ids, page]);
  const [rules, showRules] = useState(false);
  useEffect(() => {
    notify(false);
    showRules(false);
  }, [page]);
  const links = tabs.map((name) => (
    <a key={name} href={'#' + name.toLowerCase()} aria-current={page === name ? 'page' : undefined}>
      {name}
    </a>
  ));
  return (
    <div
      ref={root}
      data-active-view={page}
      className={'vt ' + (run ? '' : 'stopped') + (active ? ' ready' : '')}
    >
      <header className="top">
        <Mark />
        <nav aria-label="Dashboard">
          {links}
          <button className="rule-toggle" onClick={() => showRules(true)}>
            Rulebook
          </button>
        </nav>
        <Progress page={page} paused={paused} running={run} />
        <div className="tools">
          <Controls pause={paused} toggle={toggle} replay={replay} />
          <button className="round vtbell" aria-label="Notifications" onClick={() => notify(true)}>
            <Bell size={17} />
            <i />
          </button>
          <button className="vtuser" aria-label="Profile settings" onClick={profile}>
            <img src="/profile.webp" alt="" />
            <span>
              <b>{state.name}</b>
              <small>Manager</small>
            </span>
          </button>
          <MenuButton>
            {links}
            <button onClick={() => showRules(true)}>Rulebook</button>
            <button onClick={replay}>Replay entrance</button>
          </MenuButton>
        </div>
      </header>
      <h1 className="sr-only">{page}</h1>
      {rules && <Rulebook close={() => showRules(false)} dashboard />}
      {children ? (
        <div className="workarea" data-view={page} key={page}>
          {children}
        </div>
      ) : (
        <>
          <Tile id="deck">
            <Engine running={run} />
          </Tile>
          {ids.length ? (
            <>
              <Tile id="lens">
                <div className="vtprofile">
                  <div>
                    <span className="eyebrow">
                      {id === cap ? 'Captain' : 'Trader'} · {idx + 1}/{ids.length}
                    </span>
                    <h3 key={id}>{player.name}</h3>
                  </div>
                  <Seg items={['1×', '2×', '3×']} value={zoom} set={magnify} />
                </div>
                <div className="vtsteer">
                  <button
                    title="Previous trader"
                    aria-label="Previous trader"
                    onClick={() => set((idx + ids.length - 1) % ids.length)}
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <span>{label(player)}</span>
                  <button
                    title="Next trader"
                    aria-label="Next trader"
                    onClick={() => set((idx + 1) % ids.length)}
                  >
                    <ChevronRight size={16} />
                  </button>
                  <a href={url('trader/' + id)}>
                    Trader details <ArrowUpRight size={14} />
                  </a>
                </div>
                <div className="inspect">
                  <div className="orbit">
                    <Lens id={id} on={run} zoom={zoom === '1×' ? 1 : zoom === '2×' ? 1.52 : 2} />
                  </div>
                </div>
                <div className="lensdata">
                  {[
                    ['Base pts', fmt(parts(player).score)],
                    ['Credits', player.cost],
                    ['Multiplier', id === cap ? '1.5×' : '1×'],
                    ['Drawdown', player.drawdown + '%'],
                  ].map(([k, v]) => (
                    <span key={k}>
                      {k}
                      <b>{v}</b>
                    </span>
                  ))}
                </div>
              </Tile>
              <ProofPanel id={id} run={run} />
            </>
          ) : (
            <>
              <Tile id="lens">
                <div className="engine-empty">
                  <img alt="" src="/Lyre.png" width={52} />
                  <h3>Build your lineup</h3>
                  <a href="#draft" className="gold">
                    Choose traders ↗
                  </a>
                </div>
              </Tile>
              <Tile id="mol">
                <div className="engine-empty">
                  <MoleculeView row="week" w={234} h={214} on={run} />
                  <h3>Score proofs</h3>
                  <a href="#scores">Check a score ↗</a>
                </div>
              </Tile>
            </>
          )}
          <Tile id="dose">
            <Chart ids={ids} cap={cap} active={active} />
          </Tile>
          <Tile id="run">
            <Weekly running={run} />
          </Tile>
          <Tile id="inc">
            <div className="line">
              <div>
                <span className="eyebrow">Lineup</span>
                <h3>
                  {cost(ids)} <small>/ 100 cr</small>
                </h3>
              </div>
              <Seg items={['Points', 'Cost']} value={mode} set={setMode} />
            </div>
            <Sparks ids={ids} cap={cap} />
            <div className="rows">
              {Array.from({ length: 5 }, (_, i) => {
                const n = ids[i];
                return n === undefined ? (
                  <a className="slot" href="#draft" key={i}>
                    + Choose trader {i + 1}
                  </a>
                ) : (
                  <button
                    key={i}
                    className="slot"
                    onClick={() => {
                      set(i);
                      if (window.matchMedia('(max-width:1099px)').matches)
                        document.querySelector('.vt-panel.lens')?.scrollIntoView({
                          block: 'center',
                          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
                            ? 'instant'
                            : 'smooth',
                        });
                    }}
                    aria-pressed={n === id}
                  >
                    <span>{i + 1}</span>
                    <b>
                      {pool[n].name}
                      {n === cap && <Crown size={12} />}
                    </b>
                    <i>
                      <i
                        style={{
                          width:
                            (mode === 'Cost'
                              ? (pool[n].cost / 44) * 100
                              : (Math.abs(points(n, cap)) /
                                  Math.max(...ids.map((x) => Math.abs(points(x, cap))), 1)) *
                                100) + '%',
                        }}
                      />
                    </i>
                    <strong>{mode === 'Points' ? fmt(points(n, cap)) : pool[n].cost + ' cr'}</strong>
                  </button>
                );
              })}
              <a className="slot edit" href="#draft">
                {state.entry ? 'View locked lineup' : 'Edit lineup'} <ArrowUpRight size={14} />
              </a>
            </div>
          </Tile>
        </>
      )}
      {notice && (
        <Modal title="Notifications" close={() => notify(false)}>
          <span className="eyebrow">Week {week().number} · Local score data</span>
          <h2>League updates</h2>
          <p>
            {state.entry
              ? 'Your lineup is locked.'
              : ids.length + ' of 5 traders selected. ' + (100 - cost(ids)) + ' credits left.'}{' '}
            Next draft · Week {draftWindow().number} locks on Monday at 00:00 UTC.
          </p>
          <p>
            {state.alerts.length} traders on your Tap-in watchlist. Review positions before taking any
            action.
          </p>
          <div className="line">
            <a href="#tap-in" onClick={() => notify(false)} className="gold">
              Tap-in ↗
            </a>
            <button
              className="quiet"
              onClick={() => {
                notify(false);
                showRules(true);
              }}
            >
              Rulebook ↗
            </button>
          </div>
          <div className="notify-socials">
            <Socials />
          </div>
        </Modal>
      )}
    </div>
  );
}

export function ProofPanel({ id, run }: { id: number; run: boolean }) {
  const { verify } = useDesk();
  const player = pool[id],
    proofWeek = week().id;
  const proof = useMemo(() => receipt(id, proofWeek), [id, proofWeek]);
  const [trim, hide] = useState(false);
  return (
    <Tile id="mol">
      <div className="proofhead">
        <div className="line">
          <span className="eyebrow">Score proof</span>
          <button className="vt-toggle" aria-pressed={!trim} onClick={() => hide(!trim)}>
            Leaves
          </button>
        </div>
        <h3>Robinhood Chain</h3>
      </div>
      <div className="network">
        <MoleculeView row="week" w={248} h={176} on={run} hideH={trim} />
      </div>
      <div className="attest">
        <div className="line">
          <b>3 of 5</b>
          <span className="micro">Signature rule</span>
        </div>
        <div className="meter">
          <div style={{ width: '60%' }} />
        </div>
      </div>
      <dl className="proofdata">
        {[
          ['Wallet', short(player.address)],
          ['Path', proof.proof.length + ' levels'],
          ['Window', '24 hours'],
          ['Pool', pool.length],
          ['Week', week().number],
          ['Root', short(proof.root)],
        ].map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd title={String(v)}>{v}</dd>
          </div>
        ))}
      </dl>
      <button className="more" onClick={() => verify(id)}>
        Verify score <ShieldCheck size={16} />
      </button>
    </Tile>
  );
}
