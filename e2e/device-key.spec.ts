import { expect, test } from '@playwright/test';
import { addDevice } from './device';

test('l’essai de l’empreinte relit un texte chiffré par l’appareil', async ({ page }) => {
  await addDevice(page);
  await page.goto('/essai/empreinte.html');
  await page.getByRole('button', { name: 'Activer sur cet appareil' }).click();
  await expect(page.getByRole('status')).toContainText('vient d’être chiffré');
  await page.getByRole('button', { name: 'Ouvrir le texte chiffré' }).click();
  await expect(page.getByRole('status')).toContainText('Ça marche !');
});

test('l’essai explique qu’un appareil ne fournit pas de clé', async ({ page }) => {
  await addDevice(page, { hasPrf: false });
  await page.goto('/essai/empreinte.html');
  await page.getByRole('button', { name: 'Activer sur cet appareil' }).click();
  await expect(page.getByRole('status')).toContainText('avec le mot de passe');
});
