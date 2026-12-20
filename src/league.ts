import { keccak_256 } from '@noble/hashes/sha3.js';
import { bytesToHex, hexToBytes, concatBytes } from '@noble/hashes/utils.js';
import { rng } from './kit';
export type Trader = {
  id: number;
  name: string;
  address: string;
  cost: number;
  daily: number[];
  drawdown: number;
  liqs: number;
  vet: boolean;
  days: number;
  coin: string;
  weight: number;
};
export const names = [
  'Pegasus',
  'Athena',
  'Nemean',
  'Ares',
  'Triton',
  'Argo',
  'Orion',
  'Circe',
  'Helios',
  'Ajax',
  'Delphi',
  'Hermes',
  'Lyra',
  'Atlas',
  'Hera',
  'Castor',
  'Dorian',
  'Iris',
  'Zephyr',
  'Leander',
  'Corinth',
  'Ajaxia',
  'Andros',
  'Phoebe',
  'Hector',
];
const suffix = ['', ' East', ' North', ' West', ' Prime', ' Arc', ' Delta', ' Ridge', ' Core', ' Vale'];
const hash = (data: string) => keccak_256(new TextEncoder().encode(data));
const rand = rng(513);
export const pool: Trader[] = Array.from({ length: 250 }, (_, id) => {
  const name = names[id % 25] + suffix[Math.floor(id / 25)];
  const series = [
    [1.15, 2.74, -0.64, 3.42, 1.59, -0.18, 2.74],
    [2.12, -1.05, 2.95, 1.18, 2.34, 0.54, 0.37],
    [1.31, 2.1, 1.46, -0.27, 2.1, 1.12, -0.61],
    [-0.2, 1.84, 1.55, -0.8, 2.09, 1.74, 0.19],
    [2.33, -1.85, 1.38, 0.29, -0.43, 2.13, 1.25],
  ];
  const daily =
    series[id] ?? Array.from({ length: 7 }, () => Math.round((rand() * 5 - 2.45) * 100) / 100);
  const days = 90 + Math.floor(rand() * 815);
  return {
    id,
    name,
    address: '0x' + bytesToHex(hash('rostivo-one/' + name)).slice(-40),
    daily,
    cost: [26, 22, 19, 17, 14, 12][id] ?? 6 + Math.floor(rand() * 39),
    drawdown: id < 5 ? [2.47, 3.68, 2.63, 4.11, 4.85][id] : Math.round((2 + rand() * 10) * 100) / 100,
    liqs: id > 5 && rand() > 0.89 ? 1 : 0,
    vet: id < 3 || (days > 365 && id > 4 && rand() > 0.52),
    days: id < 3 ? days + 365 : days,
    coin: ['Bitcoin', 'Ether', 'Solana', 'Avalanche', 'Chainlink', 'Sui', 'Dogecoin'][id % 7],
    weight: [0.86, 0.72, 1.4, 0.59, 0.93, 1.08][id % 6],
  };
});
export const round = (n: number) => Math.round(n * 100) / 100;
export const fmt = (n: number, plus = false) =>
  (n > 0 && plus ? '+' : '') +
  (n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const sum = (arr: number[]) => round(arr.reduce((a, b) => a + b, 0));
export const short = (s: string) => s.slice(0, 6) + '…' + s.slice(-4);
export const label = (t: Trader) => short(t.address);
// Rostivo scoring §3.9. Sum the capped ppm values first, then truncate once to centi-points.
export function parts({
  daily,
  drawdown,
  liqs,
  active,
}: Pick<Trader, 'daily' | 'drawdown' | 'liqs'> & { active?: readonly boolean[] }) {
  const ppm = daily.map((x) => Math.round(x * 10000));
  const green = ppm.filter((x, i) => (active?.[i] ?? x !== 0) && x >= 1000).length;
  const days = ppm.filter((x, i) => active?.[i] ?? x !== 0).length;
  const bonus = days < 3 ? 0 : 20 * green + (green >= 5 && Math.min(...ppm) > -30000 ? 60 : 0);
  const returns =
    Math.trunc(ppm.reduce((n, x) => n + Math.max(-100000, Math.min(100000, x)), 0) / 10) / 100;
  const loss =
    Math.min(30000, Math.trunc((Math.max(0, Math.round(drawdown * 10000) - 50000) * 15) / 100)) / 100;
  const liquidations = Math.min(300, liqs * 150);
  const score = !days ? 0 : round(Math.min(900, Math.max(-500, returns - loss - liquidations + bonus)));
  return { returns, bonus, loss, liquidations, green, score };
}
export const points = (id: number, cap = -1) =>
  Math.trunc(Math.round(parts(pool[id]).score * 100) * (id === cap ? 1.5 : 1)) / 100;
export const cost = (ids: number[]) => sum(ids.map((i) => pool[i].cost));
export const total = (ids: number[], cap: number) => sum(ids.map((i) => points(i, cap)));
export function rankTeam(ids: number[], captain: number, entry: number) {
  const picks = ids.slice(0, 5);
  const inactive = picks.findIndex((id) => pool[id].daily.every((x) => x === 0) && pool[id].liqs === 0);
  if (inactive >= 0 && ids.length > 5) {
    if (picks[inactive] === captain) captain = ids[5];
    picks[inactive] = ids[5];
  }
  return {
    activePicks: picks,
    activeCaptain: captain,
    score: total(picks, captain),
    captain: picks.includes(captain) ? points(captain, captain) : 0,
    credits: cost(picks),
    entry,
  };
}
export function compareTeams(a: ReturnType<typeof rankTeam>, b: ReturnType<typeof rankTeam>) {
  return b.score - a.score || b.captain - a.captain || a.credits - b.credits || a.entry - b.entry;
}
export const starter = [0, 1, 2, 3, 4];
export const byScore = pool.slice().sort((a, b) => points(b.id) - points(a.id));
export const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export function week(date = new Date()) {
  const mon = new Date(date);
  mon.setUTCHours(0, 0, 0, 0);
  mon.setUTCDate(mon.getUTCDate() - ((mon.getUTCDay() + 6) % 7));
  const thu = new Date(+mon + 3 * 86400000);
  const number = Math.ceil((+thu - Date.UTC(thu.getUTCFullYear(), 0, 1) + 86400000) / 604800000);
  const end = new Date(+mon + 604800000);
  const fmt = (d: Date) =>
    d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  return {
    number,
    start: +mon,
    end: +end,
    range: fmt(mon) + ' – ' + fmt(new Date(+end - 86400000)),
    id: Math.floor(+mon / 1000),
  };
}
// The next league locks as the current scoring period ends. A local shortlist can be saved earlier.
export function draftWindow(date = new Date()) {
  const current = week(date),
    next = week(new Date(current.end));
  const freeze = next.start - 4 * 86400000,
    opens = freeze + 12 * 3600000;
  return { ...next, freeze, opens, open: +date >= opens && +date < next.start };
}
export function convertEntryWindow(s: Store, now = new Date()): Store {
  if (!s.entry || (s.entry.lockAt ?? s.entry.weekId * 1000) > +now) return s;
  return { ...s, entry: null };
}
const word = (n: number) => hexToBytes(BigInt.asUintN(256, BigInt(n)).toString(16).padStart(64, '0'));
const padded = (addr: string) => hexToBytes(addr.slice(2).padStart(64, '0'));
const pair = (a: Uint8Array, b: Uint8Array) =>
  keccak_256(bytesToHex(a) < bytesToHex(b) ? concatBytes(a, b) : concatBytes(b, a));
const hex = (a: Uint8Array) => '0x' + bytesToHex(a);
type ScoreRecord = {
  weekId: number;
  entity: string;
  score: number;
  flags: number;
  daily: number[];
  drawdown: number;
  liquidations: number;
};
function record(id: number, weekId: number): ScoreRecord {
  const t = pool[id];
  return {
    weekId,
    entity: t.address,
    score: points(id),
    daily: t.daily,
    drawdown: t.drawdown,
    liquidations: t.liqs,
    flags: 0,
  };
}
function scoreLeaf(row: ScoreRecord) {
  const detail = hash(JSON.stringify([row.daily, row.drawdown, row.liquidations]));
  return keccak_256(
    keccak_256(
      concatBytes(
        word(row.weekId),
        padded(row.entity),
        word(Math.round(row.score * 100)),
        word(row.flags),
        detail,
      ),
    ),
  );
}
// Cache only the active week's local tree. Each exported path remains independent.
let weeklyTree: { weekId: number; layers: Uint8Array[][] } | undefined;
function treeFor(weekId: number) {
  if (weeklyTree?.weekId === weekId) return weeklyTree.layers;
  let row: Uint8Array[] = pool.map((t) => scoreLeaf(record(t.id, weekId)));
  const layers = [row];
  while (row.length > 1) {
    const next: Uint8Array[] = [];
    for (let i = 0; i < row.length; i += 2) next.push(pair(row[i], row[i + 1] ?? row[i]));
    layers.push(next);
    row = next;
  }
  weeklyTree = { weekId, layers };
  return layers;
}
export function receipt(id: number, weekId = week().id) {
  const layers = treeFor(weekId),
    leaf = layers[0][id],
    proof: Uint8Array[] = [];
  let ix = id;
  for (const layer of layers.slice(0, -1)) {
    proof.push(layer[ix ^ 1] ?? layer[ix]);
    ix = Math.floor(ix / 2);
  }
  return {
    ...record(id, weekId),
    root: hex(layers[layers.length - 1][0]),
    leaf: hex(leaf),
    proof: proof.map(hex),
    recomputed: hex(proof.reduce((a, b) => pair(a, b), leaf)),
  };
}
export function matchesReceipt(r: ReturnType<typeof receipt>) {
  const leaf = scoreLeaf(r),
    layers = treeFor(r.weekId);
  return (
    hex(leaf) === r.leaf &&
    r.root === hex(layers[layers.length - 1][0]) &&
    r.proof.length === layers.length - 1 &&
    hex(r.proof.reduce<Uint8Array>((n, s) => pair(n, hexToBytes(s.slice(2))), leaf)) === r.root
  );
}
export function commit(ids: number[], cap: number, name: string) {
  if (
    ids.length !== 5 ||
    ids.some((i) => !Number.isInteger(i) || !pool[i]) ||
    new Set(ids).size !== 5 ||
    cost(ids) > 100 ||
    !ids.includes(cap) ||
    !name.trim()
  )
    throw new Error('Invalid Pick Five lineup');
  const weekId = draftWindow().id;
  const salt = crypto.getRandomValues(new Uint8Array(32));
  const league = hex(hash('league/' + weekId)).slice(0, 42),
    entrant = hex(hash(name)).slice(0, 42);
  const entry = keccak_256(
    concatBytes(
      padded(league),
      padded(entrant),
      ...ids.map((id) => padded(pool[id].address)),
      word(ids.indexOf(cap)),
      salt,
    ),
  );
  return {
    weekId,
    league,
    entrant,
    captainIndex: ids.indexOf(cap),
    lockAt: weekId * 1000,
    commitment: hex(entry),
    salt: hex(salt),
  };
}
export type Room = {
  mode: string;
  name: string;
  players: number;
  order: number[];
  pick: number;
  clock: number;
  code: string;
  captain?: number;
};
export type Store = {
  ids: number[];
  cap: number;
  name: string;
  budget: number;
  leverage: number;
  stop: boolean;
  alerts: number[];
  orders: {
    id: number;
    amount: number;
    coin: string;
    direction: string;
    when: number;
    leverage: number;
    stop: boolean;
    fee: number;
    closed?: boolean;
  }[];
  room: Room | null;
  entry: null | {
    weekId: number;
    league?: string;
    entrant?: string;
    captainIndex?: number;
    lockAt?: number;
    commitment: string;
    salt: string;
  };
  saved: number[];
  muted: boolean;
};
export const initial: Store = {
  ids: starter,
  cap: 0,
  name: 'Olympus',
  budget: 500,
  leverage: 3,
  stop: true,
  alerts: [0, 1, 2],
  orders: [],
  room: null,
  entry: null,
  saved: [],
  muted: false,
};
export const storeKey = 'rostivo.one.v1';
export function read(): Store {
  try {
    const s = JSON.parse(localStorage.getItem(storeKey) || 'null');
    if (
      !Array.isArray(s?.ids) ||
      s.ids.length > 5 ||
      new Set(s.ids).size !== s.ids.length ||
      s.ids.some((i: number) => !Number.isInteger(i) || !pool[i]) ||
      cost(s.ids) > 100 ||
      (s.ids.length && !s.ids.includes(s.cap))
    )
      return initial;
    const combined = { ...initial, ...s };
    combined.alerts = Array.isArray(s.alerts)
      ? [...new Set(s.alerts.filter((i: number) => s.ids.includes(i)))]
      : s.ids.filter((i: number) => pool[i].vet);
    if (!s.ids.length) combined.cap = -1;
    combined.saved = Array.isArray(s.saved)
      ? [...new Set(s.saved.filter((n: number) => Number.isInteger(n) && pool[n]))]
      : [];
    combined.orders = Array.isArray(s.orders)
      ? s.orders.filter(
          (v: Store['orders'][number]) =>
            v &&
            Number.isInteger(v.id) &&
            pool[v.id] &&
            v.amount > 0 &&
            Number.isFinite(v.amount) &&
            Number.isFinite(v.when),
        )
      : [];
    const room = combined.room;
    if (
      room &&
      (!Array.isArray(room.order) ||
        room.order.some((n: number) => !Number.isInteger(n) || !pool[n]) ||
        !Number.isInteger(room.players) ||
        !Number.isInteger(room.pick) ||
        !Number.isFinite(room.clock) ||
        (room.mode === 'Snake draft'
          ? room.players < 4 ||
            room.players > 12 ||
            room.pick < 0 ||
            room.pick >= room.players ||
            room.order.length > 6 * room.players ||
            room.order.length !== new Set(room.order).size
          : room.mode !== 'Head-to-head' || room.players !== 2 || ![0, 10].includes(room.order.length)))
    )
      combined.room = null;
    if (!Number.isFinite(combined.budget) || combined.budget < 1 || combined.budget > 10000)
      combined.budget = initial.budget;
    if (!Number.isInteger(combined.leverage) || combined.leverage < 1 || combined.leverage > 10)
      combined.leverage = initial.leverage;
    if (typeof combined.name !== 'string' || !combined.name.trim()) combined.name = initial.name;
    if (
      combined.entry &&
      (combined.ids.length !== 5 ||
        ![week().id, draftWindow().id].includes(combined.entry.weekId) ||
        !/^0x[0-9a-f]{64}$/i.test(combined.entry.commitment) ||
        !/^0x[0-9a-f]{64}$/i.test(combined.entry.salt))
    )
      combined.entry = null;
    // Keep the previous build's locally saved commitment available through the current week.
    if (combined.entry?.weekId === week().id && !combined.entry.lockAt)
      combined.entry.lockAt = week().end;
    return convertEntryWindow(combined);
  } catch {
    return initial;
  }
}
export function sizing(budget: number, count: number, cap: number, weight: number, stop: boolean) {
  const amount =
    Math.min(
      250000,
      Math.floor(
        (Math.round(budget * 100) * Math.round(Math.min(cap, weight) * 1000000)) /
          (Math.max(count, 1) * 1000000),
      ),
    ) / 100;
  const floor = stop ? Math.ceil((55 * cap) / (5 * cap - 2)) : 20;
  return { amount, floor, fee: round(amount * 0.0005) };
}
export function autoRoster(ids: number[]) {
  const result = [...ids];
  while (result.length < 5) {
    const available = pool.filter((t) => !result.includes(t.id));
    const min = available
      .slice()
      .sort((a, b) => a.cost - b.cost)
      .slice(0, 4 - result.length);
    const limit = 100 - cost(result) - cost(min.map((t) => t.id));
    const options = available.filter((t) => t.cost <= limit);
    if (!options.length) return [];
    result.push(options[Math.floor(Math.random() * options.length)].id);
  }
  return result;
}
