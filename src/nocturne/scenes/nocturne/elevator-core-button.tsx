"use client";

// 📖 Docs: obsidian/frontend/nocturne-scenes.md

import { useEffect, useRef, useState } from "react";

/**
 * The lift scene for keyboard and screen-reader users: a real button (visible on focus) that sends
 * the hand to the Core button and presses it — for them a press is enough, the lift goes — and a polite
 * status line. Talks to the canvas through DOM events on the enclosing section:
 * `nocturne:press-core` (asks), `nocturne:core` (pressed) and `nocturne:core-held` (the lift goes).
 */
export const ElevatorCoreButton = () => {
  const ref = useRef<HTMLButtonElement>(null);
  const [status, setStatus] = useState("");

  useEffect(() => {
    const section = ref.current?.closest("section");
    if (!section) return;
    const onCore = () => setStatus("Button pressed.");
    const onHeld = () => setStatus("Riding to the scoring hall.");
    section.addEventListener("nocturne:core", onCore);
    section.addEventListener("nocturne:core-held", onHeld);
    return () => {
      section.removeEventListener("nocturne:core", onCore);
      section.removeEventListener("nocturne:core-held", onHeld);
    };
  }, []);

  return (
    <>
      <button
        ref={ref}
        type="button"
        onClick={() => ref.current?.closest("section")?.dispatchEvent(new CustomEvent("nocturne:press-core"))}
        className="sr-only focus-visible:not-sr-only focus-visible:absolute focus-visible:bottom-8 focus-visible:left-1/2 focus-visible:-translate-x-1/2 focus-visible:rounded-consent-control focus-visible:bg-foreground focus-visible:px-4 focus-visible:py-2 focus-visible:text-background"
      >
        Ride to the scoring hall
      </button>
      <p className="sr-only" role="status" aria-live="polite">
        {status}
      </p>
    </>
  );
};
