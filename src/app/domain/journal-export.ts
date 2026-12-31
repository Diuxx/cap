import { JournalError } from './journal-error';
import { isRecord, JournalBlock, JournalKeys, parseBlock, parseKeys } from './journal-keys';

const type = 'path-journal';

/** Sauvegarde du journal, toujours chiffrée. */
export interface JournalExport {
  readonly keys: JournalKeys;
  readonly years: readonly JournalBlock[];
}

export function serializeJournal({ keys, years }: JournalExport) {
  return JSON.stringify({ type, format: 1, keys, years });
}

/** Renvoie null si le fichier est autre chose qu'un journal, et échoue si le journal est abîmé. */
export function parseJournal(text: string): JournalExport | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(value) || value['type'] !== type) return null;
  if (value['format'] !== 1) throw new JournalError('unsupported');
  const keys = parseKeys(value['keys']);
  const { years } = value;
  if (!Array.isArray(years)) throw new JournalError('damaged');
  return { keys, years: years.map((block) => parseBlock(block, keys.journal, block?.year)) };
}
