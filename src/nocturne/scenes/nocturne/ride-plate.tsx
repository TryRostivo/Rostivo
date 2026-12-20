"use client";

// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The ride"

import { useEffect, useRef, useState } from "react";

import { ArrowMark } from "@/components/ui/arrow-mark";
import { StoryPlate } from "@/views/home/story-plate";

/**
 * The plate that comes up when the lift reaches 99 (the canvas sets the section's `data-ride` to
 * `done`): it is mounted only then, so its boot-up (the box opening, the letters typing in) plays at
 * that moment — a nudge to scroll on, with a small button-like mark pointing down on its right.
 * The canvas drifts it (`data-ride-plate`): on a tall screen with the crown's panel over it (drifting the
 * other way, the panel slid down under it on a phone); on a wide one slower than the panel beside it.
 */
export const RidePlate = ({ children, className }: { children: React.ReactNode; className: string }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const section = ref.current?.closest("section");
    if (!section) return;
    const check = () => {
      setDone(section.dataset.ride === "done");
    };
    check();
    const watch = new MutationObserver(check);
    watch.observe(section, { attributes: true, attributeFilter: ["data-ride"] });
    return () => watch.disconnect();
  }, []);

  return (
    <div ref={ref} className={className} data-ride-plate>
      {done && (
        <StoryPlate drift={0} className="block" aside={<DownMark />}>
          {children}
        </StoryPlate>
      )}
    </div>
  );
};

/**
 * The "go on down" mark: the hero button's cell (dark, hatched, a thin pale edge) without its brackets, cut
 * like the plate it stands on — the top right and, deeper, the bottom left corner, so its edges run along the
 * plate's. In it the site's arrow. 44 px at the plate's text size (it scales with the text);
 * it reaches into the plate's padding (`-my-plate-mark-out`), so the plate is no taller for it. It stands on
 * the middle of the panel's right end, which is half a step lower than the plate's own middle
 * (`translate-y-plate-drop`, with StoryPlate's `pr-plate-aside`).
 */
/** The arrow in it: some 6 px smaller than in the carousel's buttons (31 of the cell's 44 units → 25). */
const DOWN_ARROW = 0.8;
const DownMark = () => {
  const face = "M1.2 1.2H36L42.8 8v34.8H12.5L1.2 31.5z";
  return (
    <svg aria-hidden="true" viewBox="0 0 44 44" width="3.143em" height="3.143em" fill="currentColor" className="-my-plate-mark-out shrink-0 translate-y-plate-drop">
      <clipPath id="down-mark-face">
        <path d={face} />
      </clipPath>
      <path d="M0 0h36.5L44 7.5V44H12L0 32z" />
      <g className="text-hud">
        <path
          d="M6 0L0 6M12 0L0 12M18 0L0 18M24 0L0 24M30 0L0 30M36 0L0 36M42 0L0 42M48 0L4 44M54 0L10 44M60 0L16 44M66 0L22 44M72 0L28 44M78 0L34 44M84 0L40 44"
          stroke="currentColor"
          strokeOpacity="0.09"
          clipPath="url(#down-mark-face)"
        />
        <path d={face} fill="none" stroke="currentColor" strokeOpacity="0.3" />
        <ArrowMark to="down" scale={DOWN_ARROW} />
      </g>
    </svg>
  );
};
