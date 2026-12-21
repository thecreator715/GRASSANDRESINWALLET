// Rewrites app/index.html so every library and font loads from app/vendor (fully offline).
// The claude.ai artifact build keeps CDN links; this runs only on the standalone build.
const fs = require('fs'), p = require('path').join(__dirname, '..', 'app', 'index.html');
let h = fs.readFileSync(p, 'utf8');
h = h.replace(/<link rel="preconnect"[^>]*>\s*/g, '')
  .replace(/<link href="https:\/\/fonts\.googleapis\.com[^>]*>/g, '<link rel="stylesheet" href="vendor/fonts.css">')
  .replace('https://cdn.jsdelivr.net/npm/xrpl@4.0.0/build/xrpl-latest-min.js', 'vendor/xrpl-latest-min.js')
  .replace('https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js', 'vendor/qrcode.min.js')
  .replace('https://cdnjs.cloudflare.com/ajax/libs/jsQR/1.4.0/jsQR.min.js', 'vendor/jsQR.min.js');
fs.writeFileSync(p, h); console.log('localized');
