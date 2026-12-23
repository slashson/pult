// Снимки прохождения: node Games/poteryashki/tools/film.mjs уровень "3,8,15" [ширина высота] [&параметры]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { launch } from '../../../tools/lib/chrome.js';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '../../..'), [level = '1', at = '3', w = 1920, h = 1080, more = ''] = process.argv.slice(2);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = http.createServer((q, s) => { const url = decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''), f = [path.join(root, url.startsWith('/sdk/') ? url : 'нет'), path.join(here, 'pages', url), path.join(here, '../public', url), path.join(here, url)].find(f => fs.existsSync(f) && fs.statSync(f).isFile()); s.writeHead(f ? 200 : 404, { 'content-type': TYPES[path.extname(f ?? '')] ?? 'application/octet-stream' }); s.end(f ? fs.readFileSync(f) : ''); }).listen(0);
const chrome = await launch();
try {
  const p = await chrome.page(null, { width: +w, height: +h }); p.onlog = l => l.level === 'error' && !/favicon/.test(l.text) && console.log(`[${l.level}] ${l.text}`);
  await p.goto(`http://localhost:${server.address().port}/play.html?level=${level}${more}`); await p.until(() => window.done === true, 'готовность', 20e3); await p.eval(() => window.begin());
  if (at === 'live') { if (more.includes('twice')) { await p.eval(() => window.live(15)); await p.reload(); await p.until(() => window.done === true, 'готовность', 20e3); await new Promise(r => setTimeout(r, 1500)); await p.eval(() => window.begin()); } console.log(level, JSON.stringify(await p.eval(s => window.live(s), more.includes('twice') ? 15 : 40), null, 1)); }
  else { let was = 0; for (const t of at.split(',').map(Number)) { const r = await p.eval(s => window.go(s), t - was); was = t; const f = await p.shot(path.join(root, '.data/poteryashki', `film-${level}-${t}.png`)); console.log(JSON.stringify(r), path.basename(f)); } }
} finally { await chrome.close().catch(() => {}); server.close(); }
