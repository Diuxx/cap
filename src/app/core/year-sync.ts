import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { isSameYear, mergeYears, photoIdsOf } from '../domain/merge';
import { parseYear, planningYear, Year, YearError } from '../domain/year';
import { isPhoto } from '../domain/year-export';
import { describeIdentityError, IdentityApi, IdentityError, IdentityUser } from './identity-api';
import { JournalStore } from './journal/journal-store';
import { JournalSync } from './journal/journal-sync';
import { YearBackup } from './year-backup';
import { SyncRecord, YearStorage } from './year-storage';
import { YearStore } from './year-store';

export type SyncState =
  /** Appareil jamais relié à un compte. */
  | 'off'
  | 'syncing'
  | 'synced'
  | 'unreachable'
  | 'signed-out'
  | 'drive-refused'
  | 'other-account'
  /** L'appareil et Drive ont deux années différentes : l'utilisateur doit choisir. */
  | 'other-year'
  | 'failed';

/** Année de Drive qui ne peut pas être réunie à celle de l'appareil. */
export interface YearConflict {
  readonly remote: Year;
  readonly version: number;
  /** Faux si l'appareil n'a qu'un brouillon. */
  readonly localFrozen: boolean;
}

const retryDelay = 60_000;
/** Le journal s'enregistre à chaque pause : attendre un peu évite un envoi par phrase. */
const journalDelay = 4_000;
const linkingKey = 'path-linking';
const driveRefusals = [
  'DRIVE_NOT_CONNECTED',
  'DRIVE_RECONNECT_REQUIRED',
  'DRIVE_ACCESS_DENIED',
  'DRIVE_PERMISSION_MISSING',
];
const fileOf = (year: number) => `annee-${year}.json`;
const photoFileOf = (id: string) => `photo-${id}.json`;

/**
 * Garde l'année figée identique sur l'appareil et dans Google Drive. Les photos prises ici partent
 * aussitôt ; celles des autres appareils ne sont téléchargées qu'à l'affichage. Seules les
 * dernières vues restent sur l'appareil.
 */
@Injectable({ providedIn: 'root' })
export class YearSync {
  private readonly api = inject(IdentityApi);
  private readonly store = inject(YearStore);
  private readonly storage = inject(YearStorage);
  private readonly backup = inject(YearBackup);
  private readonly journal = inject(JournalStore);
  private readonly journalSync = inject(JournalSync);
  private readonly record = signal<SyncRecord | null>(null);
  private readonly base = signal<Year | null>(null);
  private running: Promise<void> | null = null;
  /** Téléchargements en cours : la même photo n'est demandée qu'une fois. */
  private readonly downloads = new Map<string, Promise<string | undefined>>();
  private retry: ReturnType<typeof setTimeout> | undefined;
  private journalTimer: ReturnType<typeof setTimeout> | undefined;

  readonly state = signal<SyncState>('off');
  readonly failure = signal('');
  readonly user = signal<IdentityUser | null>(null);
  readonly conflict = signal<YearConflict | null>(null);
  readonly linked = computed(() => this.record() !== null);
  readonly syncedAt = computed(() => this.record()?.syncedAt ?? null);
  private readonly yearPending = computed(() => {
    const year = this.store.year();
    return this.linked() && year.frozenOn !== null && !isSameYear(year, this.base());
  });
  /** Vrai si l'appareil a des changements que Drive n'a pas confirmés. */
  readonly pending = computed(() => this.yearPending() || (this.linked() && this.journalSync.pending()));
  // Après les signaux que la lecture remplit.
  private readonly loaded = this.load();

  constructor() {
    effect(() => {
      // Lire l'année, et pas seulement `yearPending`, relance l'envoi à chaque changement en attente.
      this.store.year();
      if (this.yearPending()) untracked(() => void this.sync());
    });
    effect(() => {
      if (this.journal.revision() && this.linked()) untracked(() => this.syncJournalSoon());
    });
    window.addEventListener('online', () => void this.sync());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void this.sync();
    });
    void this.start();
  }

  /** Synchronise. Une demande faite pendant une synchronisation en cours attend sa fin. */
  sync(): Promise<void> {
    this.running ??= this.run().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  /**
   * Relie l'appareil au compte connecté. Sinon, part vers la connexion Google et renvoie false :
   * `start` termine au retour.
   */
  async link(canRedirect = true): Promise<boolean> {
    await this.loaded;
    const { authenticated, user, driveConnected } = await this.api.session();
    if (!authenticated || !user || !driveConnected) {
      if (!canRedirect) return false;
      sessionStorage.setItem(linkingKey, 'yes');
      this.api.redirect(authenticated ? 'drive' : 'google');
      return false;
    }
    this.user.set(user);
    const known = this.record();
    // Tant qu'aucune année n'est figée ici et qu'aucun journal n'existe, changer de compte ne mélange rien.
    const hasData = this.store.year().frozenOn !== null || this.journal.exists();
    if (known && known.userId !== user.id && hasData) {
      this.state.set('other-account');
      return false;
    }
    if (known?.userId !== user.id) await this.save({ userId: user.id, syncedAt: null });
    await this.sync();
    return true;
  }

  /** Photo à afficher. Venue de Drive, elle est gardée sur l'appareil parmi les dernières vues. */
  async photo(id: string): Promise<string | undefined> {
    const stored = await this.storage.readPhoto(id);
    const photo = stored ?? (await this.findPhoto(id));
    if (photo && !stored) await this.storage.savePhoto(this.store.year().year, id, photo);
    if (photo) await this.storage.markSeen(id);
    return photo;
  }

  /**
   * Photo de l'appareil ou, à défaut, de Drive, sans la garder. Renvoie undefined si elle n'est nulle
   * part, et échoue si Drive ne répond pas.
   */
  async findPhoto(id: string): Promise<string | undefined> {
    const stored = await this.storage.readPhoto(id);
    await this.loaded;
    if (stored || !this.linked()) return stored;
    let download = this.downloads.get(id);
    if (!download) {
      download = this.download(id).finally(() => this.downloads.delete(id));
      this.downloads.set(id, download);
    }
    return download;
  }

  reconnect() {
    this.api.redirect(this.state() === 'drive-refused' ? 'drive' : 'google');
  }

  async logout() {
    await this.api.logout();
    this.user.set(null);
    if (this.linked()) this.state.set('signed-out');
  }

  /** Prend l'année de Drive. Celle de l'appareil est d'abord téléchargée si elle est figée. */
  async keepRemote() {
    const conflict = this.conflict();
    if (!conflict) return;
    await this.running;
    const local = await this.storage.read(conflict.remote.year);
    // Une photo encore dans Drive ne sera plus accessible ensuite : sans elle, rien n'est remplacé.
    if (local?.frozenOn) await this.backup.saveReplaced(local, (id) => this.findPhoto(id));
    await this.storage.absorb(conflict.remote, (_base, _stored, remote) => remote);
    this.conflict.set(null);
    await this.store.refresh();
    await this.sync();
  }

  /** Remplace l'année de Drive par celle de l'appareil. Celle de Drive est d'abord téléchargée. */
  async keepLocal() {
    const conflict = this.conflict();
    if (!conflict) return;
    await this.running;
    const { remote, version } = conflict;
    const local = await this.storage.read(remote.year);
    if (!local?.frozenOn) return;
    const files = new Set(await this.api.list());
    await this.backup.saveReplaced(remote, (id) => this.download(id));
    try {
      await this.api.write(fileOf(remote.year), version, local);
      await this.storage.writeBase(local);
      await this.removePhotos(remote, local, files);
      this.conflict.set(null);
    } catch (error) {
      // Drive a changé depuis l'affichage du choix : la synchronisation le propose de nouveau.
      if (!isConflict(error)) throw error;
    }
    await this.sync();
  }

  /** Passe le journal de cet appareil dans celui de Drive, que `password` ouvre. */
  async uniteJournals(password: string) {
    await navigator.locks.request('path-sync', () => this.journalSync.unite(password));
    await this.sync();
  }

  private async load() {
    try {
      await this.store.load();
      await this.journal.load();
      this.base.set(await this.storage.readBase(this.store.year().year));
      this.record.set((await this.storage.readSync()) ?? null);
    } catch (error) {
      // L'écran signale déjà un stockage illisible.
      console.error(error);
    }
  }

  private async start() {
    await this.loaded;
    const linking = sessionStorage.getItem(linkingKey);
    sessionStorage.removeItem(linkingKey);
    try {
      if (linking && (await this.link(false))) return;
    } catch (error) {
      return this.report(error);
    }
    await this.sync();
  }

  private async run() {
    try {
      // Un changement a pu arriver pendant l'envoi : recommencer jusqu'à ce que tout soit parti.
      do await navigator.locks.request('path-sync', () => this.exchange());
      while (this.state() === 'synced' && this.yearPending());
      if (this.state() === 'synced' && this.journalSync.sendable()) this.syncJournalSoon();
    } catch (error) {
      this.report(error);
    }
  }

  private syncJournalSoon() {
    clearTimeout(this.journalTimer);
    this.journalTimer = setTimeout(() => void this.sync(), journalDelay);
  }

  private async exchange() {
    await this.loaded;
    clearTimeout(this.retry);
    clearTimeout(this.journalTimer);
    const record = this.record();
    if (!record || this.store.unreadable()) return;
    this.state.set('syncing');
    const { user } = await this.api.session();
    this.user.set(user);
    if (!user) return this.state.set('signed-out');
    if (user.id !== record.userId) return this.state.set('other-account');

    const files = new Set(await this.api.list());
    const today = new Date();
    let conflict: YearConflict | null = null;
    for (const year of new Set([today.getFullYear(), planningYear(today), this.store.year().year])) {
      conflict = (await this.exchangeYear(year, files)) ?? conflict;
    }
    this.conflict.set(conflict);
    // `files` vient d'être lu, puis tenu à jour : ce qui y figure est bien dans Drive.
    if (!conflict) await this.storage.trimPhotos((id) => files.has(photoFileOf(id)));
    await this.journalSync.exchange(files);
    await this.save({ ...record, syncedAt: new Date().toISOString() });
    this.state.set(conflict ? 'other-year' : 'synced');
  }

  /** Renvoie l'année de Drive si elle ne peut pas être réunie à celle de l'appareil. */
  private async exchangeYear(year: number, files: Set<string>): Promise<YearConflict | null> {
    const name = fileOf(year);
    for (let attempt = 1; ; attempt++) {
      const stored = await this.storage.read(year);
      let version = 0;
      let remote: Year | null = null;
      if (files.has(name)) {
        const document = await this.api.read(name);
        version = document.version;
        remote = parseRemote(document.data, year);
      }
      // Un brouillon reste sur l'appareil jusqu'au gel.
      if (!remote && !stored?.frozenOn) return null;
      let merged = stored!;
      if (remote) {
        try {
          merged = await this.storage.absorb(remote, mergeYears);
        } catch (error) {
          if (!(error instanceof YearError) || error.code !== 'other-year') throw error;
          return { remote, version, localFrozen: !!stored?.frozenOn };
        }
        await this.store.refresh();
      }
      // Les photos d'abord : un autre appareil ne verra jamais un post avant sa photo.
      await this.sendPhotos(merged, files);
      if (!isSameYear(merged, remote)) {
        try {
          await this.api.write(name, version, merged);
        } catch (error) {
          // Un autre appareil a écrit entre la lecture et l'envoi : relire et réunir de nouveau.
          if (!isConflict(error) || attempt === 3) throw error;
          files.add(name);
          continue;
        }
        if (remote) await this.removePhotos(remote, merged, files);
        await this.storage.writeBase(merged);
      }
      if (this.store.year().year === year) this.base.set(merged);
      return null;
    }
  }

  private async sendPhotos(year: Year, files: Set<string>) {
    for (const id of photoIdsOf(year)) {
      const name = photoFileOf(id);
      if (files.has(name)) continue;
      const data = await this.storage.readPhoto(id);
      if (!data) continue;
      try {
        await this.api.write(name, 0, { data });
      } catch (error) {
        // Une photo ne change jamais : si elle existe déjà, c'est la même.
        if (!isConflict(error)) throw error;
      }
      files.add(name);
    }
  }

  private async download(id: string) {
    let data: unknown;
    try {
      ({ data } = await this.api.read(photoFileOf(id)));
    } catch (error) {
      if (error instanceof IdentityError && error.code === 'SYNC_FILE_NOT_FOUND') return undefined;
      throw error;
    }
    const photo = (data as { data?: unknown } | null)?.data;
    if (isPhoto(photo)) return photo;
    console.warn('Photo de Drive illisible :', id);
    return undefined;
  }

  /** Efface de Drive les photos que `next` n'utilise plus. */
  private async removePhotos(previous: Year, next: Year, files: Set<string>) {
    const used = new Set(photoIdsOf(next));
    for (const id of photoIdsOf(previous)) {
      const name = photoFileOf(id);
      if (used.has(id) || !files.has(name)) continue;
      try {
        // Écrite une seule fois, une photo garde sa première version.
        await this.api.remove(name, 1);
      } catch (error) {
        // L'année est déjà à jour : une photo oubliée dans Drive ne gêne rien.
        console.warn('Photo non effacée de Drive :', error);
      }
      files.delete(name);
    }
  }

  private async save(record: SyncRecord) {
    await this.storage.writeSync(record);
    this.record.set(record);
  }

  private report(error: unknown) {
    const code = error instanceof IdentityError ? error.code : '';
    if (code === 'UNAUTHENTICATED') return this.state.set('signed-out');
    if (driveRefusals.includes(code)) return this.state.set('drive-refused');
    if (code === 'NETWORK_ERROR') this.state.set('unreachable');
    else {
      console.error(code || error);
      this.failure.set(describeIdentityError(error));
      this.state.set('failed');
    }
    this.retry = setTimeout(() => void this.sync(), retryDelay);
  }
}

/** Une donnée inconnue est refusée : rien n'est alors écrit, ni ici ni dans Drive. */
function parseRemote(data: unknown, expected: number) {
  const year = parseYear(data);
  if (year.year !== expected || !year.frozenOn) throw new YearError('invalid');
  return year;
}

function isConflict(error: unknown) {
  return error instanceof IdentityError && error.code === 'SYNC_CONFLICT';
}
