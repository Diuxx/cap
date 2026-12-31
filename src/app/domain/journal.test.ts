import { describe, expect, it } from 'vitest';
import {
  checkNewPassword,
  mergeNotes,
  notesOfYear,
  parseNotes,
  replaceYear,
  restoreNotes,
  toPlainText,
  writeNote,
  writtenDays,
} from './journal';

const day = '2027-06-18';

describe('notes du journal', () => {
  it('retire un jour vidé et trie du plus récent au plus ancien', () => {
    const notes = writeNote(writeNote({}, '2026-12-31', 'Avant'), day, 'Après');
    expect(writtenDays(notes)).toEqual([day, '2026-12-31']);
    expect(writeNote(notes, day, ' \n ')).toEqual({ '2026-12-31': 'Avant' });
    expect(notesOfYear(notes, 2027)).toEqual({ [day]: 'Après' });
    expect(replaceYear(notes, 2027, {})).toEqual({ '2026-12-31': 'Avant' });
  });

  it('exige un mot de passe long et confirmé', () => {
    expect(checkNewPassword('trop court', 'trop court')).toContain('12 caractères');
    expect(checkNewPassword('une phrase secrète', 'une phrase secrete')).toContain('différentes');
    expect(checkNewPassword('une phrase secrète', 'une phrase secrète')).toBe('');
  });

  it('refuse des notes d’une autre année ou abîmées', () => {
    expect(parseNotes({ [day]: 'Bien' }, 2027)).toEqual({ [day]: 'Bien' });
    for (const value of [{ [day]: 'Bien' }, { hier: 'Bien' }, { '2026-01-01': 3 }, null, []]) {
      expect(() => parseNotes(value, 2026)).toThrow('illisible');
    }
  });

  it('exporte du plus ancien au plus récent', () => {
    const text = toPlainText({ [day]: 'Deux', '2027-06-17': 'Un' }, (date) => `Le ${date}`);
    expect(text).toBe('Le 2027-06-17\n\nUn\n\n\nLe 2027-06-18\n\nDeux\n');
  });

  it('garde la version de l’appareil en reprenant une sauvegarde', () => {
    const restored = restoreNotes({ [day]: 'Ici' }, { [day]: 'Sauvegarde', '2027-01-01': 'Absent' });
    expect(restored).toEqual({ [day]: 'Ici', '2027-01-01': 'Absent' });
  });
});

describe('réunion de deux appareils', () => {
  const base = { [day]: 'Matin.' };
  const merge = (mine: string, theirs: string) =>
    mergeNotes(base, writeNote(base, day, mine), writeNote(base, day, theirs))[day];

  it('garde les deux textes d’un même jour sans répéter leur début', () => {
    expect(merge('Matin. Pluie.', 'Matin. Vélo.')).toBe('Matin. Vélo.\n\nPluie.');
    expect(merge('Autre.', 'Matin. Vélo.')).toBe('Matin. Vélo.\n\nAutre.');
  });

  it('prend le seul côté modifié, et le texte qui contient l’autre', () => {
    expect(merge('Matin.', 'Matin. Vélo.')).toBe('Matin. Vélo.');
    expect(merge('Matin. Vélo.', 'Matin. Vélo. Soir.')).toBe('Matin. Vélo. Soir.');
  });

  it('préfère une note modifiée à sa suppression', () => {
    expect(merge('', 'Matin. Vélo.')).toBe('Matin. Vélo.');
    expect(merge('Matin. Pluie.', '')).toBe('Matin. Pluie.');
    expect(merge('', 'Matin.')).toBeUndefined();
  });
});
