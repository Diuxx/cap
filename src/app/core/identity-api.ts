import { Injectable } from '@angular/core';
import { JournalError } from '../domain/journal-error';
import { YearError } from '../domain/year';

/** Nomme aussi le dossier dans Drive : le changer ferait perdre les années déjà envoyées. */
const appId = 'path';
const timeout = 30_000;
// En local, utiliser localhost pour les deux services : le cookie de session en dépend.
const baseUrl =
  location.hostname === 'localhost' ? 'http://localhost:3000' : 'https://auth.nicolabz.dev';

export interface IdentityUser {
  readonly id: number;
  readonly name: string | null;
  readonly email: string;
  readonly picture: string | null;
}

export interface IdentitySession {
  readonly authenticated: boolean;
  readonly user: IdentityUser | null;
  readonly driveConnected: boolean;
}

export interface RemoteDocument {
  readonly version: number;
  /** Non vérifié. */
  readonly data: unknown;
}

/** Déclaration de Path à corriger dans l'administration d'Identity. Le code est écrit dans la console. */
const misconfigured =
  'La synchronisation de Path n’est pas disponible pour l’instant. Tout reste sur cet appareil.';
const messages: Record<string, string> = {
  NETWORK_ERROR: 'La connexion à Nicolabz Identity a échoué. Vérifie le réseau, puis réessaie.',
  PAYLOAD_TOO_LARGE: 'Ton année ou ton journal dépasse 1 Mio, la limite d’envoi.',
  UNKNOWN_APP: misconfigured,
  ORIGIN_FORBIDDEN: misconfigured,
  MULTIPLE_SYNC_DISABLED: misconfigured,
};

export class IdentityError extends Error {
  constructor(readonly code: string) {
    super(messages[code] ?? `Google Drive n’a pas répondu correctement (${code}).`);
    this.name = 'IdentityError';
  }
}

export function describeIdentityError(error: unknown) {
  if (error instanceof IdentityError) return error.message;
  if (error instanceof YearError && error.code === 'invalid') {
    return 'L’année de Drive est illisible ou vient d’une version plus récente de Path. Rien n’a été changé.';
  }
  if (error instanceof JournalError) return `Journal : ${error.message}`;
  return 'La synchronisation a échoué sur cet appareil. Rien n’a été effacé.';
}

/** Client de Nicolabz Identity, qui gère la connexion Google et le stockage dans Drive. */
@Injectable({ providedIn: 'root' })
export class IdentityApi {
  session() {
    return this.request<IdentitySession>('/api/session');
  }

  logout() {
    return this.request('/api/logout', { method: 'POST' });
  }

  /** Noms des fichiers de Path dans Drive. */
  async list() {
    return (await this.request<{ files: string[] }>(`/api/sync/${appId}/files`)).files;
  }

  read(name: string) {
    return this.request<RemoteDocument>(`/api/sync/${appId}/files/${name}`);
  }

  /** Échoue avec SYNC_CONFLICT si `version` n'est plus celle de Drive. 0 crée le fichier. */
  write(name: string, version: number, data: object) {
    return this.request<RemoteDocument>(`/api/sync/${appId}/files/${name}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ version, data }),
    });
  }

  remove(name: string, version: number) {
    return this.request(`/api/sync/${appId}/files/${name}?version=${version}`, { method: 'DELETE' });
  }

  /** Quitte Path pour la page de connexion, ou d'autorisation de Drive, qui revient ensuite ici. */
  redirect(step: 'google' | 'drive') {
    const url = new URL(`/auth/${step}/start`, baseUrl);
    url.searchParams.set('app', appId);
    url.searchParams.set('return_to', `${location.origin}/annee`);
    location.assign(url);
  }

  private async request<T>(path: string, options: RequestInit = {}): Promise<T> {
    let response: Response;
    let body: any;
    try {
      response = await fetch(new URL(path, baseUrl), {
        credentials: 'include',
        cache: 'no-store',
        signal: AbortSignal.timeout(timeout),
        ...options,
      });
      body = await response.json();
    } catch {
      throw new IdentityError('NETWORK_ERROR');
    }
    if (!response.ok) throw new IdentityError(body?.error?.code ?? `HTTP_${response.status}`);
    return body;
  }
}
