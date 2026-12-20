// Five attesters, a binary tree of score leaves and a shared weekly root.
export type El = 'root' | 'H' | 'attester' | 'leaf';
export const CPK = {
  root: { r: 0.62, c: '#ffc266' },
  H: { r: 0.16, c: '#a8a890' },
  attester: { r: 0.38, c: '#fbcf84' },
  leaf: { r: 0.25, c: '#79b3b3' },
};
export function molecule(row: string) {
  const atoms: { el: El; p: [number, number, number] }[] = [{ el: 'root', p: [0, 0, 0] }],
    bonds: [number, number, number][] = [];
  const count = row === 'week' ? 5 : 8;
  for (let i = 0; i < count; i++) {
    const a = (i * Math.PI * 2) / count;
    atoms.push({ el: 'attester', p: [Math.cos(a) * 2.9, Math.sin(a * 2) * 1.65, Math.sin(a) * 2.9] });
    bonds.push([0, i + 1, 1]);
  }
  for (let i = 0; i < count; i++)
    for (const n of [-1, 1]) {
      const a = (i * Math.PI * 2) / count + n * 0.23;
      const el = i % 2 ? 'H' : 'leaf';
      atoms.push({ el, p: [Math.cos(a) * 4.15, Math.sin(a * 2) * 2.1 + n * 1.3, Math.sin(a) * 4.15] });
      bonds.push([i + 1, atoms.length - 1, 1]);
    }
  return { atoms, bonds };
}
export const COL_T = 2.8,
  HANDOFF_T = 4.2,
  CYCLE_T = COL_T * 12 + HANDOFF_T;
export const timing = (time: number) => {
  const k = time % CYCLE_T;
  return {
    column: Math.min(11, Math.floor(k / COL_T)),
    local: k >= COL_T * 12 ? k - COL_T * 12 : k % COL_T,
    handoff: Math.max(0, (k - COL_T * 12) / HANDOFF_T),
    swap: k >= COL_T * 12,
    progress: k / CYCLE_T,
  };
};
