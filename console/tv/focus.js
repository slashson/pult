// Фокус: один элемент на экран. Стрелка ведёт к ближайшему соседу, тупик отвечает стуком.
const DIR = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };

/**
 * Делает элемент выбираемым.
 * act: ok(), left(), right(), up(), down() — свои действия вместо перехода (вернут элемент, фокус встанет на него; false, значит тупик);
 *      focus() — когда выбрали; stuck: true — стоит на месте и отвечает стуком.
 */
export const focusable = (el, act = {}) => { el.classList.add('f'); el.act = act; return el; };

export class Focus {
  current = null;
  constructor(root, { wrap = false } = {}) { this.root = root; this.wrap = wrap; }

  items() { return [...this.root.querySelectorAll('.f')].filter(el => !el.classList.contains('off') && el.getClientRects().length); }

  set(el) {
    if (!el || el === this.current) return !!el;
    this.current?.classList.remove('focus', 'press');
    this.current = el; el.classList.add('focus');
    el.act.focus?.();
    return true;
  }

  // После перерисовки элемент мог исчезнуть: возвращаем фокус на место
  keep(fallback) { if (!this.current || !this.root.contains(this.current) || this.current.classList.contains('off')) { this.current = null; this.set(fallback ?? this.items()[0]); } }

  // true, если фокус сдвинулся или элемент сам обработал стрелку
  move(dir) {
    const from = this.current;
    if (!from) return this.set(this.items()[0]);
    const own = from.act[dir];
    if (own) { const r = own(); return r instanceof Element ? this.set(r) : r !== false; }
    const next = this.#nearest(from, dir);
    return next ? this.set(next) : false;
  }

  #nearest(from, dir) {
    const [dx, dy] = DIR[dir], box = el => el.getBoundingClientRect(), a = box(from), all = this.items().filter(el => el !== from);
    const mid = r => [r.left + r.width / 2, r.top + r.height / 2], [ax, ay] = mid(a);
    let best = null, bestCost = Infinity; // сначала соседи в том же ряду, остальные, только если их нет
    for (const el of all) {
      const b = box(el), [bx, by] = mid(b), ahead = (bx - ax) * dx + (by - ay) * dy;
      if (ahead <= Math.max(4, dx ? Math.min(a.width, b.width) / 4 : Math.min(a.height, b.height) / 4)) continue;
      // Насколько сосед в стороне от прямой: ноль, если они перекрываются поперёк движения
      const side = dx ? Math.max(0, b.top - a.bottom, a.top - b.bottom) : Math.max(0, b.left - a.right, a.left - b.right);
      const cost = ahead + side * 3 + (side ? 1e5 : 0);
      if (cost < bestCost) { bestCost = cost; best = el; }
    }
    if (best || !this.wrap || dx) return best;
    return dy > 0 ? all[0] : all.at(-1); // меню в один столбец ходит по кругу
  }
}
