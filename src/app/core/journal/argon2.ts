import { argon2id } from 'hash-wasm';
import { KeyDerivationParameters } from '../../domain/journal-keys';

export type Bytes = Uint8Array<ArrayBuffer>;

/** Transforme le mot de passe du journal en clé de 256 bits. */
export type DeriveKey = (
  password: string,
  salt: Bytes,
  parameters: KeyDerivationParameters,
) => Promise<Bytes>;

export const deriveWithArgon2: DeriveKey = async (password, salt, parameters) => {
  const key = await argon2id({
    // Un même « é » peut être codé de deux façons selon le clavier : on n'en garde qu'une.
    password: password.normalize('NFKC'),
    salt,
    memorySize: parameters.memoryKiB,
    iterations: parameters.iterations,
    parallelism: 1,
    hashLength: 32,
    outputType: 'binary',
  });
  return new Uint8Array(key);
};
