// Павел DHL и Юля Твикс: тело, одежда, волосы и обувь лепятся гладкими поверхностями, без коробок и труб.
// Боевых чисел здесь нет, только вид. Реквизит (забор, посылка, сумка) остался в portraits.js.
import {T,pi,clamp,smooth,group,mesh,paint,lit,texture,ball,box,hoop} from './model.js'
import {eye,brow,nose,mouth,ear,yell,mane,curve,dice} from './sculpt.js'

const lerp=T.MathUtils.lerp,bump=(x,at,wide)=>Math.exp(-(((x-at)/wide)**2))
export const skin=0xf2ab85
// Фигуры: Павел широк в плечах и подтянут, Юля в бёдрах шире, чем в плечах. Шею оба лепят сами.
export const figure={shoulder:[.455,.7],hips:.21,head:[1.5,.9],neck:0,hand:.86,shoe:.93,skin}
export const friendFigure={shoulder:[.42,.68],hips:.215,head:[1.49,.92],neck:0,hand:.7,shoe:.84,finger:1.05,slim:.88}
const ink=0x1b1a2c,white=0xfffaf0,red=0xc51a32,yellow=0xffc42c

// Плавная кривая через строки чисел: k идёт от 0 до 1 по всем строкам.
function spline(rows){
  const last=rows.length-1,width=Math.max(...rows.map(r=>r.length))
  return k=>{
    const s=clamp(k)*last,j=Math.min(last-1,Math.floor(s)),t=s-j,out=[]
    for(let c=0;c<width;c++){
      const b=rows[j][c]??0,d=rows[j+1][c]??0,a=j?rows[j-1][c]??0:2*b-d,e=j<last-1?rows[j+2][c]??0:2*d-b
      out.push(b+.5*t*(d-a+t*(2*a-5*b+4*d-e+t*(3*(b-d)+e-a))))
    }
    return out
  }
}
const P=new T.Vector3(),A=new T.Vector3(),B=new T.Vector3()
// Гладкая поверхность: point(u,v) даёт точку, u идёт слева направо, если смотреть снаружи, v вверх.
export function sheet(root,mat,n,m,point,uv=(u,v)=>[u,v]){
  const pos=[],nor=[],map=[],index=[],e=.002
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    const u=i/n,v=j/m,p=point(u,v),v0=Math.max(0,v-e),v1=Math.min(1,v+e)
    A.fromArray(point(u+e,v)).sub(P.fromArray(point(u-e,v)));B.fromArray(point(u,v1)).sub(P.fromArray(point(u,v0)))
    if(A.lengthSq()<1e-12){const w=v<.5?v+.02:v-.02;A.fromArray(point(u+e,w)).sub(P.fromArray(point(u-e,w)))}
    A.cross(B).normalize();pos.push(...p);nor.push(A.x,A.y,A.z);map.push(...uv(u,v,p))
    if(i<n&&j<m){const k=j*(n+1)+i;index.push(k,k+1,k+n+2,k,k+n+2,k+n+1)}
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('normal',new T.Float32BufferAttribute(nor,3));geo.setAttribute('uv',new T.Float32BufferAttribute(map,2));geo.setIndex(index)
  return mesh(root,geo,mat,0,0,0)
}
const cloth=(map,shine=.72)=>new T.MeshStandardMaterial({map,roughness:shine,metalness:0})
// Полосы вдоль рукава, носка или подошвы: [до какой доли, цвет].
const striped=new Map()
function bands(list,shine){
  const key=JSON.stringify(list)+shine
  if(!striped.has(key))striped.set(key,cloth(texture((c,w,h)=>{let from=0;for(const [to,col] of list){c.fillStyle='#'+new T.Color(col).getHexString();c.fillRect(0,h*(1-to),w,h*(to-from)+1);from=to}},8,512),shine))
  return striped.get(key)
}

// Рука или нога одной гладкой кривой. Место на ней: 0 плечо, 1 локоть, 2 кисть, посередине мягкий сгиб.
// Оболочка — это [от, до, радиус(место, угол)]: угол 0 смотрит наружу локтя или колена, пи — внутрь сгиба.
const d1=new T.Vector3(),d2=new T.Vector3(),q0=new T.Vector3(),q1=new T.Vector3(),TT=new T.Vector3(),NN=new T.Vector3(),PP=new T.Vector3()
export function limb(root,shells,{soft=.42,flex=.1,at:grow=.55}={}){
  const side=new T.Vector3(0,0,1),parts=shells.map(({mat,from,to,rings=16,sides=16,r})=>{
    const rest=[],turn=[],uv=[],index=[],h=.004
    for(let j=0;j<=rings;j++)for(let i=0;i<=sides;i++){
      const t=lerp(from,to,j/rings),a=2*pi*i/sides,R=r(t,a),slope=(r(t+h,a)-r(t-h,a))/(2*h)/.6,skew=(r(t,a+h)-r(t,a-h))/(2*h)/Math.max(.02,R)
      const c=Math.cos(a),s=Math.sin(a),l=Math.hypot(1,slope,skew)
      rest.push(t,R*c,R*s);turn.push((c+skew*s)/l,(s-skew*c)/l,-slope/l);uv.push(i/sides,j/rings)
      if(i<sides&&j<rings){const k=j*(sides+1)+i;index.push(k,k+sides+2,k+1,k,k+sides+1,k+sides+2)}
    }
    const geo=new T.BufferGeometry(),n=rest.length/3;geo.setAttribute('position',new T.BufferAttribute(new Float32Array(n*3),3));geo.setAttribute('normal',new T.BufferAttribute(new Float32Array(n*3),3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(index)
    const m=mesh(root,geo,mat,0,0,0);m.frustumCulled=false
    return {geo,rest:new Float32Array(rest),turn:new Float32Array(turn),row:sides+1}
  })
  let bent=0
  // Ставит PP, TT, NN для места t.
  const frame=(a,b,c,t)=>{
    if(t<=1-soft){PP.copy(b).sub(a).multiplyScalar(t).add(a);TT.copy(d1)}
    else if(t>=1+soft){PP.copy(c).sub(b).multiplyScalar(t-1).add(b);TT.copy(d2)}
    else{
      const u=(t-1+soft)/(2*soft);q0.lerpVectors(b,a,soft);q1.lerpVectors(b,c,soft)
      PP.copy(q0).multiplyScalar((1-u)**2).addScaledVector(b,2*u*(1-u)).addScaledVector(q1,u*u);TT.copy(d1).lerp(d2,u).normalize()
    }
    NN.crossVectors(TT,side).normalize()
  }
  const set=(a,b,c)=>{
    d1.subVectors(b,a).normalize();d2.subVectors(c,b).normalize();P.crossVectors(d1,d2);bent=P.length()*.5+(1-d1.dot(d2))*.25
    if(P.lengthSq()>1e-4)side.copy(P).normalize()
    else{side.addScaledVector(d1,-side.dot(d1));if(side.lengthSq()<1e-4)side.set(-d1.y,d1.x,.01);side.normalize()}
    for(const {geo,rest,turn,row} of parts){
      const {position,normal}=geo.attributes,p=position.array,n=normal.array,{x:sx,y:sy,z:sz}=side
      for(let k=0;k<rest.length;){
        const t=rest[k];frame(a,b,c,t)
        const {x:px,y:py,z:pz}=PP,{x:nx,y:ny,z:nz}=NN,{x:tx,y:ty,z:tz}=TT,swell=1+flex*bent*bump(t,grow,.3),pinch=swell*(1-.3*bent*bump(t,1,.3))
        for(let i=0;i<row;i++,k+=3){
          const u=rest[k+1],x=u*(u<0?pinch:swell),y=rest[k+2]*swell,e=turn[k],f=turn[k+1],g=turn[k+2]
          p[k]=px+nx*x+sx*y;p[k+1]=py+ny*x+sy*y;p[k+2]=pz+nz*x+sz*y
          n[k]=nx*e+sx*f+tx*g;n[k+1]=ny*e+sy*f+ty*g;n[k+2]=nz*e+sz*f+tz*g
        }
      }
      position.needsUpdate=normal.needsUpdate=true
    }
  }
  set.at=(a,b,c,t)=>{frame(a,b,c,t);return PP}
  set.dir=TT
  return set
}
// Радиус по точкам [место, радиус], плавно.
const radius=(...points)=>{
  const f=spline(points.map(p=>p.slice())),n=300,table=Array.from({length:n+1},(_,k)=>f(k/n)),from=points[0][0],to=points.at(-1)[0]
  return t=>{if(t<=from)return points[0][1];if(t>=to)return points.at(-1)[1];let a=0,b=n;while(b-a>1){const m=(a+b)>>1;table[m][0]<=t?a=m:b=m}const [x,y]=table[a],[z,w]=table[b];return lerp(y,w,(t-x)/(z-x||1))}
}

// ———————————————————————— Голова Павла ————————————————————————
const skull=spline([[-.57,0,0,.11],[-.552,.13,.125,.115],[-.495,.25,.235,.09],[-.4,.352,.345,.05],[-.27,.42,.425,.018],[-.1,.458,.47,0],[.08,.47,.486,-.002],[.24,.46,.482,-.006],[.37,.42,.438,-.01],[.475,.335,.35,-.012],[.55,.21,.22,-.012],[.582,0,0,-.012]])
const ladder=Array.from({length:241},(_,k)=>skull(k/240))
function skullAt(y){let a=0,b=240;while(b-a>1){const m=(a+b)>>1;ladder[m][0]<=y?a=m:b=m}const p=ladder[a],q=ladder[b],t=clamp((y-p[0])/(q[0]-p[0]||1));return p.map((v,k)=>lerp(v,q[k],t))}
// Рельеф лица: скулы от улыбки, подбородок с ямочкой, надбровья, глазницы, виски.
function relief(x,y){
  const a=Math.abs(x)
  return .03*bump(a,.27,.1)*bump(y,-.1,.1)+.032*bump(a,.05,.11)*bump(y,-.45,.075)-.012*bump(a,0,.02)*bump(y,-.455,.05)
    +.016*bump(a,.17,.14)*bump(y,.15,.045)-.016*bump(a,.42,.07)*bump(y,.2,.12)-.012*bump(y,-.33,.04)*bump(a,.1,.12)
}
const face=(x,y,out=0)=>{const [,w,d,z]=skullAt(y);return [x,y,z+d*Math.sqrt(Math.max(0,1-(x/w)**2))+relief(x,y)+out]}
// Где начинаются волосы: ровный лоб, угол у виска, бачок, дуга над ухом и линия на шее.
const edge=spline([[.375],[.385],[.37],[.27],[.02],[-.1],[.1],[-.02],[-.22],[-.28],[-.29]])
const hairline=a=>edge(Math.abs(a)/pi)[0]
let headSkin
// Кожа с румянцем, тенью щетины и плавным переходом стрижки: от кожи у уха до тёмных волос наверху.
function complexion(){
  return headSkin??=new T.MeshStandardMaterial({roughness:.52,metalness:0,map:texture((c,w,h)=>{
    const img=c.createImageData(w,h),base=new T.Color(skin),mix=new T.Color(),hot=new T.Color(0xe87a5c),shadeOf=new T.Color(0xb98468),hair=new T.Color(0x3c281f),rand=dice(311)
    const css=col=>col.clone().convertLinearToSRGB?.()??col
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const a=(i/w-.5)*2*pi,y=.58-1.15*j/h,front=Math.max(0,Math.cos(a)),x=Math.sin(a)*.46,b=Math.abs(x)
      mix.copy(base).lerp(hot,front*(.34*bump(b,.27,.11)*bump(y,-.12,.1)+.16*bump(b,0,.09)*bump(y,-.1,.07))+.12*bump(y,.0,.12)*bump(Math.abs(a),1.57,.25))
      const jaw=front>.05?smooth((-.2-y)/.12)*(1-.6*bump(b,0,.13)*bump(y,-.25,.08))+.6*bump(y,-.175,.03)*smooth((.2-b)/.08):smooth((-.12-y)/.2)*.4
      mix.lerp(shadeOf,.3*jaw)
      const line=hairline(a),away=clamp((Math.abs(a)-.8)/.35),k=lerp(smooth((y-line)/.03),smooth((y-line)/.36)*.94+.06*smooth((y-line)/.02),away)
      mix.lerp(hair,k*(.86+.14*rand()))
      const o=4*(j*w+i),s=css(mix);img.data[o]=255*s.r;img.data[o+1]=255*s.g;img.data[o+2]=255*s.b;img.data[o+3]=255
    }
    c.putImageData(img,0,0)
    // Короткие волоски на выбритых висках и затылке.
    for(let k=0;k<9000;k++){
      const a=(rand()-.5)*2*pi,line=hairline(a),y=line+rand()**1.4*.5;if(y>.5)continue
      const X=(a/(2*pi)+.5)*w,Y=(.58-y)/1.15*h;c.strokeStyle=rand()<.7?'#2a1a14':'#7a5744';c.globalAlpha=.1+.4*smooth((y-line)/.3);c.lineWidth=1
      c.beginPath();c.moveTo(X,Y);c.lineTo(X+(a>0?-1:1)*2*rand(),Y+3+3*rand());c.stroke()
    }
  },1024,512)})
}
// Волосы сверху: короткие, широкими прядями зачёсаны от макушки вперёд, чёлка чуть приподнята.
function crop(head){
  const C=[0,.07,-.012],R=[.462,.512,.478],dir=new T.Vector3(),rand=dice(53),m=mane(),dark=0x2b1b14,mid=0x3f2a1f,tip=0x5c4131
  const land=(p,up)=>{dir.set(...p.map((x,k)=>(x-C[k])/R[k])).normalize();return dir.toArray().map((x,k)=>C[k]+x*(R[k]+up))}
  const rim=a=>1.03-.07*Math.max(0,Math.cos(a)),spot=(a,t,up=0)=>land([R[0]*Math.sin(t)*Math.sin(a),C[1]+R[1]*Math.cos(t),C[2]+R[2]*Math.sin(t)*Math.cos(a)],up)
  m.cap((u,v)=>{const a=(u-.5)*2*pi,t=(1-v)*rim(a);return spot(a,t,.036*smooth((1-t/rim(a))*4)-.004)},[dark,dark,mid],56,12)
  const lock=(points,r,flat=.42)=>m.lock({points,r,flat,colors:[dark,mid,tip],rings:14,sides:9,tip:.04,root:.45,centre:[0,-.02,-.05]})
  // Затылок: от макушки вниз.
  for(let j=0;j<15;j++){const a=pi+(j-7)*.3,k=.9+.2*rand(),at=(t,up)=>spot(a+.12*(t-.4),t,up);lock([at(.22,.02),at(.5,.05),at(.8*k,.058),at(1.12*k,.022)],.068*k)}
  // Верх рядами: каждый следующий ряд ближе ко лбу и ложится под кончики предыдущего.
  const side=(x,z)=>{const y=1-(x/R[0])**2-(z/R[2])**2;return [x,C[1]+R[1]*Math.sqrt(Math.max(.02,y)),C[2]+z]}
  for(const [z0,wide,n,full] of [[.17,.37,9,.27],[.0,.41,10,.33],[-.17,.4,9,.36],[-.3,.3,6,.36]])for(let j=0;j<n;j++){
    const f=(j+.5)/n*2-1,x=f*wide+.025*(rand()-.5),k=.88+.26*rand(),z=z0-.1*f*f+.05*(rand()-.5),drift=.05+.07*(rand()-.5),steep=smooth((Math.abs(f)-.6)/.4)
    // Стрижка короткая: прядь кончается у линии роста волос.
    let long=full;while(long>.1&&side(x*1.12,z+long*k)[1]<.24-.06*steep)long-=.01
    const at=(d,up)=>land(side(Math.max(-.45,Math.min(.45,x*(1+.12*d/long)+drift*d)),Math.min(.44,z+d)),up),end=at(long*k,.075-.02*steep);if(z0>.1)end[1]+=.035*(1-steep)
    lock([at(-.04,.0),at(long*.3,.045),at(long*.68*k,.07-.02*steep),end],(.064-.008*steep)*k)
  }
  // Нормали тянем наружу от головы: пряди освещены как одна шапка. Контровой свет на тёмных волосах слабее: иначе у второго игрока они синеют.
  const hair=m.build(head),{position,normal}=hair.geometry.attributes,n=new T.Vector3(),out=new T.Vector3()
  for(let j=0;j<position.count;j++){out.fromBufferAttribute(position,j).sub(P.set(0,-.02,-.02)).normalize();n.fromBufferAttribute(normal,j).lerp(out,.62).normalize();normal.setXYZ(j,n.x,n.y,n.z)}
  hair.material=matte??=Object.assign(new T.MeshStandardMaterial({map:hair.material.map,vertexColors:true,side:T.DoubleSide,roughness:1,metalness:0,emissive:0x2a1a12,emissiveIntensity:.35}),{userData:{rim:.16}})
  return hair
}
let matte
export function head(root){
  sheet(root,complexion(),72,54,(u,v)=>{
    const a=(u-.5)*2*pi,[y,w,d,z]=skullAt(lerp(-.57,.582,.5-.5*Math.cos(pi*v))),x=w*Math.sin(a),c=Math.cos(a)
    return [x,y,z+d*c+(c>0?relief(x,y)*smooth(c*3):-.05*bump(y,-.36,.17)*c*c)]
  },(u,v,p)=>[u,(p[1]+.57)/1.15])
  root.userData.face=face
  const eyes=root.userData.eyes=[],brows=root.userData.brows=[],dark=0x3a261e,tone=paint(skin,.52,0)
  for(const s of [-1,1]){
    ear(root,tone,s,.468,-.035,-.01,1.14)
    eyes.push(eye(root,(x,y,o)=>face(x,y,o-.017),s,{x:.182,y:.022,turn:.36,w:.122,h:.098,open:.66,low:.6,tilt:.08,skin,lid:0xf0a780,iris:0x6d7258,size:.066,px:.004,lash:.01}))
    const hinge=group(root,s*.2,.17,0);brows.push(hinge)
    brow(hinge,(x,y,o)=>{const p=face(x,y+.17,o+.008);return [p[0]-s*.2,y,p[2]]},s,{col:dark,from:[.068,-.022],peak:[.24,.026],to:[.35,-.03],thick:.036,depth:.026})
  }
  nose(root,face,tone,{top:.05,end:-.16,tip:.112,wide:.094,bridge:.014,round:.058})
  mouth(root,face,{y:-.212,w:.232,curve:.058,gap:.092,teeth:.062,upper:.018,lower:.028,bow:.003,lips:0xc06a5e,inner:0x5a1f2b})
  // Ямочки в уголках улыбки.
  for(const s of [-1,1])curve(root.userData.mouth,0xd98a69,[[s*.247,-.128],[s*.262,-.155],[s*.256,-.185]].map(([x,y])=>face(x,y,-.004)),.007)
  yell(root,face,{y:-.255,w:.142,h:.122,lips:0xc06a5e})
  return {hair:crop(root)}
}

// ———————————————————————— Форма Павла ————————————————————————
// y, полуширина, вперёд, назад, сдвиг. Плечи широкие, талия узкая, низ футболки чуть расходится.
const chest=spline([[-.05,.35,.255,.24,.0],[.03,.385,.29,.272,0],[.1,.398,.3,.276,.0],[.2,.378,.28,.255,.004],[.33,.4,.292,.262,.008],[.5,.452,.33,.282,.01],[.64,.482,.335,.295,.004],[.75,.462,.29,.285,-.012],[.84,.375,.232,.255,-.024],[.91,.265,.196,.216,-.02],[.95,.205,.182,.188,-.01]])
function shirtPoint(a,v){
  const [y,w,front,back,z]=chest(v),s=Math.sin(a),c=Math.cos(a),sag=smooth((.42-y)/.4)
  let x=w*Math.sign(s)*Math.abs(s)**.92,d=c>0?front*c**.86:-back*(-c)**.86
  if(c>0)d+=.034*bump(Math.abs(x),.19,.13)*bump(y,.58,.11)*c-.012*bump(x,0,.045)*bump(y,.6,.12)
  else d-=.03*bump(Math.abs(x),.22,.13)*bump(y,.62,.14)*-c
  // Складки у пояса и от подмышек.
  const fold=.013*Math.sin(a*7+y*9)*sag+.009*Math.sin(a*11-y*14)*sag+.01*Math.sin(y*30+Math.abs(s)*5)*bump(Math.abs(s),.85,.2)*bump(y,.42,.16)
  return [x*(1+fold*1.4),y,z+d*(1+fold*2.4)]
}
let jersey
const WIDE=1.12,LOW=-.08,TALL=1.05
function shirtMap(){
  return jersey??=cloth(texture((c,W,H)=>{
    const half=W/2,X=(x,back)=>(back?half:0)+(x/WIDE+.5)*half,Y=y=>(1-(y-LOW)/TALL)*H,k=half/WIDE
    c.fillStyle='#fffaf0';c.fillRect(0,0,W,H)
    // Мягкая тень под грудью, у подмышек и к поясу: ткань не плоская.
    const dim=(x,y,r,col)=>{const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'#c9b8c800');c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)}
    for(const back of [0,1]){c.save();c.beginPath();c.rect(back*half,0,half,H);c.clip()
      for(const s of [-1,1])dim(X(s*.5,back),Y(.5),.3*k,'#a997b84a')
      const g=c.createLinearGradient(0,Y(.22),0,Y(-.06));g.addColorStop(0,'#b9a8c400');g.addColorStop(1,'#a997b85a');c.fillStyle=g;c.fillRect(back*half,Y(.22),half,H)
      // Красная вставка сбоку сужается к талии, жёлтая кокетка на плечах.
      for(const s of [-1,1]){c.fillStyle='#c51a32';c.beginPath();const p=[[.56,.6],[.43,.56],[.385,.3],[.37,.1],[.38,-.08],[.56,-.08]];p.forEach(([x,y],j)=>c[j?'lineTo':'moveTo'](X(s*x,back),Y(y)));c.closePath();c.fill()
        c.strokeStyle='#ffc42c';c.lineWidth=.016*k;c.beginPath();p.slice(0,5).forEach(([x,y],j)=>c[j?'lineTo':'moveTo'](X(s*(x-.018),back),Y(y)));c.stroke()}
      c.fillStyle='#ffc42c';c.beginPath();c.moveTo(X(-.6,back),Y(.72));c.quadraticCurveTo(X(0,back),Y(back?.8:.86),X(.6,back),Y(.72));c.lineTo(X(.6,back),0);c.lineTo(X(-.6,back),0);c.fill()
      c.strokeStyle='#c51a32';c.lineWidth=.014*k;c.beginPath();c.moveTo(X(-.6,back),Y(.705));c.quadraticCurveTo(X(0,back),Y(back?.785:.845),X(.6,back),Y(.705));c.stroke()
      c.restore()}
    const mark=(x,y,size,back)=>{const m=X(x,back),n=Y(y),u=size*k;c.fillStyle='#cc0026';c.font=`italic 1000 ${u}px Arial`;c.textAlign='center';c.textBaseline='middle';c.fillText('DHL',m,n,u*2.3)
      for(let j=0;j<3;j++)for(const s of [-1,1])c.fillRect(m+s*u*1.52-u*.36-j*u*.03,n+u*(.02+.13*j),u*.72,u*.075)}
    mark(0,.47,.2,0);mark(0,.52,.23,1)
    c.fillStyle='#1b1a2c';c.textAlign='center';c.font=`bold ${.078*k}px Arial`;c.fillText('Deutsche Post',X(-.0,0),Y(.665),.5*k)
    c.font=`900 ${.12*k}px Arial`;c.fillText('ПАВЕЛ',X(0,1),Y(.3),.52*k)
  },2048,1024),.78)
}
// Ткань с надписями: перед и спина отдельно, чтобы буквы не отзеркалились у второго игрока.
function shirt(waist,side){
  for(const back of [0,1])sheet(waist,shirtMap(),36,40,(u,v)=>shirtPoint((u-.5)*pi+back*pi,v),(u,v,[x,y])=>[((x/WIDE)*((back?-1:1)*(side?-1:1))+.5)*.5+back*.5,(y-LOW)/TALL])
}
const tee=radius([-.42,.0],[-.4,.075],[-.33,.142],[-.2,.186],[0,.204],[.25,.198],[.46,.196],[.64,.214],[.665,.212],[.675,.15])
const armR=radius([.3,.128],[.6,.138],[.85,.122],[1,.118],[1.2,.142],[1.38,.143],[1.62,.112],[1.84,.09],[2.05,.092])
export function arm(root,near){
  const wrap=(t,a)=>armR(t)+.007,shells=[
    {mat:paint(skin,.52,0),from:.42,to:2.04,rings:22,sides:16,r:(t,a)=>armR(t)*(1+.07*Math.cos(a+pi)*bump(t,.62,.25)+.06*Math.cos(2*a)*bump(t,1.3,.3))},
    {mat:bands([[.755,white],[.79,red],[.82,white],[1,yellow]],.78),from:-.42,to:.675,rings:26,sides:20,r:(t,a)=>tee(t)*(1+.03*Math.sin(3*a+t*9)*smooth(t*3))},
    near?{mat:paint(0x15161a,.5,0),from:1.66,to:1.79,rings:4,sides:16,r:(t,a)=>wrap(t,a)+.006}:{mat:bands([[.33,red],[.66,white],[1,red]],.8),from:1.6,to:1.8,rings:6,sides:16,r:t=>wrap(t)+.012*Math.sin(clamp((t-1.6)/.2)*pi)**.5}]
  const set=limb(root,shells,{flex:.16})
  if(!near)return set
  const watch=group(root);box(watch,0x15161a,0,0,.004,.15,.15,.05,.024);box(watch,lit(0x7fe0ff),0,0,.03,.105,.105,.008,.003)
  const out=new T.Vector3(),along=new T.Vector3()
  return (a,b,c)=>{
    set(a,b,c);watch.position.copy(set.at(a,b,c,1.725));along.copy(set.dir)
    out.set(-.25,.2,1).addScaledVector(along,-out.dot(along)).normalize();watch.position.addScaledVector(out,.112)
    M.makeBasis(P.crossVectors(along,out).normalize(),along,out);watch.quaternion.setFromRotationMatrix(M)
  }
}
const M=new T.Matrix4()
const shortR=radius([-.24,.0],[-.225,.08],[-.17,.155],[-.06,.21],[.1,.234],[.4,.23],[.66,.232],[.86,.25],[.885,.248],[.895,.17])
const legR=radius([.7,.158],[.9,.142],[1,.14],[1.14,.138],[1.34,.158],[1.5,.142],[1.72,.106],[1.9,.094],[2.04,.1])
const legSkin=(t,a)=>legR(t)+.016*Math.max(0,Math.cos(a))**3*bump(t,1,.1)+.034*Math.max(0,-Math.cos(a))**1.4*bump(t,1.33,.17)
export function leg(root){
  return limb(root,[
    {mat:paint(skin,.52,0),from:.72,to:1.62,rings:18,sides:18,r:legSkin},
    {mat:bands([[.86,ink],[.9,yellow],[.925,ink],[1,ink]],.74),from:-.24,to:.895,rings:28,sides:22,r:(t,a)=>shortR(t)*(1+.03*Math.sin(3*a+t*7)*smooth((t-.1)*2)+.05*bump(t,.86,.05)*Math.sin(2*a+1))},
    // Носок собран гармошкой у щиколотки, резинка с полосками.
    {mat:bands([[.12,white],[.19,red],[.26,white],[.33,yellow],[1,white]],.86),from:1.4,to:2.06,rings:30,sides:18,r:(t,a)=>legSkin(t,a)+.012+.01*bump(t,1.43,.04)-.03*bump(t,1.39,.012)+.007*Math.sin(t*62+Math.sin(a)*1.4)*smooth((t-1.68)/.1)}
  ],{soft:.4,flex:.05,at:1.3})
}
// Кроссовок: толстая изогнутая подошва, мягкий верх, язычок, шнурки, три полоски и петля на пятке.
const lift=x=>.055*smooth((x-.14)/.28)**1.4+.018*smooth((-.2-x)/.12)
const solid=spline([[-.35,0],[-.345,.075],[-.31,.13],[-.22,.158],[-.08,.156],[.08,.172],[.22,.187],[.33,.168],[.4,.11],[.428,.055],[.434,0]])
const tall=spline([[-.3,.07],[-.32,.24],[-.24,.29],[-.1,.3],[.02,.278],[.12,.222],[.23,.165],[.33,.125],[.4,.07],[.425,0]])
export function shoe(root,{stripe=red,line=yellow,tread:base=0x14151f}={}){
  const rows=[[0,.9],[.012,.97],[.04,1.02],[.085,1.035],[.115,1.01],[.125,.93]]
  const half=Array.from({length:101},(_,k)=>solid(k/100)),wide=x=>{let j=0;while(j<99&&half[j+1][0]<x)j++;const [a,b]=half[j],[c,d]=half[j+1];return lerp(b,d,clamp((x-a)/(c-a||1)))}
  const tread=spline(rows)
  sheet(root,bands([[.22,base],[.5,0xfffdf6],[.68,line],[1,0xfffdf6]],.6),56,12,(u,v)=>{
    const [y,k]=tread(v),a=2*pi*u,e=.5-.5*Math.cos(a),x0=lerp(-.35,.434,e),z=wide(x0)*Math.sign(Math.sin(a)),x=.042+(x0-.042)*k
    return [x,y+lift(x),z*k]
  })
  const high=Array.from({length:101},(_,k)=>tall(k/100)),roof=x=>{let j=1;while(j<99&&high[j+1][0]<x)j++;const [a,b]=high[j],[c,d]=high[j+1];return lerp(b,d,clamp((x-a)/(c-a||1)))}
  const upper=(k,q,out=0)=>{ // k — вдоль, от пятки к носку; q — поперёк через верх
    const x=lerp(-.332,.418,.5-.5*Math.cos(pi*k)),a=pi*q,c=Math.cos(a),s=Math.max(0,Math.sin(a)),w=wide(x)*.985,h=roof(x),end=Math.sqrt(Math.sin(pi*clamp(k)))
    return [x-.02*s*smooth((-.2-x)/.1),.1+lift(x)+(h+out-.02)*s**.72*Math.max(.25,end),Math.sign(c)*Math.abs(c)**.8*(w+out)*(1-.24*s*bump(x,-.1,.22))]
  }
  sheet(root,paint(0xfffdf6,.55,0),20,30,(u,v)=>upper(v,1-u))
  const patch=(mat,k0,k1,q0,q1,out,n=6,m=6,skew=0)=>sheet(root,mat,n,m,(u,v)=>upper(lerp(k0,k1,v)+skew*(u-.5),lerp(q1,q0,u),out))
  for(const [q0,q1,d] of [[.1,.36,1],[.64,.9,-1]])for(let j=0;j<3;j++)patch(paint(stripe,.5,0),.44+j*.062,.475+j*.062,q0,q1,.006,8,2,d*.1)
  patch(paint(stripe,.5,0),.03,.16,.24,.76,.008,12,5);patch(paint(0xf0e9da,.6,0),.8,.985,.06,.94,.005,18,6)
  patch(paint(0xffe9a8,.7,0),.4,.68,.4,.6,.004,8,8)
  for(let j=0;j<4;j++){const k=.44+j*.058;curve(root,stripe,[.37,.44,.5,.56,.63].map((q,n)=>upper(k+(n%2?.006:0),q,.012)),.0125)}
  for(const s of [-1,1])curve(root,stripe,[upper(.43,.5,.02),upper(.42,.5+s*.1,.045),upper(.46,.5+s*.17,.02),upper(.44,.5+s*.03,.02)],.011)
  // Мягкий край вокруг щиколотки и тёмная подкладка.
  const rim=hoop(root,paint(0xfffdf6,.7,0),-.105,.365,0,.118,.036);rim.rotation.set(pi/2,.16,0);rim.scale.set(1.12,.98,1)
  ball(root,ink,-.105,.36,0,.12,.03,.108)
  const pull=curve(root,line,[[-.265,.3,0],[-.32,.4,0],[-.275,.42,0]],.02);pull.scale.z=1.6
}
export function outfit(waist,head,side,color,extras){
  shirt(waist,side)
  const {hair}=headOf(head)
  // Шея, ворот резинкой, пояс и шорты.
  sheet(waist,paint(skin,.52,0),24,8,(u,v)=>{const a=(u-.5)*2*pi,r=lerp(.19,.172,smooth(v*2));return [r*Math.sin(a),lerp(.86,1.14,v),lerp(-.012,.035,v)+r*Math.cos(a)]})
  const ring=(y,w,d,z,thick,mat)=>{const o=hoop(waist,mat,0,y,z,1,thick);o.rotation.x=pi/2;o.scale.set(w,d,.22);return o}
  const collar=hoop(waist,paint(red,.8,0),0,.945,-.008,.2,.024);collar.rotation.x=pi/2-.1;collar.scale.set(1,.92,1.5)
  sheet(waist,paint(ink,.74,0),44,18,(u,v)=>{const a=(u-.5)*2*pi,b=lerp(-1,.24,v)*pi/2,k=Math.cos(b)**.55;return [.402*k*Math.sin(a),-.05+.285*Math.sin(b),.306*k*Math.cos(a)]})
  const belt=(y0,y1,out,mat)=>sheet(waist,mat,44,6,(u,v)=>{const a=(u-.5)*2*pi,b=Math.sin(pi*v)**.4*out;return [(.385+b)*Math.sin(a),lerp(y0,y1,v),(.288+b)*Math.cos(a)]})
  belt(-.03,.075,.03,paint(0x24222f,.5,.1));belt(.0,.045,.037,lit(color))
  for(const s of [-1,1])curve(waist,white,[[s*.02,-.02,.315],[s*.05,-.12,.335],[s*.075,-.22,.318+.01*s]],.0125)
  // Сканер посылок в кобуре на ближнем бедре.
  const gun=group(waist,-.445,-.075,.12);gun.rotation.set(-.12,-.95,.1);gun.scale.setScalar(.92)
  box(gun,0x191a24,0,-.02,0,.24,.33,.13,.06);box(gun,yellow,0,.13,0,.262,.07,.15,.032);box(gun,0x2c2e3b,0,.24,0,.2,.2,.12,.045)
  box(gun,lit(0x49d27a),0,.255,.058,.14,.11,.012,.005);box(gun,0x15161a,0,.245,.065,.1,.012,.004);box(gun,0x15161a,-.02,.275,.065,.06,.012,.004)
  ball(gun,0x15161a,.065,.36,-.02,.016,.06);ball(gun,red,0,-.06,.066,.03,.03,.012)
  return {...extras,hair}
}
const headOf=head

// ———————————————————————— Юля Твикс ————————————————————————
// Дутая жёлтая куртка, тёмные брюки по фигуре, вишнёвые манжеты. Голова, хвост и сумка в portraits.js.
const berry=0xa11149,gold=0xffb629
const coat=spline([[.17,.37,.31,.3,0],[.2,.42,.35,.33,0],[.3,.45,.385,.34,.01],[.42,.46,.41,.335,.02],[.55,.48,.44,.33,.03],[.68,.475,.4,.32,.02],[.79,.42,.3,.3,-.005],[.87,.29,.21,.225,-.012],[.92,.2,.17,.18,-.005]])
const coatPoint=(a,v,out=0)=>{const [y,w,front,back,z]=coat(v),c=Math.cos(a),s=Math.sin(a),puff=1+.035*Math.abs(Math.sin(v*pi*5))**.7+out;return [w*s*puff,y,z+(c>0?front:back)*c*puff]}
const trousers=spline([[-.36,0,0,0],[-.35,.2,.16,-.01],[-.28,.37,.28,-.025],[-.14,.455,.345,-.03],[-.02,.44,.33,-.02],[.1,.375,.285,0],[.2,.335,.265,.01],[.26,.33,.262,.01]])
export function friend(waist,color){
  sheet(waist,paint(ink,.62,0),44,26,(u,v)=>{const a=(u-.5)*2*pi,[y,w,d,z]=trousers(v);return [w*Math.sin(a),y,z+d*Math.cos(a)]})
  sheet(waist,paint(berry,.7,0),40,6,(u,v)=>{const a=(u-.5)*2*pi,w=lerp(.352,.345,v);return [w*Math.sin(a),lerp(.09,.27,v),.008+w*.79*Math.cos(a)]})
  sheet(waist,lit(color),40,3,(u,v)=>{const a=(u-.5)*2*pi,w=.372+.012*Math.sin(pi*v);return [w*Math.sin(a),lerp(.045,.095,v),.0+w*.775*Math.cos(a)]})
  sheet(waist,paint(gold,.45,0),48,44,(u,v)=>coatPoint((u-.5)*2*pi,v))
  sheet(waist,paint(0xf8ac82,.52,0),20,6,(u,v)=>{const a=(u-.5)*2*pi,r=lerp(.158,.145,v);return [r*Math.sin(a),lerp(.84,1.12,v),lerp(-.005,.03,v)+r*Math.cos(a)]})
  const collar=hoop(waist,paint(0xffc95a,.5,0),0,.92,-.004,.185,.045);collar.rotation.x=pi/2-.14;collar.scale.set(1,.95,1.5)
  // Молния и ремень сумки идут по куртке, а не сквозь неё.
  curve(waist,0x601930,Array.from({length:9},(_,k)=>coatPoint(0,.06+k*.1,.012)),.016);ball(waist,0xffe08a,...coatPoint(0,.8,.05),.022,.04,.016)
  curve(waist,0x47202a,Array.from({length:12},(_,k)=>coatPoint(lerp(.72,-1.35,k/11),lerp(.93,.02,k/11),.035)),.034)
}
const downR=radius([-.42,.0],[-.4,.08],[-.32,.145],[-.18,.188],[0,.2],[.4,.182],[.95,.176],[1.4,.172],[1.78,.15],[1.9,.118])
export const friendArm=root=>limb(root,[
  {mat:paint(0xffae24,.45,0),from:-.42,to:1.88,rings:52,sides:18,r:t=>downR(t)*(1+.075*Math.abs(Math.sin(t*pi*2.6))**.7*smooth((t+.3)*4))},
  {mat:paint(berry,.75,0),from:1.8,to:2.02,rings:8,sides:16,r:t=>.112+.012*Math.sin(clamp((t-1.8)/.22)*pi)}],{flex:.03})
const slimR=radius([-.22,.0],[-.2,.1],[-.13,.18],[0,.228],[.25,.226],[.6,.19],[.92,.15],[1.05,.144],[1.34,.152],[1.6,.128],[1.86,.105],[1.9,.104])
export const friendLeg=root=>limb(root,[
  {mat:paint(ink,.62,0),from:-.22,to:1.86,rings:40,sides:20,r:(t,a)=>slimR(t)+.02*Math.max(0,-Math.cos(a))*bump(t,1.33,.18)+.012*Math.max(0,Math.cos(a))**3*bump(t,1,.1)},
  {mat:bands([[.3,berry],[.55,yellow],[1,berry]],.8),from:1.76,to:2.06,rings:10,sides:18,r:t=>.114+.012*Math.sin(clamp((t-1.76)/.1)*pi)}],{soft:.4,flex:.03,at:1.3})
