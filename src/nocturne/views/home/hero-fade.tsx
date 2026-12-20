"use client";

// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The hero's interface"

import { useState, type ReactNode } from "react";

import { SpringTrigger } from "@/components/animation/springs/spring-trigger";

interface HeroFadeProps {
  children: ReactNode;
  /** The box, which also drives the fade: its scroll up to its middle is the whole run. */
  className: string;
  /** Gone after this part of the run (0–1). */
  by: number;
}

/** Fades what is in it as the hero scrolls away; once it is gone it can't be clicked or focused either. */
export const HeroFade = ({ children, className, by }: HeroFadeProps) => {
  const [gone, setGone] = useState(false);
  return (
    <SpringTrigger
      className={className}
      innerClassName="relative size-full"
      start="top top"
      end="center top"
      from={{ opacity: 1 }}
      to={{ opacity: 1 - 1 / by }}
      onChange={({ progress }) => setGone(progress >= by)}
      inert={gone}
    >
      {children}
    </SpringTrigger>
  );
};
