// Боты: садятся за стол, когда телефонов один или два. Для игры в одиночку и для проверки. От трёх телефонов этот файл ничего не делает.
// Правила о ботах не знают: бот получает те же данные, что и телефон, и отвечает такими же сообщениями.
import { TIME } from './numbers.js';

const PEOPLE = 3, TABLE = 4, NAMES = ['Бот Винт', 'Бот Гайка', 'Бот Болт']; // меньше трёх людей: добираем ботами до четырёх
// Разговаривать боты не умеют, поэтому догадку им заменяет случай: как часто бот голосует верно, угадывает место в последнюю попытку и рискует назвать его прямо в разговоре
const NOSE = .45, LUCK = .45, RISK = .25;

export function table(Pult, color, rnd = Math.random) {
  if (Pult.players.length >= PEOPLE) return Pult;
  const from = (a, b) => a + rnd() * (b - a), pick = list => list[Math.floor(rnd() * list.length)], people = new Set(Pult.players.map(p => p.id)), heard = {}, busy = new Set(Pult.players.map(p => p.number));
  const free = [1, 2, 3, 4, 5, 6, 7, 8].filter(n => !busy.has(n)), bots = Array.from({ length: TABLE - people.size }, (_, i) => ({ step: '', plan: [], now: null, player: { id: `bot-${i + 1}`, number: free[i], name: NAMES[i], color: color(free[i]), online: true, computer: false, bot: true, vibrate() {}, pad({ data }) { bots[i].now = data; } } }));
  let over = false;

  /* ---------- что бот делает на каждом шаге: список «когда и что» ---------- */
  const say = (b, data) => { if (!over) heard.message?.({ player: b.player, data: { r: b.now.r, ...data } }); };
  // Кто шпион и где все, видно по картам самих ботов. Нужно только для случая NOSE и LUCK
  const spy = () => bots.find(b => b.card === 'spy')?.player.id ?? (people.size === 1 ? [...people][0] : null), place = () => bots.find(b => b.card && b.card !== 'spy')?.card;
  function plan(b, time) {
    const d = b.now, at = (t, data) => b.plan.push({ t: time + t, data }); b.plan = [];
    if (d.phase === 'mix') { b.card = null; const end = d.r === 1 ? TIME.opening : TIME.mix; for (let i = 0; i < 3; i++) at(from(end - 2.4, end), { k: 'mix' }); }
    if (d.card) b.card = d.card;
    if (['deal', 'look'].includes(d.phase) && d.card) { const t = from(.8, 2.6); at(t, { k: 'open', v: true }); at(t + from(1.6, 3), { k: 'open', v: false }); }
    if (d.phase === 'talk') {
      const t = from(12, 60); at(t, { k: 'open', v: true }); at(t + from(1, 2), { k: 'open', v: false }); // иногда подсматривает в свою карту ещё раз
      if (d.card === 'spy' && rnd() < RISK) at(from(35, 80), { k: 'name', v: guess(d) });
    }
    if (d.phase === 'vote') { const others = d.who.filter(w => w.id !== d.me), who = spy(); at(from(1.5, 6), { k: 'vote', v: d.card !== 'spy' && who && rnd() < NOSE ? who : pick(others).id }); }
    if (d.phase === 'give') at(from(.6, 3), { k: 'give' });
    if (d.last) { const t = from(2, 3.5); at(t, { k: 'aim', v: Math.floor(rnd() * d.list.length) }); const v = guess(d); at(t + from(1.5, 2.5), { k: 'aim', v }); at(t + from(3.2, 4.5), { k: 'name', v }); }
  }
  const guess = d => { const i = d.list.indexOf(place()); return i >= 0 && rnd() < LUCK ? i : Math.floor(rnd() * d.list.length); };
  function think(time) {
    for (const b of bots) {
      const d = b.now; if (!d || over) continue; const step = `${d.r} ${['deal', 'look'].includes(d.phase) ? d.card ? 'card' : 'deal' : d.phase} ${!!d.last}`;
      if (step !== b.step) { b.step = step; plan(b, time); }
      // Разговор кончают люди: боты просят голосования, когда его попросили все, кто с телефоном
      if (d.phase === 'talk' && !d.called && d.calls[0] >= people.size && !b.plan.some(p => p.data.k === 'call')) b.plan.push({ t: time + from(.4, 1.4), data: { k: 'call', v: true } });
      const due = b.plan.filter(p => p.t <= time); b.plan = b.plan.filter(p => p.t > time); for (const p of due.sort((x, y) => x.t - y.t)) say(b, p.data);
    }
  }

  /* ---------- тот же Pult, но за столом ещё и боты ---------- */
  const own = Object.create(Pult, Object.getOwnPropertyDescriptors({
    players: [...Pult.players, ...bots.map(b => b.player)].sort((a, b) => a.number - b.number),
    storage: { get: (key, other) => Pult.storage.get(`боты-${key}`, other), set: (key, value) => Pult.storage.set(`боты-${key}`, value) }, // счёт побед и недавние места компании не трогаем
    on(name, fn) {
      heard[name] = fn; if (name !== 'leave') return Pult.on(name, fn);
      return Pult.on(name, e => { people.delete(e.player.id); fn(e); if (!people.size) for (const b of bots) if (!over) fn({ player: b.player }); }); // одни боты играть не остаются
    },
    loop: fn => Pult.loop((dt, time) => { fn(dt, time); if (dt) think(time); }),
    // На экране итогов у лаунчера есть только люди с телефонами: боты идут строками ниже, а победителя называем сами
    finish({ scores, ...rest }) {
      over = true; const best = Math.max(...scores.map(s => s.score)), top = scores.filter(s => s.score === best), draw = top.length === scores.length, man = s => !s.player.bot;
      Pult.finish({ ...rest, title: draw ? 'Ничья' : `Победа: ${top.length > 2 ? `${top.length} игрока` : top.map(s => s.player.name).join(', ')}`, winners: draw ? [] : top.filter(man).map(s => s.player), scores: scores.filter(man), stats: scores.filter(s => !man(s)).sort((a, b) => b.score - a.score).map(s => ({ label: s.player.name, value: s.score })) });
    },
  }));
  return own;
}
