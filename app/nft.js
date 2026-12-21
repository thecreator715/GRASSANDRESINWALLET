'use strict';
/* NFT helpers: URI decoding, free IPFS gateway image/metadata fetch (installed app only), offer building */
const GATEWAYS = ['https://ipfs.io/ipfs/', 'https://dweb.link/ipfs/', 'https://w3s.link/ipfs/', 'https://gateway.pinata.cloud/ipfs/', 'https://4everland.io/ipfs/', 'https://trustless-gateway.link/ipfs/'];

/* persistent cache (IndexedDB): thumbnails, metadata and small images survive reloads */
const KV = { db: null };
function kvOpen() { return KV.db || (KV.db = new Promise(res => { try { const r = indexedDB.open('grnft', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => res(null); } catch { res(null); } })); }
async function kvGet(k) { try { const db = await kvOpen(); if (!db) return null; return await new Promise(res => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result == null ? null : q.result); q.onerror = () => res(null); }); } catch { return null; } }
async function kvSet(k, v) { try { const db = await kvOpen(); if (!db) return; db.transaction('kv', 'readwrite').objectStore('kv').put(v, k); } catch { } }
/* remember which gateway answered last so it goes first next time */
const gwRank = u => { try { const best = localStorage.getItem('gr_gw') || ''; return best && u.startsWith(best) ? 0 : 1; } catch { return 1; } };
const gwNote = u => { try { const g = GATEWAYS.find(x => u.startsWith(x)); if (g) localStorage.setItem('gr_gw', g); } catch { } };
const nftCache = {};   // id -> {state:'idle'|'loading'|'done'|'fail', img, meta, kind, err}

function hexToStr(h) {
  try { return td.decode(new Uint8Array((h || '').match(/../g).map(x => parseInt(x, 16)))); } catch { return ''; }
}
function nftFlags(f) {
  const out = [];
  if (f & 1) out.push('Burnable');
  if (f & 2) out.push('Only XRP');
  if (f & 8) out.push('Transferable');
  if (f & 16) out.push('Mutable');
  return out;
}
/* refuse local / private hosts: on-chain URIs are attacker-controlled */
function isPublicUrl(u) {
  let x; try { x = new URL(u); } catch { return false; }
  if (!/^https?:$/.test(x.protocol)) return false;
  const h = x.hostname.toLowerCase();
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') || h === '0.0.0.0' || h === '[::1]' || h.startsWith('[')) return false;
  const m = h.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (m) {
    const a = +m[1], b = +m[2];
    if (a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) return false;
  }
  return true;
}
/* path gateways plus subdomain gateways (cid.ipfs.host), which many hosts serve more reliably for CIDv1 */
function ipfsAll(p) {
  const out = GATEWAYS.map(g => g + p), m = p.match(/^(baf[a-z0-9]{50,})(\/.*)?$/);
  if (m) ['dweb.link', 'w3s.link', '4everland.io'].forEach(h => out.push(`https://${m[1]}.ipfs.${h}${m[2] || ''}`));
  return out;
}
function candidates(u) {
  u = (u || '').trim();
  if (!u) return [];
  if (u.startsWith('ipfs://')) return ipfsAll(u.slice(7).replace(/^ipfs\//, ''));
  if (u.startsWith('ar://')) return ['https://arweave.net/' + u.slice(5)];
  if (/^https?:\/\//.test(u)) { if (!isPublicUrl(u)) return []; const m = u.match(/^https?:\/\/[^/]+\/ipfs\/(.+)$/); return m ? [u, ...GATEWAYS.filter(g => !u.startsWith(g)).map(g => g + m[1])] : [u]; }
  if (/^(Qm[1-9A-HJ-NP-Za-km-z]{44}|baf[a-z0-9]{50,})/.test(u)) return ipfsAll(u);
  return [];
}

/* run a program with args (no shell parsing of the URL), collect stdout */
function runCapture(cmd, args, timeoutMs = 35000, signal) {
  return new Promise((resolve, reject) => {
    if (!desk?.childProcess) return reject(new Error('desktop access off'));
    const p = desk.childProcess.spawn(cmd, args);
    if (signal) signal.addEventListener('abort', () => { try { p.kill('SIGKILL'); } catch { } reject(new Error('cancelled')); });
    let out = '', err = '';
    const t = setTimeout(() => { try { p.kill('SIGKILL'); } catch { } reject(new Error('timeout')); }, timeoutMs);
    p.stdout.on('data', c => out += c);
    p.stderr.on('data', c => err += c);
    p.on('error', e => { clearTimeout(t); reject(e); });
    p.on('close', code => { clearTimeout(t); code === 0 ? resolve(out) : reject(new Error(err.trim() || 'exit ' + code)); });
  });
}
async function fetchB64(url, max = 6000000, signal) {
  if (netMode === 'curl') {
    /* temp file instead of a pipe, so a curl failure is a real error and not an empty reply */
    const o = await runCapture('sh', ['-c', `t=$(mktemp) || exit 1; curl -sS -f -L -m 20 -A 'Mozilla/5.0' --max-filesize ${max} --max-redirs 4 --proto '=http,https' -o "$t" "$1"; r=$?; if [ $r -eq 0 ]; then base64 < "$t"; r=$?; fi; rm -f "$t"; exit $r`, 'sh', url], 35000, signal);
    return o.replace(/\s+/g, '');
  }
  const res = await fetch(url, signal ? { signal } : undefined); if (!res.ok) throw new Error('HTTP ' + res.status);
  const u8 = new Uint8Array(await res.arrayBuffer());
  let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  return btoa(s);
}
function sniff(b) {
  if (b.startsWith('iVBOR')) return 'image/png';
  if (b.startsWith('/9j/')) return 'image/jpeg';
  if (b.startsWith('R0lGOD')) return 'image/gif';
  if (b.startsWith('UklGR')) return 'image/webp';
  if (b.startsWith('PHN2Zy') || b.startsWith('PD94bW') || b.startsWith('PHN0eWxl')) return 'image/svg+xml';
  if (b.startsWith('AAAA')) { const h = atob(b.slice(0, 48)); if (/ftyp(avif|avis)/.test(h)) return 'image/avif'; if (/ftyp(heic|heix|mif1)/.test(h)) return null; return 'video'; }
  if (b.startsWith('GkXf')) return 'video';
  if (b.startsWith('Qk')) return 'image/bmp';
  if (b.startsWith('SUkq') || b.startsWith('TU0A')) return null;
  const t = unb64Txt(b.slice(0, 2000)); if (/<svg[\s>]/i.test(t) && !/<html[\s>]/i.test(t)) return 'image/svg+xml';
  return null;
}
const unb64Txt = b => { try { return td.decode(unb64(b)).replace(/^\uFEFF/, '').trim(); } catch { return ''; } };
function htmlInfo(b) {
  const t = unb64Txt(b.slice(0, 3000)); if (!/^\s*(<!doctype html|<html|<head|<body|<\?xml[^>]*>\s*<html)/i.test(t) && !/<html[\s>]/i.test(t)) return null;
  const ti = t.match(/<title[^>]*>([^<]{0,60})/i); return { title: ti ? ti[1].trim() : '', listing: /Index of \/ipfs\//i.test(t) };
}
function usable(b) {
  const m = sniff(b); if (m) return true;
  const t = unb64Txt(b.slice(0, 4000)); return t.startsWith('{') || t.startsWith('[');
}
async function firstOk(list) {
  /* race the gateways: the best known one starts now, backups join every 700 ms, first good file wins, the rest are cancelled */
  list = list.slice().sort((x, y) => gwRank(x) - gwRank(y));
  const host = u => { try { return new URL(u).hostname.replace(/^.*\.ipfs\./, '').replace(/^www\./, ''); } catch { return '?'; } };
  return new Promise((resolve, reject) => {
    const ctl = []; let done = false, pending = list.length, timers = [], errs = [];
    const fin = (ok, v) => { if (done) return; done = true; timers.forEach(clearTimeout); ctl.forEach(c => { try { c.abort(); } catch { } }); ok ? resolve(v) : reject(v); };
    const bad = (u, why) => { errs.push(host(u) + ': ' + why); };
    list.forEach((u, i) => timers.push(setTimeout(async () => {
      if (done) return; const c = new AbortController(); ctl.push(c); const to = setTimeout(() => c.abort(), 14000);
      try {
        const b = await fetchB64(u, 6000000, c.signal);
        if (!b) bad(u, 'empty reply');
        else if (usable(b)) { gwNote(u); fin(true, b); }
        else {
          const h = htmlInfo(b);
          if (h && h.listing) { /* a folder page: open the first file in it */
            const t = unb64Txt(b), links = [...t.matchAll(/href="([^"?#]+)"/g)].map(m => m[1]).filter(x => !/^\.\.?\/?$|^\/ipfs\/?$|^https?:|^\/$/i.test(x) && !x.endsWith('/'));
            const pick = links.find(x => /\.(png|jpe?g|gif|webp|svg|avif|json)$/i.test(x)) || links[0];
            if (pick) { try { const b2 = await fetchB64(u.replace(/\/?$/, '/') + pick.replace(/^.*\//, ''), 6000000, c.signal); if (b2 && usable(b2)) { gwNote(u); fin(true, b2); } } catch { } }
            if (!done) bad(u, 'folder with no usable file');
          } else bad(u, h ? 'web page' + (h.title ? ' (' + h.title + ')' : '') : 'not an image or JSON');
        }
      } catch (e) { bad(u, c.signal.aborted ? 'timed out' : String(e.message || e).replace(/^The requested URL returned error: /, 'HTTP ').slice(0, 50)); }
      clearTimeout(to); if (!done && --pending <= 0) fin(false, new Error('No gateway had the file. ' + errs.slice(0, 3).join(' · ')));
    }, i * (netMode === 'curl' ? 2500 : 700))));
    if (!list.length) fin(false, new Error('unreachable'));
  });
}
async function loadNft(n) {
  const id = n.NFTokenID, c = nftCache[id] = nftCache[id] || { state: 'idle' };
  if (c.state === 'loading' || c.state === 'done') return c;
  c.state = 'loading';
  try {
    const uri = hexToStr(n.URI); c.uri = uri;
    if (!uri) throw new Error('This NFT has no URI');
    const hit = await kvGet('im:' + uri); if (hit && (hit.img || hit.meta || hit.kind)) { c.img = hit.img || c.img; c.meta = hit.meta || c.meta; c.kind = hit.kind || c.kind; if (hit.img || hit.kind) { c.state = 'done'; return c; } }
    if (!netMode) await detectNet();
    if (netMode === 'none') throw new Error('Image loading needs the installed Mac app');
    let first;
    if (/^data:/i.test(uri)) { const mm = uri.match(/^data:([^;,]*)(;base64)?,(.*)$/is); if (!mm) throw new Error('Bad data URI'); first = mm[2] ? mm[3] : btoa(unescape(decodeURIComponent(mm[3]))); }
    else { const cl = candidates(uri); if (!cl.length) throw new Error('Unsupported URI: ' + uri.slice(0, 60)); first = await firstOk(cl); }
    const mime = sniff(first);
    if (mime && mime !== 'video') { c.img = `data:${mime};base64,${first}`; c.state = 'done'; if (c.img.length < 900000) kvSet('im:' + uri, { img: c.img }); return c; }
    if (mime === 'video') { c.kind = 'video'; c.state = 'done'; return c; }
    let meta; try { meta = JSON.parse(unb64Txt(first)); } catch { throw new Error('Unknown file type at URI (' + uri.slice(0, 50) + ')'); }
    c.meta = meta;
    let imgUrl = meta.image || meta.image_url || meta.imageUrl || meta.animation_url || meta.image_data_url || meta.icon || meta.thumbnail || (meta.properties && (meta.properties.image || (meta.properties.files && meta.properties.files[0] && meta.properties.files[0].uri))) || '';
    if (imgUrl && typeof imgUrl === 'object') imgUrl = imgUrl.url || imgUrl.uri || imgUrl.src || '';
    if (imgUrl) {
      try {
        let b; if (/^data:/i.test(imgUrl)) { const q = imgUrl.match(/^data:[^;,]*(;base64)?,(.*)$/is); b = q && q[1] ? q[2] : btoa(unescape(decodeURIComponent(q ? q[2] : ''))); } else b = await firstOk(candidates(imgUrl)); const m2 = sniff(b);
        if (m2 && m2 !== 'video') c.img = `data:${m2};base64,${b}`; else if (m2 === 'video') c.kind = 'video';
      } catch (e) { c.err = 'Image not reachable'; }
    }
    c.state = 'done'; if (c.img || c.meta) kvSet('im:' + uri, { img: c.img && c.img.length < 900000 ? c.img : null, meta: c.meta || null, kind: c.kind || null });
  } catch (e) { c.state = 'fail'; c.err = e.message; }
  return c;
}
async function loadNftQueue(list, onEach, conc = netMode === 'curl' ? 3 : 5) {
  const q = list.slice();
  const worker = async () => { while (q.length) { const n = q.shift(); await loadNft(n); onEach(n); } };
  await Promise.all(Array.from({ length: conc }, worker));
}

/* find the new offer id inside a validated tx's metadata */
function offerIdFromMeta(t) {
  for (const n of (t.tx?.meta || t.meta || {}).AffectedNodes || []) {
    const c = n.CreatedNode; if (c && c.LedgerEntryType === 'NFTokenOffer') return c.LedgerIndex;
  }
  return null;
}
