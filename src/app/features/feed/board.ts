/** Plateau de l'année, vu de trois quarts : le chemin longe une montagne par mois. */
interface Point {
  readonly x: number;
  readonly y: number;
}

export const months = 12;
const samplesPerMonth = 12;
/** Le chemin suit le premier rang jusqu'à la mi-juin, tourne, puis revient par le fond. */
const turnStart = 5.5;
const turnEnd = 6.5;
/** Hauteurs variées pour le dessin : elles ne mesurent rien. */
const heights = [24, 28, 25, 29, 24, 27, 24, 28, 22, 27, 23, 29];

/** Point du chemin, `position` allant de 0 au 1er janvier à 12 au 31 décembre. */
export function pointAt(position: number): Point {
  if (position <= turnStart) return { x: 36 + position * 50, y: 98 + bend(position) };
  if (position >= turnEnd) return { x: 300 - (position - turnEnd) * 45, y: 54 + bend(position) };
  const [from, to] = [pointAt(turnStart), pointAt(turnEnd)];
  const t = position - turnStart;
  const curve = (a: number, b: number, c: number, d: number) =>
    (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t ** 2 * c + t ** 3 * d;
  return { x: curve(from.x, 352, 340, to.x), y: curve(from.y, from.y, to.y, to.y) };
}

export function pathTo(position: number) {
  const steps = Math.ceil(position * samplesPerMonth);
  const points = Array.from({ length: steps + 1 }, (_, index) =>
    pointAt(Math.min(position, index / samplesPerMonth)),
  );
  return 'M' + points.map(({ x, y }) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L');
}

/** De l'arrière vers l'avant, pour que le premier rang passe devant. */
export const mountains = Array.from({ length: months }, (_, month) => {
  const { x, y } = pointAt(month + 0.5);
  const foot = y - 10;
  const half = month < months / 2 ? 19 : 16;
  const top = foot - heights[month];
  return {
    month,
    cone: `M${x - half} ${foot}Q${x} ${foot + 8} ${x + half} ${foot}L${x + 2} ${top}Q${x} ${top - 2} ${x - 2} ${top}Z`,
    snow: snowOn(x, top, half / (foot - top)),
    shade: `M${x + 3} ${foot + 4}Q${x + half - 6} ${foot + 3} ${x + half} ${foot}L${x + 2} ${top}Q${x + 1} ${top - 1} ${x} ${top - 1}Z`,
  };
}).reverse();

/** Neige du sommet, dont le bas en dents suit la pente. */
function snowOn(x: number, top: number, slope: number) {
  const [low, high] = [top + 10, top + 7];
  const side = 2 + (low - top) * slope * 0.85;
  return `M${x - side} ${low}L${x - side / 3} ${high}L${x} ${low}L${x + side / 3} ${high}L${x + side} ${low}L${x + 2} ${top}Q${x} ${top - 2} ${x - 2} ${top}Z`;
}

/** Le chemin s'écarte du pied de chaque montagne. */
function bend(position: number) {
  return 4 * Math.sin(Math.PI * position) ** 2;
}
