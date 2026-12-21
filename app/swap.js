/* ---------- ADVANCED SWAP & EARN (BONSAI DEX x LUMA style) ---------- */
const SW_T = ['XRP', 'GRASS', 'RESIN', 'RLUSD', 'SWAMI', 'BLOOM', '808'], SW_K = ['GRASS/XRP', 'RESIN/XRP', 'RLUSD/XRP', 'GRASS/RESIN', 'GRASS/RLUSD', 'RESIN/RLUSD', 'SWAMI/XRP', 'BLOOM/XRP', '808/XRP', 'GRASS/SWAMI', 'GRASS/BLOOM', 'GRASS/808'];
PP.rg = PP.rg || '1D';
const swKey = (a, b) => SW_K.find(k => k === a + '/' + b || k === b + '/' + a);
const swTvl = (k, p) => { const [x, y] = k.split('/'), a = pxXRP(x), b = pxXRP(y); return p && a != null && b != null ? p.r[x] * a + p.r[y] * b : null; };
const swMoney = xrp => xrp == null ? '—' : S.xrpUsd ? abbr(xrp * S.xrpUsd) : fmt(xrp, 0) + ' XRP';
const swImpCol = i => i < 0.01 ? '#14e57c' : i < 0.03 ? '#f7b731' : '#ff6b3d';
function swEst(p, i, o, dx) {
  const r = quoteSwap(p.r[i], p.r[o], dx, p.fee); let via = null;
  if (dx > 0 && i !== 'XRP' && o !== 'XRP') { const p1 = S.pools[i + '/XRP'], p2 = S.pools[o + '/XRP']; if (p1 && p2) { const a = quoteSwap(p1.r[i], p1.r.XRP, dx, p1.fee); via = quoteSwap(p2.r.XRP, p2.r[o], a.out, p2.fee).out; } }
  return { r, via };
}
function swCurve(p, i, o, dx) {
  const W = 420, H = 130, pad = 22, fr = [0.0005, 0.001, 0.0025, 0.005, 0.01, 0.02, 0.04, 0.07, 0.1, 0.15, 0.2];
  const pts = fr.map(f => [f, quoteSwap(p.r[i], p.r[o], f * p.r[i], p.fee).impact]), mx = Math.max(.05, pts[pts.length - 1][1]);
  const X = f => pad + (Math.log10(f) - Math.log10(fr[0])) / (Math.log10(fr[fr.length - 1]) - Math.log10(fr[0])) * (W - pad * 2), Y = v => H - 24 - v / mx * (H - 46);
  const d = pts.map(([f, v], k) => (k ? 'L' : 'M') + X(f).toFixed(1) + ' ' + Y(v).toFixed(1)).join('');
  const cur = dx > 0 ? Math.min(Math.max(dx / p.r[i], fr[0]), fr[fr.length - 1]) : null, ci = cur ? quoteSwap(p.r[i], p.r[o], cur * p.r[i], p.fee).impact : 0;
  return `<svg viewBox="0 0 ${W} ${H}" class="swcv"><defs><linearGradient id="swg" x1="0" x2="1"><stop offset="0" stop-color="#14e57c"/><stop offset=".6" stop-color="#f7b731"/><stop offset="1" stop-color="#ff6b3d"/></linearGradient></defs>
  ${[0, .5, 1].map(f => `<line x1="${pad}" x2="${W - pad}" y1="${Y(mx * f)}" y2="${Y(mx * f)}" stroke="rgba(255,255,255,.07)" stroke-dasharray="3 6"/><text x="2" y="${Y(mx * f) + 3}" fill="#7f9a8e" font-size="9">${(mx * f * 100).toFixed(1)}%</text>`).join('')}
  <path d="${d}" fill="none" stroke="url(#swg)" stroke-width="3" stroke-linecap="round"/>
  ${[.001, .01, .1].map(f => `<text x="${X(f)}" y="${H - 6}" fill="#7f9a8e" font-size="9" text-anchor="middle">${fmt(f * p.r[i], f * p.r[i] < 10 ? 2 : 0)}</text>`).join('')}
  ${cur ? `<line x1="${X(cur)}" x2="${X(cur)}" y1="8" y2="${H - 24}" stroke="rgba(255,255,255,.35)" stroke-dasharray="2 4"/><circle cx="${X(cur)}" cy="${Y(ci)}" r="5" fill="${swImpCol(ci)}" stroke="#fff" stroke-width="1.5"/>` : ''}</svg>`;
}
function vPools(v) {
  const keyOk = k => S.pools[k], tabs = [['swap', 'Swap'], ['add', 'Add liquidity'], ['remove', 'Remove']];
  const k = PP.pair, [x, y] = k.split('/'), from = PP.dir ? y : x, to = PP.dir ? x : y, p = S.pools[k];
  const mk = SW_K.map(key => { const pp = S.pools[key], [a, b] = key.split('/'), t = swTvl(key, pp);
    return `<button class="swm ${key === k ? 'on' : ''}" data-p="${key}"><span class="swmi">${tokIcon(a, 26)}${tokIcon(b, 26)}</span><b>${a}/${b}</b><em>${pp ? fmt(pp.r[b] / pp.r[a], pp.r[b] / pp.r[a] < 1 ? 6 : 4) : pp === null ? 'No pool' : '…'}</em><small>TVL ${swMoney(t)} · fee ${pp ? (pp.fee * 100).toFixed(2) + '%' : '—'}</small></button>`; }).join('');
  const totT = SW_K.reduce((s, key) => s + (swTvl(key, S.pools[key]) || 0), 0), live = SW_K.filter(keyOk).length;
  const tcard = n => `<div class="swtc" data-asset="${n}">${tokIcon(n, 38)}<div class="swtn"><b>${n}</b><span class="pl"><span class="pp">${priceTxt(n)}</span><span data-pct="${n}"></span></span></div><div class="cs" data-stat="${n}">${n === 'XRP' ? '<span>Native asset</span>' : statHTML(n)}</div><div class="spk2" data-sp="${n}"></div></div>`;
  v.innerHTML = `<div class="swx">
   <div class="swstat">${[['Pools live', live + ' / 6', ''], ['Total pool TVL', swMoney(totT || null), ''], ['Selected pool', p ? `1 ${x} = ${fmt(p.r[y] / p.r[x], p.r[y] / p.r[x] < 1 ? 6 : 4)} ${y}` : '—', 'mono'], ['Pool fee', p ? (p.fee * 100).toFixed(3) + '%' : '—', ''], ['Venue fee', '0%', 'gt']].map(([a, b, c]) => `<div class="glass"><small>${a}</small><b class="${c}">${b}</b></div>`).join('')}</div>
   <div class="swmk">${mk}</div><div id="pv"></div></div>`;
  $$('[data-p]', v).forEach(b => b.onclick = () => { PP.pair = b.dataset.p; PP.dir = 0; vPools(v); });
  const pv = $('#pv', v);
  if (!needIssuer(x) || !needIssuer(y)) return pv.innerHTML = `<div class="note">Set the ${!needIssuer(x) ? x : y} issuer address in Settings (or add its trust line) to use this pool.</div><button class="btn" id="p-set">Open Settings</button>`, $('#p-set').onclick = () => go('settings');
  if (p === undefined) {
    pv.innerHTML = netMode === 'none' ? '<div class="note bad">Connect to mainnet to load pools.</div>' : S.poolErr ? '<div class="note bad">Could not load this pool from the ledger (' + esc(String(S.poolErr).slice(0, 120)) + ').<div style="margin-top:8px"><button class="btn sm" id="pl-retry">Retry</button></div></div>' : '<div class="glass card"><span class="spin"></span> Loading pool…</div>';
    const rb = $('#pl-retry', pv); if (rb) rb.onclick = async () => { S.poolErr = null; vPools(v); await loadPools(); vPools(v); };
    return;
  }
  if (p === null) return poolCreate(pv, x, y);
  const mine = lpBal(p), tot = Number(p.lp.value), sh = tot ? mine / tot : 0, tvl = swTvl(k, p), vol = Math.max(D.st?.[x]?.vol || 0, D.st?.[y]?.vol || 0), apr = tvl && S.xrpUsd && vol ? vol * p.fee * 365 / (tvl * S.xrpUsd) : null;
  const rx = p.r[x], ry = p.r[y], vx = pxXRP(x), vy = pxXRP(y), wx = vx != null && vy != null ? rx * vx / (rx * vx + ry * vy) : .5;
  pv.innerHTML = `<div class="swmain">
   <div class="swl">
    <div class="glass card swcard"><div class="tabs">${tabs.map(([a, l]) => `<button data-a="${a}" class="${PP.tab === a ? 'on' : ''}">${l}</button>`).join('')}</div><div id="pa"></div></div>
    <div class="glass card" id="sw-est-card" ${PP.tab === 'swap' ? '' : 'hidden'}><h3>Estimates <span class="chip" id="sw-badge">Live quote</span></h3><div id="sw-est"></div></div>
   </div>
   <div class="swr">
    <div class="glass card"><h3>${x}/${y} price <span class="rng" id="sw-rng" style="margin:0">${['1D', '1W', '1M'].map(g => `<button data-g="${g}" class="${PP.rg === g ? 'on' : ''}">${g}</button>`).join('')}</span></h3><div class="swpr"><b class="gt" id="sw-px">${fmt(ry / rx, ry / rx < 1 ? 6 : 4)}</b><small>${y} per ${x}</small><span id="sw-pc"></span></div><div class="chartbox sm" id="sw-ch"><div class="skel" style="position:absolute;inset:14px 4px"></div></div></div>
    <div class="swg2"><div class="glass card"><h3>Pool depth</h3><div class="swdep"><div class="swbar"><i style="width:${(wx * 100).toFixed(1)}%"></i></div><div class="swbl"><span>${tokIcon(x, 16)} ${fmt(rx, 2)} ${x}</span><span>${fmt(ry, 2)} ${y} ${tokIcon(y, 16)}</span></div></div>
      <div class="swkv"><span>TVL</span><b>${swMoney(tvl)}</b><span>LP supply</span><b>${fmt(tot, 4)}</b><span>Your share</span><b>${mine > 0 ? (sh * 100).toFixed(4) + '%' : 'none'}</b><span>Est. fee APR</span><b>${apr != null ? (apr > 9999 ? '>9,999%' : apr.toFixed(1) + '%') : '—'}</b></div><p class="wpfine">APR is an estimate from the 24h volume proxy and today's TVL. Fees vary with volume and are not guaranteed.</p></div>
     <div class="glass card"><h3>Price impact curve</h3><div id="sw-cv">${swCurve(p, from, to, 0)}</div><p class="wpfine">Impact vs trade size (${from}). Bigger trades move this pool more.</p></div></div>
    <div class="swtcs">${tcard(x)}${tcard(y)}</div>
   </div></div>`;
  $$('[data-a]', pv).forEach(b => b.onclick = () => { PP.tab = b.dataset.a; vPools(v); });
  ({ swap: swapPanel, add: poolAdd, remove: poolRemove })[PP.tab]($('#pa', v), p, x, y);
  $$('#sw-rng [data-g]', v).forEach(b => b.onclick = () => { PP.rg = b.dataset.g; vPools(v); });
  bindAssetRows(v);
  Promise.all([x === 'XRP' ? null : tokHist(x, PP.rg), y === 'XRP' ? null : tokHist(y, PP.rg)]).then(([hx, hy]) => {
    const box = $('#sw-ch', v); if (!box || !document.body.contains(box)) return;
    const base = hx || hy; if (!base) { box.innerHTML = '<div class="dim" style="display:grid;place-items:center;height:100%">Price history loads from the live ledger.</div>'; return; }
    const pts = base.map((q, i) => ({ t: q.t, v: (hy ? hy[i].v : 1) / (hx ? hx[i].v : 1) })).map(q => ({ t: q.t, v: 1 / q.v }));
    const c = chgOf(pts), col = upCol(c); box.innerHTML = lineChart(pts, col); const pc = $('#sw-pc', v); if (pc) pc.innerHTML = pill(c);
    bindChart(box, pts, col, q => { const e = $('#sw-px', v); if (e) e.textContent = q ? fmt(q.v, q.v < 1 ? 6 : 4) : fmt(ry / rx, ry / rx < 1 ? 6 : 4); });
  });
}
function swapPanel(el, p, x, y) {
  const [i, o] = PP.dir ? [y, x] : [x, y], ai = A(i), ao = A(o);
  const tsel = (id, val, other) => `<div class="swtok">${tokIcon(val, 30)}<select id="${id}">${SW_T.filter(t => t !== other && swKey(t, other)).map(t => `<option ${t === val ? 'selected' : ''}>${t}</option>`).join('')}</select></div>`;
  const usdOf = (n, a) => { const u = tokUsd(n); return u != null && a ? usd(u * a) : ''; };
  el.innerHTML = `<div class="swbox"><div class="swrow"><label>You pay <span class="dim">balance ${fmt(bal(ai), 4)}</span></label><div class="swin"><input id="sw-in" inputmode="decimal" placeholder="0.0" autocomplete="off">${tsel('sw-fs', i, o)}</div><div class="swsub"><span id="sw-iu"></span><span class="swq">${[25, 50, 75].map(q => `<button data-q="${q}">${q}%</button>`).join('')}<button data-q="100">Max</button></span></div></div>
   <div class="swflip"><button id="sw-flip" aria-label="Flip">⇅</button></div>
   <div class="swrow"><label>You receive <span class="dim">estimate</span></label><div class="swin"><input id="sw-out" readonly placeholder="0.0">${tsel('sw-ts', o, i)}</div><div class="swsub"><span id="sw-ou"></span><span class="dim" id="sw-rt"></span></div></div></div>
   <div class="swslip"><label>Slippage</label>${[0.1, 0.5, 1, 3].map(s => `<button data-s="${s}" class="${PP.slip === s ? 'on' : ''}">${s}%</button>`).join('')}<input id="sw-cs" inputmode="decimal" placeholder="Custom" value="${[0.1, 0.5, 1, 3].includes(PP.slip) ? '' : PP.slip}"></div>
   <div id="sw-err"></div>
   ${noLine(ao) ? `<button class="btn wide" data-qa="trust" data-n="${o}" style="margin-top:10px">＋ Add ${o} trust line to receive</button>` : ''}
   <button class="btn wide resin" id="sw-go" style="margin-top:10px" ${S.funded ? '' : 'disabled'}>Swap ${i} → ${o}</button><p class="wpfine" style="text-align:center">No venue fee. You pay the pool fee and the ~0.00001 XRP network fee.</p>`;
  const root = $('#view');
  const upd = () => {
    const dx = Number($('#sw-in').value) || 0, { r, via } = swEst(p, i, o, dx), est = $('#sw-est'), minOut = r.out * (1 - PP.slip / 100);
    $('#sw-out').value = dx ? numStr(Number(r.out.toFixed(6))) : ''; $('#sw-iu').textContent = usdOf(i, dx); $('#sw-ou').textContent = usdOf(o, r.out);
    $('#sw-rt').textContent = `1 ${i} = ${fmt(p.r[o] / p.r[i], p.r[o] / p.r[i] < 1 ? 6 : 4)} ${o}`;
    const col = swImpCol(r.impact), pct = Math.min(100, r.impact * 1000), lim = dx > bal(ai) && !(i === 'XRP' && dx <= spendable());
    const best = via != null && via > r.out * 1.0005 ? `<span class="chip a">Via XRP +${((via / r.out - 1) * 100).toFixed(2)}% (two steps)</span>` : '<span class="chip">Direct pool is best</span>';
    est.innerHTML = `<div class="swimp"><div class="swib"><i style="width:${pct}%;background:${col}"></i></div><div class="swil"><span>Price impact</span><b style="color:${col}">${dx ? (r.impact * 100).toFixed(3) + '%' : '—'}</b></div></div>
    <div class="swkv"><span>Rate</span><b>1 ${i} ≈ ${fmt(r.spot, r.spot < 1 ? 6 : 4)} ${o}</b><span>Inverse</span><b>1 ${o} ≈ ${fmt(1 / r.spot, 1 / r.spot < 1 ? 6 : 4)} ${i}</b><span>Expected</span><b>${dx ? fmt(r.out, 6) + ' ' + o : '—'}</b><span>Minimum received</span><b>${dx ? fmt(minOut, 6) + ' ' + o : '—'}</b><span>Pool fee</span><b>${(p.fee * 100).toFixed(3)}%${dx ? ' · ' + fmt(dx * p.fee, 6) + ' ' + i : ''}</b><span>Network fee</span><b>~0.00001 XRP</b><span>Slippage tolerance</span><b>${PP.slip}%</b><span>Route</span><b>${i} → ${o} (direct AMM)</b></div>
    <div class="swroute">${best}${dx && lim ? '<span class="chip" style="color:#ff9a6b">Exceeds balance</span>' : ''}</div>`;
    $('#sw-cv').innerHTML = swCurve(p, i, o, dx); return { dx, r };
  };
  const refresh = () => { upd(); };
  $('#sw-in').oninput = refresh;
  const pick = (a, b) => { const kk = swKey(a, b); if (!kk) return; PP.pair = kk; PP.dir = kk.split('/')[0] === a ? 0 : 1; vPools(root); };
  $('#sw-fs').onchange = e => { const n = e.target.value; pick(n, n === o ? i : o); };
  $('#sw-ts').onchange = e => { const n = e.target.value; pick(n === i ? o : i, n); };
  $('#sw-flip').onclick = () => { PP.dir ^= 1; vPools(root); };
  $$('[data-s]', el).forEach(b => b.onclick = () => { PP.slip = +b.dataset.s; $('#sw-cs').value = ''; $$('[data-s]', el).forEach(c => c.classList.toggle('on', c === b)); upd(); });
  $('#sw-cs').oninput = e => { const n = parseFloat(e.target.value); if (n > 0 && n <= 50) { PP.slip = n; $$('[data-s]', el).forEach(c => c.classList.remove('on')); upd(); } };
  $$('[data-q]', el).forEach(b => b.onclick = () => { const q = +b.dataset.q / 100, mx = i === 'XRP' ? Math.max(0, spendable() - 0.0003) : bal(ai); $('#sw-in').value = numStr(Number((mx * q).toFixed(6))); upd(); });
  $('#sw-go').onclick = () => {
    const { dx, r } = upd(), er = $('#sw-err'); const bad = m => er.innerHTML = `<div class="note bad">${esc(m)}</div>`;
    if (!(dx > 0)) return bad('Enter an amount.'); if (dx > (i === 'XRP' ? spendable() : bal(ai))) return bad('Not enough balance.');
    if (noLine(ao)) return bad(`Add a ${o} trust line first.`);
    const minOut = r.out * (1 - PP.slip / 100);
    runTx('Confirm swap', [['Pay', `<b>${fmt(dx, 6)} ${i}</b>`], ['Receive at least', `<b>${fmt(minOut, 6)} ${o}</b>`], ['Rate', `1 ${i} = ${fmt(r.out / dx, 6)} ${o}`], ['Expected to receive', `${fmt(r.out, 6)} ${o}`], ['Price impact', (r.impact * 100).toFixed(2) + '%'], ['Slippage tolerance', PP.slip + '%'], ['Pool', `${i}/${o}`], ['Pool fee', (p.fee * 100).toFixed(3) + '%'], ['Venue fee', '0%']],
      { TransactionType: 'OfferCreate', Account: S.addr, TakerGets: amountObj(ai, dx), TakerPays: amountObj(ao, minOut), Flags: 0x000A0000 }, { watch: [i, o], cls: 'resin', go: 'Swap now', warn: r.impact > 0.05 ? 'High price impact: this trade moves the pool price a lot.' : '' });
  };
  upd();
}
