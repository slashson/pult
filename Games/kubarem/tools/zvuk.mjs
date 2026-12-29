// Звук без ушей: сводит каждое имя и целую свалку в невидимом Chrome и меряет. Прыжок должен быть слышен поверх всего.
// node Games/kubarem/tools/zvuk.mjs [папка: положить туда wav, чтобы послушать]
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path';
import { launch } from '../../../tools/lib/chrome.js';

const pub = path.join(import.meta.dirname, '../public'), out = process.argv[2]; let bad = 0; const say = (ok, text) => { if (!ok) bad++; console.log(`${ok ? 'Верно ' : 'НЕ ТАК'}  ${text}`); }, num = (v, n = 2) => v.toFixed(n).replace('.', ',');
const server = http.createServer((q, a) => { const file = path.join(pub, path.basename(q.url)); if (q.url === '/') return a.setHeader('content-type', 'text/html').end('<!doctype html><meta charset="utf-8">'); if (!fs.existsSync(file)) return a.writeHead(404).end(); a.setHeader('content-type', 'text/javascript').end(fs.readFileSync(file)); });
await new Promise(r => server.listen(0, '127.0.0.1', r)); const chrome = await launch();

// Всё ниже живёт на странице. scene: [[секунда, что сделать со звуком]], heroes(t): кто бежит
async function lab() {
  const { Sound } = await import('./sound.js'), RATE = 48000, wavs = {};
  // Музыка идёт с первого кадра, ворота делают её громче
  async function render(secs, scene = [], { music = false, heroes = null, keep = '' } = {}) {
    const c = new OfflineAudioContext(2, RATE * secs, RATE), s = new Sound({ context: c, sounds: c.destination, music: c.destination }, { music }); if (music) await s.cooked;
    const jobs = scene.map(([t, act]) => [t, act]); if (music) jobs.push([.01, () => { s.frame(1 / 60, []); s.play('gate', { man: false }); }]); if (heroes) for (let t = .02; t < secs - .05; t += 1 / 30) jobs.push([t, () => s.frame(1 / 30, heroes(t))]); const at = new Map();
    for (const [t, act] of jobs) { const q = Math.max(1, Math.round(t * RATE / 128)) * 128 / RATE; at.set(q, [...at.get(q) ?? [], act]); }
    for (const [q, acts] of at) c.suspend(q).then(() => { for (const act of acts) act(s); c.resume(); });
    const b = await c.startRendering(), l = b.getChannelData(0), r = b.getChannelData(1); if (keep) wavs[keep] = wav(l, r); return { l, r, mono: Float32Array.from(l, (v, i) => (v + r[i]) / 2), leak: s.voices, from: s.from };
  }
  function wav(l, r) { const n = l.length, v = new DataView(new ArrayBuffer(44 + n * 4)), text = (at, t) => [...t].forEach((q, i) => v.setUint8(at + i, q.charCodeAt(0))); text(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); text(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, RATE, true); v.setUint32(28, RATE * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); text(36, 'data'); v.setUint32(40, n * 4, true); for (let i = 0; i < n; i++) { v.setInt16(44 + i * 4, Math.max(-1, Math.min(1, l[i])) * 32767, true); v.setInt16(46 + i * 4, Math.max(-1, Math.min(1, r[i])) * 32767, true); } let s = ''; const u = new Uint8Array(v.buffer); for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); }
  // Громкость в полосе вокруг f шириной в треть октавы, кусок от a до b секунд
  function band(d, f, a, b) { const w = 2 * Math.PI * f / RATE, al = Math.sin(w) / 2 / 4.3, k = 1 + al, b0 = al / k, a1 = -2 * Math.cos(w) / k, a2 = (1 - al) / k; let x1 = 0, x2 = 0, y1 = 0, y2 = 0, sum = 0, n = 0; for (let i = Math.max(0, Math.floor((a - .05) * RATE)); i < Math.min(d.length, b * RATE); i++) { const y = b0 * d[i] - b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = d[i]; y2 = y1; y1 = y; if (i >= a * RATE) { sum += y * y; n++; } } return Math.sqrt(sum / n); }
  const THIRDS = Array.from({ length: 19 }, (_, i) => 125 * 2 ** (i / 3)), peak = d => d.reduce((m, v) => Math.max(m, Math.abs(v)), 0), rms = (d, a, b) => { let s = 0; const from = Math.floor(a * RATE), to = Math.floor(b * RATE); for (let i = from; i < to; i++) s += d[i] * d[i]; return Math.sqrt(s / (to - from)); };
  function measure({ l, r, mono, leak }, from) {
    const p = Math.max(peak(l), peak(r)); let start = -1, stop = 0; for (let i = 0; i < l.length; i++) { const v = Math.max(Math.abs(l[i]), Math.abs(r[i])); if (start < 0 && v > p * .3) start = i; if (v > p * .03) stop = i; }
    const all = THIRDS.map(f => band(mono, f, from, Math.min(mono.length / RATE, stop / RATE + .05)) ** 2), low = all.filter((_, i) => THIRDS[i] < 190).reduce((a, b) => a + b, 0), sum = all.reduce((a, b) => a + b, 0); return { peak: p, start: (start / RATE - from) * 1000, long: stop / RATE - from, tv: 1 - low / sum, loud: 20 * Math.log10(rms(mono, from, Math.max(from + .05, stop / RATE))), leak };
  }
  return { render, measure, band, THIRDS, peak, rms, wavs, Sound };
}

try {
  const page = await chrome.page(`http://127.0.0.1:${server.address().port}/`), errors = []; page.onlog = l => { if (['error', 'warning'].includes(l.level) && !/favicon/.test(l.text)) errors.push(l.text.slice(0, 200)); };
  await page.eval(`(async () => { window.lab = await (${lab})(); })()`);

  /* ---------- каждое имя ---------- */
  const NAMES = 'jump lift land knock bump fall back card wall spring climb tick gate go pass finish win grab pour sleep'.split(' ');
  const each = await page.eval(async names => { const all = {}; for (const n of names) all[n] = lab.measure(await lab.render(3, [[.1, s => s.play(n)]], { keep: n }), .1); return all; }, NAMES);
  console.log('Имя      пик    начало, мс  длина, с  громкость, дБ  слышно телевизору (выше 190 Гц)');
  for (const [n, q] of Object.entries(each)) console.log(`${n.padEnd(8)} ${num(q.peak)}   ${String(Math.round(q.start)).padStart(6)}      ${num(q.long)}      ${num(q.loud, 1).padStart(6)}        ${Math.round(q.tv * 100)}%`);
  const quiet = NAMES.filter(n => !(each[n].peak > .02)), hoarse = NAMES.filter(n => each[n].peak > .95), dull = NAMES.filter(n => each[n].tv < .5), late = ['jump', 'lift', 'land', 'knock', 'bump', 'card', 'wall', 'spring', 'climb', 'tick'].filter(n => each[n].start > 12);
  say(!quiet.length, `звучат все ${NAMES.length} имён из договора${quiet.length ? `, кроме ${quiet.join(', ')}` : ''}`); say(!hoarse.length, `ни один не хрипит${hoarse.length ? `, кроме ${hoarse.join(', ')}` : ''}`);
  say(!dull.length, `маленькие колонки телевизора сыграют все${dull.length ? `, кроме ${dull.join(', ')}` : ''}`); say(!late.length, `ответ на касание и удар сразу, не позже 12 мс${late.length ? `, кроме ${late.join(', ')}` : ''}`);
  say(each.jump.long < .28 && each.jump.start < 6, `прыжок короткий: ${num(each.jump.long)} с, начинается через ${num(each.jump.start, 1)} мс`); say(NAMES.every(n => ['jump', 'win', 'go', 'gate', 'finish'].includes(n) || each[n].loud < each.jump.loud + 1), 'громче прыжка только ворота, старт и победа');
  say(NAMES.every(n => each[n].leak === 0), 'доигравшие голоса убраны');

  /* ---------- высота прыжка у каждого ---------- */
  const tones = await page.eval(async () => { const out = []; for (let who = 0; who < 4; who++) { const { mono } = await lab.render(.5, [[.1, s => s.play('jump', { who })]]); let best = 0, top = 0; for (let f = 350; f < 1100; f *= 1.01) { const v = lab.band(mono, f, .2, .27); if (v > top) { top = v; best = f; } } out.push(best); } return out; });
  const steps = [...tones].sort((a, b) => a - b).map((f, i, all) => i ? 12 * Math.log2(f / all[i - 1]) : 9); say(steps.every(s => s > 1.5), `у каждого человека своя высота прыжка: ${tones.map(f => Math.round(f)).join(', ')} Гц`);

  /* ---------- свалка: восемь бегут, боты прыгают и падают, рядом бьют карты, играет музыка, и тут прыгает человек ---------- */
  const mess = await page.eval(async () => {
    const run = Array.from({ length: 8 }, (_, i) => ({ man: i < 4, seat: i, x: i - 4, on: {}, held: false, out: 0, roll: 0, vx: 0, vz: 7 })), heroes = () => run, bot = (name, pan) => s => s.play(name, { man: false, pan }), man = (name, k = 1, who = 1) => s => s.play(name, { k, who }), noise = [];
    for (let t = .3; t < 2.6; t += .16) noise.push([t, bot('jump', Math.sin(t * 9))], [t + .05, bot('land', Math.sin(t * 5))]); for (const t of [.7, .98, 1.02, 1.45, 1.52, 2.02]) noise.push([t, man('knock')], [t + .04, bot('card', .3)], [t + .02, bot('bump', -.3)], [t + .1, man('bump')]); for (const t of [.96, 1.5, 2.05]) noise.push([t, man('land', 1, 2)], [t, bot('spring')], [t, bot('fall')]);
    const J = [1, 1.5, 2.04], jumps = J.map((t, i) => [t, s => s.play('jump', { who: [0, 1, 3][i] })]), out = [];
    const both = await lab.render(3, [...noise, ...jumps], { music: true, heroes, keep: 'svalka' }), only = await lab.render(3, jumps), rest = await lab.render(3, noise, { music: true, heroes });
    for (const t of J) { const snr = lab.THIRDS.map(f => 20 * Math.log10(lab.band(only.mono, f, t, t + .12) / (lab.band(rest.mono, f, t, t + .12) + 1e-9))); out.push({ best: Math.max(...snr), wide: snr.filter(v => v > 6).length }); }
    const music = await lab.render(6, [], { music: true, keep: 'muzyka' }), song = lab.rms(music.mono, 2, 5.9), crowd = await lab.render(3, [], { heroes });
    return { out, peak: Math.max(lab.peak(both.l), lab.peak(both.r)), song: 20 * Math.log10(song), songPeak: lab.peak(music.mono), jump: 20 * Math.log10(lab.rms(only.mono, 1, 1.12)), rest: 20 * Math.log10(lab.rms(rest.mono, 1, 1.12)), steps: 20 * Math.log10(lab.rms(crowd.mono, .5, 2.5)), leak: both.leak };
  });
  say(mess.out.every(q => q.best > 9 && q.wide >= 2), `прыжок человека слышен в свалке: громче всего остального на ${mess.out.map(q => `${num(q.best, 0)} дБ в своей полосе (полос с запасом ${q.wide})`).join(', ')}`);
  say(mess.peak < .97, `вся свалка вместе не хрипит: пик ${num(mess.peak)}`); say(mess.song < mess.jump - 8 && mess.song > -45, `музыка тише прыжка: ${num(mess.song, 1)} против ${num(mess.jump, 1)} дБ`); say(mess.steps < mess.jump - 10, `шаги восьмерых ещё тише: ${num(mess.steps, 1)} дБ`);

  /* ---------- круг музыки сходится без щелчка ---------- */
  const loop = await page.eval(async () => { const { mono, from } = await lab.render(20, [], { music: true }), at = Math.round((from + 60 / 122 * 32) * 48000); let seam = 0, usual = 0; for (let i = at - 400; i < at + 400; i++) seam = Math.max(seam, Math.abs(mono[i] - mono[i - 1])); for (let k = 1; k < 8; k++) for (let i = Math.round((from + k * 60 / 122 * 4) * 48000) - 400, n = 0; n < 800; n++, i++) usual = Math.max(usual, Math.abs(mono[i] - mono[i - 1])); return { seam, usual, last: lab.rms(mono, 17, 19) }; });
  say(loop.seam <= loop.usual * 1.3 && loop.last > .003, `музыка идёт по кругу без щелчка: скачок на стыке ${num(loop.seam, 3)}, обычный ${num(loop.usual, 3)}`);
  if (out) { fs.mkdirSync(out, { recursive: true }); for (const [n, b] of Object.entries(await page.eval(() => lab.wavs))) fs.writeFileSync(path.join(out, `${n}.wav`), Buffer.from(b, 'base64')); console.log(`Послушать: ${path.resolve(out)}`); }
  say(!errors.length, `ошибок на странице нет${errors.map(e => `. ${e}`).join('')}`);
} catch (e) { bad++; console.log('споткнулась:', e.stack); } finally { await chrome.close().catch(() => {}); server.close(); }
console.log(bad ? `\nНЕ ТАК: ${bad}` : '\nВсё верно'); process.exitCode = bad ? 1 : 0;
