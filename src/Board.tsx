import { useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { Check } from 'lucide-react';
import { read, storeKey, Store, Room, pool, week, convertEntryWindow } from './league';
import { Context } from './desk';
import { Verification, url, Modal } from './ui';
import { Draft, Scores, TraderInfo } from './Picks';
import { Tap } from './Tap';
import { Rooms, useAutoPick } from './Rooms';
import './board.css';
const tabs = ['Overview', 'Draft', 'Leagues', 'Scores', 'Tap-in'];
function current() {
  const key = location.hash.slice(1);
  if (key.startsWith('draft/challenge/')) return 'Draft';
  return key.startsWith('leagues/') || key.startsWith('challenge/')
    ? 'Leagues'
    : key.startsWith('trader/')
      ? 'Scores'
      : tabs.find((i) => i.toLowerCase() === key) || 'Overview';
}
import type { PanelProps } from './vitrine/Screen';
export default function Board({ Stage }: { Stage: React.ComponentType<PanelProps> }) {
  const [currentWeek, setWeek] = useState(() => week().id);
  useEffect(() => {
    const refresh = () => setWeek(week().id);
    const interval = setInterval(refresh, 30000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  const [replays, replay] = useState(0);
  const [route, routeTo] = useState(location.hash);
  const [s, set] = useState(read),
    [page, go] = useState(current),
    [profile, open] = useState(false);
  const [text, tip] = useState(''),
    [name, edit] = useState(s.name),
    [proof, check] = useState(-1),
    [trader, inspect] = useState(-1);
  const reduced = useReducedMotion(),
    [pause, hold] = useState(() => !!reduced || s.muted);
  const update = useCallback((v: Partial<Store>, msg?: string) => {
    set((prev) => ({ ...prev, ...v }));
    if (msg) tip(msg);
  }, []);
  useEffect(() => {
    const readChanges = (event: StorageEvent) => {
      if (event.key === storeKey || event.key === null) {
        const next = read();
        set(next);
        hold(next.muted || !!reduced);
      }
    };
    window.addEventListener('storage', readChanges);
    return () => window.removeEventListener('storage', readChanges);
  }, [reduced]);
  useEffect(() => {
    if (!s.entry) return;
    const timer = setInterval(() => {
      if (!convertEntryWindow(s).entry)
        update({ entry: null }, 'Weekly lock reached · Next draft available');
    }, 1000);
    return () => clearInterval(timer);
  }, [s.entry, update]);
  const saveRoom = useCallback((room: Room) => update({ room }), [update]);
  useAutoPick(s.room, saveRoom);
  useEffect(() => {
    try {
      const value = JSON.stringify(s);
      if (localStorage.getItem(storeKey) !== value) localStorage.setItem(storeKey, value);
    } catch {
      tip('Storage unavailable. Changes last only for this tab.');
    }
  }, [s]);
  useEffect(() => {
    if (!text) return;
    const t = setTimeout(() => tip(''), 2800);
    return () => clearTimeout(t);
  }, [text]);
  useEffect(() => {
    const handle = () => {
      const tab = current(),
        id = Number(location.hash.split('/')[1]);
      go(tab);
      routeTo(location.hash);
      open(false);
      check(-1);
      inspect(location.hash.startsWith('#trader/') && pool[id] ? id : -1);
      document.title = tab + ' · Rostivo';
      window.scrollTo({ top: 0, behavior: 'instant' });
    };
    handle();
    window.addEventListener('hashchange', handle);
    return () => window.removeEventListener('hashchange', handle);
  }, []);
  const close = () => {
    if (location.hash.startsWith('#trader/')) {
      history.replaceState(null, '', url('scores'));
      routeTo('#scores');
    }
    inspect(-1);
    check(-1);
  };
  const verify = (id: number) => {
    inspect(-1);
    check(id);
  };
  return (
    <Context.Provider value={{ s, update, tip, verify, inspect }}>
      <div className="desk overview">
        <Stage
          key={replays}
          page={page}
          tabs={tabs}
          replay={() => replay((i) => i + 1)}
          paused={pause}
          toggle={() => {
            hold(!pause);
            update({ muted: !pause });
          }}
          profile={() => {
            edit(s.name);
            open(true);
          }}
        >
          {page === 'Draft' ? (
            <Draft />
          ) : page === 'Leagues' ? (
            <Rooms route={route} key={route} />
          ) : page === 'Scores' ? (
            <Scores />
          ) : page === 'Tap-in' ? (
            <Tap />
          ) : null}
        </Stage>
        <AnimatePresence>
          {text && (
            <motion.div
              key={text}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="notify"
              role="status"
            >
              <Check size={15} />
              {text}
            </motion.div>
          )}
        </AnimatePresence>
        {profile && (
          <Modal title="Profile" close={() => open(false)}>
            <div className="persona">
              <img src="/profile.webp" alt="" />
              <h2>Your profile</h2>
            </div>
            <form
              className="formarea"
              onSubmit={(e) => {
                e.preventDefault();
                if (name.trim()) {
                  update({ name: name.trim() }, 'Team name updated');
                  open(false);
                }
              }}
            >
              <label>
                Team name
                <input
                  value={name}
                  onChange={(e) => edit(e.target.value)}
                  maxLength={18}
                  required
                  disabled={!!s.entry}
                />
              </label>
              <p className="hint">
                {s.entry
                  ? 'Unlock your lineup to change your team name.'
                  : 'Your name appears on your lineup and private league standings.'}
              </p>
              <button className="gold full" disabled={!name.trim() || !!s.entry}>
                Save profile
              </button>
            </form>
          </Modal>
        )}
        {trader >= 0 && <TraderInfo id={trader} close={close} />}
        {proof >= 0 && <Verification key={currentWeek} id={proof} close={close} />}
      </div>
    </Context.Provider>
  );
}
