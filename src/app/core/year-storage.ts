import { Injectable } from '@angular/core';
import { emptyYear, parseYear, Year } from '../domain/year';

const storeName = 'files';
const keyOf = (year: number) => `annee-${year}`;
const photoKeyOf = (id: string) => `photo-${id}`;

/** Photos à écrire ou à effacer avec un changement de l'année. */
export interface PhotoChanges {
  /** Images en adresses « data: », par identifiant. */
  readonly put?: Readonly<Record<string, string>>;
  readonly remove?: readonly string[];
}

/** Garde chaque année et ses photos dans l'IndexedDB de l'appareil. */
@Injectable({ providedIn: 'root' })
export class YearStorage {
  async read(year: number): Promise<Year | null> {
    const stored = await this.transact('readonly', (store) => store.get(keyOf(year)));
    return stored === undefined ? null : parseYear(stored);
  }

  async readPhoto(id: string) {
    return (await this.transact('readonly', (store) => store.get(photoKeyOf(id)))) as string | undefined;
  }

  /**
   * Applique `change` à la dernière version enregistrée, dans une seule transaction : un onglet
   * resté sur un brouillon ne peut donc pas écraser une année figée ailleurs. Les photos suivent le même sort.
   */
  async update(year: number, change: (stored: Year) => Year, photos: PhotoChanges = {}): Promise<Year> {
    let result: Year | undefined;
    let refusal: unknown;
    await this.transact('readwrite', (store) => {
      const reading = store.get(keyOf(year));
      reading.onsuccess = () => {
        try {
          result = change(reading.result === undefined ? emptyYear(year) : parseYear(reading.result));
          store.put(result, keyOf(year));
          const used = new Set(result.posts.map((post) => post.photoId));
          for (const [id, data] of Object.entries(photos.put ?? {})) {
            if (used.has(id)) store.put(data, photoKeyOf(id));
          }
          for (const id of photos.remove ?? []) store.delete(photoKeyOf(id));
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
    // Premier nom de l'application, gardé : en changer ferait perdre les années déjà enregistrées.
    const request = indexedDB.open('cap', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
