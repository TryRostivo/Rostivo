'use client';

// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The hero's interface"

import { useEffect, useRef, useState } from 'react';

import { ActionLink } from '@/components/ui/action-link';
import { HudCorners } from '@/components/ui/hud-corners';
import { HudLink } from '@/components/ui/hud-link';
import { Logo } from '@/components/ui/logo';
import { NAV_ACTION, NAV_LINKS } from '@/data/navigation';
import { useScroll } from '@/hooks/smooth-scroll/use-scroll';

import { Arrive, ArrivingLogo } from './arrive';
import { uiFont } from './fonts';
import { SiteMenu } from './site-menu';

/** The band fades in over this many times the row's way up (a soft start, right from the first scroll). */
const FADE = 5;

/** Where the paper lies (the form, the footer's sheet): the header's side over it turns to ink. */
const LIGHT = '[data-scroll-light]';

/** Whether the paper is under the point (x, y) of the screen. */
const paperAt = (x: number, y: number) =>
  document.elementsFromPoint(x, y).some((el) => el.closest(LIGHT));

/** Set an attribute on an element only when it changes (per-frame writes stay off the page). */
const flag = (el: Element | null, name: string, on: boolean) => {
  if (el && el.hasAttribute(name) !== on) el.toggleAttribute(name, on);
};

/**
 * The site's header: the wordmark, the links and the action; a menu button below `lg`. Fixed on every
 * screen (`.site-header`): at the top it stands inside the hero's frame; from the first scroll its row goes
 * up with the page by `--header-up` and stops, and a progressive blur fades in under it (`--lift`,
 * `--shade`); each side over the paper turns to ink (`data-light` on the logo and on the links).
 */
export const SiteHeader = () => {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);
  const start = useRef<HTMLAnchorElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const lenis = useScroll((state) => state.lenis);

  useEffect(() => {
    const el = header.current;
    const row = el?.querySelector<HTMLElement>('.site-header-row');
    const band = el?.querySelector<HTMLElement>('.site-header-band');
    if (!el || !row || !band) return;
    let frame = 0;
    let lift = '';
    let shade = '';
    const check = () => {
      frame = 0;
      // (where the page is going, not where it is: Lenis glides the last few hundred pixels to the top for a
      // second and more, and the header waited that long to come back; the short transitions smooth the steps)
      const y = Math.max(0, lenis?.targetScroll ?? window.scrollY);
      // how far the row goes up: from its place in the hero (its margin) to the band's middle
      const up = Math.max(1, row.offsetTop - (band.offsetHeight - row.offsetHeight) / 2);
      const nextLift = Math.min(1, y / up).toFixed(3);
      const nextShade = Math.min(1, y / (up * FADE)).toFixed(3);
      if (nextLift !== lift) el.style.setProperty('--lift', (lift = nextLift));
      if (nextShade !== shade) el.style.setProperty('--shade', (shade = nextShade));
      const box = row.getBoundingClientRect();
      // (looked for a half bar under the row: the blur draws the paper up under the words before it reaches them)
      const mid = box.bottom + box.height / 2;
      const sides = [start.current, end.current].map((side) => {
        const at = side?.getBoundingClientRect();
        const light = !!at && at.width > 0 && paperAt(at.left + at.width / 2, mid);
        flag(side, 'data-light', light);
        return light;
      });
      flag(el, 'data-light-start', sides[0]);
      flag(el, 'data-light-end', sides[1]);
    };
    const soon = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    check();
    const unsub = lenis?.on('scroll', soon);
    window.addEventListener('scroll', soon, { passive: true });
    window.addEventListener('resize', soon);
    const watch = new ResizeObserver(soon);
    watch.observe(document.body);
    return () => {
      cancelAnimationFrame(frame);
      unsub?.();
      window.removeEventListener('scroll', soon);
      window.removeEventListener('resize', soon);
      watch.disconnect();
    };
  }, [lenis]);

  return (
    <header
      ref={header}
      lang="en"
      className={`${uiFont.variable} site-header font-ui text-label font-semibold uppercase antialiased`}
    >
      <span aria-hidden="true" className="site-header-band">
        <span className="site-header-blur transition-opacity duration-[var(--duration-normal)] ease-entrance" />
        <span className="site-header-blur transition-opacity duration-[var(--duration-normal)] ease-entrance" />
        <span className="site-header-blur transition-opacity duration-[var(--duration-normal)] ease-entrance" />
        <span className="site-header-blur transition-opacity duration-[var(--duration-normal)] ease-entrance" />
        <span className="site-header-tint transition-opacity duration-[var(--duration-normal)] ease-entrance" />
      </span>
      <div className="site-header-row transition-[translate] duration-[var(--duration-normal)] ease-entrance">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:top-0 focus:left-0 focus:z-10 focus:bg-hud focus:px-3 focus:py-2 focus:text-background"
        >
          Skip to content
        </a>
        <a
          ref={start}
          href="/"
          aria-label="Rostivo home"
          className="group/logo relative text-hud outline-signal transition-colors duration-[var(--duration-normal)] ease-entrance before:absolute before:-inset-3 focus-visible:outline-2 focus-visible:outline-offset-8"
        >
          <ArrivingLogo>
            <span className="rostivo-symbol" aria-hidden="true" />
            <Logo />
          </ArrivingLogo>
        </a>
        <div
          ref={end}
          className="ml-auto text-hud transition-colors duration-[var(--duration-normal)] ease-entrance"
        >
          <nav aria-label="Main" className="hidden lg:block">
            <Arrive className="flex items-center">
              <ul className="flex gap-5">
                {NAV_LINKS.map((link) => (
                  <li key={link.label}>
                    <HudLink
                      {...link}
                      className="px-2.5 py-2 text-hud/80 hover:text-hud focus-visible:text-hud"
                    />
                  </li>
                ))}
              </ul>
              <ActionLink {...NAV_ACTION} className="ml-7.5" />
            </Arrive>
          </nav>
          <Arrive className="lg:hidden">
            <button
              ref={toggle}
              type="button"
              aria-expanded={open}
              aria-controls="site-menu"
              onClick={() => setOpen(true)}
              className="hud-link relative -mr-3 cursor-pointer p-3 uppercase outline-none"
            >
              <HudCorners />
              Menu
            </button>
          </Arrive>
        </div>
      </div>
      <SiteMenu
        open={open}
        onClose={() => {
          setOpen(false);
          toggle.current?.focus();
        }}
      />
    </header>
  );
};
