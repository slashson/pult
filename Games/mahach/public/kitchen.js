// Кухня Вовико. Фасады смотрят вдоль +Z, ноль по глубине у края нижних дверец.
// До линии боя примерно один шаг. Даже при рывке к стене мебель остаётся за бойцами.
// Кухня стоит как на снимках. Неон, цветок, торшер, окно и робот-пылесос добавлены от себя, все они в функции cosy.
import {T,pi,smooth,group,box,ball,tube,link,hoop,paint,sign,shadow,texture,glow,light,shade,batch,mesh} from './model.js'
import {wet} from './post.js'
import {beam,motes,vapor,clock} from './air.js'
import {shine as halo} from './kit.js'

const chrome=paint(0xb7bdca,.2,.79),dark=paint(0x151420,.3,.22),glass=paint(0x0d1020,.14,.38)
const porcelain=0xf5ebdf,plaster=0xb6b8bf,trim=0x938e92,amber=0xffbd21
const shine=(color,k)=>new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(k)})
const strip=shine(0x001dff,3),dot=shine(0x008aff,4),bulb=shine(0xe5fffa,4)

function wood(){
  let seed=339
  const rnd=()=> (seed=seed*16807%2147483647)/2147483647
  const map=texture((c,w,h)=>{
    c.fillStyle='#774428';c.fillRect(0,0,w,h)
    for(let i=0;i<16;i++){
      const y=i*64
      for(let x=-(i%3)*171;x<w;x+=512){
        c.save();c.beginPath();c.rect(x,y,511,63);c.clip()
        c.fillStyle='hsl('+(24+4*rnd())+' 48% '+(43+11*rnd())+'%)';c.fillRect(x,y,512,64)
        const knot=rnd()*480,ky=10+rnd()*40
        for(let j=0;j<90;j++){
          c.beginPath()
          const y0=rnd()*76-6,st=rnd()*650-210,len=50+rnd()*360
          for(let k=st;k<st+len;k+=5){
            const dy=y0-ky,dx=(k-knot)*.27
            c.lineTo(x+k,y+y0+Math.sin(k/60+j*.04)*1.6+dy*14/(12+Math.hypot(dx,dy)))
          }
          c.strokeStyle=rnd()>.45?'#57261727':'#ffce8a31';c.lineWidth=.5+rnd();c.stroke()
        }
        c.fillStyle='#ffe2ab60';c.fillRect(x,y,512,1);c.restore()
      }
    }
  },2048,1024)
  map.wrapS=map.wrapT=T.RepeatWrapping
  return map
}
function room(scene,g){
  scene.background=new T.Color(0x806e75)
  const oak=wood(),walnut=oak.clone();walnut.repeat.set(.62,.27);oak.repeat.set(3,5)
  const floor=mesh(g,new T.PlaneGeometry(32,27.5),wet(new T.MeshStandardMaterial({map:oak,color:0xaaa47b,roughness:.82,metalness:.08}),.115,.012),0,0,3.75)
  floor.rotation.x=-pi/2;floor.receiveShadow=true

  // За короткой стеной справа от кухни открывается проход с тем же паркетом.
  box(g,plaster,-4.47,3.8,-1.34,13.2,7.6,.24)
  // Торец стены одной плоскостью: у коробки задняя грань иногда просвечивала полоской на потолке.
  mesh(g,new T.PlaneGeometry(3.52,5.4),plaster,2.13,2.7,-3.04).rotation.y=pi/2
  box(g,0xa9a3a0,0,3.8,-5,24,7.6,.4)
  box(g,0xd3c5c6,0,5.44,6,24,.12,23)
  for(const s of [-1,1]){
    box(g,s>0?0x5d5966:0x8b8690,s*7.12,3.8,6,.18,7.6,23)
    box(g,trim,s*7.01,.087,6,.055,.174,23)
    shadow(g,s*7,.011,.1,2.4,17,.47)
  }
  box(g,paint(trim,.82,0),-4.47,.087,-1.19,13.2,.174,.075)
  box(g,trim,2.145,.087,-3,.05,.174,3.57)
  box(g,trim,4.59,.087,-4.76,4.96,.174,.08)
  shadow(g,-1,.008,-.86,14,2.1,.56);shadow(g,2.17,.01,-2.61,.91,6,.47)
  light(g,0xffac55,3.75,2.52,-4.75,6.4,8,.53)
  light(g,0xff9838,3.45,.012,-2.91,3.68,6.4,.36,true)
  light(g,0x3158ff,-5.27,1.42,-1.209,3.42,6,.14)
  shade(g,-4.04,2,-1.211,2.3,9,.56)
  shade(g,-6.97,2,-1.21,2.6,11,.5)
  shade(g,2.12,2,-4.792,3,10,.65)
  shade(g,.81,.65,-1.202,3.44,3.03,.79)
  // Розетки и выключатель у входа.
  for(const [x,y,z] of [[4,.45,-4.76],[-5.7,.48,-1.18],[1.84,2.1,-1.18]]){
    box(g,0xf5ebe8,x,y,z,.306,.16,.054,.017)
    for(const s of [-1,1]){
      const socket=tube(g,trim,x+s*.072,y,z+.03,.054,.014)
      socket.rotation.x=pi/2
      for(const pin of [-1,1])ball(g,dark,x+s*.072+pin*.018,y,z+.04,.009)
    }
  }
  return new T.MeshStandardMaterial({map:walnut,color:0xb8a38b,roughness:.46})
}
function cabinets(g,worktop){
  const x=-1.24,w=5.56
  // Тёмные зазоры между дверцами, тень в нише над шкафами.
  box(g,0x736d78,x,.88,-.61,w,1.48,1.11)
  box(g,0x786f77,x,.08,-.67,w,.16,1.03)
  const fronts=paint(0xbfc3c7,.68,.04),lower=paint(0x9e9fab,.61,.05)
  const door=(x,y,z,w,h,depth,c)=>box(g,c,x,y,z-depth/2,w-.014,h-.014,depth,.012)
  box(g,0x83777a,-3.435,2.3,-.62,1.16,4.33,1.11)
  door(-3.435,3.07,0,1.17,2.73,1.216,fronts)
  door(-3.435,.89,0,1.17,1.51,1.216,lower)
  for(const x of [-2.18,-.84])door(x,.89,0,1.34,1.51,.096,lower)
  box(g,0x6a6066,-.655,3.64,-.91,4.385,1.57,.585)
  for(const [x,w] of [[-2.18,1.34],[-.84,1.34],[.685,1.71]])door(x,3.64,-.53,w,1.59,.69,fronts)
  shade(g,-1.22,4.43,-1.21,8.48,1.39,.68)
  shade(g,-2.841,3.45,-.519,1,3.8,.51)
  shade(g,-1.671,2.813,-1.147,4.41,1.09,.61)
  shade(g,-2.64,2.126,-1.145,.8,2.29,.34)
  shade(g,-1.541,1.76,-1.14,4.38,.644,.44)
  box(g,worktop,-.203,1.676,-.564,5.308,.115,1.263,.028)
  box(g,fronts,1.514,.877,-.526,.07,1.48,1.14)
  // Подвесная вытяжка с двумя лампами. Мятный свет на фартуке остаётся и на низком качестве.
  box(g,0xbebdbc,.68,2.79,-.755,1.688,.116,.895,.015)
  box(g,chrome,.68,2.72,-.775,1.54,.034,.68)
  for(let i=0;i<8;i++)box(g,dark,.68,2.697,-.58-i*.053,1.4,.012,.024)
  box(g,dark,1.428,2.79,-.302,.112,.042,.022)
  box(g,dot,1.454,2.79,-.28,.032,.016,.024)
  box(g,0x938f86,-.665,2.3,-1.181,4.4,1.23,.061)
  for(const x of [.21,1.13]){
    tube(g,bulb,x,2.691,-.436,.071,.036);glow(g,0xc9ffec,x,2.675,-.389,.66,.85)
    light(g,0x91ffdd,x,2.34,-1.145,1.51,2.4,.72);beam(g,0xa8ffe4,[x,2.67,-.44],[x,1.78,-.5],.06,.46,.55,.3)
  }
  // Духовка. Три регулятора с каждой стороны часов.
  box(g,glass,.648,.873,-.018,1.63,1.46,.091,.026)
  box(g,lower,.65,1.536,.033,1.645,.135,.04)
  box(g,dark,.647,1.276,.044,1.61,.351,.044,.014)
  // В духовке горит свет и подрумянивается запеканка: тёплое пятно посреди синей подсветки.
  const bake=texture((c,w,h)=>{
    const q=c.createRadialGradient(w/2,h*.1,10,w/2,h*.4,w*.62);q.addColorStop(0,'#ffd98a');q.addColorStop(.4,'#e0822a');q.addColorStop(1,'#4a1608');c.fillStyle=q;c.fillRect(0,0,w,h)
    c.strokeStyle='#2a0f08bb';c.lineWidth=4;for(const y of [.3,.8]){c.beginPath();c.moveTo(0,h*y);c.lineTo(w,h*y);c.stroke()}
    c.fillStyle='#3a1a10';c.beginPath();c.roundRect(w*.16,h*.5,w*.68,h*.28,16);c.fill();c.fillStyle='#f2b13c';c.beginPath();c.ellipse(w/2,h*.52,w*.32,h*.09,0,0,7);c.fill()
    let n=77;const rnd=()=>(n=n*16807%2147483647)/2147483647;for(let i=0;i<60;i++){const a=rnd()*7,d=Math.sqrt(rnd());c.fillStyle=['#ffd873','#d9701e','#b8331a','#fff0b8'][i%4];c.beginPath();c.ellipse(w/2+Math.cos(a)*d*w*.3,h*.52+Math.sin(a)*d*h*.075,3+rnd()*8,2+rnd()*4,0,0,7);c.fill()}
    c.fillStyle='#ffffff14';c.beginPath();c.moveTo(w*.1,0);c.lineTo(w*.3,0);c.lineTo(w*.12,h);c.lineTo(0,h);c.lineTo(0,h*.5);c.fill()
  },420,200)
  mesh(g,new T.PlaneGeometry(1.27,.59),new T.MeshBasicMaterial({map:bake,color:new T.Color(1.35,1.2,1.05)}),.65,.607,.064)
  light(g,0xff8a30,.65,.6,.09,2.3,1.3,.34);light(g,0xff8a30,.65,.014,.34,2.4,1.2,.42,true)
  sign(g,'00:00',.648,1.29,.072,.29,.118,'#ff3341',null)
  glow(g,0xff0011,.648,1.3,.085,.38,.47)
  for(const s of [-1,1]){
    link(g,chrome,[.65+s*.713,1.06,.046],[.65+s*.713,1.06,.163],.032)
    for(let j=0;j<3;j++){
      const px=.648+s*(.325+j*.168)
      tube(g,chrome,px,1.276,.105,.068,.084).rotation.x=pi/2
      box(g,dark,px,1.314,.15,.009,.039,.009)
    }
  }
  box(g,chrome,.65,1.06,.177,1.488,.068,.06,.02)
  box(g,0x211c28,.65,.607,.035,1.311,.626,.024,.012)
  for(let j=0;j<3;j++)box(g,0x36303b,.65,.4+j*.17,.052,1.21,.012,.02)
  for(const y of [.128,1.59]){
    box(g,strip,x,y,.059,w,.041,.028)
    for(let j=0;j<=50;j++)box(g,dot,x+(j-25)*.109,y,.078,.024,.014,.006)
    // Уголки подсветки и рефлекс на белых фасадах.
    for(let j=-2;j<=2;j++)light(g,0x003cff,x+j*1.1,y,.083,2.8,.46,.88)
  }
  box(g,strip,1.507,.859,.067,.017,1.486,.02)
  for(let j=1;j<=13;j++)box(g,dot,1.507,.128+j*.105,.086,.016,.017,.007)
  for(let j=-2;j<=2;j++)light(g,0x003fff,x+j*1.1,.012,.125,3.14,2.56,1.38,true)
}

function counter(g){
  // Мойка слева, высокий смеситель и губка.
  const sink=group(g,-2.14,1.738,-.51)
  box(sink,chrome,0,0,0,1.06,.026,.713,.012)
  box(sink,dark,0,.013,0,.983,.016,.65)
  const tap=new T.CatmullRomCurve3([[-.17,0,-.413],[-.17,.423,-.413],[-.12,.537,-.319],[0,.51,-.14],[0,.376,-.093]].map(p=>new T.Vector3(...p)))
  mesh(sink,new T.TubeGeometry(tap,22,.031,10),chrome,0,0,0)
  tube(sink,chrome,-.17,.035,-.413,.068,.07)
  link(sink,chrome,[-.17,.126,-.413],[-.032,.176,-.413],.02)
  box(sink,0xe83930,.69,.041,.08,.28,.085,.18,.022)
  tube(sink,0x19566a,.253,.148,-.422,.066,.296,.092)
  tube(sink,chrome,.253,.33,-.422,.025,.085);box(sink,chrome,.212,.374,-.422,.106,.022,.03)

  const top=group(g,0,1.734,0)
  const bottle=(x,z,c,cap,h)=>{
    const b=group(top,x,0,z);b.scale.y=h
    tube(b,c,0,.336,0,.085,.672,.092)
    tube(b,c,0,.734,0,.038,.125,.085)
    tube(b,c,0,.868,0,.038,.151)
    tube(b,cap,0,.965,0,.046,.09)
    tube(b,0xf6e3a8,0,.36,0,.093,.256)
    tube(b,cap,0,.442,0,.094,.035)
  }
  bottle(-.676,-.892,0x1f4622,0x264827,.647)
  bottle(-.421,-.846,0xb8cebf,amber,.624)
  tube(top,porcelain,-1.285,.23,-.908,.121,.46)
  tube(top,0x806454,-1.285,.464,-.908,.046,.015)
  tube(top,0x262533,-1.006,.089,-.354,.134,.178)
  hoop(top,0x262533,-.879,.099,-.354,.059,.014)
  const pack=group(top,-.949,.268,-.778);pack.rotation.y=.27
  box(pack,0xefd599,0,0,0,.315,.536,.119)
  box(pack,0x45201f,0,.17,.061,.318,.118,.007)
  sign(pack,'PASTA',0,.17,.069,.29,.097,'#fff6de',null)
  for(let i=0;i<10;i++)box(pack,amber,-.104+.023*i,-.107,.069,.015,.243,.012)
  box(top,glass,.641,.025,-.53,1.57,.046,.908,.021)
  for(const x of [.255,1.03])hoop(top,0x534655,x,.049,-.496,.31,.009).rotation.x=pi/2
  tube(top,dark,1.039,.109,-.513,.33,.111,.251)
  link(top,dark,[1.31,.153,-.493],[1.77,.25,-.202],.043)
  tube(top,dark,1.147,.091,-.972,.076,.181)
  for(const s of [-1,1])link(top,dark,[1.143,.131,-.982],[1.143+s*.156,.404,-.95],.008)
  // Правый край столешницы выступает в проход.
  const oven=group(top,1.982,.29,-.669)
  box(oven,0x21202c,0,0,0,.804,.573,.75,.03)
  box(oven,glass,-.086,0,.378,.548,.417,.016)
  box(oven,chrome,.199,0,.424,.028,.366,.054)
  for(const v of [-1,1])tube(oven,chrome,.304,.106*v,.395,.06,.045).rotation.x=pi/2
  const water=group(oven,-.243,.286,0)
  tube(water,0x82b1bc,0,.214,0,.07,.421,.084)
  tube(water,0xbce0db,0,.449,0,.042,.076,.069)
  tube(water,0x2989a1,0,.243,0,.082,.105)
  tube(water,0x273440,0,.516,0,.046,.063)
  tube(top,0xca1525,2.104,.142,-.121,.072,.273)
  for(const h of [.014,.284])tube(top,chrome,2.104,h,-.121,.069,.017)
  sign(top,'Cola',2.104,.15,-.048,.119,.078,'#fff8df',null,'bold',true)
  for(const [x,z,r] of [[-.61,-.87,1.3],[-1.28,-.85,.56],[1.984,-.565,1.22],[-1,-.38,.54]])
    shadow(top,x,.006,z,r,.57,.45)
}
function chair(g){
  // Плетёное кресло стоит в проходе справа, в стороне от боя и от машины.
  const a=group(g,4.35,0,-1.55);a.rotation.y=-.55
  const rim=group(a,0,1.046,0);rim.rotation.x=-.643
  hoop(rim,dark,0,0,0,.986,.042).scale.y=1.09
  for(let j=0;j<52;j++){
    const t=j*pi/26,u=Math.cos(t),v=Math.sin(t)
    link(rim,dark,[.24*u,-.184+.2*v,-.38],[.986*u,1.075*v,0],.011)
  }
  for(const x of [-1,1])for(const z of [-1,1])link(a,dark,[x*.55,.018,.578*z],[x*.23,.618,-.228*z],.034)
  ball(a,0xb49887,0,.63,.054,.751,.226,.615)
  ball(a,0xe4dace,0,1.053,-.075,.634,.645,.207).rotation.x=-.465
  shadow(a,0,.014,0,2.66,2,.75)
}

// Уют вокруг: неон и цветок у пустой стены, торшер и окно в проходе, по полу ездит пылесос.
function cosy(g,dyn){
  // Потолок и верх стен темнее: взгляд остаётся на бойцах.
  const dusk=texture((c,w,h)=>{const q=c.createLinearGradient(0,0,0,h);q.addColorStop(0,'#0f0b1ecc');q.addColorStop(.55,'#0f0b1e30');q.addColorStop(1,'#0f0b1e00');c.fillStyle=q;c.fillRect(0,0,w,h)},8,256),fade=new T.MeshBasicMaterial({map:dusk,transparent:true,depthWrite:false})
  const veil=(x,y,z,w,h,turn=0)=>{const m=mesh(g,new T.PlaneGeometry(w,h),fade,x,y,z);m.rotation.y=turn;m.renderOrder=-1}
  veil(-4.435,3.6,-1.2,13.13,3.7);veil(4.6,3.9,-4.78,5,3.1);veil(7.02,3.4,6,23,4.2,-pi/2);veil(-7.02,3.4,6,23,4.2,pi/2)
  const lid=texture((c,w,h)=>{const q=c.createLinearGradient(0,0,0,h);q.addColorStop(0,'#5d5468');q.addColorStop(.45,'#3d3650');q.addColorStop(1,'#2a2440');c.fillStyle=q;c.fillRect(0,0,w,h);const b=c.createRadialGradient(w*.66,0,0,w*.66,0,w*.3);b.addColorStop(0,'#c08a5a99');b.addColorStop(1,'#c08a5a00');c.fillStyle=b;c.fillRect(0,0,w,h)},256,128)
  const roof=mesh(g,new T.PlaneGeometry(24,12),new T.MeshBasicMaterial({map:lid,color:new T.Color(.6,.6,.6)}),0,5.37,1.2);roof.rotation.x=pi/2;roof.scale.y=-1;roof.material.side=T.DoubleSide
  // Неоновая вывеска вайбкодера: трубки на стене, рядом с ними стена светится.
  const neon=group(g,-5.62,3.05,-1.12),hot=shine(0xff7a3a,2.6),pink=shine(0xff4f9a,2.4),clip=paint(0x2a2530,.6,0)
  for(const [c,pts] of [[hot,[[-.42,.4],[-.86,0],[-.42,-.4]]],[pink,[[.17,.56],[-.17,-.56]]],[hot,[[.42,.4],[.86,0],[.42,-.4]]]])for(let i=1;i<pts.length;i++){link(neon,c,[...pts[i-1],0],[...pts[i],0],.035);for(const p of [pts[i-1],pts[i]]){ball(neon,c,...p,0,.036);tube(neon,clip,p[0],p[1],-.05,.02,.1).rotation.x=pi/2}}
  const wall=[light(dyn,0xff6a3a,-5.62,3.05,HOME-1.19,4.6,3.6,.5),light(dyn,0xff4f9a,-5.62,3.05,HOME-1.18,2.2,2.6,.3)]
  // Монстера в горшке. Листья с прорезями, от сильного удара вздрагивают.
  const plant=group(dyn,-6.0,0,HOME-.5),pot=paint(0xd9cfc4,.6,0),leafy=[0x2f7a4a,0x256840,0x3f8f55].map(c=>new T.MeshStandardMaterial({color:c,roughness:.45,side:T.DoubleSide})),stalk=paint(0x3f7a45,.6,0)
  tube(plant,pot,0,.34,0,.4,.68,.29,28);hoop(plant,pot,0,.67,0,.39,.035).rotation.x=pi/2;tube(plant,paint(0x2a1d16,1,0),0,.64,0,.37,.04)
  const leaf=(()=>{
    const s=new T.Shape(),edge=[[0,0],[.18,-.1],[.36,.02],[.44,.2],[.2,.3],[.47,.36],[.45,.52],[.18,.5],[.4,.66],[.34,.78],[.12,.7],[.22,.92],[0,1.06]]
    s.moveTo(0,0);for(const [x,y] of edge.slice(1))s.lineTo(x,y);for(const [x,y] of edge.slice(1,-1).reverse())s.lineTo(-x,y);s.closePath()
    const geo=new T.ShapeGeometry(s),p=geo.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,-.55*Math.abs(p.getX(i))-.35*p.getY(i)**2);geo.computeVertexNormals();return geo
  })()
  for(let i=0;i<15;i++){
    const a=i*2.39996,out=.28+.62*((i*.37)%1),up=.95+1.5*((i*.61)%1)*(1.15-out*.5),x=Math.sin(a)*out,z=Math.cos(a)*out*.55
    link(plant,stalk,[x*.12,.62,z*.12],[x*.7,up*.82,z*.7],.017);link(plant,stalk,[x*.7,up*.82,z*.7],[x,up,z],.014)
    const m=mesh(plant,leaf,leafy[i%3],x,up,z);m.scale.setScalar(.62+.3*((i*.53)%1));m.rotation.order='YXZ';m.rotation.set(-.75-.5*((i*.29)%1),a*.45,Math.sin(a)*-.7)
  }
  batch(plant);shadow(g,-6,.012,-.5,1.9,1.4,.6)
  // Торшер у кресла: от него и идёт тёплый свет в проходе.
  const lamp=group(g,6.02,0,-4.05);for(let i=0;i<3;i++){const a=i*2.0944+.4;link(lamp,paint(0x7a5236,.6,0),[Math.sin(a)*.42,.02,Math.cos(a)*.42],[0,2.25,0],.028)}
  tube(lamp,new T.MeshBasicMaterial({color:new T.Color(0xffd6a0).multiplyScalar(1.7)}),0,2.6,0,.36,.72,.52,32);halo(g,0xffa95a,6.02,2.6,-3.9,3.6,.55);shadow(lamp,0,.012,0,1.6,1.4,.5)
  light(g,0xffb066,5.6,3.1,-4.77,4.6,4.4,.42);light(g,0xffa04e,5.7,.014,-3.7,3.6,2.4,.5,true)
  // Окно в правой стене: ночной город огоньками, сбоку собрана штора.
  const view=texture((c,w,h)=>{
    let n=9;const rnd=()=>(n=n*16807%2147483647)/2147483647,q=c.createLinearGradient(0,0,0,h);q.addColorStop(0,'#0b1030');q.addColorStop(.7,'#2a2458');q.addColorStop(1,'#141028');c.fillStyle=q;c.fillRect(0,0,w,h)
    for(let i=0;i<70;i++){const x=rnd()*w,y=h*(.48+rnd()*.5),k=3+rnd()*9;c.fillStyle=['#ffc46acc','#ff8a5acc','#8ac4ffcc','#ffe6b8cc'][i%4];c.beginPath();c.arc(x,y,k,0,7);c.fill()}
    for(const [x,d] of [[.1,.05],[.44,.07]]){c.fillStyle='#ffffff12';c.beginPath();c.moveTo(w*x,0);c.lineTo(w*(x+d),0);c.lineTo(w*(x+d-.12),h);c.lineTo(w*(x-.12),h);c.fill()}
    c.fillStyle='#d9d2dc';c.fillRect(0,0,w,14);c.fillRect(0,h-16,w,16);for(const x of [0,w/3-5,w*2/3-5,w-12])c.fillRect(x,0,12,h)
    for(let i=0;i<9;i++){const x=w*.84+i*w*.018,q=c.createLinearGradient(x,0,x+w*.018,0);q.addColorStop(0,'#5a3f52');q.addColorStop(.5,'#a87f8e');q.addColorStop(1,'#5a3f52');c.fillStyle=q;c.fillRect(x,0,w*.018+1,h)}
  },560,400)
  const pane=mesh(g,new T.PlaneGeometry(4.5,3.1),new T.MeshBasicMaterial({map:view,color:new T.Color(1.15,1.15,1.2)}),7.0,2.75,-1.9);pane.rotation.y=-pi/2
  // Записки и карточки на дверце холодильника.
  let q=5;const roll=()=>(q=q*16807%2147483647)/2147483647
  for(const [x,y,w,h,c] of [[-3.72,3.05,.26,.32,0xffe27a],[-3.36,3.2,.24,.3,0xf4efe6],[-3.1,2.98,.24,.3,0xf4efe6],[-3.5,2.62,.36,.26,0xbfe6ff]]){const p=group(g,x,y,.012);p.rotation.z=(roll()-.5)*.22;box(p,c,0,0,0,w,h,.008);if(h>w&&c===0xf4efe6)box(p,[0x4a6a8a,0xc0705a][x>-3.2?1:0],0,.03,.005,w-.05,h-.12,.004);ball(p,[0xe2383f,0x2f7de0,0xffb21e][Math.floor(roll()*3)],0,h/2-.03,.015,.028,.028,.018)}
  // Робот-пылесос ездит вдоль прохода за линией боя.
  const robot=group(dyn,3,0,HOME-.32),shell=paint(0xe9e7ee,.35,.05);tube(robot,shell,0,.075,0,.25,.1,.265,36);tube(robot,dark,0,.13,0,.2,.012);tube(robot,shell,.06,.15,0,.07,.04);tube(robot,shine(0x4affc0,2.6),0,.138,0,.05,.012);batch(robot)
  const beamy=glow(robot,0x4affc0,0,.2,0,.55,.55);shadow(robot,0,.008,0,.8,.8,.6)
  // Блики бегут по синей ленте под столешницей и у пола.
  const waves=[0,1,2,3].map(i=>light(dyn,0x4a8cff,0,i%2?1.59:.128,HOME+.1,1.5,.3,.0))
  motes(dyn,{count:70,area:[-6.5,.1,-4.1,13,3.6,.98],size:.026,fall:.03,sway:.2,base:0x0c0a12,reach:.5,seed:12,lamps:[[.7,2.4,-3.6,.7,0xbfffe8],[-5.6,3,-4,.7,0xff9a6a],[5.8,2.4,-6.5,.6,0xffc080]]})
  let shake=0
  return {
    jolt(k){shake=Math.max(shake,k)},
    tick(t,dt){
      shake*=Math.exp(-dt*2.2);plant.rotation.z=.012*Math.sin(t*.8)+.05*shake*Math.sin(t*15);plant.scale.y=1+.03*shake*Math.sin(t*21)
      wall[0].material.opacity=.46+.05*Math.sin(t*1.3);wall[1].material.opacity=.28+.05*Math.sin(t*1.9+1)
      // Туда и обратно, у стен разворачивается.
      const u=(t*.09)%1,go=u<.45?smooth(u/.45):u<.5?1:u<.95?1-smooth((u-.5)/.45):0,turn=u<.45?0:u<.5?(u-.45)/.05:u<.95?1:1-(u-.95)/.05
      robot.position.x=2.75+3.5*go;robot.rotation.y=turn*pi;robot.position.y=.04*shake*Math.abs(Math.sin(t*24))
      waves.forEach((m,i)=>{const v=(t*.16+i*.25)%1;m.position.x=-4+5.5*v;m.material.opacity=.75*Math.sin(v*pi)})
    }
  }
}
// Одна кастрюля на плите и её увеличенная копия для добивания.
function saucepan(g,r){
  const pan=group(g)
  pan.scale.setScalar(r)
  tube(pan,chrome,0,.507,0,1,1.014,.96,40)
  hoop(pan,chrome,0,.065,0,.92,.065).rotation.x=pi/2
  hoop(pan,chrome,0,1.02,0,1,.058).rotation.x=pi/2
  tube(pan,dark,0,1.018,0,.94,.017)
  for(const s of [-1,1]){
    for(const z of [-1,1])link(pan,chrome,[s*.926,.784,z*.307],[s*1.34,.871,z*.307],.07)
    link(pan,dark,[s*1.34,.871,-.348],[s*1.34,.871,.348],.106)
  }
  return pan
}
// Мебель отодвинута за полосу, по которой в супере DiMos проезжает Субару: от бойцов до z −2,95 пусто.
const HOME=-2.96
export function kitchen(scene,root,dyn){
  const g=group(root,0,0,HOME),worktop=room(scene,g)
  cabinets(g,worktop);counter(g);chair(g)
  const pot=saucepan(dyn,.272),stove=1.784,home=cosy(g,dyn)
  for(let i=0;i<48;i++){
    const a=2.4*i,r=.23+.747*(i%13)/13
    const strand=tube(pot,i%3?amber:0xffe252,r*Math.cos(a),1.661+(i%7)*.047,r*Math.sin(a),.037,2.02,.037,6)
    strand.rotation.set(r*Math.sin(a)*.89,0,-r*Math.cos(a)*.89)
  }
  batch(pot)
  const steam=vapor(dyn,{count:12,color:0xe4fff4,power:.62,speed:.3,at:(u,i)=>[.24+.13*Math.sin(5*u+i*2)+u*.22,2.12+u*1.35,HOME-.39+.3*u,.34+.95*u]})
  let bounce=0
  function tick(t,dt){
    clock.value=t;home.tick(t,dt);bounce*=Math.exp(-dt*5.7)
    pot.position.set(.248,stove+Math.abs(Math.sin(t*21))*.126*bounce,HOME-.467)
    pot.rotation.z=Math.sin(t*28)*.145*bounce
    steam(t)
  }
  tick.jolt=k=>{bounce=Math.max(bounce,k);home.jolt(k)}
  return tick
}

// После удара кастрюля подпрыгивает, спагетти свисают из-под ободка.
export function pastaFinish(root){
  const hat=group(root),pot=saucepan(hat,.947)
  pot.rotation.x=pi;pot.position.y=.968
  const noodle=new T.CatmullRomCurve3([[0,.12,.756],[0,0,.986],[.061,-.21,1],[-.04,-.414,1.075],[0,-.59,1.034]].map(p=>new T.Vector3(...p)))
  const shape=new T.TubeGeometry(noodle,12,.039,6)
  for(let j=0;j<29;j++){
    const strand=mesh(hat,shape,j%3?amber:0xffdd44,0,0,0)
    strand.rotation.y=j*2.4;strand.scale.y=.48+(j%8)*.127
  }
  batch(hat)
  return (active,x,t,move,calm)=>{
    hat.visible=active
    if(!active)return
    const hit=smooth((t-.18)/.5),u=Math.max(0,t-.68),hop=calm?0:Math.abs(Math.sin(8*u))*Math.exp(-3.2*u)
    move.scale=1-.31*smooth((hit-.67)/.33)+.09*hop
    hat.position.set(x,5.51-4.1*hit+.59*hop,0)
    hat.rotation.z=calm?0:.09+.38*Math.sin(8*u)*Math.exp(-1.85*u)
    hat.rotation.y=calm?0:(1-hit)*pi+.12
  }
}
