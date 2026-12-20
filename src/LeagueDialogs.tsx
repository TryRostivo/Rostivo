import { useState, useEffect } from 'react';
import { useScrollLock } from '@/hooks/use-scroll-lock';
import { Modal } from './ui';
import { Rulebook } from './Rulebook';
export function LeagueDialogs() {
  const [open, show] = useState(location.hash === '#rules' ? 'rules' : '');
  const [social, setSocial] = useState(false);
  useScrollLock(!!open || social);
  useEffect(() => {
    const observe = new MutationObserver(() => setSocial(!!document.querySelector('.socialmodal')));
    observe.observe(document.body, { childList: true });
    const event = (e: Event) => show((e as CustomEvent<string>).detail);
    const update = () => show(location.hash === '#rules' ? 'rules' : '');
    window.addEventListener('league-dialog', event);
    window.addEventListener('hashchange', update);
    return () => {
      observe.disconnect();
      window.removeEventListener('league-dialog', event);
      window.removeEventListener('hashchange', update);
    };
  }, []);
  const close = () => {
    show('');
    if (location.hash === '#rules') history.replaceState(null, '', '/');
  };
  if (open === 'film')
    return (
      <Modal close={close} klass="film" title="Rostivo on Robinhood Chain">
        <div className="film-summary">
          <p>Draft five live trader accounts from Lighter’s perp venue on Robinhood Chain.</p>
          <p>Weekly scores use public venue data. Score roots are attested, challengeable and recomputable.</p>
          <small>This product preview uses local sample data. Live venue data and on-chain actions are not connected.</small>
        </div>
      </Modal>
    );
  return open === 'rules' ? <Rulebook close={close} /> : null;
}
