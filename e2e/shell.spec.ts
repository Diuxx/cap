import { expect, Page, test } from '@playwright/test';
import {
  freeze,
  makePhoto,
  openAccount,
  openAt,
  openFrozen,
  pickFile,
  post,
  review,
  writeYear,
} from './cap';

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
        if (folder)
          await page.screenshot({
            path: `${folder}/${colorScheme}-${width}-${name}.png`,
            fullPage: true,
          });
      };
      await openAt(page);
      await check('slogan');
      await writeYear(page);
      await page.getByRole('button', { name: 'Ajouter un objectif' }).click();
      await check('brouillon');
      await page.getByRole('button', { name: 'Supprimer l’objectif 2' }).click();
      await check('suppression');
      await page.getByRole('button', { name: 'Supprimer', exact: true }).click();
      await review(page);
      await check('relecture');
      await freeze(page);
      await check('fige');
      await page.getByRole('link', { name: 'Ouvrir mon fil' }).click();
      await expect(page).toHaveURL('/fil');
      await check('fil-vide');
      await openAt(page, '2027-06-18T10:00:00');
      await post(page, { text: 'Accordée, mal aux doigts.', date: '2027-01-09' });
      await post(page, { text: '10 km avec le groupe.', kind: 'Jalon', date: '2027-05-16' });
      await page.getByRole('navigation').getByRole('link', { name: 'Poster' }).click();
      await page.getByLabel('Ta note').fill('Inscription envoyée !');
      await pickFile(page, 'Ajouter une photo', await makePhoto(page, 800, 500));
      await expect(page.getByAltText('Photo choisie')).toBeVisible();
      await check('poster');
      await page.getByRole('button', { name: 'Poster', exact: true }).click();
      await expect(page.getByAltText('Photo de cette avancée')).toBeVisible();
      await check('fil');
      for (const link of ['Objectifs', 'Année']) {
        await page.getByRole('navigation').getByRole('link', { name: link }).click();
        await expect(page.getByRole('link', { name: link })).toHaveAttribute('aria-current', 'page');
        await check(link);
      }
      await page.goto('/objectifs/corriger');
      await page.getByRole('button', { name: 'Déplier l’objectif 1' }).click();
      await check('correction');
      expect(problems).toEqual([]);
      await context.close();
    });
  }
}

test('règle le fond animé et montre un aperçu', async ({ page }) => {
  const canvas = page.locator('canvas.background');
  const picture = () => canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL());
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openFrozen(page);
  await expect(canvas).toBeVisible();
  const first = await picture();
  await expect.poll(picture).not.toBe(first);

  // Avec les animations réduites, l'image est fixe.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(200);
  const summer = await picture();
  await page.waitForTimeout(200);
  expect(await picture()).toBe(summer);

  await openAccount(page);
  await page.getByRole('button', { name: 'Fond animé' }).click();
  await page.getByText('Désactivé', { exact: true }).click();
  await expect(canvas).toBeHidden();
  await page.getByLabel('Aperçu d’un fond').selectOption('christmas');
  await page.getByRole('button', { name: 'Voir l’aperçu' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(canvas).toBeVisible();
  expect(await picture()).not.toBe(summer);

  await page.getByRole('link', { name: 'Année' }).click();
  await expect(canvas).toBeHidden();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(canvas).toBeHidden();
});
