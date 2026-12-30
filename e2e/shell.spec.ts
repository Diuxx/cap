import { expect, Page, test } from '@playwright/test';
import { freeze, openAt, review, writeYear } from './cap';

// Ces tests relèvent aussi les erreurs du service worker.
test.use({ serviceWorkers: 'allow' });
test.describe.configure({ mode: 'parallel' });

/** Erreurs de page, de console (dont les refus de la CSP) et fichiers introuvables. */
function collectProblems(page: Page) {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning') problems.push(message.text());
  });
  page.on('response', (response) => {
    if (response.status() >= 400) problems.push(`${response.status()} ${response.url()}`);
  });
  return problems;
}

for (const colorScheme of ['light', 'dark'] as const) {
  for (const width of [360, 800, 1280]) {
    test(`affiche chaque écran, ${colorScheme}, ${width} px`, async ({ browser }) => {
      const context = await browser.newContext({ colorScheme, viewport: { width, height: 800 } });
      const page = await context.newPage();
      const problems = collectProblems(page);
      const check = async (name: string) => {
        await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
        await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme);
        await page.evaluate(() => document.fonts.ready);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow, name).toBe(0);
        await test.info().attach(name, { body: await page.screenshot(), contentType: 'image/png' });
        const folder = process.env['SCREENSHOTS'];
        if (folder) await page.screenshot({ path: `${folder}/${colorScheme}-${width}-${name}.png` });
      };
      await openAt(page);
      await check('slogan');
      await writeYear(page);
      await check('brouillon');
      await review(page);
      await check('relecture');
      await freeze(page);
      await check('fige');
      await page.getByRole('link', { name: 'Voir mes objectifs' }).click();
      await expect(page).toHaveURL('/objectifs');
      await check('objectifs');
      expect(problems).toEqual([]);
      await context.close();
    });
  }
}
