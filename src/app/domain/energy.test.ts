import { describe, expect, it } from 'vitest';
import { dayIndex, lastOvertaken, risesOf } from './energy';
import { emptyGoal, emptyYear, Kind, Post } from './year';

let count = 0;
const post = (goalId: string, date: string, kind: Kind): Post => {
  return { id: `${++count}`, goalId, date, kind, text: 'note', photoId: null, kept: false };
};
const yearWith = (posts: Post[], year = 2027) => ({
  ...emptyYear(year),
  goals: ['a', 'b', 'c'].map((id) => ({ ...emptyGoal(id), title: id })),
  frozenOn: `${year - 1}-12-20`,
  posts,
});

describe('énergie', () => {
  it('cumule les mètres jour après jour, dans l’ordre des objectifs', () => {
    const [a, b] = risesOf(
      yearWith([
        post('a', '2027-01-03', 'step'),
        post('a', '2026-12-28', 'small'),
        post('a', '2027-01-03', 'thought'),
      ]),
    );
    expect(a.altitudes.slice(0, 4)).toEqual([20, 20, 90, 90]);
    expect(a.altitudes).toHaveLength(365);
    expect(a.altitudes.at(-1)).toBe(90);
    expect(b.altitudes.at(-1)).toBe(0);
  });

  it('compte le 29 février', () => {
    expect(risesOf(yearWith([], 2028))[0].altitudes).toHaveLength(366);
    expect(dayIndex('2028-12-31', 2028)).toBe(365);
  });

  it('ramène une date hors de l’année à ses bords', () => {
    expect(dayIndex('2026-12-31', 2027)).toBe(0);
    expect(dayIndex('2027-02-01', 2027)).toBe(31);
    expect(dayIndex('2028-01-05', 2027)).toBe(364);
  });

  it('retrouve le dernier dépassement encore vrai', () => {
    const rises = risesOf(
      yearWith([
        post('b', '2027-01-05', 'step'),
        post('c', '2027-01-06', 'small'),
        post('a', '2027-02-01', 'milestone'),
        post('c', '2027-03-01', 'milestone'),
      ]),
    );
    const [a, b, c] = rises;
    expect(lastOvertaken(rises, a, '2027-02-10', 2027)).toEqual({ title: 'b', date: '2027-02-01' });
    expect(lastOvertaken(rises, c, '2027-03-02', 2027)).toEqual({ title: 'a', date: '2027-03-01' });
    // Repassé derrière, ou devant un objectif à peine commencé : rien à raconter.
    expect(lastOvertaken(rises, b, '2027-03-02', 2027)).toBeUndefined();
    expect(lastOvertaken(rises, b, '2027-01-10', 2027)).toBeUndefined();
  });
});
