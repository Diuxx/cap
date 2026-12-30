// Copie les fichiers utilisés du design system Nicolabz, qui n'est pas publié sur npm.
// Usage : npm run sync:design-system -- [chemin du dépôt nicolabz-design-system]
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const source = path.resolve(process.argv[2] ?? '../nicolabz-design-system');
const target = path.resolve(import.meta.dirname, '../public/nicolabz');
const files = [
  'styles/theme.css',
  'styles/themes/plum.css',
  'styles/fonts.css',
  'styles/typography.css',
  'styles/components.css',
  // Importé par components.css.
  'styles/tables.css',
  'styles/icons.css',
  'styles/layout.css',
  'fonts/hanken-grotesk-latin-wght-normal.woff2',
  'fonts/hanken-grotesk-latin-ext-wght-normal.woff2',
  'fonts/LICENSE',
  'icons/icons.svg',
  'icons/LICENSE',
  'theme.js',
  'components.js',
];

const git = (...args) => execFileSync('git', args, { cwd: source, encoding: 'utf8' }).trim();
if (git('status', '--porcelain', '--', 'src')) {
  throw new Error('Le design system contient des modifications non validées.');
}
const commit = git('rev-parse', '--short=7', 'HEAD');
const notice = `Copié de nicolabz-design-system, commit ${commit}. Ne pas modifier : npm run sync:design-system.`;

function headerFor(file) {
  if (file.endsWith('.css')) return `/* ${notice} */\n`;
  if (file.endsWith('.js')) return `// ${notice}\n`;
  return '';
}

for (const file of files) {
  const destination = path.join(target, file);
  mkdirSync(path.dirname(destination), { recursive: true });
  const content = readFileSync(path.join(source, 'src', file));
  writeFileSync(destination, Buffer.concat([Buffer.from(headerFor(file)), content]));
}
process.stdout.write(`Design system copié depuis le commit ${commit}.\n`);
