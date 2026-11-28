import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ganache from 'ganache';
import { BrowserProvider, ContractFactory, parseEther, ZeroAddress, keccak256, toUtf8Bytes } from 'ethers';
import '../scripts/compile.mjs';

const artifact = JSON.parse(fs.readFileSync(new URL('../src/contract.json', import.meta.url)));
const unit = parseEther('0.01');

async function fixture() {
  const rpc = ganache.provider({ logging: { quiet: true }, chain: { hardfork: 'shanghai' }, wallet: { totalAccounts: 8 } });
  const provider = new BrowserProvider(rpc, undefined, { cacheTimeout: -1 });
  provider.pollingInterval = 10;
  const wallets = await Promise.all(Array.from({ length: 8 }, (_, i) => provider.getSigner(i)));
  const [admin, orgA, orgB, household, merchant, stranger] = wallets;
  const c = await new ContractFactory(artifact.abi, artifact.bytecode, admin).deploy();
  await c.waitForDeployment();
  const send = async (signer, method, ...args) => (await c.connect(signer)[method](...args)).wait();
  const id = keccak256(toUtf8Bytes('fictional-household-1'));
  const time = Number((await provider.getBlock('latest')).timestamp);
  await send(admin, 'setOrganization', orgA.address, 'Organization A', true);
  await send(admin, 'setOrganization', orgB.address, 'Organization B', true);
  await send(admin, 'setMerchant', merchant.address, 'Food shop', 1);
  await send(admin, 'registerHousehold', id, household.address);
  await send(admin, 'createRound', 'Shared round', time - 1, time + 3600);
  await send(orgA, 'createCampaign', 'Campaign A', { value: parseEther('1') });
  await send(orgB, 'createCampaign', 'Campaign B', { value: parseEther('1') });
  const issue = (signer = orgA, campaign = 0, cat = 0, expiry = time + 1800) => send(signer, 'issueVoucher', campaign, id, 0, cat, unit, expiry);
  const issueCheck = (signer = orgA, campaign = 0, cat = 0, expiry = time + 1800) => c.connect(signer).issueVoucher.staticCall(campaign, id, 0, cat, unit, expiry);
  return { rpc, provider, c, wallets, admin, orgA, orgB, household, merchant, stranger, send, issue, issueCheck, id, time };
}

async function withFixture(fn) {
  const f = await fixture();
  try { await fn(f); } finally { await f.rpc.disconnect(); }
}

test('cross-organization overlap is blocked; medicine remains eligible; reserved funds balance', () => withFixture(async f => {
  await f.issue();
  await assert.rejects(f.issueCheck(f.orgB, 1), /Aid already allocated/);
  await f.issue(f.orgB, 1, 1);
  assert.equal((await f.c.vouchers(1)).category, 1n);
  assert.equal((await f.c.campaigns(0)).reserved, unit);
  assert.equal((await f.c.campaigns(0)).available, parseEther('0.99'));
}));

test('household authorization pays the merchant exactly once and retains the allocation', () => withFixture(async f => {
  await f.issue();
  await assert.rejects(f.c.connect(f.stranger).redeemVoucher.staticCall(0, f.merchant.address), /Household wallet only/);
  const before = await f.provider.getBalance(f.merchant.address);
  const receipt = await f.send(f.household, 'redeemVoucher', 0, f.merchant.address);
  assert.equal(await f.provider.getBalance(f.merchant.address), before + unit);
  assert.equal((await f.c.vouchers(0)).status, 1n);
  assert.equal((await f.c.campaigns(0)).reserved, 0n);
  assert.equal((await f.c.campaigns(0)).paid, unit);
  assert.ok(receipt.logs.some(log => { try { return f.c.interface.parseLog(log)?.name === 'Redeemed'; } catch { return false; } }));
  await assert.rejects(f.c.connect(f.household).redeemVoucher.staticCall(0, f.merchant.address), /no longer active/);
  await assert.rejects(f.issueCheck(f.orgB, 1), /Aid already allocated/);
}));

test('merchant category enforcement and expired voucher reclaim', () => withFixture(async f => {
  await f.issue(f.orgA, 0, 1, f.time + 60);
  await assert.rejects(f.c.connect(f.household).redeemVoucher.staticCall(0, f.merchant.address), /Merchant not approved/);
  await assert.rejects(f.c.reclaimExpired.staticCall(0), /active and expired/);
  await f.rpc.request({ method: 'evm_increaseTime', params: [61] });
  await f.rpc.request({ method: 'evm_mine', params: [] });
  await assert.rejects(f.c.connect(f.household).redeemVoucher.staticCall(0, f.merchant.address), /Voucher expired/);
  await f.send(f.stranger, 'reclaimExpired', 0);
  assert.equal((await f.c.campaigns(0)).available, parseEther('1'));
  assert.equal((await f.c.campaigns(0)).reserved, 0n);
  assert.equal((await f.c.vouchers(0)).status, 2n);
  await f.issue(f.orgB, 1, 1);
  await assert.rejects(f.c.reclaimExpired.staticCall(0), /active and expired/);
}));

test('registration, campaigns and withdrawals enforce roles and prevent reserved-fund withdrawal', () => withFixture(async f => {
  await assert.rejects(f.c.connect(f.orgA).setOrganization.staticCall(f.stranger.address, 'Bad', true), /Registrar only/);
  await assert.rejects(f.c.connect(f.stranger).createCampaign.staticCall('Bad'), /Approved organization only/);
  await assert.rejects(f.c.registerHousehold.staticCall(f.id, f.stranger.address), /Already registered/);
  await assert.rejects(f.c.registerHousehold.staticCall(keccak256(toUtf8Bytes('other')), f.household.address), /Already registered/);
  await assert.rejects(f.c.registerHousehold.staticCall(keccak256(toUtf8Bytes('zero')), ZeroAddress), /Invalid household/);
  await assert.rejects(f.issueCheck(f.orgB, 0), /Campaign organization only/);
  await f.issue();
  await assert.rejects(f.c.connect(f.orgA).withdrawAvailable.staticCall(0, parseEther('1')), /Insufficient available/);
  await assert.rejects(f.c.connect(f.orgB).withdrawAvailable.staticCall(0, unit), /Campaign organization only/);
  await f.send(f.orgA, 'withdrawAvailable', 0, parseEther('0.99'));
  assert.equal((await f.c.campaigns(0)).reserved, unit);
  assert.equal((await f.c.campaigns(0)).available, 0n);
  await f.send(f.household, 'redeemVoucher', 0, f.merchant.address);
  assert.equal(await f.provider.getBalance(await f.c.getAddress()), parseEther('1'));
}));

test('canonical rounds cannot overlap; funding and voucher bounds are checked', () => withFixture(async f => {
  await assert.rejects(f.c.createRound.staticCall('Overlapping', f.time + 100, f.time + 7200), /cannot overlap/);
  await assert.rejects(f.issueCheck(f.orgA, 0, 0, f.time + 3601), /Invalid voucher expiry/);
  await assert.rejects(f.issueCheck(f.orgA, 0, 3), /Invalid category/);
  await assert.rejects(f.c.connect(f.orgA).issueVoucher.staticCall(0, f.id, 0, 0, parseEther('2'), f.time + 100), /Insufficient campaign/);
  await assert.rejects(f.c.fundCampaign.staticCall(0, { value: 0 }), /Invalid funding/);
  await f.send(f.stranger, 'fundCampaign', 0, { value: unit });
  assert.equal((await f.c.campaigns(0)).available, parseEther('1.01'));
  await f.send(f.admin, 'createRound', 'Next round', f.time + 3600, f.time + 7200);
}));

test('failed merchant payments roll back all voucher and campaign changes', () => withFixture(async f => {
  const solc = (await import('solc')).default;
  const source = 'pragma solidity ^0.8.30; contract Reject { receive() external payable { revert("no"); } }';
  const out = JSON.parse(solc.compile(JSON.stringify({ language: 'Solidity', sources: { 'Reject.sol': { content: source } }, settings: { evmVersion: 'shanghai', outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } } } })));
  const compiled = out.contracts['Reject.sol'].Reject;
  const reject = await new ContractFactory(compiled.abi, '0x' + compiled.evm.bytecode.object, f.admin).deploy();
  await reject.waitForDeployment();
  await f.send(f.admin, 'setMerchant', await reject.getAddress(), 'Rejecting merchant', 1);
  await f.issue();
  await assert.rejects(f.c.connect(f.household).redeemVoucher.staticCall(0, await reject.getAddress()), /Merchant payment failed/);
  const tx = await f.c.connect(f.household).redeemVoucher(0, await reject.getAddress(), { gasLimit: 300000 });
  await assert.rejects(tx.wait());
  assert.equal((await f.c.vouchers(0)).status, 0n);
  assert.equal((await f.c.campaigns(0)).reserved, unit);
  assert.equal((await f.c.campaigns(0)).paid, 0n);
}));

test('reentrant merchant cannot redeem the same allocation twice', () => withFixture(async f => {
  const solc = (await import('solc')).default;
  const source = `pragma solidity ^0.8.30;
    interface I { function redeemVoucher(uint256 id, address payable merchant) external; }
    contract Reenter {
      I target; bool public blocked;
      constructor(address addr) { target = I(addr); }
      function redeem(uint256 id) external { target.redeemVoucher(id, payable(address(this))); }
      receive() external payable {
        (bool ok,) = address(target).call(abi.encodeWithSignature("redeemVoucher(uint256,address)", 0, address(this)));
        require(!ok, "Reentry succeeded"); blocked = true;
      }
    }`;
  const out = JSON.parse(solc.compile(JSON.stringify({ language: 'Solidity', sources: { 'Attack.sol': { content: source } }, settings: { evmVersion: 'shanghai', outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } } } })));
  const a = out.contracts['Attack.sol'].Reenter;
  const attack = await new ContractFactory(a.abi, '0x' + a.evm.bytecode.object, f.admin).deploy(await f.c.getAddress());
  await attack.waitForDeployment();
  const wallet = await attack.getAddress();
  const hid = keccak256(toUtf8Bytes('contract-household'));
  await f.send(f.admin, 'registerHousehold', hid, wallet);
  await f.send(f.admin, 'setMerchant', wallet, 'Contract merchant', 1);
  await f.send(f.orgA, 'issueVoucher', 0, hid, 0, 0, unit, f.time + 1800);
  await (await attack.redeem(0)).wait();
  assert.equal(await attack.blocked(), true);
  assert.equal(await f.provider.getBalance(wallet), unit);
  assert.equal((await f.c.campaigns(0)).paid, unit);
  assert.equal((await f.c.campaigns(0)).reserved, 0n);
}));
