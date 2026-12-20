import { createElement as h } from 'react';
import { renderToStaticMarkup as render } from 'react-dom/server';
import { createServer } from 'vite';
import assert from 'node:assert/strict';
const server = await createServer({
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: 'custom',
  logLevel: 'error',
  optimizeDeps: { noDiscovery: true, include: [] },
  configFile: false,
  esbuild: { jsx: 'automatic' },
});
try {
  const l = await server.ssrLoadModule('/src/league.ts');
  const { snake, advance, seat, decodeCard } = await server.ssrLoadModule('/src/Rooms.tsx');
  const { reason } = await server.ssrLoadModule('/src/Picks.tsx');
  const { timing, CYCLE_T } = await server.ssrLoadModule('/src/vitrine/data.ts');
  const { PANELS } = await server.ssrLoadModule('/src/vitrine/layout.ts');
  assert.deepEqual(
    Object.values(PANELS).map(({ x, y, w, h }) => [x, y, w, h]),
    [
      [24, 76, 700, 470],
      [740, 76, 380, 470],
      [1136, 76, 280, 470],
      [24, 560, 520, 316],
      [560, 560, 560, 316],
      [1136, 560, 280, 316],
    ],
  );
  const { topics, formats } = await server.ssrLoadModule('/src/guide.ts');
  const answers = topics.flatMap((t) => t.items);
  assert.equal(answers.length, 21);
  assert.equal(formats.length, 3);
  assert.equal(new Set(answers.map(([q]) => q)).size, answers.length);
  assert.ok(answers.every(([q, a]) => q.endsWith('?') && a.length > 40));
  assert.doesNotMatch(JSON.stringify([topics, formats]), /Rostivo One|\b(?:demo|simulation)\b/i);
  const { SERVICE_CARDS } = await server.ssrLoadModule('/src/nocturne/data/services.ts');
  assert.deepEqual(
    SERVICE_CARDS.map((c) => c.title),
    ['Trader pool', 'Private draft', 'Weekly score', 'Score proofs', 'Tap-in'],
  );
  const score = (daily, drawdown = 0, liqs = 0) => l.parts({ daily, drawdown, liqs }).score;
  assert.equal(score([1.2, 0.8, -0.5, 2, 0.4, 0, 1.1]), 210);
  assert.equal(score([60, 0, 0, 0, 0, 0, 0]), 100);
  assert.equal(score([30, -25, 0, 0, 0, 0, 0], 25, 1), -450);
  assert.equal(score([1.2, 0.7905, -0.4901, 1.9607, 0.3864, 0, 1.0587], 0.4901), 209.06);
  assert.equal(score([-89.1666, 0, 0, 0, 0, 0, 0], 89.1666, 1), -500);
  assert.equal(score([5, 2.3809, 1.4563, -0.8612, 0.287, 0, 0]), 162.63);
  assert.equal(score([0, 0, 0, 0, 0, 0, 0]), 0);
  assert.equal(score([10, 10, 10, 10, 10, 10, 10]), 900);
  assert.equal(score([1, 1, 1, 1, 1, -3, 0]), 120);
  assert.equal(l.week(new Date('2027-01-01T03:00:00Z')).number, 53);
  assert.equal(l.week(new Date('2027-01-04T00:00:00Z')).number, 1);
  assert.equal(l.pool.length, 250);
  assert.equal(new Set(l.pool.map((t) => t.address)).size, 250);
  assert.equal(l.total(l.starter, 0), 1334);
  assert.equal(l.cost(l.starter), 98);
  assert.ok(l.pool.every((t) => t.cost >= 6 && t.cost <= 44));
  const negative = l.pool.find((t) => l.points(t.id) < 0).id;
  assert.ok(l.points(negative, negative) < l.points(negative));
  assert.equal(reason(l.initial, l.pool[0]), 'Picked');
  assert.equal(reason(l.initial, l.pool[15]), 'Full');
  assert.equal(reason({ ...l.initial, ids: [0, 1, 2, 3] }, l.pool[4]), '');
  assert.equal(
    reason(
      { ...l.initial, ids: [0, 1, 2, 3] },
      l.pool.find((t) => t.cost === 44),
    ),
    'Over cap',
  );
  for (let i = 0; i < 200; i++) {
    const ids = l.autoRoster(i % 2 ? [0, 1] : []);
    assert.equal(ids.length, 5);
    assert.equal(new Set(ids).size, 5);
    assert.ok(l.cost(ids) <= 100);
  }
  console.log('Scoring, weekly dates, price cap and 200 valid rosters passed.');
  for (let players = 4; players <= 12; players++) {
    for (let i = 0; i < 12; i++) {
      let room = snake('League', players, 'abc');
      for (let n = 0; n < 6; n++) {
        assert.equal(room.pick, seat(room.order.length, players));
        room = advance(room);
      }
      assert.equal(room.order.length, 6 * players);
      assert.equal(new Set(room.order).size, players * 6);
      for (let j = 0; j < players; j++)
        assert.equal(room.order.filter((_, k) => seat(k, players) === j).length, 6);
    }
  }
  assert.equal(l.sizing(500, 5, 3, 0.3, true).amount, 30);
  assert.equal(l.sizing(500, 5, 3, 0.3, true).floor, 13);
  assert.equal(l.sizing(50, 5, 3, 0.3, false).floor, 20);
  assert.equal(l.sizing(10000, 1, 10, 9, true).amount, 2500);
  assert.notEqual(
    l.commit(l.starter, 0, 'Olympus').commitment,
    l.commit(l.starter, 0, 'Olympus').commitment,
  );
  assert.deepEqual(decodeCard('#challenge/0-1-2-3-4/0'), { ids: [0, 1, 2, 3, 4], cap: 0 });
  for (const card of ['0-0-2-3-4/0', '0-1-2-3-4/9', '0-1-2-3-250/2', '1-2-3/1', '0-1-2-3-4/NaN'])
    assert.equal(decodeCard('#challenge/' + card), null);
  assert.equal(l.sizing(500, 3, 3, 0.72, true).amount, 120);
  assert.ok(l.compareTeams(l.rankTeam(l.starter, 0, 0), l.rankTeam(l.starter, 0, 1)) < 0);
  const newYear = l.draftWindow(new Date('2026-12-31T12:00:00Z'));
  assert.equal(newYear.number, 1);
  assert.equal(newYear.freeze, Date.parse('2026-12-31T00:00:00Z'));
  assert.equal(newYear.open, true);
  assert.equal(l.draftWindow(new Date(newYear.opens - 1)).open, false);
  assert.equal(newYear.start, Date.parse('2027-01-04T00:00:00Z'));
  const fromWeek = { ...l.initial, entry: { weekId: newYear.id, lockAt: newYear.start } };
  assert.equal(l.convertEntryWindow(fromWeek, new Date(newYear.start - 1)), fromWeek);
  assert.equal(l.convertEntryWindow(fromWeek, new Date(newYear.start)).entry, null);
  assert.equal(l.rankTeam([], undefined, 0).captain, 0);
  assert.equal(l.rankTeam([], -1, 0).score, 0);
  for (const [ids, cap] of [
    [[0, 1, 2, 3], 0],
    [[0, 1, 2, 3, 4], 5],
    [[0, 1, 1, 3, 4], 0],
    [[0, 1, 2, 3, 250], 0],
  ]) {
    assert.throws(() => l.commit(ids, cap, 'Olympus'));
  }
  assert.equal(l.parts({ daily: [1, 1, 1, 1, 1, -2.9999, 0], liqs: 0, drawdown: 0 }).bonus, 160);
  assert.equal(
    l.parts({
      daily: [1, 1, 1, 0, 0, 0, 0],
      active: [true, true, false, false, false, false, false],
      liqs: 0,
      drawdown: 0,
    }).bonus,
    0,
  );
  assert.equal(
    l.parts({
      daily: [0.1, 0.1, 0, 0, 0, 0, 0],
      active: [true, true, true, false, false, false, false],
      liqs: 0,
      drawdown: 0,
    }).bonus,
    40,
  );
  assert.equal(l.parts({ daily: [1, 1, 1, 1, 1, 1, 1], drawdown: 70, liqs: 8 }).score, -330);
  assert.equal(l.matchesReceipt({ ...l.receipt(1), score: 12.3 }), false);
  const root = l.receipt(0, 1234).root;
  for (let i = 0; i < 250; i++) {
    const r = l.receipt(i, 1234);
    assert.equal(r.recomputed, root);
    assert.ok(l.matchesReceipt(r));
    assert.equal(r.score, l.points(i));
  }
  let savedStore = '';
  globalThis.localStorage = { getItem: () => savedStore };
  const testStore = (data) => {
    savedStore = JSON.stringify({ ...l.initial, ...data });
    return l.read();
  };
  assert.equal(testStore({ room: { mode: 'Snake draft', order: [999] } }).room, null);
  assert.deepEqual(testStore({ alerts: [0, 0, 999], saved: [1, -1, 1] }).alerts, [0]);
  assert.deepEqual(testStore({ saved: [1, -1, 1] }).saved, [1]);
  assert.equal(testStore({ entry: { weekId: l.week().id } }).entry, null);
  const lockedEntry = l.commit(l.starter, 0, 'Olympus');
  assert.deepEqual(testStore({ entry: lockedEntry }).entry, lockedEntry);
  assert.equal(testStore({ ids: [], cap: -1 }).cap, -1);
  assert.equal(testStore({ ids: [1, 1, 1, 1, 1] }), l.initial);
  delete globalThis.localStorage;
  const { Draft, Scores } = await server.ssrLoadModule('/src/Picks.tsx');
  const { Rooms } = await server.ssrLoadModule('/src/Rooms.tsx');
  const { Tap } = await server.ssrLoadModule('/src/Tap.tsx');
  const { Context } = await server.ssrLoadModule('/src/desk.tsx');
  globalThis.location = { hash: '#draft', origin: 'http://localhost' };
  function panels(Component, state = {}, route = '#leagues') {
    const s = { ...l.initial, ...state };
    const html = render(h(Context.Provider, { value: { s } }, h(Component, { route })));
    assert.deepEqual(
      [...html.matchAll(/data-slot="(.*?)"/g)].map((m) => m[1]).sort(),
      Object.keys(PANELS).sort(),
    );
    assert.doesNotMatch(html, /NaN|undefined|Infinity|Rostivo One|<select\b|<video\b/i);
    if (
      Component === Rooms &&
      s.room?.mode === 'Snake draft' &&
      s.room.order.length === s.room.players * 6
    ) {
      assert.equal((html.match(/name="standings"/g) ?? []).length, s.room.players);
      assert.equal((html.match(/class="team-player"/g) ?? []).length, s.room.players * 6);
    }
    if (
      Component === Draft ||
      Component === Scores ||
      (Component === Rooms && !s.room && route === '#leagues')
    ) {
      assert.match(html, /role="combobox"/);
      assert.match(html, /aria-haspopup="listbox"/);
    }
  }
  const empty = { ids: [], cap: -1, alerts: [] };
  for (const page of [Draft, Scores, Tap, Rooms]) {
    panels(page);
    panels(page, empty);
  }
  panels(Draft, { entry: l.commit(l.starter, 0, 'Olympus') });
  let room = { ...snake('Room', 12, 'code'), order: [], pick: 0 };
  panels(Rooms, { room });
  for (let j = 0; j < 6; j++) {
    room = advance(room);
    panels(Rooms, { room });
  }
  const duel = { ...room, mode: 'Head-to-head', players: 2, order: [] };
  const finalTeam = l.rankTeam(l.starter, 0, 0);
  assert.equal(l.total(finalTeam.activePicks, finalTeam.activeCaptain), finalTeam.score);
  panels(Rooms, { room: duel });
  panels(Rooms, { room: duel, ...empty });
  panels(Rooms, { room: { ...duel, order: [...l.starter, ...l.starter] } });
  panels(Rooms, {}, '#challenge/0-1-2-3-4/0');
  console.log(
    'Six-panel rendering passed for 20 dashboard states, including empty lineups and full rooms.',
  );
  assert.ok(timing(CYCLE_T - 0.2).swap);
  assert.equal(timing(CYCLE_T).column, 0);
  console.log('108 snake rooms, sizing limits, 250 score paths and Vitrine cycle passed.');
} finally {
  await server.close();
}
