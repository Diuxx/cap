import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Les tests importent les classes sans passer par le build Angular, qui traite ces décorateurs.
  oxc: { decorator: { legacy: true } },
  test: { include: ['src/**/*.test.ts'], setupFiles: ['@angular/compiler'] },
});
