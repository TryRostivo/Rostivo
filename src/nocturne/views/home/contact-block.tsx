'use client';

// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The contact block"

import { animated, useInView, useSpring, type SpringValue } from '@react-spring/web';
import { useCallback, useRef, useState, type CSSProperties } from 'react';

import { HudAnchor } from '@/components/ui/hud-anchor';
import { CONTACT, CONTACT_LINKS } from '@/data/contact';
import { ContactCrystal } from '@/scenes/contact/contact-crystal';

import { ContactForm, type ContactData } from './contact-form';

/** A spring that drives a CSS variable (react-spring sets it as it is; the style types know no variables). */
const drive = (name: `--${string}`, value: SpringValue<number>) => ({ [name]: value }) as CSSProperties;

/** A frame's opening: settles without springing past its edge. */
const OPENING = { tension: 110, friction: 24, clamp: true };
/** The light in the stone with no field filled, for each filled one, and once the message has gone. */
const LIGHT = { rest: 0.25, field: 0.2, sent: 1.1 };

/**
 * The page's last block, a comic page: one picture — the big crystal whole on the left, its splinters on the
 * right — and under its slant the white frame with the form. The stones are there before the block is (no
 * cover over them); as it comes in they turn and the strokes come in under them (APPEAR in crystal.ts). Each
 * filled field adds light to the stone; once the message has gone the stone lights up and comes to the middle.
 * The geometry is CSS (`.contact-*` in globals.css), the paper's spring only drives its 0 → 1 (`--open`).
 * (Rejected: the picture opening in two halves from under black lids — the halves of a cut it no longer has.)
 */
export const ContactBlock = ({ robot = false }: { robot?: boolean }) => {
  const [filled, setFilled] = useState(0);
  const [sent, setSent] = useState<ContactData | null>(null);
  const [round, setRound] = useState(0);
  const formBox = useRef<HTMLDivElement>(null);

  const [stripRef, stripSeen] = useInView({ once: true, rootMargin: '0px 0px 4% 0px' });
  // (the paper comes in as its top reaches the screen's bottom edge, not a fifth of a screen later)
  const [paperRef, paperSeen] = useInView({ once: true, rootMargin: '0px 0px 6% 0px' });
  const paper = useSpring({ open: robot || paperSeen ? 1 : 0, config: { ...OPENING, tension: 120 } });

  const again = () => {
    setSent(null);
    setFilled(0);
    setRound(round + 1);
    // (the new form is there after this render)
    requestAnimationFrame(() => formBox.current?.querySelector('input')?.focus({ preventScroll: true }));
  };

  return (
    <section
      id="contact"
      lang="en"
      aria-labelledby="contact-title"
      data-robot={robot || undefined}
      className="contact font-ui antialiased"
    >
      <div className="contact-page">
        {!robot && (
          <>
            <div ref={stripRef} className="contact-strip">
              <ContactCrystal
                light={sent ? LIGHT.sent : LIGHT.rest + LIGHT.field * filled}
                open={!!sent}
                seen={stripSeen}
              />
            </div>
          </>
        )}
        <animated.div
          ref={paperRef}
          data-scroll-light
          className="contact-paper"
          style={drive('--open', paper.open)}
        >
          <div className="contact-left">
            <h2 id="contact-title" className="contact-title font-display uppercase">
              {CONTACT.title}
            </h2>
            <address className="contact-links">
              {CONTACT_LINKS.map((link) => (
                <HudAnchor key={link.label} {...link} className="contact-link" />
              ))}
            </address>
          </div>
          <div ref={formBox} className="contact-right">
            {/* (kept in its place while it is gone: the page under the reader does not jump) */}
            <div inert={!!sent} className={sent ? 'invisible' : undefined}>
              <ContactForm key={round} onFill={setFilled} onSent={setSent} />
            </div>
            {sent && <Sent data={sent} onAgain={again} />}
          </div>
        </animated.div>
      </div>
    </section>
  );
};

/** In the form's place once the message has gone; takes the focus, so a screen reader reads it. */
const Sent = ({ data, onAgain }: { data: ContactData; onAgain: () => void }) => {
  const style = useSpring({
    from: { opacity: 0, y: 18 },
    to: { opacity: 1, y: 0 },
    config: { tension: 170, friction: 26 },
  });
  const focus = useCallback((node: HTMLDivElement | null) => node?.focus({ preventScroll: true }), []);
  return (
    <animated.div ref={focus} tabIndex={-1} style={style} className="contact-sent outline-none">
      <p className="contact-sent-title font-display uppercase">{CONTACT.sentTitle}</p>
      <p className="contact-sent-text">
        {data.name} is saved on this device.{' '}
        <a className="start-league" href={'/dashboard#' + data.path}>
          Continue to dashboard ↗
        </a>
      </p>
      <button
        type="button"
        onClick={onAgain}
        className="contact-again cursor-pointer font-semibold uppercase outline-signal"
      >
        {CONTACT.again}
      </button>
    </animated.div>
  );
};
