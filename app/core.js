'use strict';
/* GRASS & RESIN wallet - core: helpers, XRPL transport, vault crypto, tx pipeline, AMM math */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const RIPPLE_EPOCH = 946684800;
const short = (a, n = 6) => a ? a.slice(0, n) + '…' + a.slice(-n) : '';
const sleep = ms => new Promise(r => setTimeout(r, ms));

function fmt(n, max = 4) {
  if (n == null || !isFinite(n)) return '—';
  const a = Math.abs(n);
  let d = max;
  if (a >= 1000) d = Math.min(max, 2);
  else if (a > 0 && a < 0.01) d = Math.max(max, 6);
  return n.toLocaleString('en-US', { maximumFractionDigits: d });
}
function usd(n) {
  if (n == null || !isFinite(n)) return '—';
  return n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: n < 1 ? 4 : 2 });
}
function numStr(n) {
  let s = Number(Number(n).toPrecision(15)).toString();
  if (/e/i.test(s)) s = Number(n).toFixed(15).replace(/0+$/, '').replace(/\.$/, '');
  return s;
}

/* currency codes */
function curHex(c) {
  if (c === 'XRP') return 'XRP';
  try { const o = cfg && cfg.hexes && cfg.hexes[c]; if (o) return o; } catch { }
  if (/^[A-Za-z0-9]{3}$/.test(c)) return c;
  let h = '';
  for (const ch of c) h += ch.charCodeAt(0).toString(16).padStart(2, '0');
  return h.toUpperCase().padEnd(40, '0');
}
function curName(c) {
  if (!c) return '?';
  if (c.length !== 40) return c;
  if (c.startsWith('03')) return 'LP';
  let s = '';
  for (let i = 0; i < 40; i += 2) { const b = parseInt(c.substr(i, 2), 16); if (b === 0) continue; s += String.fromCharCode(b); }
  return /^[\x20-\x7e]+$/.test(s) ? s : c.slice(0, 6) + '…';
}

/* config + storage */
const mem = {};
const store = {
  get(k) { try { const v = localStorage.getItem(k); return v === null ? (mem[k] ?? null) : v; } catch { return mem[k] ?? null; } },
  set(k, v) { mem[k] = v; try { localStorage.setItem(k, v); return true; } catch { return false; } },
  del(k) { delete mem[k]; try { localStorage.removeItem(k); } catch { } }
};
function loadCfg() {
  try { return Object.assign({ issuers: { GRASS: '', RESIN: '' }, idle: 15 }, JSON.parse(store.get('gr_cfg') || '{}')); }
  catch { return { issuers: { GRASS: '', RESIN: '' }, idle: 15 }; }
}
const cfg = loadCfg();
const saveCfg = () => store.set('gr_cfg', JSON.stringify(cfg));

/* ---------- XRPL transport: fetch first, curl through the desktop app as fallback ---------- */
const NODES = ['https://xrplcluster.com/', 'https://s1.ripple.com:51234/', 'https://s2.ripple.com:51234/', 'https://xrpl.ws/', 'https://rippleapi.sologenic.org/'];
const RPC_CACHE = new Map(), RPC_INFLIGHT = new Map(); let FAST = 0;
const RPC_WRITE = /^(submit|submit_multisigned|sign|sign_for)$/;
const RPC_TTL = { server_info: 8000, fee: 6000, ledger: 4000, book_offers: 3000, amm_info: 5000, account_info: 3000, account_lines: 4000, account_tx: 6000, gateway_balances: 6000, account_nfts: 8000, account_objects: 6000, account_offers: 4000 };
let desk = null;       // desktop capability (installed app only)
let netMode = null;    // 'fetch' | 'curl' | 'none'

async function viaFetch(url, body) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), 7000);
  try {
    const r = await fetch(url, body === undefined ? { signal: c.signal } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: c.signal });
    return await r.json();
  } finally { clearTimeout(t); }
}
async function viaCurl(url, body) {
  if (!desk?.childProcess) throw new Error('EPERM: desktop access not enabled');
  const cmd = body === undefined ? `curl -sS -m 25 "${url}"` : `curl -sS -m 25 -H "Content-Type: application/json" --data-binary @- "${url}"`;
  const r = await desk.childProcess.exec(cmd, { input: body === undefined ? undefined : JSON.stringify(body), timeout: 30000 });
  if (r.code !== 0) throw new Error((r.stderr || 'curl failed').trim());
  return JSON.parse(r.stdout);
}
async function detectNet(force) {
  if (netMode && netMode !== 'none' && !force) return netMode;
  try { await Promise.any(NODES.slice(0, 3).map(u => viaFetch(u, { method: 'server_info', params: [{}] }))); return netMode = 'fetch'; } catch { }
  if (desk?.childProcess) {
    try { const st = await desk.permissions.state('full-access'); if (st === 'granted') { await viaCurl(NODES[0], { method: 'server_info', params: [{}] }); return netMode = 'curl'; } } catch { }
  }
  return netMode = 'none';
}
async function rpcOne(url, method, params) {
  const body = { method, params: [Object.assign({ api_version: 1 }, params)] };
  const j = netMode === 'fetch' ? await viaFetch(url, body) : await viaCurl(url, body);
  const r = j.result || j;
  if (r.status === 'error') { const e = new Error(r.error_message || r.error); e.code = r.error; e.res = r; throw e; }
  return r;
}
const RPC_SOFT = c => !c || c === 'slowDown' || c === 'tooBusy' || c === 'noNetwork' || c === 'noCurrent' || c === 'noClosed';
async function rpc(method, params = {}) {
  if (!netMode) await detectNet();
  if (netMode === 'none') { const e = new Error('No network path to XRPL. Install as Mac app and enable access.'); e.code = 'offline'; throw e; }
  const write = RPC_WRITE.test(method), key = write ? '' : method + JSON.stringify(params), ttl = RPC_TTL[method] || 0;
  if (!write) {
    const c = RPC_CACHE.get(key); if (c && Date.now() - c.t < ttl) return c.r;
    if (RPC_INFLIGHT.has(key)) return RPC_INFLIGHT.get(key);
  }
  const run = (async () => {
    let last;
    for (let pass = 0; pass < 2; pass++) {
      if (write || netMode === 'curl') {
        for (let i = 0; i < NODES.length; i++) {
          const url = NODES[(FAST + i) % NODES.length];
          try { const r = await rpcOne(url, method, params); FAST = (FAST + i) % NODES.length; return r; }
          catch (e) { last = e; if (!RPC_SOFT(e.code)) throw e; }
        }
      } else {
        // reads: ask the fast node first, add backups after 1.2 s, take the first good answer
        const order = NODES.map((_, i) => NODES[(FAST + i) % NODES.length]);
        try {
          return await new Promise((res, rej) => {
            let pending = 0, done = false, errs = [], hard = null;
            const fire = url => { pending++; rpcOne(url, method, params).then(r => { if (!done) { done = true; FAST = NODES.indexOf(url); res(r); } }, e => { errs.push(e); if (!RPC_SOFT(e.code)) hard = hard || e; if (--pending === 0 && next >= order.length && !done) { done = true; rej(hard || errs[0]); } else if (!done && pending === 0 && next < order.length) launch(); }); };
            let next = 0; const launch = () => { if (next < order.length) fire(order[next++]); };
            launch(); const tm = setInterval(() => { if (done || next >= order.length) return clearInterval(tm); launch(); }, 1200);
            setTimeout(() => clearInterval(tm), 12000);
          });
        } catch (e) { last = e; if (!RPC_SOFT(e.code)) throw e; }
      }
      await new Promise(r => setTimeout(r, 400));
    }
    throw last || new Error('XRPL request failed');
  })();
  if (write) { try { return await run; } finally { RPC_CACHE.clear(); } }
  RPC_INFLIGHT.set(key, run);
  try { const r = await run; if (ttl) RPC_CACHE.set(key, { t: Date.now(), r }); return r; } finally { RPC_INFLIGHT.delete(key); }
}
async function getJSON(url) {
  if (!netMode) await detectNet();
  return netMode === 'curl' ? viaCurl(url) : viaFetch(url);
}

/* ---------- vault: seed encrypted with a passphrase ---------- */
const te = new TextEncoder(), td = new TextDecoder();
const b64 = u => btoa(String.fromCharCode(...u));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function deriveKey(pass, salt) {
  const km = await crypto.subtle.importKey('raw', te.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 310000, hash: 'SHA-256' }, km, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function sealSeed(seed, pass, addr) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await deriveKey(pass, salt), te.encode(seed));
  return { v: 1, addr, salt: b64(salt), iv: b64(iv), ct: b64(new Uint8Array(ct)) };
}
async function openSeed(v, pass) {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(v.iv) }, await deriveKey(pass, unb64(v.salt)), unb64(v.ct));
  return td.decode(pt);
}
const readVault = () => { try { return JSON.parse(store.get('gr_vault') || 'null'); } catch { return null; } };

/* ---------- QR ---------- */
function qrSVG(text, px = 240, dark = '#06281a') {
  const qr = qrcode(0, 'M'); qr.addData(text); qr.make();
  const n = qr.getModuleCount(), m = 3, cell = px / (n + m * 2);
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${((c + m) * cell).toFixed(2)} ${((r + m) * cell).toFixed(2)}h${cell.toFixed(2)}v${cell.toFixed(2)}h-${cell.toFixed(2)}z`;
  return `<svg viewBox="0 0 ${px} ${px}" width="${px}" height="${px}" shape-rendering="crispEdges" role="img" aria-label="QR code"><rect width="${px}" height="${px}" rx="14" fill="#fff"/><path d="${d}" fill="${dark}"/></svg>`;
}
function decodeQRFromFile(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const sc = Math.min(1, 1400 / Math.max(img.width, img.height)), w = Math.round(img.width * sc), h = Math.round(img.height * sc);
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      const code = jsQR(cx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'attemptBoth' });
      code ? res(code.data) : rej(new Error('No QR code found in that image'));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Could not read that image')); };
    img.src = url;
  });
}
function extractSeed(text) {
  const m = String(text).match(/s[1-9A-HJ-NP-Za-km-z]{20,34}/);
  return m ? m[0] : null;
}

/* ---------- amounts ---------- */
function parseAmt(a) {
  if (typeof a === 'string') return { cur: 'XRP', hex: 'XRP', issuer: null, value: Number(a) / 1e6 };
  return { cur: curName(a.currency), hex: a.currency, issuer: a.issuer, value: Number(a.value) };
}
function assetObj(a) { return a.cur === 'XRP' ? { currency: 'XRP' } : { currency: a.hex, issuer: a.issuer }; }
function amountObj(a, v) {
  if (a.cur === 'XRP') return String(Math.floor(v * 1e6 + 1e-6));
  return { currency: a.hex, issuer: a.issuer, value: numStr(v) };
}

/* ---------- AMM math (constant product) ---------- */
function quoteSwap(rIn, rOut, dx, feeFrac) {
  const dxf = dx * (1 - feeFrac);
  const out = rOut * dxf / (rIn + dxf);
  const spot = rOut / rIn, exec = dx > 0 ? out / dx : spot;
  return { out, impact: dx > 0 ? Math.max(0, 1 - exec / spot) : 0, spot };
}

/* ---------- tx pipeline ---------- */
async function signAndSubmit(wallet, tx, onStage = () => { }) {
  onStage('Preparing');
  const [ai, fee] = await Promise.all([
    rpc('account_info', { account: tx.Account, ledger_index: 'current' }),
    rpc('fee')
  ]);
  if (tx.Sequence == null) tx.Sequence = ai.account_data.Sequence;
  if (tx.Fee == null) {
    const base = Number(fee.drops.base_fee), open = Number(fee.drops.open_ledger_fee);
    tx.Fee = String(Math.min(2000000, Math.ceil(Math.max(base, open) * 1.15)));
  }
  tx.LastLedgerSequence = Number(fee.ledger_current_index) + 25;
  onStage('Signing locally');
  const signed = wallet.sign(tx);
  onStage('Submitting');
  const sub = await rpc('submit', { tx_blob: signed.tx_blob });
  const er = sub.engine_result || '';
  if (/^(tem|tef|tel)/.test(er) && er !== 'terQUEUED') { const e = new Error(`${er}: ${sub.engine_result_message || ''}`); e.code = er; throw e; }
  onStage('Waiting for validation');
  const hash = signed.hash;
  for (let i = 0; i < 28; i++) {
    await sleep(2500);
    try {
      const t = await rpc('tx', { transaction: hash });
      if (t.validated) {
        const res = t.meta?.TransactionResult || er;
        if (res !== 'tesSUCCESS') { const e = new Error(`${res}: ledger rejected the transaction (fee was charged)`); e.code = res; e.hash = hash; throw e; }
        return { hash, result: res, tx: t };
      }
    } catch (e) { if (e.code && e.code !== 'txnNotFound') throw e; }
  }
  const e = new Error('Not validated yet. It may still complete; check Activity.'); e.code = 'pending'; e.hash = hash; throw e;
}
