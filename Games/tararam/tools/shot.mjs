// Снимок пробной страницы: node Games/tararam/tools/shot.mjs страница.html имя.png [ширина высота]
// Страница ставит window.done = true. Есть window.shots = ['a', 'b'] и window.show(имя): снимков будет несколько.
// Есть window.files = { 'путь от tools/..': dataURL | текст }: сложит файлы на диск (так мастерская сохраняет атласы).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { launch } from '../../../tools/lib/chrome.js';
const here = path.dirname(fileURLToPath(import.meta.url)), game = path.join(here, '..'), root = path.join(here, '../../..');
const [page, name = 'shot.png', w = 1920, h = 1080] = process.argv.slice(2);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = http.createServer((q, s) => {
  const url = decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, '');
  if (q.method === 'PUT') { // мастерская складывает файлы только внутрь игры
    const file = path.join(game, url), parts = []; q.on('data', d => parts.push(d)); q.on('end', () => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, Buffer.concat(parts)); s.end('ok'); }); return;
  }
  const list = url.startsWith('/sdk/') ? [path.join(root, url)] : [path.join(here, 'pages', url), path.join(game, 'public', url), path.join(game, url)];
  const file = list.find(f => fs.existsSync(f) && fs.statSync(f).isFile());
  s.writeHead(file ? 200 : 404, { 'content-type': TYPES[path.extname(file ?? '')] ?? 'application/octet-stream', 'cache-control': 'no-store' }); s.end(file ? fs.readFileSync(file) : '');
}).listen(0);
// Мастерская работает на OpenGL: Direct3D собирает её шейдеры в десять раз дольше. Сама игра проверяется на Direct3D, как у людей
const chrome = await launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.ANGLE ?? (page.startsWith('studio/') ? 'gl' : 'd3d11')}`] });
let bad = false;
try {
  const p = await chrome.page(null, { width: +w, height: +h });
  p.onlog = l => { if (/favicon|GPU stall/.test(l.text)) return; if (l.level === 'error') bad = true; console.log(`[${l.level}] ${l.text}`); };
  await p.goto(`http://localhost:${server.address().port}/${page}`);
  await p.until(() => window.done === true, 'window.done', 600e3).catch(e => { bad = true; console.log(e.message); });
  const say = async () => { const report = await p.eval(() => { const r = window.report ?? null; window.report = null; return r; }); if (report) console.log(typeof report === 'string' ? report : JSON.stringify(report, null, 1)); };
  await say();
  const out = path.join(root, '.data/tararam', name), shots = await p.eval(() => window.shots ?? null);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  if (!shots) console.log(await p.shot(out));
  else for (const s of shots) { await p.eval(`window.show(${JSON.stringify(s)})`); await say(); console.log(await p.shot(out.replace(/(\.\w+)?$/, m => `-${s}${m || '.png'}`))); }
} finally { await chrome.close().catch(e => console.log(`уборка: ${e.message}`)); server.close(); }
process.exit(bad ? 1 : 0);
