// Чёрный ящик: как шли кадры. Лежит в памяти игры на этом же компьютере (ключ plavno, файл .data/games/vdvoem.json):
// по нему видно, плавно ли было на самом деле, и в каком месте карты нет. Раз в полминуты, в самой игре ничего не считает.
// worst, самые длинные заминки: [мс, где стоял первый дед: x, y, z, на какой секунде игры, сколько мс из неё считали мы сами: ход, рисунок, звук, и что за этот кадр прибавилось у видеокарты: шейдеров, картинок, фигур].
// Свои мс малы и ничего не прибавилось: задержал не наш код, а видеокарта, браузер или сам компьютер. cells: где на карте чаще всего выходит дольше 12 мс, клетками по CELL: [x, z, сколько кадров там провели, сколько из них дольше 12 мс, дольше 25 мс]
// zapas: сколько посчитанного заранее игра взяла готовым при открытии (hits), сколько пришлось считать (made), см. zapas.js. open и steps, сколько она открывалась, пишет main.js
const EVERY = 30000, CELL = 16;
// made(list): сколько у видеокарты сейчас шейдеров, картинок, фигур
export function makePace(note, made = () => {}) {
  let last = 0, n = 0, sum = 0, late = 0, left = EVERY, all = 0; const bins = new Uint32Array(101), worst = [], busy = {}, rooms = {}, cells = new Map(), had = [0, 0, 0], has = [0, 0, 0], took = [0, 0, 0]; // rooms: то же по местам, вдвоём с двойкой на конце (yard2): сколько кадров, середина, медленные 5 %, опоздавших. busy: кадры тяжёлых мест отдельно: сколько было, сколько дольше 12 мс, самый долгий
  const part = (k, b = bins, all = n) => { let need = all * k, i = 0; while (i < 100 && (need -= b[i]) > 0) i++; return i; };
  // o: первый дед. took зовут в конце кадра: сколько мс ушло на ход, рисунок и звук
  const step = (o, what, room) => {
    const t = performance.now(), ms = t - last; last = t; for (let i = 0; i < 3; i++) had[i] = has[i]; made(has); if (!(ms < 1000)) return; // пауза или окно не на виду
    all += ms; sum += ms; if (sum < 2000) return; // первые секунды: модели и тени ещё готовятся
    n++; late += ms > 25; bins[Math.min(100, Math.round(ms))]++; if (room) { const r = rooms[room] ??= { n: 0, late: 0, bins: new Uint32Array(101) }; r.n++; r.late += ms > 25; r.bins[Math.min(100, Math.round(ms))]++; } if (what) { const b = busy[what] ??= [0, 0, 0]; b[0]++; b[1] += ms > 12; b[2] = Math.max(b[2], Math.round(ms)); }
    const cx = Math.round(o.x / CELL), cz = Math.round(o.z / CELL), key = cx * 1000 + cz; let q = cells.get(key); if (!q) cells.set(key, q = [cx * CELL, cz * CELL, 0, 0, 0]); q[2]++; q[3] += ms > 12; q[4] += ms > 25;
    if (ms > 40 && (worst.length < 6 || ms > worst.at(-1)[0])) { worst.push([ms, o.x, o.y, o.z, all / 1000, ...took, ...has.map((v, i) => v - had[i])].map(Math.round)); worst.sort((a, b) => b[0] - a[0]); worst.length = Math.min(6, worst.length); }
    if ((left -= ms) < 0) { left = EVERY; note({ frames: n, mid: part(.5), slow: part(.95), rare: part(.99), late, rooms: Object.fromEntries(Object.entries(rooms).map(([k, r]) => [k, [r.n, part(.5, r.bins, r.n), part(.95, r.bins, r.n), r.late]])), busy: structuredClone(busy), worst: structuredClone(worst), cells: [...cells.values()].filter(q => q[3] > 5).sort((a, b) => b[3] - a[3]).slice(0, 8).map(q => [...q]) }); }
  };
  step.took = (a, b, c) => { took[0] = a; took[1] = b; took[2] = c; }; return step;
}

// Как люди целятся, последние 60 раз: [что, через сколько мс повели палец, сколько мс держали, сколько повернули (сотые радиана), сколько мс палец стоял перед тем, как его подняли, чем кончилось].
// Повели сразу, повернули много и подняли не останавливаясь: скорее всего, хотели повернуть камеру, а не бросить. По этим числам и подбирать REST и QUICK в gestures.js
export function makeShots() {
  const list = [], open = new Map(), ms = v => Math.round(v * 1000);
  const step = (id, what, r, now, end) => {
    let a = open.get(id); if (what && !a && r) open.set(id, a = { what, from: now, moved: now, first: 0, way: 0, last: now, r }); if (!a) return;
    if (what) { const d = r ? Math.hypot(r[0] - a.r[0], r[1] - a.r[1]) : 0; if (d > .02) { a.way += d; a.r = r; a.moved = now; a.first ||= now; } a.last = now; return; }
    open.delete(id); list.push([a.what, a.first ? ms(a.first - a.from) : 0, ms(a.last - a.from), Math.round(a.way * 100), ms(a.last - a.moved), end]); if (list.length > 60) list.shift();
  };
  return { list, step };
}
