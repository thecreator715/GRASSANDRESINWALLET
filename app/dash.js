'use strict';
/* GRASS & RESIN wallet - Coinbase/Exodus-style home, assets, asset detail, charts, contacts, more sheet */

/* ---------- token coins ---------- */
function ensureDefs() {
  if (document.getElementById('tokdefs')) return;
  const d = document.createElement('div'); d.id = 'tokdefs'; d.setAttribute('aria-hidden', 'true'); d.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  d.innerHTML = `<svg width="0" height="0"><defs>
  <linearGradient id="tg-grass" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#0fd36f"/><stop offset="1" stop-color="#b8ff4a"/></linearGradient>
  <linearGradient id="tg-resin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe9ae"/><stop offset=".5" stop-color="#f7b731"/><stop offset="1" stop-color="#d8890b"/></linearGradient>
  <linearGradient id="tg-rlusd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#bfe0ff"/><stop offset=".55" stop-color="#4aa3ff"/><stop offset="1" stop-color="#2b5fe0"/></linearGradient>
  <linearGradient id="tg-xrp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7fe9ff"/><stop offset="1" stop-color="#6f86ff"/></linearGradient>
  <linearGradient id="tg-swami" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e9d5ff"/><stop offset="1" stop-color="#7c3aed"/></linearGradient>
  <linearGradient id="tg-bloom" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd1e8"/><stop offset="1" stop-color="#ec4899"/></linearGradient>
  <linearGradient id="tg-808" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd0a8"/><stop offset="1" stop-color="#ef4444"/></linearGradient>
  <linearGradient id="tg-other" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9b8cff"/><stop offset="1" stop-color="#19e6c1"/></linearGradient>
  <linearGradient id="tg-lp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#14e57c"/><stop offset="1" stop-color="#f7b731"/></linearGradient></defs></svg>`;
  document.body.append(d);
}
const TOKCOL = { XRP: '#7fb1ff', GRASS: '#14e57c', RESIN: '#f7b731', RLUSD: '#4aa3ff' };
function tokIcon(n, sz = 44) {
  ensureDefs();
  const k = n === 'GRASS' || n === 'RESIN' || n === 'XRP' || n === 'RLUSD' || n === 'SWAMI' || n === 'BLOOM' || n === '808' ? n : /^LP/.test(n) ? 'LP' : 'other';
  let g = '';
  if (k === 'GRASS') g = `<g transform="translate(22 30) scale(.3)" fill="#04200f">${LEAF.map(([a, l, w]) => `<path transform="rotate(${a})" d="${leafPath(l, w)}"/>`).join('')}</g>`;
  else if (k === 'RESIN') g = `<path d="M22 8.5C22 8.5 31.5 19 31.5 26.2a9.5 9.5 0 01-19 0C12.5 19 22 8.5 22 8.5z" fill="#5c3500" opacity=".9"/><path d="M17.5 26a4.6 4.6 0 004.3 4.5" stroke="#ffe9ae" stroke-width="2" fill="none" stroke-linecap="round" opacity=".8"/>`;
  else if (k === 'XRP') g = `<path d="M13 14l9 8 9-8M13 30l9-8 9 8" stroke="#06223a" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  else if (k === 'RLUSD') g = `<text x="22" y="29" font-size="21" font-weight="800" text-anchor="middle" fill="#04213f" font-family="Outfit,sans-serif">$</text>`;
  else if (k === 'LP') g = `<text x="22" y="27" font-size="14" font-weight="800" text-anchor="middle" fill="#04140b" font-family="Outfit,sans-serif">LP</text>`;
  else g = `<text x="22" y="27.5" font-size="15" font-weight="800" text-anchor="middle" fill="#0a1020" font-family="Outfit,sans-serif">${esc(n.slice(0, 2).toUpperCase())}</text>`;
  return `<div class="ticon" style="width:${sz}px;height:${sz}px"><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="22" fill="url(#tg-${k.toLowerCase()})"/>${g}</svg></div>`;
}

/* ---------- history (price from AMM at past ledgers; XRP from CoinGecko) ---------- */
const RNG = { '1D': [24, 3600], '1W': [28, 21600], '1M': [30, 86400] };
const H = { c: {}, p: {} };
function cached(key, ttl, fn) {
  const c = H.c[key]; if (c && Date.now() - c.t < ttl) return Promise.resolve(c.v);
  if (H.p[key]) return H.p[key];
  return H.p[key] = fn().then(v => { if (v) H.c[key] = { t: Date.now(), v }; delete H.p[key]; return v; }, () => { delete H.p[key]; return null; });
}
function tokHist(n, rg) {
  if (!S.seq || !S.pools[n + '/XRP']) return Promise.resolve(null);
  return cached('t' + n + rg, 300000, async () => {
    const [cnt, step] = RNG[rg], now = Date.now() / 1000, out = new Array(cnt).fill(null), seq = S.seq;
    let next = 0;
    const work = async () => { while (next < cnt - 1) { const i = next++, back = (cnt - 1 - i) * step; try { const r = await rpc('amm_info', { asset: assetObj(A(n)), asset2: assetObj(A('XRP')), ledger_index: Math.max(1, seq - Math.round(back / 3.6)) }); const p = parsePool(r.amm); if (p.r.XRP && p.r[n]) out[i] = p.r.XRP / p.r[n]; } catch { } } };
    await Promise.all([work(), work(), work(), work(), work(), work()]);
    out[cnt - 1] = pxXRP(n);
    const good = out.filter(x => x != null).length; if (good < 3) return null;
    let last = out.find(x => x != null); for (let i = 0; i < cnt; i++) { if (out[i] == null) out[i] = last; else last = out[i]; }
    return out.map((v, i) => ({ t: now - (cnt - 1 - i) * step, v }));
  });
}
function xrpHist(rg) {
  return cached('x' + rg, 300000, async () => {
    const j = await getJSON(`https://api.coingecko.com/api/v3/coins/ripple/market_chart?vs_currency=usd&days=${{ '1D': 1, '1W': 7, '1M': 30 }[rg]}`);
    const a = j.prices || []; if (a.length < 3) return null; const k = Math.ceil(a.length / 60);
    return a.filter((_, i) => i % k === 0 || i === a.length - 1).map(([t, v]) => ({ t: t / 1000, v }));
  });
}
const nearest = (pts, t) => { let b = pts[0], d = Infinity; for (const p of pts) { const e = Math.abs(p.t - t); if (e < d) { d = e; b = p; } } return b.v; };
async function portHist(rg) {
  const P = portfolio(), [cnt, step] = RNG[rg], now = Date.now() / 1000;
  const [g, r, x] = await Promise.all([tokHist('GRASS', rg), tokHist('RESIN', rg), S.xrpUsd ? xrpHist(rg) : null]);
  const lpv = P.lps.reduce((s, l) => s + (l.val || 0), 0), fixed = S.xrp + lpv;
  const gA = bal(A('GRASS')), rA = bal(A('RESIN'));
  const pts = []; for (let i = 0; i < cnt; i++) {
    const t = now - (cnt - 1 - i) * step; let v = fixed;
    if (g) v += gA * g[i].v; else { const p = pxXRP('GRASS'); if (p) v += gA * p; }
    if (r) v += rA * r[i].v; else { const p = pxXRP('RESIN'); if (p) v += rA * p; }
    pts.push({ t, v: S.xrpUsd ? v * (x ? nearest(x, t) : S.xrpUsd) : v });
  }
  if (S.xrpUsd) pts[cnt - 1].v = P.total * S.xrpUsd;
  return pts;
}

/* ---------- charts ---------- */
let cid = 0;
function lineChart(pts, color) {
  const id = 'lc' + (++cid), W = 600, Hh = 230, pad = 18, vs = pts.map(p => p.v), mn = Math.min(...vs), mx = Math.max(...vs), sp = (mx - mn) || Math.abs(mx) * .02 || 1;
  const X = i => pts.length < 2 ? 0 : i / (pts.length - 1) * W, Y = v => pad + (1 - (v - mn) / sp) * (Hh - pad * 2 - 6);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p.v).toFixed(1)).join('');
  return `<svg viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="none"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".32"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
  ${[.25,.5,.75].map(f => `<line x1="0" x2="${W}" y1="${Hh * f}" y2="${Hh * f}" stroke="rgba(255,255,255,.06)" stroke-dasharray="3 7" vector-effect="non-scaling-stroke"/>`).join('')}<path d="${d}L${W} ${Hh}L0 ${Hh}Z" fill="url(#${id})"/><path d="${d}" fill="none" stroke="${color}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>
  <i class="pulse" style="top:${(Y(pts[pts.length - 1].v) / Hh * 100).toFixed(1)}%;background:${color};color:${color}"></i><div class="cl" hidden></div><div class="cd" hidden style="background:${color}"></div>`;
}
function bindChart(box, pts, color, onMove) {
  box.innerHTML = lineChart(pts, color);
  const vs = pts.map(p => p.v), mn = Math.min(...vs), mx = Math.max(...vs), sp = (mx - mn) || Math.abs(mx) * .02 || 1, cl = $('.cl', box), cd = $('.cd', box);
  const at = e => {
    const r = box.getBoundingClientRect(), f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), i = Math.round(f * (pts.length - 1)), p = pts[i];
    const y = (18 + (1 - (p.v - mn) / sp) * (230 - 36 - 6)) / 230 * r.height; cl.hidden = cd.hidden = false;
    cl.style.left = i / (pts.length - 1) * 100 + '%'; cd.style.left = i / (pts.length - 1) * 100 + '%'; cd.style.top = y + 'px'; onMove(p);
  };
  const off = () => { cl.hidden = cd.hidden = true; onMove(null); };
  box.onpointermove = at; box.onpointerdown = at; box.onpointerleave = off; box.onpointerup = e => { if (e.pointerType !== 'mouse') off(); };
}
function spark(pts, color) {
  if (!pts || pts.length < 2) return '';
  const vs = pts.map(p => p.v), mn = Math.min(...vs), mx = Math.max(...vs), sp = (mx - mn) || Math.abs(mx) * .02 || 1;
  const d = pts.map((p, i) => (i ? 'L' : 'M') + (i / (pts.length - 1) * 84).toFixed(1) + ' ' + (4 + (1 - (p.v - mn) / sp) * 26).toFixed(1)).join('');
  return `<svg viewBox="0 0 84 34" width="100%" height="100%" preserveAspectRatio="none"><path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
}
const chgOf = pts => pts && pts.length > 1 && pts[0].v ? (pts[pts.length - 1].v - pts[0].v) / pts[0].v : null;
const pill = c => c == null ? '' : `<span class="pill ${c > 0.00005 ? 'up' : c < -0.00005 ? 'down' : 'flat'}">${c > 0.00005 ? '▲' : c < -0.00005 ? '▼' : ''} ${Math.abs(c * 100).toFixed(2)}%</span>`;
const upCol = c => c != null && c < 0 ? '#ff5d73' : '#14e57c';
const stampOf = t => new Date(t * 1000).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const rangeTabs = cur => `<div class="rng">${Object.keys(RNG).map(k => `<button data-rg="${k}" class="${cur === k ? 'on' : ''}">${k}</button>`).join('')}</div>`;

/* ---------- donut ---------- */
function donut(parts) {
  const tot = parts.reduce((s, p) => s + p.v, 0) || 1, R = 68, C = 2 * Math.PI * R; let off = 0;
  const segs = parts.map(p => { const len = Math.max(0, C * p.v / tot - 2); const s = `<circle r="${R}" cx="90" cy="90" fill="none" stroke="${p.c}" stroke-width="20" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" transform="rotate(-90 90 90)" stroke-linecap="round"/>`; off += C * p.v / tot; return s; }).join('');
  return `<svg width="170" height="170" viewBox="0 0 180 180"><circle r="${R}" cx="90" cy="90" fill="none" stroke="rgba(255,255,255,.06)" stroke-width="20"/>${segs}</svg>`;
}
function barsChart(days) {
  const W = 560, Hh = 170, pad = 8, bw = (W - pad) / days.length, mx = Math.max(1, ...days.map(d => d.in + d.out + d.other));
  const bars = days.map((d, i) => {
    let y = Hh - 24, out = ''; const x = pad + i * bw + bw * .2, w = bw * .6;
    for (const [k, c] of [['in', 'url(#ab1)'], ['out', 'url(#ab2)'], ['other', 'url(#ab3)']]) { const h = d[k] / mx * (Hh - 44); if (h > 0) { y -= h; out += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${c}"/>`; } }
    return out + `<text x="${x + w / 2}" y="${Hh - 6}" fill="#5d7a6b" font-size="10" text-anchor="middle">${d.lbl}</text>`;
  }).join('');
  return `<svg viewBox="0 0 ${W} ${Hh}" width="100%"><defs><linearGradient id="ab1" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#14e57c"/><stop offset="1" stop-color="#b8ff4a"/></linearGradient><linearGradient id="ab2" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#d8890b"/><stop offset="1" stop-color="#ffe29a"/></linearGradient><linearGradient id="ab3" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#4d6b5d"/><stop offset="1" stop-color="#8fab9d"/></linearGradient></defs>${bars}</svg>`;
}

/* ---------- shared pieces ---------- */
const D = { rg: '1D', q: '' };
const dispV = v => S.xrpUsd ? usd(v) : fmt(v, 2) + ' XRP';
function quickActions(kind) {
  const a = [['send', 'send', 'Send', 'p'], ['receive', 'receive', 'Receive', ''], ['pools', 'pools', 'Swap', 'r'], ['earn', 'earn', 'Earn', ''], ['airdrop', 'airdrop', 'Airdrop', ''], ['portfolio', 'portfolio', 'Portfolio', ''], ['nfts', 'nfts', 'NFTs', '']];
  return `<div class="actions ${kind || ''}">${a.map(([id, ic, l, c]) => `<button class="act ${c}" data-act="${id}" title="${l}" aria-label="${l}"><i>${svgI(ic)}</i>${l}</button>`).join('')}</div>`;
}
function bindActions(v) {
  $$('[data-act]', v).forEach(b => b.onclick = () => { const id = b.dataset.act; if (id === 'earn') { PP.tab = 'add'; go('pools'); } else go(id); });
  $$('[data-go]', v).forEach(b => b.onclick = () => go(b.dataset.go));
}
/* ---------- quick asset buttons: send / receive / trade / set or remove trust line ---------- */
const lineOf = n => S.lines.find(l => curName(l.currency) === n && (!cfg.issuers[n] || l.account === cfg.issuers[n]));
function assetBtns(n) {
  const tl = n === 'XRP' ? '' : lineOf(n) ? `<button class="qa" data-qa="untrust" data-n="${n}">✕ Trustline</button>` : `<button class="qa g" data-qa="trust" data-n="${n}">＋ Trustline</button>`;
  return `<div class="qb"><button class="qa p" data-qa="send" data-n="${n}">↑ Send</button><button class="qa" data-qa="receive" data-n="${n}">↓ Receive</button><button class="qa r" data-qa="trade" data-n="${n}">⇄ Trade</button>${tl}</div>`;
}
function trustTx(n, remove) {
  const iss = n === 'RLUSD' ? (cfg.issuers.RLUSD || RLUSD_ISS) : cfg.issuers[n], l = lineOf(n), cur = l ? l.currency : curHex(n), is = l ? l.account : iss;
  if (!is) { toast(`Set the ${n} issuer in Settings first`, 'bad'); return; }
  if (remove && l && Number(l.balance) !== 0) { toast(`Send or swap your ${n} first: the balance must be 0 to remove the trust line`, 'bad'); return; }
  runTx(remove ? `Remove ${n} trust line` : `Add ${n} trust line`, [['Token', esc(n)], ['Issuer', `<span class="mono" style="font-size:12px">${is}</span>`], remove ? ['Result', `Frees the ${S.reserve.inc} XRP reserve`] : ['Reserve', `${S.reserve.inc} XRP held while it exists`]],
    { TransactionType: 'TrustSet', Account: S.addr, LimitAmount: { currency: cur, issuer: is, value: remove ? '0' : '1000000000' }, Flags: 0x00020000 });
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-qa]'); if (!b) return; e.stopPropagation(); e.preventDefault();
  const n = b.dataset.n, k = b.dataset.qa;
  if (k === 'send') { S.sendPre = n; go('send'); } else if (k === 'receive') go('receive');
  else if (k === 'trade') { const pk = S.pools[n + '/XRP'] ? n + '/XRP' : n === 'XRP' ? 'GRASS/XRP' : Object.keys(S.pools).find(x => S.pools[x] && x.split('/').includes(n)); if (pk) PP.pair = pk; PP.tab = 'swap'; PP.dir = 0; go('pools'); }
  else if (k === 'trust') trustTx(n, false); else if (k === 'untrust') trustTx(n, true);
}, true);

function assetRows(P, filter = '') {
  const px = S.xrpUsd, f = filter.trim().toLowerCase();
  const rows = P.rows.filter(r => !f || r.name.toLowerCase().includes(f));
  const rowH = r => {
    const price = r.px != null ? (px ? usd(r.px * px) : fmt(r.px, 6) + ' XRP') : '';
    return `<div class="arow" data-asset="${esc(r.name)}">${tokIcon(r.name)}<div class="nm"><b>${esc(r.name)}</b><small>${fmt(r.amount, 4)} ${esc(r.name)}${price ? ' · ' + price : ''}</small></div><div class="spk" data-sp="${esc(r.name)}"></div><div class="vv"><b>${r.val != null ? dispV(px ? r.val * px : r.val) : '—'}</b><small data-pct="${esc(r.name)}"></small></div></div>`;
  };
  const lps = P.lps.filter(l => !f || l.name.toLowerCase().includes(f)).map(l => `<div class="arow" data-go="pools">${tokIcon(l.name)}<div class="nm"><b>${esc(l.name)}</b><small>${(l.share * 100).toFixed(3)}% of pool · earning fees</small></div><div class="vv"><b>${l.val != null ? dispV(px ? l.val * px : l.val) : '—'}</b><small>${Object.entries(l.amounts).map(([k, a]) => fmt(a, 2) + ' ' + k).join(' + ')}</small></div></div>`).join('');
  return rows.map(rowH).join('') + lps || '<p class="dim" style="padding:10px 4px">No matching assets.</p>';
}
function bindAssetRows(v) {
  for (const n of ['XRP', ...TOK]) { const els = $$(`[data-tk="${n}"]`); if (els.length) (n === 'XRP' ? xrpHist('1D') : tokHist(n, '1D')).then(pts => { const c = chgOf(pts); if (c != null) els.forEach(e => { e.textContent = (c >= 0 ? '▲ ' : '▼ ') + Math.abs(c * 100).toFixed(2) + '%'; e.className = c >= 0 ? 'up' : 'down'; }); }); }
  $$('[data-ht]', v).forEach(b => b.onclick = () => { cfg.homeTab = b.dataset.ht; saveCfg(); render(); });
  $$('[data-cv]', v).forEach(b => b.onclick = () => { cfg.coinView = b.dataset.cv; saveCfg(); render(); });
  $$('[data-asset]', v).forEach(r => r.onclick = () => { S.asset = r.dataset.asset; go('asset'); });
  $$('.arow[data-go]', v).forEach(r => r.onclick = () => go(r.dataset.go));
  for (const n of ['XRP', ...TOK]) {
    const sp = $(`[data-sp="${n}"]`, v), pc = $(`[data-pct="${n}"]`, v); if (!sp) continue;
    (n === 'XRP' ? xrpHist('1D') : tokHist(n, '1D')).then(pts => { if (!pts || !document.body.contains(sp)) return; const c = chgOf(pts); sp.innerHTML = spark(pts, n === 'RESIN' ? '#f7b731' : upCol(c)); if (pc) pc.innerHTML = pill(c); });
  }
}
const abbr = n => n == null || isNaN(n) ? '—' : n >= 1e9 ? '$' + (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? '$' + (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? '$' + (n / 1e3).toFixed(1) + 'K' : '$' + n.toFixed(2);
const tokUsd = n => { const p = pxXRP(n); return p != null && S.xrpUsd ? p * S.xrpUsd : n === 'XRP' ? D.st?.XRP?.price ?? null : null; };
const priceTxt = n => { const u = tokUsd(n); if (u != null) return u >= 1 ? usd(u) : '$' + u.toFixed(u < 0.01 ? 6 : 4); const p = pxXRP(n); return p != null ? fmt(p, 5) + ' XRP' : '—'; };
const statHTML = n => { const s = Object.assign({}, (D.st || {})[n] || {}); if (s.mcap == null && s.supply && tokUsd(n) != null) s.mcap = s.supply * tokUsd(n); const p = S.pools && S.pools[n + '/XRP'], tvl = p && p.r && p.r.XRP != null && S.xrpUsd ? 2 * Number(p.r.XRP) * S.xrpUsd : null, iss = (cfg.issuers || {})[n];
  return `<span>Vol <b>${abbr(s.vol)}</b></span><span>MCap <b>${abbr(s.mcap)}</b></span><span class="cx">Supply <b>${s.supply ? abbr(s.supply).replace('$', '') : '—'}</b></span><span class="cx">Pool <b>${n === 'XRP' ? '—' : abbr(tvl)}</b></span><span class="cx">${n === 'XRP' ? 'Network' : 'Issuer'} <b>${n === 'XRP' ? 'XRPL' : iss ? iss.slice(0, 5) + '…' + iss.slice(-4) : '—'}</b></span>`; };
function coinCards(P) {
  const px = S.xrpUsd, grid = cfg.coinView !== 'list', tab = ['core', 'more', 'third'].includes(cfg.homeTab) ? cfg.homeTab : 'core';
  const names = tab === 'more' ? XT : ['XRP', 'RLUSD', 'GRASS', 'RESIN'];
  const third = P.rows.filter(r => r.other && Number(r.amount) > 0);
  const tb = (k, t) => `<button data-ht="${k}" class="${tab === k ? 'on' : ''}">${t}</button>`;
  const head = `<div class="cvh"><h3 class="cvt">Balances</h3><div class="seg" id="cv-tabs">${tb('core', 'Main')}${tb('more', 'Platform')}${tb('third', 'Third-party' + (third.length ? ' · ' + third.length : ''))}</div><input id="cv-q" class="inp cvq" placeholder="Search tokens" value="${esc(D.q || '')}"><div class="seg" id="cv-seg"><button data-cv="list" class="${grid ? '' : 'on'}" aria-label="List view">☰ List</button><button data-cv="grid" class="${grid ? 'on' : ''}" aria-label="Grid view">▦ Grid</button></div></div>`;
  const item = n => { const r = P.rows.find(x => x.name === n) || { amount: 0, val: null }, v = r.val != null ? dispV(px ? r.val * px : r.val) : '—';
    return grid ? `<div class="coin c-${n}" data-nm="${esc(n)}" data-asset="${n}"><div class="ch1">${tokIcon(n, 34)}<b>${n}</b></div><div class="pl"><span class="pp">${priceTxt(n)}</span><span data-pct="${n}"></span></div><div class="ca mono">${fmt(r.amount, 2)}</div><div class="cv">${v}</div><div class="cs" data-stat="${n}">${statHTML(n)}</div><div class="spk" data-sp="${n}"></div>${assetBtns(n)}</div>`
      : `<div class="crow" data-nm="${esc(n)}" data-asset="${n}">${tokIcon(n, 42)}<div class="cn"><b>${n}</b><div class="pl"><span class="pp">${priceTxt(n)}</span><span data-pct="${n}"></span></div><div class="cs" data-stat="${n}">${statHTML(n)}</div></div><div class="cr"><b>${v}</b><span class="dim mono" style="font-size:13px">${fmt(r.amount, 4)}</span><div class="spk2" data-sp="${n}"></div></div>${assetBtns(n)}</div>`; };
  const btn3 = n => `<div class="qb"><button class="qa p" data-q3="send" data-n="${esc(n)}">↑ Send</button><button class="qa" data-q3="receive" data-n="${esc(n)}">↓ Receive</button></div>`;
  const item3 = r => { const v = r.val != null ? dispV(px ? r.val * px : r.val) : '—', iss = r.issuer ? short(r.issuer, 5) : '';
    return grid ? `<div class="coin c-other" data-nm="${esc(r.name)}"><div class="ch1">${tokIcon(r.name, 34)}<b>${esc(r.name)}</b></div><div class="ca mono">${fmt(r.amount, 4)}</div><div class="cv">${v}</div><div class="cs"><span class="cx" style="display:inline">Issuer <b class="mono">${iss}</b></span></div>${btn3(r.name)}</div>`
      : `<div class="crow" data-nm="${esc(r.name)}">${tokIcon(r.name, 42)}<div class="cn"><b>${esc(r.name)}</b><div class="cs"><span>Issuer <b class="mono">${iss}</b></span></div></div><div class="cr"><b>${v}</b><span class="dim mono" style="font-size:13px">${fmt(r.amount, 4)}</span></div>${btn3(r.name)}</div>`; };
  const body = tab === 'third' ? (third.length ? third.map(item3).join('') : '<p class="dim" style="padding:14px">No third-party tokens in this wallet yet. Tokens you hold that are not part of the platform appear here.</p>') : names.map(item).join('');
  return head + `<div class="${grid ? 'coins' : 'clist glass'}${tab === 'third' ? ' tp' : ''}">${body}</div>`;
}
document.addEventListener('input', e => { if (e.target.id !== 'cv-q') return; D.q = e.target.value; cvFilter(); });
function cvFilter() { const q = (D.q || '').trim().toLowerCase(); document.querySelectorAll('.coins > [data-nm], .clist > [data-nm]').forEach(el => { el.style.display = !q || el.dataset.nm.toLowerCase().includes(q) ? '' : 'none'; }); }
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-q3]'); if (!b) return; e.stopPropagation(); if (b.dataset.q3 === 'send') { S.sendPre = b.dataset.n; go('send'); } else go('receive'); }, true);
/* 24h volume (est., from the pool account's XRP movement) and market cap (issued supply x price) */
D.st = D.st || { GRASS: { supply: 237780000 }, RESIN: { supply: 11999997.07152 } }; D.stAt = 0;
async function loadStats() {
  if (Date.now() - D.stAt < 120000 || !S.addr) return; D.stAt = Date.now();
  const put = (n, o) => { D.st[n] = Object.assign(D.st[n] || {}, o); const el = document.querySelector(`[data-stat="${n}"]`); if (el) el.innerHTML = statHTML(n); document.querySelectorAll(`.pp`).forEach(() => { }); };
  try { const j = await getJSON('https://api.coingecko.com/api/v3/simple/price?ids=ripple&vs_currencies=usd&include_24hr_vol=true&include_market_cap=true'); if (j.ripple) put('XRP', { price: j.ripple.usd, vol: j.ripple.usd_24h_vol, mcap: j.ripple.usd_market_cap }); } catch { }
  for (const n of TOK) (async () => {
    const iss = cfg.issuers[n]; if (!iss) return; const up = S.xrpUsd || 0, u = tokUsd(n) || 0;
    try { const g = await rpc('gateway_balances', { account: iss, ledger_index: 'validated' }); const ob = g.obligations || {}; const key = Object.keys(ob).find(k => k === curHex(n) || k === n); if (key) put(n, { supply: Number(ob[key]), mcap: Number(ob[key]) * u }); } catch { }
    try {
      const p = S.pools[n + '/XRP']; if (!p || !up) return; const t = await rpc('account_tx', { account: p.acct, limit: 200, ledger_index_min: -1, ledger_index_max: -1 }); const since = Date.now() - 864e5; let drops = 0;
      for (const x of t.transactions || []) { const tx = x.tx || x.tx_json || {}, ms = ((tx.date || 0) + 946684800) * 1000; if (tx.date && ms < since) continue; const meta = x.meta || {}; for (const an of meta.AffectedNodes || []) { const m = an.ModifiedNode; if (m && m.LedgerEntryType === 'AccountRoot' && m.FinalFields?.Account === p.acct && m.PreviousFields?.Balance != null) drops += Math.abs(Number(m.FinalFields.Balance) - Number(m.PreviousFields.Balance)); } }
      put(n, { vol: drops / 1e6 * up });
    } catch { }
  })();
}
function countUp(el, to, txt) {
  const from = D.lastCur == null ? 0 : D.lastCur; D.lastCur = to; if (!(to > 0) || Math.abs(from - to) < 1e-9) return;
  const t0 = performance.now(), dur = 900;
  const step = t => { if (!document.body.contains(el)) return; const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = k < 1 ? dispV(from + (to - from) * e) : txt; if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function checklist() {
  const lines = n => cfg.issuers[n] && S.lines.some(l => l.currency === curHex(n) && l.account === cfg.issuers[n]);
  const acted = parseAll().some(t => t.type === 'OfferCreate' || /^AMM/.test(t.type));
  const it = [['Activate your wallet', 'Send at least ' + S.reserve.base + ' XRP to your address', S.funded, 'receive'], ['Add the GRASS trust line', 'So you can hold GRASS', lines('GRASS'), 'receive'], ['Add the RESIN trust line', 'So you can hold RESIN', lines('RESIN'), 'receive'], ['Back up your seed', 'Write it down or save the seed QR', !!cfg.backedUp, 'backup'], ['Make your first swap or deposit', 'Trade or earn fees in a pool', acted, 'pools']];
  const done = it.filter(x => x[2]).length; if (done === it.length) return '';
  return `<div class="glass card chkc" style="margin-bottom:16px"><h3>Get started <span class="chip a">${done} / ${it.length}</span></h3><div class="pbar" style="margin:-4px 0 8px"><i style="width:${done / it.length * 100}%"></i></div>${it.map(([t, s, ok, r]) => `<div class="check ${ok ? 'done' : ''}" ${ok ? '' : `data-go="${r}" style="cursor:pointer"`}><span class="ck">${ok ? '✓' : ''}</span><div class="sp"><b>${t}</b><div class="dim" style="font-size:12px">${s}</div></div>${ok ? '' : '<span class="dim">›</span>'}</div>`).join('')}</div>`;
}

/* ---------- HOME ---------- */
function vDash(v) {
  const P = portfolio(), px = S.xrpUsd, tv = P.total, pars = parseAll();
  const days = []; for (let i = 13; i >= 0; i--) { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i); days.push({ t: d.getTime() / 1000, in: 0, out: 0, other: 0, lbl: d.getDate() }); }
  for (const t of pars) { const d = days.find(d => t.date >= d.t && t.date < d.t + 86400); if (d) d[t.dir === 'in' ? 'in' : t.dir === 'out' ? 'out' : 'other']++; }
  const parts = P.rows.filter(r => r.val > 0).map(r => ({ n: r.name, v: r.val, c: TOKCOL[r.name] || '#9b8cff' })).concat(P.lps.filter(l => l.val > 0).map(l => ({ n: l.name, v: l.val, c: '#19e6c1' })));
  const cur = px ? tv * px : tv, baseTxt = S.funded || tv ? dispV(cur) : '$0.00';
  const tk = ['XRP', 'GRASS', 'RESIN', 'RLUSD'].map(n => { const p = pxXRP(n); return `<span class="tki"><b>${n}</b> ${p != null ? (px ? usd(p * px) : fmt(p, 5) + ' XRP') : '—'} <em data-tk="${n}"></em></span>`; }).join('<i class="tkd">◆</i>') + `<i class="tkd">◆</i><span class="tki"><b>LEDGER</b> ${S.seq ? '#' + S.seq.toLocaleString() : '—'}</span><i class="tkd">◆</i><span class="tki"><b>POOLS</b> ${Object.values(S.pools).filter(Boolean).length}</span><i class="tkd">◆</i>`;
  const others = { rows: [], lps: P.lps };
  v.innerHTML = `<div class="dashfit">
  <div class="ticker"><div class="tkr">${tk}${tk}</div></div>
  <div class="grid g12" style="align-items:start">
   <div>
    <div class="glass card holo" style="padding-bottom:10px"><i class="horizon"></i>
      <div class="hud"><span class="live"><i></i>MAINNET LIVE</span><span class="mono">${S.addr ? short(S.addr, 4) : ''}</span></div>
      <div class="hero2 herorow"><div class="hl"><div class="lbl">Portfolio balance</div><div class="bal gt" id="bal">${baseTxt}</div>
      <div class="chg"><span id="chgp"></span><small id="chgs">${px ? 'XRP ' + usd(px) : ''}</small></div></div></div>
      <div class="chartbox" id="pc"><div class="skel" style="position:absolute;inset:20px 4px"></div></div>${quickActions('dock')}${rangeTabs(D.rg)}
    </div>
    ${coinCards(P)}
    ${others.rows.length || others.lps.length ? `<div class="glass card"><h3>Other holdings <button class="btn ghost sm" data-go="assets">See all</button></h3>${assetRows(others)}</div>` : `<div class="allbtn" style="text-align:center;margin:-2px 0 6px"><button class="btn ghost sm" data-go="assets">All assets &amp; markets ›</button></div>`}
   </div>
   <div class="grid" style="gap:16px">
    <div class="glass card"><h3>Allocation</h3>${parts.length ? `<div class="donutwrap"><div class="dring">${donut(parts)}<div class="dc"><small>TOTAL</small><b>${dispV(cur)}</b></div></div><div class="legend">${parts.map(p => `<div class="lg1"><i style="background:${p.c}"></i><span class="sp">${esc(p.n)}</span><b>${(p.v / tv * 100).toFixed(1)}%</b></div>`).join('')}</div></div>` : '<p class="dim" style="margin:0">Nothing priced yet. Fund the wallet and add trust lines for GRASS and RESIN.</p>'}</div>
    <div class="grid" style="gap:12px;grid-template-columns:1fr 1fr"><div class="stat"><small>Spendable XRP</small><b>${fmt(spendable(), 2)}</b></div><div class="stat"><small>Reserved</small><b>${fmt(S.reserve.base + S.reserve.inc * S.owner, 2)} XRP</b></div><div class="stat"><small>Trust lines</small><b>${S.lines.length}</b></div><div class="stat"><small>Wallet</small><b class="mono" id="addrchip" style="cursor:pointer;font-size:14px">${short(S.addr, 4)} ⧉</b></div></div>
    <div class="glass card"><h3>Activity · 14 days <span class="row" style="gap:10px;font-size:11px;text-transform:none;letter-spacing:0"><span class="up">● in</span><span class="rt">● out</span><span class="dim">● other</span></span></h3>${barsChart(days)}</div>
    <div class="glass card"><h3>Recent activity <button class="btn ghost sm" data-go="activity">See all</button></h3>${activityRows(pars.slice(0, 3))}</div>
    ${checklist()}
   </div>
  </div></div>`;
  loadStats(); bindActions(v); bindAssetRows(v); $('#addrchip').onclick = () => copy(S.addr, 'Address copied');
  $$('.rng button', v).forEach(b => b.onclick = () => { D.rg = b.dataset.rg; vDash(v); });
  const box = $('#pc'), rg = D.rg;
  portHist(rg).then(pts => {
    if (!document.body.contains(box)) return;
    if (!pts || !(Math.max(...pts.map(p => p.v)) > 0)) { box.innerHTML = '<div class="dim" style="display:grid;place-items:center;height:100%;text-align:center;padding:0 24px">Your balance chart appears here once the wallet is funded and live prices load.</div>'; return; }
    const c = chgOf(pts), col = upCol(c), top = $('#bal'), base = baseTxt; countUp(top, cur, baseTxt);
    $('#chgp').innerHTML = pill(c) + ` <small style="color:var(--dim)">${rg === '1D' ? 'past day' : rg === '1W' ? 'past week' : 'past month'} · value of current holdings</small>`;
    bindChart(box, pts, col, p => { top.textContent = p ? dispV(p.v) : base; $('#chgs').textContent = p ? stampOf(p.t) : (px ? 'XRP ' + usd(px) : ''); });
  });
}

/* ---------- ASSETS (markets) ---------- */
function vAssets(v) {
  const P = portfolio(), px = S.xrpUsd;
  const mk = Object.entries(S.pools).filter(([, p]) => p).map(([k, p]) => { const [x, y] = k.split('/'); const tvl = (pxXRP(x) != null && pxXRP(y) != null) ? p.r[x] * pxXRP(x) + p.r[y] * pxXRP(y) : null; return { k, x, y, p, tvl, price: p.r[y] / p.r[x] }; });
  v.innerHTML = `  <div class="glass card"><h3>Total value <b style="font-size:20px;text-transform:none;letter-spacing:0;color:var(--ink)">${dispV(px ? P.total * px : P.total)}</b></h3><div class="f" style="margin-bottom:6px"><input id="as-q" placeholder="Search assets" value="${esc(D.q)}"></div><div id="as-list">${assetRows(P, D.q)}</div></div>
  <div class="glass card" style="margin-top:16px"><h3>Markets · XRPL AMM pools</h3>${mk.length ? `<div class="tw"><table><tr><th>Pair</th><th>Price</th><th>Liquidity</th><th></th></tr>${mk.map(m => `<tr><td><b>${m.x} / ${m.y}</b></td><td class="mono" style="white-space:nowrap">${fmt(m.price, 4)} ${m.y}</td><td class="mono">${m.tvl != null ? dispV(px ? m.tvl * px : m.tvl) : '—'}</td><td><button class="btn sm" data-pair="${m.k}">Trade</button></td></tr>`).join('')}</table></div>` : '<p class="dim" style="margin:0">No pools found yet. Set the GRASS and RESIN issuers in Settings, or create a pool from Swap &amp; Earn.</p>'}</div>`;
  bindAssetRows(v); bindActions(v);
  $('#as-q').oninput = e => { D.q = e.target.value; $('#as-list').innerHTML = assetRows(P, D.q); bindAssetRows($('#as-list')); };
  $$('[data-pair]', v).forEach(b => b.onclick = () => { PP.pair = b.dataset.pair; go('pools'); });
}

/* ---------- ASSET DETAIL ---------- */
function tokenFacts(n) {
  const s = Object.assign({}, (D.st || {})[n] || {}); if (s.mcap == null && s.supply && tokUsd(n) != null) s.mcap = s.supply * tokUsd(n);
  return kv('Currency', esc(n)) + kv('Currency (HEX)', `<span class="mono" style="font-size:10px;word-break:break-all">${curHex(n)}</span>`) + kv('Supply', s.supply != null ? fmt(s.supply, 2) : '—') + kv('Market cap', abbr(s.mcap)) + kv('24h volume (est.)', abbr(s.vol));
}
function vAsset(v) {
  const n = S.asset || 'XRP', P = portfolio(), r = P.rows.find(x => x.name === n) || { name: n, amount: 0, px: n === 'XRP' ? 1 : pxXRP(n), val: null }, px = S.xrpUsd;
  const unit = x => px ? usd(x * px) : fmt(x, 6) + ' XRP', pool = S.pools[n + '/XRP'], mine = pool ? lpBal(pool) : 0;
  const hist = parseAll().filter(t => t.amt && t.amt.cur === n).slice(0, 8);
  v.innerHTML = `<button class="back" id="ab">‹ Back</button>
  <div class="grid g12" style="align-items:start"><div>
   <div class="glass card" style="padding-bottom:10px"><div class="tok" style="margin-bottom:6px">${tokIcon(n, 48)}<div><b style="font-size:20px">${esc(n)}</b><div class="dim" style="font-size:13px">${n === 'XRP' ? 'XRP Ledger native asset' : n === 'GRASS' ? 'GRASS token' : n === 'RESIN' ? 'RESIN token' : 'XRPL token'}</div></div></div>
    <div class="bal ${n === 'RESIN' ? 'rt' : 'gt'}" id="ap">${r.px != null ? unit(r.px) : '—'}</div><div class="chg"><span id="achg"></span><small id="asub"></small></div>
    <div class="chartbox" id="ac"><div class="skel" style="position:absolute;inset:20px 4px"></div></div>${rangeTabs(D.rg)}</div>
   <div class="glass card" style="margin-top:14px">${assetBtns(n)}</div>
   <div class="actions" style="margin-top:14px;display:none">${[['send', 'send', 'Send', 'p'], ['receive', 'receive', 'Receive', ''], ['pools', 'pools', 'Swap', 'r'], ['earn', 'earn', 'Earn', '']].map(([id, ic, l, c]) => `<button class="act ${c}" data-aa="${id}"><i>${svgI(ic)}</i>${l}</button>`).join('')}</div>
   <div class="glass card"><h3>Your activity</h3>${hist.length ? activityRows(hist) : '<p class="dim" style="margin:0">No ' + esc(n) + ' activity yet.</p>'}</div><div id="adv-l"></div></div>
   <div class="grid" style="gap:16px">
    <div class="glass card"><h3>Your balance</h3><div class="big ${n === 'RESIN' ? 'rt' : 'gt'}" style="font-size:34px">${fmt(r.amount, 4)} <span style="font-size:18px">${esc(n)}</span></div><div class="mute">${r.val != null ? dispV(px ? r.val * px : r.val) : '—'}</div></div>
    <div class="glass card"><h3>About ${esc(n)}</h3>${kv('Price', r.px != null ? (fmt(r.px, 6) + ' XRP' + (px ? ' · ' + usd(r.px * px) : '')) : '—')}${n !== 'XRP' ? tokenFacts(n) : ''}${n !== 'XRP' ? kv('Issuer', `<span class="mono" style="font-size:11px">${esc(cfg.issuers[n] || (S.lines.find(l => curName(l.currency) === n) || {}).account || '—')}</span>`) : ''}${pool ? kv('Pool liquidity', `${fmt(pool.r[n], 2)} ${esc(n)} + ${fmt(pool.r.XRP, 2)} XRP`) + kv('Pool fee', (pool.fee * 100).toFixed(2) + '%') + kv('Your pool share', mine > 0 ? (mine / Number(pool.lp.value) * 100).toFixed(3) + '%' : 'none') : (n !== 'XRP' ? kv('XRP pool', 'not found') : '')}${kv('Network', 'XRPL Mainnet')}</div>
   <div id="adv-r"></div></div></div>`;
  $('#ab').onclick = () => go('assets'); assetAdv(n, v);
  $$('[data-aa]', v).forEach(b => b.onclick = () => { const id = b.dataset.aa; if (id === 'send') S.sendPre = n; if (id === 'pools' || id === 'earn') { if (S.pools[n + '/XRP']) PP.pair = n + '/XRP'; PP.tab = id === 'earn' ? 'add' : 'swap'; } go(id === 'earn' ? 'pools' : id); });
  $$('.rng button', v).forEach(b => b.onclick = () => { D.rg = b.dataset.rg; vAsset(v); });
  const box = $('#ac'), rg = D.rg;
  (n === 'XRP' ? xrpHist(rg) : tokHist(n, rg)).then(pts => {
    if (!document.body.contains(box)) return;
    if (!pts) { box.innerHTML = `<div class="dim" style="display:grid;place-items:center;height:100%;text-align:center;padding:0 24px">${n === 'XRP' || pool ? 'Price history is not available right now.' : 'No XRP pool for this token, so there is no price chart.'}</div>`; return; }
    const isX = n === 'XRP', c = chgOf(pts), col = n === 'RESIN' ? '#f7b731' : upCol(c), top = $('#ap'), base = top.textContent;
    const show = val => isX ? usd(val) : (px ? usd(val * px) : fmt(val, 6) + ' XRP');
    top.textContent = show(pts[pts.length - 1].v); const b2 = top.textContent;
    $('#achg').innerHTML = pill(c) + ` <small style="color:var(--dim)">${rg === '1D' ? 'past day' : rg === '1W' ? 'past week' : 'past month'}</small>`;
    bindChart(box, pts, col, p => { top.textContent = p ? show(p.v) : b2; $('#asub').textContent = p ? stampOf(p.t) : ''; });
  });
}

/* ---------- activity detail ---------- */
function txDetail(hash) {
  const t = parseAll().find(x => x.hash === hash); if (!t) return;
  openModal(`<h2>${esc(t.label)}</h2>${kv('Status', t.ok ? '<span class="chip g">Success</span>' : `<span class="chip r">${esc(t.res || 'Failed')}</span>`)}${t.amt ? kv('Amount', `<b>${t.dir === 'in' ? '+' : t.dir === 'out' ? '−' : ''}${amtTxt(t.amt)}</b>`) : ''}${kv('Type', esc(t.type))}${kv('Date', new Date(t.date * 1000).toLocaleString())}${t.peer && t.dir !== 'swap' ? kv(t.dir === 'out' ? 'To' : 'From', `<span class="mono" style="font-size:12px">${t.peer}</span>`) : ''}${kv('Hash', `<span class="mono" style="font-size:11px">${t.hash}</span>`)}
  <div class="row" style="margin-top:16px"><button class="btn ghost sp" id="td-copy">Copy hash</button><a class="btn sp" style="text-align:center;text-decoration:none" href="https://xrpscan.com/tx/${t.hash}" target="_blank" rel="noopener">XRPScan ↗</a></div><button class="btn ghost wide" id="td-x" style="margin-top:10px">Close</button>`);
  $('#td-x').onclick = closeModal; $('#td-copy').onclick = () => copy(t.hash, 'Hash copied');
}
document.addEventListener('click', e => { if (e.target.closest('a,button')) return; const r = e.target.closest('[data-tx]'); if (r) txDetail(r.dataset.tx); });

/* ---------- more sheet (mobile) ---------- */
function openMore() {
  const items = [['nfts', 'My NFTs'], ['collections', 'NFT Collections'], ['rewards', 'Rewards'], ['portfolio', 'Portfolio'], ['bot', 'Trading Bot'], ['about', 'About'], ['whitepaper', 'Whitepaper'], ['send', 'Send'], ['receive', 'Receive'], ['airdrop', 'Airdrop'], ['activity', 'Activity'], ['backup', 'Backup'], ['settings', 'Settings']];
  openModal(`<h2>More</h2><div class="morelist">${items.map(([id, l]) => `<button data-m="${id}">${svgI(id)}${l}</button>`).join('')}</div><div class="row" style="margin-top:14px"><button class="btn ghost sp" id="mo-lock">Lock wallet</button><button class="btn ghost sp" id="mo-x">Close</button></div>`);
  $$('[data-m]', $('#modal')).forEach(b => b.onclick = () => { closeModal(); go(b.dataset.m); });
  $('#mo-x').onclick = closeModal; $('#mo-lock').onclick = () => { closeModal(); lock(); };
}

/* ---------- contacts ---------- */
const contacts = () => (cfg.contacts = Array.isArray(cfg.contacts) ? cfg.contacts : []);
function contactsUI(input, host) {
  const list = contacts();
  host.innerHTML = `<div class="row" style="gap:8px;margin:-6px 0 14px">${list.map((c, i) => `<button class="chip g" data-ct="${i}" style="cursor:pointer">${esc(c.n)}</button>`).join('')}<button class="chip" id="ct-add" style="cursor:pointer">＋ Save contact</button></div>`;
  $$('[data-ct]', host).forEach(b => b.onclick = () => { input.value = list[+b.dataset.ct].a; input.dispatchEvent(new Event('input')); });
  $('#ct-add', host).onclick = () => {
    const a = input.value.trim(); if (!xrpl.isValidClassicAddress(a)) return toast('Enter a valid address in the recipient box first', 'bad');
    openModal(`<h2>Save contact</h2><div class="mono addr" style="font-size:12px;margin-bottom:12px">${esc(a)}</div><div class="f"><label>Name</label><input id="ct-n" maxlength="24" placeholder="e.g. Exchange"></div><div class="row"><button class="btn ghost sp" id="ct-no">Cancel</button><button class="btn sp" id="ct-ok">Save</button></div>`);
    $('#ct-no').onclick = closeModal;
    $('#ct-ok').onclick = () => { const n = $('#ct-n').value.trim(); if (!n) return; contacts().push({ n, a }); saveCfg(); closeModal(); toast('Contact saved', 'ok'); contactsUI(input, host); };
  };
}
function contactsCard() {
  const l = contacts();
  return `<div class="glass card"><h3>Contacts</h3>${l.length ? l.map((c, i) => `<div class="kv"><span>${esc(c.n)}<br><span class="mono dim" style="font-size:11px">${short(c.a, 8)}</span></span><span><button class="btn ghost sm" data-ctd="${i}">Remove</button></span></div>`).join('') : '<p class="dim" style="margin:0">Saved addresses show up as quick chips on the Send page.</p>'}</div>`;
}

/* desktop Home: the balance card's bottom edge meets the bottom of the Activity card */
function alignHero() {
  if (D.q) cvFilter();
  const f = document.querySelector('.dashfit'); if (!f) return;
  const h = f.querySelector('.holo'), a = f.querySelector('.g12 > div:last-child > .card:nth-child(3)');
  if (!h || !a) return;
  if (!matchMedia('(min-width:1000px) and (min-height:600px)').matches) { h.style.removeProperty('flex-basis'); return; }
  const want = Math.round(a.getBoundingClientRect().bottom - h.getBoundingClientRect().top);
  if (want > 120 && Math.abs(want - h.getBoundingClientRect().height) > 1) h.style.setProperty('flex', `0 0 ${want}px`, 'important');
}
setInterval(alignHero, 300); addEventListener('resize', alignHero);

/* ---------- ASSET DETAIL: advanced panels (pool, position, trust line, issuer, market depth) ---------- */
const flagList = (f, defs) => defs.filter(([m]) => f & m).map(x => x[1]);
async function assetAdv(n, v) {
  const L = $('#adv-l', v), R = $('#adv-r', v); if (!L || !R) return;
  const px = S.xrpUsd, pool = S.pools[n + '/XRP'], iss = n === 'XRP' ? null : (cfg.issuers[n] || (S.lines.find(l => curName(l.currency) === n) || {}).account || null);
  const usdX = x => px ? usd(x * px) : fmt(x, 4) + ' XRP';
  const go2 = tab => { if (pool) PP.pair = n + '/XRP'; PP.tab = tab; go('pools'); };
  /* 1. liquidity pool + your position */
  if (n !== 'XRP') {
    if (pool) {
      const pxn = pool.r.XRP / pool.r[n], tvl = pool.r.XRP * 2, lpS = Number(pool.lp.value), mine = lpBal(pool), sh = lpS > 0 ? mine / lpS : 0;
      const dx = [10, 100, 1000, 10000].map(d => { const q = quoteSwap(pool.r.XRP, pool.r[n], d, pool.fee); return `<tr><td class="mono">${fmt(d, 0)} XRP</td><td class="mono">${fmt(q.out, 4)} ${esc(n)}</td><td class="mono" style="color:${q.impact > .02 ? 'var(--red)' : q.impact > .005 ? 'var(--resin)' : 'var(--grass)'}">${(q.impact * 100).toFixed(2)}%</td></tr>`; }).join('');
      R.innerHTML = `<div class="glass card"><h3>Liquidity pool · ${esc(n)} / XRP</h3>
       ${kv('Total value locked', usdX(tvl))}${kv(esc(n) + ' in pool', fmt(pool.r[n], 4))}${kv('XRP in pool', fmt(pool.r.XRP, 4))}${kv('Pool price', `1 ${esc(n)} = ${fmt(pxn, 6)} XRP`)}${kv('Inverse', `1 XRP = ${fmt(1 / pxn, 6)} ${esc(n)}`)}${kv('Trading fee', (pool.fee * 100).toFixed(3) + '%')}${kv('LP tokens issued', fmt(lpS, 6))}${kv('AMM account', `<span class="mono" style="font-size:11px">${esc(pool.acct)}</span>`)}<div id="amm-x"></div>
       <div class="row" style="margin-top:12px"><button class="btn sm sp" id="ad-add">Add liquidity</button><button class="btn ghost sm sp" id="ad-rem" ${mine > 0 ? '' : 'disabled'}>Remove</button><button class="btn ghost sm sp" id="ad-swp">Swap</button></div></div>
       <div class="glass card"><h3>Your pool position</h3>${mine > 0 ? kv('LP tokens held', fmt(mine, 6)) + kv('Share of pool', (sh * 100).toFixed(4) + '%') + kv('Your ' + esc(n), fmt(pool.r[n] * sh, 6)) + kv('Your XRP', fmt(pool.r.XRP * sh, 6)) + kv('Position value', usdX(tvl * sh)) : '<p class="dim" style="margin:0">You have no share of this pool yet. Add liquidity to earn a cut of every swap fee.</p>'}</div>`;
      L.innerHTML = `<div class="glass card" style="margin-top:14px"><h3>Price impact · buying ${esc(n)} with XRP</h3><div class="tw"><table><tr><th>You pay</th><th>You get</th><th>Impact</th></tr>${dx}</table></div><p class="mute" style="font-size:12px;margin:8px 0 0">Estimated against the pool only, after the ${(pool.fee * 100).toFixed(2)}% fee. Larger trades move the price more.</p></div>`;
      $('#ad-add', R).onclick = () => go2('add'); $('#ad-rem', R).onclick = () => go2('remove'); $('#ad-swp', R).onclick = () => go2('swap');
      ammInfo(A(n), A('XRP')).then(a => { const box = $('#amm-x', R); if (!a || !box) return; const sl = a.auction_slot, votes = (a.vote_slots || []).length;
        box.innerHTML = kv('Fee votes', votes + ' voter' + (votes === 1 ? '' : 's')) + (sl ? kv('Auction slot holder', `<span class="mono" style="font-size:11px">${esc(short(sl.account, 6))}</span>`) + kv('Discounted fee', ((sl.discounted_fee || 0) / 1000).toFixed(3) + '%') : kv('Auction slot', 'open')); }).catch(() => { });
    } else R.innerHTML = `<div class="glass card"><h3>Liquidity pool</h3><p class="dim" style="margin:0 0 10px">No ${esc(n)} / XRP pool was found on the ledger.</p><button class="btn sm" id="ad-new">Create a pool</button></div>`, $('#ad-new', R) && ($('#ad-new', R).onclick = () => { PP.tab = 'add'; go('pools'); });
  } else {
    const rows = Object.entries(S.pools).filter(([, p]) => p).map(([k, p]) => { const t = p.r.XRP * 2; return `<tr><td><b>${esc(k)}</b></td><td class="mono">${usdX(t)}</td><td class="mono">${(p.fee * 100).toFixed(2)}%</td><td><button class="btn sm" data-pp="${esc(k)}">Open</button></td></tr>`; }).join('');
    R.innerHTML = `<div class="glass card"><h3>XRP pools on the platform</h3>${rows ? `<div class="tw"><table><tr><th>Pair</th><th>Liquidity</th><th>Fee</th><th></th></tr>${rows}</table></div>` : '<p class="dim" style="margin:0">Pools are still loading.</p>'}</div>`;
    $$('[data-pp]', R).forEach(b => b.onclick = () => { PP.pair = b.dataset.pp; PP.tab = 'add'; go('pools'); });
    L.innerHTML = `<div class="glass card" style="margin-top:14px"><h3>Your XRP</h3>${kv('Total balance', fmt(S.xrp, 6) + ' XRP')}${kv('Reserved by the ledger', fmt(S.reserve.base + S.owner * S.reserve.inc, 2) + ' XRP')}${kv('Spendable', fmt(spendable(), 6) + ' XRP')}${kv('Objects owned', String(S.owner))}${kv('Base reserve', S.reserve.base + ' XRP')}${kv('Per object reserve', S.reserve.inc + ' XRP')}</div>`;
    return;
  }
  /* 2. trust line */
  const ln = S.lines.find(l => curName(l.currency) === n && (!iss || l.account === iss));
  const tl = document.createElement('div'); tl.className = 'glass card'; tl.style.marginTop = '14px';
  tl.innerHTML = `<h3>Your trust line</h3>${ln ? kv('Balance', fmt(Number(ln.balance), 6) + ' ' + esc(n)) + kv('Limit you set', fmt(Number(ln.limit), 2)) + kv('Limit from issuer', fmt(Number(ln.limit_peer || 0), 2)) + kv('Rippling', ln.no_ripple ? 'Off (no ripple)' : 'On') + kv('Frozen by issuer', ln.freeze_peer ? '<span style="color:var(--red)">Yes</span>' : 'No') + kv('Authorized', ln.peer_authorized ? 'Yes' : 'Not required') + kv('Reserve held', S.reserve.inc + ' XRP') : '<p class="dim" style="margin:0">You do not have a trust line for ' + esc(n) + ' yet, so you cannot hold it. Use Trustline above to add one.</p>'}`;
  L.append(tl);
  /* 3. issuer + order book, loaded live */
  const ib = document.createElement('div'); ib.className = 'glass card'; ib.style.marginTop = '14px'; ib.innerHTML = `<h3>Issuer and market</h3><div class="skel" style="height:90px"></div>`; L.append(ib);
  if (!iss) { ib.innerHTML = '<h3>Issuer and market</h3><p class="dim" style="margin:0">Issuer address not known yet.</p>'; return; }
  const [ai, gb, ask, bid] = await Promise.allSettled([rpc('account_info', { account: iss, ledger_index: 'validated' }), rpc('gateway_balances', { account: iss, ledger_index: 'validated' }), rpc('book_offers', { taker_gets: assetObj(A(n)), taker_pays: { currency: 'XRP' }, limit: 1 }), rpc('book_offers', { taker_gets: { currency: 'XRP' }, taker_pays: assetObj(A(n)), limit: 1 })]);
  if (!document.body.contains(ib)) return;
  let h = '';
  if (ai.status === 'fulfilled' && ai.value.account_data) {
    const d = ai.value.account_data, fl = flagList(d.Flags || 0, [[0x400000, 'Global freeze on'], [0x200000, 'No freeze (permanent)'], [0x800000, 'Default ripple'], [0x40000, 'Requires authorization'], [0x20000, 'Requires destination tag'], [0x80000, 'Blocks XRP payments'], [0x1000000, 'Deposit auth']]);
    const dom = d.Domain ? (() => { try { return hexToStr(d.Domain); } catch { return ''; } })() : '';
    h += kv('Issuer', `<span class="mono" style="font-size:11px">${esc(iss)}</span>`) + kv('Website', dom ? esc(dom) : 'not set') + kv('Transfer fee', d.TransferRate ? ((d.TransferRate / 1e9 - 1) * 100).toFixed(3) + '%' : 'none') + kv('Tick size', d.TickSize != null ? String(d.TickSize) : 'default') + kv('Issuer XRP balance', fmt(Number(d.Balance) / 1e6, 2) + ' XRP') + kv('Issuer settings', fl.length ? fl.map(x => `<span class="chip ${/freeze on|Blocks/.test(x) ? 'a' : 'g'}" style="margin:0 0 3px 4px">${esc(x)}</span>`).join('') : 'standard');
  }
  if (gb.status === 'fulfilled') { const ob = gb.value.obligations || {}, k = Object.keys(ob).find(x => curName(x) === n); if (k) h += kv('Total issued', fmt(Number(ob[k]), 2) + ' ' + esc(n)); }
  const best = (r, inv) => { const o = r.status === 'fulfilled' && (r.value.offers || [])[0]; if (!o) return null; const g = typeof o.TakerGets === 'string' ? Number(o.TakerGets) / 1e6 : Number(o.TakerGets.value), p = typeof o.TakerPays === 'string' ? Number(o.TakerPays) / 1e6 : Number(o.TakerPays.value); return inv ? g / p : p / g; };
  const a = best(ask, false), b = best(bid, true);
  h += kv('Order book ask', a ? fmt(a, 6) + ' XRP' : 'no offers') + kv('Order book bid', b ? fmt(b, 6) + ' XRP' : 'no offers');
  ib.innerHTML = '<h3>Issuer and market</h3>' + h;
}
