/** Date du calendrier de l'utilisateur, au format AAAA-MM-JJ. */
export function toLocalDate(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** « 1er janvier 2027 » pour « 2027-01-01 », sans passer par UTC, qui pourrait changer le jour. */
export function formatLocalDate(localDate: string) {
  const [year, month, day] = localDate.split('-').map(Number);
  return new Date(year, month - 1, day)
    .toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
    .replace(/^1 /, '1er ');
}
