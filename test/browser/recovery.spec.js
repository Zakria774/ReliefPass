import { test, expect } from '@playwright/test';

test('Fuji cannot block startup or navigation when RPC requests never complete', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('reliefpass-mode', 'fuji');
    localStorage.setItem('reliefpass-contract', '0x1000000000000000000000000000000000000001');
  });
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  await page.route('https://api.avax-test.network/**', async route => {
    await pending;
    await route.abort().catch(() => {});
  });
  try {
    await page.goto('/#overview');
    await expect(page.locator('h1')).toBeVisible({ timeout: 3000 });
    await expect(page.locator('.loading-note')).toBeVisible();
    await page.locator('nav').getByRole('link', { name: 'Network setup', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Network setup' })).toBeVisible();
    await expect(page.locator('#return-practice')).toBeVisible({ timeout: 15000 });
    await page.locator('#return-practice').click();
    await expect(page.locator('.network-pill')).toContainText('simulated');
    await expect(page.locator('.error-banner')).toHaveCount(0);
    await page.locator('nav').getByRole('link', { name: 'Overview', exact: true }).click();
    await expect(page.locator('.metric').first()).toContainText('0.85');
  } finally { release(); }
});

test('the startup recovery link opens practice without deleting the saved contract', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('reliefpass-mode', 'fuji');
    localStorage.setItem('reliefpass-contract', '0x1000000000000000000000000000000000000001');
  });
  await page.goto('/?practice=1#setup');
  await expect(page.locator('.network-pill')).toContainText('simulated');
  expect(await page.evaluate(() => localStorage.getItem('reliefpass-contract'))).toBe('0x1000000000000000000000000000000000000001');
});

test('a pending wallet request can be dismissed without starting another request', async ({ page }) => {
  let requests = 0;
  let finish;
  const pending = new Promise(resolve => { finish = resolve; });
  await page.exposeFunction('pendingWallet', async () => { requests++; await pending; throw new Error('Wallet request cancelled'); });
  await page.addInitScript(() => {
    window.ethereum = { request: () => window.pendingWallet(), on: () => {} };
  });
  try {
    await page.goto('/#setup');
    await page.getByRole('button', { name: 'Avalanche Fuji', exact: true }).click();
    await page.getByRole('button', { name: 'Connect wallet', exact: true }).click();
    await expect(page.locator('.busy')).toBeVisible();
    await page.getByRole('button', { name: 'Keep browsing' }).click();
    await expect(page.locator('.busy')).toHaveCount(0);
    await page.getByRole('button', { name: 'Connect wallet', exact: true }).click();
    await expect(page.locator('#toast')).toContainText('request is still pending');
    expect(requests).toBe(1);
    await page.locator('nav').getByRole('link', { name: 'Overview', exact: true }).click();
    await expect(page.locator('h1')).toBeVisible();
  } finally { finish(); }
});
