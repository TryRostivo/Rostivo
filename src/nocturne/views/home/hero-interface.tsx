// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The hero's interface"

import { HudButton } from "@/components/ui/hud-button";

import { Arrive } from "./arrive";
import { HeroFade } from "./hero-fade";
import { HeroFrame } from "./hero-frame";

/** What the studio does, and the way in: bottom left and bottom right of the first screen; on a phone one under
 *  the other, the words centred and the button across the width, as far in from the right as from the left —
 *  `hero-cta-in` inside the frame's padding, its edges in line with the words. */
const HeroFoot = () => (
  <div lang="en" className="absolute inset-x-hud-pad bottom-hud-foot flex flex-col items-stretch gap-hud-stack text-center md:items-start md:text-left landscape:flex-row landscape:items-end landscape:justify-between lg:flex-row lg:items-end lg:justify-between">
    <p className="mx-auto max-w-lead font-ui md:mx-0 text-lead text-hud/70 antialiased">
      <span className="block text-hud">Draft five traders on Robinhood Chain.</span>
      Name a captain. Play for a week.
    </p>
    <HudButton label="How to play" id="league" className="mx-hero-cta-in md:mx-0 landscape:mx-0" />
  </div>
);

/**
 * The interface over the hero's first screen: a soft shade at its top and bottom (the words stay legible
 * on the city), the stepped frame, the line about the studio and the button. The interface scrolls with
 * the page and is gone after a sixth of a screen, before the canvas's own frame closes in on the city; the
 * shade stays on the screen while it fades (scrolled away, its lower edge would cross the city as a line).
 * The interface keeps to the small viewport, above the phone's toolbar.
 */
export const HeroInterface = ({ robot = false }: { robot?: boolean }) => {
  if (robot) {
    return (
      <div className="absolute inset-x-0 top-0 h-svh">
        <HeroFoot />
      </div>
    );
  }
  return (
    <>
      <HeroFade className="pointer-events-none absolute inset-0 -z-1" by={0.4}>
        <div aria-hidden="true" className="hero-shade sticky top-0 h-lvh" />
      </HeroFade>
      <HeroFade className="pointer-events-none absolute inset-x-0 top-0 h-lvh" by={0.34}>
        <div className="absolute inset-x-0 top-0 h-svh">
          <HeroFrame />
          <Arrive className="absolute inset-0">
            <HeroFoot />
          </Arrive>
        </div>
      </HeroFade>
    </>
  );
};
