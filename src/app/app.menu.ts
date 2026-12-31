export const menu = [
  { path: '/fil', icon: 'house', label: 'Fil' },
  { path: '/objectifs', icon: 'layers', label: 'Objectifs' },
  { path: '/poster', icon: 'plus', label: 'Poster' },
  { path: '/note', icon: 'book-open', label: 'Note' },
  { path: '/annee', icon: 'activity', label: 'Année' },
] as const;

/** Avant le gel : le journal ne dépend pas de l'année et reste accessible. */
export const draftMenu = [
  { path: '/preparer', icon: 'layers', label: 'Préparer' },
  { path: '/note', icon: 'book-open', label: 'Note' },
] as const;
