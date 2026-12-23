// Правила и физика «Дзынь». Экрана не знает: сообщает о событиях через event(). Плоскость стола: x вправо, y к зрителю.
import * as N from './numbers.js';

const TAU = Math.PI * 2, rand = (a, b) => a + Math.random() * (b - a), pick = list => list[Math.floor(Math.random() * list.length)];
const shuffle = list => { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; };

export function play(Pult, event) {
  const plan = ['warm', ...shuffle(['wet', 'cat', 'bottle', 'sway', 'bomb']), 'final'];
  const S = {
    phase: 'idle', left: 0, round: 0, rounds: plan.length, rule: N.ROUNDS.warm, time: 0, slow: 0, // time: сколько идёт раунд
    seats: [...Pult.players], points: new Map(), gained: new Map(), mugs: [], hands: new Map(), nuts: [],
    radius: N.TABLE, ring: 0, cracking: 0, tilt: { x: 0, y: 0 }, bottle: null, paw: null, bomb: null, crown: null, result: null, best: Pult.storage.get('best', 0),
    arena: N.ARENAS[Pult.storage.get('arena', 'bar')] ? Pult.storage.get('arena', 'bar') : 'bar', votes: new Map(), hole: 0, last: N.RINGS.length - 1, items: [], // last: номер последнего кольца, которое держится до конца
  };
  const score = id => S.points.get(id) ?? 0, alive = () => S.mugs.filter(m => !m.out && !m.air), people = () => S.mugs.filter(m => m.player && (!m.out || m.back > 0)), rivals = () => S.mugs.filter(m => !m.player && !m.out);
  const place = () => N.ARENAS[S.arena], edge = (x, y) => N.edge(place(), S.radius, S.hole, x, y);
  const mug = (id, player) => ({ id, player, aim: null, charge: 0, lean: 0, big: 0, pepper: 0, ice: 0, swirl: 0, shield: false, // aim: {a, t} куда целится и давно ли, lean: 0..1 насколько свесилась с края
     x: 0, y: 0, vx: 0, vy: 0, r: N.MUG, cool: 0, want: null, brace: 0, braceCool: 0, last: null, out: false, smashed: false, h: 0, fall: 0, think: rand(.2, .9), spare: player ? 1 : 0, back: 0, air: false });

  /* ---------- выбор локации: голосуют все, на экране сразу видно, кто впереди ---------- */
  const ANY = 'any', VOTE = { type: 'choice', key: 'arena', title: 'Где играем?', confirm: false, options: [...Object.entries(N.ARENAS).map(([id, a]) => ({ id, label: a.title })), { id: ANY, label: 'Всё равно' }] };
  function leading() { const n = {}; for (const v of S.votes.values()) if (v !== ANY) n[v] = (n[v] ?? 0) + 1; const top = Math.max(0, ...Object.values(n)); return Object.keys(n).filter(k => n[k] === top); }
  function choose() { S.phase = 'choose'; S.left = N.CHOOSE; Pult.pad(VOTE); event({ type: 'choose' }); }
  function voted() {
    const best = leading(); if (best.length && !best.includes(S.arena)) { S.arena = best[0]; event({ type: 'arena' }); }
    if (Pult.players.every(p => S.votes.has(p.id))) S.left = Math.min(S.left, 1.3);
  }
  function chosen() {
    const best = leading(), was = S.arena; if (best.length) S.arena = pick(best); else if (S.votes.size) S.arena = pick(Object.keys(N.ARENAS));
    Pult.storage.set('arena', S.arena); if (was !== S.arena) event({ type: 'arena' }); next();
  }
  Pult.on('answer', ({ player, value }) => { if (S.phase !== 'choose' || value !== ANY && !N.ARENAS[value]) return; S.votes.set(player.id, value); event({ type: 'vote', id: player.id }); voted(); });

  /* ---------- раунд ---------- */
  function lay() { // расставить кружки по кругу
    const list = Pult.players.map(p => mug(p.id, p)); for (let i = 0; list.length < 4; i++) list.push(mug(`bot${i}`, null)); // мало людей: в драку лезут ничьи кружки
    const from = rand(0, TAU); shuffle(list).forEach((m, i) => { const a = from + i / list.length * TAU; m.x = Math.cos(a) * N.START; m.y = Math.sin(a) * N.START; }); S.mugs = list;
  }
  function crew() { // состав изменился: на одного играем или нет, и кто теперь в короне
    S.solo = Pult.players.length < 2; if (!S.solo) S.company = true; // рекорд считается, только если всю партию играл один
    const top = Math.max(0, ...Pult.players.map(p => score(p.id))), leaders = Pult.players.filter(p => score(p.id) === top); S.crown = top && leaders.length === 1 && !S.solo ? leaders[0].id : null;
  }
  function reseat() { // пока читают задание, драка не началась: вошедшему сразу кружка, а ушедшего заменяет ничья
    const add = m => { let best = -1; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, x = Math.cos(a) * N.START, y = Math.sin(a) * N.START, room = Math.min(99, ...S.mugs.map(o => Math.hypot(o.x - x, o.y - y))); if (room > best) { best = room; m.x = x; m.y = y; } } S.mugs.push(m); };
    for (const p of Pult.players) if (!S.mugs.some(m => m.id === p.id)) { const i = S.mugs.findIndex(m => !m.player); if (S.mugs.length >= 4 && i >= 0) S.mugs.splice(i, 1); add(mug(p.id, p)); }
    for (let i = 0; S.mugs.length < 4; i++) if (!S.mugs.some(m => m.id === `bot${i}`)) add(mug(`bot${i}`, null));
    crew(); pads();
  }
  function next() {
    if (S.round === plan.length) return finish();
    lay();
    Object.assign(S, { phase: 'intro', left: N.INTRO, items: [], tilt: { x: 0, y: 0 }, rule: N.ROUNDS[plan[S.round]], round: S.round + 1, time: 0, slow: 0, radius: N.TABLE, ring: 0, cracking: 0, bottle: null, paw: null, bomb: null, result: null, first: null });
    S.hands.clear(); S.nuts.length = 0; S.gained.clear(); S.nextPaw = 2.5; S.nextBomb = 1.2; S.nextItem = N.ITEM_FIRST; S.turn = rand(0, TAU);
    S.hole = S.rule.bottle ? 0 : place().hole ?? 0; S.last = N.RINGS.length - (S.hole ? 2 : 1); // под бутылкой дыра закрыта крышкой, а узкого кольца вокруг дыры не бывает
    if (S.rule.bottle) S.bottle = { a: rand(0, TAU), w: 0, half: S.rule.bottle, sign: pick([-1, 1]) };
    crew(); pads(); event({ type: 'intro' });
  }
  function give(id, n) { S.points.set(id, score(id) + n); S.gained.set(id, (S.gained.get(id) ?? 0) + n); if (!S.company && score(id) > S.best) { S.fresh = true; Pult.storage.set('best', S.best = score(id)); } }
  function over(winner) {
    if (winner) { give(winner.id, N.WIN * (S.rule.double ? 2 : 1)); if (winner.out) { winner.back = 0; refill(winner); } } // его кружка как раз падала: ставим запасную, чтобы было кого чествовать
    Object.assign(S, { phase: 'over', left: N.OVER, slow: .7, paw: null, bomb: null, nuts: [], items: [], cracking: 0, result: { winner: winner?.id ?? null, first: Pult.players.some(p => p.id === S.first) ? S.first : null } });
    winner?.player.vibrate([60, 50, 60, 50, 160]); event({ type: 'over', id: winner?.id });
  }
  function check() { // остался один человек, а в игре на одного: он упал или разбил всех
    if (S.phase !== 'play') return;
    const left = people(); if (S.solo ? left.length && rivals().length : left.length > 1) return;
    over(left[0] ?? null);
  }
  function finish() {
    if (S.phase === 'end') return; S.phase = 'end';
    const unit = ['очко', 'очка', 'очков'], scores = Pult.players.map(p => ({ player: p, score: score(p.id) }));
    if (Pult.players.length > 1) return Pult.finish({ scores, unit });
    const n = scores[0]?.score ?? 0; Pult.finish({ title: `${n} ${Pult.plural(n, unit)}`, text: S.company ? 'Остальные ушли' : S.fresh ? 'Это новый рекорд' : `Рекорд ${S.best}`, scores, unit });
  }

  /* ---------- пульт ---------- */
  const PUSHER = { type: 'touch', icon: 'swipe', title: 'Веди и отпускай', text: 'Коротко коснись: упор' }, THROWER = { type: 'touch', icon: 'star', title: 'Кидай орехи', text: 'Веди в сторону чужой кружки и отпускай' }; // без телефона, мышью и стрелками
  const PHONE = mode => ({ type: 'page', early: true, data: { mode } }), hand = (p, push) => p.pad(p.computer ? push ? PUSHER : THROWER : PHONE(push ? 'push' : 'nuts'));
  function pads() { for (const p of Pult.players) { const m = S.mugs.find(m => m.id === p.id); hand(p, !!m && (!m.out || m.back > 0)); } }
  function push(m, dx, dy, power) { // power от 0 до 1
    if (m.cool > 0 || m.air) { m.want = { dx, dy, power }; return; } // поторопился: толчок сработает, как только сможет
    const v = (N.PUSH + N.PUSH_MORE * power) * (S.rule.wet ? .82 : 1) * (m.pepper > 0 ? N.PEPPER : 1); if (m.swirl > 0) { dx = -dx; dy = -dy; } m.face = Math.atan2(dy, dx); m.vx = m.vx * .55 + dx * v; m.vy = m.vy * .55 + dy * v; m.cool = N.PUSH_COOL * (m.pepper > 0 ? .6 : 1); m.want = null; m.brace = 0; m.charge = 0; event({ type: 'push', id: m.id, x: m.x, y: m.y, power });
  }
  function brace(m) { if (m.braceCool > 0) return; m.want = null; m.aim = null; m.charge = 0; m.brace = N.BRACE; m.braceCool = N.BRACE_COOL; m.vx *= .12; m.vy *= .12; event({ type: 'brace', id: m.id, x: m.x, y: m.y }); }
  const mine = p => S.mugs.find(m => m.id === p.id && (!m.out || m.back > 0));
  function aim(player, a) { const m = mine(player), h = S.hands.get(player.id), to = m ?? h; if (!to || !Number.isFinite(a)) return; if (to.aim) to.aim.a = a; else to.aim = { a, t: 0 }; }
  function loose(player) { const m = mine(player), to = m ?? S.hands.get(player.id); if (to) to.aim = null; if (m) m.charge = 0; }
  function shoot(player, dx, dy, speed) { // отпустил палец: сила это замах, а без замаха резкость свайпа
    if (S.phase !== 'play') return; const len = Math.hypot(dx, dy); if (!(len > 0)) return; dx /= len; dy /= len; speed = Math.max(0, Math.min(1, speed || 0));
    const m = mine(player), power = m ? Math.max(m.charge, N.FLICK * speed) : 0; loose(player); if (m) return m.out ? undefined : push(m, dx, dy, power); // свайп в полёте сработает при посадке
    const hand = S.hands.get(player.id); if (!hand || hand.cool > 0) return;
    const c = Math.cos(hand.a), s = Math.sin(hand.a), inward = -(dx * c + dy * s); if (inward < .45) { dx -= c * (.6 - inward); dy -= s * (.6 - inward); const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; } // мимо стола орех не улетит
    hand.cool = N.NUT_COOL; S.nuts.push({ by: player.id, x: c * N.HANDS, y: s * N.HANDS, vx: dx * N.NUT_SPEED, vy: dy * N.NUT_SPEED }); event({ type: 'throw', id: player.id });
  }
  const tapped = player => { const m = S.mugs.find(m => m.id === player.id && !m.out && !m.air); if (m && S.phase === 'play') brace(m); };
  Pult.on('swipe', ({ player, dx, dy, speed }) => { if (!player.touching) shoot(player, dx, dy, speed); }); // стрелки на клавиатуре. Мышь ведут с замахом, её разбирает mouse()
  Pult.on('message', ({ player, data }) => { // телефон: aim пока ведут палец, go когда отпустили, tap коротко коснулись, off палец сорвался
    if (!data || typeof data !== 'object') return; const a = +data.a;
    if (data.k === 'aim') aim(player, a); else if (data.k === 'go' && Number.isFinite(a)) shoot(player, Math.cos(a), Math.sin(a), +data.f); else if (data.k === 'tap') { loose(player); tapped(player); } else loose(player);
  });
  Pult.on('pause', () => { for (const p of Pult.players) loose(p); drag = null; });
  let drag = null; // мышь у игрока без телефона: нажал, повёл, отпустил
  function mouse() {
    const p = Pult.players[0]; if (!p?.computer || S.phase !== 'play') return; const wide = 16 / 9;
    if (p.touching) { drag ??= { x: p.x, y: p.y, a: null }; const dx = (p.x - drag.x) * wide, dy = p.y - drag.y; if (Math.hypot(dx, dy) > .05) { drag.a = Math.atan2(dy, dx); aim(p, drag.a); } }
    else if (drag) { const { a } = drag; drag = null; if (a !== null) shoot(p, Math.cos(a), Math.sin(a), .5); }
  }
  Pult.on('tap', ({ player }) => tapped(player));

  /* ---------- кто пришёл и ушёл ---------- */
  const handAt = (id, a) => S.hands.set(id, { a, cool: .4, aim: null }), hand2vote = p => p.pad(VOTE);
  Pult.on('join', ({ player }) => {
    if (!S.seats.some(p => p.id === player.id)) { const gone = S.seats.length >= 8 ? S.seats.findIndex(p => !Pult.players.some(q => q.id === p.id)) : -1; if (gone < 0) S.seats.push(player); else S.seats[gone] = player; }
    if (S.phase === 'choose') { S.votes.delete(player.id); lay(); return hand2vote(player); } if (S.phase === 'intro') return reseat(); if (Pult.players.length > 1) S.company = true; handAt(player.id, rand(0, TAU)); pads();
  });
  Pult.on('leave', ({ player }) => {
    S.hands.delete(player.id); S.mugs = S.mugs.filter(m => m.id !== player.id); if (S.bomb?.id === player.id) { S.bomb = null; S.nextBomb = 1; } if (S.crown === player.id) S.crown = null;
    if (!Pult.players.length) return finish(); if (S.phase === 'choose') { S.votes.delete(player.id); lay(); return voted(); } if (S.phase === 'intro') return reseat();
    if (S.phase === 'play') { S.solo = Pult.players.length < 2; if (S.solo) S.crown = null; check(); } // остался один: доигрывает против ничьих, а не получает раунд даром
  });

  /* ---------- падение и удары ---------- */
  function drop(m, e) {
    if (m.shield && S.radius) { // спасатель: один раз возвращает на стол
      m.shield = false; m.x -= e.nx * (e.d + 1.2); m.y -= e.ny * (e.d + 1.2); m.vx = -e.nx * 9; m.vy = -e.ny * 9; m.lean = 0; m.boom = false; m.brace = .4; m.player?.vibrate([60, 40, 60]); return event({ type: 'save', id: m.id, x: m.x, y: m.y });
    }
    if (S.radius) { const v = m.vx * e.nx + m.vy * e.ny, most = S.hole && Math.hypot(m.x, m.y) < S.hole ? 3 : 5.5; if (v < most) { m.vx += e.nx * (most - v); m.vy += e.ny * (most - v); } } // летит от края наружу, а не вниз сквозь доски
    m.aim = null; m.charge = 0; for (const k of ['big', 'pepper', 'ice', 'swirl']) m[k] = 0;
    m.out = true; m.fall = 0; m.brace = 0; m.boom = false; m.want = null; if (m.spare && S.radius) { m.spare--; m.back = N.BACK; } else S.first ??= m.player ? m.id : null; if (S.bomb?.id === m.id) { S.bomb = null; S.nextBomb = 1; }
    const by = m.last && S.time - m.last.t < N.CREDIT && Pult.players.find(p => p.id === m.last.id); let n = 0;
    if (by && S.phase === 'play') { n = (S.crown === m.id ? N.KILL_CROWN : N.KILL) * (S.rule.double ? 2 : 1); give(by.id, n); by.vibrate(70); }
    if (m.player) { m.player.vibrate([120, 60, 220]); if (!m.back) { handAt(m.id, Math.atan2(m.y, m.x)); pads(); } }
    event({ type: 'drop', id: m.id, last: !m.back, by: by ? by.id : null, n, x: m.x, y: m.y });
  }
  function refill(m) { // запасная кружка: бармен ставит её туда, где просторнее
    let spot = null; const b = S.bottle, soon = b ? b.a + b.w * .7 : 0, others = S.mugs.filter(o => o !== m && !o.out); for (let i = 0; i < 14; i++) { const a = rand(0, TAU), d = S.hole ? (S.radius + S.hole) / 2 * rand(.92, 1.08) : S.radius * rand(.1, .5), x = Math.cos(a) * d, y = Math.sin(a) * d, room = (edge(x, y).d > -1.3 ? -20 : 0) + Math.min(9, ...others.map(o => Math.hypot(o.x - x, o.y - y))) - (b && Math.abs(y * Math.cos(soon) - x * Math.sin(soon)) < 2.4 ? 4 : 0); if (!spot || room > spot.room) spot = { x, y, room }; }
    Object.assign(m, { x: spot.x, y: spot.y, vx: 0, vy: 0, h: 9, fall: 0, out: false, smashed: false, air: true, last: null, cool: 0, brace: 0, braceCool: 0, lean: 0, r: N.MUG }); event({ type: 'refill', id: m.id });
  }
  const mass = m => (m.brace > 0 ? N.BRACE_MASS : 1) * (m.big > 0 ? N.BIG_MASS : 1);
  function clash(a, b) {
    let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= a.r + b.r) return; if (d < .001) { dx = 1; dy = 0; d = 1; } dx /= d; dy /= d;
    const ma = mass(a), mb = mass(b), lap = a.r + b.r - d; a.x -= dx * lap * mb / (ma + mb); a.y -= dy * lap * mb / (ma + mb); b.x += dx * lap * ma / (ma + mb); b.y += dy * lap * ma / (ma + mb);
    const v = (a.vx - b.vx) * dx + (a.vy - b.vy) * dy; if (v <= 0) return;
    const bounce = v > 4 ? 1.12 : .8, j = (1 + bounce) * v / (1 / ma + 1 / mb); a.vx -= j / ma * dx; a.vy -= j / ma * dy; b.vx += j / mb * dx; b.vy += j / mb * dy;
    a.last = { id: b.id, t: S.time }; b.last = { id: a.id, t: S.time }; a.boom = b.boom = false; // взорванный врезался: дальше скользит как все
    if (S.bomb && !S.bomb.safe && (S.bomb.id === a.id || S.bomb.id === b.id)) { const to = S.bomb.id === a.id ? b : a; Object.assign(S.bomb, { by: S.bomb.id, id: to.id, safe: .55 }); to.player?.vibrate([40, 40, 40]); event({ type: 'pass', id: to.id }); }
    if (v > 1.5) { const ms = Math.round(Math.min(110, 20 + v * 5)); a.player?.vibrate(ms); b.player?.vibrate(ms); event({ type: 'hit', a: a.id, b: b.id, v, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, block: a.brace > 0 || b.brace > 0 }); }
  }
  function spin(b, dt) { // бутылка: крутящаяся палка бесконечной массы
    b.w = Math.min(N.BOTTLE_TOP, N.BOTTLE_FROM + S.time * N.BOTTLE_UP) * b.sign; b.a += b.w * dt; const c = Math.cos(b.a), s = Math.sin(b.a), wide = .85;
    for (const m of S.mugs) { if (m.out || m.air) continue;
      const k = Math.max(-b.half, Math.min(b.half, m.x * c + m.y * s)), px = c * k, py = s * k; let dx = m.x - px, dy = m.y - py, d = Math.hypot(dx, dy); if (d >= m.r + wide) continue; if (d < .001) { dx = -s; dy = c; d = 1; } dx /= d; dy /= d;
      m.x = px + dx * (m.r + wide); m.y = py + dy * (m.r + wide); const v = (m.vx + b.w * py) * dx + (m.vy - b.w * px) * dy; if (v < 0) { const k = m.brace > 0 ? 1 : N.BOTTLE_KICK; m.boom = false; m.vx -= k * v * dx; m.vy -= k * v * dy; if (v < -2) { m.player?.vibrate(50); event({ type: 'hit', a: m.id, v: -v, x: m.x - dx * m.r, y: m.y - dy * m.r, thud: true }); } }
    }
  }
  function cat(dt) {
    const w = S.paw;
    if (!w) { if ((S.nextPaw -= dt) > 0) return; const list = alive(); if (!list.length) return; const aim = pick(list), a = rand(0, TAU), dx = -Math.cos(a), dy = -Math.sin(a); S.paw = { dx, dy, off: aim.x * -dy + aim.y * dx, aim: aim.id, t: 0, tip: -N.PAW_REACH, hit: new Set(), struck: false }; event({ type: 'warn' }); return; }
    w.t += dt; const t = w.t - N.PAW_WARN, prey = w.t < N.PAW_AIM && alive().find(m => m.id === w.aim); if (prey) w.off += (Math.max(-7, Math.min(7, prey.x * -w.dy + prey.y * w.dx)) - w.off) * (1 - Math.exp(-dt * 7)); // tip: где кончик лапы вдоль удара, 0 это середина стола
    if (t < 0) return; if (!w.struck) { w.struck = true; event({ type: 'paw' }); }
    const far = N.PAW_FAR, going = t < N.PAW_HIT; w.tip = going ? -N.PAW_REACH + (far + N.PAW_REACH) * (t / N.PAW_HIT) : far - (far + N.PAW_REACH) * Math.min(1, (t - N.PAW_HIT) / N.PAW_BACK) ** 2;
    for (const m of S.mugs) { // цепляет всё, чего касается полоса; а пока лапа уходит назад, она твёрдая и сдвигает вбок
      if (m.out || m.air) continue; const along = m.x * w.dx + m.y * w.dy, side = m.x * -w.dy + m.y * w.dx - w.off, wide = N.PAW_WIDE + m.r * .85, q = Math.sign(side || 1); if (Math.abs(side) > wide || along > w.tip + N.PAW_WIDE + m.r * .5) continue;
      const first = !w.hit.has(m), k = (m.brace > 0 ? .4 : 1) * (m.big > 0 ? .75 : 1); w.hit.add(m);
      if (going || first && t < N.PAW_HIT + .08) { if (!first) continue; m.vx = (w.dx * 18 - w.dy * q * 5) * k; m.vy = (w.dy * 18 + w.dx * q * 5) * k; }
      else { const v = m.vx * -w.dy * q + m.vy * w.dx * q, out = wide - Math.abs(side); if (along > w.tip - 1 && !first) continue; m.x += -w.dy * q * Math.min(out, 14 * dt); m.y += w.dx * q * Math.min(out, 14 * dt); if (v < 7 * k) { m.vx += -w.dy * q * (7 * k - v); m.vy += w.dx * q * (7 * k - v); } if (!first) continue; }
      m.player?.vibrate(90); event({ type: 'hit', a: m.id, v: 14, x: m.x, y: m.y, thud: true });
    }
    if (t > N.PAW_HIT + N.PAW_BACK) { S.paw = null; S.nextPaw = Math.max(.5, 1.9 - S.time * .045); }
  }
  function fuse(dt) {
    const b = S.bomb; if (!b) { if ((S.nextBomb -= dt) > 0) return; const m = pick(alive()); if (!m) return; S.bomb = { id: m.id, by: null, left: N.FUSE, safe: .4 }; m.player?.vibrate([40, 40, 40]); event({ type: 'pass', id: m.id }); return; }
    b.safe = Math.max(0, b.safe - dt); if ((b.left -= dt) > 0) return;
    const m = S.mugs.find(m => m.id === b.id && !m.out); S.bomb = null; S.nextBomb = 1.6; if (!m) return; const d = Math.hypot(m.x, m.y), a = d > .01 ? Math.atan2(m.y, m.x) : rand(0, TAU);
    for (const o of S.mugs) { if (o === m || o.out || o.air) continue; const dx = o.x - m.x, dy = o.y - m.y, l = Math.hypot(dx, dy) || 1, v = 15 * Math.max(0, 1 - l / 6.5) / (o.brace > 0 ? 3 : 1); if (!v) continue; o.vx += dx / l * v; o.vy += dy / l * v; o.last = { id: m.id, t: S.time }; }
    m.aim = null; m.charge = 0; m.vx = Math.cos(a) * 30; m.vy = Math.sin(a) * 30; m.brace = 0; m.boom = true; if (b.by) m.last = { id: b.by, t: S.time }; event({ type: 'boom', id: m.id, x: m.x, y: m.y });
  }

  /* ---------- бонусы: падают сверху, лежат недолго ---------- */
  function rain(dt) {
    if ((S.nextItem -= dt) <= 0) { S.nextItem = N.ITEM_EVERY * rand(.8, 1.2); if (S.items.length < N.ITEM_MOST && S.radius > 4) lob(); }
    for (const it of S.items) {
      if (it.h > 0) { it.fall += 26 * dt; it.h -= it.fall * dt; if (it.h <= 0) { it.h = 0; event({ type: 'itemland', kind: it.type, x: it.x, y: it.y }); } continue; }
      it.left -= dt; if (edge(it.x, it.y).d > -.3) it.left = 0; // доски под ним упали
      for (const m of S.mugs) if (it.left > 0 && !m.out && !m.air && Math.hypot(m.x - it.x, m.y - it.y) < m.r + N.ITEM_R) { it.left = 0; take(m, it); break; }
    }
    S.items = S.items.filter(it => it.left > 0);
  }
  function lob() {
    const kinds = Object.keys(N.ITEMS).filter(k => !S.items.some(i => i.type === k) && (k !== 'spare' || S.mugs.some(m => m.player && !m.out && !m.spare))); let spot = null;
    for (let i = 0; i < 24; i++) { const x = rand(-9, 9), y = rand(-9, 9), e = N.edge(place(), N.RINGS[Math.min(S.last, S.ring + 1)], S.hole, x, y); if (e.d > -1.2) continue; const room = Math.min(...S.mugs.filter(m => !m.out).map(m => Math.hypot(m.x - x, m.y - y)), ...S.items.map(o => Math.hypot(o.x - x, o.y - y)), 6); if (!spot || room > spot.room) spot = { x, y, room }; }
    if (!spot || !kinds.length) return; S.items.push({ id: S.itemId = (S.itemId ?? 0) + 1, type: pick(kinds), x: spot.x, y: spot.y, h: 16, fall: 0, left: N.ITEM_LIFE }); event({ type: 'item', x: spot.x, y: spot.y });
  }
  function take(m, { type, x, y }) {
    const { time } = N.ITEMS[type], foes = S.mugs.filter(o => o !== m && !o.out && !o.air);
    if (type === 'big' || type === 'pepper') m[type] = time; if (type === 'shield') m.shield = true; if (type === 'spare' && m.player) m.spare = 1;
    if (type === 'ice' || type === 'swirl') for (const o of foes) { o[type] = time; o.player?.vibrate([30, 30, 30]); }
    if (type === 'boom') for (const o of foes) { const dx = o.x - m.x, dy = o.y - m.y, l = Math.hypot(dx, dy) || 1, v = 19 * Math.max(0, 1 - l / 9) / Math.sqrt(mass(o)); if (!v) continue; o.vx += dx / l * v; o.vy += dy / l * v; o.last = { id: m.id, t: S.time }; o.player?.vibrate(70); }
    m.player?.vibrate([30, 40, 90]); event({ type: 'pick', id: m.id, kind: type, x, y });
  }

  /* ---------- ничьи кружки ---------- */
  function think(m, dt) {
    if ((m.think -= dt) > 0) return; m.think = rand(.65, 1.3); const d = Math.hypot(m.x, m.y), go = (x, y, f) => { const l = Math.hypot(x, y) || 1, a = Math.atan2(y / l, x / l) + rand(-.28, .28); push(m, Math.cos(a), Math.sin(a), f); };
    const b = S.bottle; if (b && d < b.half + 2) { let q = (Math.atan2(m.y, m.x) - b.a) * b.sign % Math.PI; if (q < 0) q += Math.PI; if (q < Math.abs(b.w) * .6 && Math.random() < .4) return brace(m); }
    const w = S.paw; if (w && !w.struck && Math.random() < .6) { const side = m.x * -w.dy + m.y * w.dx - w.off; if (Math.abs(side) < 2.6) { const q = Math.sign(side || 1) * (d > S.radius * .6 ? Math.sign(-(m.x * -w.dy + m.y * w.dx) * (side || 1)) || 1 : 1); return go(-w.dy * q, w.dx * q, .1); } }
    const e = edge(m.x + m.vx * .3, m.y + m.vy * .3); if (e.d > -Math.min(2.6, S.radius * .3)) return go(-e.nx, -e.ny, .05);
    const it = S.items.find(i => i.h < 4 && Math.hypot(i.x - m.x, i.y - m.y) < 5); if (it && Math.random() < .5) return go(it.x - m.x, it.y - m.y, .05);
    if (Math.random() < .12) return brace(m);
    const foes = alive().filter(o => o !== m).sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y)), foe = foes[0]?.player && S.solo && Math.random() < .5 ? pick(foes) : Math.random() < .7 ? foes[0] : pick(foes); // на одного человека всей толпой не лезут
    if (!foe) return;
    if (S.bomb && S.bomb.id === foe.id) return go(m.x - foe.x - m.x * .5, m.y - foe.y - m.y * .5, 0); go(foe.x - m.x, foe.y - m.y, rand(0, .45));
  }

  /* ---------- время ---------- */
  function shrink() {
    const at = S.ring < S.last ? N.SHRINK_FROM + S.ring * N.SHRINK_EVERY : N.LAST_CALL, left = at - S.time;
    if (left > 0) { const was = S.cracking; S.cracking = left < N.SHRINK_WARN ? 1 - left / N.SHRINK_WARN : 0; if (!was && S.cracking) event({ type: 'crack' }); return; }
    S.ring++; S.cracking = 0; S.radius = at === N.LAST_CALL ? 0 : N.RINGS[S.ring]; if (!S.radius) S.ring = N.RINGS.length; if (!S.radius) for (const m of S.mugs) { m.spare = 0; m.back = 0; m.air = false; } event({ type: 'ring' });
  }
  function fence(m) { // бортики катка
    const d = Math.hypot(m.x, m.y), most = N.TABLE - m.r * .8; if (d < most || m.boom) return; const a = Math.atan2(m.y, m.x); if (d > N.TABLE + .3 || !place().walls.some(([at, half]) => Math.abs(Math.atan2(Math.sin(a - at), Math.cos(a - at))) < half)) return;
    const nx = m.x / d, ny = m.y / d, v = m.vx * nx + m.vy * ny; m.x = nx * most; m.y = ny * most; if (v > 0) { m.vx -= 1.75 * v * nx; m.vy -= 1.75 * v * ny; if (v > 3) { m.player?.vibrate(40); event({ type: 'hit', a: m.id, v, x: nx * N.TABLE, y: ny * N.TABLE, thud: true }); } }
  }
  function step(dt) {
    const live = S.phase === 'play', rub = live ? Math.min(S.rule.wet ? N.GRIP_WET : N.GRIP, place().grip ?? 9) : 6, grip = Math.exp(-rub * dt), slip = Math.exp(-Math.min(rub, .8) * dt);
    if (live) { if (S.bottle) spin(S.bottle, dt); if (S.rule.cat) cat(dt); if (S.rule.bomb) fuse(dt); rain(dt); }
    for (const m of S.mugs) {
      if (m.back > 0 && live && (m.back -= dt) <= 0) { m.back = 0; refill(m); }
      if (m.air) { m.fall += 40 * dt; m.h -= m.fall * dt; if (m.h <= 0) { m.h = 0; m.air = false; m.brace = 1; event({ type: 'land', id: m.id, x: m.x, y: m.y }); } continue; }
      if (m.out) { if (m.smashed) continue; m.fall += 34 * dt; m.h -= m.fall * dt; m.x += m.vx * dt; m.y += m.vy * dt; if (m.h < N.FLOOR) { m.smashed = true; event({ type: 'smash', id: m.id, x: m.x, y: m.y }); } continue; }
      m.cool = Math.max(0, m.cool - dt); m.brace = Math.max(0, m.brace - dt); m.braceCool = Math.max(0, m.braceCool - dt);
      if (live) { if (m.want && !m.cool) push(m, m.want.dx, m.want.dy, m.want.power); if (m.aim) { m.aim.t += dt; m.charge = Math.min(1, m.aim.t / N.CHARGE); } for (const k of ['big', 'pepper', 'ice', 'swirl']) m[k] = Math.max(0, m[k] - dt); m.r += ((m.big > 0 ? N.BIG : N.MUG) - m.r) * (1 - Math.exp(-dt * 9)); if (!m.player) think(m, dt); if (!m.brace) { m.vx += S.tilt.x * dt; m.vy += S.tilt.y * dt; } }
      const f = m.brace > 0 ? Math.exp(-9 * dt) : m.boom && live ? 1 : m.ice > 0 && live ? slip : grip; m.vx *= f; m.vy *= f; const v = Math.hypot(m.vx, m.vy), top = m.boom ? 30 : N.TOP_SPEED; if (v > top) { m.vx *= top / v; m.vy *= top / v; } m.x += m.vx * dt; m.y += m.vy * dt;
    }
    const list = alive(); if (S.phase !== 'intro') for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) clash(list[i], list[j]);
    if (live && S.ring === 0 && place().walls) for (const m of list) fence(m);
    for (const m of list) {
      const e = edge(m.x, m.y); if (!live) { if (e.d > -.7 && S.radius) { m.x -= e.nx * (e.d + .7); m.y -= e.ny * (e.d + .7); m.vx = m.vy = 0; } m.lean = 0; continue; } // раунд решён: с края никто уже не съедет
      if (!S.radius || e.d > N.EDGE) { drop(m, e); continue; }
      m.lean = Math.max(0, e.d / N.EDGE); m.nx = e.nx; m.ny = e.ny; if (e.d > 0 && !m.boom) { m.vx += e.nx * 7 * dt; m.vy += e.ny * 7 * dt; } // свесилась: тянет вниз, но ещё можно отскочить
    }
    for (const n of S.nuts) { n.x += n.vx * dt; n.y += n.vy * dt; if (Math.hypot(n.x, n.y) > 17) n.gone = true; for (const m of list) { if (n.gone || m.out || Math.hypot(m.x - n.x, m.y - n.y) > m.r + .4) continue; n.gone = true; const k = N.NUT_HIT / N.NUT_SPEED / (m.brace > 0 ? 5 : 1); m.vx += n.vx * k; m.vy += n.vy * k; m.last = { id: n.by, t: S.time }; m.player?.vibrate(40); event({ type: 'nut', x: n.x, y: n.y, id: m.id }); } } S.nuts = S.nuts.filter(n => !n.gone);
    if (live) check();
  }
  function tick(dt) {
    if (!dt || S.phase === 'idle' || S.phase === 'end') return;
    if (S.phase === 'choose') { if ((S.left -= dt) <= 0) chosen(); return; } mouse();
    if (S.phase === 'intro' && (S.left -= dt) <= 0) { S.phase = 'play'; event({ type: 'go' }); }
    if (S.phase === 'over' && (S.left -= dt) <= 0) return next();
    if (S.slow > 0) { S.slow -= dt; dt *= .3; } for (const h of S.hands.values()) if (h.aim) h.aim.t += dt;
    if (S.phase === 'play') { S.time += dt; shrink(); const amp = S.rule.sway ? Math.min(N.SWAY_TOP, N.SWAY_FROM + S.time * N.SWAY_UP) : place().sway ?? 0, a = S.turn + S.time * .75; S.tilt = { x: Math.cos(a) * amp, y: Math.sin(a) * amp }; } else S.tilt = { x: S.tilt.x * .95, y: S.tilt.y * .95 };
    const hands = [...S.hands.values()]; for (const h of hands) { h.cool = Math.max(0, h.cool - dt); h.a += .2 * dt; for (const o of hands) { if (o === h) continue; const d = Math.atan2(Math.sin(h.a - o.a), Math.cos(h.a - o.a)); if (Math.abs(d) < .36) h.a += (Math.sign(d) || 1) * dt * .9; } }
    for (let i = 0; i < 4; i++) step(dt / 4);
  }
  lay(); for (const p of Pult.players) hand(p, true); Pult.on('start', choose);
  return { S, tick, score };
}
