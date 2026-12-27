// Павел DHL и Юля Твикс: тело, одежда, волосы и обувь лепятся гладкими поверхностями, без коробок и труб.
// Боевых чисел здесь нет, только вид. Реквизит (забор, посылка, сумка) остался в portraits.js.
import {T,pi,clamp,smooth,group,mesh,paint,lit,texture,ball,box,tube,hoop} from './model.js'
import {eye,brow,mouth,ear,yell,curve,dice} from './sculpt.js'

const lerp=T.MathUtils.lerp,bump=(x,at,wide)=>Math.exp(-(((x-at)/wide)**2))
export const skin=0xf8bd9e
// Фигуры: Павел широк в плечах и подтянут, Юля в бёдрах шире, чем в плечах. Шею оба лепят сами.
export const figure={shoulder:[.455,.7],hips:.21,head:[1.5,.9],neck:0,hand:.86,shoe:.93,skin,nail:0xffdccb}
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

// Рука или нога одной гладкой кривой. Место на ней: 0 плечо, 1 локоть, 2 кисть, посередине мягкий сгиб. Меньше нуля — корень: он уходит внутрь тела, к точке root.
// Оболочка — это [от, до, радиус(место, угол)]: угол 0 смотрит наружу локтя или колена, пи — внутрь сгиба.
const d0=new T.Vector3(),d1=new T.Vector3(),d2=new T.Vector3(),q0=new T.Vector3(),q1=new T.Vector3(),TT=new T.Vector3(),NN=new T.Vector3(),SS=new T.Vector3(),PP=new T.Vector3(),turnTo=new T.Quaternion()
export function limb(root,shells,{soft=.42,flex=.1,at:grow=.55,joint=.3}={}){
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
  let bent=0,rooted=false,bone=1
  // Ставит PP, TT, NN, SS для места t.
  const frame=(a,b,c,t)=>{
    SS.copy(side)
    if(rooted&&t<joint){
      // Сустав: ось из глубины тела плавно поворачивает в плечо, поэтому рукав не торчит за спиной шаром.
      if(t<=-joint){PP.copy(a).addScaledVector(d0,t*bone);TT.copy(d0)}
      else{
        const u=(t+joint)/(2*joint);q0.copy(a).addScaledVector(d0,-joint*bone);q1.copy(a).addScaledVector(d1,joint*bone)
        PP.copy(q0).multiplyScalar((1-u)**2).addScaledVector(a,2*u*(1-u)).addScaledVector(q1,u*u);TT.copy(d0).lerp(d1,u).normalize()
      }
      turnTo.setFromUnitVectors(d1,TT);NN.crossVectors(d1,side).normalize().applyQuaternion(turnTo);SS.applyQuaternion(turnTo);return
    }
    if(t<=1-soft){PP.copy(b).sub(a).multiplyScalar(t).add(a);TT.copy(d1)}
    else if(t>=1+soft){PP.copy(c).sub(b).multiplyScalar(t-1).add(b);TT.copy(d2)}
    else{
      const u=(t-1+soft)/(2*soft);q0.lerpVectors(b,a,soft);q1.lerpVectors(b,c,soft)
      PP.copy(q0).multiplyScalar((1-u)**2).addScaledVector(b,2*u*(1-u)).addScaledVector(q1,u*u);TT.copy(d1).lerp(d2,u).normalize()
    }
    NN.crossVectors(TT,side).normalize()
  }
  const set=(a,b,c,inner)=>{
    d1.subVectors(b,a);bone=d1.length()||1;d1.divideScalar(bone);rooted=!!inner;if(inner)d0.subVectors(a,inner).normalize()
    d2.subVectors(c,b).normalize();P.crossVectors(d1,d2);bent=P.length()*.5+(1-d1.dot(d2))*.25
    if(P.lengthSq()>1e-4)side.copy(P).normalize()
    else{side.addScaledVector(d1,-side.dot(d1));if(side.lengthSq()<1e-4)side.set(-d1.y,d1.x,.01);side.normalize()}
    for(const {geo,rest,turn,row} of parts){
      const {position,normal}=geo.attributes,p=position.array,n=normal.array
      for(let k=0;k<rest.length;){
        const t=rest[k];frame(a,b,c,t)
        const {x:px,y:py,z:pz}=PP,{x:nx,y:ny,z:nz}=NN,{x:sx,y:sy,z:sz}=SS,{x:tx,y:ty,z:tz}=TT,swell=1+flex*bent*bump(t,grow,.3),pinch=swell*(1-.3*bent*bump(t,1,.3))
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
// Лицо по кадрам, что прислал Вова: длинный прямой нос, густые почти прямые брови над самыми глазами, карие глаза, мягкая широкая челюсть, улыбка сомкнутыми губами.
const skull=spline([[-.59,0,0,.125],[-.574,.13,.115,.13],[-.52,.245,.225,.112],[-.43,.322,.325,.076],[-.31,.38,.398,.042],[-.15,.43,.45,.012],[.03,.452,.476,0],[.2,.453,.484,-.006],[.35,.42,.444,-.01],[.47,.337,.354,-.012],[.55,.21,.22,-.012],[.582,0,0,-.012]])
const ladder=Array.from({length:241},(_,k)=>skull(k/240))
function skullAt(y){let a=0,b=240;while(b-a>1){const m=(a+b)>>1;ladder[m][0]<=y?a=m:b=m}const p=ladder[a],q=ladder[b],t=clamp((y-p[0])/(q[0]-p[0]||1));return p.map((v,k)=>lerp(v,q[k],t))}
// Рельеф лица: щёки, круглый подбородок с ямкой под губой, губы чуть вперёд, надбровья, глазницы, виски.
function relief(x,y){
  const a=Math.abs(x)
  return .022*bump(a,.26,.1)*bump(y,-.13,.1)+.04*bump(a,0,.13)*bump(y,-.49,.075)-.016*bump(a,0,.13)*bump(y,-.405,.03)+.018*bump(a,0,.15)*bump(y,-.3,.075)
    +.022*bump(a,.15,.16)*bump(y,.235,.045)-.022*bump(a,.19,.09)*bump(y,.1,.075)-.018*bump(a,.41,.07)*bump(y,.26,.12)-.01*bump(a,.235,.022)*bump(y,-.27,.05)
}
const face=(x,y,out=0)=>{const [,w,d,z]=skullAt(y);return [x,y,z+d*Math.sqrt(Math.max(0,1-(x/w)**2))+relief(x,y)+out]}
// Где начинаются волосы: ровный лоб, угол у виска, бачок, дуга над ухом и линия на шее.
const edge=spline([[.39],[.4],[.385],[.29],[.05],[-.04],[.17],[.06],[-.18],[-.27],[-.29]])
const hairline=a=>edge(Math.abs(a)/pi)[0]
// Место на развёртке кожи для точки лица: им же красим нос, чтобы шва не было.
const spotUV=(x,y)=>{const [,w]=skullAt(y);return [Math.asin(Math.max(-1,Math.min(1,x/w)))/(2*pi)+.5,(y+.59)/1.172]}
let headSkin
// Кожа с румянцем, тенью щетины и плавным переходом стрижки: от кожи у уха до тёмных волос наверху.
function complexion(){
  return headSkin??=new T.MeshStandardMaterial({roughness:.52,metalness:0,map:texture((c,w,h)=>{
    const img=c.createImageData(w,h),base=new T.Color(skin),mix=new T.Color(),hot=new T.Color(0xec7f68),shadeOf=new T.Color(0xb57a62),hair=new T.Color(0x3d2b22),rand=dice(311)
    const css=col=>col.clone().convertLinearToSRGB?.()??col
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const a=(i/w-.5)*2*pi,y=.582-1.172*j/h,front=Math.max(0,Math.cos(a)),x=Math.sin(a)*skullAt(y)[1],b=Math.abs(x)
      // Румянец на щеках, розовый нос, тени под бровью, у крыльев носа и складки от улыбки, лёгкая щетина.
      mix.copy(base).lerp(hot,front*(.5*bump(b,.27,.12)*bump(y,-.1,.11)+.5*bump(b,0,.08)*bump(y,-.13,.1))+.35*bump(y,.02,.16)*bump(Math.abs(a),1.5,.22))
      const fold=.235+.35*(y+.22),jaw=front>.05?smooth((-.26-y)/.14)*(1-.7*bump(b,0,.17)*bump(y,-.32,.07))+.4*bump(y,-.235,.03)*smooth((.17-b)/.08):smooth((-.16-y)/.2)*.4
      mix.lerp(shadeOf,clamp(.2*jaw+front*(.5*bump(b,fold,.014)*bump(y,-.235,.075)+.3*bump(b,.1,.045)*bump(y,.14,.06)+.22*bump(b,.19,.11)*bump(y,.185,.03)+.3*bump(b,0,.09)*bump(y,-.408,.022)+.12*bump(b,.2,.09)*bump(y,.0,.025))))
      const line=hairline(a),away=clamp((Math.abs(a)-.8)/.35),k=lerp(smooth((y-line)/.03),smooth((y-line)/.22)*.94+.06*smooth((y-line)/.02),away)
      mix.lerp(hair,k*(.86+.14*rand()))
      const o=4*(j*w+i),s=css(mix);img.data[o]=255*s.r;img.data[o+1]=255*s.g;img.data[o+2]=255*s.b;img.data[o+3]=255
    }
    c.putImageData(img,0,0)
    // Короткие волоски на выбритых висках и затылке.
    for(let k=0;k<9000;k++){
      const a=(rand()-.5)*2*pi,line=hairline(a),y=line+rand()**1.4*.5;if(y>.5)continue
      const X=(a/(2*pi)+.5)*w,Y=(.582-y)/1.172*h;c.strokeStyle=rand()<.7?'#2a1a14':'#7a5744';c.globalAlpha=.1+.4*smooth((y-line)/.3);c.lineWidth=1
      c.beginPath();c.moveTo(X,Y);c.lineTo(X+(a>0?-1:1)*2*rand(),Y+3+3*rand());c.stroke()
    }
  },1024,512)})
}
// ———————————————————————— Шапка ————————————————————————
// Вязаная шапка с двумя линзами на отвороте, как на кадрах Вовы: спереди у самых бровей, над ушами, сзади до затылка.
const brim=spline([[.352],[.35],[.33],[.285],[.225],[.17],[.115],[.07],[.045],[.035],[.035]]),brimAt=a=>brim(Math.abs(a)/pi)[0]
const RIBS=44,CROWN=.73
// Точка шапки: a — вокруг головы, y — высота, out — толщина. Ниже .2 облегает голову, выше — купол.
function knit(a,y,out=0,rib=1){
  const [,w,d,z]=skullAt(Math.min(y,.2)),s=clamp((y-.2)/(CROWN-.2)),dome=(1-s**2.3)**.5,r=.034+out+rib*.0085*Math.abs(Math.cos(a*RIBS/2))**.7*smooth(dome*2.4)
  return [(w+.034)*dome*Math.sin(a)+(r-.034)*Math.sin(a),y+(r-.034)*(1-dome),z+(d+.034)*dome*Math.cos(a)+(r-.034)*Math.cos(a)]
}
let wool,glass
function beanie(head){
  wool??=new T.MeshStandardMaterial({roughness:.95,metalness:0,map:texture((c,w,h)=>{
    const rand=dice(19);c.fillStyle='#868b68';c.fillRect(0,0,w,h)
    // Рубчик: светлая дорожка петель, тёмная бороздка между ними.
    const g=c.createLinearGradient(0,0,w,0);g.addColorStop(0,'#4a4f38');g.addColorStop(.2,'#777c5b');g.addColorStop(.5,'#9da17d');g.addColorStop(.8,'#777c5b');g.addColorStop(1,'#4a4f38');c.fillStyle=g;c.fillRect(0,0,w,h)
    for(let j=0;j<16;j++)for(const s of [-1,1]){c.strokeStyle=rand()<.5?'#5d6442':'#b7bd92';c.globalAlpha=.32+.2*rand();c.lineWidth=2.4;c.beginPath();c.moveTo(w*(.5+s*.03),(j+.95)*h/16);c.quadraticCurveTo(w*(.5+s*.24),(j+.7)*h/16,w*(.5+s*.27),(j+.1)*h/16);c.stroke()}
  },64,256)});wool.map.wrapS=wool.map.wrapT=T.RepeatWrapping;wool.userData.rim=.45
  const loops=(u,v,[,y])=>[(u-.5)*RIBS+.5,y*2.1]
  const all=group(head)
  sheet(all,wool,RIBS*4,22,(u,v)=>{const a=(u-.5)*2*pi,y0=brimAt(a)+.12;return knit(a,lerp(y0,CROWN,Math.sin(v*pi/2)))},loops)
  // Отворот: снаружи поверх купола, края завёрнуты внутрь.
  sheet(all,wool,RIBS*4,14,(u,v)=>{const a=(u-.5)*2*pi,k=Math.sin(pi*clamp(v))**.35;return knit(a,brimAt(a)+.262*v-.006*Math.cos(v*pi),-.022+.046*k,k)},loops)
  // Линзы: чёрные капли на отвороте, шире к виску.
  glass??=paint(0x0c0f12,.16,.25)
  for(const s of [-1,1]){
    const spot=(t,k,out)=>{const c=Math.cos(t),n=Math.sin(t),y=.478+k*n*(.116+.018*c)-.02*k*c,x=.208+k*.158*c,w=skullAt(.2)[1]+.034;return knit(s*Math.asin(Math.min(.98,x/w/.97)),y,out,0)}
    sheet(all,glass,40,9,(u,v)=>{const k=lerp(1,.0,v);return spot(s*u*2*pi,k,.03+.026*Math.sqrt(1-k*k))})
    const rim=new T.CatmullRomCurve3(Array.from({length:28},(_,j)=>new T.Vector3(...spot(j/28*2*pi,1.02,.03))),true)
    mesh(all,new T.TubeGeometry(rim,72,.0145,8,true),paint(0x17191a,.5,0),0,0,0)
    // Блик, чтобы читалось стекло.
    sheet(all,lit(0x5d6a72),14,3,(u,v)=>{const t=lerp(.62,1.25,u)*pi;return spot(t,lerp(.6,.6+.17*Math.sin(u*pi),v),.05)})
  }
  return all
}
// Нос: прямая длинная спинка от бровей, широкий кончик, крылья. Красим той же развёрткой, что и лицо.
function beak(root){
  const TOP=.2,END=-.2,out=spline([[.0,.0],[.12,.014],[.3,.05],[.5,.088],[.68,.128],[.8,.15],[.89,.144],[.96,.1],[1,.02]]),half=spline([[0,.075],[.2,.056],[.45,.056],[.66,.07],[.82,.094],[.92,.094],[1,.066]])
  const rows=Array.from({length:61},(_,k)=>[out(k/60),half(k/60)]),look=(c,v)=>{let k=0;while(k<59&&rows[k+1][c][0]<v)k++;const [a,p]=rows[k][c],[b,q]=rows[k+1][c];return lerp(p,q,clamp((v-a)/(b-a||1)))}
  sheet(root,complexion(),24,34,(u,v)=>{
    const a=u*2-1,t=1-v,x=a*look(1,t),y=lerp(TOP,END,t),b=Math.abs(a),tip=smooth((t-.55)/.25),c=Math.max(0,Math.cos(a*pi/2)),foot=smooth(c*2.6)
    const wing=.052*bump(b,.74,.2)*bump(t,.87,.1)-.012*bump(b,.47,.1)*bump(t,.86,.08)
    const [,,z]=face(x,y)
    return [x,y-.02*tip*c,z-.012*(1-c)-.004+look(0,t)*c**lerp(1,.6,tip)*lerp(1,foot,.85)+wing*foot]
  },(u,v,[x,y])=>spotUV(x*.8,y))
  for(const s of [-1,1])ball(root,0x7a4334,...face(s*.04,-.2,.075),.02,.01,.022)
}
export function head(root){
  sheet(root,complexion(),88,68,(u,v)=>{
    const a=(u-.5)*2*pi,[y,w,d,z]=skullAt(lerp(-.59,.582,.5-.5*Math.cos(pi*v))),x=w*Math.sin(a),c=Math.cos(a)
    return [x,y,z+d*c+(c>0?relief(x,y)*smooth(c*3):-.05*bump(y,-.36,.17)*c*c)]
  },(u,v,p)=>[u,(p[1]+.59)/1.172])
  root.userData.face=face;root.userData.lips=[-.33,.47] // губы: по ним прикладываются бутылка и айкос
  const eyes=root.userData.eyes=[],brows=root.userData.brows=[],dark=0x47342a,tone=paint(skin,.52,0)
  for(const s of [-1,1]){
    ear(root,paint(0xf3a083,.55,0),s,.452,.035,-.02,1.28)
    eyes.push(eye(root,(x,y,o=0)=>face(x,y,o-.02),s,{x:.186,y:.092,turn:.36,w:.122,h:.1,open:.56,low:.56,tilt:.0,skin,melt:true,lid:0xe9a086,iris:0x5a3823,size:.074,px:.002,lash:.0115}))
    // Петля брови стоит на .17: её двигает fighters.js. Сама бровь выше.
    const hinge=group(root,s*.2,.17,0),lift=.054;brows.push(hinge)
    brow(hinge,(x,y,o)=>{const p=face(x,y+.17,o+.012);return [p[0]-s*.2,y,p[2]]},s,{col:dark,from:[.068,lift-.008],peak:[.23,lift+.026],to:[.345,lift-.016],thick:.036,depth:.028,round:true})
  }
  beak(root)
  // Спокоен — улыбается сомкнутыми губами, в ударе и в победе скалится. Переключает userData.cheer.
  mouth(root,face,{y:-.334,w:.194,curve:.08,upper:.026,lower:.045,bow:.01,puff:.022,lips:0xdc8d7a,line:0x74352d});const calm=root.userData.mouth
  mouth(root,face,{y:-.318,w:.206,curve:.056,gap:.078,teeth:.054,upper:.02,lower:.032,bow:.004,puff:.02,lips:0xdc8d7a,inner:0x5a1f2b});const teeth=root.userData.mouth,both=group(root)
  for(const s of [-1,1])for(const [g,out,up] of [[calm,.0,.0],[teeth,.014,.0]])curve(g,0xe39c80,[[.205,-.276],[.221,-.25],[.217,-.222]].map(([x,y])=>face(s*(x+out),y+up,-.0045)),.0085)
  both.add(calm,teeth);root.userData.mouth=both;root.userData.cheer=on=>{teeth.visible=!!on;calm.visible=!on};root.userData.cheer(false)
  yell(root,face,{y:-.33,w:.142,h:.118,lips:0xdc8d7a})
  return {hat:beanie(root)}
}

// ———————————————————————— Форма Павла ————————————————————————
// y, полуширина, вперёд, назад, сдвиг. Плечи широкие, талия узкая, низ футболки заправлен и чуть нависает над поясом.
const chest=spline([[-.02,.33,.24,.225,.0],[.05,.366,.272,.256,0],[.078,.4,.3,.283,0],[.108,.415,.312,.29,.0],[.15,.404,.302,.278,.0],[.22,.382,.283,.257,.004],[.33,.4,.292,.262,.008],[.5,.452,.33,.282,.01],[.64,.482,.335,.295,.004],[.75,.462,.29,.285,-.012],[.84,.375,.232,.255,-.024],[.91,.265,.196,.216,-.02],[.95,.205,.182,.188,-.01]])
function shirtPoint(a,v){
  const [y,w,front,back,z]=chest(v),s=Math.sin(a),c=Math.cos(a),sag=smooth((.42-y)/.4)
  let x=w*Math.sign(s)*Math.abs(s)**.92,d=c>0?front*c**.86:-back*(-c)**.86
  if(c>0)d+=.034*bump(Math.abs(x),.19,.13)*bump(y,.58,.11)*c-.012*bump(x,0,.045)*bump(y,.6,.12)
  else d-=.03*bump(Math.abs(x),.22,.13)*bump(y,.62,.14)*-c
  // Складки у пояса и от подмышек.
  const loose=sag*smooth((y-.085)/.07),fold=.013*Math.sin(a*7+y*9)*loose+.009*Math.sin(a*11-y*14)*loose+.01*Math.sin(y*30+Math.abs(s)*5)*bump(Math.abs(s),.85,.2)*bump(y,.42,.16)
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
  return (a,b,c,inner)=>{
    set(a,b,c,inner);watch.position.copy(set.at(a,b,c,1.725));along.copy(set.dir)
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
  makeHead(head)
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
  return extras
}
const makeHead=head

// ———————————————————————— Вещи Павла ————————————————————————
const round=(k,power)=>Math.sign(k)*Math.abs(k)**power
// Егермейстер: приплюснутая бутылка с покатыми плечами. Ноль посередине корпуса, дно на −.25, горлышко от .33, край на .6.
const flask=spline([[-.25,0,0,2.4],[-.249,.09,.066,3],[-.238,.126,.1,4],[-.2,.137,.112,4.6],[-.06,.138,.113,4.8],[.08,.138,.113,4.8],[.18,.136,.111,4.4],[.24,.118,.1,3.3],[.285,.08,.076,2.5],[.33,.056,.056,2],[.4,.05,.05,2],[.5,.05,.05,2],[.585,.05,.05,2]])
const flaskAt=(a,v,out=0)=>{const [y,w,d,e]=flask(v),s=Math.sin(a),c=Math.cos(a),r=(Math.abs(s)**e+Math.abs(c)**e)**(-1/e);return [(w+out)*s*r,y,(d+out)*c*r]}
let etiquette,glassy,herbs
function jaegerLabel(){
  return etiquette??=new T.MeshStandardMaterial({roughness:.7,metalness:0,map:texture((c,w,h)=>{
    c.fillStyle='#e5701f';c.fillRect(0,0,w,h);c.fillStyle='#f0c25a';c.fillRect(16,16,w-32,h-32);c.fillStyle='#f7ebca';c.fillRect(24,24,w-48,h-48)
    // Олень с сиянием между рогами в зелёном круге.
    const x=w/2,y=h*.34,r=h*.255;c.fillStyle='#143a22';c.beginPath();c.arc(x,y,r,0,7);c.fill();c.strokeStyle='#e5a92f';c.lineWidth=9;c.stroke()
    c.save();c.beginPath();c.arc(x,y,r-6,0,7);c.clip();c.translate(x,y-r*.42);c.fillStyle='#f5d77a';for(let k=0;k<16;k++){c.rotate(pi/8);c.globalAlpha=k%2?.5:.85;c.beginPath();c.moveTo(-3,0);c.lineTo(0,-r*(k%2?.42:.62));c.lineTo(3,0);c.fill()}c.globalAlpha=1;c.fillStyle='#fffbe6';c.beginPath();c.arc(0,0,r*.13,0,7);c.fill();c.restore()
    c.fillStyle=c.strokeStyle='#f3d38a';c.lineCap='round';c.lineWidth=11
    for(const q of [-1,1]){
      c.beginPath();c.moveTo(x+q*13,y+r*.1);c.quadraticCurveTo(x+q*r*.62,y-r*.02,x+q*r*.52,y-r*.62);c.stroke();c.lineWidth=8
      for(const [a,b,d,e] of [[.42,-.02,.2,-.34],[.555,-.2,.82,-.42]]){c.beginPath();c.moveTo(x+q*r*a,y+r*b);c.lineTo(x+q*r*d,y+r*e);c.stroke()}
      c.lineWidth=11;c.beginPath();c.ellipse(x+q*r*.3,y+r*.2,r*.16,r*.07,q*-.35,0,7);c.fill()
    }
    c.beginPath();c.moveTo(x-r*.2,y+r*.1);c.quadraticCurveTo(x,y-r*.04,x+r*.2,y+r*.1);c.quadraticCurveTo(x+r*.16,y+r*.5,x+r*.08,y+r*.74);c.quadraticCurveTo(x,y+r*.86,x-r*.08,y+r*.74);c.quadraticCurveTo(x-r*.16,y+r*.5,x-r*.2,y+r*.1);c.fill()
    c.fillStyle='#143a22';for(const q of [-1,1]){c.beginPath();c.arc(x+q*r*.1,y+r*.32,r*.035,0,7);c.fill()}c.beginPath();c.ellipse(x,y+r*.72,r*.055,r*.04,0,0,7);c.fill()
    c.fillStyle='#143a22';c.textAlign='center';c.textBaseline='middle';c.font='900 136px Georgia, "Times New Roman", serif';c.fillText('JÄGER',x,h*.745,w-70)
    c.fillStyle='#e5701f';c.fillRect(48,h*.838,w-96,7);c.fillStyle='#7a3410';c.font='bold 40px Georgia, "Times New Roman", serif';c.fillText('KRÄUTERLIKÖR',x,h*.895,w-96)
  },512,620)})
}
// Настойка внутри: стоит на дне, а в перевёрнутой бутылке стекает к горлышку. keep — сколько осталось, tilt — на сколько бутылка наклонена, 0 стоит.
// Верх настойки всегда ровный, как у настоящей.
function liquid(g){
  const N=26,M=16,count=(N+1)*(M+1),pos=new Float32Array(count*3),nor=new Float32Array(count*3),index=[],girth=Array.from({length:86},(_,k)=>{const y=-.25+k*.01;let j=0;while(j<399&&flask(j/400)[0]<y)j++;return flask(j/400)})
  const at=y=>girth[Math.max(1,Math.min(83,Math.round((y+.25)*100)))]
  for(let j=0;j<M;j++)for(let i=0;i<N;i++){const k=j*(N+1)+i;index.push(k,k+1,k+N+2,k,k+N+2,k+N+1)}
  const geo=new T.BufferGeometry(),P0=new T.BufferAttribute(pos,3),N0=new T.BufferAttribute(nor,3);geo.setAttribute('position',P0);geo.setAttribute('normal',N0);geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(count*2),2));geo.setIndex(index)
  const m=mesh(g,geo,herbs,0,0,0),LOW=-.232,FULL=.3;m.frustumCulled=false;let known=''
  return (keep,tilt)=>{
    const key=keep.toFixed(2)+tilt.toFixed(2);m.visible=keep>.015;if(key===known||!m.visible)return;known=key
    const over=Math.cos(tilt)<0,slope=Math.max(-1.3,Math.min(1.3,Math.tan(tilt))),level=over?FULL-keep*(FULL-LOW):LOW+keep*(FULL-LOW)
    for(let i=0;i<=N;i++){
      const a=(i/N-.5)*2*pi,s=Math.sin(a),c=Math.cos(a),spread=y=>{const [,w,d,e]=at(y),r=(Math.abs(s)**e+Math.abs(c)**e)**(-1/e);return [Math.max(.001,w-.016)*s*r,Math.max(.001,d-.016)*c*r]}
      const top=Math.max(LOW+.01,Math.min(.56,level+slope*spread(level)[0])),lo=over?top:LOW,hi=over?.575:top
      for(let j=0;j<=M;j++){
        const y=lerp(lo,hi,clamp((j-2)/(M-4))),[x,z]=spread(y),k=(j*(N+1)+i)*3,centre=j===0||j===M,flat=j<2?-1:j>M-2?1:0,l=Math.hypot(x,z)||1
        pos[k]=centre?0:x;pos[k+1]=centre?(j?over?.575:level:over?level:LOW):y;pos[k+2]=centre?0:z;nor[k]=flat?0:x/l;nor[k+1]=flat;nor[k+2]=flat?0:z/l
      }
    }
    P0.needsUpdate=N0.needsUpdate=true
  }
}
export function jaeger(g){
  glassy??=new T.MeshStandardMaterial({color:0x1f6a34,roughness:.1,metalness:.05,transparent:true,opacity:.6});herbs??=paint(0x3b1807,.25,.05)
  const drink=liquid(g)
  sheet(g,glassy,44,60,(u,v)=>flaskAt((u-.5)*2*pi,v))
  // Этикетка лежит по корпусу с обеих сторон, поэтому читается и у второго игрока.
  for(const q of [1,-1])sheet(g,jaegerLabel(),18,2,(u,v)=>{const x=(u-.5)*.232,[y,w,d,e]=flask(lerp(.3,.485,v));return [q*x,lerp(-.165,.165,v),q*(d+.004)*(1-Math.abs(x/(w+.004))**e)**(1/e)]})
  // Красная сургучная лента на горлышке, стеклянный ободок и блик, чтобы читалось стекло.
  sheet(g,paint(0xe5a92f,.35,.4),28,3,(u,v)=>flaskAt((u-.5)*2*pi,lerp(.735,.775,v),.004+.006*Math.sin(v*pi)))
  const ring=hoop(g,paint(0x1d5a2c,.15,.1),0,.592,0,.047,.012);ring.rotation.x=pi/2
  const shine=new T.MeshBasicMaterial({color:0xd9ffe0,transparent:true,opacity:.42,depthWrite:false});for(const q of [0,pi])sheet(g,shine,3,20,(u,v)=>flaskAt(q-.86+.07*(u-.5)*Math.sin(v*pi)**.4,lerp(.24,.66,v),.003))
  g.userData.fill=drink;drink(.94,0)
}
// Пробка: открутил большим пальцем, и она улетела. Ноль у края горлышка.
export function cork(g){tube(g,paint(0xd9952b,.3,.5),0,.035,0,.062,.095,.062,20);for(let j=0;j<10;j++){const a=j*pi/5;box(g,paint(0xa86a16,.4,.4),.062*Math.cos(a),.03,.062*Math.sin(a),.012,.07,.012)}tube(g,paint(0xf3c04a,.25,.5),0,.088,0,.05,.012,.06,20)}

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
