const dayDuration = 24 * 60 * 60 * 1000;

/** Date du calendrier de l'utilisateur, au format AAAA-MM-JJ. */
export function toLocalDate(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Vrai pour un jour qui existe : « 2027-02-30 » est refusé. */
export function isLocalDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(value);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
}

/** Nombre de jours entre deux dates. Le calcul en UTC évite les jours de 23 ou 25 heures. */
export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / dayDuration);
}

export function addDays(localDate: string, days: number) {
  return new Date(Date.parse(localDate) + days * dayDuration).toISOString().slice(0, 10);
}

/** Jour de la semaine, de 0 pour lundi à 6 pour dimanche. */
export function weekdayOf(localDate: string) {
  return (new Date(Date.parse(localDate)).getUTCDay() + 6) % 7;
}

/** « 1er janvier 2027 » pour « 2027-01-01 », sans passer par UTC, qui pourrait changer le jour. */
export function formatLocalDate(localDate: string, { withYear = true } = {}) {
  const [year, month, day] = localDate.split('-').map(Number);
  return new Date(year, month - 1, day)
    .toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: withYear ? 'numeric' : undefined,
    })
    .replace(/^1 /, '1er ');
}

export function formatRecentDate(localDate: string, today: string) {
  const days = daysBetween(localDate, today);
  if (days <= 0) return 'aujourd’hui';
  if (days === 1) return 'hier';
  if (days < 7) return `il y a ${days} jours`;
  return `le ${formatLocalDate(localDate, { withYear: localDate.slice(0, 4) !== today.slice(0, 4) })}`;
}

/** « jeudi 31 décembre », avec l'année sur demande. */
export function formatDay(localDate: string, { withYear = false } = {}) {
  const [year, month, day] = localDate.split('-').map(Number);
  const weekday = new Date(year, month - 1, day).toLocaleDateString('fr-FR', { weekday: 'long' });
  return `${weekday} ${formatLocalDate(localDate, { withYear })}`;
}
