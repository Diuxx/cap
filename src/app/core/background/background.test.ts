import { describe, expect, it } from 'vitest';
import { eventPeriods, LAST_KNOWN_YEAR, SCENE_NAMES, sceneFor, SEASON_PERIODS } from './calendar.js';
import { SCENES } from './scenes.js';

const on = (year: number, month: number, day: number, events = true) =>
  sceneFor(new Date(year, month - 1, day, 12), { events });

// Les règles détaillées du calendrier sont testées dans Pécule, d'où viennent ces fichiers.
describe('fond animé', () => {
  it('suit la saison, sauf pendant une fête', () => {
    expect(on(2027, 1, 2)).toBe('winter');
    expect(on(2026, 12, 31)).toBe('new-year');
    expect(on(2027, 1, 1)).toBe('new-year');
    expect(on(2026, 12, 31, false)).toBe('winter');
  });

  it('a un dessin et une période pour chaque scène', () => {
    const names = Object.keys(SCENE_NAMES).sort();
    const periods = { ...SEASON_PERIODS, ...eventPeriods(new Date(2026, 11, 24)) };
    expect(Object.keys(SCENES).sort()).toEqual(names);
    expect(Object.keys(periods).sort()).toEqual(names);
  });

  it('connaît les fêtes mobiles de l’année prochaine', () => {
    expect(LAST_KNOWN_YEAR, 'Compléter MOVABLE_EVENTS dans calendar.js').toBeGreaterThan(
      new Date().getFullYear(),
    );
  });
});
