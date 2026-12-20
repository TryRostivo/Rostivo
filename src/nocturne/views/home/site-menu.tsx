"use client";

// 📖 Docs: obsidian/frontend/mobile-menus.md

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { Spring } from "@/components/common/robot-spring";
import { HudButton } from "@/components/ui/hud-button";
import { HudCorners } from "@/components/ui/hud-corners";
import { HudLink } from "@/components/ui/hud-link";
import { Logo } from "@/components/ui/logo";
import { NAV_ACTION, NAV_LINKS } from "@/data/navigation";
import { useScrollLock } from "@/hooks/use-scroll-lock";
import { goToSection } from "@/utils/go-to-section";

import { uiFont } from "./fonts";

/** After closing, the page's scroll is unlocked again this much later (ms): only then can it travel. */
const UNLOCK = 80;

/**
 * The full-screen menu (below `lg`), under `<body>`. Mounted the first time it opens, then kept for its
 * fade out; `inert` while closed. Escape, the cross and a link close it — a link then scrolls to its section.
 */
export const SiteMenu = ({ open, onClose }: { open: boolean; onClose: () => void }) => {
  const [used, setUsed] = useState(false);
  if (open && !used) setUsed(true);
  const close = useRef<HTMLButtonElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  useScrollLock(open);

  // the menu's top row exactly where the header's row is now (it rises by `--header-up` as the page scrolls):
  // opened lower down, Close stood 20 px under Menu and the row jumped
  useLayoutEffect(() => {
    const row = document.querySelector<HTMLElement>(".site-header-row"), own = bar.current;
    if (!open || !row || !own) return;
    own.style.translate = "";
    own.style.translate = `0 ${row.getBoundingClientRect().top - own.getBoundingClientRect().top}px`;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    close.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    // (wider than the menu's range: the header has its links again)
    const wide = window.matchMedia("(width >= 64rem)");
    const onWide = () => {
      if (wide.matches) onClose();
    };
    window.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    return () => {
      window.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
    };
  }, [open, onClose]);

  if (!used) return null;

  const navigate = (id: string) => {
    onClose();
    window.setTimeout(() => goToSection(id), UNLOCK);
  };

  return createPortal(
    <div
      id="site-menu"
      role="dialog"
      aria-modal="true"
      aria-label="Menu"
      lang="en"
      inert={!open}
      className={`${uiFont.variable} fixed inset-x-0 top-0 z-60 h-dvh`}
    >
      <Spring
        enabled={open}
        from={{ opacity: 0 }}
        to={{ opacity: 1 }}
        config={{ tension: 320, friction: 34 }}
        className="flex h-full flex-col overflow-y-auto overscroll-contain bg-menu-surface px-hud-pad pt-hud-header pb-[calc(var(--hud-pad)+env(safe-area-inset-bottom))] font-ui text-label font-semibold text-menu-foreground uppercase antialiased"
      >
        <div ref={bar} className="flex h-hud-bar shrink-0 items-center justify-between">
          <a href="/" aria-label="Rostivo home" className="flex items-center gap-2"><span className="rostivo-symbol" aria-hidden="true"/><Logo /></a>
          {/* a cross in the very box of Menu (the word kept, unseen, for its size): the word Close was wider
              and the button jumped as the menu opened */}
          <button ref={close} type="button" onClick={onClose} aria-label="Close menu" className="hud-link relative -mr-3 cursor-pointer p-3 uppercase outline-none">
            <HudCorners />
            <span aria-hidden="true" className="invisible">Menu</span>
            <svg aria-hidden="true" viewBox="0 0 12 12" className="absolute top-1/2 left-1/2 size-3 -translate-1/2">
              <path d="M1 1l10 10M11 1L1 11" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
            </svg>
          </button>
        </div>
        <nav aria-label="Menu" className="my-auto py-8">
          <ul className="flex flex-col items-start gap-1.5">
            {NAV_LINKS.map((link) => (
              <li key={link.label}>
                <HudLink {...link} onNavigate={navigate} prefix="/" prefixClassName="text-menu-mark" className="-ml-3 px-3 py-2.5 text-menu text-menu-foreground/85" />
              </li>
            ))}
          </ul>
        </nav>
        <HudButton {...NAV_ACTION} onNavigate={navigate} className="mx-hero-cta-in shrink-0 self-stretch" />
      </Spring>
    </div>,
    document.body,
  );
};
