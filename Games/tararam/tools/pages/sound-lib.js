// Общее для пробных страниц звука: сведение без колонок и измерения
export const SR = 48000, db = v => +(20 * Math.log10(Math.max(v, 1e-6))).toFixed(1), r2 = v => +v.toFixed(2);

// script(sound, секунда, номер кадра) зовём, как игра: 60 раз в секунду, кадры чуть дрожат, иногда один длиной 46–49 мс. Музыка в каналах 0 и 1, звуки в 2 и 3
export async function render(create, seconds, script, { need, steady = false, options = {}, before } = {}) {
  const context = new OfflineAudioContext(4, Math.round(seconds * SR), SR), merge = new ChannelMergerNode(context, { numberOfInputs: 4 }), music = new GainNode(context), sounds = new GainNode(context);
  context.destination.channelInterpretation = 'discrete'; for (const [i, bus] of [music, sounds].entries()) { bus.channelCount = 2; bus.channelCountMode = 'explicit'; const s = new ChannelSplitterNode(context, { numberOfOutputs: 2 }); bus.connect(s); s.connect(merge, 0, i * 2); s.connect(merge, 1, i * 2 + 1); } merge.connect(context.destination);
  window.Pult = { audio: { context, music, sounds } }; const sound = create(options), t0 = performance.now(); await sound.whole(need); const wait = performance.now() - t0; await 0; before?.(sound);
  let error = null, spent = 0, worst = 0, frames = 0, voices = 0, live = 0, late = 0; const costs = [], frame = (t, i) => { const a = performance.now(); try { script(sound, t, i); } catch (e) { error ??= e; } const c = performance.now() - a; costs.push(c); spent += c; worst = Math.max(worst, c); frames++; const s = sound.stats; voices = Math.max(voices, s.voices); live = Math.max(live, s.live); if (i > 30) late = Math.max(late, Math.abs(s.late)); };
  frame(0, 0); let t = 0, i = 1; const rnd = (() => { let s = 7; return () => (s = s * 16807 % 2147483647) / 2147483647; })();
  for (; ;) { t += steady ? 1 / 60 : i % 97 === 0 ? .046 : 1 / 60 + (rnd() - .5) * .007; if (t >= seconds - .02) break; const n = i++, at = t; context.suspend(at).then(() => { frame(context.currentTime, n); context.resume(); }); }
  const b = await context.startRendering(); if (error) throw error; costs.sort((x, y) => x - y);
  return { music: [b.getChannelData(0), b.getChannelData(1)], sounds: [b.getChannelData(2), b.getChannelData(3)], wait: Math.round(wait), update: r2(spent / frames), p99: r2(costs[Math.floor(costs.length * .99)]), worst: r2(worst), voices, live, late: r2(late * 1000), stats: sound.stats, sound };
}

export function fft(re, im) { const N = re.length; for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } } for (let L = 2; L <= N; L <<= 1) { const a = -2 * Math.PI / L, H = L / 2; for (let k = 0; k < H; k++) { const c = Math.cos(a * k), s = Math.sin(a * k); for (let p = k; p < N; p += L) { const q = p + H, u = re[q] * c - im[q] * s, v = re[q] * s + im[q] * c; re[q] = re[p] - u; im[q] = im[p] - v; re[p] += u; im[p] += v; } } } }
export function power(x, at, N = 2048) { const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = (x[at + i] ?? 0) * (.5 - .5 * Math.cos(2 * Math.PI * i / N)); fft(re, im); return re.subarray(0, N / 2).map((v, i) => v * v + im[i] ** 2); }

// Громкость по BS.1770: два фильтра, окна .4 с, тихие места не в счёт
function weigh(x) { const y = new Float32Array(x.length), st = [[1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, .73248077421585], [1, -2, 1, -1.99004745483398, .99007225036621]]; let a = x; for (const [b0, b1, b2, a1, a2] of st) { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < a.length; i++) { const v = a[i], w = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = w; y[i] = w; } a = y; } return y; }
export function loudness(ch) {
  const w = ch.map(weigh), W = SR * .4 | 0, H = SR * .1 | 0, blocks = []; for (let s = 0; s + W <= w[0].length; s += H) { let e = 0; for (const x of w) for (let i = s; i < s + W; i++) e += x[i] * x[i]; blocks.push(e / W); }
  const lufs = e => -.691 + 10 * Math.log10(e + 1e-12), mean = l => l.reduce((a, b) => a + b, 0) / (l.length || 1); let l = blocks.filter(e => lufs(e) > -70); l = l.filter(e => lufs(e) > lufs(mean(l)) - 10); return { lufs: +lufs(mean(l)).toFixed(1), top: +lufs(Math.max(...blocks, 1e-12)).toFixed(1) };
}
export function measure(ch, from = 0, to = ch[0].length) {
  let peak = 0, sum = 0, dc = 0, nan = 0, end = from; for (const x of ch) for (let i = from; i < to; i++) { const v = x[i], a = Math.abs(v); if (!Number.isFinite(v)) nan++; if (a > peak) peak = a; if (a > .002 && i > end) end = i; sum += v * v; dc += v; }
  const N = 2048, bands = [0, 0, 0, 0], hop = Math.max(N, Math.floor((to - from) / 400)); let c = 0, all = 0; for (let s = from; s + 256 < to; s += hop) power(ch[0], s).forEach((e, i) => { const f = i * SR / N; bands[f < 120 ? 0 : f < 500 ? 1 : f < 3000 ? 2 : 3] += e; c += e * f; all += e; });
  return { peak: db(peak), rms: db(Math.sqrt(sum / (to - from) / ch.length)), sec: r2((end - from) / SR), dc: db(Math.abs(dc / (to - from))), nan, hz: Math.round(c / (all || 1)), bands: bands.map((b, i) => i > 2 ? +(b / (all || 1) * 100).toFixed(1) : Math.round(b / (all || 1) * 100)) };
}
// Щелчок: одинокий излом, намного резче всего вокруг
export function clicks(x, skip = () => false) { const W = 1024, out = []; for (let s = 2; s + W < x.length; s += W) { let e = 0, top = 0, at = 0; for (let i = s; i < s + W; i++) { const d = x[i] - 2 * x[i - 1] + x[i - 2]; e += d * d; if (Math.abs(d) > top) { top = Math.abs(d); at = i; } } if (top > .03 && top > 13 * Math.sqrt(e / W) && !skip(at / SR)) out.push(r2(at / SR)); } return out; }

export function spectrogram(ctx, x, X, Y, w, h, { from = 0, seconds = x.length / SR, top = 16000, label = '', marks = [] } = {}) {
  const N = 4096, img = ctx.createImageData(w, h), lo = Math.log(40), hi = Math.log(top);
  for (let c = 0; c < w; c++) { const p = power(x, Math.round((from + c / w * seconds) * SR), N); for (let r = 0; r < h; r++) { const f = Math.exp(lo + (hi - lo) * (1 - r / h)), i = f * N / SR, j = Math.floor(i), e = p[j] + ((p[j + 1] ?? 0) - p[j]) * (i - j), v = Math.max(0, Math.min(1, (10 * Math.log10(e * f / 1000 + 1e-9) + 22) / 62)), k = (r * w + c) * 4; img.data[k] = 255 * Math.min(1, v * 1.9); img.data[k + 1] = 255 * Math.max(0, v * 1.7 - .55); img.data[k + 2] = 255 * (v < .5 ? v * .9 : Math.max(0, .9 - v * .9) + Math.max(0, v - .8) * 4); img.data[k + 3] = 255; } }
  ctx.putImageData(img, X, Y); ctx.font = '16px sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText(label, X + 6, Y + 18); ctx.fillStyle = 'rgba(255,255,255,.5)'; for (const f of [100, 1000, 10000]) ctx.fillText(f, X + 2, Y + h * (1 - (Math.log(f) - lo) / (hi - lo)));
  for (const m of marks) { const p = X + (m.at - from) / seconds * w; if (p < X || p > X + w) continue; ctx.fillRect(p, Y, 1, h); ctx.fillText(m.name, p + 3, Y + h - 6); }
}
export function wave(ctx, ch, X, Y, w, h, color = '#6cf') { const n = ch[0].length; ctx.fillStyle = color; for (let c = 0; c < w; c++) { let t = 0; for (let i = Math.floor(c * n / w); i < (c + 1) * n / w; i += 7) t = Math.max(t, Math.abs(ch[0][i]), Math.abs(ch[1][i])); ctx.fillRect(X + c, Y + h / 2 - t * h / 2, 1, t * h); } }
