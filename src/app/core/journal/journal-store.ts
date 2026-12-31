import { computed, inject, Injectable, signal } from '@angular/core';
import {
  isSameNotes,
  mergeNotes,
  Notes,
  notesOfYear,
  replaceYear,
  restoreNotes,
  writeNote,
  yearOf,
} from '../../domain/journal';
import { JournalError } from '../../domain/journal-error';
import { JournalExport } from '../../domain/journal-export';
import { JournalBlock, JournalKeys } from '../../domain/journal-keys';
import { Notifications } from '../notifications';
import { DeviceKey } from './device-key';
import {
  computeRecoveryKey,
  createKeys,
  decryptYear,
  encryptYear,
  JournalKey,
  lockWithDevice,
  lockWithPassword,
  openWithDevice,
  openWithPassword,
  openWithRecoveryKey,
} from './journal-crypto';
import { JournalStorage } from './journal-storage';
import { DERIVE_KEY } from './key-derivation';

/** Attend une pause dans la frappe. Fermer le journal n'attend pas. */
const saveDelay = 250;

/** Journal préparé, pas encore enregistré. */
export interface JournalDraft {
  readonly keys: JournalKeys;
  readonly key: JournalKey;
  readonly recoveryKey: string;
}

/** Journal ouvert. Il reste utilisable le temps de ses dernières écritures, même après la fermeture. */
interface OpenedJournal {
  key: JournalKey;
  notes: Notes;
  /** Années modifiées, pas encore enregistrées. */
  readonly changed: Set<number>;
  /** Ce qui est enregistré pour chaque année, tel que cet onglet l'a vu en dernier. */
  readonly known: Map<number, { readonly iv: string | null; readonly notes: Notes }>;
}

/** Ouvre, modifie et ferme le journal. La clé et les textes déchiffrés ne sortent pas de la mémoire. */
@Injectable({ providedIn: 'root' })
export class JournalStore {
  private readonly storage = inject(JournalStorage);
  private readonly device = inject(DeviceKey);
  private readonly deriveKey = inject(DERIVE_KEY);
  private readonly notifications = inject(Notifications);
  private readonly keys = signal<JournalKeys | null>(null);
  private readonly deviceId = signal<string | null>(null);
  private readonly shown = signal<Notes | null>(null);
  private opened: OpenedJournal | null = null;
  private saving: ReturnType<typeof setTimeout> | undefined;
  private writes: Promise<unknown> = Promise.resolve();
  private loading: Promise<void> | undefined;
  /** Sauvegarde à réunir à la prochaine ouverture : sans la clé, elle est illisible. */
  private backup: JournalExport | null = null;

  readonly exists = computed(() => this.keys() !== null);
  readonly isOpen = computed(() => this.shown() !== null);
  readonly notes = computed(() => this.shown() ?? {});
  readonly unsaved = signal(false);
  readonly unreadable = signal(false);
  /** Vrai si cet appareil a été activé et que son verrou existe toujours. */
  readonly opensWithDevice = computed(() => this.deviceLock() !== undefined);
  /** Change à chaque écriture et à chaque ouverture, pour relancer la synchronisation. */
  readonly revision = signal(0);

  private readonly deviceLock = computed(() =>
    this.keys()?.devices.find(({ id }) => id === this.deviceId()),
  );

  load() {
    return (this.loading ??= this.reload());
  }

  /** Relit les clés, qu'un autre onglet ou la synchronisation a pu changer. */
  async reload() {
    try {
      this.keys.set(await this.storage.readKeys());
      this.deviceId.set(await this.storage.readDevice());
      this.unreadable.set(false);
    } catch (error) {
      console.error('Journal illisible :', error);
      this.unreadable.set(true);
    }
  }

  async prepare(password: string): Promise<JournalDraft> {
    const { keys, key } = await createKeys(password, this.deriveKey);
    return { keys, key, recoveryKey: await computeRecoveryKey(key) };
  }

  async create({ keys, key }: JournalDraft) {
    this.keys.set(await this.storage.createKeys(keys));
    await this.show(key);
    // Sans cette demande, le navigateur peut effacer les données d'un site peu visité.
    navigator.storage?.persist?.().catch((error) => console.warn('Stockage durable refusé :', error));
  }

  async openWithPassword(password: string) {
    await this.show(await openWithPassword(password, await this.readKeys(), this.deriveKey));
  }

  async openWithDevice() {
    const lock = this.deviceLock();
    if (!lock) throw new JournalError('device-refused');
    const secret = await this.device.readSecret(lock);
    await this.show(await openWithDevice(secret, lock, await this.readKeys()));
  }

  /** Vérifie la clé de secours et renvoie de quoi choisir un nouveau mot de passe. */
  async checkRecoveryKey(text: string) {
    return openWithRecoveryKey(text, await this.readKeys());
  }

  /** Remplace un mot de passe oublié, puis ouvre le journal. */
  async renewPassword(key: JournalKey, password: string) {
    await this.replacePassword(key, password);
    await this.show(key);
  }

  /** Le mot de passe actuel est exigé, car le journal a pu être ouvert avec l'appareil. */
  async changePassword(current: string, next: string) {
    const key = await openWithPassword(current, await this.readKeys(), this.deriveKey);
    await this.replacePassword(key, next);
  }

  async activateDevice() {
    const secret = await this.device.register();
    const lock = await lockWithDevice(this.requireOpened().key, secret);
    await this.changeKeys((keys) => ({ ...keys, devices: [...keys.devices, lock] }));
    await this.storage.writeDevice(lock.id);
    this.deviceId.set(lock.id);
  }

  async deactivateDevice() {
    const id = this.deviceId();
    if (!id) return;
    await this.changeKeys((keys) => ({
      ...keys,
      devices: keys.devices.filter((device) => device.id !== id),
    }));
    await this.storage.writeDevice(null);
    this.deviceId.set(null);
    this.device.forget(id);
  }

  readRecoveryKey() {
    return computeRecoveryKey(this.requireOpened().key);
  }

  /** Affiche le changement tout de suite et l'enregistre à la première pause. */
  write(date: string, text: string) {
    const opened = this.requireOpened();
    opened.notes = writeNote(opened.notes, date, text);
    opened.changed.add(yearOf(date));
    this.shown.set(opened.notes);
    this.unsaved.set(true);
    clearTimeout(this.saving);
    this.saving = setTimeout(() => void this.save(), saveDelay);
  }

  /** Enregistre ce qui attend. */
  save(): Promise<unknown> {
    clearTimeout(this.saving);
    const { opened } = this;
    if (!opened?.changed.size) return this.writes;
    return this.enqueue(async () => {
      try {
        for (const year of [...opened.changed]) {
          opened.changed.delete(year);
          await this.saveYear(opened, year).catch((error) => {
            opened.changed.add(year);
            throw error;
          });
        }
        if (this.opened === opened) this.unsaved.set(opened.changed.size > 0);
      } catch (error) {
        console.error('Journal non enregistré :', error);
        const message = 'Ta note n’est pas enregistrée sur cet appareil.';
        this.notifications.show(message, { variant: 'error', duration: 0 });
      }
    });
  }

  /** Efface le journal de l'écran tout de suite, et termine l'enregistrement ensuite. */
  lock() {
    const saved = this.save();
    this.opened = null;
    this.shown.set(null);
    this.unsaved.set(false);
    return saved;
  }

  /** Sauvegarde chiffrée, telle qu'elle est sur l'appareil. */
  async export(): Promise<JournalExport> {
    await this.save();
    const keys = await this.readKeys();
    const years: JournalBlock[] = [];
    for (const year of await this.storage.listYears()) {
      const block = await this.storage.readBlock(keys.journal, year);
      if (block) years.push(block);
    }
    return { keys, years };
  }

  /** Renvoie vrai si la sauvegarde est en place, et faux si elle attend l'ouverture du journal. */
  async restore(backup: JournalExport): Promise<boolean> {
    await this.load();
    const keys = this.keys();
    if (!keys) {
      await this.storage.replaceJournal(backup.keys, backup.years, null);
      await this.reload();
      this.touch();
      return true;
    }
    if (keys.journal !== backup.keys.journal) throw new JournalError('other-journal');
    this.backup = backup;
    if (!this.opened) return false;
    await this.takeBackup(this.opened);
    return true;
  }

  /** Prend en compte un bloc que la synchronisation vient d'enregistrer. */
  async absorb(year: number) {
    const { opened } = this;
    if (opened) await this.enqueue(() => this.saveYear(opened, year));
  }

  /** Réunit un bloc de Drive au journal. Renvoie faux si le journal est fermé. */
  async combine(remote: JournalBlock, base: JournalBlock | null): Promise<boolean> {
    const { opened } = this;
    if (!opened) return false;
    const { year } = remote;
    await this.enqueue(async () => {
      const theirs = await decryptYear(opened.key, remote);
      const common = base ? await decryptYear(opened.key, base) : {};
      this.change(opened, year, (mine) => mergeNotes(common, mine, theirs));
      await this.saveYear(opened, year);
      await this.storage.writeBase(remote);
    });
    return true;
  }

  /** Passe les notes ouvertes dans le journal `keys` de Drive, que `password` ouvre. */
  async adopt(keys: JournalKeys, password: string) {
    const key = await openWithPassword(password, keys, this.deriveKey);
    await this.save();
    const opened = this.requireOpened();
    await this.enqueue(async () => {
      const years = [...new Set(Object.keys(opened.notes).map(yearOf))];
      const blocks = await Promise.all(
        years.map((year) => encryptYear(key, year, notesOfYear(opened.notes, year))),
      );
      await this.storage.replaceJournal(keys, blocks, keys);
    });
    await this.reload();
    await this.show(key);
  }

  private async readKeys() {
    const keys = await this.storage.readKeys();
    if (!keys) throw new JournalError('damaged');
    this.keys.set(keys);
    return keys;
  }

  private async replacePassword(key: JournalKey, password: string) {
    const lock = await lockWithPassword(key, password, this.deriveKey);
    await this.changeKeys((keys) => ({ ...keys, password: lock }));
  }

  private async changeKeys(change: (keys: JournalKeys) => JournalKeys) {
    const next = await this.storage.updateKeys((stored) => {
      if (!stored) throw new JournalError('damaged');
      return change(stored);
    });
    this.keys.set(next);
    this.touch();
  }

  private async show(key: JournalKey) {
    // Les dernières écritures d'avant la fermeture doivent être finies avant de relire.
    await this.writes;
    const opened: OpenedJournal = { key, notes: {}, changed: new Set(), known: new Map() };
    for (const year of await this.storage.listYears()) {
      const block = await this.storage.readBlock(key.journal, year);
      if (!block) continue;
      const notes = await decryptYear(key, block);
      opened.known.set(year, { iv: block.iv, notes });
      opened.notes = { ...opened.notes, ...notes };
    }
    this.opened = opened;
    this.shown.set(opened.notes);
    await this.takeBackup(opened);
    this.touch();
  }

  private async takeBackup(opened: OpenedJournal) {
    const { backup } = this;
    if (backup?.keys.journal !== opened.key.journal) return;
    this.backup = null;
    for (const block of backup.years) {
      const saved = await decryptYear(opened.key, block);
      this.change(opened, block.year, (notes) => restoreNotes(notes, saved));
      opened.changed.add(block.year);
    }
    await this.save();
    this.notifications.show('Les jours de ta sauvegarde sont là.', { variant: 'success' });
  }

  private change(opened: OpenedJournal, year: number, edit: (notes: Notes) => Notes) {
    opened.notes = replaceYear(opened.notes, year, edit(notesOfYear(opened.notes, year)));
    if (this.opened === opened) this.shown.set(opened.notes);
  }

  /** Enregistre une année après y avoir réuni ce qu'un autre onglet a écrit entre-temps. */
  private async saveYear(opened: OpenedJournal, year: number) {
    for (;;) {
      const stored = await this.storage.readBlock(opened.key.journal, year);
      const known = opened.known.get(year) ?? { iv: null, notes: {} };
      if ((stored?.iv ?? null) !== known.iv) {
        const theirs = stored ? await decryptYear(opened.key, stored) : {};
        this.change(opened, year, (mine) => mergeNotes(known.notes, mine, theirs));
        opened.known.set(year, { iv: stored?.iv ?? null, notes: theirs });
        continue;
      }
      const notes = notesOfYear(opened.notes, year);
      if (isSameNotes(notes, known.notes)) return;
      const block = await encryptYear(opened.key, year, notes);
      if (await this.storage.replaceBlock(known.iv, block)) {
        opened.known.set(year, { iv: block.iv, notes });
        return this.touch();
      }
    }
  }

  private enqueue<T>(action: () => Promise<T>): Promise<T> {
    const result = this.writes.then(action);
    this.writes = result.catch(() => {});
    return result;
  }

  private touch() {
    this.revision.update((count) => count + 1);
  }

  private requireOpened() {
    if (!this.opened) throw new JournalError('locked');
    return this.opened;
  }
}
