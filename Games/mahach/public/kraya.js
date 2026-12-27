// Края арены. Вместо канатов ринга по бокам стоит то, что бывает в этом месте: колонка и бар на палубе, посылки на складе,
// шкаф и ксерокс у бухгалтеров, тележки и такси у Lidl, забор стройки и мусорки на улице. На кухне это простенки, в студии сами стены.
// Отлетел боец спиной, и вещь подаётся, гремит и качается, а то, что с неё упало, лежит до конца матча. Названия и голоса вещей в rules.js, поле borders.
import {T,pi,clamp,smooth,group,add,box,ball,tube,hoop,link,paint,sign,shadow,glow,light,texture,mesh} from './model.js'
import {seed,tone,poster,printed,fuse,shine} from './kit.js'
import {spring} from './motion.js'
import {reacts,sample} from './moves.js'
import {crash} from './rules.js'
import {cage,parcel} from './depot.js'
import {car} from './cars.js'
import {trolley} from './trolley.js'

const {lerp}=T.MathUtils,rnd=seed(23),at=new T.Vector3()
const pine=paint(0x9a6638,.62,.02),larch=paint(0x7a4c2a,.7,.02),brass=paint(0xc08a3e,.3,.75),steel=paint(0x98a1ad,.35,.7),black=paint(0x14151b,.6,.15),paper=paint(0xf6f1e2,.8,0)

/* ---------- общее ---------- */
// Место у края: out отъезжает и клонится целиком, still — неподвижное на вещи, live — то, что шевелится само. Лицо вещи (+z) смотрит на бойцов, open — насколько оно повёрнуто к зрителю.
function stand(g,s,x,z,open){
  const out=group(g,s*x,0,z),still=group(out),live=group(out);still.rotation.y=live.rotation.y=-s*(pi/2-open);return {out,still,live}
}
// Пружина: hit(1) отклоняет примерно на единицу, дальше вещь успокаивается сама.
export const recoil=(stiff=230,damp=10)=>{const b=spring(stiff,damp);return {hit:k=>b.push(k*1.54*Math.sqrt(stiff)),step:dt=>b.step(dt)}}
function heavy(out,s,slide,lean,stiff,damp){
  const x=out.position.x,b=recoil(stiff,damp)
  return {hit:b.hit,step(dt){const v=Math.max(-.25,b.step(dt));out.position.x=x+s*v*slide;out.rotation.z=-s*v*lean;return v}}
}
// Что с вещи падает: каждый сильный удар роняет следующее. to — [x, y, z] на полу, spin — сколько оборотов по пути.
function topple(list){
  let next=0
  return {
    drop(){const p=list[next];if(!p)return;next++;p.age=0;p.from=p.m.position.clone();p.turn=p.m.rotation.clone()},
    step(dt){for(const p of list){
      if(!p.from||p.age===1)continue
      p.age=Math.min(1,p.age+dt/(p.time??.62));const u=p.age,[x,y,z]=p.to,hop=(p.high??.5)*4*u*(1-u)
      p.m.position.set(lerp(p.from.x,x,u),lerp(p.from.y,y,u*u)+hop,lerp(p.from.z,z,u));p.m.rotation.set(p.turn.x+(p.spin?.[0]??0)*u,p.turn.y+(p.spin?.[1]??0)*u,p.turn.z+(p.spin?.[2]??0)*u)
      if(p.shade)p.shade.scale.set(p.shade.w*u,p.shade.w*u,1)
    }}
  }
}
const quad=new T.PlaneGeometry()

/* ---------- Fridas Pier ---------- */
// Клубная колонка у танцпола: два басовика и рупор цвета шатра. От удара спиной она сама даёт баса.
function speakers(g,s){
  const {out,still:o,live}=stand(g,s,6.5,-.35,.72),shell=paint(0x20222d,.68,.1),lip=paint(0x3b4050,.45,.4),felt=paint(0x0b0c12,.85,0),pulp=new T.MeshStandardMaterial({color:0x343846,roughness:.5,metalness:.12,side:T.DoubleSide})
  const flare=new T.MeshStandardMaterial({color:0xb51f68,roughness:.45,emissive:0x5c0d36,side:T.DoubleSide}),dish=new T.LatheGeometry([[0,.07],[.08,.055],[.115,0],[.29,.1],[.315,.135],[.345,.1],[.36,.1]].map(p=>new T.Vector2(...p)),32)
  const cones=[.47,1.37].map(y=>{
    box(o,shell,0,y,0,1.72,.87,1.12,.035);box(o,felt,0,y,.555,1.58,.75,.02)
    for(const k of [-1,1]){box(o,shell,k*.63,y,.565,.05,.75,.03);for(let i=0;i<4;i++)box(o,lip,k*.72,y-.24+i*.16,.568,.12,.03,.02);box(o,lip,k*.868,y+.08,.1,.02,.13,.34,.01);for(const h of [-1,1])box(o,lip,k*.83,y+h*.4,.53,.1,.1,.09,.02)}
    const ring=hoop(o,lip,0,y,.57,.37,.028);for(let i=0;i<8;i++){const a=i*pi/4;ball(o,steel,Math.cos(a)*.37,y+Math.sin(a)*.37,.595,.017)}
    const c=group(live,0,y,.5);mesh(c,dish,pulp,0,0,0).rotation.x=pi/2;ball(c,flare,0,0,.075,.085,.085,.035);return c
  })
  // Верх: ящик без передней стенки, внутри два рупора.
  const y=2.36,w=1.6,h=1.02,d=.96;box(o,shell,0,y,-d/2+.03,w,h,.06);for(const k of [-1,1]){box(o,shell,k*(w/2-.03),y,0,.06,h,d);box(o,shell,0,y+k*(h/2-.03),0,w,.06,d)}
  box(o,shell,0,y+.16,d/2-.05,w,.07,.1);box(o,felt,0,y,-.1,w-.1,h-.1,.04)
  const horn=new T.CylinderGeometry(Math.SQRT1_2,.13,.52,4,1,true);horn.rotateY(pi/4)
  for(const [yy,a,b] of [[y-.18,1.44,.56],[y+.34,1.44,.24]]){const m=mesh(o,horn,flare,0,yy,d/2-.29);m.rotation.x=pi/2;m.scale.set(a,1,b);box(o,felt,0,yy,-.06,.3,b*.4,.03)}
  for(const yy of [.92,1.825])box(o,tone(0xff2f55,1.9),0,yy,.52,1.5,.018,.03)
  sign(o,'FRIDAS PIER',0,y+.162,d/2+.006,.8,.06,'#f4eee6',null)
  box(o,black,0,.02,0,1.8,.05,1.2);for(const [a,b] of [[-.5,-.62],[.35,-.7]])link(o,black,[a,1.2,-.6],[a+.1,.02,b],.02)
  fuse(o);shadow(out,0,.013,0,2.9,2.6,.85);light(out,0xff3f86,-s*1.1,.016,.7,2.8,2,.26,true)
  const all=heavy(out,s,.12,.05),boom=recoil(320,9)
  return {hit(k){all.hit(k);boom.hit(k)},step(dt,t){
    all.step(dt);const v=boom.step(dt),beat=t?Math.exp(-(t*2.1%1)*5):0
    for(const c of cones)c.position.z=.5+.04*beat+.13*v
  }}
}
// Крыло светящегося бара: рейки поверх молочного стекла, сверху коктейли. Они подпрыгивают и звенят.
function bar(g,s){
  const {out,still:o,live}=stand(g,s,6.1,-.95,.1),W=3.1,milk=tone(0xffd9a6,1.35),TOP=1.52
  box(o,larch,0,.72,-.08,W-.06,1.38,.72);box(o,milk,0,.76,.29,W-.14,1.18,.03);box(o,larch,0,.07,.28,W,.14,.12)
  for(let i=0;i<9;i++)box(o,pine,0,.24+i*.13,.33,W-.04,.042,.05);for(const x of [-1.5,-.5,.5,1.5])box(o,larch,x,.74,.33,.085,1.38,.09)
  // Торец к зрителю обшит досками, на нём меню мелом.
  for(let k=0;k<6;k++)box(o,k%2?pine:larch,s*(W/2-.01),.72,-.38+k*.145,.05,1.38,.135)
  const menu=poster(o,(c,w,h)=>{
    c.fillStyle='#17191d';c.fillRect(0,0,w,h);for(let i=0;i<60;i++){c.fillStyle='#ffffff08';c.fillRect(rnd()*w,rnd()*h,30+rnd()*60,2)}c.strokeStyle='#8a5a30';c.lineWidth=16;c.strokeRect(0,0,w,h)
    c.textAlign='center';c.font='900 46px Arial';c.fillStyle='#ffd27a';c.fillText('BAR',w/2,66);c.font='700 29px Arial';for(const [i,[a,b]] of [['APEROL','7,50'],['RADLER','4,20'],['MEXIKANER','3,–'],['NECKAR','0,–']].entries()){c.fillStyle='#f4efe4';c.textAlign='left';c.fillText(a,26,126+i*50,150);c.fillStyle='#ff9ac4';c.textAlign='right';c.fillText(b,w-24,126+i*50)}
  },s*(W/2+.03),.8,-.02,.62,.8,{px:256,k:1});menu.rotation.y=s*pi/2
  box(o,pine,0,TOP-.05,.05,W+.16,.1,1.06,.025);box(o,larch,0,TOP-.11,.05,W+.08,.04,1);link(o,brass,[-1.5,.24,.52],[1.5,.24,.52],.028);for(const x of [-1.4,0,1.4])link(o,brass,[x,.24,.52],[x,.24,.34],.018)
  // Стаканы и бутылки: у каждого свой прыжок.
  const orange=paint(0xff7a24,.12,.1),glassy=paint(0xdfe9f0,.08,.3),beer=paint(0xe9a52c,.15,.1),foam=paint(0xfff6e2,.8,0),slice=paint(0xffb54a,.5,0),bowl=new T.LatheGeometry([[0,0],[.05,.005],[.115,.07],[.13,.16],[.112,.25]].map(p=>new T.Vector2(...p)),18)
  const make={
    aperol(q){tube(q,glassy,0,.01,0,.085,.02);tube(q,glassy,0,.1,0,.014,.18);mesh(q,bowl,orange,0,.18,0);tube(q,orange,0,.375,0,.112,.02);const m=tube(q,slice,.1,.43,0,.085,.02,.085,18);m.rotation.set(pi/2,0,.3);link(q,paint(0xe23a5c,.6,0),[-.03,.3,0],[-.1,.62,.02],.011)},
    mug(q){tube(q,beer,0,.16,0,.115,.3,.105);tube(q,foam,0,.335,0,.125,.07,.118);const m=hoop(q,glassy,.15,.17,0,.075,.018);m.scale.y=1.25},
    red(q){tube(q,paint(0x9c1f3a,.12,.3),0,.23,0,.075,.46);tube(q,paint(0x9c1f3a,.12,.3),0,.53,0,.027,.18,.05);tube(q,paper,0,.25,0,.078,.16);tube(q,brass,0,.63,0,.03,.05)},
    green(q){tube(q,paint(0x2f6b3a,.12,.3),0,.23,0,.07,.46);tube(q,paint(0x2f6b3a,.12,.3),0,.53,0,.025,.18,.045);tube(q,paint(0xf0b22a,.5,0),0,.24,0,.073,.15)}
  }
  const items=[['mug',1.28,.28],['mug',1.02,.06],['aperol',.66,.3],['red',.42,-.18],['aperol',.12,.2],['green',-.2,-.16],['aperol',-.52,.26],['red',-.86,-.1],['green',-1.2,.1]].map(([kind,x,z],i)=>{const q=group(live,s*x,TOP,z);make[kind](q);fuse(q);return {q,hop:0,age:0,i}})
  fuse(o);shadow(out,0,.013,0,2.5,4.4,.8);light(out,0xffc88a,-s*1.2,.016,.1,3,4.4,.55,true);glow(out,0xffb066,-s*.5,.8,.1,3.2,.24)
  const all=heavy(out,s,.05,.02,300,13)
  return {hit(k){all.hit(k);for(const m of items){m.hop=Math.max(m.hop,k);m.age=0}},step(dt){
    all.step(dt)
    for(const m of items){m.age+=dt;const a=Math.max(0,m.age-m.i%4*.025),h=m.hop*Math.exp(-a*4.2);m.q.position.y=TOP+Math.abs(Math.sin(a*13))*.17*h;m.q.rotation.z=Math.sin(a*17+m.i)*.24*h;m.q.rotation.x=Math.sin(a*15+m.i*2)*.16*h}
  }}
}

/* ---------- сортировка DHL ---------- */
function shuffle(load){ // посылки подпрыгивают вразнобой, верхние выше
  const list=load.map((p,i)=>({p,y:p.position.y,r:p.rotation.y,i}));let power=0,age=0
  return {hit(k){power=k;age=0},step(dt){
    age+=dt;const h=power*Math.exp(-age*4.6);if(h<.002)return
    for(const {p,y,r,i} of list){if(p.loose)continue;const a=Math.max(0,age-i*.018);p.position.y=y+Math.abs(Math.sin(a*(12+i%3)))*(.03+.035*i/list.length*3)*h;p.rotation.y=r+Math.sin(a*16+i*2)*.09*h}
  }}
}
// Две сетки на колёсах: откатываются, посылки в них подпрыгивают, верхняя вываливается.
function cages(g,s){
  const make=(x,z,open,k,n,mode)=>{
    const {out,live}=stand(g,s,x,z,open),{o,load}=cage(live,0,0,0,n,mode),cargo=group(live);live.scale.setScalar(k);for(const p of load)cargo.add(p);fuse(o);return {out,load,cargo}
  }
  const near=make(6.42,.02,.52,1.3,4,11),back=make(6.3,-1.78,.38,1.22,3,14),top=near.load.at(-1),r=seed(41)
  const spare=[parcel(near.cargo,.1,0,.05,.6,r),parcel(near.cargo,-.12,0,-.04,.55,r)];let y=top.position.y+top.scale.y/2;for(const p of spare){p.position.y=y+p.scale.y/2;y+=p.scale.y}
  // Падают на пол перед сеткой: место задано в сетке, поэтому через обратный поворот.
  const inv=new T.Matrix4(),v=new T.Vector3();near.out.updateWorldMatrix(true,true);inv.copy(near.cargo.matrixWorld).invert()
  const spots=[[5.95,1.35],[6.75,1.75]].map(([x,z],i)=>{const m=spare[1-i],h=m.scale.y*1.3/2;v.set(s*x,h,z).applyMatrix4(inv);return {m,to:[v.x,v.y,v.z],spin:[2*pi,.7,0],high:.35}})
  const fall=topple(spots),bodies=[heavy(near.out,s,.42,.035,120,9),heavy(back.out,s,.22,.02,120,9)],hops=[shuffle([...near.load,...spare]),shuffle(back.load)]
  return {hit(k){bodies[0].hit(k);bodies[1].hit(k*.7);hops[0].hit(k);hops[1].hit(k*.7);if(k>.8){const p=spots.find(q=>!q.from);if(p)p.m.loose=true;fall.drop()}},step(dt){for(const b of bodies)b.step(dt);for(const h of hops)h.step(dt);fall.step(dt)}}
}
// Паллета, заставленная коробками: стена ходит волной, верхние ряды сильнее.
function pallet(g,s){
  const {out,still:o,live}=stand(g,s,6.55,-.35,.5),ply=paint(0xb98a52,.75,.02),r=seed(37),boxes=[]
  for(let i=0;i<5;i++)box(o,ply,-.8+i*.4,.155,0,.3,.05,1.6);for(const z of [-.72,0,.72]){box(o,ply,0,.05,z,1.95,.07,.14);for(const x of [-.86,0,.86])box(o,ply,x,.1,z,.16,.09,.14)}
  const put=(x,y,z,w,h,d)=>{const m=parcel(live,x,y+h/2,z,1,r);m.scale.set(w,h,d);m.rotation.y=(r()-.5)*.07;boxes.push({m,x,y:y+h/2,z,row:boxes.row??0});return m}
  const rows=[.66,.62,.7];let y=.19;rows.forEach((h,row)=>{boxes.row=row;for(const z of [-.4,.4])for(const x of row%2?[-.62,0,.62]:[-.47,.47])put(x*1.01,y,z,row%2?.61:.93,h-.01,.78);y+=h})
  boxes.row=3;const loose=[put(-.42,y,.2,.72,.46,.6),put(.4,y,-.1,.8,.5,.62)]
  for(const [x,h] of [[-1.2,1.05],[1.2,1.05]]){tube(o,paint(0xffc400,.42,.05),x,h/2,.72,.075,h);for(const k of [.3,.62,.94])tube(o,black,x,h*k,.72,.078,.12)}
  fuse(o);shadow(out,0,.013,0,3,2.8,.85)
  const inv=new T.Matrix4(),v=new T.Vector3();live.updateWorldMatrix(true,false);inv.copy(live.matrixWorld).invert()
  const list=[[6.0,1.6],[6.95,1.45]].map(([x,z],i)=>{const m=loose[1-i];v.set(s*x,m.scale.y/2,z).applyMatrix4(inv);return {m,to:[v.x,v.y,v.z],spin:[-2*pi,.5,0],high:.3}}),fall=topple(list),all=heavy(out,s,.1,.02,170,9),wave=recoil(130,6)
  return {hit(k){all.hit(k);wave.hit(k);if(k>.8){const p=list.find(q=>!q.from);if(p)boxes.find(b=>b.m===p.m).gone=true;fall.drop()}},step(dt){
    all.step(dt);const v=wave.step(dt);fall.step(dt)
    for(const [i,b] of boxes.entries())if(!b.gone){b.m.position.z=b.z-Math.max(-.4,v)*.075*b.row*(1+.3*(i%2));b.m.position.y=b.y+Math.abs(v)*.03*b.row;b.m.rotation.z=v*.03*b.row*(i%2?1:-1)}
  }}
}

/* ---------- налоговая ---------- */
// Картотека: от удара ящики выезжают, глобус раскручивается.
function cabinets(g,s){
  const {out,still:o,live}=stand(g,s,6.4,-.5,.42),walnut=paint(0x6a3d29,.5,.04),deep=paint(0x482519,.55,.04),iron=paint(0x1b1c26,.45,.3),drawers=[],H=1.98
  const marks=['A – D','E – H','I – L','M – P','Q – S','T – V','W – Z','MAHNUNG']
  for(const [u,x] of [[0,-.54],[1,.54]]){
    box(o,walnut,x,H/2+.04,-.03,1.05,H,.94,.02);box(o,deep,x,.05,0,1.06,.1,.98)
    for(let r=0;r<4;r++){
      const move=(r+u)%2===0,d=group(move?live:o,x,.35+(3-r)*.465,.45);box(d,deep,0,0,.02,.95,.425,.05,.015);box(d,walnut,0,0,.05,.83,.31,.02,.01)
      box(d,brass,0,-.08,.085,.26,.035,.05,.012);const label=marks[u*4+r];poster(d,(c,w,h)=>{c.fillStyle='#c08a3e';c.fillRect(0,0,w,h);c.fillStyle=label==='MAHNUNG'?'#c3141c':'#f7f2e2';c.fillRect(8,8,w-16,h-16);c.fillStyle=label==='MAHNUNG'?'#ffffff':'#23262e';c.font='900 '+h*.5+'px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(label,w/2,h*.54,w-30)},0,.085,.063,.36,.13,{px:160,k:.85})
      if(move){box(d,iron,0,-.03,-.3,.84,.32,.62);for(let i=0;i<5;i++)box(d,i%2?paper:paint(0xe8d9a8,.8,0),0,.12+i%3*.018,-.1-i*.11,.76,.2,.05);fuse(d);drawers.push({d,b:recoil(48,5.2+r*.6),z:.45,far:.34+.12*(r%3)})}
    }
  }
  box(o,deep,0,H+.09,0,2.24,.09,1.08,.02)
  for(const [i,c] of [0x23262e,0xb3282c,0x1f4f8a,0x23262e,0x2c6b4a].entries()){const b=group(o,s*(-.95+i*.17),H+.135,-.02);b.rotation.z=i===4?s*-.2:0;box(b,paint(c,.55,.05),0,.33,0,.14,.66,.56,.01);box(b,paper,0,.42,.285,.09,.2,.01);tube(b,brass,0,.16,.286,.03,.012).rotation.x=pi/2}
  // Глобус на латунной ножке, ось наклонена.
  const y=H+.135;tube(o,brass,s*.5,y+.025,.05,.17,.05,.2);tube(o,brass,s*.5,y+.12,.05,.022,.16);const arc=mesh(o,new T.TorusGeometry(.33,.018,8,28,pi*1.15),brass,s*.5,y+.5,.05);arc.rotation.z=-pi/2-.65
  const tilt=group(live,s*.5,y+.5,.05);tilt.rotation.z=-.4;const globe=mesh(tilt,new T.SphereGeometry(.29,26,18),new T.MeshStandardMaterial({roughness:.4,map:texture((c,w,h)=>{
    c.fillStyle='#3f7fae';c.fillRect(0,0,w,h);const q=seed(61);for(let i=0;i<34;i++){const x=q()*w,yy=h*(.18+q()*.62);c.fillStyle=['#d9b86a','#8aa65a','#c98f4e','#a9b86a'][i%4];for(let k=0;k<7;k++)for(const X of [x-w,x,x+w]){c.beginPath();c.ellipse(X+(q()-.5)*50,yy+(q()-.5)*26,8+q()*16,5+q()*11,q()*3,0,7);c.fill()}}
    c.fillStyle='#f4f4ee';c.fillRect(0,0,w,h*.06);c.fillRect(0,h*.93,w,h);c.strokeStyle='#ffffff30';for(let i=1;i<6;i++){c.beginPath();c.moveTo(0,i*h/6);c.lineTo(w,i*h/6);c.stroke()}
  },256,128)}),0,0,0)
  fuse(o);shadow(out,0,.013,0,2.4,3.4,.85)
  const all=heavy(out,s,.05,.025,280,12);let spin=0
  return {hit(k){all.hit(k);for(const d of drawers)d.b.hit(k*(.8+rnd()*.4));spin+=16*k},step(dt){
    all.step(dt);for(const {d,b,z,far} of drawers)d.position.z=z+far*Math.max(0,b.step(dt));spin*=Math.exp(-dt*.9);globe.rotation.y+=spin*dt
  }}
}
// Ксерокс: крышка подскакивает, лампа проезжает под стеклом, лоток выплёвывает листы. На экране «Papierstau».
function copier(g,s){
  const {out,still:o,live}=stand(g,s,6.42,-.3,.62),shell=paint(0xc8ccd2,.5,.05),dim=paint(0x8d949e,.5,.1),dark=paint(0x2a2e38,.5,.2),N=16
  box(o,dark,0,.05,0,1.36,.1,1.02);box(o,shell,0,.7,0,1.4,1.2,1.06,.05);for(let i=0;i<3;i++){box(o,dark,-.02,.35+i*.27,.532,1.2,.015,.01);box(o,dim,-.02,.25+i*.27,.54,.5,.05,.03,.012);box(o,paint(0x2f6fc0,.5,.05),-.52,.25+i*.27,.538,.09,.05,.01)}
  box(o,dark,0,.98,.536,1.18,.2,.012);box(o,dim,0,1.36,-.1,1.24,.16,.8);box(o,paper,.02,1.33,.14,.62,.05,.5);box(o,shell,0,1.58,0,1.42,.3,1.08,.045);box(o,dark,0,1.745,0,1.26,.02,.92)
  const slot=box(o,tone(0x2f5a4c,1),0,1.6,.545,1.16,.035,.012)
  const desk=group(o,s*.5,1.74,.5);desk.rotation.x=.75;box(desk,dark,0,.02,.1,.5,.05,.34,.015);for(let i=0;i<6;i++)box(desk,i===5?tone(0x4dff9a,1.7):dim,.09+i%3*.055,.05,.06+Math.floor(i/3)*.06,.035,.02,.035)
  const lcd=(a,b,bg)=>{const m=mesh(live,new T.PlaneGeometry(.3,.2),printed(texture((c,w,h)=>{c.fillStyle=bg;c.fillRect(0,0,w,h);c.fillStyle='#fff';c.textAlign='center';c.font='900 34px Arial';c.fillText(a,w/2,54,w-16);c.font='700 26px Arial';c.fillText(b,w/2,100,w-16)},192,128),1.25),s*.5-.1,1.86,.66);m.rotation.x=-.8;return m}
  const calm=lcd('BEREIT','1 / 1','#1f7a5a'),jam=lcd('PAPIER-','STAU!','#c3141c');jam.visible=false
  const lid=group(live,0,1.76,-.5);box(lid,dim,0,.09,.52,1.34,.17,1.0,.05);box(lid,shell,-.3,.24,.5,.66,.15,.74,.04);box(lid,paper,-.28,.335,.42,.44,.03,.5);box(lid,dark,0,.0,.52,1.24,.02,.9);fuse(lid)
  const beam=box(live,tone(0xd6ffe6,2.6),0,1.6,.552,.12,.05,.012),flare=glow(live,0xa8ffd0,0,1.6,.6,.9,.6);beam.visible=flare.visible=false
  // Листы летят навстречу бойцам, кувыркаются и ложатся на пол. Каждый удар берёт те, что лежат дольше всех.
  const page=printed(texture((c,w,h)=>{c.fillStyle='#f3eee0';c.fillRect(0,0,w,h);c.fillStyle='#c3141c';c.fillRect(14,14,w-28,16);c.fillStyle='#8a8f9a';for(let i=0;i<9;i++)c.fillRect(14,44+i*13,(w-28)*(.55+.45*((i*7%5)/5)),4)},128,176),.8);page.side=T.DoubleSide
  const sheets=add(g,new T.InstancedMesh(new T.PlaneGeometry(.36,.5),page,N)),M=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(),one=new T.Vector3(1,1,1),fly=Array.from({length:N},()=>({p:new T.Vector3(0,-3,0),v:new T.Vector3(),r:new T.Vector3(),w:new T.Vector3(),rest:true}))
  sheets.frustumCulled=false;let next=0,sweep=9,dirty=true
  fuse(o);shadow(out,0,.013,0,2.4,2.3,.85)
  const all=heavy(out,s,.12,.05,210,10),flap=recoil(70,4.5)
  return {hit(k){
    all.hit(k);flap.hit(k);if(k<.8)return
    sweep=0;calm.visible=false;jam.visible=true
    for(let i=0;i<8;i++){const f=fly[next++%N],a=rnd();f.rest=false;f.p.set(s*(5.75-.1*rnd()),1.42,.62+rnd()*.3);f.v.set(-s*(1.1+2.6*a),2.2+rnd()*2.4,.5+rnd()*2.3);f.r.set(-pi/2,0,rnd()*6);f.w.set(rnd()*9-4,rnd()*9-4,rnd()*4-2);f.floor=.018+i*.003}
  },step(dt){
    all.step(dt);lid.rotation.x=-Math.max(0,flap.step(dt))*.85
    sweep+=dt;const on=sweep<1.1,u=smooth(sweep/1.1);beam.visible=on;flare.visible=on;beam.position.x=flare.position.x=lerp(-.52,.52,u)
    for(const f of fly)if(!f.rest){
      dirty=true;f.v.y-=6.5*dt;f.v.multiplyScalar(Math.exp(-dt*1.5));f.p.addScaledVector(f.v,dt);f.p.x+=Math.sin(f.r.x*1.3)*dt*.5;f.r.addScaledVector(f.w,dt)
      if(f.p.y<f.floor){f.p.y=f.floor;f.r.set(-pi/2,0,f.r.z);f.rest=true}
    }
    if(dirty){dirty=false;fly.forEach((f,i)=>sheets.setMatrixAt(i,M.compose(f.p,Q.setFromEuler(E.set(f.r.x,f.r.y,f.r.z)),one)));sheets.instanceMatrix.needsUpdate=true}
  }}
}

/* ---------- кухня Вовико ---------- */
// Проём между кухней и комнатой: с обеих сторон простенки. От удара по штукатурке бегут трещины, картина и часы качаются на гвозде.
function jamb(g,s){
  const body=paint(s>0?0x5d5966:0x8b8690,.9,0),trim=paint(0xe9e2e4,.6,0),X=s*6.47,F=.86,out=group(g),o=group(out);box(o,body,X,2.7,-.1,1.3,5.4,F*2+.2)
  box(o,trim,X-s*.02,.09,-.1,1.38,.18,F*2+.28);shadow(out,X-s*.5,.012,0,2.4,3,.6)
  const nail=group(out,s*6.36,3.1,F+.03)
  if(s<0){
    box(nail,paint(0x1b1c24,.5,.1),0,-.5,0,1.0,.8,.05,.02);poster(nail,(c,w,h)=>{
      c.fillStyle='#0d1220';c.fillRect(0,0,w,h);c.fillStyle='#1b2236';c.fillRect(0,0,w,34);for(const [i,k] of ['#ff5f57','#febc2e','#28c840'].entries()){c.fillStyle=k;c.beginPath();c.arc(22+i*24,17,7,0,7);c.fill()}
      c.font='700 27px "Courier New", monospace';for(const [i,[t,k]] of [['> SELECT * FROM','#7fd4ff'],['  kühlschrank;','#7fd4ff'],['0 rows','#ff9a6a'],['> pasta --now','#9dff8a'],['done ✓','#9dff8a']].entries()){c.fillStyle=k;c.fillText(t,20,80+i*42)}
    },0,-.5,.03,.9,.7,{px:360,k:.95})
  }else{
    const rim=tube(nail,paint(0x1b1c24,.4,.2),0,-.42,0,.42,.07,.42,36);rim.rotation.x=pi/2;const face=mesh(nail,new T.CircleGeometry(.375,36),printed(texture((c,w)=>{c.fillStyle='#f3ede2';c.fillRect(0,0,w,w);c.translate(w/2,w/2);c.fillStyle='#23262e';for(let i=0;i<12;i++){c.save();c.rotate(i*pi/6);c.fillRect(-(i%3?2:4),-w*.45,i%3?4:8,i%3?14:24);c.restore()}for(const [a,l,b] of [[0,.24,9],[.02,.36,6]]){c.save();c.rotate(a);c.fillRect(-b/2,-w*l,b,w*l);c.restore()}c.fillStyle='#e2383f';c.beginPath();c.arc(0,0,9,0,7);c.fill()},224,224),.9),0,-.42,.04)
  }
  fuse(nail)
  // Выключатель и трещина от того угла, в который бьются.
  if(s<0){box(o,trim,s*5.98,1.72,F+.02,.15,.2,.03,.01);box(o,paint(0xfaf6f4,.5,0),s*5.98,1.72,F+.035,.09,.13,.02,.008)}
  const split=texture((c,w,h)=>{
    const q=seed(77),ink='#1c151e'
    // Трещина ломаная, к концу сходит на нет, с одним отростком. Светлая кромка снизу: штукатурка вспучилась.
    const crack=(a,len,wide)=>{
      let x=12,y=h/2+Math.sin(a)*26;const way=[[x,y]];for(let i=0;i<5;i++){const b=a+(i%2?1:-1)*(.2+q()*.45),d=len*(1-.1*i);x+=Math.cos(b)*d;y+=Math.sin(b)*d;way.push([x,y])}
      for(const [shift,color] of [[1.8,'#ffffff40'],[0,ink]]){c.fillStyle=color;c.beginPath();way.forEach(([X,Y],i)=>c.lineTo(X+shift,Y+shift-wide*(1-i/5)/2));[...way].reverse().forEach(([X,Y],i)=>c.lineTo(X+shift,Y+shift+wide*i/10));c.fill()}
      const [X,Y]=way[2],e=a+(q()>.5?.9:-.9);c.strokeStyle=ink;c.lineWidth=wide*.3;c.beginPath();c.moveTo(X,Y);c.lineTo(X+Math.cos(e)*len*.6,Y+Math.sin(e)*len*.6);c.lineTo(X+Math.cos(e-.6)*len,Y+Math.sin(e-.6)*len);c.stroke()
    }
    for(const [a,l,b] of [[-1.2,38,9],[-.55,46,11],[.04,50,12],[.62,42,10],[1.25,34,8]])crack(a,l,b)
    // Угол отбит: под краской светлая штукатурка.
    const chip=(k,color)=>{c.fillStyle=color;c.beginPath();c.moveTo(0,h*(.5-.16*k));for(const [X,Y] of [[17,-.12],[31,-.075],[23,-.02],[43,.015],[27,.06],[19,.125]])c.lineTo(X*k,h*(.5+Y*k));c.lineTo(0,h*(.5+.16*k));c.fill()}
    chip(1.2,ink);chip(1,'#a99c92')
  },288,384),mark=new T.MeshBasicMaterial({map:split,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2}),cracks=[mesh(out,quad,mark,0,2.05,F+.006),mesh(out,quad,mark,s*5.81,2.05,.1)];cracks[1].rotation.y=-s*pi/2
  fuse(o);const swing=recoil(42,1.5),x0=s*5.82;let hurt=0
  return {hit(k){swing.hit(k);if(k>.8)hurt=Math.min(3,hurt+1)},step(dt){
    nail.rotation.z=swing.step(dt)*.34;const w=.75+hurt*.42;mark.opacity+=((hurt?.55+.15*hurt:0)-mark.opacity)*(1-Math.exp(-dt*18))
    cracks[0].scale.set(s*w,w*1.3,1);cracks[0].position.x=x0+s*w/2;cracks[1].scale.set(w*1.2,w*1.3,1)
  }}
}

/* ---------- парковка Lidl ---------- */
// Ряд тележек вложен друг в друга: удар бежит по нему волной.
function carts(g,s){
  const proto=group(new T.Group()),n=6,K=1.42;trolley(proto,false);fuse(proto);proto.updateMatrix()
  const out=group(g),rows=proto.children.map(m=>{const i=add(out,new T.InstancedMesh(m.geometry,m.material,n));i.frustumCulled=false;return i}),list=Array.from({length:n},(_,i)=>({z:.95-i*.5,turn:(rnd()-.5)*.05,b:recoil(190,7),wait:0,k:0}))
  const M=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(),P=new T.Vector3(),S=new T.Vector3(K,K,K)
  // Дуги, между которыми стоит ряд, и табличка.
  const rail=group(out),X=s*6.98;for(const z of [1.15,-2.35]){link(rail,steel,[X,0,z],[X,1.05,z],.045)}link(rail,steel,[X,1.05,1.15],[X,1.05,-2.35],.045);link(rail,steel,[X,.55,1.15],[X,.55,-2.35],.035)
  link(rail,steel,[X,0,-2.7],[X,3,-2.7],.045);const board=group(rail,X,2.55,-2.65);board.rotation.y=-s*.32;box(board,paint(0x0a3f92,.4,.1),0,0,0,1.25,.92,.05,.02)
  poster(board,(c,w,h)=>{
    c.fillStyle='#0a4aa8';c.fillRect(0,0,w,h);c.strokeStyle='#ffe600';c.lineWidth=9;c.strokeRect(10,10,w-20,h-20);c.strokeStyle='#ffffff';c.lineWidth=9;c.lineJoin=c.lineCap='round'
    c.beginPath();c.moveTo(52,46);c.lineTo(78,46);c.lineTo(100,122);c.lineTo(176,122);c.lineTo(192,66);c.lineTo(84,66);c.stroke();for(const x of [112,164]){c.beginPath();c.arc(x,146,8,0,7);c.stroke()}
    c.fillStyle='#ffe600';c.font='900 34px Arial';c.textAlign='center';c.fillText('1 €',w-46,h-26)
  },0,0,.03,1.16,.83,{px:256,k:.9});fuse(rail);shadow(out,s*6.15,.022,-.3,1.9,4.6,.7)
  let moving=true
  return {hit(k){list.forEach((c,i)=>{c.wait=.001+Math.abs(i-2)*.035;c.k=k*(1-.1*Math.abs(i-2))});moving=true},step(dt){
    if(!moving)return
    let live=0;list.forEach((c,i)=>{
      if(c.wait>0){c.wait-=dt;live=1;if(c.wait<=0)c.b.hit(c.k)}
      const v=Math.max(-.35,c.b.step(dt));live+=Math.abs(v)
      P.set(s*(6.14+v*.2),Math.abs(v)*.05,c.z);Q.setFromEuler(E.set(0,pi/2+c.turn+v*.07*(i%2?1:-1),0));M.compose(P,Q,S);for(const m of rows)m.setMatrixAt(i,M)
    });for(const m of rows)m.instanceMatrix.needsUpdate=true;moving=live>.002
  }}
}
// Такси ждёт с включёнными фарами. От удара о капот приседает, мигает аварийкой и сигналит.
function taxi(g,s){
  const out=group(g,s*8.72,0,-.55),body=group(out);out.rotation.y=.15;out.scale.setScalar(1.32)
  const c=car(body,'estate',0xe3d8b4,'WN TX 707',{x:0,z:0}),roof=group(c.all,.5,1.46,0);box(roof,black,0,.02,0,.2,.05,.62,.015);box(roof,tone(0xffc42e,1.7),0,.13,0,.15,.2,.56,.03)
  for(const k of [-1,1]){const t=sign(roof,'TAXI',k*.079,.13,0,.44,.15,'#17181c',null);t.rotation.y=k*pi/2}
  sign(c.all,'TAXI · 0711 / 707 707',.35,.62,.925,1.5,.13,'#17181c',null);glow(roof,0xffc42e,0,.15,0,1.1,.4)
  // Ближний свет: два пятна на фарах и дорожка по мокрому асфальту.
  for(const k of [-1,1]){ball(c.all,tone(0xfff3d6,2.6),-2.2,.66,k*.6,.07,.07,.15);shine(c.all,0xffe9c0,-2.3,.66,k*.6,1.15,.75)}
  light(out,0xffe6bc,-3.7,.022,.15,3.6,2.3,.6,true)
  const all=heavy(out,s,.16,0,210,9),dip=recoil(150,5.5);let alarm=0,clock=0
  return {hit(k){all.hit(k);dip.hit(k);if(k>.8){alarm=2.9;clock=0}},step(dt){
    all.step(dt);out.rotation.z=0;const v=dip.step(dt);body.rotation.z=s*v*.035;body.position.y=-Math.abs(v)*.02;alarm=Math.max(0,alarm-dt);clock+=dt;c.alarm(alarm>0&&(clock*1.7)%1<.55)
  }}
}

/* ---------- ночная улица ---------- */
// Забор стройки: сетка в раме, красно-белая доска, лампы дышат по очереди. От удара прогибается и дребезжит. За ним щебень и тротуарная плитка.
function site(g,s){
  const {out,still:o,live}=stand(g,s,5.98,-.5,.24),zinc=paint(0x8f979c,.45,.6),wire=paint(0x7c8488,.5,.55),W=3.5,H=2.35
  for(const x of [-1,1]){tube(o,zinc,x*W/2,H/2+.12,0,.036,H);box(o,paint(0x4d4f52,.95,0),x*W/2,.085,0,.3,.17,1,.03);for(const k of [-1,1])box(o,paint(0xb4482c,.9,0),x*W/2,.09,k*.44,.31,.1,.05)}
  for(const y of [.24,1.28,H+.08])link(o,zinc,[-W/2,y,0],[W/2,y,0],.028);for(let i=1;i<32;i++)link(o,wire,[-W/2+i*W/32,.24,0],[-W/2+i*W/32,H+.08,0],.0075);for(let i=1;i<9;i++)link(o,wire,[-W/2,.24+i*.24,0],[W/2,.24+i*.24,0],.0075)
  // Доска с косыми полосами светится в свете фонаря, как настоящая плёнка.
  const stripes=texture((c,w,h)=>{c.fillStyle='#e9e6df';c.fillRect(0,0,w,h);c.fillStyle='#c8202a';for(let x=-h;x<w+h;x+=h*2){c.beginPath();c.moveTo(x,h);c.lineTo(x+h,0);c.lineTo(x+h*2,0);c.lineTo(x+h,h);c.fill()}},768,64),film=new T.MeshStandardMaterial({map:stripes,roughness:.5,emissive:0xffffff,emissiveMap:stripes,emissiveIntensity:.16})
  box(o,paint(0xb9b6ae,.7,0),0,.98,.05,W+.16,.29,.035);mesh(o,new T.PlaneGeometry(W+.14,.27),film,0,.98,.07)
  poster(o,(c,w,h)=>{
    c.fillStyle='#f2b418';c.fillRect(0,0,w,h);c.strokeStyle='#17181c';c.lineWidth=9;c.strokeRect(9,9,w-18,h-18);c.fillStyle='#17181c';c.textAlign='center';c.font='900 43px Arial';c.fillText('BETRETEN DER',w/2,72,w-46);c.fillText('BAUSTELLE VERBOTEN!',w/2,122,w-46);c.font='700 32px Arial';c.fillText('Eltern haften',w/2,178,w-50);c.fillText('für ihre Kinder',w/2,216,w-50)
  },s*.42,1.76,.04,1.25,.78,{px:384,k:.62})
  poster(o,(c,w,h)=>{
    c.clearRect(0,0,w,h);const tri=(k,col)=>{c.fillStyle=col;c.beginPath();for(let i=0;i<3;i++){const a=-pi/2+i*2*pi/3;c.lineTo(w/2+Math.cos(a)*w*k,h*.62+Math.sin(a)*w*k)}c.closePath();c.fill()};c.lineJoin='round';tri(.56,'#c8202a');tri(.4,'#f3efe6')
    c.fillStyle='#17181c';c.beginPath();c.arc(w*.53,h*.4,w*.045,0,7);c.fill();c.lineCap='round';c.strokeStyle='#17181c';c.lineWidth=w*.05;for(const l of [[.52,.47,.45,.63],[.45,.63,.36,.78],[.45,.63,.54,.78],[.51,.5,.63,.6],[.42,.56,.72,.72]]){c.beginPath();c.moveTo(w*l[0],h*l[1]);c.lineTo(w*l[2],h*l[3]);c.stroke()}c.beginPath();c.arc(w*.72,h*.79,w*.085,pi,0);c.fill()
  },s*-1.05,1.8,.045,.86,.8,{px:256,k:.75,transparent:true})
  const amber=[-1,1].map(k=>{
    const x=k*W/2;box(o,paint(0xe0a80e,.5,.05),x,H+.27,0,.2,.26,.14,.02);const p=group(live,x,H+.52,0),lens=new T.MeshBasicMaterial({color:0xffa52a}),m=tube(p,lens,0,0,0,.15,.1,.15,24);m.rotation.x=pi/2;hoop(p,black,0,0,0,.155,.022);return {p,lens,halo:shine(p,0xff9a1e,0,0,.1,1.9,.6),pool:light(out,0xff9a2a,-s*.7,.02,-k*s*1.5,2.6,2.2,.4,true)}
  })
  // Щебень с лопатой и стопка плитки за забором.
  const heap=group(g,s*7.75,0,-.75),grit=paint(0x5a544c,.95,0),stone=new T.DodecahedronGeometry(1,0),q=seed(91);ball(heap,grit,0,0,0,1.35,.85,1.25);for(let i=0;i<120;i++){const a=q()*7,r=Math.sqrt(q())*1.4,m=mesh(heap,stone,[0x6b645a,0x4c4740,0x7a7266][i%3],Math.cos(a)*r,Math.max(.03,.84*Math.sqrt(Math.max(0,1-(r/1.38)**2))),Math.sin(a)*r*.93);m.scale.setScalar(.05+q()*.09);m.rotation.set(q()*6,q()*6,0)}
  link(heap,larch,[-s*.35,.72,.5],[-s*.75,2.05,.85],.03);link(heap,larch,[-s*.9,2.02,.85],[-s*.6,2.1,.85],.028);const blade=box(heap,steel,-s*.27,.5,.42,.26,.42,.04,.02);blade.rotation.z=s*.3
  for(let r=0;r<5;r++)for(let c=0;c<3;c++)box(heap,[0x7d7770,0x6d6862][(r+c)%2],-s*.25+(q()-.5)*.06,.09+r*.17,-1.75+c*.42,.86,.16,.4,.015)
  fuse(heap);fuse(o);shadow(g,s*7.75,.02,-.75,3.6,3.4,.7);shadow(out,0,.018,0,1.1,4,.5)
  const x=out.position.x,b=recoil(110,6.5),shiver=recoil(1500,9),soft=[recoil(90,3),recoil(90,3)];let clock=0
  return {hit(k){b.hit(k);shiver.hit(k);soft.forEach(p=>p.hit(k))},step(dt,t){
    const v=Math.max(-.4,b.step(dt)),w=shiver.step(dt);out.position.x=x+s*v*.16;out.rotation.z=-s*v*.13;still(w);clock=t
    amber.forEach(({p,lens,halo,pool},i)=>{const k=smooth(.5+.62*Math.sin(t*2.6+i*pi));lens.color.setRGB(.5+3.2*k,.24+1.45*k,.04+.2*k);halo.material.opacity=.12+.62*k;pool.material.opacity=.08+.36*k;p.rotation.z=soft[i].step(dt)*.35})
  }}
  function still(w){o.position.z=w*.035;o.rotation.x=w*.012}
}
// Мусорки выставили к утру: удар кладёт их одну за другой, крышки хлопают, из полной бумажной вылетает коробка от пиццы.
function bins(g,s){
  const can=new T.CylinderGeometry(.59,.49,1,4,1).toNonIndexed();can.rotateY(pi/4);can.computeVertexNormals()
  const all=[[-2.25,0x54402a,0x6b4a2c,.03],[-1.33,0x2b2f36,0x3a3f48,-.05],[-.4,0x23508f,0x2b61ad,.04],[.55,0xc79a14,0xe0b422,-.06]].map(([z,col,cap,turn],i)=>{
    const {out,still:o,live}=stand(g,s,6.24,z,.12);out.rotation.y=turn;const body=paint(col,.6,.03),top=paint(cap,.55,.03)
    const m=mesh(o,can,body,0,.72,0);m.scale.set(1,1.2,1.2);box(o,body,0,1.3,0,.9,.09,1.06,.02);box(o,body,0,.62,.47,.5,.62,.05,.02);for(const x of [-.28,.28])box(o,body,x,.8,.475,.05,.9,.05,.015)
    for(const x of [-.36,.36]){const w=tube(o,black,x,.15,-.4,.15,.1,.15,18);w.rotation.z=pi/2}link(o,body,[-.36,1.37,-.58],[.36,1.37,-.58],.03);poster(o,(c,w,h)=>{c.fillStyle='#e8e4da';c.fillRect(0,0,w,h);c.fillStyle='#17181c';c.font='900 '+h*.8+'px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('12',w/2,h*.55)},0,1.06,.505,.2,.15,{px:96,k:.55})
    const lid=group(live,0,1.35,-.53);box(lid,top,0,.05,.54,.96,.09,1.14,.04);box(lid,top,0,.11,.52,.7,.06,.84,.025);box(lid,top,0,.03,1.12,.4,.07,.08,.02);fuse(lid);fuse(o);shadow(g,s*6.24,.018,z,1.5,1.3,.6)
    return {out,lid,ajar:i===2?.42:0,b:recoil(150,7.5),flap:recoil(75,5),wait:0,k:0,i}
  })
  // Мелочь, которая вываливается: коробка от пиццы, банка, кожура.
  const box1=group(g,s*6.05,1.62,-.38);box(box1,paint(0xd8c19a,.8,0),0,0,0,.78,.07,.78,.01);poster(box1,(c,w,h)=>{c.fillStyle='#d8c19a';c.fillRect(0,0,w,h);c.fillStyle='#b8262c';c.font='900 60px Arial';c.textAlign='center';c.fillText('PIZZA',w/2,h*.5,w-30);c.font='700 30px Arial';c.fillText('Da Paolo',w/2,h*.7)},0,.037,0,.76,.76,{px:256,k:.62}).rotation.x=-pi/2;box1.rotation.set(.18,-s*1.2,s*.3)
  const cola=group(g,s*6.3,1.1,.5);tube(cola,paint(0xc8202a,.3,.5),0,0,0,.075,.26);tube(cola,steel,0,.135,0,.068,.02);const peel=group(g,s*6.3,1.1,-1.3);for(let i=0;i<4;i++){const a=i*pi/2;link(peel,paint(0xe2b92a,.6,0),[0,.12,0],[Math.cos(a)*.2,.02,Math.sin(a)*.2],.04)}for(const m of [box1,cola,peel])fuse(m)
  const fall=topple([{m:box1,to:[s*5.7,.05,1.35],spin:[-.18,1.6,-s*(.3+2*pi)],high:.8,time:.75},{m:cola,to:[s*6.35,.08,1.6],spin:[pi/2,3,0],high:1.2},{m:peel,to:[s*5.35,.04,.95],spin:[0,4,0],high:1.4,time:.7}])
  return {hit(k){for(const c of all){const d=Math.abs(c.i-2.2);c.wait=.001+d*.045;c.k=k*(1-.14*d)}if(k>.8)fall.drop()},step(dt){
    fall.step(dt)
    for(const c of all){
      if(c.wait>0){c.wait-=dt;if(c.wait<=0){c.b.hit(c.k);c.flap.hit(c.k)}}
      const v=Math.max(-.2,c.b.step(dt));c.out.position.x=s*(6.24+v*.14);c.out.rotation.z=-s*v*.13;c.lid.rotation.x=-c.ajar-Math.max(0,c.flap.step(dt))*(1.05-c.ajar)
    }
  }}
}

/* ---------- боец у края ---------- */
// Где вещь начинается: [докуда по высоте, на каком |x|]. Над низкой вещью свободно, голова может запрокинуться за неё; 9 — вещь выше бойца. Числа сняты с моделей.
const faces=[[[9,5.54],[1.55,5.56]],[[9,5.55],[9,5.52]],[[9,5.79],[1.85,5.6]],[[9,5.8],[9,5.8]],[[1.5,5.54],[1.05,5.66]],[[9,5.84],[9,5.38]],[[9,5.9],[1.7,5.57]]]
// Боец: толщина сзади у головы вместе с волосами, толщина у спины и на какой высоте таз, когда он сидит на полу.
const girth={pasha:[.54,.5,.33],voviko:[.8,.66,.39],dimos:[.56,.46,.34],yanchik:[.62,.36,.3],nastya:[.62,.42,.39],albina:[.6,.42,.35],ira:[.57,.54,.41]},someone=[.6,.5,.4]
// Нокаут у края. Обычное падение (fall в moves.js) кладёт бойца на спину, и у края он прошёл бы сквозь вещь. Здесь он влетает в неё спиной, сползает и остаётся сидеть, уронив голову.
// t — секунда с удара, down — сколько уже сполз: 0 стоит, 1 сидит на полу. hop — подскок, fly — ноги в воздухе, R и L — кулаки от пояса. Чего в кадре нет, то остаётся как было.
const slide=[
  {t:0,down:0,hop:0,lean:.12,nod:.3,yaw:0,look:0,fly:0,R:[.5,.64,.44],L:[.76,.98,-.34]},
  {t:.11,e:'out',hop:.2,lean:.5,nod:.7,fly:1,R:[1.0,.72,.55],L:[.95,.95,-.42]},
  {t:crash,e:'line',hop:.24,lean:.34,nod:.1,R:[.95,.86,.62],L:[.9,1.05,-.5]},
  {t:crash+.05,e:'out',hop:.2,lean:.04,nod:.6,R:[-.1,.94,1.02],L:[-.1,1.1,-.98]},
  {t:crash+.15,hop:.16,nod:.5,fly:.8},
  {t:.78,e:'in',down:1,hop:0,lean:.34,nod:.16,yaw:-.3,look:-.3,fly:0,R:[.06,.36,.9],L:[.06,.46,-.84]},
  {t:.86,e:'out',hop:.07,nod:-.1},
  {t:.96,e:'in',hop:0,nod:-.5,yaw:-.4,look:-.42,R:[.2,-.26,.8],L:[.24,-.26,-.76]},
  {t:1.12,nod:-.36},{t:1.32,nod:-.44}
].reduce((list,key)=>[...list,{...list.at(-1),e:'',...key}],[])
const paces={line:u=>u,in:u=>u*u,out:u=>1-(1-u)**2.2,'':smooth}
function slump(rig,hero,t,calm){
  const j=Math.max(1,slide.findIndex(k=>k.t>t)<0?slide.length-1:slide.findIndex(k=>k.t>t)),a=slide[j-1],b=slide[j],u=paces[b.e](clamp((t-a.t)/(b.t-a.t)))
  const mix=c=>Array.isArray(a[c])?a[c].map((v,k)=>lerp(v,b[c][k],u)):lerp(a[c],b[c],u),{hip}=rig,sit=(girth[hero]??someone)[2]
  // Обычное падение под этой позой идёт своим чередом, поэтому его высоту вычитаем.
  let fell=0;sample(reacts.fall,t,(c,from,to,k)=>{if(c==='y'){const y=v=>v==='lie'?.42-hip:v==='bounce'?.74-hip:v??0;fell=lerp(y(from),y(to),k)}})
  const down=mix('down'),fly=mix('fly'),up=(sit-hip)*down+mix('hop')*(calm?.5:1),waist=hip+up
  const palm=c=>{const [x,y,z]=mix(c);return [x,Math.max(y,.3-waist),z]} // ладонь ложится на пол, а не уходит под него
  // Стопы: в полёте болтаются впереди, на полу пятки едут вперёд, пока колени не выпрямятся.
  const foot=(near,spread,z)=>{const floor=.03,long=Math.sqrt(Math.max(.05,(.94*hip)**2-(waist-floor)**2))*spread;return [lerp(lerp(near?-.1:.25,long,clamp(down*1.6)),near?.62*hip:.46*hip,fly),lerp(floor,waist-(near?.72:.8)*hip,fly)-up,z]}
  return {y:up-fell,act:{k:smooth(t/.09),h:0,roll:0,lean:mix('lean'),nod:mix('nod'),yaw:mix('yaw'),look:mix('look'),R:palm('R'),L:palm('L'),rf:foot(true,.98,.36),lf:foot(false,.66,-.34),yell:true,shut:t<crash?1:.12}}
}

// От чего летят назад или падают (reacts в moves.js) и сколько при этом от таза до крайней точки тела. Кто от удара только качнулся, того у края не трогаем: от сдвига удар читался бы хуже.
const LAID=1.85,flights={fall:LAID,super:LAID,dimosMid:LAID,down3:LAID,up3:1.4,right3:.8,left3:.8,vovikoMid:.8}
// С какой по какую секунду боец дальше всего от места удара и насколько.
const swept=name=>{const {x}=reacts[name].tracks,far=Math.min(...x.map(k=>k.v)),there=x.filter(k=>k.v<far*.85);return {from:there[0].t,till:there.at(-1).t,x:-far}}

/* ---------- сборка ---------- */
const makers=[[speakers,bar],[cages,pallet],[cabinets,copier],[jamb,jamb],[carts,taxi],null,[site,bins]]
// tick — ход самой арены. Если край у неё свой, то tick.bump отвечает на удар, в tick.walls лежат стены, которые подходят к бойцам, а tick.wide раздвигает их для добивания.
// hit(i, k) — спиной об край: i — слева 0 или справа 1, k — сила, меньше единицы, когда боец сам отталкивается.
// step: к добиванию края разъезжаются за кадр, там нужно место для больших сцен. Едут не сразу: сначала камера уходит от края к середине.
// film — идёт ли добивание: 1 — первый план, 2 — после первой склейки, на ней стены и раздвигаются. За фоном супера (behind) края не рисуем: из-под фона торчал бы низ.
// room — докуда вбок может отойти камера повтора нокаута: на кухне и в студии дальше уже стена.
export function edges(stage,scene,tick){
  const calm=Pult.settings.calm,sides=(makers[stage]??[]).map((make,i)=>{const g=group(scene);g.visible=false;return {g,s:i?1:-1,...make(g,i?1:-1)}});let away=1,idle=0
  return {
    room:[3,5].includes(stage)?6.1:9,groups:sides.map(v=>v.g),
    hit(i,k=1){if(sides[i])sides[i].hit(calm?Math.max(k*.45,k>.8?.81:0):k);tick.bump?.(i,k)},
    // Поза бойца, которого свалили у края: сдвиг и act для fighters.js.
    slump:(rig,hero,t)=>slump(rig,hero,t,calm),
    // Сквозь вещь не падают: на сколько сдвинуть бойца по x. t — секунда с удара, pull — доля пути до вещи, если он в неё летит; без неё только не пускаем дальше.
    keep(rig,f,i,t,pull=0){
      const s=i?1:-1,[top,face]=faces[stage][i],[head,back]=girth[f.hero]??someone,{spots}=rig,long=flights[f.react.name];let over=-9
      if(!pull&&!long)return 0
      const put=(v,r)=>{over=Math.max(over,v.x*s+r-face-Math.max(0,v.y-top)*1.4)}
      put(spots.head(),head);put(spots.chest(),back);put(rig.head.parent.getWorldPosition(at),back*.85)
      if(!pull&&long===LAID)for(const c of ['R','L','elbow','elbowL','rf','lf'])put(spots[c](),.17)
      if(pull)return -s*Math.max(over,over*pull)
      // Отодвигаем заранее, ещё в воздухе: иначе тело дёрнулось бы у самой вещи.
      const {from,till,x}=swept(f.react.name)
      return -s*Math.max(0,over,t<till?(s*f.x+x+long-face)*smooth(t/from):0)
    },
    step(dt,t,shown,behind,film){
      if(tick.walls){tick.walls.visible=!behind;tick.wide(film>1)}
      idle=shown?0:idle+dt;if(shown)away=0;else if(film||idle>.9)away=Math.min(1,away+dt*2.8)
      for(const {g,s,step} of sides){g.visible=away<1&&!behind;g.position.x=s*5*away*away;if(away<1)step(dt,t)}
    }
  }
}
