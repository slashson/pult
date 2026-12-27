// Общее тело бойцов: руки и ноги одной гладкой оболочкой, кисть с пальцами, ботинок и лепка лица.
// Фигуру каждый боец задаёт у себя: export const figure={...}, см. build ниже. Здесь только рисунок, правила боя этого файла не знают.
//
// Оси детали такие, будто рука или нога просто опущена вниз: x вперёд, y вверх к плечу, z к зрителю.
import {T,pi,group,mesh,ball,clamp,smooth} from './model.js'
import {flow,pile,shape,surface} from './sculpt.js'

const lerp=T.MathUtils.lerp
// Чего нет в figure бойца, берётся отсюда. shoulder и hips — половина расстояния, head — высота над поясом и размер,
// arm — длина одной кости руки, leg — множитель длины ноги (1 — как велит рост в statures), crouch — насколько глубоко сидит в стойке, hand и shoe — размер.
const usual={shoulder:[.42,.67],hips:.19,head:[1.49,.885],neck:.135,arm:.56,leg:1,crouch:.6,hand:.82,shoe:.92}
export const build=own=>({...usual,...own})

/* ---------- рука и нога ---------- */
const DOWN=new T.Vector3(0,-1,0),q=new T.Quaternion(),V=()=>new T.Vector3()
const C=V(),X=V(),Z=V(),N=V(),A=V(),B=V(),T0=V(),T1=V(),T2=V(),X0=V(),X1=V(),X2=V(),basis=new T.Matrix4(),Y=V()
const STEPS=56
// r — толщина по длине: [доля, радиус] или [доля, вперёд-назад, к зрителю, сдвиг вперёд]. Доля 0 — плечо, .5 — локоть, 1 — кисть, меньше нуля — корень внутри тела.
// parts — участки: {from,to,mat} и по желанию out (насколько поверх тела), r (своя толщина вместо общей), arc ([от,до] в долях круга, 0 — к зрителю),
//   fade (доля участка, на которой out плавно сходит к краям, для накладок), cloth (складки на сгибе), flip (рисунок зеркально), relief ((доля, угол) => добавка к радиусу; угол 0 к зрителю, π/2 вперёд, −π/2 назад: икра сзади, колено спереди), tile ([сколько раз рисунок вокруг, вдоль]). Рисунок ложится верхом к плечу, серединой к зрителю.
// soft — круглость сгиба, bulge — насколько надувается мышца, когда рука согнута.
export function limb(body,{r,parts=[{}],soft=.5,bulge=0,sides=20}){
  const full=x=>x.map(([v,w,d=w,ox=0])=>[v,w,d,ox]),own=flow(full(r)),lo=r[0][0],hi=r.at(-1)[0],near=.07+.17*soft,root=Math.max(.001,-lo)
  const skins=parts.map(part=>sheath(body,part,own,full,lo,hi,sides)),held=[],worn=[]
  const table=Array.from({length:STEPS+1},()=>({c:V(),x:V(),z:V(),t:V()})),long=[1,1,1]
  let bent=0
  // Точка на оси и её направления для доли v.
  const place=(v,a,b,d,c)=>{
    let t=0
    if(c&&v<.06){
      const w=Math.min(.06,root*.9)
      if(v<-w){C.copy(a).addScaledVector(T0,v/root*long[0]);N.copy(T0);X.copy(X0)}
      else{t=(v+w)/(2*w);A.copy(a).addScaledVector(T0,-w/root*long[0]);B.copy(a).addScaledVector(T1,w*2*long[1]);corner(t,A,a,B);X.lerpVectors(X0,X1,smooth(t))}
    }else if(v<.5-near){C.copy(a).addScaledVector(T1,v*2*long[1]);N.copy(T1);X.copy(X1)}
    else if(v<.5+near){t=(v-.5+near)/(2*near);A.copy(b).addScaledVector(T1,-near*2*long[1]);B.copy(b).addScaledVector(T2,near*2*long[2]);corner(t,A,b,B);X.lerpVectors(X1,X2,smooth(t))}
    else{C.copy(b).addScaledVector(T2,(v-.5)*2*long[2]);N.copy(T2);X.copy(X2)}
    X.addScaledVector(N,-X.dot(N)).normalize();Z.crossVectors(N,X)
  }
  // c — точка внутри тела, откуда растёт рука: с ней плечо переходит в торс плавно.
  const bend=(a,b,d,c)=>{
    T1.subVectors(b,a);long[1]=T1.length()||.001;T1.divideScalar(long[1]);T2.subVectors(d,b);long[2]=T2.length()||.001;T2.divideScalar(long[2])
    X1.set(1,0,0).applyQuaternion(q.setFromUnitVectors(DOWN,T1));X2.set(1,0,0).applyQuaternion(q.setFromUnitVectors(DOWN,T2))
    if(c){T0.subVectors(a,c);long[0]=T0.length()||.001;T0.divideScalar(long[0]);X0.copy(X1).addScaledVector(T0,-X1.dot(T0));if(X0.lengthSq()<.02)X0.copy(X1).addScaledVector(DOWN,.3);X0.normalize()}
    bent=clamp((1-T1.dot(T2))/1.5)
    for(let j=0;j<=STEPS;j++){const s=table[j];place(lerp(lo,hi,j/STEPS),a,b,d,c);s.c.copy(C);s.x.copy(X);s.z.copy(Z);s.t.copy(N)}
    for(const skin of skins)skin(table,bent,bulge)
    for(const {v,o} of held){const k=clamp((v-lo)/(hi-lo))*STEPS,j=Math.min(STEPS-1,Math.floor(k)),s=table[j],e=table[j+1],u=k-j;o.position.lerpVectors(s.c,e.c,u);X.lerpVectors(s.x,e.x,u);Y.lerpVectors(s.t,e.t,u).negate().normalize();X.addScaledVector(Y,-X.dot(Y)).normalize();Z.crossVectors(X,Y);o.quaternion.setFromRotationMatrix(basis.makeBasis(X,Y,Z))}
    for(const f of worn)f(table)
  }
  // Держит жёсткую вещь на доле v: часы, браслет, пряжку.
  bend.at=(v,o)=>{held.push({v,o});return o}
  // Гнёт вместе с рукой любую сетку. Рисуйте её вдоль y: 1 — плечо, 0 — кисть.
  bend.wrap=o=>{
    const {position,normal}=o.geometry.attributes,n=position.count,home=position.array.slice(),turn=normal?.array.slice(),cell=new Uint8Array(n),part=new Float32Array(n)
    for(let j=0;j<n;j++){const k=(1-home[j*3+1]-lo)/(hi-lo)*STEPS;cell[j]=Math.max(0,Math.min(STEPS-1,Math.floor(k)));part[j]=k-cell[j]}
    o.frustumCulled=false;position.setUsage(T.DynamicDrawUsage);body.add(o)
    // Вершин у меха десятки тысяч, поэтому кость здесь — двенадцать чисел подряд, а не векторы.
    worn.push(list=>{
      const P=position.array,M=normal?.array
      list.forEach((s,j)=>{s.c.toArray(BONE,j*12);s.x.toArray(BONE,j*12+3);s.z.toArray(BONE,j*12+6);s.t.toArray(BONE,j*12+9)})
      for(let j=0,i=0;j<n;j++,i+=3){
        const s=cell[j]*12,e=s+12,u=part[j],w=1-u,x=home[i],z=home[i+2]
        const xx=BONE[s+3]*w+BONE[e+3]*u,xy=BONE[s+4]*w+BONE[e+4]*u,xz=BONE[s+5]*w+BONE[e+5]*u,zx=BONE[s+6]*w+BONE[e+6]*u,zy=BONE[s+7]*w+BONE[e+7]*u,zz=BONE[s+8]*w+BONE[e+8]*u
        P[i]=BONE[s]*w+BONE[e]*u+xx*x+zx*z;P[i+1]=BONE[s+1]*w+BONE[e+1]*u+xy*x+zy*z;P[i+2]=BONE[s+2]*w+BONE[e+2]*u+xz*x+zz*z
        if(M){const a=turn[i],b=turn[i+1],c=turn[i+2];M[i]=xx*a-BONE[s+9]*b+zx*c;M[i+1]=xy*a-BONE[s+10]*b+zy*c;M[i+2]=xz*a-BONE[s+11]*b+zz*c}
      }
      position.needsUpdate=true;if(M)normal.needsUpdate=true
    });return o
  }
  // Мех на участке n.
  bend.fur=(n,count,length,shades,comb=[0,-.35,0])=>{const still=skins[n].still(),coat=pile(still,count,length,shades,comb);coat.removeFromParent();return bend.wrap(coat)}
  // Толщина на доле v: [вперёд-назад, к зрителю].
  bend.girth=v=>[own(v,0),own(v,1)]
  return bend
}
const FLAT=[0,0,0],BONE=new Float64Array((STEPS+1)*12)
function corner(t,a,m,b){
  const k=1-t
  C.set(0,0,0).addScaledVector(a,k*k).addScaledVector(m,2*k*t).addScaledVector(b,t*t)
  N.set(0,0,0).addScaledVector(a,-k).addScaledVector(m,k-t).addScaledVector(b,t).normalize()
}
// Один участок оболочки: кольца вдоль руки, скруглённые торцы, у одежды виден край.
function sheath(body,{from,to,mat=0xffffff,out=0,r,arc,cloth=0,tile,fade=0,flip=false,relief=null},base,full,lo,hi,sides){
  from??=lo;to??=hi
  const mine=r?flow(full(r)):base,rings=[],put=(v,push,k,off,nr,nt)=>rings.push({v,push,k,off,nr,nt,w:0,d:0,ox:0}),n=Math.max(3,Math.ceil((to-from)*30)),lip=out>.008&&!fade
  if(!arc&&from<=lo)for(const a of [1.5,1.1,.65,.3])put(from,-Math.sin(a),Math.cos(a),0,Math.cos(a),-Math.sin(a))
  else if(lip&&!arc){put(from,.1,1,-out-.012,.1,-1);put(from,0,1,-out*.4,.6,-.8)}
  for(let j=0;j<=n;j++)put(lerp(from,to,j/n),0,1,0,1,0)
  if(!arc&&to>=hi)for(const a of [.3,.65,1.1,1.5])put(to,Math.sin(a),Math.cos(a),0,Math.cos(a),Math.sin(a))
  else if(lip&&!arc){put(to,0,1,-out*.4,.6,.8);put(to,-.1,1,-out-.012,.1,1)}
  for(const g of rings){const far=(g.v-from)/((to-from)||1),o=fade?out*smooth(far/fade)*smooth((1-far)/fade):out;g.w=mine(g.v,0)+o;g.d=mine(g.v,1)+o;g.ox=mine(g.v,2);const k=(g.v-lo)/(hi-lo)*STEPS;g.j=Math.max(0,Math.min(STEPS-1,Math.floor(k)));g.u=k-g.j;g.fold=cloth*Math.exp(-(((g.v-.5)/.13)**2))*Math.sin((g.v-.5)*62);g.big=Math.exp(-(((g.v-.24)/.13)**2))}
  const m=arc?Math.max(4,Math.round(sides*(arc[1]-arc[0])*1.5)):sides,[s0,s1]=arc??[-.5,.5],turn=Array.from({length:m+1},(_,k)=>{const a=2*pi*lerp(s0,s1,k/m);return [Math.sin(a),Math.cos(a)]})
  const count=rings.length*(m+1),P=new Float32Array(count*3),M=new Float32Array(count*3),uv=new Float32Array(count*2),index=[],[tu,tv]=tile??[1,1]
  rings.forEach((g,j)=>{for(let k=0;k<=m;k++){const i=j*(m+1)+k;uv[i*2]=(flip?1-k/m:k/m)*tu;uv[i*2+1]=(1-(g.v-from)/((to-from)||1))*tv;if(j<rings.length-1&&k<m)index.push(i,i+m+1,i+1,i+1,i+m+1,i+m+2)}})
  const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(P,3),nor=new T.BufferAttribute(M,3)
  pos.setUsage(T.DynamicDrawUsage);nor.setUsage(T.DynamicDrawUsage);geo.setAttribute('position',pos);geo.setAttribute('normal',nor);geo.setAttribute('uv',new T.BufferAttribute(uv,2));geo.setIndex(index)
  const o=mesh(body,geo,mat,0,0,0);o.frustumCulled=false
  const size=rings.map(()=>[0,0]),soften=arc&&fade?turn.map((_,k)=>{const u=k/m;return out*(1-smooth(u/fade)*smooth((1-u)/fade))}):null
  // Рельеф считаем один раз: прибавка к радиусу и наклон нормали вокруг руки и вдоль неё.
  const bumps=relief&&rings.map(g=>turn.map((_,k)=>{const a=2*pi*lerp(s0,s1,k/m),h=.02;return [relief(g.v,a),(relief(g.v,a+h)-relief(g.v,a-h))/(2*h),(relief(g.v+h,a)-relief(g.v-h,a))/(2*h)]}))
  const lay=(list,bent,bulge)=>{
    rings.forEach((g,j)=>{const k=1+bulge*bent*g.big;size[j][0]=(g.w*k+g.fold*bent+g.off)*g.k;size[j][1]=(g.d*k+g.fold*bent+g.off)*g.k})
    let i=0
    for(let j=0;j<rings.length;j++){
      const g=rings[j],s=list[g.j],e=list[g.j+1],u=g.u,[w,d]=size[j],push=g.push*(Math.abs(g.push)>.2?Math.min(g.w,g.d):.1)
      const cx=s.c.x+(e.c.x-s.c.x)*u,cy=s.c.y+(e.c.y-s.c.y)*u,cz=s.c.z+(e.c.z-s.c.z)*u
      const xx=s.x.x+(e.x.x-s.x.x)*u,xy=s.x.y+(e.x.y-s.x.y)*u,xz=s.x.z+(e.x.z-s.x.z)*u,zx=s.z.x+(e.z.x-s.z.x)*u,zy=s.z.y+(e.z.y-s.z.y)*u,zz=s.z.z+(e.z.z-s.z.z)*u
      const tx=s.t.x+(e.t.x-s.t.x)*u,ty=s.t.y+(e.t.y-s.t.y)*u,tz=s.t.z+(e.t.z-s.t.z)*u
      // Наклон стенки: где рука толстеет, свет падает иначе.
      let nt=g.nt
      if(!nt&&j&&j<rings.length-1){const p=rings[j-1],h=rings[j+1];if(h.v>p.v)nt=-(size[j+1][0]+size[j+1][1]-size[j-1][0]-size[j-1][1])*.5/((h.v-p.v)*1.1)}
      for(let k=0;k<=m;k++,i+=3){
        const [sin,cos]=turn[k],hill=bumps?bumps[j][k]:FLAT,sink=(soften?soften[k]*.92:0)-hill[0]*g.k,x=sin*(w-sink)+g.ox,z=cos*(d-sink),nx=(sin-cos*hill[1]/w)*g.nr*d,nz=(cos+sin*hill[1]/d)*g.nr*w,f=(nt-(g.nt?0:hill[2]*.9))*Math.max(w,d,.02)
        P[i]=cx+xx*x+zx*z+tx*push;P[i+1]=cy+xy*x+zy*z+ty*push;P[i+2]=cz+xz*x+zz*z+tz*push
        const a=xx*nx+zx*nz+tx*f,b=xy*nx+zy*nz+ty*f,c=xz*nx+zz*nz+tz*f,l=1/(Math.sqrt(a*a+b*b+c*c)||1)
        M[i]=a*l;M[i+1]=b*l;M[i+2]=c*l
      }
    }
    pos.needsUpdate=true;nor.needsUpdate=true
  }
  // Та же оболочка на прямой опущенной руке: по ней сажают мех.
  lay.still=()=>{
    const straight=Array.from({length:STEPS+1},(_,j)=>({c:V().set(0,1-lerp(lo,hi,j/STEPS),0),x:V().set(1,0,0),z:V().set(0,0,1),t:V().set(0,-1,0)}));lay(straight,0,0)
    return new T.Mesh(geo.clone())
  }
  return lay
}

/* ---------- кисть ---------- */
// Пальцы стоят столбиком по y, указательный сверху, сгибаются к зрителю. Числа — направления трёх фаланг: 0 вперёд, π/2 к зрителю, π назад.
const FOLD={fist:[1.42,2.95,4.3],relax:[.95,2.15,3.1],grip:[1.05,2.2,3.35],open:[.08,.2,.36],claw:[.3,.62,.85],call:[.12,.2,.3]},SPLAY={call:-1.05},BONES=[.13,.1,.07]
const THUMB={fist:[[-.09,.11,.03],[.03,.13,.115],[.135,.055,.175],[.165,-.03,.175]],relax:[[-.09,.11,.03],[.0,.16,.12],[.09,.13,.18],[.15,.07,.19]],grip:[[-.09,.11,.03],[.01,.15,.12],[.1,.1,.17],[.15,.03,.15]],open:[[-.09,.1,.02],[-.02,.18,.07],[.045,.25,.09],[.085,.3,.09]],claw:[[-.09,.11,.03],[.0,.17,.11],[.09,.16,.17],[.16,.11,.17]]}
const mix={peace:['open','open','fist','fist','fist'],point:['open','fist','fist','fist','fist'],call:['fist','fist','fist','call','open'],pinch:['pinch','loose','loose','loose','pinch']} // пятый — большой палец
Object.assign(FOLD,{pinch:[.95,1.75,2.3],loose:[.62,1.35,1.9],plate:[.2,.34,.42],cup:[.3,.62,.86],tray:[.04,.12,.2]});THUMB.tray=[[-.09,.1,.0],[-.03,.19,.0],[.03,.255,-.01],[.08,.3,-.02]];THUMB.cup=[[-.09,.1,.02],[-.03,.19,.08],[.03,.25,.13],[.07,.29,.17]];THUMB.plate=[[-.09,.11,.03],[-.02,.16,.13],[.09,.14,.165],[.19,.1,.16]];THUMB.pinch=[[-.09,.11,.03],[-.05,.17,.11],[.005,.165,.165],[.06,.13,.18]]
// Вещь в кулаке. r — её радиус в долях кисти: где проходит ось вещи (x к пальцам, z от ладони) и как вокруг неё лягут пальцы. Поза 'hold', радиус задаёт pose.wrap.
const seat=r=>[lerp(.092,.045,clamp((r-.03)/.13)),.052+r]
// Самый крутой сгиб, при котором фаланга ещё не входит в вещь.
function around(r,long,thick){
  const [cx,cz]=seat(r),R=r+thick*.9,out=[];let x=.13,z=-.05,last=.1
  for(const bone of BONES){
    const l=bone*long,free=t=>[[.5,.84],[1,1]].every(([u,k])=>Math.hypot(x+Math.cos(t)*l*u-cx,z+Math.sin(t)*l*u-cz)>=R*k)
    let t=last+1.75;while(t>last-.3&&!free(t))t-=.03
    out.push(t);x+=Math.cos(t)*l;z+=Math.sin(t)*l;last=t
  }
  return out
}
// Большой палец обнимает вещь с другой стороны, чуть выше указательного. Совсем тонкую вещь прижимает поверх пальцев, как в кулаке.
function opposed(r){
  const [cx,cz]=seat(r),R=r+.06,step=.125/R,thin=clamp((r-.02)/.035),wide=clamp((r-.05)/.09),y=[.15,lerp(.2,.15,wide),lerp(.19,.13,wide)]
  return [[-.09,.11,.03],...[0,1,2].map(n=>{const a=3.58-step*n,g=THUMB.grip[n+1];return [lerp(g[0],cx+R*Math.cos(a),thin),lerp(g[1],y[n],thin),lerp(g[2],cz+R*Math.sin(a),thin)]})]
}
export const poses=[...Object.keys(FOLD),...Object.keys(mix)]
const FINGERS=[[.12,.96,.061,.14],[.04,1.06,.063,.045],[-.041,1,.061,-.045],[-.12,.82,.055,-.16]] // высота, длина, толщина, куда расходятся
// skin — цвет или материал, finger — длина пальцев, slim — толщина пальцев, nail — цвет ногтей (без него ногтей нет).
// side: 1 левая кисть, -1 правая. Она зеркальная: ладонь и большой палец у каждой смотрят внутрь. Сама кисть лежит в hand.userData.pose.flesh.
// Возвращает функцию (поза, вторая поза, доля): hand.userData.pose('fist','open',.5). Кончики пальцев — hand.userData.tips, к ним крепят ногти.
export function palm(hand,{skin,size=.8,finger=1,slim=1,nail=null,side:turned=1}){
  const flesh=group(hand);flesh.scale.z=turned
  // Ладонь: пухлая подушка, к запястью уже.
  const soft=(x,k)=>Math.sign(x)*Math.abs(x)**k
  const pad=surface(flesh,skin,22,12,(u,v)=>{const a=-2*pi*u,b=pi*(v-.5),c=soft(Math.cos(b),.62),x=-.02+.17*c*soft(Math.cos(a),.72),thin=1-.3*smooth((-.02-x)/.17);return [x,.168*soft(Math.sin(b),.72)*thin,-.035+.108*c*soft(Math.sin(a),.8)*(1-.12*smooth((-.02-x)/.17))]})
  const RINGS=17,SIDES=10,count=5*RINGS*(SIDES+1),P=new Float32Array(count*3),M=new Float32Array(count*3),index=[]
  for(let f=0;f<5;f++)for(let j=0;j<RINGS-1;j++)for(let k=0;k<SIDES;k++){const i=f*RINGS*(SIDES+1)+j*(SIDES+1)+k;index.push(i,i+1,i+SIDES+1,i+1,i+SIDES+2,i+SIDES+1)}
  const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(P,3),nor=new T.BufferAttribute(M,3);geo.setAttribute('position',pos);geo.setAttribute('normal',nor);geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(count*2),2));geo.setIndex(index)
  const fingers=mesh(flesh,geo,pad.material,0,0,0);fingers.frustumCulled=false
  const tips=FINGERS.concat(0).map(()=>group(flesh)),path=[V(),V(),V(),V(),V()],line=new T.CatmullRomCurve3(path,false,'centripetal'),ref=V(),side=V()
  if(nail!==null)for(const t of tips)ball(t,nail,-.012,0,-.036*slim,.034,.034*slim,.02)
  let key='',girth=0,bent=null,over=null
  const bone=(name,f)=>name==='hold'?bent[f]:FOLD[mix[name]?.[f]??name],thumb=name=>name==='hold'?over:THUMB[mix[name]?.[4]??name]
  // Место вещи в кулаке: ось y — от мизинца к большому пальцу, x — вперёд к костяшкам. У правой кисти зеркало снято, поэтому надписи на вещи читаются.
  const socket=group(flesh);socket.scale.z=turned
  // Пальцы сожмутся по вещи радиуса r (в долях кисти).
  const wrap=r=>{
    r=Math.round(clamp(r)*100)/100;if(bent&&r===girth)return
    girth=r;bent=FINGERS.map(([,far,fat])=>around(r,far*finger,fat*slim));over=opposed(r);const [x,z]=seat(r);socket.position.set(x,0,z);key=''
  }
  const pose=(from,to=from,k=0)=>{
    k=Math.round(clamp(k)*24)/24;const now=from+to+k;if(now===key)return;key=now
    for(let f=0;f<5;f++){
      let thick
      if(f<4){
        const [y,far,fat,wide]=FINGERS[f],a=bone(from,f),b=bone(to,f),open=1-clamp(lerp(a[1],b[1],k)/2.2);thick=fat*slim
        path[0].set(.0,y*.9,-.045);path[1].set(.115,y,-.05)
        let x=.13,z=-.05,h=y
        const w=name=>name==='peace'&&f<2?.3-.46*f:SPLAY[mix[name]?.[f]]??wide*1.6,way=lerp(w(from),w(to),k)*open;for(let n=0;n<3;n++){const t=lerp(a[n],b[n],k),l=BONES[n]*far*finger;x+=Math.cos(t)*Math.cos(way)*l;z+=Math.sin(t)*l;h+=Math.sin(way)*l;path[n+2].set(x,h,z)}
        ref.set(0,1,0)
      }else{const a=thumb(from),b=thumb(to);thick=.068*slim;path[0].set(-.05,.05,-.02);for(let n=0;n<4;n++){path[n+1].set(...a[n]).lerp(A.set(...b[n]),k)}ref.set(-.35,-.2,.9)}
      line.updateArcLengths()
      for(let j=0;j<RINGS;j++){
        const last=RINGS-4,u=Math.min(1,j/last),t=j>last?(j-last)*pi/6.2:0
        line.getPoint(u,C);line.getTangent(u,N);side.copy(ref).addScaledVector(N,-ref.dot(N)).normalize();Z.crossVectors(N,side)
        // Подушечки: чуть толще на суставах и у кончика.
        const w=thick*(1+.07*Math.cos(u*4*pi)-.1*u)*Math.cos(t)*(j>1?1:j*.78);C.addScaledVector(N,thick*.86*Math.sin(t))
        for(let s=0;s<=SIDES;s++){const a=2*pi*s/SIDES,i=(f*RINGS*(SIDES+1)+j*(SIDES+1)+s)*3;X.set(0,0,0).addScaledVector(side,Math.cos(a)).addScaledVector(Z,Math.sin(a));P[i]=C.x+X.x*w;P[i+1]=C.y+X.y*w;P[i+2]=C.z+X.z*w;X.multiplyScalar(Math.cos(t)).addScaledVector(N,Math.sin(t));M[i]=X.x;M[i+1]=X.y;M[i+2]=X.z}
      }
      line.getPoint(1,C);line.getTangent(1,N);side.copy(ref).addScaledVector(N,-ref.dot(N)).normalize();Z.crossVectors(N,side);tips[f].position.copy(C);tips[f].quaternion.setFromRotationMatrix(basis.makeBasis(N,side,Z))
    }
    pos.needsUpdate=nor.needsUpdate=true
  }
  wrap(.05);Object.assign(pose,{flesh,wrap});pose('fist');Object.assign(hand.userData,{size,pose,tips,socket});hand.scale.setScalar(size)
  return pose
}

/* ---------- ботинок ---------- */
// Подошва и верх. top — высота верха от пятки к носку: [доля, высота]. fill — насколько верх полный с боков (меньше — квадратнее).
// Возвращает точку на верхе: at(доля от пятки к носку, a, off), a от −1 (дальний бок) через 0 (подъём) до 1 (ближний бок).
export function boot(root,{col,sole=0x1b1a26,length=.74,width=.42,x=.044,thick=.11,heel=.84,top=[[0,.2],[.1,.33],[.24,.38],[.4,.35],[.56,.27],[.74,.215],[.9,.185],[1,.13]],fill=.74,round=2.6,spring=.03}){
  const high=flow(top),half=flow([[0,heel*.94],[.18,heel],[.42,.9],[.68,1],[1,.94]]),e=2/round,pow=(k,n)=>Math.sign(k)*Math.abs(k)**n
  const edge=(a,k=1)=>{const c=pow(Math.cos(a),e),s=(c+1)/2;return [x+length/2*c*k,width/2*half(s,0)*pow(Math.sin(a),e)*k,s]},lift=s=>spring*smooth((s-.7)/.3)
  const rows=[[0,.0],[.86,.0],[.97,.12],[1.02,.45],[1.01,.82],[.95,1],[.7,1]]
  if(sole!==null)surface(root,sole,44,rows.length-1,(u,v)=>{const [k,y]=rows[Math.round((1-v)*(rows.length-1))],[px,pz,s]=edge(2*pi*u,k);return [px,y*thick+lift(s)+.004,pz]})
  // Полуширина верха на доле s и сечение: низ прямой, верх куполом.
  const wide=s=>{const c=2*s-1;return width/2*half(s,0)*.965*(1-Math.abs(c)**round)**(1/round)}
  const at=(s,a,off=0)=>{const w=wide(s),y0=thick*.8+lift(s),y1=Math.max(y0+.02,high(s,0)*Math.min(1,.5+.5*(w/(width*.3)))+lift(s)*.6),t=a*pi/2,c=Math.cos(t),k=pow(Math.sin(t),fill);return [x+length/2*.975*(2*s-1),y0+(y1-y0+off)*Math.abs(c)**fill,(w+off)*k]}
  if(col!==null)surface(root,col,40,36,(u,v)=>at(.5-.5*Math.cos(pi*u),1-2*v))
  return at
}

/* ---------- лицо ---------- */
// Голова не яйцо: глазницы, скулы, щёки, губы и подбородок выступают из общей формы. Каждое число — сила, 1 обычная, 0 убирает.
// cheek — скулы, apple — щёки, socket — глазницы, brow — надбровье, chin — подбородок, muzzle — вокруг рта, jaw — ширина челюсти, temple — впалость висков.
export function skull(head,skin,rows,{cheek=1,apple=1,socket=1,brow=1,chin=1,muzzle=1,jaw=1,temple=1}={}){
  const hill=(x,y,cx,cy,sx,sy)=>Math.exp(-(((x-cx)/sx)**2)-(((y-cy)/sy)**2))
  const mould=(x,y)=>{const m=Math.abs(x)
    return -.034*socket*hill(m,y,.185,.01,.115,.085)+.02*brow*hill(m,y,.16,.155,.15,.05)+.03*cheek*hill(m,y,.3,-.09,.1,.07)+.03*apple*hill(m,y,.23,-.17,.1,.09)
      +.03*muzzle*hill(x,y,0,-.25,.16,.1)-.02*chin*hill(x,y,0,-.375,.15,.035)+.055*chin*hill(x,y,0,-.475,.13,.07)-.012*hill(x,y,0,.1,.05,.06)}
  const bell=(y,c,s)=>Math.exp(-(((y-c)/s)**2)),wide=y=>1+.03*cheek*bell(y,-.12,.11)-.022*temple*bell(y,.13,.09)+.05*jaw*bell(y,-.36,.1)
  return head.userData.face=shape(head,skin,rows.map(([y,w,d,z=0])=>[y,w*wide(y),d,z]),{mould}) // по этой поверхности ложатся синяки
}
