import { computed, inject, Injectable, signal } from '@angular/core';
import { JournalError } from '../../domain/journal-error';
import { JournalKeys, mergeKeys, parseBlock, parseKeys } from '../../domain/journal-keys';
import { IdentityApi, IdentityError } from '../identity-api';
import { JournalStorage } from './journal-storage';
import { JournalStore } from './journal-store';

const keysFile = 'note-cles.json';
const yearPattern = /^note-(\d{4})\.json$/;
const fileOf = (year: number) => `note-${year}.json`;
const attempts = 3;

/**
 * Échange les blocs chiffrés avec Drive. Journal fermé, ils passent tels quels d'un côté à l'autre ; seule
 * une année modifiée des deux côtés attend l'ouverture, car il faut la clé pour réunir ses notes.
 */
@Injectable({ providedIn: 'root' })
export class JournalSync {
  private readonly api = inject(IdentityApi);
  private readonly storage = inject(JournalStorage);
  private readonly store = inject(JournalStore);
  private readonly waiting = signal(false);

  /** Autre journal trouvé dans Drive : les deux ne se réunissent qu'avec leurs mots de passe. */
  readonly other = signal<JournalKeys | null>(null);
  readonly pending = signal(false);
  /** Vrai s'il reste des changements que rien n'empêche d'envoyer. */
  readonly sendable = computed(() => this.pending() && !this.waiting() && !this.other());

  /** `files` liste les fichiers de Drive, et reste à jour. */
  async exchange(files: Set<string>) {
    try {
      this.waiting.set(false);
      const journal = await this.exchangeKeys(files);
      if (!journal) return;
      const remoteYears = [...files].flatMap((name) => yearPattern.exec(name)?.[1] ?? []).map(Number);
      for (const year of new Set([...(await this.storage.listYears()), ...remoteYears])) {
        await this.exchangeYear(journal, year, files);
      }
    } finally {
      this.pending.set(await this.hasChanges());
    }
  }

  async unite(password: string) {
    const other = this.other();
    if (!other) return;
    await this.store.adopt(other, password);
    this.other.set(null);
  }

  /** Renvoie le journal commun, ou null s'il n'y en a pas. */
  private async exchangeKeys(files: Set<string>): Promise<string | null> {
    for (let attempt = 1; ; attempt++) {
      const stored = await this.storage.readKeys();
      let version = 0;
      let remote: JournalKeys | null = null;
      if (files.has(keysFile)) {
        const document = await this.api.read(keysFile);
        version = document.version;
        remote = parseKeys(document.data);
      }
      if (!stored && !remote) return null;
      const different = !!stored && !!remote && stored.journal !== remote.journal;
      this.other.set(different ? remote : null);
      if (different) return null;

      let keys = stored!;
      if (remote) {
        const theirs = remote;
        const base = await this.storage.readKeysBase();
        keys = await this.storage.updateKeys((mine) => (mine ? mergeKeys(base, mine, theirs) : theirs));
        await this.storage.writeKeysBase(theirs);
        await this.store.reload();
      }
      if (remote && isSameKeys(keys, remote)) return keys.journal;
      if (await this.send(keysFile, version, keys, files, attempt)) {
        await this.storage.writeKeysBase(keys);
        return keys.journal;
      }
    }
  }

  private async exchangeYear(journal: string, year: number, files: Set<string>) {
    const name = fileOf(year);
    for (let attempt = 1; ; attempt++) {
      let version = 0;
      let remote = null;
      if (files.has(name)) {
        const document = await this.api.read(name);
        version = document.version;
        remote = parseBlock(document.data, journal, year);
      }
      const local = await this.storage.readBlock(journal, year);
      const base = await this.storage.readBase(year);
      if (local?.iv === remote?.iv) {
        if (remote) await this.storage.writeBase(remote);
        return;
      }
      if (remote && remote.iv !== base?.iv) {
        const changedHere = local && local.iv !== base?.iv;
        if (!changedHere) {
          // Un autre onglet a pu écrire entre-temps : recommencer avec son bloc.
          if (!(await this.storage.replaceBlock(local?.iv ?? null, remote, { asBase: true }))) continue;
          return this.store.absorb(year);
        }
        if (!(await this.store.combine(remote, base))) return this.waiting.set(true);
        continue;
      }
      if (!local) return;
      if (await this.send(name, version, local, files, attempt)) {
        return this.storage.writeBase(local);
      }
    }
  }

  /** Renvoie faux si un autre appareil a écrit entre la lecture et l'envoi : il faut alors relire. */
  private async send(
    name: string,
    version: number,
    data: object,
    files: Set<string>,
    attempt: number,
  ): Promise<boolean> {
    try {
      await this.api.write(name, version, data);
      files.add(name);
      return true;
    } catch (error) {
      const isConflict = error instanceof IdentityError && error.code === 'SYNC_CONFLICT';
      if (!isConflict || attempt >= attempts) throw error;
      files.add(name);
      return false;
    }
  }

  private async hasChanges() {
    try {
      const keys = await this.storage.readKeys();
      if (!keys) return false;
      if (!isSameKeys(keys, await this.storage.readKeysBase())) return true;
      for (const year of await this.storage.listYears()) {
        const block = await this.storage.readBlock(keys.journal, year);
        if (block?.iv !== (await this.storage.readBase(year))?.iv) return true;
      }
      return false;
    } catch (error) {
      if (error instanceof JournalError) return false;
      throw error;
    }
  }
}

/** Chaque IV ne sert qu'une fois : il identifie une version du verrou. */
function isSameKeys(a: JournalKeys, b: JournalKeys | null) {
  const marksOf = ({ journal, password, devices }: JournalKeys) =>
    [journal, password.key.iv, ...devices.map(({ key }) => key.iv).sort()].join();
  return b !== null && marksOf(a) === marksOf(b);
}
