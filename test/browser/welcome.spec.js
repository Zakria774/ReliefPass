import { test, expect } from '@playwright/test';

test('introduction explains the project and opens practice without a wallet', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Help that reaches/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'How ReliefPass works' })).toBeVisible();
  await expect(page.getByText('A payment does not prove physical delivery.', { exact: false })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.screenshot({ path: 'test-results/introduction-desktop.png', fullPage: true });
  await page.getByRole('button', { name: 'Try the practice demo' }).click();
  await expect(page.locator('.network-pill')).toContainText('simulated');
  await expect(page.locator('.metric').first()).toContainText('0.85');
});

test('mobile introduction fits and live entry attaches the known contract', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('https://api.avax-test.network/**', route => route.abort());
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Help that reaches/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'View Fuji workspace' }).click();
  await expect(page.locator('.network-pill')).toContainText('Avalanche Fuji');
  expect(await page.evaluate(() => localStorage.getItem('reliefpass-contract'))).toBe('0x613644C997AD18325de9549e13038B733daf6632');
  await page.locator('nav').getByRole('link', { name: 'Network setup', exact: true }).click();
  await expect(page.locator('h1')).toContainText('Network setup');
});
