import { Injectable } from '@angular/core';
import { emptyYear, parseYear, Year } from '../domain/year';

const storeName = 'files';
const keyOf = (year: number) => `annee-${year}`;

/** Garde chaque année dans l'IndexedDB de l'appareil. */
@Injectable({ providedIn: 'root' })
export class YearStorage {
  async read(year: number): Promise<Year | null> {
    const stored = await this.transact('readonly', (store) => store.get(keyOf(year)));
    return stored === undefined ? null : parseYear(stored);
  }

  /**
   * Applique `change` à la dernière version enregistrée, dans une seule transaction : un onglet
   * resté sur un brouillon ne peut donc pas écraser une année figée ailleurs.
   */
  async update(year: number, change: (stored: Year) => Year): Promise<Year> {
    let result: Year | undefined;
    let refusal: unknown;
    await this.transact('readwrite', (store) => {
      const reading = store.get(keyOf(year));
      reading.onsuccess = () => {
        try {
          result = change(reading.result === undefined ? emptyYear(year) : parseYear(reading.result));
          store.put(result, keyOf(year));
        } catch (error) {
          refusal = error;
        }
      };
      return reading;
    });
    if (!result) throw refusal;
    return result;
  }

  private async transact(
    mode: IDBTransactionMode,
    action: (store: IDBObjectStore) => IDBRequest,
  ): Promise<unknown> {
    const database = await openDatabase();
    try {
      return await new Promise((resolve, reject) => {
        const transaction = database.transaction(storeName, mode);
        const request = action(transaction.objectStore(storeName));
        transaction.oncomplete = () => resolve(request.result);
        transaction.onabort = () => reject(transaction.error);
      });
    } finally {
      database.close();
    }
  }
}

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('cap', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
