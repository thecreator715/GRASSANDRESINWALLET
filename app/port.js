/* ---------- Portfolio: every connected wallet ---------- */
const PF = { data: {}, at: 0, rg: '1W', loading: false };
const wallets = () => (cfg.wallets = Array.isArray(cfg.wallets) ? cfg.wallets : []);
const allAddrs = () => [S.addr, ...wallets().map(w => w.addr).filter(a => a !== S.addr)];
const walletName = a => a === S.addr ? 'This wallet' : (wallets().find(w => w.addr === a) || {}).name || short(a, 5);
const knownIss = n => cfg.issuers[n];

async function loadWallet(addr) {
  const own = addr === S.addr, out = { addr, xrp: own ? S.xrp : 0, owner: own ? S.owner : 0, lines: own ? S.lines.slice() : [], tx: [], funded: own ? !!S.funded : false, err: null };
  const [ai, al, at] = await Promise.all([
    rpc('account_info', { account: addr, ledger_index: 'validated' }).catch(e => ({ _e: e })),
    rpc('account_lines', { account: addr, ledger_index: 'validated', limit: 400 }).catch(() => null),
    rpc('account_tx', { account: addr, limit: 100 }).catch(() => null)]);
  if (ai && ai.account_data) { out.xrp = Number(ai.account_data.Balance) / 1e6; out.owner = ai.account_data.OwnerCount || 0; out.funded = true; }
  else if (ai && ai._e) out.err = ai._e.code === 'actNotFound' ? 'Not funded yet' : (own ? null : 'Could not load');
  if (al && al.lines) out.lines = al.lines;
  if (at && at.transactions) out.tx = at.transactions;
  return out;
}
async function loadPortfolioData(force) {
  if (!force && Date.now() - PF.at < 60000) return;
  PF.loading = true; PF.at = Date.now();
  const list = allAddrs(); const res = await Promise.all(list.map(a => loadWallet(a).catch(() => null)));
  PF.data = {}; res.forEach((r, i) => { if (r) PF.data[list[i]] = r; }); PF.loading = false;
}

/* what a wallet holds, valued in XRP where a price exists */
function holdingsOf(w) {
  const rows = [{ key: 'XRP', name: 'XRP', issuer: '', hex: 'XRP', amt: w.xrp, px: 1 }];
  for (const l of w.lines) {
    const name = curName(l.currency); if (name === 'LP') continue; const amt = Number(l.balance); if (!(amt > 0)) continue;
    const trusted = ['GRASS', 'RESIN', 'RLUSD'].includes(name) ? (knownIss(name) === l.account) : false;
    rows.push({ key: name + '|' + l.account, name, issuer: l.account, hex: l.currency, amt, px: trusted ? pxXRP(name) : null });
  }
  return rows;
}
function aggregate() {
  const m = {}, per = {};
  for (const [addr, w] of Object.entries(PF.data)) {
    const rows = holdingsOf(w); let tot = 0, unp = 0;
    for (const r of rows) {
      const g = m[r.key] || (m[r.key] = { key: r.key, name: r.name, issuer: r.issuer, hex: r.hex, amt: 0, px: r.px, by: {} });
      g.amt += r.amt; g.by[addr] = (g.by[addr] || 0) + r.amt;
      if (r.px != null) tot += r.amt * r.px; else unp++;
    }
    per[addr] = { rows, tot, unp };
  }
  const list = Object.values(m).map(g => Object.assign(g, { val: g.px != null ? g.amt * g.px : null })).sort((a, b) => (b.val ?? -1) - (a.val ?? -1));
  const total = list.reduce((s, g) => s + (g.val || 0), 0);
  return { list, per, total };
}
const COLS = ['#14e57c', '#f7b731', '#7fb1ff', '#4aa3ff', '#b8ff4a', '#19e6c1', '#ff9ecb', '#c49bff', '#ff8a5c'];
const colFor = (n, i) => TOKCOL[n] || COLS[(i + 3) % COLS.length];

async function pfHist(rg, amt) {
  const [cnt, step] = RNG[rg], now = Date.now() / 1000;
  const [g, r, x] = await Promise.all([amt.GRASS ? tokHist('GRASS', rg) : null, amt.RESIN ? tokHist('RESIN', rg) : null, S.xrpUsd ? xrpHist(rg) : null]);
  const pts = [];
  for (let i = 0; i < cnt; i++) {
    const t = now - (cnt - 1 - i) * step; let v = amt.XRP || 0;
    if (amt.GRASS) v += amt.GRASS * (g ? g[i].v : pxXRP('GRASS') || 0);
    if (amt.RESIN) v += amt.RESIN * (r ? r[i].v : pxXRP('RESIN') || 0);
    const xu = S.xrpUsd ? (x ? nearest(x, t) : S.xrpUsd) : 1;
    pts.push({ t, v: v * xu + (S.xrpUsd ? (amt.RLUSD || 0) : (amt.RLUSD || 0) * (pxXRP('RLUSD') || 0)) });
  }
  return pts;
}
function dayBars() {
  const days = []; const base = new Date(); base.setHours(0, 0, 0, 0);
  for (let i = 13; i >= 0; i--) { const d = new Date(base); d.setDate(d.getDate() - i); days.push({ t0: d.getTime(), lbl: d.getDate(), in: 0, out: 0, other: 0 }); }
  for (const [addr, w] of Object.entries(PF.data)) for (const x of w.tx || []) {
    const tx = x.tx || x.tx_json || {}; if (!tx.date) continue; const ms = (tx.date + 946684800) * 1000, k = days.find(d => ms >= d.t0 && ms < d.t0 + 864e5); if (!k) continue;
    if (tx.TransactionType === 'Payment') { if (tx.Account === addr && tx.Destination !== addr) k.out++; else if (tx.Destination === addr) k.in++; else k.other++; } else k.other++;
  }
  return days;
}
const pfUnit = xrp => S.xrpUsd ? usd(xrp * S.xrpUsd) : fmt(xrp, 2) + ' XRP';

function vPortfolio(v) {
  const first = !PF.at || Date.now() - PF.at > 60000;
  v.innerHTML = '<div class="glass card"><div class="skel" style="height:220px"></div></div>';
  loadPortfolioData(first).then(() => { if (S.route === 'portfolio' && document.body.contains(v)) drawPortfolio(v); });
}

function drawPortfolio(v) {
  const { list, per, total } = aggregate(), addrs = Object.keys(PF.data), px = S.xrpUsd;
  const amt = {}; list.forEach(g => { if (g.issuer === '' || ['GRASS', 'RESIN', 'RLUSD'].includes(g.name) && knownIss(g.name) === g.issuer) amt[g.name] = (amt[g.name] || 0) + g.amt; });
  const parts = list.filter(g => g.val > 0).map((g, i) => ({ n: g.name, v: g.val, c: colFor(g.name, i) })), tv = parts.reduce((s, p) => s + p.v, 0) || 1;
  const lines = addrs.reduce((s, a) => s + PF.data[a].lines.filter(l => curName(l.currency) !== 'LP').length, 0);
  const unp = list.filter(g => g.val == null).length, txn = addrs.reduce((s, a) => s + (PF.data[a].tx || []).length, 0);
  const maxW = Math.max(1, ...addrs.map(a => per[a].tot));
  const days = dayBars();
  const tiles = [['Wallets', addrs.length], ['Tokens held', list.length], ['Trust lines', lines], ['Transactions', txn + (txn >= 100 * addrs.length ? '+' : '')], ['Unpriced tokens', unp]]
    .map(([k, x]) => `<div class="stat"><small>${k}</small><b>${x}</b></div>`).join('');
  v.innerHTML = `
  <div class="glass card holo" style="padding-bottom:12px"><i class="horizon"></i>
    <div class="hud"><span class="live"><i></i>ALL WALLETS</span><span class="mono">${addrs.length} connected</span></div>
    <div class="hero2"><div class="lbl">Total portfolio value</div><div class="bal gt" id="pf-bal">${pfUnit(total)}</div><div class="chg"><span id="pf-chg"></span><small id="pf-sub">${px ? 'XRP ' + usd(px) : ''}</small></div></div>
    <div class="chartbox" id="pf-c"><div class="skel" style="position:absolute;inset:20px 4px"></div></div>${rangeTabs(PF.rg)}
  </div>
  <div class="pfk" style="margin:16px 0">${tiles}</div>
  <div class="pgrid">
    <div class="glass card"><h3>Allocation</h3>${parts.length ? `<div class="donutwrap"><div class="dring">${donut(parts)}<div class="dc"><small>TOTAL</small><b>${pfUnit(total)}</b></div></div><div class="legend">${parts.map(p => `<div class="lg1"><i style="background:${p.c}"></i><span class="sp">${esc(p.n)}</span><b>${(p.v / tv * 100).toFixed(1)}%</b></div>`).join('')}</div></div>` : '<p class="dim" style="margin:0">Nothing priced yet.</p>'}</div>
    <div class="glass card"><h3>Value by wallet</h3><div class="tkc">${addrs.map(a => `<div><div class="row" style="justify-content:space-between;margin-bottom:6px"><span>${esc(walletName(a))} <small class="dim mono">${short(a, 4)}</small></span><b>${pfUnit(per[a].tot)}</b></div><div class="hbar"><i style="width:${(per[a].tot / maxW * 100).toFixed(1)}%"></i></div></div>`).join('')}</div></div>
    <div class="glass card"><h3>Activity · 14 days <span class="row" style="gap:10px;font-size:11px;text-transform:none;letter-spacing:0"><span class="up">● in</span><span class="rt">● out</span><span class="dim">● other</span></span></h3>${barsChart(days)}</div>
    <div class="glass card"><h3>Share of total by token</h3><div class="tkc">${list.filter(g => g.val > 0).slice(0, 8).map((g, i) => `<div><div class="row" style="justify-content:space-between;margin-bottom:6px"><span class="row" style="gap:8px">${tokIcon(g.name, 22)}${esc(g.name)}</span><b>${pfUnit(g.val)}</b></div><div class="hbar"><i style="width:${(g.val / tv * 100).toFixed(1)}%;background:${colFor(g.name, i)}"></i></div></div>`).join('') || '<p class="dim" style="margin:0">No priced holdings.</p>'}</div></div>
  </div>
  <h3 class="cvt" style="margin:26px 0 12px">Market · tokens you hold</h3>
  <div class="pgrid" id="pf-mk">${['XRP', 'GRASS', 'RESIN', 'RLUSD'].filter(n => list.some(g => g.name === n)).map(n => `<div class="glass card c-${n}" data-asset="${n}" style="cursor:pointer"><div class="tkh">${tokIcon(n, 38)}<div class="sp"><b>${n}</b><div class="pl"><span class="pp">${priceTxt(n)}</span><span data-pct="${n}"></span></div></div></div><div class="spk" data-sp="${n}" style="height:60px;margin:10px 0"></div><div class="cs" data-stat="${n}">${statHTML(n)}</div></div>`).join('')}</div>
  <div class="glass card" style="margin-top:16px"><h3>All holdings</h3><div class="tblw"><table class="tbl"><thead><tr><th>Token</th><th>Amount</th><th>Price</th><th>Value</th><th>Share</th></tr></thead><tbody>${list.map(g => `<tr><td><span class="row" style="gap:10px">${tokIcon(g.name, 26)}<b>${esc(g.name)}</b></span><div class="dim" style="font-size:11px;margin-top:3px">${addrs.filter(a => g.by[a]).map(a => `<span class="chip2">${esc(walletName(a))}: ${fmt(g.by[a], 2)}</span>`).join('')}</div></td><td class="mono">${fmt(g.amt, 4)}</td><td>${g.px != null ? (g.name === 'XRP' ? priceTxt('XRP') : priceTxt(g.name)) : '—'}</td><td><b>${g.val != null ? pfUnit(g.val) : 'unpriced'}</b></td><td>${g.val ? (g.val / (total || 1) * 100).toFixed(1) + '%' : '—'}</td></tr>`).join('')}</tbody></table></div></div>
  <h3 class="cvt" style="margin:26px 0 12px">Wallets</h3>
  <div class="pgrid">${addrs.map(a => { const w = PF.data[a], pr = per[a]; return `<div class="glass card wcard"><h3>${esc(walletName(a))} ${a === S.addr ? '<span class="chip g" style="margin-left:auto">connected</span>' : '<span class="chip" style="margin-left:auto">watch only</span>'}</h3><div class="mono dim" style="font-size:12px;margin-bottom:10px">${a}</div><div class="big gt" style="font-size:30px">${pfUnit(pr.tot)}</div><div class="mute" style="margin-bottom:10px">${fmt(w.xrp, 2)} XRP · ${w.owner} objects · ${w.lines.filter(l => curName(l.currency) !== 'LP').length} trust lines${w.err ? ' · ' + esc(w.err) : ''}</div><div class="list">${pr.rows.slice(0, 6).map(r => `<div class="it">${tokIcon(r.name, 28)}<div class="sp"><b>${esc(r.name)}</b></div><span class="mono">${fmt(r.amt, 3)}</span><b style="min-width:84px;text-align:right">${r.px != null ? pfUnit(r.amt * r.px) : '—'}</b></div>`).join('')}</div><div class="row" style="margin-top:12px;gap:8px">${a === S.addr ? '' : `<button class="btn ghost sm" data-wrm="${a}">Remove</button>`}<button class="btn ghost sm" data-wcp="${a}">Copy address</button></div></div>`; }).join('')}
   <div class="glass card"><h3>Connect another wallet</h3><p class="mute" style="margin-top:0">Add any XRPL address to see it here. Watch-only: no keys needed, nothing can be sent from it.</p><div class="f"><label>Name (optional)</label><input id="pw-n" placeholder="e.g. Cold storage" autocapitalize="off" spellcheck="false"></div><div class="f"><label>Address</label><input id="pw-a" class="mono" placeholder="r…" spellcheck="false" autocapitalize="off"></div><div id="pw-e"></div><button class="btn wide" id="pw-add">Add wallet</button></div>
  </div>
  <h3 class="cvt" style="margin:26px 0 12px">Token details</h3>
  <div class="pgrid">${list.filter(g => g.name !== 'XRP').map(g => tokenCard(g, total)).join('') || '<p class="dim">No tokens held yet.</p>'}</div>`;
  /* behaviour */
  bindAssetRows(v);
  $$('[data-asset]', v).forEach(el => el.onclick = () => { S.asset = el.dataset.asset; go('asset'); });
  $$('[data-wcp]', v).forEach(b => b.onclick = e => { e.stopPropagation(); copy(b.dataset.wcp, 'Address copied'); });
  $$('[data-wrm]', v).forEach(b => b.onclick = () => { cfg.wallets = wallets().filter(w => w.addr !== b.dataset.wrm); saveCfg(); delete PF.data[b.dataset.wrm]; drawPortfolio(v); });
  $('#pw-add').onclick = () => { const a = $('#pw-a').value.trim(), n = $('#pw-n').value.trim(); if (!/^r[1-9A-HJ-NP-Za-km-z]{24,34}$/.test(a)) return $('#pw-e').innerHTML = '<div class="note bad">Enter a valid XRPL address starting with r.</div>'; if (allAddrs().includes(a)) return $('#pw-e').innerHTML = '<div class="note bad">That wallet is already connected.</div>'; wallets().push({ addr: a, name: n || '' }); saveCfg(); PF.at = 0; vPortfolio(v); };
  $$('.rng button', v).forEach(b => b.onclick = () => { PF.rg = b.dataset.rg; drawPortfolio(v); });
  loadStats();
  const box = $('#pf-c'), rg = PF.rg;
  pfHist(rg, amt).then(pts => {
    if (!document.body.contains(box)) return;
    if (!pts || !pts.length) { box.innerHTML = '<div class="dim" style="display:grid;place-items:center;height:100%">History is not available right now.</div>'; return; }
    const c = chgOf(pts), col = upCol(c), top = $('#pf-bal'), show = x => S.xrpUsd ? usd(x) : fmt(x, 2) + ' XRP';
    pts[pts.length - 1].v = S.xrpUsd ? total * S.xrpUsd : total; top.textContent = show(pts[pts.length - 1].v); const b2 = top.textContent;
    $('#pf-chg').innerHTML = pill(c) + ` <small style="color:var(--dim)">${rg === '1D' ? 'past day' : rg === '1W' ? 'past week' : 'past month'} · value of current holdings</small>`;
    bindChart(box, pts, col, p => { top.textContent = p ? show(p.v) : b2; $('#pf-sub').textContent = p ? stampOf(p.t) : (S.xrpUsd ? 'XRP ' + usd(S.xrpUsd) : ''); });
  });
}

function tokenCard(g, total) {
  const n = g.name, s = Object.assign({}, (D.st || {})[n] || {}), u = tokUsd(n), pool = S.pools[n + '/XRP'];
  if (s.mcap == null && s.supply && u != null) s.mcap = s.supply * u;
  const share = s.supply ? g.amt / s.supply * 100 : null, mine = g.val != null ? g.val / (total || 1) * 100 : null;
  const liq = pool && S.xrpUsd ? pool.r.XRP * 2 * S.xrpUsd : null;
  return `<div class="glass card c-${n === 'RESIN' || n === 'GRASS' || n === 'RLUSD' ? n : ''}" style="cursor:pointer" data-asset="${esc(n)}"><div class="tkh">${tokIcon(n, 40)}<div class="sp"><b style="font-size:18px">${esc(n)}</b><div class="dim" style="font-size:12px">${g.px != null ? 'Verified issuer' : 'Unverified issuer, not priced'}</div></div><b>${g.val != null ? pfUnit(g.val) : '—'}</b></div>
   <div style="margin-top:10px">${kv('You hold', fmt(g.amt, 4) + ' ' + esc(n))}${kv('Price', g.px != null ? priceTxt(n) : '—')}${kv('Issuer', `<span class="mono" style="font-size:10px;word-break:break-all">${esc(g.issuer)}</span>`)}${kv('Currency', esc(n))}${kv('Currency (HEX)', `<span class="mono" style="font-size:10px;word-break:break-all">${esc(g.hex)}</span>`)}${kv('Supply', s.supply != null ? fmt(s.supply, 2) : '—')}${kv('Market cap', abbr(s.mcap))}${kv('24h volume (est.)', abbr(s.vol))}${kv('Pool liquidity', liq != null ? abbr(liq) : '—')}${kv('Your share of supply', share != null ? (share < 0.0001 ? '<0.0001%' : share.toFixed(4) + '%') : '—')}${kv('Share of your portfolio', mine != null ? mine.toFixed(1) + '%' : '—')}</div></div>`;
}
