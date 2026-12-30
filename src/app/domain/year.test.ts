import { describe, expect, it } from 'vitest';
import { formatLocalDate, toLocalDate } from './local-date';
import {
  addGoal,
  changeGoal,
  emptyYear,
  freeze,
  isReady,
  limits,
  parseYear,
  planningYear,
  removeGoal,
  setSlogan,
  Year,
} from './year';

function draft(): Year {
  let year = setSlogan(emptyYear(2027), ' Oser commencer petit ');
  year = addGoal(addGoal(year, 'a'), 'b');
  return changeGoal(year, 'a', { title: ' Courir ', lines: ['Deux fois par semaine ', '', ' '] });
}

describe('année', () => {
  it('se prépare dès novembre pour l’année suivante', () => {
    expect(planningYear(new Date(2026, 9, 31))).toBe(2026);
    expect(planningYear(new Date(2026, 10, 1))).toBe(2027);
    expect(planningYear(new Date(2027, 0, 1))).toBe(2027);
  });

  it('est prête avec un slogan et un objectif nommé', () => {
    expect(isReady(emptyYear(2027))).toBe(false);
    expect(isReady(setSlogan(draft(), '  '))).toBe(false);
    expect(isReady(removeGoal(draft(), 'a'))).toBe(false);
    expect(isReady(draft())).toBe(true);
  });

  it('garde le slogan sur une ligne et limite le nombre d’objectifs', () => {
    expect(setSlogan(draft(), 'Oser\ncommencer').slogan).toBe('Oser commencer');
    let year = emptyYear(2027);
    for (let i = 0; i < limits.goals; i++) year = addGoal(year, String(i));
    expect(() => addGoal(year, 'trop')).toThrow('too-many-goals');
  });

  it('est nettoyée puis figée', () => {
    expect(freeze(draft(), draft(), '2026-12-31')).toEqual({
      format: 1,
      year: 2027,
      slogan: 'Oser commencer petit',
      goals: [{ id: 'a', title: 'Courir', lines: ['Deux fois par semaine'] }],
      frozenOn: '2026-12-31',
    });
  });

  it('refuse tout changement après le gel', () => {
    const year = freeze(draft(), draft(), '2026-12-31');
    expect(() => setSlogan(year, 'Autre')).toThrow('frozen');
    expect(() => addGoal(year, 'c')).toThrow('frozen');
    expect(() => changeGoal(year, 'a', { title: 'Autre' })).toThrow('frozen');
    expect(() => removeGoal(year, 'a')).toThrow('frozen');
    expect(() => freeze(year, year, '2027-01-01')).toThrow('frozen');
  });

  it('refuse de figer une année incomplète ou différente de celle relue', () => {
    expect(() => freeze(emptyYear(2027), emptyYear(2027), '2027-01-01')).toThrow('incomplete');
    expect(() => freeze(setSlogan(draft(), 'Autre'), draft(), '2027-01-01')).toThrow(
      'changed-elsewhere',
    );
  });

  it('refuse une donnée illisible ou d’un format plus récent', () => {
    expect(parseYear(structuredClone(draft()))).toEqual(draft());
    const invalid = [null, 'texte', {}, { ...draft(), format: 2 }, { ...draft(), goals: [{ id: 'a' }] }];
    for (const value of [...invalid, { ...draft(), frozenOn: 'hier' }]) {
      expect(() => parseYear(value)).toThrow('invalid');
    }
  });
});

describe('date locale', () => {
  it('garde le jour du calendrier', () => {
    expect(toLocalDate(new Date(2027, 0, 1, 0, 5))).toBe('2027-01-01');
    expect(formatLocalDate('2027-01-01')).toBe('1er janvier 2027');
    expect(formatLocalDate('2026-12-31')).toBe('31 décembre 2026');
  });
});
