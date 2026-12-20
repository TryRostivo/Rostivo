'use client';

// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The footer"

import { animated, useInView, useSprings } from '@react-spring/web';

import { Fragment, useRef } from 'react';

import { Socials } from '../../../ui';
import { HudCorners } from '@/components/ui/hud-corners';
import { HudLink } from '@/components/ui/hud-link';
import { LOGO_BOX, LOGO_LETTERS, LOGO_MOON, LOGO_MOON_AT } from '@/components/ui/logo';

import { FOOTER } from '@/data/footer';
import { NAV_LINKS } from '@/data/navigation';
import { useFooterPeek } from '@/scenes/footer/footer-peek';
import { goToTop } from '@/utils/go-to-section';

import { displayFont, uiFont } from './fonts';
import { Rise, RISING } from './rise';

/** Between two words of the title, two links, two letters of the wordmark (ms). */
const STEP = { word: 70, link: 35, letter: 45 };
/** The moon starts, then the letters leave it to both sides: N and C first, the last E last. */
const AFTER_MOON = 140;
const FROM_MOON = [0, 0, 1, 2, 3, 4];
/** Comes up from below the word's line, in the word's units (its capitals are 100 high). */
const BELOW = 118;
/** How far behind the sheet the title's words start (em): both lines and the gap under them. */
const BEHIND = 3.6;

/**
 * The page's end: a paper-white sheet he looks over, holding on to its edge. Everything here comes up from
 * behind an edge, as he does: the sheet's top comes in slanted and levels, the title rises from behind it,
 * the moon of the wordmark comes up turning and the letters after it, to both sides, the links one by one —
 * then his hands and his head (`scenes/footer/peek.ts`). Words rise once.
 */
export const SiteFooter = ({ robot = false }: { robot?: boolean }) => {
  const ref = useRef<HTMLElement>(null);
  const showFilm = () => window.dispatchEvent(new CustomEvent('league-dialog', { detail: 'film' }));
  // (each part starts as soon as it is a little way in: further in, on a phone the footer took most of a screen
  // of scrolling to come up whole)
  const [titleRef, titleSeen] = useInView({ once: true, rootMargin: '0px 0px -6% 0px' });
  const [linksRef, linksSeen] = useInView({ once: true, rootMargin: '0px 0px -4% 0px' });
  const [wordRef, wordSeen] = useInView({ once: true, rootMargin: '0px 0px -5% 0px' });
  const [legalRef, legalSeen] = useInView({ once: true });
  useFooterPeek(ref, { off: robot, risen: wordSeen });

  const word = robot || wordSeen;
  // (the moon first, then N, C, T, U, R, N, E)
  const [moon, ...letters] = useSprings(
    LOGO_LETTERS.length + 1,
    [0, ...FROM_MOON.map((n) => AFTER_MOON + n * STEP.letter)].map((delay) => ({
      y: word ? 0 : BELOW,
      delay: word ? delay : 0,
      config: RISING,
    })),
  );
  const last = letters[letters.length - 1];

  const title = robot || titleSeen;
  const words = useSprings(
    FOOTER.title.flat().length,
    FOOTER.title
      .flat()
      .map((_, n) => ({ y: title ? 0 : BEHIND, delay: title ? n * STEP.word : 0, config: RISING })),
  );

  return (
    <footer
      ref={ref}
      lang="en"
      className={`footer ${displayFont.variable} ${uiFont.variable} font-ui antialiased`}
      data-level={robot || undefined}
    >
      <div data-peek="light" className="footer-light" aria-hidden="true" />
      <h2 ref={titleRef} className="footer-title font-display uppercase">
        {FOOTER.title.map((line, i) => (
          <span key={line[0]} className="footer-title-line">
            {line.map((text, j) => {
              const n = (FOOTER.title[i - 1]?.length ?? 0) + j;
              return (
                <Fragment key={text}>
                  {j > 0 && ' '}
                  <animated.span
                    className="inline-block"
                    style={{
                      transform: words[n].y.to((y) => (y === 0 ? 'none' : `translateY(${y}em)`)),
                    }}
                  >
                    {text}
                  </animated.span>
                </Fragment>
              );
            })}
          </span>
        ))}
      </h2>
      {!robot && (
        <div
          data-peek="head"
          className="footer-head"
          role="img"
          aria-label="The traveller looks over the edge of the page"
        />
      )}

      <div data-peek="sheet" data-scroll-light className="footer-sheet">
        <div ref={linksRef} className="footer-links">
          <nav aria-label="Footer">
            <ul className="footer-row footer-nav">
              {NAV_LINKS.map((link, i) => (
                <li key={link.label}>
                  <Rise show={robot || linksSeen} delay={i * STEP.link}>
                    <HudLink {...link} className="footer-link" />
                  </Rise>
                </li>
              ))}
            </ul>
          </nav>
          <Rise show={robot || linksSeen} delay={4 * STEP.link}>
            <Socials />
          </Rise>
        </div>

        <animated.div
          ref={wordRef}
          aria-hidden="true"
          className="footer-word"
          style={{
            clipPath: last.y.to((y) => (Math.abs(y) < 0.2 ? 'none' : 'inset(-30% -10% -7% -10%)')),
          }}
        >
          <svg viewBox={LOGO_BOX} className="block w-full overflow-visible" fill="currentColor">
            {LOGO_LETTERS.map((d, i) => (
              <animated.path
                fillRule="evenodd"
                key={d}
                d={d}
                style={{ transform: letters[i].y.to((y) => `translateY(${y}px)`) }}
              />
            ))}
            <g transform={LOGO_MOON_AT}>
              <animated.path
                d={LOGO_MOON}
                className="footer-flat-moon"
                style={{ transform: moon.y.to((y) => `translateY(${y}px)`) }}
              />
            </g>
          </svg>
          {/* (its box is 1.35 of the capitals high) */}
          {!robot && (
            <animated.div
              data-peek="moon"
              className="footer-moon"
              style={{ transform: moon.y.to((y) => `translate(-50%, ${-50 + y * 0.74}%)`) }}
            />
          )}
        </animated.div>

        <div ref={legalRef} className="footer-row footer-legal">
          <Rise show={robot || legalSeen} delay={2 * STEP.word}>
            <small className="footer-copyright">{FOOTER.copyright}</small>
          </Rise>
          <Rise show={robot || legalSeen} delay={2 * STEP.word + STEP.link}>
            <a
              href={FOOTER.privacy.href}
              className="footer-link hud-link relative inline-block outline-none"
            >
              <HudCorners />
              {FOOTER.privacy.label}
            </a>
          </Rise>
          {!robot && (
            <Rise show={legalSeen} delay={2 * STEP.word + 2 * STEP.link}>
              <button
                type="button"
                onClick={showFilm}
                className="footer-link hud-link relative cursor-pointer outline-none"
              >
                <HudCorners />
                {FOOTER.cookies}
              </button>
            </Rise>
          )}
          <Rise show={robot || legalSeen} delay={2 * STEP.word + 3 * STEP.link} className="footer-top">
            <button
              type="button"
              onClick={goToTop}
              className="footer-link hud-link relative cursor-pointer outline-none"
            >
              <HudCorners />
              {FOOTER.top}
            </button>
          </Rise>
        </div>
      </div>

      {!robot && (
        <>
          <div data-peek="hands" aria-hidden="true" className="footer-hands">
            <span />
            <span />
          </div>
          <div data-peek="reach" aria-hidden="true" className="footer-reach" />
        </>
      )}
    </footer>
  );
};
