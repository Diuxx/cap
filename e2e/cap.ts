import { expect, Page } from '@playwright/test';

export const slogan = 'Oser commencer petit';

/** Fixe la date : l'année à préparer en dépend. */
export async function openAt(page: Page, date = '2026-12-30T10:00:00') {
  await page.clock.setFixedTime(new Date(date));
  await page.goto('/');
}

export async function writeYear(page: Page) {
  await page.getByLabel('Mon slogan').fill(slogan);
  await page.getByRole('button', { name: 'Choisir mes objectifs' }).click();
  await page.getByLabel('Objectif 1', { exact: true }).fill('Courir un semi-marathon');
  await page
    .getByLabel('Grandes lignes, une par ligne')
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
