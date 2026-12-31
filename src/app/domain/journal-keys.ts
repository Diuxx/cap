import { JournalError } from './journal-error';
import { mergeItems } from './merge';

export interface KeyDerivationParameters {
  readonly memoryKiB: number;
  readonly iterations: number;
}

export interface EncryptedBlock {
  readonly iv: string;
  readonly data: string;
}

/** Clé du journal, chiffrée par une clé que seul un appareil peut redonner. */
export interface DeviceLock {
  /** Identifiant de la clé d'accès, en base64. */
  readonly id: string;
  readonly salt: string;
  readonly key: EncryptedBlock;
}

/**
 * La même clé du journal, chiffrée de plusieurs façons. Les octets sont en base64. Rien ici n'ouvre
 * le journal sans le mot de passe, la clé de secours ou un appareil activé.
 */
export interface JournalKeys {
  readonly type: 'path-journal-keys';
  readonly format: 1;
  /** Distingue deux journaux créés séparément. */
  readonly journal: string;
  readonly password: {
    readonly kdf: KeyDerivationParameters & { readonly name: 'argon2id'; readonly salt: string };
    readonly key: EncryptedBlock;
  };
  readonly recovery: EncryptedBlock;
  readonly devices: readonly DeviceLock[];
}

/** Notes d'une année, chiffrées en un seul bloc. */
export interface JournalBlock extends EncryptedBlock {
  readonly type: 'path-journal-year';
  readonly format: 1;
  readonly journal: string;
  readonly year: number;
}

export function parseKeys(value: unknown): JournalKeys {
  const keys = parseHeader(value, 'path-journal-keys');
  const { journal, password, recovery, devices } = keys;
  if (
    !isRecord(password) ||
    !isKdf(password['kdf']) ||
    !isBlock(password['key']) ||
    !isBlock(recovery) ||
    !Array.isArray(devices) ||
    !devices.every(isDeviceLock)
  ) {
    throw new JournalError('damaged');
  }
  return {
    type: 'path-journal-keys',
    format: 1,
    journal: journal as string,
    password: { kdf: password['kdf'], key: password['key'] },
    recovery,
    devices,
  };
}

export function parseBlock(value: unknown, journal: string, year: number): JournalBlock {
  const block = parseHeader(value, 'path-journal-year');
  if (!isBlock(block) || block['journal'] !== journal || block['year'] !== year) {
    throw new JournalError('damaged');
  }
  const { iv, data } = block;
  return { type: 'path-journal-year', format: 1, journal, year, iv, data };
}

/**
 * Réunit les clés de cet appareil et celles de Drive, depuis leur dernière version commune. Un mot de
 * passe changé d'un seul côté l'emporte ; changé des deux, celui de Drive est gardé.
 */
export function mergeKeys(
  base: JournalKeys | null,
  local: JournalKeys,
  remote: JournalKeys,
): JournalKeys {
  if (local.journal !== remote.journal) throw new JournalError('other-journal');
  const changedHere = local.password.key.iv !== base?.password.key.iv;
  const changedThere = remote.password.key.iv !== base?.password.key.iv;
  return {
    ...remote,
    password: base && changedHere && !changedThere ? local.password : remote.password,
    devices: mergeItems(
      base?.devices,
      local.devices,
      remote.devices,
      ({ id }) => id,
      (_base, mine) => mine,
    ),
  };
}

function parseHeader(value: unknown, type: string) {
  if (!isRecord(value) || value['type'] !== type) throw new JournalError('damaged');
  if (typeof value['format'] === 'number' && value['format'] > 1) throw new JournalError('unsupported');
  if (value['format'] !== 1 || !isBase64(value['journal'])) throw new JournalError('damaged');
  return value;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isBase64(value: unknown): value is string {
  return typeof value === 'string' && value.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(value);
}

function isBlock<T>(value: T): value is T & EncryptedBlock {
  return isRecord(value) && isBase64(value['iv']) && isBase64(value['data']);
}

function isDeviceLock(value: unknown): value is DeviceLock {
  return isRecord(value) && isBase64(value['id']) && isBase64(value['salt']) && isBlock(value['key']);
}

// Les bornes évitent qu'un fichier modifié bloque l'appareil ou demande un calcul trop faible.
function isKdf(value: unknown): value is JournalKeys['password']['kdf'] {
  return (
    isRecord(value) &&
    value['name'] === 'argon2id' &&
    isBase64(value['salt']) &&
    isIntegerBetween(value['memoryKiB'], 19 * 1024, 256 * 1024) &&
    isIntegerBetween(value['iterations'], 2, 10)
  );
}

function isIntegerBetween(value: unknown, minimum: number, maximum: number) {
  return Number.isInteger(value) && (value as number) >= minimum && (value as number) <= maximum;
}
