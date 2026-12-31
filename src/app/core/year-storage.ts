import { Injectable } from '@angular/core';
import { photoIdsOf } from '../domain/merge';
import { emptyYear, parseYear, Year } from '../domain/year';

const storeName = 'files';
const keyOf = (year: number) => `annee-${year}`;
const photoPrefix = 'photo-';
const photoKeyOf = (id: string) => photoPrefix + id;
/** Photos affichées sur cet appareil, de la plus ancienne à la plus récente. */
const seenKey = 'photos-vues';
/** Assez pour revenir en arrière dans le fil sans télécharger de nouveau. */
const keptPhotos = 30;
const syncKey = 'sync';
const baseKeyOf = (year: number) => `sync-annee-${year}`;

/** Lien entre cet appareil et un compte. */
export interface SyncRecord {
  readonly userId: number;
  readonly syncedAt: string | null;
}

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

  /** Garde une photo venue de Drive, sauf si son post a été supprimé entre-temps. */
  async savePhoto(year: number, id: string, data: string) {
    await this.transact('readwrite', (store) => {
      const reading = store.get(keyOf(year));
      reading.onsuccess = () => {
        if (reading.result && photoIdsOf(reading.result).includes(id)) store.put(data, photoKeyOf(id));
      };
      return reading;
    });
  }

  /** Note qu'une photo vient d'être affichée : les plus récentes sont les dernières effacées. */
  async markSeen(id: string) {
    await this.transact('readwrite', (store) => {
      const reading = store.get(seenKey);
      reading.onsuccess = () => {
        const others = ((reading.result ?? []) as string[]).filter((other) => other !== id);
        store.put([...others, id].slice(-keptPhotos), seenKey);
      };
      return reading;
    });
  }

  /**
   * Ne garde que les dernières photos vues. `isSafe` dit si une photo est aussi dans Drive : sinon elle
   * reste, quel que soit le nombre. Rien n'est effacé ailleurs que sur cet appareil.
   */
  async trimPhotos(isSafe: (id: string) => boolean) {
    await this.transact('readwrite', (store) => {
      const seen = store.get(seenKey);
      const reading = store.getAllKeys();
      reading.onsuccess = () => {
        const rank = (id: string) => ((seen.result ?? []) as string[]).indexOf(id);
        const ids = (reading.result as string[])
          .filter((key) => key.startsWith(photoPrefix))
          .map((key) => key.slice(photoPrefix.length));
        const excess = Math.max(0, ids.length - keptPhotos);
        const removable = ids.filter(isSafe).sort((a, b) => rank(a) - rank(b));
        for (const id of removable.slice(0, excess)) store.delete(photoKeyOf(id));
      };
      return reading;
    });
  }

  async readSync() {
    return (await this.transact('readonly', (store) => store.get(syncKey))) as SyncRecord | undefined;
  }

  async writeSync(record: SyncRecord) {
    await this.transact('readwrite', (store) => store.put(record, syncKey));
  }

  /** Dernière version commune à l'appareil et à Drive. */
  async readBase(year: number) {
    const base = await this.transact('readonly', (store) => store.get(baseKeyOf(year)));
    return (base as Year | undefined) ?? null;
  }

  async writeBase(base: Year) {
    await this.transact('readwrite', (store) => store.put(base, baseKeyOf(base.year)));
  }

  /**
   * Réunit l'année de Drive à la dernière version enregistrée, dans une seule transaction. L'année de
   * Drive devient la version commune : tout ce qu'elle contient est maintenant pris en compte ici.
   */
  async absorb(
    remote: Year,
    merge: (base: Year | null, stored: Year, remote: Year) => Year,
  ): Promise<Year> {
    const { year } = remote;
    let result: Year | undefined;
    let refusal: unknown;
    await this.transact('readwrite', (store) => {
      const base = store.get(baseKeyOf(year));
      const reading = store.get(keyOf(year));
      reading.onsuccess = () => {
        try {
          const stored = reading.result === undefined ? emptyYear(year) : parseYear(reading.result);
          result = merge(base.result ?? null, stored, remote);
          store.put(result, keyOf(year));
          store.put(remote, baseKeyOf(year));
          const used = new Set(photoIdsOf(result));
          for (const id of photoIdsOf(stored)) if (!used.has(id)) store.delete(photoKeyOf(id));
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
