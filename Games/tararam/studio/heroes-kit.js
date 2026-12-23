// Общее для лепки героев: свет, повороты головы, мех, вязка.
// Модель смотрит на зрителя (z вперёд), YAW поворачивает её вправо. Каждая голова запечена в семи поворотах: разворот в игре настоящий, а не зеркальный.
export const YAWS = [-68, -42, -20, 0, 20, 42, 68];
export const LIGHT = { dir: [-.42, .8, .62], key: [1.62, 1.33, .98], sky: [.36, .43, .62], ground: [.3, .2, .27], rim: [.95, 1.2, 1.25], shade: [.2, .1, .4] };
// Для лент, которые в игре смотрят куда угодно: свет почти в лоб
export const SOFT = { ...LIGHT, dir: [-.22, .3, 1] };
// Уши растут вверх, а лента в игре идёт от корня: на картинке корень сверху, поэтому свет снизу справа
export const EAR = { ...LIGHT, dir: [.42, -.7, .7] };

export const HERO = o => ({ k: 2.5, pitch: 0, deep: 160, ink: 1.1, light: LIGHT, paint: .8, grain: .16, sat: 1.12, gain: .98, inkC: [.3, .17, .34], ...o });
export const turned = (name, o, yaws = YAWS) => yaws.map((y, i) => HERO({ ...o, name: `${name}${i}`, glsl: `#define YAW ${(y * Math.PI / 180).toFixed(4)}\n${o.glsl}` }));

export const FUR = /* glsl */`
// Короткий мех прядями: шум, вытянутый вдоль направления f
float fur(vec3 p, vec3 f, float k) { vec3 q = p - f * dot(p, f) * .82; return fbm(q * k) - .5; }
// Завиток шерсти: шар с бороздкой-спиралью
float curl(vec3 p, float r, float spin, float deep) { float l = length(p), a = atan(p.y, p.x) + spin; float s = sin(a + length(p.xy) / r * 9.5); return (l - r) - s * deep * smoothstep(0., .25, length(p.xy) / r) * smoothstep(-.3, .3, p.z / r); }
`;
