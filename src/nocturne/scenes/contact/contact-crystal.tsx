"use client";

// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The contact block"

import { useEffect, useRef } from "react";

import { useMotionOff } from "@/hooks/use-motion-off";
import { whenCalm } from "@/lib/scene/when-calm";
import { keepSceneAlive } from "@/lib/scene/webgl-context";

import type { CrystalScene } from "./crystal";

interface ContactCrystalProps {
  /** How much light is in the stone, 0…1 and a little over. */
  light: number;
  /** The frames have become one: the stone comes to the middle. */
  open: boolean;
  /** The block has come on the screen: the stones turn, the strokes come in under them. */
  seen: boolean;
  /** The first picture is there (or there will be none). */
  onReady?: () => void;
}

/**
 * The contact block's picture. three.js and the scene load once the page is calm after its entrance (`whenCalm`),
 * or when the block is a screen and a half away if that comes first; a lost
 * WebGL context is rebuilt by `keepSceneAlive`.
 */
export const ContactCrystal = ({ light, open, seen, onReady }: ContactCrystalProps) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const scene = useRef<CrystalScene | null>(null);
  const now = useRef({ light, open, seen });
  const motionOff = useMotionOff();

  useEffect(() => {
    now.current = { light, open, seen };
    scene.current?.light(light);
    scene.current?.open(open);
    if (seen) scene.current?.appear();
  }, [light, open, seen]);

  useEffect(() => {
    const container = boxRef.current;
    if (!container) return;
    let stop: (() => void) | undefined;
    const start = () =>
      keepSceneAlive({
        container,
        build: async ({ onContextChange }) => {
          const { createCrystal } = await import("./crystal");
          const built = await createCrystal({ container, still: motionOff, onContextChange });
          built.light(now.current.light);
          built.open(now.current.open);
          if (now.current.seen) built.appear();
          scene.current = built;
          onReady?.();
          return {
            isBroken: () => built.gl.isContextLost(),
            frames: motionOff ? undefined : built.frames,
            dispose: () => {
              if (scene.current === built) scene.current = null;
              built.dispose();
            },
          };
        },
        onFail: (error) => {
          console.error("Contact crystal failed to build", error);
          onReady?.();
        },
      });
    // built once the page is calm after its entrance (or, sooner, a screen and a half before it is seen)
    const once = () => {
      if (stop) return;
      nearby.disconnect();
      calm();
      stop = start();
    };
    const nearby = new IntersectionObserver(([entry]) => entry.isIntersecting && once(), { rootMargin: "150% 0px" });
    const calm = whenCalm(once);
    nearby.observe(container);
    return () => {
      nearby.disconnect();
      calm();
      stop?.();
    };
  }, [motionOff, onReady]);

  return <div ref={boxRef} role="img" aria-label="A large cut crystal among its splinters" className="contact-scene" />;
};
