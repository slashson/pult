// Возраст вещи в шейдере: налёт в углублениях, вытертые рёбра, сколы, пятна, жир. Без картинок, по месту на поверхности, поэтому вблизи не мылится.
// Включается номером в aKind.y: −(200 + вид * 10 + зерно от 0 до 9). Вид ставит old() в stol-posuda.js. У ящиков близость к ребру шейдер знает сам, у прочего aRim = [углубление, выпуклость, −1, жир].
export const AGE = ['', 'brass', 'steel', 'china', 'enamel', 'plastic', 'wood', 'card', 'book', 'grease', 'iron', 'soot', 'print'];
export const AGE_HEAD = `
float sH(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float sN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(sH(i), sH(i + vec2(1., 0.)), f.x), mix(sH(i + vec2(0., 1.)), sH(i + 1.), f.x), f.y); }
// Царапина: редкие тонкие прямые, каждая в своей клетке
float sCut(vec2 p, float s) { vec2 i = floor(p), f = fract(p) - .5; float a = sH(i + s) * 6.283, on = step(.62, sH(i + s + 9.)); vec2 r = vec2(f.x * cos(a) - f.y * sin(a), f.x * sin(a) + f.y * cos(a)); return on * smoothstep(.022, .0, abs(r.y + r.x * r.x * .15)) * smoothstep(.42, .25, abs(r.x)); }
float ageShine = 0.;`;
export const AGE_BODY = `
if (vKind.y < -199.) {
  float code = -vKind.y - 200., kind = floor(code * .1 + .001), s = (code - kind * 10.) * 7.31; bool own = vRimB.x < 0.; vec2 p = vUvx + s; float pix = max(fwidth(p.x), fwidth(p.y));
  float cav = own ? clamp(vRimA.x, 0., 1.) : 0., edge = own ? clamp(vRimA.y, 0., 1.) : smoothstep(.20, .015, mEdge), fat = own ? vRimB.y : 0.;
  float a = sN(p * .55), b = sN(p * 2.1 + 5.), c = mix(sN(p * 7.3 + 2.), .5, smoothstep(.04, .16, pix)), d = mix(sN(p * 23.), .5, smoothstep(.012, .05, pix)), rough = a * .45 + b * .30 + c * .18 + d * .07, cut = max(sCut(p * 1.15, s), sCut(p * 2.3 + 4., s + 3.)) * smoothstep(.05, .01, pix), h = 0.; vec3 col = diffuseColor.rgb;
  vec3 V = normalize(vViewPosition), up = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);
  if (kind < 2.5 || kind > 9.5 && kind < 10.5) { // латунь, сталь, чугун
    bool gold = kind < 1.5; float dull = smoothstep(gold ? .54 : .40, gold ? .86 : .78, rough + cav * .45 - edge * .55); col *= 1. + (sN(vec2(p.x * 1.6, p.y * 44.)) - .5) * .07 * smoothstep(.05, .012, pix);
    // Комната в металле: люстра, окно, тёмные вещи у горизонта, светлая скатерть снизу. Размыто: металл виден по широким полосам, а не по бликам
    vec3 w = inverseTransformDirection(reflect(-V, normalize(normal + vec3(b - .5, c - .5, 0.) * .07)), viewMatrix); float room = .36 + .72 * smoothstep(.04, .50, w.y) + .62 * smoothstep(.02, -.42, w.y) + .85 * smoothstep(.20, .06, abs(dot(w, vec3(.62, .10, .72)) - .72)) * smoothstep(-.15, .15, w.y) + .55 * smoothstep(.62, .92, dot(w, normalize(vec3(-.55, .62, .45))));
    if (gold) { room = .20 + .95 * smoothstep(.03, .42, w.y) + .70 * smoothstep(.0, -.30, w.y) + .8 * smoothstep(.16, .05, abs(dot(w, vec3(.62, .10, .72)) - .72)) * smoothstep(-.15, .15, w.y) + .9 * smoothstep(.70, .90, dot(w, normalize(vec3(-.55, .62, .45)))); ageShine = .55 * (1. - dull); } // начищенная медь: тёмная полоса у горизонта, светлые скатерть и люстра
    if (kind > 9.5) room = mix(1., room, .3); col *= mix(room, gold ? .30 + .62 * room : .52 + .30 * room, dull * .85); col = mix(col, col * (gold ? vec3(.80, .60, .42) : vec3(.80, .79, .78)), dull * .8);
    col = mix(col, col * 1.35 + (gold ? vec3(.050, .034, .012) : vec3(.035)), edge * (.35 + .65 * b) * .7); col = mix(col, gold ? vec3(.052, .030, .014) : vec3(.040, .037, .034), smoothstep(.46, .92, cav + (rough - .5) * (gold ? .25 : .7)) * (gold ? .7 : .80));
    if (gold) col = mix(col, vec3(.10, .16, .10), smoothstep(.70, .84, b * .6 + cav * .45) * smoothstep(.2, .6, cav) * .4); col = mix(col, col * 1.3, cut * .4); h = c * .001;
  } else if (kind < 4.5) { // фарфор, эмаль: сколы по рёбрам, паутинка, потёки налёта в углублениях
    bool iron = kind > 3.5; float lim = iron ? .60 : .74, chip = smoothstep(lim, lim + .03, edge * .62 + (b * .5 + c * .5 - .5) * .78 + (a - .5) * .30), rim = smoothstep(lim - .08, lim, edge * .62 + (b * .5 + c * .5 - .5) * .78 + (a - .5) * .30) - chip; vec3 under = iron ? mix(vec3(.030, .027, .026), vec3(.20, .075, .028), smoothstep(.45, .7, d * .5 + b * .5)) : vec3(.42, .34, .25);
    col *= .95 + .10 * a; col = mix(col, col * vec3(.78, .66, .46), smoothstep(.25, .85, cav * .9 + (rough - .5) * .8) * .75); 
    col = mix(col, iron ? vec3(.24, .10, .045) : col * .75, rim * .7); col = mix(col, under, chip); h = -chip * .035;
  } else if (kind < 5.5) { // пластмасса: потёртые рёбра, пыль и сажа в щелях, царапины, залапано
    col *= .93 + .12 * a; col = mix(col, col * vec3(.50, .44, .36), smoothstep(.40, .75, rough + cav * .6 - edge * .2) * .42); col = mix(col, col * .7 + vec3(.115, .105, .09), smoothstep(.50, .62, edge * .55 + (b * .4 + c * .6 - .5) * 1.0) * .75); col = mix(col, col * 1.12 + .035, cut * .8); col = mix(col, vec3(.045, .036, .028), smoothstep(.5, .9, cav + (rough - .5) * .6) * .75); h = -cut * .006 + d * .0012;
  } else if (kind < 6.5) { // дерево: впитавшийся жир, порезы, тёмные кромки
    float oil = smoothstep(.50, .57, a * .62 + b * .30 + c * .08); col *= mix(1., .78, oil * .75) * mix(vec3(1.), vec3(1.03, .98, .90), oil); float ring = abs(length(fract(p * .17 + .21) - .5) * 5.9 - 1.15 + (c - .5) * .05); col *= 1. - .32 * smoothstep(.11, .02, ring) * step(.45, sH(floor(p * .17 + .21) + s)) * (.35 + .65 * b); col = mix(col, col * .55, cut * .6); col = mix(col, col * .55, smoothstep(.45, .85, cav + (rough - .5) * .5) * .8); col = mix(col, col * 1.22 + .02, smoothstep(.35, .8, edge + (c - .5) * .8) * .45); float nick = smoothstep(.62, .66, edge * .5 + (b * .5 + c * .5 - .5) * 1.2); col = mix(col, col * 1.35 + .03, nick * .6); h = -nick * .012 - d * .002;
  } else if (kind < 7.5) { // картон и бумага: жирные пятна, мятые углы, сломы
    float o = a * .62 + b * .28 + c * .10, oil = smoothstep(.735, .765, o), halo = smoothstep(.71, .74, o) - oil; col *= mix(vec3(1.), vec3(.82, .76, .64), oil * .7) * (1. - halo * .10) * (.95 + .10 * b); float worn = smoothstep(.50, .64, edge * .62 + (b * .45 + c * .45 + d * .10 - .5) * .95); col = mix(col, col * .60 + vec3(.31, .265, .205), worn * .60); col = mix(col, col * .6, smoothstep(.4, .9, cav) * .5); h = -worn * .004 + d * .001;
  } else if (kind < 8.5) { // переплёт: по краям вытерт до картона
    float worn = smoothstep(.52, .60, edge * .60 + (b * .35 + c * .4 + d * .25 - .5) * 1.0); col *= .86 + .26 * a; col = mix(col, vec3(.40, .30, .19) * (.8 + .4 * c), worn * .85); col = mix(col, col * .55, smoothstep(.62, .68, a * .6 + b * .4) * .5); col = mix(col, col * 1.4 + .03, cut * .5); h = -worn * .02;
  } else if (kind < 9.5) { ageShine = .8; } // свежий жир и мокрое: один блестит
  else if (kind > 11.5) {  float near1 = smoothstep(.016, .005, pix); diffuseColor.a *= .20 + .65 * near1; ageShine = .8 * near1; } // отпечатки видны только вблизи, издали они похожи на звериные следы
  else { col *= mix(vec3(1.), vec3(.16, .14, .13), smoothstep(.3, .7, cav + rough * .6)); h = c * .02 + d * .008; }
  ageShine = max(ageShine, fat * smoothstep(.42, .60, a * .4 + b * .4 + c * .2)); if (fat > 0.) col *= mix(1., .80, ageShine); diffuseColor.rgb = max(col, 0.);
  if (h != 0. && pix < .05) { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec3 g = sign(det) * (clamp(dFdx(h), -pix, pix) * r1 + clamp(dFdy(h), -pix, pix) * r2); normal = normalize(abs(det) * normal - g); }
}`;
export const AGE_LIGHT = `
#if NUM_DIR_LIGHTS > 0
if (ageShine > 0.) { vec3 v = normalize(vViewPosition), hv = normalize(directLight.direction + v); float nh = max(0., dot(normal, hv)); reflectedLight.directDiffuse += directLight.color * ageShine * (pow(nh, 90.) * .9 + pow(nh, 14.) * .06); }
#endif`;
