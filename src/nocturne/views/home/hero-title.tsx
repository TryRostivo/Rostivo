// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The hero"

/**
 * The page's title over the first screen of the hero. It hangs in the city's space: the canvas projects
 * it with the city's own camera each frame (`data-hero-title`, a CSS `matrix3d` from the title's four
 * corners), so as the camera cranes down and tilts up it goes away up with the same perspective as the
 * buildings. Before the canvas takes it (and on the robot form) it simply sits centred.
 */
export const HeroTitle = ({ robot = false }: { robot?: boolean }) => {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 grid h-lvh place-items-center">
      <h1 data-hero-title={robot ? undefined : ""} className="origin-top-left text-center font-display text-foreground uppercase">
        <span lang="en" className="block text-hero-kicker">
          The
        </span>
        <span lang="en" className="block text-hero">
          Rostivo
        </span>
        <span lang="en" className="block text-hero">
          League
        </span>
        <span className="sr-only"> · Weekly fantasy trading</span>
      </h1>
    </div>
  );
};
