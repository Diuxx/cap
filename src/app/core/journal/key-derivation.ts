import { InjectionToken } from '@angular/core';
import { Bytes, DeriveKey } from './argon2';

/** Calcule la clé hors du fil principal. Le worker est arrêté ensuite pour rendre sa mémoire. */
const deriveInWorker: DeriveKey = (password, salt, parameters) => {
  const worker = new Worker(new URL('./key-derivation.worker', import.meta.url), { type: 'module' });
  return new Promise<Bytes>((resolve, reject) => {
    worker.onmessage = ({ data }) => (data.key ? resolve(data.key) : reject(new Error(data.error)));
    worker.onerror = () => reject(new Error('Le calcul de la clé n’a pas pu démarrer.'));
    worker.postMessage({ password, salt, parameters });
  }).finally(() => worker.terminate());
};

export const DERIVE_KEY = new InjectionToken<DeriveKey>('DERIVE_KEY', {
  providedIn: 'root',
  factory: () => deriveInWorker,
});
