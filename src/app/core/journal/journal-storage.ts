import { Injectable } from '@angular/core';
import { JournalError } from '../../domain/journal-error';
import { JournalBlock, JournalKeys, parseBlock, parseKeys } from '../../domain/journal-keys';
import { transact } from '../database';

const keysKey = 'note-cles';
const keysBaseKey = 'note-base-cles';
/** Clé d'accès activée sur cet appareil. */
const deviceKey = 'note-appareil';
const yearPattern = /^note-(\d{4})$/;
const blockKeyOf = (year: number) => `note-${year}`;
const baseKeyOf = (year: number) => `note-base-${year}`;

/** Garde le journal dans l'IndexedDB de l'appareil. Seuls des blocs chiffrés y entrent. */
@Injectable({ providedIn: 'root' })
export class JournalStorage {
  async readKeys() {
    const stored = await transact('readonly', (store) => store.get(keysKey));
    return stored === undefined ? null : parseKeys(stored);
  }

  /** Applique `change` aux dernières clés enregistrées, dans une seule transaction. */
  async updateKeys(change: (stored: JournalKeys | null) => JournalKeys): Promise<JournalKeys> {
    let result: JournalKeys | undefined;
    let refusal: unknown;
    await transact('readwrite', (store) => {
      const reading = store.get(keysKey);
      reading.onsuccess = () => {
        try {
          result = change(reading.result === undefined ? null : parseKeys(reading.result));
          store.put(result, keysKey);
        } catch (error) {
          refusal = error;
        }
      };
      return reading;
    });
    if (!result) throw refusal;
    return result;
  }

  async readBlock(journal: string, year: number) {
    const stored = await transact('readonly', (store) => store.get(blockKeyOf(year)));
    return stored === undefined ? null : parseBlock(stored, journal, year);
  }

  /**
   * Remplace le bloc dont l'IV est `previous`, ou null s'il n'y en a pas. Renvoie false sans rien écrire
   * si un autre onglet ou une synchronisation est passé entre-temps. Échoue si le journal a été remplacé.
   */
  async replaceBlock(previous: string | null, block: JournalBlock, { asBase = false } = {}) {
    let replaced = false;
    let sameJournal = false;
    await transact('readwrite', (store) => {
      const keys = store.get(keysKey);
      const reading = store.get(blockKeyOf(block.year));
      reading.onsuccess = () => {
        sameJournal = keys.result?.journal === block.journal;
        replaced = sameJournal && (reading.result?.iv ?? null) === previous;
        if (!replaced) return;
        store.put(block, blockKeyOf(block.year));
        if (asBase) store.put(block, baseKeyOf(block.year));
      };
      return reading;
    });
    if (!sameJournal) throw new JournalError('other-journal');
    return replaced;
  }

  async listYears() {
    const names = (await transact('readonly', (store) => store.getAllKeys())) as string[];
    return names.flatMap((name) => yearPattern.exec(name)?.[1] ?? []).map(Number);
  }

  /** Met tout un journal à la place de celui de l'appareil. */
  async replaceJournal(keys: JournalKeys, blocks: readonly JournalBlock[], base: JournalKeys | null) {
    await transact('readwrite', (store) => {
      const names = store.getAllKeys();
      names.onsuccess = () => {
        for (const name of names.result as string[]) if (name.startsWith('note-')) store.delete(name);
        store.put(keys, keysKey);
        if (base) store.put(base, keysBaseKey);
        for (const block of blocks) store.put(block, blockKeyOf(block.year));
      };
      return names;
    });
  }

  /** Crée le journal, sauf si un autre onglet l'a déjà fait. */
  createKeys(keys: JournalKeys) {
    return this.updateKeys((stored) => {
      if (stored) throw new JournalError('already-exists');
      return keys;
    });
  }

  async readKeysBase() {
    return ((await transact('readonly', (store) => store.get(keysBaseKey))) ??
      null) as JournalKeys | null;
  }

  async writeKeysBase(keys: JournalKeys) {
    await transact('readwrite', (store) => store.put(keys, keysBaseKey));
  }

  /** Dernier bloc commun à l'appareil et à Drive. */
  async readBase(year: number) {
    return ((await transact('readonly', (store) => store.get(baseKeyOf(year)))) ??
      null) as JournalBlock | null;
  }

  async writeBase(block: JournalBlock) {
    await transact('readwrite', (store) => store.put(block, baseKeyOf(block.year)));
  }

  async readDevice() {
    return ((await transact('readonly', (store) => store.get(deviceKey))) ?? null) as string | null;
  }

  async writeDevice(id: string | null) {
    await transact('readwrite', (store) =>
      id === null ? store.delete(deviceKey) : store.put(id, deviceKey),
    );
  }
}
