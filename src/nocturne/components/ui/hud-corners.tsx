// 📖 Docs: obsidian/frontend/components/common.md → "HUD interface"

const CORNERS = ["tl", "tr", "bl", "br"] as const;

/**
 * Four corner brackets round a link or a button (`.hud-corner` in globals.css): hidden until its
 * `.hud-link` is hovered or focused; on a `.hud-button` always there, landing on its corners on hover.
 */
export const HudCorners = () => (
  <>
    {CORNERS.map((corner) => (
      <span
        key={corner}
        aria-hidden="true"
        className={`hud-corner hud-corner-${corner} transition-all duration-[var(--duration-normal)] ease-entrance`}
      />
    ))}
  </>
);
