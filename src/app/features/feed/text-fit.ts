/** Largeur d'un texte à une taille donnée. */
export type Measure = (text: string, size: number) => number;

export interface FittedText {
  readonly lines: readonly string[];
  readonly size: number;
}

interface Box {
  readonly width: number;
  readonly height: number;
  readonly largest: number;
  readonly smallest: number;
}

export const lineHeight = 1.25;
const step = 2;

/** La plus grande taille où le texte tient dans le cadre. À la plus petite, la fin est coupée par « … ». */
export function fitText(text: string, box: Box, measure: Measure): FittedText {
  const paragraphs = tidyText(text);
  if (!paragraphs.length) return { lines: [], size: box.smallest };
  const wrapAt = (size: number) =>
    paragraphs.flatMap((paragraph) => balance(paragraph, box.width, (part) => measure(part, size)));
  for (let size = box.largest; size >= box.smallest; size -= step) {
    const lines = wrapAt(size);
    if (lines.length * size * lineHeight <= box.height) return { lines, size };
  }
  const size = box.smallest;
  const count = Math.max(1, Math.floor(box.height / (size * lineHeight)));
  const lines = wrapAt(size).slice(0, count);
  lines.push(shorten(lines.pop() ?? '', box.width, (part) => measure(part, size)));
  return { lines, size };
}

/** Paragraphes du texte, une seule ligne vide au plus entre deux. */
function tidyText(text: string) {
  const tidied = text
    .trim()
    .replace(/[^\S\n\u00a0\u202f]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    // La ponctuation française ne passe pas seule à la ligne.
    .replace(/ (?=[?!:;»])/g, '\u00a0')
    .replace(/« /g, '«\u00a0');
  return tidied ? tidied.split('\n') : [];
}

/** Resserre les lignes tant que leur nombre ne change pas, pour ne pas finir sur un mot seul. */
function balance(paragraph: string, width: number, measure: (text: string) => number) {
  const { length } = wrap(paragraph, width, measure);
  let [low, high] = [width / 2, width];
  if (length === 1) return [paragraph];
  while (high - low > width / 100) {
    const middle = (low + high) / 2;
    if (wrap(paragraph, middle, measure).length > length) low = middle;
    else high = middle;
  }
  return wrap(paragraph, high, measure);
}

function wrap(paragraph: string, width: number, measure: (text: string) => number) {
  const lines: string[] = [];
  let line = '';
  for (const word of paragraph.split(' ')) {
    const longer = line ? `${line} ${word}` : word;
    if (measure(longer) <= width) {
      line = longer;
      continue;
    }
    if (line) lines.push(line);
    const pieces = split(word, width, measure);
    line = pieces.pop() ?? '';
    lines.push(...pieces);
  }
  return [...lines, line];
}

/** Coupe un mot plus large que la ligne, comme une adresse, sans casser un emoji. */
function split(word: string, width: number, measure: (text: string) => number) {
  if (measure(word) <= width) return [word];
  const pieces: string[] = [];
  let piece = '';
  for (const character of charactersOf(word)) {
    if (piece && measure(piece + character) > width) {
      pieces.push(piece);
      piece = '';
    }
    piece += character;
  }
  return [...pieces, piece];
}

function shorten(line: string, width: number, measure: (text: string) => number) {
  const characters = charactersOf(line);
  while (characters.length && measure(characters.join('') + '…') > width) characters.pop();
  return characters.join('').trimEnd() + '…';
}

function charactersOf(text: string) {
  return Array.from(new Intl.Segmenter('fr').segment(text), ({ segment }) => segment);
}
