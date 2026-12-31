import { JournalError } from './journal-error';
import { isRecord } from './journal-keys';
import { isLocalDate } from './local-date';
import { mergeItems } from './merge';

/** Une note par jour, sous sa date locale. Un jour sans texte n'y figure pas. */
export type Notes = Readonly<Record<string, string>>;

export const passwordLength = 12;
/** Par jour. Protège surtout d'un collage énorme, qui dépasserait la limite d'envoi à Drive. */
export const noteLength = 20_000;

/** Renvoie ce qui ne va pas, ou une chaîne vide si le mot de passe est accepté. */
export function checkNewPassword(password: string, confirmation: string) {
  if ([...password].length < passwordLength) return `Il faut au moins ${passwordLength} caractères.`;
  if (password !== confirmation) return 'Les deux saisies sont différentes.';
  return '';
}

/** Écrit la note d'un jour. Un texte vide la retire. */
export function writeNote(notes: Notes, date: string, text: string): Notes {
  const { [date]: _previous, ...others } = notes;
  return text.trim() ? { ...others, [date]: text } : others;
}

export function yearOf(date: string) {
  return Number(date.slice(0, 4));
}

export function notesOfYear(notes: Notes, year: number): Notes {
  return Object.fromEntries(Object.entries(notes).filter(([date]) => yearOf(date) === year));
}

/** Remplace les notes d'une année et garde les autres. */
export function replaceYear(notes: Notes, year: number, next: Notes): Notes {
  return {
    ...Object.fromEntries(Object.entries(notes).filter(([date]) => yearOf(date) !== year)),
    ...next,
  };
}

/** Vérifie des notes déchiffrées. */
export function parseNotes(value: unknown, year: number): Notes {
  const valid =
    isRecord(value) &&
    Object.entries(value).every(
      ([date, text]) => isLocalDate(date) && yearOf(date) === year && typeof text === 'string',
    );
  if (!valid) throw new JournalError('damaged');
  return value as Notes;
}

/**
 * Réunit deux versions depuis leur dernière version commune. Une note changée d'un seul côté est prise
 * telle quelle ; changée des deux, elle garde les deux textes. Une note modifiée survit à sa suppression.
 */
export function mergeNotes(base: Notes, local: Notes, remote: Notes): Notes {
  const listDays = (notes: Notes) => Object.entries(notes).map(([date, text]) => ({ date, text }));
  const merged = mergeItems(
    listDays(base),
    listDays(local),
    listDays(remote),
    ({ date }) => date,
    (old, mine, theirs) => ({ ...mine, text: joinTexts(old?.text ?? '', mine.text, theirs.text) }),
  );
  return Object.fromEntries(merged.map(({ date, text }) => [date, text]));
}

/** Remet les jours absents, et garde la version de l'appareil pour les autres. */
export function restoreNotes(notes: Notes, backup: Notes): Notes {
  return { ...backup, ...notes };
}

export function isSameNotes(a: Notes, b: Notes) {
  const dates = Object.keys(a);
  return dates.length === Object.keys(b).length && dates.every((date) => a[date] === b[date]);
}

/** Les jours écrits, du plus récent au plus ancien. */
export function writtenDays(notes: Notes): string[] {
  return Object.keys(notes).sort().reverse();
}

/** Journal lisible par tous, du plus ancien au plus récent. */
export function toPlainText(notes: Notes, describe: (date: string) => string) {
  return writtenDays(notes)
    .reverse()
    .map((date) => `${describe(date)}\n\n${notes[date].trim()}\n`)
    .join('\n\n');
}

function joinTexts(base: string, mine: string, theirs: string) {
  if (theirs.includes(mine)) return theirs;
  if (mine.includes(theirs)) return mine;
  // Un texte complété des deux côtés ne répète pas son début.
  const added = mine.startsWith(base) ? mine.slice(base.length) : mine;
  return `${theirs.trimEnd()}\n\n${added.trim()}`;
}
