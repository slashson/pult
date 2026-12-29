// Рак из фаталити «Лови рака!»: панцирь с шипами, пасть с клыками, четыре пары ног, хвост с веером, зазубренные клешни.
// Стоит на хвосте мордой к зрителю: ноль — середина пасти, вверх глаза, вниз грудь и хвост. Всё в единицах рака, размер задаёт сцена.
// Каждая жёсткая часть склеена в одну сетку с цветом в вершинах, поэтому весь рак рисуется несколькими десятками вызовов.
import {T,pi,smooth,group,mesh,paint} from './model.js'
import {align} from './sculpt.js'
const {lerp}=T.MathUtils,V=(x,y,z=0)=>new T.Vector3(x,y,z),C=hex=>new T.Color(hex)
const RED=C(0xe23a10),DARK=C(0x5e0a08),HOT=C(0xff7a22),TIP=C(0x1c0607),CREAM=C(0xf0b878),IVORY=C(0xfff1cf),STAIN=C(0x9a5a26)
const blend=(a,b,k)=>a.clone().lerp(b,smooth(k))
// Мелкие бугорки: панцирь ловит свет неровно и не похож на шарик.
const rough=(x,y,z)=>Math.sin(x*31+y*7)*Math.sin(y*29+z*11)*Math.sin(z*27+x*5)
const row=(list,t)=>{const f=Math.min(list.length-1.0001,Math.max(0,t)*(list.length-1)),k=Math.floor(f),u=f-k;return lerp(list[k],list[k+1],u*u*(3-2*u))}

/* ---------- лепка ---------- */
// Сетка вокруг оси: point(a,v) — место, где a круг 0…2π, v 0…1 вдоль; tone(v,a,p) — цвет.
function skin(n,m,point,tone){
  const pos=[],col=[],idx=[]
  for(let j=0;j<=m;j++)for(let i=0;i<n;i++){const p=point(i/n*2*pi,j/m),c=tone(j/m,i/n*2*pi,p);pos.push(p.x,p.y,p.z);col.push(c.r,c.g,c.b)}
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n,c=a+n,d=b+n;idx.push(a,b,c,b,d,c)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();return g
}
// Колбаска по точкам: wide — радиус в плоскости изгиба, thick — поперёк. Из неё сделаны ноги, клешни, усы, рога и зубы.
function loft(points,wide,tone,{thick=1,n=14,m=18,wart=0,flat=V(0,0,1)}={}){
  const path=new T.CatmullRomCurve3(points),at=V(0,0),dir=V(0,0),side=V(0,0),out=V(0,0)
  return skin(n,m,(a,v)=>{path.getPoint(v,at);path.getTangent(v,dir);out.copy(flat).addScaledVector(dir,-flat.dot(dir));if(out.lengthSq()<.01)out.set(1,0,0).addScaledVector(dir,-dir.x);out.normalize();side.crossVectors(out,dir)
    const r=row(wide,v),p=at.clone().addScaledVector(side,-Math.cos(a)*r).addScaledVector(out,-Math.sin(a)*r*thick);return wart?p.addScaledVector(side,-Math.cos(a)*wart*rough(p.x,p.y,p.z)).addScaledVector(out,-Math.sin(a)*wart*rough(p.x,p.y,p.z)):p},tone)
}
const spike=(at,to,r,a=RED,b=TIP,n=8)=>loft([at,at.clone().lerp(to,.5),to],[r,r*.62,.002],v=>blend(a,b,v*1.25-.1),{n,m:5})
const tooth=(at,to,r)=>spike(at,to,r,STAIN,IVORY,7)
function fuse(list){
  const P=[],N=[],K=[],I=[];let base=0
  for(const g of list){const p=g.attributes.position;P.push(...p.array);N.push(...g.attributes.normal.array);K.push(...g.attributes.color.array);for(const k of g.index.array)I.push(k+base);base+=p.count;g.dispose()}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('color',new T.Float32BufferAttribute(K,3));g.setIndex(I);return g
}
const shellTone=(v,a,p)=>blend(blend(RED,DARK,.55+.5*Math.sin(p.x*9+p.z*7)*Math.sin(p.y*8+1)-.1),HOT,.12+.55*rough(p.x*.4,p.y*.4,p.z*.4))

/* ---------- части ---------- */
const W=1.02,H=.86,Z=.84 // полуширина, высота и глубина головы
const rim=(a,k=1)=>V(W*k*Math.cos(a),0,Z*k*Math.sin(a))
function dome(){
  const list=[skin(72,40,(a,v)=>{
    const f=v*pi/2,r=Math.cos(f)**.62,p=V(W*r*Math.cos(a),H*Math.sin(f)**.9,Z*r*Math.sin(a)),front=Math.max(0,Math.sin(a))
    const keel=q=>Math.exp(-(((p.x-q)/.085)**2)),lip=Math.exp(-((v/.09)**2))
    p.y+=.1*keel(0)*v+.075*(keel(.5)+keel(-.5))*v;p.z+=.2*front*keel(0)*Math.exp(-(((v-.38)/.2)**2))-.13*front*(Math.exp(-(((p.x-.4)/.2)**2))+Math.exp(-(((p.x+.4)/.2)**2)))*Math.exp(-(((v-.42)/.16)**2))
    const swell=1+.05*lip+.018*rough(p.x*1.3,p.y*1.3,p.z*1.3);p.x*=swell;p.z*=swell;return p},
    (v,a,p)=>blend(blend(blend(HOT,RED,v*5),DARK,Math.exp(-(((Math.abs(p.x)-.25)/.07)**2))*.85+.6*(v-.55)+.35*rough(p.x*.5,p.y*.5,p.z*.5)),TIP,(v-.8)*1.1))]
  // Рог между глаз, гребни назад, шипы по щекам.
  list.push(loft([V(0,.5,.72),V(0,.66,1.02),V(0,.92,1.3)],[.17,.1,.003],v=>blend(RED,TIP,v*1.2),{n:12,m:9}))
  for(const q of [-1,1]){
    for(let j=0;j<4;j++)list.push(spike(V(q*(.5+.02*j),.62+.1*Math.min(j,2),.42-.26*j),V(q*(.62+.05*j),.98+.1*Math.min(j,2),.34-.36*j),.085-.008*j))
    for(let j=0;j<5;j++){const a=.12+.24*j,p=rim(a,.98);p.y=.12+.05*(j%2);p.x*=q;const o=rim(a,1.34-.05*j);o.y=.2+.1*(j%2);o.x*=q;list.push(spike(p,o,.085))}
    for(let j=0;j<3;j++)list.push(spike(V(q*.8,.42+.05*j,.1-.24*j),V(q*1.12,.72+.05*j,.06-.3*j),.075))
  }
  // Верхние зубы: клыки по краям длиннее.
  for(let j=0;j<17;j++){const a=lerp(.1*pi,.9*pi,j/16),p=rim(a,.93),big=j===4||j===12?1.75:j%2?1:.7;p.y=.05;const o=rim(a,.98);o.y=-.24*big;list.push(tooth(p,o,.05+.014*big))}
  return fuse(list)
}
function chin(){
  // Ноль — петля челюсти сзади.
  const back=.42,list=[skin(56,22,(a,v)=>{const f=v*pi/2,r=Math.cos(f)**.6,rib=.022*Math.abs(Math.sin(v*13));return V(.93*W*r*Math.cos(a)*(1+rib),-.42*Math.sin(f),.95*Z*r*Math.sin(a)*(1+rib)+back)},(v,a,p)=>blend(blend(HOT,CREAM,v*3),DARK,.75*Math.exp(-((Math.sin(v*13)/.25)**2))))]
  list[0].index.array.reverse();list[0].computeVertexNormals() // купол вывернут вниз: лицом наружу
  for(let j=0;j<14;j++){const a=lerp(.14*pi,.86*pi,j/13),p=rim(a,.87),o=rim(a,.92),big=j===2||j===11?1.7:j%2?1.05:.75;p.y=-.05;o.y=.22*big;p.z+=back;o.z+=back;list.push(tooth(p,o,.048+.012*big))}
  for(const q of [-1,0,1])list.push(spike(V(q*.36,-.2,Z*.78+back),V(q*.44,-.42,Z*1.08+back),.075))
  return fuse(list)
}
function chest(){
  const list=[skin(40,40,(a,v)=>{const w=row([.62,.74,.7,.6,.46],v),plate=1+.055*Math.abs(Math.sin(v*5*pi))**.6;return V(w*plate*Math.cos(a),-.12-1.42*v,(w*.72*plate)*Math.sin(a)-.16)},
    (v,a,p)=>blend(blend(RED,CREAM,(Math.sin(a)-.35)*2.2),DARK,.9*Math.exp(-((Math.sin(v*5*pi)/.2)**2))))]
  for(const q of [-1,1])for(let j=0;j<5;j++){const y=-.32-.27*j;list.push(spike(V(q*.62,y,.0),V(q*.98,y+.1,.12),.07))}
  return fuse(list)
}
const TAIL=5
function ring(j){
  const w=.5-.055*j,list=[skin(32,10,(a,v)=>{const r=w*row([.86,1,1.06,1.12,.9],v);return V(r*Math.cos(a),-.36*v,r*.74*Math.sin(a))},(v,a)=>blend(blend(RED,CREAM,(Math.sin(a)-.4)*2),v>.75?HOT:DARK,v>.75?.6:.75*(1-v*3)))]
  for(const q of [-1,1])list.push(spike(V(q*w,-.2,0),V(q*(w+.27),-.38,.02),.07))
  if(j===TAIL-1)for(let k=-2;k<=2;k++){const a=k*.44,l=.78-.07*Math.abs(k),x=Math.sin(a),y=-Math.cos(a);list.push(loft([V(x*.1,-.26+y*.05),V(x*l*.5,-.3+y*l*.5,.03),V(x*l,-.3+y*l,.1)],[.07,.2,.21,.03],v=>blend(blend(RED,DARK,1-v*3),HOT,(v-.55)*2),{thick:.3,m:12}))}
  return fuse(list)
}
// Звено ноги или руки длиной 1 вдоль Y: align тянет его между суставами.
const bone=(r,tone,thorns=0,seed=0)=>{const list=[loft([V(0,-.5),V(.02,0),V(0,.5)],r,tone,{n:14,m:14,wart:.02})];for(let k=0;k<thorns;k++){const y=-.32+.62*k/Math.max(1,thorns-1),a=seed+k*2.1,w=row(r,y+.5);list.push(spike(V(Math.cos(a)*w*.8,y,Math.sin(a)*w*.8),V(Math.cos(a)*(w+.17),y+.07,Math.sin(a)*(w+.17)),.055))}return fuse(list)}
const limb=(v,a,p)=>blend(blend(DARK,RED,Math.sin(v*pi)*1.6),HOT,.3+.5*rough(p.x,p.y,p.z))
const warty=(v,a,p)=>blend(shellTone(v,a,p),TIP,(v-.72)*3.2)
function palmClaw(){
  const list=[loft([V(0,0),V(.25,.01),V(.55,-.03),V(.82,-.3),V(1.14,-.38),V(1.42,-.18),V(1.54,.0)],[.12,.3,.4,.33,.19,.17,.13,.075,.004],warty,{thick:.74,n:26,m:40,wart:.035})]
  for(const [x,y,l] of [[.92,-.17,.17],[1.04,-.2,.12],[1.15,-.2,.2],[1.27,-.16,.13],[1.37,-.1,.15]])list.push(tooth(V(x,y-.05),V(x+.02,y+l),.05))
  for(const [x,y,u,v] of [[.3,.26,.24,.5],[.5,.3,.46,.56],[.2,-.24,.12,-.46],[.42,-.32,.36,-.56],[.68,-.42,.66,-.66],[.95,-.5,.98,-.7]])list.push(spike(V(x,y),V(u,v),.075))
  for(const z of [-1,1])for(const [x,y] of [[.35,.1],[.52,-.08],[.3,-.12]])list.push(spike(V(x,y,z*.22),V(x-.02,y,z*.42),.07))
  return fuse(list)
}
function thumb(){
  const list=[loft([V(-.06,-.04),V(.16,.12),V(.48,.2),V(.78,.06),V(.93,-.17)],[.13,.19,.18,.13,.075,.004],(v,a,p)=>warty(v*.98,a,p),{thick:.78,n:20,m:28,wart:.03})]
  for(const [x,y,l] of [[.3,.02,.14],[.42,.05,.19],[.55,.03,.13],[.66,-.01,.16],[.76,-.06,.12]])list.push(tooth(V(x,y+.05),V(x+.03,y-l),.047))
  for(const [x,y] of [[.14,.28],[.36,.36],[.58,.33]])list.push(spike(V(x,y-.05),V(x-.05,y+.19),.065))
  return fuse(list)
}
let kit
const parts=()=>kit??={dome:dome(),chin:chin(),chest:chest(),rings:Array.from({length:TAIL},(_,j)=>ring(j)),femur:bone([.09,.15,.13,.1],limb,2,.5),shin:bone([.12,.1,.06,.005],(v,a,p)=>blend(limb(v*.6,a,p),TIP,(v-.45)*2)),upper:bone([.16,.24,.22,.17],limb,4,.2),fore:bone([.17,.27,.27,.14],limb,5,1.3),knot:skin(16,10,(a,v)=>{const r=Math.sin(v*pi);return V(r*Math.cos(a),-Math.cos(v*pi),r*Math.sin(a))},()=>RED),
  palm:palmClaw(),thumb:thumb(),
  horn:loft([V(0,0,0),V(.16,-.1,.3),V(.06,-.16,.62),V(-.3,-.14,.78)],[.13,.12,.08,.004],v=>blend(RED,TIP,v*1.4-.25),{flat:V(0,1,0),n:12,m:16}),
  whisker:loft([V(0,0,0),V(.35,.75,.12),V(1.05,1.25,-.1),V(1.95,1.2,-.35),V(2.7,.75,-.45)],[.055,.045,.032,.02,.004],v=>blend(RED,DARK,Math.sin(v*150)*.5+.5),{n:8,m:70}),
  palp:loft([V(0,0,0),V(.05,-.2,.16),V(-.05,-.46,.18),V(-.12,-.62,.05)],[.06,.075,.05,.004],v=>blend(HOT,DARK,v),{n:8,m:10}),
  lid:new T.SphereGeometry(1,24,10,0,2*pi,0,pi*.5)}

/* ---------- целый рак ---------- */
export function crayfish(root){
  const all=group(root),k=parts(),shell=new T.MeshStandardMaterial({vertexColors:true,roughness:.3,metalness:.04,side:T.DoubleSide}),put=(g,geo,x=0,y=0,z=0,m=shell)=>mesh(g,geo,m,x,y,z)
  const eyeball=new T.MeshStandardMaterial({color:0xffc814,roughness:.08,emissive:0xff8a00,emissiveIntensity:.55}),ink=paint(0x0a0406,.15,.05),lidCol=paint(0x8c1408,.35,.04),maw=new T.MeshStandardMaterial({color:0x4a0010,roughness:.25,emissive:0x2a0006,emissiveIntensity:.6}),throat=new T.MeshBasicMaterial({color:0x0a0002}),tongue=paint(0xd0263c,.18,.02),drool=new T.MeshStandardMaterial({color:0xe8f0d8,roughness:.05,transparent:true,opacity:.55,depthWrite:false})
  put(all,k.chest)
  const head=group(all,0,0,0);put(head,k.dome)
  const gum=mesh(head,new T.SphereGeometry(1,32,20),maw,0,-.04,-.04);gum.scale.set(W*.88,.4,Z*.84);const hole=mesh(head,new T.SphereGeometry(1,24,16),throat,0,-.14,.32);hole.scale.set(.5,.3,.44)
  const jaw=group(head,0,-.05,-.42);put(jaw,k.chin);const lap=mesh(jaw,new T.SphereGeometry(1,24,14),tongue,0,.0,.72);lap.scale.set(.42,.13,.46)
  const slime=[-.52,-.1,.3,.62].map((x,j)=>{const o=mesh(head,new T.CylinderGeometry(.012,.02,1,8),drool,x,0,Math.sqrt(1-x*x)*Z*.9);return {o,j,x}})
  const horns=[-1,1].map(s=>{const g=group(head,s*.86,-.12,.42);g.scale.x=s;const o=put(g,k.horn);return {g,o}})
  const palps=[-1,1].flatMap(s=>[0,1].map(j=>{const g=group(jaw,s*(.2+.24*j),-.32,.98-.12*j);g.scale.x=s;put(g,k.palp);return {g,s,j}}))
  const eyes=[-1,1].map(s=>{const g=group(head,s*.44,.6,.56),stalk=put(g,k.knot,0,0,0);stalk.scale.set(.15,.2,.15);const ball=group(g,0,.17,.08);mesh(ball,new T.SphereGeometry(.25,28,20),eyeball,0,0,0);const slit=mesh(ball,new T.SphereGeometry(1,16,12),ink,0,0,.2);slit.scale.set(.045,.17,.062);const lid=mesh(ball,k.lid,lidCol,0,0,0);lid.scale.setScalar(.28);return {g,ball,slit,lid,s}})
  const whiskers=[-1,1].map(s=>{const g=group(head,s*.24,.42,.72);g.scale.x=s;put(g,k.whisker);const small=group(head,s*.13,.36,.86);small.scale.set(s*.36,.5,.5);put(small,k.whisker);return {g,small,s}})
  const tail=[];for(let j=0,at=group(all,0,-1.42,-.16);j<TAIL;j++){put(at,k.rings[j]);tail.push(at);at=group(at,0,-.33,0)}
  const cork=mesh(all,new T.SphereGeometry(1,24,16),paint(0xb9743a,.45,.02),0,-1.46,-.16);cork.scale.set(.46,.3,.34)
  const joint=r=>{const o=put(all,k.knot);o.scale.setScalar(r);o.userData.r=r;return o}
  const legs=[-1,1].flatMap(s=>[0,1,2,3].map(j=>({s,j,hip:V(s*.6,-.42-.25*j,-.12),knee:V(0,0),foot:V(0,0),a:put(all,k.femur),b:put(all,k.shin),dot:joint(.115)})))
  const arms=[-1,1].map(s=>{const claw=group(all);claw.rotation.order='ZYX';const size=group(claw);put(size,k.palm);const finger=group(size,.62,.2,0);put(finger,k.thumb);const cuff=put(claw,k.knot);cuff.scale.setScalar(.18);return {s,root:V(s*.66,-.22,.22),elbow:V(0,0),at:V(0,0),a:put(all,k.upper),b:put(all,k.fore),dot:joint(.21),claw,size,finger}})
  const tmp=V(0,0),mid=V(0,0)
  // jaw 0…1 — пасть, look — куда зрачки, nod — наклон головы, curl — изгиб хвоста на звено.
  // hand(arm) кладёт запястье в arm.at и возвращает {dir,yaw,roll,open}; foot(leg) кладёт стопу в leg.foot.
  return {root:all,head,jaw,arms,legs,shell,pose({t,jaw:gape=0,look=0,nod=0,tilt=0,curl=.1,sway=0,fury=0,hand,foot,limbs=1,claws=1,rear=1}){
    head.rotation.set(nod,0,tilt);jaw.rotation.x=.08+.72*gape;gum.position.y=-.04-.36*gape;gum.scale.y=.4+.3*gape;hole.position.y=-.14-.2*gape;hole.scale.y=.2+.24*gape;hole.position.z=.36;lap.rotation.x=-.3*gape+.08*Math.sin(t*13)*gape
    for(const {o,j,x} of slime){const l=.12+.62*gape*(.7+.3*Math.sin(j*4+t*3));o.visible=gape>.12;o.scale.set(1,l,1);o.position.y=-.1-l/2;o.position.x=x+.02*Math.sin(t*5+j)}
    horns.forEach(({g},j)=>g.rotation.set(.25*gape,(j?1:-1)*(.25*gape+.1*Math.sin(t*17+j)*(.3+fury)),0))
    for(const {g,j,s} of palps)g.rotation.x=.25*Math.sin(t*19+j*1.7+s)
    for(const e of eyes){e.g.rotation.z=-e.s*(.14+.05*Math.sin(t*4+e.s));e.slit.position.x=.09*look;e.lid.rotation.set(.32,0,-e.s*(.42+.16*fury));e.slit.scale.x=lerp(.06,.034,fury)}
    for(const {g,small,s} of whiskers){g.rotation.set(.1*Math.sin(t*5+s),0,s*(.1*Math.sin(t*6.3+s)-.3));small.rotation.z=s*(.5+.2*Math.sin(t*9+s))}
    tail.forEach((g,j)=>{g.rotation.x=curl*(j?1:.6);g.rotation.z=sway*Math.sin(t*7-j*.6)*.16})
    for(const l of legs){foot(l);tmp.copy(l.foot).sub(l.hip);l.foot.copy(l.hip).addScaledVector(tmp,limbs);mid.lerpVectors(l.hip,l.foot,.42);l.knee.set(mid.x+l.s*.38*limbs,mid.y+.55*limbs,mid.z+.06);align(l.a,l.hip,l.knee);align(l.b,l.knee,l.foot);l.dot.position.copy(l.knee);const w=Math.max(.001,Math.min(1,limbs));l.a.scale.x=l.a.scale.z=l.b.scale.x=l.b.scale.z=w;l.dot.scale.setScalar(.115*w)}
    for(const a of arms){const {dir=0,yaw=0,roll=0,open=.4,out=.55,lift=-.25}=hand(a);tmp.copy(a.at).sub(a.root);a.at.copy(a.root).addScaledVector(tmp,claws);mid.lerpVectors(a.root,a.at,.52);a.elbow.set(mid.x+a.s*out*claws,mid.y+lift*claws,mid.z+.12);align(a.a,a.root,a.elbow);align(a.b,a.elbow,a.at);a.dot.position.copy(a.elbow);const w=Math.max(.001,Math.min(1,claws));a.a.scale.x=a.a.scale.z=a.b.scale.x=a.b.scale.z=w;a.dot.scale.setScalar(.21*w);a.claw.position.copy(a.at);a.claw.rotation.set(roll,yaw,dir);a.claw.scale.setScalar(Math.max(.001,claws));a.finger.rotation.z=open}
  }}
}
