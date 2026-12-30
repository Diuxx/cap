import { describe, expect, it } from 'vitest';
import { activeWeeks, daysOf } from './calendar';
import { emptyYear, Kind, Year } from './year';

const year = (number: number, frozenOn: string, posts: readonly [string, Kind][] = []): Year => ({
  ...emptyYear(number),
  frozenOn,
  posts: posts.map(([date, kind], index) => {
    return { id: String(index), goalId: 'a', kind, date, text: 'x', photoId: null, kept: false };
  }),
});

describe('calendrier', () => {
  it('range chaque jour dans sa semaine, lundi en premier', () => {
    const days = daysOf(year(2027, '2027-01-05'));
    expect(days).toHaveLength(365);
    // Le 1er janvier 2027 est un vendredi.
    expect(days[0]).toEqual({ date: '2027-01-01', meters: 0, week: 0, weekday: 4 });
    expect(days[3]).toMatchObject({ date: '2027-01-04', week: 1, weekday: 0 });
    // Les changements d'heure ne décalent rien.
    expect(days.find(({ date }) => date === '2027-03-29')).toMatchObject({ week: 13, weekday: 0 });
    expect(days.at(-1)).toMatchObject({ date: '2027-12-31', week: 52, weekday: 4 });
    expect(daysOf(year(2028, '2028-01-01'))).toHaveLength(366);
  });

  it('montre les jours d’avant le 1er janvier dans la même semaine', () => {
    const days = daysOf(year(2027, '2026-12-30', [['2026-12-30', 'small']]));
    expect(days[0]).toEqual({ date: '2026-12-30', meters: 20, week: 0, weekday: 2 });
    const early = daysOf(year(2027, '2026-11-15', [['2026-11-20', 'small']]));
    expect(early[0]).toMatchObject({ date: '2026-12-28', meters: 20 });
  });

  it('additionne un jour et compte les semaines actives', () => {
    const days = daysOf(
      year(2027, '2026-12-30', [
        ['2026-12-31', 'thought'],
        ['2027-01-03', 'step'],
        ['2027-01-03', 'small'],
        ['2027-01-04', 'small'],
      ]),
    );
    expect(days.find(({ date }) => date === '2027-01-03')?.meters).toBe(80);
    expect(activeWeeks(days)).toBe(2);
  });
});
