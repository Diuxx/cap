// Sert le build comme en production, avec la CSP prévue, pour l'essai local et les tests e2e.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';

const root = resolve(import.meta.dirname, '../dist/browser');
const port = 4180;
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};

// La CSP de production, plus Nicolabz Identity en local.
const headers = await readFile(resolve(import.meta.dirname, '../ops/nginx/headers.conf'), 'utf8');
const contentSecurityPolicy = headers
  .match(/^add_header Content-Security-Policy "(.+)" always;$/m)[1]
  .replace('https://auth.nicolabz.dev', '$& http://localhost:3000');

const server = createServer(async (request, response) => {
  const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  const file = resolve(root, '.' + (extname(path) ? path : '/index.html'));
  if (!file.startsWith(root + sep)) return response.writeHead(403).end();
  try {
    const content = await readFile(file);
    response
      .writeHead(200, {
        'Content-Type': types[extname(file)] ?? 'application/octet-stream',
        'Content-Security-Policy': contentSecurityPolicy,
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'Cache-Control': 'no-cache',
      })
      .end(content);
  } catch {
    response.writeHead(404).end();
  }
});
server.listen(port, '127.0.0.1', () => process.stdout.write(`http://localhost:${port}\n`));
