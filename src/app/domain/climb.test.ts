import { describe, expect, it } from 'vitest';
import {
  altitudeByWeek,
  altitudeOf,
  findMemory,
  lastLandmark,
  newestFirst,
  nextLandmark,
  progressToNext,
  weekOf,
} from './climb';
import { Kind, Post } from './year';

const post = (id: string, date: string, kind: Kind = 'small', text = 'note'): Post => {
  return { id, date, kind, text, goalId: 'a', photoId: null, kept: false };
};

describe('ascension', () => {
  it('additionne les mètres et situe les repères', () => {
    const posts = [post('1', '2027-01-01', 'thought'), post('2', '2027-01-02', 'milestone')];
    expect(altitudeOf(posts)).toBe(160);
    expect(lastLandmark(129)).toBeUndefined();
    expect(lastLandmark(130)?.name).toBe('Butte Montmartre');
    expect(nextLandmark(130)?.name).toBe('Tour Eiffel');
    expect(progressToNext(65)).toBe(0.5);
    expect(progressToNext(230)).toBe(0.5);
    expect(progressToNext(9000)).toBe(1);
  });

  it('range du plus récent au plus ancien', () => {
    const posts = [post('1', '2027-01-02'), post('2', '2027-01-05'), post('3', '2027-01-02')];
    expect(newestFirst(posts).map(({ id }) => id)).toEqual(['2', '3', '1']);
  });

  it('ne rappelle qu’une note écrite il y a plus de 90 jours', () => {
    const posts = [
      post('1', '2027-01-01'),
      post('2', '2027-01-02', 'small', ''),
      post('3', '2027-04-02'),
    ];
    expect(findMemory(posts, '2027-04-01')).toBeUndefined();
    expect(findMemory(posts, '2027-04-10')?.id).toBe('1');
  });

  it('compte par semaine, y compris aux bords de l’année et au changement d’heure', () => {
    expect(weekOf('2026-12-30', 2027)).toBe(0);
    expect(weekOf('2027-01-07', 2027)).toBe(0);
    expect(weekOf('2027-01-08', 2027)).toBe(1);
    expect(weekOf('2027-04-02', 2027)).toBe(13);
    expect(weekOf('2028-12-31', 2028)).toBe(52);
    const weeks = altitudeByWeek([post('1', '2027-01-08'), post('2', '2027-01-09', 'step')], 2027);
    expect(weeks).toHaveLength(53);
    expect(weeks[1]).toBe(80);
  });
});
