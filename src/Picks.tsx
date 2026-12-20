import { Tile } from './vitrine/Tile';
import { Weekly, ProofPanel } from './vitrine/Screen';
import { useActive } from './stage';
import { Crown, ArrowUpRight } from 'lucide-react';
import { useState } from 'react';
import {
  Search,
  Star,
  ShieldCheck,
  Plus,
  Lock,
  ChevronLeft,
  ChevronRight,
  Shuffle,
  Download,
} from 'lucide-react';
import { url, Medal, Seg, Select, Modal, shorter, Chart } from './ui';
import { Roster, Clock, Fields, Person, useDesk, toggle, exportLineup } from './desk';
import {
  parts,
  points,
  pool,
  weekdays,
  fmt,
  cost,
  total,
  commit,
  autoRoster,
  byScore,
  starter,
  draftWindow,
  week,
  type Store,
  type Trader,
} from './league';
export function reason(s: Store, t: Trader) {
  if (s.ids.includes(t.id)) return 'Picked';
  if (s.entry) return 'Locked';
  if (s.ids.length >= 5) return 'Full';
  const cheapest = pool
    .filter((p) => p.id !== t.id && !s.ids.includes(p.id))
    .map((p) => p.cost)
    .sort((a, b) => a - b)
    .slice(0, 4 - s.ids.length);
  if (cost(s.ids) + t.cost + cheapest.reduce((a, b) => a + b, 0) > 100) return 'Over cap';
  return '';
}
function Add({ id }: { id: number }) {
  const { s, update } = useDesk(),
    t = pool[id],
    msg = reason(s, t);
  return (
    <button
      className="mini"
      disabled={!!msg}
      aria-label={(msg || 'Draft') + ' ' + t.name}
      onClick={() =>
        update(
          {
            ids: s.ids.concat(id),
            alerts: t.vet ? s.alerts.concat(id) : s.alerts,
            cap: s.ids.length ? s.cap : id,
          },
          t.name + ' drafted',
        )
      }
    >
      {msg || (
        <>
          <Plus size={14} />
          Pick
        </>
      )}
    </button>
  );
}
function Save({ id }: { id: number }) {
  const { s, update } = useDesk(),
    on = s.saved.includes(id);
  return (
    <button
      aria-pressed={on}
      className="savebtn"
      title={on ? 'Remove from shortlist' : 'Shortlist trader'}
      aria-label={'Shortlist ' + pool[id].name}
      onClick={() =>
        update({ saved: toggle(s.saved, id) }, on ? 'Removed from shortlist' : 'Added to shortlist')
      }
    >
      <Star fill={on ? 'currentColor' : 'none'} size={16} />
    </button>
  );
}
export function TraderInfo({ id, close }: { id: number; close: () => void }) {
  const { s, verify, update } = useDesk(),
    t = pool[id],
    r = parts(t);
  return (
    <Modal title={t.name} close={close}>
      <div className="actions">
        <Medal id={id} size={62} />
        <span className="eyebrow">
          {t.vet ? 'Veteran' : 'Trader'} · #{byScore.findIndex((x) => x.id === id) + 1}
        </span>
      </div>
      <div className="line">
        <h2>{t.name}</h2>
        <Save id={id} />
      </div>
      <code>{t.address}</code>
      <div className="trader-days">
        {t.daily.map((x, i) => (
          <span key={i}>
            {weekdays[i]}
            <b className={x < 0 ? 'down' : 'up'}>{fmt(x, true)}%</b>
          </span>
        ))}
      </div>
      <Fields
        pairs={[
          [t.days + ' days of history', t.cost + ' credits'],
          ['Return points', fmt(r.returns, true)],
          ['Drawdown · ' + t.drawdown + '%', fmt(-r.loss)],
          ['Liquidations · ' + t.liqs, fmt(-r.liquidations)],
          [r.green + ' green days', fmt(r.bonus, true)],
          ['Base points', fmt(r.score)],
          ...(s.cap === id ? [['Captain points', fmt(points(id, s.cap))]] : []),
        ]}
      />
      <div className="line">
        {s.ids.includes(id) && !s.entry && s.cap !== id ? (
          <button className="mini" onClick={() => update({ cap: id }, t.name + ' is captain')}>
            Make captain
          </button>
        ) : (
          <Add id={id} />
        )}
        <button className="quiet" onClick={() => verify(id)}>
          <ShieldCheck size={16} />
          Verify score
        </button>
      </div>
      {!s.ids.includes(id) && reason(s, t) && (
        <a href={url('draft')} className="download" onClick={close}>
          Manage lineup →
        </a>
      )}
    </Modal>
  );
}
type ListingProps = {
  selected?: number;
  onSelect?: (id: number) => void;
  scores?: boolean;
  available?: Trader[];
  choose?: (id: number) => void;
};
export function Listing({ scores = false, available, choose, selected, onSelect }: ListingProps) {
  const { s, verify } = useDesk(),
    [query, search] = useState(''),
    [filter, change] = useState('All'),
    [sort, order] = useState('Top score'),
    [page, go] = useState(0);
  const all = (available ?? byScore).filter(
    (t) =>
      (filter === 'All' || (filter === 'Veterans' ? t.vet : s.saved.includes(t.id))) &&
      (t.name + ' ' + t.address).toLowerCase().includes(query.trim().toLowerCase()),
  );
  all.sort((a, b) =>
    sort === 'Lowest cost'
      ? a.cost - b.cost
      : sort === 'Highest cost'
        ? b.cost - a.cost
        : sort === 'Least drawdown'
          ? a.drawdown - b.drawdown
          : points(b.id) - points(a.id),
  );
  const pages = Math.ceil(all.length / 6) || 1,
    current = Math.min(page, pages - 1);
  const move = (i: number) => {
    go(i);
    document.getElementById('pool-list')?.scrollIntoView({ block: 'nearest' });
  };
  return (
    <div className="listing" id="pool-list">
      <div className="line filterline">
        <h3>
          {scores ? 'Rankings' : choose ? 'Available picks' : 'Trader pool'} <sup>{all.length}</sup>
        </h3>
        <Seg
          value={filter}
          items={['All', 'Veterans', 'Saved']}
          set={(i) => {
            change(i);
            go(0);
          }}
        />
      </div>
      <div className="filters">
        <label className="search">
          <Search size={17} />
          <input
            aria-label="Search traders"
            type="search"
            placeholder="Search trader or wallet"
            value={query}
            onChange={(e) => {
              search(e.target.value);
              go(0);
            }}
          />
        </label>
        <Select
          label="Sort traders"
          value={sort}
          options={['Top score', 'Lowest cost', 'Highest cost', 'Least drawdown']}
          onChange={(s) => {
            order(s);
            go(0);
          }}
        />
      </div>
      <div className={'ptable ' + (scores ? 'ranks' : '')}>
        <div className="headingrow">
          <span>{scores ? '#' : ''}</span>
          <span>Trader</span>
          <span className="col-dd">Drawdown</span>
          <span>Cost</span>
          <span>Points</span>
          <span>{scores ? 'Proof' : ''}</span>
        </div>
        {all.slice(current * 6, (current + 1) * 6).map((t) => (
          <div className="prow" key={t.id} data-selected={selected === t.id}>
            {scores ? (
              <span className="micro">{byScore.findIndex((p) => p.id === t.id) + 1}</span>
            ) : (
              <Save id={t.id} />
            )}
            <Person id={t.id} size={31} onSelect={onSelect} />
            <span className="col-dd">{fmt(t.drawdown)}%</span>
            <span>
              {t.cost}
              <small> cr</small>
            </span>
            <span className={'decimal ' + (points(t.id) < 0 ? 'down' : '')}>{fmt(points(t.id))}</span>
            {scores ? (
              <button className="mini" aria-label={'Verify ' + t.name} onClick={() => verify(t.id)}>
                <ShieldCheck size={16} />
              </button>
            ) : choose ? (
              <button className="mini" aria-label={'Pick ' + t.name} onClick={() => choose(t.id)}>
                Pick
              </button>
            ) : (
              <Add id={t.id} />
            )}
          </div>
        ))}
      </div>
      {!all.length && (
        <div className="empty">
          <p>
            {filter === 'Saved' ? 'Star a trader to add them here.' : 'No traders match these filters.'}
          </p>
          <button
            className="quiet"
            onClick={() => {
              change('All');
              search('');
              go(0);
            }}
          >
            Show all traders
          </button>
        </div>
      )}
      <div className="line pager">
        <span className="micro">
          Page {current + 1} of {pages}
        </span>
        <div className="controls">
          <button
            className="round"
            disabled={!current}
            aria-label="Previous page"
            onClick={() => move(current - 1)}
          >
            <ChevronLeft size={16} />
          </button>
          <button
            className="round"
            disabled={current + 1 >= pages}
            aria-label="Next page"
            onClick={() => move(current + 1)}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
export function Draft() {
  const { s, update } = useDesk(),
    [dialog, open] = useState('');
  const { ids, cap, entry } = s;
  function fill(mode: string) {
    const list =
      mode === 'Clear' ? [] : mode === 'Restore' ? starter : autoRoster(ids.length < 5 ? ids : []);
    if (!list.length && mode !== 'Clear') return;
    const follow = list.filter((id) => s.alerts.includes(id) || (!s.ids.includes(id) && pool[id].vet));
    update(
      { ids: list, cap: list.includes(cap) ? cap : (list[0] ?? -1), alerts: follow },
      mode === 'Clear' ? 'Lineup cleared' : 'Lineup updated',
    );
  }
  return (
    <>
      <Tile id="deck" kind="poolbox">
        <Listing />
      </Tile>
      <Tile id="lens" kind="pickbox">
        <Roster edit />
        <div className="line toolsrow">
          {!entry ? (
            <>
              <button onClick={() => fill('Fill')} className="quiet">
                <Shuffle size={15} />
                {ids.length === 5 ? 'Shuffle' : 'Auto-fill'}
              </button>
              <button className="quiet" onClick={() => (ids.length ? open('Clear') : fill('Restore'))}>
                {ids.length ? 'Clear' : 'Restore starters'}
              </button>
            </>
          ) : (
            <button className="quiet" onClick={() => exportLineup(s)}>
              <Download size={16} />
              Entry file
            </button>
          )}
          <span className="decimal">{fmt(total(ids, cap))} pts</span>
        </div>
      </Tile>
      <Tile id="mol" kind="submitbox">
        <div className="line">
          <span className="eyebrow">Week {draftWindow().number} · Draft</span>
          <Lock size={15} />
        </div>
        <h3>{entry ? 'Lineup locked' : ids.length < 5 ? 'Pick your five' : 'Ready to lock'}</h3>
        <div className="focusmedal">
          {ids.includes(cap) ? <Medal id={cap} size={126} /> : <img src="/Lyre.png" alt="" />}
        </div>
        <div className="line">
          <span className="micro">Captain · 1.5×</span>
          <b>{pool[cap]?.name ?? '—'}</b>
        </div>
        <Clock />
        {entry ? (
          <p className="hint">
            Commitment
            <br />
            <code>{shorter(entry.commitment)}</code>
          </p>
        ) : (
          <p className="hint">Use the crown to choose a captain. Both gains and losses count 1.5×.</p>
        )}
        {location.hash.startsWith('#draft/challenge/') && (
          <a href={'#' + location.hash.slice(7)} className="quiet">
            Back to challenge ↗
          </a>
        )}
        {entry ? (
          <button className="ghost full" onClick={() => open('Unlock')}>
            Unlock lineup
          </button>
        ) : (
          <button
            className="gold full"
            disabled={ids.length !== 5 || cost(ids) > 100 || !ids.includes(cap)}
            onClick={() => open('Lock')}
          >
            <Lock size={15} />
            Lock lineup
          </button>
        )}
      </Tile>
      <Tile id="dose" kind="curve">
        <Chart ids={ids} cap={cap} />
      </Tile>
      <Tile id="run" kind="timetable">
        <Weekly running={!s.muted} upcoming />
      </Tile>
      <Tile id="inc" kind="shortlist">
        <div className="line">
          <h3>Shortlist</h3>
          <span className="micro">{s.saved.length} saved</span>
        </div>
        {s.saved.length ? (
          <div className="scrollbox">
            {s.saved.map((n) => (
              <div className="drow" key={n}>
                <Person id={n} size={27} />
                <span className="micro">{pool[n].cost} cr</span>
                <Save id={n} />
              </div>
            ))}
          </div>
        ) : (
          <div className="blank">
            <Star size={30} />
            <p>Star a trader in the pool to keep them here while you draft.</p>
          </div>
        )}
      </Tile>
      {dialog && (
        <Modal title={dialog + ' lineup'} close={() => open('')}>
          <span className="eyebrow">Pick Five</span>
          <h2>{dialog} lineup?</h2>
          <p>
            {dialog === 'Clear'
              ? 'Remove all picks and turn off alerts for this lineup. Your saved traders and order plans stay here.'
              : dialog === 'Unlock'
                ? 'This will discard your current commitment and let you edit these picks again.'
                : 'Save a private commitment for the upcoming week on this device. You can unlock it until Monday at 00:00 UTC. Keep exported entry files private.'}
          </p>
          {dialog === 'Lock' && (
            <Fields
              pairs={[
                ['Captain', pool[cap]?.name],
                ['Credits', cost(ids)],
                ['Roster score', fmt(total(ids, cap))],
              ]}
            />
          )}
          <button
            className="gold full"
            onClick={() => {
              if (dialog === 'Clear') fill('Clear');
              else
                update(
                  { entry: dialog === 'Lock' ? commit(ids, cap, s.name) : null },
                  dialog === 'Lock' ? 'Lineup locked on this device' : 'Lineup unlocked',
                );
              open('');
            }}
          >
            {dialog} lineup
          </button>
        </Modal>
      )}
    </>
  );
}
export function Scores() {
  const { s, inspect } = useDesk();
  const [selected, choose] = useState(s.cap >= 0 ? s.cap : byScore[0].id);
  const player = pool[selected],
    score = parts(player),
    active = useActive();
  const select = (n: number) => {
    choose(n);
    if (matchMedia('(max-width:750px)').matches)
      document.querySelector('.score-focus')?.scrollIntoView({ block: 'start' });
  };
  return (
    <>
      <Tile id="deck" kind="poolbox">
        <Listing scores selected={selected} onSelect={select} />
      </Tile>
      <Tile id="lens" kind="score-focus">
        <div className="line">
          <span className="eyebrow">
            Rank #{byScore.indexOf(player) + 1} · W{week().number}
          </span>
          <Save id={selected} />
        </div>
        <h3>{player.name}</h3>
        <button
          className="focusmedal"
          aria-label="View trader details"
          onClick={() => inspect(selected)}
        >
          <Medal size={188} id={selected} />
        </button>
        <span className="micro">
          {player.vet ? 'Veteran' : 'Trader'} · {player.cost} credits
        </span>
        <div className="big-number">
          {fmt(score.score)} <small>pts</small>
        </div>
        <button className="quiet" onClick={() => inspect(selected)}>
          Trader details <ArrowUpRight size={15} />
        </button>
      </Tile>
      <ProofPanel id={selected} run={active && !s.muted} />
      <Tile id="dose" kind="curve">
        <Chart ids={s.ids} cap={s.cap} />
      </Tile>
      <Tile id="run" kind="breakdown">
        <div className="line">
          <h3>Score breakdown</h3>
          <span className="micro">{player.name}</span>
        </div>
        <div className="return-bars">
          {player.daily.map((n, i) => (
            <div key={i}>
              <b className={n < 0 ? 'down' : 'up'}>{fmt(n, true)}%</b>
              <div>
                <i
                  style={{
                    height: Math.max(1, Math.abs(n) * 12) + 'px',
                    background: n < 0 ? '#db9579' : '#eac687',
                  }}
                />
              </div>
              <small>{weekdays[i]}</small>
            </div>
          ))}
        </div>
        <Fields
          pairs={[
            ['Return points', fmt(score.returns, true)],
            ['Consistency · ' + score.green + ' green days', fmt(score.bonus, true)],
            ['Drawdown · ' + fmt(player.drawdown) + '%', fmt(-score.loss)],
            ['Liquidations · ' + player.liqs, fmt(-score.liquidations)],
          ]}
        />
      </Tile>
      <Tile id="inc" kind="contributions">
        <div className="line">
          <h3>Your team</h3>
          <span className="micro">Points</span>
        </div>
        {s.ids.map((id) => (
          <button
            key={id}
            aria-pressed={selected === id}
            className="contribution"
            onClick={() => select(id)}
          >
            <Medal id={id} size={24} />
            <span>{pool[id].name}</span>
            {s.cap === id && <Crown size={13} />}
            <b>{fmt(points(id, s.cap))}</b>
          </button>
        ))}
        {!s.ids.length && <p className="hint">Draft a trader to see their contribution.</p>}
        <a className="quiet" href="#draft">
          {s.entry ? 'View lineup' : 'Edit lineup'} ↗
        </a>
      </Tile>
    </>
  );
}
