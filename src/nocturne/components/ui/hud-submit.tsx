"use client";

// 📖 Docs: obsidian/frontend/components/common.md → "HUD interface"

import { useScramble } from "@/hooks/use-scramble";

import { HudCorners } from "./hud-corners";
import { ScrambleLabel } from "./scramble-label";

/** `HudButton` for a form's submit, on a paper-white ground (`.hud-button-paper`: black at rest, on hover yellow with an ink edge, brackets and word). `busy`: it is being sent. */
export const HudSubmit = ({ label, busy = false, className = "" }: { label: string; busy?: boolean; className?: string }) => {
  const { scrambled, run } = useScramble(label);
  return (
    <button
      type="submit"
      aria-disabled={busy}
      onMouseEnter={run}
      onFocus={run}
      className={`hud-button hud-button-paper relative grid h-button cursor-pointer place-items-center px-button-x font-ui text-button font-semibold text-hud uppercase antialiased outline-none transition-colors duration-[var(--duration-normal)] ease-entrance hover:text-paper-ink focus-visible:text-paper-ink aria-disabled:cursor-progress aria-disabled:text-hud/70 ${className}`}
    >
      <span aria-hidden="true" className="hud-button-edge transition-colors duration-[var(--duration-normal)] ease-entrance" />
      <span aria-hidden="true" className="hud-button-face" />
      <HudCorners />
      <ScrambleLabel text={label} scrambled={scrambled} />
    </button>
  );
};
