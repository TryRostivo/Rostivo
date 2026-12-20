"use client";

// 📖 Docs: obsidian/frontend/components/common.md → "HUD interface"

import { useScramble } from "@/hooks/use-scramble";
import { goToSection } from "@/utils/go-to-section";

import { HudCorners } from "./hud-corners";
import { ScrambleLabel } from "./scramble-label";

/**
 * The page's main button (a link to a section): a chamfered dark cell between four corner brackets; on
 * hover and focus the brackets land on the corners, its edge and word turn signal yellow, the word
 * scrambles. Shape and states: `.hud-button` in globals.css.
 */
export const HudButton = ({
  label,
  id,
  className = "",
  onNavigate = goToSection,
}: {
  label: string;
  id: string;
  className?: string;
  /** Instead of scrolling straight away (the menu closes first). */
  onNavigate?: (id: string) => void;
}) => {
  const { scrambled, run } = useScramble(label);
  return (
    <a
      href={id.startsWith("/")?id:"#"+id}
      onMouseEnter={run}
      onFocus={run}
      onClick={(event) => {
        if(id.startsWith("/"))return;
        event.preventDefault();
        onNavigate(id);
      }}
      className={`hud-button relative inline-grid h-button place-items-center px-button-x font-ui text-button font-semibold text-hud uppercase antialiased outline-none transition-colors duration-[var(--duration-normal)] ease-entrance hover:text-signal focus-visible:text-signal ${className}`}
    >
      <span aria-hidden="true" className="hud-button-edge transition-colors duration-[var(--duration-normal)] ease-entrance" />
      <span aria-hidden="true" className="hud-button-face" />
      <HudCorners />
      <ScrambleLabel text={label} scrambled={scrambled} />
    </a>
  );
};
