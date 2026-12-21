/* ---------- WALLET PAGE ---------- */
function vWallet(v) {
  const P = portfolio(), px = S.xrpUsd, tv = px ? P.total * px : null, ws = (cfg.wallets = Array.isArray(cfg.wallets) ? cfg.wallets : []);
  const reserve = S.reserve.base + S.reserve.inc * S.owner, lps = P.lps ? P.lps.length : 0;
  const kvr = (a, b) => `<div class="wkr"><span>${a}</span><b>${b}</b></div>`;
  v.innerHTML = `<div class="wlt">
   <div class="grid g12" style="align-items:start">
    <div class="glass card wlhero"><i class="horizon"></i>
     <div class="hud"><span class="live"><i></i>${S.funded ? 'ACTIVE ON MAINNET' : 'NOT ACTIVATED YET'}</span><span class="mono">XRPL</span></div>
     <div class="wlmain"><div class="qrbox wlqr">${qrSVG(S.addr, 190)}</div>
      <div class="wlinfo"><small class="lbl">MY WALLET</small><div class="bal gt wlbal">${tv != null ? usd(tv) : fmt(P.total, 2) + ' XRP'}</div>
       <div class="mono addr wladdr" id="wl-addr">${S.addr}</div>
       <div class="wlbtn"><button class="btn primary" id="wl-copy">Copy address</button><button class="btn ghost" data-go="send">↑ Send</button><button class="btn ghost" data-go="receive">↓ Receive</button></div></div></div>
     ${S.funded ? '' : `<div class="note" style="margin-top:12px">Send at least ${S.reserve.base} XRP to this address to activate it. The ledger keeps that XRP as a reserve.</div>`}
    </div>
    <div class="grid" style="gap:12px">
     <div class="grid" style="grid-template-columns:1fr 1fr;gap:10px">${[['XRP balance', fmt(S.xrp, 4)], ['Spendable', fmt(spendable(), 4)], ['Reserved', fmt(reserve, 2) + ' XRP'], ['Trust lines', S.lines.length]].map(([a, b]) => `<div class="stat"><small>${a}</small><b>${b}</b></div>`).join('')}</div>
     <div class="glass card"><h3>Security</h3>${kvr('Seed backup', cfg.backedUp ? '<span class="up">Backed up</span>' : '<span style="color:#f7b731">Not confirmed</span>')}${kvr('Stored on', 'This device, sealed with a device key')}${kvr('Signing', 'Local, keys never leave the app')}${kvr('Network', 'XRPL mainnet')}<div class="wlbtn" style="margin-top:12px"><button class="btn ghost sm" data-go="backup">🔐 Backup &amp; keys</button><button class="btn ghost sm" data-go="settings">⚙ Settings</button></div></div>
    </div>
   </div>
   <div class="glass card" style="margin-top:12px"><h3>Wallets</h3>
    <div class="wlrow on"><div class="wli">●</div><div class="wlm"><b>This wallet</b><span class="mono">${S.addr}</span></div><div class="wlv">${tv != null ? usd(tv) : fmt(P.total, 2) + ' XRP'}</div><span class="chip a">Active</span></div>
    ${ws.map(w => `<div class="wlrow"><div class="wli">◌</div><div class="wlm"><b>${esc(w.name || 'Watch wallet')}</b><span class="mono">${esc(w.addr)}</span></div><div class="wlv dim">watch-only</div><button class="btn ghost sm" data-wlrm="${esc(w.addr)}">Remove</button></div>`).join('')}
    <div class="wlbtn" style="margin-top:12px"><button class="btn ghost sm" data-go="portfolio">＋ Connect a wallet to watch</button><button class="btn ghost sm" id="wl-new">Create or import another wallet</button></div>
    <p class="wpfine">Watch-only wallets show balances in the Portfolio page. They cannot sign anything.</p></div>
   <div class="glass card" style="margin-top:12px"><h3>Holdings</h3>${assetRows(P)}</div>
   <div class="wlbtn" style="margin:12px 0 0"><a class="btn ghost sm" href="https://xrpscan.com/account/${S.addr}" target="_blank" rel="noopener noreferrer" style="text-decoration:none">View on XRPScan ↗</a><button class="btn ghost sm" id="wl-lock">🔒 Lock wallet</button></div>
  </div>`;
  $('#wl-copy', v).onclick = () => copy(S.addr, 'Address copied'); $('#wl-addr', v).onclick = () => copy(S.addr, 'Address copied');
  $$('[data-go]', v).forEach(b => b.onclick = () => go(b.dataset.go));
  $$('[data-wlrm]', v).forEach(b => b.onclick = () => { cfg.wallets = ws.filter(w => w.addr !== b.dataset.wlrm); saveCfg(); vWallet(v); });
  $('#wl-new', v).onclick = e => { if (confirmTwice(e.target, 'Leaves this wallet. Click again')) { skipAuto = true; lock(); } };
  $('#wl-lock', v).onclick = () => { skipAuto = true; lock(); };
  bindAssetRows(v);
}
