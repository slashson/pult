// Снимок пробной страницы из tools/pages: node Games/poteryashki/tools/shot.mjs world.html имя.png [ширина высота]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { launch } from '../../../tools/lib/chrome.js';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '../../..');
const [page, name = 'shot.png', w = 1920, h = 1080] = process.argv.slice(2);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = http.createServer((q, s) => {
  const url = decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''), list = url.startsWith('/sdk/') ? [path.join(root, url)] : [path.join(here, 'pages', url), path.join(here, '../public', url), path.join(here, url)];
  const file = list.find(f => fs.existsSync(f) && fs.statSync(f).isFile());
  s.writeHead(file ? 200 : 404, { 'content-type': TYPES[path.extname(file ?? '')] ?? 'application/octet-stream' }); s.end(file ? fs.readFileSync(file) : '');
}).listen(0);
const chrome = await launch();
try {
  const p = await chrome.page(null, { width: +w, height: +h });
  p.onlog = l => console.log(`[${l.level}] ${l.text}`);
  await p.goto(`http://localhost:${server.address().port}/${page}`);
  await p.until(() => window.done === true, 'window.done', 60e3).catch(e => console.log(e.message));
  const report = await p.eval(() => window.report ?? null); if (report) console.log(typeof report === 'string' ? report : JSON.stringify(report, null, 1));
  console.log(await p.shot(path.join(root, '.data/poteryashki', name)));
} finally { await chrome.close(); server.close(); }
