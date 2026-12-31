import { Injectable } from '@angular/core';
import { JournalError } from '../../domain/journal-error';
import { DeviceLock } from '../../domain/journal-keys';
import { fromBase64, toBase64 } from './base64';
import { DeviceSecret, randomBytes } from './journal-crypto';

/**
 * Demande à l'appareil de reconnaître la personne, par empreinte, visage ou code, et d'en tirer un secret
 * (clé d'accès WebAuthn, extension PRF). Path ne reçoit ni l'empreinte ni le code.
 */
@Injectable({ providedIn: 'root' })
export class DeviceKey {
  /** Vrai pendant la vérification, dont la fenêtre peut faire passer Path en arrière-plan. */
  checking = false;

  async isAvailable() {
    if (!window.PublicKeyCredential) return false;
    try {
      if (!(await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())) return false;
      const capabilities = await PublicKeyCredential.getClientCapabilities?.();
      return capabilities?.['extension:prf'] !== false;
    } catch (error) {
      console.warn('Clés d’accès indisponibles :', error);
      return false;
    }
  }

  async register(): Promise<DeviceSecret> {
    const salt = randomBytes(32);
    const credential = await this.check(() =>
      navigator.credentials.create({
        publicKey: {
          challenge: randomBytes(32),
          rp: { name: 'Path' },
          // Un identifiant commun ferait remplacer la clé d'un autre appareil relié au même compte.
          user: { id: randomBytes(16), name: 'Journal Path', displayName: 'Journal Path' },
          pubKeyCredParams: [
            { type: 'public-key', alg: -7 },
            { type: 'public-key', alg: -257 },
          ],
          authenticatorSelection: {
            authenticatorAttachment: 'platform',
            residentKey: 'required',
            userVerification: 'required',
          },
          extensions: { prf: { eval: { first: salt } } },
        },
      }),
    );
    const device = { id: toBase64(new Uint8Array(credential.rawId)), salt: toBase64(salt) };
    // Certains navigateurs ne donnent le secret qu'à la vérification suivante.
    const secret = readSecret(credential) ?? (await this.ask(device));
    if (!secret) {
      this.forget(device.id);
      throw new JournalError('device-without-key');
    }
    return { ...device, secret };
  }

  async readSecret(device: DeviceLock) {
    const secret = await this.ask(device);
    if (!secret) throw new JournalError('device-without-key');
    return secret;
  }

  /** Demande à l'appareil de retirer la clé d'accès, là où le navigateur sait le faire. */
  forget(id: string) {
    const credentialId = id.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    PublicKeyCredential.signalUnknownCredential?.({ rpId: location.hostname, credentialId }).catch(
      (error) => console.warn('Clé d’accès non retirée :', error),
    );
  }

  private async ask({ id, salt }: Pick<DeviceLock, 'id' | 'salt'>) {
    const credential = await this.check(() =>
      navigator.credentials.get({
        publicKey: {
          challenge: randomBytes(32),
          allowCredentials: [{ type: 'public-key', id: fromBase64(id), transports: ['internal'] }],
          userVerification: 'required',
          extensions: { prf: { eval: { first: fromBase64(salt) } } },
        },
      }),
    );
    return readSecret(credential);
  }

  private async check(request: () => Promise<Credential | null>) {
    this.checking = true;
    try {
      return (await request()) as PublicKeyCredential;
    } catch (error) {
      console.warn('Vérification de l’appareil :', error);
      throw new JournalError('device-refused');
    } finally {
      this.checking = false;
    }
  }
}

function readSecret(credential: PublicKeyCredential) {
  const secret = credential.getClientExtensionResults().prf?.results?.first;
  if (!secret) return undefined;
  return ArrayBuffer.isView(secret)
    ? new Uint8Array(secret.buffer as ArrayBuffer, secret.byteOffset, secret.byteLength)
    : new Uint8Array(secret);
}
