import { Tile } from './vitrine/Tile';
import { Weekly } from './vitrine/Screen';
import { useState, useEffect } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  Lock,
  Timer,
  Link2,
  Crown,
  Trophy,
  Hourglass,
} from 'lucide-react';
import { Room, pool, byScore, fmt, cost, points, autoRoster, rankTeam, compareTeams } from './league';
import { Person, Fields, useTime, useDesk } from './desk';
import { Listing } from './Picks';
import { Medal, Modal, Select, Seg, url, Chart } from './ui';
const names = [
  'Argos',
  'Troy',
  'Ithaca',
  'Delos',
  'Sparta',
  'Rhodes',
  'Thrace',
  'Corfu',
  'Knossos',
  'Thebes',
  'Mykonos',
  'Ephesus',
];
export const seat = (i: number, p: number) => (Math.floor(i / p) % 2 ? p - 1 - (i % p) : i % p);
const members = (r: Room, i: number) => r.order.filter((_, j) => seat(j, r.players) === i);
export function advance(r: Room, id?: number, then = Date.now()): Room {
  const order = r.order.slice(),
    p = r.players;
  if (id === undefined) id = byScore.find((t) => !order.includes(t.id))!.id;
  if (order.includes(id) || order.length >= 6 * p) return r;
  order.push(id);
  while (order.length < 6 * p && seat(order.length, p) !== r.pick) {
    const choices = byScore.filter((t) => !order.includes(t.id)).slice(0, 9);
    order.push(choices[Math.floor(Math.random() * choices.length)].id);
  }
  return { ...r, order, clock: then + 60000 };
}
export function snake(name: string, players: number, code: string) {
  const pick = Math.floor(Math.random() * players);
  const room: Room = {
    name,
    players,
    pick,
    order: [],
    clock: Date.now() + 60000,
    mode: 'Snake draft',
    code,
  };
  if (pick > 0) return advance(room, byScore[Math.floor(Math.random() * 7)].id);
  return room;
}
export function useAutoPick(room: Room | null, save: (r: Room) => void) {
  useEffect(() => {
    if (!room || room.mode !== 'Snake draft' || room.order.length >= room.players * 6) return;
    function handle() {
      let r = room!;
      const now = Date.now();
      while (now >= r.clock && r.order.length < r.players * 6) r = advance(r, undefined, r.clock);
      if (r !== room) save(r);
    }
    const t = setInterval(handle, 500);
    handle();
    return () => clearInterval(t);
  }, [room, save]);
}
function Snake({ r, end }: { r: Room; end: () => void }) {
  const { s, update } = useDesk(),
    now = useTime();
  const team = members(r, r.pick),
    done = team.length === 6,
    cap = team.includes(r.captain ?? -1) ? r.captain! : team[0];
  const standings = Array.from({ length: r.players }, (_, i) => {
    const picks = members(r, i);
    return {
      name: i === r.pick ? s.name : names[i],
      picks,
      id: i,
      ...rankTeam(picks, i === r.pick ? cap : picks[0], i),
    };
  }).sort(compareTeams);
  const roster = standings.find((p) => p.id === r.pick)!;
  const remaining = Math.max(0, Math.ceil((r.clock - now) / 1000));
  const choose = (id: number) => {
    if (Date.now() < r.clock) update({ room: advance(r, id) }, pool[id].name + ' selected');
  };
  return (
    <>
      <Tile id="deck" kind={done ? 'league-table' : 'poolbox'}>
        {done ? (
          <>
            <div className="line">
              <h3>League standings</h3>
              <Trophy size={20} />
            </div>
            <div className="scrollbox standings">
              {standings.map((p, i) => (
                <details
                  key={p.id}
                  name="standings"
                  className="standing"
                  data-self={p.id === r.pick}
                  onToggle={(event) => {
                    const row = event.currentTarget,
                      list = row.parentElement;
                    if (!row.open || !list) return;
                    const top = row.getBoundingClientRect().top - list.getBoundingClientRect().top;
                    if (top < 0 || top + row.offsetHeight > list.clientHeight) {
                      list.scrollTo({
                        top: list.scrollTop + top - 2,
                        behavior:
                          s.muted || window.matchMedia('(prefers-reduced-motion: reduce)').matches
                            ? 'instant'
                            : 'smooth',
                      });
                    }
                  }}
                >
                  <summary>
                    <span className="place">{String(i + 1).padStart(2, '0')}</span>
                    <Medal id={p.activeCaptain} size={32} />
                    <span className="manager-name">{p.name}</span>
                    {p.id === r.pick && <span className="own">You</span>}
                    <span className="team-total">
                      {fmt(p.score)} <small>pts</small>
                    </span>
                    <span className="reveal-team">
                      <ChevronDown size={17} aria-hidden />
                    </span>
                  </summary>
                  <div className="team-lineup">
                    {p.picks.map((id, j) => {
                      const active = p.activePicks.includes(id),
                        isCaptain = p.activeCaptain === id;
                      const label = !active
                        ? j === 5
                          ? 'Reserve'
                          : 'Inactive'
                        : isCaptain
                          ? 'Captain · 1.5×'
                          : j === 5
                            ? 'Substitute'
                            : 'Starter';
                      return (
                        <div className="team-player" key={id}>
                          <Person id={id} size={30} />
                          <span className="earned" data-captain={isCaptain}>
                            {active ? fmt(points(id, p.activeCaptain)) : '–'}
                            <small>{label}</small>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </details>
              ))}
            </div>
          </>
        ) : (
          <Listing available={byScore.filter((t) => !r.order.includes(t.id))} choose={choose} />
        )}
      </Tile>
      <Tile id="lens" kind="snake-list">
        <div className="line">
          <h3>My picks</h3>
          <span className="micro">
            Seat {r.pick + 1} / {r.players}
          </span>
        </div>
        {Array.from({ length: 6 }, (_, i) => {
          const id = team[i];
          return (
            <div className="drow" key={i}>
              {id === undefined ? (
                <span className="micro">{i === 5 ? 'Reserve' : 'Starter ' + (i + 1)}</span>
              ) : (
                <>
                  <Person id={id} size={31} />
                  {i === 5 ? (
                    <span className="micro">Reserve</span>
                  ) : (
                    <button
                      className={'crown ' + (cap === id ? 'on' : '')}
                      aria-label={'Captain ' + pool[id].name}
                      aria-pressed={cap === id}
                      onClick={() => update({ room: { ...r, captain: id } })}
                    >
                      <Crown size={17} />
                    </button>
                  )}
                </>
              )}
            </div>
          );
        })}
        <p className="hint">
          Choose a captain with the crown. The reserve replaces the first inactive starter.
        </p>
      </Tile>
      <Tile id="mol" kind="league-status">
        <span className="eyebrow">Snake draft</span>
        <h3>{r.name}</h3>
        <div className="roundel">
          {done ? <Trophy size={36} /> : <Timer size={36} />}
          <b>{done ? 'Complete' : remaining + 's'}</b>
        </div>
        <div className="line">
          <span>{done ? 'All rounds played' : 'Your pick'}</span>
          <span className="micro">{Math.min(6, team.length + 1)} / 6</span>
        </div>
        <p className="hint">
          {done
            ? 'Open a team in the standings to see its lineup.'
            : 'When time runs out, you get the highest-ranked available trader.'}
        </p>
        <button className="ghost full" onClick={end}>
          End room
        </button>
      </Tile>
      <Tile id="dose" kind="curve">
        <Chart ids={roster.activePicks} cap={roster.activeCaptain} />
      </Tile>
      <Tile id="run" kind="draft-log">
        <div className="line">
          <h3>Draft log</h3>
          <span className="micro">
            {r.order.length} / {6 * r.players} picks
          </span>
        </div>
        <div className="scrollbox">
          {!r.order.length && <p className="hint">Your first selection starts the log.</p>}
          {r.order
            .map((id, i) => (
              <div key={id} className="log-entry">
                <span>
                  {i + 1} · {seat(i, r.players) === r.pick ? s.name : names[seat(i, r.players)]}
                </span>
                <Person id={id} size={25} />
                <b>{fmt(points(id))}</b>
              </div>
            ))
            .reverse()}
        </div>
      </Tile>
      <Tile id="inc" kind="order-log">
        <h3>{done ? 'Final ranks' : 'Pick order'}</h3>
        <div className="scrollbox">
          {(done
            ? standings
            : Array.from({ length: r.players }, (_, j) => {
                const i = seat(Math.floor(r.order.length / r.players) * r.players + j, r.players);
                return { id: i, name: r.pick === i ? s.name : names[i], score: members(r, i).length };
              })
          ).map((p, i) => (
            <div className="contribution" key={p.id} aria-current={p.id === r.pick ? 'true' : undefined}>
              <span>
                {i + 1}. {p.name}
              </span>
              <b>{done ? fmt(p.score) : p.score + ' / 6'}</b>
            </div>
          ))}
        </div>
      </Tile>
    </>
  );
}
export function decodeCard(route: string) {
  const parts = route.split('/');
  if (
    parts.length !== 3 ||
    parts[0] !== '#challenge' ||
    !/^\d{1,3}(?:-\d{1,3}){4}$/.test(parts[1]) ||
    !/^\d{1,3}$/.test(parts[2])
  )
    return null;
  const ids = parts[1].split('-').map(Number),
    cap = Number(parts[2]);
  if (!ids.includes(cap) || new Set(ids).size !== 5 || !ids.every((id) => pool[id]) || cost(ids) > 100)
    return null;
  return { ids, cap };
}
function ChallengeLink({ team, cap }: { team: number[]; cap: number }) {
  const [open, show] = useState(false),
    [label, change] = useState('Copy link');
  const value = location.origin + '/dashboard#challenge/' + team.join('-') + '/' + cap;
  return (
    <>
      <button className="ghost" onClick={() => show(true)}>
        <Link2 size={17} />
        Share a challenge
      </button>
      {open && (
        <Modal title="Challenge link" close={() => show(false)}>
          <span className="eyebrow">Head-to-head</span>
          <h2>Invite a rival</h2>
          <p>
            This link includes your five picks and captain. Anyone with it can compare a lineup on their
            device. No team name, salt or order details are shared.
          </p>
          <input
            aria-label="Challenge link"
            readOnly
            value={value}
            onFocus={(e) => e.currentTarget.select()}
          />
          <button
            className="gold full"
            style={{ marginTop: 18 }}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(value);
                change('Link copied');
              } catch {
                change('Select the link above to copy');
              }
            }}
          >
            {label}
          </button>
        </Modal>
      )}
    </>
  );
}
function TieBreak({ a, b }: { a: ReturnType<typeof rankTeam>; b: ReturnType<typeof rankTeam> }) {
  if (a.score !== b.score) return null;
  const reason =
    a.captain !== b.captain
      ? 'higher captain score'
      : a.credits !== b.credits
        ? 'lower lineup cost'
        : 'earlier entry';
  return <p className="hint">Scores are tied. The tiebreak goes to the {reason}.</p>;
}
function Match({
  r,
  invite,
  route,
  end,
}: {
  r?: Room;
  invite?: { ids: number[]; cap: number };
  route: string;
  end: () => void;
}) {
  const { s, update } = useDesk(),
    [show, reveal] = useState(false);
  const locked = r?.order.length === 10,
    team = locked ? r!.order.slice(0, 5) : s.ids,
    cap = locked ? r!.pick : s.cap;
  const seen = locked || !!(invite && show && team.length === 5),
    other = seen ? (invite?.ids ?? r!.order.slice(5)) : [],
    rival = invite ? 'Rival' : 'Argos',
    otherCap = invite?.cap ?? other[0];
  const a = rankTeam(team, cap, invite ? 1 : 0),
    b = rankTeam(other, otherCap, invite ? 0 : 1);
  const ahead = seen && compareTeams(a, b) < 0;
  const edit = invite ? url('draft/' + route.slice(1)) : url('draft');
  function perform() {
    if (invite) {
      reveal(true);
      return;
    }
    if (r && team.length === 5)
      update({ room: { ...r, order: [...team, ...autoRoster([])], pick: cap } }, 'Both lineups locked');
  }
  return (
    <>
      <Tile id="deck" kind="match">
        <span className="eyebrow">Head-to-head · {invite ? 'Shared challenge' : r?.name}</span>
        <h3>{seen ? (ahead ? s.name : rival) + ' leads' : 'Compare lineups'}</h3>
        <div className="side-by-side">
          {[team, other].map((list, i) => (
            <div key={i}>
              <div className="line">
                <b>{i ? rival : s.name}</b>
                <span className="micro">{i && !seen ? 'Hidden' : cost(list) + ' / 100 cr'}</span>
              </div>
              {i && !seen ? (
                <div className="blank">
                  <Lock size={26} />
                  Reveal after selecting five.
                </div>
              ) : (
                list.map((id) => (
                  <div className="drow" key={id}>
                    <Person id={id} size={28} />
                    {id === (i ? otherCap : cap) && <Crown size={15} />}
                    <span className="decimal">{fmt(points(id, i ? otherCap : cap))}</span>
                  </div>
                ))
              )}
            </div>
          ))}
        </div>
        {seen ? (
          <TieBreak a={a} b={b} />
        ) : (
          <p className="hint">Each team gets 100 credits. Both scores use the same local data.</p>
        )}
      </Tile>
      <Tile id="lens" kind="duel-score">
        <span className="eyebrow">Match score</span>
        <h3>{seen ? 'Points difference' : 'Your five'}</h3>
        <div className="match-medals">
          {pool[cap] && <Medal id={cap} size={108} />}
          {seen ? (
            <Medal id={otherCap} size={108} />
          ) : (
            <span>
              <Lock size={23} />
            </span>
          )}
        </div>
        <div className="big-number">
          {seen ? fmt(a.score - b.score, true) : fmt(a.score)} <small>pts</small>
        </div>
        <Fields
          pairs={[
            [s.name, fmt(a.score)],
            [rival, seen ? fmt(b.score) : 'Hidden'],
          ]}
        />
      </Tile>
      <Tile id="mol" kind="league-status">
        <span className="eyebrow">{invite ? 'Invite' : 'Private room'}</span>
        <h3>{seen ? 'Match result' : 'Matchup'}</h3>
        <div className="roundel">
          <Trophy size={32} />
          <b>{seen ? 'Final' : team.length + ' / 5'}</b>
        </div>
        {seen ? (
          <ChallengeLink team={team} cap={cap} />
        ) : (
          <>
            <button className="gold full" onClick={perform} disabled={team.length !== 5}>
              {invite ? 'Reveal rival' : 'Lock and reveal'}
            </button>
            <a className="quiet" href={edit}>
              Edit your five ↗
            </a>
          </>
        )}
        {invite ? (
          <a href="#leagues" className="quiet">
            Back to leagues ↗
          </a>
        ) : (
          <button className="quiet" onClick={end}>
            End room
          </button>
        )}
      </Tile>
      <Tile id="dose" kind="curve">
        <Chart ids={team} cap={cap} />
      </Tile>
      <Tile id="run" kind="timetable">
        <Weekly running={!s.muted} />
      </Tile>
      <Tile id="inc" kind="order-log">
        <h3>Captains</h3>
        <div className="match-captains">
          {[cap, seen ? otherCap : -1].map((id, i) => (
            <div key={i}>
              {pool[id] ? (
                <>
                  <Person id={id} size={33} />
                  <span className="micro">{fmt(points(id, id))} pts · 1.5×</span>
                </>
              ) : (
                <p className="hint">{i ? 'Rival hidden' : 'Pick a captain'}</p>
              )}
            </div>
          ))}
        </div>
      </Tile>
    </>
  );
}
export function Rooms({ route }: { route: string }) {
  const { s, update } = useDesk(),
    r = s.room;
  const [mode, change] = useState(route === '#leagues/head-to-head' ? 'Head-to-head' : 'Snake draft'),
    [name, rename] = useState('Delphi League'),
    [players, set] = useState('6'),
    [leave, ask] = useState(false);
  const invite = decodeCard(route),
    invalid = route.startsWith('#challenge/') && !invite;
  if (invite) return <Match invite={invite} route={route} end={() => {}} />;
  const isSnake = mode === 'Snake draft',
    size = isSnake ? +players : 2;
  function create() {
    const code = crypto
      .getRandomValues(new Uint32Array(1))[0]
      .toString(36)
      .toUpperCase()
      .padStart(6, '0');
    update(
      {
        room: isSnake
          ? snake(name.trim(), size, code)
          : { mode, name: name.trim(), players: 2, order: [], pick: 0, clock: 0, code },
      },
      'Room created',
    );
  }
  return (
    <>
      {r ? (
        r.mode === 'Snake draft' ? (
          <Snake r={r} end={() => ask(true)} />
        ) : (
          <Match r={r} route={route} end={() => ask(true)} />
        )
      ) : (
        <>
          <Tile id="deck" kind="formats">
            <div className="line">
              <h3>Private leagues</h3>
              <span className="micro">Choose format</span>
            </div>
            {['Snake draft', 'Head-to-head'].map((m, i) => (
              <button key={m} className="format" aria-pressed={mode === m} onClick={() => change(m)}>
                <Medal id={i + 3} size={72} />
                <span>
                  <b>{m}</b>
                  <span>
                    {i
                      ? 'Compare your five with one rival. Each manager has 100 credits and one captain.'
                      : 'Draft five starters and one reserve over six rounds. Each trader can join only one team.'}
                  </span>
                </span>
                <ChevronRight size={18} />
              </button>
            ))}
            <a className="quiet" href={url('draft')}>
              Go to Pick Five <ArrowUpRight size={15} />
            </a>
          </Tile>
          <Tile id="lens" kind="create-league">
            <form
              className="formarea"
              onSubmit={(e) => {
                e.preventDefault();
                if (name.trim()) create();
              }}
            >
              <h3>Create a league</h3>
              <Seg items={['Snake draft', 'Head-to-head']} value={mode} set={change} />
              <label>
                League name
                <input required maxLength={28} value={name} onChange={(e) => rename(e.target.value)} />
              </label>
              {isSnake ? (
                <div>
                  Managers
                  <Select
                    label="Managers"
                    value={players}
                    onChange={set}
                    options={Array.from({ length: 9 }, (_, i) => String(i + 4))}
                  />
                </div>
              ) : (
                <div className="line">
                  <span>Rival</span>
                  <span>Argos</span>
                </div>
              )}
              <p className="hint">
                This room runs on your device.{' '}
                {isSnake
                  ? 'Local opponents fill the other seats. Your first turn starts when you create the room.'
                  : 'Lock your lineup to reveal your local rival. You can also share a challenge link.'}
              </p>
              <button className="gold full" disabled={!name.trim()}>
                Create room <ChevronRight size={17} />
              </button>
            </form>
          </Tile>
          <Tile id="mol" kind="league-status">
            <span className="eyebrow">Room settings</span>
            <h3>{mode}</h3>
            <div className="roundel">
              {isSnake ? <Hourglass size={32} /> : <Trophy size={32} />}
              <b>{isSnake ? '60s' : '1 vs 1'}</b>
            </div>
            <Fields
              pairs={[
                ['Managers', size],
                ['Starters', 5],
                ['Reserve', isSnake ? '1' : 'None'],
                ['Credits', isSnake ? 'No cap' : 100],
                ['Captain', '1.5×'],
              ]}
            />
          </Tile>
          <Tile id="dose" kind="room-seats">
            <div className="line">
              <h3>{isSnake ? 'Draft order' : 'Matchup'}</h3>
              <span className="micro">{size} seats</span>
            </div>
            <div
              className="seats"
              style={{ gridTemplateColumns: 'repeat(' + Math.min(size, 6) + ',1fr)' }}
            >
              {Array.from({ length: size }, (_, i) => (
                <div key={i}>
                  <Medal id={i} size={40} />
                  <small>{isSnake ? 'Seat ' + (i + 1) : i ? 'Argos' : s.name}</small>
                </div>
              ))}
            </div>
            <p className="hint">
              {isSnake
                ? 'Seats are assigned at random. Pick order reverses each round.'
                : 'Both teams use the same trader pool. The higher weekly score wins.'}
            </p>
          </Tile>
          <Tile id="run" kind="timetable">
            <Weekly upcoming running={!s.muted} />
          </Tile>
          <Tile id="inc" kind="order-log">
            <h3>{isSnake ? 'Draft rules' : 'Tiebreaks'}</h3>
            <ol className="sequence">
              {(isSnake
                ? [
                    'No duplicate traders.',
                    'When time expires, the highest-ranked available trader joins you.',
                    'The reserve covers the first inactive starter.',
                  ]
                : ['Higher captain score.', 'Lower lineup cost.', 'Earlier entry.']
              ).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ol>
          </Tile>
        </>
      )}
      {leave && (
        <Modal title="End room" close={() => ask(false)}>
          <h2>End this room?</h2>
          <p>Its picks and standings will be cleared. Your Pick Five lineup stays intact.</p>
          <button
            className="gold full"
            onClick={() => {
              update({ room: null }, 'Room ended');
              ask(false);
            }}
          >
            End room
          </button>
        </Modal>
      )}
      {invalid && (
        <Modal title="Invalid challenge" close={() => (location.hash = 'leagues')}>
          <h2>Invalid challenge</h2>
          <p>The link needs five different traders within budget and a captain from those five.</p>
          <a className="gold full" href="#leagues">
            Back to leagues
          </a>
        </Modal>
      )}
    </>
  );
}
