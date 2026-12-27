// Вовико: медвежья фигура в мохнатой куртке. Всё из гладких оболочек, коробок здесь нет. Фотографии не загружаются.
import {T,pi,clamp,smooth,paint,lit,group,mesh,ball,texture} from './model.js'
import {curve,surface,pile,mane,eye,arch,nose,mouth,yell,blush,dice} from './sculpt.js'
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
// Лицо и кепка — прежние, до новой фигуры: так попросил Вова 25 декабря. Не перелепливать без его слова.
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
let cotton,shave
const felt=()=>cotton??=cloth('#45434a',['#737173','#222327','#505257','#949599'],4,50000)
const stubble=()=>shave??=cloth('#7d5539',['#4d3222','#5c3d2b','#a97a55','#8f6444'],10,46000)
function wire(g,col,points,r,steps=36){
  const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
  return mesh(g,new T.TubeGeometry(path,steps,r,steps>36?6:12,false),col,0,0,0)
}
function patch(g,w,h,point,material){
  const geo=new T.PlaneGeometry(1,1,w,h)
  const {position,uv}=geo.attributes
  for(let j=0;j<position.count;j++)position.setXYZ(j,...point(uv.getX(j),uv.getY(j)))
  position.needsUpdate=true;geo.computeVertexNormals()
  return mesh(g,geo,material,0,0,0)
}
function bust(root,col,rows){
  const geo=new T.LatheGeometry(rows.map(([y,w])=>new T.Vector2(w,y)),48)
  const {position}=geo.attributes
  for(let j=0;j<position.count;j++){
    const [,w,d,z=0]=rows[j%rows.length]
    position.setZ(j,z+position.getZ(j)*d/(w||1))
  }
  geo.computeVertexNormals()
  // Сгладить шов развёртки на передней стороне.
  const normal=geo.attributes.normal,last=position.count-rows.length
  for(let j=0;j<rows.length;j++){
    const n=new T.Vector3().fromBufferAttribute(normal,j)
    n.add(new T.Vector3().fromBufferAttribute(normal,j+last)).normalize()
    normal.setXYZ(j,n.x,n.y,n.z);normal.setXYZ(j+last,n.x,n.y,n.z)
  }
  mesh(root,geo,col,0,0,0)
  return (x,y,offset=0)=>{
    let k=1
    while(k<rows.length-1&&y>rows[k][0])k++
    const a=rows[k-1],b=rows[k],u=clamp((y-a[0])/(b[0]-a[0]))
    const value=i=>lerp(a[i]??0,b[i]??0,u)
    return [x,y,value(3)+value(2)*Math.sqrt(Math.max(0,1-(x/value(1))**2))+offset]
  }
}
function cap(head,side){
  const hat=group(head,0,.245,.064)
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
  const hair=stubble(),cowl=group(head,0,0.0,0.0);cowl.scale.setScalar(0.95);hooded(cowl)
  // Красная подкладка прежнего капюшона: закрывает щель между щеками и мехом.
  const lining=new T.SphereGeometry(1,36,26),deep=lining.attributes.position;for(let i=0;i<deep.count;i++)deep.setZ(i,Math.min(deep.getZ(i),.41))
  lining.computeVertexNormals();mesh(head,lining,red,0,-.013,-.086).scale.set(.576,.637,.573)
  for(const s of [-1,1]){
    wire(head,red,[[s*.127,-.57,.356],[s*.414,-.417,.274],[s*.503,-.116,.164],[s*.477,.268,.126]],.079)
    wire(head,wine,[[s*.16,-.537,.378],[s*.397,-.355,.339],[s*.471,.167,.224]],.012)
  }
  const whole=head,eyes=head.userData.eyes=[]
  head=group(head,0,.007,.048)
  const face=bust(head,skin,[
    [-.545,0,0,.09],[-.53,.14,.14,.085],[-.48,.245,.24,.076],[-.385,.34,.325,.055],
    [-.25,.405,.41,.035],[-.09,.44,.455,.028],[.05,.446,.462,.03],[.2,.44,.452,.032],
    [.32,.41,.42,.036],[.43,.35,.35,.04],[.51,.24,.24,.04],[.53,0,0,.04]
  ])
  head.userData.face=face // по лицу ложатся синяки
  // Густая короткая борода: от висков по челюсти, усы соединяются с ней у углов рта.
  const jaw=surface(head,hair,56,12,(u,v)=>{
    const a=u*2-1,x=Math.sin(a*1.62),low=-.535+.02*a*a,high=-.36+.33*Math.abs(a)**1.5+.03*Math.cos(a*9)*(1-a*a),y=T.MathUtils.lerp(low,high,v)
    const [,,z]=face(0,y),[side]=[Math.abs(a)*1.62],half=[[-.545,.02],[-.48,.245],[-.385,.34],[-.25,.405],[-.09,.44],[.1,.446]]
    let k=1;while(k<half.length-1&&y>half[k][0])k++
    const p=half[k-1],q=half[k],w=T.MathUtils.lerp(p[1],q[1],Math.max(0,Math.min(1,(y-p[0])/(q[0]-p[0])))),puff=1+.045*Math.sin(pi*Math.min(1,v*1.02))
    return [w*x*puff,y-.018*(1-v),.045+(z-.045)*Math.cos(side)*puff]
  })
  const hairs=[0x5a3a27,0x74503a,0x8d6444,0x4a3023,0xa67a55]
  pile(jaw,5600,.034,hairs,[0,-.7,.02])
  for(const s of [-1,1]){
    eyes.push(eye(head,face,s,{x:.172,y:-.022,turn:.386,w:.112,h:.086,open:.3,low:.52,tilt:.02,skin,lid:0xe2a07d,iris:0x6d5742,size:.06,lash:.008}))
    arch(head,face,s,{col:0x72503a,from:[.07,.088],peak:[.22,.118],to:[.325,.07],thick:.03})
    const lip=surface(head,hair,16,6,(w,v)=>{const u=s>0?w:1-w,x=u*.17,y=-.216-.05*(u*1.05)**2+.05*(v-.5)*(1.15-.35*u);return face(s*x,y,.004+.016*Math.sin(pi*v))})
    pile(lip,560,.028,hairs,[s*.5,-.7,.05])
  }
  // Не выспался: мягкие тени под глазами, чуть обветренные щёки и нос.
  for(const s of [-1,1]){blush(head,face,s,0xa8605c,{x:.178,y:-.118,w:.105,h:.045,power:.5});blush(head,face,s,0xe0705a,{x:.3,y:-.12,w:.12,h:.1,power:.32})}
  nose(head,face,skin,{top:.05,end:-.172,tip:.1,wide:.086,bridge:.036,round:.046})
  // Довольная ухмылка: после Enter, на выборе и в победе.
  const grin=mouth(head,face,{y:-.283,w:.15,curve:.034,tilt:.008,gap:.088,teeth:.046,upper:.014,lower:.024,bow:.003,lips:0xc4796b,inner:0x4a1a22,puff:.014});grin.visible=false
  // Рот спокойный, уголки чуть вниз.
  mouth(head,face,{y:-.268,w:.115,curve:-.012,upper:.02,lower:.032,bow:.006,lips:0xc4796b,line:0x6b3a32,puff:.014})
  yell(head,face,{y:-.29,w:.1,h:.092,lips:0xc4796b})
  const {mouth:calm,shout}=head.userData;Object.assign(whole.userData,{mouth:calm,shout,grin,brows:head.userData.brows})
  // Русые волосы выбиваются из-под кепки.
  const curls=mane(),tone=[0x5f412c,0x8a6442,0xb08657]
  for(const s of [-1,1])for(let j=0;j<4;j++)curls.lock({points:[[s*(.36+.02*j),.25,.29-.07*j],[s*(.44+.012*j),.13,.27-.06*j],[s*(.465+.01*j),-.01,.24-.055*j],[s*(.47+.016*j),-.12-.03*(j%2),.25-.06*j]],r:.05,flat:.5,colors:tone,curl:.025,turns:1,phase:j,rings:12,tip:.15})
  for(const [x,b] of [[-.3,.02],[-.24,-.02],[-.17,.0]])curls.lock({points:[[x*.8,.32,.4],[x*.98,.23,.455],[x*1.12,.14+b,.45],[x*1.02,.085+b,.445]],r:.038,flat:.5,colors:tone,curl:.02,turns:1,phase:x*9,rings:12,tip:.12})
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
