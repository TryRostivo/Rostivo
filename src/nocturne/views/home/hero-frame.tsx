"use client";

// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The hero's interface"

import { animated, easings, to, useSpring } from "@react-spring/web";
import { useEffect, useRef, useState } from "react";

import { reached, useEntrance } from "@/scenes/entrance/entrance";

/** The frame's distance from the screen's edge (px) — the same as `--hud-inset`. */
const inset = (width: number) => Math.round(Math.min(20, Math.max(10, width * 0.014)));
/** The steps in its corners: smaller on narrow screens, clear of the button there. */
const step = (width: number) => (width > 900 ? 10 : 6);
/** The film-edge scale in the side margins: a tick every `every` px, each fifth longer; from `clear` px off the frame's ends. */
const SCALE = { every: 10, short: 4, long: 9, clear: 50 };

/** The yellow tips at the running line's two ends, as a dash pattern (`p`: how much of it is drawn). */
const TIP = 0.028;
const tips = (p: number) => {
  const k = Math.min(TIP * Math.min(1, p * 6, (1 - p) * 6), p / 2);
  return `0 ${p / 2 - k} ${k} ${1 - p} ${k} ${p / 2 - k}`;
};

/** The stepped outline and the scales for a screen of `w` × `h` px. */
function shapes(w: number, h: number) {
  const i = inset(w), s = step(w);
  const l = i + 0.5, t = i + 0.5, r = w - i - 0.5, b = h - i - 0.5;
  const outline = `M${l} ${t + 2 * s}H${l + s}V${t + s}H${l + 2 * s}V${t}H${r - 2 * s}V${t + s}H${r - s}V${t + 2 * s}H${r}V${b - 2 * s}H${r - s}V${b - s}H${r - 2 * s}V${b}H${l + 2 * s}V${b - s}H${l + s}V${b - 2 * s}H${l}Z`;
  let scales = "";
  for (let y = i + SCALE.clear, n = 0; y <= h - i - SCALE.clear; y += SCALE.every, n++) {
    const len = n % 5 ? SCALE.short : SCALE.long;
    scales += `M2 ${y + 0.5}h${len}M${w - 2} ${y + 0.5}h${-len}`;
  }
  return { outline, scales };
}

/**
 * The hero's frame: a thin stepped (Art Deco) outline round the first screen with film-edge scales in its
 * side margins, white at 10 %. Drawn at the box's real size, so its steps and hairlines never stretch. The
 * outline draws itself once, when the loading's moon has landed in the logo (or the page has loaded): both
 * ways round from the corner by the logo, bright while it runs, a short yellow tip at either end.
 */
export const HeroFrame = () => {
  const svg = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    const node = svg.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      const w = Math.round(entry.contentRect.width), h = Math.round(entry.contentRect.height);
      if (w && h) setSize((was) => (was?.w === w && was.h === h ? was : { w, h }));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const here = useEntrance((s) => reached(s.stage, "frame")) && !!size;
  const { run } = useSpring({
    run: here ? 1 : 0,
    immediate: !here,
    config: { duration: 1400, easing: easings.easeInOutSine },
  });
  const { calm } = useSpring({
    calm: here ? 1 : 0,
    immediate: !here,
    delay: here ? 900 : 0,
    config: { duration: 1000, easing: easings.easeInOutSine },
  });

  const drawn = size && shapes(size.w, size.h);
  return (
    <svg
      ref={svg}
      aria-hidden="true"
      viewBox={size ? `0 0 ${size.w} ${size.h}` : undefined}
      className="absolute inset-0 size-full fill-none stroke-hud-line"
    >
      {drawn && (
        <>
          <animated.path
            d={drawn.outline}
            pathLength={1}
            strokeDasharray={run.to((p) => (p >= 1 ? "none" : `${p / 2} ${1 - p} ${p / 2} 0`))}
            style={{ opacity: run.to((p) => (p > 0 ? 1 : 0)) }}
          />
          {/* the same line, bright while it runs */}
          <animated.path
            d={drawn.outline}
            pathLength={1}
            strokeDasharray={run.to((p) => `${p / 2} ${1 - p} ${p / 2} 0`)}
            className="stroke-hud"
            style={{ opacity: to([run, calm], (p, c) => (p > 0 ? 0.4 * (1 - c) : 0)) }}
          />
          <animated.path
            d={drawn.outline}
            pathLength={1}
            strokeDasharray={run.to(tips)}
            className="stroke-signal stroke-[1.5]"
            style={{ opacity: run.to((p) => (p > 0 && p < 1 ? 1 : 0)) }}
          />
          <animated.path d={drawn.scales} className="hidden lg:inline" style={{ opacity: calm }} />
        </>
      )}
    </svg>
  );
};
