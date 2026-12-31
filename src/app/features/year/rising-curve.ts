export type Point = readonly [x: number, y: number];

/** Tracé SVG adouci qui passe par tous les points sans jamais redescendre entre deux relevés. */
export function risingCurve(points: readonly Point[]) {
  if (points.length < 2) return '';
  const slopes = points.slice(1).map(([x, y], i) => (y - points[i][1]) / (x - points[i][0]));
  const tangents = points.map((_, i) => {
    const [before, after] = [slopes[i - 1] ?? slopes[i], slopes[i] ?? slopes[i - 1]];
    // La moyenne harmonique garde un palier plat, là où une moyenne simple le dépasserait.
    return before * after > 0 ? (2 * before * after) / (before + after) : 0;
  });
  return points.slice(1).reduce(
    (path, [x, y], i) => {
      const [fromX, fromY] = points[i];
      const third = (x - fromX) / 3;
      const controls = [
        fromX + third,
        fromY + tangents[i] * third,
        x - third,
        y - tangents[i + 1] * third,
      ];
      return `${path}C${[...controls, x, y].map(round).join(' ')}`;
    },
    `M${points[0].map(round).join(' ')}`,
  );
}

function round(value: number) {
  return Math.round(value * 10) / 10;
}
