import { RobotProvider, RobotView } from '@/components/common/robot-view';
import { HALL_TITLE } from '@/data/hall';

import { ElevatorCoreButton } from '@/scenes/nocturne/elevator-core-button';
import { Preloader } from '@/scenes/entrance/preloader';
import { NocturneStage } from '@/scenes/nocturne/nocturne-stage';

import { ContactBlock } from './contact-block';
import { captionFont, displayFont, uiFont } from './fonts';
import { HeroInterface } from './hero-interface';
import { HeroTitle } from './hero-title';
import { RidePlate } from '@/scenes/nocturne/ride-plate';
import { ServicesBlock } from './services-block';
import { SiteFooter } from './site-footer';
import { SiteHeader } from './site-header';
import { StoryPlate } from './story-plate';

/**
 * Home view — a Server Component. Shots drawn by one fixed WebGL canvas
 * (`NocturneStage`, a client leaf): the hero — the night city with the yellow
 * tower under the title, closing into a framed shot as the page scrolls — the
 * walker on his street (a 3:4 card between two comic text plates), the tower seen from his
 * feet, the lift inside it, where the hero's hand follows the pointer and
 * presses a button, the ride up the tower to floor 99, driven by the scroll, and
 * the Core's chamber at the top: the hero touches the crystal and it bursts into new crystals. The sections only reserve the space and say what each shot shows; the
 * canvas reads their rectangles every frame (`data-shot`).
 *
 * `robot` is the robot form (obsidian/frontend/robot-form.md): same sections,
 * no canvas and no three.js download. Never read `headers()` here.
 */
export const HomeView = ({ robot = false }: { robot?: boolean }) => {
  return (
    <RobotProvider robot={robot}>
      {robot && <RobotView />}
      {!robot && <NocturneStage />}
      {/* the loading and the way into the hero: the moon over the tower, its disc opens onto the city */}
      {!robot && <Preloader />}
      <SiteHeader />
      <main
        data-still={robot || undefined}
        id="main"
        className={`relative w-full ${displayFont.variable} ${captionFont.variable} ${uiFont.variable}`}
      >
        {/* The hero: a screen and a half, the city under the title. While it covers the screen the camera
            cranes down to the street, the city sinks behind the frame (slower than the page) and the frame
            closes in (drawn by the canvas); the title scrolls away up with the page. */}
        <section data-shot="city" className="relative h-hero" aria-label="Rostivo at night">
          <HeroTitle robot={robot} />
          <HeroInterface robot={robot} />
          <p className="sr-only">The gold tower rises over the city.</p>
        </section>
        <div className="h-hero-gap" aria-hidden="true" />
        {/* The walk: the street cut out (no frame, no sky) across the screen's width, its buildings rising
            over the hero's bottom (drawn by the canvas; the 3:4 box below only gives its band's height),
            and two text plates, each drifting at its own speed. */}
        <section id="league" className="relative h-card" aria-label="The weekly draft">
          <div
            data-shot="walk"
            className="absolute inset-y-0 left-1/2 aspect-[3/4] -translate-x-1/2"
            role="img"
            aria-label="A trader walking through the city"
          />
          <StoryPlate
            robot={robot}
            drift={7}
            className="absolute top-0 left-1/20 w-9/10 -translate-y-1/2 md:top-3/10 md:translate-y-0 md:left-1/7 md:w-2/7"
          >
            A week starts with 100 credits. Which five traders from Lighter on Robinhood Chain will you draft?
          </StoryPlate>
          <StoryPlate
            robot={robot}
            drift={12}
            className="absolute right-1/20 bottom-0 w-9/10 translate-y-1/2 md:top-13/20 md:right-1/7 md:bottom-auto md:translate-y-0 md:w-2/7"
          >
            Look beyond the last big win. Check their drawdowns and how often they finish a day ahead.
          </StoryPlate>
        </section>
        <div className="h-tower-gap" aria-hidden="true" />
        {/* The tower, after the reference's stairs page: a panel taller than the screen, not full width
            (its picture lags behind the frame), a text plate across its left edge, his face close up on
            its top edge (where the reference has its sphere), and at the bottom another plate and his
            walking feet across its bottom edge — the panels are drawn by the canvas. */}
        <section className="relative h-tower" aria-label="The draft tower">
          <div
            data-shot="tower"
            className="absolute inset-y-0 left-1/20 w-9/10 md:left-1/10 md:w-41/50"
            role="img"
            aria-label="Looking up at the tower"
          />
          <StoryPlate
            robot={robot}
            drift={10}
            className="absolute top-1/10 left-1/20 w-9/10 md:top-1/12 md:left-1/14 md:w-3/8"
          >
            Every Thursday the pool freezes. Each trader costs 6 to 44 credits, based on recent scores
            and how often managers picked them.
          </StoryPlate>
          <StoryPlate
            robot={robot}
            drift={8}
            className="absolute right-1/20 bottom-1/6 w-9/10 md:right-1/16 md:bottom-1/5 md:w-1/5"
          >
            Choose your captain. Their gains and losses count 1.5 times.
          </StoryPlate>
        </section>
        <div className="h-lift-gap" aria-hidden="true" />
        {/* The hand follows the pointer; a click (tap) presses the button under the fingertip. The page is
            held here until 核 is held down (data-ride: wait → go → done, set by the canvas); then, after an
            impact, the ride plays in this block's place and the page lets go. */}
        <section
          data-shot="elevator"
          data-ride="wait"
          className="group relative h-lvh overflow-x-clip select-none [-webkit-touch-callout:none]"
          aria-label="League elevator"
        >
          <p className="sr-only">Use the illuminated control to ride to floor 99.</p>
          {/* The round "press & hold" badge (the plates' HUD style, `.badge-hud`): it rides by the fingertip (placed by the canvas).
              The canvas re-places it only while the lift is on screen, so after a window shrinks it keeps the old
              wide-screen x until then: the section clips it sideways (`overflow-x-clip`), or the page scrolls sideways. */}
          {!robot && (
            <p
              aria-hidden="true"
              data-hold-badge
              data-done="false"
              className="badge-hud pointer-events-none absolute top-0 left-0 grid size-badge place-items-center text-center font-caption text-badge leading-badge font-bold uppercase transition-opacity duration-[var(--duration-normal)] ease-entrance select-none data-[done=true]:opacity-0"
            >
              {/* (a finger presses once: the button holds itself there) */}
              <span className="pointer-coarse:hidden">
                Press
                <br />& hold
              </span>
              <span className="hidden pointer-coarse:inline">Tap</span>
            </p>
          )}
          <StoryPlate
            robot={robot}
            drift={6}
            className="absolute bottom-1/10 left-1/20 w-9/10 transition-opacity duration-[var(--duration-normal)] ease-entrance group-data-[ride=done]:opacity-0 group-data-[ride=go]:opacity-0 md:top-1/4 md:bottom-auto md:left-1/36 md:w-1/4"
          >
            Press the gold button to follow your lineup into scoring week.
          </StoryPlate>
          {/* at 99: a plate in the middle — the doors are open, go on (scroll) */}
          {robot ? (
            <StoryPlate robot drift={0} className="absolute inset-x-0 top-1/2 mx-auto w-9/10 md:w-1/3">
              Floor 99. At midnight UTC on Monday, the week begins.
            </StoryPlate>
          ) : (
            <RidePlate className="pointer-events-none absolute inset-x-0 top-1/2 mx-auto w-9/10 md:w-1/3">
              Floor 99. At midnight UTC on Monday, the week begins.
            </RidePlate>
          )}
          {!robot && <ElevatorCoreButton />}
        </section>
        {/* black between the lift and the hall, and on it the hall's big title (drawn by the canvas, slower
            than the page): the lift uncovers it as it leaves, the crystal rises over it */}
        <section
          data-shot="hall-title"
          className="relative grid h-core-gap place-items-center"
          aria-labelledby="hall-title"
        >
          <h2
            id="hall-title"
            lang="en"
            className={`${robot ? '' : 'sr-only'} text-center font-display text-hero-kicker text-foreground uppercase`}
          >
            {HALL_TITLE.kicker} {HALL_TITLE.lines.join(' ')}
          </h2>
        </section>
        {/*
          The Core hall: six scenes as separate panels on the black page, with black gaps between them,
          scrolling like the rest of the page (as in the reference, on black instead of white). Each panel
          is its section; inside it the camera flies down through the scene as it passes, and its action
          plays while it crosses the screen. The first two are cut out (no walls) on the black page.
        */}
        <section
          id="scoring"
          data-shot="hall-stand"
          className="relative h-scene-stand"
          aria-label="The scoring hall"
        >
          <p className="sr-only">A trader faces the score crystal.</p>
          <StoryPlate
            robot={robot}
            drift={8}
            className="absolute top-1/5 left-1/20 w-9/10 md:left-1/16 md:w-1/4"
          >
            How much did each trader earn relative to their capital? Add 10 points per 1% of daily
            return, capped at ±100.
          </StoryPlate>
        </section>
        {/* no black here: the hall's floor sinks into shadow, and the touch's ceiling comes out of it (the canvas) */}
        <div className="h-hall-drop portrait:h-hall-drop-tall" aria-hidden="true" />
        <section data-shot="hall-touch" className="relative h-scene-touch" aria-label="Daily scoring">
          <p className="sr-only">The trader reaches for the crystal.</p>
          {/* it crosses the screen while he reaches up and touches — before the burst */}
          <StoryPlate
            robot={robot}
            drift={7}
            className="absolute top-1/10 left-1/20 w-9/10 md:top-1/3 md:left-1/30 md:w-1/3"
          >
            If a trader is active on three or more days, each active day up at least 0.10% adds 20
            points.
          </StoryPlate>
        </section>
        <div className="h-touch-gap" aria-hidden="true" />
        {/* the burst, a comic page: the room in four panels round a circle — in it the blast, and him
            thrown into the air (drawn by the canvas, looping) */}
        <section
          data-shot="hall-burst"
          className="relative h-scene-burst"
          aria-label="Drawdown and liquidations"
        >
          <p className="sr-only">The crystal bursts into seven lights.</p>
          <StoryPlate
            robot={robot}
            drift={6}
            className="absolute bottom-1/8 left-1/20 w-9/10 md:left-1/6 md:w-1/4"
          >
            A liquidation costs 150 points. Each point of drawdown above 5% costs another 15.
          </StoryPlate>
        </section>
        <div className="h-eyes-gap" aria-hidden="true" />
        {/* the fall has no picture of its own (taken out): only its words */}
        <section data-shot="hall-fall" className="relative" aria-label="The fall">
          <p className="sr-only">The trader falls to the floor.</p>
        </section>
        {/* the waking is a small panel in the last scene now (the canvas): only its words here */}
        <section data-shot="hall-wake" className="relative" aria-label="Recovery">
          <p className="sr-only">The trader gets back up.</p>
        </section>
        {/* his eyes, close up (drawn by the canvas): a panel of its own, centred, then a gap */}
        <div
          data-shot="eyes"
          className="mx-auto aspect-[27/10] w-4/5 md:w-11/20"
          role="img"
          aria-label="The trader looks up"
        />
        <div className="h-panel-gap" aria-hidden="true" />
        <section
          data-shot="hall-gaze"
          className="relative -mt-gaze-pull h-scene-gaze"
          aria-label="Weekly results"
        >
          <p className="sr-only">The seven lights circle the chamber.</p>
          <StoryPlate
            robot={robot}
            drift={7}
            className="absolute top-1/2 right-1/20 w-9/10 md:top-2/5 md:right-1/12 md:w-1/4"
          >
            Seven days, five scores. A Merkle proof lets you check each trader against the weekly result.
          </StoryPlate>
        </section>
        <div className="h-hall-gap" aria-hidden="true" />
        {/* the services: one framed panel (drawn by the canvas) — its title uncovered by the panel's top edge
            as it rises, yellow crystals round it; then the hall, him from behind before five HUD cards */}
        <ServicesBlock robot={robot} />
        {/* the contact: a comic page with a scene of its own (a second canvas, only near the screen) and the form.
            No gap above it: its own padding is the same on all sides */}
        <ContactBlock robot={robot} />
      </main>
      {/* the end: he looks over the edge of a paper-white sheet with the links and the wordmark */}
      <SiteFooter robot={robot} />
    </RobotProvider>
  );
};
