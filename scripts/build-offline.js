// Ajoute au build le service worker et la liste des fichiers publics qu'il garde hors ligne.
import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, resolve, sep } from 'node:path';

const output = resolve(import.meta.dirname, '../dist/browser');
const source = await readFile(resolve(import.meta.dirname, '../src/pwa/sw.js'), 'utf8');

// L'image d'aperçu ne sert qu'aux sites où le lien est partagé, et la page d'essai est provisoire.
const onlineOnly = [
  'LICENSE',
  'sw.js',
  'path-share.png',
  'empreinte.html',
  'empreinte.css',
  'empreinte.js',
];
const files = (await readdir(output, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile() && !onlineOnly.includes(entry.name))
  .map((entry) => join(entry.parentPath, entry.name))
  .sort();

// La version dépend du contenu : un build identique ne propose pas de mise à jour.
const hash = createHash('sha256').update(source);
const assets = [];
for (const file of files) {
  const path = '/' + relative(output, file).split(sep).join('/');
  assets.push(path);
  hash.update(path).update(await readFile(file));
}
const release = { version: hash.digest('hex').slice(0, 16), assets };
await writeFile(join(output, 'sw.js'), `const RELEASE = ${JSON.stringify(release)};\n${source}`);
