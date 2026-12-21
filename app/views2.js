'use strict';
/* GRASS & RESIN wallet - My NFTs, Pools (AMM), Airdropper */

/* =================== MY NFTs =================== */
const N = { list: null, loading: false, tab: 'mine', offers: null };
async function loadNftList() {
  N.loading = true;
  try {
    let out = [], marker;
    for (let i = 0; i < 3; i++) { const r = await rpc('account_nfts', { account: S.addr, limit: 400, marker }); out = out.concat(r.account_nfts); marker = r.marker; if (!marker) break; }
    N.list = out;
  } catch (e) { if (e.code === 'actNotFound') N.list = []; else { toast(e.message, 'bad'); N.list = N.list || []; } }
  N.loading = false;
  if (S.route === 'nfts') vNfts($('#view'));
  const paint = n => { if (S.route === 'nfts' && N.tab === 'mine') paintNft(n.NFTokenID); };
  await loadNftQueue(N.list.filter(n => !nftCache[n.NFTokenID] || nftCache[n.NFTokenID].state === 'idle'), paint);
  /* one automatic retry for anything that failed (a slow gateway often answers the second time) */
  const bad = N.list.filter(n => nftCache[n.NFTokenID] && nftCache[n.NFTokenID].state === 'fail'); bad.forEach(n => { nftCache[n.NFTokenID].state = 'idle'; });
  if (bad.length) await loadNftQueue(bad, paint);
}
const nftName = n => { const c = nftCache[n.NFTokenID]; return c?.meta?.name || `NFT #${n.nft_serial}`; };
function nftImgHTML(n) {
  const c = nftCache[n.NFTokenID];
  if (c?.img) return `<img src="${c.img}" alt="" loading="lazy">`;
  if (!c || c.state === 'idle' || c.state === 'loading') return netMode === 'none' ? '<small>Install as Mac app to load images</small>' : '<span class="spin"></span>';
  return `<small>${c.kind === 'video' ? '▶ Video NFT' : esc(c.err || 'No image')}</small>`;
}
function paintNft(id) {
  const n = (N.list || []).find(x => x.NFTokenID === id); const el = document.querySelector(`[data-nid="${id}"]`); if (!n || !el) return;
  $('.nimg', el).innerHTML = nftImgHTML(n); $('b', el).textContent = nftName(n);
}
function vNfts(v) {
  if (N.list === null && !N.loading) { if (netMode !== 'none') loadNftList(); else N.list = []; }
  const tabs = [['mine', 'My NFTs'], ['receive', 'Receive'], ['offers', 'My offers']];
  v.innerHTML = `<div class="tabs">${tabs.map(([k, l]) => `<button data-t="${k}" class="${N.tab === k ? 'on' : ''}">${l}</button>`).join('')}</div><div id="nv"></div>`;
  $$('.tabs button', v).forEach(b => b.onclick = () => { N.tab = b.dataset.t; vNfts(v); });
  const nv = $('#nv'); ({ mine: nftMine, receive: nftReceive, offers: nftOffers })[N.tab](nv);
}
function nftMine(nv) {
  if (N.list === null) return nv.innerHTML = '<div class="glass card"><span class="spin"></span> Loading your NFTs…</div>';
  const note = netMode === 'curl' ? '' : `<div class="note">${netMode === 'none' ? 'Connect first: NFTs and images load in the installed Mac app.' : 'Images load from public IPFS gateways. If they stay empty here, use the installed Mac app, which fetches them for free.'}</div>`;
  if (!N.list.length) return nv.innerHTML = `${note}<div class="glass card" style="text-align:center;padding:40px"><div style="font-size:44px">🖼️</div><h3 style="justify-content:center">No NFTs in this wallet yet</h3><p class="mute">NFTs sent to you appear here. Use the Receive tab to accept one.</p></div>`;
  nv.innerHTML = `${note}<div class="row" style="margin-bottom:14px"><span class="chip g">${N.list.length} NFT${N.list.length > 1 ? 's' : ''}</span><button class="btn ghost sm" id="n-rl">↻ Reload</button></div>
  <div class="nfts">${N.list.map(n => `<div class="nftc" data-nid="${n.NFTokenID}"><div class="nimg">${nftImgHTML(n)}</div><div class="nmeta"><b>${esc(nftName(n))}</b><small>${short(n.Issuer, 5)} · #${n.nft_serial}</small></div></div>`).join('')}</div>`;
  $('#n-rl').onclick = () => { for (const n of N.list) delete nftCache[n.NFTokenID]; N.list = null; vNfts($('#view')); };
  $$('.nftc', nv).forEach(el => el.onclick = () => nftDetail(N.list.find(n => n.NFTokenID === el.dataset.nid)));
}
function nftDetail(n) {
  const c = nftCache[n.NFTokenID] || {}, m = c.meta || {}, fl = nftFlags(n.Flags), uri = hexToStr(n.URI);
  const attrs = (m.attributes || m.traits || []).slice(0, 24).map(a => `<span class="chip">${esc(a.trait_type ?? a.key ?? '')}${a.trait_type || a.key ? ': ' : ''}<b>${esc(a.value)}</b></span>`).join(' ');
  openModal(`<div class="nimg" style="border-radius:18px;margin-bottom:14px;max-height:340px">${nftImgHTML(n)}</div><h2>${esc(nftName(n))}</h2>
  ${m.description ? `<p class="mute" style="margin-top:-6px">${esc(String(m.description).slice(0, 600))}</p>` : ''}${attrs ? `<div class="row" style="margin-bottom:12px">${attrs}</div>` : ''}
  ${kv('NFT ID', `<span class="mono" style="font-size:11px">${short(n.NFTokenID, 12)}</span> <a href="#" id="d-cid">copy</a>`)}${kv('Issuer', `<span class="mono" style="font-size:12px">${n.Issuer}</span>`)}${kv('Taxon / serial', `${n.NFTokenTaxon} / ${n.nft_serial}`)}
  ${kv('Flags', fl.length ? fl.map(f => `<span class="chip">${f}</span>`).join(' ') : 'none')}${kv('Royalty on resale', ((n.TransferFee || 0) / 1000) + '%')}${kv('URI', `<span class="mono" style="font-size:11px">${esc(uri.slice(0, 90))}${uri.length > 90 ? '…' : ''}</span>`)}
  <p><a href="https://xrpscan.com/nft/${n.NFTokenID}" target="_blank" rel="noopener">View on XRPScan ↗</a></p>
  <div class="row"><button class="btn ghost sp" id="d-x">Close</button><button class="btn sp" id="d-send">Send NFT</button></div>`);
  $('#d-x').onclick = closeModal; $('#d-cid').onclick = e => { e.preventDefault(); copy(n.NFTokenID, 'NFT ID copied'); }; $('#d-send').onclick = () => nftSend(n);
}
function nftSend(n) {
  const nonTr = !(n.Flags & 8) && n.Issuer !== S.addr;
  openModal(`<h2>Send “${esc(nftName(n))}”</h2><p class="mute" style="margin-top:-6px">XRPL NFTs move by offer: you create a free offer addressed to the recipient, then they accept it in their wallet (My NFTs → Receive).</p>
  ${nonTr ? '<div class="note bad">This NFT is not marked transferable. Only its issuer can move it, so the offer will be rejected.</div>' : ''}
  <div class="f"><label>Recipient address</label><input id="ns-to" class="mono" placeholder="r…" spellcheck="false"></div><div id="ns-err"></div>
  <div class="row"><button class="btn ghost sp" id="ns-x">Cancel</button><button class="btn sp" id="ns-go">Review</button></div>`);
  $('#ns-x').onclick = closeModal;
  $('#ns-go').onclick = async () => {
    const to = $('#ns-to').value.trim(), er = $('#ns-err'); const bad = m => er.innerHTML = `<div class="note bad">${esc(m)}</div>`;
    if (!xrpl.isValidClassicAddress(to)) return bad('Enter a valid XRPL address.'); if (to === S.addr) return bad('That is your own address.');
    const r = await rpc('account_info', { account: to, ledger_index: 'current' }).catch(e => ({ err: e })); if (r.err?.code === 'actNotFound') return bad('That account is not activated on mainnet.');
    runTx('Create transfer offer', [['NFT', esc(nftName(n))], ['To', `<span class="mono" style="font-size:12px">${to}</span>`], ['Price', '0 XRP (free transfer)'], ['Reserve', `${S.reserve.inc} XRP held until accepted or cancelled`]],
      { TransactionType: 'NFTokenCreateOffer', Account: S.addr, NFTokenID: n.NFTokenID, Amount: '0', Destination: to, Flags: 1 },
      { go: 'Create offer', after: r2 => { const id = offerIdFromMeta(r2.tx); N.offers = null; return id ? kv('Offer ID', `<span class="mono" style="font-size:11px">${id.slice(0, 20)}…</span> <a href="#" onclick="copy('${id}','Offer ID copied');return false">copy</a>`) + '<p class="mute" style="font-size:13px">Tell the recipient to open My NFTs → Receive and look up your address, or paste this Offer ID.</p>' : ''; } });
  };
}
function nftReceive(nv) {
  nv.innerHTML = `<div class="grid g2"><div class="glass card" style="text-align:center"><h3>Your address</h3><div class="qrbox">${qrSVG(S.addr, 200)}</div><div class="mono addr" style="font-size:13px;margin:12px 0">${S.addr}</div><button class="btn ghost sm" id="nr-copy">Copy address</button><p class="dim" style="font-size:12px">Give this to the sender. They create an offer for you; you accept it here.</p></div>
  <div class="glass card"><h3>Accept an NFT</h3>
  <div class="f"><label>Offers sent to me by (sender address)</label><div class="row" style="flex-wrap:nowrap"><input id="nr-from" class="mono" placeholder="r…" spellcheck="false"><button class="btn sm" id="nr-find">Find</button></div></div>
  <div class="f"><label>Or paste an Offer ID</label><div class="row" style="flex-wrap:nowrap"><input id="nr-id" class="mono" placeholder="64-character hex" spellcheck="false"><button class="btn sm" id="nr-chk">Check</button></div></div><div id="nr-out"></div></div></div>`;
  $('#nr-copy').onclick = () => copy(S.addr, 'Address copied');
  const out = $('#nr-out');
  const offerCard = (o, id) => {
    const amt = typeof o.Amount === 'string' ? Number(o.Amount) / 1e6 : null, iou = typeof o.Amount === 'object';
    return `<div class="it" style="display:block;border-top:1px solid var(--line);padding:12px 0"><div class="row"><div class="sp"><b class="mono" style="font-size:12px">NFT ${short(o.NFTokenID, 8)}</b><div class="dim" style="font-size:12px">${iou ? `Price ${fmt(Number(o.Amount.value), 6)} ${curName(o.Amount.currency)}` : amt > 0 ? `Price ${fmt(amt, 6)} XRP` : 'Free'}${o.Owner ? ' · from ' + short(o.Owner, 5) : ''}</div></div><button class="btn sm" data-acc="${id}">Accept</button></div>${(amt > 0 || iou) ? '<div class="note" style="margin:8px 0 0">This offer costs money. Accepting pays that amount to the seller.</div>' : ''}</div>`;
  };
  const bindAcc = () => $$('[data-acc]', out).forEach(b => b.onclick = () => runTx('Accept NFT offer', [['Offer', `<span class="mono" style="font-size:11px">${short(b.dataset.acc, 10)}</span>`], ['Reserve', 'A new NFT page may reserve 0.2 XRP']], { TransactionType: 'NFTokenAcceptOffer', Account: S.addr, NFTokenSellOffer: b.dataset.acc }, { go: 'Accept NFT', after: () => { N.list = null; nftCache && 0; return ''; } }));
  $('#nr-find').onclick = async () => {
    const f = $('#nr-from').value.trim(); if (!xrpl.isValidClassicAddress(f)) return out.innerHTML = '<div class="note bad">Enter the sender’s address.</div>';
    out.innerHTML = '<span class="spin"></span>';
    try { const r = await rpc('account_objects', { account: f, type: 'nft_offer', limit: 400 }); const mine = r.account_objects.filter(o => (o.Flags & 1) && o.Destination === S.addr);
      out.innerHTML = mine.length ? mine.map(o => offerCard(o, o.index)).join('') : '<div class="note">No open offers from that address to you.</div>'; bindAcc(); } catch (e) { out.innerHTML = `<div class="note bad">${esc(e.message)}</div>`; }
  };
  $('#nr-chk').onclick = async () => {
    const id = $('#nr-id').value.trim(); if (!/^[0-9A-Fa-f]{64}$/.test(id)) return out.innerHTML = '<div class="note bad">An Offer ID is 64 hex characters.</div>';
    out.innerHTML = '<span class="spin"></span>';
    try { const r = await rpc('ledger_entry', { index: id.toUpperCase(), ledger_index: 'validated' }); const o = r.node; if (o.LedgerEntryType !== 'NFTokenOffer') throw new Error('That is not an NFT offer.');
      if (!(o.Flags & 1)) throw new Error('That is a buy offer, not a sell offer.'); if (o.Destination && o.Destination !== S.addr) throw new Error('This offer is reserved for a different wallet.');
      out.innerHTML = offerCard(o, id.toUpperCase()); bindAcc(); } catch (e) { out.innerHTML = `<div class="note bad">${esc(e.code === 'entryNotFound' ? 'Offer not found. It may have been accepted or cancelled.' : e.message)}</div>`; }
  };
}
async function nftOffers(nv) {
  nv.innerHTML = '<div class="glass card"><span class="spin"></span> Loading your open offers…</div>';
  try {
    const r = await rpc('account_objects', { account: S.addr, type: 'nft_offer', limit: 400 }).catch(e => e.code === 'actNotFound' ? { account_objects: [] } : Promise.reject(e));
    const l = r.account_objects;
    nv.innerHTML = `<div class="glass card"><h3>Open offers you created</h3>${l.length ? `<div class="list">${l.map(o => `<div class="it"><div class="sp"><b class="mono" style="font-size:12px">NFT ${short(o.NFTokenID, 8)}</b><div class="dim" style="font-size:12px">${(o.Flags & 1) ? 'Sell' : 'Buy'} · ${typeof o.Amount === 'string' ? fmt(Number(o.Amount) / 1e6, 6) + ' XRP' : fmt(Number(o.Amount.value), 4) + ' ' + curName(o.Amount.currency)}${o.Destination ? ' · to ' + short(o.Destination, 5) : ''}</div><div class="dim mono" style="font-size:11px">Offer ${short(o.index, 8)} <a href="#" data-cp="${o.index}">copy</a></div></div><button class="btn danger sm" data-cx="${o.index}">Cancel</button></div>`).join('')}</div>` : '<p class="dim">No open offers.</p>'}</div>`;
    $$('[data-cp]', nv).forEach(a => a.onclick = e => { e.preventDefault(); copy(a.dataset.cp, 'Offer ID copied'); });
    $$('[data-cx]', nv).forEach(b => b.onclick = () => runTx('Cancel offer', [['Offer', `<span class="mono" style="font-size:11px">${short(b.dataset.cx, 10)}</span>`], ['Reserve', 'Released after cancel']], { TransactionType: 'NFTokenCancelOffer', Account: S.addr, NFTokenOffers: [b.dataset.cx] }, { go: 'Cancel offer' }));
  } catch (e) { nv.innerHTML = `<div class="note bad">${esc(e.message)}</div>`; }
}

/* =================== POOLS (AMM) =================== */
const PP = { pair: 'GRASS/XRP', tab: 'swap', dir: 0, slip: 1, addMode: 'two' };
function poolFor(k) { return S.pools[k]; }
function vPools(v) {
  const pairs = SW_K;
  v.innerHTML = `<div class="tabs">${pairs.map(p => `<button data-p="${p}" class="${PP.pair === p ? 'on' : ''}">${p.replace('/', ' / ')}</button>`).join('')}</div><div id="pv"></div>`;
  $$('[data-p]', v).forEach(b => b.onclick = () => { PP.pair = b.dataset.p; PP.dir = 0; vPools(v); });
  const [x, y] = PP.pair.split('/'), pv = $('#pv');
  if (!needIssuer(x) || !needIssuer(y)) return pv.innerHTML = `<div class="note">Set the ${!needIssuer(x) ? x : y} issuer address in Settings (or add its trust line) to use this pool.</div><button class="btn" id="p-set">Open Settings</button>`, $('#p-set').onclick = () => go('settings');
  const p = poolFor(PP.pair);
  if (p === undefined) {
    pv.innerHTML = netMode === 'none' ? '<div class="note bad">Connect to mainnet to load pools.</div>' : S.poolErr ? '<div class="note bad">Could not load this pool from the ledger (' + esc(String(S.poolErr).slice(0, 120)) + ').<div style="margin-top:8px"><button class="btn sm" id="pl-retry">Retry</button></div></div>' : '<div class="glass card"><span class="spin"></span> Loading pool…</div>';
    const rb = $('#pl-retry', pv); if (rb) rb.onclick = async () => { S.poolErr = null; vPools(v); await loadPools(); vPools(v); };
    return;
  }
  if (p === null) return poolCreate(pv, x, y);
  const mine = lpBal(p), tot = Number(p.lp.value), sh = mine / tot, pxx = pxXRP(x), pxy = pxXRP(y), tvl = pxx != null && pxy != null ? p.r[x] * pxx + p.r[y] * pxy : null;
  pv.innerHTML = `<div class="grid g3"><div class="glass card"><h3>Pool reserves</h3><div class="mono" style="font-size:18px">${fmt(p.r[x], 2)} ${x}</div><div class="mono" style="font-size:18px">${fmt(p.r[y], 2)} ${y}</div></div>
  <div class="glass card"><h3>Price</h3><div class="mono">1 ${x} = <b class="gt">${fmt(p.r[y] / p.r[x], 6)}</b> ${y}</div><div class="mono dim">1 ${y} = ${fmt(p.r[x] / p.r[y], 6)} ${x}</div><div class="dim" style="margin-top:8px">Fee ${(p.fee * 100).toFixed(3)}%${tvl != null ? ` · TVL ${S.xrpUsd ? usd(tvl * S.xrpUsd) : fmt(tvl, 0) + ' XRP'}` : ''}</div></div>
  <div class="glass card"><h3>Your position</h3><div class="mono" style="font-size:18px">${mine > 0 ? (sh * 100).toFixed(4) + '%' : 'none'}</div><div class="dim">${mine > 0 ? `${fmt(p.r[x] * sh, 4)} ${x} + ${fmt(p.r[y] * sh, 4)} ${y}` : 'Add liquidity to earn fees'}</div></div></div>
  <div class="glass card" style="margin-top:18px"><div class="tabs">${[['swap', 'Swap'], ['add', 'Add liquidity'], ['remove', 'Remove']].map(([k, l]) => `<button data-a="${k}" class="${PP.tab === k ? 'on' : ''}">${l}</button>`).join('')}</div><div id="pa"></div></div>`;
  $$('[data-a]', pv).forEach(b => b.onclick = () => { PP.tab = b.dataset.a; vPools(v); });
  ({ swap: poolSwap, add: poolAdd, remove: poolRemove })[PP.tab]($('#pa'), p, x, y);
}
const noLine = a => a.cur !== 'XRP' && !S.lines.some(l => l.currency === a.hex && l.account === a.issuer);
function poolSwap(el, p, x, y) {
  const [i, o] = PP.dir ? [y, x] : [x, y], ai = A(i), ao = A(o);
  el.innerHTML = `<div class="f"><label>You pay <span class="dim">· balance ${fmt(bal(ai), 4)} ${i}</span></label><div class="row" style="flex-wrap:nowrap"><input id="sw-in" inputmode="decimal" placeholder="0.0"><button class="btn ghost sm" id="sw-max">Max</button><b style="min-width:62px">${i}</b></div></div>
  <div style="text-align:center;margin:-4px 0 8px"><button class="btn ghost sm" id="sw-flip">⇅</button></div>
  <div class="f"><label>You receive (estimate)</label><div class="row" style="flex-wrap:nowrap"><input id="sw-out" readonly><b style="min-width:62px">${o}</b></div></div>
  <div class="row"><label style="margin:0">Slippage</label><select id="sw-sl" style="width:auto">${[0.5, 1, 3, 5].map(s => `<option ${PP.slip === s ? 'selected' : ''} value="${s}">${s}%</option>`).join('')}</select><span class="dim sp" id="sw-info" style="text-align:right;font-size:13px"></span></div><div id="sw-err"></div>
  <button class="btn wide resin" id="sw-go" style="margin-top:12px" ${S.funded ? '' : 'disabled'}>Swap</button>`;
  const q = () => { const dx = Number($('#sw-in').value) || 0; const r = quoteSwap(p.r[i], p.r[o], dx, p.fee); $('#sw-out').value = dx ? numStr(Number(r.out.toFixed(6))) : ''; $('#sw-info').textContent = dx ? `Impact ${(r.impact * 100).toFixed(2)}% · min ${fmt(r.out * (1 - PP.slip / 100), 6)} ${o}` : ''; return { dx, r }; };
  $('#sw-in').oninput = q; $('#sw-sl').onchange = e => { PP.slip = +e.target.value; q(); };
  $('#sw-max').onclick = () => { $('#sw-in').value = numStr(i === 'XRP' ? Math.max(0, spendable() - 0.0003) : bal(ai)); q(); };
  $('#sw-flip').onclick = () => { PP.dir ^= 1; vPools($('#view')); };
  $('#sw-go').onclick = () => {
    const { dx, r } = q(), er = $('#sw-err'); const bad = m => er.innerHTML = `<div class="note bad">${esc(m)}</div>`;
    if (!(dx > 0)) return bad('Enter an amount.'); if (dx > (i === 'XRP' ? spendable() : bal(ai))) return bad('Not enough balance.');
    if (noLine(ao)) return bad(`Add a ${o} trust line first (Receive page).`);
    const minOut = r.out * (1 - PP.slip / 100);
    runTx('Confirm swap', [['Pay', `<b>${fmt(dx, 6)} ${i}</b>`], ['Receive at least', `<b>${fmt(minOut, 6)} ${o}</b>`], ['Price impact', (r.impact * 100).toFixed(2) + '%'], ['Pool fee', (p.fee * 100).toFixed(3) + '%']],
      { TransactionType: 'OfferCreate', Account: S.addr, TakerGets: amountObj(ai, dx), TakerPays: amountObj(ao, minOut), Flags: 0x000A0000 }, { cls: 'resin', go: 'Swap now', warn: r.impact > 0.05 ? 'High price impact: this trade moves the pool price a lot.' : '' });
  };
}
function poolAdd(el, p, x, y) {
  const ax = A(x), ay = A(y), two = PP.addMode === 'two';
  el.innerHTML = `<div class="tabs" style="max-width:340px"><button data-m="two" class="${two ? 'on' : ''}">Both assets</button><button data-m="one" class="${two ? '' : 'on'}">Single asset</button></div>
  <div class="f"><label>${x} amount <span class="dim">· balance ${fmt(bal(ax), 4)}</span></label><input id="ad-1" inputmode="decimal"></div>
  <div class="f" ${two ? '' : 'hidden'}><label>${y} amount <span class="dim">· balance ${fmt(bal(ay), 4)}</span></label><input id="ad-2" inputmode="decimal"></div>
  ${two ? '' : `<div class="f"><label>Asset to deposit</label><select id="ad-sel"><option>${x}</option><option>${y}</option></select></div>`}<div id="ad-err"></div>
  <p class="dim" style="font-size:12px">${two ? 'The second amount follows the pool ratio so nothing is wasted.' : 'Single-asset deposits pay a small fee and shift the pool price.'}</p>
  <button class="btn wide" id="ad-go">Add liquidity</button>`;
  $$('[data-m]', el).forEach(b => b.onclick = () => { PP.addMode = b.dataset.m; vPools($('#view')); });
  if (two) $('#ad-1').oninput = () => { const a = Number($('#ad-1').value) || 0; $('#ad-2').value = a ? numStr(Number((a * p.r[y] / p.r[x]).toFixed(6))) : ''; };
  $('#ad-go').onclick = () => {
    const er = $('#ad-err'); const bad = m => er.innerHTML = `<div class="note bad">${esc(m)}</div>`;
    const a1 = Number($('#ad-1').value) || 0, a2 = two ? Number($('#ad-2').value) || 0 : 0;
    if (two ? !(a1 > 0 && a2 > 0) : !(a1 > 0)) return bad('Enter an amount.');
    let tx, rows;
    if (two) {
      if (a1 > (x === 'XRP' ? spendable() : bal(ax)) || a2 > (y === 'XRP' ? spendable() : bal(ay))) return bad('Not enough balance.');
      tx = { TransactionType: 'AMMDeposit', Account: S.addr, Asset: assetObj(ax), Asset2: assetObj(ay), Amount: amountObj(ax, a1), Amount2: amountObj(ay, a2), Flags: 0x00100000 };
      rows = [['Deposit', `<b>${fmt(a1, 6)} ${x} + ${fmt(a2, 6)} ${y}</b>`]];
    } else {
      const d = $('#ad-sel').value, da = d === x ? ax : ay; if (a1 > (d === 'XRP' ? spendable() : bal(da))) return bad('Not enough balance.');
      tx = { TransactionType: 'AMMDeposit', Account: S.addr, Asset: assetObj(ax), Asset2: assetObj(ay), Amount: amountObj(da, a1), Flags: 0x00080000 }; rows = [['Deposit', `<b>${fmt(a1, 6)} ${d}</b>`]];
    }
    runTx('Confirm deposit', [...rows, ['Pool', PP.pair], ['Pool fee', (p.fee * 100).toFixed(3) + '%'], ['Reserve', `${S.reserve.inc} XRP for the LP token trust line`]], tx, { watch: [x, y] });
  };
}
function poolRemove(el, p, x, y) {
  const mine = lpBal(p), tot = Number(p.lp.value);
  if (mine <= 0) return el.innerHTML = '<p class="dim">You have no liquidity in this pool.</p>';
  el.innerHTML = `<div class="f"><label>Withdraw <b id="rm-pct" class="gt">50%</b> of your position</label><input type="range" id="rm-r" min="1" max="100" value="50" style="padding:0"></div><div class="kv"><span>You receive about</span><span id="rm-out"></span></div><div id="rm-err"></div>
  <button class="btn wide resin" id="rm-go" style="margin-top:12px">Remove liquidity</button>`;
  const calc = () => { const f = +$('#rm-r').value / 100, sh = mine * f / tot; $('#rm-pct').textContent = Math.round(f * 100) + '%'; $('#rm-out').innerHTML = `<b>${fmt(p.r[x] * sh, 6)} ${x} + ${fmt(p.r[y] * sh, 6)} ${y}</b>`; return { f, sh }; };
  $('#rm-r').oninput = calc; calc();
  $('#rm-go').onclick = () => {
    const { f, sh } = calc(); const all = f >= 1;
    const tx = { TransactionType: 'AMMWithdraw', Account: S.addr, Asset: assetObj(A(x)), Asset2: assetObj(A(y)), Flags: all ? 0x00020000 : 0x00010000 };
    if (!all) tx.LPTokenIn = { currency: p.lp.currency, issuer: p.lp.issuer, value: numStr(mine * f) };
    runTx('Confirm withdrawal', [['Withdraw', `<b>${Math.round(f * 100)}%</b> of ${PP.pair}`], ['Receive about', `${fmt(p.r[x] * sh, 6)} ${x} + ${fmt(p.r[y] * sh, 6)} ${y}`], ['Pool', PP.pair], ['Your share removed', (sh * 100).toFixed(4) + '% of the pool']], tx, { watch: [x, y], cls: 'resin', go: 'Withdraw' });
  };
}
function poolCreate(pv, x, y) {
  const ax = A(x), ay = A(y);
  pv.innerHTML = `<div class="glass card" style="max-width:560px"><h3>Create the ${x} / ${y} pool</h3><div class="note">No AMM pool exists for this pair yet. You set the starting price with your two deposits. Creating costs about ${S.reserve.inc} XRP (a one-time fee) plus the deposits.</div>
  <div class="f"><label>${x} amount <span class="dim">· balance ${fmt(bal(ax), 4)}</span></label><input id="cr-1" inputmode="decimal"></div><div class="f"><label>${y} amount <span class="dim">· balance ${fmt(bal(ay), 4)}</span></label><input id="cr-2" inputmode="decimal"></div>
  <div class="f"><label>Trading fee (0 – 1%)</label><input id="cr-f" value="0.3"></div><div class="dim" id="cr-px"></div><div id="cr-err"></div><button class="btn wide" id="cr-go" style="margin-top:12px">Create pool</button></div>`;
  const px = () => { const a = Number($('#cr-1').value), b = Number($('#cr-2').value); $('#cr-px').textContent = a > 0 && b > 0 ? `Starting price: 1 ${x} = ${fmt(b / a, 6)} ${y}` : ''; };
  $('#cr-1').oninput = px; $('#cr-2').oninput = px;
  $('#cr-go').onclick = () => {
    const a = Number($('#cr-1').value), b = Number($('#cr-2').value), f = Number($('#cr-f').value), er = $('#cr-err'); const bad = m => er.innerHTML = `<div class="note bad">${esc(m)}</div>`;
    if (!(a > 0 && b > 0)) return bad('Enter both amounts.'); if (!(f >= 0 && f <= 1)) return bad('Fee must be between 0 and 1%.');
    if (a > (x === 'XRP' ? spendable() : bal(ax)) || b > (y === 'XRP' ? spendable() : bal(ay))) return bad('Not enough balance.');
    runTx('Create AMM pool', [['Pair', PP.pair], ['Deposit', `<b>${fmt(a, 6)} ${x} + ${fmt(b, 6)} ${y}</b>`], ['Start price', `1 ${x} = ${fmt(b / a, 6)} ${y}`], ['Trading fee', f + '%'], ['Creation fee', `${S.reserve.inc} XRP`]],
      { TransactionType: 'AMMCreate', Account: S.addr, Amount: amountObj(ax, a), Amount2: amountObj(ay, b), TradingFee: Math.round(f * 1000), Fee: String(Math.round(S.reserve.inc * 1e6)) }, { watch: [x, y], go: 'Create pool', cls: 'resin' });
  };
}

/* =================== AIRDROPPER =================== */
const AD = { src: 'paste', mode: 'each', rows: [], run: false, stop: false, status: {}, done: 0, asset: 0, text: '', snap: null };
function parseRecipients(text) {
  const seen = new Set(), rows = [], errs = [];
  for (const raw of text.split(/\n/)) {
    const line = raw.trim(); if (!line) continue;
    const parts = line.split(/[\s,;\t]+/), addr = parts[0], amt = parts[1] != null && parts[1] !== '' ? Number(parts[1]) : null;
    if (!xrpl.isValidClassicAddress(addr)) { errs.push(`Invalid address: ${addr.slice(0, 20)}`); continue; }
    if (addr === S.addr) { errs.push('Skipped your own address'); continue; }
    if (amt != null && !(amt > 0)) { errs.push(`Bad amount for ${short(addr, 4)}`); continue; }
    if (seen.has(addr)) { errs.push(`Duplicate ${short(addr, 4)} removed`); continue; } seen.add(addr); rows.push({ addr, amt });
  }
  return { rows, errs };
}
async function snapshotHolders(cur, issuer, minBal, onProg) {
  const out = []; let marker; const skip = new Set([S.addr, issuer, ...Object.values(S.pools).filter(Boolean).map(p => p.acct)]);
  for (let i = 0; i < 12; i++) {
    const r = await rpc('account_lines', { account: issuer, limit: 400, marker });
    for (const l of r.lines) if (l.currency === cur && Number(l.balance) < 0 && !skip.has(l.account) && -Number(l.balance) >= minBal) out.push({ addr: l.account, held: -Number(l.balance) });
    onProg(out.length, i + 1); marker = r.marker; if (!marker) return { out, complete: true };
  }
  return { out, complete: false };
}
function vAirdrop(v) {
  const as = sendAssets(), a = as[Math.min(AD.asset, as.length - 1)];
  const sel = as.map((x, i) => `<option value="${i}" ${AD.asset === i ? 'selected' : ''}>${esc(x.name)} — ${fmt(bal(x.a), 4)}</option>`).join('');
  v.innerHTML = `<div class="grid g12"><div>
  <div class="glass card"><h3>1 · Token to airdrop</h3><select id="ad-as">${sel}</select></div>
  <div class="glass card" style="margin-top:18px"><h3>2 · Who gets it</h3><div class="tabs"><button data-s="paste" class="${AD.src === 'paste' ? 'on' : ''}">Paste a list</button><button data-s="snap" class="${AD.src === 'snap' ? 'on' : ''}">Snapshot token holders</button></div>
  ${AD.src === 'paste' ? `<div class="f"><label>One wallet per line. Optional amount after a comma or space.</label><textarea id="ad-txt" placeholder="rHb9CJAWyB4rj91VRWn96DkukG4bwdtyTh&#10;rN7n7otQDd6FczFgLdSqtcsAUxDkw6fzRH, 250">${esc(AD.text)}</textarea></div>`
      : `<div class="note">Finds every wallet holding a token (from the issuer’s trust lines). Pool accounts, you and the issuer are left out.</div><div class="row"><div class="f sp"><label>Token</label><select id="sn-t">${TOK.filter(t => needIssuer(t)).map(t => `<option value="${t}">${t}</option>`).join('')}</select></div><div class="f sp"><label>Minimum balance</label><input id="sn-min" value="0.000001"></div></div><button class="btn ghost" id="sn-go">Snapshot holders</button><span class="dim" id="sn-st" style="margin-left:10px"></span>`}
  </div>
  <div class="glass card" style="margin-top:18px"><h3>3 · How much</h3><div class="row"><div class="f sp"><label>Mode</label><select id="ad-mode"><option value="each" ${AD.mode === 'each' ? 'selected' : ''}>Same amount to everyone</option><option value="split" ${AD.mode === 'split' ? 'selected' : ''}>Split a total equally</option><option value="prorata" ${AD.mode === 'prorata' ? 'selected' : ''}>Split a total by holdings (snapshot)</option><option value="list" ${AD.mode === 'list' ? 'selected' : ''}>Amounts from my list</option></select></div>
  <div class="f sp" id="ad-amtbox"><label id="ad-amtlbl">Amount</label><input id="ad-amt" inputmode="decimal" value="${esc(AD.amt || '')}"></div></div>
  <label style="display:flex;gap:10px;align-items:center;cursor:pointer;color:var(--ink)"><input type="checkbox" id="ad-chk" style="width:auto" ${AD.chk === false ? '' : 'checked'}> Skip wallets without a trust line (checked before sending)</label>
  <div class="f" style="margin-top:12px"><label>Memo on every payment (optional)</label><input id="ad-memo" maxlength="120" value="${esc(AD.memo || '')}"></div></div></div>
  <div class="glass card"><h3>Summary</h3><div id="ad-sum"></div></div></div>
  <div class="glass card" id="ad-run" style="margin-top:18px" hidden></div>`;
  $('#ad-as').onchange = e => { AD.asset = +e.target.value; vAirdrop(v); };
  $$('[data-s]', v).forEach(b => b.onclick = () => { AD.src = b.dataset.s; if (AD.src === 'snap' && AD.mode === 'list') AD.mode = 'each'; vAirdrop(v); });
  const modeUI = () => { AD.mode = $('#ad-mode').value; const lb = { each: 'Amount per wallet', split: 'Total to split', prorata: 'Total to split', list: '' }[AD.mode]; $('#ad-amtbox').hidden = AD.mode === 'list'; $('#ad-amtlbl').textContent = lb + ' (' + a.name + ')'; };
  $('#ad-mode').onchange = () => { modeUI(); sum(); }; modeUI();
  const sum = () => {
    AD.amt = $('#ad-amt').value; AD.chk = $('#ad-chk').checked; AD.memo = $('#ad-memo').value; if (AD.src === 'paste') { AD.text = $('#ad-txt').value; const p = parseRecipients(AD.text); AD.rows = p.rows; AD.errs = p.errs; }
    const n = AD.rows.length, amt = Number(AD.amt) || 0; let plan = [], err = '';
    if (AD.mode === 'each') plan = AD.rows.map(r => ({ ...r, send: amt })); else if (AD.mode === 'split') plan = AD.rows.map(r => ({ ...r, send: n ? amt / n : 0 }));
    else if (AD.mode === 'prorata') { const th = AD.rows.reduce((s, r) => s + (r.held || 0), 0); plan = AD.rows.map(r => ({ ...r, send: r.held && th ? amt * r.held / th : 0 })); if (AD.src !== 'snap') err = 'Holdings split needs a holders snapshot.'; }
    else { plan = AD.rows.map(r => ({ ...r, send: r.amt || 0 })); if (AD.rows.some(r => !r.amt)) err = 'Every line needs an amount in this mode.'; }
    plan = plan.map(r => ({ ...r, send: Math.floor(r.send * 1e6) / 1e6 })).filter(r => r.send > 0 || AD.mode === 'list');
    AD.plan = plan; const total = plan.reduce((s, r) => s + r.send, 0), have = a.a.cur === 'XRP' ? spendable() : bal(a.a);
    if (n > 300) err = 'Maximum 300 wallets per run. Split your list.'; else if (total > have) err = `Total ${fmt(total, 6)} exceeds your available ${fmt(have, 6)} ${a.name}.`;
    const fee = plan.length * 0.00001;
    $('#ad-sum').innerHTML = `${kv('Wallets', `<b>${plan.length}</b>`)}${kv('Total to send', `<b class="gt">${fmt(total, 6)} ${esc(a.name)}</b>`)}${kv('Network fees', '≈ ' + fmt(fee, 5) + ' XRP')}${kv('Your available', fmt(have, 4) + ' ' + esc(a.name))}
    ${(AD.errs || []).length && AD.src === 'paste' ? `<div class="note" style="margin-top:10px">${AD.errs.slice(0, 4).map(esc).join('<br>')}${AD.errs.length > 4 ? `<br>+${AD.errs.length - 4} more` : ''}</div>` : ''}${err ? `<div class="note bad" style="margin-top:10px">${esc(err)}</div>` : ''}
    ${plan.length ? `<div class="tw" style="max-height:210px;overflow:auto;margin-top:10px"><table>${plan.slice(0, 30).map(r => `<tr><td class="mono" style="font-size:12px">${short(r.addr, 6)}</td><td class="mono" style="text-align:right">${fmt(r.send, 6)}</td></tr>`).join('')}</table>${plan.length > 30 ? `<div class="dim" style="font-size:12px">+${plan.length - 30} more</div>` : ''}</div>` : ''}
    <button class="btn wide resin" id="ad-go" style="margin-top:14px" ${!plan.length || err || AD.run || !S.funded ? 'disabled' : ''}>Review & start airdrop</button>`;
  };
  $('#ad-sum').onclick = e => { const b = e.target.closest('#ad-go'); if (b && !b.disabled) review(); };
  ['#ad-txt', '#ad-amt', '#ad-memo'].forEach(s => { const e = $(s); if (e) e.oninput = sum; });
  $('#ad-chk').onchange = sum;
  if (AD.src === 'snap') {
    $('#sn-t').value = AD.snapTok || 'GRASS';
    $('#sn-go').onclick = async () => {
      const tn = $('#sn-t').value; AD.snapTok = tn; const ta = A(tn); if (!ta.issuer) return $('#sn-st').textContent = 'Set the issuer in Settings first.';
      $('#sn-go').disabled = true;
      try { const r = await snapshotHolders(ta.hex, ta.issuer, Number($('#sn-min').value) || 0, (n, p) => $('#sn-st').innerHTML = `<span class="spin"></span> ${n} holders (page ${p})`);
        AD.rows = r.out.sort((x, y) => y.held - x.held); $('#sn-st').textContent = `${AD.rows.length} holders found${r.complete ? '' : ' (partial: very large token)'}`; } catch (e) { $('#sn-st').textContent = e.message; }
      $('#sn-go').disabled = false; sum();
    };
  }
  sum(); drawAirRun();
}
function review() {
  const as = sendAssets(), a = as[Math.min(AD.asset, as.length - 1)], plan = AD.plan, total = plan.reduce((s, r) => s + r.send, 0);
  runAirdropConfirm(a, plan, total);
}
function runAirdropConfirm(a, plan, total) {
  openModal(`<h2>Start airdrop</h2>${kv('Token', `<b>${esc(a.name)}</b>`)}${kv('Wallets', plan.length)}${kv('Total', `<b>${fmt(total, 6)} ${esc(a.name)}</b>`)}${kv('Fees', '≈ ' + fmt(plan.length * 0.00001, 5) + ' XRP')}${kv('Trust-line check', AD.chk === false ? 'off' : 'on, skips wallets without one')}
  <div class="note" style="margin-top:12px">Each wallet gets its own mainnet payment. Sent payments cannot be reversed. You can stop the run at any time; payments already sent stay sent.</div>
  <div class="row"><button class="btn ghost sp" id="m-no">Cancel</button><button class="btn resin sp" id="m-go">Start airdrop</button></div>`);
  $('#m-no').onclick = closeModal; $('#m-go').onclick = () => { closeModal(); startAirdrop(a, plan); };
}
function drawAirRun() {
  const el = $('#ad-run'); if (!el || S.route !== 'airdrop') return;
  const plan = AD.runPlan; if (!plan) return el.hidden = true; el.hidden = false;
  const ok = plan.filter(r => AD.status[r.addr]?.s === 'ok').length, bad = plan.filter(r => ['fail', 'skip'].includes(AD.status[r.addr]?.s)).length, pct = Math.round((ok + bad) / plan.length * 100);
  const lbl = { wait: ['…', ''], send: ['sending', 'a'], ok: ['sent', 'g'], fail: ['failed', 'r'], skip: ['skipped', 'a'] };
  el.innerHTML = `<h3>Airdrop progress <span class="row" style="gap:8px"><span class="chip g">${ok} sent</span><span class="chip r">${bad} not sent</span>${AD.run ? '<button class="btn danger sm" id="ar-stop">Stop</button>' : '<button class="btn ghost sm" id="ar-csv">Copy results</button>'}</span></h3>
  <div class="pbar"><i style="width:${pct}%"></i></div><p class="mute" style="margin:10px 0">${AD.run ? (AD.stop ? 'Stopping after the current batch…' : 'Sending… keep this window open.') : 'Finished.'}</p>
  <div class="tw" style="max-height:300px;overflow:auto"><table>${plan.map(r => { const s = AD.status[r.addr] || { s: 'wait' }; return `<tr><td class="mono" style="font-size:12px">${short(r.addr, 7)}</td><td class="mono">${fmt(r.send, 6)}</td><td><span class="chip ${lbl[s.s][1]}">${lbl[s.s][0]}</span> <span class="dim" style="font-size:12px">${esc(s.m || '')}</span></td></tr>`; }).join('')}</table></div>`;
  if ($('#ar-stop')) $('#ar-stop').onclick = () => { AD.stop = true; drawAirRun(); };
  if ($('#ar-csv')) $('#ar-csv').onclick = () => copy('address,amount,status,detail\n' + plan.map(r => `${r.addr},${r.send},${AD.status[r.addr]?.s || ''},${(AD.status[r.addr]?.m || '').replace(/,/g, ';')}`).join('\n'), 'Results copied');
}
async function startAirdrop(a, plan) {
  AD.run = true; AD.stop = false; AD.runPlan = plan; AD.status = {}; drawAirRun(); const sm = $('#ad-go'); if (sm) sm.disabled = true;
  const setS = (r, s, m) => { AD.status[r.addr] = { s, m }; drawAirRun(); };
  try {
    let todo = plan.slice();
    if (a.a.cur !== 'XRP' && AD.chk !== false) {
      const q = todo.slice(); const keep = [];
      await Promise.all(Array.from({ length: 4 }, async () => { while (q.length && !AD.stop) { const r = q.shift(); try { const l = await rpc('account_lines', { account: r.addr, peer: a.a.issuer }); if (l.lines.some(x => x.currency === a.a.hex)) keep.push(r); else setS(r, 'skip', 'no trust line'); } catch (e) { setS(r, 'skip', e.code === 'actNotFound' ? 'not activated' : 'check failed'); } } }));
      todo = plan.filter(r => keep.includes(r));
    }
    const memoHex = AD.memo ? Array.from(te.encode(AD.memo)).map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase() : null;
    while (todo.length && !AD.stop) {
      const batch = todo.splice(0, 8);
      const [ai, fee] = await Promise.all([rpc('account_info', { account: S.addr, ledger_index: 'current' }), rpc('fee')]);
      let seq = ai.account_data.Sequence; const feeD = String(Math.min(2000000, Math.ceil(Math.max(Number(fee.drops.base_fee), Number(fee.drops.open_ledger_fee)) * 1.2)));
      const sent = [];
      for (const r of batch) {
        const tx = { TransactionType: 'Payment', Account: S.addr, Destination: r.addr, Amount: amountObj(a.a, r.send), Sequence: seq++, Fee: feeD, LastLedgerSequence: Number(fee.ledger_current_index) + 40 };
        if (memoHex) tx.Memos = [{ Memo: { MemoData: memoHex, MemoType: '746578742F706C61696E' } }];
        const s = S.wallet.sign(tx); setS(r, 'send', 'submitting');
        try { const sub = await rpc('submit', { tx_blob: s.tx_blob }); if (/^(tem|tef|tel)/.test(sub.engine_result) && sub.engine_result !== 'terQUEUED') setS(r, 'fail', sub.engine_result); else sent.push({ r, hash: s.hash }); } catch (e) { setS(r, 'fail', e.message.slice(0, 60)); }
      }
      await Promise.all(sent.map(async ({ r, hash }) => {
        for (let i = 0; i < 30; i++) { await sleep(2500); try { const t = await rpc('tx', { transaction: hash }); if (t.validated) { const res = t.meta.TransactionResult; return setS(r, res === 'tesSUCCESS' ? 'ok' : 'fail', res === 'tesSUCCESS' ? short(hash, 4) : res); } } catch (e) { if (e.code && e.code !== 'txnNotFound') return setS(r, 'fail', e.code); } }
        setS(r, 'fail', 'not validated: check Activity');
      }));
    }
  } catch (e) { toast('Airdrop error: ' + e.message, 'bad'); }
  for (const r of plan) if (!AD.status[r.addr]) AD.status[r.addr] = { s: 'skip', m: 'not sent (stopped)' };
  AD.run = false; drawAirRun(); loadAll(); toast('Airdrop finished', 'ok');
}
