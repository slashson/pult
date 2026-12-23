// Общая библиотека лепки. Всё в пикселях готовой картинки: x вправо, y ВВЕРХ, z к зрителю. Начало координат у подножия, если вещь не сказала иначе.
// Вещь описывает две функции: vec2 map(vec3 p) вернёт (расстояние, материал), void mat(float id, vec3 p, vec3 n, inout M m) раскрасит.
export const LIB = /* glsl */`
#define PI 3.14159265
#define TAU 6.2831853
struct M { vec3 c; float spec; float gloss; float metal; float sss; float glow; float rim; };
float sat(float x) { return clamp(x, 0., 1.); }
vec3 hex(int h) { vec3 c = vec3(float((h >> 16) & 255), float((h >> 8) & 255), float(h & 255)) / 255.; return c * c * (c * .305306011 + .682171111) + c * .012522878; }

/* ---------- шум ---------- */
float h11(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float h31(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
vec2 h22(vec2 p) { float n = sin(dot(p, vec2(41., 289.))); return fract(vec2(262144., 32768.) * n); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + vec3(11.3, 7.7, 3.1); a *= .5; } return s; }
// Шум, который сходится сам с собой по x через per (для бесшовных полос): x идёт по кругу
float fbmX(vec3 p, float per, float k) { float a = p.x / per * TAU, r = per / TAU; return fbm(vec3(cos(a) * r, p.y, sin(a) * r + p.z) * k); }
float worley(vec3 p) { vec3 i = floor(p), f = fract(p); float d = 9.; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { vec3 g = vec3(x, y, z), o = vec3(h31(i + g), h31(i + g + 7.1), h31(i + g + 13.7)); vec3 r = g + o - f; d = min(d, dot(r, r)); } return sqrt(d); }

/* ---------- движения ---------- */
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
vec3 rx(vec3 p, float a) { p.yz = rot(a) * p.yz; return p; }
vec3 ry(vec3 p, float a) { p.xz = rot(a) * p.xz; return p; }
vec3 rz(vec3 p, float a) { p.xy = rot(a) * p.xy; return p; }
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float smax(float a, float b, float k) { return -smin(-a, -b, k); }
vec2 U(vec2 a, vec2 b) { return a.x < b.x ? a : b; }                                  // объединить вещи с материалами
vec2 SU(vec2 a, vec2 b, float k) { float d = smin(a.x, b.x, k); return vec2(d, a.x < b.x ? a.y : b.y); } // мягко
float rep(float x, float s) { return x - s * floor(x / s + .5); }                       // повтор по оси
vec2 polar(vec2 p, float n, float off) { float a = atan(p.y, p.x) + off, s = TAU / n; a = mod(a + s * .5, s) - s * .5; return length(p) * vec2(cos(a), sin(a)); }
float polarId(vec2 p, float n, float off) { return mod(floor((atan(p.y, p.x) + off) / (TAU / n) + .5), n); }

/* ---------- формы ---------- */
float sph(vec3 p, float r) { return length(p) - r; }
float ell(vec3 p, vec3 r) { float k0 = length(p / r), k1 = length(p / (r * r)); return k0 * (k0 - 1.) / max(k1, 1e-5); }
float box(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }
float cyl(vec3 p, float h, float r, float e) { vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(r, h) + e; return min(max(d.x, d.y), 0.) + length(max(d, 0.)) - e; } // по y
float tor(vec3 p, float R, float r) { return length(vec2(length(p.xz) - R, p.y)) - r; }                                                                        // лежит, ось y
float cap(vec3 p, vec3 a, vec3 b, float r) { vec3 pa = p - a, ba = b - a; float h = sat(dot(pa, ba) / dot(ba, ba)); return length(pa - ba * h) - r; }
float cone(vec3 p, vec3 a, vec3 b, float r1, float r2) { vec3 pa = p - a, ba = b - a; float h = sat(dot(pa, ba) / dot(ba, ba)); return (length(pa - ba * h) - mix(r1, r2, h)) * .9; }
// Кривая Безье: x расстояние до оси, y доля пути 0..1
vec2 bez(vec3 p, vec3 A, vec3 B, vec3 C) { // ищем ближайшую точку перебором и уточняем: у точной формулы на тонких листьях вылезают дыры
  vec3 a = B - A, b = A - 2. * B + C; float t = 0., best = 1e20; for (int i = 0; i <= 8; i++) { float q = float(i) / 8.; vec3 r = A + (2. * a + b * q) * q - p; float d = dot(r, r); if (d < best) { best = d; t = q; } }
  for (int i = 0; i < 4; i++) { vec3 r = A + (2. * a + b * t) * t - p, d1 = 2. * (a + b * t), d2 = 2. * b; float g = dot(r, d1), h = dot(d1, d1) + dot(r, d2); t = clamp(t - g / max(abs(h), 1e-3) * sign(h + 1e-6), 0., 1.); }
  return vec2(length(A + (2. * a + b * t) * t - p), t);
}
vec3 bezAt(vec3 A, vec3 B, vec3 C, float t) { return mix(mix(A, B, t), mix(B, C, t), t); }
// Раструб трубы: ось y, от y = 0 (узко, r0) до y = h (широко, r1), стенка w. Пустой внутри
float horn(vec3 p, float h, float r0, float r1, float w) {
  float t = sat(p.y / h), r = r0 + (r1 - r0) * (pow(t, 5.) * .82 + t * .18), d = length(p.xz) - r, k = mix(.95, .42, smoothstep(.55, 1., t)); // у края стенка почти лежит, шаг меньше
  float shell = abs(d) - w, e = max(shell, abs(p.y - h * .5) - h * .5); float lip = length(vec2(length(p.xz) - r1, p.y - h)) - w * 2.2; return min(e * k, lip);
}
// Лист: лежит вдоль кривой A-B-C, ширина w, плоский, с прогибом. Вернёт (расстояние, доля пути, поперёк -1..1)
vec3 leaf(vec3 p, vec3 A, vec3 B, vec3 C, float w, float th, vec3 up) {
  vec2 b = bez(p, A, B, C); float t = b.y; vec3 q = bezAt(A, B, C, t), T = normalize(mix(B - A, C - B, t)), S = normalize(cross(T, up)), N = cross(S, T), d = p - q;
  float s = dot(d, S), n = dot(d, N), W = w * pow(sat(sin(pow(t, .62) * PI)), .8) + .6; n += abs(s) / max(W, 1.) * W * .22; float e = length(vec2(max(abs(s) - W, 0.), max(abs(n) - th * (1. - .6 * sat(abs(s) / W)), 0.)));
  float along = dot(d, T); return vec3((length(vec2(e, along)) - .6) * .62, t, s / max(W, 1.));
}
`;
