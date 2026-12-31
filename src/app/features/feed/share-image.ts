import * as landscape from './landscape';
import { FittedText, fitText, lineHeight } from './text-fit';

/** Format vertical des stories, Reels et statuts. */
export const width = 1080;
export const height = 1920;

const family = '"Hanken Grotesk Variable", sans-serif';
const weights = { goal: 650, note: 700, slogan: 500 } as const;
/** Cadre du contenu : sous la lune, au-dessus des montagnes, et gardé entier par un recadrage en 4:5. */
const content = { top: 300, bottom: 1600, width: 900 };
const gap = 48;
/** Part de la hauteur que la note peut prendre quand une photo l'accompagne. */
const noteShare = 0.45;
const photoRadius = 32;

export interface ShareContent {
  readonly note: string;
  readonly photo: HTMLImageElement | null;
  readonly goal: string;
  readonly slogan: string;
  /** Place du jour sur la crête, de 0 au 1er janvier à 12 au 31 décembre. */
  readonly position: number;
}

/** Charge la police avant de dessiner : un canvas ne l'attend pas. */
export async function loadFonts(text: string) {
  const loading = Object.values(weights).map((weight) =>
    document.fonts.load(`${weight} 40px ${family}`, text),
  );
  await Promise.all(loading);
}

export function drawShareImage(canvas: HTMLCanvasElement, share: ShareContent) {
  canvas.width = width;
  canvas.height = height;
  const context = contextOf(canvas);
  drawLandscape(context, share.position);
  drawContent(context, share);
}

export function toPng(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Image impossible à créer.'))),
      'image/png',
    ),
  );
}

function drawContent(context: CanvasRenderingContext2D, share: ShareContent) {
  const { photo } = share;
  const available = content.bottom - content.top;
  const fit = (text: string, weight: number, largest: number, smallest: number, room: number) =>
    fitText(text, { width: content.width, height: room, largest, smallest }, (part, size) => {
      context.font = `${weight} ${size}px ${family}`;
      return context.measureText(part).width;
    });
  const goal = fit(share.goal, weights.goal, 44, 36, 170);
  const slogan = fit(share.slogan, weights.slogan, 40, 32, 200);
  const extras = [goal, slogan].filter(({ lines }) => lines.length);
  const room = available - extras.reduce((sum, text) => sum + heightOf(text) + gap, 0);
  const note = photo
    ? fit(share.note, weights.note, 68, 32, room * noteShare)
    : fit(share.note, weights.note, 108, 32, room);
  const photoRoom = room - (note.lines.length ? heightOf(note) + gap : 0);
  const photoScale = photo
    ? Math.min(content.width / photo.naturalWidth, photoRoom / photo.naturalHeight)
    : 0;
  const photoHeight = photo ? photo.naturalHeight * photoScale : 0;

  const blocks = [
    textBlock(context, goal, weights.goal, '--color-scene-sun'),
    {
      height: photoHeight,
      draw: (y: number) => photo && drawPhoto(context, photo, photoScale, y),
    },
    textBlock(context, note, weights.note, '--color-scene-text'),
    textBlock(context, slogan, weights.slogan, '--color-scene-text-secondary'),
  ].filter((block) => block.height > 0);
  const total = blocks.reduce((sum, block) => sum + block.height + gap, -gap);
  let y = content.top + (available - total) / 2;
  for (const block of blocks) {
    block.draw(y);
    y += block.height + gap;
  }
}

function heightOf({ lines, size }: FittedText) {
  return lines.length * size * lineHeight;
}

function textBlock(context: CanvasRenderingContext2D, text: FittedText, weight: number, token: string) {
  const draw = (y: number) => {
    context.font = `${weight} ${text.size}px ${family}`;
    context.fillStyle = tokenColor(token);
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    text.lines.forEach((line, index) =>
      context.fillText(line, width / 2, y + (index + 0.5) * text.size * lineHeight),
    );
  };
  return { height: heightOf(text), draw };
}

function drawPhoto(
  context: CanvasRenderingContext2D,
  photo: HTMLImageElement,
  scale: number,
  y: number,
) {
  const [w, h] = [photo.naturalWidth * scale, photo.naturalHeight * scale];
  const x = (width - w) / 2;
  context.save();
  context.beginPath();
  context.roundRect(x, y, w, h, photoRadius);
  context.clip();
  context.drawImage(photo, x, y, w, h);
  context.restore();
}

/** Le paysage du fil sous un grand ciel, d'abord à un pixel par unité pour rester net une fois agrandi. */
function drawLandscape(target: CanvasRenderingContext2D, position: number) {
  const scale = width / landscape.width;
  const canvas = document.createElement('canvas');
  canvas.width = landscape.width;
  canvas.height = Math.ceil(height / scale);
  const context = contextOf(canvas);
  const ground = canvas.height - landscape.height;
  const fill = (path: string, token: string, over?: string, share = 0) =>
    paint(token, over, share, (color) => {
      context.fillStyle = color;
      context.fill(new Path2D(path));
    });
  /** Comme `color-mix`, que tous les canvas ne lisent pas : `over` est posé en transparence. */
  const paint = (
    token: string,
    over: string | undefined,
    share: number,
    draw: (color: string) => void,
  ) => {
    draw(tokenColor(`--color-scene-${token}`));
    if (!over) return;
    context.globalAlpha = share;
    draw(tokenColor(`--color-scene-${over}`));
    context.globalAlpha = 1;
  };

  context.fillStyle = tokenColor('--color-scene-background');
  context.fillRect(0, 0, canvas.width, canvas.height);
  fill(starsOver(ground), 'birds');

  context.translate(0, ground);
  const tones = [['hill4', 'background', 0.45], ['hill4'], ['hill3'], ['hill2']] as const;
  for (const { level, y, height: depth, sparse, dense } of landscape.skyFrom([-226, -165, -104, -36])) {
    const [token, over, share] = tones[level - 1];
    paint(token, over, share ?? 0, (color) => {
      context.fillStyle = context.strokeStyle = color;
      context.fillRect(0, y, landscape.width, depth);
      context.setLineDash([1, 3]);
      context.stroke(new Path2D(sparse));
      context.setLineDash([1, 1]);
      context.stroke(new Path2D(dense));
    });
  }

  context.translate(0, -6);
  fill(landscape.lightClouds, 'hill2', 'hill1', 0.65);
  context.translate(0, 6);
  fill(landscape.range, 'hill3');
  fill(landscape.rangeLight, 'hill3', 'hill2', 0.6);
  fill(landscape.rangeGlow, 'hill2', 'sun', 0.32);
  fill(landscape.ridge, 'background');
  fill(landscape.ridgeLight, 'hill4');
  fill(landscape.trailTo(position), 'sun');
  fill(landscape.flag, 'sun');
  const day = landscape.ridgeAt(position);
  context.translate(day.x, day.y);
  fill(landscape.dotEdge, 'background');
  fill(landscape.dot, 'sun');

  // La lune et ses nuages montent en haut à droite, au-dessus du contenu.
  context.resetTransform();
  context.translate(14, 26);
  fill(landscape.moonDisc, 'text', 'accent', 0.45);
  fill(landscape.moonSpots, 'hill1', 'accent', 0.85);
  fill(landscape.darkClouds, 'hill4');

  target.imageSmoothingEnabled = false;
  target.drawImage(canvas, 0, height - canvas.height * scale, width, canvas.height * scale);
  target.imageSmoothingEnabled = true;
}

/** Étoiles en haut et sur les bords : au milieu du texte, elles ressembleraient à de la ponctuation. */
function starsOver(ground: number) {
  return Array.from({ length: 60 }, (_, index) => [(index * 73 + 11) % 190, (index * 47 + 5) % 180])
    .filter(([x, y]) => y < ground && (y < 46 || x < 14 || x > 178))
    .map(([x, y]) => `M${x} ${y}h1v1h-1z`)
    .join('');
}

function tokenColor(token: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(token).trim();
}

function contextOf(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas indisponible.');
  return context;
}
