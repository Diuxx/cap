import { Notes, parseNotes } from '../../domain/journal';
import { JournalError, JournalErrorCode } from '../../domain/journal-error';
import {
  DeviceLock,
  EncryptedBlock,
  JournalBlock,
  JournalKeys,
  KeyDerivationParameters,
} from '../../domain/journal-keys';
import { encodeRecoveryKey, readRecoveryKey, recoveryKeyLength } from '../../domain/recovery-key';
import { Bytes, DeriveKey } from './argon2';
import { fromBase64, toBase64 } from './base64';

/** Réglages des nouveaux mots de passe. Ils sont écrits dans le fichier : les changer n'en casse aucun. */
const defaultParameters: KeyDerivationParameters = { memoryKiB: 64 * 1024, iterations: 3 };

/** Clé d'un journal ouvert. Elle ne vit qu'en mémoire. */
export interface JournalKey {
  readonly journal: string;
  /** Octets de la clé, pour la chiffrer avec un nouveau mot de passe ou un nouvel appareil. */
  readonly bytes: Bytes;
  readonly content: CryptoKey;
}

/** Secret qu'un appareil redonne après avoir reconnu la personne. */
export interface DeviceSecret {
  readonly id: string;
  readonly salt: string;
  readonly secret: Bytes;
}

/** Un journal n'a qu'une clé, tirée au hasard. Le reste sert à la retrouver. */
export async function createKeys(password: string, deriveKey: DeriveKey) {
  const key = await importJournalKey(toBase64(randomBytes(16)), randomBytes(32));
  const recoveryKey = await computeRecoveryKey(key);
  const keys: JournalKeys = {
    type: 'path-journal-keys',
    format: 1,
    journal: key.journal,
    password: await lockWithPassword(key, password, deriveKey),
    recovery: await encrypt(await recoveryLock(recoveryKey), key.bytes, aad(key.journal, 'recovery')),
    devices: [],
  };
  return { keys, key };
}

export async function openWithPassword(password: string, keys: JournalKeys, deriveKey: DeriveKey) {
  const { kdf, key } = keys.password;
  const lock = await importAes(await deriveKey(password, fromBase64(kdf.salt), kdf));
  const bytes = await decrypt(lock, key, aad(keys.journal, 'password'), 'wrong-password');
  return importJournalKey(keys.journal, bytes);
}

export async function openWithRecoveryKey(text: string, keys: JournalKeys) {
  const recoveryKey = readRecoveryKey(text);
  if (recoveryKey.length !== recoveryKeyLength) throw new JournalError('wrong-recovery-key');
  const lock = await recoveryLock(recoveryKey);
  const purpose = aad(keys.journal, 'recovery');
  return importJournalKey(
    keys.journal,
    await decrypt(lock, keys.recovery, purpose, 'wrong-recovery-key'),
  );
}

export async function openWithDevice(secret: Bytes, device: DeviceLock, keys: JournalKeys) {
  const lock = await deriveAes(secret, 'device');
  const bytes = await decrypt(lock, device.key, aad(keys.journal, 'device'), 'damaged');
  return importJournalKey(keys.journal, bytes);
}

export async function lockWithPassword(
  { journal, bytes }: JournalKey,
  password: string,
  deriveKey: DeriveKey,
): Promise<JournalKeys['password']> {
  const salt = randomBytes(16);
  const lock = await importAes(await deriveKey(password, salt, defaultParameters));
  return {
    kdf: { name: 'argon2id', ...defaultParameters, salt: toBase64(salt) },
    key: await encrypt(lock, bytes, aad(journal, 'password')),
  };
}

export async function lockWithDevice(
  { journal, bytes }: JournalKey,
  { id, salt, secret }: DeviceSecret,
): Promise<DeviceLock> {
  const lock = await deriveAes(secret, 'device');
  return { id, salt, key: await encrypt(lock, bytes, aad(journal, 'device')) };
}

/** Calculée depuis la clé du journal : elle reste la même et n'a pas besoin d'être enregistrée. */
export async function computeRecoveryKey({ bytes }: JournalKey) {
  return encodeRecoveryKey(await deriveBytes(bytes, 'recovery-key', recoveryKeyLength));
}

export async function encryptYear(key: JournalKey, year: number, notes: Notes): Promise<JournalBlock> {
  const content = await compress(new TextEncoder().encode(JSON.stringify(notes)));
  const block = await encrypt(key.content, content, aad(key.journal, `year:${year}`));
  return { type: 'path-journal-year', format: 1, journal: key.journal, year, ...block };
}

export async function decryptYear(key: JournalKey, block: JournalBlock): Promise<Notes> {
  const purpose = aad(key.journal, `year:${block.year}`);
  const content = await decompress(await decrypt(key.content, block, purpose, 'damaged'));
  return parseNotes(JSON.parse(new TextDecoder().decode(content)), block.year);
}

export function randomBytes(length: number): Bytes {
  return crypto.getRandomValues(new Uint8Array(length));
}

async function importJournalKey(journal: string, bytes: Bytes): Promise<JournalKey> {
  return { journal, bytes, content: await importAes(bytes) };
}

function importAes(bytes: Bytes) {
  return crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

// La clé de secours et le secret d'un appareil sont déjà impossibles à deviner : Argon2 n'ajouterait rien.
const recoveryLock = (recoveryKey: string) =>
  deriveAes(new TextEncoder().encode(recoveryKey), 'recovery');

async function deriveAes(secret: Bytes, purpose: string) {
  return importAes(await deriveBytes(secret, purpose, 32));
}

async function deriveBytes(secret: Bytes, purpose: string, length: number): Promise<Bytes> {
  const source = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']);
  const info = new TextEncoder().encode(`path-journal:1:${purpose}`);
  const parameters = { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(), info };
  return new Uint8Array(await crypto.subtle.deriveBits(parameters, source, length * 8));
}

// Le journal et l'usage sont authentifiés avec les données : un bloc ne peut pas prendre la place d'un autre.
function aad(journal: string, purpose: string) {
  return new TextEncoder().encode(`path-journal:1:${journal}:${purpose}`);
}

async function encrypt(key: CryptoKey, data: Bytes, additionalData: Bytes): Promise<EncryptedBlock> {
  // AES-GCM perd sa sécurité si un IV sert deux fois avec la même clé.
  const iv = randomBytes(12);
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData }, key, data);
  return { iv: toBase64(iv), data: toBase64(new Uint8Array(encrypted)) };
}

async function decrypt(
  key: CryptoKey,
  { iv, data }: EncryptedBlock,
  additionalData: Bytes,
  failure: JournalErrorCode,
): Promise<Bytes> {
  try {
    const algorithm = { name: 'AES-GCM', iv: fromBase64(iv), additionalData };
    return new Uint8Array(await crypto.subtle.decrypt(algorithm, key, fromBase64(data)));
  } catch {
    throw new JournalError(failure);
  }
}

const compress = (bytes: Bytes) => transform(bytes, new CompressionStream('gzip'));
const decompress = (bytes: Bytes) => transform(bytes, new DecompressionStream('gzip'));

async function transform(bytes: Bytes, stream: CompressionStream | DecompressionStream) {
  const output = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(output).arrayBuffer());
}
