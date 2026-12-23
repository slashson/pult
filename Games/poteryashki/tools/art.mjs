// Арт и карточка для меню: node Games/poteryashki/tools/art.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { launch } from '../../../tools/lib/chrome.js';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '../../..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = http.createServer((q, s) => { const url = decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''), f = [path.join(root, url.startsWith('/sdk/') ? url : 'нет'), path.join(here, 'pages', url), path.join(here, '../public', url), path.join(here, url)].find(f => fs.existsSync(f) && fs.statSync(f).isFile()); s.writeHead(f ? 200 : 404, { 'content-type': TYPES[path.extname(f ?? '')] ?? 'application/octet-stream' }); s.end(f ? fs.readFileSync(f) : ''); }).listen(0);
const chrome = await launch();
try {
  for (const [file, w, h, more] of [['art.jpg', 1920, 1080, ''], ['thumb.jpg', 768, 432, '&small']]) {
    const p = await chrome.page(null, { width: w, height: h }); p.onlog = l => l.level === 'error' && console.log(l.text);
    await p.goto(`http://localhost:${server.address().port}/art.html?w=${w}&h=${h}${more}`); await p.until(() => window.done, 'арт', 20e3);
    fs.writeFileSync(path.join(here, '../public', file), Buffer.from((await p.eval(() => window.jpeg)).split(',')[1], 'base64'));
  }
} finally { await chrome.close(); server.close(); }
