// «За Догоном»: звуки чиха, золотого зуба, люльки с воротом, дрезины и стекла. Подключение, источники записей и как что поменять: ZVUK.md.
//   const zvuk = makeZvuk();                   один раз. Ждать не надо: файлы догрузятся сами, нет файла: просто тишина
//   zvuk.step(seats, watched(), dt, eye.yaw);  каждый кадр после stepAll, когда новости уже лежат в s.events
//   zvuk.things(level.points.list, men, dt, eye.yaw);  сразу следом: люлька и дрезина. Их новости (d.news) забирает сама
//   zvuk.glass(level.things, men, dt, eye.yaw);  после рисования кадра: стекло лопнуло, осколки, хруст. Новости (things.glass.news) забирает сама
//   zvuk.world(level, men, dt, eye.yaw);       там же, после рисования: всё живое вокруг: бельё, большая стирка, бусы, газеты, подушки, лампа на цепи, гирлянда, вода, водяные шары, большое перо, газета домиком, мыльный угол, бутылка колы, скалка в тесте, мука, картонная коробка, пылесос в зале, чих в целое стекло, плёнка на коробке. Новые вещи добавляются сюда же, строка в main.js одна
//   zvuk.quiet();                              пауза или конец партии: длинные звуки замолкают
// seats: [{ hero, events }]. Слышно обоих дедов, и бота тоже: чем дальше от людей, тем тише.
const { abs, cos, floor, hypot, max, min, sin, PI, SQRT2 } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), mix = (a, b, k) => a + (b - a) * k, smooth = k => (k = clamp(k)) * k * (3 - 2 * k);
const ECHO = .5, SPIN = [9, 14.5], ALL = { near: 1, side: 0 }; // SPIN: седой крутит зуб, радиан в секунду, сначала и через полсекунды
const HERE = new URL('./zvuki/', import.meta.url).href;
// Громкость каждого файла. Записи в файлах почти на полную, здесь они подогнаны друг к другу и к старым звукам игры
export const VOLUME = {
  cel: .252, nyuh: .148, a1: .209, a2: .222, a3: .242, a4: .279, a5: .307, a6: .332, a7: .38, aah: .43, // чих
  'vdoh-1a': .398, 'vdoh-1b': .666, 'vdoh-2a': .666, 'vdoh-2b': .488, 'vdoh-3a': .299, 'vdoh-3b': .466,
  'chih-1a': .348, 'chih-1b': .398, 'chih-2a': .557, 'chih-2b': .613, 'chih-3a': .597, 'chih-3b': .529, gul: .243, struya: .207, vzlet: .27,
  pero: .113, shchekotka: .078, sverbit: .119, polnyy: .105, shmyg: .201, 'pchhi-1': .408, 'pchhi-2': .386, 'pchhi-3': .279, sdulo: .189,
  rip: .209, natuga: .166, yank: .457, ay: .246, lasso: .205, kinul: .373, katushka: .139, mimo: .449, poymal: .336, vstavil: .188, otcepil: .399, otpustil: .317, // зуб
  'kus-kryuk': .442, 'kus-predmet': .636, 'kus-shtany': .758, ukusili: .773, uy: .409, 'k-kryuku': .348, kachnulsya: .152, perehvat: .266, 'o-stenu': .743,
  natyanul: .317, predel: .26, skripit: .24, gudit: .143, lopnula: .68, 'v-lob': .648, oy: .368, klin: .654, 'klin-von': .62, 'most-edet': .42, 'most-leg': .676,
  'treshch-1': .431, 'treshch-2': .427, 'treshch-3': .445, 'treshch-4': .39, 'baraban-1': .253, 'baraban-2': .259, priehali: .738, opustilas: .527, // ворот и люлька
  'kachnul-1': .225, 'kachnul-2': .218, upor: .289, takt: .245, 'styk-1': .427, 'styk-2': .363, 'styk-3': .509, kolesa: .308, tormoz: .18, vzletela: .363, sela: .638, razbilas: 1.053, // дрезина
  shvatil: .398, brosil: .419, gluho: .477, // взялся, отпустил, давит зря
  'okno-1': .71, 'okno-2': .327, 'okno-3': .404, 'okno-4': .729, 'pol-1': .454, 'pol-2': .616, 'butylka-1': .61, 'butylka-2': .222, 'butylka-3': .349, 'butylka-4': .346, 'obratno-1': .529, 'obratno-2': .256, 'tresk-1': .345, 'tresk-2': .276, 'tresk-3': .275, 'tresk-4': .328, // стекло
  'dzyn-1': .345, 'dzyn-2': .269, 'dzyn-3': .197, 'dzyn-4': .162, 'dzyn-5': .204, 'dzyn-6': .277, 'dzyn-7': .325, 'dzyn-8': .251, 'dzyn-9': .166, 'dzyn-10': .313, 'dzyn-11': .264, 'dzyn-12': .268, // осколки от крупного к мелкому
  'hrust-1': .218, 'hrust-2': .295, 'hrust-3': .211, 'hrust-4': .303, 'tselaya-1': .332, 'tselaya-2': .519, 'tselaya-3': .33, // хруст под ногами, целая бутылка стукнулась
  shelest: .157, polosh: .374, 'hlop-1': .386, 'hlop-2': .5, 'hlop-3': .42, 'shursh-1': .308, 'shursh-2': .314, 'shursh-3': .419, 'sorval-1': .257, 'sorval-2': .293, 'pin-1': .612, 'pin-2': .464, 'pin-3': .553, 'pin-4': .362, povisla: .525, legla: .38, // бельё на верёвках, прищепки
  'uh-1': .64, 'uh-2': .633, 'uh-3': .555, 'nosok-1': .586, 'nosok-2': .498, 'nosok-3': .482, 'verevka-1': .219, 'verevka-2': .297, 'verevka-3': .442, // большая стирка: полотенце, носок, верёвка под грузом
  'bultyh-1': .344, 'bultyh-2': .338, 'bultyh-3': .474, 'chmok-1': .387, 'chmok-2': .426, 'chmok-3': .394, 'chmok-4': .387, 'tolk-1': .478, 'tolk-2': .367, 'tolk-3': .42, 'razlet-1': .386, 'razlet-2': .329, 'razlet-3': .414, // вода в размер дедов: капля с носка, шары слились, дед пнул, лужица разлетелась
  'vzmah-1': .287, 'vzmah-2': .369, 'vzmah-3': .405, 'gazeta-1': .667, 'gazeta-2': .605, 'gazeta-3': .507, 'gazeta-4': .753, gazshum: .471, // большое перо и газета домиком
  'chpok-1': .307, 'chpok-2': .268, 'chpok-3': .343, 'chpok-4': .397, 'puf-1': .526, 'puf-2': .748, 'puf-3': .601, 'vyduv-1': .391, 'vyduv-2': .357, 'vyduv-3': .285, 'prilip-1': .251, 'prilip-2': .212, 'slilis-1': .205, 'slilis-2': .214, 'sel-1': .251, 'sel-2': .184, plenka: .154, 'pena-1': .528, 'pena-2': .437, 'pena-3': .403, 'poehal-1': .344, 'poehal-2': .262, 'bryak-1': .579, 'bryak-2': .614, skolzit: .443, pisk: .125, // мыльный угол: пузырь лопнул, выдулся, слиплись, стали одним, сел на воду, плёнка, пена, кусок мыла едет
  'kola-shlep-1': .752, 'kola-shlep-2': .785, 'kola-shlep-3': .722, 'kola-otskok-1': .629, 'kola-otskok-2': .827, 'kola-otskok-3': .807, 'kola-otskok-4': .656, 'kola-sorval-1': .486, 'kola-sorval-2': .469, 'kola-skrip-1': .793, 'kola-skrip-2': .723, 'kola-skrip-3': .785, 'kola-skrip-4': .61, 'kola-plesk-1': .813, 'kola-plesk-2': .675, 'kola-plesk-3': .755, 'kola-plesk-4': .584, 'kola-bulk-1': .454, 'kola-bulk-2': .647, 'kola-bulk-3': .46, 'kola-bulk-4': .588, 'kola-pena-1': .605, 'kola-pena-2': .482, 'kola-katit': .69, // бутылка колы: шлёпнулась на пол, подскочила, перевалила через край, мнётся, плещет, булькает, лужа шипит, катится
  'testo-lopnul-1': .688, 'testo-lopnul-2': .718, 'testo-lopnul-3': .594, 'testo-lopnul-4': .602, 'testo-lopnul-5': .868, 'testo-prilip-1': .719, 'testo-prilip-2': .583, 'testo-chvak-1': .436, 'testo-chvak-2': .569, 'testo-chvak-3': .526, 'testo-chvak-4': .469, 'testo-chvak-5': .657, 'testo-chvak-6': .638, 'testo-otlip-1': .77, 'testo-otlip-2': .61, 'testo-otlip-3': .748, 'testo-otlip-4': .56, 'testo-legla-1': .459, 'testo-legla-2': .544, 'testo-legla-3': .577, 'testo-legla-4': .513, 'testo-tyanet': 1.019, 'skalka-katit': .42, // скалка в тесте: лопнуло, прилипло, нога вмялась, отлипла, лепёшку придавило, тянется, скалка катится
  'muka-boom-1': .568, 'muka-boom-2': .575, 'muka-boom-3': .585, 'muka-shag-1': .539, 'muka-shag-2': .282, 'muka-shag-3': .338, 'muka-shag-4': .678, 'muka-shag-5': .407, 'muka-shag-6': .625, 'muka-shag-7': .586, 'muka-shag-8': .746, // мука: прыгнули в кучу, шаг
  'karton-probil-1': .577, 'karton-probil-2': .647, 'karton-probil-3': .657, 'karton-boom-1': .722, 'karton-boom-2': .712, 'karton-boom-3': .698, 'karton-shag-1': .285, 'karton-shag-2': .213, 'karton-shag-3': .345, 'karton-shag-4': .339, 'karton-shag-5': .278, 'karton-shag-6': .267, 'karton-shag-7': .223, 'karton-shag-8': .224, // картонная коробка: крышку пробили, на неё упали, шаг
  busy: .319, 'busina-1': .277, 'busina-2': .157, 'busina-3': .253, 'busina-4': .247, 'bumaga-1': .212, 'bumaga-2': .345, 'bumaga-3': .398, 'bumaga-4': .35, 'podushka-1': .576, 'podushka-2': .596, 'podushka-3': .452, // бусы, газеты, подушка с пухом
  'cep-1': .508, 'cep-2': .409, 'cep-3': .576, 'cep-4': .5, 'zveno-1': .246, 'zveno-2': .23, 'lampochka-1': .226, 'lampochka-2': .251, 'lampochka-3': .215, // лампа на цепи, гирлянда
  'vsplesk-1': .547, 'vsplesk-2': .782, 'vsplesk-3': .803, 'plyuh-1': .668, 'plyuh-2': .565, 'plyuh-3': .597, 'shlep-1': .332, 'shlep-2': .671, 'shlep-3': .593, 'shlep-4': .548, 'mokro-1': .234, 'mokro-2': .236, 'mokro-3': .276, 'mokro-4': .249, 'kap-1': .178, 'kap-2': .158, 'kap-3': .155, 'prolil-1': .253, 'prolil-2': .487, 'prolil-3': .271, // вода: удар в лужу, плюх, шаги, капля, пролилось
  'zalyapal-1': .704, 'zalyapal-2': .73, // чих в целое стекло
  'robot-gul': .212, 'robot-voy': .365, 'robot-zametil': .313, 'robot-glotok': .599, 'robot-upustil': .28, 'robot-podbrosil': .564, // пылесос в зале
  'plyonka-hlop-1': .653, 'plyonka-hlop-2': .691, 'plyonka-hlop-3': .646, 'plyonka-tresk-1': .401, 'plyonka-tresk-2': .383, 'plyonka-tresk-3': .484, 'plyonka-skrip-1': .233, 'plyonka-skrip-2': .367, 'plyonka-skrip-3': .267, 'plyonka-skrip-4': .295, 'plyonka-shurh-1': .194, 'plyonka-shurh-2': .207, 'plyonka-shurh-3': .176, 'plyonka-shurh-4': .228, // плёнка на коробке: наступили, лопнула, побежал разрыв, лоскут качнулся
};
// Длинные звуки: длина петли в секундах. В файле их три подряд, крутится средняя
export const LOOP = { shchekotka: 1.6, katushka: 1, gudit: 1, skripit: 2.4, kolesa: 1.6, polosh: 2.4, shelest: 2.4, busy: 3.2, gazshum: 2.4, skolzit: 2.4, pisk: 2.4, 'kola-katit': 2.8, 'testo-tyanet': 2.4, 'skalka-katit': 2.8, 'robot-gul': 1.6, 'robot-voy': 1.2 };

export function makeZvuk({ rnd = Math.random } = {}) {
  const files = {}, voices = new WeakMap(), last = {}, said = {}; let bus = null, hush = null, roll = null;
  const about = k => 1 + (rnd() * 2 - 1) * k; // чуть иначе каждый раз
  const other = (key, list) => { let i = floor(rnd() * list.length); if (i === last[key]) i = (i + 1) % list.length; last[key] = i; return list[i]; };
  const fresh = key => { const t = Pult.audio.context.currentTime; if (t - (last[key] ?? -9) < .3) return false; last[key] = t; return true; }; // событие пришло обоим дедам, а звук один
  const often = (key, k) => { if (said[key] && rnd() > k) return false; return said[key] = true; }; // первый раз всегда, потом иногда: иначе вскрики надоедят

  /* ---------- файлы ---------- */
  // У mp3 в начале тишина, у каждого браузера своя: ищем, где звук начался на самом деле
  function cut(name, buffer) {
    const d = buffer.getChannelData(0), r = buffer.sampleRate; let i = 0; while (i < d.length && abs(d[i]) < .003) i++; const from = max(0, i / r - .001), loop = LOOP[name];
    return loop ? { buffer, a: from + loop * .6, b: from + loop * 1.6 } : { buffer, a: from };
  }
  const ready = Promise.all(Object.keys(VOLUME).map(async name => { try { files[name] = cut(name, await Pult.audio.load(`${HERE}${name}.mp3`)); } catch (e) { console.error('нет звука:', name, e); } })).then(() => { out(); wind(); }); // эхо и ветер считаются заранее: иначе первый чих подвесит кадр

  /* ---------- выход ---------- */
  function out() {
    if (bus) return bus; const { context, sounds } = Pult.audio, dry = new GainNode(context, { gain: SQRT2 }), n = floor(context.sampleRate * 1.1), wet = new AudioBuffer({ length: n, sampleRate: context.sampleRate }), d = wet.getChannelData(0); dry.connect(sounds);
    // Эхо двора: четыре отражения от стен, каждое тише, глуше и размытее прошлого. Первое приходит, когда сам чих уже кончился
    for (const [at, k, soft, wide] of [[.27, .5, .6, .006], [.41, .34, .42, .012], [.6, .2, .28, .022], [.83, .11, .18, .04]]) { let v = 0; const a = floor(at * context.sampleRate), l = floor(wide * 4 * context.sampleRate), q = k / Math.sqrt(wide * context.sampleRate * .5); for (let i = 0; i < l && a + i < n; i++) { v += ((rnd() * 2 - 1) * Math.exp(-i / wide / context.sampleRate) - v) * soft; d[a + i] += v * q / Math.sqrt(soft); } }
    const echo = new ConvolverNode(context, { buffer: wet, disableNormalization: true }); echo.connect(dry); return bus = { dry, echo };
  }
  const running = () => Pult.audio.context.state === 'running'; // звук ещё не разрешён или пауза: не копим, иначе потом всё грянет разом

  // Короткий звук. wait: через сколько секунд, echo: сколько отдать эху, shake: можно дрожать. duck: с мига at играет тише в k раз
  function one(name, v, { gain = 1, rate = 1, wait = 0, echo = 0, shake = false } = {}) {
    const f = files[name]; if (!f || !running()) return null; const { context } = Pult.audio, { dry, echo: yard } = out(), t = context.currentTime + wait, loud = VOLUME[name] * gain * v.near, g = new GainNode(context, { gain: loud }), p = new StereoPannerNode(context, { pan: v.side }), s = new AudioBufferSourceNode(context, { buffer: f.buffer, playbackRate: rate }), long = (f.buffer.duration - f.a) / rate, extra = [];
    s.connect(g).connect(p).connect(dry); if (echo) { const e = new GainNode(context, { gain: echo }); p.connect(e).connect(yard); extra.push(e); }
    let tremble = null; if (shake) { const o = new OscillatorNode(context, { frequency: 9 + rnd() * 3 }), deep = new GainNode(context, { gain: 0 }), high = new GainNode(context, { gain: 0 }); o.connect(deep).connect(g.gain); o.connect(high).connect(s.playbackRate); o.start(t); o.stop(t + long + .05); tremble = k => { const now = context.currentTime; deep.gain.setTargetAtTime(loud * .4 * k, now, .02); high.gain.setTargetAtTime(rate * .035 * k, now, .02); }; extra.push(deep, high); }
    s.start(t, f.a); s.onended = () => [g, p, ...extra].forEach(q => q.disconnect());
    return { tremble, at: t, until: t + long, duck(k, at) { if (at < this.until) g.gain.setTargetAtTime(loud * k, max(at, context.currentTime), .035); }, stop(fade = .03) { const now = context.currentTime; if (now >= this.until) return; g.gain.cancelScheduledValues(now); g.gain.setTargetAtTime(0, now, fade / 3); s.stop(now + fade * 1.7); tremble?.(0); } };
  }
  // Голос у деда один: новый вскрик обрывает прошлый
  const speak = (v, name, how) => { v.mouth?.stop(.03); return v.mouth = one(name, v, how); };

  // Длинный звук: заводится, когда стало громче нуля, и сам гаснет через полсекунды тишины. band: это шум ветра, pitch тогда в герцах
  function long(v, name, band = 0) {
    let on = null, was = 0, tuned = 0, heard = 0;
    return (level, pitch = 1, soft = .05) => {
      const f = band ? wind() : files[name]; if (!f || !on && (level < .003 || !running())) return; const { context } = Pult.audio, t = context.currentTime; level *= v.near;
      if (!on) { const s = new AudioBufferSourceNode(context, { buffer: f.buffer, loop: true, loopStart: f.a, loopEnd: f.b, playbackRate: band ? 1 : pitch }), g = new GainNode(context, { gain: 0 }), p = new StereoPannerNode(context, { pan: v.side }), q = band ? new BiquadFilterNode(context, { type: 'bandpass', Q: band, frequency: pitch }) : null; (q ? s.connect(q) : s).connect(g).connect(p).connect(out().dry); s.start(t, mix(f.a, f.b, rnd())); on = { s, g, p, q }; was = 0; tuned = pitch; }
      if (abs(level - was) > .02 * max(level, was, .02)) { on.g.gain.setTargetAtTime(level * (band ? 1 : VOLUME[name]), t, soft); was = level; }
      if (abs(pitch / tuned - 1) > .004) { (on.q ? on.q.frequency : on.s.playbackRate).setTargetAtTime(pitch, t, .04); tuned = pitch; }
      on.p.pan.value = v.side; if (level >= .003) heard = t; else if (t - heard > .5) { on.s.stop(); on.p.disconnect(); on = null; }
    };
  }
  function wind() { if (hush) return hush; const r = Pult.audio.context.sampleRate, buffer = new AudioBuffer({ length: r * 3, sampleRate: r }), d = buffer.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1; return hush = { buffer, a: 0, b: 3 }; }

  const born = () => { const v = { near: 1, side: 0, loops: ['shchekotka', 'nose', 'katushka', 'gudit', 'skripit', 'air'], mouth: null, gasp: 0, puffs: 0, tickling: false, since: 9, force: 0, take: null, click: null, rip: null, turn: null, grip: 0, peak: 0 }; for (const n of ['shchekotka', 'katushka', 'gudit', 'skripit']) v[n] = long(v, n); v.nose = long(v, 'nose', 14); v.air = long(v, 'air', .9); return v; };
  const voice = o => { if (!voices.has(o)) voices.set(o, born()); return voices.get(o); };

  /* ---------- чих ---------- */
  const size = r => r < .45 ? 1 : r < .8 ? 2 : 3; // слабый, средний, сильный
  function boom(o, v) {
    const r = o.chih?.ready ?? v.force, take = v.take ?? `${size(r)}a`, [low, high] = [[.17, .45], [.45, .8], [.8, 1]][take[0] - 1]; v.take = null; v.mouth?.stop(.012);
    v.mouth = one(`chih-${take}`, v, { gain: mix(.85, 1.1, clamp((r - low) / (high - low))), rate: about(.03), echo: ECHO * r * r });
    one('gul', v, { gain: r ** 1.5, rate: mix(1.3, .9, r), echo: .3 * r }); one('struya', v, { gain: r, rate: mix(1.25, .92, r), wait: .03 });
  }
  const EVENTS = {
    feather(o, v) { v.since = 0; one('pero', v, { rate: about(.05), gain: .75 }); },
    // Прицел любого из дедов поймал цель: щелчок. Напарник и крюк: два, второй выше. Пол под ногами: один пониже. Перо только что появилось: щелчок чуть погодя
    lock(o, v) { const kind = o.chih?.target?.kind ?? o.tooth?.aim?.kind, two = kind === 'mate' || kind === 'hook', wait = v.since < .1 ? .16 : 0; v.click = [one('cel', v, { rate: two ? 1.2 : kind === 'up' ? .8 : 1, wait }), two && one('cel', v, { rate: 1.6, wait: wait + .07 })]; },
    itch(o, v) { one('sverbit', v); }, full(o, v) { one('polnyy', v); speak(v, 'aah', { rate: about(.02), shake: true }); v.gasp = .62; }, // набрал всё: большое «А-А-А!»
    sniff(o, v) { v.mouth?.stop(.05); v.click?.forEach(q => q && q.stop(.01)); if (v.since > .35) one('shmyg', v, { rate: about(.05) }); else one('pero', v, { rate: .85, gain: .5 }); }, // перо часто вылезает случайно, от пальца на бегу: тогда без шмыганья
    inhale(o, v) { const r = v.force = o.chih?.ready ?? 0, n = size(r); v.take = n + other(`chih${n}`, ['a', 'b']); speak(v, `vdoh-${v.take}`, { gain: mix(.8, 1.15, r) }); },
    sneeze: boom, sneezeDown(o, v) { const r = o.chih?.ready ?? v.force; boom(o, v); if (o.vy > 5) one('vzlet', v, { gain: clamp(o.vy / 26, .35, 1), rate: mix(1.15, .95, r), wait: .07 }); },
    flop(o, v) { speak(v, other('flop', ['pchhi-1', 'pchhi-2', 'pchhi-3']), { rate: about(.03) }); },
    blown(o, v) { if (o.held) { speak(v, 'oy', { wait: .02, rate: (o.kind ? 1 : 1.14) * about(.04) })?.duck(0, Pult.audio.context.currentTime + o.held.all - .07); return; } /* тянет пылесос: ойкнул, и крик обрывает глоток */ if (o.struck > .6) { one('o-stenu', v, { rate: about(.05) }); speak(v, 'oy', { wait: .05, rate: about(.05) }); return; } one('sdulo', v, { wait: .12, gain: clamp(hypot(o.vx, o.vz) / 9, .55, 1.1), rate: about(.06) }); if (!o.hang && o.kind === 0 && often('blown', .4)) speak(v, 'oy', { wait: .36, rate: 1.1 }); },

    /* ---------- зуб ---------- */
    rip(o, v) { v.rip = one('rip', v, { rate: o.ground ? 1 : 1.2 }); if (often('rip', .3)) speak(v, 'natuga', { rate: about(.05) }); },
    yank(o, v) { v.rip?.stop(.01); v.rip = null; one('yank', v, { rate: about(.02) }); if (often('yank', .3)) speak(v, 'ay', { wait: .05, rate: about(.05) }); else v.mouth?.stop(.03); },
    throw(o, v) { v.rip?.stop(.01); v.rip = null; one('kinul', v, { rate: about(.04) }); },
    bite(o, v) {
      const z = o.tooth, kg = z?.heavy ?? 0; if (z?.kind === 'hook') { one('kus-kryuk', v, { rate: about(.02), echo: .15 }); if (z.state === 'zip') one('k-kryuku', v, { wait: .03 }); } else if (z?.kind === 'mate') one('kus-shtany', v, { rate: about(.05) }); else one('kus-predmet', v, { rate: (kg < 15 ? 1.15 : kg > 120 ? .86 : 1) * about(.03) });
    },
    miss(o, v) { one('mimo', v, { rate: about(.05) }); }, tug(o, v) { const z = o.tooth; one('natyanul', v, { rate: mix(.95, 1.25, z?.strain ?? 0) * about(.02), gain: mix(.65, 1.1, clamp((z?.heavy ?? 0) / 200)) }); },
    creak(o, v) { const k = o.tooth?.strain ?? 1; one('predel', v, { rate: mix(.85, 1.2, k) * about(.02), gain: mix(.7, 1.1, k) }); }, snap(o, v) { one('lopnula', v, { echo: .15 }); }, bonk(o, v) { one('v-lob', v, { echo: .12 }); speak(v, 'oy', { wait: .07, rate: about(.05) }); },
    drop(o, v) { one('otcepil', v, { rate: about(.04) }); }, letgo(o, v) { one(o.ground ? 'otcepil' : 'otpustil', v, { rate: about(.03) }); }, catch(o, v) { one('poymal', v, { rate: about(.04) }); }, home(o, v) { one('vstavil', v); },
    bitten(o, v) { one('ukusili', v, { rate: about(.04) }); speak(v, 'uy', { wait: .05, rate: about(.05) }); }, bump(o, v) { if (o.hang) one('o-stenu', v, { rate: about(.08) }); },
    // Место для пробы: клин и мост. Событие моста приходит обоим дедам, а звучит он один раз и одинаково громко с обоих берегов
    budge(o, v) { if (o.tooth?.state === 'pull') one('klin', v, { rate: about(.05) }); }, pop(o, v) { one('klin-von', v, { echo: .15 }); },
    unroll() { if (fresh('unroll')) roll = one('most-edet', ALL, { echo: .1 }); }, bridge() { if (fresh('bridge')) { roll?.stop(.04); roll = null; one('most-leg', ALL, { echo: .35 }); } },

    /* ---------- руки на ручке ---------- */
    take(o, v) { one('shvatil', v, { rate: about(.05) }); }, leave(o, v) { one('brosil', v, { rate: about(.05) }); }, clank(o, v) { one('gluho', v, { rate: about(.06) }); },
  };

  // Щекочет, пока палец зажат: сразу шмыгнул носом, потом чем больше набрал, тем выше и чаще «а… а-а… ааа!», тем быстрее перо и тоньше свистит нос. Метка у края: голос дрожит
  function tickle(o, v, dt, t) {
    const c = !o.dead && o.chih?.phase === 'tickle' ? o.chih : null, r = c?.ready ?? 0, q = c?.shake ?? 0; v.since += dt;
    v.shchekotka(c ? mix(.8, 1.2, r) : 0, mix(1, 1.35, r), c ? .05 : .015); v.nose(c?.time > .3 ? mix(.15, .4, r) : 0, mix(420, 1050, r) * (1 + .05 * q * sin(t * 57)), c ? .04 : .015);
    if (!c) { if (v.tickling && !v.take && !['flop', 'sneeze'].includes(o.chih?.phase)) v.mouth?.stop(.06); v.tickling = false; return; } // перестал без чиха: замолчал
    if (!v.tickling) { v.tickling = true; v.gasp = .14; v.puffs = 0; } v.gasp -= dt; if (v.gasp <= 0 && !v.puffs++) { speak(v, 'nyuh', { rate: about(.04) }); v.gasp = .44; } else if (v.gasp <= 0) { speak(v, `a${1 + clamp(Math.round(r * 6 + rnd() * .8 - .4), 0, 6)}`, { rate: about(.025), gain: about(.1), shake: true }); v.gasp = mix(.62, .33, r) * about(.1); } v.mouth?.tremble?.(q);
  }

  // Нитка: лассо свистит на каждом обороте, катушка трещит, нитка скрипит под грузом и поёт перед тем, как лопнуть
  function thread(o, v, dt) {
    const z = o.dead ? null : o.tooth, s = z?.state, pull = s === 'pull' ? z : null, hang = s === 'hang'; if (v.rip && s !== 'out') { v.rip.stop(.05); v.rip = null; v.mouth?.stop(.05); } // передумал, не выдрав
    // Свистит, когда зуб пролетает ближе всего к камере. Угол считается так же, как в anim-sedoy.js (whirl), там же и скорость
    if (s === 'aim') { const fresh = v.turn === null, w = at => mix(...SPIN, smooth((at - .05) / .45)); v.turn = fresh ? 1.1 : v.turn + dt * w(z.time); if (fresh || v.turn > 7.26) { if (!fresh) v.turn -= 2 * PI; one('lasso', v, { rate: w(z.time + .2) / 13.66 * about(.03) }); } } else v.turn = null;
    v.katushka(s === 'fly' ? 1 : s === 'back' ? .8 : hang && z.climb < -.1 ? -z.climb * .7 : 0, s === 'fly' ? 1.4 : s === 'back' ? 1.7 : .9, .012);
    const fast = hypot(o.vx, o.vy, o.vz), flat = hypot(o.vx, o.vz); v.skripit(pull ? pull.effort * mix(.25, 1, max(pull.stuck, clamp(pull.heavy / 250))) : hang ? .18 * clamp(fast / 9) : 0, mix(.85, 1.2, pull?.strain ?? 0), s === 'back' ? .008 : .05); v.gudit(pull ? pull.strain ** 1.4 : 0, mix(.7, 1.9, pull?.strain ?? 0), s === 'back' ? .008 : .04);
    if (hang && z.climb > .3) { v.grip -= dt; if (v.grip <= 0) { one('perehvat', v, { rate: about(.07) }); v.grip = .34; } } else v.grip = .06;
    if (hang) { v.peak = max(v.peak, flat); if (v.peak > 1.6 && flat < v.peak * .3) { one('kachnulsya', v, { gain: clamp(v.peak / 8, .3, 1.2), rate: about(.08) }); v.peak = 0; } if (!v.peak && flat > 1.2) v.peak = flat; } else v.peak = 0; // край дуги: нитка скрипнула
    const fly = !o.ground && !o.dead && (o.hang || o.loose > 0 || o.chih?.fly); v.air(fly ? .16 * clamp((fast - 3) / 17) ** 1.4 : 0, mix(280, 1000, clamp(fast / 24)), .08); // ветер в ушах
  }

  function step(seats, men, dt, yaw = null) {
    if (!running()) return; const t = Pult.audio.context.currentTime;
    for (const { hero: o, events, side = 0 } of seats) try {
      const v = voice(o); let far = Infinity; for (const m of men) { const x = o.x - m.x, z = o.z - m.z, d = hypot(x, z); if (d < far) { far = d; v.side = yaw === null ? side * .5 : clamp((x * cos(yaw) - z * sin(yaw)) / 14, -.6, .6); } } v.near = (men.length ? 1 / (1 + far / 9) : 1) * (side ? .765 : 1); // side: экран пополам, -1 левая половина, 1 правая. Своя колонка играет как для одного, чужая тише в два с половиной раза
      for (const e of events) if (Object.hasOwn(EVENTS, e)) EVENTS[e](o, v); tickle(o, v, dt, t); thread(o, v, dt); known.add(v);
    } catch (e) { if (!last.bad) console.error('звук чиха и зуба:', e); last.bad = true; } // из-за звука игра не встанет
  }
  /* ---------- люлька с воротом и дрезина ---------- */
  const TOOTH = PI / 4, RAIL = 5, AXLE = 1.05, SONG = [-5, 4, 4, 2, 4, 0, -5, -5, -5, 4, 4, 5, 2, 7, -5, -3, -3, 5, 5, 4, 2, 0, -5, 4, 4, 2, 4, 0], CLICKS = [1, 2, 3, 4].map(i => `treshch-${i}`), JOINTS = [1, 2, 3].map(i => `styk-${i}`); // собачка щёлкает восемь раз за оборот; стык рельсов каждые 5 клеток, до оси от середины дрезины 1.05. SONG: «В лесу родилась ёлочка» (мелодия Л. Бекмана, 1905, свободна), в полутонах от «до», по ноте на каждый толчок в такт
  // Когда за этот кадр прошли через кратное step: звук ложится в своё время, а не на начало кадра, и на скорости ритм не дрожит
  function marks(a, b, step, dt, play) { const from = floor(a / step), n = floor(b / step) - from; for (let i = 0; i < min(4, abs(n)); i++) { const m = n > 0 ? from + 1 + i : from - i; play(dt * clamp((m * step - a) / (b - a)), m); } }
  // Где вещь слышно. Экран один: по камере. Пополам: с той половины, чей дед ближе, поровну обоим: посередине
  function hear(v, p, men, yaw) {
    const far = m => hypot(p.x - m.x, p.z - m.z, p.y - (m.y ?? p.y)); let near = 0;
    if (yaw === null && men.length > 1) { const [a, b] = men.map(far), lean = clamp(1.5 * (a - b) / (a + b + .5), -1, 1); near = mix(1, .765, abs(lean)) / (1 + min(a, b) / 9); v.side = lean * .5; }
    else for (const m of men) { const k = 1 / (1 + far(m) / 9), x = p.x - m.x, z = p.z - m.z, a = yaw ?? 0; if (k > near) { near = k; v.side = clamp((x * cos(a) - z * sin(a)) / 14, -.6, .6); } }
    v.near = near * smooth((near - .1) / .05); // дальше восьмидесяти клеток не слышно совсем
  }
  const push = (d, v, k) => one(other('push', ['kachnul-1', 'kachnul-2']), v, { rate: (d.goal > 0 ? 1.05 : .95) * mix(.94, 1.1, k) * about(.02) });
  const DO = {
    top(d, v) { one('priehali', v, { echo: .12 }); }, down(d, v) { one('opustilas', v, { rate: about(.04) }); },
    // Толчок: туда и обратно чуть разной высоты, на ходу выше. Ровно в такт: ещё и следующая нота песни. Мимо такта: просто толчок, песня ждёт. Встали надолго: с начала
    pump: push, beat(d, v, k) { push(d, v, k); one('takt', v, { rate: 2 ** (SONG[v.run++ % SONG.length] / 12) }); },
    hop(d, v, k) { one('vzletela', v, { gain: mix(.6, 1.15, k), rate: mix(.88, 1.08, k) }); }, clack(d, v) { one('sela', v, { gain: clamp(-v.fall / 9, .55, 1.15), rate: about(.03), echo: .12 }); }, wreck(d, v) { one('razbilas', v, { echo: .3 }); },
  };
  const KIND = {
    // Ворот: трещотка по углу, чем выше люлька, тем выше щелчки. Барабан скрипит дважды за оборот. Пустая едет вниз: одна трещотка
    vorot(d, v, news, dt) {
      const a = v.phase ?? d.phase, fast = abs(d.rate), empty = d.left > 0; v.phase = d.phase;
      marks(a, d.phase, TOOTH, dt, wait => one(other('click', CLICKS), v, { gain: (empty ? .65 : 1) * mix(1.1, .6, clamp(fast / 16)), rate: mix(.92, 1.22, clamp((d.y - d.y0) / (d.y1 - d.y0))) * about(.03), wait }));
      if (!empty) marks(a, d.phase, PI, dt, (wait, m) => (fast < 9 || m % 2) && one(m % 2 ? 'baraban-2' : 'baraban-1', v, { gain: (d.rate > 0 ? 1 : .5) * mix(1, .55, clamp((fast - 8) / 12)), rate: mix(.88, 1.1, clamp(fast / 15)) * about(.03), wait }));
      if (d.stuck && !v.stuck && !news.includes('top')) one('upor', v, { rate: .85 }); v.stuck = d.stuck; // крутит, а дальше некуда
      for (const n of news) DO[n]?.(d, v);
    },
    // Дрезина: «ту-дух» на стыках, двумя осями, всё чаще с ходом, и гул колёс. В полёте колёса молчат, только ветер
    kachalka(d, v, news, dt) {
      const a = v.wheel ?? d.wheel, fast = abs(d.fly ? d.fly.v : d.v), k = clamp(fast / 16), roll = !d.fly && !d.back && !d.crash; v.wheel = d.wheel;
      if (roll) for (const s of [AXLE, -AXLE]) marks(a + s, d.wheel + s, RAIL, dt, wait => one(other('joint', JOINTS), v, { gain: mix(.4, 1.3, k), rate: mix(.9, 1.1, k) * (s > 0 ? 1.03 : .95) * about(.02), wait }));
      v.kolesa(roll ? k ** .9 : 0, mix(.8, 1.3, k), roll ? .07 : .02); v.air(d.back || d.crash ? 0 : (d.fly ? .2 : .13) * clamp((fast - 5) / 13) ** 1.4, mix(300, 900, k), .08);
      if (roll && v.r !== undefined && d.r === d.goal && v.r !== d.r) one('upor', v, { gain: d.slow ? .7 : 1, rate: (d.r > 0 ? 1.05 : .96) * about(.02) }); // ручка дошла до упора: пора давить тому, у кого она наверху
      if (roll && d.slow && !v.slow) one('baraban-2', v, { gain: .35, rate: .8 }); if (d.fly) v.fall = d.fly.vy; if (d.still > 2.5) v.run = 0; // slow: качает один, ручка поднимается сама
      if (d.back && !v.back) one('k-kryuku', v, { gain: .5, rate: .8 }); if (!d.back && v.back) one('sela', v, { gain: .3, rate: 1.15 }); // летит обратно на станцию
      v.top = roll ? max(v.top, fast) : 0; if (v.top > 3 && fast < 1.1 && d.still > 1) { one('tormoz', v, { rate: about(.06) }); v.top = 0; }
      for (const n of news) DO[n]?.(d, v, k); Object.assign(v, { r: d.r, slow: d.slow, back: !!d.back });
    },
  };
  const gear = d => { if (!voices.has(d)) { const v = { near: 1, side: 0, loops: ['kolesa', 'air'], run: 0, top: 0, fall: 0 }; v.kolesa = long(v, 'kolesa'); v.air = long(v, 'air', .9); voices.set(d, v); } return voices.get(d); };
  // list: level.points.list. Новости забирает всегда, даже если звука ещё нет
  function things(list, men, dt, yaw = null) {
    for (const d of list) { const news = d.news.splice(0); if (KIND[d.kind] && running()) try { const v = gear(d); hear(v, d, men, yaw); KIND[d.kind](d, v, news, dt); known.add(v); } catch (e) { if (!last.worse) console.error('звук люльки и дрезины:', e); last.worse = true; } }
  }
  /* ---------- стекло ---------- */
  // things: level.things. Новости лежат в things.glass.news: { e: 'break' | 'shard' | 'step' | 'back' | 'whole', x, y, z, size, power, wait, flat, direct, thing }, их забирает всегда. size: площадь в клетках, у осколка своя. flat: стекло лежало, это пол
  // Разом лопнуло несколько: слышен каждый удар, а хвост прошлого стихает, иначе всё сливается в шипение. Осколков не больше шестнадцати в секунду, самые сильные и близкие
  const PANE = 2.5, CHIPS = 12, WHOLE = new Set(['glass', 'bottle', 'jar']), RISE = [1, 1.09, 1.19, 1.3], row = (name, n) => Array.from({ length: n }, (_, i) => `${name}-${i + 1}`), SETS = { okno: row('okno', 4), pol: row('pol', 2), butylka: row('butylka', 4), hrust: row('hrust', 4), tselaya: row('tselaya', 3), tresk: row('tresk', 4), hlop: row('hlop', 3), shursh: row('shursh', 3), sorval: row('sorval', 2), pin: row('pin', 4), busina: row('busina', 4), bumaga: row('bumaga', 4), podushka: row('podushka', 3), cep: row('cep', 4), zveno: row('zveno', 2), lampochka: row('lampochka', 3), vsplesk: row('vsplesk', 3), plyuh: row('plyuh', 3), shlep: row('shlep', 4), mokro: row('mokro', 4), kap: row('kap', 3), prolil: row('prolil', 3), zalyapal: row('zalyapal', 2), uh: row('uh', 3), nosok: row('nosok', 3), verevka: row('verevka', 3), bultyh: row('bultyh', 3), chmok: row('chmok', 4), tolk: row('tolk', 3), razlet: row('razlet', 3), vzmah: row('vzmah', 3), gazeta: row('gazeta', 4), chpok: row('chpok', 4), puf: row('puf', 3), vyduv: row('vyduv', 3), prilip: row('prilip', 2), slilis: row('slilis', 2), sel: row('sel', 2), pena: row('pena', 3), poehal: row('poehal', 2), bryak: row('bryak', 2), 'kola-shlep': row('kola-shlep', 3), 'kola-otskok': row('kola-otskok', 4), 'kola-sorval': row('kola-sorval', 2), 'kola-skrip': row('kola-skrip', 4), 'kola-plesk': row('kola-plesk', 4), 'kola-bulk': row('kola-bulk', 4), 'kola-pena': row('kola-pena', 2), 'testo-lopnul': row('testo-lopnul', 5), 'testo-prilip': row('testo-prilip', 2), 'testo-chvak': row('testo-chvak', 6), 'testo-otlip': row('testo-otlip', 4), 'testo-legla': row('testo-legla', 4), 'muka-boom': row('muka-boom', 3), 'muka-shag': row('muka-shag', 8), 'karton-probil': row('karton-probil', 3), 'karton-boom': row('karton-boom', 3), 'karton-shag': row('karton-shag', 8), 'plyonka-skrip': row('plyonka-skrip', 4), 'plyonka-hlop': row('plyonka-hlop', 3), 'plyonka-tresk': row('plyonka-tresk', 3), 'plyonka-shurh': row('plyonka-shurh', 4) }, some = kind => other(kind, SETS[kind]);
  const pile = { crowd: 0, chips: 4, step: 0, chip: -1, hits: [], backs: [], cracks: [], from: new WeakMap() }, beside = (q, v) => abs(q.side - v.side) < .6 /* экран пополам: что звучит слева, правой половине не мешает */, due = n => max(0, (n.wait ?? 0) - (n.thing?.broken?.age ?? 0)); // большую теплицу игра режет несколько кадров подряд, а волна уже идёт: age, сколько прошло с удара
  // Который по счёту за последние .3 с, а чаще раза в gap и больше most нельзя: тогда -1
  function turn(list, v, now, gap, most) { const kin = list.filter(q => now - q.at < .3 && beside(q, v)); if (kin.length >= most || kin.length && now - kin.at(-1).at < gap) return -1; list.push({ at: now, side: v.side }); if (list.length > 24) list.splice(0, 12); return kin.length; }
  function smash(n, v, k, wait) { const big = n.size > PANE, kind = !big ? 'butylka' : n.flat ? 'pol' : 'okno', norm = big ? 9 : 1; return one(some(kind), v, { wait, gain: k * clamp((n.size / norm) ** .2, .75, 1.15), rate: clamp((norm / n.size) ** .16, .82, 1.25) * about(.03), echo: big ? .12 : .05 }); }
  function glass(things, men, dt, yaw = null) {
    const news = things?.glass?.news?.splice(0) ?? [], knocks = things?.knocks ?? []; pile.crowd *= Math.exp(-dt / .25); pile.chips = min(4, pile.chips + dt * 16); pile.step -= dt; if (!running() || !news.length && !knocks.length) return;
    try {
      const near = n => { const v = { near: 1, side: 0 }; hear(v, n, men, yaw); return v; }, by = { break: [], back: [], shard: [], step: [], whole: [] }; for (const n of news) if (by[n.e]) { const v = near(n); if (v.near > .02) by[n.e].push([n, v]); }
      const now = Pult.audio.context.currentTime, loudest = list => list.sort((a, b) => b[1].near * min(b[0].size, 9) - a[1].near * min(a[0].size, 9)).slice(0, 6);
      // Прямо в стекло: сразу. Волна дошла до многих разом: каждое следующее чуть позже, а кому места нет, молчит, и так густо
      if (by.break.length) pile.hits = pile.hits.filter(q => q.until > now); const slow = by.break.filter(([n]) => due(n) > .05).sort((a, b) => b[1].near - a[1].near);
      for (const [n, v] of loudest(by.break).sort((a, b) => due(a[0]) - due(b[0]))) {
        const want = now + due(n), gap = n.size > PANE ? .032 : .014; let at = want; while (!n.direct && pile.hits.some(q => beside(q, v) && abs(q.at - at) < gap - 1e-4)) at += gap / 4; if (at - want > .13) continue;
        const voice = smash(n, v, (1 + pile.crowd++) ** -.2, at - now); if (!voice) continue; voice.side = v.side; for (const q of pile.hits) if (beside(q, v)) { if (q.at <= at) q.duck(.35, at); else voice.duck(.35, q.at); } pile.hits.push(voice);
      }
      for (const [n, v] of slow) if (turn(pile.cracks, v, now, .25, 1) >= 0) one(some('tresk'), v, { gain: clamp((n.size / 6) ** .15, .7, 1.1), rate: about(.08) })?.duck(0, now + due(n)); // трещины бегут, а куски ещё держатся
      // Собралось: громкий конец ровно через .75 с. Каждое следующее стекло звенит выше прошлого, поэтому и начинает позже
      for (const [n, v] of loudest(by.back)) { if (n.thing) pile.from.set(n.thing, now); const nth = turn(pile.backs, v, now, .034, RISE.length), rate = RISE[nth]; if (nth >= 0) one(n.size > PANE ? 'obratno-1' : 'obratno-2', v, { wait: (n.wait ?? 0) + .75 * (1 - 1 / rate), rate, gain: (1 + nth) ** -.8 }); }
      for (const [n, v] of by.whole) if (n.thing && now - (pile.from.get(n.thing) ?? now) > .95) one(some('tselaya'), v, { rate: .8 * about(.06) }); // кто-то стоял на месте стекла и отошёл: оно встаёт только сейчас
      for (const [n, v, k] of by.shard.map(([n, v]) => [n, v, clamp((n.power ?? 5) / 9, 0, 1.2) ** .8 * v.near]).sort((a, b) => b[2] - a[2])) {
        if (pile.chips < 1 || k < .04) break; pile.chips--; const small = n.size > 2 ? rnd() : clamp(1 - Math.sqrt(n.size ?? .1)), i = clamp(Math.round(small * (CHIPS - 1) + (rnd() - .5) * 4), 0, CHIPS - 1), at = i === pile.chip ? (i + 1) % CHIPS : i; pile.chip = at; // мелкий звенит выше
        one(`dzyn-${at + 1}`, v, { gain: k / v.near * mix(1.1, .75, small), rate: mix(.85, 1.15, small) * about(.09), wait: rnd() * dt });
      }
      if (by.step.length && pile.step <= 0) { const [n, v] = by.step.sort((a, b) => b[1].near - a[1].near)[0]; pile.step = .09; one(some('hrust'), v, { gain: clamp((n.power ?? 7) / 7, .5, 1.3), rate: about(.1) }); }
      if (!by.break.length) for (const k of knocks) if (WHOLE.has(k.look)) { const v = near(k), loud = clamp(k.power / 9, 0, 1); if (loud * v.near > .05 && pile.chips >= 1) { pile.chips--; one(some('tselaya'), v, { gain: loud, rate: clamp((3 / (k.mass || 3)) ** .15, .8, 1.25) * about(.06) }); } } // целую бутылку толкнули
    } catch (e) { if (!last.glass) console.error('звук стекла:', e); last.glass = true; }
  }
  /* ---------- живое вокруг ---------- */
  // level: весь уровень. Своё каждый берёт сам: level.alive (двор), level.places[].robot (пылесос). Чего нет, то молчит, поэтому строка в main.js одна на всё
  const yard = { claps: [], torn: -9, wet: [], steps: [], puffs: [], sheets: [], big: [], balls: [], kicks: [], quill: [], blown: [], pops: [], glue: [], sat: [], rides: [], bumps: [], creaks: [], flour: [], floury: [], dough: [], tears: [], floor: [], boxed: [], boards: [], plyonka: { skrip: [], hlop: [], tresk: [], shurh: [], at: -9 } }, spot = (n, men, yaw) => { const v = { near: 1, side: 0 }; hear(v, n, men, yaw); return v; }, loops = (key, names) => { if (!voices.has(key)) { const v = { near: 1, side: 0, loops: names }; for (const n of names) v[n] = long(v, n); voices.set(key, v); } const v = voices.get(key); known.add(v); return v; };
  // Бельё. pieces: { x, y, z, flap, w, h, loose, back }, z у них наоборот. flap: как сильно полощется, в штиль до 1.4, бег сквозь простыню 4, чих 10. Шелестит всё время, полощется от настоящего ветра, хлопает, когда flap прыгнул
  function laundry(line, men, dt, yaw) {
    const v = loops(line, ['shelest', 'polosh']); let sum = 0, soft = 0, side = 0, top = 0, tune = 1; const now = Pult.audio.context.currentTime;
    for (const t of line.pieces) {
      const q = spot({ x: t.x, y: t.y, z: -t.z }, men, yaw), low = clamp((t.flap - .2) / 5) ** .8 * q.near, k = clamp((t.flap - 1.4) / 7, 0, 1.15) * q.near; soft += low * low; sum += k * k; side += q.side * low * low; const size = clamp((9 / (t.w * t.h || 9)) ** .13, .95, 1.25); if (low > top) { top = low; tune = size * mix(.86, 1.3, clamp(t.flap / 9)); }
      const m = voices.get(t) ?? { slow: t.flap, last: -9, up: false }; voices.set(t, m); const rise = t.flap - m.slow; m.slow += rise * (1 - Math.exp(-dt / .15)); // насколько сильнее, чем только что
      const body = men.some(o => abs(o.x - t.x) < t.w / 2 + .3 && abs(o.z + t.z) < .9 && (o.y ?? 0) < t.y + t.h / 2 + .2); // сквозь неё бегут: шуршит по телу
      if (!t.loose && !t.back && now - m.last > .4 && rise > (body ? .5 : 1)) { m.last = now; const nth = turn(yard.claps, q, now, .025, 4); if (nth >= 0) one(some(body ? 'shursh' : 'hlop'), q, { gain: (body ? clamp(.45 + rise / 4, .5, 1.1) : clamp(rise / 2.6, .4, 1.1)) * (1 + nth) ** -.6 * (now - yard.torn < .4 ? .55 : 1), rate: size * about(.06) }); }
      const down = t.loose && t.y < .5; if (down && !m.down) one('legla', q, { rate: size * about(.05) }); m.down = !!down;
    }
    v.near = 1; if (soft > 1e-9) v.side = side / soft; v.shelest(min(1.2, Math.sqrt(soft)), tune, .08); v.polosh(min(1.3, Math.sqrt(sum)), tune, .05);
  }
  // Бусы в проёме деревянные: пробежали сквозь них, и они перестукиваются, пока качаются. rattle: в штиль ноль, задели: единица и больше
  function beads(line, men, dt, yaw) {
    const v = loops(line, ['busy']), [x, y, z] = line.mid, q = spot({ x, y, z: -z }, men, yaw), r = line.rattle ?? 0, k = clamp((r - .08) / .8, 0, 1.15); v.near = q.near; v.side = q.side;
    v.busy(k ** .65 * 1.35, mix(.9, 1.14, clamp(r)), k > (v.was ?? 0) ? .012 : .09); v.was = k;
    if (r > .035 && r < .24 && rnd() < dt * 9 * min(1, r * 6)) one(some('busina'), q, { gain: 1.25 * mix(.35, 1, rnd()) * clamp(.35 + r * 3), rate: about(.12) }); // почти затихли: последние стукают по одной
  }
  // Гирлянда подпрыгнула от удара: лампочки звякают вразнобой, каждая со своего места
  function bulbs(line, men, dt, yaw) {
    const r = line.rattle ?? 0; if (r < .07 || rnd() > dt * 26 * min(1, r)) return; const j = line.x?.length ? 3 * floor(rnd() * floor(line.x.length / 3)) : -1, [x, y, z] = j < 0 ? line.mid : [line.x[j], line.x[j + 1], line.x[j + 2]];
    one(some('lampochka'), spot({ x, y, z: -z }, men, yaw), { gain: mix(.3, 1, rnd()) * clamp(.3 + r), rate: mix(.85, 1.35, rnd()) });
  }
  // Газеты и листы: пока летят, шелестят. Чем их больше, чем быстрее и ближе, тем гуще. Пух и конфетти молчат
  function papers(list, men, dt, yaw) {
    let sum = 0, pick = null; for (const b of list) { if (b.still || b.kind !== 1 && b.kind !== 2) continue; let far = 99; for (const m of men) far = min(far, hypot(b.x - m.x, b.z + m.z)); const w = min(1, hypot(b.vx, b.vy, b.vz) / 5) * (b.kind === 1 ? 1 : .5) / (1 + far / 7); sum += w; if (rnd() * sum < w) pick = b; }
    if (!pick || rnd() > dt * min(11, sum * 5)) return; const q = spot({ x: pick.x, y: pick.y, z: -pick.z }, men, yaw), nth = turn(yard.sheets, q, Pult.audio.context.currentTime, .03, 4);
    if (nth >= 0) one(some('bumaga'), q, { gain: clamp(.45 + hypot(pick.vx, pick.vy, pick.vz) / 9, .45, 1.1) * (1 + nth) ** -.5, rate: (pick.kind === 1 ? .92 : 1.24) * about(.1) });
  }
  // Лампа на цепи: скрипит раз за качание, когда проходит низ. Повис дед: скрип ниже и громче. Дёрнули или тряхнуло: звякнули звенья
  function chain(L, men, dt, yaw) {
    const now = Pult.audio.context.currentTime, go = hypot(L.v.x, L.v.z), m = voices.get(L) ?? { was: go, top: 0, last: -9, held: false }; voices.set(L, m); const jolt = go - m.was > 1 || !!L.rider && !m.held, q = () => spot({ x: L.x, y: L.y - (L.long ?? 1.5) / 2, z: L.z }, men, yaw);
    if (jolt && now - m.last > .25) { one(some('zveno'), q(), { gain: L.rider ? 1 : clamp(go / 3, .4, 1), rate: about(.07) }); m.last = now; m.top = 0; }
    else if (go > m.was) m.top = go; else if (m.top > .32 && go < m.top * .97 && now - m.last > .3) { const k = clamp(m.top / 3.5); one(some('cep'), q(), { gain: mix(.18, 1, k) * (L.rider ? 1.25 : 1), rate: mix(1.12, 1, k) * (L.rider ? .93 : 1) * about(.04) }); m.last = now; m.top = 0; }
    m.was = go; m.held = !!L.rider;
  }
  // Большая стирка: полотенце толщиной с матрас и носок в рост дома. push: как быстро вещь качается, спокойно .1, задели 1-2.5. Верёвка одна на всех, поэтому скрипит не чаще раза в секунду, на самом ходу качания, а ткань только глухо шуршит
  function heavy(line, men, dt, yaw) {
    const v = loops(line, ['shelest']), now = Pult.audio.context.currentTime; let low = 0; v.near = 1; v.last ??= -9;
    for (const t of line.things) {
      const q = spot({ x: t.x, y: t.y, z: -t.z }, men, yaw), go = t.push ?? 0, m = voices.get(t) ?? { was: go, top: 0 }, k = clamp((go - .4) / 2) * q.near; voices.set(t, m); if (k > low) { low = k; v.side = q.side; }
      if (go > m.was) m.top = go; else if (m.top > .55 && go < m.top * .96) { if (now - v.last > 1) { const f = clamp((m.top - .4) / 1.8); one(some('verevka'), spot({ x: t.x, y: line.mid[1] + 3, z: -t.z }, men, yaw), { gain: mix(.35, 1, f), rate: mix(1.08, .92, f) * about(.03) }); v.last = now; } m.top = 0; } m.was = go;
    }
    v.shelest(low * .5, .9, .12);
  }
  // Газета домиком, 7 на 5 клеток: для дедов это кровельное железо. push: скорость листа, спит 0, пробежали рядом .1–.8, сквозь стенку 5, ударили вниз 2–6, полный чих 11–18, парашютом вниз 3–4.
  // Новость gazeta не беру: она приходит в начале толчка, ещё слабая, и потом каждые .4 с, пока лист летит. Хлопает сам лист: один раз на толчок, чем резче рванул, тем громче (падает сам, быстрее 20 в секунду не разгонится, это не толчок), и ещё раз мягко, когда сел
  function sheet({ S, live }, men, dt, yaw) {
    const v = loops(S, ['gazshum']), now = Pult.audio.context.currentTime, p = live === false ? 0 : S.push ?? 0, at = [S.mid.x, S.mid.y, S.mid.z], q = spot({ x: at[0], y: at[1], z: -at[2] }, men, yaw), was = v.at ?? at, far = hypot(at[0] - was[0], at[1] - was[1], at[2] - was[2]), up = (p - (v.push ?? p)) / dt; v.push = p; v.at = at; v.go ??= [0, 0, 0]; v.last ??= -9; v.near = q.near; v.side = q.side;
    for (let i = 0; i < 3; i++) v.go[i] = far > dt * 24 ? 0 : v.go[i] + ((at[i] - was[i]) / dt - v.go[i]) * (1 - Math.exp(-dt / .05));
    const clap = (gain, rate) => { if (now - v.last > .22) { v.last = now; one(some('gazeta'), q, { gain, rate: rate * about(.05) }); } };
    if (v.top) { v.top = max(v.top, p); if (p < v.top * .55) v.top = 0; } else if (p > .9 && up > (v.go[1] < -.6 ? 24 : 7)) { const k = clamp((up - 7) / 50) ** .8; v.top = p; clap(mix(.45, 1.7, k), mix(1.12, .88, k)); }
    if (v.go[1] < -1.2) v.fall = max(v.fall ?? 0, -v.go[1]); else if (v.fall && v.go[1] > -.6) { clap(mix(.35, .7, clamp((v.fall - 1.2) / 3)), .86); v.fall = 0; }
    const bend = Math.sqrt(max(0, p * p - hypot(...v.go) ** 2)), k = clamp((bend - .06) / 5.5, 0, 1.1) ** .5; v.gazshum(k, mix(.86, 1.1, clamp(bend / 7)), k > (v.was ?? 0) ? .02 : .1); v.was = k; // мнётся, а не просто летит
  }
  // Кусок мыла: пока едет (slide, клеток в секунду, обычно 3–8), скользкий мокрый шорох, быстрее едет, выше и громче. Мокрый писк только на поворотах. Стоит: полная тишина
  function soap(Q, men, dt, yaw) {
    const p = Q.bar.p, v = loops(Q.bar, ['skolzit', 'pisk']), now = Pult.audio.context.currentTime, q = spot(p, men, yaw), go = Q.live === false ? 0 : Q.slide ?? 0; v.near = q.near; v.side = q.side; v.bend ??= 0; v.at ??= { x: p.x, z: p.z, t: now, way: null };
    const x = p.x - v.at.x, z = p.z - v.at.z, gone = hypot(x, z); if (gone > .3 || now - v.at.t > .35) { const way = gone > .15 && gone < 3 ? Math.atan2(x, z) : null; v.bend = way === null || v.at.way === null ? 0 : min(3, Math.abs(Math.atan2(Math.sin(way - v.at.way), Math.cos(way - v.at.way))) / max(.03, now - v.at.t)); v.at = { x: p.x, z: p.z, t: now, way }; } // куда едет: по следу, а не по кадрам
    const k = clamp((go - .5) / 6.5, 0, 1.15); v.skolzit(k ** .6, mix(.82, 1.25, k), go > .5 ? .05 : .08); v.pisk(clamp(v.bend - .3) * clamp((go - .5) / 2), mix(.9, 1.12, k), .05);
  }
  const YARD = {
    tear(n, v) { yard.torn = Pult.audio.context.currentTime; one(some('sorval'), v, { rate: about(.05) }); },
    pin(n, v) { one(some('pin'), v, { gain: about(.25) * .7, rate: about(.1), wait: rnd() * .012 }); },
    hung(n, v) { one('povisla', v, { rate: about(.05) }); for (const wait of [.09, .21]) one(some('pin'), v, { gain: .4, rate: .85 * about(.08), wait }); },
    pillow(n, v) { const k = clamp(n.power / 9), nth = turn(yard.puffs, v, Pult.audio.context.currentTime, .001, 2); if (nth >= 0) one(some('podushka'), v, { gain: mix(.35, 1.1, k) * (nth ? .5 : 1), rate: mix(1.25, .94, k) * about(.05), wait: nth * .03 }); }, // удар вниз 9, наступил 4
    heavy(n, v) { const k = clamp((n.power - 1) / 5), nth = turn(yard.big, v, Pult.audio.context.currentTime, .06, 2); if (nth >= 0) one(some(n.of === 'nosok' ? 'nosok' : 'uh'), v, { gain: mix(.65, 1.1, k) * (nth ? .6 : 1), rate: mix(1.1, .92, k) * about(.05) }); }, // большая стирка. Налетели на висящее спокойно: сила около единицы, но ухает всё равно весомо
    // Вода: удар в лужу 9, прыгнул или вещь упала 3–8, шаг по луже 2–6, мокрый шаг после неё 1–3, капля с простыни, пролилось из стакана 2–8
    splash(n, v) { const big = n.power > 8, k = clamp((n.power - 3) / 5), nth = turn(yard.wet, v, Pult.audio.context.currentTime, .02, 3); if (nth >= 0) one(some(big ? 'vsplesk' : 'plyuh'), v, { gain: (big ? 1 : mix(.45, 1.05, k)) * (1 + nth) ** -.6, rate: (big ? 1 : mix(1.3, .94, k)) * about(.05), echo: big ? .08 : 0 }); },
    puddle(n, v) { const k = clamp((n.power - 2) / 4); if (turn(yard.steps, v, Pult.audio.context.currentTime, .04, 4) >= 0) one(some('shlep'), v, { gain: mix(.4, 1.05, k), rate: mix(1.18, .94, k) * about(.08) }); },
    wetstep(n, v) { if (turn(yard.steps, v, Pult.audio.context.currentTime, .04, 4) >= 0) one(some('mokro'), v, { gain: clamp(n.power / 3) ** 1.3, rate: about(.09) }); },
    drip(n, v) { one(some('kap'), v, { gain: about(.3), rate: about(.16) }); },
    // Вода в размер дедов, тугие шары под мокрым носком: капля с голову упала 3, шары слились 1–9 (по меньшему, обычно 3–6: чем больше, тем ниже), дед пнул на бегу 1–9, удар в лужицу 9: студень разлетелся, сам всплеск играет splash
    plop(n, v) { one(some('bultyh'), v, { rate: about(.09) }); },
    merge(n, v) { const k = clamp((n.power - 3) / 4), nth = turn(yard.balls, v, Pult.audio.context.currentTime, .05, 3); if (nth >= 0) one(some('chmok'), v, { gain: mix(.55, 1.15, k) * (1 + nth) ** -.6, rate: mix(1.25, .75, k) * about(.07) }); },
    kick(n, v) { const k = clamp((n.power - 1) / 5), nth = turn(yard.kicks, v, Pult.audio.context.currentTime, .09, 2); if (nth >= 0) one(some('tolk'), v, { gain: mix(.35, 1.1, k) * (nth ? .7 : 1), rate: mix(1.2, .88, k) * about(.06) }); },
    // Мыльный угол. Пузырь меряется силой: 1 + 9 радиусов, от кулака (1.4) до деда (8.8). Чем больше, тем ниже. После удара вниз лопается десяток за секунду: на полсекунды места хватает пятерым, каждый следующий тише
    vyduv(n, v) { const r = clamp((n.power - 1) / 9, .06, 1), nth = turn(yard.blown, v, Pult.audio.context.currentTime, .03, 4); if (nth >= 0) one(some('vyduv'), v, { gain: mix(.55, 1.1, clamp(r / .75)) * (1 + nth) ** -.3, rate: clamp((.55 / r) ** .5, .84, 2) * about(.06) }); },
    puzyr(n, v) { const r = clamp((n.power - 1) / 9, .04, 1), big = r > .4, nth = turn(yard.pops, v, Pult.audio.context.currentTime, big ? .001 : .035, big ? 6 : 5); if (nth >= 0) one(some(big ? 'puf' : 'chpok'), v, { gain: (big ? mix(.7, 1.1, clamp((r - .4) / .45)) : mix(.45, 1, clamp(r / .35))) * (1 + nth) ** -.45, rate: (big ? clamp((.6 / r) ** .6, .78, 1.25) : clamp((.17 / r) ** .5, .72, 1.9)) * about(.07) }); },
    sliplis(n, v) { const k = clamp((n.power - 1) / 3.5); if (turn(yard.glue, v, Pult.audio.context.currentTime, .06, 2) >= 0) one(some('prilip'), v, { gain: mix(.55, 1.05, k), rate: mix(1.35, .85, k) * about(.06) }); },
    slilis(n, v) { const k = clamp((n.power - 2) / 5.5); if (turn(yard.glue, v, Pult.audio.context.currentTime, .06, 2) >= 0) one(some('slilis'), v, { gain: mix(.55, 1.1, k), rate: mix(1.35, .74, k) * about(.05) }); },
    sel(n, v) { const k = clamp((n.power - 1) / 4); if (turn(yard.sat, v, Pult.audio.context.currentTime, .15, 2) >= 0) one(some('sel'), v, { gain: mix(.5, 1.05, k), rate: mix(1.35, .8, k) * about(.07) }); },
    plenka(n, v) { one('plenka', v, { rate: about(.04) }); },
    pena(n, v) { const k = clamp((n.power - 2) / 7); one(some('pena'), v, { gain: mix(.6, 1.1, k), rate: mix(1.12, .95, k) * about(.05), wait: .015 }); },
    mylo(n, v) { const k = clamp((n.power - 2) / 6), nth = turn(yard.rides, v, Pult.audio.context.currentTime, .2, 1); if (nth >= 0) one(some('poehal'), v, { gain: mix(.6, 1.1, k), rate: mix(1.12, .94, k) * about(.05) }); },
    burst(n, v) { one(some('razlet'), v, { rate: about(.05), wait: .03 }); },
    pero(n, v) { const k = clamp((n.power - 2.4) / 5.5); if (turn(yard.quill, v, Pult.audio.context.currentTime, .3, 1) >= 0) one(some('vzmah'), v, { gain: mix(.6, 1.1, k), rate: mix(1.18, .88, k) * about(.05) }); }, // большое перо подбросило: мягкий «фух», дальше оно планирует молча. После удара вниз таких новостей три подряд, звучит первая
    // Мука на столе (stol-muka.js). Прыгнул в кучу 3–6, ударил вниз 9: глухой хлопок с облаком. Ступня вошла в муку 2–6: мягкий скрип, как по снегу
    mukaBoom(n, v) { const k = clamp((n.power - 3) / 6), nth = turn(yard.flour, v, Pult.audio.context.currentTime, .05, 2); if (nth >= 0) one(some('muka-boom'), v, { gain: mix(.5, 1.15, k) * (nth ? .6 : 1), rate: mix(1.2, .92, k) * about(.05) }); },
    mukaStep(n, v) { const k = clamp((n.power - 2) / 4); if (turn(yard.floury, v, Pult.audio.context.currentTime, .04, 4) >= 0) one(some('muka-shag'), v, { gain: mix(.6, 1.1, k), rate: mix(1.12, .94, k) * about(.08) }); },
    spill(n, v) { const k = clamp((n.power - 2) / 5), nth = turn(yard.wet, v, Pult.audio.context.currentTime, .001, 3); if (nth >= 0) one(some('prolil'), v, { gain: mix(.4, 1, k) * (1 + nth) ** -.6, rate: mix(1.2, .95, k) * about(.07), wait: nth * .045 }); },
    // Плёнка на коробке (plyonka.js). e: skrip наступили или приземлились, hlop лопнула, tresk побежал разрыв (secs: сколько бежит), shurh лоскут качнулся или его задели. Чего здесь нет (celaya: снова целая), то молчит
    // Удар вниз звучит сам: хлопок без эха, но сразу, разрыв на две-четыре сотых позже, а добежал раньше, чем кончился файл: остаток гаснет. Скрип и шорох тихие, не чаще раза в .12 с, вдвоём на одной плёнке тоже, второй подряд ещё тише
    plyonka(n, v) {
      const F = yard.plyonka, now = Pult.audio.context.currentTime, k = clamp(n.power ?? .6), nth = gap => turn(F[n.e], v, now, gap, 2); let i;
      if (n.e === 'skrip' && (i = nth(.12)) >= 0) one(some('plyonka-skrip'), v, { gain: mix(.4, 1.1, k) * (i ? .6 : 1), rate: mix(1.16, .92, k) * about(.06) });
      if (n.e === 'shurh' && (i = nth(.12)) >= 0) one(some('plyonka-shurh'), v, { gain: mix(.35, 1.1, k) * (i ? .6 : 1), rate: mix(1.16, .92, k) * about(.08) });
      if (n.e === 'hlop' && (i = nth(.001)) >= 0) { F.at = now; one(some('plyonka-hlop'), v, { gain: i ? .55 : 1, rate: about(.04) }); }
      if (n.e === 'tresk' && (i = nth(.05)) >= 0) { const gone = now - F.at, secs = clamp(n.secs ?? .4, .15, .8), s = one(some('plyonka-tresk'), v, { gain: i ? .55 : 1, rate: clamp(.44 / secs, .85, 1.25) * about(.03), wait: max(0, mix(.02, .04, rnd()) - (gone < .3 ? gone : 0)) }); s?.duck(.12, s.at + secs); }
    },
  };
  // Пылесос в зале (pylesos.js): { x, y, z, k, v, hum, roar, mode, prey }. Спокойный гудит, и слышно его только рядом. Погнался: вой слышно и издалека, это предупреждение, а чем ближе, тем громче и выше
  const ROBOT = {
    zametil(v) { one('robot-zametil', v, { rate: about(.03) }); },
    glotok(v, bot) { const all = bot.prey?.held?.all ?? .3, rate = clamp(.3 / all, .62, 1.05); one('robot-glotok', v, { rate, wait: max(0, all - .3 / rate) }); }, // «ФФУП» кончается, когда дед исчез в пасти: издалека тянет дольше
    upustil(v) { one('robot-upustil', v, { rate: about(.04) }); },
    podbrosil(v) { one('robot-podbrosil', v, { rate: about(.07) }); },
  };
  function robot(bot, news, men, dt, yaw) {
    const v = loops(bot, ['robot-gul', 'robot-voy']), q = spot(bot, men, yaw), prey = v.prey = bot.prey ?? v.prey ?? null, p = prey ? spot(prey, men, yaw) : q, mine = yaw === null && men.length > 1 ? p.side : q.side, far = min(...men.map(m => hypot(bot.x - m.x, bot.z - m.z))), fly = clamp(((v.far ?? far) - far) / dt / 1500, -.12, .12), k = bot.k || 1; v.far = far;
    for (const n of news) if (Object.hasOwn(ROBOT, n)) { const w = n === 'podbrosil' ? q : { near: max(q.near, p.near * .7), side: mine }; if (w.near > .02) ROBOT[n](w, bot); } // на двоих погоню слышно со стороны того, за кем гонятся
    const roar = clamp(bot.roar ?? 0), hum = bot.on === false ? 0 : clamp(bot.hum ?? 1), chew = bot.mode === 'full', near = bot.prey ? max(q.near, p.near * .35) : q.near; v.near = 1; v.side = roar > .1 ? mine : q.side;
    v['robot-gul'](hum * q.near ** 1.35 * (1 - .85 * roar), chew ? .82 + .09 * sin(Pult.audio.context.currentTime * 26) : 1 + .16 * clamp(((bot.v ?? 0) / k - 10) / 20), .08); // проглотил и жуёт
    v['robot-voy'](roar ** 1.3 * near * (bot.mode === 'suck' ? .4 : 1), mix(.74, 1.26, roar) + fly, .03);
    if (!bot.prey && !news.length) v.prey = null;
  }
  // Новогодний стол. Списки новостей бутылка и скалка чистят сами, каждая в своём кадре, поэтому прозвучавшее помню: встанет кадр, второй раз не прозвучит
  const told = new WeakSet(), unheard = list => (list ?? []).filter(n => !told.has(n) && told.add(n)), rolls = new WeakMap(), below = (v, k) => ({ near: v.near ** k, side: v.side * .6 });
  // Бутылка колы (kola.js), сила новостей 0–1. Пол на тридцать клеток ниже стола: по расстоянию шлепок вышел бы вчетверо тише, а он тут главный, поэтому below
  const COLA = {
    skrip(k, v, now) { if (turn(yard.creaks, v, now, .2, 2) >= 0) one(some('kola-skrip'), v, { gain: mix(.6, 1.1, k), rate: mix(1.1, .94, k) * about(.07) }); }, // упёрлись: один .5, вдвоём 1
    plesk(k, v, now) { if (turn(yard.wet, v, now, .1, 3) >= 0) one(some('kola-plesk'), v, { gain: mix(.35, 1.1, k ** .7), rate: mix(1.12, .92, k) * about(.07) }); }, // кола качнулась внутри
    sorval(k, v) { one(some('kola-sorval'), v, { rate: about(.04) }); }, // перевалила через край и летит
    shlep(k, v) { one(some('kola-shlep'), below(v, .15), { rate: about(.03), echo: .1 }); },
    otskok(k, v, now) { if (turn(yard.floor, v, now, .1, 3) >= 0) one(some('kola-otskok'), below(v, .3), { gain: mix(.3, 1.1, clamp(k * 1.6)), rate: mix(1.15, .95, k) * about(.06) }); },
    bulk(k, v) { one(some('kola-bulk'), below(v, .35), { gain: mix(.55, 1, k), rate: mix(.78, 1.12, clamp((k - .4) / .6)) * about(.05) }); }, // семь раз, всё реже: бутылка пустеет, поэтому и глуше
    pena(k, v) { one(some('kola-pena'), below(v, .35), { wait: .12 }); }, // лужа шипит четыре секунды
  };
  function cola(K, men, dt, yaw) {
    const now = Pult.audio.context.currentTime; for (const n of unheard(K.news)) if (Object.hasOwn(COLA, n.e)) { const v = spot(n, men, yaw); if (v.near > .02) COLA[n.e](clamp(n.power ?? 1), v, now); }
    const go = K.out ? 0 : Math.abs(K.v ?? 0), k = clamp((go - .06) / 2.2); if (!k && !voices.has(K)) return; const v = loops(K, ['kola-katit']), q = spot(K.t?.p ?? men[0], men, yaw); v.near = q.near; v.side = q.side; v['kola-katit'](k ** .6, mix(.85, 1.15, k), .07); // катится по скатерти: по её скорости, а не по новостям kat, иначе стучало бы ровно, как метроном
  }
  // Скалка в тесте (stol-skalka.js), сила новостей 0–1. Тесто тянется, пока натяжение растёт, скалка глухо катится, пока едет: одна раскачивает на месте, вдвоём почти три клетки в секунду
  const DOUGH = {
    lopnul(k, v, now) { const nth = turn(yard.tears, v, now, .06, 3); if (nth >= 0) one(some('testo-lopnul'), v, { gain: mix(.55, 1.1, k) * (1 + nth) ** -.5, rate: mix(.96, .7, k) * about(.08) }); }, // толстый кусок теста отстал от дерева
    prilip(k, v) { one(some('testo-prilip'), v, { rate: about(.04) }); },
    chvak(k, v, now) { if (turn(yard.dough, v, now, .08, 3) >= 0) one(some('testo-chvak'), v, { gain: mix(.5, 1.05, k), rate: mix(1.15, .9, k) * about(.08) }); },
    otlip(k, v, now) { if (turn(yard.dough, v, now, .08, 3) >= 0) one(some('testo-otlip'), v, { gain: mix(.5, 1.05, k), rate: mix(1.18, .9, k) * about(.08) }); },
    legla(k, v, now) { const nth = turn(yard.dough, v, now, .05, 3); if (nth >= 0) one(some('testo-legla'), v, { gain: mix(.55, 1.1, k) * (1 + nth) ** -.4, rate: mix(1.18, .86, k) * about(.06) }); },
  };
  function pin(S, t, men, dt, yaw) {
    const now = Pult.audio.context.currentTime; for (const n of unheard(S.news)) if (Object.hasOwn(DOUGH, n.e)) { const v = spot(n, men, yaw); if (v.near > .02) DOUGH[n.e](clamp(n.power ?? 1), v, now); }
    if (!t?.p) return; const was = rolls.get(t) ?? { x: t.p.x, z: t.p.z, tug: S.tug ?? 0, go: 0, pull: 0 }, far = hypot(t.p.x - was.x, t.p.z - was.z) / dt, up = max(0, (S.tug ?? 0) - was.tug) / dt, soft = 1 - Math.exp(-dt / .07); was.x = t.p.x; was.z = t.p.z; was.tug = S.tug ?? 0; was.go += ((far > 40 ? 0 : far) - was.go) * soft; was.pull += (up - was.pull) * soft; rolls.set(t, was);
    if (was.go < .05 && was.pull < .02 && !voices.has(t)) return; const v = loops(t, ['skalka-katit', 'testo-tyanet']), q = spot(t.p, men, yaw), k = clamp((was.go - .05) / 2.7); v.near = q.near; v.side = q.side;
    v['skalka-katit'](k ** .7, mix(.85, 1.15, k), .07); v['testo-tyanet'](max(clamp(was.pull) ** .5 * mix(.6, 1, was.tug), was.tug * clamp(was.go / 1.5) * .5), mix(.85, 1.25, was.tug), .06); // натяжение растёт: громче; держится, пока катят: тянется тише, но всё время
  }
  // Картонная коробка мандаринов (stol-karton.js) и коробка торта. Крестик пробили ударом вниз: у вещи kryshka появился broken. Ступни беру у живого, как мука: последние два шара из девяти на каждого деда.
  // Крышка с крестиком тонкая: по ней гулче и ниже, чем по кромке, так слышно, куда бить. o.hit: с прыжка 19, с двойного 26, удар вниз 36
  const CARD = new Set(['kryshka', 'reyki', 'tort-kryshka']), boxes = new WeakMap(), flat = (s, x, z) => { const t = s.turn, f = s.flat ?? s, dx = x - (t?.x ?? 0), dz = z - (t?.z ?? 0), u = t ? t.x + dx * t.c - dz * t.n : x, w = t ? t.z + dx * t.n + dz * t.c : z; return u > f.x0 && u < f.x1 && w > f.z0 && w < f.z1; };
  function carton(level) {
    let B = boxes.get(level); if (B !== undefined) return B; const lids = (level.things?.list ?? []).filter(t => t.part === 'kryshka'), walls = (level.solids ?? []).filter(s => CARD.has(s.part)); B = lids.length || walls.length ? { lids: lids.map(t => ({ t, open: !!t.broken })), walls, men: new Map(), hits: [] } : null; boxes.set(level, B); if (!B) return B;
    const what = (o, x, z) => o.on?.thing?.part === 'kryshka' ? 2 : B.walls.some(s => abs(s.y1 - o.y) < .06 && flat(s, x, z)) ? 1 : 0; // 2: крышка с крестиком, 1: картон потолще
    (level.lively ??= []).push((here, people, balls) => { B.hits.length = 0; if (balls.length !== people.length * 9) return; people.forEach(({ hero: o, events = [] }, i) => {
      let m = B.men.get(o); if (!m) B.men.set(o, m = { down: [true, true], still: 0 }); m.still--; const fell = events.includes('thud') || events.includes('land'), box = fell && what(o, o.x, o.z); if (box) { m.still = 6; B.hits.push({ x: o.x, y: o.y, z: o.z, power: o.hit ?? 8, thin: box > 1, boom: true }); }
      for (let k = 0; k < 2; k++) { const b = balls[i * 9 + 7 + k], low = b.y - b.r - o.y; if (m.down[k]) { if (low > -.035 || !o.ground) m.down[k] = false; continue; } if (low > -.055 || !o.ground || o.seat || o.dead) continue; m.down[k] = true; const v = hypot(o.vx, o.vz), c = m.still > 0 || v < .6 ? 0 : what(o, b.x, -b.z); if (c) B.hits.push({ x: b.x, y: o.y, z: -b.z, power: v, thin: c > 1 }); }
    }); }); return B;
  }
  function cardboard(level, men, dt, yaw) {
    const B = carton(level); if (!B) return; const now = Pult.audio.context.currentTime;
    for (const L of B.lids) { const open = !!L.t.broken; if (open && !L.open) one(some('karton-probil'), spot(L.t.broken.at ?? L.t.home, men, yaw), { rate: about(.05), echo: .06 }); L.open = open; }
    for (const h of B.hits.splice(0)) { const v = spot(h, men, yaw); if (v.near < .02) continue;
      if (h.boom) { const k = clamp((h.power - 6) / 24), nth = turn(yard.boxed, v, now, .05, 2); if (nth >= 0) one(some('karton-boom'), v, { gain: mix(.35, 1.1, k) * (h.thin ? 1 : .8) * (nth ? .7 : 1), rate: mix(1.12, .92, k) * (h.thin ? 1 : 1.15) * about(.05) }); }
      else if (turn(yard.boards, v, now, .04, 4) >= 0) { const k = clamp(h.power / 7); one(some('karton-shag'), v, { gain: mix(.45, 1, k) * (h.thin ? 1.1 : .75), rate: mix(1.08, .97, k) * (h.thin ? 1 : 1.2) * about(.07) }); } }
  }
  const FAST = 12; // так же быстро летит струя в chih-vid.js (fast)
  const LINE = { laundry, beads, garland: bulbs };
  function world(level, men, dt, yaw = null) {
    if (!level || !dt) return; const live = running(); // новости пылесоса забираем всегда, чтобы не копились
    try {
      const A = level.alive; if (A && live) { for (const n of A.news) if (Object.hasOwn(YARD, n.look)) { const v = spot(n, men, yaw); if (v.near > .02) YARD[n.look](n, v); } for (const n of A.nets) if (n.live || voices.has(n)) LINE[n.kind]?.(n, men, dt, yaw); for (const n of A.big?.lines ?? []) if (n.live || voices.has(n)) heavy(n, men, dt, yaw); if (A.gazeta?.S?.mid && (A.gazeta.live !== false && A.gazeta.S.push > .05 || voices.has(A.gazeta.S))) sheet(A.gazeta, men, dt, yaw); if (A.soap?.bar?.p && (A.soap.slide > .5 || voices.has(A.soap.bar))) soap(A.soap, men, dt, yaw); if (A.bits?.list) papers(A.bits.list, men, dt, yaw); for (const m of level.moving ?? []) if (m.kind === 'lamp') chain(m, men, dt, yaw); }
      if (live) for (const n of level.things?.knocks ?? []) if (n.look === 'mylo') { const k = clamp((n.power - 1.6) / 8), v = spot(n, men, yaw); if (v.near > .02 && turn(yard.bumps, v, Pult.audio.context.currentTime, .12, 2) >= 0) one(some('bryak'), v, { gain: mix(.3, 1.1, k), rate: mix(1.15, .92, k) * about(.05) }); } // кусок мыла стукнулся, или на него запрыгнули
      if (live && level.things?.kola) cola(level.things.kola, men, dt, yaw); if (live && level.things?.skalka) pin(level.things.skalka, level.things.list?.find(t => t.part === 'skalka'), men, dt, yaw);
      if (live) cardboard(level, men, dt, yaw);
      if (live) for (const { hit, range, power } of level.chih?.gusts ?? []) if (hit?.glass) one(some('zalyapal'), spot(hit, men, yaw), { gain: mix(.45, 1.1, power), rate: mix(1.15, .93, power) * about(.05), wait: clamp(-Math.log(max(.05, 1 - hit.d / range)) / FAST, .02, .2) }); // чихнул в целое стекло: шлепок, когда брызги долетели
      for (const { robot: b } of level.places ?? []) if (b) { const news = b.news?.splice(0) ?? []; if (live) robot(b, news, men, dt, yaw); }
    } catch (e) { if (!last.world) console.error('звук двора:', e); last.world = true; }
  }
  const known = new Set(), quiet = () => { for (const v of known) { for (const n of v.loops) v[n](0); if (v.tickling) v.mouth?.stop(.05); v.tickling = false; } };
  return { step, things, glass, world, quiet, ready };
}
