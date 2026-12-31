import { Component, computed, input } from '@angular/core';

type Shape = readonly [x: number, y: number, width: number, height: number, tone: string];
type Peak = readonly [x: number, top: number, slope: number];

const width = 128;
const height = 72;

const disc = (cx: number, cy: number, tone: string): Shape[] =>
  Array.from({ length: 17 }, (_, index) => {
    const y = index - 8;
    const half = Math.round(Math.sqrt(68 - y * y));
    return [cx - half, cy + y, 2 * half, 1, tone];
  });

const ridge = (peaks: readonly Peak[], tone: string): Shape[] =>
  Array.from({ length: width }, (_, x) => {
    const tops = peaks.map(([peak, top, slope]) => Math.round(top + Math.abs(x - peak) * slope));
    const y = Math.min(...tops);
    return [x, y, 1, height - y, tone];
  });

/** Un pixel sur deux, pour adoucir le passage d'une bande de ciel à l'autre. */
const dither = (y: number, tone: string): Shape[] =>
  Array.from({ length: width / 2 }, (_, index) => [index * 2, y, 1, 1, tone]);

const star = (x: number, y: number): Shape => [x, y, 1, 1, 'birds'];
const landscape: readonly Shape[] = [
  [0, 0, width, 14, 'background'],
  [0, 14, width, 12, 'hill4'],
  [0, 26, width, 12, 'hill3'],
  [0, 38, width, 30, 'hill2'],
  ...dither(13, 'hill4'),
  ...dither(25, 'hill3'),
  ...dither(37, 'hill2'),
  star(9, 6),
  star(27, 11),
  star(41, 4),
  star(63, 8),
  star(77, 3),
  star(90, 17),
  star(120, 7),
  star(17, 20),
  // Lune et nuages.
  ...disc(104, 17, 'accent'),
  [99, 13, 3, 2, 'sun'],
  [106, 18, 4, 2, 'sun'],
  [101, 21, 2, 1, 'sun'],
  [88, 20, 14, 1, 'hill4'],
  [20, 29, 16, 1, 'hill1'],
  [24, 28, 7, 1, 'hill1'],
  ...ridge(
    [
      [18, 34, 0.7],
      [50, 40, 0.8],
      [84, 32, 0.75],
      [118, 38, 0.7],
    ],
    'hill3',
  ),
  ...ridge(
    [
      [4, 50, 0.5],
      [34, 47, 0.6],
      [66, 52, 0.5],
      [98, 46, 0.6],
      [126, 50, 0.5],
    ],
    'hill4',
  ),
  ...ridge(
    [
      [0, 60, 0.12],
      [64, 57, 0.1],
      [128, 61, 0.12],
    ],
    'background',
  ),
];

const openBook: readonly Shape[] = [
  [39, 40, 50, 25, 'hill2'],
  [41, 38, 22, 25, 'text'],
  [65, 38, 22, 25, 'text'],
  [63, 39, 2, 25, 'hill1'],
  [41, 62, 22, 1, 'hill1'],
  [65, 62, 22, 1, 'hill1'],
  // Lignes écrites.
  [44, 43, 16, 1, 'hill1'],
  [68, 43, 17, 1, 'hill1'],
  [44, 47, 14, 1, 'hill1'],
  [68, 47, 16, 1, 'hill1'],
  [44, 51, 17, 1, 'hill1'],
  [68, 51, 12, 1, 'hill1'],
  [44, 55, 9, 1, 'hill1'],
  // Marque-page.
  [80, 38, 3, 12, 'sun'],
  [80, 50, 1, 1, 'sun'],
  [82, 50, 1, 1, 'sun'],
];

const closedBook: readonly Shape[] = [
  [49, 35, 30, 31, 'background'],
  [50, 36, 28, 29, 'hill1'],
  [50, 36, 5, 29, 'hill2'],
  [76, 37, 2, 27, 'text'],
  [50, 63, 28, 2, 'text'],
  [50, 63, 5, 2, 'hill2'],
  [58, 40, 14, 1, 'text'],
  [61, 42, 8, 1, 'text'],
  // Cadenas.
  [62, 47, 6, 1, 'text'],
  [61, 48, 2, 4, 'text'],
  [67, 48, 2, 4, 'text'],
  [59, 51, 12, 9, 'sun'],
  [64, 54, 2, 3, 'background'],
];

/** Un tracé par suite de formes de même couleur, dans l'ordre où elles se recouvrent. */
function toPaths(shapes: readonly Shape[]) {
  const paths: { fill: string; d: string }[] = [];
  for (const [x, y, w, h, tone] of shapes) {
    const fill = `var(--color-scene-${tone})`;
    const d = `M${x} ${y}h${w}v${h}h${-w}z`;
    const last = paths.at(-1);
    if (last?.fill === fill) last.d += d;
    else paths.push({ fill, d });
  }
  return paths;
}

const paths = {
  open: toPaths([...landscape, ...openBook]),
  closed: toPaths([...landscape, ...closedBook]),
};

/** Carnet en pixel art devant la montagne, la nuit. */
@Component({
  selector: 'svg[capNotebook]',
  host: { viewBox: `0 0 ${width} ${height}`, 'aria-hidden': 'true' },
  template: `
    @for (path of paths(); track $index) {
      <svg:path [attr.fill]="path.fill" [attr.d]="path.d" />
    }
  `,
})
export class Notebook {
  readonly state = input.required<'open' | 'closed'>({ alias: 'capNotebook' });
  protected readonly paths = computed(() => paths[this.state()]);
}
