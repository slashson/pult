// Вся дорога от первого уровня до итогов по записанным прохождениям, одной партией. С другого уровня: node tools/whole.mjs 7
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { launch } from '../../../tools/lib/chrome.js';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '../../..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = http.createServer((q, s) => { const url = decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''), f = [path.join(root, url.startsWith('/sdk/') ? url : 'нет'), path.join(here, 'pages', url), path.join(here, '../public', url), path.join(here, url)].find(f => fs.existsSync(f) && fs.statSync(f).isFile()); s.writeHead(f ? 200 : 404, { 'content-type': TYPES[path.extname(f ?? '')] ?? 'application/octet-stream' }); s.end(f ? fs.readFileSync(f) : ''); }).listen(0);
const chrome = await launch();
try {
  const p = await chrome.page(null, { width: 1920, height: 1080 }); p.onlog = l => l.level === 'error' && !/favicon/.test(l.text) && console.log(`[${l.level}] ${l.text}`);
  await p.goto(`http://localhost:${server.address().port}/play.html?level=${process.argv[2] ?? 1}`); await p.until(() => window.done === true, 'готовность', 20e3); await p.eval(() => window.begin());
  for (let i = 0; i < 130; i++) { const r = await p.eval(() => window.go(6)); if (i % 9 === 3) await p.shot(path.join(root, '.data/poteryashki', `whole-${i}.png`)); if (r.result) { console.log(JSON.stringify(r)); break; } if (i === 129) console.log('до итогов не дошли', JSON.stringify(r)); }
  console.log(await p.eval(() => window.log.join('\n')));
} finally { await chrome.close().catch(e => { if (e.code !== 'EPERM') throw e; }); server.close(); }
