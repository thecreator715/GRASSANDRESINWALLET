'use strict';
/* GRASS & RESIN wallet - typing helpers (show/hide, on-screen keys) and Face ID / passkey unlock */

/* ---------- show/hide + on-screen keyboard for secret fields ---------- */
const KB_ROWS = ['1234567890', 'qwertyuiop', 'asdfghjkl', '^zxcvbnm<', '!@#$%&*-_.'];
function enhancePw(root = document) {
  $$('input.pw', root).forEach(inp => {
    if (inp.dataset.en) return; inp.dataset.en = 1;
    const bar = document.createElement('div'); bar.className = 'pwtools';
    bar.innerHTML = '<button type="button" data-eye>Show</button><button type="button" data-kb>On-screen keys</button>';
    inp.after(bar);
    const eye = $('[data-eye]', bar), kb = $('[data-kb]', bar); let panel = null, shift = false;
    const touch = matchMedia('(pointer:coarse)').matches; if (touch) inp.classList.remove('pw');
    if (touch) eye.textContent = 'Hide';
    eye.onclick = () => { const on = inp.classList.toggle('pw'); eye.textContent = on ? 'Show' : 'Hide'; };
    const put = ch => { const s = inp.selectionStart ?? inp.value.length, e = inp.selectionEnd ?? s; inp.value = inp.value.slice(0, s) + ch + inp.value.slice(e); try { inp.setSelectionRange(s + ch.length, s + ch.length); } catch { } inp.dispatchEvent(new Event('input', { bubbles: true })); };
    const draw = () => {
      panel.innerHTML = KB_ROWS.map(r => `<div class="kbr">${[...r].map(c => c === '^' ? `<button type="button" data-k="shift" class="kw ${shift ? 'on' : ''}">⇧</button>` : c === '<' ? '<button type="button" data-k="bs" class="kw">⌫</button>' : `<button type="button" data-k="${c}">${shift && /[a-z]/.test(c) ? c.toUpperCase() : c}</button>`).join('')}</div>`).join('') + '<div class="kbr"><button type="button" data-k="space" class="kw sp2">space</button><button type="button" data-k="go" class="kw go">Go</button><button type="button" data-k="close" class="kw">Hide</button></div>';
    };
    kb.onclick = () => {
      if (panel) { panel.remove(); panel = null; inp.inputMode = ''; kb.textContent = 'On-screen keys'; return; }
      panel = document.createElement('div'); panel.className = 'kbd'; bar.after(panel); inp.inputMode = 'none'; kb.textContent = 'Close keys'; draw();
      panel.onpointerdown = e => e.preventDefault();
      panel.onclick = e => {
        const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k;
        if (k === 'shift') { shift = !shift; draw(); } else if (k === 'bs') { const s = inp.selectionStart ?? inp.value.length, en = inp.selectionEnd ?? s; if (s !== en) inp.value = inp.value.slice(0, s) + inp.value.slice(en); else if (s > 0) { inp.value = inp.value.slice(0, s - 1) + inp.value.slice(s); try { inp.setSelectionRange(s - 1, s - 1); } catch { } } inp.dispatchEvent(new Event('input', { bubbles: true })); }
        else if (k === 'space') put(' '); else if (k === 'go') inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); else if (k === 'close') kb.click();
        else { put(shift && /[a-z]/.test(k) ? k.toUpperCase() : k); if (shift) { shift = false; draw(); } }
      };
    };
  });
}
new MutationObserver(() => enhancePw()).observe(document.body, { childList: true, subtree: true });
enhancePw();

/* ---------- Face ID / passkey unlock (WebAuthn PRF) ---------- */
const bioB64 = u => btoa(String.fromCharCode(...new Uint8Array(u))), bioUn = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const bioRec = () => { try { return JSON.parse(store.get('gr_bio') || 'null'); } catch { return null; } };
const bioOk = () => !!(window.PublicKeyCredential && navigator.credentials);
async function bioKey(raw) { const k = await crypto.subtle.importKey('raw', raw, 'HKDF', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(16), info: new TextEncoder().encode('grass-resin-seed') }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }
async function bioPrf(credId, salt) {
  const r = await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: credId ? [{ id: credId, type: 'public-key', transports: ['internal'] }] : [], userVerification: 'required', timeout: 60000, extensions: { prf: { eval: { first: salt } } } } });
  const out = r.getClientExtensionResults().prf?.results?.first; if (!out) throw new Error('This device or browser view does not support Face ID unlock for web apps.');
  return { out, id: new Uint8Array(r.rawId) };
}
async function bioEnable(seed, addr) {
  const salt = crypto.getRandomValues(new Uint8Array(32));
  const cred = await navigator.credentials.create({ publicKey: { rp: { name: 'GRASS & RESIN Wallet' }, user: { id: crypto.getRandomValues(new Uint8Array(16)), name: addr, displayName: 'GRASS & RESIN ' + short(addr, 4) }, challenge: crypto.getRandomValues(new Uint8Array(32)), pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' }, timeout: 60000, extensions: { prf: {} } } });
  const id = new Uint8Array(cred.rawId); const { out } = await bioPrf(id, salt);
  const iv = crypto.getRandomValues(new Uint8Array(12)); const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await bioKey(out), new TextEncoder().encode(seed));
  store.set('gr_bio', JSON.stringify({ id: bioB64(id), salt: bioB64(salt), iv: bioB64(iv), ct: bioB64(ct), addr }));
}
async function bioUnlock() {
  const r = bioRec(); if (!r) throw new Error('Face ID is not set up');
  const { out } = await bioPrf(bioUn(r.id), bioUn(r.salt));
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bioUn(r.iv) }, await bioKey(out), bioUn(r.ct));
  return new TextDecoder().decode(pt);
}

/* unlock screen button */
const _gateUnlock = gateUnlock;
gateUnlock = function (msg) {
  _gateUnlock(msg);
  const r = bioRec(), v = readVault(); if (!r || !bioOk() || !v || r.addr !== v.addr) return;
  const b = document.createElement('button'); b.className = 'btn resin wide'; b.id = 'u-bio'; b.style.marginBottom = '10px'; b.textContent = 'Unlock with Face ID';
  $('#u-go').before(b);
  b.onclick = async () => { b.disabled = true; try { enter(walletFromSeed(await bioUnlock())); } catch (e) { b.disabled = false; toast(e.message || 'Face ID failed', 'bad'); } };
};
if (readVault() && !$('#gate').hidden && $('#u-go')) gateUnlock();

/* settings card */
const inFrame = (() => { try { return window.self !== window.top; } catch { return true; } })();
const _vSettings = vSettings;
vSettings = function (v) {
  _vSettings(v);
  const on = !!bioRec(), c = document.createElement('div'); c.style.marginTop = '16px';
  c.innerHTML = `<div class="glass card" style="text-align:center"><h3>Face ID unlock</h3><p class="mute" style="margin-top:0">Unlock with Face ID or Touch ID instead of typing. Your passphrase always still works.</p>${bioOk() ? `<div style="margin:6px 0 12px"><span class="chip ${on ? 'g' : ''}">${on ? 'On' : 'Off'}</span></div><button class="btn ${on ? 'ghost' : ''}" id="bio-btn" style="min-width:220px">${on ? 'Turn off' : 'Turn on Face ID'}</button>` : '<div class="note">This window does not support passkeys.</div>'}${inFrame && !on ? '<p class="dim" style="font-size:12px;margin:14px 0 0">iPhone and iPad block passkeys inside embedded pages, so this may not work in the Claude app view. It is built to work in the installed Mac app (Touch ID).</p>' : ''}<div id="bio-err"></div></div>`;
  v.append(c);
  const bt = $('#bio-btn'); if (!bt) return;
  bt.onclick = async () => {
    if (on) { store.del('gr_bio'); toast('Face ID unlock turned off', 'ok'); return vSettings(v); }
    bt.disabled = true; try { await bioEnable(S.wallet.seed || '', S.addr); toast('Face ID unlock is on', 'ok'); vSettings(v); } catch (e) { bt.disabled = false; const m = /origin|frame|allowed|NotAllowed|HTTPS/i.test((e.message || '') + e.name) ? 'This view blocks passkeys (the page is embedded). Face ID cannot be used here. Use the on-screen keys or your passphrase.' : (e.message || e.name); $('#bio-err').innerHTML = `<div class="note bad" style="margin-top:12px;text-align:left">${esc(m)}</div>`; }
  };
};
