import './style.css';
import { createIcons, LayoutDashboard, Flag, Ticket, Users, Settings2, ArrowUpRight, ArrowRight, Plus, ShieldCheck, Wallet, Check, RefreshCw, HeartHandshake, ChevronDown, Activity, Utensils, Stethoscope, House, ExternalLink, X, Copy, Download, CircleHelp } from 'lucide';
import { parseEther, isAddress } from 'ethers';
import * as api from './store.js';
import { welcome, deployedContract } from './welcome.js';

const icons = { LayoutDashboard, Flag, Ticket, Users, Settings2, ArrowUpRight, ArrowRight, Plus, ShieldCheck, Wallet, Check, RefreshCw, HeartHandshake, ChevronDown, Activity, Utensils, Stethoscope, House, ExternalLink, X, Copy, Download, CircleHelp };
const app = document.querySelector('#app');
let page = location.hash.slice(1) || 'home';
const emptyData = () => ({ admin: '', organizations: [], merchants: [], households: [], rounds: [], campaigns: [], vouchers: [], activity: [] });
let data = emptyData();
let loading = false;
let loadVersion = 0;
let busy = false;
let busyDismissed = false;
let loadError = '';
const i = name => `<i data-lucide="${name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()}" aria-hidden="true"></i>`;
const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const short = value => value ? value.slice(0, 6) + '…' + value.slice(-4) : 'Not connected';
const date = value => new Date(Number(value) * 1000).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' });
const n = value => Number(value);
const total = field => data.campaigns.reduce((sum, c) => sum + BigInt(c[field]), 0n);
const field = (label, control, help = '') => `<label class="field"><span>${label}</span>${control}${help ? `<small>${help}</small>` : ''}</label>`;
const input = (name, placeholder, type = 'text', extra = '') => `<input name="${name}" type="${type}" placeholder="${placeholder}" required ${extra}>`;
const select = (name, items) => `<select name="${name}" required>${items.length ? items.map(([value, title]) => `<option value="${esc(value)}">${esc(title)}</option>`).join('') : '<option value="">None registered yet</option>'}</select>`;
const button = (text, icon = 'ArrowRight', cls = 'primary') => `<button class="btn ${cls}" type="submit">${text}${i(icon)}</button>`;
const form = (action, title, body, submit, subtitle = '') => `<section class="panel form-panel"><div class="panel-heading"><div><h2>${title}</h2>${subtitle ? `<p>${subtitle}</p>` : ''}</div></div><form data-action="${action}">${body}${button(submit)}</form></section>`;
const householdName = id => 'Household ' + String(data.households.findIndex(h => h.id === id) + 1).padStart(2, '0');
const status = v => n(v.status) === 1 ? ['Redeemed', 'green'] : n(v.status) === 2 ? ['Reclaimed', 'gray'] : n(v.expiresAt) <= Date.now() / 1000 ? ['Expired', 'orange'] : ['Ready to use', 'green'];
const badge = (text, color = '') => `<span class="badge ${color}"><span class="dot"></span>${esc(text)}</span>`;
const cats = mask => api.categories.filter((_, j) => n(mask) & (1 << j)).join(', ') || 'Disabled';
const empty = (title, text) => `<div class="empty">${i('Ticket')}<h3>${title}</h3><p>${text}</p></div>`;
const rowLink = hash => `<a href="https://explorer-test.avax.network/c-chain/tx/${hash}" target="_blank" rel="noopener noreferrer">View transaction ${i('ArrowUpRight')}</a>`;
const walletLabel = wallet => data.organizations.find(o => api.same(o.wallet, wallet))?.name || data.merchants.find(m => api.same(m.wallet, wallet))?.name || short(wallet);

function toast(text, error = false) {
  const box = document.querySelector('#toast');
  box.className = 'visible' + (error ? ' error' : '');
  box.textContent = text;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => box.className = '', 8000);
}
function navigate(next) { location.hash = next; if (page === next) render(); }
function heading(eyebrow, title, desc, action = '') {
  return `<div class="page-heading"><div><div class="eyebrow">${eyebrow}</div><h1>${title}</h1><p>${desc}</p></div>${action}</div>`;
}
function activity() {
  return data.activity.length ? `<div class="activity-list">${data.activity.slice(0, 6).map(a => `<div class="activity-row"><div class="activity-icon">${i('Check')}</div><div><strong>${esc(a.title)}</strong><p>${esc(a.detail)}</p>${a.hash ? rowLink(a.hash) : ''}</div><time>${new Date(a.time).toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' })}</time></div>`).join('')}</div>` : empty('Your activity will appear here', 'Confirmed actions from this browser are listed here.');
}
function voucherTable(vouchers = data.vouchers) {
  if (!vouchers.length) return empty('A little help starts here', 'Issue your first voucher to reserve funds for a household.');
  return `<div class="table-wrap"><table><thead><tr><th>Voucher / household</th><th>Purpose</th><th>Value</th><th>Status</th><th>Expires</th><th></th></tr></thead><tbody>${[...vouchers].reverse().map(v => {
    const id = data.vouchers.indexOf(v); const [label, color] = status(v);
    return `<tr><td><strong>RP-${String(id + 1).padStart(4, '0')}</strong><small>${householdName(v.householdId)}</small></td><td><span class="category-icon c${v.category}">${i(['Utensils', 'Stethoscope', 'House'][n(v.category)])}</span>${api.categories[n(v.category)]}</td><td><strong>${api.money(v.amount)}</strong><small>test AVAX</small></td><td>${badge(label, color)}</td><td>${date(v.expiresAt)}</td><td><button class="icon-btn" data-voucher="${id}" aria-label="Open voucher RP-${id + 1}">${i('ArrowUpRight')}</button></td></tr>`;
  }).join('')}</tbody></table></div>`;
}
function overview() {
  const allocated = total('reserved'); const paid = total('paid'); const available = total('available');
  const householdCount = new Set(data.vouchers.filter(v => n(v.status) !== 2).map(v => v.householdId)).size;
  return heading('THE COORDINATION DESK', 'A little coordination.<br>A lot more impact.', 'One shared view of aid. So support reaches the right hands.', `<button class="btn primary" data-nav="vouchers">Issue a voucher ${i('Plus')}</button>`) +
  `<div class="metrics"><article class="metric"><div class="metric-top">Available to allocate ${i('Wallet')}</div><div class="metric-value">${api.money(available)} <span>AVAX</span></div><p>Unallocated campaign funds</p></article><article class="metric"><div class="metric-top">Reserved for households ${i('Ticket')}</div><div class="metric-value">${api.money(allocated)} <span>AVAX</span></div><p>Held for unspent vouchers</p></article><article class="metric"><div class="metric-top">Paid to merchants ${i('ArrowUpRight')}</div><div class="metric-value">${api.money(paid)} <span>AVAX</span></div><p>Completed voucher redemptions</p></article><article class="metric"><div class="metric-top">Households supported ${i('Users')}</div><div class="metric-value">${String(householdCount).padStart(2, '0')} <span>/ ${data.households.length}</span></div><p>With an allocation this round or earlier</p></article></div>` +
  `<div class="overview-grid"><section class="coordination"><div>${badge('Shared rules. Fairer reach.', 'light')}<h2>Different organizations.<br>The same safety net.</h2><p>A food allocation is shared across organizations. Medicine and shelter remain separate, so one kind of help never blocks another.</p><button class="text-btn" data-nav="vouchers">See household coverage ${i('ArrowRight')}</button></div><div class="coverage-art" aria-label="Food, medicine and shelter coordinated around one household"><div class="art-orbit"></div><div class="art-center">${i('Users')}<span>One household</span></div><div class="art-node node-food">${i('Utensils')}<span>Food</span></div><div class="art-node node-med">${i('Stethoscope')}<span>Medicine</span></div><div class="art-node node-home">${i('House')}<span>Shelter</span></div></div></section><section class="panel round-card"><div class="panel-heading"><h2>Shared aid round</h2>${i('Flag')}</div>${data.rounds.length ? `<div class="round-number">${String(data.rounds.length).padStart(2, '0')}<span>COORDINATED RESPONSE</span></div><h3>${esc(data.rounds.at(-1).name)}</h3><p>${date(data.rounds.at(-1).start)} — ${date(data.rounds.at(-1).end)}</p>${badge(n(data.rounds.at(-1).start) <= Date.now() / 1000 && n(data.rounds.at(-1).end) > Date.now() / 1000 ? 'Active period' : 'Scheduled / ended', 'green')}<div class="round-note">${i('ShieldCheck')}<span>One allocation per household, category, and round across every participating organization.</span></div>` : empty('No aid round yet', 'The registrar creates the shared period in Registry.')}</section></div>` +
  `<section class="panel"><div class="panel-heading"><div><h2>Vouchers in motion <span class="count">${data.vouchers.length}</span></h2><p>Every allocation has a purpose. Every redemption has a record.</p></div><button class="text-btn" data-nav="vouchers">View all ${i('ArrowRight')}</button></div>${voucherTable(data.vouchers.slice(-4))}</section>` +
  `<div class="bottom-grid"><section class="panel"><div class="panel-heading"><h2>${api.mode === 'practice' ? 'Practice activity' : 'This browser’s receipts'}</h2>${i('Activity')}</div>${activity()}</section><section class="principles"><span class="eyebrow">BUILT FOR ACCOUNTABILITY</span><h2>Trust the rules.<br>See the movement.</h2><p>${api.mode === 'practice' ? 'Practice actions use local data. Switch to Fuji to verify real transactions on Avalanche.' : 'Balances and voucher states are read from the contract. Receipt history here contains this browser’s actions only.'}</p><button class="text-btn" data-nav="setup">${api.mode === 'practice' ? 'Connect to Avalanche' : 'View contract details'} ${i('ArrowUpRight')}</button></section></div>`;
}
function campaigns() {
  const owned = data.campaigns.map((c, id) => [id, c]).filter(([, c]) => api.same(c.owner, api.account));
  return heading('PUT RESOURCES TO WORK', 'Campaigns', 'Fund a response. Keep allocated funds protected until redemption.') +
  `<div class="campaign-grid">${data.campaigns.map((c, id) => `<article class="panel campaign-card"><div class="campaign-card-top"><span class="campaign-symbol">${i('Flag')}</span>${badge('Campaign ' + String(id + 1).padStart(2, '0'))}</div><h2>${esc(c.name)}</h2><p>${esc(walletLabel(c.owner))}</p><div class="campaign-amount">${api.money(c.available)} <small>AVAX available</small></div><div class="campaign-breakdown"><span>Reserved <strong>${api.money(c.reserved)}</strong></span><span>Paid <strong>${api.money(c.paid)}</strong></span></div></article>`).join('') || empty('No campaigns yet', 'An approved organization can create the first campaign.')}</div>` +
  `<div class="two-col">${form('campaign', 'Start a campaign', field('Campaign name', input('name', 'e.g. Flood response · Charsadda', 'text', 'maxlength="80"')) + field('Initial funding · test AVAX', input('amount', '0.1', 'number', 'min="0" step="0.00001" value="0.1"')), 'Create campaign', 'Requires an approved organization wallet.')}${form('fund', 'Add campaign funding', field('Campaign', select('campaign', data.campaigns.map((c, id) => [id, c.name]))) + field('Amount · test AVAX', input('amount', '0.1', 'number', 'min="0.00001" step="0.00001" value="0.1"')), 'Fund campaign', 'Anyone can contribute to an existing campaign.')}</div>` +
  form('withdraw', 'Withdraw unallocated funds', field('Your campaign', select('campaign', owned.map(([id, c]) => [id, c.name]))) + field('Amount · test AVAX', input('amount', '0.01', 'number', 'min="0.00001" step="0.00001"')), 'Withdraw available funds', 'Only the owning organization can withdraw. Reserved voucher funds cannot be withdrawn.');
}
function coverage() {
  if (!data.households.length || !data.rounds.length) return '';
  const roundId = data.rounds.length - 1;
  return `<section class="panel"><div class="panel-heading"><div><h2>Household coverage</h2><p>Latest shared round · ${esc(data.rounds[roundId].name)}</p></div>${i('ShieldCheck')}</div><div class="coverage-grid">${data.households.map((h, index) => `<div class="household-card"><div class="household-head"><span class="avatar">${i('Users')}</span><div><strong>Household ${String(index + 1).padStart(2, '0')}</strong><small>${short(h.wallet)}</small></div></div><div class="coverage-cats">${api.categories.map((cat, j) => { const v = data.vouchers.find(v => v.householdId === h.id && n(v.roundId) === roundId && n(v.category) === j && n(v.status) !== 2); return `<div><span>${cat}</span>${v ? badge(n(v.status) === 1 ? 'Received' : n(v.expiresAt) <= Date.now() / 1000 ? 'Reclaim first' : 'Allocated', n(v.expiresAt) <= Date.now() / 1000 && n(v.status) === 0 ? 'orange' : 'green') : '<span class="eligible">Eligible</span>'}</div>`; }).join('')}</div></div>`).join('')}</div></section>`;
}
function vouchers() {
  const owned = data.campaigns.map((c, id) => [id, c]).filter(([, c]) => api.same(c.owner, api.account));
  return heading('SUPPORT WITH A PURPOSE', 'Vouchers & coverage', 'Allocate by need. Coordinate across organizations. Pay on redemption.') + coverage() +
  `<div class="two-col">${form('issue', 'Issue an aid voucher',
    field('Your campaign', select('campaign', owned.map(([id, c]) => [id, c.name]))) +
    field('Registered household', select('household', data.households.map((h, j) => [h.id, `Household ${String(j + 1).padStart(2, '0')} · ${short(h.wallet)}`]))) +
    `<div class="field-row">${field('Aid category', select('category', api.categories.map((c, j) => [j, c])))}${field('Shared round', select('round', data.rounds.map((r, id) => [id, r.name])))}</div>` +
    `<div class="field-row">${field('Value · test AVAX', input('amount', '0.01', 'number', 'min="0.00001" step="0.00001" value="0.01"'))}${field('Valid for · minutes', input('minutes', '60', 'number', 'min="1" max="10080" value="60"'))}</div><div class="inline-note">${i('ShieldCheck')}An existing allocation blocks another voucher in the same category and round.</div>`, 'Reserve funds & issue', 'The issuing wallet must own the selected campaign.')}
  <section class="panel redemption-guide"><span class="eyebrow">HOW REDEMPTION WORKS</span><h2>The household<br>has the final say.</h2><ol><li><span>01</span><div><strong>Select a voucher</strong><p>Open a voucher from the list below.</p></div></li><li><span>02</span><div><strong>Choose an approved merchant</strong><p>The merchant must support the voucher’s aid category.</p></div></li><li><span>03</span><div><strong>Authorize from the household wallet</strong><p>The contract marks it spent and pays the merchant in one transaction.</p></div></li></ol><div class="inline-note">${i('CircleHelp')}This records an authorized payment. It does not independently prove physical delivery.</div></section></div>` +
  `<section class="panel"><div class="panel-heading"><div><h2>All vouchers <span class="count">${data.vouchers.length}</span></h2><p>Open a voucher to redeem it or reclaim its expired allocation.</p></div></div>${voucherTable()}</section>`;
}
function registry() {
  return heading('THE SHARED FOUNDATION', 'Participant registry', 'Trusted registration connects each fictional household to one wallet.') +
  `<div class="notice">${i('CircleHelp')}<div><strong>Registrar-managed prototype</strong><p>Only the deployment wallet can edit this registry. Identity checks happen outside this app. Random household IDs are public pseudonyms, not anonymous identities.</p></div></div>` +
  `<div class="registry-summary"><section class="panel"><div class="panel-heading"><h2>Organizations</h2><span class="count">${data.organizations.length}</span></div>${data.organizations.map(o => `<div class="registry-row"><div><strong>${esc(o.name)}</strong><small>${short(o.wallet)}</small></div>${badge(o.active ? 'Approved' : 'Disabled', o.active ? 'green' : 'gray')}</div>`).join('') || '<p class="muted pad">None registered.</p>'}</section><section class="panel"><div class="panel-heading"><h2>Merchants</h2><span class="count">${data.merchants.length}</span></div>${data.merchants.map(m => `<div class="registry-row"><div><strong>${esc(m.name)}</strong><small>${short(m.wallet)}</small></div><span class="muted">${cats(m.categories)}</span></div>`).join('') || '<p class="muted pad">None registered.</p>'}</section></div>` +
  `<div class="two-col">${form('organization', 'Approve an organization', field('Name', input('name', 'Organization name', 'text', 'maxlength="80"')) + field('Wallet address', input('wallet', '0x…')) + field('Status', select('active', [['true', 'Approved'], ['false', 'Disabled']])), 'Save organization')}${form('merchant', 'Approve a merchant', field('Name', input('name', 'Merchant name', 'text', 'maxlength="80"')) + field('Wallet address', input('wallet', '0x…')) + field('Accepted aid categories', select('mask', [[7, 'Food, medicine & shelter'], [1, 'Food only'], [2, 'Medicine only'], [4, 'Shelter only'], [3, 'Food & medicine'], [5, 'Food & shelter'], [6, 'Medicine & shelter'], [0, 'Disabled']])), 'Save merchant')}</div>` +
  `<div class="two-col">${form('household', 'Register a household', field('Household wallet', input('wallet', '0x…'), 'Use fictional households only. A random ID is generated automatically.') + `<div class="inline-note">${i('Users')}${data.households.length} household(s) registered. A wallet can only be registered once.</div>`, 'Register household')}${form('round', 'Create the next aid round', field('Round name', input('name', 'Emergency response · Round 02', 'text', 'maxlength="80"')) + field('Starts', input('start', '', 'datetime-local')) + field('Ends', input('end', '', 'datetime-local')), 'Create shared round', 'Rounds cannot overlap. The same round applies to every organization.')}</div>`;
}
function setup() {
  return heading('FROM PRACTICE TO PROOF', 'Network setup', 'Rehearse locally, then deploy the same rules on Avalanche Fuji.') +
  `<div class="two-col"><section class="panel setup-card"><div class="setup-number">01</div><h2>Choose your workspace</h2><p>Practice mode uses fictional accounts and browser storage. Fuji mode reads a deployed smart contract.</p><div class="mode-switch"><button data-mode="practice" class="${api.mode === 'practice' ? 'selected' : ''}">Practice mode</button><button data-mode="fuji" class="${api.mode === 'fuji' ? 'selected' : ''}">Avalanche Fuji</button></div>${api.mode === 'practice' ? '<button class="btn secondary" id="reset-practice">Reset practice data</button>' : '<button class="btn primary" data-connect>Connect wallet</button>'}</section><section class="panel setup-card"><div class="setup-number">02</div><h2>Deploy or attach a contract</h2><p>The deployment wallet becomes the registrar. Deployment requires Fuji test AVAX and wallet approval.</p><button class="btn primary" id="deploy" ${api.mode === 'practice' ? 'disabled' : ''}>Deploy ReliefPass ${i('ArrowUpRight')}</button><form data-action="attach">${field('Existing ReliefPass contract', `<input name="address" placeholder="0x…" value="${esc(api.address)}" required>`)}${button('Attach contract', 'ArrowRight', 'secondary')}</form></section></div>` +
  `<section class="panel"><div class="panel-heading"><h2>Connection details</h2>${i('Settings2')}</div><dl class="details"><div><dt>Workspace</dt><dd>${api.mode === 'practice' ? 'Local simulation — no blockchain transactions' : 'Avalanche Fuji Testnet · Chain ID 43113'}</dd></div><div><dt>Connected wallet</dt><dd class="mono">${esc(api.account || 'Not connected')}</dd></div><div><dt>Contract</dt><dd class="mono">${esc(api.address || 'Not deployed / attached')}${api.address ? ` <a target="_blank" rel="noopener noreferrer" href="https://explorer-test.avax.network/c-chain/address/${api.address}">${i('ExternalLink')}</a>` : ''}</dd></div><div><dt>Registrar</dt><dd class="mono">${esc(data.admin || 'Available after deployment')}</dd></div></dl></section>` +
  `<section class="panel setup-card"><h2>First deployment checklist</h2><ol class="checklist"><li>Connect a browser wallet and switch to Fuji. Get test AVAX from the <a target="_blank" rel="noopener noreferrer" href="https://build.avax.network/console/primary-network/faucet">official faucet</a>.</li><li>Deploy here, or deploy contracts/ReliefPass.sol with Solidity 0.8.30 in Remix and attach its address.</li><li>As registrar, approve both organization wallets and a merchant. Register a fictional household wallet.</li><li>Create a shared round with a start time a few minutes in the past and an end time tomorrow.</li><li>Switch to each organization wallet, connect again, then create and fund a campaign.</li><li>Issue food from organization A. Try food from organization B, then issue medicine instead.</li><li>Switch to the household wallet and redeem. Check the payment on the explorer.</li></ol></section>` +
  `<div class="notice">${i('ShieldCheck')}<div><strong>Honest prototype boundaries</strong><p>Native test AVAX represents demo aid value; it is not a rupee voucher or fiat payout. Household enrollment and merchant approval are trusted. Voucher metadata and wallet relationships are public. Merchants and households can collude. Organizers can withdraw unallocated funds. This contract has not been independently audited.</p></div></div>`;
}
function render() {
  if (page === 'home' || page === 'how-it-works') {
    app.innerHTML = welcome();
    document.querySelectorAll('[data-enter]').forEach(el => el.onclick = () => {
      if (el.dataset.enter === 'fuji' && !api.address) api.setAddress(deployedContract);
      api.setMode(el.dataset.enter);
      data = emptyData();
      location.hash = 'overview';
      load();
    });
    if (page === 'how-it-works') document.querySelector('#how-it-works')?.scrollIntoView();
    return;
  }
  const pages = { overview, campaigns, vouchers, registry, setup };
  if (!pages[page]) page = 'overview';
  app.innerHTML = `<aside class="sidebar"><a class="brand" href="#home" aria-label="ReliefPass introduction"><span class="brand-mark">R<span></span></span><span>reliefpass<span class="brand-period">.</span><small>AID, ACCOUNTED FOR.</small></span></a><div class="workspace-label">WORKSPACE <span>BASECAMP ’26</span></div><nav aria-label="Main navigation">${[['overview', 'LayoutDashboard', 'Overview'], ['campaigns', 'Flag', 'Campaigns'], ['vouchers', 'Ticket', 'Vouchers & coverage'], ['registry', 'Users', 'Registry'], ['setup', 'Settings2', 'Network setup']].map(([id, icon, title]) => `<a href="#${id}" aria-label="${title}" class="${page === id ? 'active' : ''}" ${page === id ? 'aria-current="page"' : ''}>${i(icon)}<span>${title}</span>${page === id ? '<span class="nav-dot"></span>' : ''}</a>`).join('')}</nav><div class="sidebar-bottom"><div class="sidebar-message">${i('HeartHandshake')}<h3>More reach.<br>Less overlap.</h3><p>Small acts of support.<br>A shared system of trust.</p></div><div class="avalanche"><span class="ava-mark">▲</span><div>Built on Avalanche<small>${api.mode === 'practice' ? 'Fuji-ready prototype' : 'Fuji Testnet'}</small></div></div></div></aside><main><header class="topbar"><div class="breadcrumb">Workspace <span>/</span> <strong>${[['overview','Overview'],['campaigns','Campaigns'],['vouchers','Vouchers & coverage'],['registry','Registry'],['setup','Network setup']].find(([id])=>id===page)[1]}</strong></div><div class="topbar-actions"><span class="network-pill ${api.mode === 'practice' ? 'practice' : ''}"><span class="dot"></span>${api.mode === 'practice' ? 'Practice · simulated' : 'Avalanche Fuji'}</span>${api.mode === 'practice' ? `<label class="wallet-select">${i('Wallet')}<span class="sr-only">Practice wallet</span><select id="role">${Object.keys(api.demoWallets).map(role => `<option ${role === api.practiceRole ? 'selected' : ''}>${role}</option>`).join('')}</select></label>` : `<button class="btn wallet-btn" data-connect>${i('Wallet')}${short(api.account)}</button>`}<button class="icon-btn" id="refresh" aria-label="Refresh data">${i('RefreshCw')}</button></div></header><div class="content">${api.mode === 'practice' ? '<div class="practice-banner"><span><strong>Practice workspace</strong> · Fictional data and simulated payments. Nothing is on-chain yet.</span><button data-nav="setup">Go live on Fuji '+i('ArrowRight')+'</button></div>' : ''}${loading ? '<div class="loading-note" role="status">Loading workspace data… You can still open Network setup.</div>' : ''}${loadError ? `<div class="error-banner" role="alert">${esc(loadError)} <button id="retry-load">Try again</button><button id="return-practice">Open practice mode</button><button id="clear-contract">Detach contract</button></div>` : ''}${data ? pages[page]() : '<div class="empty">Loading workspace…</div>'}<footer><span>ReliefPass <span class="footer-dot">·</span> Coordinated aid. Visible impact.</span><span>${api.mode === 'practice' ? 'FICTIONAL DATA · DEMO ONLY' : 'TEST AVAX ONLY · FUJI TESTNET'}</span></footer></div></main><div id="modal-root"></div>${busy && !busyDismissed ? '<div class="busy" role="status"><div class="spinner"></div><strong>Working on it…</strong><p>Check your wallet if approval is needed. Waiting for confirmation.</p><button class="btn secondary" id="hide-busy">Keep browsing</button><small>This only closes this screen. It does not cancel a wallet request or transaction.</small></div>' : ''}`;
  createIcons({ icons }); bind();
}
function withTimeout(promise, ms, message) {
  let timer;
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([promise, deadline]).finally(() => clearTimeout(timer));
}
async function load() {
  const version = ++loadVersion;
  loading = true;
  loadError = '';
  render();
  try {
    const next = await withTimeout(api.snapshot(), 10000,
      'Fuji did not respond in time. Check your connection, try again, or open practice mode.');
    if (version !== loadVersion) return;
    data = next;
  } catch (error) {
    if (version !== loadVersion) return;
    loadError = api.errorText(error);
    data = emptyData();
  } finally {
    if (version === loadVersion) { loading = false; render(); }
  }
}
async function run(fn, message) {
  if (busy) { toast('A request is still pending. Check your wallet before starting another action.', true); return; }
  busy = true;
  busyDismissed = false;
  render();
  try { await fn(); await load(); toast(message); }
  catch (error) { toast(api.errorText(error), true); }
  finally { busy = false; busyDismissed = false; render(); }
}
function openVoucher(id) {
  const v = data.vouchers[id]; const [label, color] = status(v);
  const merchants = data.merchants.filter(m => n(m.categories) & (1 << n(v.category)));
  document.querySelector('#modal-root').innerHTML = `<div class="modal-backdrop"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="voucher-title"><div class="modal-top"><span class="eyebrow">AID ENTITLEMENT</span><button class="icon-btn" id="close-modal" aria-label="Close">${i('X')}</button></div><h2 id="voucher-title">RP-${String(id + 1).padStart(4, '0')}</h2>${badge(label, color)}<div class="voucher-value">${api.money(v.amount)} <span>test AVAX</span></div><dl class="details"><div><dt>Household</dt><dd>${householdName(v.householdId)}</dd></div><div><dt>Category</dt><dd>${api.categories[n(v.category)]}</dd></div><div><dt>Campaign</dt><dd>${esc(data.campaigns[n(v.campaignId)].name)}</dd></div><div><dt>Round</dt><dd>${esc(data.rounds[n(v.roundId)].name)}</dd></div><div><dt>Expires</dt><dd>${new Date(n(v.expiresAt) * 1000).toLocaleString()}</dd></div></dl>${n(v.status) === 0 && n(v.expiresAt) > Date.now() / 1000 ? `<form data-action="redeem"><input type="hidden" name="voucher" value="${id}">${field('Pay an approved merchant', select('merchant', merchants.map(m => [m.wallet, m.name])))}<p class="muted">Only the registered household wallet can authorize this payment.</p>${button('Authorize redemption', 'Check')}</form>` : n(v.status) === 0 ? `<button class="btn primary" id="reclaim" data-id="${id}">Reclaim expired allocation ${i('ArrowRight')}</button><p class="muted">Returns funds to the issuing campaign. Anyone can trigger this.</p>` : `<p class="muted">${n(v.status) === 1 ? 'Redeemed to ' + esc(walletLabel(v.merchant)) + '. This voucher cannot be spent again.' : 'Funds returned to the campaign. A new allocation can be issued if the round is still active.'}</p>`}</section></div>`;
  createIcons({ icons });
  document.querySelector('#close-modal').onclick = closeModal;
  document.querySelector('.modal-backdrop').onclick = e => { if (e.target.classList.contains('modal-backdrop')) closeModal(); };
  document.querySelector('[data-action="redeem"]')?.addEventListener('submit', submit);
  document.querySelector('#reclaim')?.addEventListener('click', () => run(() => api.execute('reclaimExpired', [id], '0', 'Expired allocation reclaimed'), 'Funds returned to campaign.'));
  document.querySelector('#close-modal').focus();
}
function closeModal() { const root = document.querySelector('#modal-root'); if (root) root.innerHTML = ''; }
async function submit(event) {
  event.preventDefault();
  const formEl = event.currentTarget; const action = formEl.dataset.action;
  const f = Object.fromEntries(new FormData(formEl));
  if (Object.values(f).some(v => typeof v === 'string' && !v.trim())) { toast('Complete every field before continuing.', true); return; }
  const actions = {
    campaign: () => api.execute('createCampaign', [f.name.trim()], f.amount, 'Campaign created'),
    fund: () => api.execute('fundCampaign', [n(f.campaign)], f.amount, 'Campaign funded'),
    withdraw: () => api.execute('withdrawAvailable', [n(f.campaign), parseEther(f.amount)], '0', 'Unallocated funds withdrawn'),
    issue: () => {
      const round = data.rounds[n(f.round)];
      if (!round) throw new Error('Register an aid round first.');
      const expiry = Math.min(Math.floor(Date.now()/1000) + n(f.minutes)*60, n(round.end));
      return api.execute('issueVoucher', [n(f.campaign), f.household, n(f.round), n(f.category), parseEther(f.amount), expiry], '0', `${api.categories[n(f.category)]} voucher issued`);
    },
    organization: () => api.execute('setOrganization', [f.wallet.trim(), f.name.trim(), f.active === 'true'], '0', 'Organization registry updated'),
    merchant: () => api.execute('setMerchant', [f.wallet.trim(), f.name.trim(), n(f.mask)], '0', 'Merchant registry updated'),
    household: () => api.execute('registerHousehold', [api.newId(), f.wallet.trim()], '0', 'Household registered'),
    round: () => api.execute('createRound', [f.name.trim(), Math.floor(new Date(f.start).getTime()/1000), Math.floor(new Date(f.end).getTime()/1000)], '0', 'Shared aid round created'),
    redeem: () => api.execute('redeemVoucher', [n(f.voucher), f.merchant], '0', 'Voucher redeemed · merchant paid'),
    attach: async () => {
      if (api.mode !== 'fuji') throw new Error('Choose Avalanche Fuji before attaching a contract.');
      api.setAddress(f.address.trim());
    }
  };
  await run(actions[action], action === 'attach' ? 'Contract address saved. Check the workspace for connection status.' : api.mode === 'practice' ? 'Practice action completed. No blockchain transaction was sent.' : 'Transaction confirmed on Fuji.');
}
function bind() {
  document.querySelectorAll('[data-nav]').forEach(el => el.onclick = () => navigate(el.dataset.nav));
  document.querySelectorAll('form[data-action]').forEach(el => el.addEventListener('submit', submit));
  document.querySelectorAll('[data-voucher]').forEach(el => el.onclick = () => openVoucher(n(el.dataset.voucher)));
  document.querySelector('#role')?.addEventListener('change', e => { api.setRole(e.target.value); render(); });
  document.querySelector('#refresh')?.addEventListener('click', () => run(load, 'Workspace refreshed.'));
  document.querySelectorAll('[data-connect]').forEach(el => el.addEventListener('click', () => run(api.connect, 'Wallet connected to Fuji.')));
  document.querySelectorAll('[data-mode]').forEach(el => el.onclick = () => { data = emptyData(); api.setMode(el.dataset.mode); load(); });
  document.querySelector('#deploy')?.addEventListener('click', () => run(api.deploy, 'ReliefPass deployed. Register participants next.'));
  document.querySelector('#reset-practice')?.addEventListener('click', () => {
    if (confirm('Reset fictional campaigns, vouchers and practice activity?')) { api.resetPractice(); load(); toast('Practice data reset.'); }
  });
  document.querySelector('#retry-load')?.addEventListener('click', load);
  document.querySelector('#return-practice')?.addEventListener('click', () => { data = emptyData(); api.setMode('practice'); load(); });
  document.querySelector('#hide-busy')?.addEventListener('click', () => { busyDismissed = true; render(); });
  document.querySelector('#clear-contract')?.addEventListener('click', () => { localStorage.removeItem('reliefpass-contract'); location.reload(); });
}
window.addEventListener('hashchange', () => { page = location.hash.slice(1) || 'home'; render(); if (page !== 'how-it-works') window.scrollTo(0, 0); });
window.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeModal();
  if (e.key === 'Tab' && document.querySelector('.modal')) {
    const focusable = [...document.querySelectorAll('.modal button, .modal select, .modal input:not([type="hidden"])')];
    if (e.shiftKey && document.activeElement === focusable[0]) { e.preventDefault(); focusable.at(-1).focus(); }
    else if (!e.shiftKey && document.activeElement === focusable.at(-1)) { e.preventDefault(); focusable[0].focus(); }
  }
});
window.ethereum?.on?.('accountsChanged', () => location.reload());
window.ethereum?.on?.('chainChanged', () => location.reload());
if (page === 'home' || page === 'how-it-works') render(); else load();
