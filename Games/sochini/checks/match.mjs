// Партии без экрана: сами правила, поддельные телефоны и поддельный «Пульт», который ругается на всё, чего не терпит настоящий.
// Запуск: node Games/sochini/checks/match.mjs [сколько партий]
import { createGame } from '../public/game.js';
import { GAMES } from '../public/recipe.js';
import { ROUNDS } from '../public/rounds.js';
import { N } from '../public/numbers.js';
import { luck } from '../public/luck.js';
import { READY } from '../public/words.js';
import { rude } from '../public/clean.js';

const COUNT = Number(process.argv[2]) || 160,
  NAMES = ['Лера', 'Макс', 'Константинов', 'Ия', 'Оля', 'Дядя Вова', 'Юра', 'Настя'],
  COLORS = ['#ff9a3d', '#4fd8e8', '#8273ff', '#f8495d', '#adec97', '#edee31', '#da5ab6', '#7aaaff'],
  STORIES = [
    ...READY,
    'кот',
    '',
    '...',
    'ааааа',
    'не знаю',
    '🐙🍳',
    'cat vs dog',
    'блять да хуй его знает',
    'A'.repeat(300),
    'Мы пираты и корабль тонет и надо выливать воду ведрами а ещё заряжать пушки',
    'пол это лава',
    '<b>жирный</b> & "кавычки"',
    'Викторина про животных',
    'караоке девочки против мальчиков',
  ];
const faults = new Map(),
  fault = (what, where) => {
    const k = what;
    if (!faults.has(k)) faults.set(k, { n: 0, where });
    faults.get(k).n++;
  };
const len = s => [...String(s)].length;

// Проверяем пульт так же строго, как настоящий телефон
function vet(p, where) {
  const types = ['buttons', 'touch', 'stick', 'choice', 'text', 'draw', 'notice', 'page'];
  if (!types.includes(p.type)) fault(`неизвестный пульт ${p.type}`, where);
  if (p.title !== undefined && (len(p.title) > 40 || !p.title)) fault(`заголовок ${len(p.title)} знаков: ${p.title}`, where);
  if (p.text !== undefined && len(p.text) > 90) fault(`текст ${len(p.text)} знаков: ${p.text}`, where);
  if (/undefined|null|NaN|\[object/.test(JSON.stringify(p))) fault(`мусор в пульте ${JSON.stringify(p).slice(0, 160)}`, where);
  if (['choice', 'text', 'draw'].includes(p.type) && p.key === undefined) fault(`нет key у ${p.type}`, where);
  if (
    p.type === 'choice' &&
    (!p.options?.length ||
      p.options.length > 8 ||
      p.options.some(o => !o.label || len(o.label) > 40) ||
      new Set(p.options.map(o => o.id)).size !== p.options.length)
  )
    fault(`варианты ${JSON.stringify(p.options)}`, where);
  for (const b of p.buttons ?? []) if (!b.id || !b.label || len(b.label) > 12) fault(`кнопка «${b.label}» ${len(b.label ?? '')} знаков`, where);
  if (p.type === 'buttons' && (!p.buttons?.length || p.buttons.length > 4)) fault('кнопок не от одной до четырёх', where);
  if (p.confirm && len(p.confirm) > 14) fault('длинный confirm', where);
  if (p.placeholder && len(p.placeholder) > 20) fault('длинный placeholder', where);
}

// habit: как ведут себя люди. leave: когда уходят. drops: телефоны то и дело пропадают со связи. rename: меняют имена посреди партии
function match({ n, seed, habit, leave = [], storage = new Map(), stories, drops = false, rename = false }) {
  const rnd = luck(seed),
    on = new Map(),
    numbers = rnd
      .shuffle([1, 2, 3, 4, 5, 6, 7, 8])
      .slice(0, n)
      .sort((a, b) => a - b);
  let over = null,
    clock = 0,
    starting = false;
  const fire = (name, e) => {
    if (over || !starting) return;
    for (const f of on.get(name) ?? []) f(e);
  };
  const players = numbers.map((number, i) => ({
    id: 'p' + number,
    number,
    name: NAMES[i],
    color: COLORS[number - 1],
    online: true,
    computer: false,
    x: 0,
    y: 0,
    touching: false,
    draft: null,
    spec: null,
    held: new Set(),
    told: new Set(),
    isDown(b) {
      return this.held.has(b);
    },
    vibrate() {},
    pad(p) {
      const s = JSON.stringify(p);
      if (s === this.json) return;
      this.json = s;
      vet(p, g?.phase);
      const old = this.spec;
      this.spec = structuredClone(p);
      if (old && (old.type !== p.type || old.key !== p.key)) {
        for (const b of [...this.held]) {
          this.held.delete(b);
          if (old.type === p.type) fire('release', { player: this, button: b, forced: true });
        }
        this.next = clock + rnd.range(0.3, 1.6);
        if (old.type !== p.type || old.key !== p.key) this.draft = null;
      }
    },
  }));
  const Pult = {
    players,
    settings: { calm: false },
    on: (name, f) => {
      if (!on.has(name)) on.set(name, []);
      on.get(name).push(f);
      return () => {};
    },
    storage: {
      get: (k, d) => (storage.has(k) ? structuredClone(storage.get(k)) : d),
      set: (k, v) => {
        const s = JSON.stringify(v);
        if (s.length > 256e3) fault('storage больше 256 КБ');
        storage.set(k, JSON.parse(s));
      },
    },
    finish: r => {
      if (over) fault('finish вызван дважды');
      over = r ?? {};
      if (r.title && len(r.title) > 40) fault(`итоги: заголовок «${r.title}»`);
      if (r.text && len(r.text) > 90) fault(`итоги: текст «${r.text}»`);
      if ((r.scores?.length ?? 0) + (r.stats?.length ?? 0) > 8) fault('итоги: больше восьми строк');
      if (/undefined|NaN/.test(JSON.stringify(r))) fault('итоги: мусор');
    },
  };
  let g;
  const seen = { phases: [], games: [], events: 0, longest: 0 },
    view = {
      event(name, d) {
        seen.events++;
        if (name === 'phase') seen.phases.push(d.phase);
        if (name === 'go' && d.game) seen.games.push(d.game);
      },
    };
  g = createGame(Pult, view, { seed });
  starting = true;
  g.start();
  const act = p => {
    if (!p.online) return;
    const s = p.spec,
      me = habit === 'разные' ? ['живой', 'молчун', 'спешит', 'живой'][p.number % 4] : habit;
    if (!s || me === 'молчун' || s.enabled === false || p.next > clock) return;
    const quick = me === 'спешит' ? 0.4 : 1;
    if (s.type === 'text') {
      const story = stories?.[players.indexOf(p)] ?? (p.story ??= rnd.pick(STORIES));
      if (!p.told.has(s.key)) {
        p.draft = story.slice(0, (p.draft?.length ?? 0) + 14);
        p.next = clock + 0.5 * quick;
        if (p.draft === story && (me !== 'живой' || rnd.chance(0.6))) {
          p.told.add(s.key);
          fire('answer', { player: p, value: story });
        }
      }
    } else if (s.type === 'choice') {
      p.next = clock + rnd.range(0.6, 5) * quick;
      if (!p.told.has(s.key) && rnd.chance(0.85)) {
        p.told.add(s.key);
        fire('answer', { player: p, value: rnd.pick(s.options).id });
      }
    } else if (s.type === 'draw') {
      if (p.told.has(s.key)) return;
      p.next = clock + 0.12 * quick;
      p.strokes = (p.strokes ?? 0) + 1;
      if (rnd.chance(0.02)) {
        p.strokes = 0;
        fire('press', { player: p, button: 'wipe' });
        fire('release', { player: p, button: 'wipe' });
        return;
      }
      if (p.strokes > 60 * quick && rnd.chance(0.2)) {
        p.told.add(s.key);
        p.strokes = 0;
        fire('answer', {
          player: p,
          value: [
            [
              [0, 0],
              [0.5, 0.4],
              [-0.3, 0.8],
            ],
            [
              [-0.5, -0.5],
              [0.6, -0.6],
            ],
          ],
        });
        return;
      }
      p.pen ??= [0, 0];
      const start = rnd.chance(0.12) || !p.line;
      p.line = true;
      const a = p.pen;
      p.pen = [Math.max(-1, Math.min(1, a[0] + rnd.range(-0.2, 0.2))), Math.max(-1, Math.min(1, a[1] + rnd.range(-0.2, 0.2)))];
      fire('draw', { player: p, points: [a, p.pen], start, end: rnd.chance(0.1) });
    } else if (s.type === 'stick') {
      p.x = rnd.range(-1, 1);
      p.y = rnd.range(-1, 1);
      p.touching = true;
      p.next = clock + 0.4;
    } else if (s.type === 'page') {
      p.next = clock + 0.3;
      fire('message', { player: p, data: rnd.chance(0.1) ? rnd.pick([null, 7, 'x', { tap: -1 }, { tap: 99 }, { tap: 'a' }]) : { tap: rnd.int(4) } });
    } else if (s.buttons?.length) {
      p.next = clock + rnd.range(0.08, 0.6) * quick;
      const b = rnd.pick(s.buttons);
      if (b.enabled === false) return;
      if (p.held.has(b.id)) {
        p.held.delete(b.id);
        fire('release', { player: p, button: b.id, forced: false });
      } else {
        p.held.add(b.id);
        fire('press', { player: p, button: b.id });
        if (b.id !== 'hold') {
          p.held.delete(b.id);
          fire('release', { player: p, button: b.id, forced: false });
        }
      }
    }
  };
  const quit = [...leave];
  let phase = '',
    since = 0;
  while (!over && clock < 900) {
    const dt = rnd.range(0.012, 0.05);
    clock += dt;
    try {
      g.step(dt);
      for (const p of [...players]) if (!over) act(p);
    } catch (e) {
      fault('ошибка: ' + e.stack.split('\n').slice(0, 3).join(' | '), g.phase);
      return { over: null, clock, seen, g };
    }
    if (g.phase !== phase) {
      phase = g.phase;
      since = clock;
    }
    seen.longest = Math.max(seen.longest, clock - since);
    // Телефон пропал и вернулся. Пропали все: лаунчер ставит паузу, время стоит
    if (drops) {
      for (const p of players)
        if (p.online ? rnd.chance(0.004) : clock > p.back) {
          p.online = !p.online;
          p.back = clock + rnd.range(1, 25);
          p.x = p.y = 0;
          for (const b of [...p.held]) {
            p.held.delete(b);
            fire('release', { player: p, button: b, forced: true });
          }
        }
      if (players.length && players.every(p => !p.online)) rnd.pick(players).online = true;
    }
    if (rename && rnd.chance(0.004) && players.length) rnd.pick(players).name = rnd.pick(NAMES) + rnd.int(9);
    // Пауза отпускает все кнопки
    if (rnd.chance(0.0015))
      for (const p of players)
        for (const b of [...p.held]) {
          p.held.delete(b);
          fire('release', { player: p, button: b, forced: true });
        }
    if (quit.length && clock >= quit[0].at && (!quit[0].phase || g.phase === quit[0].phase)) {
      const q = quit.shift(),
        p = players.length > 0 ? rnd.pick(players) : null;
      if (p) {
        players.splice(players.indexOf(p), 1);
        try {
          fire('leave', { player: p });
        } catch (e) {
          fault('ошибка при уходе: ' + e.stack.split('\n').slice(0, 3).join(' | '), g.phase);
        }
        if (!players.length && !over) fault('все ушли, а игра идёт', g.phase);
      }
    }
    for (const s of g.seats) if (!Number.isFinite(s.score)) fault('счёт не число', g.phase);
  }
  if (!over) fault(`партия не кончилась за ${clock.toFixed(0)} с`, g.phase);
  return { over, clock, seen, g, storage };
}

const t0 = performance.now(),
  times = {},
  games = new Map(),
  scores = [];
let played = 0;
const note = (k, v) => (times[k] ??= []).push(v);
for (let i = 0; i < COUNT; i++) {
  const n = 1 + (i % 8),
    habit = ['живой', 'разные', 'спешит', 'живой'][Math.floor(i / 8) % 4],
    m = match({ n, seed: 1000 + i, habit });
  played++;
  note(`${n} чел.`, m.clock);
  for (const x of m.seen.games) games.set(x, (games.get(x) ?? 0) + 1);
  if (m.g.recipe) {
    const words = JSON.stringify(m.g.recipe).match(/\p{L}+/gu);
    if (words.some(rude)) fault('мат в рецепте: ' + words.filter(rude).join(' '));
  }
  if (n > 1 && m.over?.scores) scores.push(m.over.scores.map(s => s.score).sort((a, b) => b - a));
}
// Никто ничего не нажимает
for (const n of [1, 2, 3, 8]) {
  const m = match({ n, seed: 5 + n, habit: 'молчун' });
  played++;
  note(`${n} чел. молчат`, m.clock);
}
// Каждый раз «Ещё раз» с памятью прошлой партии
{
  const storage = new Map();
  for (let i = 0; i < 8; i++) {
    const m = match({ n: 3, seed: 77, habit: 'спешит', storage, stories: ['Кот ворует сыр', 'Пираты ищут клад на острове', 'Дракон спит на диване'] });
    played++;
    if (i && !m.seen.phases.includes('again')) fault('«Ещё раз» не предложил тот же рассказ');
  }
}
// Люди уходят: в каждой фазе и до последнего
for (const phase of ['again', 'tell', 'build', 'draw', 'title', 'card', 'play', 'score', 'win', 'name', 'poster'])
  for (const n of [1, 2, 3, 5, 8])
    for (let k = 0; k < 3; k++) {
      const storage = new Map();
      if (phase === 'again')
        storage.set('last', {
          stories: [1, 2, 3, 4, 5, 6, 7, 8].map(i => ({ id: 'p' + i, text: 'Кот против пылесоса' })),
          games: ['race', 'boss'],
          heroes: ['Кот'],
          title: 'Кот и сыр',
        });
      match({ n, seed: 300 + k * 17 + n, habit: 'разные', storage, leave: Array.from({ length: k === 2 ? n : 1 }, () => ({ at: 0, phase })) });
      played++;
    }
for (let i = 0; i < 60; i++) {
  const n = 2 + (i % 7),
    m = match({
      n,
      seed: 9000 + i,
      habit: 'разные',
      leave: Array.from({ length: n - (i % 3 ? 1 : 0) }, () => ({ at: luck(i * 7 + n).range(0, 300) })).sort((a, b) => a.at - b.at),
    });
  played++;
}

// Телефоны пропадают, люди переименовываются
for (let i = 0; i < 40; i++) {
  match({ n: 1 + (i % 8), seed: 12000 + i, habit: 'разные', drops: true, rename: i % 2 > 0 });
  played++;
}
// На диске мусор: файл испортился или остался от старой версии
for (const junk of [
  null,
  5,
  'x',
  [],
  {},
  { stories: 5 },
  { stories: [null] },
  { stories: [{}] },
  { stories: [{ id: 'p1', text: 7 }] },
  { stories: [{ id: 'p1', text: 'кот' }, null], games: 'race', heroes: 5, title: {} },
  { stories: [1, 2, 3, 4, 5, 6, 7, 8].map(i => ({ id: 'p' + i, text: 'Кот ест сыр' })), games: { a: 1 }, heroes: { b: 2 }, title: 9 },
])
  for (const best of [undefined, 'много', { a: 1 }, NaN])
    for (const n of [1, 3]) {
      const storage = new Map([
          ['last', junk],
          ['best', best],
          ['skill', best],
        ]),
        m = match({ n, seed: 7, habit: 'спешит', storage });
      played++;
      if (n === 1 && (!Number.isFinite(storage.get('best')) || !Number.isFinite(storage.get('skill')))) fault('мусор вместо рекорда не вылечился');
      if (n === 1 && !m.over?.stats?.every(x => Number.isFinite(x.value))) fault('итоги одиночки: не числа');
    }

const avg = l => l.reduce((a, b) => a + b, 0) / l.length;
console.log(`Партий ${played} за ${((performance.now() - t0) / 1000).toFixed(1)} с`);
console.log(
  'Длина партии, минут: ' +
    Object.entries(times)
      .map(([k, l]) => `${k} ${(avg(l) / 60).toFixed(1)}${l.length > 1 ? ` (до ${(Math.max(...l) / 60).toFixed(1)})` : ''}`)
      .join(', ')
);
console.log('Сыграно раундов: ' + GAMES.map(x => `${ROUNDS[x].name} ${games.get(x) ?? 0}`).join(', '));
for (const x of GAMES) if (!games.get(x)) fault(`заготовка ${x} ни разу не выпала`);
console.log(
  `Счёт: победитель в среднем ${avg(scores.map(s => s[0])).toFixed(0)}, последний ${avg(scores.map(s => s.at(-1))).toFixed(0)}, отрыв первого от второго ${avg(scores.map(s => s[0] - s[1])).toFixed(1)}`
);
if (faults.size) {
  console.log(`\nОШИБКИ, видов ${faults.size}:`);
  for (const [k, f] of [...faults].slice(0, 30)) console.log(`  ${f.n}× ${k}${f.where ? ` (${f.where})` : ''}`);
  process.exitCode = 1;
} else console.log('Ошибок нет');
