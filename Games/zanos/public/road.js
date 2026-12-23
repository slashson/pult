// Мокрая дорога и вода вокруг неё. Весь рисунок дороги считается в шейдере по пройденному пути s и сдвигу d.
import { T, color } from './model.js';
import { random, FROM, STEP } from './track.js';
import { mirror, NO_MIRROR } from './post.js';

export const LAMP_GAP = 26, EDGE = .4; // метров между фонарями, ширина бортика за краем полотна

// Бесшовный шум одной картинкой: крупные пятна, мелкие пятна, зерно
let grain = null;
function noise() {
  if (grain) return grain;
  const n = 256, rnd = random(77), data = new Uint8Array(n * n * 4), layer = (cells, seed) => {
    const r = random(seed), v = Float32Array.from({ length: cells * cells }, r);
    return (x, y) => {
      const u = x / n * cells, w = y / n * cells, i = Math.floor(u), j = Math.floor(w), f = u - i, g = w - j, a = f * f * (3 - 2 * f),
        b = g * g * (3 - 2 * g), at = (p, q) => v[(p % cells) + (q % cells) * cells];
      return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
    };
  };
  const big = [4, 8, 16, 32].map((c, i) => layer(c, 5 + i)), fine = [16, 32, 64, 128].map((c, i) => layer(c, 25 + i)),
    sum = (list, x, y) => list.reduce((s, f, i) => s + f(x, y) / 2 ** i, 0) / 1.875;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (y * n + x) * 4; data[i] = 255 * sum(big, x, y); data[i + 1] = 255 * sum(fine, x, y); data[i + 2] = 255 * rnd();
    data[i + 3] = 255 * sum(big, (x + 90) % n, (y + 140) % n);
  }
  grain = new T.DataTexture(data, n, n); grain.wrapS = grain.wrapT = T.RepeatWrapping; grain.magFilter = T.LinearFilter;
  grain.minFilter = T.LinearMipmapLinearFilter; grain.generateMipmaps = true; grain.anisotropy = 4; grain.needsUpdate = true;
  return grain;
}

// Полоса вдоль дороги. cross: [сдвиг от середины, высота] слева направо
export function ribbon(track, from, to, cross, each = 1) {
  const a = track.index(from), b = track.index(to), rows = Math.floor((b - a) / each) + 1, cols = cross.length,
    pos = new Float32Array(rows * cols * 3), road = new Float32Array(rows * cols * 2), index = [];
  for (let r = 0; r < rows; r++) {
    const i = Math.min(b, a + r * each), c = Math.cos(track.a[i]), n = Math.sin(track.a[i]);
    cross.forEach(([d, y], q) => {
      const o = r * cols + q; pos.set([track.x[i] + c * d, y, track.z[i] + n * d], o * 3); road.set([FROM + i * STEP, d], o * 2);
    });
    if (r) for (let q = 1; q < cols; q++) { const w = r * cols + q, v = w - cols; index.push(v - 1, v, w - 1, v, w, w - 1); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3));
  g.setAttribute('road', new T.BufferAttribute(road, 2)); g.setIndex(index); g.computeVertexNormals(); return g;
}

// Общие для дороги, воды и города: время, туман, цвета темы
export const air = { time: { value: 0 }, fogColor: { value: new T.Color() }, fogFar: { value: 330 }, rain: { value: 0 }, flash: { value: 0 } };
const COMMON = `
  uniform sampler2D wetMap,grain;uniform mat4 wetMatrix;uniform float wetPower,time,fogFar,rain,flash;uniform vec3 fogColor;varying vec3 vWorld;
  vec3 wet(vec2 ripple,float stretch){vec4 at=wetMatrix*vec4(vWorld.x,0.,vWorld.z,1.);vec2 uv=at.xy/at.w+ripple;vec3 sum=vec3(0.);float all=0.;
    float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
    for(int i=0;i<6;i++){
      float k=(float(i)+j)/6.,w=1.-.62*k;sum+=min(texture2D(wetMap,uv+vec2(ripple.x*k*1.6,(k*k-.12)*stretch)).rgb,vec3(5.))*w;all+=w;
    }return sum/all;}
  float haze(float far){float k=far/fogFar;return 1.-exp(-k*k*1.6);}`;

export function roadMaterial(theme, track) {
  const look = theme.look;
  return new T.ShaderMaterial({
    uniforms: { ...mirror, ...air, grain: { value: noise() }, halfWide: { value: track.half }, finish: { value: track.finish },
      warm: { value: color(look.lamp) }, base: { value: color(look.asphalt) }, sky: { value: color(look.mid) }, gap: { value: LAMP_GAP },
      cars: { value: Array.from({ length: 4 }, () => new T.Vector4(0, 1e4, 0, 0)) },
        carColor: { value: Array.from({ length: 4 }, () => new T.Color()) }, carHead: { value: [0, 0, 0, 0] }, carUp: { value: [0, 0, 0, 0] },
        carStop: { value: [0, 0, 0, 0] } },
    vertexShader: `
      attribute vec2 road; varying vec2 vRoad; varying vec3 vWorld;
      void main(){vRoad=road;vec4 w=modelMatrix*vec4(position,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `
      varying vec2 vRoad; uniform float halfWide,finish,gap; uniform vec3 warm,base,sky; uniform vec4 cars[4]; uniform vec3 carColor[4];
      uniform float carHead[4],carUp[4],carStop[4]; ${COMMON}
    float line(float d,float wide,float soft){return 1.-smoothstep(wide-soft,wide+soft,abs(d));}
    void main(){
      float s=vRoad.x,d=vRoad.y,far=distance(cameraPosition,vWorld),soft=max(.012,far*.0011);vec3 eye=(cameraPosition-vWorld)/far;
      vec4 spots=texture2D(grain,vWorld.xz*.021),fine=texture2D(grain,vWorld.xz*.19),dust=texture2D(grain,vWorld.xz*1.7);
      float near=1.-smoothstep(12.,46.,far);
      vec3 albedo=base*(.62+.7*spots.r)*(1.-.35*near*(dust.b-.5))*(.86+.28*fine.g);
      // колеи темнее, стыки плит еле видны
      float ruts=line(abs(abs(d)-halfWide*.25)-1.,.42,.3);albedo*=1.-.13*ruts;
      // разметка: пунктир посередине, как на обложке, и две полосы тоньше
      float dash=smoothstep(.0,.12,mod(s,10.)-.1)*(1.-smoothstep(4.4,4.52,mod(s,10.)));
      float worn=.72+.28*smoothstep(.3,.6,fine.g);
      float mark=line(d,.13,soft)*dash;
      mark=max(mark,.55*line(abs(d)-halfWide*.5,.07,soft)*step(5.,mod(s+3.,10.)));
      mark=max(mark,.9*line(abs(d)-halfWide+.95,.08,soft));
      // поребрик красно-белый
      float kerb=smoothstep(halfWide-.62-soft,halfWide-.62+soft,abs(d)),teeth=smoothstep(-.04,.04,sin(s*2.1));
      vec3 paint=mix(vec3(.72),vec3(.62,.035,.05),teeth);
      // старт и финиш шашечками
      float check=0.;
      for(int i=0;i<2;i++){
        float o=s-(i==0?1.6:finish);
        if(o>-0.2&&o<3.){vec2 q=floor(vec2(o/.75,d/.75));check=mod(q.x+q.y,2.);albedo=mix(albedo,vec3(check*.75+.015),.94);mark=0.;}
      }
      albedo=mix(albedo,vec3(.74)*worn,mark*(1.-kerb));albedo=mix(albedo,paint*worn,kerb*.9);
      // свет фонарей: тёплые круги под каждым
      float row=s/gap,pool=0.;
      for(int i=0;i<3;i++){
        float ds=(row-floor(row+.5)-float(i-1))*gap;
        for(int j=0;j<2;j++){float dd=d-(j==0?-1.:1.)*(halfWide-1.6);float r=ds*ds+dd*dd;pool+=1./pow(1.+r/34.,1.7);}
      }
      vec3 light=sky*.42+warm*pool*1.05+vec3(.8,.85,1.)*flash*.5;
      vec3 extra=vec3(0.);float under=1.;
      for(int i=0;i<4;i++){
        vec2 o=vWorld.xz-cars[i].xy;float c=cos(cars[i].z),n=sin(cars[i].z);vec2 p=vec2(o.x*c+o.y*n,o.y*c-o.x*n);if(dot(o,o)>1600.)continue;
        float up=carUp[i],box=length(max(abs(p)-vec2(.82,2.0),0.))+min(max(abs(p.x)-.82,abs(p.y)-2.),0.)*.6;
        under*=mix(1.,smoothstep(-.35,.7+up,box),.93/(1.+up*.8));
        extra+=carColor[i]*cars[i].w*(exp(-max(box,0.)*1.25)*smoothstep(-.2,.35,box)+.22*exp(-max(box,0.)*.42))*(1.35/(1.+up));
        float t=-p.y-2.1;if(t>0.){float w=.62+t*.3;extra+=vec3(.86,.93,1.)*carHead[i]*exp(-p.x*p.x/(w*w))*smoothstep(0.,1.6,t)*exp(-t*.115)*.62;}
        float b=p.y-2.1;if(b>0.)extra+=vec3(1.,.1,.05)*(.35+carStop[i])*exp(-p.x*p.x*.5)*exp(-b*.75)*.8;
      }
      // лужи: пятна, где отражение чистое
      float pools=smoothstep(.42,.63,spots.r*.62+texture2D(grain,vWorld.xz*.062).a*.38+rain*.05);
      vec2 rp=texture2D(grain,vec2(d*.045,s*.21)+vec2(0.,time*.012)).rg-.5+(texture2D(grain,vec2(d*.16,s*.6)).rg-.5)*.6;
      float calm=mix(1.,.34,pools);vec2 ripple=vec2(rp.x*.034,rp.y*.05)*calm/(1.+far*.02);
      float drops=0.;
      if(rain>0.&&far<48.){
        vec2 g=vWorld.xz*1.9,id=floor(g),f=fract(g)-.5; float h=fract(sin(dot(id,vec2(41.3,289.1)))*43758.5),life=fract(time*1.7+h*7.);
        vec2 c=(vec2(fract(h*13.),fract(h*71.))-.5)*.5; float r=length(f-c);
        drops=line(r-life*.4,.03,.035)*(1.-life)*(1.-life)*step(.5,fract(h*37.))*rain*(1.-far/48.); ripple+=normalize(f-c+.001)*drops*.02;
      }
      float slope=pow(1.-clamp(eye.y,0.,1.),2.3),shine=mix(.13,.92,slope)*mix(.5,1.,pools)*(1.-.45*kerb);
      vec3 seen=wetPower>0.?wet(ripple,mix(.09,.022,pools)):mix(fogColor*.5,sky,.5)+warm*pow(pool,2.)*.35;
      vec3 c=albedo*(light*under+extra*.9)*(1.-shine*.55)+(seen*shine+extra*shine*.18)*mix(1.,under,.75)+drops*.12*(light+.3);
      gl_FragColor=vec4(mix(c,fogColor,haze(far)),1.);
    }` });
}

export function waterMaterial(theme) {
  const look = theme.look;
  return new T.ShaderMaterial({
    uniforms: { ...mirror, ...air, grain: { value: noise() }, deep: { value: color(look.water) }, sky: { value: color(look.mid) } },
    vertexShader: 'varying vec3 vWorld;void main(){vec4 w=modelMatrix*vec4(position,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `
      uniform vec3 deep,sky;${COMMON}
    void main(){
      float far=distance(cameraPosition,vWorld);vec3 eye=(cameraPosition-vWorld)/far;
      vec2 a=texture2D(grain,vWorld.xz*.017+vec2(time*.006,time*.009)).rg-.5, b=texture2D(grain,vWorld.xz*.061-vec2(time*.013,time*.007)).rg-.5,
        w=a+b*.7;
      float slope=pow(1.-clamp(eye.y+w.x*.25,0.,1.),2.);
      vec3 seen=wetPower>0.?wet(vec2(w.x*.014,w.y*.035)/(1.+far*.02),.2):mix(sky,fogColor,.6);
      vec3 c=deep*(.7+.6*a.x)+seen*mix(.1,.62,slope)+sky*.05+vec3(.5,.55,.7)*flash*.3;
      gl_FragColor=vec4(mix(c,fogColor,haze(far)*.92),1.);
    }` });
}

export function roadMeshes(track) {
  const theme = track.theme, h = track.half, group = new T.Group(), end = track.end - STEP;
  const road = new T.Mesh(ribbon(track, FROM, end, [[-h - EDGE, 0], [-h * .5, 0], [0, 0], [h * .5, 0], [h + EDGE, 0]]), roadMaterial(theme, track));
  const water = new T.Mesh(new T.PlaneGeometry(2400, 2400), waterMaterial(theme)); water.rotation.x = -Math.PI / 2; water.position.y = -1.35;
  for (const m of [road, water]) { m.frustumCulled = false; m.layers.set(NO_MIRROR); group.add(m); }
  // Боковина дороги над водой
  const side = new T.MeshBasicMaterial({ color: color(theme.look.wall), side: T.DoubleSide, fog: true });
  for (const s of [-1, 1]) {
    const wall = new T.Mesh(ribbon(track, FROM, end, [[s * (h + EDGE), 0], [s * (h + EDGE), -1.5]], 2), side);
    wall.frustumCulled = false; wall.layers.set(NO_MIRROR); group.add(wall);
  }
  return { group, road, water, uniforms: road.material.uniforms };
}
