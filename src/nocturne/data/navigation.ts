export interface NavLink {
  label: string;
  id: string;
}
export const NAV_LINKS: readonly NavLink[] = [
  { label: 'How to play', id: 'league' },
  { label: 'Scoring', id: 'scoring' },
  { label: 'Technology', id: 'technology' },
  { label: 'Rulebook', id: 'rules' },
];
export const NAV_ACTION: NavLink = { label: 'Dashboard', id: '/dashboard' };
