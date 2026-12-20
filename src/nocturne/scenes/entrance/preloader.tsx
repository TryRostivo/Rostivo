"use client";

// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The entrance"

import { useEffect, useRef, useState } from "react";

import { useScroll } from "@/hooks/smooth-scroll/use-scroll";
import { useMotionOff } from "@/hooks/use-motion-off";

import { entranceClock, onPageLoaded, useEntrance, type Stage } from "./entrance";
import { createPicture, LOGO_MOON } from "./picture";
import { playPicture, type Player } from "./player";
import { ENTRANCE, type FromPicture, type ToPicture, type View } from "./timeline";

declare global {
  interface Window {
    /** Set once this code is here: the flag script's timer leaves the cover to it. */
    __entrance?: boolean;
  }
}

/** The page opens without the show if it has not loaded by then (ms). */
const PATIENCE = 12000;
/** Reduced motion: the still picture stays at least this long (ms). */
const STILL = 700;
/** After it the consent banner has faded in (ms, over --duration-slow). */
const BANNER = 1300;

/** The box, its pixel density, and the logo's moon on the screen — where the drawn one lands. */
function measure(box: HTMLElement): View {
  const r = document.querySelector("[data-logo] svg")?.getBoundingClientRect();
  const u = (r?.height ?? 16) / 100; // (its box is 100 units high; the moon stands 105.4 in)
  const logo = { x: (r?.left ?? 0) + (105.4 + LOGO_MOON.x) * u, y: (r?.top ?? 0) + LOGO_MOON.y * u, r: LOGO_MOON.r * u };
  return { w: box.clientWidth, h: box.clientHeight, dpr: Math.min(window.devicePixelRatio || 1, 2), logo, corner: { x: r?.left ?? 0, y: r?.top ?? 0 } };
}

/** The picture in a worker where a canvas can move into one, else here. */
function start(canvas: HTMLCanvasElement, view: View, onEpoch: (epoch: number) => void): Player | null {
  if ("transferControlToOffscreen" in canvas && typeof Worker !== "undefined") {
    const worker = new Worker(new URL("./picture.worker.ts", import.meta.url), { type: "module" });
    const post = (message: ToPicture, transfer: Transferable[] = []) => worker.postMessage(message, transfer);
    worker.onmessage = ({ data }: MessageEvent<FromPicture>) => onEpoch(data.epoch);
    const offscreen = canvas.transferControlToOffscreen();
    post({ type: "start", canvas: offscreen, view }, [offscreen]);
    return {
      resize: (next) => post({ type: "view", view: next }),
      loaded: (part) => post({ type: "loaded", part }),
      stop: () => worker.terminate(),
    };
  }
  const g = canvas.getContext("2d"), sheet = document.createElement("canvas").getContext("2d");
  return g && sheet ? playPicture(g, sheet, view, onEpoch) : null;
}

/**
 * The loading and the way into the hero: a cover over the page, server-rendered (shown only under the flag
 * script's mark), on it the picture; it opens as the moon's disc, and the 3D scene and the interface behind
 * it play their part by the same clock (`entranceClock`, `useEntrance`). The page does not scroll meanwhile.
 */
export const Preloader = () => {
  const box = useRef<HTMLDivElement>(null);
  const motionOff = useMotionOff();
  const [first] = useState(() => ({ motionOff })); // (decided once: the show is not restarted by a setting)

  useEffect(() => {
    const node = box.current, html = document.documentElement;
    if (!node || html.dataset.entrance !== "wait") return;
    window.__entrance = true;
    const { stop: lock, start: unlock } = useScroll.getState();
    const { setStage } = useEntrance.getState();
    const restoration = history.scrollRestoration;
    history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
    lock();
    setStage("wait");

    const canvas = document.createElement("canvas");
    canvas.className = "absolute inset-0 size-full";
    node.append(canvas);
    const timers: ReturnType<typeof setTimeout>[] = [];
    const after = (ms: number, f: () => void) => timers.push(setTimeout(f, ms));
    let player: Player | null = null;
    let raf = 0;
    let over = false;

    /** The page is the visitor's. `fade`: the cover goes by itself (no window has opened). */
    const finish = (fade: boolean) => {
      if (over) return;
      over = true;
      unlock();
      history.scrollRestoration = restoration;
      setStage("done");
      html.dataset.entrance = fade ? "fade" : "end";
      after(BANNER, () => {
        player?.stop();
        canvas.remove();
        delete html.dataset.entrance;
      });
    };

    const begun = performance.now();
    if (first.motionOff) {
      const g = canvas.getContext("2d"), sheet = document.createElement("canvas").getContext("2d");
      if (g && sheet) {
        const picture = createPicture(g, sheet);
        picture.resize(measure(node));
        picture.still();
      }
    } else {
      entranceClock.wait();
      player = start(canvas, measure(node), (epoch) => {
        if (over) return;
        entranceClock.run(epoch);
        const marks: [number, Stage][] = [[ENTRANCE.go[1], "frame"], [ENTRANCE.ui, "ui"]];
        const step = () => {
          const t = entranceClock.time() ?? ENTRANCE.end;
          if (t > ENTRANCE.near[0]) html.dataset.entrance = "run"; // (the picture is drawn: the cover itself clears)
          while (marks.length && t >= marks[0][0]) setStage(marks.shift()![1]);
          if (t >= ENTRANCE.end) finish(false);
          else raf = requestAnimationFrame(step);
        };
        step();
      });
    }

    const giveUp = () => {
      entranceClock.stop();
      finish(true);
    };
    const off = onPageLoaded((part) => {
      if (part === null) giveUp();
      else if (player) player.loaded(part);
      else if (part >= 1) after(Math.max(0, STILL - (performance.now() - begun)), giveUp);
    });
    after(PATIENCE, () => entranceClock.time() === -1 && giveUp());

    const size = new ResizeObserver(() => player?.resize(measure(node)));
    size.observe(node);
    return () => {
      size.disconnect();
      off();
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      player?.stop();
      canvas.remove();
      entranceClock.stop();
      history.scrollRestoration = restoration;
      if (!over) unlock();
      setStage("off");
      // (a remount — React's double effects in development — starts over; a real unmount leaves no cover)
      html.dataset.entrance = "wait";
      queueMicrotask(() => !node.isConnected && delete html.dataset.entrance);
    };
  }, [first]);

  return <div ref={box} data-preloader="" aria-hidden="true" className="preloader" />;
};
