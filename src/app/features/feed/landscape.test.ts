import { describe, expect, it } from 'vitest';
import { ridgeAt, trailTo } from './landscape';

describe('paysage', () => {
  it('monte et redescend un sommet par mois', () => {
    for (let month = 0; month < 12; month++) {
      const days = Array.from({ length: 31 }, (_, day) => ridgeAt(month + day / 30).y);
      const top = Math.min(...days);
      expect(top).toBeLessThanOrEqual(days[0] - 5);
      expect(top).toBeLessThanOrEqual(days[30] - 5);
    }
  });

  it('trace la crête du 1er janvier au jour présent', () => {
    expect(trailTo(0).match(/M/g)).toHaveLength(1);
    expect(trailTo(12).match(/M/g)).toHaveLength(ridgeAt(12).x - ridgeAt(0).x + 1);
  });
});
