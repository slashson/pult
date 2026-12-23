// Послушать песни и звуки: node Games/tararam/tools/sound-serve.mjs, затем открыть адрес, который он напишет
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), roots = [path.join(here, 'pages'), path.join(here, '../public')], TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const server = http.createServer((q, s) => {
  const url = decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''), name = url === '/' ? '/sound-play.html' : url, file = roots.map(r => path.join(r, name)).find(f => fs.existsSync(f) && fs.statSync(f).isFile());
  s.writeHead(file ? 200 : 404, { 'content-type': TYPES[path.extname(file ?? '')] ?? 'application/octet-stream', 'cache-control': 'no-store' }); s.end(file ? fs.readFileSync(file) : 'Нет такого файла');
});
let port = +(process.argv[2] ?? 7790); server.on('error', e => { if (e.code !== 'EADDRINUSE' || port > 7810) throw e; server.listen(++port, '127.0.0.1'); }); server.on('listening', () => console.log(`Откройте http://localhost:${port}\nОстановить: Ctrl+C`)); server.listen(port, '127.0.0.1');
