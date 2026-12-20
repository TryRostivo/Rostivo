"use client";

// 📖 Docs: obsidian/frontend/hooks.md

import { useCallback, useEffect, useRef, useState } from "react";

import { useMotionOff } from "@/hooks/use-motion-off";

const GLYPHS = "ABCDEFGHKMNPRSTWXZ0123456789#%=";
/** How long a word takes to settle (ms). */
const SETTLE = 420;

/**
 * The scramble: the word runs through random letters and settles from left to right. `scrambled` is what
 * to show over the real word while it runs (`null` at rest — the real word never leaves the DOM), `run`
 * starts it (hover, focus). Off with reduced motion.
 */
export const useScramble = (text: string): { scrambled: string | null; run: () => void } => {
  const [scrambled, setScrambled] = useState<string | null>(null);
  const raf = useRef(0);
  const motionOff = useMotionOff();

  const run = useCallback(() => {
    if (motionOff) return;
    cancelAnimationFrame(raf.current);
    const start = performance.now();
    const step = (now: number) => {
      const done = (now - start) / SETTLE;
      if (done >= 1) {
        setScrambled(null);
        return;
      }
      setScrambled(
        [...text]
          .map((char, i) => (char === " " || char === "'" || done * text.length > i ? char : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]))
          .join(""),
      );
      raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  }, [text, motionOff]);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  return { scrambled, run };
};
