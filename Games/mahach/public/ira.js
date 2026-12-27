// Ира, мама Димы: светлое каре с косым пробором, серое пальто нараспашку, голубой свитер, чёрная сумка на плече.
// Бокал и два пальца «виктория» показывает на выборе, перед боем и в победе. В бою пальцами тычет, а сумкой бьёт с размаху.
import {T,pi,group,mesh,ball,box,tube,hoop,paint,lit,texture,clamp,smooth} from './model.js'
import {curve,surface,shape,dice,eye,arch,moods,mouth,ear,yell} from './sculpt.js'
import * as Clay from './clay.js'
import {limb} from './body.js'

export const skin=0xf6bfa0
// Статная: прямая спина, плечи мягкие под пальто, ноги почти прямые, на ногтях молочный лак.
export const figure={shoulder:[.372,.648],hips:.18,head:[1.485,.94],neck:.11,arm:.55,hand:.76,finger:1.08,slim:.86,shoe:.92,crouch:.25,skin,nail:0xfdeef0}
const lerp=T.MathUtils.lerp
const black=paint(0x1b1a21,.5,.06),cloth=paint(0x201f28,.86,.02),leather=paint(0x15141a,.28,.18),steel=paint(0xdfe4ee,.2,.8),gold=paint(0xe9c98a,.22,.75),stitch=paint(0x55535f,.7,.05),rose=paint(0xf3c3cb,.8,.01)

// Шерсть: светлые и тёмные ворсинки. Одна ткань на пальто, рукава и воротник.
let wool,knit
function coatCloth(){
  if(wool)return wool
  const rand=dice(31),map=texture((c,w,h)=>{
    c.fillStyle='#a5a7ae';c.fillRect(0,0,w,h);c.lineCap='round'
    for(let j=0;j<5200;j++){
      const x=rand()*w,y=rand()*h,a=rand()*7,l=3+rand()*7,g=rand()>.5?[226,228,234]:[112,114,124]
      c.strokeStyle=`rgba(${g},.24)`;c.lineWidth=1.3
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+Math.cos(a)*l,y+Math.sin(a)*l,x+Math.cos(a+1)*l*1.6,y+Math.sin(a+1)*l*1.6);c.stroke()
    }
  },512,512)
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(2,1)
  return wool=new T.MeshStandardMaterial({color:0xc4c6cd,map,bumpMap:map,bumpScale:.8,roughness:.94,metalness:0,side:T.DoubleSide})
}
// Свитер крупной вязки: вертикальные рубчики с косичкой.
const sweater=()=>knit??=new T.MeshStandardMaterial({roughness:.88,side:T.DoubleSide,map:texture((c,w,h)=>{
  c.fillStyle='#86b6f0';c.fillRect(0,0,w,h)
  for(let x=0;x<w;x+=16){
    c.fillStyle='#5f8fd0';c.fillRect(x,0,4,h);c.fillStyle='#a8cffa';c.fillRect(x+8,0,4,h)
    c.strokeStyle='#6d9ddc';c.lineWidth=2;for(let y=0;y<h;y+=9){c.beginPath();c.moveTo(x+5,y);c.lineTo(x+10,y+5);c.lineTo(x+15,y);c.stroke()}
  }
},512,256)})

// Гладкий шнур по точкам: ремень, кант, край подола.
const cord=(root,col,points,r,n=40)=>mesh(root,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),n,r,6,false),col,0,0,0)
// Голова вылеплена целиком: скулы, щёки, подбородок, глазницы и нос переходят друг в друга без швов.
const both=make=>[-1,1].flatMap(make),flesh=new T.MeshStandardMaterial({vertexColors:true,roughness:.56,metalness:0})
const skull=Clay.field([
  Clay.ball(0,.13,-.02,.42,.435,.43),
  Clay.ball(0,-.2,.07,.325,.31,.32,{k:.26}),
  Clay.ball(0,-.42,.19,.145,.105,.125,{k:.2}),
  ...both(s=>[Clay.ball(s*.215,-.12,.24,.15,.13,.145,{k:.16,tilt:s*.35})]),
  // Лоб и надбровья, под ними мягкие глазницы.
  Clay.ball(0,.3,.17,.27,.17,.22,{k:.16}),
  ...both(s=>[Clay.ball(s*.185,.01,.475,.125,.082,.085,{k:.1,cut:true,turn:s*.35})]),
  // Нос: узкая спинка, круглый кончик чуть вверх, крылья.
  Clay.limb([0,.06,.385],[0,-.09,.47],.022,.03,{k:.07}),Clay.ball(0,-.122,.496,.047,.04,.045,{k:.04}),
  ...both(s=>[Clay.ball(s*.043,-.142,.446,.028,.025,.032,{k:.022})]),
  // Губы лежат на лёгкой выпуклости.
  Clay.ball(0,-.285,.34,.14,.085,.075,{k:.12})
])
let bust
const face=Clay.front(skull)
function portrait(head){
  bust??=Clay.dye(Clay.carve(skull,[-.52,-.62,-.52],[.52,.62,.62],.023),skin,(x,y,z,c)=>{
    const spot=(X,Y,Z,r)=>Math.exp(-(((x-X)**2+(y-Y)**2+(z-Z)**2)/r/r)),s=Math.sign(x)||1
    c.lerp(ROSE,.36*spot(s*.27,-.12,.33,.12)+.2*spot(0,-.13,.53,.06));c.lerp(DUSK,.42*spot(s*.19,.085,.38,.085))
    c.lerp(DEEP,.3*smooth((-.42-y)/.16)*smooth((.2-z)/.2))
  })
  const model=mesh(head,bust,flesh,0,0,0);model.castShadow=true
  head.userData.eyes=[];head.userData.face=face;head.userData.lips=[-.36,.465] // face — по ней ложатся синяки, lips — куда подносит айкос
  for(const s of [-1,1]){
    const e=eye(head,face,s,{x:.182,y:.004,turn:.34,w:.122,h:.1,open:.62,low:.6,tilt:.14,skin,melt:true,lid:0xd98f7c,iris:0x7e9a92,size:.07,lash:.014,wing:.03});e.position.z-=.012
    head.userData.eyes.push(e)
    // Русые брови с изломом ближе к виску.
    arch(head,face,s,{col:0x85664e,from:[.085,.165],peak:[.235,.212],to:[.34,.15],thick:.02})
  }
  for(const s of [-1,1]){const n=ball(head,paint(0x9a5a48,.8,0),...face(s*.026,-.158,-.004),.012,.007,.012);n.rotation.z=s*.5}
  const smile=moods(head,mouth(head,face,{y:-.278,w:.135,curve:.042,tilt:.012,upper:.032,lower:.046,bow:.012,lips:0xcf6f74,line:0x7d353d,puff:.026}),
    mouth(head,face,{y:-.262,w:.148,curve:.066,gap:.06,teeth:.046,upper:.028,lower:.04,bow:.011,lips:0xcf6f74,puff:.025}))
  yell(head,face,{y:-.285,w:.112,h:.105,lips:0xcf6f74})
  // Дальняя сторона убрана за ухо, в мочке гвоздик.
  ear(head,skin,1,.435,-.02,-.03,.9);ball(head,steel,.462,-.135,.0,.017)
  hair(head)
  return smile
}
const ROSE=new T.Color(0xe8766c),DUSK=new T.Color(0xc98a7c),DEEP=new T.Color(0xc98464)

// Каре одной гладкой волной: косой пробор, объём у корней, сзади короче, спереди длиннее, концы внутрь.
// Опорные пряди идут от дальнего виска вокруг затылка к ближней чёлке, между ними волосы перетекают плавно.
// Последнее число — на сколько отстоят от головы первые четыре точки: у пробора ноль, дальше объём.
const LOCKS=[
  [[.2,.5,.3],[.3,.5,.23],[.4,.38,.13],[.43,.2,.03],[.42,.03,-.1],[.445,-.18,-.16],[.42,-.4,-.13],[.0,.045,.04,.03]],
  [[.19,.55,.14],[.32,.57,.09],[.46,.42,.0],[.5,.2,-.1],[.5,-.04,-.18],[.5,-.28,-.21],[.41,-.475,-.18],[.0,.075,.08,.07]],
  [[.16,.6,-.03],[.28,.6,-.11],[.43,.44,-.24],[.49,.2,-.34],[.49,-.06,-.39],[.44,-.28,-.37],[.33,-.45,-.27],[.0,.09,.1,.1]],
  [[.12,.6,-.13],[.14,.6,-.27],[.14,.45,-.46],[.14,.2,-.55],[.13,-.06,-.57],[.12,-.27,-.5],[.09,-.43,-.36],[.0,.09,.11,.11]],
  [[.08,.605,-.08],[-.08,.61,-.19],[-.3,.47,-.36],[-.41,.2,-.45],[-.41,-.06,-.47],[-.38,-.29,-.42],[-.29,-.48,-.31],[.0,.1,.11,.11]],
  [[.09,.6,.04],[-.12,.63,-.02],[-.38,.48,-.08],[-.51,.22,-.12],[-.53,-.06,-.13],[-.505,-.33,-.12],[-.41,-.54,-.08],[.0,.11,.105,.09]],
  [[.13,.59,.17],[-.07,.62,.2],[-.34,.46,.2],[-.49,.22,.17],[-.52,-.07,.14],[-.495,-.37,.14],[-.39,-.6,.15],[.0,.1,.095,.075]],
  [[.18,.5,.32],[.03,.53,.4],[-.2,.43,.42],[-.39,.2,.35],[-.462,-.08,.29],[-.462,-.38,.27],[-.37,-.64,.3],[.0,.06,.06,.05]]
]
const settle=([...points])=>{const far=points.pop();return points.map((p,n)=>{
  if(n>3)return p
  const [x,y,z]=p,d=Math.hypot(x,y-.1,z+.02);let r=.8;for(let k=0;k<30;k++)r-=(skull(x/d*r,.1+(y-.1)/d*r,(z+.02)/d*r-.02)-far[n]-.012)*.8
  return [x/d*r,.1+(y-.1)/d*r,(z+.02)/d*r-.02]
})}
const TRESSES=[[.985,.95,.02,1.03,.05,.012],[.9,.94,.05,1.02,.045,.014],[.86,.8,.1,1.0,.05,.014],[.7,.75,.12,1.02,.055,.014],[.63,.57,.08,.98,.055,.014],[.46,.5,.1,1.01,.055,.014],[.36,.31,.08,1.0,.05,.014],[.2,.24,.1,1.02,.045,.014],[.08,.05,.08,1.03,.04,.012]]
let silk,strands
function hair(head){
  if(!silk){silk=new T.MeshStandardMaterial({vertexColors:true,roughness:.44,metalness:.02,side:T.DoubleSide});silk.userData.rim=.4} // светлые волосы не краснеют от контрового света
  strands??=bob()
  const hair=mesh(head,strands,silk,0,0,0);hair.userData.soft=true;hair.castShadow=true
}
// Сглаженная ломаная по равным долям.
const flow=(p,u)=>{
  const x=clamp(u)*(p.length-1),k=Math.min(p.length-2,Math.floor(x)),t=x-k,a=p[Math.max(0,k-1)],b=p[k],c=p[k+1],d=p[Math.min(p.length-1,k+2)]
  return [0,1,2].map(i=>.5*(2*b[i]+(c[i]-a[i])*t+(2*a[i]-5*b[i]+4*c[i]-d[i])*t*t+(3*b[i]-a[i]-3*c[i]+d[i])*t*t*t))
}
function bob(){
  const PER=10,N=24,rand=dice(23),keys=LOCKS.map(settle),wide=[]
  // Крупные пряди разной ширины: у каждой свой валик, оттенок и длина. У лица пряди тоньше.
  let sum=0;while(sum<1){const w=.022+.034*rand()*(1-.4*smooth((sum-.75)/.2));wide.push(w);sum+=w}
  const each=wide.map(()=>({tone:rand(),long:rand(),lift:rand()})),M=wide.length*PER,where=[0];let at0=0
  for(const w of wide){for(let k=1;k<=PER;k++)where.push(at0+w/sum*(.5-.5*Math.cos(pi*k/PER)));at0+=w/sum}
  const shades=[[0,0x5c4735],[.12,0x876a4c],[.34,0xbf9f72],[.68,0xd8bd92],[1,0xe6d1a8]].map(([u,c])=>[u,new T.Color(c)]),pale=new T.Color(0xf4e4c4),c=new T.Color(),pos=[],col=[],index=[]
  const dyeing=v=>{let k=0;while(k<shades.length-2&&v>shades[k+1][0])k++;return c.copy(shades[k][1]).lerp(shades[k+1][1],smooth((v-shades[k][0])/(shades[k+1][0]-shades[k][0])))}
  const columns=where.map(s=>keys[0].map((_,i)=>flow(keys.map(l=>l[i]),s))),line=where.map(()=>rand())
  const A=new T.Vector3(),B=new T.Vector3(),Nn=new T.Vector3(),P=new T.Vector3(),at=(j,v)=>flow(columns[Math.max(0,Math.min(M,j))],v)
  for(let j=0;j<=M;j++){
    const s=where[j],rim=smooth(Math.min(s/.03,(1-s)/.05,1)),q=Math.min(each.length-1,Math.floor(j/PER)),{tone,long,lift}=each[q]
    const u0=(j%PER)/PER,seam=j%PER===0,round=seam?0:Math.sin(pi*(.5-.5*Math.cos(pi*u0)))**.55
    for(let i=0;i<=N*2+1;i++){
      const inner=i>N,v=(inner?2*N+1-i:i)/N,grow=smooth(v*3.4)
      const p=at(j,v),l=at(j-2,v),r=at(j+2,v),u=at(j,v+.02),d=at(j,v-.02)
      A.set(r[0]-l[0],r[1]-l[1],r[2]-l[2]);B.set(u[0]-d[0],u[1]-d[1],u[2]-d[2]);Nn.crossVectors(B,A).normalize()
      P.set(...p);if(Nn.dot(V.copy(P).sub(MIDDLE))<0)Nn.negate()
      const thick=(.012+.045*rim)*(1-.75*smooth((v-.7)/.3))
      // Борозды то глубже, то мельче, а сами пряди чуть вьются.
      const deep=.5+.5*Math.sin(v*(3+4*lift)+tone*9),bend=.013*Math.sin(v*5.2+s*11)*smooth((v-.25)*2)*rim
      P.addScaledVector(Nn,inner?-thick:.024*(round-.5)*(.35+.65*deep+.5*smooth((v-.6)*2.4))*grow*(.4+.6*rim)).addScaledVector(A.normalize(),bend)
      P.y-=((.05*long-.02)*smooth((s-.02)/.12)+.018*(round-.5)*rim)*smooth((v-.6)/.4)**1.5 // у виска концы ровные: там пряди тоньше, и разная длина выглядит зазубринами
      pos.push(P.x,P.y,P.z)
      // Тёмные корни, у лица светлее, между прядями тень, вдоль волос тонкие полоски.
      const near=smooth((s-.8)/.15);dyeing(clamp(v+.07*(tone-.5)))
      c.lerp(pale,(.45*near+.3*Math.max(0,tone-.55)*2)*smooth((v-.12)*2.6))
      c.multiplyScalar((1-(1-round)*(.16+.2*deep))*(.93+.14*line[j])*(.95+.1*tone)*(inner?.62:1));col.push(c.r,c.g,c.b)
      if(j<M&&i<N*2+1){const o=j*(N*2+2)+i,n=o+N*2+2;index.push(o,n,o+1,o+1,n,n+1)}
    }
  }
  // Отдельные пряди поверх: идут чуть наискосок и ломают ровный ряд. [от, до, начало, конец, ширина, над волосами]
  const sheet=(s,v)=>flow(keys.map(l=>flow(l,v)),s),RINGS=26,SIDES=8,C2=new T.Vector3()
  for(const [s0,s1,v0,v1,wide1,over] of TRESSES){
    const from=pos.length/3,tone=rand()
    for(let i=0;i<=RINGS;i++){
      const u=i/RINGS,v=lerp(v0,v1,u),s=lerp(s0,s1,smooth(u))+.008*Math.sin(u*6+tone*6),p=sheet(s,Math.min(1,v)),l=sheet(s-.01,Math.min(1,v)),r=sheet(s+.01,Math.min(1,v)),h=sheet(s,Math.min(1,v+.02)),d=sheet(s,Math.min(1,v)-.02)
      A.set(r[0]-l[0],r[1]-l[1],r[2]-l[2]).normalize();B.set(h[0]-d[0],h[1]-d[1],h[2]-d[2]).normalize();Nn.crossVectors(B,A).normalize();P.set(...p);if(Nn.dot(V.copy(P).sub(MIDDLE))<0)Nn.negate()
      if(v>1)P.addScaledVector(B,(v-1)*1.1)
      const size=wide1*Math.sin(pi*clamp(.06+.94*u)**.75)**.6*(1-.9*smooth((u-.72)/.28))+.002
      for(let k=0;k<=SIDES;k++){
        const a=2*pi*k/SIDES;C2.copy(P).addScaledVector(A,Math.cos(a)*size).addScaledVector(Nn,over*smooth(u*4)+Math.sin(a)*size*.42);pos.push(C2.x,C2.y,C2.z)
        dyeing(clamp(v+.05)).lerp(pale,(.25+.45*tone)*smooth((v-.12)*2.6)).multiplyScalar(.74+.26*Math.max(0,Math.sin(a))+.05*Math.cos(k*2.4));col.push(c.r,c.g,c.b)
        if(i<RINGS&&k<SIDES){const o=from+i*(SIDES+1)+k,n=o+SIDES+1;index.push(o,n,o+1,o+1,n,n+1)}
      }
    }
  }
  // Подложка: корни на темени и линия роста на лбу.
  const first=pos.length/3,W=72,H=14
  for(let j=0;j<=H;j++)for(let i=0;i<=W;i++){
    const a=(i/W-.5)*2*pi,f=Math.max(0,Math.cos(a)),end=1.95-1.17*f**.8,t=j/H*end
    const x=Math.sin(t)*Math.sin(a),y=Math.cos(t),z=Math.sin(t)*Math.cos(a);let far=.7;for(let n=0;n<24;n++)far-=skull(x*far,.1+y*far,z*far-.02)*.8
    far+=.0075;pos.push(x*far,.1+y*far,z*far-.02);c.copy(shades[0][1]).lerp(shades[2][1],.12+.42*smooth((t-.42)/.3)+.12*smooth((t-.3)/.3)*Math.sin(i*2.1));col.push(c.r,c.g,c.b)
    if(j<H&&i<W){const o=first+j*(W+1)+i,n=o+W+1;index.push(o,n,o+1,o+1,n,n+1)}
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.setIndex(index);geo.computeVertexNormals()
  return geo
}
const MIDDLE=new T.Vector3(0,.05,-.04)

// Сечения пальто снизу вверх и угол полы: 0 — запахнуто, больше — распахнуто.
const cut=[[-.52,.575,.485],[-.3,.52,.44],[-.12,.462,.4],[.05,.415,.365],[.2,.375,.332],[.32,.366,.327],[.45,.4,.352],[.57,.43,.358],[.66,.43,.332],[.73,.395,.29],[.79,.31,.245],[.85,.225,.21],[.93,.195,.195]]
const rough=y=>{let k=1;while(k<cut.length-1&&y>cut[k][0])k++;const a=cut[k-1],b=cut[k],u=clamp((y-a[0])/(b[0]-a[0]));return [lerp(a[1],b[1],u),lerp(a[2],b[2],u)]}
// Соседние сечения перетекают плавно, без изломов.
const size=y=>{const a=rough(y-.045),b=rough(y),c=rough(y+.045);return [.3*a[0]+.4*b[0]+.3*c[0],.3*a[1]+.4*b[1]+.3*c[1]]}
const open=y=>y>.1?.03+.62*clamp((y-.1)/.68)**.9:.03+.5*clamp((.02-y)/.52)**1.4
const wrap=(a,y,out=0)=>{const [w,d]=size(y);return [(w+out)*Math.sin(a),y,(d+out)*Math.cos(a)]}

// Подол лёгкими складками, книзу глубже.
const fold=(a,y)=>(.042*Math.sin(a*7+1)+.018*Math.sin(a*12+.4))*smooth(1.2-Math.cos(a))*(1-smooth((y+.52)/.5))

export function outfit(waist,head,side,color){
  const smile=portrait(head),coat=coatCloth(),hem=[] // hem — всё, что висит ниже пояса и движется вместе
  shape(waist,sweater(),[[-.16,0,0],[-.15,.37,.31],[.05,.36,.315],[.2,.332,.292],[.32,.325,.288],[.45,.352,.312],[.57,.38,.316],[.65,.355,.278],[.71,.29,.226],[.77,.212,.186],[.83,.168,.168],[.9,.158,.16],[1.02,.155,.155],[1.03,0,0]])
  // Высокий ворот свитера с отворотом закрывает шею мягким валиком.
  surface(waist,sweater(),40,10,(u,v)=>{const a=2*pi*u,b=pi*(v*1.1-.05),R=.158+.05*Math.sin(b);return [R*Math.sin(a),lerp(.985,.845,v)+.015*Math.cos(a),.012+R*Math.cos(a)]})
  // Брюки с высокой посадкой видны между полами.
  shape(waist,cloth,[[-.33,0,0],[-.3,.3,.26],[-.18,.385,.325],[-.02,.375,.32],[0,0,0]])
  tube(waist,lit(color),0,.03,0,.372,.042,.378).scale.z=.85
  // Полотно пальто с мягкими складками внизу.
  hem.push(surface(waist,coat,WIDE,28,(u,v)=>{
    const y=lerp(-.5,.92,v),g=open(y),a=lerp(g,2*pi-g,u),low=1-smooth((y+.5)/.55)
    return wrap(a,y,fold(a,y)+.005*Math.sin(y*19+a*2)*(1-low))
  }),cord(waist,coat,Array.from({length:44},(_,j)=>{const g=open(-.5),a=lerp(g,2*pi-g,j/43);return wrap(a,-.5,fold(a,-.5))}),.017,96))
  for(const s of [-1,1]){
    // Кант полы: у ткани появляется толщина.
    hem.push(cord(waist,coat,[-.5,-.36,-.2,-.02,.1,.24,.4,.5].map(y=>wrap(s*(open(y)+.012),y,.004+fold(s*(open(y)+.012),y))),.017))
    // Лацкан: внизу острый, вверху широкий, с уступом под воротником.
    const wide=y=>lerp(.02,.52,clamp((y-.1)/.44)**.85),under=y=>1-smooth((y-.5)/.08) // под воротником лацкан прижат
    const lapel=surface(waist,coat,14,16,(u,v)=>{
      const y=lerp(.1,.6,v),k=s>0?u:1-u,a=open(y)+wide(y)*k
      return wrap(s*a,y+.05*k*smooth((v-.7)/.3),.012+.036*Math.sin(pi*clamp(k*.85+.12))*lerp(.25,1,under(y)))
    })
    lapel.castShadow=true
    curve(waist,paint(0x7d7f88,.9,0),[.12,.2,.28,.36,.44,.51].map(y=>wrap(s*(open(y)+wide(y)),y+.05*smooth(((y-.1)/.5-.7)/.3),.024)),.007)
    // Карман с листочкой и шов сбоку.
    hem.push(curve(waist,coat,[wrap(s*.72,-.02,.012),wrap(s*.86,-.12,.014),wrap(s*.98,-.24,.012)],.02),curve(waist,stitch,[-.49,-.34,-.16,.02,.2,.4,.6].map(y=>wrap(s*1.62,y,.008)),.005))
  }
  // Спина: шлица снизу и хлястик на двух пуговицах.
  hem.push(curve(waist,stitch,[-.5,-.38,-.26,-.14,-.04].map(y=>wrap(pi,y,.012)),.008),curve(waist,stitch,[.0,.2,.4,.6,.74].map(y=>wrap(pi,y,.004)),.004))
  for(const [y,r] of [[.2,.024],[.235,.024],[.165,.024]])curve(waist,coat,[-.62,-.42,-.2,0,.2,.42,.62].map(a=>wrap(pi+a,y,.018)),r)
  for(const s of [-1,1])ball(waist,black,...wrap(pi+s*.5,.2,.045),.034,.034,.02)
  // Воротник ложится вокруг шеи и сходится с лацканами.
  const collar=(a,v,out=0)=>{
    const front=clamp(Math.cos(a))**1.4,top=.955-.17*front,y=lerp(top,.735-.13*front,v),[w,d]=size(Math.min(.86,y+.02)),k=smooth(v*1.1),r=1+.06*Math.sin(pi*clamp(v*.9+.1))
    return [(lerp(.235,w+.046,k)+out)*Math.sin(a)*r,y+.03*Math.sin(pi*v),(lerp(.232,d+.046,k)+out)*Math.cos(a)*r]
  }
  surface(waist,coat,56,8,(u,v)=>collar(lerp(.62,2*pi-.62,u),v))
  // Край воротника одним кантом: спереди вверх, вокруг шеи и вниз.
  const rimmed=[...[1,.8,.6,.4,.2].map(v=>[.62,v]),...Array.from({length:19},(_,j)=>[lerp(.62,2*pi-.62,j/18),0]),...[.2,.4,.6,.8,1].map(v=>[-.62,v])]
  cord(waist,coat,[...rimmed,...Array.from({length:17},(_,j)=>[lerp(2*pi-.62,.62,(j+1)/18),1])].map(([a,v])=>collar(a,v,.002)).concat([collar(.62,1,.002)]),.011,160)
  // Пуговица одна, большая и чёрная.
  for(const y of [.06]){const p=wrap(-.16,y,.026),b=group(waist,...p);b.rotation.set(pi/2,0,.16);tube(b,black,0,0,0,.05,.022,.05);tube(b,leather,0,.012,0,.034,.012,.036)}
  // Сумка: полумесяц под мышкой, ремень через плечо. Для удара такая же появляется в руке.
  const bag=group(waist,-.53,-.02,-.08)
  const strap=sling(waist,bag)
  return {smile,bag,strap,mug:null,purse:purse(waist.parent),drape:drape(waist,hem)}
}
// Ремень через плечо: концы продеты в кольца и ходят за сумкой, когда она качается, середина лежит на плече. tie() подтягивает его после поворота сумки.
function sling(waist,bag){
  const ends=clutch(bag).map(([x,y,z])=>{hoop(bag,leather,x,y+.036,z,.024,.0135);box(bag,gold,x-.02,y+.072,z,.012,.03,.056,.004);return new T.Vector3(x,y+.05,z)})
  const rest=ends.map(p=>p.clone().add(bag.position)),N=72,at=new T.Vector3(),gap=[new T.Vector3(),new T.Vector3()]
  const strap=cord(waist,leather,[rest[0].toArray(),[-.553,.1,.232],[-.53,.24,.25],[-.46,.5,.25],[-.36,.72,.17],[-.285,.835,.0],[-.35,.74,-.17],[-.45,.5,-.27],[-.533,.24,-.315],[-.556,.1,-.352],rest[1].toArray()],.024,N)
  const {position}=strap.geometry.attributes,home=position.array.slice(),side=position.count/(N+1)
  strap.userData.tie=()=>{
    bag.updateMatrix();ends.forEach((p,k)=>gap[k].copy(at.copy(p).applyMatrix4(bag.matrix)).sub(rest[k]))
    for(let j=0;j<=N;j++){
      const a=smooth(1-j/N/.34),b=smooth(1-(1-j/N)/.34);if(a+b<=0)continue
      for(let k=0;k<side;k++){const i=(j*side+k)*3;for(let c=0;c<3;c++)position.array[i+c]=home[i+c]+gap[0].getComponent(c)*a+gap[1].getComponent(c)*b}
    }
    position.needsUpdate=true
  }
  return strap
}
// Кожаный полумесяц: шов по краю, золотая молния, кольца для ремня и брелок. Отдаёт места колец.
function clutch(g){
  const skin=(a,b,out=0)=>{
    const x=Math.cos(b)*Math.sin(a),y=Math.sin(b),z=Math.cos(b)*Math.cos(a)
    return [(.092+out)*x*(1+.5*(1-y)/2),-.12+(.24+out)*y-.1*(1-z*z)*Number(y>0)*y,(.31+out)*z*(1-.16*Math.max(0,y))]
  }
  surface(g,leather,34,18,(u,v)=>skin(2*pi*u,pi*(v-.5)))
  // Шов и вставка с обеих сторон, молния сверху.
  for(const s of [-1,1])curve(g,stitch,[-1.25,-.9,-.45,0,.45,.9,1.25].map(w=>skin(s*pi/2+w,-.28-.34*Math.cos(w*1.1),.004)),.0055)
  curve(g,gold,[...[.5,.8,1.15].map(b=>skin(0,b,.004)),skin(0,pi/2,.004),...[1.15,.8,.5].map(b=>skin(pi,b,.004))],.011)
  const tag=group(g,-.02,.05,.27);tube(tag,gold,0,-.03,.02,.008,.07);ball(tag,leather,0,-.1,.03,.022,.05,.022)
  const plate=box(g,gold,-.112,-.13,0,.012,.035,.09,.005);plate.rotation.z=-.1
  return [0,pi].map(a=>{const [,y,z]=skin(a,.32,.012),ring=mesh(g,new T.TorusGeometry(.032,.01,8,18),gold,-.02,y,z);ring.rotation.y=pi/2;return [-.02,y,z]})
}
// Сумка в кулаке на коротком ремне. swing(кулак, цель, секунда приёма, секунда касания, конец, оборот): отстаёт от руки, а в обороте вытянута наружу, прилетает точно в цель и проносится мимо.
const AFT=new T.Vector3(-.75,-.62,.3),OUT=new T.Vector3(.9,-.2,.4),PAST=new T.Vector3(.35,-.5,-.85),DOWN=new T.Vector3(0,-1,0),aimAt=new T.Vector3()
function purse(body){
  const g=group(body),bag=group(g,0,-.6,0),pair=group(g),rings=clutch(bag);bag.scale.setScalar(1.35);g.visible=false
  for(const [x,y,z] of rings){hoop(bag,leather,x,y+.036,z,.024,.0135);curve(pair,leather,[[0,.02,0],[.0,-.2,z*.35],[x*.6,-.42,z*1.02],[x*1.35,-.6+(y+.05)*1.35,z*1.35]],.021)} // обе ручки приходят точно в кольца и поворачиваются вместе с сумкой
  return {root:g,swing(fist,to,age,at,end,spin){
    g.visible=age>=0&&age<end;if(!g.visible)return
    const near=smooth((age-at+.085)/.085),past=smooth((age-at-.05)/.2);aimAt.subVectors(to,fist)
    const long=aimAt.length(),reach=T.MathUtils.lerp(1,Math.max(.62,Math.min(1.5,long/.62)),near*(1-past))
    aimAt.divideScalar(long||1).lerp(spin?OUT:AFT,1-near).lerp(PAST,past*.9).normalize()
    g.position.copy(fist);g.quaternion.setFromUnitVectors(DOWN,aimAt);bag.rotation.y=pair.rotation.y=.5+1.1*near
    g.scale.set(1,reach,1).multiplyScalar(smooth(age/.04)*(1-smooth((age-end+.08)/.08))+.001);bag.scale.set(1.35,1.35/reach,1.35)
  }}
}
// Полы живые. Висят отвесно, когда корпус наклонился, отстают от рывков и ложатся на бёдра и колени, а не пропускают ноги сквозь себя.
// Сначала считаем, насколько ткань оттянута наружу: сетка ROWS на COLS вокруг тела. По ней двигаем полотно, канты, карманы и швы.
const TOP=.03,LOW=-.52,ROWS=10,COLS=48,V=new T.Vector3(),C=new T.Vector3(),N=new T.Vector3(),O=new T.Vector3(),SEG=new T.Vector3(),HANG=new T.Vector3(),LAG=new T.Vector3(),BACK=new T.Matrix4(),TURN=new T.Quaternion()
const WIDE=76,pull=new Float32Array(ROWS*COLS),next=new Float32Array(COLS)
const slack=y=>smooth((TOP-y)/.6)
function drape(waist,list){
  // Для каждой точки заранее: дом, направление наружу, свобода и место в сетке натяжения.
  const parts=list.map((o,j)=>{
    const {position,normal}=o.geometry.attributes,home=position.array.slice(),low=[];o.frustumCulled=false
    for(let k=0;k<position.count;k++){
      const x=home[k*3],y=home[k*3+1],z=home[k*3+2];if(y>=TOP)continue
      const r=Math.hypot(x,z)||1,a=Math.atan2(x,z),p=clamp((TOP-y)/(TOP-LOW))*(ROWS-1),i=Math.min(ROWS-2,Math.floor(p)),q=((a/2/pi+1)%1)*COLS,c=Math.floor(q)
      low.push({k,x,y,z,ox:x/r,oz:z/r,a,loose:slack(y),lift:j?.013+.012*(normal.getX(k)*x+normal.getZ(k)*z)/r:0,at:i*COLS+c%COLS,side:i*COLS+(c+1)%COLS,u:q-c,v:p-i})
    }
    return {position,normal,low,wide:j?0:WIDE+1} // карманы и швы лежат чуть выше полотна, круглый кант под коленом не сплющивается
  }),limb=[0,1].map(()=>[new T.Vector3(),new T.Vector3(),new T.Vector3()])
  let was=0,then=-9,flare=0 // на обороте полы разлетаются и опадают не сразу
  return (lag,t)=>{
    const body=waist.parent,legs=body.userData.legs;if(!legs)return
    const now=body.rotation.y,gap=t-then;if(gap>0){const speed=gap<.2?Math.min(16,Math.abs(now-was)/gap):0;flare+=(.019*(speed<14?speed:0)-flare)*Math.min(1,gap*(speed*.019>flare?14:4));was=now;then=t}
    waist.updateMatrix();BACK.copy(waist.matrix).invert();TURN.copy(waist.quaternion).invert()
    // bent — насколько согнуто колено: присела — ткань натягивается на колено, ударила прямой ногой — нога выходит между полами.
    legs.forEach((from,j)=>{from.forEach((p,k)=>limb[j][k].copy(p).applyMatrix4(BACK));const [a,b,c]=limb[j];limb[j].bent=smooth(.9-1.1*V.subVectors(b,a).normalize().dot(C.subVectors(c,b).normalize()))})
    HANG.set(0,-1,0).applyQuaternion(TURN);HANG.y+=1;LAG.set(lag,0,0).applyQuaternion(TURN)
    const hang=(y,loose)=>V.addScaledVector(HANG,(TOP-y)*.85*loose).addScaledVector(LAG,loose*.55)
    for(let r=0;r<ROWS;r++){
      const y=lerp(TOP,LOW,r/(ROWS-1)),loose=slack(y),[w,d]=size(Math.max(-.5,y))
      for(let c=0;c<COLS;c++){
        const a=c/COLS*2*pi,sin=Math.sin(a),cos=Math.cos(a);O.set(sin,0,cos);V.set(0,y,0).addScaledVector(O,1/Math.hypot(sin/w,cos/d));hang(y,loose)
        let k=0;for(const leg of limb)k=Math.max(k,reach(leg[0],leg[1],.225,.19,leg.bent),reach(leg[1],leg[2],.186,.176,0))
        pull[r*COLS+c]=Math.min(k,.55)*smooth(r/3)
      }
    }
    // Натяжение: с колена ткань падает вниз, вверх и вбок сходит плавно.
    for(let r=1;r<ROWS;r++)for(let c=0;c<COLS;c++)pull[r*COLS+c]=Math.max(pull[r*COLS+c],pull[(r-1)*COLS+c]*.96)
    for(let r=ROWS-2;r>=0;r--)for(let c=0;c<COLS;c++)pull[r*COLS+c]=Math.max(pull[r*COLS+c],pull[(r+1)*COLS+c]*.8)
    for(let r=0;r<ROWS;r++){
      const row=pull.subarray(r*COLS,(r+1)*COLS)
      for(let c=0;c<COLS*2;c++)row[c%COLS]=Math.max(row[c%COLS],row[(c+COLS-1)%COLS]*.9)
      for(let c=COLS*2;c>0;c--)row[c%COLS]=Math.max(row[c%COLS],row[(c+1)%COLS]*.9)
      for(let c=0;c<COLS;c++)next[c]=.25*(row[(c+COLS-1)%COLS]+row[(c+1)%COLS])+.5*row[c]
      row.set(next)
    }
    for(const {position,normal,low,wide} of parts){
      for(const {k,x,y,z,ox,oz,a,loose,lift,at,side,u,v} of low){
        O.set(ox,0,oz);hang(y,loose,V.set(x,y,z))
        V.addScaledVector(O,flare*loose*(1+.25*Math.sin(a*7+1))+.014*loose*Math.sin(t*3.1+a*3)+lerp(lerp(pull[at],pull[side],u),lerp(pull[at+COLS],pull[side+COLS],u),v))
        for(const [a,b,c] of limb){press(a,b,.214+lift,.176+lift);press(b,c,.174+lift,.166+lift)}
        position.setXYZ(k,V.x,V.y,V.z)
      }
      position.needsUpdate=true
      // Нормали полотна по соседям в сетке. Тонким кантам хватает прежних.
      if(wide){
        const p=position.array,last=position.count
        for(const {k} of low){
          const l=(k%wide?k-1:k)*3,r=(k%wide<wide-1?k+1:k)*3,h=(k>=wide?k-wide:k)*3,d=(k+wide<last?k+wide:k)*3
          C.set(p[r]-p[l],p[r+1]-p[l+1],p[r+2]-p[l+2]);N.set(p[h]-p[d],p[h+1]-p[d+1],p[h+2]-p[d+2]);C.cross(N).normalize();normal.setXYZ(k,C.x,C.y,C.z)
        }
        normal.needsUpdate=true
      }
    }
  }
}
// На сколько надо отвести точку V наружу, чтобы ткань накрыла ногу, которая вышла за неё.
function reach(a,b,ra,rb,bent){
  SEG.subVectors(b,a);const size=SEG.length()||1,out=SEG.dot(O),over=Math.max(bent,smooth((1-(out/size)**2-.2)/.45));if(over<=0)return 0
  C.subVectors(a,V);const near=clamp((C.dot(O)*out-C.dot(SEG))/Math.max(1e-5,size*size-out*out));let far=0
  for(const u of [near,1]){
    const R=lerp(ra,rb,u);C.subVectors(a,V).addScaledVector(SEG,u);const ahead=C.dot(O),side=C.lengthSq()-ahead*ahead
    if(side<R*R)far=Math.max(far,ahead+Math.sqrt(R*R-side))
  }
  return far*over
}
// Точку внутри ноги выталкивает от кости и от середины тела сразу.
function press(a,b,ra,rb){
  SEG.subVectors(b,a);const long=SEG.lengthSq()||1
  for(let n=0;n<3;n++){
    const u=clamp(((V.x-a.x)*SEG.x+(V.y-a.y)*SEG.y+(V.z-a.z)*SEG.z)/long),R=lerp(ra,rb,u)
    N.set(V.x-a.x-SEG.x*u,V.y-a.y-SEG.y*u,V.z-a.z-SEG.z*u);const d2=N.lengthSq();if(d2>=R*R*.98)return
    C.copy(N);N.multiplyScalar(1/(Math.sqrt(d2)||1)).addScaledVector(O,1.1).normalize()
    const k=C.dot(N);V.addScaledVector(N,-k+Math.sqrt(Math.max(0,k*k-d2+R*R)))
  }
}
// Широкий рукав подтянут: видны голубая манжета, розовый край рубашки и татуировка у запястья.
let inkMap
const tattoo=()=>inkMap??=new T.MeshStandardMaterial({roughness:.6,transparent:true,depthWrite:false,map:texture((c,w,h)=>{
  // Угловатая надпись вдоль руки. Рисуем штрихами, без слов.
  c.strokeStyle='#23222b';c.lineCap='butt'
  for(const at of [0,w/2]){
    c.save();c.translate(at+w*.25,h/2);c.rotate(-pi/2)
    const glyph=(x,list)=>{for(const [a,b,d,e,t] of list){c.lineWidth=t;c.beginPath();c.moveTo(x+a,b);c.lineTo(x+d,e);c.stroke()}}
    const bar=[[0,-34,0,34,11],[-9,-34,9,-34,5],[-9,34,9,34,5]],cross=[[-15,-34,15,34,11],[15,-34,-15,34,5]],vee=[[-16,-34,0,34,11],[16,-34,0,34,5]]
    ;[cross,bar,bar,cross,vee,bar,cross,bar].forEach((g,j)=>glyph((j-3.5)*31,g))
    c.restore()
  }
},512,256)})
const cuff=new T.MeshStandardMaterial({color:0x8d8f98,roughness:.95,side:T.DoubleSide})
export function arm(body,s){
  const coat=coatCloth(),r=[[-.26,.15],[0,.168],[.14,.17],[.34,.15],[.5,.136],[.62,.148],[.72,.158]],buttons=group(body)
  const bend=limb(body,{r:[[-.26,.1],[.5,.09],[.62,.098],[.76,.088],[.9,.066],[1,.064]],parts:[{from:.6,mat:skin},{to:.71,mat:coat,r,out:.01,cloth:.016},{from:.665,to:.715,mat:cuff,r,out:.02},
    {from:.62,to:.76,mat:sweater(),r:[[.62,.128],[.76,.106]],out:.01},{from:.72,to:.782,mat:rose,r:[[.72,.1],[.782,.094]],out:.01},...(s>0?[{from:.785,to:.94,mat:tattoo(),out:.003}]:[])]})
  for(const y of [-.025,.025])ball(buttons,black,.05,y,.18,.02,.03,.016);bend.at(.655,buttons)
  return bend
}
// Прямые чёрные брюки со стрелкой.
export function leg(body){
  const r=[[-.2,.2],[0,.208],[.2,.188],[.42,.15],[.52,.143],[.72,.146],[1,.152]]
  const bend=limb(body,{r:[...r.slice(0,-1),[.9,.115],[1,.115]],parts:[{to:.97,mat:cloth,r,out:.01,cloth:.016},{from:.03,to:.96,mat:black,r,out:.014,arc:[-.012,.012]},{from:.88,mat:black}]})
  const bones=[new T.Vector3(),new T.Vector3(),new T.Vector3()];(body.userData.legs??=[]).push(bones) // по ним ложатся полы пальто
  return (a,b,d,c)=>{bend(a,b,d,c);bones[0].copy(a);bones[1].copy(b);bones[2].copy(d)}
}
// Чёрные ботильоны: миндальный носок, подъём, устойчивый каблук, ремешок с золотой пряжкой.
// Сечение на доле u от пятки к носку: x, полуширина, низ и верх.
const along=u=>{
  const x=.04-.35*Math.cos(pi*u),round=(c,r)=>Math.sqrt(Math.max(0,1-((x-c)/r)**2)),rise=smooth((.3-x)/.44)
  return [x,x<-.15?.135*round(-.15,.16):x>.16?.15*round(.16,.23):lerp(.135,.15,smooth((x+.15)/.31)),.045+.15*rise,.14+.35*smooth((.33-x)/.42)-.17*smooth((-.13-x)/.2)]
}
export function shoe(root){
  const loft=(col,low,high,out,soft)=>surface(root,col,32,40,(u,v)=>{
    const [x,w,lo,hi]=along(1-v),a=2*pi*u,c=Math.cos(a),k=Math.sin(a),y0=low(lo,hi,w),y1=high(lo,hi,w)
    return [x*(1+out*.4),lerp(y0,y1,.5+.5*Math.sign(k)*Math.abs(k)**(k<0?.5:soft)),(w+out*Math.min(1,w*9))*Math.sign(c)*Math.abs(c)**(k<0?.4:.8)]
  })
  // Верх к носку и пятке сходится куполом.
  loft(leather,lo=>lo,(lo,hi,w)=>lerp(lo+.05,hi,Math.min(1,w/.13)**.6),0,.9);loft(black,lo=>lo-.03,lo=>lo+.012,.007,.5)
  const heel=tube(root,black,-.205,.095,0,.088,.19,.06);heel.scale.z=1.3;const tip=tube(root,black,-.205,.008,0,.062,.018,.064);tip.scale.z=1.3
  curve(root,black,[[-.306,.262,0],[-.2,.268,.134],[-.06,.262,.146],[.05,.3,.117],[.092,.33,0],[.05,.3,-.117],[-.06,.262,-.146],[-.2,.268,-.134],[-.306,.262,0]],.014)
  for(const s of [-1,1]){const b=mesh(root,new T.TorusGeometry(.036,.0095,8,4),gold,-.04,.264,s*.16);b.rotation.set(0,s*.06,pi/4)}
}
// Бокал пива: гранёная кружка, пена через край, пузырьки.
let beer
export function mug(fist){
  beer??={glass:new T.MeshStandardMaterial({color:0xdff1ff,roughness:.08,metalness:.1,transparent:true,opacity:.34,depthWrite:false}),ale:new T.MeshStandardMaterial({color:0xf0a01c,roughness:.2,emissive:0x8a4a00,emissiveIntensity:.5}),foam:paint(0xfffaf0,.9,0)}
  const g=group(fist,.33,0,0) // в кулаке ручка
  tube(g,beer.ale,0,-.01,0,.165,.4,.15,16);tube(g,beer.glass,0,.02,0,.2,.52,.185,12);tube(g,beer.glass,0,-.235,0,.19,.05,.2,12)
  tube(g,beer.foam,0,.23,0,.178,.1,.17)
  for(let j=0;j<9;j++){const a=j*2*pi/9;ball(g,beer.foam,Math.cos(a)*.13,.285+.02*(j%3),Math.sin(a)*.13,.07)}
  ball(g,beer.foam,0,.32,0,.11,.08,.11);ball(g,beer.foam,.17,.2,.06,.045,.09,.045)
  mesh(g,new T.TorusGeometry(.14,.032,8,20,pi),beer.glass,-.19,.0,0).rotation.z=pi/2
  g.visible=false;return g
}
