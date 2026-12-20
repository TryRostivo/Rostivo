"use client";

// 📖 Docs: obsidian/frontend/components/common.md → "ScrollMark"

import { useEffect, useRef } from "react";
import { useScroll } from "@/hooks/smooth-scroll/use-scroll";

/** The blade (stretched to the mark's length): pointed at both ends, a little uneven, its ridge off the middle. */
const BLADE = {
  lit: "M4 0C1.9 13 1 31 1.2 48C1.4 67 2.3 86 4 100L4.4 47Z",
  shade: "M4 0C6.1 12 7 30 6.8 47C6.6 68 5.7 86 4 100L4.4 47Z",
  edge: "M4 0C1.9 13 1 31 1.2 48C1.4 67 2.3 86 4 100C5.7 86 6.6 68 6.8 47C7 30 6.1 12 4 0Z",
  glint: "M3.3 10C2.5 18 2.2 26 2.2 33",
};

/** Where the page is paper-white (`data-scroll-light` on it), and how finely the mark looks under itself (px). */
const LIGHT = "[data-scroll-light]";
const STEP = 6;

/**
 * The page's scrollbar with a mouse, after santionispirits': one slim blade at the right edge, no track — and,
 * as theirs, its colour is the ground's under it: on the dark, two light grey facets (lit and in shade, as the
 * site's arrow and crystals are) with a glint; over the paper (`data-scroll-light`), ink. Where the
 * paper's edge crosses it, it changes right along that edge (the ink copy is clipped to the paper's stretch,
 * found by hit-testing down the mark: slanted edges too). It follows the smooth scroll (Lenis) and can be
 * dragged. Styles: `.scroll-mark` in globals.css (the system's own bar is hidden there); touch keeps the system's.
 */
export function ScrollMark() {
  const lenis = useScroll((state) => state.lenis);
  const box = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLSpanElement>(null);
  const ink = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const el = thumb.current, track = box.current, inkEl = ink.current;
    if (!el || !track || !inkEl) return;
    let shown = "", at = "", cut = "";
    // is the page paper-white at this height, beside the mark? (the mark itself is looked through)
    const lightAt = (x: number, y: number) => {
      for (const hit of document.elementsFromPoint(x, y)) {
        if (track.contains(hit)) continue;
        return hit.closest(LIGHT) !== null;
      }
      return false;
    };
    // the paper's stretch along the mark (one: the page has no two papers a mark's length apart)
    const tone = () => {
      const r = el.getBoundingClientRect();
      const near = [...document.querySelectorAll(LIGHT)].some((p) => {
        const q = p.getBoundingClientRect();
        return q.bottom > r.top && q.top < r.bottom && q.right > r.left;
      });
      let next = "inset(100% 0 0 0)";
      if (near) {
        const x = r.left + r.width / 2, n = Math.max(2, Math.ceil(r.height / STEP));
        const ys = Array.from({ length: n + 1 }, (_, i) => r.top + (r.height * i) / n);
        const lit = ys.map((y) => lightAt(x, y));
        const a = lit.indexOf(true), b = lit.lastIndexOf(true);
        if (a >= 0) {
          // (each edge found to the pixel between the samples)
          const edge = (lo: number, hi: number, want: boolean) => {
            while (hi - lo > 1) {
              const mid = (lo + hi) / 2;
              if (lightAt(x, mid) === want) hi = mid;
              else lo = mid;
            }
            return hi;
          };
          const top = a > 0 ? edge(ys[a - 1], ys[a], true) : r.top;
          const bottom = b < n ? r.bottom - edge(ys[b], ys[b + 1], false) : 0;
          next = `inset(${Math.max(top - r.top, 0).toFixed(1)}px 0 ${Math.max(bottom, 0).toFixed(1)}px 0)`;
        }
      }
      if (next !== cut) inkEl.style.clipPath = cut = next;
    };
    const room = () => Math.max(track.clientHeight - el.offsetHeight, 1);
    const limit = () => lenis?.limit ?? document.documentElement.scrollHeight - window.innerHeight;
    const now = () => lenis?.animatedScroll ?? window.scrollY;
    // (written only when it changes, on this one small element)
    const place = () => {
      const max = limit();
      const vis = max > 1 ? "" : "hidden";
      if (vis !== shown) track.style.visibility = shown = vis;
      const y = `translateY(${((Math.min(Math.max(now() / Math.max(max, 1), 0), 1)) * room()).toFixed(1)}px)`;
      if (y !== at) el.style.transform = at = y;
      tone();
    };
    // dragging it scrolls the page by as much as the mark moves along its way
    let from: { y: number; scroll: number } | null = null;
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      el.dataset.drag = "";
      from = { y: e.clientY, scroll: now() };
    };
    const move = (e: PointerEvent) => {
      if (!from) return;
      const y = from.scroll + ((e.clientY - from.y) * limit()) / room();
      if (lenis) lenis.scrollTo(y, { immediate: true });
      else window.scrollTo(0, y);
    };
    const up = () => {
      from = null;
      delete el.dataset.drag;
    };
    const unsub = lenis?.on("scroll", place);
    window.addEventListener("scroll", place, { passive: true });
    window.addEventListener("resize", place);
    const grow = new ResizeObserver(place);
    grow.observe(document.body);
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    place();
    return () => {
      unsub?.();
      window.removeEventListener("scroll", place);
      window.removeEventListener("resize", place);
      grow.disconnect();
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    };
  }, [lenis]);

  return (
    <div ref={box} aria-hidden="true" className="scroll-mark">
      <span
        ref={thumb}
        className="scroll-mark-thumb opacity-85 transition-opacity duration-[var(--duration-fast)] ease-entrance hover:opacity-100 data-drag:opacity-100"
      >
        <svg viewBox="0 0 8 100" preserveAspectRatio="none" className="block size-full overflow-visible">
          <path d={BLADE.lit} className="fill-background" />
          <path d={BLADE.lit} className="fill-foreground" fillOpacity={0.78} />
          <path d={BLADE.shade} className="fill-background" />
          <path d={BLADE.shade} className="fill-foreground" fillOpacity={0.48} />
          <path d={BLADE.glint} className="fill-none stroke-foreground" strokeOpacity={1} strokeWidth={1} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          <path d={BLADE.edge} className="fill-none stroke-background" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        </svg>
        {/* the same blade in ink, shown only over the paper */}
        <svg ref={ink} viewBox="0 0 8 100" preserveAspectRatio="none" className="absolute inset-0 block size-full overflow-visible" style={{ clipPath: "inset(100% 0 0 0)" }}>
          <path d={BLADE.lit} className="fill-background" />
          <path d={BLADE.lit} className="fill-foreground" fillOpacity={0.2} />
          <path d={BLADE.shade} className="fill-background" />
          <path d={BLADE.glint} className="fill-none stroke-foreground" strokeOpacity={0.8} strokeWidth={1} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          <path d={BLADE.edge} className="fill-none stroke-background" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        </svg>
      </span>
    </div>
  );
}
