// Вовико: медвежья фигура в мохнатой куртке. Всё из гладких оболочек, коробок здесь нет. Фотографии не загружаются.
import {T,pi,clamp,smooth,paint,lit,group,mesh,ball,texture} from './model.js'
import {curve,surface,mane,eye,arch,mouth,yell,dice} from './sculpt.js'
import {limb} from './body.js'
import {fuse} from './kit.js'

const {lerp}=T.MathUtils
export const skin=0xefb491
export const figure={shoulder:[.47,.69],hips:.21,head:[1.321,1],neck:0,arm:.56,hand:.95,shoe:.98,crouch:.75}
const white=0xfffcf4,red=paint(0xd2304c,.62,.02),wine=0x8e1a36,onyx=0x15151d
const silver=paint(0xceced2,.26,.56),pants=paint(0x2b2a35,.82,.02),under=paint(0x474a55,.95,0)

/* ---------- лепка ---------- */
// Плавная кривая через ряды чисел: t от 0 до 1.
function along(rows,t){
  const x=clamp(t)*(rows.length-1),k=Math.min(rows.length-2,Math.floor(x)),u=x-k,at=j=>rows[Math.max(0,Math.min(rows.length-1,j))]
  return rows[0].map((_,c)=>{
    const a=at(k-1)[c],b=at(k)[c],d=at(k+1)[c],e=at(k+2)[c]
    return .5*(2*b+(d-a)*u+(2*a-5*b+4*d-e)*u*u+(3*b-a-3*d+e)*u*u*u)
  })
}
// Оболочка вокруг вертикали. Ряд: [высота, полуширина, вперёд, назад, сдвиг вперёд]. Угол 0 смотрит вперёд, растёт к +x.
function form(rows,power=2.2){
  const at=(a,t)=>{
    const [y,w,f,b,z=0]=along(rows,t),s=Math.sin(a),c=Math.cos(a),d=c>0?f:b
    const k=(Math.abs(s/Math.max(w,1e-4))**power+Math.abs(c/Math.max(d,1e-4))**power)**(-1/power)
    return [k*s,y,z+k*c]
  }
  const n=new T.Vector3(),p=new T.Vector3(),q=new T.Vector3()
  const normal=(a,t)=>{
    const e=.004,[x,y,z]=at(a+e,t),[u,v,w]=at(a-e,t),[i,j,k]=at(a,Math.min(1,t+e)),[l,m,o]=at(a,Math.max(0,t-e))
    return n.crossVectors(p.set(x-u,y-v,z-w),q.set(i-l,j-m,k-o)).normalize()
  }
  const point=(a,t,off=0)=>{const v=at(a,t);if(off){const m=normal(a,t);v[0]+=m.x*off;v[1]+=m.y*off;v[2]+=m.z*off}return v}
  point.normal=(a,t)=>normal(a,t).clone();point.rows=rows
  return point
}
// Сетка по функции (u, v) → точка. Замкнутая по кругу сшивается без шва.
function skinOf(root,mat,n,m,point,closed=false){
  const o=surface(root,mat,n,m,point)
  if(closed){const N=o.geometry.attributes.normal,v=new T.Vector3(),w=new T.Vector3();for(let j=0;j<=m;j++){const a=j*(n+1),b=a+n;v.fromBufferAttribute(N,a).add(w.fromBufferAttribute(N,b)).normalize();N.setXYZ(a,v.x,v.y,v.z);N.setXYZ(b,v.x,v.y,v.z)}}
  return o
}
const wrapAll=(root,mat,shape,n=48,m=30,off=0,from=0,to=1)=>skinOf(root,mat,n,m,(u,v)=>shape((u-.5)*2*pi,lerp(from,to,v),off),true)
const line=(shape,list,off)=>list.map(([a,t])=>shape(a,t,off))

/* ---------- мех ---------- */
// Мягкие пряди внахлёст: на каждой нарисован пучок волос с рваным концом. Свет берут с поверхности под собой, кончики светлее корней.
// Шуба чуть светится холодным серым, к кончикам сильнее: на тёплых аренах и на выборе бойца она иначе рыжеет.
let shag
const furry=()=>shag??=pelt(.85)
const pelt=glow=>{
  const strands=shade=>{const rand=dice(23);return texture((c,w,h)=>{
    c.clearRect(0,0,w,h);c.lineCap='round'
    // Сплошная середина у корня, к концу пучок распадается на отдельные волоски.
    for(let j=0;j<120;j++){
      const x=rand()*2-1,end=h*(.05+.5*Math.abs(x)**1.6+.2*rand()),g=Math.round(166+89*rand()),X=w/2+x*w*.44
      c.strokeStyle=`rgb(${g},${g},${g})`;c.lineWidth=1.8+3*rand()
      c.beginPath();c.moveTo(X,h+6);c.quadraticCurveTo(X+x*4,h*.6,w/2+x*w*.27+(rand()-.5)*9,end);c.stroke()
    }
    if(shade){const g=c.createLinearGradient(0,h,0,h*.15);g.addColorStop(0,'#000');g.addColorStop(.35,'rgba(0,0,0,.7)');g.addColorStop(1,'rgba(0,0,0,0)');c.globalCompositeOperation='source-atop';c.fillStyle=g;c.fillRect(0,0,w,h)}
  },128,192)}
  const m=new T.MeshStandardMaterial({map:strands(false),vertexColors:true,roughness:.9,metalness:0,side:T.DoubleSide,alphaTest:.42,...glow?{emissive:0x8a93a4,emissiveIntensity:glow,emissiveMap:strands(true)}:{}});m.userData.rim=.55;return m
}
const greys=[[0x2a2a2e,0x52535a,0x7f8189],[0x212125,0x40424a,0x666871],[0x303035,0x60626a,0x969aa2],[0x19191d,0x31333a,0x51545c]]
// roots(k, rand) отдаёт {p, n, to}: корень, нормаль и куда причёсано.
function tufts(root,count,roots,{long=.17,wide=.06,lift=.3,tones=greys,seed=71,squeeze=1}={}){
  const rand=dice(seed),V=[],N=[],C=[],U=[],I=[],side=new T.Vector3(),q=new T.Vector3(),n2=new T.Vector3(),mix=new T.Color(),cols=tones.map(l=>l.map(c=>new T.Color(c)))
  for(let k=0;k<count;k++){
    const spot=roots(k,rand);if(!spot)continue
    const {p,n,to}=spot,size=spot.size??1,l=long*size*(.75+.5*rand()),w=wide*size*(.8+.4*rand()),tone=cols[Math.floor(rand()*cols.length)],up=lift*(.7+.6*rand()),shine=.9+.2*rand()
    to.addScaledVector(n,-to.dot(n)).normalize();side.crossVectors(to,n).normalize();to.addScaledVector(side,(rand()-.5)*.8).normalize();side.crossVectors(to,n).normalize()
    const first=V.length/3
    for(let a=0;a<4;a++)for(const b of [-1,1]){
      const u=a/3,h=up*Math.sin(u*2.1)-.03
      q.copy(p).addScaledVector(to,u*l).addScaledVector(side,b*w*(1-.12*u)).addScaledVector(n,h*l);V.push(q.x,q.y*squeeze+(1-squeeze)*p.y,q.z)
      n2.copy(n).addScaledVector(side,b*.3).addScaledVector(to,u*.3-.05).normalize();N.push(n2.x,n2.y,n2.z);U.push((b+1)/2,u)
      mix.copy(tone[0]).lerp(tone[1],smooth(u*2.2)).lerp(tone[2],smooth((u-.42)/.58));C.push(mix.r*shine,mix.g*shine,mix.b*shine)
    }
    for(let a=0;a<3;a++){const o=first+a*2;I.push(o,o+2,o+1,o+1,o+2,o+3)}
  }
  const geo=new T.BufferGeometry();for(const [name,list,size] of [['position',V,3],['normal',N,3],['uv',U,2],['color',C,3]])geo.setAttribute(name,new T.Float32BufferAttribute(list,size));geo.setIndex(I)
  return mesh(root,geo,furry(),0,0,0)
}
// Равномерно по сетке rows × cols со сдвигом рядов, как черепица. place(u, v) → {p, n, to} или null.
const tiles=(rows,cols,place)=>[rows*cols,(k,rand)=>{const r=Math.floor(k/cols),c=k%cols;return place((c+.5*(r%2)+.5*rand())/cols,(r+.15+.7*rand())/rows)}]
const vec=a=>new T.Vector3(...a)

/* ---------- куртка, худи, пояс ---------- */
const coat=form([
  [-.1,.47,.38,.38],[-.05,.56,.45,.45],[.08,.61,.485,.49],[.27,.625,.49,.5],[.46,.61,.465,.49],
  [.63,.585,.43,.465],[.78,.53,.37,.42],[.91,.42,.29,.35],[1.02,.27,.2,.26]
],2.25)
const hoodie=form([[-.1,.42,.36,.3],[-.04,.5,.425,.3],[.1,.53,.455,.3],[.3,.54,.46,.3],[.5,.52,.44,.3],[.68,.47,.405,.3],[.84,.38,.36,.3],[.97,.26,.29,.25]],2.2)
const slip=form([[-.17,.42,.36,.37],[-.13,.49,.41,.42],[-.06,.5,.42,.43],[.02,.47,.4,.42]],2.2)
const seat=form([[-.43,.02,.02,.02],[-.4,.2,.2,.2],[-.32,.36,.3,.32],[-.2,.46,.37,.4],[-.06,.47,.38,.41],[.04,.44,.36,.4]],2.2)
// Куртка распахнута: внизу узко, к груди шире.
const gap=t=>lerp(.4,.66,smooth((t-.3)/.7))
// Полы куртки и шнурки отстают от тела: выше первого числа висят неподвижно, у второго качаются вовсю.
const HEM=[.55,-.35]
function jacket(waist){
  skinOf(waist,under,54,30,(u,v)=>{const g=gap(v);return coat(lerp(g,2*pi-g,u),v)})
  const drop=new T.Vector3()
  tufts(waist,...tiles(22,78,(u,v)=>{
    const g=gap(v)-.02,a=lerp(g,2*pi-g,u),n=coat.normal(a,v);drop.set(0,-1,0)
    return {p:vec(coat(a,v)),n,to:drop.clone()}
  }),{long:.17,wide:.05}).userData.soft=HEM
  // Пушистый борт по обеим сторонам и по низу.
  for(const s of [-1,1]){
    const edge=v=>vec(coat(s*(gap(v)+.02),v,.02))
    curve(waist,under,Array.from({length:9},(_,k)=>edge(k/8).toArray()),.062)
    tufts(waist,...tiles(26,7,(u,v)=>{const c=edge(v),a=(u-.5)*3.3,n=coat.normal(s*gap(v),v),out=new T.Vector3().crossVectors(n,new T.Vector3(0,1,0)).multiplyScalar(-s);const m=n.clone().multiplyScalar(Math.cos(a)).addScaledVector(out,Math.sin(a)*1).normalize();return {p:c.addScaledVector(m,.05),n:m,to:new T.Vector3(0,-1,0).addScaledVector(m,.2)}}),{long:.16,wide:.05,lift:.45,tones:greys.slice(0,3)}).userData.soft=HEM
  }
}
const hang=(g,range)=>{fuse(g);g.traverse(o=>{if(o.isMesh)o.userData.soft=range});g.userData.soft=range}
function sweater(waist,color){
  skinOf(waist,red,30,26,(u,v)=>hoodie(lerp(-1.25,1.25,u),v))
  // Молния, карман-кенгуру, шнурки.
  curve(waist,wine,line(hoodie,Array.from({length:9},(_,k)=>[0,.12+.8*k/8]),.006),.017)
  curve(waist,silver,line(hoodie,Array.from({length:9},(_,k)=>[0,.12+.8*k/8]),.016),.0085)
  const tag=group(waist,...hoodie(0,.83,.035));ball(tag,silver,0,0,0,.02,.026,.012);ball(tag,silver,0,-.055,.006,.014,.036,.009)
  for(const s of [-1,1]){
    skinOf(waist,red,10,10,(u,v)=>hoodie(s*lerp(.05,.62,s>0?u:1-u),lerp(.2,.5,v),.026*Math.sin(pi*clamp(.12+.88*v))+.012))
    curve(waist,wine,line(hoodie,[[s*.1,.5],[s*.3,.49],[s*.4,.4],[s*.46,.24]],.034),.0085)
    const cord=group(waist);curve(cord,white,line(hoodie,[[s*.2,.96],[s*.2,.86],[s*.23,.74],[s*.21,.62-.05*s]],.045),.019)
    ball(cord,white,...hoodie(s*.21,.61-.05*s,.045),.028,.034,.028);ball(cord,silver,...hoodie(s*.212,.585-.05*s,.045),.02,.038,.02);hang(cord,[.95,.45])
  }
  // Резинка худи, футболка и полоска цвета игрока.
  wrapAll(waist,wine,form([[-.09,.45,.4,.36],[-.06,.5,.445,.4],[-.01,.51,.455,.4],[.03,.5,.445,.4]]),44,6)
  wrapAll(waist,paint(white,.8,0),slip,44,8)
  curve(waist,lit(color),Array.from({length:15},(_,k)=>slip(lerp(-1,1,k/14),.66,.014)),.02)
}
function trousers(waist){
  wrapAll(waist,pants,seat,40,16)
  for(const s of [-1,1]){
    const tie=group(waist);curve(tie,white,[seat(s*.07,.86,.05),seat(s*.1,.7,.055),seat(s*(.13+.02*s),.5,.06),seat(s*.14,.36+.05*s,.07)],.0165)
    ball(tie,white,...seat(s*.14,.35+.05*s,.07),.026,.034,.026);hang(tie,[-.02,-.3])
  }
}

/* ---------- капюшон и кепка ---------- */
// Капюшон одной оболочкой: полюс сзади, угол phi идёт по кругу, v от полюса к лицу.
const RIM=1.93
function hood(phi,v,off=0,k=1){
  const a=v*RIM,s=Math.sin(phi),c=Math.cos(phi),low=Math.max(0,-s),r=Math.sin(a),tip=Math.exp(-((a/.62)**2))
  const w=(.71-.1*low**2)*k+off,h=(s>0?.735:.70)*k+off,d=.7*k+off
  return [w*r*c,.0+h*r*s-.13*tip+.05*smooth((a-1.2)/.7)*s,-.13-d*Math.cos(a)-.12*tip+.16*low**1.5*smooth((a-1.1)/.8)]
}
function hooded(head){
  const at=(p,v)=>vec(hood(p,v)),normal=(p,v)=>{const e=.01,x=at(p+e,v).sub(at(p-e,v)),y=at(p,Math.min(1,v+e)).sub(at(p,Math.max(.002,v-e)));return x.cross(y).normalize()}
  skinOf(head,under,44,26,(u,v)=>hood(u*2*pi,v,-.04*smooth((1-v)*5)),true) // видна снаружи: между прядями тёмная основа меха, а не красная подкладка; утоплена, чтобы не протыкала мех
  // Подкладка и красный капюшон худи между мехом и лицом.
  skinOf(head,red,44,12,(u,v)=>{const p=-u*2*pi,[x,y,z]=hood(p,.62+.38*v,0,.93);return [x,y,z+.03]},true)
  const ring=(k,z,r,col)=>{const o=new T.CatmullRomCurve3(Array.from({length:22},(_,j)=>{const [x,y,q]=hood(j/22*2*pi,1,0,k);return new T.Vector3(x,y,q+z)}),true);return mesh(head,new T.TubeGeometry(o,60,r,10,true),col,0,0,0)}
  ring(.885,.045,.075,red);ring(.835,.1,.02,wine);ring(1,.0,.085,under)
  tufts(head,...tiles(24,72,(u,v)=>{const w=.05+.95*Math.sqrt(v),p=u*2*pi,n=normal(p,w);return {p:at(p,w),n,to:at(p,Math.max(.0,w-.08)).sub(at(p,w)).add(new T.Vector3(0,-.06,0)),size:.7+.4*w}}),{long:.18,wide:.056})
  // Макушка капюшона сзади: здесь ряды сходятся, поэтому мех кладём погуще и чешем вниз, поверх самой середины.
  tufts(head,...tiles(11,34,(u,v)=>{const w=.015+.46*Math.sqrt(v),p=u*2*pi+w*2,n=normal(p,w);return {p:at(p,w).addScaledVector(n,.045*Math.exp(-(((w-.28)/.1)**2))),n,to:at(p,w+.08).sub(at(p,w)).multiplyScalar(2.2*v).add(new T.Vector3(0,-.16,0)),size:1.05}}),{long:.19,wide:.066,seed:57})
  // Опушка: густой венчик вокруг лица, смотрит наружу.
  tufts(head,...tiles(9,70,(u,v)=>{
    const p=u*2*pi,c=vec(hood(p,1)),out=new T.Vector3(Math.cos(p),Math.sin(p),0).normalize(),a=lerp(-.7,2.5,v),n=new T.Vector3(0,0,1).multiplyScalar(Math.cos(a)).addScaledVector(out,Math.sin(a)).normalize()
    return {p:c.addScaledVector(n,.07),n,to:out.clone().multiplyScalar(1).add(new T.Vector3(0,-.45,-.15))}
  }),{long:.18,wide:.05,lift:.34,tones:greys.slice(0,3),seed:93})
}
/* ---------- голова ---------- */
// Лицо вылеплено по трём фото от 28 декабря: анфас и оба профиля. Кепка прежняя, сдвинута чуть назад. Не перелепливать без слова Вовы.
let seed=327
function random(){
  seed=seed*16807%2147483647
  return seed/2147483647
}
function cloth(bg,colors,length,count){
  const map=texture((c,w,h)=>{
    c.fillStyle=bg;c.fillRect(0,0,w,h)
    for(let i=0;i<count;i++){
      const x=random()*w,y=random()*h,a=(random()-.5+Math.sin(y*.046+x*.015)*.32)
      const l=random()*length
      c.globalAlpha=.16+random()*.57
      c.strokeStyle=colors[i%colors.length];c.lineWidth=.56+random()*1.7
      c.beginPath();c.moveTo(x,y);c.lineTo(x+a*l,y+l);c.stroke()
    }
  },512,512)
  map.wrapS=map.wrapT=T.RepeatWrapping
  return new T.MeshStandardMaterial({map,roughness:.88})
}
let cotton,flesh
const felt=()=>cotton??=cloth('#45434a',['#737173','#222327','#505257','#949599'],4,50000)
function wire(g,col,points,r,steps=36){
  const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
  return mesh(g,new T.TubeGeometry(path,steps,r,r<.03?6:12,false),col,0,0,0)
}
function patch(g,w,h,point,material){
  const geo=new T.PlaneGeometry(1,1,w,h)
  const {position,uv}=geo.attributes
  for(let j=0;j<position.count;j++)position.setXYZ(j,...point(uv.getX(j),uv.getY(j)))
  position.needsUpdate=true;geo.computeVertexNormals()
  return mesh(g,geo,material,0,0,0)
}
const bell=(x,at,w)=>Math.exp(-(((x-at)/w)**2))
// Ряд: высота, полуширина, вперёд, назад, сдвиг. Лицо длинное: широкий лоб, ровные щёки, крепкая челюсть.
const skull=form([[-.6,.03,.03,.03,.085],[-.585,.15,.14,.13,.085],[-.53,.255,.235,.24,.07],[-.44,.335,.315,.33,.05],[-.33,.385,.37,.39,.04],[-.2,.418,.41,.425,.032],[-.06,.438,.438,.445,.028],[.08,.446,.452,.452,.028],[.2,.438,.45,.45,.03],[.32,.405,.42,.42,.034],[.43,.33,.345,.345,.038],[.51,.2,.21,.21,.04],[.53,.02,.02,.02,.04]],2.12)
// Рельеф: скулы, глазницы, надбровья, место вокруг рта, ямка под губой и подбородок.
const relief=(x,y)=>{
  const a=Math.abs(x)
  return .02*bell(a,.27,.1)*bell(y,-.1,.085)-.03*bell(a,.195,.1)*bell(y,.02,.065)+.024*bell(a,.16,.17)*bell(y,.13,.045)+.024*bell(a,0,.17)*bell(y,-.3,.08)-.016*bell(a,0,.11)*bell(y,-.415,.03)+.04*bell(a,0,.12)*bell(y,-.51,.07)-.01*bell(a,.36,.06)*bell(y,-.3,.1)
}
const heights=Array.from({length:201},(_,k)=>along(skull.rows,k/200)[0])
const level=y=>{let a=0,b=200;while(b-a>1){const m=(a+b)>>1;heights[m]<y?a=m:b=m}return clamp((a+(y-heights[a])/Math.max(1e-5,heights[b]-heights[a]))/200)}
const round=(x,w)=>Math.max(0,1-Math.abs(x/Math.max(w,.01))**2.12)**(1/2.12)
const face=(x,y,off=0)=>{const [,w,f,,z]=along(skull.rows,level(y)),q=round(x,w);return [x,y,z+(f+relief(x,y)*Math.min(1,q*2.2))*q+off]}
const lump=(a,t,off=0)=>{const p=skull(a,t,off);if(p[2]>.03&&Math.cos(a)>0){const [,w]=along(skull.rows,t),q=round(p[0],w);p[2]+=relief(p[0],p[1])*Math.min(1,q*2.2)*q}return p}
// Развёртка: спереди точек больше, чем сзади. turn(u) — угол, spin(a) — обратно.
const turn=u=>{const k=2*u-1;return pi*(.5*k+.5*k**3)}
const spin=a=>{let lo=0,hi=1;for(let j=0;j<22;j++){const m=(lo+hi)/2;turn(m)<a?lo=m:hi=m}return (lo+hi)/2}
// Борода: тёмная полоса по челюсти, к щеке редеет, у губ светлая и реденькая. Возвращает [густота, светлота].
const jaws=Array.from({length:301},(_,k)=>along([[-.485],[-.455],[-.375],[-.29],[-.2],[-.09],[.05],[.2]],k/300)[0]),jawline=a=>jaws[Math.min(300,Math.round(Math.abs(a)/1.75*300))]
const whiskers=(a,x,y)=>{
  const k=Math.abs(a),b=Math.abs(x);if(k>1.95||y>.2)return [0,0]
  const back=1-smooth((k-1.62)/.2),line=jawline(a),band=smooth((line+.04-y)/.1),fuzz=.36*smooth((line+.17-y)/.15)*smooth((k-.3)/.35)
  const chin=.7*smooth((-.44-y)/.05)*(1-smooth((b-.2)/.08)),soul=.5*bell(x,0,.035)*bell(y,-.405,.022)
  const over=-.262+.012*bell(x,0,.05)-.35*b*b,lip=.66*smooth((.2-b)/.045)*smooth((over+.022-y)/.02)*smooth((y-over+.034)/.018)*(1-.35*bell(x,0,.014))
  const link=.42*bell(b,.192,.024)*smooth((-.265-y)/.04)*smooth((y+.47)/.05)
  return [clamp(Math.max(band*back,fuzz*back,chin,soul,lip,link)),clamp(.8-.75*smooth((b-.1)/.15)+(y>-.36?.2:-.15))]
}
// Кожа одной картинкой: румянец, тени, борода волосок к волоску.
const complexion=()=>flesh??=new T.MeshStandardMaterial({roughness:.56,metalness:0,map:texture((c,w,h)=>{
  const img=c.createImageData(w,h),rand=dice(311),mix=new T.Color(),base=new T.Color(skin),hot=new T.Color(0xe8705f),dim=new T.Color(0xb3705c),dark=new T.Color(0x4a3122),fair=new T.Color(0x8f6848),hair=new T.Color(0x6a4a33),tone=new T.Color()
  // Густоту бороды запоминаем по точкам: по ней же потом сеем волоски.
  const thick=new Float32Array(w*h),pale=new Float32Array(w*h),turns=Float32Array.from({length:w},(_,i)=>turn((i+.5)/w))
  for(let j=0;j<h;j++){
    const [y,W,F,B]=along(skull.rows,1-(j+.5)/h)
    for(let i=0;i<w;i++){
      const a=turns[i],sn=Math.sin(a),cs=Math.cos(a),x=sn*(Math.abs(sn/W)**2.12+Math.abs(cs/(cs>0?F:B))**2.12)**(-1/2.12),b=Math.abs(x),front=smooth(cs*2.2)
      mix.copy(base).lerp(hot,front*(.4*bell(b,.27,.115)*bell(y,-.12,.1)+.32*bell(b,0,.085)*bell(y,-.15,.07)+.1*bell(y,.2,.1)))
      mix.lerp(dim,front*clamp(.34*bell(b,.17,.07)*bell(y,-.075,.022)+.3*bell(b,.085,.04)*bell(y,.07,.06)+.3*bell(b,0,.08)*bell(y,-.408,.022)+.32*bell(b,.165+.3*(-.2-y),.016)*bell(y,-.235,.05)))
      const [k,light]=whiskers(a,x,y);if(k>0){thick[j*w+i]=k;pale[j*w+i]=light;tone.copy(dark).lerp(fair,light);mix.lerp(tone,k**.85*(.93-.3*light))}
      // Волосы под кепкой: виски и затылок.
      const line=lerp(.36,-.06,smooth((Math.abs(a)-1.12)/.3))-.2*smooth((Math.abs(a)-1.9)/.5);mix.lerp(hair,.95*smooth((y-line)/.05))
      const o=4*(j*w+i),q=mix.convertLinearToSRGB();img.data[o]=255*q.r;img.data[o+1]=255*q.g;img.data[o+2]=255*q.b;img.data[o+3]=255
    }
  }
  c.putImageData(img,0,0);c.lineCap='round'
  const darks=['#3f2a1d','#553a28','#6b4a33'],fairs=['#7d5a3d','#a27a55','#c39a70']
  for(let n=0;n<80000;n++){
    const X=rand()*w,Y=(1-rand()*.72)*h,p=Math.min(h-1,Math.floor(Y))*w+Math.floor(X),k=thick[p],light=pale[p],a=turns[Math.floor(X)];if(rand()>k*1.05)continue
    const l=5+8*rand()*k;c.globalAlpha=(.2+.5*rand())*(.45+.55*k);c.strokeStyle=(rand()<light?fairs:darks)[n%3];c.lineWidth=.7+(.4+.9*k)*rand()
    c.beginPath();c.moveTo(X,Y);c.lineTo(X+a*2.6+(rand()-.5)*4,Y+l);c.stroke()
  }
},1024,768)})
// Сетка головы и носа с местом на общей картинке.
function skinned(root,n,m,point,uv){
  const o=surface(root,complexion(),n,m,point),at=o.geometry.attributes.uv
  if(uv)for(let j=0;j<at.count;j++)at.setXY(j,...uv(at.getX(j),at.getY(j)))
  return o
}
// Нос прямой и крепкий: ровная спинка от бровей, широкий круглый кончик, крылья.
function snout(head){
  const TOP=.1,END=-.236
  const bump=(x,y)=>{
    const u=clamp((.085-y)/.255),m=Math.abs(x),fall=smooth((y-END-.004)/.036)
    const ridge=lerp(.016,.092,smooth(u*1.02)**1.15)*Math.exp(-((m/lerp(.05,.07,u))**2.2)),tip=.06*Math.exp(-((m/.068)**2.3)-(((y+.158)/.055)**2)),wing=.05*Math.exp(-(((m-.084)/.032)**2)-(((y+.182)/.034)**2))
    return fall*(ridge+tip+wing)*smooth((TOP-y)/.06)
  }
  skinned(head,44,48,(u,v)=>{
    const x=lerp(-.17,.17,u),y=lerp(END-.014,TOP+.01,v),b=bump(x,y),edge=Math.max(smooth((Math.abs(x)-.125)/.04),smooth((y-TOP+.02)/.03),smooth((END+.002-y)/.012))
    const p=face(x,y,b-.004*edge);p[1]-=.018*smooth((b-.05)/.08)*smooth((-.1-y)/.08);return p
  },(u,v)=>{const x=lerp(-.17,.17,u)*.92,y=lerp(END-.014,TOP+.01,v),t=level(y),[,W]=along(skull.rows,t);return [spin(Math.asin(clamp(Math.abs(x)/W)**1)*Math.sign(x)*1.02),t]})
  for(const s of [-1,1]){const o=ball(head,paint(0x8a4d3f,.9,0),...face(s*.041,-.222,.042),.018,.008,.02);o.rotation.z=s*.3}
}
// Короткая щетина торчит по челюсти и подбородку, чтобы край бороды был живым.
let bristles
const scruff=head=>mesh(head,...bristles??=(()=>{
  const V=[],N=[],C=[],rand=dice(67),n=new T.Vector3(),side=new T.Vector3(),tones=[0x38251a,0x483021,0x5a3d2a,0x8a6546].map(c=>new T.Color(c))
  for(let j=0;j<19000;j++){
    const a=lerp(-1.75,1.75,rand()),y=lerp(-.592,.1,rand()**1.25),t=level(y),[k,light]=whiskers(a,skull(a,t)[0],y);if(rand()>(k-.42)*1.8)continue
    const p=lump(a,t,.001);n.copy(skull.normal(a,t));side.set(rand()-.5,rand()-.5,rand()-.5).cross(n).normalize()
    const l=(.016+.02*rand())*(.55+.6*k),w=.0032+.003*rand(),col=tones[Math.min(3,Math.floor((light*.6+rand()*.5)*4))]
    V.push(p[0]-side.x*w,p[1]-side.y*w,p[2]-side.z*w,p[0]+side.x*w,p[1]+side.y*w,p[2]+side.z*w,p[0]+(n.x*.7+(rand()-.5)*.35)*l,p[1]+(n.y*.45-.8)*l,p[2]+(n.z*.7+(rand()-.5)*.3)*l)
    for(const q of [.85,.85,1.08]){N.push(n.x,n.y,n.z);C.push(col.r*q,col.g*q,col.b*q)}
  }
  const geo=new T.BufferGeometry();for(const [name,list] of [['position',V],['normal',N],['color',C]])geo.setAttribute(name,new T.Float32BufferAttribute(list,3))
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.85,metalness:0});mat.userData.rim=.12;return [geo,mat]
})(),0,0,0)
function cap(head,side){
  const hat=group(head,0,.268,.05);hat.rotation.x=-.09
  const fabric=felt()
  // Опускаем до козырька только нижний край тульи.
  const crown=new T.SphereGeometry(1,48,20,0,2*pi,0,pi*.54)
  mesh(hat,crown,fabric,0,.041,0).scale.set(.529,.417,.555)
  const visor=(u,v)=>{
    const x=(u-.5)*1.116,depth=Math.sqrt(Math.max(0,1-(2*u-1)**2))
    return [x,.038-.147*(2*u-1)**2-.032*v,.103+depth*(.263+.501*v)]
  }
  const brim=fabric.clone();brim.side=T.DoubleSide
  patch(hat,40,8,visor,brim)
  wire(hat,0x56545a,Array.from({length:31},(_,i)=>visor(i/30,1)),.021)
  wire(hat,0x8c8990,Array.from({length:31},(_,i)=>visor(i/30,.914)),.004)
  // Строчки на козырьке, швы между клиньями, люверсы и кнопка на макушке.
  for(const v of [.72,.5,.28])wire(hat,0x6b696f,Array.from({length:31},(_,i)=>{const [x,y,z]=visor(.03+i*.94/30,v);return [x,y+.004,z]}),.0032)
  const dome=(a,y,k=1.004)=>{const r=Math.sqrt(Math.max(0,1-((y-.041)/.417)**2));return [Math.sin(a)*r*.529*k,.041+(y-.041)*k,Math.cos(a)*r*.555*k]}
  for(const a of [-2.25,-.93,.93,2.25,pi])wire(hat,0x2b2a2f,Array.from({length:12},(_,i)=>dome(a,.05+i*.4/11)),.0052)
  for(const a of [-1.35,1.35,-2.7,2.7])ball(hat,0x17171c,...dome(a,.31),.019)
  ball(hat,0x3c3a41,0,.459,0,.046,.022,.046)
  const embroidery=texture((c,w,h)=>{
    c.textAlign='center';c.fillStyle='#fffcf3';c.font='900 72px Arial'
    if(side){c.translate(w,0);c.scale(-1,1)}
    c.fillText('What The Fuck',w/2,80,w-10)
    c.fillText('Is Indie Dance?',w/2,158,w-10)
  },640,196)
  const text=new T.MeshBasicMaterial({map:embroidery,transparent:true,side:T.DoubleSide})
  patch(hat,36,9,(u,v)=>{
    const a=(u-.5)*1.38,y=.084+.213*v
    const r=.535*Math.sqrt(1-((y-.041)/.417)**2)
    return [Math.sin(a)*r,y,.005+Math.cos(a)*(r*1.05)]
  },text)
}
function portrait(head,side){
  const cowl=group(head,0,0.0,0.0);cowl.scale.setScalar(0.95);hooded(cowl)
  // Красная подкладка прежнего капюшона: закрывает щель между щеками и мехом.
  const lining=new T.SphereGeometry(1,36,26),deep=lining.attributes.position;for(let i=0;i<deep.count;i++)deep.setZ(i,Math.min(deep.getZ(i),.41))
  lining.computeVertexNormals();mesh(head,lining,red,0,-.013,-.086).scale.set(.576,.637,.573)
  // Ворот худи одной дугой под подбородком.
  const collar=(half,...low)=>[...half.map(([x,y,z])=>[-x,y,z]),...low,...half.toReversed()]
  wire(head,red,collar([[.477,.268,.126],[.503,-.116,.164],[.424,-.417,.274],[.2,-.6,.35]],[0,-.655,.375]),.079,72)
  wire(head,wine,collar([[.471,.167,.224],[.44,-.2,.31],[.36,-.43,.36],[.18,-.6,.425]],[0,-.65,.45]),.012,72)
  const whole=head,eyes=head.userData.eyes=[]
  head=group(head,0,.007,.048)
  skinned(head,112,92,(u,v)=>lump(turn(u),v),null)
  head.userData.face=face;whole.userData.lips=[-.308,.535] // face: по лицу ложатся синяки, lips: куда подносит бутылку
  for(const s of [-1,1]){
    eyes.push(eye(head,(x,y,o=0)=>face(x,y,o-.012),s,{x:.186,y:.012,turn:.36,w:.114,h:.09,open:.34,low:.46,tilt:.04,skin,melt:true,lid:0xe7a68a,iris:0x666a58,size:.062,lash:.0085,ink:0x35241c}))
    arch(head,(x,y,o)=>face(x,y,o+.012),s,{col:0x6f4f38,from:[.084,.103],peak:[.24,.134],to:[.36,.09],thick:.026,depth:.02})
  }
  snout(head);scruff(head)
  const lips={lips:0xcf6f6c,inner:0x4a1a22}
  // Довольная ухмылка: после Enter, на выборе и в победе.
  const grin=mouth(head,face,{...lips,y:-.33,w:.168,curve:.05,gap:.082,teeth:.05,upper:.018,lower:.03,bow:.004,puff:.018});grin.visible=false
  // Рот спокойный, уголки чуть вверх, нижняя губа полная.
  mouth(head,face,{...lips,y:-.33,w:.145,curve:.03,upper:.03,lower:.046,bow:.01,line:0x7d3c3a,puff:.022})
  yell(head,face,{y:-.345,w:.118,h:.1,lips:0xcf6f6c})
  const {mouth:calm,shout}=head.userData;Object.assign(whole.userData,{mouth:calm,shout,grin,brows:head.userData.brows})
  // Русые волосы: по вискам зачёсаны назад, спереди из-под кепки выбились вихры.
  const curls=mane(),tone=[0x644832,0x92704f,0xbd9a70],rand=dice(53)
  for(const s of [-1,1])for(let j=0;j<9;j++){
    const row=j%3,z=.27-.1*Math.floor(j/3)-.03*row,y=.27-.1*row,k=.035*rand()
    curls.lock({points:[[s*(.38+.02*row),y+.06,z+.075],[s*(.448+.004*row),y,z+.03],[s*(.47+.01*rand()),y-.09,z-.035],[s*(.475+k),y-.16-.03*rand(),z-.1]],r:.052,flat:.5,colors:tone,curl:.014,turns:1,phase:j*1.7,rings:12,tip:.12})
  }
  for(const [x,to,low,z] of [[-.3,-.4,.13,0],[-.2,-.33,.165,.012],[-.1,-.235,.2,.018],[.31,.41,.14,0],[.22,.345,.18,.01]])curls.lock({points:[[x*.8,.34,.4+z],[x,.275,.448+z],[lerp(x,to,.6),.215,.45+z-.06*Math.abs(to)],[to,low,.452+z-.3*to*to-.03]],r:.044,flat:.45,colors:tone,curl:.016,turns:1,phase:x*9,rings:12,tip:.1})
  curls.build(head)
  cap(head,side)
}

/* ---------- бутылка ---------- */
function bottle(hand){
  const glass=paint(0x1a50d8,.1,.3),b=group(hand,0,0,0)
  const turn=(rows,mat)=>mesh(b,new T.LatheGeometry(rows.map(([r,y])=>new T.Vector2(r,y)),24),mat,0,0,0)
  turn([[0,-.655],[.1,-.65],[.122,-.62],[.125,-.5],[.125,-.32],[.118,-.24],[.09,-.17],[.068,-.1],[.058,0],[.056,.18],[.07,.19],[.072,.235],[.05,.24],[0,.24]],glass)
  turn([[.1262,-.535],[.129,-.52],[.129,-.35],[.1262,-.335]],paint(0xeef2fb,.6,0))
  for(const y of [-.37,-.5])turn([[.1295,y-.008],[.131,y],[.1295,y+.008]],silver)
  turn([[.0665,.075],[.0645,.09],[.0605,.2]],silver)
  ball(b,lit(0x8fb8ff),-.07,-.235,.088,.009,.05,.008);ball(b,lit(0x8fb8ff),-.07,-.585,.1,.009,.03,.008)
  return b
}
export function outfit(waist,head,side,color){
  portrait(head,side);jacket(waist);sweater(waist,color);trousers(waist)
  for(const g of [waist])flat(g,head)
}
// Одинаковые краски на теле и на голове рисуем одной сеткой. Лицо и качающиеся шнурки не трогаем.
function flat(root,...keep){
  const own=group(root)
  for(const o of [...root.children])if(o!==own&&!keep.includes(o)&&!o.userData.soft&&(o.isMesh?o.geometry.attributes.uv:true))own.add(o)
  fuse(own)
}

/* ---------- рукава и штанины ---------- */
// Мех на рукаве рисуем вдоль y: 1 у плеча, 0 у кисти, гнёт его сама рука. LONG переводит длину руки в доли.
const LONG=1/1.1
export function coatLimbs(body,arm,hand,s){
  if(!arm){
    const r=[[-.2,.2],[0,.225,.235],[.18,.24,.25],[.34,.23,.238],[.48,.212,.218],[.58,.226,.232],[.655,.206,.21],[.69,.216,.22],[.75,.165,.168],[.775,.148,.15],[.82,.15,.152],[.86,.135,.137],[1,.12,.12]]
    const stripe=[0,.5].flatMap(k=>[-.027,.027].map(a=>({from:.04,to:.77,mat:white,out:.006,arc:[k+a-.011,k+a+.011]})))
    const leg=limb(body,{r,parts:[{mat:pants,to:.835,cloth:.012},{from:.83,mat:white},...stripe]}),collar=group(body)
    const pad=mesh(collar,new T.TorusGeometry(.142,.047,12,30),paint(onyx,.5,.05),0,0,0);pad.rotation.x=pi/2
    leg.at(.86,collar);return leg
  }
  hand.userData.prop=bottle(hand) // в кулак её пересаживает fighters.js
  const r=[[-.26,.17],[0,.215],[.1,.24],[.28,.246],[.5,.226],[.68,.244],[.79,.236],[.87,.196],[.89,.15]]
  const thick=y=>{let k=1;while(k<r.length-1&&y>r[k][0])k++;const a=r[k-1],b=r[k];return lerp(a[1],b[1],smooth((y-a[0])/(b[0]-a[0])))}
  const bend=limb(body,{r:[...r,[1,.12]],parts:[{to:.89,mat:under},{from:.86,to:.985,mat:red,r:[[.86,.16],[.9,.17],[.96,.165],[.985,.13]]},{from:.91,to:.92,mat:wine,r:[[.91,.176],[.92,.176]]},{from:.945,to:.955,mat:wine,r:[[.945,.173],[.955,.173]]},{from:.96,mat:skin,r:[[.96,.108],[1,.1]]}]})
  const fur=tufts(new T.Group(),...tiles(31,32,(u,v)=>{
    // Ряды начинаются ещё на плече, внутри куртки: под мышкой не видно голой ткани.
    const y=lerp(-.15,.87,v),a=u*2*pi,w=thick(y),n=new T.Vector3(Math.sin(a),0,Math.cos(a));return {p:new T.Vector3(n.x*w,1-y,n.z*w),n,to:new T.Vector3(0,-1,0),size:y>.78?1.12:1}
  }),{long:.165,wide:.05,squeeze:LONG,seed:s<0?57:83})
  bend.wrap(fur)
  if(s<0){
    const band=group(body);for(const turn of [0,pi])mesh(band,new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({length:44},(_,n)=>{const a=n*pi/22,k=.183+.014*Math.cos(a*11+turn);return new T.Vector3(k*Math.cos(a),.018*Math.sin(a*11+turn),k*Math.sin(a))}),true),130,.0125,6,true),silver,0,0,0)
    bend.at(.97,band)
  }
  return bend
}

/* ---------- кроссовки ---------- */
// Air Jordan 4 «Flight Club», мультяшные: пухлый носок, толстая подошва, крылья со шнурками и сетка сбоку.
export function flightClub(root,mirror){
  const g=group(root),sail=paint(0xe9dec6,.6,.02),hide=paint(0xfffdf7,.42,.03),black=paint(onyx,.5,.05),scarlet=0xe3152a
  // Подошва: контур шире к носку.
  const rim=(a,o)=>{const c=Math.cos(a),s=Math.sin(a),p=2/2.5,x=Math.sign(c)*Math.abs(c)**p,z=Math.sign(s)*Math.abs(s)**p;return [.075+(.425+o)*x,(.222+.034*x+o)*z]}
  const slab=(mat,rows)=>skinOf(g,mat,56,rows.length*2-2,(u,v)=>{const [y,o,up=0]=along(rows,v),[x,z]=rim(-u*2*pi,o);return [x,y+up*smooth((x-.2)/.3)+.035*smooth((x-.32)/.2)*(1-v),z]},true)
  slab(black,[[.004,-.4],[.004,-.03],[.02,0],[.055,.012],[.085,.006]])
  slab(sail,[[.05,.004],[.075,.022],[.12,.026],[.165,.014],[.19,-.02],[.19,-.2]])
  // Верх: u от пятки к носку, v поперёк через верх.
  const tall=[[.16],[.35],[.385],[.375],[.335],[.265],[.215],[.185],[.145],[.02]],wide=[[.03],[.165],[.19],[.195],[.2],[.212],[.232],[.24],[.2],[.02]]
  const upper=(u,v,off=0)=>{
    const a=(v-.5)*pi,p=2/2.35,h=along(tall,u)[0]+off,w=along(wide,u)[0]+off,s=Math.sin(a),c=Math.cos(a)
    return [lerp(-.325-off,.485+off,u)-.05*smooth((.25-u)/.25)*clamp(c)*.4,.16+h*Math.abs(c)**p,w*Math.sign(s)*Math.abs(s)**p]
  }
  skinOf(g,hide,34,28,(u,v)=>upper(v,u))
  const patch=(mat,from,to,low,high,off,n=8)=>{for(const s of [0,1])skinOf(g,mat,n,n,(u,v)=>{const q=lerp(low(u),high(u),v);return upper(lerp(from,to,s?u:1-u),s?1-q:q,off)})}
  // Накладка вокруг носка, чёрная пятка и «крылья» под шнурки.
  skinOf(g,sail,30,12,(u,v)=>upper(lerp(.66,.985,v),lerp(.02,.98,u),.012*Math.sin(pi*clamp(v*1.6+.1))**.5))
  patch(sail,.02,.42,()=>.02,u=>.15-.05*u,.013)
  skinOf(g,black,14,8,(u,v)=>upper(lerp(.004,.15,v),lerp(.05,.95,u),.016))
  const mesh1=new T.MeshStandardMaterial({roughness:.7,map:texture((c,w,h)=>{c.fillStyle='#a8a39a';c.fillRect(0,0,w,h);c.fillStyle='#fffdf6';for(let x=4;x<w;x+=16)c.fillRect(x,0,6,h);for(let y=4;y<h;y+=16)c.fillRect(0,y,w,5)},128,128)})
  patch(mesh1,.47,.66,()=>.12,u=>.31-.05*u,.011)
  for(const s of [-1,1]){
    const on=(u,q,o=.026)=>upper(u,s>0?1-q:q,o)
    // Крыло: широкая пухлая лента от подошвы к шнуркам, сверху раздваивается.
    const wing=(from,mid,to,w)=>skinOf(g,black,10,16,(u,v)=>{
      const k=1-v,b=(s>0?1-u:u)*2-1,l=[0,1].map(j=>(1-k)**2*from[j]+2*k*(1-k)*mid[j]+k*k*to[j]),d=[0,1].map(j=>2*(1-k)*(mid[j]-from[j])+2*k*(to[j]-mid[j])),m=Math.hypot(...d),half=w*(1-.35*k)*(1-(2*v-1)**10*.35)
      return on(l[0]+d[1]/m*b*half,l[1]-d[0]/m*b*half,.012+.03*Math.sqrt(Math.max(0,1-b*b))*Math.sqrt(Math.max(0,1-(2*v-1)**8)))
    })
    wing([.25,.07],[.3,.2],[.35,.385],.062);wing([.25,.07],[.38,.17],[.5,.385],.056)
    for(const [u,q] of [[.345,.355],[.485,.36]])ball(g,silver,...on(u,q,.04),.017)
    ball(g,scarlet,.26,.1,s*.262,.075,.018,.012);ball(g,0xcacccd,-.12,.105,s*.232,.1,.026,.014)
  }
  // Язычок с этикеткой, шнурки, петля на пятке. Мягкий воротник держится за ногу, он в coatLimbs.
  const tongue=group(g,.165,.52,0);tongue.rotation.z=-.5
  const leaf=(u,v,k)=>{const a=(u-.5)*2,b=(v-.5)*2,w=.135*(1-.06*b*b);return [k*(.038*Math.sqrt(Math.max(0,1-a**4))*Math.sqrt(Math.max(0,1-b**4)))-.05*a*a,.15*b+.01,-w*a*k]}
  skinOf(tongue,hide,14,14,(u,v)=>leaf(u,v,1));skinOf(tongue,hide,14,14,(u,v)=>leaf(u,v,-1))
  const tag=new T.MeshBasicMaterial({map:texture((c,w,h)=>{
    c.fillStyle='#fffef4';c.fillRect(0,0,w,h);if(mirror){c.translate(w,0);c.scale(-1,1)}
    c.textAlign='center';c.font='italic 900 50px Arial';c.fillStyle='#c51420';c.fillText('Flight',w/2,50,w-6);c.fillStyle='#171822';c.fillText('Club',w/2,98,w-6)
  },146,108)})
  skinOf(tongue,tag,8,6,(u,v)=>{const [x,y,z]=leaf(lerp(.14,.86,u),lerp(.42,.9,v),1);return [x+.006,y,z]})
  for(let k=0;k<4;k++){const u=.475+k*.062;curve(g,white,[.36,.43,.5,.57,.64].map(v=>upper(u,v,.022)),.0215)}
  for(const s of [-1,1])curve(g,white,[upper(.46,.5,.035),upper(.44,.5+s*.1,.07),upper(.45,.5+s*.2,.055),upper(.5,.5+s*.27,.04)],.014)
  const loop=mesh(g,new T.TorusGeometry(.05,.018,8,20),black,-.335,.47,0);loop.scale.set(.6,1.15,1)
  fuse(g)
}
