/** Template reference geometry for the entrance. The fluid grid uses the same slot proportions at 1440 × 900. */
export const PANELS = {
  deck: { x: 24, y: 76, w: 700, h: 470, tag: '01 / Score engine', name: 'Engine' },
  lens: { x: 740, y: 76, w: 380, h: 470, tag: '02 / Trader', name: 'Profile' },
  mol: { x: 1136, y: 76, w: 280, h: 470, tag: '03 / Robinhood Chain', name: 'Verification' },
  dose: { x: 24, y: 560, w: 520, h: 316, tag: '04 / Performance', name: 'Score' },
  run: { x: 560, y: 560, w: 560, h: 316, tag: '05 / Schedule', name: 'Season' },
  inc: { x: 1136, y: 560, w: 280, h: 316, tag: '06 / Lineup', name: 'Draft' },
} as const;
export type PanelId = keyof typeof PANELS;
