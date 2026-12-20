"use client";

// 📖 Docs: obsidian/frontend/components/common.md → "HUD interface"

import { useScramble } from "@/hooks/use-scramble";
import { goToSection } from "@/utils/go-to-section";

import { HudCorners } from "./hud-corners";
import { ScrambleLabel } from "./scramble-label";

interface HudLinkProps {
  label: string;
  /** The target section's id. */
  id: string;
  /** A quiet mark before the word (the menu's "/"), and its type size (a `text-*` class). */
  prefix?: string;
  prefixClassName?: string;
  className?: string;
  /** Instead of scrolling straight away (the menu closes first). */
  onNavigate?: (id: string) => void;
}

/** A text link to a section: corner brackets close in on it and its word scrambles on hover and focus. */
export const HudLink = ({ label, id, prefix, prefixClassName = "text-label", className = "", onNavigate = goToSection }: HudLinkProps) => {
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
      className={`hud-link relative inline-block outline-none transition-colors duration-[var(--duration-fast)] ease-entrance ${className}`}
    >
      <HudCorners />
      {prefix && (
        <span aria-hidden="true" className={`mr-3 align-middle opacity-45 ${prefixClassName}`}>
          {prefix}
        </span>
      )}
      <ScrambleLabel text={label} scrambled={scrambled} />
    </a>
  );
};
