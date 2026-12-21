/* ===== Rewards + Admin =====
   Holder rewards: every platform token earns RW.rate % a year on what you hold.
   No server: the program lives on the XRP Ledger.
   - Config (rate, min claim, pause, token list) is an AccountSet memo signed by the rewards wallet.
   - "Collect" is a 1-drop XRP payment to the rewards wallet with a claim memo.
   - The admin page (holds the rewards seed) pays claims from the rewards wallet with a pay memo.
   Everything can be audited on XRPScan. */
const RW_DEFAULT = '';                       // rewards wallet address, set once the admin has made it
const RW_YEAR = 31536000, RW_EPOCH = 946684800;
const RW = { cfg: null, cfgAt: 0, hist: null, timer: null, pend: null };
const rwAddr = () => (cfg.rwAddr || RW_DEFAULT || '').trim();
const rwSeed = () => store.get('gr_rwseed') || '';
const rwHex = s => [...new TextEncoder().encode(s)].map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
const rwUnhex = h => { try { return new TextDecoder().decode(new Uint8Array(h.match(/../g).map(x => parseInt(x, 16)))); } catch { return ''; } };
const rwMemo = (type, obj) => [{ Memo: { MemoType: rwHex(type), MemoData: rwHex(JSON.stringify(obj)) } }];
const rwDefCfg = () => ({ v: 1, rate: 25, min: 0, paused: false, tokens: [] });
function rwMemoOf(tx, type) {
  for (const m of tx.Memos || []) { const t = rwUnhex(m.Memo?.MemoType || ''); if (t === type) { try { return JSON.parse(rwUnhex(m.Memo.MemoData || '')); } catch { return {}; } } }
  return null;
}
const rwTs = tx => (tx.date || 0) + RW_EPOCH;
const rwRate = (c, n) => { const t = (c.tokens || []).find(x => x.n === n); return Number(t && t.r != null ? t.r : c.rate) || 0; };

async function rwTxs(account, limit = 200) {
  const out = []; let marker;
  for (let i = 0; i < 3 && out.length < limit; i++) {
    const r = await rpc('account_tx', { account, limit: Math.min(200, limit - out.length), forward: false, marker });
    for (const t of r.transactions || []) { if ((t.meta?.TransactionResult || 'tesSUCCESS') === 'tesSUCCESS' && t.validated !== false) out.push(t.tx); }
    marker = r.marker; if (!marker) break;
  }
  return out;
}
/* tokens that earn: platform tokens + any the admin added */
function rwApplyTokens(c) {
  for (const t of c.tokens || []) {
    if (!t.n || !t.i || TOK.includes(t.n)) continue;
    cfg.issuers[t.n] = cfg.issuers[t.n] || t.i; if (t.h && /^[0-9A-F]{40}$/.test(t.h)) { cfg.hexes = cfg.hexes || {}; cfg.hexes[t.n] = t.h; } XT.push(t.n); TOK.push(t.n);
  }
}
async function rwLoadCfg(force) {
  const a = rwAddr(); if (!a) return null;
  if (!force && RW.cfg && Date.now() - RW.cfgAt < 300000) return RW.cfg;
  try {
    const tx = await rwTxs(a, 200);
    const f = tx.find(t => t.Account === a && t.TransactionType === 'AccountSet' && rwMemoOf(t, 'grrw-cfg'));
    RW.cfg = Object.assign(rwDefCfg(), f ? rwMemoOf(f, 'grrw-cfg') : {}); RW.cfgAt = Date.now(); RW.rwTx = tx;
    store.set('gr_rwcfg', JSON.stringify(RW.cfg));
  } catch (e) { if (!RW.cfg) { try { RW.cfg = JSON.parse(store.get('gr_rwcfg') || 'null'); } catch { } } }
  if (RW.cfg) rwApplyTokens(RW.cfg);
  return RW.cfg;
}
async function rwBoot() { if (rwAddr()) await rwLoadCfg(); }

/* what this wallet has earned so far */
async function rwStatus() {
  const a = rwAddr(), me = S.addr; if (!a || !me) return null;
  const c = await rwLoadCfg() || rwDefCfg();
  const tx = await rwTxs(me, 200);
  const pays = tx.filter(t => t.Account === a && t.Destination === me && rwMemoOf(t, 'grrw-pay'));
  const claims = tx.filter(t => t.Account === me && t.Destination === a && rwMemoOf(t, 'grrw-claim'));
  const lastPay = pays[0] ? rwTs(pays[0]) : 0;
  const first = claims.length ? rwTs(claims[claims.length - 1]) : 0;
  const t0 = Math.max(lastPay, first);
  const paidIds = new Set(pays.map(p => (rwMemoOf(p, 'grrw-pay') || {}).c));
  const pending = claims.find(x => !paidIds.has(x.hash)) || null;
  const total = {}; for (const p of pays) { const amt = p.Amount; if (amt && typeof amt === 'object') { const n = rwName(amt.currency); total[n] = (total[n] || 0) + Number(amt.value); } }
  return { c, t0, enrolled: !!t0, pending, total, pays };
}
const rwName = cur => cur.length === 40 ? rwUnhex(cur).replace(/\0+$/, '') : cur;
function rwRows(st) {
  return TOK.filter(n => needIssuer(n) && (st.c.tokens.length === 0 || true)).map(n => { const b = bal(A(n)); const r = rwRate(st.c, n); return { n, b, r, perSec: b * r / 100 / RW_YEAR }; });
}
const rwUsd = (n, x) => { const p = pxXRP(n); return p != null && S.xrpUsd ? x * p * S.xrpUsd : null; };

function vRewards(v) {
  const a = rwAddr();
  if (!a) {
    v.innerHTML = `<div class="glass card"><h3>Rewards</h3><p class="mute">The rewards wallet has not been set up yet. The admin creates it on the Admin page, then the program goes live here.</p>
    <div class="f" style="max-width:520px"><label>Rewards wallet address (from the admin)</label><input id="rw-a" class="mono" placeholder="r…" spellcheck="false"></div><button class="btn sm" id="rw-set">Connect</button></div>`;
    $('#rw-set').onclick = () => { const x = $('#rw-a').value.trim(); if (!xrpl.isValidClassicAddress(x)) return toast('Not a valid address', 'bad'); cfg.rwAddr = x; saveCfg(); vRewards(v); };
    return;
  }
  v.innerHTML = `<div class="glass card"><span class="spin"></span> Reading the rewards program from the ledger…</div>`;
  rwStatus().then(async st => {
    if (!document.body.contains(v) || S.route !== 'rewards') return;
    if (!st) return v.innerHTML = '<div class="glass card">Unlock a wallet first.</div>';
    const rows = rwRows(st); const ann = rows.reduce((s, r) => s + r.b * r.r / 100, 0);
    let rwBal = {}; try { const ai = await rpc('account_info', { account: a, ledger_index: 'current' }); rwBal['XRP|'] = Number(ai.account_data.Balance) / 1e6; } catch { }
    try { const l = await rpc('account_lines', { account: a, limit: 400 }); for (const x of l.lines) rwBal[rwName(x.currency) + '|' + x.account] = Number(x.balance); } catch { }
    const live = rows.filter(r => r.b > 0);
    v.innerHTML = `<div class="grid g12"><div>
    <div class="glass card"><h3>Your rewards</h3>
      <div class="rw-big mono" id="rw-tot" style="font-size:38px;font-weight:700;margin:6px 0">0.000000</div>
      <div class="dim" id="rw-sub" style="margin-bottom:14px">${st.enrolled ? 'Counting up live from ' + new Date(st.t0 * 1000).toLocaleString() : 'Start earning to begin counting.'}</div>
      ${st.c.paused ? '<div class="note bad">Rewards are paused by the admin.</div>' : ''}
      ${st.pending ? '<div class="note ok">Your collect request is on the ledger and waiting for the rewards wallet to pay it. Payments go out when the admin processes claims.</div>' : ''}
      <div class="row"><button class="btn sp" id="rw-go" ${st.c.paused || st.pending ? 'disabled' : ''}>${st.enrolled ? 'Collect rewards' : 'Start earning'}</button></div>
      <div class="kv" style="margin-top:12px"><span>Auto-collect <span class="dim">while the wallet is open</span></span><span class="row" style="gap:8px"><select id="rw-ah" style="width:auto">${[[1, 'every hour'], [6, 'every 6 hours'], [12, 'every 12 hours'], [24, 'every day'], [168, 'every week']].map(o => `<option value="${o[0]}" ${(cfg.autoH || 24) === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select><label style="display:flex;gap:6px;align-items:center;cursor:pointer"><input type="checkbox" id="rw-au" style="width:auto" ${cfg.autoClaim ? 'checked' : ''}> On</label></span></div>
      <div class="dim" id="rw-aus" style="font-size:12px">${cfg.autoClaim ? 'Next check ' + (cfg.autoLast ? new Date(cfg.autoLast + (cfg.autoH || 24) * 3600000).toLocaleString() : 'soon') : 'Off'}</div>
      <p class="dim" style="font-size:12px;margin:10px 0 0">${st.enrolled ? 'Collecting sends a tiny claim (about 0.00001 XRP) to the rewards wallet. It then pays each token to this wallet.' : 'One tiny transaction (about 0.00001 XRP) starts your clock. Rewards count from that moment.'}</p>
    </div>
    <div class="glass card" style="margin-top:18px"><h3>Per token</h3>
      <div id="rw-rows">${rows.map(r => `<div class="kv" data-rw="${esc(r.n)}"><span><b>${esc(r.n)}</b> <span class="dim">${fmt(r.b, 4)} held · ${fmt(r.r, 2)}% a year</span></span><span class="mono" data-v>0</span></div>`).join('')}</div>
    </div></div>
    <div><div class="glass card"><h3>Estimate</h3>
      ${kv('Rate', fmt(st.c.rate, 2) + '% a year on each token')}
      ${kv('Per day', '<span class="mono">' + rows.filter(r => r.b > 0).map(r => fmt(r.b * r.r / 100 / 365, 4) + ' ' + esc(r.n)).join(' · ') + '</span>' || '—')}
      ${kv('Per month', '<span class="mono">' + rows.filter(r => r.b > 0).map(r => fmt(r.b * r.r / 100 / 12, 4) + ' ' + esc(r.n)).join(' · ') + '</span>')}
      ${kv('Per year', '<span class="mono">' + rows.filter(r => r.b > 0).map(r => fmt(r.b * r.r / 100, 4) + ' ' + esc(r.n)).join(' · ') + '</span>')}
      ${st.c.min ? kv('Minimum per token', fmt(st.c.min, 6)) : ''}
      <p class="dim" style="font-size:12px;margin-bottom:0">Estimated from your balance now. The payout uses your balance when the claim is processed.</p></div>
    <div class="glass card" style="margin-top:18px"><h3>Rewards wallet</h3>
      ${kv('Address', `<span class="mono" style="font-size:12px">${short(a, 8)}</span>`)}
      ${Object.keys(rwBal).length ? Object.entries(rwBal).map(([k, x]) => kv(k.split('|')[0] + ' available to pay out', '<span class="mono">' + fmt(x, 2) + '</span>')).join('') : '<div class="dim">Nothing in the rewards wallet yet.</div>'}
      <p class="dim" style="font-size:12px;margin-bottom:0"><a href="https://xrpscan.com/account/${a}" target="_blank" rel="noopener">Audit every payout on XRPScan</a></p></div>
    <div class="glass card" style="margin-top:18px"><h3>Claims activity</h3><div id="rw-act" class="dim"><span class="spin"></span> reading the ledger…</div></div>
    ${Object.keys(st.total).length ? `<div class="glass card" style="margin-top:18px"><h3>Collected so far</h3>${Object.entries(st.total).map(([n, x]) => kv(esc(n), '<span class="mono">' + fmt(x, 4) + '</span>')).join('')}</div>` : ''}</div></div>`;
    const t0 = st.t0 || 0, tot = $('#rw-tot', v);
    clearInterval(RW.timer);
    const tick = () => {
      if (!document.body.contains(tot)) return clearInterval(RW.timer);
      const dt = st.enrolled ? Math.max(0, Date.now() / 1000 - t0) : 0; let usd = 0, any = false, sum = 0;
      for (const r of rows) { const x = r.perSec * dt; sum += x; const el = $(`[data-rw="${CSS.escape(r.n)}"] [data-v]`, v); if (el) el.textContent = fmt(x, 6); const u = rwUsd(r.n, x); if (u != null) { usd += u; any = true; } }
      tot.innerHTML = fmt(sum, 6) + ' <span class="dim" style="font-size:14px">tokens' + (any ? ' · ≈ $' + fmt(usd, 4) : '') + '</span>';
    };
    tick(); RW.timer = setInterval(tick, 200);
    rwTxs(a, 200).then(tx => {
      const box = $('#rw-act', v); if (!box) return;
      const paid = new Set(tx.filter(t => t.Account === a && rwMemoOf(t, 'grrw-pay')).map(t => (rwMemoOf(t, 'grrw-pay') || {}).c));
      const ev = [];
      for (const t of tx) {
        if (t.Destination === a && t.Account !== a && rwMemoOf(t, 'grrw-claim')) ev.push({ ts: rwTs(t), who: t.Account, h: t.hash, k: 'claim', ok: paid.has(t.hash) });
        else if (t.Account === a && t.Destination && rwMemoOf(t, 'grrw-pay') && t.Amount && typeof t.Amount === 'object') ev.push({ ts: rwTs(t), who: t.Destination, h: t.hash, k: 'pay', amt: fmt(Number(t.Amount.value), 4) + ' ' + rwName(t.Amount.currency) });
      }
      ev.sort((x, y) => y.ts - x.ts);
      const waiting = ev.filter(e => e.k === 'claim' && !e.ok).length, claims = ev.filter(e => e.k === 'claim').length;
      box.className = ''; box.innerHTML = `<div class="row" style="gap:18px;margin-bottom:8px"><span class="chip g">${claims} claims</span><span class="chip ${waiting ? '' : 'g'}">${waiting} waiting</span><span class="chip g">${ev.filter(e => e.k === 'pay').length} payouts</span></div>` +
        (ev.slice(0, 20).map(e => `<div class="kv"><span><span class="chip ${e.k === 'pay' ? 'g' : ''}" style="margin-right:6px">${e.k === 'pay' ? 'Paid' : e.ok ? 'Claim · paid' : 'Claim · waiting'}</span><a class="mono" style="font-size:12px" href="https://xrpscan.com/tx/${e.h}" target="_blank" rel="noopener">${short(e.who, 5)}</a>${e.who === S.addr ? ' <span class="dim">(you)</span>' : ''}</span><span class="mono" style="font-size:12px">${e.amt ? e.amt + ' · ' : ''}${new Date(e.ts * 1000).toLocaleDateString()}</span></div>`).join('') || '<div class="dim">No claims yet.</div>');
    }).catch(() => { const b = $('#rw-act', v); if (b) b.textContent = 'Could not read the ledger right now.'; });
    $('#rw-au').onchange = e => { cfg.autoClaim = e.target.checked; saveCfg(); if (cfg.autoClaim) rwAuto(true); vRewards(v); };
    $('#rw-ah').onchange = e => { cfg.autoH = +e.target.value; saveCfg(); vRewards(v); };
    $('#rw-go').onclick = async () => {
      const r = await runTx(st.enrolled ? 'Collect rewards' : 'Start earning', [['To', 'Rewards wallet ' + short(a, 6)], ['Cost', '1 drop + network fee']], { TransactionType: 'Payment', Account: S.addr, Destination: a, Amount: '1', Memos: rwMemo('grrw-claim', { t: Date.now() }) }, { go: st.enrolled ? 'Send claim' : 'Start' });
      if (r) setTimeout(() => vRewards(v), 1500);
    };
  }).catch(e => { v.innerHTML = `<div class="glass card"><h3>Rewards</h3><div class="note bad">${esc(e.message)}</div><button class="btn sm" id="rw-r">Try again</button></div>`; $('#rw-r').onclick = () => vRewards(v); });
}

/* ================= ADMIN ================= */
const AD2 = { claims: null, est: null, log: [] };
function rwWallet() { const s = rwSeed(); return s ? xrpl.Wallet.fromSeed(s) : null; }
function vAdmin(v) {
  const w = rwWallet(), a = rwAddr();
  const c = RW.cfg || rwDefCfg();
  v.innerHTML = `<div class="grid g2"><div>
  <div class="glass card"><h3>1 · Rewards wallet</h3>
  ${w ? `${kv('Address', '<span class="mono" style="font-size:12px">' + w.address + '</span> <button class="btn ghost sm" id="ad-cp">Copy</button>')}<div id="ad-bal" class="dim"><span class="spin"></span> reading balances…</div>
    <div style="display:flex;justify-content:center;margin:12px 0" id="ad-qr"></div>
    <div class="row"><button class="btn ghost sm" id="ad-show">Show seed</button><button class="btn danger sm" id="ad-rm">Remove from this device</button></div><div id="ad-seed"></div>
    <p class="dim" style="font-size:12px">Fund it with XRP (reserve) and the tokens you want to give out, then add a trust line for each token below. The seed is kept only on this device. Back it up.</p>`
      : `<p class="mute" style="margin-top:0">Create the wallet that pays out rewards, or import one. Anyone with its seed controls the rewards.</p>
    <div class="row"><button class="btn sm" id="ad-new">Generate new wallet</button></div><div class="f" style="margin-top:12px"><label>Or import a seed</label><input id="ad-imp" class="mono" placeholder="s…" spellcheck="false" autocomplete="off"></div><button class="btn ghost sm" id="ad-impgo">Import</button>`}
  </div>
  <div class="glass card" style="margin-top:18px"><h3>2 · Program settings</h3>
    <div class="row"><div class="f sp"><label>Rate (% a year, each token)</label><input id="ad-rate" inputmode="decimal" value="${c.rate}"></div><div class="f sp"><label>Minimum payout per token</label><input id="ad-min" inputmode="decimal" value="${c.min || 0}"></div></div>
    <label style="display:flex;gap:10px;align-items:center;cursor:pointer;margin-top:10px"><input type="checkbox" id="ad-pause" style="width:auto" ${c.paused ? 'checked' : ''}> Pause rewards (collects wait)</label>
    <div class="f" style="margin-top:10px"><label>Rewards wallet address that every device reads</label><input id="ad-addr" class="mono" value="${esc(a)}" placeholder="r…" spellcheck="false"></div>
  </div>
  <div class="glass card" style="margin-top:18px"><h3>3 · Platform tokens</h3>
    <p class="mute" style="margin-top:0">Every token here earns rewards and appears in the wallet, portfolio, Send and trust-line lists for everyone.</p>
    <div id="ad-toks"></div>
    <div class="row" style="margin-top:10px"><div class="f sp"><label>Symbol</label><input id="ad-ts" placeholder="e.g. HEMP" maxlength="20"></div><div class="f sp" style="flex:2"><label>Issuer address</label><input id="ad-ti" class="mono" placeholder="r…" spellcheck="false"></div><div class="f sp" style="flex:2"><label>Currency hex (optional, 40 characters)</label><input id="ad-th" class="mono" placeholder="auto from the symbol when empty" spellcheck="false" maxlength="40"></div><div class="f" style="width:90px"><label>Rate %</label><input id="ad-tr" placeholder="default"></div></div>
    <div class="row"><button class="btn ghost sm" id="ad-tadd">Add token</button><button class="btn sm" id="ad-pub" ${w ? '' : 'disabled'}>Publish settings and tokens to the ledger</button></div>
    <p class="dim" style="font-size:12px;margin-bottom:0">Publishing signs one AccountSet from the rewards wallet. All wallets pick it up within minutes.</p><div id="ad-pst"></div></div>
  </div><div>
  <div class="glass card"><h3>4 · Claims</h3><div class="row"><button class="btn ghost sm" id="ad-ref">Refresh</button><button class="btn sm" id="ad-proc" ${w ? '' : 'disabled'}>Pay all waiting claims</button><label style="display:flex;gap:8px;align-items:center;cursor:pointer"><input type="checkbox" id="ad-auto" style="width:auto" ${AD2.auto ? 'checked' : ''}> Auto-pay while this page is open</label></div><div id="ad-cl" class="dim" style="margin-top:10px">Press Refresh.</div></div>
  <div class="glass card" style="margin-top:18px"><h3>5 · Runway estimate</h3><p class="mute" style="margin-top:0">Counts every holder of each token on the ledger and works out what a full year of rewards would cost compared with what the rewards wallet holds.</p>
    <button class="btn ghost sm" id="ad-est">Calculate</button><div id="ad-es" style="margin-top:10px"></div></div>
  <div class="glass card" style="margin-top:18px"><h3>Log</h3><div id="ad-log" class="mono dim" style="font-size:12px;max-height:200px;overflow:auto">${AD2.log.join('<br>') || 'Nothing yet.'}</div></div>
  </div></div>`;
  const log = m => { AD2.log.unshift(new Date().toLocaleTimeString() + ' ' + esc(m)); const e = $('#ad-log'); if (e) e.innerHTML = AD2.log.slice(0, 80).join('<br>'); };
  let toks = (c.tokens || []).map(t => ({ ...t }));
  const drawToks = () => { $('#ad-toks').innerHTML = (['GRASS', 'RESIN', 'RLUSD', 'SWAMI', 'BLOOM', '808'].map(n => `<div class="kv"><span><b>${n}</b> <span class="dim">built in</span></span><span class="chip g">on</span></div>`).join('')) + toks.map((t, i) => `<div class="kv"><span><b>${esc(t.n)}</b> <span class="dim mono">${short(t.i, 6)}${t.r != null ? ' · ' + t.r + '%' : ''}</span></span><button class="btn ghost sm" data-rmt="${i}">Remove</button></div>`).join(''); $$('[data-rmt]', v).forEach(b => b.onclick = () => { toks.splice(+b.dataset.rmt, 1); drawToks(); }); };
  drawToks();
  if (!w) {
    $('#ad-new').onclick = () => { const g = xrpl.Wallet.generate(); store.set('gr_rwseed', g.seed); cfg.rwAddr = g.address; saveCfg(); vAdmin(v); };
    $('#ad-impgo').onclick = () => { try { const g = xrpl.Wallet.fromSeed($('#ad-imp').value.trim()); store.set('gr_rwseed', g.seed); cfg.rwAddr = g.address; saveCfg(); vAdmin(v); } catch { toast('That seed is not valid', 'bad'); } };
  } else {
    $('#ad-cp').onclick = () => copy(w.address); $('#ad-qr').innerHTML = qrSVG(w.address, 150);
    $('#ad-show').onclick = () => { $('#ad-seed').innerHTML = `<div class="note" style="margin-top:10px"><span class="mono" style="word-break:break-all">${w.seed}</span><br><button class="btn ghost sm" id="ad-cs" style="margin-top:8px">Copy seed</button></div>`; $('#ad-cs').onclick = () => copy(w.seed, 'Seed copied'); };
    $('#ad-rm').onclick = () => { if (confirmTwice($('#ad-rm'), 'Click again: back up the seed first')) { store.del('gr_rwseed'); vAdmin(v); } };
    rpc('account_info', { account: w.address, ledger_index: 'current' }).then(async i => { const l = await rpc('account_lines', { account: w.address, limit: 400 }); if (!$('#ad-bal')) return; $('#ad-bal').innerHTML = kv('XRP', fmt(Number(i.account_data.Balance) / 1e6, 4)) + l.lines.map(x => kv(esc(rwName(x.currency)), fmt(Number(x.balance), 4))).join(''); }).catch(e => { if ($('#ad-bal')) $('#ad-bal').innerHTML = e.code === 'actNotFound' ? '<div class="note">Not activated yet. Send at least 1 XRP to this address.</div>' : esc(e.message); });
  }
  $('#ad-tadd').onclick = () => {
    const n = $('#ad-ts').value.trim(), i = $('#ad-ti').value.trim(), r = $('#ad-tr').value.trim(), h = ($('#ad-th').value || '').trim().toUpperCase();
    if (h && !/^[0-9A-F]{40}$/.test(h)) return toast('Currency hex must be exactly 40 characters, 0-9 and A-F', 'bad');
    if (!n || !/^[A-Za-z0-9$_-]{1,20}$/.test(n)) return toast('Use letters and digits for the symbol', 'bad');
    if (!xrpl.isValidClassicAddress(i)) return toast('Issuer is not a valid address', 'bad');
    if (TOK.includes(n) && !toks.find(t => t.n === n)) return toast(n + ' is already on the platform', 'bad');
    toks = toks.filter(t => t.n !== n); toks.push({ n, i, ...(h ? { h } : {}), ...(r ? { r: Number(r) } : {}) }); $('#ad-ts').value = $('#ad-ti').value = $('#ad-tr').value = $('#ad-th').value = ''; drawToks();
  };
  $('#ad-pub').onclick = async () => {
    const ww = rwWallet(); if (!ww) return;
    const nc = { v: 1, rate: Number($('#ad-rate').value) || 0, min: Number($('#ad-min').value) || 0, paused: $('#ad-pause').checked, tokens: toks, ...(window.TC_READ ? { tc: window.TC_READ() } : (RW.cfg && RW.cfg.tc ? { tc: RW.cfg.tc } : {})) };
    const ad = $('#ad-addr').value.trim(); if (ad && xrpl.isValidClassicAddress(ad)) { cfg.rwAddr = ad; saveCfg(); }
    if (ww.address !== rwAddr()) return $('#ad-pst').innerHTML = '<div class="note bad">The address above must be the rewards wallet address.</div>';
    $('#ad-pst').innerHTML = '<span class="spin"></span> signing…';
    try { const r = await signAndSubmit(ww, { TransactionType: 'AccountSet', Account: ww.address, Memos: rwMemo('grrw-cfg', nc) }); RW.cfg = nc; RW.cfgAt = Date.now(); rwApplyTokens(nc); $('#ad-pst').innerHTML = `<div class="note ok">Published. <a href="https://xrpscan.com/tx/${r.hash}" target="_blank" rel="noopener">View</a></div>`; log('Published settings: ' + nc.rate + '%, ' + toks.length + ' extra token(s)'); }
    catch (e) { $('#ad-pst').innerHTML = `<div class="note bad">${esc(e.message)}</div>`; }
  };
  $('#ad-addr').onchange = () => { const x = $('#ad-addr').value.trim(); if (xrpl.isValidClassicAddress(x)) { cfg.rwAddr = x; saveCfg(); toast('Saved', 'ok'); } };

  /* claims */
  async function scan() {
    const a2 = rwAddr(); if (!a2) throw new Error('Set the rewards wallet address first');
    const tx = await rwTxs(a2, 400);
    const paid = new Set(tx.filter(t => t.Account === a2 && rwMemoOf(t, 'grrw-pay')).map(t => (rwMemoOf(t, 'grrw-pay') || {}).c));
    const lastPay = {}; for (const t of tx) if (t.Account === a2 && t.Destination && rwMemoOf(t, 'grrw-pay') && !lastPay[t.Destination]) lastPay[t.Destination] = rwTs(t);
    const claims = tx.filter(t => t.Destination === a2 && t.Account !== a2 && rwMemoOf(t, 'grrw-claim'));
    const firstClaim = {}; for (const t of claims) firstClaim[t.Account] = Math.min(firstClaim[t.Account] || 1e12, rwTs(t));
    const waiting = claims.filter(t => !paid.has(t.hash)).reverse();
    return { waiting, lastPay, firstClaim };
  }
  async function drawClaims() {
    const box = $('#ad-cl'); box.innerHTML = '<span class="spin"></span>';
    try { AD2.claims = await scan(); const n = AD2.claims.waiting.length; box.innerHTML = n ? `<b>${n}</b> claim${n > 1 ? 's' : ''} waiting` + AD2.claims.waiting.slice(0, 15).map(t => kv('<span class="mono">' + short(t.Account, 6) + '</span>', new Date(rwTs(t) * 1000).toLocaleString())).join('') : 'No claims waiting.'; }
    catch (e) { box.innerHTML = `<div class="note bad">${esc(e.message)}</div>`; }
  }
  async function payAll() {
    const ww = rwWallet(); if (!ww) return; const cf = RW.cfg || rwDefCfg();
    if (cf.paused) return log('Rewards are paused. Nothing paid.');
    const s = AD2.claims || await scan();
    for (const cl of s.waiting) {
      const who = cl.Account, ts = rwTs(cl); const t0 = s.lastPay[who] || (s.firstClaim[who] < ts ? s.firstClaim[who] : 0);
      try {
        if (!t0) { await signAndSubmit(ww, { TransactionType: 'Payment', Account: ww.address, Destination: who, Amount: '1', Memos: rwMemo('grrw-pay', { c: cl.hash, e: 1 }) }); s.lastPay[who] = ts; log('Enrolled ' + short(who, 6)); continue; }
        const lines = (await rpc('account_lines', { account: who, limit: 400 })).lines;
        let sent = 0;
        for (const n of TOK) {
          const ta = A(n); if (!ta.issuer) continue; const b = lines.filter(l => l.account === ta.issuer && l.currency === ta.hex).reduce((q, l) => q + Number(l.balance), 0);
          const amt = b * rwRate(cf, n) / 100 * (ts - t0) / RW_YEAR; if (!(amt > 0) || amt < (cf.min || 0) || amt < 0.000001) continue;
          const val = Number(amt.toPrecision(12)).toString().includes('e') ? amt.toFixed(10) : String(Number(amt.toPrecision(12)));
          await signAndSubmit(ww, { TransactionType: 'Payment', Account: ww.address, Destination: who, Amount: { currency: ta.hex, issuer: ta.issuer, value: val }, Memos: rwMemo('grrw-pay', { c: cl.hash }) });
          log('Paid ' + val + ' ' + n + ' to ' + short(who, 6)); sent++;
        }
        if (!sent) { await signAndSubmit(ww, { TransactionType: 'Payment', Account: ww.address, Destination: who, Amount: '1', Memos: rwMemo('grrw-pay', { c: cl.hash, z: 1 }) }); log('Nothing owed to ' + short(who, 6) + ' (marked done)'); }
        s.lastPay[who] = ts;
      } catch (e) { log('Could not pay ' + short(who, 6) + ': ' + e.message); }
    }
    AD2.claims = null; drawClaims();
  }
  $('#ad-ref').onclick = drawClaims; $('#ad-proc').onclick = async () => { $('#ad-proc').disabled = true; await payAll(); $('#ad-proc').disabled = false; };
  $('#ad-auto').onchange = e => { AD2.auto = e.target.checked; clearInterval(AD2.autoT); if (AD2.auto) AD2.autoT = setInterval(async () => { if (!document.body.contains($('#ad-cl')) || AD2.busy) return; AD2.busy = true; try { AD2.claims = null; await payAll(); } finally { AD2.busy = false; } }, 60000); };

  /* runway */
  $('#ad-est').onclick = async () => {
    const out = $('#ad-es'); out.innerHTML = '<span class="spin"></span> counting holders…'; const cf = { ...(RW.cfg || rwDefCfg()), rate: Number($('#ad-rate').value) || 0, tokens: toks };
    let mine = {}; try { const l = await rpc('account_lines', { account: rwAddr(), limit: 400 }); for (const x of l.lines) mine[x.currency + '|' + x.account] = Number(x.balance); } catch { }
    const rows = [];
    for (const n of TOK) {
      const ta = A(n); if (!ta.issuer) continue;
      try {
        const h = await snapshotHolders(ta.hex, ta.issuer, 0, (k, p) => out.innerHTML = `<span class="spin"></span> ${n}: ${k} holders…`);
        const held = h.out.reduce((s, x) => s + x.held, 0);
        const yr = held * rwRate(cf, n) / 100, have = mine[ta.hex + '|' + ta.issuer] || 0;
        rows.push({ n, holders: h.out.length, held, yr, have, days: yr > 0 ? have / (yr / 365) : Infinity });
      } catch (e) { rows.push({ n, err: e.message }); }
    }
    out.innerHTML = rows.map(r => r.err ? kv(esc(r.n), '<span class="dim">' + esc(r.err) + '</span>') : `<div class="kv"><span><b>${esc(r.n)}</b> <span class="dim">${r.holders} holders · ${fmt(r.held, 2)} held</span></span><span class="mono">${fmt(r.yr, 2)} / yr · wallet ${fmt(r.have, 2)} · ${isFinite(r.days) ? '≈ ' + fmt(r.days, 0) + ' days' : '∞'}</span></div>`).join('') + '<p class="dim" style="font-size:12px;margin-bottom:0">Assumes every holder collects. Holders include pools and exchanges, so real cost is usually lower. Add the “wallet” amount before the days run out.</p>';
  };
  drawClaims();
}

/* ===== Admin gate: password, then optional Face ID for this device ===== */
const ADMIN_HASH = 'bf3e9a40aadf777ae843cc5327a5628615f20fee26287bbf795df752cbaca7e2';
const admSha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
const admB64 = u => btoa(String.fromCharCode(...new Uint8Array(u))), admUn = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const AM = { ok: false };
(() => {
  const inner = vAdmin;
  vAdmin = function (v) {
    if (AM.ok) { inner(v); const t = document.createElement('div'); t.className = 'glass card'; t.style.cssText = 'margin-top:18px;max-width:560px'; t.id = 'adm-bio'; t.innerHTML = admBioCard(); v.append(t); admBioWire(v); return; }
    const faceId = store.get('gr_admbio');
    v.innerHTML = `<div class="glass card" style="max-width:460px;margin:40px auto"><h3>Admin</h3><p class="mute" style="margin-top:0">Admin access only.</p>
    ${faceId ? '<button class="btn sp" id="am-face" style="width:100%;margin-bottom:12px">Unlock with Face ID</button>' : ''}
    <div class="f"><label>Admin password</label><input id="am-pw" type="password" autocomplete="off" spellcheck="false"></div><div id="am-er"></div>
    <button class="btn ${faceId ? 'ghost ' : ''}sp" id="am-go" style="width:100%">Unlock</button></div>`;
    const go = async () => { if (await admSha($('#am-pw').value) === ADMIN_HASH) { AM.ok = true; vAdmin(v); } else { $('#am-er').innerHTML = '<div class="note bad">Wrong password.</div>'; $('#am-pw').value = ''; } };
    $('#am-go').onclick = go; $('#am-pw').onkeydown = e => { if (e.key === 'Enter') go(); };
    if (faceId) $('#am-face').onclick = async () => {
      try { await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ id: admUn(faceId), type: 'public-key', transports: ['internal'] }], userVerification: 'required', timeout: 60000 } }); AM.ok = true; vAdmin(v); }
      catch (e) { $('#am-er').innerHTML = '<div class="note bad">Face ID did not unlock: ' + esc(e.message || 'cancelled') + '. Use the password.</div>'; }
    };
  };
})();
const admBioCard = () => '<h3>Face ID for admin</h3>' + (store.get('gr_admbio') ? '<p class="mute" style="margin-top:0">Face ID is set up on this device.</p><button class="btn ghost sm" id="adm-boff">Turn off</button>' : '<p class="mute" style="margin-top:0">Unlock the admin page with Face ID or Touch ID on this device instead of typing the password.</p><button class="btn sm" id="adm-bon">Set up Face ID</button>') + '<button class="btn ghost sm" id="adm-lock" style="margin-left:8px">Lock admin</button><div id="adm-bst"></div>';
function admBioWire(v) {
  const c = $('#adm-bio'); if (!c) return;
  $('#adm-lock').onclick = () => { AM.ok = false; vAdmin(v); };
  if ($('#adm-boff')) $('#adm-boff').onclick = () => { store.del('gr_admbio'); c.innerHTML = admBioCard(); admBioWire(v); };
  if ($('#adm-bon')) $('#adm-bon').onclick = async () => {
    try {
      if (!(window.PublicKeyCredential && navigator.credentials)) throw new Error('Face ID is not available in this view');
      const cr = await navigator.credentials.create({ publicKey: { rp: { name: 'GRASS & RESIN Admin' }, user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'admin', displayName: 'GRASS & RESIN Admin' }, challenge: crypto.getRandomValues(new Uint8Array(32)), pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' }, timeout: 60000 } });
      store.set('gr_admbio', admB64(cr.rawId)); c.innerHTML = admBioCard(); admBioWire(v); $('#adm-bst').innerHTML = '<div class="note ok">Face ID is on for admin.</div>';
    } catch (e) { $('#adm-bst').innerHTML = '<div class="note bad">' + esc(e.message || 'Cancelled') + '</div>'; }
  };
}

/* ===== Auto-collect: sends the claim for you on a timer while the wallet is unlocked ===== */
let rwAutoBusy = false;
async function rwAuto(now) {
  if (!cfg.autoClaim || rwAutoBusy || !S.wallet || !S.addr || !rwAddr()) return;
  const gap = (cfg.autoH || 24) * 3600000;
  if (!now && cfg.autoLast && Date.now() - cfg.autoLast < gap) return;
  rwAutoBusy = true;
  try {
    const st = await rwStatus(); if (!st || st.c.paused || st.pending) return;
    if (st.enrolled && Date.now() / 1000 - st.t0 < Math.min(gap / 1000, 3600)) return;
    await signAndSubmit(S.wallet, { TransactionType: 'Payment', Account: S.addr, Destination: rwAddr(), Amount: '1', Memos: rwMemo('grrw-claim', { t: Date.now(), auto: 1 }) });
    cfg.autoLast = Date.now(); saveCfg(); toast(st.enrolled ? 'Rewards claim sent automatically' : 'Rewards started automatically', 'ok');
  } catch (e) { cfg.autoLast = Date.now() - gap + 600000; /* retry in 10 min */ } finally { rwAutoBusy = false; }
}
setInterval(() => rwAuto(false), 60000); setTimeout(() => rwAuto(false), 15000);
