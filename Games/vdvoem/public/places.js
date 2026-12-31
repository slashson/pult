// Места игры стоят в одном мире далеко друг от друга, поэтому перейти можно мгновенно: дедов просто переставляют.
// Место: { name, room, start, solids } и, если это стол, top: высота столешницы, table: её край. Упал с него: вернётся (fate.js).
// school: { x0, x1, z0, z1, y } это учебная часть большого места, y её пол. Сорвался с неё: вернётся, а из остального места падает насовсем. lessons: где подсказать жест (uroki.js).
export const placeOf = (level, { x }) => level.places?.find(p => x > p.room.x0 - 30 && x < p.room.x1 + 30) ?? level.places?.[0] ?? level;
// Стоит ли он на учебной части: пол под столом, на котором она стоит, уже не она. more: насколько дальше края ещё считаем, на самом краю ступни свисают
export const schooled = ({ school: s }, o, more = 0) => !!s && !!o && o.x > s.x0 - more && o.x < s.x1 + more && o.z > s.z0 - more && o.z < s.z1 + more && o.y > s.y - 1.2;
// Сколько до края стола или учебной части. Внутри больше нуля, края нет: сколько угодно
export const brim = (place, o) => { const t = place.table ?? (schooled(place, o, .7) ? place.school : null); return t ? Math.min(o.x - t.x0, t.x1 - o.x, o.z - t.z0, t.z1 - o.z) : Infinity; };
