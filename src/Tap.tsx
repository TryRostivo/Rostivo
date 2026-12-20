import { Tile } from './vitrine/Tile';
import { useState, useEffect } from 'react';
import { Bell, BellOff, ArrowRight } from 'lucide-react';
import { useTime, Person, Fields, useDesk, toggle } from './desk';
import { sizing, fmt, pool, sum } from './league';
import { AlertNote, url, Modal, Seg, download } from './ui';
const money = (v: number) => '$' + fmt(v);
export function Tap() {
  const { s, update } = useDesk(),
    time = useTime();
  const [budget, amount] = useState(String(s.budget)),
    [lev, leverage] = useState(s.leverage),
    [stop, protect] = useState(s.stop);
  const [alert, review] = useState(-1),
    [warn, warning] = useState(-1),
    [tab, change] = useState('Moves');
  const [opened, stamp] = useState(() => {
    try {
      const first = Number(sessionStorage.getItem('rostivo.tap-window'));
      if (first > 0 && first <= Date.now()) return first;
    } catch {
      /* Storage optional. */
    }
    return Date.now();
  });
  useEffect(() => {
    try {
      sessionStorage.setItem('rostivo.tap-window', String(opened));
    } catch {
      /* Keep the current tab functional. */
    }
  }, [opened]);
  const active = s.orders.filter((o) => !o.closed),
    used = sum(active.map((o) => o.amount));
  const changed = +budget !== s.budget || lev !== s.leverage || stop !== s.stop;
  const tooLow = +budget * lev < used;
  const expires = Math.max(0, Math.ceil((opened + 600000 - time) / 1000));
  function quote(id: number) {
    const t = pool[id],
      size = sizing(s.budget, s.alerts.length, s.leverage, t.weight, s.stop);
    const reason = !expires
      ? 'Expired'
      : changed
        ? 'Save limits first'
        : active.some((o) => o.coin === t.coin)
          ? 'Plan active'
          : size.amount < size.floor
            ? 'Below $' + size.floor
            : sum([used, size.amount]) > s.budget * s.leverage
              ? 'Over cap'
              : '';
    return { ...size, t, reason, direction: t.daily[6] >= 0 ? 'Long' : 'Short' };
  }
  const q = alert >= 0 ? quote(alert) : null;
  const onoff = (id: number) => {
    update(
      { alerts: toggle(s.alerts, id) },
      s.alerts.includes(id) ? 'Alerts disabled' : 'Alerts enabled',
    );
    warning(-1);
  };
  const save = () => {
    if (!q || q.reason || !s.alerts.includes(alert) || Date.now() >= opened + 600000) return;
    update(
      {
        orders: [
          {
            id: alert,
            amount: q.amount,
            coin: q.t.coin,
            direction: q.direction,
            when: Date.now(),
            leverage: s.leverage,
            stop: s.stop,
            fee: q.fee,
          },
          ...s.orders,
        ],
      },
      'Plan saved on this device',
    );
    review(-1);
    change('Plans');
  };
  return (
    <>
      <Tile id="deck" kind="tapfeed">
        <div className="line">
          <h3>Tap-in feed</h3>
          <Seg items={['Moves', 'Plans']} value={tab} set={change} />
        </div>
        <p className="hint">Local moves and plans only. No orders go to an exchange.</p>
        {tab === 'Moves' ? (
          <>
            <div className="line toolsrow">
              <span className="micro">Opening window</span>
              {expires ? (
                <span className="micro">
                  {Math.floor(expires / 60)}:{String(expires % 60).padStart(2, '0')}
                </span>
              ) : (
                <button className="quiet" onClick={() => stamp(Date.now())}>
                  Refresh moves
                </button>
              )}
            </div>
            <div className="scrollbox">
              {s.alerts.length ? (
                s.alerts.map((id) => {
                  const q = quote(id);
                  return (
                    <div className="moveitem" key={id}>
                      <div className="line">
                        <Person id={id} />
                        <span className="decimal">{money(q.amount)}</span>
                      </div>
                      <div className="line">
                        <span className="hint">
                          {q.t.coin} ·{' '}
                          <span className={q.direction === 'Long' ? 'up' : 'down'}>{q.direction}</span>
                        </span>
                        <button className="mini" disabled={!!q.reason} onClick={() => review(id)}>
                          {q.reason || 'Review plan'}
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="empty">Enable trader alerts to see moves.</div>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="line toolsrow">
              <span className="micro">Planned exposure</span>
              <span>{money(used)}</span>
            </div>
            {!s.orders.length ? (
              <div className="empty">No saved plans yet.</div>
            ) : (
              <>
                <div className="scrollbox">
                  {s.orders.map((o, i) => (
                    <div key={o.when} className="moveitem">
                      <div className="line">
                        <Person id={o.id} />
                        <span className="decimal">{money(o.amount)}</span>
                      </div>
                      <div className="line">
                        <span className="hint">
                          {o.coin} · {o.direction} · {o.leverage}×
                        </span>
                        {o.closed ? (
                          <span className="micro">Closed</span>
                        ) : (
                          <button
                            className="mini"
                            onClick={() =>
                              update(
                                {
                                  orders: s.orders.map((row, n) =>
                                    i === n ? { ...row, closed: true } : row,
                                  ),
                                },
                                'Plan closed',
                              )
                            }
                          >
                            Close plan
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                <button className="download" onClick={() => download('Rostivo-Plans.json', s.orders)}>
                  Export all plans ↓
                </button>
              </>
            )}
          </>
        )}
      </Tile>
      <Tile id="lens" kind="sizing">
        <form
          className="formarea"
          onSubmit={(e) => {
            e.preventDefault();
            if (!tooLow) update({ budget: +budget, leverage: lev, stop }, 'Sizing limits saved');
          }}
        >
          <h3>Order sizing</h3>
          <label>
            Budget in USD
            <input
              type="number"
              min={1}
              max={10000}
              required
              inputMode="decimal"
              step=".01"
              value={budget}
              onChange={(e) => amount(e.target.value)}
            />
          </label>
          <label>
            <span className="line">
              Leverage cap <b>{lev}×</b>
            </span>
            <input
              aria-label="Leverage cap"
              type="range"
              value={lev}
              min="1"
              max="10"
              step="1"
              onChange={(e) => leverage(+e.target.value)}
            />
          </label>
          <label className="line">
            Stop-loss
            <input type="checkbox" checked={stop} onChange={(e) => protect(e.target.checked)} />
          </label>
          <div className="line micro">
            Per trader <span>{s.alerts.length ? money(+budget / s.alerts.length) : '—'}</span>
          </div>
          <button className="gold full" disabled={!changed || tooLow}>
            {tooLow ? 'Below active exposure' : 'Save limits'}
          </button>
        </form>
      </Tile>
      <Tile id="mol" kind="exposure">
        <span className="eyebrow">Active plans</span>
        <h3>Exposure</h3>
        <div
          className="gauge"
          style={{
            background:
              'conic-gradient(var(--gold) ' +
              Math.min(100, (used / (s.budget * s.leverage)) * 100) +
              '%,#86bfb323 0)',
          }}
        >
          <div>
            <span>{fmt((used / (s.budget * s.leverage)) * 100)}%</span>
            <small>of limit</small>
          </div>
        </div>
        <Fields
          pairs={[
            ['Planned', money(used)],
            ['Maximum', money(s.budget * s.leverage)],
            ['Budget', money(s.budget)],
            ['Open plans', active.length],
          ]}
        />
        <button
          className="quiet"
          onClick={() => {
            change('Plans');
            document.querySelector('.tapfeed')?.scrollIntoView({ block: 'nearest' });
          }}
        >
          View plans ↗
        </button>
      </Tile>
      <Tile id="dose" kind="alertlist">
        <div className="line">
          <h3>Trader alerts</h3>
          <a className="quiet" href={url('draft')}>
            Edit lineup <ArrowRight size={15} />
          </a>
        </div>

        <p className="hint">Only Veterans start with alerts on.</p>
        {s.ids.length ? (
          s.ids.map((id) => (
            <div className="drow" key={id}>
              <Person id={id} size={33} />
              <button
                className="mini"
                aria-label={'Alerts for ' + pool[id].name}
                aria-pressed={s.alerts.includes(id)}
                onClick={() => {
                  if (!s.alerts.includes(id) && !pool[id].vet) warning(id);
                  else onoff(id);
                }}
              >
                {s.alerts.includes(id) ? (
                  <>
                    <Bell size={14} />
                    On
                  </>
                ) : (
                  <>
                    <BellOff size={14} />
                    Off
                  </>
                )}
              </button>
            </div>
          ))
        ) : (
          <a className="quiet" href={url('draft')}>
            Draft a trader →
          </a>
        )}
      </Tile>
      <Tile id="run" kind="limits">
        <h3>Order limits</h3>
        <Fields
          pairs={[
            ['Maximum per plan', money(2500)],
            ['Opening minimum', money(sizing(s.budget, 1, s.leverage, 1, s.stop).floor)],
            ['Estimated builder fee', '0.05%'],
            ['Default stop distance', s.stop ? fmt(40 / s.leverage) + '%' : 'Off'],
          ]}
        />
        <p className="hint">
          The budget is split across enabled traders. Small plans are rejected. Stops can fill beyond
          their trigger.
        </p>
      </Tile>
      <Tile id="inc" kind="risk-panel">
        <span className="eyebrow">Trading risk</span>
        <AlertNote />
      </Tile>
      {warn >= 0 && (
        <Modal title="Enable alerts" close={() => warning(-1)}>
          <h2>Follow {pool[warn].name}?</h2>
          <p>
            This trader doesn’t meet the Veteran criteria for history, drawdown and six-month results.
          </p>
          <AlertNote />
          <button className="gold full" onClick={() => onoff(warn)}>
            Enable alerts
          </button>
        </Modal>
      )}
      {q && (
        <Modal title="Review plan" close={() => review(-1)}>
          <div className="eyebrow">{q.t.name} · Tap-in</div>
          <h2>
            {q.direction} {q.t.coin}
          </h2>
          <Fields
            pairs={[
              ['Order value', money(q.amount)],
              ['Opening minimum', money(q.floor)],
              ['Estimated builder fee', money(q.fee)],
              ['Leverage cap', s.leverage + '×'],
              ['Stop distance', s.stop ? fmt(40 / s.leverage) + '%' : 'Off'],
              ['Time left', expires + 's'],
            ]}
          />
          <AlertNote />
          <button className="gold full" disabled={!!q.reason} onClick={save}>
            {q.reason || 'Save order plan'}
          </button>
        </Modal>
      )}
    </>
  );
}
