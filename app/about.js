/* ---------- ABOUT: THE GRASS MENAGERIE & $GRASS ---------- */
const AB = { step: 0, q: 0 };
function vAbout(v) {
  const GI = 'rwcxBs3Y9k7f8vrHYQ87epZL3Ye3u2k4Dd', GH = '4752415353000000000000000000000000000000', RH = '524553494E000000000000000000000000000000';
  const ext = (u, t, c = 'btn ghost') => `<a class="${c}" href="${u}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;display:inline-flex;align-items:center;gap:6px">${t} ↗</a>`;
  const steps = [
    ['Get a wallet', 'Your wallet is your digital account on the XRP Ledger. This app is one: create or import a wallet and back up the seed. Prefer a walkthrough? Watch the setup tutorial.', ext('https://www.youtube.com/watch?v=dIGDYLffQa8', '▶ Wallet setup tutorial')],
    ['Fund it', 'The ledger keeps a small XRP reserve on every account, and each trust line holds a little more. Send a few XRP to your address to activate the wallet.', '<button class="btn ghost" data-go="receive">↓ Show my address</button>'],
    ['Set your trust lines', 'A trust line tells the ledger you are willing to hold a token from a given issuer. Set one for $GRASS and one for $RESIN, right here with one tap each.', `<button class="btn primary" data-qa="${lineOf('GRASS') ? 'untrust' : 'trust'}" data-n="GRASS">${lineOf('GRASS') ? '✕ Remove GRASS line' : '＋ GRASS trust line'}</button><button class="btn" data-qa="${lineOf('RESIN') ? 'untrust' : 'trust'}" data-n="RESIN">${lineOf('RESIN') ? '✕ Remove RESIN line' : '＋ RESIN trust line'}</button>`],
    ['Collect rewards', 'Rewards are handed out to supporters who purchase merchandise, donate and win giveaways. They arrive straight into your wallet.', '<button class="btn ghost" data-go="dashboard">⌂ See my balances</button>'],
    ['Hold, trade or turn in', 'Hold $GRASS, trade it for other assets on the XRPL, or turn it in to the company wallet for the perks below.', `<button class="btn ghost" data-qa="trade" data-n="GRASS">⇄ Trade GRASS</button>${ext(`https://sologenic.org/trade?market=${GH}%2B${GI}%2FXRP&network=mainnet`, 'Sologenic: GRASS')}${ext(`https://sologenic.org/trade?market=${RH}%2B${GI}%2FXRP&network=mainnet`, 'Sologenic: RESIN')}`]
  ];
  const perks = [['Merch discounts', 'Turn $GRASS in to the company wallet for discounts on merchandise.', '🏷'], ['First dibs', 'Early access to new seed and merch drops.', '★'], ['In-house clones', 'Access to clones from the in-house collection.', '🌱'], ['More planned', 'Plenty more is planned for The Grass Menagerie token ecosystem.', '✦']];
  const notes = [['You write', 'You send some tokens to a friend and note it in your notebook.'], ['They write', 'Your friend notes in theirs that they received the tokens.'], ['Many copies', 'Many other people keep the very same notebook.'], ['Agree', 'The helpers check every notebook and agree on what happened.'], ['Fair', 'Nobody can cheat or take more tokens than they should.']];
  v.innerHTML = `
  <div class="ab">
   <div class="glass card wphero"><i class="horizon"></i>
    <div class="wpbadge">THE GRASS MENAGERIE SEED COMPANY</div>
    <h1 class="wpt" style="font-size:clamp(36px,9vw,76px)"><span class="gt">Genetics with<br>pride &amp; purpose</span></h1>
    <p class="wplead">Heirloom genetics since 2014, and a reward token on the XRP Ledger that brings the community along: $GRASS.</p>
    <div class="wpchips"><span class="chip a">$GRASS reward token</span><span class="chip">$RESIN</span><span class="chip">XRP Ledger</span><span class="chip">Est. 2014</span></div>
    <div class="wpcta"><button class="btn primary" data-go="whitepaper">📄 Read the whitepaper</button><button class="btn ghost" id="ab-start">Start in 5 steps ↓</button>${ext('https://www.thegrassmenagerieseedco.com/', 'Company site')}</div>
   </div>

   <div class="abstats">${[['2014', 'Collecting heirloom genetics'], ['$GRASS', 'Reward token'], ['XRPL', 'Settles in seconds'], ['5', 'Steps to start']].map(([a, b]) => `<div class="glass"><b class="gt">${a}</b><small>${b}</small></div>`).join('')}</div>

   <section class="wps"><div class="wph"><span class="wpn">✦</span><div><h2>What is the $GRASS reward token?</h2></div></div>
    <div class="glass card wpq"><p>$GRASS is handed out to supporters who <b>purchase merchandise, donate and win giveaways</b>. It is not just any old reward token: it is an asset meant to hold value in many ways.</p><p>Collect $GRASS and turn it in to the company wallet for discounts on merch, first dibs on new drops, access to in-house clones, and plenty more that is planned for the token ecosystem.</p></div>
    <div class="wpg c4">${perks.map(([h, p, i]) => `<div class="wpc"><i>${i}</i><b>${h}</b><p>${p}</p></div>`).join('')}</div>
   </section>

   <section class="wps"><div class="wph"><span class="wpn">♥</span><div><h2>Why it exists</h2><p class="wpsub">A community built on equal opportunity</p></div></div>
    <div class="wp2"><div class="glass card wpq"><p>Plants are not the only area <b>Bryce</b> is involved in. He is also part of communities that have developed and built financial tools on the XRP Ledger.</p><p>He is bringing what he has learned there to add value to his own community, starting with showing supporters alternatives to traditional banking and equal-opportunity investing.</p></div>
     <div class="glass card wpq"><p>One goal with $GRASS is to give supporters the know-how to use a digital wallet in place of a bank account that charges customers for holding <i>below</i> a certain balance.</p><p>Minimum-balance fees price out people who live paycheck to paycheck, and those people end up without access to the same services. A wallet has no such minimum.</p></div></div>
   </section>

   <section class="wps"><div class="wph"><span class="wpn">⛓</span><div><h2>What is the XRP Ledger?</h2><p class="wpsub">The notebook everyone shares</p></div></div>
    <p class="wpp">Imagine a special notebook where you write down everything you buy or sell. That notebook is the XRP Ledger. Buy a toy from a friend, and you write that you gave them some XRP tokens; your friend writes that they received them.</p>
    <div class="wptl abn">${notes.map(([b, t], i) => `<div class="${i === 3 ? 'hot' : ''}"><i>${i + 1}</i><b>${b}</b><small>${t}</small></div>`).join('')}</div>
    <p class="wpp">The XRP Ledger is a big network of these notebooks and helpers. It helps people send money to each other quickly and safely, and it makes sure everyone is honest and that transactions happen fast.</p>
   </section>

   <section class="wps" id="ab-steps"><div class="wph"><span class="wpn">→</span><div><h2>Start receiving $GRASS &amp; $RESIN</h2><p class="wpsub">Tap a step. The buttons work inside this wallet.</p></div></div>
    <div class="abstep"><div class="abnav">${steps.map((s, i) => `<button data-st="${i}" class="${i === AB.step ? 'on' : ''}"><em>${i + 1}</em><span>${s[0]}</span></button>`).join('')}</div><div class="glass card abbody" id="ab-body"></div></div>
    <div class="glass card" style="margin-top:12px"><h3>Token details</h3><div class="wpfacts">${[['Issuer (GRASS and RESIN)', GI], ['GRASS currency (HEX)', GH], ['RESIN currency (HEX)', RH]].map(([a, b]) => `<div><small>${a}</small><b class="mono" data-cp="${b}">${b}</b></div>`).join('')}</div>
     <p class="wpfine">Prefer Xumm? These links open the trust-line request for your Xumm wallet. Confirm and sign the transaction there.</p>
     <div class="wpcta" style="justify-content:flex-start">${ext(`https://xrpl.services/?issuer=${GI}&currency=${GH}&limit=250000000`, 'Xumm: accept $GRASS')}${ext(`https://xrpl.services/?issuer=${GI}&currency=${RH}&limit=12000000`, 'Xumm: accept $RESIN')}</div>
     <p class="wpfine">Buy or trade opens Sologenic's exchange. Connect your wallet in the upper right of the page, then place market or limit orders.</p></div>
   </section>

   <section class="wps"><div class="wph"><span class="wpn">?</span><div><h2>Why collect and hold?</h2></div></div>
    <div class="abfaq">${[['Is $GRASS an investment?', 'No. It is a participation and reward token with no equity, revenue share or guaranteed return. See the whitepaper for the full disclosures.'], ['What can I do with it?', 'Turn it in to the company wallet for merch discounts, first dibs on drops and access to in-house clones, or trade it on the XRPL.'], ['How does scarcity work?', 'Epoch-based, revenue-coupled burns remove only unissued supply. Tokens you have earned are never burned.'], ['Are there fees for holding?', 'No minimum balance. The ledger holds a small XRP reserve per account and per trust line, and each transaction costs a tiny network fee.']].map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>
    <div class="wpcta" style="margin-top:12px"><button class="btn primary" data-go="whitepaper">📄 Whitepaper</button><button class="btn ghost" data-go="pools">⇄ Swap &amp; Earn</button></div>
   </section>
   <p class="wpfine" style="text-align:center;margin-top:22px">© 2014 The Grass Menagerie Seed Company · Informational only, not financial or legal advice.</p>
  </div>`;
  const body = () => { const s = steps[AB.step]; $('#ab-body', v).innerHTML = `<span class="wpbadge" style="font-size:10px">STEP ${AB.step + 1} OF 5</span><h3 style="margin:8px 0">${s[0]}</h3><p class="wpp" style="margin:0 0 14px">${s[1]}</p><div class="wpcta" style="justify-content:flex-start">${s[2]}</div><div class="abpg"><button class="btn ghost sm" id="ab-p" ${AB.step ? '' : 'disabled'}>← Back</button><button class="btn sm" id="ab-n" ${AB.step < 4 ? '' : 'disabled'}>Next →</button></div>`;
    $$('[data-go]', v).forEach(b => b.onclick = () => go(b.dataset.go)); $$('[data-st]', v).forEach(b => b.classList.toggle('on', +b.dataset.st === AB.step));
    $('#ab-p', v).onclick = () => { AB.step--; body(); }; $('#ab-n', v).onclick = () => { AB.step++; body(); }; };
  $$('[data-st]', v).forEach(b => b.onclick = () => { AB.step = +b.dataset.st; body(); });
  $$('[data-cp]', v).forEach(e => e.onclick = () => copy(e.dataset.cp, 'Copied'));
  $('#ab-start', v).onclick = () => $('#ab-steps', v).scrollIntoView({ behavior: 'smooth' });
  body(); $$('[data-go]', v).forEach(b => b.onclick = () => go(b.dataset.go));
}
