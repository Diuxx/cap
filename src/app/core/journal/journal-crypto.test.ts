import { describe, expect, it } from 'vitest';
import { parseJournal, serializeJournal } from '../../domain/journal-export';
import { JournalKeys, mergeKeys, parseBlock, parseKeys } from '../../domain/journal-keys';
import { DeriveKey, deriveWithArgon2 } from './argon2';
import {
  computeRecoveryKey,
  createKeys,
  decryptYear,
  encryptYear,
  lockWithDevice,
  lockWithPassword,
  openWithDevice,
  openWithPassword,
  openWithRecoveryKey,
  randomBytes,
} from './journal-crypto';

/** Remplace Argon2, volontairement lent. */
const quickly: DeriveKey = async (password, salt) => {
  const input = new Uint8Array([...new TextEncoder().encode(password), ...salt]);
  return new Uint8Array(await crypto.subtle.digest('SHA-256', input));
};
const password = 'une phrase secrète';
const notes = { '2027-06-18': 'Couru sous la pluie, 6 km.' };

describe('chiffrement du journal', () => {
  it('s’ouvre avec le mot de passe, la clé de secours ou l’appareil', async () => {
    const { keys, key } = await createKeys(password, quickly);
    const block = await encryptYear(key, 2027, notes);
    expect(await decryptYear(await openWithPassword(password, keys, quickly), block)).toEqual(notes);

    const recoveryKey = await computeRecoveryKey(key);
    expect(recoveryKey).toMatch(/^[0-9A-HJKMNP-TV-Z]{28}$/);
    const typed = ` ${recoveryKey.toLowerCase().replace(/0/g, 'o').replace(/1/g, 'l')} `;
    expect(await decryptYear(await openWithRecoveryKey(typed, keys), block)).toEqual(notes);

    const secret = randomBytes(32);
    const device = await lockWithDevice(key, { id: 'AAAA', salt: 'AAAA', secret });
    expect(await decryptYear(await openWithDevice(secret, device, keys), block)).toEqual(notes);
    await expect(openWithDevice(randomBytes(32), device, keys)).rejects.toThrow('illisible');
  });

  it('refuse un mauvais secret', async () => {
    const { keys } = await createKeys(password, quickly);
    await expect(openWithPassword('autre phrase', keys, quickly)).rejects.toThrow('mot de passe');
    await expect(openWithRecoveryKey('ABCD', keys)).rejects.toThrow('clé de secours');
    await expect(openWithRecoveryKey('0'.repeat(28), keys)).rejects.toThrow('clé de secours');
  });

  it('refuse un bloc modifié, déplacé ou d’un autre journal', async () => {
    const { key } = await createKeys(password, quickly);
    const block = await encryptYear(key, 2027, notes);
    const { key: other } = await createKeys(password, quickly);
    const data = (block.data[0] === 'A' ? 'B' : 'A') + block.data.slice(1);
    await expect(decryptYear(key, { ...block, data })).rejects.toThrow('illisible');
    await expect(decryptYear(key, { ...block, year: 2026 })).rejects.toThrow('illisible');
    await expect(decryptYear(other, block)).rejects.toThrow('illisible');
    expect(() => parseBlock(block, other.journal, 2027)).toThrow('illisible');
  });

  it('n’utilise jamais deux fois le même IV', async () => {
    const { key } = await createKeys(password, quickly);
    const blocks = await Promise.all([1, 2, 3].map(() => encryptYear(key, 2027, notes)));
    expect(new Set(blocks.map(({ iv }) => iv)).size).toBe(3);
  });

  it('change de mot de passe sans changer les notes ni la clé de secours', async () => {
    const { keys, key } = await createKeys(password, quickly);
    const block = await encryptYear(key, 2027, notes);
    const next = { ...keys, password: await lockWithPassword(key, 'nouvelle phrase', quickly) };
    await expect(openWithPassword(password, next, quickly)).rejects.toThrow('mot de passe');
    const opened = await openWithPassword('nouvelle phrase', next, quickly);
    expect(await decryptYear(opened, block)).toEqual(notes);
    expect(await computeRecoveryKey(opened)).toBe(await computeRecoveryKey(key));
  });

  it('calcule la clé avec Argon2id, quel que soit le codage des accents', async () => {
    const salt = new Uint8Array(16);
    const parameters = { memoryKiB: 19 * 1024, iterations: 2 };
    const composed = await deriveWithArgon2('\u00e9t\u00e9', salt, parameters);
    expect(composed).toHaveLength(32);
    expect(await deriveWithArgon2('e\u0301te\u0301', salt, parameters)).toEqual(composed);
  });
});

describe('fichiers du journal', () => {
  it('relit sa propre sauvegarde, où rien n’est en clair', async () => {
    const { keys, key } = await createKeys(password, quickly);
    const years = [await encryptYear(key, 2027, notes)];
    const text = serializeJournal({ keys, years });
    expect(text).not.toContain('Couru');
    expect(parseJournal(text)).toEqual({ keys, years });
  });

  it('distingue un autre fichier d’un journal abîmé ou trop récent', async () => {
    const { keys } = await createKeys(password, quickly);
    expect(parseJournal('pas du JSON')).toBeNull();
    expect(parseJournal('{"type":"cap-export"}')).toBeNull();
    const read = (changes: object) => () =>
      parseJournal(JSON.stringify({ type: 'path-journal', format: 1, keys, years: [], ...changes }));
    expect(read({ format: 2 })).toThrow('plus récente');
    expect(read({ keys: {} })).toThrow('illisible');
    expect(read({ years: [null] })).toThrow('illisible');
  });

  it('refuse des réglages Argon2 trop faibles ou démesurés', async () => {
    const { keys } = await createKeys(password, quickly);
    for (const memoryKiB of [8, 4 * 1024 * 1024]) {
      const kdf = { ...keys.password.kdf, memoryKiB };
      expect(() => parseKeys({ ...keys, password: { ...keys.password, kdf } })).toThrow('illisible');
    }
  });

  it('réunit les appareils et garde le mot de passe changé', async () => {
    const { keys: base, key } = await createKeys(password, quickly);
    const deviceOf = (id: string) => lockWithDevice(key, { id, salt: 'AAAA', secret: randomBytes(32) });
    const changed = await lockWithPassword(key, 'nouvelle phrase', quickly);
    const local: JournalKeys = { ...base, devices: [await deviceOf('AAAA')], password: changed };
    const remote: JournalKeys = { ...base, devices: [await deviceOf('BBBB')] };
    const merged = mergeKeys(base, local, remote);
    expect(merged.devices.map(({ id }) => id).sort()).toEqual(['AAAA', 'BBBB']);
    expect(merged.password).toEqual(changed);
    expect(mergeKeys(merged, base, merged).password).toEqual(base.password);
    const { keys: other } = await createKeys(password, quickly);
    expect(() => mergeKeys(null, base, other)).toThrow('autre journal');
  });
});
