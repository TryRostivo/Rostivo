"use client";

// 📖 Docs: obsidian/frontend/nocturne-scenes.md


import { useEffect, useRef, useState } from "react";

import { SceneViewport } from "@/components/common/scene-viewport";
import { useMotionOff } from "@/hooks/use-motion-off";
import { keepSceneAlive } from "@/lib/scene/webgl-context";
import { pageLoaded, useEntrance } from "@/scenes/entrance/entrance";

/**
 * The fixed canvas behind the home page's shots (the Core hall is four of them). three.js and the scenes
 * load with `import()` here, so the robot form (which never renders this) does
 * not download them. A lost WebGL context is rebuilt by `keepSceneAlive`.
 */
export const NocturneStage = () => {
  const boxRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const motionOff = useMotionOff();
  // (under the entrance's cover the canvas is simply there: the moon's window opens onto it)
  const covered = useEntrance((s) => s.stage !== "off" && s.stage !== "done");

  useEffect(() => {
    const container = boxRef.current;
    if (!container) return;
    const find = (shot: string) => document.querySelector<HTMLElement>(`[data-shot="${shot}"]`);
    const city = find("city"),
      walk = find("walk"),
      tower = find("tower"),
      elevator = find("elevator"),
      hall = ["hall-stand", "hall-touch", "hall-burst", "hall-fall", "hall-wake", "hall-gaze", "hall-services"].map(find),
      title = find("hall-title"),
      eyes = find("eyes");
    if (!city || !walk || !tower || !elevator || !title || !eyes || hall.some((h) => !h)) return;
    // the page's own faces (next/font's hashed families, from their CSS variables on <main>)
    const pageFonts = getComputedStyle(document.querySelector("main") ?? document.body);
    const pageFace = (v: string) => pageFonts.getPropertyValue(v).trim() || undefined;
    return keepSceneAlive({
      container,
      build: async ({ onContextChange }) => {
        const { createNocturne } = await import("./nocturne");
        const scene = await createNocturne({
          container,
          sections: { city, walk, tower, elevator, title, eyes, hall: hall.filter((h): h is HTMLElement => !!h) },
          fonts: {
            display: '"Oranienbaum", serif',
            label: '"Chakra Petch", sans-serif',
            title: pageFace("--font-nocturne-display"),
            caption: pageFace("--font-nocturne-caption"),
          },
          sway: !motionOff,
          onContextChange,
          onLoaded: pageLoaded,
        });
        setReady(true);
        return {
          isBroken: () => scene.gl.isContextLost(),
          frames: scene.frames,
          dispose: scene.dispose,
        };
      },
      onFail: (error) => {
        console.error("Nocturne scene failed to build", error);
        pageLoaded(null);
        window.dispatchEvent(new Event("rostivo:still"));
      },
    });
  }, [motionOff]);

  return (
    <SceneViewport className="pointer-events-none -z-10">
      <div
        ref={boxRef}
        className={`size-full ${covered ? "" : "transition-opacity duration-[var(--duration-slow)] ease-entrance"} ${ready || covered ? "opacity-100" : "opacity-0"}`}
      />
    </SceneViewport>
  );
};
