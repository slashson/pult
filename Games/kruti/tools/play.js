// Проходит игру целиком, как два человека: крутит пальцем по полю руля и держит кнопки на двух телефонах.
// node Games/kruti/tools/play.js [сколько лабиринтов] [--tilt]. С --tilt крутит не пальцем, а подставным датчиком наклона. Снимки в .data/check/kruti-play/
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createPult, ROOT } from '../../../server/app.js';
import { launch } from '../../../tools/lib/chrome.js';

const tilt = process.argv.includes('--tilt'), count = Number(process.argv[2] ?? 8), shots = path.join(ROOT, `.data/check/kruti-play${tilt ? '-tilt' : ''}`), wait = ms => new Promise(r => setTimeout(r, ms));
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'pult-check-data-')), errors = [];
const pult = await createPult({ port: 0, dataDir: data, dev: true, log: l => errors.push(l) }), chrome = await launch();
const base = `http://localhost:${pult.port}`, phones = [];
try {
  for (const [i, name] of ['Лера', 'Максим'].entries()) phones.push(await chrome.page(`${base}/p?dev=${i + 1}&name=${encodeURIComponent(name)}`, { width: 390, height: 664, scale: 1, mobile: true, ...(tilt && { tilt: [0, 90, 0] }) }));
  const tv = await chrome.page(`${base}/tv?force&play=kruti&phones=2&quick`, { width: 1920, height: 1080 }), read = () => tv.game(() => { const s = window.kruti; return { phase: s.phase, level: s.level, angle: s.angle, gems: s.ball.gems, v: Math.hypot(s.ball.vx, s.ball.vy), way: s.map.way, left: s.left, solved: s.solved }; });
  await tv.until(() => window.tv?.match?.phase === 'playing' || (window.tv?.match?.phase === 'rules' && (window.tv.shell.command('ok'), false)), 'начало', 40000);
  for (const p of phones) await p.eval(() => { // палец по рулю и пальцы на кнопках
    const fire = (el, type, x, y, id) => el.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, bubbles: true, cancelable: true, pointerType: 'touch' })); let on = null; const held = new Map();
    window.steer = v => { const el = document.querySelector('.area'); if (!el) return; const r = el.getBoundingClientRect(), mid = [r.x + r.width / 2, r.y + r.height / 2]; if (on !== el) { fire(el, 'pointerdown', ...mid, 5); on = el; } fire(el, 'pointermove', mid[0] + v * .35 * r.width, mid[1], 5); };
    window.keys = mask => { for (const i of [0, 1, 2]) { const want = !!(mask >> i & 1); if (want === held.has(i)) continue; const el = document.querySelector(`.grid [data-id="d${i}"]`); if (want) { if (!el) continue; const r = el.getBoundingClientRect(), at = [r.x + r.width / 2, r.y + r.height / 2]; fire(el, 'pointerdown', ...at, 20 + i); held.set(i, [el, at]); } else { const [e, at] = held.get(i); fire(e, 'pointerup', ...at, 20 + i); held.delete(i); } } };
  });
  const steer = (p, v) => tilt ? p.lean([0, 90 - Math.abs(v) * 35, v < 0 ? -89 : 89]) : p.eval(v => window.steer(v), v); // телефон стоит, и его крутят в плоскости экрана
  for (let level = 0; level < count; level++) {
    let s; do { await wait(100); s = await read(); } while (s.level !== level || s.phase !== 'play');
    const [turner, keeper] = level % 2 ? [phones[1], phones[0]] : phones, from = Date.now(); let tries = 0, solved = false;
    while (!solved && tries < 6) {
      let goal = tries ? Math.round(s.angle / (Math.PI / 2)) : 0; tries++;
      for (const [quarters, mask] of s.way) {
        goal += quarters; await keeper.eval(m => window.keys(m), mask); let still = 0, shot = false;
        for (let i = 0; i < 160 && still < 4; i++) {
          s = await read(); if (s.phase !== 'play') { solved = true; break; }
          const d = goal * Math.PI / 2 - s.angle, x = Math.abs(d) < .12 ? 0 : Math.sign(d) * Math.min(.8, .15 + Math.abs(d) * .55); await steer(turner, x);
          if (!shot && mask && Math.abs(d) < .7) { shot = true; await tv.shot(path.join(shots, `${level + 1}.png`)); if (level > 4) { await turner.shot(path.join(shots, `${level + 1}-крутит.png`)); await keeper.shot(path.join(shots, `${level + 1}-держит.png`)); } }
          still = !x && s.v < .2 ? still + 1 : 0; await wait(25);
        }
        if (solved) break;
      }
      if (!solved) { await steer(turner, 0); await keeper.eval(() => window.keys(0)); await turner.tap('.grid [data-id="reset"]'); await wait(1500); s = await read(); s.angle = 0; }
    }
    await steer(turner, 0); await keeper.eval(() => window.keys(0));
    console.log(`лабиринт ${level + 1}: ${solved ? 'пройден' : 'НЕ пройден'}, попыток ${tries}, ${Math.round((Date.now() - from) / 1000)} с`); if (!solved) break;
    if (level === 0) await tv.shot(path.join(shots, 'пройден.png'));
  }
  if (count === 8) { await tv.until(() => window.tv?.match?.phase === 'results', 'итоги', 8000); await wait(900); await tv.shot(path.join(shots, 'итоги.png')); console.log('дошли до итогов'); }
} finally { if (errors.length) console.log('Ошибки:', errors.slice(0, 5)); await chrome.close().catch(e => console.log(e.message)); await pult.close(); fs.rmSync(data, { recursive: true, force: true }); }
process.exit(0);
