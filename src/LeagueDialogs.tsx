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
      <Modal close={close} klass="film" title="Introducing Rostivo">
        <video controls autoPlay playsInline src="/league.mp4">
          <track src="/league.vtt" kind="captions" srcLang="en" label="English" />
        </video>
      </Modal>
    );
  return open === 'rules' ? <Rulebook close={close} /> : null;
}
