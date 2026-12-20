"use client";

// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The entrance"

import { animated, easings, useSpring } from "@react-spring/web";
import type { ReactNode } from "react";

import { reached, useEntrance } from "@/scenes/entrance/entrance";

interface ArriveProps {
  children: ReactNode;
  className?: string;
}

/** A part of the interface that comes out of the mist with the title, all of them in one breath. */
export const Arrive = ({ children, className }: ArriveProps) => {
  const here = useEntrance((s) => reached(s.stage, "ui"));
  const { opacity } = useSpring({
    opacity: here ? 1 : 0,
    immediate: !here,
    config: { duration: 900, easing: easings.easeInOutSine },
  });
  return (
    <animated.div className={className} style={{ opacity }}>
      {children}
    </animated.div>
  );
};

/** How far the word is open round its moon (in cap heights): just the moon … all of it. */
const MOON = 0.56, WORD = 7.4;

/** The wordmark: the loading's moon lands as its O, and the word opens out of it. */
export const ArrivingLogo = ({ children }: { children: ReactNode }) => {
  const here = useEntrance((s) => reached(s.stage, "frame"));
  const { open } = useSpring({
    open: here ? 1 : 0,
    immediate: !here,
    config: { duration: 800, easing: easings.easeOutCubic },
  });
  return (
    <animated.span
      data-logo=""
      className="block"
      style={{
        visibility: here ? "visible" : "hidden",
        // (the moon's centre in the word, whose box is 100 units high: 156.8, 51.6)
        clipPath: open.to((p) => (p >= 1 ? "none" : `circle(calc(var(--logo) * ${MOON + (WORD - MOON) * p}) at calc(var(--logo) * 4.068) calc(var(--logo) * 1.15))`)),
      }}
    >
      {children}
    </animated.span>
  );
};
