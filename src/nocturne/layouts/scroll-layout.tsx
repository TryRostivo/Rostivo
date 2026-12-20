'use client';

import { useEffect } from 'react';
import Lenis from 'lenis';

import { useScroll } from '@/hooks/smooth-scroll/use-scroll';
import { scrollTo } from '@/utils/scroll-to';
import { useShallow } from 'zustand/react/shallow';
import { ScrollMark } from '@/components/ui/scroll-mark';

export const scrollSpeed = { current: 1 };

export function ScrollLayout({ children }: { children: React.ReactNode }) {
  // Server-safe rendering
  return (
    <div className="scroll-layout">
      {/* Static content that can be rendered on server */}
      <div className="scroll-layout-content">{children}</div>

      {/* Client-only functionality */}
      <ScrollController />
      <ScrollMark />
    </div>
  );
}

function ScrollController() {
  const isEnableScroll = useScroll((state) => state.isEnableScroll);
  const [lenis, setLenis] = useScroll(useShallow((state) => [state.lenis, state.setLenis]));
  const pathname = location.pathname + location.hash;
  // The section to land on, read from the address — derived, not stored, so
  // it can't fall out of step with the route.
  const hash = pathname.includes('#') ? (pathname.split('#').pop() ?? '') : '';

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.scrollTo(0, 0);
    // one smooth scroll for the whole page: every block (the 3D panels too) moves with it, at its speed
    const lenis = new Lenis({
      smoothWheel: true,
      lerp: 0.075,
      // a finger scrolls through Lenis too, in the same frame the 3D picture is drawn: with the phone's own
      // scroll the page moved on the compositor while the fixed canvas drew each frame for where it had been
      // a frame before, and every panel, frame and line slid against the text by tens of px in a fling
      syncTouch: true,
    });
    (window as typeof window & { lenis: Lenis }).lenis = lenis;
    setLenis(lenis);

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    return () => {
      // Cancel the loop before destroying Lenis — otherwise it keeps calling
      // `raf` on a destroyed instance after unmount/HMR.
      cancelAnimationFrame(rafId);
      lenis.destroy();
      setLenis(null);
    };
  }, [setLenis]);

  useEffect(() => {
    if (isEnableScroll) {
      lenis?.start();
      enableNativeScroll(true);
    } else {
      lenis?.stop();
      enableNativeScroll(false);
    }
  }, [isEnableScroll, lenis]);

  useEffect(() => {
    if (lenis && hash) {
      setTimeout(() => {
        scrollTo(hash, true);
      }, 300);
    }
  }, [lenis, hash]);

  return null; // This component doesn't render anything visible
}

const enableNativeScroll = (value: boolean) => {
  if (typeof document === 'undefined') return;
  if (!document) return;
  const html = document.documentElement;
  if (!html) return;
  if (!value) {
    html.style.overflow = 'hidden';
  } else {
    html.style.removeProperty('overflow');
  }
};
