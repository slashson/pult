// Пустые стопки на столе часовщика. Одна замкнутая стенка со скруглённым краем,
// углублением в подошве и мягкой огранкой, которая сходит на нет кверху.
import * as T from './lib/three.js';

function tumbler() {
  const outside = [
    [0,.064],[.54,.064],[.65,.048],[.693,.014],[.72,.006],[.75,.006],[.78,.018],
    [.8,.043],[.81,.08],[.816,.135],[.83,.28],[.845,.43],[.858,.56],
    [.886,.85],[.94,1.4],[.97,1.7],[.989,1.9],[1.01,2.1],[1.032,2.34],
  ];
  const profile = outside.concat([
    [1.077,2.8],[1.081,2.853],[1.078,2.875],[1.067,2.892],[1.049,2.9],
    [1.029,2.898],[1.014,2.887],[1.006,2.866],[.999,2.81],
    [.756,.604],[.748,.553],[.734,.509],[.708,.473],[.664,.45],[.595,.437],[.46,.433],[0,.433]
  ]);
  const cuts = 16, segments = cuts*8;
  const g = new T.LatheGeometry(profile.map(p => new T.Vector2(...p)),segments);
  const p = g.attributes.position;
  for (let i=0; i<p.count; i++) {
    const y = p.getY(i), a = 2*Math.PI*Math.floor(i/profile.length)*cuts/segments;
    if (i%profile.length >= outside.length) continue;
    const strength = T.MathUtils.smoothstep(y,.13,.61)*(1-T.MathUtils.smoothstep(y,1.4,2.34));
    const r = 1 - .0032*strength*(.5+.5*Math.cos(a));
    p.setXYZ(i,p.getX(i)*r,y,p.getZ(i)*r);
  }
  g.computeVertexNormals();
  // У шва развёртки две вершины, но одна нормаль.
  const n = g.attributes.normal, v = new T.Vector3(), w = new T.Vector3();
  for (let i=0; i<profile.length; i++) {
    const j = i+segments*profile.length;
    v.fromBufferAttribute(n,i).add(w.fromBufferAttribute(n,j)).normalize();
    n.setXYZ(i,v.x,v.y,v.z); n.setXYZ(j,v.x,v.y,v.z);
  }
  return g;
}

const vertex = `
varying vec3 pos, norm, eye;
void main(){
  pos = position;
  norm = normal;
  eye = cameraPosition - modelMatrix[3].xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
}`;

const fragment = `
varying vec3 pos, norm, eye;
uniform sampler2D sceneColor;
uniform vec4 pane;
uniform mat4 projectionMatrix;
uniform vec3 origin, lamp, sun, warm, cool, blaze;
uniform float dim, power, lampPower;
const float indexGlass = 1.51;

// Два усечённых конуса. Ближний корень для входа в полость, дальний для выхода.
// Возвращаем длину отрезка и нормаль навстречу лучу.
float wall(vec3 p, vec3 d, bool inner, float side, out vec3 n) {
  float slope = inner ? .11 : .098, r = (inner ? .69 : .803)+slope*p.y;
  float dr = d.y*slope, a = dot(d.xz,d.xz)-dr*dr;
  float b = dot(p.xz,d.xz)-r*dr, c = dot(p.xz,p.xz)-r*r;
  float det = b*b-a*c;
  float t = (-b+side*sqrt(max(0.,det)))/(abs(a) < .00001 ? .00001 : a);
  if (det<0. || t<=.0001) t = 100.;
  float cap = d.y>0. ? 2.9 : (inner ? .433 : .045);
  float limit = abs(d.y)<.00001 ? 100. : (cap-p.y)/d.y;
  if (side>0. && limit<t) {
    n = vec3(0.,-sign(d.y),0.);
    return max(0.,limit);
  }
  vec3 hit = p+t*d;
  n = -side*normalize(vec3(hit.x,-slope*(r+t*dr),hit.z));
  return t;
}

// Окно с переплётами, тёплая лампа и холодный боковой свет.
// Направление бликов меняется вместе с камерой и временем на будильнике.
vec3 room(vec3 p, vec3 r) {
  vec3 sky = mix(cool,vec3(1.),.38)*dim;
  vec3 gold = mix(warm,vec3(1.),.48)*power;
  vec3 color = mix(vec3(.075,.062,.07)*dim,sky*.24,smoothstep(-.4,.8,r.y));
  vec2 q = p.xy+r.xy*(23.+p.z)/max(.01,-r.z);
  float paneX = smoothstep(-39.,-37.,q.x)*(1.-smoothstep(2.,3.,q.x));
  float slats = smoothstep(.1,.26,abs(fract((q.y-5.44)/3.65+.5)-.5));
  float frame = smoothstep(.055,.105,abs(fract((q.x-3.)/8.5+.5)-.5));
  float win = paneX*smoothstep(.02,.17,-r.z)*smoothstep(.2,2.,q.y);
  color += (gold*.64+blaze*2.)*win*(.16+.84*slats)*frame;
  color += gold*6.*pow(max(0.,dot(r,sun)),220.);
  vec3 bulb = lamp-p;
  color += vec3(1.,.65,.23)*lampPower*24.*pow(max(0.,dot(r,normalize(bulb))),130.);
  // Светлые полоски от вертикальных кромок по бокам окна.
  float bar = abs(r.x-.31*r.z);
  float strip = 1.-smoothstep(.012,.036,abs(bar-.91));
  strip += .45*(1.-smoothstep(.004,.012,abs(bar-.85)));
  color += mix(sky,gold*.24,smoothstep(.15,.95,r.x))*strip*4.5*smoothstep(-.7,.1,r.y);
  float side = abs(r.x+.34*r.z);
  color += sky*(1.-smoothstep(.03,.16,abs(side-.94)))*smoothstep(-.64,.18,r.y)*1.6;
  return color;
}

vec3 behind(vec3 q, vec3 ray) {
  // На пути вниз фон близок: луч упирается в столешницу.
  vec3 target = q+ray*clamp(q.y/max(.01,-ray.y),0.,7.);
  vec4 clip = projectionMatrix*vec4(mat3(viewMatrix)*(target-eye),1.);
  vec2 uv = (gl_FragCoord.xy-pane.xy)/pane.zw;
  vec2 offset = (.5+.5*clip.xy/max(.1,clip.w)-uv)*pane.zw;
  float reach = .47*pane.w*projectionMatrix[1][1]/max(1.,length(pos-eye));
  offset /= sqrt(1.+dot(offset,offset)/(reach*reach));
  vec2 edge = min(uv,1.-uv)*pane.zw;
  vec2 st = uv+offset/pane.zw*smoothstep(0.,length(offset)+1.,min(edge.x,edge.y));
  vec2 fringe = .012*(st-uv);
  vec3 rgb = vec3(texture2D(sceneColor,st-fringe).r,texture2D(sceneColor,st).g,texture2D(sceneColor,st+fringe).b);
  return pow(rgb,vec3(2.2));
}

void main(){
  vec3 p = pos, v = normalize(p-eye), N = normalize(norm);
  vec3 table = cameraPosition-origin-eye;
  vec3 d = refract(v,N,1./indexGlass), n;
  float path = 0.;
  bool openTop = false;
  float edge = pow(1.-clamp(-dot(v,N),0.,1.),5.);
  float fresnel = .045+.955*edge;
  vec3 r = reflect(v,N);
  vec3 light = mix(cool*dim,warm*power*.28,smoothstep(-.85,.45,dot(N,sun)));
  light = mix(light,vec3(dim),.47)+.25*blaze;
  float base = 1.-smoothstep(.11,.54,p.y);
  float lip = smoothstep(2.837,2.895,p.y);
  float rim = 0., foot = 0.;
  float facing = abs(dot(v,N));
  // У силуэта окно сжимается до долей пикселя. Оставляем усреднённый свет.
  vec3 shine = mix(light*.5,min(room(table+p,r),vec3(6.)),smoothstep(.06,.32,facing))*fresnel;
  // Снаружи видны обе стенки. Если смотрим сверху в стопку, первая уже позади.
  float t = wall(p,d,true,-1.,n);
  float y = p.y+t*d.y;
  if (t<3. && y>.433 && y<2.9 && dot(N.xz,p.xz)>.1) {
    vec3 air = refract(d,n,indexGlass);
    if (dot(air,air)>.5) {
      p += t*d; path += t;
      t = wall(p,air,true,1.,n);
      p += t*air;
      float gap = .69+.11*p.y-length(p.xz);
      rim = smoothstep(2.8,2.9,p.y)*(1.-smoothstep(.01,.16,gap));
      foot = (1.-smoothstep(.435,.555,p.y))*(1.-smoothstep(.025,.19,gap));
      if (n.y<-.9) {
        // Через открытый верх луч больше не пересекает стекло.
        d = air;
        openTop = true;
      } else {
        if (foot>0.) {
          vec3 side = vec3(-p.x,.11*length(p.xz),-p.z);
          n = normalize(mix(side,vec3(0.,1.,0.),smoothstep(-.076,.065,gap-(p.y-.433))));
        }
        vec3 back = room(table+p,reflect(air,n));
        shine += min(back,vec3(1.7))*(.033+.062*foot+.065*rim);
        d = refract(air,n,1./indexGlass);
      }
    }
  }
  vec3 ray = d;
  if (!openTop) {
    t = wall(p,d,false,1.,n);
    p += d*t; path += t;
    ray = refract(d,n,indexGlass);
    // Полное внутреннее отражение у подошвы и на крутых гранях.
    if (dot(ray,ray)<.5) {
      d = reflect(d,n);
      t = wall(p,d,false,1.,n);
      p += d*t; path += t;
      ray = refract(d,n,indexGlass);
    }
  }
  vec3 through = dot(ray,ray)<.5 ? min(room(table+p,reflect(d,n)),vec3(2.))*.29 : behind(p,ray);
  vec3 absorb = exp(-vec3(.31,.14,.19)*path);
  // У самой кромки отражаются и верхняя, и нижняя поверхности стекла.
  float bevel = exp(-abs(pos.y-.062)*59.)+.49*exp(-abs(pos.y-.14)*64.);
  vec2 radial = pos.xz/max(.01,length(pos.xz));
  float fleck = pow(abs(dot(normalize(vec2(.95,.24)),radial)),12.);
  float band = .53*lip+.41*rim+.16*foot+.47*bevel;
  float flash = pow(max(0.,dot(r,sun)),24.)*power*.6;
  shine += light*(band*(.22+1.5*fleck+flash)+.18*edge);
  shine += light*(.21+.34*fleck)*exp(-abs(facing-.42)*31.)*(1.-smoothstep(.36,.68,abs(v.y)));
  shine += light*base*(.021+.12*abs(N.y)+.07*pow(abs(r.x),8.));
  vec3 color = through*absorb*(1.-fresnel)*(1.-.54*band)+shine/(1.+.45*shine);
  gl_FragColor = vec4(color,1.);
  #include <colorspace_fragment>
}`;

export function glasses(root, uniforms) {
  const shape = tumbler(), sceneColor = { value: null }, pane = new T.Vector4(), corner = new T.Vector2();
  const mat = new T.ShaderMaterial({
    vertexShader: vertex, fragmentShader: fragment, uniforms: { ...uniforms, sceneColor, pane: { value: pane } },
    transparent: true, blending: T.NoBlending
  });
  // Обычно на камеру хватает одного снимка. Если стопки в кадре перекрываются,
  // перед ближней обновляем фон, чтобы через неё было видно уже нарисованную дальнюю.
  shape.computeBoundingSphere();
  const { center, radius } = shape.boundingSphere;
  const previous = new T.Vector3(), current = new T.Vector3();
  const angle = v => Math.asin(Math.min(1,(radius+.5)/v.length())); // с запасом на преломление
  let frame = -1;
  function capture(renderer,scene,camera) {
    current.copy(center).applyMatrix4(this.matrixWorld).sub(camera.position);
    if (frame === renderer.info.render.frame && previous.angleTo(current)>angle(previous)+angle(current)) return;
    previous.copy(current);
    frame = renderer.info.render.frame;
    renderer.getCurrentViewport(pane);
    const { x, y, z: w, w: h } = pane;
    if (sceneColor.value?.image.width !== w || sceneColor.value.image.height !== h) {
      sceneColor.value?.dispose();
      sceneColor.value = new T.FramebufferTexture(w,h);
      sceneColor.value.minFilter = sceneColor.value.magFilter = T.LinearFilter;
    }
    renderer.copyFramebufferToTexture(corner.set(x,y),sceneColor.value);
    mat.uniformsNeedUpdate = true;
  }
  for (const { value } of [uniforms.glassA,uniforms.glassB]) {
    const m = new T.Mesh(shape,mat);
    m.position.set(value.x,0,value.y);
    m.renderOrder = 2;
    m.onBeforeRender = capture;
    root.add(m);
  }
}
