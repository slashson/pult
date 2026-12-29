// Рисует обложку для меню: public/art.jpg и public/thumb.jpg. Картинку собирает cover.html
// node Games/vdvoem/tools/cover.mjs        обложка
// node Games/vdvoem/tools/cover.mjs dedy   снимок самих дедов в .data/vdvoem/dedy.jpg
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { launch } from '../../../tools/lib/chrome.js';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = http.createServer((q, s) => { const name = path.normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)), base = name.startsWith('/sdk/') ? path.join(root, '../..') : root, f = path.join(base, name); if (!f.startsWith(base) || !fs.existsSync(f)) return s.writeHead(404).end(); s.writeHead(200, { 'Content-Type': types[path.extname(f)] ?? 'text/plain' }); fs.createReadStream(f).pipe(s); }).listen(0, '127.0.0.1');
await new Promise(r => server.once('listening', r)); const chrome = await launch();
let failed = false; try { const only = process.argv.includes('dedy'); for (const [name, w, more] of only ? [['dedy', 1920, '']] : [['thumb', 768, '&thumb'], ['art', 1920, '']]) {
  const page = await chrome.page('', { width: 640, height: 360 }); page.onlog = l => { if (l.level === 'error' && !/favicon/.test(l.text)) { console.log(l.text); failed = true; } }; await page.goto(`http://127.0.0.1:${server.address().port}/tools/${only ? 'dedy' : 'cover'}.html?w=${w * 2}${more}`);
  let url; for (let i = 0; !failed && i < 250 && !(url = await page.eval(() => window.cover ?? null).catch(() => null)); i++) await new Promise(r => setTimeout(r, 200));
  if (!url) throw new Error(`${name}: картинка не нарисовалась`); const file = only ? path.join(root, '../../.data/vdvoem/dedy.jpg') : path.join(root, `public/${name}.jpg`); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64')); console.log(name, 'готово', only ? await page.eval(() => String(window.size)) : '');
} } finally { await chrome.close(); server.close(); }
