/**
 * Paysage en pixel art. Une unité du dessin vaut un pixel : tout est posé sur des nombres entiers.
 * La crête de devant porte l'année, un sommet par mois ; le reste est du décor.
 */
export const width = 192;
/** Hauteur réservée au relief. Le ciel continue au-dessus, dans les valeurs négatives. */
export const height = 48;

const months = 12;
const monthWidth = 15;
const margin = 6;
const moon = { x: 150, y: 0, radius: 12 };

/** Altitudes du dessin, vers le bas : elles ne mesurent rien. */
const valleys = [42, 40, 43, 40, 41, 40, 43, 41, 43, 40, 42, 39, 41];
const peaks = [33, 30, 34, 28, 32, 27, 34, 30, 35, 29, 33, 26];
/** Décalage de chaque sommet autour du milieu de son mois. */
const shifts = [-1, 1, 0, 2, -2, 1, -1, 2, 0, -2, 1, 0];
const far = [
  [0, 33],
  [18, 20],
  [31, 28],
  [58, 8],
  [80, 26],
  [97, 17],
  [116, 30],
  [139, 19],
  [156, 27],
  [178, 12],
  [192, 21],
];

const ridgePoints = [
  [0, 45],
  ...peaks.flatMap((peak, month) => [
    [margin + month * monthWidth, valleys[month]],
    [peakAt(month), peak],
  ]),
  [margin + months * monthWidth, valleys[months]],
  [width, 44],
];
const ridgeTops = profile(ridgePoints);
const farTops = profile(far);

/** Colonne et hauteur de la crête, `position` allant de 0 au 1er janvier à 12 au 31 décembre. */
export function ridgeAt(position: number) {
  const x = margin + Math.round(position * monthWidth);
  return { x, y: ridgeTops[x] };
}

/** Ligne d'un pixel posée sur la crête, du 1er janvier à `position`. */
export function trailTo(position: number) {
  const { x: end } = ridgeAt(position);
  let path = '';
  for (let x = margin; x <= end; x++) {
    // Descend jusqu'à la colonne voisine : sans cela, les pentes raides laissent des trous.
    const low = Math.max(ridgeTops[x], Math.min(ridgeTops[x - 1], ridgeTops[x] + 3) - 1);
    path += `M${x} ${ridgeTops[x]}h1V${low + 1}h-1z`;
  }
  return path;
}

/** Drapeau du 31 décembre. */
export const flag = `M${ridgeAt(12).x} ${ridgeAt(12).y}v-10h-1v1h-2v1h-2v1h2v1h2v6h1z`;
/** Point du jour et son contour, à placer sur la crête. */
export const dot = 'M-1-6h3v1h1v3h-1v1h-3v-1h-1v-3h1z';
export const dotEdge = 'M-1-7h3v1h1v1h1v3h-1v1h-1v1h-3v-1h-1v-1h-1v-3h1v-1h1z';

export const ridge = silhouette(ridgeTops);
export const range = silhouette(farTops);
export const ridgeLight = peaks.map((_, month) => facet(ridgeTops, peakAt(month), 7, 8)).join('');
export const rangeLight = [
  face(farTops, 18, 31, 1),
  face(farTops, 97, 116, 1),
  face(farTops, 139, 156, 1),
  face(farTops, 178, 156, 1),
].join('');
/** Le sommet du fond que la lune éclaire le plus. */
export const rangeGlow = face(farTops, 58, 80, 2);

export const moonDisc = rows(
  Array.from({ length: moon.radius * 2 }, (_, row) => {
    const dy = row - moon.radius + 0.5;
    const half = Math.round(Math.sqrt(moon.radius ** 2 - dy ** 2));
    return [moon.x - half, moon.y - moon.radius + row, half * 2];
  }),
);
export const moonSpots = rows([
  [144, -6, 3],
  [143, -5, 5],
  [144, -4, 3],
  [153, 3, 4],
  [152, 4, 6],
  [153, 5, 5],
  [155, -5, 2],
  [147, 5, 2],
]);

/** Nuages sombres, dont deux passent devant la lune. */
export const darkClouds = rows([
  [132, 2, 14],
  [128, 3, 24],
  [134, 4, 12],
  [156, -5, 12],
  [153, -4, 24],
  [160, -3, 12],
  [150, -52, 18],
  [142, -51, 34],
  [152, -50, 14],
  [150, -110, 28],
  [144, -109, 40],
]);
export const lightClouds = rows([
  [4, 7, 9],
  [0, 8, 17],
  [3, 9, 10],
  [86, 4, 10],
  [82, 5, 20],
  [87, 6, 9],
  [110, 13, 8],
  [106, 14, 17],
  [170, 5, 8],
  [166, 6, 19],
  [171, 7, 9],
  [36, 1, 6],
  [33, 2, 13],
]);

/** Loin du texte : une étoile y ressemblerait à un signe de ponctuation. */
export const stars = [
  [122, -13],
  [181, -20],
  [186, -46],
  [180, -80],
  [184, -118],
]
  .map(([x, y]) => `M${x} ${y}h1v1h-1z`)
  .join('');

export const skyBands = skyFrom([-46, -22, -2, 14]);

/** Ciel en aplats, de haut en bas, à partir de leurs hauteurs. Le passage de l'un à l'autre se fait en damier. */
export function skyFrom(tops: readonly number[]) {
  return tops.map((y, index) => ({
    level: index + 1,
    y,
    height: (tops[index + 1] ?? height) - y,
    sparse: checker(y - 6, 3, 4),
    dense: checker(y - 3, 3, 2),
  }));
}

/** Lignes de pixels espacés, décalés une ligne sur deux. À tracer avec un tiret d'un pixel. */
function checker(y: number, count: number, gap: number) {
  return Array.from(
    { length: count },
    (_, row) => `M${row % 2 ? gap / 2 : 0} ${y + row + 0.5}H${width}`,
  ).join('');
}

function peakAt(month: number) {
  return margin + Math.floor((month + 0.5) * monthWidth) + shifts[month];
}

/** Hauteur de chaque colonne entre les points donnés, avec un peu de rocaille. */
function profile(points: readonly number[][]) {
  return Array.from({ length: width }, (_, x) => {
    const next = Math.max(
      1,
      points.findIndex(([end]) => end >= x),
    );
    const [[x0, y0], [x1, y1]] = [points[next - 1], points[next]];
    if (x === x0 || x === x1) return x === x0 ? y0 : y1;
    const rock = ((x * 7) % 5) / 8 - 0.25;
    return Math.round(y0 + ((y1 - y0) * (x - x0)) / (x1 - x0) + rock);
  });
}

function silhouette(tops: readonly number[]) {
  return `M0 ${height}` + tops.map((top, x) => `V${top}H${x + 1}`).join('') + `V${height}Z`;
}

/** Face éclairée d'un sommet, du côté de la lune, qui s'effile vers la vallée. */
function facet(tops: readonly number[], peak: number, reach: number, depth: number) {
  const side = peak < moon.x ? 1 : -1;
  let path = '';
  for (let step = 0; step < reach; step++) {
    const x = peak + step * side;
    if (x < 0 || x >= width) break;
    const length = Math.round(depth * (1 - step / reach)) - ((step * 3) % 4);
    if (length > 0) path += `M${x} ${tops[x]}h1v${length}h-1z`;
  }
  return path;
}

/** Face d'un sommet du fond jusqu'à la vallée. Son arête zigzague en descendant et recule de `drift`. */
function face(tops: readonly number[], peak: number, valley: number, drift: number) {
  const side = Math.sign(valley - peak);
  let path = '';
  let end = peak;
  for (let y = tops[peak]; y < height; y++) {
    // Suit la pente jusqu'à la vallée, puis se resserre.
    if (y > tops[valley]) end -= side * 2;
    else while (end !== valley && tops[end + side] <= y) end += side;
    const depth = y - tops[peak];
    const start = peak + side * (Math.floor((depth * drift) / 6) - [0, 1, 1, 2, 1, 0][depth % 6]);
    if ((end - start) * side < 0) break;
    path += `M${Math.min(start, end)} ${y}h${Math.abs(end - start) + 1}v1H${Math.min(start, end)}z`;
  }
  return path;
}

function rows(list: readonly number[][]) {
  return list.map(([x, y, length]) => `M${x} ${y}h${length}v1h-${length}z`).join('');
}
