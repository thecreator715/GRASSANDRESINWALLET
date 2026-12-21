'use strict';
/* GRASS & RESIN wallet - app shell, gate, data sync, dashboard, send, receive, activity, backup, settings */
const S = { wallet: null, addr: null, funded: false, xrp: 0, owner: 0, lines: [], tx: [], pools: {}, xrpUsd: null, usdSrc: '', reserve: { base: 1, inc: 0.2 }, route: 'dashboard', lastSync: 0, syncing: false, last: Date.now() };
const ICON = {
  mintnft: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 15l3-3 2 2 3-4"/>',
  create: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  mytokens: '<circle cx="9" cy="9" r="5"/><circle cx="15" cy="15" r="5"/>',
  rewards: '<path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.3 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z"/>',
  admin: '<path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  bot: '<rect x="4" y="8" width="16" height="11" rx="3"/><path d="M12 4v4M9 13h.01M15 13h.01M9 16.5h6"/>',
  wallet: '<rect x="3" y="6" width="18" height="14" rx="3"/><path d="M3 10h18M16 15h2"/><path d="M6 6l9-3 1 3"/>',
  collections: '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/>',
  about: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  whitepaper: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h7"/>',
  portfolio: '<path d="M21 12A9 9 0 1112 3v9z"/><path d="M15 3.5A9 9 0 0120.5 9H15z"/>',
  dashboard: '<path d="M3 12l9-8 9 8M5 10v10h5v-6h4v6h5V10"/>', send: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>', receive: '<path d="M12 3v14M5 12l7 7 7-7M4 21h16"/>',
  nfts: '<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="9" cy="9" r="2"/><path d="M21 15l-5-5L5 21"/>', pools: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>', earn: '<path d="M12 3s7 7 7 12a7 7 0 01-14 0c0-5 7-12 7-12z"/>', assets: '<circle cx="9" cy="9" r="5.5"/><path d="M14 6.6a5.5 5.5 0 11-4.7 8.8"/>', more: '<circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/>',
  airdrop: '<path d="M4 11a8 8 0 0116 0z"/><path d="M4 11l8 9M20 11l-8 9M12 11v9"/>', activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>', backup: '<rect x="4" y="10" width="16" height="11" rx="3"/><path d="M8 10V7a4 4 0 018 0v3"/>', settings: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 00-.1-1.3l2-1.5-2-3.4-2.3 1a7 7 0 00-2.2-1.3L14 3h-4l-.4 2.5a7 7 0 00-2.2 1.3l-2.3-1-2 3.4 2 1.5a7 7 0 000 2.6l-2 1.5 2 3.4 2.3-1a7 7 0 002.2 1.3L10 21h4l.4-2.5a7 7 0 002.2-1.3l2.3 1 2-3.4-2-1.5c.1-.4.1-.9.1-1.3z"/>'
};
const ROUTES = [
  ['dashboard', 'Home', 'Portfolio, analytics and activity', 'WALLET'], ['assets', 'Assets', 'Your tokens and the live markets', 'WALLET'], ['send', 'Send', 'Send XRP, GRASS, RESIN or any token', 'WALLET'], ['receive', 'Receive', 'Your address, QR code and trust lines', 'WALLET'],
  ['pools', 'Swap & Earn', 'Swap tokens and earn fees as a liquidity provider', 'TRADE'], ['collections', 'NFT Collections', 'Browse and buy collections from the XRP Ledger', 'TRADE'], ['nfts', 'My NFTs', 'Your NFTs with images, details, send and receive', 'TRADE'], ['airdrop', 'Airdropper', 'Send tokens to many wallets in one run', 'TRADE'], ['mintnft', 'Mint NFTs', 'Mint up to 500 redeemable NFTs that each carry a token', 'TRADE'], ['create', 'Create Token', 'Launch your own token on the XRPL with pools', 'TRADE'], ['mytokens', 'My Tokens', 'Settings, PNL, portfolio and activity for tokens you created', 'TRADE'],
  ['wallet', 'Wallet', 'Your address, QR, balances, security and connected wallets', 'WALLET'], ['rewards', 'Rewards', 'Earn 25% a year on every platform token and collect it', 'WALLET'], ['portfolio', 'Portfolio', 'All connected wallets: charts, holdings and token details', 'WALLET'], ['bot', 'Trading Bot', 'Arbitrage and mean reversion across every AMM pair', 'TRADE'], ['about', 'About', 'The Grass Menagerie, the $GRASS token and how to start', 'WALLET'], ['whitepaper', '$GRASS Whitepaper', 'Reward-first token design, epochs, burns and disclosures', 'WALLET'], ['activity', 'Activity', 'Every transaction on this wallet', 'ACCOUNT'], ['backup', 'Backup & Keys', 'Seed phrase and seed QR code', 'ACCOUNT'], ['settings', 'Settings', 'Token issuers, contacts, security and network', 'ACCOUNT'], ['asset', 'Asset', '', null]
, ['admin', 'Admin', 'Rewards wallet, platform tokens and claims', 'ADMIN']];
const svgI = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg>`;

/* ---------- brand leaf ---------- */
const LEAF = [[0, 50, 7], [32, 43, 6], [-32, 43, 6], [64, 33, 5], [-64, 33, 5], [96, 22, 4], [-96, 22, 4]];
function leafPath(len, w) { return `M0 0C${-w} ${-len * .25} ${-w} ${-len * .7} 0 ${-len}C${w} ${-len * .7} ${w} ${-len * .25} 0 0Z`; }
let lgn = 0;
function logoSVG(sz = 44) {
  const u = ++lgn;
  const p = LEAF.map(([a, l, w]) => `<path transform="rotate(${a})" d="${leafPath(l, w)}"/>`).join('');
  return `<svg width="${sz}" height="${sz}" viewBox="-60 -64 120 120"><defs><linearGradient id="lgf${u}" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#00e676"/><stop offset=".6" stop-color="#c6ff3d"/><stop offset="1" stop-color="#f7b731"/></linearGradient><filter id="lgl${u}"><feGaussianBlur stdDeviation="3"/></filter></defs><g fill="url(#lgf${u})" filter="url(#lgl${u})" opacity=".5">${p}</g><g fill="url(#lgf${u})">${p}</g><path d="M0 0V22" stroke="#c6ff3d" stroke-width="4" stroke-linecap="round"/></svg>`;
}
function dockIcon() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 256, 256); g.addColorStop(0, '#0b3a22'); g.addColorStop(.6, '#0a2a1c'); g.addColorStop(1, '#4a3300');
  x.fillStyle = g; x.beginPath(); x.roundRect(8, 8, 240, 240, 54); x.fill();
  x.translate(128, 170); x.scale(2.35, 2.35);
  const lg = x.createLinearGradient(-30, 0, 30, -50); lg.addColorStop(0, '#00e676'); lg.addColorStop(.6, '#c6ff3d'); lg.addColorStop(1, '#f7b731'); x.fillStyle = lg;
  for (const [a, l, w] of LEAF) { x.save(); x.rotate(a * Math.PI / 180); x.fill(new Path2D(leafPath(l, w))); x.restore(); }
  return c.toDataURL('image/png');
}

/* ---------- ui helpers ---------- */
async function enableNet(quiet) { try { await desk.permissions.request(['full-access']); S.permNeeded = false; await detectNet(true); loadAll(); } catch (e) { if (!quiet) toast('Access not granted: ' + e.message, 'bad'); } }
function toast(msg, kind = '') { const t = document.createElement('div'); t.className = 'toast ' + kind; t.textContent = msg; $('#toasts').append(t); setTimeout(() => t.remove(), 4500); }
function openModal(html) { const m = $('#modal'); m.innerHTML = `<div class="mbox">${html}</div>`; m.hidden = false; }
function closeModal() { $('#modal').hidden = true; $('#modal').innerHTML = ''; }
const kv = (a, b) => `<div class="kv"><span>${esc(a)}</span><span>${b}</span></div>`;
async function copy(text, label = 'Copied') { try { await navigator.clipboard.writeText(text); toast(label, 'ok'); } catch { toast('Copy blocked here: select the text and copy it manually', 'bad'); } }
const XT = ['SWAMI', 'BLOOM', '808'], TOK = ['GRASS', 'RESIN', 'RLUSD', ...XT], XT_ISS = { SWAMI: 'rwcxBs3Y9k7f8vrHYQ87epZL3Ye3u2k4Dd', BLOOM: 'rL4DGXPt3VEr5upPh5Kuzze9vAoywmQDUX', '808': 'rL4DGXPt3VEr5upPh5Kuzze9vAoywmQDUX' };
const A = n => n === 'XRP' ? { cur: 'XRP', hex: 'XRP', issuer: null } : { cur: n, hex: curHex(n), issuer: cfg.issuers[n] || null };
const needIssuer = n => n === 'XRP' || !!cfg.issuers[n];
function bal(a) {
  if (a.cur === 'XRP') return S.xrp;
  return S.lines.filter(l => l.currency === a.hex && l.account === a.issuer).reduce((s, l) => s + Number(l.balance), 0);
}
const spendable = () => Math.max(0, S.xrp - S.reserve.base - S.reserve.inc * S.owner);
const pxXRP = n => { if (n === 'XRP') return 1; if (n === 'RLUSD') return S.xrpUsd ? 1 / S.xrpUsd : null; const p = S.pools[n + '/XRP']; return p ? p.r.XRP / p.r[n] : null; };

/* ---------- tx runner: review -> sign locally -> submit -> validated ---------- */
function runTx(title, rows, tx, o = {}) {
  return new Promise(resolve => {
    openModal(`<h2>${esc(title)}</h2>${rows.map(r => kv(r[0], r[1])).join('')}${o.warn ? `<div class="note" style="margin-top:12px">${o.warn}</div>` : ''}
    <p class="dim" style="font-size:12px;margin:12px 0">Signed on this device with your seed. Mainnet transactions cannot be reversed.</p>
    <div class="row"><button class="btn ghost sp" id="m-no">Cancel</button><button class="btn sp ${o.cls || ''}" id="m-go">${esc(o.go || 'Sign & send')}</button></div>`);
    $('#m-no').onclick = () => { closeModal(); resolve(null); };
    $('#m-go').onclick = async () => {
      const names = ['Preparing', 'Signing locally', 'Submitting', 'Waiting for validation'];
      const rowsHTML = rows.map(r => kv(r[0], r[1])).join('') + kv('Network fee', '≈ 0.00001 XRP');
      const draw = cur => `<h2>${esc(title)}</h2><div class="rcp">${rowsHTML}</div><div class="steps">${names.map((n, i) => `<div class="stp ${i < cur ? 'done' : i === cur ? 'on' : ''}">${i < cur ? '✓' : i === cur ? '<span class="spin"></span>' : '○'} ${n}</div>`).join('')}</div>`;
      const watch = (o.watch || []).filter(n => needIssuer(n)), before = watch.map(n => bal(A(n)));
      openModal(draw(0));
      try {
        const r = await signAndSubmit(S.wallet, tx, st => openModal(draw(Math.max(0, names.indexOf(st)))));
        let extra = ''; if (o.after) { try { extra = await o.after(r) || ''; } catch { } }
        try { await loadAll(); } catch { }
        const dl = watch.map((n, k) => { const d = bal(A(n)) - before[k]; return Math.abs(d) < 1e-9 ? '' : kv(esc(n) + ' change', `<b class="mono" style="color:${d > 0 ? 'var(--grass)' : '#ff8a8a'}">${d > 0 ? '+' : ''}${fmt(d, 6)}</b>`); }).join('');
        const fee = r.tx && r.tx.Fee ? fmt(Number(r.tx.Fee) / 1e6, 6) + ' XRP' : '≈ 0.00001 XRP';
        openModal(`<h2 class="gt">✓ ${esc(title.replace(/^Confirm /, ''))} complete</h2><div class="note ok" style="margin-bottom:10px">Validated on XRPL mainnet</div><div class="rcp">${rows.map(r2 => kv(r2[0], r2[1])).join('')}</div><h4 style="margin:14px 0 4px">Result</h4>${dl}${kv('Status', '<span class="chip g">tesSUCCESS</span>')}${kv('Network fee', fee)}${kv('Hash', `<span class="mono" style="font-size:12px">${short(r.hash, 10)}</span>`)}${extra}<div class="row" style="margin-top:14px"><a class="btn ghost sp" href="https://xrpscan.com/tx/${r.hash}" target="_blank" rel="noopener">View on XRPScan ↗</a><button class="btn sp" id="m-ok">Close</button></div>`);
        $('#m-ok').onclick = closeModal; resolve(r);
      } catch (e) {
        openModal(`<h2 style="color:var(--red)">Transaction not completed</h2><div class="note bad">${esc(e.message)}</div>${e.hash ? `<p><a href="https://xrpscan.com/tx/${e.hash}" target="_blank" rel="noopener">Check on XRPScan ↗</a></p>` : ''}<button class="btn ghost wide" id="m-ok">Close</button>`);
        $('#m-ok').onclick = closeModal; loadAll(); resolve(null);
      }
    };
  });
}

/* ---------- gate: create / import / unlock ---------- */
function gateBox(inner) { $('#gate').innerHTML = `<div class="gbox glass"><div class="lg">${logoSVG(66)}</div>${inner}</div>`; }
async function showGate() {
  $('#app').hidden = true; $('#gate').hidden = false; const v = readVault();
  if (v && v.dk && S.locked) {
    gateBox(`<h2 class="gt" style="text-align:center">Wallet locked</h2><p class="mute" style="text-align:center">Tap to unlock this wallet on this device.</p><button class="btn resin wide" id="lk-go">Unlock</button><button class="btn ghost wide" id="lk-other" style="margin-top:10px">Use a different wallet</button>`);
    const bio = (typeof bioRec === 'function' && bioRec() && typeof bioOk === 'function' && bioOk());
    $('#lk-go').onclick = async () => { try { let seed; if (bio) { try { seed = await bioUnlock(); } catch { } } S.locked = false; enter(seed ? walletFromSeed(seed) : walletFromSeed(await openSeed(v, devKey()))); } catch (e) { toast(e.message || 'Could not unlock', 'bad'); } };
    $('#lk-other').onclick = () => { S.locked = false; skipAuto = true; showGate(); };
    return;
  }
  if (v && v.dk && !skipAuto) { try { return enter(walletFromSeed(await openSeed(v, devKey()))); } catch { } }
  const sk = skipAuto; skipAuto = false; sk ? gateHome() : v && !v.dk ? gateUnlock() : v ? gateUnlock('Could not open the saved wallet on this device. Use a different wallet to re-import your seed.') : gateHome();
}
function gateHome() {
  gateBox(`<h2><span class="gt">GRASS</span> <span class="rt">&amp; RESIN</span></h2><div class="sub">Self-custody XRPL mainnet wallet. Your seed never leaves this device.</div>
  <div class="choice"><button class="ch" id="g-new"><span style="font-size:30px">🌱</span><div><b>Create a new wallet</b><span>Generate a fresh seed and seed QR code</span></div></button>
  <button class="ch" id="g-imp"><span style="font-size:30px">🔑</span><div><b>Import a wallet</b><span>Type or paste a seed, or scan a seed QR image</span></div></button></div>`);
  $('#g-new').onclick = gateCreate; $('#g-imp').onclick = () => gateImport('text');
}
function walletFromSeed(seed) { return xrpl.Wallet.fromSeed(seed, { algorithm: seed.startsWith('sEd') ? 'ed25519' : 'secp256k1' }); }
function gateCreate() {
  const w = xrpl.Wallet.generate();
  gateBox(`<h2>Your new wallet</h2><div class="sub">Write this seed down or save the QR. Anyone with it controls your funds. There is no recovery.</div>
  <div class="f"><label>Address</label><div class="mono addr" style="font-size:13px">${w.classicAddress}</div></div>
  <div class="f"><label>Secret seed</label><div class="seedbox">${esc(w.seed)}</div></div>
  <div class="qrbox" style="margin-bottom:14px">${qrSVG(w.seed, 190)}</div>
  <div class="row" style="margin-bottom:14px"><button class="btn ghost sm sp" id="c-copy">Copy seed</button></div>
  <label style="display:flex;gap:10px;align-items:center;cursor:pointer;color:var(--ink)"><input type="checkbox" id="c-ok" style="width:auto"> I saved my seed somewhere safe</label>
  <div class="row" style="margin-top:16px"><button class="btn ghost sp" id="c-back">Back</button><button class="btn sp" id="c-next" disabled>Continue</button></div>`);
  $('#c-copy').onclick = () => copy(w.seed, 'Seed copied. Paste it somewhere safe, then clear your clipboard');
  $('#c-ok').onchange = e => $('#c-next').disabled = !e.target.checked;
  $('#c-back').onclick = gateHome; $('#c-next').onclick = () => gatePass(w);
}
function gateImport(tab, msg = '') {
  gateBox(`<h2>Import wallet</h2><div class="sub">Seeds start with “s”. Nothing is sent anywhere.</div>
  <div class="tabs"><button class="${tab === 'text' ? 'on' : ''}" data-t="text">Seed text</button><button class="${tab === 'qr' ? 'on' : ''}" data-t="qr">Seed QR image</button></div>
  ${msg ? `<div class="note bad">${esc(msg)}</div>` : ''}
  ${tab === 'text' ? `<div class="f"><label>Secret seed</label><input id="i-seed" type="text" class="pw" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" data-lpignore="true" data-1p-ignore spellcheck="false" placeholder="sEd… or s…"></div><button class="btn wide" id="i-go">Import</button>`
      : `<div class="drop" id="i-drop"><b>Drop a QR image here</b><br>or click to choose a screenshot or photo<br><small>You can also paste an image (Ctrl/Cmd+V)</small></div><input type="file" id="i-file" accept="image/*" hidden>`}
  <button class="btn ghost wide" id="i-back" style="margin-top:12px">Back</button>`);
  $$('.tabs button').forEach(b => b.onclick = () => gateImport(b.dataset.t));
  $('#i-back').onclick = gateHome;
  const take = seed => { try { const w = walletFromSeed(seed); gatePass(w); } catch { gateImport(tab, 'That is not a valid XRPL seed.'); } };
  if (tab === 'text') { $('#i-go').onclick = () => take($('#i-seed').value.trim()); $('#i-seed').onkeydown = e => e.key === 'Enter' && $('#i-go').click(); }
  else {
    const drop = $('#i-drop'), file = $('#i-file');
    const handle = async f => { try { const t = await decodeQRFromFile(f); const s = extractSeed(t); s ? take(s) : gateImport('qr', 'QR found, but it does not contain a seed.'); } catch (e) { gateImport('qr', e.message); } };
    drop.onclick = () => file.click(); file.onchange = () => file.files[0] && handle(file.files[0]);
    drop.ondragover = e => { e.preventDefault(); drop.classList.add('hot'); }; drop.ondragleave = () => drop.classList.remove('hot');
    drop.ondrop = e => { e.preventDefault(); e.dataTransfer.files[0] && handle(e.dataTransfer.files[0]); };
    document.onpaste = e => { const f = [...(e.clipboardData?.files || [])][0]; if (f) handle(f); };
  }
}
function devKey() { let k = store.get('gr_dk'); if (!k) { k = b64(crypto.getRandomValues(new Uint8Array(32))); store.set('gr_dk', k); } return k; }
let skipAuto = false;
async function gatePass(w) {
  const v = await sealSeed(w.seed, devKey(), w.classicAddress); v.dk = 1;
  if (!store.set('gr_vault', JSON.stringify(v))) toast('This view cannot save to the device. The wallet stays open only until you close it.', 'bad');
  enter(w);
}
function gatePassOld(w) {
  gateBox(`<h2>Protect with a passphrase</h2><div class="sub">Encrypts the seed on this device. You enter it to unlock. It can’t be recovered, so keep your seed backup.</div>
  <div class="f"><label>Wallet</label><div class="mono addr" style="font-size:13px">${w.classicAddress}</div></div>
  <div class="f"><label>Passphrase (8+ characters)</label><input id="p1" type="text" class="pw" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" data-lpignore="true" data-1p-ignore></div>
  <div class="f"><label>Confirm passphrase</label><input id="p2" type="text" class="pw" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" data-lpignore="true" data-1p-ignore></div><div id="perr"></div>
  <button class="btn wide" id="p-go">Encrypt & open wallet</button>`);
  $('#p-go').onclick = async () => {
    const a = $('#p1').value, b = $('#p2').value, er = $('#perr');
    if (a.length < 8) return er.innerHTML = '<div class="note bad">Use at least 8 characters.</div>';
    if (a !== b) return er.innerHTML = '<div class="note bad">Passphrases do not match.</div>';
    $('#p-go').disabled = true; $('#p-go').textContent = 'Encrypting…';
    const v = await sealSeed(w.seed, a, w.classicAddress);
    if (!store.set('gr_vault', JSON.stringify(v))) toast('This view cannot save to the device. The wallet stays open only until you close it.', 'bad');
    enter(w);
  };
}
function gateUnlock(msg = '') {
  const v = readVault();
  gateBox(`<h2>Welcome back</h2><div class="sub mono" style="font-size:12px">${short(v.addr, 8)}</div>${msg ? `<div class="note bad">${esc(msg)}</div>` : ''}
  <div class="f"><label>Old passphrase (one time only, then it is removed)</label><input id="u-p" type="text" class="pw" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" data-lpignore="true" data-1p-ignore></div>
  <button class="btn wide" id="u-go">Unlock</button><button class="btn ghost wide" id="u-other" style="margin-top:10px">Use a different wallet</button>`);
  const go = async () => {
    $('#u-go').disabled = true; $('#u-go').textContent = 'Unlocking…';
    try { const seed = await openSeed(v, $('#u-p').value); const w = walletFromSeed(seed); if (!v.dk) { const nv = await sealSeed(seed, devKey(), v.addr); nv.dk = 1; store.set('gr_vault', JSON.stringify(nv)); } enter(w); } catch { gateUnlock('Wrong passphrase.'); }
  };
  $('#u-go').onclick = go; $('#u-p').onkeydown = e => e.key === 'Enter' && go();
  $('#u-other').onclick = () => { if (confirmTwice($('#u-other'), 'Remove this wallet from this device? Click again')) { store.del('gr_vault'); gateHome(); } };
}
function confirmTwice(btn, text) { if (btn.dataset.armed) return true; btn.dataset.armed = 1; const o = btn.textContent; btn.textContent = text; setTimeout(() => { delete btn.dataset.armed; btn.textContent = o; }, 4000); return false; }

/* ---------- shell ---------- */
let timer = null;
function enter(w) {
  S.wallet = w; S.addr = w.classicAddress; document.onpaste = null;
  $('#gate').hidden = true; $('#gate').innerHTML = ''; $('#app').hidden = false;
  $('#whoaddr').textContent = short(S.addr, 5); S.route = 'dashboard'; buildNav(); go('dashboard'); loadAll();
  clearInterval(timer); timer = setInterval(() => { if (Date.now() - S.last > cfg.idle * 60000) return lock(); if (!document.hidden) loadAll(); }, 45000);
}
function lock() { S.locked = true; clearInterval(timer); S.wallet = null; S.addr = null; S.funded = false; S.lines = []; S.tx = []; S.pools = {}; closeModal(); showGate(); }
function buildNav() {
  let h = '', g = '';
  for (const [id, l, , grp] of ROUTES) { if (!grp) continue; if (grp !== g) { g = grp; h += `<div class="ngrp">${grp}</div>`; } h += `<button class="nb" data-r="${id}">${svgI(id)}<span>${l}</span></button>`; }
  $('#nav').innerHTML = h;
  const t = id => `<button class="nb" data-r="${id}">${svgI(id)}<span>${ROUTES.find(r => r[0] === id)[1]}</span></button>`;
  $('#tabbar').innerHTML = t('dashboard') + t('assets') + `<button class="nb mid" data-r="pools"><span class="fab">${svgI('pools')}</span><span>Swap</span></button>` + t('wallet') + `<button class="nb" id="more-btn">${svgI('more')}<span>More</span></button>`;
  $$('.nb[data-r]').forEach(b => b.onclick = () => go(b.dataset.r)); $('#more-btn').onclick = openMore;
}
function go(r) {
  S.route = r; const nv = r === 'asset' ? 'assets' : r; $$('.nb[data-r]').forEach(b => b.classList.toggle('on', b.dataset.r === nv));
  const R = ROUTES.find(x => x[0] === r); $('#title').textContent = R[1]; $('#subtitle').textContent = R[2]; $('#main').dataset.r = r;
  closeModal(); render(); window.scrollTo({ top: 0 });
}
function render() {
  const v = $('#view'); const fn = { dashboard: vDash, assets: vAssets, asset: vAsset, send: vSend, receive: vReceive, nfts: vNfts, collections: vCollections, pools: vPools, airdrop: vAirdrop, portfolio: vPortfolio, bot: vBot, wallet: vWallet, rewards: vRewards, mintnft: vMintNft, create: vCreate, mytokens: vMyTokens, admin: vAdmin, about: vAbout, whitepaper: vWhitepaper, activity: vActivity, backup: vBackup, settings: vSettings }[S.route];
  renderBanner(); try { fn(v); } catch (e) { v.innerHTML = `<div class="note bad">Something went wrong drawing this page: ${esc(e.message)}</div>`; console.error(e); }
}
function renderBanner() {
  const b = $('#banner'); let h = '';
  if (netMode === 'none') {
    h = `<div class="note bad"><b>No live mainnet connection.</b> This page view can’t reach the XRP Ledger. Install it as a Mac app to connect (it uses the app’s own network access). Creating, importing and seed QR codes work offline.<div class="row" style="margin-top:10px" id="inst"></div></div>`;
  } else if (netMode === 'curl') { h = ''; }
  if (S.permNeeded) h = `<div class="note"><b>One step to go live:</b> allow this app to reach the XRP Ledger.<div class="row" style="margin-top:10px"><button class="btn sm" id="perm">Enable mainnet connection</button></div></div>`;
  else if (S.netChecked && S.addr && !S.funded && netMode !== 'none') h += `<div class="note ok">This address isn’t activated yet. Send at least ${S.reserve.base} XRP to <span class="mono">${S.addr}</span> to activate it on mainnet.</div>`;
  b.innerHTML = h;
  if ($('#perm')) $('#perm').onclick = () => enableNet(false);
  if ($('#inst')) installButton($('#inst'));
}
async function installButton(host) {
  const d = await window.claude?.use?.('desktop').catch(() => null);
  const st = await d?.install?.state?.().catch(() => 'unavailable');
  if (st === 'available' || st === 'installed') {
    const bt = document.createElement('button'); bt.className = 'btn sm'; bt.textContent = st === 'installed' ? 'Open Mac app' : 'Install as Mac app';
    bt.onclick = () => d.install[st === 'installed' ? 'open' : 'request']().then(r => r === 'cancelled' || toast(String(r))).catch(e => toast(e.message, 'bad')); host.append(bt);
  } else host.innerHTML = '<span class="dim" style="font-size:13px">Open this artifact in the Claude desktop app, then choose “Install as app”.</span>';
}

/* ---------- data sync ---------- */
async function loadLines() {
  let out = [], marker;
  for (let i = 0; i < 4; i++) { const r = await rpc('account_lines', { account: S.addr, limit: 400, marker }); out = out.concat(r.lines); marker = r.marker; if (!marker) break; }
  return out;
}
async function ammInfo(a, b) {
  try { return (await rpc('amm_info', { asset: assetObj(a), asset2: assetObj(b) })).amm; }
  catch (e) { if (/actNotFound|ammNotFound|not found/i.test((e.code || '') + e.message)) return null; throw e; }
}
function parsePool(amm, a, b) {
  const r = {}; for (const x of [amm.amount, amm.amount2]) { const p = parseAmt(x); r[p.cur] = p.value; }
  return { acct: amm.account, fee: (amm.trading_fee || 0) / 100000, lp: amm.lp_token, r };
}
const lpBal = p => p ? S.lines.filter(l => l.account === p.acct).reduce((s, l) => s + Number(l.balance), 0) : 0;
async function loadPools() {
  const pairs = [['GRASS', 'XRP'], ['RESIN', 'XRP'], ['RLUSD', 'XRP'], ['GRASS', 'RESIN'], ['GRASS', 'RLUSD'], ['RESIN', 'RLUSD'], ['SWAMI', 'XRP'], ['BLOOM', 'XRP'], ['808', 'XRP'], ['GRASS', 'SWAMI'], ['GRASS', 'BLOOM'], ['GRASS', '808']];
  await Promise.all(pairs.map(async ([x, y]) => {
    const k = x + '/' + y; if (!needIssuer(x) || !needIssuer(y)) return S.pools[k] = undefined;
    for (let t = 0; t < 3; t++) { try { const amm = await ammInfo(A(x), A(y)); S.pools[k] = amm ? parsePool(amm, A(x), A(y)) : null; S.poolErr = null; break; } catch (e) { S.poolErr = (e && (e.message || e.code)) || 'request failed'; if (t < 2) await new Promise(r => setTimeout(r, 900 * (t + 1))); } }
  }));
}
/* price every other token in the wallet in XRP: AMM pool first, order book as a fallback */
async function loadThirdPx() {
  S.tpx = S.tpx || {};
  const ls = S.lines.filter(l => { const n = curName(l.currency); return n !== 'LP' && !TOK.includes(n) && Number(l.balance) > 0; }).slice(0, 40);
  let i = 0;
  const work = async () => { while (i < ls.length) { const l = ls[i++], key = l.account + '.' + l.currency, tok = { currency: l.currency, issuer: l.account };
    try {
      let px = null;
      try { const r = await rpc('amm_info', { asset: { currency: 'XRP' }, asset2: tok }); const am = r.amm; if (am) { const x = parseAmt(am.amount), y = parseAmt(am.amount2); const xr = x.cur === 'XRP' ? x : y, tk = x.cur === 'XRP' ? y : x; if (Number(tk.value) > 0) px = Number(xr.value) / Number(tk.value); } } catch (e) { if (!/actNotFound|ammNotFound|not found/i.test((e.code || '') + e.message)) throw e; }
      if (px == null) { const r = await rpc('book_offers', { taker_gets: tok, taker_pays: { currency: 'XRP' }, limit: 3 }); const o = (r.offers || [])[0]; if (o) { const g = typeof o.TakerGets === 'object' ? Number(o.TakerGets.value) : Number(o.TakerGets) / 1e6, p = typeof o.TakerPays === 'object' ? Number(o.TakerPays.value) : Number(o.TakerPays) / 1e6; if (g > 0) px = p / g; } }
      if (px != null && isFinite(px)) S.tpx[key] = px;
    } catch { } } };
  await Promise.all([work(), work(), work(), work()]);
}
async function loadXrpUsd() {
  /* the ledger itself is the first source: RLUSD is a USD stablecoin, so the XRP/RLUSD pool (then its order book) is the dollar price of XRP */
  const RL = { currency: '524C555344000000000000000000000000000000', issuer: 'rMxCKbEDwqr76QuheSUMdEGf4B9xJ8m5De' };
  try { const amm = await ammInfo({ cur: 'XRP' }, { cur: 'RLUSD', hex: RL.currency, issuer: RL.issuer }); if (amm) { const p = parsePool(amm); const px = p.r.RLUSD / p.r.XRP; if (px > 0 && isFinite(px) && p.r.XRP > 500) { S.xrpUsd = px; S.usdSrc = 'XRPL XRP/RLUSD pool'; return; } } } catch { }
  try { const r = await rpc('book_offers', { taker_gets: RL, taker_pays: { currency: 'XRP' }, limit: 2 }); const o = (r.offers || [])[0]; if (o) { const g = Number(o.TakerGets.value), pd = Number(o.TakerPays) / 1e6; if (g > 0 && pd > 0) { S.xrpUsd = g / pd; S.usdSrc = 'XRPL order book'; return; } } } catch { }
  try { const j = await getJSON('https://api.coingecko.com/api/v3/simple/price?ids=ripple&vs_currencies=usd'); if (j.ripple?.usd) { S.xrpUsd = j.ripple.usd; S.usdSrc = 'CoinGecko'; return; } } catch { }
  try { const j = await getJSON('https://www.bitstamp.net/api/v2/ticker/xrpusd/'); if (Number(j.last) > 0) { S.xrpUsd = Number(j.last); S.usdSrc = 'Bitstamp'; return; } } catch { }
}
function autoIssuers() {
  for (const n of ['GRASS', 'RESIN']) {
    if (cfg.issuers[n]) continue;
    const c = S.lines.filter(l => curName(l.currency) === n).sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance))[0];
    if (c) { cfg.issuers[n] = c.account; saveCfg(); toast(`Found ${n} issuer from your trust lines`, 'ok'); }
  }
}
async function loadAll() {
  if (S.syncing || !S.addr) return; S.syncing = true; $('#netlbl').textContent = 'Syncing…';
  try {
    if (!netMode || netMode === 'none') {
      if (desk) { const st = await desk.permissions.state('full-access').catch(() => 'unavailable'); S.permNeeded = st === 'prompt'; if (S.permNeeded && !S.autoAsked) { S.autoAsked = true; setTimeout(() => enableNet(true), 600); } }
      await detectNet(true);
    }
    S.netChecked = true;
    if (netMode === 'none') { $('#netdot').className = 'dot off'; $('#netlbl').textContent = 'Offline'; renderBanner(); render(); return; }
    const [ai, lines, tx, si] = await Promise.allSettled([rpc('account_info', { account: S.addr, ledger_index: 'current' }), loadLines(), rpc('account_tx', { account: S.addr, limit: 200 }), rpc('server_info')]);
    if (ai.status === 'fulfilled') { S.funded = true; S.xrp = Number(ai.value.account_data.Balance) / 1e6; S.owner = ai.value.account_data.OwnerCount || 0; }
    else if (ai.reason?.code === 'actNotFound') { S.funded = false; S.xrp = 0; S.owner = 0; }
    if (lines.status === 'fulfilled') S.lines = lines.value; else if (!S.funded) S.lines = [];
    if (tx.status === 'fulfilled') S.tx = tx.value.transactions; else if (!S.funded) S.tx = [];
    const vl = si.status === 'fulfilled' && si.value.info.validated_ledger; if (vl) { S.reserve = { base: vl.reserve_base_xrp, inc: vl.reserve_inc_xrp }; S.seq = vl.seq; }
    autoIssuers(); await Promise.all([loadPools(), loadXrpUsd(), loadThirdPx()]);
    S.lastSync = Date.now(); $('#netdot').className = 'dot on'; $('#netlbl').textContent = 'Mainnet · ' + (netMode === 'curl' ? 'app link' : 'live');
  } catch (e) { $('#netdot').className = 'dot off'; $('#netlbl').textContent = 'Sync error'; toast(e.message, 'bad'); }
  finally { S.syncing = false; renderBanner(); if (!$('#modal').hidden && !['dashboard', 'activity'].includes(S.route)) { } else if (!document.activeElement || !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) render(); }
}

/* ---------- activity parsing ---------- */
function parseTx(x) {
  const t = x.tx || x.tx_json || {}, m = x.meta || {}, me = S.addr;
  const hash = t.hash || x.hash, date = (t.date != null ? t.date : x.date) + RIPPLE_EPOCH, res = m.TransactionResult;
  let dir = 'other', label = t.TransactionType, amt = null;
  if (t.TransactionType === 'Payment') {
    const d = m.delivered_amount ?? m.DeliveredAmount ?? t.Amount; amt = d && d !== 'unavailable' ? parseAmt(d) : null;
    if (t.Account === me && t.Destination === me) { dir = 'swap'; label = 'Swap'; } else if (t.Account === me) { dir = 'out'; label = 'Sent'; } else { dir = 'in'; label = 'Received'; }
  } else if (t.TransactionType === 'OfferCreate') { dir = 'swap'; label = 'Trade'; }
  else if (/^AMM/.test(t.TransactionType)) { dir = 'pool'; label = t.TransactionType.replace('AMM', 'Pool '); }
  else if (t.TransactionType === 'TrustSet') { label = 'Trust line'; }
  else if (/^NFToken/.test(t.TransactionType)) { dir = 'nft'; label = t.TransactionType.replace('NFToken', 'NFT '); }
  const peer = t.Account === me ? t.Destination : t.Account;
  return { hash, date, type: t.TransactionType, dir, label, amt, peer, ok: res === 'tesSUCCESS', res };
}
const ago = ts => { const s = Date.now() / 1000 - ts; return s < 90 ? 'just now' : s < 3600 ? Math.round(s / 60) + 'm ago' : s < 86400 ? Math.round(s / 3600) + 'h ago' : new Date(ts * 1000).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); };
const amtTxt = a => a ? `${fmt(a.value, 6)} ${esc(a.cur)}` : '—';

/* ---------- dashboard ---------- */
function portfolio() {
  const rows = []; const add = (name, amount, px, extra = {}) => rows.push(Object.assign({ name, amount, px, val: px != null ? amount * px : null }, extra));
  add('XRP', S.xrp, 1);
  for (const n of ['RLUSD', ...TOK.filter(t => t !== 'RLUSD')]) add(n, bal(A(n)), pxXRP(n));
  for (const l of S.lines) { const n = curName(l.currency); if (n === 'LP' || TOK.includes(n)) continue; if (Number(l.balance) > 0) add(n, Number(l.balance), n === 'RLUSD' ? pxXRP('RLUSD') : (S.tpx && S.tpx[l.account + '.' + l.currency]) || null, { other: true, issuer: l.account }); }
  const lps = [];
  for (const [k, p] of Object.entries(S.pools)) {
    if (!p) continue; const mine = lpBal(p); if (mine <= 0) continue; const sh = mine / Number(p.lp.value);
    const [x, y] = k.split('/'); const vx = p.r[x] * sh, vy = p.r[y] * sh; const px = pxXRP(x), py = pxXRP(y);
    lps.push({ key: k, name: 'LP ' + k, share: sh, amounts: { [x]: vx, [y]: vy }, val: px != null && py != null ? vx * px + vy * py : (x === 'XRP' ? 2 * vx : y === 'XRP' ? 2 * vy : null) });
  }
  const total = rows.concat(lps).reduce((s, r) => s + (r.val || 0), 0);
  return { rows, lps, total };
}
function parseAll() { return S.tx.map(parseTx).filter(t => t.hash && !isNaN(t.date)).sort((a, b) => b.date - a.date); }
function activityRows(list) {
  if (!list.length) return '<p class="dim" style="margin:0">No activity yet.</p>';
  const bg = d => d === 'in' ? 'var(--grass)' : d === 'out' ? 'var(--resin)' : d === 'swap' || d === 'pool' ? 'linear-gradient(135deg,#19e6c1,#7fb1ff)' : 'linear-gradient(135deg,#4d6b5d,#8fab9d)';
  return `<div class="list">${list.map(t => `<div class="it txr" data-tx="${t.hash}"><div class="ticon" style="width:42px;height:42px;border-radius:50%;background:${bg(t.dir)};color:#04140b;font-weight:800;font-size:18px">${t.dir === 'in' ? '↓' : t.dir === 'out' ? '↑' : t.dir === 'nft' ? '▣' : '⇄'}</div><div class="sp"><b>${esc(t.label)}</b> ${t.ok ? '' : `<span class="chip r">${esc(t.res || 'failed')}</span>`}<div class="dim" style="font-size:12px">${t.peer && t.dir !== 'swap' ? short(t.peer, 5) + ' · ' : ''}${ago(t.date)}</div></div><div style="text-align:right"><b class="mono ${t.dir === 'in' ? 'up' : ''}">${t.amt ? (t.dir === 'in' ? '+' : t.dir === 'out' ? '−' : '') + amtTxt(t.amt) : ''}</b></div></div>`).join('')}</div>`;
}
function vActivity(v) {
  const l = parseAll(); const page = S.actPage || 0, per = 15, max = Math.ceil(l.length / per) || 1;
  v.innerHTML = `<div class="glass card"><h3>${l.length} transactions loaded</h3>${activityRows(l.slice(page * per, page * per + per))}<div class="row" style="margin-top:14px;justify-content:center"><button class="btn ghost sm" id="pp" ${page <= 0 ? 'disabled' : ''}>‹ Prev</button><span class="dim">Page ${page + 1} / ${max}</span><button class="btn ghost sm" id="pn" ${page >= max - 1 ? 'disabled' : ''}>Next ›</button></div></div>`;
  $('#pp').onclick = () => { S.actPage = page - 1; vActivity(v); }; $('#pn').onclick = () => { S.actPage = page + 1; vActivity(v); };
}

/* ---------- send ---------- */
function sendAssets() {
  const l = [{ name: 'XRP', a: A('XRP') }];
  for (const n of TOK) if (needIssuer(n)) l.push({ name: n, a: A(n) });
  for (const x of S.lines) { const n = curName(x.currency); if (n === 'LP' || TOK.includes(n)) continue; if (Number(x.balance) > 0) l.push({ name: n, a: { cur: n, hex: x.currency, issuer: x.account }, other: true }); }
  return l;
}
function vSend(v) {
  const as = sendAssets();
  v.innerHTML = `<div class="grid g12"><div class="glass card"><h3>New payment</h3>
  <div class="f"><label>Asset</label><select id="s-as">${as.map((x, i) => `<option value="${i}" ${S.sendPre === x.name ? 'selected' : ''}>${esc(x.name)}${x.other ? ' (' + short(x.a.issuer, 4) + ')' : ''} — ${fmt(bal(x.a), 4)}</option>`).join('')}</select></div>
  <div class="f"><label>Recipient address</label><input id="s-to" class="mono" placeholder="r…" spellcheck="false" autocomplete="off"></div><div id="s-ct"></div>
  <div class="row"><div class="f sp"><label>Amount</label><input id="s-amt" inputmode="decimal" placeholder="0.00"></div><div class="f sp"><label>Destination tag (optional)</label><input id="s-tag" inputmode="numeric" placeholder="e.g. 12345"></div></div>
  <div class="row" style="margin:-4px 0 14px"><button class="btn ghost sm" id="s-max">Use max</button><span class="dim" id="s-hint" style="font-size:12px"></span></div>
  <div class="f"><label>Memo (optional, public on-chain)</label><input id="s-memo" maxlength="200"></div><div id="s-err"></div>
  <button class="btn wide" id="s-go" ${S.funded ? '' : 'disabled'}>Review payment</button></div>
  <div class="glass card"><h3>Before you send</h3><div class="list"><div class="it">①<div>Check the address twice. Mainnet payments are final.</div></div><div class="it">②<div>Tokens can only go to wallets with a trust line for them. The review step checks this.</div></div><div class="it">③<div>Exchanges often need a destination tag.</div></div><div class="it">④<div>Spendable XRP is your balance minus the reserve (${S.reserve.base} + ${S.reserve.inc} per owned object).</div></div></div></div></div>`;
  const sel = () => as[+$('#s-as').value]; const hint = () => $('#s-hint').textContent = 'Available ' + fmt(sel().a.cur === 'XRP' ? Math.max(0, spendable() - 0.0002) : bal(sel().a), 6) + ' ' + sel().name;
  $('#s-as').onchange = hint; hint(); contactsUI($('#s-to'), $('#s-ct'));
  $('#s-max').onclick = () => $('#s-amt').value = numStr(sel().a.cur === 'XRP' ? Math.max(0, spendable() - 0.0002) : bal(sel().a));
  $('#s-go').onclick = async () => {
    const er = $('#s-err'); er.innerHTML = ''; const bad = m => er.innerHTML = `<div class="note bad">${esc(m)}</div>`;
    let to = $('#s-to').value.trim(); const amt = Number($('#s-amt').value), tag = $('#s-tag').value.trim(), as1 = sel();
    try { if (xrpl.isValidXAddress(to)) { const d = xrpl.xAddressToClassicAddress(to); to = d.classicAddress; } } catch { }
    if (!xrpl.isValidClassicAddress(to)) return bad('That is not a valid XRPL address.');
    if (to === S.addr) return bad('That is your own address.');
    if (!(amt > 0)) return bad('Enter an amount greater than zero.');
    if (tag && !/^\d{1,10}$/.test(tag)) return bad('Destination tag must be a number.');
    if (as1.a.cur === 'XRP' ? amt > spendable() : amt > bal(as1.a)) return bad('That is more than you have available.');
    $('#s-go').disabled = true; $('#s-go').textContent = 'Checking recipient…';
    try {
      let warn = '';
      if (as1.a.cur !== 'XRP') {
        const r = await rpc('account_lines', { account: to, peer: as1.a.issuer }).catch(e => ({ err: e }));
        if (r.err?.code === 'actNotFound') throw new Error('Recipient account is not activated on mainnet.');
        if (!r.err && !r.lines.some(l => l.currency === as1.a.hex)) throw new Error(`Recipient has no ${as1.name} trust line, so the payment would fail.`);
      } else { const r = await rpc('account_info', { account: to, ledger_index: 'current' }).catch(e => ({ err: e })); if (r.err?.code === 'actNotFound' && amt < S.reserve.base) throw new Error(`Recipient is not activated: the first payment must be at least ${S.reserve.base} XRP.`); }
      const tx = { TransactionType: 'Payment', Account: S.addr, Destination: to, Amount: amountObj(as1.a, amt) };
      if (tag) tx.DestinationTag = Number(tag);
      const memo = $('#s-memo').value.trim(); if (memo) tx.Memos = [{ Memo: { MemoData: Array.from(te.encode(memo)).map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase(), MemoType: '746578742F706C61696E' } }];
      const ok = await runTx('Confirm payment', [['From', `<span class="mono">${short(S.addr, 8)}</span>`], ['To', `<span class="mono">${to}</span>`], ['Amount', `<b>${fmt(amt, 6)} ${esc(as1.name)}</b>`], ...(tag ? [['Tag', tag]] : []), ['Network fee', '≈ 0.00001 XRP']], tx, { warn });
      if (ok) { $('#s-amt').value = ''; $('#s-memo').value = ''; }
    } catch (e) { bad(e.message); }
    $('#s-go').disabled = false; $('#s-go').textContent = 'Review payment';
  };
}

/* ---------- receive ---------- */
const RLUSD_ISS = 'rMxCKbEDwqr76QuheSUMdEGf4B9xJ8m5De'; cfg.issuers.RLUSD = cfg.issuers.RLUSD || RLUSD_ISS; const MAIN_ISS = 'rwcxBs3Y9k7f8vrHYQ87epZL3Ye3u2k4Dd'; cfg.issuers.GRASS = cfg.issuers.GRASS || MAIN_ISS; cfg.issuers.RESIN = cfg.issuers.RESIN || MAIN_ISS; for (const k of XT) cfg.issuers[k] = cfg.issuers[k] || XT_ISS[k];
function tlRows() {
  const act = S.lines.filter(l => curName(l.currency) !== 'LP');
  const have = new Set(act.map(l => curName(l.currency) + '|' + l.account));
  const presets = TOK.map(n => ({ n, iss: n === 'RLUSD' ? RLUSD_ISS : cfg.issuers[n] })).filter(p => !p.iss || !have.has(p.n + '|' + p.iss));
  const cur = act.map((l, i) => { const n = curName(l.currency), bl = Number(l.balance); return `<div class="it">${tokIcon(n)}<div class="sp"><b>${esc(n)}</b><div class="dim mono" style="font-size:11px">${short(l.account, 8)} · balance ${fmt(bl, 4)} · limit ${fmt(Number(l.limit), 0)}</div></div><button class="btn ghost sm" data-rm="${i}" ${bl !== 0 ? 'disabled title="Balance must be 0 to remove"' : ''}>Remove</button></div>`; }).join('');
  const add = presets.map(p => `<div class="it">${tokIcon(p.n)}<div class="sp"><b>${p.n}</b><div class="dim" style="font-size:12px">${p.iss ? 'No trust line yet' : 'Issuer not set yet'}</div></div>${p.iss ? `<button class="btn sm" data-tl="${p.n}" data-iss="${p.iss}">Add trust line</button>` : '<button class="btn ghost sm" data-go="settings">Set issuer</button>'}</div>`).join('');
  return { act, html: (cur ? `<div class="list">${cur}</div>` : '<p class="dim">No trust lines yet.</p>') + (add ? `<h4 style="margin:18px 0 8px">Add</h4><div class="list">${add}</div>` : '') + `<h4 style="margin:18px 0 8px">Custom token</h4><div class="f"><label>Currency code</label><input id="tl-c" placeholder="e.g. USD or RLUSD" autocapitalize="off" spellcheck="false"></div><div class="f"><label>Issuer address</label><input id="tl-i" class="mono" placeholder="r…" spellcheck="false"></div><div id="tl-err"></div><button class="btn wide" id="tl-add">Add custom trust line</button>` };
}
function rcvActivity(v) {
  const g = v.querySelector('.grid'); if (!g) return; const c = document.createElement('div'); c.className = 'glass card'; c.style.cssText = 'grid-column:1/-1'; c.innerHTML = '<h3>Incoming activity</h3><div id="rc-act" class="dim"><span class="spin"></span> reading the ledger…</div>'; g.append(c);
  const draw = () => {
    const box = document.getElementById('rc-act'); if (!box) return;
    const rows = (S.tx || []).map(t => { const x = t.tx || t; const m = t.meta || {}; if (x.TransactionType !== 'Payment' || x.Destination !== S.addr) return null; const d = typeof m.delivered_amount === 'object' || typeof m.delivered_amount === 'string' ? m.delivered_amount : x.Amount; const isX = typeof d === 'string'; return { from: x.Account, name: isX ? 'XRP' : curName(d.currency), amt: isX ? Number(d) / 1e6 : Number(d.value), ts: (x.date || 0) + 946684800, h: x.hash || t.hash }; }).filter(Boolean);
    box.className = ''; box.innerHTML = rows.length ? rows.slice(0, 25).map(r => `<div class="kv"><span><b style="color:var(--grass)">+${fmt(r.amt, 6)} ${esc(r.name)}</b> <span class="dim mono" style="font-size:12px">from ${short(r.from, 5)}</span></span><span class="dim" style="font-size:12px">${r.ts > 946684800 ? new Date(r.ts * 1000).toLocaleString() : ''} <a href="https://xrpscan.com/tx/${r.h}" target="_blank" rel="noopener">↗</a></span></div>`).join('') : '<div class="dim">Nothing received yet. Payments to this address show up here after each refresh.</div>';
  };
  draw();
  rpc('account_tx', { account: S.addr, limit: 60, forward: false }).then(r => { S.tx = r.transactions || S.tx; draw(); }).catch(draw);
}
function vReceive(v) {
  const T = tlRows();
  v.innerHTML = `<div class="grid g2"><div class="glass card" style="text-align:center"><h3>Your address</h3><div class="qrbox">${qrSVG(S.addr, 240)}</div>
  <div class="mono addr" style="margin:16px 0;font-size:14px">${S.addr}</div><div class="row" style="justify-content:center"><button class="btn" id="r-copy">Copy address</button></div>
  <p class="dim" style="font-size:12px">Only send XRP and XRPL tokens to this address on mainnet.</p></div>
  <div class="glass card"><h3>Trust lines</h3><p class="mute" style="margin-top:0">To receive a token on XRPL, add a trust line to its issuer first. Each one reserves ${S.reserve.inc} XRP. A line can be removed once its balance is 0.</p>${T.html}</div></div>`;
  $('#r-copy').onclick = () => copy(S.addr, 'Address copied');
  rcvActivity(v);
  $$('[data-go]', v).forEach(b => b.onclick = () => go(b.dataset.go));
  const addTL = (n, cur, iss) => runTx(`Add ${n} trust line`, [['Token', esc(n)], ['Issuer', `<span class="mono" style="font-size:12px">${iss}</span>`], ['Limit', '1,000,000,000'], ['Reserve', `${S.reserve.inc} XRP held while it exists`]], { TransactionType: 'TrustSet', Account: S.addr, LimitAmount: { currency: cur, issuer: iss, value: '1000000000' }, Flags: 0x00020000 });
  $$('[data-tl]', v).forEach(b => b.onclick = () => addTL(b.dataset.tl, curHex(b.dataset.tl), b.dataset.iss));
  $$('[data-rm]', v).forEach(b => b.onclick = () => { const l = T.act[+b.dataset.rm], n = curName(l.currency); runTx(`Remove ${n} trust line`, [['Token', esc(n)], ['Issuer', `<span class="mono" style="font-size:12px">${l.account}</span>`], ['Result', `Frees the ${S.reserve.inc} XRP reserve`]], { TransactionType: 'TrustSet', Account: S.addr, LimitAmount: { currency: l.currency, issuer: l.account, value: '0' }, Flags: 0x00020000 }); });
  const ta = $('#tl-add'); if (ta) ta.onclick = () => { const c = $('#tl-c').value.trim(), i = $('#tl-i').value.trim(); if (!/^[A-Za-z0-9]{1,20}$/.test(c) || c.length > 20) return $('#tl-err').innerHTML = '<div class="note bad">Enter a currency code (letters and numbers).</div>'; if (!/^r[1-9A-HJ-NP-Za-km-z]{24,34}$/.test(i)) return $('#tl-err').innerHTML = '<div class="note bad">Enter a valid issuer address starting with r.</div>'; addTL(c, curHex(c), i); };
}

/* ---------- backup ---------- */
function vBackup(v) {
  v.innerHTML = `<div class="grid g2"><div class="glass card"><h3>Seed &amp; seed QR</h3><div class="note">Anyone who sees your seed or its QR can take everything. Show it only in private, never to anyone who asks.</div>
  <div id="bk-lock"><div class="f" hidden><input id="bk-p" value="x"></div><button class="btn wide" id="bk-go">Reveal seed</button><div id="bk-err"></div></div><div id="bk-open" hidden></div></div>
  <div class="glass card"><h3>Wallet details</h3>${kv('Address', `<span class="mono" style="font-size:12px">${S.addr}</span>`)}${kv('Public key', `<span class="mono" style="font-size:11px">${S.wallet.publicKey}</span>`)}${kv('Key type', S.wallet.publicKey.startsWith('ED') ? 'ed25519' : 'secp256k1')}${kv('Network', 'XRPL Mainnet')}
  <div class="row" style="margin-top:16px"><button class="btn ghost sm" id="bk-new">Import / create another wallet</button></div></div></div>`;
  $('#bk-new').onclick = () => { if (confirmTwice($('#bk-new'), 'Leaves this wallet. Click again')) { skipAuto = true; lock(); } };
  $('#bk-go').onclick = async () => {
    try { const seed = await openSeed(readVault(), devKey()); $('#bk-lock').hidden = true; cfg.backedUp = 1; saveCfg(); const o = $('#bk-open'); o.hidden = false;
      o.innerHTML = `<div class="seedbox">${esc(seed)}</div><div class="qrbox" style="margin:16px auto">${qrSVG(seed, 220)}</div><div class="row"><button class="btn ghost sm sp" id="bk-copy">Copy seed</button><button class="btn ghost sm sp" id="bk-hide">Hide</button></div>`;
      $('#bk-copy').onclick = () => copy(seed, 'Seed copied'); $('#bk-hide').onclick = () => vBackup(v);
      setTimeout(() => { if (S.route === 'backup') vBackup(v); }, 60000);
    } catch { $('#bk-err').innerHTML = '<div class="note bad" style="margin-top:12px">Could not open the seed.</div>'; }
  };
}

/* ---------- settings ---------- */
function vSettings(v) {
  v.innerHTML = `<div class="grid g2"><div class="glass card"><h3>Token issuers</h3><p class="mute" style="margin-top:0">GRASS and RESIN are found automatically from your trust lines. If you hold none yet, paste each token’s issuer address.</p>
  ${['GRASS', 'RESIN'].map(n => `<div class="f"><label>${n} issuer</label><input data-iss="${n}" class="mono" value="${esc(cfg.issuers[n])}" placeholder="r… (issuer address)" spellcheck="false"></div>`).join('')}<div id="st-err"></div><button class="btn wide" id="st-save">Save issuers</button></div>
  <div class="glass card"><h3>Security</h3><div class="f"><label>Auto-lock after (minutes idle)</label><select id="st-idle">${[5, 15, 30, 60].map(m => `<option ${cfg.idle === m ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
  ${kv('Connection', netMode === 'fetch' ? 'Direct (xrplcluster.com)' : netMode === 'curl' ? 'Through the Mac app' : 'Offline')}${kv('Price source', esc(S.usdSrc || 'none'))}${kv('Last sync', S.lastSync ? new Date(S.lastSync).toLocaleTimeString() : '—')}
  <div class="row" style="margin-top:16px"><button class="btn ghost sm" id="st-lock">Lock now</button><button class="btn danger sm" id="st-rm">Remove wallet from this device</button></div><p class="dim" style="font-size:12px">Removing deletes the encrypted seed stored here. Make sure your seed is backed up.</p></div></div><div style="margin-top:16px">${contactsCard()}</div>`;
  $$('[data-ctd]', v).forEach(b => b.onclick = () => { contacts().splice(+b.dataset.ctd, 1); saveCfg(); vSettings(v); });
  $('#st-save').onclick = () => {
    const er = $('#st-err'); er.innerHTML = '';
    for (const i of $$('[data-iss]', v)) { const a = i.value.trim(); if (a && !xrpl.isValidClassicAddress(a)) return er.innerHTML = `<div class="note bad">${i.dataset.iss} issuer is not a valid address.</div>`; cfg.issuers[i.dataset.iss] = a; }
    saveCfg(); toast('Saved', 'ok'); loadAll();
  };
  $('#st-idle').onchange = e => { cfg.idle = +e.target.value; saveCfg(); };
  $('#st-lock').onclick = lock; $('#st-rm').onclick = () => { if (confirmTwice($('#st-rm'), 'Click again to delete from this device')) { store.del('gr_vault'); lock(); } };
}

/* ---------- boot ---------- */
async function boot() {
  if (typeof xrpl === 'undefined' || typeof qrcode === 'undefined') { $('#gate').innerHTML = '<div class="gbox glass"><h2>Could not load wallet libraries</h2><div class="sub">Check your connection and reload.</div></div>'; return; }
  $('#logo').innerHTML = logoSVG(40); $('#logo2').innerHTML = logoSVG(30); ensureDefs(); $('#refresh').onclick = () => { S.last = Date.now(); loadAll(); toast('Refreshing…'); }; 
  $('#lockbtn').onclick = lock; $('#modal').onclick = e => { if (e.target.id === 'modal' && /m-ok/.test($('#modal').innerHTML)) closeModal(); };
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => S.last = Date.now(), true);
  showGate();
  try {
    desk = await window.claude?.use?.('desktop');
    if (desk?.app) { desk.app.dock.setIcon(dockIcon()).catch(() => { }); }
    if (!desk?.childProcess) desk = null;
  } catch { desk = null; }
}
boot();

/* ---------- Settings: desktop apps card ---------- */
(() => {
  const REL = 'https://github.com/thecreator715/GRASSANDRESINWALLET/releases/tag/latest';
  const web = 'https://thecreator715.github.io/GRASSANDRESINWALLET/';
  const old = vSettings;
  vSettings = function (v) {
    old(v);
    const c = document.createElement('div'); c.className = 'glass card'; c.style.marginTop = '18px';
    c.innerHTML = `<h3>Desktop apps</h3><p class="mute" style="margin-top:0">Standalone builds with every library and font inside, so they open offline and still connect to the XRP Ledger when you are online.</p>
    <div class="row" style="gap:10px;flex-wrap:wrap"><span id="st-inst"></span>
    <a class="btn sm" href="${REL}" target="_blank" rel="noopener">⬇ Mac app (.zip, Apple Silicon + Intel)</a>
    <a class="btn sm" href="${REL}" target="_blank" rel="noopener">⬇ Windows app (.zip with .exe)</a>
    <a class="btn ghost sm" href="${web}" target="_blank" rel="noopener">Open web version</a></div>
    <p class="dim" style="font-size:12px;margin-bottom:0">Mac: unzip, right-click the app and choose Open the first time. Windows: unzip and run the .exe. The zips are built automatically on GitHub whenever the wallet changes.</p>`;
    v.append(c); installButton($('#st-inst', c));
  };
})();

(() => { const o = loadAll; loadAll = async function () { try { await rwBoot(); } catch { } return o.apply(this, arguments); }; })();

// topbar buttons: one delegated handler (pointerup + click guard) so iOS taps never get lost
(function () {
  let lastT = 0;
  function act(id) {
    if (id === 'tb-port') { try { go('portfolio'); } catch (e) {} }
    else if (id === 'tb-addr') { if (S.addr) copy(S.addr, 'Address copied'); }
    else if (id === 'tb-ref') { S.last = Date.now(); loadAll(); toast('Refreshing…'); }
    else if (id === 'tb-lock') { lock(); }
  }
  function h(e) {
    const b = e.target.closest && e.target.closest('.topbar .ib'); if (!b) return;
    const now = Date.now(); if (now - lastT < 350) return; lastT = now;
    e.preventDefault(); act(b.id);
  }
  document.addEventListener('pointerup', h, true);
  document.addEventListener('click', h, true);
})();
