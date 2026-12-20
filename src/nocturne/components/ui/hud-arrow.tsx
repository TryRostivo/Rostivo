// 📖 Docs: obsidian/frontend/components/common.md → "HUD interface"

import { ArrowMark } from "./arrow-mark";

interface HudArrowProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  to: "prev" | "next";
  label: string;
}

/**
 * A step back or on (the services' carousel): the main button's cut cell made square — paper white like the
 * plates, no brackets round it — and in it the site's arrow in ink, small. With a mouse only, on hover and focus,
 * its edge turns signal yellow (a tap on a phone or a tablet left it lit).
 */
export const HudArrow = ({ to, label, className = "", ...rest }: HudArrowProps) => (
  <button
    type="button"
    aria-label={label}
    className={`hud-button grid cursor-pointer place-items-center text-paper-ink outline-none ${className}`}
    {...rest}
  >
    <span aria-hidden="true" className="hud-button-edge transition-colors duration-[var(--duration-normal)] ease-entrance" />
    <span aria-hidden="true" className="hud-button-face" />
    {/* (the arrow smaller than its cell: at its full size it filled it) */}
    <svg aria-hidden="true" viewBox="0 0 44 44" className="relative size-3/5">
      <ArrowMark to={to === "next" ? "right" : "left"} accent="fill-paper-line" />
    </svg>
  </button>
);
