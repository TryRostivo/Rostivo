// 📖 Docs: obsidian/frontend/components/common.md → "HUD interface"

/** A word and, over it while it runs, its scrambled copy (`useScramble`) — the box keeps the word's width. */
export const ScrambleLabel = ({ text, scrambled }: { text: string; scrambled: string | null }) => (
  <span className="relative inline-block whitespace-nowrap">
    <span className={scrambled === null ? undefined : "opacity-0"}>{text}</span>
    {scrambled !== null && (
      <span aria-hidden="true" className="absolute inset-0 text-center">
        {scrambled}
      </span>
    )}
  </span>
);
