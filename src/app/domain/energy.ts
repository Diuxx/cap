import { addDays, daysBetween } from './local-date';
import { kinds, planOf, Year } from './year';

/** En dessous, un objectif n'est pas assez lancé pour que le dépasser veuille dire quelque chose. */
const launchedAltitude = 40;

export interface Rise {
  readonly id: string;
  readonly title: string;
  /** Altitude à la fin de chaque jour de l'année. */
  readonly altitudes: readonly number[];
}

/** Ce que chaque objectif a gagné au fil de l'année. Un post d'avant le 1er janvier compte dès ce jour. */
export function risesOf(year: Year): readonly Rise[] {
  const newYear = `${year.year}-01-01`;
  const dayCount = daysBetween(newYear, `${year.year}-12-31`) + 1;
  return planOf(year).goals.map(({ id, title }) => {
    const gains = new Array<number>(dayCount).fill(0);
    for (const post of year.posts) {
      if (post.goalId === id)
        gains[Math.max(0, daysBetween(newYear, post.date))] += kinds[post.kind].meters;
    }
    let altitude = 0;
    return { id, title, altitudes: gains.map((gain) => (altitude += gain)) };
  });
}

/** Rang du jour dans l'année, à partir de 0, ramené à ses bords. */
export function dayIndex(date: string, year: number) {
  const newYear = `${year}-01-01`;
  return Math.min(daysBetween(newYear, `${year}-12-31`), Math.max(0, daysBetween(newYear, date)));
}

/** Le dernier objectif que `rise` a dépassé et qui est resté derrière, avec la date du dépassement. */
export function lastOvertaken(rises: readonly Rise[], rise: Rise, today: string, year: number) {
  const last = dayIndex(today, year);
  const isAhead = (other: Rise, day: number) => rise.altitudes[day] > other.altitudes[day];
  const behind = rises
    .filter((other) => isAhead(other, last))
    .sort((a, b) => b.altitudes[last] - a.altitudes[last]);
  for (let day = last; day > 0; day--) {
    const overtaken = behind.find(
      (other) =>
        other.altitudes[day] >= launchedAltitude && !isAhead(other, day - 1) && isAhead(other, day),
    );
    if (overtaken) return { title: overtaken.title, date: addDays(`${year}-01-01`, day) };
  }
  return undefined;
}
