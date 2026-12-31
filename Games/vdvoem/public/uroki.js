// Подсказка жеста на телефоне: только тому, кто застрял у преграды. Где и какая, говорит уровень: lessons [{ e, x0, x1, z0, z1, y0, y1, wait, when }], коробка это место перед преградой, when(дед) говорит, нужна ли она ему сейчас.
// e: walk, look, jump, double, crawl, slam, push, both (толкать вдвоём), lie. Как это выглядит на телефоне, знает pad.js. Ни экрана, ни телефона здесь нет.
export const WAIT = 6; // столько секунд топчется у преграды, пока подсказки нет
const FADE = .25;      // ушёл: забываем во столько раз медленнее, чем копили. Сорвался и вернулся: подсказка почти сразу. Прошёл и заглянул сюда потом: снова с начала
const inside = (q, o) => o.x >= q.x0 && o.x <= q.x1 && o.z >= q.z0 && o.z <= q.z1 && o.y >= (q.y0 ?? -1e9) && o.y <= (q.y1 ?? 1e9);

export function makeLessons() {
  const spent = new Map(), log = new Map(); // spent: человек и коробка, сколько секунд. log: то же за всю партию, по нему видно, где люди застревают
  return {
    // Один шаг для одного человека. Отдаёт жест, который ему сейчас показать, или null
    step(id, { name, lessons }, o, dt) {
      if (!lessons?.length) return null; const at = o.dead || o.falls ? -1 : lessons.findIndex(q => inside(q, o) && (q.kind == null || q.kind === o.kind) && (!q.when || q.when(o))); let show = null;
      lessons.forEach((q, i) => {
        const key = `${id} ${name} ${i}`, was = spent.get(key) ?? 0; if (i !== at) { if (was) spent.set(key, Math.max(0, was - dt * FADE)); return; }
        const wait = q.wait ?? WAIT, t = Math.min(wait + 3, was + dt), k = `${name} ${i}`, l = log.get(k) ?? log.set(k, [name, i, q.e, 0, 0]).get(k); spent.set(key, t); l[3] += dt; if (t < wait) return; show = q.phone ?? q.e; /* на телефоне зуб и чих это один жест: lie */ if (was < wait) l[4]++;
      });
      return show;
    },
    // [уровень, номер коробки, жест, сколько секунд у преграды, сколько раз понадобилась подсказка]
    get list() { return [...log.values()].map(([name, i, e, t, n]) => [name, i, e, Math.round(t), n]); },
  };
}
