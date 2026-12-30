import { describe, expect, it } from 'vitest';
import { Year } from './year';
import { parseExport, serializeExport } from './year-export';

const year: Year = {
  format: 1,
  year: 2027,
  slogan: 'Oser',
  goals: [{ id: 'a', title: 'Courir', why: 'Respirer', lines: [] }],
  frozenOn: '2027-01-01',
  corrections: [],
  resting: [],
  done: [],
  posts: [
    { id: '1', goalId: 'a', kind: 'step', date: '2027-02-07', text: '5 km', photoId: 'p', kept: false },
  ],
};
const photos = { p: 'data:image/jpeg;base64,AAAA' };

describe('export', () => {
  it('se relit à l’identique', () => {
    expect(parseExport(serializeExport({ year, photos }))).toEqual({ year, photos });
  });

  it('refuse un fichier étranger, un brouillon ou une image inattendue', () => {
    const files = [
      'pas du JSON',
      'null',
      JSON.stringify({ year, photos }),
      serializeExport({ year: { ...year, frozenOn: null }, photos }),
      serializeExport({ year, photos: { p: 'https://exemple.fr/photo.jpg' } }),
      serializeExport({ year, photos: { p: 'data:image/svg+xml;base64,AAAA' } }),
      serializeExport({ year, photos: { autre: photos.p } }),
    ];
    for (const file of files) expect(() => parseExport(file)).toThrow('invalid');
  });
});
