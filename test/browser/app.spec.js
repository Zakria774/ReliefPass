import { test, expect } from '@playwright/test';
import ganache from 'ganache';

const issue = async (page, category = '0') => {
  const form = page.locator('form[data-action="issue"]');
  await form.locator('[name=category]').selectOption(category);
  await form.getByRole('button', { name: 'Reserve funds & issue' }).click();
};
const go = async (page, target) => {
  await page.locator('nav').getByRole('link', { name: target, exact: true }).click();
};

test('practice workflow blocks overlap, allows medicine, redeems and persists state', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/#overview');
  await expect(page.getByRole('heading', { name: /A little coordination/ })).toBeVisible();
  await expect(page.locator('.network-pill')).toContainText('simulated');
  await go(page, 'Vouchers & coverage');
  await issue(page);
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await page.locator('#role').selectOption('Organization B');
  await issue(page);
  await expect(page.locator('#toast')).toContainText('Aid already allocated');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await issue(page, '1');
  await expect(page.locator('tbody tr')).toHaveCount(2);
  await page.locator('#role').selectOption('Organization A');
  await page.locator('[data-voucher="0"]').click();
  await page.getByRole('button', { name: 'Authorize redemption' }).click();
  await expect(page.locator('#toast')).toContainText('Only the household wallet');
  await page.locator('#role').selectOption('Household');
  await page.locator('[data-voucher="0"]').click();
  await page.getByRole('button', { name: 'Authorize redemption' }).click();
  await expect(page.locator('tbody')).toContainText('Redeemed');
  await page.locator('[data-voucher="0"]').click();
  await expect(page.locator('.modal')).toContainText('cannot be spent again');
  await expect(page.getByRole('button', { name: 'Authorize redemption' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.locator('#role').selectOption('Organization B');
  await issue(page);
  await expect(page.locator('#toast')).toContainText('Aid already allocated');
  await page.reload();
  await expect(page.locator('tbody')).toContainText('Redeemed');
  await go(page, 'Overview');
  await expect(page.locator('.metric').nth(2)).toContainText('0.01');
  await page.screenshot({ path: 'test-results/overview-desktop.png', fullPage: true });
  expect(errors).toEqual([]);
});

test('mobile pages fit the viewport and registrar edits work', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#overview');
  for (const title of ['Overview', 'Campaigns', 'Vouchers & coverage', 'Registry', 'Network setup']) {
    await go(page, title);
    await expect(page.locator('h1')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
  await go(page, 'Registry');
  const form = page.locator('[data-action="organization"]');
  await form.locator('[name=name]').fill('Test Organization');
  await form.locator('[name=wallet]').fill('0x6000000000000000000000000000000000000006');
  await form.getByRole('button').click();
  await expect(page.locator('#toast')).toContainText('Registrar only');
  await page.locator('#role').selectOption('Registrar');
  await form.locator('[name=name]').fill('Test Organization');
  await form.locator('[name=wallet]').fill('0x6000000000000000000000000000000000000006');
  await form.getByRole('button').click();
  await expect(page.locator('.registry-summary')).toContainText('Test Organization');
  await go(page, 'Overview');
  await page.screenshot({ path: 'test-results/overview-mobile.png', fullPage: true });
});

test('Fuji UI deploys and transacts through a local EVM wallet bridge', async ({ page }) => {
  test.setTimeout(180000);
  const rpc = ganache.provider({ logging: { quiet: true }, chain: { chainId: 43113, hardfork: 'shanghai' } });
  const accounts = await rpc.request({ method: 'eth_accounts', params: [] });
  try {
    await page.exposeFunction('testRpc', async ({ method, params = [] }) => {
      if (method === 'wallet_switchEthereumChain' || method === 'wallet_addEthereumChain') return null;
      return rpc.request({ method, params });
    });
    await page.addInitScript(({ accounts }) => {
      window.testAccount = accounts[0];
      window.ethereum = {
        request: async req => req.method === 'eth_requestAccounts' || req.method === 'eth_accounts' ? [window.testAccount] : window.testRpc(req),
        on: () => {}
      };
    }, { accounts });
    await page.route('https://api.avax-test.network/**', async route => {
      const body = route.request().postDataJSON();
      const handle = async req => {
        try { return { jsonrpc: '2.0', id: req.id, result: await rpc.request({ method: req.method, params: req.params || [] }) }; }
        catch (error) { return { jsonrpc: '2.0', id: req.id, error: { code: error.code || -32000, message: error.message, data: error.data } }; }
      };
      const result = Array.isArray(body) ? await Promise.all(body.map(handle)) : await handle(body);
      await route.fulfill({ contentType: 'application/json', body: JSON.stringify(result) });
    });
    await page.goto('/#setup');
    await page.getByRole('button', { name: 'Avalanche Fuji', exact: true }).click();
    await page.getByRole('button', { name: 'Connect wallet', exact: true }).first().click();
    await expect(page.locator('#toast')).toContainText('Wallet connected');
    await page.getByRole('button', { name: 'Deploy ReliefPass' }).click();
    await expect(page.locator('#toast')).toContainText('ReliefPass deployed', { timeout: 45000 });
    await expect(page.locator('.network-pill')).toHaveText('Avalanche Fuji');
    await go(page, 'Registry');
    for (const [index, name] of [[1, 'Organization A'], [2, 'Organization B']]) {
      const f = page.locator('[data-action="organization"]');
      await f.locator('[name=name]').fill(name);
      await f.locator('[name=wallet]').fill(accounts[index]);
      await f.getByRole('button').click();
      await expect(page.locator('#toast')).toContainText('Transaction confirmed');
      await expect(page.locator('.busy')).toHaveCount(0);
    }
    const merchant = page.locator('[data-action="merchant"]');
    await merchant.locator('[name=name]').fill('Test Merchant');
    await merchant.locator('[name=wallet]').fill(accounts[4]);
    await merchant.getByRole('button').click();
    await expect(page.locator('.registry-summary')).toContainText('Test Merchant');
    const household = page.locator('[data-action="household"]');
    await household.locator('[name=wallet]').fill(accounts[3]);
    await household.getByRole('button').click();
    await expect(page.locator('[data-action="household"]')).toContainText('1 household(s)');
    const round = page.locator('[data-action="round"]');
    const localDate = date => { const d = new Date(date); return new Date(d.getTime() - d.getTimezoneOffset()*60000).toISOString().slice(0,16); };
    await round.locator('[name=name]').fill('Test Round');
    await round.locator('[name=start]').fill(localDate(Date.now() - 120000));
    await round.locator('[name=end]').fill(localDate(Date.now() + 86400000));
    await round.getByRole('button').click();
    await expect(page.locator('.busy')).toHaveCount(0);
    await expect(page.locator('#toast')).toContainText('Transaction confirmed');
    const connectAs = async index => {
      await page.evaluate(wallet => window.testAccount = wallet, accounts[index]);
      await page.locator('[data-connect]').first().click();
      await expect(page.locator('#toast')).toContainText('Wallet connected');
      await expect(page.locator('.busy')).toHaveCount(0);
    };
    for (const [index, name] of [[1, 'Campaign A'], [2, 'Campaign B']]) {
      await connectAs(index);
      await go(page, 'Campaigns');
      const f = page.locator('[data-action="campaign"]');
      await f.locator('[name=name]').fill(name);
      await f.getByRole('button').click();
      await expect(page.locator('.campaign-grid')).toContainText(name);
    }
    await connectAs(1);
    await go(page, 'Vouchers & coverage');
    await issue(page);
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await connectAs(2);
    await issue(page);
    await expect(page.locator('#toast')).toContainText('Aid already allocated');
    await issue(page, '1');
    await expect(page.locator('tbody tr')).toHaveCount(2);
    await connectAs(3);
    await page.locator('[data-voucher="0"]').click();
    await page.getByRole('button', { name: 'Authorize redemption' }).click();
    await expect(page.locator('tbody')).toContainText('Redeemed');
    await go(page, 'Overview');
    await expect(page.locator('.metric').nth(2)).toContainText('0.01');
  } finally { await rpc.disconnect(); }
});
