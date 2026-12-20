// 📖 Docs: obsidian/frontend/components/common.md → "HUD interface"

const TURN = { down: 0, left: 90, right: -90 } as const;

/**
 * The site's arrow: a blade of two facets, one lit and one in shade, in the text's colour, and a small signal
 * yellow one behind it, cut the same way. Drawn in a 44-unit box, inside the svg of the cell it stands in (the
 * lift's plate, the carousel's buttons); `scale` shrinks it about the box's middle (the plate's is a little smaller);
 * `accent`: the small one's fill (the carousel's, on paper, grey).
 */
export const ArrowMark = ({ to, scale = 1, accent = "fill-signal" }: { to: keyof typeof TURN; scale?: number; accent?: string }) => (
  <g transform={`rotate(${TURN[to]} 22 22) translate(22 22) scale(${scale}) translate(-22 -22)`}>
    <path d="M21.65 38V22.5L7.5 9.5z" fill="currentColor" />
    <path d="M22.35 38V22.5L36.5 9.5z" fill="currentColor" fillOpacity="0.6" />
    <g className={accent}>
      <path d="M22 18.6V12.2L16.8 7.2z" />
      <path d="M22 18.6V12.2L27.2 7.2z" fillOpacity="0.78" />
    </g>
  </g>
);
