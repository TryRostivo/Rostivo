"use client";

// 📖 Docs: obsidian/frontend/components/common.md → "HUD interface"

import { useScramble } from "@/hooks/use-scramble";

import { HudCorners } from "./hud-corners";
import { ScrambleLabel } from "./scramble-label";

interface HudAnchorProps {
  label: string;
  /** A mail address or another site; without it the link is in place and leads nowhere. */
  href?: string;
  className?: string;
}

/** `HudLink`'s look (the header's links) for an address outside the page: corner brackets and the scramble on hover and focus. */
export const HudAnchor = ({ label, href, className = "" }: HudAnchorProps) => {
  const { scrambled, run } = useScramble(label);
  const outside = href?.startsWith("http");
  return (
    <a
      href={href}
      target={outside ? "_blank" : undefined}
      rel={outside ? "noopener noreferrer" : undefined}
      onMouseEnter={run}
      onFocus={run}
      className={`hud-link relative inline-block cursor-pointer outline-none transition-colors duration-[var(--duration-fast)] ease-entrance ${className}`}
    >
      <HudCorners />
      <ScrambleLabel text={label} scrambled={scrambled} />
    </a>
  );
};
