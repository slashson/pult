// Запас: что игра при загрузке считает долго, она считает один раз. Готовое лежит в браузере (IndexedDB), и со второго открытия игра берёт его оттуда.
//   pick(ключ, считать)       ключ: отпечаток всего, из чего считаем, print(массивы, числа, текст функции)
//   take(имя, файл, считать)  для того, что зависит только от кода. Поменялся этот файл или любой его import: посчитается заново само, мы сравниваем текст файлов
// считать() отдаёт числа, строки, списки, простые объекты и типизированные массивы, не классы: Vector3 и сетки разбирай на числа. Кусок большого массива отдавай через slice, а не subarray.
// Запаса нет (первый раз, другой браузер, проверки без экрана, игра обновилась): всё считается как раньше. Отданное не меняй: спросят тот же ключ ещё раз, получат тот же массив.
const NAME = 'vdvoem-zapas', SHELF = 'gotovoe', TURNS = 40, on = typeof indexedDB !== 'undefined' && typeof document !== 'undefined' && typeof fetch === 'function';
const have = new Map(), fresh = new Map(), used = new Set(), kept = new Set(), sums = new Map(), texts = new Map(); let db = null, late = false, soon = null;
export const ZAPAS = { on: true, hits: 0, made: 0, ms: 0, put: 0, err: '' }; // hits: сколько взяли готового, made: сколько посчитали, ms: за сколько открылся, put: сколько положили, err: почему не вышло. Видно в plavno (main.js)

// Отпечаток: 64 бита от всех чисел и строк
export function print(...list) {
  let a = 0x811c9dc5 | 0, b = 0x5bd1e995 | 0; const eat = v => { a = Math.imul(a ^ v, 0x01000193); a ^= a >>> 15; b = Math.imul(b ^ v, 0x85ebca6b); b = b << 13 | b >>> 19; };
  for (const p of list) {
    if (ArrayBuffer.isView(p)) { const even = p.byteOffset % 4 === 0, n = even ? p.byteLength >> 2 : 0, w = new Uint32Array(p.buffer, even ? p.byteOffset : 0, n); let i = 0; for (; i + 1 < n; i += 2) { a = Math.imul(a ^ w[i], 0x01000193); a ^= a >>> 15; b = Math.imul(b ^ w[i + 1], 0x85ebca6b); b ^= b >>> 13; } if (i < n) eat(w[i]); const mix = a; a = Math.imul(a ^ b >>> 7, 0x9e3779b1); b = Math.imul(b ^ mix, 0xc2b2ae35); for (const v of new Uint8Array(p.buffer, p.byteOffset + n * 4, p.byteLength - n * 4)) eat(v); eat(p.byteLength); }
    else { const s = String(p); for (let i = 0; i < s.length; i++) eat(s.charCodeAt(i)); eat(s.length); }
  }
  return `${(a >>> 0).toString(36)}.${(b >>> 0).toString(36)}`;
}

// Текст файла. Игру обновили, пока она открывалась: запущен один текст, а лежит уже другой. Размеры разойдутся, и такому запасу не верим
function text(file) {
  if (!texts.has(file)) texts.set(file, (async () => { const url = new URL(file, import.meta.url).href, r = await fetch(url), all = await r.arrayBuffer(), ran = performance.getEntriesByName(url).find(e => e.decodedBodySize); if (!r.ok || ran && ran.decodedBodySize !== all.byteLength) throw new Error(file); return new TextDecoder().decode(all); })());
  return texts.get(file);
}
// Отпечаток файла вместе со всем, что он зовёт. lib/ не меняется
async function sum(file) {
  const all = new Map(), walk = async f => { if (all.has(f) || f.startsWith('lib/')) return; all.set(f, ''); const s = await text(f); all.set(f, s); await Promise.all([...s.replace(/(^|\s)\/\/.*$/gm, '').matchAll(/(?:from|import)\s*\(?\s*['"]\.\/([^'"]+)['"]/g)].map(m => walk(m[1]))); };
  await walk(file); return print(...[...all].sort(([a], [b]) => a < b ? -1 : 1).flat());
}
const summed = file => { if (!sums.has(file)) sums.set(file, sum(file).catch(() => null)); return sums.get(file); }, ask = q => new Promise((ok, no) => { q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });

async function open() {
  const t = performance.now(), q = indexedDB.open(NAME, 1); q.onupgradeneeded = () => q.result.createObjectStore(SHELF); const base = await ask(q); base.onversionchange = () => { base.close(); db = null; };
  const s = base.transaction(SHELF).objectStore(SHELF), [keys, all] = await Promise.all([ask(s.getAllKeys()), ask(s.getAll())]), good = await Promise.all(all.map(async r => !r.file || r.sum === await summed(r.file)));
  if (late) return base.close(); keys.forEach((k, i) => { kept.add(k); if (good[i]) have.set(k, all[i].data); }); db = base; ZAPAS.ms = Math.round(performance.now() - t);
}
// Ждём недолго, две секунды свободного времени: пока игра занята счётом, ожидание не идёт. Не дождались: в этот раз без запаса
export const ready = on ? Promise.race([open().catch(e => { ZAPAS.err = String(e?.message ?? e).slice(0, 120); }), (async () => { for (let i = 0; i < TURNS; i++) await new Promise(r => setTimeout(r, 50)); })()]).then(() => { late = true; }) : Promise.resolve();

// Новое кладём сразу, как только игра на миг освободилась: закроют её на полпути, а посчитанное уже не пропадёт. Кладём по очереди (work): закрывать запас можно, только когда лёг последний
let work = Promise.resolve(); const store = () => { soon = null; const list = [...fresh]; fresh.clear(); return work = work.then(() => lay(list)); };
async function lay(list) {
  if (!db || !list.length) return; try { const put = (await Promise.all(list.map(async ([k, r]) => [k, { ...r, sum: r.file ? await summed(r.file) : '' }]))).filter(([, r]) => r.sum !== null); if (db) { await write(s => { for (const [k, r] of put) s.put(r, k); }); ZAPAS.put += put.length; } } catch (e) { ZAPAS.err = String(e?.message ?? e).slice(0, 120); } // нет места: в следующий раз посчитаем опять
}
const write = fn => new Promise((ok, no) => { const t = db.transaction(SHELF, 'readwrite'); t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); fn(t.objectStore(SHELF)); });

function get(key, file, count) {
  used.add(key); if (ZAPAS.on && have.has(key)) { ZAPAS.hits++; return have.get(key); }
  const data = count(); ZAPAS.made++; if (!plain(data)) { console.error(`запас: «${key.slice(0, 60)}» отдал не числа, а объект с классом, хранить такое нельзя`); return data; }
  if (ZAPAS.on) have.set(key, data); if (db) { if (file) summed(file); fresh.set(key, { file, data: structuredClone(data) }); soon ??= setTimeout(store); } return data;
}
const plain = v => v === null || typeof v !== 'object' && typeof v !== 'function' || ArrayBuffer.isView(v) || (Array.isArray(v) || Object.getPrototypeOf(v) === Object.prototype) && Object.values(v).every(plain);
export const take = (name, file, count) => get(`${file}: ${name}`, file, count), pick = (key, count) => get(key, null, count);

// Игра открылась: чего в этот раз никто не спросил, выбрасываем, и запас закрываем. Один раз
export async function tidy() { if (!db) return; await store(); const gone = [...kept].filter(k => !used.has(k)); have.clear(); texts.clear(); try { if (gone.length) await write(s => { for (const k of gone) s.delete(k); }); } catch { /* останется до следующего раза */ } db?.close(); db = null; }
