// DiMos (SoAmI). Голова, одежда и вышивка собираются локально, мягкие объёмы лежат в dimos-body.js.
import {T,pi,clamp,smooth,group,mesh,ball,box,tube,hoop,paint,lit,texture} from './model.js'
import {fuse} from './kit.js'
import {curve,surface,pile,eye,brow,nose,mouth,ear,yell,blush,dice} from './sculpt.js'
import {solid,hose,cloth,brush,flow} from './dimos-body.js'

export const skin=0xe6a682
// Высокий, сухой и плечистый. Шею лепим сами, она одним телом с плечами.
export const figure={shoulder:[.45,.7],hips:.19,head:[1.475,.9],neck:0,hand:.84,shoe:.95,crouch:.55}
const coffee=0x3a2620,ink=0x141421,white=0xfafaff,lerp=T.MathUtils.lerp
const silver=paint(0xbab9cc,.32,.6),rubber=paint(0x171524,.61,.09),pink=0xff87ac
const hump=(x,y,cx,cy,w,h)=>Math.exp(-(((x-cx)/w)**2)-(((y-cy)/h)**2))
const pair=(x,y,cx,cy,w,h)=>hump(Math.abs(x),y,cx,cy,w,h)

// ---------- Голова ----------
// Широкий лоб, скулы, впадины глаз и сужение к подбородку: в профиль и спереди это лицо, а не яйцо.
const HEAD=[
  [-.578,.10,.10,.112],[-.535,.176,.165,.108],[-.46,.252,.25,.09],[-.36,.318,.326,.062],[-.24,.386,.392,.036],
  [-.11,.44,.432,.014],[.03,.452,.449,0],[.17,.462,.466,-.012],[.3,.448,.45,-.02],[.41,.396,.4,-.022],[.5,.302,.306,-.02],[.57,.18,.184,-.016],[.612,.09,.092,-.014]
]
const relief=(x,y,k)=>k>0
  ?.034*pair(x,y,.262,-.13,.105,.1)+.05*hump(x,y,0,-.475,.115,.075)+.03*hump(x,y,0,-.235,.2,.12)+.026*pair(x,y,.17,.135,.13,.05)
    -.03*pair(x,y,.18,.005,.095,.07)-.014*hump(x,y,0,-.375,.11,.03)+.014*hump(x,y,0,.27,.26,.12)
  :.03*hump(x,y,0,.1,.3,.22)-.03*hump(x,y,0,-.36,.3,.1)
const flesh=paint(skin,.56,0)

function portrait(head){
  const {face,ring}=solid(head,flesh,HEAD,{relief,n:64,m:52})
  head.userData.face=face // по этой точке на коже ложатся синяки
  head.userData.eyes=[];head.userData.brows=[]
  for(const s of [-1,1]){
    shell2(head,s)
    head.userData.eyes.push(eye(head,face,s,{x:.18,y:.006,w:.121,h:.104,open:.6,low:.62,tilt:.11,skin,melt:true,iris:0x5f6f5e,size:.069,px:-.014,lash:.011}))
    const lift=s===1?.016:0,hinge=group(head,s*.2,.17,0),arch=group(hinge,-s*.2,-.17,0) // бровь поворачивается вокруг своей середины
    brow(arch,face,s,{col:coffee,from:[.066,.158+lift],peak:[.196,.206+lift],to:[.32,.142+lift],thick:.033,depth:.024,round:true});head.userData.brows.push(hinge)
    blush(head,face,s,0xe8685a,{x:.27,y:-.135,w:.12,h:.09,power:.3})
  }
  snout(head,face)
  // Широкая улыбка чуть набок.
  const grin=mouth(head,face,{y:-.23,w:.205,curve:.07,tilt:.013,gap:.09,teeth:.058,upper:.022,lower:.032,bow:.004,lips:0xb9605a,inner:0x531e2b})
  yell(head,face,{y:-.255,w:.135,h:.12,lips:0xb9605a})
  ball(head,0x713b33,...face(.085,-.41,.002),.016,.016,.01)
  haircut(head,ring)
  return grin
}
// Нос одной поверхностью: спинка, круглый кончик и крылья плавно выходят из лица.
function snout(head,face){
  const up=(x,y)=>.034*hump(x,y,0,.02,.042,.09)+.05*hump(x,y,0,-.05,.046,.075)+.098*hump(x,y,0,-.108,.058,.048)+.05*pair(x,y,.078,-.128,.032,.034)
  surface(head,flesh,34,38,(u,v)=>{const x=(u-.5)*.36,y=.15-.36*(1-v),h=up(x,y);const [,,z]=face(x,y);return [x*(1+.25*hump(x,y,0,-.12,.2,.05)),y-.2*h*hump(0,y,0,-.13,1,.05),z+h-.005]})
  for(const s of [-1,1]){const [x,y,z]=face(s*.045,-.158,.026);const hole=ball(head,0x7d4630,x,y,z,.022,.011,.016);hole.rotation.z=s*.35}
}
// Ухо: раковина с завитком и мочкой, чуть развёрнуто вперёд.
function shell2(head,s){
  const g=group(head,s*.462,-.045,.0);g.rotation.set(.05,s*.72,s*-.12)
  const edge=a=>.1+.018*Math.max(0,Math.cos(a))-.016*Math.max(0,-Math.cos(a)) // верх шире мочки
  surface(g,flesh,40,22,(u,v)=>{
    const a=u*2*pi,c=Math.cos(a),r=v*1.62,k=edge(a)
    // Внутри чаша, по краю валик завитка, снаружи валик плавно уходит назад к голове.
    const rim=Math.exp(-(((r-.84)/.15)**2))*(1-.55*smooth((-c-.45)/.4)),pit=.042*Math.exp(-((r/.5)**2)),back=clamp((r-1)/.62)*pi/2
    const q=r<1?r:Math.cos(back)**.8 // сзади ухо круглое и сходится к голове
    return [s*.03+q*k*.86*Math.sin(a)-s*.03*Math.sin(back),q*k*1.24*c,.012+.03*rim-pit-.1*Math.sin(back)]
  })
  ball(g,flesh,s*.012,-.02,.03,.018,.03,.02) // козелок
  return g
}
// Короткий ёжик: сверху густо, к вискам и шее волосы становятся короче и сходят на нет.
let locks,crown
function haircut(head,ring){
  const front=[[0,.352],[.35,.36],[.62,.318],[.8,.2],[1.0,.1],[1.32,.08],[1.52,-.03],[1.75,-.08],[2.3,-.3],[pi,-.36]],edge=flow(front)
  // До какой доли высоты идёт переход к коже: спереди линия чёткая, по бокам и сзади мягкая.
  const blend=a=>lerp(.05,.36,smooth((Math.abs(a)-.62)/.5))
  // Длина волоса: по линии роста ноль, на макушке почти шесть сантиметров игрушечного масштаба.
  const cap=(u,v)=>{
    const a=(u-.5)*2*pi,low=edge(Math.abs(a))[0],y=lerp(low,.612,Math.sin(v*pi/2)**.94),k=smooth(v*2.6)
    // К темени слой растёт уже не вбок, а вверх: иначе на макушке остаётся голый кружок.
    const thick=.004+k*(.03+.03*smooth((y-.25)/.3)),t=smooth((y-.47)/.14)*pi/2,[X,Y,Z]=ring(a,Math.min(y,.6119),thick*Math.cos(t))
    return [X,Y+thick*Math.sin(t),Z]
  }
  if(!locks){
    const rand=dice(77),draw=(c,w,h,bump)=>{
      c.fillStyle=bump?'#777':'#4b332a';c.fillRect(0,0,w,h)
      // Мелкие завитки.
      for(let j=0;j<5200;j++){
        const x=rand()*w,y=rand()*h,r=2+rand()*3.4,a=rand()*6.28,g=rand()
        c.strokeStyle=bump?(g>.5?'rgba(255,255,255,.5)':'rgba(0,0,0,.45)'):g>.72?'rgba(140,98,76,.55)':g>.4?'rgba(96,66,53,.6)':'rgba(38,24,21,.6)'
        c.lineWidth=1.3+rand()*1.2;c.beginPath();c.arc(x,y,r,a,a+2.6);c.stroke()
      }
      if(bump)return
      // Прозрачность у края.
      const img=c.getImageData(0,0,w,h),d=img.data
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const v=1-y/h,len=blend((x/w-.5)*2*pi),n=.55+.45*rand()
        d[(y*w+x)*4+3]=255*smooth(v/len*(.6+.75*n)-.06)
      }
      c.putImageData(img,0,0)
    }
    locks=cloth(draw,1024,512,{roughness:.92,scale:3});locks.transparent=true;locks.depthWrite=false;locks.userData.rim=.35
    crown=locks.clone();crown.transparent=false;crown.depthWrite=true;crown.userData.rim=.35
  }
  // Макушка непрозрачная, край отдельной полосой: прозрачные детали в сценах с двойником бойца не показываются, и Дима оставался лысым.
  const layer=(mat,rows,at)=>{
    const o=surface(head,mat,72,rows,(u,v)=>cap(u,at(u,v))),{uv}=o.geometry.attributes
    for(let j=0;j<uv.count;j++)uv.setY(j,at(uv.getX(j),uv.getY(j)))
    return o
  }
  const rim=u=>1.07*blend((u-.5)*2*pi)
  layer(crown,22,(u,v)=>lerp(rim(u),1,v));layer(locks,8,(u,v)=>v*(rim(u)+.012)).renderOrder=1
  // Волоски поверх: на висках их почти нет.
  const inner=surface(head,locks,64,20,(u,v)=>cap(u,.16+.84*v));inner.visible=false
  const hairs=pile(inner,6200,.034,[0x34241e,0x452922,0x7a5342,0x56372c],[-.01,.05,.01]);head.add(hairs);inner.removeFromParent()
}

// Рисунок логотипа и маленький крокодил из ниток на левой штанине.
const badges={}
function patch(id,draw){
  return badges[id]??=new T.MeshBasicMaterial({map:texture(draw,384,224),transparent:true,depthWrite:false,side:T.DoubleSide})
}
function armour(c){
  c.fillStyle='#111220'
  for(let i=0;i<2;i++){
    c.save()
    if(i){c.translate(384,166);c.rotate(pi)}
    c.fill(new Path2D('M50 24 Q80 6 115 5 C105 60 136 91 192 91 C248 91 279 60 269 5 Q304 6 334 24 C314 75 250 100 192 100 C134 100 70 75 50 24Z'))
    c.restore()
  }
  c.textAlign='center';c.font='900 33px Arial';c.fillText('UNDER ARMOUR',192,210,364)
}
function lacoste(c){
  c.fillStyle='#007346'
  c.fill(new Path2D('M10 44 Q44 101 108 88 L127 75 L139 79 L156 64 L167 71 L184 59 L198 68 L218 57 L234 69 L254 65 L272 83 L285 80 L295 65 L310 75 L358 68 L373 81 L349 101 L296 101 L350 120 Q322 144 274 132 L247 157 L263 172 L212 173 L211 144 L149 142 L122 164 L139 178 L89 178 L95 140 Q29 135 10 44Z'))
  c.fillStyle='#df2539';c.fill(new Path2D('M289 101 L363 92 L348 115Z'))
  c.fillStyle='#fff'
  for(let j=0;j<6;j++)c.fillRect(135+20*j,95-(j%2)*9,6,6)
  c.beginPath();c.arc(296,80,4,0,2*pi);c.fill()
}
function headphones(waist,color){
  curve(waist,rubber,[[-.229,.897,.289],[-.341,.933,.06],[-.29,.95,-.2],[0,.957,-.29],[.29,.95,-.2],[.341,.933,.06],[.229,.897,.289]],.048)
  for(const s of [-1,1]){
    const cup=group(waist,s*.187,.856,.333)
    cup.rotation.set(-.3,s*.43,s*-.17)
    shell(cup,color)
  }
  curve(waist,ink,[[-.144,.74,.385],[-.2,.6,.345],[-.165,.36,.315],[-.2,.2,.29],[-.262,.09,.27],[-.3,-.02,.262],[-.312,-.09,.2]],.009)
}
// Те же наушники на голове: Дима надевает их за пультом, перед боем и после победы.
function worn(head,color){
  const set=group(head)
  curve(set,rubber,[[-.535,.02,-.02],[-.55,.3,-.03],[-.4,.58,-.04],[0,.71,-.04],[.4,.58,-.04],[.55,.3,-.03],[.535,.02,-.02]],.046)
  curve(set,lit(color),[[-.33,.68,-.04],[0,.765,-.04],[.33,.68,-.04]],.012)
  for(const s of [-1,1]){const cup=group(set,s*.545,-.05,-.01);cup.rotation.y=s*pi/2;cup.scale.setScalar(1.18);shell(cup,color)}
  return set
}
function shell(cup,color){
    ball(cup,rubber,0,0,-.031,.163,.161,.084)
    tube(cup,0x2a2a3c,0,0,.03,.151,.078,.147,36).rotation.x=pi/2
    hoop(cup,0x5d5c6e,0,0,.071,.133,.012)
    tube(cup,ink,0,0,.076,.124,.024,.122,36).rotation.x=pi/2
    hoop(cup,lit(color),0,0,.09,.087,.007)
    for(let n=-2;n<=2;n++)box(cup,silver,n*.021,0,.093,.012,[.042,.078,.11,.056,.031][2+n],.006)
}
// ---------- Одежда ----------
// Грудь, плечи и талия одним телом, мышцы читаются под тканью.
const TORSO=[
  [-.12,.315,.24,0],[.02,.322,.246,.002],[.14,.322,.246,.006],[.28,.342,.254,.012],[.42,.39,.274,.018],[.55,.44,.288,.02],
  [.66,.468,.28,.012],[.75,.448,.246,0],[.82,.366,.21,-.012],[.88,.258,.188,-.014],[.945,.196,.18,-.01],[.99,.176,.166,-.006]
]
const muscle=(x,y,k)=>k>0
  ?.038*pair(x,y,.19,.585,.16,.105)-.012*hump(x,y,0,.6,.045,.14)-.01*pair(x,y,.19,.455,.17,.03)+.014*pair(x,y,.09,.3,.075,.1)-.008*hump(x,y,0,.28,.025,.18)
  :.03*pair(x,y,.2,.62,.15,.13)-.02*hump(x,y,0,.5,.05,.3)
const folds=(c,w,h,bump,list)=>{for(const [pts,wide] of list){
  const p=pts.map(([x,y])=>[x*w,y*h])
  if(bump){brush(c,p,wide*w*.034,'#fff',.3,9);brush(c,p.map(([x,y])=>[x,y+wide*h*.022]),wide*w*.03,'#000',.28,9)}
  else{brush(c,p.map(([x,y])=>[x,y+wide*h*.018]),wide*w*.036,'#8d93b4',.42,9);brush(c,p,wide*w*.02,'#ffffff',.25,7)}
}}
const weave=(c,w,h,step=6)=>{for(let y=0;y<h;y+=step)for(let x=(y/step%2)*step/2;x<w;x+=step){c.fillStyle='rgba(0,0,0,.13)';c.fillRect(x,y,step*.5,step*.66)}}
let shirt,sleeves,denim
const jersey=()=>shirt??=cloth((c,w,h,bump)=>{
  c.fillStyle=bump?'#808080':'#eceefa';c.fillRect(0,0,w,h)
  if(!bump){
    // Тени под грудью, вдоль живота и по бокам: форма видна даже при ровном свете.
    const Y=y=>h*(1-(y+.12)/1.12),X=a=>w*(.5+a/2/pi)
    for(const s of [-1,1]){
      brush(c,[[X(s*.08),Y(.5)],[X(s*.4),Y(.455)],[X(s*.78),Y(.52)]],w*.035,'#aab0cd',.5)
      // Серая вставка сбоку: сужается к талии и уходит под руку.
      c.fillStyle='#b3b9d2';c.beginPath();c.moveTo(X(s*1.2),Y(.74));c.bezierCurveTo(X(s*1.42),Y(.55),X(s*1.36),Y(.3),X(s*1.18),Y(-.12));c.lineTo(X(s*1.98),Y(-.12));c.bezierCurveTo(X(s*1.84),Y(.3),X(s*1.76),Y(.5),X(s*2.0),Y(.74));c.closePath();c.fill()
      for(const [p,q] of [[1.2,1.18],[2.0,1.98]]){c.strokeStyle='#fff';c.lineWidth=2.4;c.setLineDash([7,5]);c.beginPath();const m=p<1.5?[1.42,1.36]:[1.76,1.84];c.moveTo(X(s*p),Y(.74));c.bezierCurveTo(X(s*m[0]),Y(.55),X(s*m[1]),Y(.3),X(s*q),Y(-.12));c.stroke();c.setLineDash([])}
    }
    brush(c,[[X(0),Y(.72)],[X(.01),Y(.5)],[X(0),Y(.05)]],w*.014,'#b9bfd8',.45)
    brush(c,[[0,Y(.45)],[0,Y(.05)]],w*.03,'#b9bfd8',.5);brush(c,[[w,Y(.45)],[w,Y(.05)]],w*.03,'#b9bfd8',.5)
  }
  folds(c,w,h,bump,[
    [[[.33,.86],[.42,.9],[.52,.87]],1],[[[.47,.8],[.57,.84],[.67,.79]],1.1],[[[.36,.76],[.42,.78],[.47,.745]],.8],[[[.55,.71],[.61,.725],[.66,.69]],.7],
    [[[.08,.86],[.17,.9],[.25,.85]],1],[[[.75,.82],[.85,.87],[.94,.83]],1],[[[.05,.72],[.13,.75],[.2,.7]],.8],[[[.8,.7],[.88,.73],[.95,.69]],.8]])
  if(bump)weave(c,w,h)
},1024,1024,{scale:2.4})
const armcloth=()=>sleeves??=cloth((c,w,h,bump)=>{
  c.fillStyle=bump?'#808080':'#eceefa';c.fillRect(0,0,w,h)
  if(!bump){
    // Вставка вдоль тыльной стороны рукава, кромка манжеты и мягкая тень снизу.
    c.fillStyle='#b3b9d2';c.beginPath();c.moveTo(w*.76,0);c.bezierCurveTo(w*.72,h*.3,w*.82,h*.52,w*.78,h);c.lineTo(w*.95,h);c.bezierCurveTo(w*.99,h*.5,w*.94,h*.3,w*.97,0);c.closePath();c.fill()
    c.strokeStyle='#fff';c.lineWidth=2;c.setLineDash([6,5]);c.beginPath();c.moveTo(w*.76,0);c.bezierCurveTo(w*.72,h*.3,w*.82,h*.52,w*.78,h);c.stroke();c.setLineDash([])
    brush(c,[[w*.22,0],[w*.2,h*.5],[w*.22,h]],w*.12,'#c3c8de',.5)
  }
  folds(c,w,h,bump,[
    [[[.3,.4],[.5,.435],[.72,.405]],1.5],[[[.12,.455],[.36,.485],[.6,.46]],1.7],[[[.42,.515],[.62,.54],[.86,.51]],1.6],[[[.2,.57],[.42,.595],[.6,.565]],1.4],
    [[[.35,.14],[.52,.2],[.7,.17]],1.2],[[[.25,.8],[.5,.825],[.78,.8]],1.3],[[[.1,.86],[.4,.885],[.7,.86]],1.3],[[[.5,.69],[.66,.705],[.82,.68]],1]])
  if(bump){c.fillStyle='#fff';c.fillRect(0,h*.925,w,h*.01);weave(c,w,h,5)}
  else{c.fillStyle='#fff';c.fillRect(0,h*.93,w,h);c.strokeStyle='#b9bfd8';c.lineWidth=2;c.beginPath();c.moveTo(0,h*.93);c.lineTo(w,h*.93);c.stroke()}
},512,1024,{scale:2})
const canvas=()=>denim??=cloth((c,w,h,bump)=>{
  c.fillStyle=bump?'#808080':'#f7f8ff';c.fillRect(0,0,w,h)
  folds(c,w,h,bump,[
    [[[.1,.2],[.3,.4],[.36,.72]],1.7],[[[.42,.12],[.52,.42],[.48,.8]],1.9],[[[.66,.18],[.72,.5],[.64,.86]],1.7],[[[.86,.1],[.9,.4],[.84,.76]],1.6],
    [[[.2,.12],[.42,.2],[.62,.13]],1.3],[[[.55,.24],[.74,.3],[.94,.22]],1.2]])
  if(!bump){c.strokeStyle='#c4c8dd';c.lineWidth=2;for(const y of [.9,.925]){c.setLineDash([7,5]);c.beginPath();c.moveTo(0,h*y);c.lineTo(w,h*y);c.stroke()}c.setLineDash([]);brush(c,[[0,h*.03],[w,h*.03]],h*.09,'#b7bcd4',.5)}
  else weave(c,w,h,4)
},512,512,{scale:2.4,roughness:.82})

export function outfit(root,head,side,color){
  const waist=group(root) // всё, что не двигается отдельно, в конце сливаем: деталей больше, а вызовов отрисовки столько же
  const smile=portrait(head)
  const {face:shirtAt,ring:shirtRound}=solid(waist,jersey(),TORSO,{relief:muscle,n:60,m:46})
  // Шея переходит в плечи, вокруг неё мягкий ворот.
  solid(waist,flesh,[[.78,.24,.18,-.006],[.9,.172,.164,-.002],[.98,.15,.152,.012],[1.08,.148,.156,.03],[1.2,.17,.18,.045],[1.3,.19,.19,.05]],{n:28,m:14})
  const collar=hoop(waist,paint(0xf4f5fd,.8,0),0,.944,-.006,.178,.028);collar.rotation.x=pi/2-.1;collar.scale.set(1.02,.95,1.2)
  surface(waist,patch('ua',armour),16,8,(u,v)=>shirtAt(.205+(side?.5-u:u-.5)*.274,.535+.16*v,.008))
  // Спина: маленький знак под воротом, кокетка от плеча к плечу и швы вдоль лопаток.
  surface(waist,patch('ua',armour),12,6,(u,v)=>shirtRound(pi+(side?.5-u:u-.5)*.6,.735+.095*v,.008))
  curve(waist,0xb9bfd8,Array.from({length:15},(_,j)=>{const a=pi+(j/14-.5)*2.5;return shirtRound(a,.655+.05*Math.cos((a-pi)*1.5),.003)}),.0065)
  for(const s of [-1,1])curve(waist,0xb9bfd8,[[.62,.62],[.58,.46],[.5,.28],[.46,.1]].map(([a,y])=>shirtRound(pi+s*a,y,.003)),.0055)
  // Шорты: мягкая посадка по бёдрам, присборенная резинка, шнурок.
  const pants=solid(waist,canvas(),[[-.37,.11,.09,.0],[-.31,.2,.145,.0],[-.22,.298,.215,.002],[-.11,.358,.27,.006],[.0,.36,.28,.006],[.07,.34,.266,.004],[.12,.32,.248,.004]],{n:44,m:20})
  surface(waist,paint(0xf4f5fd,.84,0),132,8,(u,v)=>{const a=(u-.5)*2*pi,b=(v-.5)*pi;return pants.ring(a,.05+.066*Math.sin(b),.01+.013*Math.cos(b)**.6+.007*Math.cos(a*40)*Math.cos(b)**.5)})
  for(const s of [-1,1]){
    curve(waist,0xc4c8da,[pants.face(s*.25,.0,.003),pants.face(s*.325,-.08,.004),pants.face(s*.368,-.18,.004)],.01)
    curve(waist,white,[pants.face(0,.052,.034),pants.face(s*.05,.07,.05),pants.face(s*.075,.03,.036),pants.face(0,.045,.036)],.0125) // бантик
    curve(waist,white,[pants.face(0,.045,.036),pants.face(s*.034,-.03,.03),pants.face(s*.05,-.12+s*.025,.022)],.0125)
    ball(waist,silver,...pants.face(s*.052,-.135+s*.025,.022),.018,.028,.018)
  }
  fuse(waist)
  const neck=group(root),ears=worn(head,color);headphones(neck,color);neck.scale.set(.94,1,.95);fuse(neck);fuse(ears);ears.visible=false
  // k от 0 до 1: наушники с шеи на голову.
  const listen=k=>{neck.visible=k<.5;ears.visible=k>=.5;ears.position.y=.5*(1-k);ears.scale.setScalar(.9+.1*k)}
  return {smile,listen}
}

// Рука одной оболочкой: дельта, бицепс, предплечье и тонкое запястье.
export function sleeve(body,s,color){
  const arm=hose(body,armcloth(),{from:-.142,to:.99,cap:.04,rings:34,sides:18,
    radius:[[-.143,.002],[-.136,.05],[-.115,.094],[-.08,.13],[-.03,.157],[.03,.172],[.12,.171],[.28,.144],[.42,.129],[.5,.131],[.6,.139],[.72,.126],[.86,.103],[.925,.1],[.93,.108],[.965,.108],[.99,.09]],
    shape:(t,a,bent)=>{const back=-Math.cos(a-pi/2*0)
      return .022*bent*Math.exp(-(((t-.27)/.1)**2))*Math.max(0,Math.sin(a))+.006*Math.sin(t*92+Math.sin(a)*1.4)*Math.exp(-(((t-.5)/.12)**2))}})
  const wrist=group(body)
  if(s<0){
    // Умные часы: корпус скруглён, на экране эквалайзер.
    const strap=mesh(wrist,new T.TorusGeometry(.115,.034,10,30),rubber,0,0,0);strap.rotation.x=pi/2;strap.scale.z=1.7
    box(wrist,ink,0,0,.13,.168,.15,.062,.03);box(wrist,0x57586f,0,0,.146,.15,.132,.046,.022);box(wrist,ink,0,0,.163,.124,.106,.02,.009)
    for(let j=0;j<4;j++)box(wrist,lit([0x4feaff,0xff5fb0,0x9dff8a][j%3]),-.039+j*.026,-.008,.175,.014,[.03,.056,.04,.066][j],.003)
  }else{
    // Два тканевых браслета с фестивалей.
    for(const [y,col,thick] of [[-.035,0x2545b2,.026],[.022,color,.017]]){const band=mesh(wrist,new T.TorusGeometry(.112,thick,10,30),col===color?lit(col):paint(col,.7,0),0,y,0);band.rotation.x=pi/2;band.scale.z=1.35}
  }
  fuse(wrist)
  return (a,b,d)=>{arm.update(a,b,d);arm.seat(wrist,.84)}
}

// Нога: загорелая голень с икрой, носок гармошкой и свободная штанина шорт.
let hosiery
const stocking=()=>hosiery??=cloth((c,w,h,bump)=>{
  const top=h*.735
  c.fillStyle=bump?'#808080':'#e6a682';c.fillRect(0,0,w,h)
  if(!bump){brush(c,[[w*.5,h*.47],[w*.5,h*.53]],w*.2,'#f0b896',.5);brush(c,[[w*.3,h*.56],[w*.5,h*.575],[w*.7,h*.56]],w*.05,'#c98a68',.5)}
  c.fillStyle=bump?'#b0b0b0':'#fbfbff';c.fillRect(0,top,w,h-top)
  for(let x=0;x<w;x+=w/40){c.fillStyle=bump?'#5c5c5c':'#d6d9e8';c.fillRect(x,top,w/110,h*.085)}
  folds(c,w,h,bump,[[[[0,.845],[.3,.86],[.6,.845],[1,.86]],1],[[[0,.885],[.35,.9],[.7,.885],[1,.9]],1.1],[[[.1,.93],[.45,.94],[.9,.925]],1]])
},512,1024,{scale:1.6,roughness:.72})
export function leg(body,s,side){
  const limb=hose(body,stocking(),{from:.12,to:1,rings:30,sides:16,round:.4,
    radius:[[.12,.15],[.3,.148],[.42,.13],[.5,.126],[.58,.118],[.7,.122],[.728,.112],[.735,.128],[.76,.13],[.86,.108],[.94,.108],[1,.115]],
    shape:(t,a)=>.045*Math.exp(-(((t-.64)/.09)**2))*Math.max(0,Math.cos(a+1.75))+.012*Math.exp(-(((t-.485)/.04)**2))*Math.max(0,Math.cos(a-1.4))+.005*Math.sin(t*150)*clamp((t-.82)/.05)})
  // Штанина: колышется книзу, край подвёрнут внутрь, изнутри темнее.
  const drape=(t,a)=>.02*clamp(t*3.2)*Math.sin(a*5+s)*clamp((t-.12)/.2)
  const short=hose(body,canvas(),{from:-.1,to:.4,rings:16,sides:28,round:.4,radius:[[-.102,.004],[-.085,.11],[-.05,.2],[0,.236],[.1,.242],[.25,.24],[.36,.252],[.4,.256]],shape:drape})
  const uv=short.tube.geometry.attributes.uv;for(let j=0;j<uv.count;j++)uv.setY(j,(uv.getY(j)-.6)/.5)
  const lining=hose(body,paint(0xaeb3cb,.9,0),{from:.3,to:.4,rings:3,sides:28,round:.4,radius:[[.3,.16],[.4,.255]],shape:drape});lining.tube.material.side=T.DoubleSide
  const hem=hose(body,paint(0xf7f8ff,.82,0),{from:.383,to:.408,rings:5,sides:28,round:.4,radius:[[.38,.25],[.387,.264],[.396,.27],[.404,.264],[.41,.248]],shape:drape})
  const parts=[limb,short,lining,hem]
  // Крокодил на левой штанине.
  let croc=null
  if(s<0){croc=group(body);surface(croc,patch('croc',lacoste),14,2,(u,v)=>{const p=(side?.5-u:u-.5)*.235,q=.155*(v-.5),t=side?.6:-.6,x=p*Math.cos(t)-q*Math.sin(t),y=p*Math.sin(t)+q*Math.cos(t),a=x/.262;return [.264*Math.sin(a),y,.264*Math.cos(a)]})}
  const badge=group(body)
  for(const z of [-1,1]){
    const swoosh=group(badge,0,0,.122*z);swoosh.rotation.y=z===1?0:pi
    surface(swoosh,patch('sock',c=>{
      c.fillStyle='#141422'
      c.fill(new Path2D('M72 48 C49 142 122 140 161 129 L364 71 L127 177 C37 215 5 125 72 48Z'))
    }),10,2,(u,v)=>[.15*(u-.5),.17*(v-.5),.007-.026*(2*u-1)**2])
  }
  return (a,b,d)=>{
    for(const p of parts)p.update(a,b,d)
    if(croc)short.seat(croc,.3,[.5,0,.87])
    limb.seat(badge,.79,[.1,0,1])
  }
}

// Пушистые тапочки с открытым носком. Общая сетка для обеих ног и второго игрока.
let slide
export function slipper(shoe){
  if(slide){shoe.add(slide.clone());return}
  slide=group(shoe)
  const mule=group(slide);mule.name='mule' // сам тапок отдельно от ноги: в добивающем ударе он слетает и надевается обратно
  const plush=paint(pink,.99,0),fibers=[0xff99bd,0xff78a4,0xffc7d7,0xf4789c,0xffabc3]
  // След стопы: пятка у́же, носок шире и чуть вздёрнут.
  const half=flow([[-1,.0],[-.96,.09],[-.82,.166],[-.5,.198],[0,.224],[.45,.266],[.78,.25],[.95,.15],[1,.0]]),lift=x=>.05*smooth((x-.35)/.65)
  const sole=surface(mule,plush,52,18,(u,v)=>{
    const a=2*pi*u,b=(v-.5)*pi,x=Math.sin(a)*Math.cos(b)**.55,z=Math.cos(a)>0?1:-1,edge=half(x)[0]*Math.abs(Math.cos(a))**.6
    return [.055+.47*x,.088+.078*Math.sin(b)+lift(x),z*edge*Math.cos(b)**.55*Number(Math.abs(Math.cos(a))>1e-6)]
  })
  pile(sole,5600,.05,fibers)
  // Стопа в носке: пятка, подъём и круглые пальцы одним телом.
  const top=flow([[-.33,.0],[-.3,.1],[-.2,.2],[-.08,.225],[.08,.16],[.24,.115],[.36,.1],[.44,.062],[.475,0]]),side=flow([[-.33,0],[-.3,.09],[-.2,.135],[0,.146],[.2,.172],[.34,.168],[.43,.115],[.475,0]])
  surface(slide,paint(white,.85,0),30,22,(u,v)=>{const x=lerp(-.33,.475,.5-.5*Math.cos(pi*u)),a=(v-.5)*2*pi*-1;return [x,.17+lift((x-.055)/.47)*.8+(Math.cos(a)>0?top(x)[0]:.05*clamp(top(x)[0]*12))*Math.cos(a),side(x)[0]*Math.sin(a)]})
  // Перемычка: пухлая подушка поверх стопы.
  const bridge=surface(mule,plush,18,36,(u,v)=>{
    const a=(.5-v)*pi*1.08,puff=Math.sin(pi*u)**.5,r=.055*puff
    return [.14+.37*(u-.5)*(1-.12*Math.cos(a)),.1+(.232+r-.05*u)*Math.cos(a),(.212+r*.75+.02*u)*Math.sin(a)]
  })
  pile(bridge,5200,.062,fibers)
}

// Пластинка на экране выбора. Этикетка читается с обеих сторон.
export function record(body,side){
  const disc=group(body)
  tube(disc,paint(0x1b1826,.31,.52),0,0,0,.373,.027,.373,56).rotation.x=pi/2
  for(const r of [.198,.251,.277,.323,.351])hoop(disc,0x443c59,0,0,.014,r,.003)
  tube(disc,0xd73175,0,0,.018,.166,.012,.166,36).rotation.x=pi/2
  const label=patch('artist',c=>{
    c.fillStyle='#fff9ef';c.font='italic 900 106px Arial';c.textAlign='center'
    c.fillText('SoAmI',192,144)
  })
  mesh(disc,new T.PlaneGeometry(.31,.16),label,0,.044,.026).scale.x=side?-1:1
  ball(disc,ink,0,-.026,.028,.021)
  return disc
}
