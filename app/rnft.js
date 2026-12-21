'use strict';
/* ---------- REDEEMABLE NFTs: on-chain art, mint studio, redeem desk, burn ---------- */
const RN = { d: null, cols: null, busy: false };
const RN_TH = { grass: { n: 'Grass', bg: '#04210f', g1: '#14e57c', g2: '#b8ff4a', g3: '#00b3a4', fg: '%23bf4', bgu: '%23062' }, resin: { n: 'Resin', bg: '#241503', g1: '#f7b731', g2: '#ffe29a', g3: '#ff7a18', fg: '%23fd8', bgu: '%23210' }, bloom: { n: 'Bloom', bg: '#1f0828', g1: '#c06bff', g2: '#ff9be8', g3: '#6a5cff', fg: '%23f9e', bgu: '%23204' }, ocean: { n: 'Ocean', bg: '#041a28', g1: '#19c6e6', g2: '#9be8ff', g3: '#2563eb', fg: '%239ef', bgu: '%23025' }, mono: { n: 'Mono', bg: '#0d0d0f', g1: '#cfcfcf', g2: '#ffffff', g3: '#7a7f8a', fg: '%23fff', bgu: '%23111' }, sunset: { n: 'Sunset', bg: '#240a12', g1: '#ff5e62', g2: '#ffb347', g3: '#c471ed', fg: '%23fb6', bgu: '%23301' }, aurora: { n: 'Aurora', bg: '#03181b', g1: '#00f5a0', g2: '#00d9f5', g3: '#a855f7', fg: '%230fa', bgu: '%23033' }, ruby: { n: 'Ruby', bg: '#25040c', g1: '#ff2d55', g2: '#ff9db0', g3: '#9d174d', fg: '%23f68', bgu: '%23401' }, gold: { n: 'Gold', bg: '#1e1603', g1: '#ffd700', g2: '#fff1a8', g3: '#b8860b', fg: '%23fe0', bgu: '%23320' }, ice: { n: 'Ice', bg: '#06141f', g1: '#7ee8fa', g2: '#eaf9ff', g3: '#3a6ea5', fg: '%23cef', bgu: '%23035' }, neon: { n: 'Neon', bg: '#0c0420', g1: '#ff00e5', g2: '#00fff0', g3: '#faff00', fg: '%23f0e', bgu: '%23102' }, royal: { n: 'Royal', bg: '#0b0a2a', g1: '#6366f1', g2: '#c7d2fe', g3: '#f0abfc', fg: '%23a9f', bgu: '%23114' }, mint: { n: 'Mint', bg: '#04201c', g1: '#2dd4bf', g2: '#bbf7d0', g3: '#22d3ee', fg: '%2396e', bgu: '%23022' }, cosmic: { n: 'Cosmic', bg: '#0f0626', g1: '#8b5cf6', g2: '#38bdf8', g3: '#f472b6', fg: '%2386f', bgu: '%23105' }, rose: { n: 'Rose', bg: '#250a14', g1: '#fb7185', g2: '#fecdd3', g3: '#fbbf24', fg: '%23fcd', bgu: '%23410' }, lava: { n: 'Lava', bg: '#240800', g1: '#ff4500', g2: '#ffb347', g3: '#d90429', fg: '%23f50', bgu: '%232a0a00' }, forest: { n: 'Forest', bg: '#04150a', g1: '#228b22', g2: '#9be564', g3: '#0b6e4f', fg: '%237d3', bgu: '%23031' }, sky: { n: 'Sky', bg: '#06142a', g1: '#3b9cff', g2: '#bfe3ff', g3: '#6366f1', fg: '%237bf', bgu: '%23025' }, candy: { n: 'Candy', bg: '#2a0720', g1: '#ff4fd8', g2: '#ffd1f3', g3: '#5eead4', fg: '%23fdf', bgu: '%23302' }, sand: { n: 'Sand', bg: '#241b0a', g1: '#e0b868', g2: '#fff1cc', g3: '#b45309', fg: '%23eb8', bgu: '%23321' }, midnight: { n: 'Midnight', bg: '#050816', g1: '#4338ca', g2: '#a5b4fc', g3: '#0ea5e9', fg: '%2399f', bgu: '%23003' }, lime: { n: 'Lime', bg: '#101c02', g1: '#a3e635', g2: '#f7ffb0', g3: '#22c55e', fg: '%23cf5', bgu: '%23130' }, grape: { n: 'Grape', bg: '#1a0530', g1: '#9333ea', g2: '#e9b8ff', g3: '#db2777', fg: '%23b6f', bgu: '%23204' }, steel: { n: 'Steel', bg: '#0a1118', g1: '#64748b', g2: '#cbd5e1', g3: '#38bdf8', fg: '%23acd', bgu: '%23012' }, ember: { n: 'Ember', bg: '#2a0a05', g1: '#ff6b35', g2: '#ffd2a8', g3: '#c1121f', fg: '%23f96', bgu: '%23310' }, peach: { n: 'Peach', bg: '#2a1209', g1: '#ff9a8b', g2: '#ffe0d0', g3: '#ff6a88', fg: '%23fba', bgu: '%23321' }, coral: { n: 'Coral', bg: '#2a0c10', g1: '#ff7f7f', g2: '#ffd6d6', g3: '#e11d74', fg: '%23f99', bgu: '%23301' }, tangerine: { n: 'Tangerine', bg: '#2a1400', g1: '#ff9500', g2: '#ffdf9e', g3: '#f43f5e', fg: '%23fa3', bgu: '%23320' }, lemon: { n: 'Lemon', bg: '#222005', g1: '#fde047', g2: '#fffbb8', g3: '#84cc16', fg: '%23ff7', bgu: '%23330' }, pistachio: { n: 'Pistachio', bg: '#0f1d0a', g1: '#86efac', g2: '#ecfccb', g3: '#65a30d', fg: '%23af9', bgu: '%23120' }, emerald: { n: 'Emerald', bg: '#02170f', g1: '#10b981', g2: '#a7f3d0', g3: '#047857', fg: '%235e9', bgu: '%23021' }, teal: { n: 'Teal', bg: '#031a1c', g1: '#14b8a6', g2: '#99f6e4', g3: '#0e7490', fg: '%234dc', bgu: '%23022' }, cyan: { n: 'Cyan', bg: '#03181f', g1: '#22d3ee', g2: '#cffafe', g3: '#0891b2', fg: '%236ef', bgu: '%23023' }, azure: { n: 'Azure', bg: '#041229', g1: '#3b82f6', g2: '#bfdbfe', g3: '#1d4ed8', fg: '%238bf', bgu: '%23014' }, indigo: { n: 'Indigo', bg: '#0b0a2a', g1: '#6366f1', g2: '#c7d2fe', g3: '#4338ca', fg: '%23a8f', bgu: '%23013' }, violet: { n: 'Violet', bg: '#150a2a', g1: '#8b5cf6', g2: '#ddd6fe', g3: '#6d28d9', fg: '%23c9f', bgu: '%23103' }, orchid: { n: 'Orchid', bg: '#220a26', g1: '#d946ef', g2: '#f5d0fe', g3: '#a21caf', fg: '%23e8f', bgu: '%23212' }, magenta: { n: 'Magenta', bg: '#2a0520', g1: '#ec4899', g2: '#fbcfe8', g3: '#be185d', fg: '%23f7c', bgu: '%23301' }, cherry: { n: 'Cherry', bg: '#2a050f', g1: '#e11d48', g2: '#fecdd3', g3: '#9f1239', fg: '%23f57', bgu: '%23200' }, bronze: { n: 'Bronze', bg: '#1f1408', g1: '#cd7f32', g2: '#f5deb3', g3: '#8b4513', fg: '%23da6', bgu: '%23210' }, silver: { n: 'Silver', bg: '#101214', g1: '#c0c8d0', g2: '#f8fafc', g3: '#94a3b8', fg: '%23dde', bgu: '%23112' }, galaxy: { n: 'Galaxy', bg: '#080620', g1: '#7c3aed', g2: '#f0abfc', g3: '#06b6d4', fg: '%23d7f', bgu: '%2300a' } };
const rnDraft = () => ({ name: '', desc: '', count: 100, tok: 'BLOOM', amt: 1, royalty: 0, theme: 'grass', start: 1, hd: 'GRASS & RESIN', sb: '', ln: '', ft: 'grassandresin.com', lst: 'yes', pr: '', pt: '' });
const rnTaxon = () => Math.floor(Date.now() / 1000) % 4294967000;
const uriHex = s => hexAscii(s);
function rnUri(th, sym, amt, n, N) {
  const T = RN_TH[th] || RN_TH.grass, a = numStr(amt);
  let u = `data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 9 9' fill='${T.fg}' text-anchor='middle'><rect width='9' height='9' fill='${T.bgu}'/><text x='4.5' y='5' font-size='3'>${a}</text><text x='4.5' y='8' font-size='.9'>${sym} #${n}/${N}</text></svg>`;
  if (u.length > 256) u = u.replace(/<rect[^>]*\/>/, '');
  if (u.length > 256) throw new Error('Symbol or amount too long for the on-chain picture');
  return u;
}
function rnParse(uri) {
  if (!uri || !uri.startsWith('data:image/svg+xml,')) return null;
  const t = [...uri.matchAll(/>([^<>]+)<\/text>/g)].map(m => m[1]); if (t.length < 2) return null;
  const m = t[1].match(/^(.+) #(\d+)\/(\d+)$/); if (!m) return null; const th = Object.keys(RN_TH).find(k => uri.includes("fill='" + RN_TH[k].fg + "'")) || 'grass';
  return { amt: t[0], sym: m[1], n: +m[2], N: +m[3], th };
}
/* the gorgeous art: drawn from the data on the NFT, never stored as a file */
const RN_SITE = 'https://grassandresin.com';
function rnCard(o, w = 600) {
  const T = RN_TH[o.th] || RN_TH.grass, h = Math.round(w * 4 / 3), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), s = w / 600, cx = w / 2;
  const lg = (x0, y0, x1, y1, st) => { const g = x.createLinearGradient(x0, y0, x1, y1); st.forEach(([p, col]) => g.addColorStop(p, col)); return g; };
  const rg = (X, Y, r0, r1, st) => { const g = x.createRadialGradient(X, Y, r0, X, Y, r1); st.forEach(([p, col]) => g.addColorStop(p, col)); return g; };
  const rr = (X, Y, W, H, R) => { x.beginPath(); x.roundRect ? x.roundRect(X, Y, W, H, R) : x.rect(X, Y, W, H); };
  /* text centred on its glyphs: letter-spaced text is drawn per letter so the trailing gap never pushes it off centre */
  const ct = (str, X, Y, ls = 0) => { x.textAlign = 'left'; const ch = [...str], ws = ch.map(k => x.measureText(k).width), tot = ws.reduce((p, q) => p + q, 0) + ls * (ch.length - 1); let px = X - tot / 2; ch.forEach((k, i) => { x.fillText(k, px, Y); px += ws[i] + ls; }); x.textAlign = 'center'; };
  x.textBaseline = 'alphabetic'; x.textAlign = 'center';
  /* background: deep colour wash, three-colour aurora glows, fine grid, soft vignette */
  x.fillStyle = lg(0, 0, w, h, [[0, T.bg], [.55, '#050a08'], [1, T.bg]]); x.fillRect(0, 0, w, h);
  x.fillStyle = rg(w * .1, h * .08, 0, w * .8, [[0, T.g3 + '66'], [1, 'transparent']]); x.fillRect(0, 0, w, h);
  x.fillStyle = rg(w * .95, h * .95, 0, w * .85, [[0, T.g1 + '55'], [1, 'transparent']]); x.fillRect(0, 0, w, h);
  x.fillStyle = rg(cx, h * .4, 10, w * .7, [[0, T.g1 + '44'], [.6, T.g2 + '10'], [1, 'transparent']]); x.fillRect(0, 0, w, h);
  x.strokeStyle = T.g2 + '10'; x.lineWidth = 1; for (let i = 0; i < w; i += 30 * s) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); } for (let i = 0; i < h; i += 30 * s) { x.beginPath(); x.moveTo(0, i); x.lineTo(w, i); x.stroke(); }
  /* sparkles from a fixed seed so every copy of the same NFT looks identical */
  let sd = (o.n * 9301 + 49297) % 233280; const rnd = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 46; i++) { const px = rnd() * w, py = rnd() * h, r = (.8 + rnd() * 2.2) * s; x.fillStyle = (i % 3 ? T.g2 : '#ffffff') + (i % 2 ? '99' : '55'); x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); }
  /* frame: gradient border, inner hairline, corner gems */
  x.lineWidth = 6 * s; x.strokeStyle = lg(0, 0, w, h, [[0, T.g2], [.35, T.g1], [.7, T.g3], [1, T.g2]]); rr(18 * s, 18 * s, w - 36 * s, h - 36 * s, 36 * s); x.stroke();
  x.lineWidth = 1.5 * s; x.strokeStyle = T.g2 + '77'; rr(34 * s, 34 * s, w - 68 * s, h - 68 * s, 26 * s); x.stroke();
  [[46, 46], [w / s - 46, 46], [46, h / s - 46], [w / s - 46, h / s - 46]].forEach(([gx, gy]) => { x.fillStyle = lg((gx - 8) * s, (gy - 8) * s, (gx + 8) * s, (gy + 8) * s, [[0, T.g2], [1, T.g3]]); x.beginPath(); x.moveTo(gx * s, (gy - 9) * s); x.lineTo((gx + 9) * s, gy * s); x.lineTo(gx * s, (gy + 9) * s); x.lineTo((gx - 9) * s, gy * s); x.fill(); });
  /* header pill */
  x.fillStyle = '#00000066'; rr(cx - 150 * s, 62 * s, 300 * s, 40 * s, 20 * s); x.fill(); x.strokeStyle = T.g2 + '88'; x.lineWidth = 1.5 * s; rr(cx - 150 * s, 62 * s, 300 * s, 40 * s, 20 * s); x.stroke();
  x.fillStyle = T.g2; x.font = `600 ${15 * s}px Outfit,sans-serif`; ct((o.hd || 'GRASS & RESIN').toUpperCase().slice(0, 22), cx, 88 * s, (o.hd || 'GRASS & RESIN').length > 14 ? 3.5 * s : 7 * s);
  try { x.save(); x.translate(90 * s, 110 * s); x.scale(.98 * s, .98 * s); x.fillStyle = lg(-50, 0, 50, -50, [[0, T.g1], [.6, T.g2], [1, T.g3]]); for (const [a, l, w] of LEAF) { x.save(); x.rotate(a * Math.PI / 180); x.fill(new Path2D(leafPath(l, w))); x.restore(); } x.fillRect(-2, 0, 4, 12); x.restore(); } catch (e) { }
  /* medallion */
  const cy = h * .41, R = 152 * s;
  x.fillStyle = rg(cx, cy, R * .6, R * 1.75, [[0, T.g1 + 'aa'], [.5, T.g3 + '44'], [1, 'transparent']]); x.beginPath(); x.arc(cx, cy, R * 1.75, 0, 7); x.fill();
  const ring = lg(cx - R, cy - R, cx + R, cy + R, [[0, T.g2], [.5, T.g1], [1, T.g3]]); x.fillStyle = ring; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fill();
  x.fillStyle = rg(cx - R * .3, cy - R * .4, 6, R, [[0, T.bg], [1, '#030706']]); x.beginPath(); x.arc(cx, cy, R - 15 * s, 0, 7); x.fill();
  x.strokeStyle = ring; x.lineWidth = 3 * s; x.beginPath(); x.arc(cx, cy, R - 30 * s, 0, 7); x.stroke();
  x.strokeStyle = T.g2 + '99'; x.lineWidth = 2 * s; for (let i = 0; i < 60; i++) { const a = i / 60 * 6.2832, l = i % 5 ? 6 : 11; if (Math.sin(a) > .38) continue; x.beginPath(); x.moveTo(cx + Math.cos(a) * (R - 38 * s), cy + Math.sin(a) * (R - 38 * s)); x.lineTo(cx + Math.cos(a) * (R - (38 + l) * s), cy + Math.sin(a) * (R - (38 + l) * s)); x.stroke(); }
  /* amount and symbol: both centred on the same vertical axis, the pair centred inside the ring */
  const amt = String(o.amt); let fs = (amt.length > 8 ? 52 : amt.length > 6 ? 66 : amt.length > 3 ? 92 : 124) * s;
  x.font = `800 ${fs}px Outfit,sans-serif`; while (x.measureText(amt).width > 128 * s && fs > 20 * s) { fs *= .94; x.font = `800 ${fs}px Outfit,sans-serif`; } x.textBaseline = 'middle'; x.fillStyle = lg(cx, cy - fs, cx, cy + fs * .6, [[0, '#ffffff'], [1, T.g2]]); x.fillText(amt, cx, cy - R * .2);
  const sym = (o.sb || o.sym).toUpperCase(), sf = (sym.length > 6 ? 22 : 28) * s; x.font = `700 ${sf}px Outfit,sans-serif`; x.fillStyle = T.g2; ct(sym, cx, cy + R * .42, 7 * s);
  x.textBaseline = 'alphabetic';
  /* title block */
  x.fillStyle = '#ffffff'; x.font = `700 ${40 * s}px Outfit,sans-serif`; let nm = o.name || o.sym + ' Tokens'; while (x.measureText(nm).width > w - 120 * s && nm.length > 4) nm = nm.slice(0, -2); if (nm !== (o.name || o.sym + ' Tokens')) nm = nm.trim() + '…'; x.fillText(nm, cx, h * .722);
  const no = `No. ${String(o.n).padStart(String(o.N).length, '0')} / ${o.N}`; x.font = `500 ${20 * s}px "JetBrains Mono",monospace`; const nw = x.measureText(no).width + 36 * s;
  x.fillStyle = T.g1 + '33'; rr(cx - nw / 2, h * .742, nw, 34 * s, 17 * s); x.fill(); x.strokeStyle = T.g2 + '77'; x.lineWidth = 1.2 * s; rr(cx - nw / 2, h * .742, nw, 34 * s, 17 * s); x.stroke(); x.fillStyle = T.g2; x.textBaseline = 'middle'; x.fillText(no, cx, h * .742 + 18 * s); x.textBaseline = 'alphabetic';
  x.strokeStyle = lg(60 * s, 0, w - 60 * s, 0, [[0, 'transparent'], [.5, T.g2], [1, 'transparent']]); x.lineWidth = 2 * s; x.beginPath(); x.moveTo(60 * s, h * .797); x.lineTo(w - 60 * s, h * .797); x.stroke();
  x.fillStyle = '#ffffffcc'; x.font = `400 ${17 * s}px Outfit,sans-serif`; { let ln = o.ln || `Carries ${amt} ${o.sym}. Send it, or redeem it for the tokens.`; x.font = `400 ${17 * s}px Outfit,sans-serif`; while (x.measureText(ln).width > w - 130 * s && ln.length > 8) ln = ln.slice(0, -2); x.fillText(ln, cx, h * .827); };
  const url = /^https?:/.test(o.ft || '') ? o.ft : 'https://' + (o.ft || 'grassandresin.com').replace(/\s/g, ''), qs = 64 * s, qx = w - 58 * s - qs, qy = 56 * s;
  { let iss = o.iss; if (iss == null) { try { iss = o.sym === 'XRP' ? '' : tkQA(o.sym).issuer; } catch (e) { iss = ''; } }
    const row = (lab, val, y) => { if (!val) return; let f = 14 * s; x.font = `400 ${f}px "JetBrains Mono",monospace`; const lf = 10 * s, gap = 8 * s; let tw = x.measureText(val).width; const maxW = w - 90 * s; while (tw + gap + 52 * s > maxW && f > 7 * s) { f *= .95; x.font = `400 ${f}px "JetBrains Mono",monospace`; tw = x.measureText(val).width; }
      const lw = 52 * s, tot = lw + gap + tw, x0 = cx - tot / 2; x.textAlign = 'left'; x.fillStyle = T.g2; x.font = `700 ${lf}px Outfit,sans-serif`; x.fillText(lab, x0, y); x.fillStyle = '#ffffffcc'; x.font = `400 ${f}px "JetBrains Mono",monospace`; x.fillText(val, x0 + lw + gap, y); x.textAlign = 'center'; };
    row('VAULT', o.vault, h * .861); row('ISSUER', o.sym === 'XRP' ? 'XRP (native, no issuer)' : iss, h * .886); }
  x.fillStyle = '#ffffffaa'; x.font = `600 ${11 * s}px Outfit,sans-serif`; ct('LYRIAN LABS', cx, h * .918, 4 * s);
  x.fillStyle = T.g2; x.font = `600 ${19 * s}px Outfit,sans-serif`; ct((o.ft || 'grassandresin.com').slice(0, 40), cx, h * .945, 1.5 * s);
  try { const q = qrcode(0, 'M'); q.addData(url); q.make(); const n = q.getModuleCount(), m = qs / (n + 2); x.fillStyle = '#ffffff'; rr(qx, qy, qs, qs, 6 * s); x.fill(); x.fillStyle = '#000'; for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect(qx + (k + 1) * m, qy + (r + 1) * m, m + .3, m + .3); } catch (e) { }
  /* holographic sheen */
  x.save(); rr(18 * s, 18 * s, w - 36 * s, h - 36 * s, 36 * s); x.clip(); x.fillStyle = lg(0, h * .1, w, h * .55, [[0, 'transparent'], [.45, 'transparent'], [.5, '#ffffff14'], [.56, T.g2 + '12'], [.62, 'transparent'], [1, 'transparent']]); x.fillRect(0, 0, w, h); x.restore();
  return c;
}
/* registry of collections lives on the vault wallet as memos */
async function rnCols(vault, force) {
  RN.cols = RN.cols || {}; if (!force && RN.cols[vault] && Date.now() - RN.cols[vault].at < 60000) return RN.cols[vault].l;
  const tx = await rwTxs(vault, 400), l = {}; for (const t of tx) { if (t.Account === vault && t.TransactionType === 'AccountSet') { const c = rwMemoOf(t, 'grrn-col'); if (c && c.t != null) l[c.t] = c; } }
  RN.cols[vault] = { at: Date.now(), l, tx }; return l;
}
const rnFee = '12';

/* ================= MINT STUDIO ================= */
function vMintNft(v) {
  if (!RN.d) RN.d = rnDraft(); const d = RN.d, toks = ['XRP', ...TOK, ...tkRecs().map(r => r.sym)];
  v.innerHTML = `<div class="grid g2"><div class="glass card"><h3>Mint redeemable NFTs</h3><p class="mute" style="margin-top:0">Each NFT carries a set amount of a token and its picture is drawn straight from data on the NFT itself, no image file or storage needed. Holders can send it, burn it, or redeem it for the tokens.</p>
  <div class="row"><div class="f sp"><label>Collection name</label><input id="m-name" value="${esc(d.name)}" maxlength="30" placeholder="Bloom Tokens"></div><div class="f sp"><label>How many (1 to 500)</label><input id="m-cnt" inputmode="numeric" value="${d.count}"></div></div>
  <div class="row"><div class="f sp"><label>Token each NFT carries</label><select id="m-tok">${toks.map(t => `<option ${t === d.tok ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div><div class="f sp"><label>Amount per NFT</label><input id="m-amt" inputmode="decimal" value="${d.amt}"></div></div>
  <div class="row"><div class="f sp"><label>Resale royalty %</label><input id="m-roy" inputmode="decimal" value="${d.royalty}"></div><div class="f sp"><label>Start number</label><input id="m-start" inputmode="numeric" value="${d.start}"></div></div>
  <div class="row"><div class="f sp"><label>Top text on the card</label><input id="m-hd" value="${esc(d.hd)}" maxlength="22" placeholder="GRASS & RESIN"></div><div class="f sp"><label>Text under the amount</label><input id="m-sb" value="${esc(d.sb)}" maxlength="12" placeholder="${esc(d.tok)} (e.g. SEEDS, PACK)"></div></div>
  <div class="f"><label>Line under the title (claim text)</label><input id="m-ln" value="${esc(d.ln)}" maxlength="60" placeholder="Claim a random seed pack. Redeem it at the desk."></div>
  <div class="f"><label>Website at the bottom (also the QR code link)</label><input id="m-ft" value="${esc(d.ft)}" maxlength="40" placeholder="grassandresin.com"></div>
  <div class="f"><label>Description (optional)</label><input id="m-desc" value="${esc(d.desc)}" maxlength="120"></div>
  <div class="row"><div class="f sp"><label>List each NFT for sale on the XRPL market</label><select id="m-lst"><option value="yes" ${d.lst === 'yes' ? 'selected' : ''}>Yes, list every NFT</option><option value="no" ${d.lst === 'no' ? 'selected' : ''}>No, keep them in my wallet</option></select></div><div class="f sp"><label>Price each (blank = the amount it carries)</label><input id="m-pr" inputmode="decimal" value="${esc(d.pr)}" placeholder="${esc(numStr(d.amt))}"></div><div class="f sp"><label>Paid in</label><select id="m-pt"><option value="">${esc(d.tok)} (same token)</option>${toks.filter(t => t !== d.tok).map(t => `<option ${t === d.pt ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div></div>
  <div class="note ok" style="font-size:12px">A buyer connects their wallet and pays the price (for example 1 BLOOM) to receive an NFT that carries 1 BLOOM. They need a trust line for the token.</div>
<div id="m-sum"></div><button class="btn wide resin" id="m-go" style="margin-top:12px">Mint on mainnet</button></div>
  <div class="glass card"><h3>Preview</h3><div id="m-pv" class="rnpv"></div><div class="f" style="margin-top:12px"><label>Theme · 42 to choose from</label><div class="row" id="m-th">${Object.entries(RN_TH).map(([k, t]) => `<button class="rnsw ${k === d.theme ? 'on' : ''}" data-th="${k}" title="${t.n}"><i style="background:linear-gradient(135deg,${t.g2},${t.g1} 55%,${t.g3})"></i><span>${t.n}</span></button>`).join('')}</div></div><div class="row" style="margin-top:10px"><button class="btn ghost sm" id="m-dl">Download this PNG</button></div></div></div>
  <div id="m-col" style="margin-top:18px"></div>`;
  const bind = (id, k, f) => $('#' + id).oninput = e => { d[k] = f ? f(e.target.value) : e.target.value; upd(); };
  bind('m-name', 'name'); bind('m-hd', 'hd'); bind('m-sb', 'sb'); bind('m-ln', 'ln'); bind('m-ft', 'ft'); bind('m-cnt', 'count', x => Math.max(1, Math.min(500, Math.round(Number(x) || 1)))); bind('m-amt', 'amt', x => Number(x) || 0); bind('m-roy', 'royalty', x => Math.max(0, Math.min(50, Number(x) || 0))); bind('m-start', 'start', x => Math.max(0, Math.round(Number(x) || 0))); bind('m-desc', 'desc');
  $('#m-lst').onchange = e => { d.lst = e.target.value; }; $('#m-pr').oninput = e => { d.pr = e.target.value; }; $('#m-pt').onchange = e => { d.pt = e.target.value; };
  $('#m-tok').onchange = e => { d.tok = e.target.value; upd(); }; $$('[data-th]', v).forEach(b => b.onclick = () => { d.theme = b.dataset.th; vMintNft(v); });
  let pvN = 1; const upd = () => {
    const need = d.count * d.amt, have = d.tok === 'XRP' ? spendable() : bal(tkQA(d.tok)), uri = rnUri(d.theme, d.tok, d.amt, d.start, d.start + d.count - 1);
    $('#m-sum').innerHTML = `${kv('Total carried by the set', `<b>${fmt(need, 6)} ${esc(d.tok)}</b>`)}${kv('Your balance', `${fmt(have, 6)} ${have >= need ? '<span class="chip g">enough</span>' : '<span class="chip a">short ' + fmt(need - have, 6) + '</span>'}`)}${kv('Network fees', `about ${fmt(d.count * 0.000012, 4)} XRP + ${S.reserve.inc} XRP reserve per 32 NFTs`)}${kv('On-ledger URI', `${uri.length} of 256 bytes`)}${kv('Time', `about ${Math.ceil(d.count * 4 / 60)} min, keep this window open`)}<div class="note">The tokens stay in this wallet as the vault. Redemptions pay out of it, so do not spend them. The Backing meter below tracks it.</div>`;
    const c = rnCard({ th: d.theme, sym: d.tok, amt: numStr(d.amt), n: d.start, N: d.start + d.count - 1, name: d.name || d.tok + ' Tokens', hd: d.hd, sb: d.sb, ln: d.ln, ft: d.ft, vault: S.addr }, 360); $('#m-pv').innerHTML = ''; $('#m-pv').append(c); c.style.cssText = 'width:100%;border-radius:18px'; pvN = c;
  }; upd();
  $('#m-dl').onclick = () => { const c = rnCard({ th: d.theme, sym: d.tok, amt: numStr(d.amt), n: d.start, N: d.start + d.count - 1, name: d.name || d.tok + ' Tokens', hd: d.hd, sb: d.sb, ln: d.ln, ft: d.ft, vault: S.addr }, 900), a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = (d.name || d.tok) + '-' + d.start + '.png'; a.click(); };
  $('#m-go').onclick = () => rnMint(d);
  rnMinted($('#m-col'));
}
function rnMint(d) {
  const bad = m => toast(m, 'bad'); if (!d.name.trim()) return bad('Give the collection a name'); if (!(d.amt > 0)) return bad('Enter the amount each NFT carries');
  const need = d.count * d.amt, have = d.tok === 'XRP' ? spendable() : bal(tkQA(d.tok)); if (have < need) return bad(`You need ${fmt(need, 6)} ${d.tok} in this wallet to back the set`);
  const xrpNeed = d.count * 0.00002 + S.reserve.inc * Math.ceil(d.count / 32); if (spendable() < xrpNeed + (d.tok === 'XRP' ? need : 0)) return bad('Not enough spendable XRP for fees and reserves (about ' + fmt(xrpNeed, 2) + ' XRP)');
  const taxon = rnTaxon(), qa = tkQA(d.tok), N = d.start + d.count - 1;
  openModal(`<h2>Review the mint</h2>${kv('Collection', esc(d.name))}${kv('NFTs', `${d.count} (#${d.start} to #${N})`)}${kv('Each carries', `<b>${fmt(d.amt, 6)} ${esc(d.tok)}</b>`)}${kv('Backed by', `${fmt(need, 6)} ${esc(d.tok)} held in ${short(S.addr, 6)}`)}${kv('Royalty', d.royalty + '%')}${kv('Flags', 'Burnable, transferable')}<div class="note bad" style="margin-top:10px">Live mainnet. ${d.count} separate transactions, about ${Math.ceil(d.count * 4 / 60)} minutes. Minting cannot be undone, but each NFT can be burned.</div><div class="row" style="margin-top:12px"><button class="btn ghost sp" id="mm-no">Cancel</button><button class="btn sp" id="mm-go">Mint ${d.count}</button></div>`);
  $('#mm-no').onclick = closeModal;
  $('#mm-go').onclick = async () => {
    const reg = { v: 1, t: taxon, nm: d.name.trim(), k: d.tok, i: d.tok === 'XRP' ? '' : qa.issuer, h: qa.hex, a: d.amt, c: d.count, s: d.start, th: d.theme, hd: d.hd, sb: d.sb, ln: d.ln, ft: d.ft, at: Date.now() };
    const run = async (i) => {
      for (; i <= d.count; i++) {
        const n = d.start + i - 1;
        openModal(`<h2>Minting ${esc(d.name)}</h2><div class="bar" style="height:10px"><i style="width:${(i - 1) / d.count * 100}%"></i></div><p style="font-size:18px;margin:12px 0"><b>${i - 1}</b> of ${d.count} minted</p><p class="dim" style="font-size:12px">Signing locally. Keep this window open.</p>`);
        try {
          if (i === 0) { }
          await signAndSubmit(S.wallet, { TransactionType: 'NFTokenMint', Account: S.addr, NFTokenTaxon: taxon, Flags: 9, TransferFee: Math.round(d.royalty * 1000), URI: uriHex(rnUri(d.theme, d.tok, d.amt, n, N)) }, () => { });
        } catch (e) { openModal(`<h2 style="color:var(--red)">Paused at ${i - 1} of ${d.count}</h2><div class="note bad">${esc(e.message)}</div><div class="row" style="margin-top:12px"><button class="btn ghost sp" id="mm-x">Close</button><button class="btn sp" id="mm-r">Resume</button></div>`); $('#mm-x').onclick = () => { closeModal(); loadAll(); }; $('#mm-r').onclick = () => run(i); return; }
      }
      if (d.lst === 'yes') { const ok = await rnList(d, taxon); if (ok === false) return; }
      const listed = d.lst === 'yes', dn = d.name.trim();
      try { await loadAll(); } catch { } RN.cols = null; RN.d = null; N_RESET();
      if (listed) { cfg.collections = Array.isArray(cfg.collections) ? cfg.collections : []; if (!colList().some(c => c.issuer === S.addr)) { cfg.collections.push({ name: dn, issuer: S.addr }); saveCfg(); } delete COL.items[S.addr]; delete COL.offers[S.addr]; COL.err = ''; }
      tkDone(`<h2 class="gt">✓ ${d.count} NFTs minted</h2><div class="note ok">${esc(d.name)} is on mainnet. Each carries ${fmt(d.amt, 6)} ${esc(d.tok)}.</div><p class="mute" style="font-size:13px">${listed ? 'They are listed for sale and will open in NFT Collections.' : 'Find them in My NFTs.'} Anyone holding one can redeem it at the redeem desk while this wallet keeps the backing tokens.</p>`); $('#tk-ok').onclick = () => { closeModal(); if (listed) { COL.sel = S.addr; COL.item = null; COL.filter = 'all'; go('collections'); } else go('mintnft'); };
    };
    openModal('<span class="spin"></span> Publishing the collection record…');
    try { await signAndSubmit(S.wallet, { TransactionType: 'AccountSet', Account: S.addr, Memos: rwMemo('grrn-col', reg) }, () => { }); } catch (e) { return openModal(`<h2 style="color:var(--red)">Could not start</h2><div class="note bad">${esc(e.message)}</div><button class="btn ghost wide" id="mm-x">Close</button>`), $('#mm-x').onclick = closeModal; }
    run(1);
  };
}

/* list every NFT of a freshly minted set for sale: price in the carried token (or XRP / another token) */
async function rnList(d, taxon) {
  const pt = d.pt || d.tok, pr = Number(d.pr) > 0 ? Number(d.pr) : d.amt, pq = tkQA(pt);
  const amount = pt === 'XRP' ? String(Math.round(pr * 1e6)) : amountObj(pq, numStr(pr));
  const nfts = (await rpc('account_nfts', { account: S.addr, limit: 400 }).then(r => r.account_nfts).catch(() => [])).filter(n => { try { return rnTaxonOf(n.NFTokenID) === taxon; } catch { return false; } });
  const listed = new Set();
  for (const n of nfts) { try { const r = await rpc('nft_sell_offers', { nft_id: n.NFTokenID, ledger_index: 'validated' }); if ((r.offers || []).some(o => o.owner === S.addr)) listed.add(n.NFTokenID); } catch { } }
  const todo = nfts.filter(n => !listed.has(n.NFTokenID));
  for (let i = 0; i < todo.length; i++) {
    openModal(`<h2>Listing for sale</h2><div class="bar" style="height:10px"><i style="width:${i / todo.length * 100}%"></i></div><p style="font-size:18px;margin:12px 0"><b>${i}</b> of ${todo.length} listed at ${fmt(pr, 6)} ${esc(pt)}</p><p class="dim" style="font-size:12px">Signing locally. Keep this window open.</p>`);
    try { await signAndSubmit(S.wallet, { TransactionType: 'NFTokenCreateOffer', Account: S.addr, NFTokenID: todo[i].NFTokenID, Amount: amount, Flags: 1 }, () => { }); }
    catch (e) { return await new Promise(res => { openModal(`<h2 style="color:var(--red)">Listing paused at ${i} of ${todo.length}</h2><div class="note bad">${esc(e.message)}</div><p class="dim" style="font-size:12px">The NFTs are minted. You can retry listing now or skip it.</p><div class="row" style="margin-top:12px"><button class="btn ghost sp" id="ml-x">Skip</button><button class="btn sp" id="ml-r">Retry listing</button></div>`); $('#ml-x').onclick = () => { closeModal(); res(true); }; $('#ml-r').onclick = async () => res(await rnList(d, taxon)); }); }
  }
  return true;
}
const N_RESET = () => { try { if (typeof N !== 'undefined') N.list = null; } catch { } };

/* ----- minted collections, backing meter and redeem desk ----- */
async function rnMinted(el) {
  el.innerHTML = '<div class="glass card"><span class="spin"></span> reading your collections…</div>';
  try {
    const cols = Object.values(await rnCols(S.addr, true)), tx = RN.cols[S.addr].tx;
    const nfts = await rpc('account_nfts', { account: S.addr, limit: 400 }).then(r => r.account_nfts).catch(() => []);
    const paid = tx.filter(t => t.Account === S.addr && rwMemoOf(t, 'grrn-pay')).map(t => rwMemoOf(t, 'grrn-pay'));
    if (!cols.length) return el.innerHTML = '<div class="glass card"><h3>Minted collections</h3><p class="dim">Nothing minted yet. Your redeemable collections will show here with a backing meter and the redeem desk.</p></div>';
    el.innerHTML = `<div class="glass card"><h3>Minted by you</h3>${cols.sort((a, b) => b.at - a.at).map(c => {
      const mine = nfts.filter(n => n.Issuer === S.addr && n.NFTokenTaxon === c.t), out = Math.max(0, c.c - mine.length - paid.filter(p => p.t === c.t).length), redeemed = paid.filter(p => p.t === c.t).length, outstanding = c.c - redeemed, bk = c.k === 'XRP' ? spendable() : bal(tkQA(c.k)), need = outstanding * c.a;
      return `<div class="rncol"><div class="rnth" data-c="${c.t}"></div><div class="sp"><b>${esc(c.nm)}</b> <span class="chip">${esc(c.th)}</span><div class="dim" style="font-size:12px">${c.c} minted · each carries ${fmt(c.a, 6)} ${esc(c.k)}</div>${kv('In your wallet', mine.length)}${kv('Held by others', out)}${kv('Redeemed', redeemed)}${kv('Backing', `${fmt(bk, 4)} / ${fmt(need, 4)} ${esc(c.k)} ${bk >= need ? '<span class="chip g">fully backed</span>' : '<span class="chip a">short</span>'}`)}<div class="row" style="margin-top:6px"><button class="btn ghost sm" data-dl="${c.t}">Download PNG of #${c.s}</button></div></div></div>`;
    }).join('')}</div><div class="glass card" style="margin-top:16px"><h3>Redeem desk</h3><p class="mute" style="margin-top:0">When a holder redeems, the NFT is sent to this wallet and the tokens go back to them. Process waiting redemptions here, or turn on auto-process while this wallet is unlocked.</p><div class="row"><button class="btn sm" id="rd-go">Process waiting redemptions</button><label style="display:flex;gap:8px;align-items:center;cursor:pointer"><input type="checkbox" id="rd-auto" style="width:auto" ${cfg.rnAuto ? 'checked' : ''}> Auto-process every minute</label></div><div id="rd-out" style="margin-top:10px" class="dim"></div></div>`;
    cols.forEach(c => { const e = $(`[data-c="${c.t}"]`, el); if (e) { const cv = rnCard({ th: c.th, sym: c.k, amt: numStr(c.a), n: c.s, N: c.s + c.c - 1, name: c.nm, hd: c.hd, sb: c.sb, ln: c.ln, ft: c.ft, vault: S.addr }, 200); cv.style.cssText = 'width:150px;border-radius:12px'; e.append(cv); } });
    $$('[data-dl]', el).forEach(b => b.onclick = () => { const c = cols.find(x => x.t === +b.dataset.dl), cv = rnCard({ th: c.th, sym: c.k, amt: numStr(c.a), n: c.s, N: c.s + c.c - 1, name: c.nm, hd: c.hd, sb: c.sb, ln: c.ln, ft: c.ft, vault: S.addr }, 900), a = document.createElement('a'); a.href = cv.toDataURL('image/png'); a.download = c.nm + '.png'; a.click(); });
    $('#rd-go').onclick = () => rnProcess(true); $('#rd-auto').onchange = e => { cfg.rnAuto = e.target.checked; saveCfg(); };
  } catch (e) { el.innerHTML = `<div class="note bad">${esc(e.message)}</div>`; }
}
async function rnProcess(manual) {
  if (RN.busy || !S.wallet) return; RN.busy = true; const out = $('#rd-out'), say = m => { if (out) out.innerHTML = m; };
  try {
    say('<span class="spin"></span> looking for redemptions…'); const cols = await rnCols(S.addr, true), tx = RN.cols[S.addr].tx, done = new Set(tx.filter(t => t.Account === S.addr).map(t => rwMemoOf(t, 'grrn-pay')).filter(Boolean).map(p => p.c));
    const reqs = tx.filter(t => t.TransactionType === 'Payment' && t.Destination === S.addr && rwMemoOf(t, 'grrn-redeem') && !done.has(t.hash));
    let ok = 0, wait = 0; for (const t of reqs.reverse()) {
      const q = rwMemoOf(t, 'grrn-redeem'); if (!q || !q.n || !q.o) continue; const holder = t.Account;
      try {
        const ent = await rpc('ledger_entry', { index: q.o, ledger_index: 'validated' }).catch(() => null); if (!ent || !ent.node || ent.node.NFTokenID !== q.n || ent.node.Owner !== holder || ent.node.Destination !== S.addr) { continue; }
        const id = q.n, c = cols[rnTaxonOf(id)]; if (!c || id.slice(8, 48) !== [...xrpl.decodeAccountID(S.addr)].map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase()) { continue; }
        if (c.k !== 'XRP') { const ln = await rpc('account_lines', { account: holder, peer: c.i, limit: 50 }).catch(() => ({ lines: [] })); if (!ln.lines.find(l => l.currency === c.h)) { wait++; continue; } }
        const amtObj = c.k === 'XRP' ? String(Math.round(c.a * 1e6)) : { currency: c.h, issuer: c.i, value: numStr(c.a) };
        await signAndSubmit(S.wallet, { TransactionType: 'NFTokenAcceptOffer', Account: S.addr, NFTokenSellOffer: q.o }, () => { });
        await signAndSubmit(S.wallet, { TransactionType: 'Payment', Account: S.addr, Destination: holder, Amount: amtObj, Memos: rwMemo('grrn-pay', { c: t.hash, t: c.t, n: id }) }, () => { });
        await signAndSubmit(S.wallet, { TransactionType: 'NFTokenBurn', Account: S.addr, NFTokenID: id }, () => { }).catch(() => { }); ok++;
      } catch (e) { wait++; }
    }
    say(reqs.length ? `Processed <b>${ok}</b> redemption(s)${wait ? `, ${wait} waiting (holder needs a trust line, or the offer is not valid yet)` : ''}.` : 'No redemptions waiting.'); if (ok) { RN.cols = null; loadAll(); }
  } catch (e) { say(`<div class="note bad">${esc(e.message)}</div>`); }
  RN.busy = false;
}
/* NFTokenID layout: flags(4) fee(4) issuer(40) scrambledTaxon(8) serial(8); taxon = scrambled ^ (384160001 * serial + 2459) mod 2^32 */
function rnTaxonOf(id) { const sc = BigInt('0x' + id.slice(48, 56)), sr = BigInt('0x' + id.slice(56, 64)); return Number((sc ^ ((384160001n * sr + 2459n) & 0xFFFFFFFFn)) & 0xFFFFFFFFn); }
setInterval(() => { if (cfg.rnAuto && S.wallet && S.route === 'mintnft') rnProcess(false); }, 60000);

/* ================= redeem / burn from My NFTs ================= */
(function () {
  const od = window.nftDetail;
  window.nftDetail = function (n) {
    od(n); const uri = hexToStr(n.URI), p = rnParse(uri), row = $('#d-send') && $('#d-send').parentElement; if (!row) return;
    const burn = document.createElement('button'); burn.className = 'btn ghost sp'; burn.textContent = 'Burn'; row.append(burn);
    if (!((n.Flags & 1) || n.Issuer === S.addr)) { burn.disabled = true; burn.title = 'Not burnable'; }
    burn.onclick = () => runTx('Burn NFT', [['NFT', esc(nftName(n))], ['Effect', p ? `<b>Destroyed for good. The ${esc(p.amt)} ${esc(p.sym)} it carries is NOT paid out.</b>` : 'Destroyed for good'], ['Reserve', 'Frees up reserve if it empties an NFT page']], { TransactionType: 'NFTokenBurn', Account: S.addr, NFTokenID: n.NFTokenID }, { go: 'Burn NFT', warn: 'Burning cannot be undone.', after: () => { N.list = null; return ''; } });
    if (!p) return;
    const imgBox = $('.nimg', $('#modal')); if (imgBox) { const cv = rnCard({ ...p, name: p.sym + ' Tokens', vault: n.Issuer }, 600); cv.style.cssText = 'width:100%;height:100%;object-fit:contain'; imgBox.style.maxHeight = '520px'; imgBox.innerHTML = ''; imgBox.append(cv); const dl = document.createElement('button'); dl.className = 'btn ghost sm'; dl.textContent = 'Download PNG'; dl.style.marginTop = '8px'; imgBox.parentElement.insertBefore(dl, imgBox.nextSibling); dl.onclick = () => { const c2 = rnCard({ ...p, name: p.sym + ' Tokens', vault: n.Issuer }, 1200), a = document.createElement('a'); a.href = c2.toDataURL('image/png'); a.download = `${p.sym}-${p.n}.png`; a.click(); }; }
    rnCols(n.Issuer).then(cols => { const c = cols[n.NFTokenTaxon]; if (!c) return; const m = $('#modal'); if (!m || m.hidden) return; const b = document.createElement('button'); b.className = 'btn sp'; b.textContent = n.Issuer === S.addr ? 'Carries ' + fmt(c.a, 4) + ' ' + c.k : `Redeem for ${fmt(c.a, 4)} ${c.k}`; if (n.Issuer === S.addr) { b.disabled = true; } row.append(b); b.onclick = () => rnRedeem(n, c); }).catch(() => { });
  };
  const ov = window.vNfts;
  window.vNfts = function (v) { ov(v); const b = document.createElement('div'); b.className = 'glass card'; b.style.marginBottom = '14px'; b.innerHTML = '<div class="row" style="justify-content:space-between"><div><b>Redeemable NFTs</b><div class="dim" style="font-size:12px">Mint up to 500, each carrying a token. Burn, send or redeem them.</div></div><button class="btn sm" id="rn-go">Mint redeemable NFTs</button></div>'; v.prepend(b); $('#rn-go', b).onclick = () => go('mintnft'); };
})();
function rnRedeem(n, c) {
  const plan = [{ t: 'Offer the NFT to the vault wallet (free)', w: 'conn', tx: { TransactionType: 'NFTokenCreateOffer', Account: S.addr, NFTokenID: n.NFTokenID, Amount: '0', Destination: n.Issuer, Flags: 1 }, after: r => { const id = offerIdFromMeta(r.tx); if (!id) throw new Error('Offer was not created'); plan[1].tx.Memos = rwMemo('grrn-redeem', { n: n.NFTokenID, o: id }); } },
  { t: 'Notify the vault (1 drop)', w: 'conn', tx: { TransactionType: 'Payment', Account: S.addr, Destination: n.Issuer, Amount: '1' } }];
  const need = c.k !== 'XRP' && !S.lines.find(l => l.currency === c.h && l.account === c.i);
  openModal(`<h2>Redeem this NFT</h2>${kv('You receive', `<b>${fmt(c.a, 6)} ${esc(c.k)}</b>`)}${kv('From vault', `<span class="mono" style="font-size:12px">${short(n.Issuer, 8)}</span>`)}${kv('Reserve', S.reserve.inc + ' XRP held until the vault accepts')}${need ? `<div class="note bad" style="margin-top:8px">You need a ${esc(c.k)} trust line first. Add it from Receive or Assets, then redeem.</div>` : ''}<p class="dim" style="font-size:12px">The NFT is burned when the vault pays out. The vault wallet must be unlocked to process it (auto-process or the redeem desk).</p><div class="row" style="margin-top:12px"><button class="btn ghost sp" id="rr-no">Cancel</button><button class="btn sp" id="rr-go" ${need ? 'disabled' : ''}>Redeem</button></div>`);
  $('#rr-no').onclick = closeModal; $('#rr-go').onclick = () => tkExec('Redeeming', plan, 0, () => tkDone('<h2 class="gt">✓ Redemption sent</h2><div class="note ok">The vault will pay out as soon as it processes the request.</div>'));
}
