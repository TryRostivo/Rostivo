"use client";

// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The footer"

import { animated, useSpring } from "@react-spring/web";
import type { ReactNode } from "react";

/** Comes up quickly and settles softly, a hair past its place. */
export const RISING = { tension: 200, friction: 24 };

interface RiseProps {
  children: ReactNode;
  show: boolean;
  /** ms */
  delay?: number;
  className?: string;
}

/**
 * Words that come up from behind their own bottom edge. The edge hides them only on the way: once they are
 * in place nothing is cut (a link's brackets stand outside its word).
 */
export const Rise = ({ children, show, delay = 0, className = "" }: RiseProps) => {
  const { away } = useSpring({ away: show ? 0 : 1, delay: show ? delay : 0, config: RISING });
  return (
    <animated.span className={`block ${className}`} style={{ clipPath: away.to((v) => (Math.abs(v) < 0.004 ? "none" : "inset(-40% -40% 0% -40%)")) }}>
      <animated.span className="block" style={{ transform: away.to((v) => (v === 0 ? "none" : `translateY(${v * 108}%)`)) }}>
        {children}
      </animated.span>
    </animated.span>
  );
};
