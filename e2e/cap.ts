import { expect, Page } from '@playwright/test';

export const slogan = 'Oser commencer petit';
export const longSlogan =
  'La discipline pour me construire, le courage pour m’ouvrir, la patience pour durer et la joie de recommencer chaque matin, même un jour gris';

/** Fixe la date : l'année à préparer en dépend. */
export async function openAt(page: Page, date = '2026-12-30T10:00:00') {
  await page.clock.setFixedTime(new Date(date));
  await page.goto('/');
}

export async function writeYear(page: Page) {
  await page.getByLabel('Mon slogan').fill(slogan);
  await page.getByRole('button', { name: 'Choisir mes objectifs' }).click();
  await page.getByLabel('Mon objectif').fill('Courir un semi-marathon');
  await page.getByLabel('Pourquoi c’est important').fill('Respirer après le travail');
  await page
    .getByLabel('Comment je vais avancer')
    .fill('Sortir deux fois par semaine\n\nTrouver un groupe');
}

export async function review(page: Page) {
  await page.getByRole('link', { name: 'Relire avant de figer' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(slogan);
}

export const holdButton = (page: Page) => page.getByRole('button', { name: /figer|instant/ });

export async function freeze(page: Page) {
  await holdButton(page).click({ delay: 1700 });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('C’est figé.');
}

const frozenYear = {
  format: 1,
  year: 2027,
  slogan,
  goals: [
    { id: 'course', title: 'Courir un semi-marathon', lines: ['Sortir deux fois par semaine'] },
    { id: 'guitare', title: 'Apprendre la guitare', lines: [] },
  ],
  frozenOn: '2026-12-30',
  resting: [],
};

/** Pose une année figée sans repasser par les écrans, que year.spec.ts vérifie déjà. */
export async function openFrozen(page: Page, changes: object = {}) {
  await openAt(page, '2027-06-18T10:00:00');
  await expect(page).toHaveURL('/preparer');
  await page.evaluate(
    (year) =>
      new Promise<void>((resolve) => {
        const opening = indexedDB.open('cap', 1);
        opening.onsuccess = () => {
          const transaction = opening.result.transaction('files', 'readwrite');
          transaction.objectStore('files').put(year, 'annee-2027');
          transaction.oncomplete = () => {
            opening.result.close();
            resolve();
          };
        };
      }),
    { ...frozenYear, ...changes },
  );
  await page.goto('/');
  await expect(page).toHaveURL('/fil');
}

export interface NewPost {
  readonly text: string;
  readonly kind?: 'Pensée' | 'Petit pas' | 'Étape' | 'Jalon';
  readonly goal?: string;
  readonly date?: string;
}

export async function post(page: Page, { text, kind, goal, date }: NewPost) {
  await page.getByRole('navigation').getByRole('link', { name: 'Poster' }).click();
  await page.getByLabel('Ta note').fill(text);
  if (kind) await page.getByRole('button', { name: kind }).click();
  if (goal) await page.getByRole('button', { name: goal }).click();
  if (date) await page.getByLabel('Quel jour ?').fill(date);
  await page.getByRole('button', { name: 'Poster', exact: true }).click();
  await expect(page).toHaveURL('/fil');
}

export const card = (page: Page, text: string) => page.getByRole('article').filter({ hasText: text });

/** Une vraie image, créée par le navigateur. */
export async function makePhoto(page: Page, width: number, height: number) {
  const data = await page.evaluate(
    ([w, h]) => {
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [w, h];
      const context = canvas.getContext('2d')!;
      const gradient = context.createLinearGradient(0, 0, w, h);
      gradient.addColorStop(0, '#79afbd');
      gradient.addColorStop(1, '#ffc48f');
      context.fillStyle = gradient;
      context.fillRect(0, 0, w, h);
      return canvas.toDataURL('image/png').split(',')[1];
    },
    [width, height] as const,
  );
  return { name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') };
}

export async function pickFile(
  page: Page,
  button: string,
  file: { name: string; mimeType: string; buffer: Buffer } | string,
) {
  const choosing = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: button }).click();
  await (await choosing).setFiles(file);
}

/** Ouvre ou referme le menu du compte. */
export const openAccount = (page: Page) => page.getByLabel('Compte et sauvegarde').click();
