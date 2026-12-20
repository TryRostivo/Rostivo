// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The hero's interface"

import { useScroll } from "@/hooks/smooth-scroll/use-scroll";

/** The smooth ride to a section (s). */
const DURATION = 1.6;

/**
 * Scroll to a section by its id (no such section: nothing happens). Smoothly — except past the lift while
 * it still holds the page (`data-ride`, nocturne.ts): a scroll through it is pulled back to it, so the page
 * cuts straight to the section, and the canvas counts the ride as seen.
 */
export const goToSection = (id: string): void => {
  if (id==="rules"||id==="film") {window.dispatchEvent(new CustomEvent("league-dialog",{detail:id}));return;}
  const target = document.getElementById(id);
  if (!target) return;
  const lift = document.querySelector("[data-ride]:not([data-ride='done'])");
  const pastLift = !!lift && (lift.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const immediate = pastLift || still;
  const { lenis } = useScroll.getState();
  if (lenis) lenis.scrollTo(target, { immediate, force: true, duration: DURATION });
  else target.scrollIntoView({ behavior: immediate ? "instant" : "smooth" });
};

/** Back to the page's start, as smoothly as to a section. */
export const goToTop = (): void => {
  const immediate = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const { lenis } = useScroll.getState();
  if (lenis) lenis.scrollTo(0, { immediate, force: true, duration: DURATION });
  else window.scrollTo({ top: 0, behavior: immediate ? "instant" : "smooth" });
};
