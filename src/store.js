import { BrowserProvider, FetchRequest, Contract, ContractFactory, JsonRpcProvider, formatEther, parseEther, hexlify, randomBytes, isAddress } from 'ethers';
import artifact from './contract.json';

export const FUJI = {
  chainId: '0xa869', chainName: 'Avalanche Fuji C-Chain',
  nativeCurrency: { name: 'AVAX', symbol: 'AVAX', decimals: 18 },
  rpcUrls: ['https://api.avax-test.network/ext/bc/C/rpc'],
  blockExplorerUrls: ['https://explorer-test.avax.network/c-chain']
};
export const categories = ['Food', 'Medicine', 'Shelter'];
export const demoWallets = {
  Registrar: '0x1000000000000000000000000000000000000001',
  'Organization A': '0x2000000000000000000000000000000000000002',
  'Organization B': '0x3000000000000000000000000000000000000003',
  Household: '0x4000000000000000000000000000000000000004',
  Merchant: '0x5000000000000000000000000000000000000005'
};
const key = 'reliefpass-practice-v1';
export let mode = localStorage.getItem('reliefpass-mode') || 'practice';
export let address = localStorage.getItem('reliefpass-contract') || '';
export let account = '';
export let practiceRole = 'Organization A';
let signer;
let provider;
let simulation;
export let latestTx = '';
export const same = (a, b) => a?.toLowerCase() === b?.toLowerCase();
export const newId = () => hexlify(randomBytes(32));
export const money = value => Number(formatEther(BigInt(value || 0))).toLocaleString('en', { maximumFractionDigits: 5 });
const now = () => Math.floor(Date.now() / 1000);
const save = () => localStorage.setItem(key, JSON.stringify(simulation));
const fail = message => { throw new Error(message); };

function seed() {
  const id = '0x' + 'a1'.repeat(32);
  return {
    admin: demoWallets.Registrar,
    organizations: [
      { wallet: demoWallets['Organization A'], name: 'Aman Relief', active: true },
      { wallet: demoWallets['Organization B'], name: 'Umeed Foundation', active: true }
    ],
    merchants: [{ wallet: demoWallets.Merchant, name: 'Community Essentials', categories: 7 }],
    households: [{ id, wallet: demoWallets.Household }],
    rounds: [{ name: 'Emergency response · Round 01', start: now() - 60, end: now() + 86400 * 7 }],
    campaigns: [
      { owner: demoWallets['Organization A'], name: 'Flood response · Charsadda', available: '500000000000000000', reserved: '0', paid: '0' },
      { owner: demoWallets['Organization B'], name: 'Families first · Nowshera', available: '350000000000000000', reserved: '0', paid: '0' }
    ],
    vouchers: [], activity: [{ title: 'Practice workspace ready', detail: 'Two organizations. One shared aid round.', time: Date.now() }]
  };
}
try { simulation = JSON.parse(localStorage.getItem(key)); } catch { simulation = null; }
if (!simulation) { simulation = seed(); save(); }

export function setMode(value) {
  mode = value;
  localStorage.setItem('reliefpass-mode', value);
  account = value === 'practice' ? demoWallets[practiceRole] : signer?.address || '';
  latestTx = '';
}
export function setRole(value) { practiceRole = value; account = demoWallets[value]; }
export function setAddress(value) {
  if (!isAddress(value)) fail('Enter a valid contract address.');
  address = value;
  localStorage.setItem('reliefpass-contract', value);
}
export function resetPractice() { simulation = seed(); save(); }
export async function connect() {
  if (!window.ethereum) fail('Install Core or MetaMask, then refresh this page.');
  await window.ethereum.request({ method: 'eth_requestAccounts' });
  try {
    await window.ethereum.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: FUJI.chainId }] });
  } catch (error) {
    if (error.code !== 4902) throw error;
    await window.ethereum.request({ method: 'wallet_addEthereumChain', params: [FUJI] });
    await window.ethereum.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: FUJI.chainId }] });
  }
  provider = new BrowserProvider(window.ethereum);
  signer = await provider.getSigner();
  account = await signer.getAddress();
}
export async function deploy() {
  if (mode !== 'fuji') fail('Switch to Fuji first.');
  if (!signer) await connect();
  await checkNetwork();
  const factory = new ContractFactory(artifact.abi, artifact.bytecode, signer);
  const deployed = await factory.deploy();
  latestTx = deployed.deploymentTransaction().hash;
  await deployed.waitForDeployment();
  setAddress(await deployed.getAddress());
  return address;
}
async function checkNetwork() {
  const chain = await window.ethereum.request({ method: 'eth_chainId' });
  if (Number(chain) !== 43113) fail('Switch your wallet to Avalanche Fuji before continuing.');
}
function reader() {
  const request = new FetchRequest(FUJI.rpcUrls[0]);
  request.timeout = 8000;
  return new Contract(address, artifact.abi, new JsonRpcProvider(request, 43113, { staticNetwork: true }));
}

export async function snapshot() {
  if (mode === 'practice') {
    account = demoWallets[practiceRole];
    return structuredClone(simulation);
  }
  if (!address) return { admin: '', organizations: [], merchants: [], households: [], rounds: [], campaigns: [], vouchers: [], activity: [] };
  const contract = reader();
  try {
  const [admin, counts] = await Promise.all([contract.admin(), contract.counts()]);
  const fields = [
    ['wallet', 'name', 'active'], ['wallet', 'name', 'categories'], ['id', 'wallet'],
    ['name', 'start', 'end'], ['owner', 'name', 'available', 'reserved', 'paid'],
    ['campaignId', 'householdId', 'roundId', 'category', 'amount', 'expiresAt', 'status', 'merchant']
  ];
  const names = ['organizations', 'merchants', 'households', 'rounds', 'campaigns', 'vouchers'];
  if (counts.some(count => count > 100n)) fail('This prototype supports up to 100 records per collection. Use an indexer for larger deployments.');
  const rows = await Promise.all(names.map((name, i) => Promise.all(Array.from({ length: Number(counts[i]) }, async (_, id) => {
    const row = await contract[name](id);
    return Object.fromEntries(fields[i].map((field, j) => [field, typeof row[j] === 'bigint' ? row[j].toString() : row[j]]));
  }))));
  let activity = [];
  try { activity = JSON.parse(localStorage.getItem('reliefpass-receipts-' + address) || '[]'); } catch { /* No local receipts yet. */ }
  return { admin, ...Object.fromEntries(names.map((name, i) => [name, rows[i]])), activity };
  } finally { contract.runner.destroy(); }
}

export async function execute(method, args = [], value = '0', title = 'Transaction confirmed') {
  latestTx = '';
  if (mode === 'practice') {
    account = demoWallets[practiceRole];
    const d = structuredClone(simulation);
    const isAdmin = same(account, d.admin);
    const org = d.organizations.find(item => same(item.wallet, account) && item.active);
    const adminOnly = () => { if (!isAdmin) fail('Registrar only. Switch the practice wallet to Registrar.'); };
    const validName = name => { if (!name.trim() || name.length > 80) fail('Names must contain 1–80 characters.'); };
    const validWallet = wallet => { if (!isAddress(wallet) || /^0x0{40}$/i.test(wallet)) fail('Enter a valid nonzero wallet address.'); };
    const amount = parseEther(value);
    if (method === 'setOrganization') {
      adminOnly(); const [wallet, name, active] = args; validWallet(wallet); validName(name);
      const index = d.organizations.findIndex(item => same(item.wallet, wallet));
      if (index < 0) d.organizations.push({ wallet, name, active }); else d.organizations[index] = { wallet, name, active };
    } else if (method === 'setMerchant') {
      adminOnly(); const [wallet, name, mask] = args; validWallet(wallet); validName(name);
      const index = d.merchants.findIndex(item => same(item.wallet, wallet));
      if (index < 0) d.merchants.push({ wallet, name, categories: mask }); else d.merchants[index] = { wallet, name, categories: mask };
    } else if (method === 'registerHousehold') {
      adminOnly(); const [id, wallet] = args; validWallet(wallet);
      if (d.households.some(item => item.id === id || same(item.wallet, wallet))) fail('Household ID or wallet is already registered.');
      d.households.push({ id, wallet });
    } else if (method === 'createRound') {
      adminOnly(); const [name, start, end] = args; validName(name);
      if (end <= start || end <= now()) fail('Choose valid round dates.');
      if (d.rounds.length && start < d.rounds.at(-1).end) fail('Aid rounds cannot overlap.');
      d.rounds.push({ name, start, end });
    } else if (method === 'createCampaign') {
      if (!org) fail('Approved organization only. Switch to an organization wallet.');
      validName(args[0]);
      if (amount < 0n) fail('Funding cannot be negative.');
      d.campaigns.push({ owner: account, name: args[0], available: amount.toString(), reserved: '0', paid: '0' });
    } else if (method === 'fundCampaign') {
      if (amount <= 0n) fail('Funding must be greater than zero.');
      const c = d.campaigns[Number(args[0])];
      c.available = (BigInt(c.available) + amount).toString();
    } else if (method === 'issueVoucher') {
      const [cid, hid, rid, cat, sum, expiry] = args;
      const c = d.campaigns[cid]; const round = d.rounds[rid];
      if (!org || !same(c?.owner, account)) fail('Only the campaign organization can issue vouchers.');
      if (!d.households.some(h => h.id === hid)) fail('Unknown household.');
      if (!round || now() < round.start || now() >= round.end) fail('Aid round is not active.');
      if (expiry <= now() || expiry > round.end) fail('Voucher expiry must be within the active round.');
      if (cat < 0 || cat > 2) fail('Invalid aid category.');
      if (BigInt(sum) <= 0n || BigInt(sum) > BigInt(c.available)) fail('Insufficient campaign funds.');
      if (d.vouchers.some(v => v.householdId === hid && Number(v.roundId) === Number(rid) && Number(v.category) === Number(cat) && Number(v.status) !== 2)) fail('Aid already allocated for this category and period. Another category is still eligible.');
      c.available = (BigInt(c.available) - BigInt(sum)).toString();
      c.reserved = (BigInt(c.reserved) + BigInt(sum)).toString();
      d.vouchers.push({ campaignId: cid, householdId: hid, roundId: rid, category: cat, amount: sum.toString(), expiresAt: expiry, status: 0, merchant: '' });
    } else if (method === 'redeemVoucher') {
      const [id, merchant] = args; const v = d.vouchers[id];
      const h = d.households.find(item => item.id === v.householdId);
      if (!same(h.wallet, account)) fail('Only the household wallet can authorize redemption.');
      if (Number(v.status) !== 0) fail('Voucher is no longer active. Repeat redemption is blocked.');
      if (now() >= v.expiresAt) fail('Voucher has expired.');
      const m = d.merchants.find(item => same(item.wallet, merchant));
      if (!m || !(Number(m.categories) & (1 << Number(v.category)))) fail('Merchant is not approved for this category.');
      v.status = 1; v.merchant = merchant;
      const c = d.campaigns[v.campaignId]; c.reserved = (BigInt(c.reserved) - BigInt(v.amount)).toString(); c.paid = (BigInt(c.paid) + BigInt(v.amount)).toString();
    } else if (method === 'reclaimExpired') {
      const v = d.vouchers[args[0]];
      if (Number(v.status) !== 0 || now() < v.expiresAt) fail('Only expired, unspent vouchers can be reclaimed.');
      v.status = 2;
      const c = d.campaigns[v.campaignId]; c.reserved = (BigInt(c.reserved) - BigInt(v.amount)).toString(); c.available = (BigInt(c.available) + BigInt(v.amount)).toString();
    } else if (method === 'withdrawAvailable') {
      const c = d.campaigns[args[0]]; const sum = BigInt(args[1]);
      if (!same(c.owner, account)) fail('Only the campaign organization can withdraw.');
      if (sum <= 0n || sum > BigInt(c.available)) fail('Only unallocated funds can be withdrawn.');
      c.available = (BigInt(c.available) - sum).toString();
    } else fail('Unknown action.');
    d.activity.unshift({ title, detail: practiceRole + ' · simulated action', time: Date.now() });
    simulation = d; save(); return;
  }
  if (!address) fail('Deploy or attach a ReliefPass contract in Network setup first.');
  if (!signer || !account) await connect();
  await checkNetwork();
  const contract = new Contract(address, artifact.abi, signer);
  const overrides = value !== '0' ? { value: parseEther(value) } : {};
  await contract[method].staticCall(...args, overrides);
  const tx = await contract[method](...args, overrides);
  latestTx = tx.hash;
  await tx.wait();
  const key = 'reliefpass-receipts-' + address;
  const receipts = JSON.parse(localStorage.getItem(key) || '[]');
  receipts.unshift({ title, detail: 'Confirmed on Avalanche Fuji', hash: tx.hash, time: Date.now() });
  localStorage.setItem(key, JSON.stringify(receipts.slice(0, 50)));
}
export function errorText(error) {
  if (error.code === 'ACTION_REJECTED' || error.code === 4001) return 'Wallet request cancelled. No action was completed.';
  const nested = error.info?.error;
  const detail = nested?.data?.reason || nested?.message;
  return error.reason || detail || error.shortMessage || error.message || 'The action could not be completed.';
}
