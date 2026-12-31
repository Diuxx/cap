import { describe, expect, it } from 'vitest';
import { fitText, lineHeight } from './text-fit';

/** Chaque caractère fait la moitié de la taille. */
const measure = (text: string, size: number) => (text.length * size) / 2;
const box = { width: 400, height: 500, largest: 80, smallest: 20 };

describe('texte ajusté à l’image', () => {
  it('garde la plus grande taille pour une note courte', () => {
    expect(fitText('Trois km', box, measure)).toEqual({ lines: ['Trois km'], size: 80 });
  });

  it('réduit une note longue sans rien perdre', () => {
    const text = 'Courir encore un peu plus loin que la veille '.repeat(6).trim();
    const { lines, size } = fitText(text, box, measure);
    expect(size).toBeLessThan(80);
    expect(lines.join(' ')).toBe(text);
    expect(lines.length * size * lineHeight).toBeLessThanOrEqual(box.height);
    for (const line of lines) expect(measure(line, size)).toBeLessThanOrEqual(box.width);
  });

  it('coupe la fin seulement à la plus petite taille', () => {
    const { lines, size } = fitText('mot\n'.repeat(120), box, measure);
    expect(size).toBe(20);
    expect(lines).toHaveLength(20);
    expect(lines.at(-1)).toBe('mot…');
  });

  it('garde les paragraphes et réduit les lignes vides', () => {
    expect(fitText(' Un \n\n\n\nDeux\n', box, measure).lines).toEqual(['Un', '', 'Deux']);
  });

  it('coupe un mot trop long et ne laisse pas la ponctuation seule', () => {
    const word = 'a'.repeat(50);
    const fixed = { ...box, largest: 20 };
    expect(fitText(word, fixed, measure).lines.join('')).toBe(word);
    expect(fitText('Et si on y allait ?', box, measure).lines.at(-1)).toMatch(/allait\u00a0\?$/);
  });

  it('accepte une note vide', () => {
    expect(fitText('  ', box, measure).lines).toEqual([]);
  });
});
