import { BrowserContext } from '@playwright/test';

/** Imite les routes de Nicolabz Identity que Path utilise, avec les fichiers d'un seul compte. */
export class FakeIdentity {
  user = {
    id: 1,
    name: 'Camille Exemple',
    email: 'camille@example.org',
    picture: null as string | null,
  };
  files = new Map<string, { version: number; data: any }>();
  driveExpired = false;
  /** Photos lues dans Drive, dans l'ordre. */
  photoReads: string[] = [];
  /** Code d'erreur opposé à toute demande de fichiers. */
  refusal?: string;
  /** Envois acceptés de l'année, photos exclues. */
  writes = 0;
  /** Appelé à la réception d'un envoi de l'année, avant de le traiter. */
  beforeWrite?: () => Promise<void>;

  get year() {
    return this.files.get('annee-2027.json')?.data;
  }

  get photos() {
    return [...this.files.keys()].filter((name) => name.startsWith('photo-'));
  }

  /** Branche un appareil. `signedIn` dit s'il a déjà une session. */
  async connect(context: BrowserContext, signedIn = false) {
    const device = { signedIn, offline: false };
    await context.route('http://localhost:3000/**', async (route) => {
      if (device.offline) return route.abort();
      const request = route.request();
      const url = new URL(request.url());
      const headers = {
        'Access-Control-Allow-Origin': 'http://localhost:4180',
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE',
        'Access-Control-Allow-Headers': 'content-type',
      };
      const reply = (status: number, body: object) => route.fulfill({ status, json: body, headers });
      const refuse = (status: number, code: string) => reply(status, { error: { code, message: code } });

      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
      if (url.pathname.startsWith('/auth/')) {
        device.signedIn = true;
        this.driveExpired = false;
        const back = new URL(url.searchParams.get('return_to')!);
        back.searchParams.set('auth', 'connected');
        return route.fulfill({ status: 302, headers: { Location: back.href } });
      }
      if (url.pathname === '/api/session') {
        const user = device.signedIn ? this.user : null;
        return reply(200, { authenticated: device.signedIn, user, driveConnected: device.signedIn });
      }
      if (url.pathname === '/api/logout') {
        device.signedIn = false;
        return reply(200, { ok: true });
      }
      if (!device.signedIn) return refuse(401, 'UNAUTHENTICATED');
      const [, name] = url.pathname.match(/^\/api\/sync\/path\/files(?:\/([\w-]+\.json))?$/) ?? [
        null,
        null,
      ];
      if (name === null) return refuse(404, 'UNKNOWN_APP');
      if (this.refusal) return refuse(409, this.refusal);
      if (this.driveExpired) return refuse(409, 'DRIVE_RECONNECT_REQUIRED');
      if (name === undefined) return reply(200, { appId: 'path', files: [...this.files.keys()] });

      const isYear = name.startsWith('annee-');
      if (request.method() === 'PUT') {
        if (isYear) await this.beforeWrite?.();
        const { version, data } = request.postDataJSON();
        if (version !== (this.files.get(name)?.version ?? 0)) return refuse(409, 'SYNC_CONFLICT');
        this.files.set(name, { version: version + 1, data });
        if (isYear) this.writes++;
      }
      const file = this.files.get(name);
      if (!file) return refuse(404, 'SYNC_FILE_NOT_FOUND');
      if (request.method() === 'DELETE') {
        if (Number(url.searchParams.get('version')) !== file.version)
          return refuse(409, 'SYNC_CONFLICT');
        this.files.delete(name);
        return reply(200, { ok: true });
      }
      if (name.startsWith('photo-') && request.method() === 'GET') this.photoReads.push(name);
      return reply(200, { appId: 'path', name, updatedAt: null, ...file });
    });
    return device;
  }
}
