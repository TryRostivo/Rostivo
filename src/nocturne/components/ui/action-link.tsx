"use client";

// 📖 Docs: obsidian/frontend/components/common.md → "HUD interface"

import { goToSection } from "@/utils/go-to-section";

interface ActionLinkProps {
  label: string;
  id: string;
  className?: string;
  onNavigate?: (id: string) => void;
}

/** The header's action: a word with a signal-yellow diamond that turns over on hover. */
export const ActionLink = ({ label, id, className = "", onNavigate = goToSection }: ActionLinkProps) => (
  <a
    href={id.startsWith("/")?id:"#"+id}
    onClick={(event) => {
      if(id.startsWith("/"))return;
        event.preventDefault();
      onNavigate(id);
    }}
    className={`group/action inline-flex items-center gap-2.5 py-2 text-hud outline-none transition-colors duration-[var(--duration-fast)] ease-entrance hover:text-signal focus-visible:text-signal ${className}`}
  >
    <span
      aria-hidden="true"
      className="size-diamond rotate-45 bg-signal transition-transform duration-[var(--duration-normal)] ease-entrance group-hover/action:rotate-225 group-focus-visible/action:rotate-225"
    />
    {label}
  </a>
);
