import { readFile, writeFile } from 'node:fs/promises';
import { expect, Page, test } from '@playwright/test';
import { freeze, openAt, review, slogan, writeYear } from './cap';

test.use({ serviceWorkers: 'allow' });
// La mise à jour simulée change le fichier servi à tous.
test.describe.configure({ mode: 'serial' });

const workerFile = 'dist/browser/sw.js';
const ready = (page: Page) =>
  page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((resolve) =>
        navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }),
      );
    }
  });

test('est installable selon Chrome', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  const client = await page.context().newCDPSession(page);
  const { errors } = await client.send('Page.getAppManifest');
  expect(errors).toEqual([]);
  const { installabilityErrors } = await client.send('Page.getInstallabilityErrors');
  // Un contexte de test est une fenêtre privée, où Chrome refuse toujours l'installation.
  expect(installabilityErrors.filter((error) => error.errorId !== 'in-incognito')).toEqual([]);
});

test('se prépare, se fige et se rouvre sans réseau', async ({ page, context }) => {
  await openAt(page);
  await ready(page);
  await context.setOffline(true);
  await page.close();

  const reopened = await context.newPage();
  await openAt(reopened);
  await writeYear(reopened);
  await review(reopened);
  await freeze(reopened);
  await reopened.goto('/fil');
  await expect(reopened.getByRole('heading', { level: 1 })).toHaveText(slogan);

  const cached = await reopened.evaluate(async () => {
    const names = await caches.keys();
    const requests = await Promise.all(names.map(async (name) => (await caches.open(name)).keys()));
    return requests.flat().map((request) => request.url);
  });
  expect(cached.length).toBeGreaterThan(20);
  expect(cached.filter((url) => !url.startsWith('http://localhost:4180/'))).toEqual([]);
});

test('propose une nouvelle version sans recharger d’office', async ({ page }) => {
  await openAt(page);
  await ready(page);
  await page.getByLabel('Mon slogan').fill(slogan);
  const worker = await readFile(workerFile, 'utf8');
  try {
    await writeFile(workerFile, worker.replace(/"version":"\w+"/, '"version":"suivante"'));
    await page.evaluate(async () => (await navigator.serviceWorker.ready).update());
    await expect(page.getByText('Nouvelle version disponible.')).toBeVisible();
    // L'icône, le texte et le bouton sont sur le même axe, même quand le texte passe à la ligne.
    for (const width of [1280, 280]) {
      await page.setViewportSize({ width, height: 700 });
      const centers = await page.locator('.update-banner').evaluate((banner) => {
        const middle = (box: DOMRect) => box.top + box.height / 2;
        return {
          icon: getComputedStyle(banner, '::before').position,
          banner: middle(banner.getBoundingClientRect()),
          items: [...banner.children].map((item) => middle(item.getBoundingClientRect())),
        };
      });
      expect(centers.icon).toBe('static');
      for (const item of centers.items) expect(Math.abs(item - centers.banner)).toBeLessThan(1);
      const folder = process.env['SCREENSHOTS'];
      if (folder) await page.screenshot({ path: `${folder}/bandeau-${width}.png` });
    }
    await page.getByRole('button', { name: 'Recharger' }).click();
    await expect(page.getByText('Nouvelle version disponible.')).toBeHidden();
    await expect(page.getByLabel('Mon slogan')).toHaveValue(slogan);
    const names = await page.evaluate(() => caches.keys());
    expect(names).toEqual(['cap-static:suivante']);
  } finally {
    await writeFile(workerFile, worker);
  }
});
