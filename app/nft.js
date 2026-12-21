'use strict';
/* NFT helpers: URI decoding, free IPFS gateway image/metadata fetch (installed app only), offer building */
const GATEWAYS = ['https://ipfs.io/ipfs/', 'https://dweb.link/ipfs/', 'https://w3s.link/ipfs/', 'https://nftstorage.link/ipfs/', 'https://gateway.pinata.cloud/ipfs/', 'https://cloudflare-ipfs.com/ipfs/', 'https://4everland.io/ipfs/', 'https://ipfs.filebase.io/ipfs/', 'https://trustless-gateway.link/ipfs/'];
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
function candidates(u) {
  u = (u || '').trim();
  if (!u) return [];
  if (u.startsWith('ipfs://')) { const p = u.slice(7).replace(/^ipfs\//, ''); return GATEWAYS.map(g => g + p); }
  if (u.startsWith('ar://')) return ['https://arweave.net/' + u.slice(5)];
  if (/^https?:\/\//.test(u)) { if (!isPublicUrl(u)) return []; const m = u.match(/^https?:\/\/[^/]+\/ipfs\/(.+)$/); return m ? [u, ...GATEWAYS.filter(g => !u.startsWith(g)).map(g => g + m[1])] : [u]; }
  if (/^(Qm[1-9A-HJ-NP-Za-km-z]{44}|baf[a-z0-9]{50,})/.test(u)) return GATEWAYS.map(g => g + u);
  return [];
}

/* run a program with args (no shell parsing of the URL), collect stdout */
function runCapture(cmd, args, timeoutMs = 35000) {
  return new Promise((resolve, reject) => {
    if (!desk?.childProcess) return reject(new Error('desktop access off'));
    const p = desk.childProcess.spawn(cmd, args);
    let out = '', err = '';
    const t = setTimeout(() => { try { p.kill('SIGKILL'); } catch { } reject(new Error('timeout')); }, timeoutMs);
    p.stdout.on('data', c => out += c);
    p.stderr.on('data', c => err += c);
    p.on('error', e => { clearTimeout(t); reject(e); });
    p.on('close', code => { clearTimeout(t); code === 0 ? resolve(out) : reject(new Error(err.trim() || 'exit ' + code)); });
  });
}
async function fetchB64(url, max = 6000000) {
  if (netMode === 'curl') {
    const o = await runCapture('sh', ['-c', `curl -sS -L -m 15 --max-filesize ${max} --max-redirs 4 --proto '=http,https' "$1" | base64`, 'sh', url]);
    return o.replace(/\s+/g, '');
  }
  const res = await fetch(url); if (!res.ok) throw new Error('HTTP ' + res.status);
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
  return null;
}
const unb64Txt = b => { try { return td.decode(unb64(b)).replace(/^\uFEFF/, '').trim(); } catch { return ''; } };
function usable(b) {
  const m = sniff(b); if (m) return true;
  const t = unb64Txt(b.slice(0, 4000)); return t.startsWith('{') || t.startsWith('[');
}
async function firstOk(list) {
  let last;
  for (const u of list) { try { const b = await fetchB64(u); if (b && usable(b)) return b; last = new Error('Gateway returned a web page, not a file'); } catch (e) { last = e; } }
  throw last || new Error('unreachable');
}
async function loadNft(n) {
  const id = n.NFTokenID, c = nftCache[id] = nftCache[id] || { state: 'idle' };
  if (c.state === 'loading' || c.state === 'done') return c;
  c.state = 'loading';
  try {
    const uri = hexToStr(n.URI); c.uri = uri;
    if (!uri) throw new Error('This NFT has no URI');
    if (!netMode) await detectNet();
    if (netMode === 'none') throw new Error('Image loading needs the installed Mac app');
    let first;
    if (/^data:/i.test(uri)) { const mm = uri.match(/^data:([^;,]*)(;base64)?,(.*)$/is); if (!mm) throw new Error('Bad data URI'); first = mm[2] ? mm[3] : btoa(unescape(decodeURIComponent(mm[3]))); }
    else { const cl = candidates(uri); if (!cl.length) throw new Error('Unsupported URI: ' + uri.slice(0, 60)); first = await firstOk(cl); }
    const mime = sniff(first);
    if (mime && mime !== 'video') { c.img = `data:${mime};base64,${first}`; c.state = 'done'; return c; }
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
    c.state = 'done';
  } catch (e) { c.state = 'fail'; c.err = e.message; }
  return c;
}
async function loadNftQueue(list, onEach, conc = 3) {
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
