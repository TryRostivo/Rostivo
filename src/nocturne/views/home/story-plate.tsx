// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The walk"

import TextEngine from "spring-text-engine";

import { Inview } from "@/components/animation/springs/in-view";
import { SpringTrigger } from "@/components/animation/springs/spring-trigger";

/**
 * A comic text plate over a shot: a HUD panel (cyberpunk) — a paper-white panel with black words, a black gap and a white edge, its
 * corners cut and its top and bottom edges stepped, yellow bars in the steps — capitals in the caption face. It sits across the frame's edge and drifts against the scroll at its own speed
 * (`drift`, in lvh each way), so the plates and the frame move apart a little as the page passes.
 *
 * It boots up the first time it comes into view (cyberpunk, in our ink — the canvas panels glitch in the
 * same way): the box opens from its left edge with a jolt sideways, then the words type in letter by
 * letter, like a terminal printing them.
 */
/** The plate's HUD shape behind its words (`.plate-hud` in globals.css): echo, white edge, black gap, panel, yellow bars. */
const PlateShape = () => (
  <>
    <span aria-hidden className="plate-hud-layer plate-hud-echo" />
    <span aria-hidden className="plate-hud-layer plate-hud-edge" />
    <span aria-hidden className="plate-hud-layer plate-hud-fill" />
    <span aria-hidden className="plate-hud-layer plate-hud-panel" />
    <span aria-hidden className="plate-hud-layer plate-hud-bar-top" />
    <span aria-hidden className="plate-hud-layer plate-hud-bar-bottom" />
  </>
);

export const StoryPlate = ({
  children,
  className,
  drift,
  robot = false,
  aside,
}: {
  children: React.ReactNode;
  className: string;
  drift: number;
  robot?: boolean;
  /** Something on the plate's right, after the words (the lift's plate: a mark pointing down). */
  aside?: React.ReactNode;
}) => {
  // (with an icon on the right: the same gap to the panel's right, top and bottom edges — py sets the last
  // two, the icon being the tallest thing on the plate; the panel is a step shorter at that end)
  const plate = `${aside ? "flex items-center justify-between gap-plate-x pl-plate-x pr-plate-aside" : "block px-plate-x"} plate-hud font-caption text-plate uppercase`;
  if (robot) {
    return (
      <p lang="en" className={className}>
        <span className={plate}>
          <PlateShape />
          <span>{children}</span>
          {aside}
        </span>
      </p>
    );
  }
  return (
    <SpringTrigger tag="p" lang="en" className={className} innerTag="span" innerClassName="block" from={{ y: `${drift}lvh` }} to={{ y: `${-drift}lvh` }}>
      {/* (the still outer span is what is watched: the box itself starts 18 px to the left, off a narrow
          screen's edge, and would never count as in view) */}
      <Inview
        tag="span"
        mode="once"
        className="block"
        innerTag="span"
        innerClassName={plate}
        from={{ clipPath: "inset(0% 100% 0% 0%)", x: -18 }}
        to={{ clipPath: "inset(0% 0% 0% 0%)", x: 0 }}
        config={{ tension: 320, friction: 24 }}
      >
        <PlateShape />
        <TextEngine tag="span" mode="once" delayIn={220} letterOut={{ opacity: 0 }} letterIn={{ opacity: 1 }} letterStagger={9} letterConfig={{ duration: 40 }}>
          {children}
        </TextEngine>
        {aside}
      </Inview>
    </SpringTrigger>
  );
};
