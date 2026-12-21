/* ---------- TRADING BOT: arbitrage + mean reversion across every AMM pair ---------- */
const BOT_TOKS = ['GRASS', 'RESIN', 'RLUSD', 'SWAMI', 'BLOOM', '808'];
const BOT_PAIRS = ['GRASS/XRP', 'RESIN/XRP', 'RLUSD/XRP', 'SWAMI/XRP', 'BLOOM/XRP', '808/XRP', 'GRASS/RESIN', 'GRASS/RLUSD', 'RESIN/RLUSD', 'GRASS/SWAMI', 'GRASS/BLOOM', 'GRASS/808'];
const BOT_DEF = { mode: 'paper', base: 'XRP', sizeMode: 'fixed', pct: 10, size: 1, minEdge: 0.3, slip: 1, interval: 20, maxDay: 40, revDev: 2, stopLoss: 5, arb: true, rev: true, pairs: Object.fromEntries(BOT_PAIRS.map(p => [p, true])) };
const B = { run: false, timer: null, busy: false, ticks: 0, samples: {}, cool: {}, eq: [], eq0: null, since: 0, opps: 0, scan: [], lastScan: 0 };
const bcfg = () => { const o = cfg.bot = cfg.bot || {}; for (const k of Object.keys(BOT_DEF)) if (!(k in o)) o[k] = BOT_DEF[k]; o.pairs = o.pairs || {}; for (const k of BOT_PAIRS) if (!(k in o.pairs)) o.pairs[k] = true; return o; };
const blog = () => (cfg.botLog = Array.isArray(cfg.botLog) ? cfg.botLog : []);
const paper = () => (cfg.botPaper = cfg.botPaper && cfg.botPaper.XRP != null ? cfg.botPaper : { XRP: 1000, tok: {} });
const BOT_NET_FEE = 0.00001;
const BOT_NODES = () => ['XRP', ...BOT_TOKS];
const botMin = n => n === 'XRP' ? 0.01 : 0.0001;
async function botAvail(base) {
  if (bcfg().mode === 'paper') { const P = paper(); return base === 'XRP' ? P.XRP : (P.tok[base] || 0); }
  if (base === 'XRP') { const r = await rpc('account_info', { account: S.addr, ledger_index: 'validated' }); const d = r.account_data; return Math.max(0, Number(d.Balance) / 1e6 - (S.reserve.base + S.reserve.inc * (d.OwnerCount || 0)) - 2); }
  return botBal(base);
}
async function botSize() { const c = bcfg(), av = await botAvail(c.base); const want = c.sizeMode === 'pct' ? av * c.pct / 100 : c.size; return { av, size: Math.min(want, av) }; }

function bLog(type, msg, x = {}) {
  const e = Object.assign({ t: Date.now(), type, mode: bcfg().mode, msg }, x); blog().unshift(e); if (blog().length > 400) blog().length = 400; saveCfg();
  if (S.route === 'bot') { const el = document.getElementById('b-log'); if (el) el.innerHTML = botLogHTML(); }
}
const poolOf = (a, b) => { const p = S.pools[a + '/' + b] || S.pools[b + '/' + a]; return p && p.r[a] > 0 && p.r[b] > 0 ? { p, rIn: p.r[a], rOut: p.r[b], fee: p.fee } : null; };
const pairOn = (a, b) => { const c = bcfg().pairs; return !!(c[a + '/' + b] || c[b + '/' + a]); };
const hasLine = n => n === 'XRP' || !noLine(A(n));

/* equity in XRP terms */
async function botEquity() {
  if (bcfg().mode === 'paper') { const P = paper(); let v = P.XRP; for (const [n, a] of Object.entries(P.tok)) v += a * (pxXRP(n) || 0); return v; }
  const [ai, al] = await Promise.all([rpc('account_info', { account: S.addr, ledger_index: 'validated' }), rpc('account_lines', { account: S.addr, ledger_index: 'validated', limit: 400 })]);
  let v = Number(ai.account_data.Balance) / 1e6 - (S.reserve.base + S.reserve.inc * (ai.account_data.OwnerCount || 0));
  for (const l of al.lines) { const n = curName(l.currency); if (BOT_TOKS.includes(n) && l.account === cfg.issuers[n]) v += Number(l.balance) * (pxXRP(n) || 0); }
  return v;
}
async function botBal(name) {
  if (name === 'XRP') { const r = await rpc('account_info', { account: S.addr, ledger_index: 'validated' }); return Number(r.account_data.Balance) / 1e6; }
  const r = await rpc('account_lines', { account: S.addr, peer: cfg.issuers[name], ledger_index: 'validated' }); const l = r.lines.find(x => x.currency === curHex(name)); return l ? Number(l.balance) : 0;
}

/* one swap: paper = simulated against pool math, live = signed OfferCreate (immediate-or-cancel) */
async function botSwap(i, o, dx, exp) {
  const c = bcfg();
  if (c.mode === 'paper') {
    const P = paper(), have = i === 'XRP' ? P.XRP : (P.tok[i] || 0); if (dx > have + 1e-9) throw new Error(`paper balance too low for ${i}`);
    const got = exp * (1 - 0.0005);
    if (i === 'XRP') P.XRP -= dx; else P.tok[i] = (P.tok[i] || 0) - dx; if (o === 'XRP') P.XRP += got; else P.tok[o] = (P.tok[o] || 0) + got; P.XRP -= BOT_NET_FEE; return { got, hash: null };
  }
  const ai = A(i), ao = A(o), minOut = exp * (1 - c.slip / 100), before = await botBal(o);
  const r = await signAndSubmit(S.wallet, { TransactionType: 'OfferCreate', Account: S.addr, TakerGets: amountObj(ai, dx), TakerPays: amountObj(ao, minOut), Flags: 0x000A0000 });
  const got = (await botBal(o)) - before; return { got: o === 'XRP' ? got + BOT_NET_FEE : got, hash: r.hash };
}
const dayTrades = () => { const d0 = new Date(); d0.setHours(0, 0, 0, 0); return blog().filter(e => e.type === 'trade' && e.mode === bcfg().mode && e.t >= d0.getTime()).length; };

/* find triangular cycles base -> X -> Y -> base through three pools (base is XRP or a token) */
function scanCycles(size, base = 'XRP') {
  const toks = BOT_NODES().filter(n => n !== base), out = [];
  for (const x of toks) for (const y of toks) {
    if (x === y) continue; const a = poolOf(base, x), bb = poolOf(x, y), c = poolOf(y, base); if (!a || !bb || !c) continue;
    if (!pairOn(base, x) || !pairOn(x, y) || !pairOn(y, base)) continue;
    const q1 = quoteSwap(a.rIn, a.rOut, size, a.fee), q2 = quoteSwap(bb.rIn, bb.rOut, q1.out, bb.fee), q3 = quoteSwap(c.rIn, c.rOut, q2.out, c.fee);
    out.push({ path: [base, x, y, base], legs: [[base, x, size, q1.out], [x, y, q1.out, q2.out], [y, base, q2.out, q3.out]], edge: (q3.out - size) / size * 100, profit: q3.out - size });
  }
  return out.sort((m, n) => n.edge - m.edge);
}
async function botTrade(kind, legs, expEdge) {
  const c = bcfg(), base = c.base; let held = null, got = 0, hashes = [];
  try {
    for (const [i, o, dx, exp] of legs) {
      const useDx = got > 0 ? got : dx; const scale = useDx / dx; const r = await botSwap(i, o, useDx, exp * scale); got = r.got; held = { n: o, a: got }; if (r.hash) hashes.push(r.hash);
    }
    return { ok: true, got, hashes };
  } catch (e) {
    bLog('error', `${legs.map(l => l[0]).join('→')}→${base} failed: ${e.message || e.code}`);
    if (held && held.n !== base && held.a > 0) { const u = poolOf(held.n, base); if (u) { try { const q = quoteSwap(u.rIn, u.rOut, held.a, u.fee); const r = await botSwap(held.n, base, held.a, q.out); bLog('system', `Unwound ${fmt(held.a, 4)} ${held.n} back to ${base} (${fmt(r.got, 4)} ${base})`, { hash: r.hash }); } catch (e2) { bLog('error', `Could not unwind ${held.n}: ${e2.message}. It stays in your wallet.`); } } }
    return { ok: false };
  }
}

async function botTick() {
  if (B.busy || !B.run) return; B.busy = true; const c = bcfg(); B.ticks++; const base = c.base;
  try {
    await loadPools();
    for (const t of BOT_NODES().filter(n => n !== base)) { const pl = poolOf(base, t); if (!pl) continue; const k = t + '/' + base; const s = (B.samples[k] = B.samples[k] || []); s.push(pl.rIn / pl.rOut); if (s.length > 60) s.shift(); }
    const eq = await botEquity(); if (B.eq0 == null) B.eq0 = eq; B.eq.push({ t: Date.now() / 1000, v: eq - B.eq0 }); if (B.eq.length > 300) B.eq.shift();
    if (B.eq0 > 0 && (eq - B.eq0) / B.eq0 * 100 <= -c.stopLoss) { bLog('system', `Stop-loss hit (${((eq - B.eq0) / B.eq0 * 100).toFixed(2)}%). Bot stopped.`); botStop(); return; }
    const room = () => dayTrades() < c.maxDay;
    if (!hasLine(base)) { bLog('error', `No trust line for ${base}. Add it on Assets first.`); botStop(); return; }
    const { av, size } = await botSize(); B.lastSize = { av, size };
    B.scan = scanCycles(Math.max(size, botMin(base)), base); B.lastScan = Date.now();
    const tooSmall = size < botMin(base);
    /* 1. triangular arbitrage */
    if (c.arb && B.scan.length) {
      const best = B.scan[0];
      if (best.edge >= c.minEdge) {
        B.opps++;
        const ok = best.path.slice(1, -1).every(hasLine);
        const d = `${best.path.join(' → ')} edge ${best.edge.toFixed(2)}%`;
        if (!ok) bLog('opportunity', `${d} skipped: missing trust line`);
        else if (!room()) bLog('opportunity', `${d} skipped: daily trade limit reached`);
        else if (tooSmall) bLog('opportunity', `${d} skipped: ${fmt(size, 6)} ${base} is below the minimum trade (${botMin(base)} ${base})`);
        else {
          bLog('opportunity', `${d} on ${fmt(size, 4)} ${base}`);
          const r = await botTrade('arb', best.legs, best.edge);
          if (r.ok) { const pnl = r.got - size; bLog('trade', `Arbitrage ${best.path.join(' → ')}: ${pnl >= 0 ? '+' : ''}${fmt(pnl, 6)} ${base}`, { pnl, fee: BOT_NET_FEE * 3, hash: r.hashes[r.hashes.length - 1], strat: 'arb' }); }
        }
      }
    }
    /* 2. mean reversion against the base asset */
    if (c.rev) for (const t of BOT_NODES().filter(n => n !== base)) {
      const k = t + '/' + base, s = B.samples[k]; if (!s || s.length < 8 || !pairOn(base, t) || !hasLine(t)) continue; const pl = poolOf(base, t); if (!pl) continue;
      if ((B.cool[k] || 0) > B.ticks) continue;
      const ma = s.reduce((a, x) => a + x, 0) / s.length, last = s[s.length - 1], dev = (last / ma - 1) * 100; // price = base per token
      if (dev <= -c.revDev && room() && !tooSmall) {
        const q = quoteSwap(pl.rIn, pl.rOut, size, pl.fee); const r = await botTrade('rev', [[base, t, size, q.out]], 0); B.cool[k] = B.ticks + 5;
        if (r.ok) bLog('trade', `Bought ${fmt(r.got, 4)} ${t} for ${fmt(size, 4)} ${base} (price ${dev.toFixed(2)}% under average)`, { pnl: 0, fee: BOT_NET_FEE, hash: r.hashes[0], strat: 'rev', pair: k });
      } else if (dev >= c.revDev && room()) {
        const held = c.mode === 'paper' ? (paper().tok[t] || 0) : t === 'XRP' ? Math.max(0, await botAvail('XRP')) : await botBal(t).catch(() => 0), amt = Math.min(held, size / (last || 1)); if (!(amt * last >= botMin(base)) || !(amt > 0)) continue;
        const ps = poolOf(t, base), q = quoteSwap(ps.rIn, ps.rOut, amt, ps.fee); const r = await botTrade('rev', [[t, base, amt, q.out]], 0); B.cool[k] = B.ticks + 5;
        if (r.ok) bLog('trade', `Sold ${fmt(amt, 4)} ${t} for ${fmt(r.got, 4)} ${base} (price ${dev.toFixed(2)}% over average)`, { pnl: 0, fee: BOT_NET_FEE, hash: r.hashes[0], strat: 'rev', pair: k });
      }
    }
  } catch (e) { bLog('error', 'Cycle failed: ' + (e.message || e.code || e)); }
  B.busy = false; if (S.route === 'bot') botRefreshLive();
}
function botStart() {
  if (B.run) return; if (bcfg().mode === 'paper' && bcfg().base !== 'XRP') { const P = paper(); if ((P.tok[bcfg().base] || 0) < 100) P.tok[bcfg().base] = 1000; }
  B.run = true; B.eq = []; B.eq0 = null; B.since = Date.now(); B.ticks = 0; B.opps = 0;
  bLog('system', `Bot started in ${bcfg().mode === 'live' ? 'LIVE MAINNET' : 'PAPER'} mode · trading with ${bcfg().base} · ${bcfg().sizeMode === 'pct' ? bcfg().pct + '% of balance' : fmt(bcfg().size, 4) + ' ' + bcfg().base} per trade · every ${bcfg().interval}s`);
  botTick(); B.timer = setInterval(botTick, bcfg().interval * 1000); if (S.route === 'bot') vBot($('#view'));
}
function botStop() { if (!B.run) return; B.run = false; clearInterval(B.timer); B.timer = null; B.busy = false; bLog('system', 'Bot stopped'); if (S.route === 'bot') vBot($('#view')); }

/* ---------- UI ---------- */
const BT_ICON = { trade: '⇄', opportunity: '◎', error: '!', system: '•' };
const BT_COL = { trade: 'var(--grass)', opportunity: '#7fb1ff', error: '#ff5d73', system: '#8fab9d' };
function botLogHTML() {
  const f = B.filter || 'all', rows = blog().filter(e => f === 'all' || e.type === f).slice(0, 60);
  if (!rows.length) return '<p class="dim" style="margin:0">No activity yet. Start the bot in Paper mode to watch it work.</p>';
  return `<div class="list">${rows.map(e => `<div class="it"><div class="ticon" style="width:34px;height:34px;border-radius:50%;background:${BT_COL[e.type]};color:#04140b;font-weight:800">${BT_ICON[e.type]}</div><div class="sp"><div style="font-size:14px">${esc(e.msg)}</div><div class="dim" style="font-size:11px">${new Date(e.t).toLocaleString()} · ${e.mode}${e.hash ? ` · <span class="mono">${e.hash.slice(0, 10)}…</span>` : ''}</div></div>${e.pnl != null ? `<b style="color:${e.pnl >= 0 ? 'var(--grass)' : '#ff5d73'}">${e.pnl >= 0 ? '+' : ''}${fmt(e.pnl, 4)}</b>` : ''}</div>`).join('')}</div>`;
}
function botStats() {
  const c = bcfg(), tr = blog().filter(e => e.type === 'trade' && e.mode === c.mode), arb = tr.filter(e => e.strat === 'arb');
  const pnl = arb.reduce((s, e) => s + (e.pnl || 0), 0), win = arb.length ? arb.filter(e => e.pnl > 0).length / arb.length * 100 : null, fees = tr.reduce((s, e) => s + (e.fee || 0), 0);
  return { trades: tr.length, pnl, win, fees, equity: B.eq.length ? B.eq[B.eq.length - 1].v : 0 };
}
function botRefreshLive() {
  const st = botStats(), set = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
  set('bs-trades', st.trades); set('bs-pnl', (st.pnl >= 0 ? '+' : '') + fmt(st.pnl, 5) + ' XRP'); set('bs-win', st.win == null ? '—' : st.win.toFixed(0) + '%'); set('bs-opps', B.opps); set('bs-fee', fmt(st.fees, 5) + ' XRP'); set('bs-eq', (st.equity >= 0 ? '+' : '') + fmt(st.equity, 4) + ' XRP');
  const sc = document.getElementById('b-scan'); if (sc) sc.innerHTML = botScanHTML();
  const ch = document.getElementById('b-chart'); if (ch) botChart(ch);
}
function botChart(box) {
  if (B.eq.length < 2) { box.innerHTML = '<div class="dim" style="display:grid;place-items:center;height:100%;text-align:center;padding:0 20px">The profit line appears after the first two cycles.</div>'; return; }
  const pts = B.eq.map(p => ({ t: p.t, v: p.v })), last = pts[pts.length - 1].v; const shifted = pts.map(p => ({ t: p.t, v: p.v + 1000 }));
  bindChart(box, shifted, last >= 0 ? '#14e57c' : '#ff5d73', () => { });
}
function botScanHTML() {
  const rows = (B.scan || []).slice(0, 6); const mk = BOT_PAIRS.map(k => { const p = S.pools[k], s = B.samples[k]; if (!p) return `<tr><td>${k}</td><td colspan="4" class="dim">no pool / trust line</td></tr>`; const [x, y] = k.split('/'), px = p.r[y] / p.r[x], ma = s && s.length > 3 ? s.reduce((a, b) => a + b, 0) / s.length : null, dev = ma ? (px / ma - 1) * 100 : null;
    return `<tr><td>${k}</td><td class="mono">${fmt(px, 6)}</td><td class="mono">${ma ? fmt(ma, 6) : '—'}</td><td style="color:${dev == null ? 'inherit' : dev >= 0 ? 'var(--grass)' : '#ff5d73'}">${dev == null ? '—' : (dev >= 0 ? '+' : '') + dev.toFixed(2) + '%'}</td><td>${(p.fee * 100).toFixed(2)}%</td></tr>`; }).join('');
  return `<div class="tblw"><table class="tbl"><thead><tr><th>Pair</th><th>Price</th><th>Average</th><th>Deviation</th><th>Pool fee</th></tr></thead><tbody>${mk}</tbody></table></div>
  <h4 style="margin:16px 0 8px">Best triangular routes <span class="dim" style="font-weight:400;font-size:12px">· after pool fees, on ${fmt(bcfg().size, 2)} XRP</span></h4>${rows.length ? `<div class="list">${rows.map(r => `<div class="it"><div class="sp mono" style="font-size:13px">${r.path.join(' → ')}</div><b style="color:${r.edge >= bcfg().minEdge ? 'var(--grass)' : r.edge >= 0 ? '#ffe29a' : '#ff5d73'}">${r.edge >= 0 ? '+' : ''}${r.edge.toFixed(3)}%</b></div>`).join('')}</div>` : '<p class="dim" style="margin:0">Waiting for pool data. Routes need pools and trust lines for each token.</p>'}`;
}
function vBot(v) {
  const c = bcfg(), st = botStats(), live = c.mode === 'live';
  const num = (id, label, val, step, suf) => `<div class="f"><label>${label}</label><div class="row" style="flex-wrap:nowrap"><input id="${id}" inputmode="decimal" value="${val}" ${B.run ? 'disabled' : ''}><b style="min-width:34px" class="dim">${suf}</b></div></div>`;
  v.innerHTML = `
  <div class="glass card holo" style="padding-bottom:14px"><i class="horizon"></i>
   <div class="hud"><span class="live" style="${B.run ? '' : 'filter:grayscale(1);opacity:.7'}"><i></i>${B.run ? 'BOT RUNNING' : 'BOT STOPPED'}</span><span class="mono">${live ? 'LIVE · XRPL MAINNET · REAL FUNDS' : 'PAPER · SIMULATED'}</span></div>
   <div class="herorow" style="margin-top:6px"><div class="hl"><div class="lbl">Trading Bot · session P&amp;L</div><div class="bal ${st.equity >= 0 ? 'gt' : ''}" id="bs-eq">${st.equity >= 0 ? '+' : ''}${fmt(st.equity, 4)} XRP</div><div class="chg"><small>Zero bot fee · you only pay the XRPL network fee (~0.00001 XRP) and the pool's own trading fee</small></div></div></div>
   <div class="chartbox" id="b-chart" style="height:170px"></div>
   <div class="row" style="gap:10px;margin-top:12px;flex-wrap:wrap"><div class="seg"><button data-bm="paper" class="${live ? '' : 'on'}" ${B.run ? 'disabled' : ''}>Paper</button><button data-bm="live" class="${live ? 'on' : ''}" ${B.run ? 'disabled' : ''}>Live</button></div><span class="sp"></span><button class="btn ${B.run ? 'ghost' : 'resin'}" id="b-go" style="min-width:150px">${B.run ? 'Stop bot' : 'Start bot'}</button></div>
  </div>
  <div class="pfk" style="margin:16px 0"><div class="stat"><small>Trades</small><b id="bs-trades">${st.trades}</b></div><div class="stat"><small>Arbitrage P&amp;L (${esc(c.base)})</small><b id="bs-pnl" style="font-size:16px">${st.pnl >= 0 ? '+' : ''}${fmt(st.pnl, 5)} ${esc(c.base)}</b></div><div class="stat"><small>Win rate</small><b id="bs-win">${st.win == null ? '—' : st.win.toFixed(0) + '%'}</b></div><div class="stat"><small>Opportunities</small><b id="bs-opps">${B.opps}</b></div><div class="stat"><small>Network fees</small><b id="bs-fee" style="font-size:16px">${fmt(st.fees, 5)} XRP</b></div></div>
  <div class="pgrid">
   <div class="glass card"><h3>Strategy</h3>
    <label class="chk"><input type="checkbox" id="b-arb" ${c.arb ? 'checked' : ''} ${B.run ? 'disabled' : ''}> <span><b>Triangular arbitrage</b><br><small class="dim">XRP → token → token → XRP through three pools, only when the route is profitable after pool fees.</small></span></label>
    <label class="chk" style="margin-top:10px"><input type="checkbox" id="b-rev" ${c.rev ? 'checked' : ''} ${B.run ? 'disabled' : ''}> <span><b>Mean reversion</b><br><small class="dim">Buys a token when its price falls below its recent average and sells when it rises above.</small></span></label>
    <h4 style="margin:16px 0 8px">Pairs to trade</h4><div>${BOT_PAIRS.map(k => `<label class="chip2" style="cursor:pointer"><input type="checkbox" data-bp="${k}" ${c.pairs[k] ? 'checked' : ''} ${B.run ? 'disabled' : ''}> ${k}</label>`).join('')}</div></div>
   <div class="glass card"><h3>Risk controls</h3><div class="f"><label>Trade with</label><select id="b-base" ${B.run ? 'disabled' : ''}>${BOT_NODES().map(n => `<option ${c.base === n ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    <div class="f"><label>Amount per trade</label><div class="seg" style="margin-bottom:8px"><button data-sm="fixed" class="${c.sizeMode === 'pct' ? '' : 'on'}" ${B.run ? 'disabled' : ''}>Fixed</button><button data-sm="pct" class="${c.sizeMode === 'pct' ? 'on' : ''}" ${B.run ? 'disabled' : ''}>% of balance</button></div>
    <div class="row" style="flex-wrap:nowrap"><input id="b-size" inputmode="decimal" value="${c.sizeMode === 'pct' ? c.pct : c.size}" ${B.run ? 'disabled' : ''}><b style="min-width:44px" class="dim">${c.sizeMode === 'pct' ? '%' : esc(c.base)}</b></div><div class="dim" id="b-avail" style="font-size:12px;margin-top:6px"></div></div>${num('b-edge', 'Minimum edge to trade', c.minEdge, 0.1, '%')}${num('b-dev', 'Mean-reversion trigger', c.revDev, 0.5, '%')}${num('b-slip', 'Slippage tolerance', c.slip, 0.5, '%')}${num('b-day', 'Max trades per day', c.maxDay, 1, '')}${num('b-stop', 'Stop-loss on session', c.stopLoss, 1, '%')}${num('b-int', 'Check every', c.interval, 5, 'sec')}
    <button class="btn ghost sm" id="b-reset" ${B.run ? 'disabled' : ''}>Reset paper balance (1,000 XRP)</button></div>
   <div class="glass card"><h3>Market scanner</h3><div id="b-scan">${botScanHTML()}</div></div>
   <div class="glass card"><h3>Paper wallet</h3>${kv('XRP', fmt(paper().XRP, 4))}${Object.entries(paper().tok).filter(([, a]) => a > 1e-9).map(([n, a]) => kv(esc(n), fmt(a, 4))).join('')}<p class="dim" style="font-size:12px;margin:10px 0 0">Paper mode trades against live pool prices with virtual funds. Nothing is sent to the ledger.</p></div>
  </div>
  <div class="glass card" style="margin-top:16px"><h3>Activity log <span class="row" style="gap:6px;margin-left:auto">${['all', 'trade', 'opportunity', 'error', 'system'].map(f => `<button class="btn ghost sm ${(B.filter || 'all') === f ? 'on' : ''}" data-bf="${f}">${f}</button>`).join('')}</span></h3><div id="b-log">${botLogHTML()}</div><div class="row" style="margin-top:14px;gap:8px"><button class="btn ghost sm" id="b-csv">Export CSV</button><button class="btn ghost sm" id="b-clr">Clear log</button></div></div>
  <p class="dim" style="font-size:12px;margin:14px 4px">The bot runs only while this app is open and unlocked. Trading is risky: pool prices move between checks, trades can fail or fill at a worse price, and you can lose money in Live mode. Start with Paper mode.</p>`;
  botChart($('#b-chart'));
  $$('[data-bm]', v).forEach(b => b.onclick = () => { if (b.dataset.bm === 'live' && !S.funded) return toast('Fund the wallet first', 'bad'); c.mode = b.dataset.bm; saveCfg(); vBot(v); });
  const grab = () => { const g = id => Number($('#' + id).value); c.arb = $('#b-arb').checked; c.rev = $('#b-rev').checked; c.base = $('#b-base').value; if (c.sizeMode === 'pct') c.pct = Math.min(100, Math.max(0.1, g('b-size') || 10)); else c.size = Math.max(0.0001, g('b-size') || 1); c.minEdge = Math.max(0, g('b-edge')); c.revDev = Math.max(0.2, g('b-dev') || 2); c.slip = Math.min(10, Math.max(0.1, g('b-slip') || 1)); c.maxDay = Math.max(1, Math.round(g('b-day') || 40)); c.stopLoss = Math.max(0.5, g('b-stop') || 5); c.interval = Math.max(5, Math.round(g('b-int') || 20)); $$('[data-bp]', v).forEach(x => c.pairs[x.dataset.bp] = x.checked); saveCfg(); };
  $$('input', v).forEach(i => i.onchange = grab);
  $$('[data-sm]', v).forEach(x => x.onclick = () => { grab(); c.sizeMode = x.dataset.sm; saveCfg(); vBot(v); });
  $('#b-base').onchange = () => { grab(); saveCfg(); vBot(v); };
  botSize().then(r => { const e = $('#b-avail'); if (e) e.innerHTML = `Available ${fmt(r.av, 6)} ${esc(c.base)} · next trade ${fmt(r.size, 6)} ${esc(c.base)}${r.size < botMin(c.base) ? ' <span style="color:#ff9f43">(below the ' + botMin(c.base) + ' minimum)</span>' : ''}`; }).catch(() => { const e = $('#b-avail'); if (e) e.textContent = 'Balance not available offline'; });
  $('#b-reset').onclick = () => { cfg.botPaper = { XRP: 1000, tok: {} }; saveCfg(); vBot(v); };
  $('#b-go').onclick = () => {
    if (B.run) return botStop(); grab();
    if (c.mode === 'paper') return botStart();
    openModal(`<h2>Start live trading?</h2><p class="mute">The bot will sign and send real trades from this wallet, with no further prompts, while the app stays open.</p>${kv('Network', 'XRPL MAINNET · real funds')}${kv('Trade with', esc(c.base))}${kv('Per trade', c.sizeMode === 'pct' ? c.pct + '% of balance' : fmt(c.size, 4) + ' ' + esc(c.base))}${kv('Max trades / day', c.maxDay)}${kv('Stop-loss', c.stopLoss + '%')}${kv('Slippage', c.slip + '%')}<div class="note" style="margin:12px 0">You can lose money. Prices can move between checks. Only use funds you can afford to lose.</div><div class="row"><button class="btn ghost sp" id="bl-no">Cancel</button><button class="btn resin sp" id="bl-yes">Start live bot</button></div>`);
    $('#bl-no').onclick = closeModal; $('#bl-yes').onclick = () => { closeModal(); botStart(); };
  };
  $$('[data-bf]', v).forEach(b => b.onclick = () => { B.filter = b.dataset.bf; vBot(v); });
  $('#b-clr').onclick = () => { cfg.botLog = []; saveCfg(); vBot(v); };
  $('#b-csv').onclick = () => { const q = s => '"' + String(s ?? '').replace(/"/g, '""') + '"'; const csv = 'time,mode,type,message,pnl,hash\n' + blog().map(e => [new Date(e.t).toISOString(), e.mode, e.type, e.msg, e.pnl ?? '', e.hash || ''].map(q).join(',')).join('\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'trading-bot-log.csv'; a.click(); };
}
