// Механики карт: каждая целиком в своих файлах, а карта отдаёт их списком mechs. Общие файлы знают только этот крючок, поэтому новую механику добавляют, не трогая их.
// Механика это обычный объект, в нём всё по желанию. name: как назвать её в ошибке.
//   step(level, heroes, dt, inputs)  сто раз в секунду до шага дедов, пока на её карте кто-то есть. Можно менять inputs[k] ({ x, z, low, use … }) и скорость деда. В воздухе ставь o.loose (секунды), иначе скорость гаснет
//   after(level, heroes, dt)         там же, после шага дедов и предметов
//   bot(me, friend, dt)              что делает напарник-бот: { x, z, low, use … }, или null, если сейчас не её дело. Прыгнуть: me.asked.push('up')
//   look(o, hand)                    куда смотреть камере этого деда: { yaw, pitch, more, speed } (more: на сколько дальше), или null. hand: палец сейчас на камере, и вести должен он
//   peek(o, dt)                      взгляд со стороны поверх обычной камеры этого деда: { k: 0..1 насколько, cam: [x, y, z], look: [x, y, z] }, или null. Для коротких пролётов: пальцем её не повернуть. Третьим приходит eye, сама обычная камера: откуда ехать, чтобы не сквозь вещи (так сделано в shkaf.js)
//   tap(o)                           он коснулся экрана: true, если это касание забрала механика, тогда прыжка нет
//   phone(o)                         слова на его телефоне вместо обычных подсказок: { right: строка или список, left, tap }, или null. tap: рядом то, до чего можно коснуться, и что тогда будет
//        в phone можно назвать и свой жест: pad: 'x-tel' (файл x-tel.js рядом), full: true (весь экран, ходьба выключена, иначе правая половина), own: маленький JSON для картинки на телефоне. Держится, пока phone его отдаёт
//        x-tel.js: makeTel(box, { send, buzz }) отдаёт { size(w, h), down(id, x, y), move(id, x, y), up(id, x, y), data(own, color), frame(dt), close() }, всё по желанию. box: пустой блок на телефоне, рисует в нём сам файл, координаты в нём же, в px
//   got(o, x)                        что телефон прислал через send(x): по порядку, ничего не теряется, уходит раз в кадр телефона
//   hear(men, dt, yaw), quiet()      звук раз в кадр и тишина: пауза или на карте никого
//   forget(o)                        деда переставили (погиб, стрелка на другую карту): отпустить и забыть
//   vid: () => import('./x-vid.js')  картинка. Там makeView(group, m, { scene, level, sun, sky, lamps }), отдаёт draw(dt, people, here). group видна только на своей карте. В people у каждого есть модель: ded, body (место и поворот, ставятся заново каждый кадр до draw) и shade (тень с кольцом). draw.half(hero, camera), если есть, зовут перед рисованием каждой половины экрана, а draw.words(c, { w, h, rem, two }) в самом конце: c это слой слов поверх всей картинки, там же, где подписи. В проверках без экрана не грузится
// Взять деда себе: o.held = { by: механика }. Пока держишь, sim.js его не двигает, x, y, z и скорость ставишь сам. Отпустить: o.held = null. Погубить: o.held = { by, gone: true }, дальше всё сделает fate.js. С free: true чих, зуб и ввод работают как обычно: inputs[k] приходит в step, касания лежат в o.asked, забирай их там же, после шага они стираются.
// Вибрация телефона: o.news.push('buzz:40'). Всё, что появится посреди игры, нарисуй хоть раз при открытии (draw зовут и тогда, dt 0): иначе видеокарта соберёт шейдер на ходу, и будет рывок.
// Ошиблась: выключается одна она и отпускает деда, а игра идёт дальше.
import { placeOf } from './places.js';

export function makeMechs(level, list = []) {
  let men = [], at = []; const holder = new WeakMap(); // holder: чьи слова и жест сейчас на телефоне этого деда
  const on = m => !m.off && at.includes(m.place);
  function off(m, e) { m.off = true; console.error(`механика «${m.name ?? m.place}» выключена:`, e); for (const o of men) if (o.held?.by === m) o.held = null; }
  function ask(m, what, ...args) { if (m.off || !m[what]) return null; try { return m[what](...args) ?? null; } catch (e) { off(m, e); return null; } }
  const first = (o, what, ...args) => { if (!list.length) return null; const { name } = placeOf(level, o); for (const m of list) if (m.place === name) { const v = ask(m, what, ...args); if (v) return v; } return null; };
  return {
    list,
    step(heroes, dt, inputs) { if (!list.length) return; men = heroes; at = heroes.map(o => placeOf(level, o).name); for (const m of list) if (on(m)) ask(m, 'step', level, heroes, dt, inputs); },
    after(heroes, dt) { if (!list.length) return; for (const m of list) if (on(m)) ask(m, 'after', level, heroes, dt); for (const o of heroes) if (o.held?.by) o.asked.length = 0; }, // пока держат, прыжки не копятся: иначе выстрелили бы, когда отпустят
    bot: (me, friend, dt) => first(friend, 'bot', me, friend, dt),
    look: (o, hand) => first(o, 'look', o, hand),
    peek: (o, dt, eye) => first(o, 'peek', o, dt, eye),
    tap: o => !!first(o, 'tap', o),
    phone(o) { holder.delete(o); if (!list.length) return null; const { name } = placeOf(level, o); for (const m of list) if (m.place === name) { const v = ask(m, 'phone', o); if (v) { holder.set(o, m); return v; } } return null; },
    got(o, x) { const m = holder.get(o); if (m) ask(m, 'got', o, x); },
    hear(ears, dt, yaw) { for (const m of list) if (on(m)) { m.loud = true; ask(m, 'hear', ears, dt, yaw); } else if (m.loud) { m.loud = false; ask(m, 'quiet'); } },
    quiet() { for (const m of list) if (m.loud) { m.loud = false; ask(m, 'quiet'); } },
    forget(o) { for (const m of list) { ask(m, 'forget', o); if (o.held?.by === m) o.held = null; } },
    // Картинки грузим до открытия игры, а потом каждая рисует себя сама
    load: () => Promise.all(list.map(async m => { if (m.vid) try { m.make = (await m.vid()).makeView; } catch (e) { off(m, e); } })),
    views(group, stage) {
      const all = list.map(m => { if (m.off || !m.make) return null; const g = group(); try { return [m, g, m.make(g, m, stage)]; } catch (e) { off(m, e); return null; } }).filter(Boolean);
      const each = (here, f) => { for (const [m, g, draw] of all) if (g.visible = !m.off && m.place === here.name) try { f(draw); } catch (e) { off(m, e); g.visible = false; } };
      return all.length ? Object.assign((here, dt, people) => each(here, draw => draw?.(dt, people, here)), { half: (here, hero, camera) => each(here, draw => draw?.half?.(hero, camera)), words: (here, c, view) => each(here, draw => draw?.words?.(c, view)) }) : null;
    },
  };
}
