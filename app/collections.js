/* ---------- NFT COLLECTIONS / MARKETPLACE ---------- */
const COL = { sel: null, item: null, items: {}, offers: {}, loading: {}, lim: 24, filter: 'all', sort: 'serial', q: '' };
const COL_DEFAULT = [{ name: 'Lyrian Labs ALIENZ', issuer: 'rBUeXPAQd7PTwXpiGzPXH4Rvatx4Y3vfCZ', slug: 'd3d22-lyrian-labs-alienz', fee: 5, feat: '000813886FE5282C42A754B30F3823B45DE98A40F564F7C34038B85504EB7C92' }];
const colList = () => { cfg.collections = Array.isArray(cfg.collections) ? cfg.collections : []; return COL_DEFAULT.concat(cfg.collections.filter(c => !COL_DEFAULT.some(d => d.issuer === c.issuer))); };
const colHexBytes = h => Uint8Array.from(h.match(/../g).map(x => parseInt(x, 16)));
const idIssuer = id => { try { return xrpl.encodeAccountID(colHexBytes(id.slice(8, 48))); } catch { return null; } };
const offerPrice = o => typeof o.amount === 'string' ? { xrp: Number(o.amount) / 1e6, txt: fmt(Number(o.amount) / 1e6, 4) + ' XRP' } : { xrp: null, txt: fmt(Number(o.amount.value), 4) + ' ' + (o.amount.currency.length > 3 ? hexToStr(o.amount.currency).replace(/\0/g, '') : o.amount.currency) };
const COL_NODES = ['https://xrplcluster.com/', 'https://s1.ripple.com:51234/', 'https://s2.ripple.com:51234/', 'https://xrpl.ws/', 'https://s1.ripple.com/', 'https://s2.ripple.com/'];
const colHost = u => u.replace(/^https?:\/\//, '').replace(/[:/].*$/, '');
async function colRpc(method, params) {
  if (!netMode) await detectNet();
  if (netMode === 'none') throw new Error('No connection to the XRP Ledger yet. Allow the app to run commands, then press Refresh.');
  const errs = []; let good = ''; try { good = localStorage['gr_clio'] || ''; } catch { }
  // Clio-only methods (nfts_by_issuer, nft_info) are load-balanced on the public nodes, so a node that says
  // "Unknown method" now may answer on the next try: go round the list up to 3 times, last good node first.
  for (let round = 0; round < (/^nft(s_by|_info)/.test(method) ? 1 : 3); round++) {
    const order = COL_NODES.slice().sort((x, y) => (y === good) - (x === good));
    if (round) order.sort(() => Math.random() - .5);
    for (const url of order) for (const ver of [1, 2]) {
      try {
        const body = { method, params: [Object.assign(ver === 1 ? { api_version: 1 } : {}, params)] };
        const j = netMode === 'fetch' ? await viaFetch(url, body) : await viaCurl(url, body), r = j.result || j;
        if (r.status === 'error') { errs.push(`${colHost(url)}: ${r.error_message || r.error}`); if (/actNotFound|objectNotFound|lgrNotFound|invalidParams/.test(r.error || '')) throw Object.assign(new Error(r.error_message || r.error), { final: 1 }); continue; }
        try { localStorage['gr_clio'] = url; } catch { }
        return r;
      } catch (e) { if (e.final) throw e; errs.push(`${colHost(url)}: ${e.message}`); }
    }
    await new Promise(r => setTimeout(r, 600));
  }
  throw new Error([...new Set(errs)].slice(0, 4).join(' | '));
}
// Verified live: nfts_by_issuer / nft_info answer on these Clio servers over WebSocket, while the public HTTP nodes say "Unknown method".
const COL_WS = ['wss://s1.ripple.com', 'wss://s2.ripple.com', 'wss://s2-clio.ripple.com:51233'];
const colWs = (url, method, params) => new Promise((res, rej) => {
  let ws; const done = (f, v) => { clearTimeout(t); try { ws && ws.close(); } catch { } f(v); };
  const t = setTimeout(() => done(rej, new Error('timeout')), 8000);
  try { ws = new WebSocket(url); } catch (e) { return done(rej, e); }
  ws.onopen = () => ws.send(JSON.stringify(Object.assign({ id: 1, command: method }, params)));
  ws.onmessage = e => { try { const j = JSON.parse(e.data); j.status === 'success' ? done(res, j.result) : done(rej, new Error(j.error_message || j.error)); } catch (x) { done(rej, x); } };
  ws.onerror = () => done(rej, new Error('socket failed'));
});
async function colClio(method, params) {
  for (const u of COL_WS) { try { return await colWs(u, method, params); } catch { } }
  return colRpc(method, params);
}
// Backup that needs no Clio: rebuild the collection from the issuer's own mint and burn history (any node serves account_tx).
async function colFromHistory(issuer) {
  const map = new Map(); let marker;
  for (let i = 0; i < 80; i++) {
    const p = Object.assign({ account: issuer, ledger_index_min: -1, limit: 200, forward: true, api_version: 1 }, marker ? { marker } : {});
    let r; for (let t = 0; !r; t++) { try { r = await colClio('account_tx', p); } catch (e) { if (t >= 4) throw e; await new Promise(z => setTimeout(z, 1500 * (t + 1))); } }
    for (const row of r.transactions || []) {
      const tx = row.tx || row.tx_json, m = row.meta; if (!tx || !m || m.TransactionResult !== 'tesSUCCESS') continue;
      const id = m.nftoken_id || tx.NFTokenID; if (!id) continue;
      if (tx.TransactionType === 'NFTokenMint' && (tx.Issuer || tx.Account) === issuer) map.set(id, { nft_id: id, owner: '', uri: tx.URI || '', nft_serial: parseInt(id.slice(56), 16), nft_taxon: tx.NFTokenTaxon || 0, flags: parseInt(id.slice(0, 4), 16), transfer_fee: parseInt(id.slice(4, 8), 16), issuer });
      else if (tx.TransactionType === 'NFTokenBurn') map.delete(id);
    }
    marker = r.marker; if (!marker) break;
  }
  return [...map.values()];
}
const colCacheGet = iss => { try { return JSON.parse(localStorage['gr_col_' + iss] || 'null'); } catch { return null; } };
const colCachePut = (iss, list) => { try { localStorage['gr_col_' + iss] = JSON.stringify(list.map(n => ({ nft_id: n.nft_id, owner: n.owner, uri: n.uri, nft_serial: n.nft_serial, nft_taxon: n.nft_taxon, flags: n.flags, transfer_fee: n.transfer_fee, issuer: n.issuer }))); } catch { } };
async function colLoad(c) {
  if (COL.items[c.issuer] || COL.loading[c.issuer]) return; COL.loading[c.issuer] = true; const out = []; let marker;
  try {
    try {
      for (let i = 0; i < 60; i++) {
        const r = await colClio('nfts_by_issuer', Object.assign({ issuer: c.issuer, limit: 100 }, marker ? { marker } : {})); out.push(...(r.nfts || [])); marker = r.marker; if (!marker) break;
      }
    } catch (e) { out.length = 0; out.push(...await colFromHistory(c.issuer)); if (!out.length) throw e; }
    if (!out.length) throw new Error('The ledger returned no NFTs for this issuer');
    COL.items[c.issuer] = out; colCachePut(c.issuer, out); COL.stale = null;
  } catch (e) {
    COL.err = e.message || 'Could not read the collection';
    const old = colCacheGet(c.issuer); if (old && old.length) { COL.items[c.issuer] = old; COL.stale = c.issuer; }
    if (!COL.items[c.issuer] && c.feat) { try { const r = await colClio('nft_info', { nft_id: c.feat }); if (r && r.nft_id) { COL.items[c.issuer] = [r]; COL.err = 'Only the featured item loaded: ' + COL.err; } } catch { } }
    if (!COL.items[c.issuer]) { COL.items[c.issuer] = null; setTimeout(() => { if (COL.items[c.issuer] === null) delete COL.items[c.issuer]; }, 20000); } }
  COL.loading[c.issuer] = false; if (S.route === 'collections' && !COL.item) { COL.sel === c.issuer ? colPaint() : vCollections($('#view')); }
  if (COL.items[c.issuer] && COL.items[c.issuer].length) colOffers(c, COL.items[c.issuer]);
}
async function colOffers(c, list) {
  const q = list.slice(), worker = async () => { while (q.length) { const n = q.shift(); if (COL.offers[n.nft_id]) continue; try { const r = await colRpc('nft_sell_offers', { nft_id: n.nft_id, ledger_index: 'validated' }); COL.offers[n.nft_id] = r.offers || []; } catch { COL.offers[n.nft_id] = []; } if (COL.sel === c.issuer && !COL.item) colPaint(); } };
  await Promise.all(Array.from({ length: 3 }, worker)); if (S.route === 'collections' && !COL.item) colPaint();
}
const bestOffer = id => { const o = (COL.offers[id] || []).map(x => ({ x, p: offerPrice(x) })).filter(a => a.p.xrp != null).sort((a, b) => a.p.xrp - b.p.xrp)[0]; return o; };
function colStats(c) {
  const l = COL.items[c.issuer] || [], owners = new Set(l.map(n => n.owner).filter(Boolean)), prices = l.map(n => (bestOffer(n.nft_id) || {}).p).filter(Boolean).map(p => p.xrp), done = l.filter(n => COL.offers[n.nft_id]).length;
  return { n: l.length, holders: owners.size, listed: prices.length, floor: prices.length ? Math.min(...prices) : null, scanned: done, taxons: [...new Set(l.map(n => n.nft_taxon))] };
}
function vCollections(v) {
  if (COL.item) return colItem(v);
  const list = colList(), cur = list.find(c => c.issuer === COL.sel);
  if (!cur) {
    v.innerHTML = `<div class="col"><div class="glass card"><h3>NFT Collections</h3><p class="dim">Browse collections straight from the XRP Ledger. Add any collection with its issuer address, an NFT ID, or an XPMarket link to an item.</p>
     <div class="col-add"><input id="col-in" class="inp" placeholder="Issuer address, NFT ID or XPMarket item link"><button class="btn primary" id="col-go">Add collection</button></div><div id="col-msg" class="dim" style="font-size:12px;margin-top:6px"></div></div>
     <div class="colgrid">${list.map(c => { const s = colStats(c); return `<div class="glass card colc" data-c="${c.issuer}"><div class="colimg" data-cimg="${c.issuer}"></div><b>${esc(c.name)}</b><small class="mono dim">${short(c.issuer, 6)}</small><div class="colkv"><span>Items<b>${s.n || '—'}</b></span><span>Owners<b>${s.holders || '—'}</b></span><span>Floor<b>${s.floor != null ? fmt(s.floor, 2) + ' XRP' : '—'}</b></span></div></div>`; }).join('')}</div></div>`;
    $$('.colc', v).forEach(e => e.onclick = () => { COL.sel = e.dataset.c; COL.filter = 'all'; vCollections(v); });
    $('#col-go', v).onclick = colAdd;
    list.forEach(c => { colLoad(c).then(() => { const n = (COL.items[c.issuer] || [])[0], el = document.querySelector(`[data-cimg="${c.issuer}"]`); if (n && el) { colImg(n, el); } }); });
    return;
  }
  colLoad(cur);
  v.innerHTML = `<div class="col"><div class="glass card colhead"><button class="btn ghost sm" id="col-back">← Collections</button><div class="colt"><h2>${esc(cur.name)}</h2><span class="mono dim" id="col-iss">${cur.issuer}</span></div>
   <div class="wlbtn">${cur.slug ? `<a class="btn ghost sm" href="https://xpmarket.com/nfts/collection/${esc(cur.slug)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none">XPMarket ↗</a>` : ''}<a class="btn ghost sm" href="https://xrpscan.com/account/${cur.issuer}" target="_blank" rel="noopener noreferrer" style="text-decoration:none">XRPScan ↗</a></div></div>
   <div class="colstats" id="col-stats"></div>
   <div class="glass card"><div class="colbar"><input id="col-q" class="inp" placeholder="Search # or owner" value="${esc(COL.q)}"><select id="col-f" class="inp"><option value="all">All items</option><option value="listed">Listed for sale</option><option value="mine">Owned by me</option></select><select id="col-s" class="inp"><option value="serial">Serial</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select></div><div id="col-grid" class="nftgrid"></div></div></div>`;
  $('#col-back', v).onclick = () => { COL.sel = null; vCollections(v); }; $('#col-iss', v).onclick = () => copy(cur.issuer, 'Issuer copied');
  $('#col-f', v).value = COL.filter; $('#col-s', v).value = COL.sort;
  $('#col-f', v).onchange = e => { COL.filter = e.target.value; colPaint(); }; $('#col-s', v).onchange = e => { COL.sort = e.target.value; colPaint(); }; $('#col-q', v).oninput = e => { COL.q = e.target.value; colPaint(); };
  colPaint();
}
let colT=0;
function colPaint() { clearTimeout(colT); colT = setTimeout(colPaintNow, 250); }
function colPaintNow() {
  const cur = colList().find(c => c.issuer === COL.sel), g = $('#col-grid'); if (!cur || !g) return;
  const items = COL.items[cur.issuer], st = colStats(cur), sb = $('#col-stats'); if ($('#col-stale')) $('#col-stale').remove(); if (items && COL.stale === cur.issuer) sb.insertAdjacentHTML('afterend', '<p class="dim" id="col-stale" style="font-size:12.5px;margin:6px 4px">Showing the last saved copy of this collection: the XRPL nodes did not answer just now. Press Refresh to try again.</p>');
  sb.innerHTML = [['Items', st.n || '—'], ['Owners', st.holders || '—'], ['Floor', st.floor != null ? fmt(st.floor, 2) + ' XRP' : '—'], ['Listed', st.n ? `${st.listed} / ${st.n}` : '—'], ['Royalty', (cur.fee != null ? cur.fee : '—') + (cur.fee != null ? '%' : '')], ['Market scan', st.n ? Math.round(st.scanned / st.n * 100) + '%' : '—']].map(([a, b]) => `<div class="stat"><small>${a}</small><b>${b}</b></div>`).join('');
  if (COL.loading[cur.issuer]) { g.innerHTML = '<p class="dim">Reading the collection from the ledger…</p>'; return; }
  if (!items) { g.innerHTML = `<div style="grid-column:1/-1;width:100%"><p class="dim">The XRPL nodes did not answer this request (the collection list needs a Clio server).<br><span class="mono" style="font-size:11.5px;word-break:break-all">${esc(COL.err || 'no live connection')}</span></p><button class="btn ghost sm" id="col-retry" style="width:auto;height:auto;border-radius:12px;padding:9px 18px">Try again</button></div>`; const rb = $('#col-retry'); if (rb) rb.onclick = () => { delete COL.items[cur.issuer]; COL.err = ''; colLoad(cur); colPaint(); }; return; }
  let l = items.slice(); const q = COL.q.trim().toLowerCase();
  if (q) l = l.filter(n => String(n.nft_serial).includes(q) || (n.owner || '').toLowerCase().includes(q));
  if (COL.filter === 'listed') l = l.filter(n => bestOffer(n.nft_id)); if (COL.filter === 'mine') l = l.filter(n => n.owner === S.addr);
  const pr = n => (bestOffer(n.nft_id) || { p: { xrp: Infinity } }).p.xrp;
  l.sort(COL.sort === 'low' ? (a, b) => pr(a) - pr(b) : COL.sort === 'high' ? (a, b) => (pr(b) === Infinity ? -1 : pr(b)) - (pr(a) === Infinity ? -1 : pr(a)) : (a, b) => a.nft_serial - b.nft_serial);
  g.innerHTML = l.slice(0, COL.lim).map(n => { const b = bestOffer(n.nft_id); return `<div class="nfti" data-id="${n.nft_id}"><div class="nimg" data-nimg="${n.nft_id}"></div><div class="nmeta"><b>#${n.nft_serial}</b><span class="${b ? 'up' : 'dim'}">${b ? esc(b.p.txt) : 'Not listed'}</span></div></div>`; }).join('') + (l.length > COL.lim ? `<button class="btn ghost" id="col-more" style="grid-column:1/-1">Show more (${COL.lim} of ${l.length})</button>` : '') || '<p class="dim">Nothing matches.</p>';
  const mb = $('#col-more'); if (mb) mb.onclick = () => { COL.lim += 24; colPaintNow(); };
  $$('.nfti', g).forEach(e => { e.onclick = () => { COL.item = items.find(n => n.nft_id === e.dataset.id); vCollections($('#view')); }; });
  const toLoad = l.slice(0, COL.lim); toLoad.forEach(n => colImg(n, g.querySelector(`[data-nimg="${n.nft_id}"]`)));
}
const colNftObj = n => ({ NFTokenID: n.nft_id, URI: n.uri });
async function colUri(n) {
  if (n.uri) return; try { const r = await colClio('nft_info', { nft_id: n.nft_id }); if (r && r.uri) n.uri = r.uri; } catch { }
}
function colThumb(src, cb) {
  const im = new Image(); im.onload = () => { try { const s = Math.min(1, 280 / Math.max(im.width, im.height, 1)), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(im.width * s)); cv.height = Math.max(1, Math.round(im.height * s)); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); cb(cv.toDataURL('image/jpeg', .8)); } catch { cb(null); } };
  im.onerror = () => cb(null); im.src = src;
}
const colHtml = t => `<img src="${t}" alt="" decoding="async" style="width:100%;height:100%;object-fit:cover;border-radius:inherit">`;
function colImg(n, el) {
  if (!el) return;
  if (n._t) { el.innerHTML = colHtml(n._t); return; }
  if (n._err) { el.innerHTML = `<span class="dim" style="font-size:11px;padding:8px;display:block">${esc(n._err)}</span>`; return; }
  if (n._q) return; n._q = 1;
  kvGet("th:" + n.nft_id).then(t => { if (t) { n._t = t; el.innerHTML = colHtml(t); document.querySelectorAll(`[data-nimg="${n.nft_id}"]`).forEach(e => colImg(n, e)); document.querySelectorAll(`[data-cimg="${n.issuer}"]`).forEach(e => { if (!e.innerHTML) e.innerHTML = colHtml(t); }); return; } colFetch(n); });
}
function colFetch(n) {
  colQ.push(async () => {
    try {
      await colUri(n); const c = await loadNft(colNftObj(n));
      if (c && c.img) { await new Promise(res => colThumb(c.img, t => { n._t = t; if (t) kvSet('th:' + n.nft_id, t); res(); })); c.img = null; c.state = 'idle'; if (!n._t) n._err = 'Image could not be decoded'; }
      else n._err = (c && c.err) || (c && c.kind === 'video' ? 'Video NFT' : 'No image');
    } catch (e) { n._err = 'Image failed to load'; }
    document.querySelectorAll(`[data-nimg="${n.nft_id}"]`).forEach(e => colImg(n, e));
    document.querySelectorAll(`[data-cimg="${n.issuer}"]`).forEach(e => { if (n._t && !e.innerHTML) e.innerHTML = colHtml(n._t); });
  }); colPump();
}
const put2 = (el, c) => { if (c && c.img) el.innerHTML = `<img src="${c.img}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:inherit">`; };
const colQ = []; let colRun = 0;
function colPump() { while (colRun < (netMode === 'curl' ? 3 : 6) && colQ.length) { colRun++; colQ.shift()().finally(() => { colRun--; colPump(); }); } }
function colItem(v) {
  const n = COL.item, cur = colList().find(c => c.issuer === COL.sel) || { name: 'Collection' }, c = nftCache[n.nft_id] || {}, meta = c.meta || {}, offers = COL.offers[n.nft_id] || [], best = bestOffer(n.nft_id), px = S.xrpUsd;
  const flags = nftFlags ? nftFlags(n.flags) : '';
  v.innerHTML = `<div class="col"><button class="btn ghost sm" id="ci-back">← ${esc(cur.name)}</button>
   <div class="grid g12" style="align-items:start;margin-top:12px"><div class="glass card"><div class="nimg big" id="ci-img"></div></div>
   <div class="grid" style="gap:12px"><div class="glass card"><small class="dim">${esc(cur.name)}</small><h2 style="margin:2px 0 10px">${esc(meta.name || '#' + n.nft_serial)}</h2><small class="dim">Current price</small>
     <div class="bal gt" style="font-size:34px">${best ? esc(best.p.txt) : 'Not listed'}</div>${best && px ? `<div class="dim">≈ ${usd(best.p.xrp * px)}</div>` : ''}
     <div class="wlbtn" style="margin-top:12px">${best && best.x.owner !== S.addr ? '<button class="btn primary" id="ci-buy">Buy now</button>' : ''}<a class="btn ghost sm" href="https://xpmarket.com/nfts/item/${n.nft_id}" target="_blank" rel="noopener noreferrer" style="text-decoration:none">XPMarket ↗</a></div></div>
    <div class="glass card"><h3>Details</h3>${[['NFT ID', `<span class="mono" style="font-size:11px;word-break:break-all">${n.nft_id}</span>`], ['Owner', `<span class="mono">${n.owner ? short(n.owner, 6) : 'unknown'}${n.owner === S.addr ? ' (you)' : ''}</span>`], ['Issuer', `<span class="mono">${short(n.issuer, 6)}</span>`], ['Serial', n.nft_serial], ['Taxon', n.nft_taxon], ['Issuer fee', ((n.transfer_fee || 0) / 1000) + '%'], ['Burnable / Transferable', `${(n.flags & 1) ? 'Yes' : 'No'} / ${(n.flags & 8) ? 'Yes' : 'No'}`], ['URI', `<span class="mono" style="font-size:11px;word-break:break-all">${esc(c.uri || (n.uri ? hexToStr(n.uri) : '—'))}</span>`]].map(([a, b]) => `<div class="wkr"><span>${a}</span><b>${b}</b></div>`).join('')}</div>
    ${meta.description ? `<div class="glass card"><h3>Description</h3><p>${esc(meta.description)}</p></div>` : ''}
    ${Array.isArray(meta.attributes) && meta.attributes.length ? `<div class="glass card"><h3>Attributes</h3><div class="attrs">${meta.attributes.map(a => `<div class="stat"><small>${esc(a.trait_type || '')}</small><b>${esc(a.value)}</b></div>`).join('')}</div></div>` : ''}
    <div class="glass card"><h3>Sell offers (${offers.length})</h3>${offers.length ? offers.map(o => `<div class="wkr"><span class="mono">${short(o.owner, 5)}</span><b>${esc(offerPrice(o).txt)}</b></div>`).join('') : '<p class="dim">No open sell offers.</p>'}</div></div></div></div>`;
  $('#ci-back', v).onclick = () => { COL.item = null; vCollections(v); };
  const img = $('#ci-img', v); if (n._t) img.innerHTML = `<img src="${n._t}" alt="" style="width:100%;border-radius:inherit;filter:blur(1px)">`; else { img.innerHTML = '<p class="dim" style="padding:20px"><span class="spin"></span> loading image…</p>'; kvGet('th:' + n.nft_id).then(t => { if (t && !img.querySelector('img')) { n._t = t; img.innerHTML = `<img src="${t}" alt="" style="width:100%;border-radius:inherit">`; } }); }
  colUri(n).then(() => loadNft(colNftObj(n))).then(() => { const cc = nftCache[n.nft_id]; if (cc.img) img.innerHTML = `<img src="${cc.img}" alt="" style="width:100%;border-radius:inherit">`; else img.innerHTML = `<p class="dim" style="padding:20px">${esc(cc.err || 'Image loads in the installed app')}</p>`; if (cc.meta && !meta.name && !n._m) { n._m = 1; colItem(v); } });
  if (!COL.offers[n.nft_id]) colRpc('nft_sell_offers', { nft_id: n.nft_id, ledger_index: 'validated' }).then(r => { COL.offers[n.nft_id] = r.offers || []; if (COL.item === n) colItem(v); }).catch(() => { COL.offers[n.nft_id] = []; });
  const buy = $('#ci-buy', v); if (buy) buy.onclick = () => runTx('Buy NFT', [['Item', esc(meta.name || '#' + n.nft_serial)], ['Price', esc(best.p.txt)], ['Seller', `<span class="mono">${short(best.x.owner, 6)}</span>`], ['Reserve', 'A new NFT page may reserve 0.2 XRP']], { TransactionType: 'NFTokenAcceptOffer', Account: S.addr, NFTokenSellOffer: best.x.nft_offer_index }, { go: 'Buy NFT', after: () => { COL.items = {}; COL.offers = {}; COL.item = null; return ''; } });
}
function colAdd() {
  const raw = ($('#col-in').value || '').trim(), msg = $('#col-msg'); let iss = null, name;
  const hex = (raw.match(/[0-9A-Fa-f]{64}/) || [])[0];
  if (hex) iss = idIssuer(hex.toUpperCase()); else if (/^r[1-9A-HJ-NP-Za-km-z]{24,34}$/.test(raw)) iss = raw;
  if (!iss) { msg.textContent = 'Paste an issuer address (starts with r), an NFT ID, or an XPMarket item link.'; return; }
  if (colList().some(c => c.issuer === iss)) { msg.textContent = 'Already in your list.'; return; }
  cfg.collections.push({ name: 'Collection ' + short(iss, 4), issuer: iss }); saveCfg(); COL.sel = iss; vCollections($('#view'));
  colLoad(colList().find(c => c.issuer === iss)).then(() => { const n = (COL.items[iss] || [])[0]; if (n) { loadNft(colNftObj(n)).then(() => { const m = (nftCache[n.nft_id] || {}).meta; const nm = m && (m.collection && m.collection.name || m.name); if (nm) { const c = cfg.collections.find(x => x.issuer === iss); c.name = String(nm).replace(/\s*#?\d+$/, '') || nm; saveCfg(); if (S.route === 'collections') vCollections($('#view')); } }); } });
}
