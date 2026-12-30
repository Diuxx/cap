import { parseYear, Year, YearError } from './year';

export const exportTypes = '.json,application/json';
/** Premier nom de l'application, gardé pour relire les anciens exports. */
const type = 'cap-export';
const photoPattern = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/;

export function isPhoto(data: unknown): data is string {
  return typeof data === 'string' && photoPattern.test(data);
}

export interface YearExport {
  readonly year: Year;
  /** Photos des posts, en adresses « data: », par identifiant. */
  readonly photos: Readonly<Record<string, string>>;
}

export function serializeExport({ year, photos }: YearExport) {
  return JSON.stringify({ type, year, photos });
}

/** Vérifie tout le fichier avant de rien écrire : il peut venir de n'importe où. */
export function parseExport(text: string): YearExport {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new YearError('invalid');
  }
  if (typeof value !== 'object' || value === null) throw new YearError('invalid');
  const { type: found, year, photos } = value as Record<string, unknown>;
  if (found !== type || typeof photos !== 'object' || photos === null) throw new YearError('invalid');
  const parsed = parseYear(year);
  if (!parsed.frozenOn) throw new YearError('invalid');
  const used = new Set(parsed.posts.map((post) => post.photoId));
  for (const [id, data] of Object.entries(photos)) {
    if (!used.has(id) || !isPhoto(data)) throw new YearError('invalid');
  }
  return { year: parsed, photos: photos as Record<string, string> };
}
