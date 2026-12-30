import { addDays, daysBetween, weekdayOf } from './local-date';
import { kinds, Year } from './year';

export interface Day {
  readonly date: string;
  readonly meters: number;
  /** Semaine à partir du lundi, 0 pour celle du 1er janvier. */
  readonly week: number;
  /** De 0 pour lundi à 6 pour dimanche. */
  readonly weekday: number;
}

/**
 * Tous les jours de l'année, et ceux qui la précèdent dans la semaine du 1er janvier si elle était déjà
 * figée. Un post encore plus ancien compte pour le premier jour montré.
 */
export function daysOf({ year, frozenOn, posts }: Year): readonly Day[] {
  const newYear = `${year}-01-01`;
  const monday = addDays(newYear, -weekdayOf(newYear));
  const start = frozenOn && frozenOn < newYear ? (frozenOn > monday ? frozenOn : monday) : newYear;
  const meters = new Map<string, number>();
  for (const post of posts) {
    const date = post.date < start ? start : post.date;
    meters.set(date, (meters.get(date) ?? 0) + kinds[post.kind].meters);
  }
  return Array.from({ length: daysBetween(start, `${year}-12-31`) + 1 }, (_, index) => {
    const date = addDays(start, index);
    const position = daysBetween(monday, date);
    return {
      date,
      meters: meters.get(date) ?? 0,
      week: Math.floor(position / 7),
      weekday: position % 7,
    };
  });
}

/** Nombre de semaines où au moins un post a été fait. */
export function activeWeeks(days: readonly Day[]) {
  return new Set(days.filter(({ meters }) => meters > 0).map(({ week }) => week)).size;
}
