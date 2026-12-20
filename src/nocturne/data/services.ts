export const SERVICES_TITLE = { kicker: 'The', lines: ['League', 'Engine'] } as const;
export interface ServiceCard {
  no: string;
  title: string;
  text: string;
  tags: string;
  col: number;
}
export const SERVICE_CARDS: readonly ServiceCard[] = [
  {
    no: '01',
    title: 'Trader pool',
    text: 'Public Lighter accounts on Robinhood Chain qualify on activity, equity and trading history.',
    tags: '150 target · Thursday',
    col: 0,
  },
  {
    no: '02',
    title: 'Private draft',
    text: 'A private entry commits your five picks and captain before the reveal.',
    tags: '100 credits · 5 picks',
    col: 2,
  },
  {
    no: '03',
    title: 'Weekly score',
    text: 'Fills, funding and hourly positions feed a score for each trader in your lineup.',
    tags: 'Lighter · 7 days',
    col: 1,
  },
  {
    no: '04',
    title: 'Score proofs',
    text: 'Check a wallet against the weekly Merkle root. It needs at least three of five signatures.',
    tags: 'Robinhood Chain · 18h challenge',
    col: 4,
  },
  {
    no: '05',
    title: 'Tap-in',
    text: 'Follow a trader’s fills and review a position with your own budget and limits.',
    tags: 'Optional · Review only',
    col: 3,
  },
];
