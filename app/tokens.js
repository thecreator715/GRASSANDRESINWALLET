'use strict';
/* ---------- CREATE TOKEN + MY TOKENS ---------- */
const TK = { step: 0, d: null, sel: null, tab: 'overview', data: {}, run: null };
const tkRecs = () => { try { return JSON.parse(store.get('gr_mytok') || '[]'); } catch { return []; } };
const tkSave = a => store.set('gr_mytok', JSON.stringify(a));
const tkDraft = () => ({ sym: '', name: '', desc: '', img: '', supply: '1000000', issMode: 'gen', issSeed: '', recvMode: 'conn', recvSeed: '', f: { defRipple: true, reqAuth: false, noFreeze: false, clawback: false, noXRP: false }, rate: 0, tick: 0, domain: '', pools: [], ack1: false, ack2: false });
const TC_DEF = { on: true, tok: 'XRP', amt: 1, to: '' };
const tcCfg = () => Object.assign({}, TC_DEF, (typeof RW !== 'undefined' && RW.cfg && RW.cfg.tc) || {});
const tcTo = () => tcCfg().to || (typeof rwAddr === 'function' ? rwAddr() : '');
const hexAscii = s => [...s].map(c => c.charCodeAt(0).toString(16).padStart(2, '0')).join('').toUpperCase();
const tkWal = seed => { try { return seed ? xrpl.Wallet.fromSeed(seed) : null; } catch { return null; } };
const tkCur = sym => curHex(sym);
const tkQA = q => { const m = tkRecs().find(r => r.sym === q); return m ? { cur: m.sym, hex: m.hex, issuer: m.issuer } : A(q); };
const tkQUsd = q => { if (q === 'XRP') return S.xrpUsd; if (q === 'RLUSD') return 1; const m = tkRecs().find(r => r.sym === q); const p = m ? (TK.data[m.sym] && TK.data[m.sym].px) : pxXRP(q); return p && S.xrpUsd ? (m ? p : p * S.xrpUsd) : null; };
async function tkAcct(addr) { try { const r = await rpc('account_info', { account: addr, ledger_index: 'validated' }); return { xrp: Number(r.account_data.Balance) / 1e6, flags: r.account_data.Flags, rate: r.account_data.TransferRate, tick: r.account_data.TickSize, domain: r.account_data.Domain, owner: r.account_data.OwnerCount, regkey: r.account_data.RegularKey }; } catch { return null; } }
const tkNeed = d => ({ iss: +(S.reserve.base + 0.6).toFixed(2), rec: +(S.reserve.base + S.reserve.inc * (1 + d.pools.length * 2) + 0.6).toFixed(2) });

/* ----- low-level runner with a centred progress pop-up ----- */
async function tkExec(title, plan, from = 0, done) {
  const wr = w => w === 'conn' ? S.wallet : w;
  const draw = (i, err) => `<h2>${esc(title)}</h2><div class="steps tkst">${plan.map((p, k) => `<div class="stp ${k < i ? 'done' : k === i && !err ? 'on' : k === i && err ? 'bad' : ''}">${k < i ? '✓' : k === i ? (err ? '✕' : '<span class="spin"></span>') : '○'} ${esc(p.t)}</div>`).join('')}</div>${err ? `<div class="note bad">${esc(err)}</div><div class="row" style="margin-top:12px"><button class="btn ghost sp" id="tk-x">Close</button><button class="btn sp" id="tk-r">Retry this step</button></div>` : '<p class="dim" style="font-size:12px;margin:10px 0 0">Signing locally and waiting for the ledger to validate each step. Keep this window open.</p>'}`;
  for (let i = from; i < plan.length; i++) {
    openModal(draw(i));
    try { const p = plan[i]; p.r = await signAndSubmit(wr(p.w), JSON.parse(JSON.stringify(p.tx)), () => { }); if (p.after) await p.after(p.r); }
    catch (e) {
      openModal(draw(i, e.message)); $('#tk-x').onclick = () => { closeModal(); loadAll(); }; $('#tk-r').onclick = () => tkExec(title, plan, i, done); return;
    }
  }
  try { await loadAll(); } catch { }
  if (done) done(plan);
}
function tkDone(html) { openModal(html + '<div class="row" style="margin-top:14px"><button class="btn sp" id="tk-ok">Close</button></div>'); $('#tk-ok').onclick = closeModal; }

/* ================= CREATE ================= */
const TK_STEPS = ['Token', 'Wallets', 'Settings', 'Pools', 'Launch'];
function vCreate(v) {
  if (!TK.d) TK.d = tkDraft(); const d = TK.d;
  const bar = `<div class="tkbar">${TK_STEPS.map((s, i) => `<button class="${i === TK.step ? 'on' : i < TK.step ? 'ok' : ''}" data-st="${i}"><i>${i < TK.step ? '✓' : i + 1}</i>${s}</button>`).join('')}</div>`;
  v.innerHTML = `${bar}<div id="tk-body"></div><div class="row" style="margin-top:16px;justify-content:space-between"><button class="btn ghost" id="tk-back" ${TK.step ? '' : 'disabled'}>← Back</button>${TK.step < 4 ? '<button class="btn" id="tk-next">Next →</button>' : ''}</div>`;
  const body = $('#tk-body'); [tkS0, tkS1, tkS2, tkS3, tkS4][TK.step](body, d);
  const go2 = n => { if (n > TK.step && !tkValid(TK.step, d)) return; TK.step = Math.max(0, Math.min(4, n)); vCreate(v); window.scrollTo({ top: 0 }); };
  $('#tk-back').onclick = () => go2(TK.step - 1); if ($('#tk-next')) $('#tk-next').onclick = () => go2(TK.step + 1);
  $$('[data-st]', v).forEach(b => b.onclick = () => go2(+b.dataset.st));
}
function tkValid(s, d) {
  const bad = m => (toast(m, 'bad'), false);
  if (s === 0) {
    if (!/^[A-Za-z0-9]{3,20}$/.test(d.sym)) return bad('Symbol: 3 to 20 letters or digits');
    if (d.sym.toUpperCase() === 'XRP') return bad('XRP is reserved'); if (TOK.includes(d.sym)) return bad(d.sym + ' already exists on the platform');
    const n = Number(d.supply); if (!(n > 0) || n > 1e15) return bad('Supply must be between 1 and 1,000,000,000,000,000');
  }
  if (s === 1) { if (!tkWal(d.issSeed)) return bad('Generate or import the issuer wallet'); if (d.recvMode !== 'conn' && !tkWal(d.recvSeed)) return bad('Generate or import the receiver wallet'); if (d.recvMode !== 'conn' && tkWal(d.recvSeed).address === tkWal(d.issSeed).address) return bad('Issuer and receiver must be different wallets'); if (S.addr === tkWal(d.issSeed).address) return bad('The issuer cannot be your connected wallet'); }
  if (s === 2) { if (d.rate < 0 || d.rate > 100) return bad('Transfer fee is 0 to 100%'); if (d.tick && (d.tick < 3 || d.tick > 15)) return bad('Tick size is 3 to 15'); }
  return true;
}
function tkS0(el, d) {
  el.innerHTML = `<div class="grid g2"><div class="glass card"><h3>1 · Token details</h3>
  <div class="row"><div class="f sp"><label>Symbol (3 to 20 letters or digits)</label><input id="t-sym" maxlength="20" value="${esc(d.sym)}" placeholder="e.g. HEMP"></div><div class="f sp"><label>Name</label><input id="t-name" maxlength="40" value="${esc(d.name)}" placeholder="Hemp Coin"></div></div>
  <div class="f"><label>Total supply (issued once to the receiver wallet)</label><input id="t-sup" inputmode="decimal" value="${esc(d.supply)}"></div>
  <div class="f"><label>Description</label><input id="t-desc" maxlength="200" value="${esc(d.desc)}" placeholder="What the token is for"></div>
  <div class="f"><label>Image URL (optional, shown in My Tokens)</label><input id="t-img" value="${esc(d.img)}" placeholder="https://…" spellcheck="false"></div>
  <div class="note">Symbols of 3 characters are standard codes. Longer symbols are stored as a 40-character hex code: <span class="mono" id="t-hex">${esc(tkCur(d.sym || 'TOKEN'))}</span></div></div>
  <div class="glass card"><h3>How token creation works on the XRPL</h3><ol class="tkol"><li><b>Issuer wallet</b>: the account that creates the token. Everything it sends out is the token.</li><li><b>Receiver wallet</b>: the first holder. It trusts the issuer, then receives the whole supply.</li><li>Both wallets must be <b>activated with XRP</b> (about ${S.reserve.base} XRP reserve each, plus a little for fees and trust lines).</li><li>The receiver sets a <b>trust line</b> to the issuer for the supply.</li><li>The issuer <b>sends the supply</b> to the receiver.</li><li>Optionally the receiver opens <b>AMM pools</b> so people can trade it.</li></ol>
  <div class="note">Creation fee: <b>${tcCfg().on && tcTo() ? fmt(tcCfg().amt, 6) + ' ' + esc(tcCfg().tok) : 'none'}</b>${tcCfg().on && tcTo() ? ', paid from your connected wallet at launch.' : ''}</div></div></div>`;
  const b = (id, k, f) => $('#' + id).oninput = e => { d[k] = f ? f(e.target.value) : e.target.value; };
  b('t-sym', 'sym', x => x.trim()); b('t-name', 'name'); b('t-sup', 'supply', x => x.replace(/,/g, '').trim()); b('t-desc', 'desc'); b('t-img', 'img', x => x.trim());
  $('#t-sym').addEventListener('input', () => $('#t-hex').textContent = tkCur(d.sym || 'TOKEN'));
}
function tkS1(el, d) {
  const iw = tkWal(d.issSeed), rw = d.recvMode === 'conn' ? { address: S.addr } : tkWal(d.recvSeed), nd = tkNeed(d);
  const wcard = (key, title, w, extra, need, note) => `<div class="glass card"><h3>${title}</h3>${extra}${w ? `<div class="kv"><span>Address</span><span class="mono" style="font-size:12px">${w.address} <button class="btn ghost sm" data-cp="${w.address}">Copy</button></span></div>${key === 'iss' || d.recvMode !== 'conn' ? `<div class="kv"><span>Seed (secret)</span><span class="mono" style="font-size:12px"><span id="sd-${key}">••••••••••••••••</span> <button class="btn ghost sm" data-sh="${key}">Show</button> <button class="btn ghost sm" data-cps="${key}">Copy</button></span></div>` : ''}
  <div id="act-${key}" class="dim"><span class="spin"></span> checking activation…</div><div style="display:flex;justify-content:center;margin:10px 0">${qrSVG(w.address, 130)}</div>
  <div class="row"><button class="btn ghost sm" data-chk="${key}">Check again</button>${key === 'iss' || d.recvMode !== 'conn' ? `<button class="btn sm" data-fund="${key}">Fund ${need} XRP from my wallet</button>` : ''}</div><p class="dim" style="font-size:12px;margin-bottom:0">${note}</p>` : '<p class="dim">Choose how to set this wallet up.</p>'}</div>`;
  el.innerHTML = `<div class="glass card" style="margin-bottom:16px"><h3>2 · Issuer and receiver wallets</h3><div class="tkchk">${[['Issuer wallet created and activated with XRP', 'c1'], ['Receiver wallet created and activated with XRP', 'c2'], ['Receiver trust line to the issuer (set automatically at launch)', 'c3'], ['Issuer sends the supply to the receiver (automatic)', 'c4']].map(([t, i], k) => `<div id="${i}"><i>${k + 1}</i><span>${t}</span><em></em></div>`).join('')}</div>
  <p class="mute" style="margin-bottom:0">Both wallets need XRP on the ledger before they can do anything: send at least <b>${S.reserve.base} XRP</b> to each address (the "Fund" buttons send it from your connected wallet). If you skip it, launch will fund them for you. Keep the issuer separate from the receiver: the issuer is the token's identity, the receiver is where it is held and traded from.</p></div>
  <div class="grid g2">${wcard('iss', 'Issuer wallet', iw, `<div class="row"><button class="btn sm ${d.issMode === 'gen' && iw ? '' : 'ghost'}" id="i-gen">Generate new</button><button class="btn ghost sm" id="i-imp">Import seed</button></div>`, nd.iss, 'Needs the base reserve plus a little for fees. Back up its seed: it controls the token.')}
  ${wcard('rec', 'Receiver wallet', rw, `<div class="row"><button class="btn sm ${d.recvMode === 'conn' ? '' : 'ghost'}" id="r-conn">My connected wallet</button><button class="btn ghost sm" id="r-gen">Generate new</button><button class="btn ghost sm" id="r-imp">Import seed</button></div>`, nd.rec, d.recvMode === 'conn' ? 'Your connected wallet is already active. It will hold the supply and open the pools.' : `Needs the base reserve plus ${S.reserve.inc} XRP for each trust line and pool.`)}</div>`;
  const reload = () => vCreate($('#view'));
  $('#i-gen').onclick = () => { if (d.issSeed && !confirm('Replace the issuer wallet? Make sure the old seed is saved.')) return; d.issSeed = xrpl.Wallet.generate().seed; d.issMode = 'gen'; reload(); };
  $('#i-imp').onclick = () => { const s = prompt('Paste the issuer seed (s…)'); if (!s) return; if (!tkWal(s.trim())) return toast('Not a valid seed', 'bad'); d.issSeed = s.trim(); d.issMode = 'imp'; reload(); };
  $('#r-conn').onclick = () => { d.recvMode = 'conn'; reload(); };
  $('#r-gen').onclick = () => { d.recvSeed = xrpl.Wallet.generate().seed; d.recvMode = 'gen'; reload(); };
  $('#r-imp').onclick = () => { const s = prompt('Paste the receiver seed (s…)'); if (!s) return; if (!tkWal(s.trim())) return toast('Not a valid seed', 'bad'); d.recvSeed = s.trim(); d.recvMode = 'imp'; reload(); };
  $$('[data-cp]', el).forEach(b => b.onclick = () => copy(b.dataset.cp, 'Address copied'));
  $$('[data-sh]', el).forEach(b => b.onclick = () => { const k = b.dataset.sh, s = k === 'iss' ? d.issSeed : d.recvSeed, e = $('#sd-' + k); e.textContent = e.textContent.startsWith('•') ? s : '••••••••••••••••'; });
  $$('[data-cps]', el).forEach(b => b.onclick = () => copy(b.dataset.cps === 'iss' ? d.issSeed : d.recvSeed, 'Seed copied: store it safely'));
  const st = {}; const paint = () => {
    for (const [k, w] of [['iss', iw], ['rec', rw]]) { const e = $('#act-' + k); if (!e || !w) continue; const a = st[k]; e.innerHTML = a === undefined ? '<span class="spin"></span> checking activation…' : a ? `<span class="chip g">Activated · ${fmt(a.xrp, 4)} XRP</span>` : `<span class="chip a">Not activated yet</span> <span class="dim" style="font-size:12px">send ${k === 'iss' ? nd.iss : nd.rec} XRP to this address</span>`; }
    const ck = (id, ok) => { const e = $('#' + id); if (e) { e.className = ok ? 'ok' : ''; e.querySelector('em').textContent = ok ? '✓' : ''; } };
    ck('c1', !!st.iss); ck('c2', !!st.rec); ck('c3', false); ck('c4', false);
  };
  const chk = async () => { for (const [k, w] of [['iss', iw], ['rec', rw]]) if (w) { st[k] = await tkAcct(w.address); paint(); } }; paint(); chk();
  $$('[data-chk]', el).forEach(b => b.onclick = () => { delete st[b.dataset.chk]; paint(); chk(); });
  $$('[data-fund]', el).forEach(b => b.onclick = async () => {
    const k = b.dataset.fund, w = k === 'iss' ? iw : rw, amt = k === 'iss' ? nd.iss : nd.rec; if (!w) return;
    await runTx('Activate ' + (k === 'iss' ? 'issuer' : 'receiver') + ' wallet', [['Send', `<b>${amt} XRP</b>`], ['To', `<span class="mono" style="font-size:12px">${w.address}</span>`], ['Purpose', 'Activates the account and covers its reserve']], { TransactionType: 'Payment', Account: S.addr, Destination: w.address, Amount: String(Math.round(amt * 1e6)) }, { go: 'Send XRP' });
    delete st[k]; paint(); chk();
  });
}
function tkS2(el, d) {
  const f = d.f, sw = (k, t, h, extra = '') => `<label class="tksw"><input type="checkbox" data-f="${k}" ${f[k] ? 'checked' : ''} ${extra}><span><b>${t}</b><small>${h}</small></span></label>`;
  el.innerHTML = `<div class="grid g2"><div class="glass card"><h3>3 · Token settings</h3>
  ${sw('defRipple', 'Allow trading and pools (DefaultRipple)', 'Recommended. Without it holders cannot trade the token with each other or put it in an AMM pool.')}
  ${sw('reqAuth', 'Require authorization (RequireAuth)', 'Only holders you approve may hold the token. Pools cannot be created for these tokens.')}
  ${sw('noFreeze', 'No freeze, permanently (NoFreeze)', 'Gives up the ability to freeze holders or the whole token. Cannot be undone.')}
  ${sw('clawback', 'Allow clawback (irreversible)', 'Lets the issuer take tokens back from holders. Must be on before any trust line exists. Cannot be undone, and cannot be combined with NoFreeze.')}
  ${sw('noXRP', 'Refuse XRP payments (DisallowXRP)', 'A hint to wallets that this account should not receive XRP.')}</div>
  <div class="glass card"><h3>Fees and identity</h3>
  <div class="row"><div class="f sp"><label>Transfer fee, % (0 to 100)</label><input id="s-rate" inputmode="decimal" value="${d.rate}"></div><div class="f sp"><label>Tick size (3 to 15, 0 = off)</label><input id="s-tick" inputmode="numeric" value="${d.tick}"></div></div>
  <div class="f"><label>Domain (optional, e.g. mytoken.com)</label><input id="s-dom" value="${esc(d.domain)}" spellcheck="false"></div>
  <div class="note">The transfer fee is charged on every transfer between holders, not on the first issuance. It is paid by the sender on top of the amount. Pool trades also pay it. Tick size limits price precision in the order book.</div></div></div>`;
  $$('[data-f]', el).forEach(c => c.onchange = () => { d.f[c.dataset.f] = c.checked; if (d.f.noFreeze && d.f.clawback) { d.f[c.dataset.f] = false; c.checked = false; toast('NoFreeze and clawback cannot both be on', 'bad'); } if (d.f.reqAuth) d.pools = []; });
  $('#s-rate').oninput = e => d.rate = Number(e.target.value) || 0; $('#s-tick').oninput = e => d.tick = Math.round(Number(e.target.value) || 0); $('#s-dom').oninput = e => d.domain = e.target.value.trim();
}
const tkQuotes = () => ['XRP', ...TOK, ...tkRecs().map(r => r.sym)];
function tkS3(el, d) {
  if (d.f.reqAuth) { el.innerHTML = '<div class="glass card"><h3>4 · Pools</h3><div class="note bad">Pools are unavailable while RequireAuth is on. Go back and switch it off, or add pools later once you have authorized the pool.</div></div>'; return; }
  const sup = Number(d.supply);
  const draw = () => {
    el.innerHTML = `<div class="glass card"><h3>4 · AMM pools (optional)</h3><p class="mute" style="margin-top:0">Create one or more pools while you create the token. Pair it with XRP, GRASS, RESIN, RLUSD or any platform token. Set how much of the supply goes in and the starting price: the quote side is worked out for you. Each pool is created by the receiver wallet.</p><div id="pl-list"></div><button class="btn ghost" id="pl-add">＋ Add a pool</button></div>`;
    $('#pl-list').innerHTML = d.pools.map((p, i) => poolCard(p, i)).join('') || '<div class="dim" style="margin-bottom:12px">No pools yet. You can add them later from My Tokens.</div>';
    $('#pl-add').onclick = () => { d.pools.push({ q: d.pools.length ? 'GRASS' : 'XRP', t: Math.round(sup * 0.1), price: 1, fee: 0.3 }); draw(); };
    $$('[data-pq]', el).forEach(s => s.onchange = () => { d.pools[+s.dataset.pq].q = s.value; draw(); });
    $$('[data-pd]', el).forEach(b => b.onclick = () => { d.pools.splice(+b.dataset.pd, 1); draw(); });
    $$('[data-pf]', el).forEach(i => i.oninput = () => { const p = d.pools[+i.dataset.pi], v = Number(i.value) || 0, k = i.dataset.pf; if (k === 't') p.t = v; if (k === 'price') p.price = v; if (k === 'fee') p.fee = v; if (k === 'qa') p.price = p.t > 0 ? v / p.t : 0; if (k === 'pct') p.t = sup * v / 100; upd(+i.dataset.pi, k); });
    $$('[data-qrow]', el).forEach(() => { });
  };
  const poolCard = (p, i) => {
    const qa = p.t * p.price, usd = tkQUsd(p.q), have = p.q === 'XRP' ? spendable() : bal(tkQA(p.q)), conn = d.recvMode === 'conn';
    return `<div class="glass card tkpool" id="pc-${i}"><div class="row" style="justify-content:space-between"><b>Pool ${i + 1}: ${esc(d.sym || 'TOKEN')} / ${esc(p.q)}</b><button class="btn ghost sm" data-pd="${i}">Remove</button></div>
    <div class="row"><div class="f sp"><label>Pair with</label><select data-pq="${i}">${tkQuotes().map(q => `<option ${q === p.q ? 'selected' : ''}>${esc(q)}</option>`).join('')}</select></div><div class="f sp"><label>Pool fee, %</label><input data-pf="fee" data-pi="${i}" inputmode="decimal" value="${p.fee}"></div></div>
    <div class="row"><div class="f sp"><label>${esc(d.sym || 'Token')} to deposit</label><input data-pf="t" data-pi="${i}" inputmode="decimal" value="${p.t}"></div><div class="f sp"><label>% of supply</label><input data-pf="pct" data-pi="${i}" inputmode="decimal" value="${(p.t / sup * 100).toFixed(2)}"></div></div>
    <div class="row"><div class="f sp"><label>Peg: 1 ${esc(d.sym || 'token')} = how many ${esc(p.q)}</label><input data-pf="price" data-pi="${i}" inputmode="decimal" value="${p.price}"></div><div class="f sp"><label>${esc(p.q)} to deposit</label><input data-pf="qa" data-pi="${i}" inputmode="decimal" value="${numStr(+qa.toFixed(8))}"></div></div>
    <div class="tkest" id="est-${i}"></div></div>`;
  };
  const upd = (i, from) => {
    const p = d.pools[i], qa = p.t * p.price, usd = tkQUsd(p.q), have = p.q === 'XRP' ? spendable() : bal(tkQA(p.q)), conn = d.recvMode === 'conn', e = $('#est-' + i); if (!e) return;
    const set = (k, v) => { const x = $(`[data-pf="${k}"][data-pi="${i}"]`); if (x && k !== from) x.value = v; };
    set('t', p.t); set('pct', (p.t / sup * 100).toFixed(2)); set('price', p.price); set('qa', numStr(+qa.toFixed(8)));
    e.innerHTML = `${kv('Starting price', `1 ${esc(d.sym)} = <b>${fmt(p.price, 8)} ${esc(p.q)}</b>${usd ? ` <span class="dim">≈ ${usd2(p.price * usd)}</span>` : ''}`)}${kv('Reverse', `1 ${esc(p.q)} = ${p.price > 0 ? fmt(1 / p.price, 8) : '—'} ${esc(d.sym)}`)}${kv('Deposit', `<b>${fmt(p.t, 4)} ${esc(d.sym)}</b> (${(p.t / sup * 100).toFixed(2)}% of supply) + <b>${fmt(qa, 6)} ${esc(p.q)}</b>`)}${kv('Pool value (both sides)', usd ? usd2(qa * usd * 2) : 'needs a market price for ' + esc(p.q))}${usd ? kv('Fully diluted value at this price', usd2(sup * p.price * usd)) : ''}${kv('Pool share you get', '100% of LP tokens (you are the only provider)')}${kv('Pool creation cost', `${S.reserve.inc} XRP (a one-time fee, the ledger keeps it)`)}${conn ? kv(esc(p.q) + ' in your wallet', `${fmt(have, 6)} ${have >= qa ? '<span class="chip g">enough</span>' : '<span class="chip a">short by ' + fmt(qa - have, 6) + '</span>'}`) : ''}`;
    if (p.t > sup) e.innerHTML += '<div class="note bad">That is more than the whole supply.</div>';
  };
  const usd2 = n => n >= 1 ? '$' + fmt(n, 2) : '$' + fmt(n, 6);
  draw(); d.pools.forEach((_, i) => upd(i));
}
function tkPlan(d, accts) {
  const iw = tkWal(d.issSeed), conn = d.recvMode === 'conn', rw = conn ? S.wallet : tkWal(d.recvSeed), rwA = rw.address, hex = tkCur(d.sym), sup = numStr(Number(d.supply)), nd = tkNeed(d), plan = [], tc = tcCfg(), to = tcTo();
  if (tc.on && Number(tc.amt) > 0 && to) plan.push({ t: `Pay creation fee: ${fmt(tc.amt, 6)} ${tc.tok}`, w: 'conn', tx: { TransactionType: 'Payment', Account: S.addr, Destination: to, Amount: tc.tok === 'XRP' ? String(Math.round(tc.amt * 1e6)) : amountObj(A(tc.tok), numStr(tc.amt)) } });
  if (!accts.iss) plan.push({ t: `Activate the issuer wallet (${nd.iss} XRP)`, w: 'conn', tx: { TransactionType: 'Payment', Account: S.addr, Destination: iw.address, Amount: String(Math.round(nd.iss * 1e6)) } });
  if (!conn && !accts.rec) plan.push({ t: `Activate the receiver wallet (${nd.rec} XRP)`, w: 'conn', tx: { TransactionType: 'Payment', Account: S.addr, Destination: rwA, Amount: String(Math.round(nd.rec * 1e6)) } });
  const ia = { TransactionType: 'AccountSet', Account: iw.address };
  if (d.f.defRipple) plan.push({ t: 'Issuer: allow trading and pools (DefaultRipple)', w: iw, tx: { ...ia, SetFlag: 8 } });
  if (d.f.reqAuth) plan.push({ t: 'Issuer: require authorization', w: iw, tx: { ...ia, SetFlag: 2 } });
  if (d.f.clawback) plan.push({ t: 'Issuer: enable clawback', w: iw, tx: { ...ia, SetFlag: 16 } });
  if (d.f.noXRP) plan.push({ t: 'Issuer: disallow XRP', w: iw, tx: { ...ia, SetFlag: 3 } });
  const misc = { ...ia }; if (d.rate > 0) misc.TransferRate = Math.round(1e9 + d.rate * 1e7); if (d.tick) misc.TickSize = d.tick; if (d.domain) misc.Domain = hexAscii(d.domain);
  if (misc.TransferRate || misc.TickSize || misc.Domain) plan.push({ t: 'Issuer: transfer fee, tick size and domain', w: iw, tx: misc });
  plan.push({ t: 'Receiver: set the trust line to the issuer', w: conn ? 'conn' : rw, tx: { TransactionType: 'TrustSet', Account: rwA, LimitAmount: { currency: hex, issuer: iw.address, value: sup } } });
  if (d.f.reqAuth) plan.push({ t: 'Issuer: authorize the receiver trust line', w: iw, tx: { TransactionType: 'TrustSet', Account: iw.address, LimitAmount: { currency: hex, issuer: rwA, value: '0' }, Flags: 0x00010000 } });
  plan.push({ t: `Issuer: send ${fmt(Number(sup), 4)} ${d.sym} to the receiver`, w: iw, tx: { TransactionType: 'Payment', Account: iw.address, Destination: rwA, Amount: { currency: hex, issuer: iw.address, value: sup } } });
  if (d.f.noFreeze) plan.push({ t: 'Issuer: give up freezing (NoFreeze)', w: iw, tx: { ...ia, SetFlag: 6 } });
  d.pools.forEach((p, i) => {
    const qa = tkQA(p.q), qv = numStr(+(p.t * p.price).toFixed(8)), tok = { cur: d.sym, hex, issuer: iw.address };
    if (!conn) { if (p.q !== 'XRP') { plan.push({ t: `Receiver: trust line for ${p.q}`, w: rw, tx: { TransactionType: 'TrustSet', Account: rwA, LimitAmount: { currency: qa.hex, issuer: qa.issuer, value: '1000000000000' } } }); } plan.push({ t: `Send ${qv} ${p.q} to the receiver for pool ${i + 1}`, w: 'conn', tx: { TransactionType: 'Payment', Account: S.addr, Destination: rwA, Amount: amountObj(qa, qv) } }); }
    plan.push({ t: `Create pool ${i + 1}: ${d.sym} / ${p.q}`, w: conn ? 'conn' : rw, tx: { TransactionType: 'AMMCreate', Account: rwA, Amount: amountObj(tok, numStr(p.t)), Amount2: amountObj(qa, qv), TradingFee: Math.round(p.fee * 1000), Fee: String(Math.round(S.reserve.inc * 1e6)) } });
  });
  return plan;
}
async function tkS4(el, d) {
  const iw = tkWal(d.issSeed), conn = d.recvMode === 'conn', rw = conn ? { address: S.addr } : tkWal(d.recvSeed);
  el.innerHTML = '<div class="glass card"><span class="spin"></span> checking wallets…</div>';
  const accts = { iss: await tkAcct(iw.address), rec: conn ? { xrp: S.xrp } : await tkAcct(rw.address) };
  let plan; try { plan = tkPlan(d, accts); } catch (e) { return el.innerHTML = `<div class="note bad">${esc(e.message)}</div>`; }
  const tc = tcCfg(), nd = tkNeed(d), sup = Number(d.supply);
  const xrpOut = (tc.on && tc.tok === 'XRP' && tcTo() ? Number(tc.amt) : 0) + (accts.iss ? 0 : nd.iss) + (!conn && !accts.rec ? nd.rec : 0) + (conn ? S.reserve.inc * (1 + d.pools.length) : 0) + plan.length * 0.00002 + d.pools.reduce((a, p) => a + (p.q === 'XRP' && conn ? p.t * p.price : 0), 0) + d.pools.reduce((a, p) => a + (p.q === 'XRP' && !conn ? p.t * p.price : 0), 0);
  const warn = []; if (xrpOut > spendable()) warn.push(`Your wallet has about ${fmt(spendable(), 4)} XRP spendable; this launch needs about ${fmt(xrpOut, 4)}.`);
  if (tc.on && tc.tok !== 'XRP' && tcTo() && bal(A(tc.tok)) < tc.amt) warn.push(`The creation fee needs ${fmt(tc.amt, 6)} ${tc.tok} in your wallet.`);
  d.pools.forEach(p => { const need = p.t * p.price; if (p.q !== 'XRP' && bal(tkQA(p.q)) < need) warn.push(`Not enough ${p.q} for the ${d.sym}/${p.q} pool (need ${fmt(need, 6)}).`); });
  el.innerHTML = `<div class="grid g2"><div class="glass card"><h3>5 · Review</h3>${kv('Token', `<b>${esc(d.sym)}</b> ${esc(d.name)}`)}${kv('Supply', fmt(sup, 4))}${kv('Currency code', `<span class="mono" style="font-size:11px">${tkCur(d.sym)}</span>`)}${kv('Issuer', `<span class="mono" style="font-size:12px">${iw.address}</span>`)}${kv('Receiver', `<span class="mono" style="font-size:12px">${rw.address}</span>`)}${kv('Settings', [d.f.defRipple && 'Trading on', d.f.reqAuth && 'RequireAuth', d.f.noFreeze && 'NoFreeze', d.f.clawback && 'Clawback', d.f.noXRP && 'DisallowXRP'].filter(Boolean).join(', ') || 'Defaults')}${kv('Transfer fee', d.rate + '%')}${kv('Pools', d.pools.length ? d.pools.map(p => `${esc(d.sym)}/${esc(p.q)}`).join(', ') : 'None')}${kv('Creation fee', tc.on && tcTo() ? `<b>${fmt(tc.amt, 6)} ${esc(tc.tok)}</b>` : 'None')}${kv('Issuer wallet', accts.iss ? '<span class="chip g">activated</span>' : `<span class="chip a">will be funded ${nd.iss} XRP</span>`)}${kv('Receiver wallet', conn || accts.rec ? '<span class="chip g">ready</span>' : `<span class="chip a">will be funded ${nd.rec} XRP</span>`)}${kv('Estimated XRP out of your wallet', `<b>${fmt(xrpOut, 4)} XRP</b>`)}
  ${warn.map(w => `<div class="note bad" style="margin-top:8px">${esc(w)}</div>`).join('')}</div>
  <div class="glass card"><h3>What will happen</h3><div class="steps tkst">${plan.map((p, i) => `<div class="stp"><b>${i + 1}</b> ${esc(p.t)}</div>`).join('')}</div>
  <label class="tksw" style="margin-top:12px"><input type="checkbox" id="k1" ${d.ack1 ? 'checked' : ''}><span><b>I saved the issuer ${conn ? '' : 'and receiver '}seed${conn ? '' : 's'}</b><small>Anyone with the issuer seed controls the token. Lost seeds cannot be recovered.</small></span></label>
  <label class="tksw"><input type="checkbox" id="k2" ${d.ack2 ? 'checked' : ''}><span><b>I understand this is live XRPL mainnet and cannot be undone</b><small>Fees, reserves and the creation fee are not refunded.</small></span></label>
  <button class="btn wide resin" id="k-go" style="margin-top:12px" ${warn.length ? 'disabled' : ''}>Create ${esc(d.sym)} on mainnet</button></div></div>`;
  $('#k1').onchange = e => d.ack1 = e.target.checked; $('#k2').onchange = e => d.ack2 = e.target.checked;
  $('#k-go').onclick = async () => {
    if (!d.ack1 || !d.ack2) return toast('Tick both boxes first', 'bad');
    const recs = tkRecs(), iw2 = tkWal(d.issSeed), hex = tkCur(d.sym);
    const rec = { id: Date.now(), sym: d.sym, name: d.name, desc: d.desc, img: d.img, hex, issuer: iw2.address, issSeed: d.issSeed, recv: rw.address, recvSeed: conn ? '' : d.recvSeed, supply: sup, at: Date.now(), f: { ...d.f }, rate: d.rate, tick: d.tick, domain: d.domain, pools: d.pools.map(p => ({ q: p.q, t: p.t, price: p.price, fee: p.fee })), cost: { fee: tc.on && tcTo() ? { tok: tc.tok, amt: Number(tc.amt) } : null, dep: d.pools.map(p => ({ q: p.q, amt: p.t * p.price, usd: tkQUsd(p.q) })) } };
    recs.push(rec); tkSave(recs);
    tkExec('Creating ' + d.sym, plan, 0, () => {
      TK.d = null; TK.step = 0; TK.sel = rec.id; TK.tab = 'overview';
      tkDone(`<h2 class="gt">✓ ${esc(d.sym)} is live on mainnet</h2><div class="note ok">The token, its settings and ${d.pools.length} pool(s) are on the ledger.</div>${kv('Issuer', `<span class="mono" style="font-size:12px">${rec.issuer}</span>`)}${kv('Currency', `<span class="mono" style="font-size:11px">${hex}</span>`)}${kv('Supply sent to', `<span class="mono" style="font-size:12px">${rec.recv}</span>`)}<p><a href="https://xrpscan.com/account/${rec.issuer}" target="_blank" rel="noopener">View on XRPScan ↗</a></p>`);
      $('#tk-ok').onclick = () => { closeModal(); go('mytokens'); };
    });
  };
}

/* ================= MY TOKENS ================= */
async function tkLoad(r) {
  const D = TK.data[r.sym] = TK.data[r.sym] || {}; D.loading = true;
  const [ai, gb, al, tx1, tx2] = await Promise.allSettled([tkAcct(r.issuer), rpc('gateway_balances', { account: r.issuer, ledger_index: 'validated' }), rpc('account_lines', { account: r.issuer, limit: 400 }), rpc('account_tx', { account: r.issuer, limit: 40 }), rpc('account_tx', { account: r.recv, limit: 40 })]);
  D.acct = ai.value; D.obl = gb.status === 'fulfilled' ? Number((gb.value.obligations || {})[r.hex] || 0) : null;
  D.holders = al.status === 'fulfilled' ? al.value.lines.filter(l => l.currency === r.hex && Number(l.balance) < 0).map(l => ({ a: l.account, b: -Number(l.balance) })).sort((x, y) => y.b - x.b) : [];
  D.tx = [...(tx1.value ? tx1.value.transactions : []), ...(tx2.value ? tx2.value.transactions : [])].sort((a, b) => (b.tx.date || 0) - (a.tx.date || 0)).filter((t, i, a) => a.findIndex(z => z.tx.hash === t.tx.hash) === i).slice(0, 60);
  D.pools = [];
  for (const p of r.pools || []) {
    try {
      const qa = tkQA(p.q), res = await rpc('amm_info', { asset: assetObj({ cur: r.sym, hex: r.hex, issuer: r.issuer }), asset2: assetObj(qa) }), a = res.amm;
      const get = x => typeof x === 'string' ? { c: 'XRP', v: Number(x) / 1e6 } : { c: x.currency, v: Number(x.value) };
      let t = get(a.amount), q = get(a.amount2); if (t.c !== r.hex) [t, q] = [q, t];
      const ln = await rpc('account_lines', { account: r.recv, peer: a.account, limit: 20 }).catch(() => ({ lines: [] })), mine = Number((ln.lines.find(l => l.currency === a.lp_token.currency) || { balance: 0 }).balance), tot = Number(a.lp_token.value), sh = tot > 0 ? mine / tot : 0;
      D.pools.push({ q: p.q, t: t.v, qv: q.v, price: q.v / t.v, fee: a.trading_fee / 1000, share: sh, myT: t.v * sh, myQ: q.v * sh, acct: a.account });
    } catch (e) { D.pools.push({ q: p.q, err: e.message }); }
  }
  const main = D.pools.find(p => p.price); const qu = main ? tkQUsd(main.q) : null; D.px = main && qu ? main.price * qu : null; if (D.px && main.q === 'XRP') D.pxQ = main.price;
  try { const ln = await rpc('account_lines', { account: r.recv, peer: r.issuer, limit: 20 }); D.recvBal = Number((ln.lines.find(l => l.currency === r.hex) || { balance: 0 }).balance); } catch { D.recvBal = null; }
  D.loading = false; D.at = Date.now();
}
function vMyTokens(v) {
  const recs = tkRecs();
  if (!recs.length) { v.innerHTML = `<div class="glass card" style="text-align:center;padding:40px 20px"><h2 class="gt">No tokens yet</h2><p class="mute">Create your own token on the XRP Ledger in a few guided steps, with pools if you like.</p><button class="btn" data-go="create">Create a token</button></div>`; $('[data-go]', v).onclick = () => go('create'); return; }
  const r = recs.find(x => x.id === TK.sel) || recs[0]; TK.sel = r.id; const D = TK.data[r.sym];
  const tabs = [['overview', 'Overview'], ['pnl', 'PNL'], ['portfolio', 'Portfolio'], ['activity', 'Activity'], ['settings', 'Settings']];
  v.innerHTML = `<div class="tkpick">${recs.map(x => `<button class="${x.id === r.id ? 'on' : ''}" data-sel="${x.id}">${x.img ? `<img src="${esc(x.img)}" alt="" onerror="this.remove()">` : ''}<b>${esc(x.sym)}</b></button>`).join('')}<button class="ghost" data-go="create">＋ New</button></div>
  <div class="tabs" style="margin:12px 0">${tabs.map(([k, l]) => `<button data-tab="${k}" class="${TK.tab === k ? 'on' : ''}">${l}</button>`).join('')}</div><div id="tk-tab">${D && D.at ? '' : '<div class="glass card"><span class="spin"></span> reading the ledger…</div>'}</div>`;
  $$('[data-sel]', v).forEach(b => b.onclick = () => { TK.sel = +b.dataset.sel; vMyTokens(v); }); $$('[data-tab]', v).forEach(b => b.onclick = () => { TK.tab = b.dataset.tab; vMyTokens(v); }); $('[data-go]', v).onclick = () => go('create');
  const paint = () => { const e = $('#tk-tab'); if (e && TK.data[r.sym] && TK.data[r.sym].at) tkTab(e, r, TK.data[r.sym]); };
  if (D && D.at) paint(); if (!D || !D.at || Date.now() - D.at > 20000) tkLoad(r).then(paint).catch(e => { const x = $('#tk-tab'); if (x) x.innerHTML = `<div class="note bad">${esc(e.message)}</div>`; });
}
const tkUsd = n => n == null ? '—' : (n >= 1 ? '$' + fmt(n, 2) : '$' + fmt(n, 6));
function tkTab(el, r, D) {
  const sup = Number(r.supply), circ = D.obl != null ? D.obl - 0 : sup, held = D.recvBal || 0, ext = Math.max(0, circ - held - D.pools.reduce((a, p) => a + (p.t || 0), 0));
  if (TK.tab === 'overview') {
    const f = D.acct ? D.acct.flags : 0, chips = [[0x800000, 'Trading on'], [0x40000, 'RequireAuth'], [0x200000, 'NoFreeze'], [0x400000, 'Frozen'], [0x80000000, 'Clawback']].filter(([m]) => (f & m) !== 0 || (f >>> 0 & m) !== 0).map(([, t]) => `<span class="chip">${t}</span>`).join(' ');
    el.innerHTML = `<div class="grid g2"><div class="glass card"><h3>${esc(r.sym)} ${r.name ? '· ' + esc(r.name) : ''}</h3>${r.desc ? `<p class="mute" style="margin-top:0">${esc(r.desc)}</p>` : ''}${kv('Price', D.px ? `<b>${tkUsd(D.px)}</b>${D.pools[0] && D.pools[0].price ? ` <span class="dim">${fmt(D.pools[0].price, 8)} ${esc(D.pools[0].q)}</span>` : ''}` : '<span class="dim">No pool yet</span>')}${kv('Supply issued', fmt(sup, 4))}${kv('Held by the issuer wallet', 'none, all sent to the receiver')}${kv('Circulating', fmt(circ, 4))}${kv('Market cap', tkUsd(D.px ? circ * D.px : null))}${kv('Fully diluted', tkUsd(D.px ? sup * D.px : null))}${kv('Holders', D.holders.length)}${kv('Created', new Date(r.at).toLocaleString())}<div style="margin-top:8px">${chips || '<span class="dim">default settings</span>'}</div></div>
    <div class="glass card"><h3>Addresses</h3>${kv('Issuer', `<span class="mono" style="font-size:12px">${short(r.issuer, 8)}</span> <button class="btn ghost sm" data-cp="${r.issuer}">Copy</button>`)}${kv('Receiver', `<span class="mono" style="font-size:12px">${short(r.recv, 8)}</span> <button class="btn ghost sm" data-cp="${r.recv}">Copy</button>`)}${kv('Currency (hex)', `<span class="mono" style="font-size:11px">${r.hex}</span>`)}${kv('Issuer XRP', D.acct ? fmt(D.acct.xrp, 4) : '—')}<div class="row" style="margin-top:10px"><a class="btn ghost sm" href="https://xrpscan.com/account/${r.issuer}" target="_blank" rel="noopener">XRPScan ↗</a><button class="btn ghost sm" id="tk-rf">Refresh</button></div></div></div>
    <div class="glass card" style="margin-top:16px"><h3>Pools</h3>${D.pools.length ? `<div class="tw"><table><tr><th>Pair</th><th>Price</th><th>Liquidity</th><th>Fee</th><th>Your share</th></tr>${D.pools.map(p => p.err ? `<tr><td>${esc(r.sym)}/${esc(p.q)}</td><td colspan="4" class="dim">not found yet</td></tr>` : `<tr><td><b>${esc(r.sym)} / ${esc(p.q)}</b></td><td class="mono">${fmt(p.price, 8)}</td><td class="mono">${fmt(p.t, 2)} ${esc(r.sym)} + ${fmt(p.qv, 4)} ${esc(p.q)}</td><td>${p.fee}%</td><td>${(p.share * 100).toFixed(2)}%</td></tr>`).join('')}</table></div>` : '<p class="dim">No pools yet. Add one in Settings.</p>'}</div>`;
  }
  if (TK.tab === 'pnl') {
    const cost = (r.cost.fee ? (r.cost.fee.tok === 'XRP' ? r.cost.fee.amt * (S.xrpUsd || 0) : (tkQUsd(r.cost.fee.tok) || 0) * r.cost.fee.amt) : 0) + r.cost.dep.reduce((a, x) => a + (x.usd ? x.amt * x.usd : 0), 0);
    const lp = D.pools.reduce((a, p) => a + (p.err ? 0 : (p.myT || 0) * (D.px || 0) + (p.myQ || 0) * (tkQUsd(p.q) || 0)), 0), wal = held * (D.px || 0), val = lp + wal, pnl = val - cost;
    el.innerHTML = `<div class="grid g2"><div class="glass card"><h3>Profit and loss</h3><div class="stat" style="margin-bottom:12px"><small>Estimated PNL</small><b style="color:${pnl >= 0 ? 'var(--grass)' : '#ff8a8a'};font-size:28px">${pnl >= 0 ? '+' : ''}${tkUsd(pnl)}</b><small>${cost > 0 ? ((pnl / cost) * 100).toFixed(1) + '% on cost' : ''}</small></div>${kv('Cost basis (fee + quote deposits)', tkUsd(cost))}${kv('Pool position value', tkUsd(lp))}${kv(`Receiver wallet ${esc(r.sym)}`, `${fmt(held, 4)} · ${tkUsd(wal)}`)}${kv('Total value now', `<b>${tkUsd(val)}</b>`)}<p class="dim" style="font-size:12px;margin-bottom:0">Tokens you minted cost nothing, so only the creation fee and the quote assets you put in pools count as cost. Network fees and reserves are excluded. Values use the live pool price.</p></div>
    <div class="glass card"><h3>Cost detail</h3>${r.cost.fee ? kv('Creation fee', `${fmt(r.cost.fee.amt, 6)} ${esc(r.cost.fee.tok)}`) : ''}${r.cost.dep.map((x, i) => kv(`Pool ${i + 1} deposit`, `${fmt(x.amt, 6)} ${esc(r.pools[i].q)}${x.usd ? ' · ' + tkUsd(x.amt * x.usd) : ''}`)).join('') || '<p class="dim">No pool deposits.</p>'}<h3 style="margin-top:14px">Pool positions now</h3>${D.pools.filter(p => !p.err).map(p => kv(`${esc(r.sym)}/${esc(p.q)}`, `${fmt(p.myT, 4)} ${esc(r.sym)} + ${fmt(p.myQ, 4)} ${esc(p.q)}`)).join('') || '<p class="dim">None.</p>'}</div></div>`;
  }
  if (TK.tab === 'portfolio') {
    const hs = D.holders, totH = hs.reduce((a, h) => a + h.b, 0) || 1, ml = new Set([r.recv, ...D.pools.map(p => p.acct)]);
    el.innerHTML = `<div class="grid g2"><div class="glass card"><h3>Your ${esc(r.sym)} portfolio</h3>${kv('Receiver wallet balance', `<b>${fmt(held, 4)} ${esc(r.sym)}</b> · ${tkUsd(held * (D.px || 0))}`)}${D.pools.filter(p => !p.err).map(p => kv(`In pool ${esc(r.sym)}/${esc(p.q)}`, `${fmt(p.myT, 4)} ${esc(r.sym)} + ${fmt(p.myQ, 4)} ${esc(p.q)}`)).join('')}${kv('Share of supply held in wallet', ((held / sup) * 100).toFixed(2) + '%')}${kv('Spread to other holders', fmt(ext, 4) + ' ' + esc(r.sym))}</div>
    <div class="glass card"><h3>Holders (${hs.length})</h3>${hs.length ? hs.slice(0, 12).map(h => `<div class="kv"><span class="mono" style="font-size:12px">${short(h.a, 7)} ${h.a === r.recv ? '<span class="chip g">you</span>' : ml.has(h.a) ? '<span class="chip">pool</span>' : ''}</span><span>${fmt(h.b, 2)} <span class="dim">${((h.b / totH) * 100).toFixed(1)}%</span></span></div><div class="bar"><i style="width:${Math.max(1, (h.b / totH) * 100)}%"></i></div>`).join('') : '<p class="dim">No holders yet.</p>'}</div></div>
    <div class="glass card" style="margin-top:16px"><h3>Recent activity</h3>${tkRows(D.tx.slice(0, 8), r)}</div>`;
  }
  if (TK.tab === 'activity') el.innerHTML = `<div class="glass card"><h3>All activity · issuer and receiver</h3>${tkRows(D.tx, r)}</div>`;
  if (TK.tab === 'settings') tkSettings(el, r, D);
  $$('[data-cp]', el).forEach(b => b.onclick = () => copy(b.dataset.cp, 'Copied')); const rf = $('#tk-rf', el); if (rf) rf.onclick = () => { delete TK.data[r.sym]; vMyTokens($('#view')); };
}
function tkRows(txs, r) {
  if (!txs.length) return '<p class="dim">Nothing yet.</p>';
  return txs.map(t => { const x = t.tx, m = t.meta || {}; let what = x.TransactionType, amt = ''; if (x.TransactionType === 'Payment') { const d = m.delivered_amount || x.Amount, isX = typeof d === 'string'; amt = `${fmt(isX ? Number(d) / 1e6 : Number(d.value), 6)} ${isX ? 'XRP' : curName(d.currency)}`; what = x.Account === r.issuer ? 'Issued / sent' : x.Destination === r.issuer ? 'Returned to issuer' : 'Transfer'; } else if (x.TransactionType === 'AMMCreate') what = 'Pool created'; else if (x.TransactionType === 'TrustSet') what = 'Trust line'; else if (x.TransactionType === 'AccountSet') what = 'Settings changed';
    return `<div class="kv"><span><b>${what}</b> ${amt} <span class="dim mono" style="font-size:11px">${short(x.Account, 4)}${x.Destination ? ' → ' + short(x.Destination, 4) : ''}</span></span><span class="dim" style="font-size:12px">${x.date ? new Date((x.date + RIPPLE_EPOCH) * 1000).toLocaleString() : ''} <a href="https://xrpscan.com/tx/${x.hash}" target="_blank" rel="noopener">↗</a>${m.TransactionResult && m.TransactionResult !== 'tesSUCCESS' ? ' <span class="chip a">' + m.TransactionResult + '</span>' : ''}</span></div>`; }).join('');
}
function tkSettings(el, r, D) {
  const iw = tkWal(r.issSeed), rw = r.recvSeed ? tkWal(r.recvSeed) : S.wallet, f = D.acct ? D.acct.flags >>> 0 : 0, nf = !!(f & 0x200000), frozen = !!(f & 0x400000), ra = !!(f & 0x40000), black = D.acct && D.acct.regkey === 'rrrrrrrrrrrrrrrrrrrrrhoLvTp';
  const send = (title, rows, who, tx, ok) => { openModal(`<h2>${esc(title)}</h2>${rows.map(([a, b]) => kv(a, b)).join('')}<div class="row" style="margin-top:14px"><button class="btn ghost sp" id="tk-no">Cancel</button><button class="btn sp" id="tk-yes">Sign and send</button></div>`); $('#tk-no').onclick = closeModal; $('#tk-yes').onclick = () => tkExec(title, [{ t: title, w: who, tx }], 0, () => { delete TK.data[r.sym]; tkDone(`<h2 class="gt">✓ Done</h2><div class="note ok">${esc(title)} validated on mainnet.</div>`); $('#tk-ok').onclick = () => { closeModal(); vMyTokens($('#view')); }; }); };
  el.innerHTML = `<div class="grid g2"><div class="glass card"><h3>Issuer settings</h3>${kv('Transfer fee', D.acct && D.acct.rate ? ((D.acct.rate - 1e9) / 1e7).toFixed(2) + '%' : '0%')}${kv('Tick size', D.acct && D.acct.tick || 'off')}${kv('Domain', D.acct && D.acct.domain ? esc(xrpl.convertHexToString(D.acct.domain)) : 'none')}
  <div class="row" style="margin-top:10px"><div class="f sp"><label>Transfer fee %</label><input id="se-rate" inputmode="decimal" value="${D.acct && D.acct.rate ? ((D.acct.rate - 1e9) / 1e7) : 0}"></div><div class="f sp"><label>Tick size</label><input id="se-tick" value="${D.acct && D.acct.tick || 0}"></div></div><div class="f"><label>Domain</label><input id="se-dom" value="${D.acct && D.acct.domain ? esc(xrpl.convertHexToString(D.acct.domain)) : ''}"></div><button class="btn sm" id="se-save" ${black ? 'disabled' : ''}>Update settings</button>
  <h3 style="margin-top:18px">Freeze</h3><p class="dim" style="font-size:12px">${nf ? 'NoFreeze is on: freezing is permanently disabled.' : frozen ? 'The whole token is frozen: holders cannot transfer.' : 'Freezing is available.'}</p><button class="btn ghost sm" id="se-frz" ${nf || black ? 'disabled' : ''}>${frozen ? 'Unfreeze token' : 'Freeze token globally'}</button></div>
  <div class="glass card"><h3>Supply</h3><div class="f"><label>Mint more ${esc(r.sym)} to the receiver</label><input id="se-mint" inputmode="decimal" placeholder="amount"></div><button class="btn sm" id="se-mintgo" ${black ? 'disabled' : ''}>Mint</button>
  <div class="f" style="margin-top:12px"><label>Burn from the receiver (sent back to the issuer)</label><input id="se-burn" inputmode="decimal" placeholder="amount"></div><button class="btn ghost sm" id="se-burngo">Burn</button>
  ${ra ? `<div class="f" style="margin-top:12px"><label>Authorize a holder (RequireAuth)</label><input id="se-auth" class="mono" placeholder="r…"></div><button class="btn ghost sm" id="se-authgo">Authorize</button>` : ''}
  <h3 style="margin-top:18px">Add a pool</h3><button class="btn ghost sm" id="se-pool" ${ra ? 'disabled' : ''}>Add an AMM pool</button></div></div>
  <div class="glass card" style="margin-top:16px"><h3>Keys and danger zone</h3><div class="row"><button class="btn ghost sm" id="se-seed">Show seeds</button><button class="btn ghost sm" id="se-del">Remove from this device</button></div><div id="se-sd"></div>
  <p class="dim" style="font-size:12px">${black ? 'This token is blackholed: nobody can change it or mint more.' : 'Blackholing permanently removes the issuer\'s keys so the supply and settings can never change again. It cannot be undone.'}</p><button class="btn ghost sm" id="se-bh" ${black ? 'disabled' : ''} style="color:#ff8a8a">Blackhole the issuer…</button></div>`;
  $('#se-save').onclick = () => { const tx = { TransactionType: 'AccountSet', Account: r.issuer, TransferRate: Math.round(1e9 + (Number($('#se-rate').value) || 0) * 1e7), TickSize: Math.round(Number($('#se-tick').value) || 0) }; const dm = $('#se-dom').value.trim(); tx.Domain = dm ? hexAscii(dm) : ''; send('Update issuer settings', [['Transfer fee', ($('#se-rate').value || 0) + '%'], ['Tick size', $('#se-tick').value || 'off'], ['Domain', dm || 'none']], iw, tx); };
  $('#se-frz').onclick = () => send(frozen ? 'Unfreeze token' : 'Freeze token globally', [['Token', esc(r.sym)]], iw, { TransactionType: 'AccountSet', Account: r.issuer, [frozen ? 'ClearFlag' : 'SetFlag']: 7 });
  $('#se-mintgo').onclick = () => { const n = Number($('#se-mint').value); if (!(n > 0)) return toast('Enter an amount', 'bad'); send('Mint ' + esc(r.sym), [['Amount', fmt(n, 4)], ['To', short(r.recv, 8)]], iw, { TransactionType: 'Payment', Account: r.issuer, Destination: r.recv, Amount: { currency: r.hex, issuer: r.issuer, value: numStr(n) } }); };
  $('#se-burngo').onclick = () => { const n = Number($('#se-burn').value); if (!(n > 0)) return toast('Enter an amount', 'bad'); send('Burn ' + esc(r.sym), [['Amount', fmt(n, 4)], ['From', short(r.recv, 8)]], r.recvSeed ? rw : 'conn', { TransactionType: 'Payment', Account: r.recv, Destination: r.issuer, Amount: { currency: r.hex, issuer: r.issuer, value: numStr(n) } }); };
  if ($('#se-authgo')) $('#se-authgo').onclick = () => { const a = $('#se-auth').value.trim(); if (!xrpl.isValidClassicAddress(a)) return toast('Not a valid address', 'bad'); send('Authorize holder', [['Holder', short(a, 8)]], iw, { TransactionType: 'TrustSet', Account: r.issuer, LimitAmount: { currency: r.hex, issuer: a, value: '0' }, Flags: 0x00010000 }); };
  $('#se-pool').onclick = () => tkAddPool(r);
  $('#se-seed').onclick = () => { $('#se-sd').innerHTML = `<div class="note" style="margin-top:10px">${kv('Issuer seed', `<span class="mono" style="font-size:12px">${esc(r.issSeed)}</span>`)}${r.recvSeed ? kv('Receiver seed', `<span class="mono" style="font-size:12px">${esc(r.recvSeed)}</span>`) : ''}<p class="dim" style="margin:8px 0 0;font-size:12px">Never share these.</p></div>`; };
  $('#se-del').onclick = e => { if (!confirmTwice(e.target, 'Tap again: seeds are deleted from here')) return; tkSave(tkRecs().filter(x => x.id !== r.id)); TK.sel = null; vMyTokens($('#view')); toast('Removed from this device. The token stays on the ledger.', 'ok'); };
  $('#se-bh').onclick = e => { if (!confirmTwice(e.target, 'Tap again to review')) return; openModal(`<h2 style="color:var(--red)">Blackhole the issuer</h2><div class="note bad">This permanently removes control of ${esc(r.sym)}. You will never be able to mint, change settings, freeze or authorize again. This cannot be undone.</div><div class="f" style="margin-top:12px"><label>Type BLACKHOLE to confirm</label><input id="bh-t"></div><div class="row"><button class="btn ghost sp" id="bh-no">Cancel</button><button class="btn sp" id="bh-go">Blackhole</button></div>`); $('#bh-no').onclick = closeModal; $('#bh-go').onclick = () => { if ($('#bh-t').value.trim() !== 'BLACKHOLE') return toast('Type BLACKHOLE exactly', 'bad'); tkExec('Blackhole ' + r.sym, [{ t: 'Set the regular key to the black hole', w: iw, tx: { TransactionType: 'SetRegularKey', Account: r.issuer, RegularKey: 'rrrrrrrrrrrrrrrrrrrrrhoLvTp' } }, { t: 'Disable the master key', w: iw, tx: { TransactionType: 'AccountSet', Account: r.issuer, SetFlag: 4 } }], 0, () => { delete TK.data[r.sym]; tkDone('<h2 class="gt">✓ Blackholed</h2><div class="note ok">The issuer can never be used again.</div>'); $('#tk-ok').onclick = () => { closeModal(); vMyTokens($('#view')); }; }); }; };
}
function tkAddPool(r) {
  const pl = { q: 'XRP', t: Math.round(Number(r.supply) * 0.05), price: 1, fee: 0.3 };
  const draw = () => { const qa = pl.t * pl.price; openModal(`<h2>Add a pool for ${esc(r.sym)}</h2><div class="f"><label>Pair with</label><select id="ap-q">${tkQuotes().filter(q => q !== r.sym).map(q => `<option ${q === pl.q ? 'selected' : ''}>${esc(q)}</option>`).join('')}</select></div><div class="row"><div class="f sp"><label>${esc(r.sym)} to deposit</label><input id="ap-t" inputmode="decimal" value="${pl.t}"></div><div class="f sp"><label>1 ${esc(r.sym)} = ${esc(pl.q)}</label><input id="ap-p" inputmode="decimal" value="${pl.price}"></div></div><div class="f"><label>Pool fee %</label><input id="ap-f" value="${pl.fee}"></div>${kv('You deposit', `${fmt(pl.t, 4)} ${esc(r.sym)} + <b>${fmt(qa, 6)} ${esc(pl.q)}</b>`)}${kv('Creation cost', S.reserve.inc + ' XRP')}<div class="row" style="margin-top:14px"><button class="btn ghost sp" id="ap-no">Cancel</button><button class="btn sp" id="ap-go">Create pool</button></div>`);
    $('#ap-q').onchange = e => { pl.q = e.target.value; draw(); }; ['t', 'p', 'f'].forEach(k => $('#ap-' + k).onchange = e => { pl[k === 'p' ? 'price' : k === 'f' ? 'fee' : 't'] = Number(e.target.value) || 0; draw(); }); $('#ap-no').onclick = closeModal;
    $('#ap-go').onclick = () => { const qaA = tkQA(pl.q), qv = numStr(+(pl.t * pl.price).toFixed(8)), conn = !r.recvSeed, rwal = conn ? S.wallet : tkWal(r.recvSeed); if (conn && r.recv !== S.addr) return toast('Connect the receiver wallet to add a pool', 'bad'); tkExec('Creating pool', [{ t: `Create ${r.sym} / ${pl.q}`, w: conn ? 'conn' : rwal, tx: { TransactionType: 'AMMCreate', Account: r.recv, Amount: amountObj({ cur: r.sym, hex: r.hex, issuer: r.issuer }, numStr(pl.t)), Amount2: amountObj(qaA, qv), TradingFee: Math.round(pl.fee * 1000), Fee: String(Math.round(S.reserve.inc * 1e6)) } }], 0, () => { const all = tkRecs(), x = all.find(z => z.id === r.id); x.pools.push({ q: pl.q, t: pl.t, price: pl.price, fee: pl.fee }); x.cost.dep.push({ q: pl.q, amt: pl.t * pl.price, usd: tkQUsd(pl.q) }); tkSave(all); delete TK.data[r.sym]; tkDone('<h2 class="gt">✓ Pool created</h2>'); $('#tk-ok').onclick = () => { closeModal(); vMyTokens($('#view')); }; }); };
  };
  draw();
}

/* ----- admin: creation-fee card (added under the rewards admin page) ----- */
(function () {
  const prev = typeof vAdmin === 'function' ? vAdmin : null; if (!prev) return;
  window.vAdmin = function (v) {
    prev(v); const col = v.querySelector('.grid.g2 > div'); if (!col || v.querySelector('#tc-card')) return; const tc = tcCfg();
    const c = document.createElement('div'); c.id = 'tc-card'; c.className = 'glass card'; c.style.marginTop = '18px';
    c.innerHTML = `<h3>Token creator fee</h3><p class="mute" style="margin-top:0">Charged to the creator's wallet when they launch a token. Published with the settings above (Publish settings and tokens).</p><label style="display:flex;gap:10px;align-items:center;cursor:pointer"><input type="checkbox" id="tc-on" style="width:auto" ${tc.on ? 'checked' : ''}> Charge a fee</label><div class="row" style="margin-top:10px"><div class="f sp"><label>Fee token</label><select id="tc-tok">${['XRP', ...TOK].map(t => `<option ${t === tc.tok ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div><div class="f sp"><label>Amount</label><input id="tc-amt" inputmode="decimal" value="${tc.amt}"></div></div><div class="f"><label>Fee goes to (blank = rewards wallet)</label><input id="tc-to" class="mono" value="${esc(tc.to)}" placeholder="r…" spellcheck="false"></div><p class="dim" style="font-size:12px;margin-bottom:0">Example: 1 XRP, or 1 BLOOM. Users must hold the fee token and a trust line for it.</p>`;
    col.insertBefore(c, col.children[2] || null);
    const read = () => { const o = { on: $('#tc-on').checked, tok: $('#tc-tok').value, amt: Number($('#tc-amt').value) || 0, to: $('#tc-to').value.trim() }; if (typeof RW !== 'undefined') { RW.cfg = RW.cfg || rwDefCfg(); RW.cfg.tc = o; } return o; };
    ['tc-on', 'tc-tok', 'tc-amt', 'tc-to'].forEach(i => $('#' + i).onchange = read); window.TC_READ = read;
  };
})();
