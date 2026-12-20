"use client";

// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The footer"

import { useEffect, useRef, type RefObject } from "react";

import { useMotionOff } from "@/hooks/use-motion-off";
import { whenCalm } from "@/lib/scene/when-calm";
import { keepSceneAlive } from "@/lib/scene/webgl-context";

import type { Peek, PeekParts } from "./peek";

/** How long after the entrance the footer is built (ms): after the contact block's (1.5 s), not with it. */
const FOOTER_SETTLE_MS = 3500;

/** Each part by its `data-peek` mark inside the footer. */
const partsOf = (footer: HTMLElement): PeekParts | null => {
  const part = (name: string) => footer.querySelector<HTMLElement>(`[data-peek="${name}"]`);
  const [light, head, moon, sheet, hands, reach] = ["light", "head", "moon", "sheet", "hands", "reach"].map(part);
  return light && head && moon && sheet && hands && reach ? { footer, light, head, moon, sheet, hands, reach } : null;
};

/**
 * Runs the footer's scene (`peek.ts`): three.js and his model load once the page is calm after its entrance
 * (`whenCalm`), or when the footer is a screen and a half
 * away; a lost WebGL context is rebuilt by `keepSceneAlive`. `risen`: the wordmark is coming up.
 */
export const useFooterPeek = (footerRef: RefObject<HTMLElement | null>, { off, risen }: { off: boolean; risen: boolean }) => {
  const peek = useRef<Peek | null>(null);
  const up = useRef(risen);
  const motionOff = useMotionOff();

  useEffect(() => {
    up.current = risen;
    if (risen) peek.current?.rise();
  }, [risen]);

  useEffect(() => {
    const footer = footerRef.current;
    const parts = footer && !off ? partsOf(footer) : null;
    if (!footer || !parts) return;
    let stop: (() => void) | undefined;
    const start = () =>
      keepSceneAlive({
        container: footer,
        build: async ({ settled, onContextChange }) => {
          const { createPeek } = await import("./peek");
          const built = await createPeek(parts, { still: motionOff, settled, onContextChange });
          if (up.current) built.rise();
          peek.current = built;
          return {
            isBroken: built.isBroken,
            frames: motionOff ? undefined : built.frames,
            dispose: () => {
              if (peek.current === built) peek.current = null;
              built.dispose();
            },
          };
        },
        onFail: (error) => console.error("Footer scene failed to build", error),
      });
    // built once the page is calm after its entrance (or, sooner, a screen and a half before it is seen)
    const once = () => {
      if (stop) return;
      nearby.disconnect();
      calm();
      stop = start();
    };
    const nearby = new IntersectionObserver(([entry]) => entry.isIntersecting && once(), { rootMargin: "150% 0px" });
    const calm = whenCalm(once, FOOTER_SETTLE_MS);
    nearby.observe(footer);
    return () => {
      nearby.disconnect();
      calm();
      stop?.();
    };
  }, [footerRef, motionOff, off]);
};
