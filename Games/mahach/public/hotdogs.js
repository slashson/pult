// Средний супер Паши: одним движением готовит целый прилавок хот-догов с горой корейской морковки и подбрасывает их навесом на соперника.
import {T,pi,clamp,smooth,group,box,tube,lit,paint,sign,mesh} from './model.js'
import {dice} from './sculpt.js'
const lerp=T.MathUtils.lerp
export const crumbs=[0xff8a1c,0xf26f12,0xffab42,0xff8a1c,0xe0a050]

/* ---------- один хот-дог ---------- */
// Всё собрано в одну сетку с цветом в вершинах: двенадцать хот-догов — двенадцать вызовов отрисовки.
const crust=new T.MeshStandardMaterial({vertexColors:true,roughness:.52,metalness:.02,side:T.DoubleSide})
function sheet(){
  const pos=[],col=[],index=[],tint=new T.Color()
  return {
    // point(u,v) — точка, shade(u,v) — цвет. Сетка n на m.
    surface(n,m,point,shade){
      const at=pos.length/3
      for(let j=0;j<=n;j++)for(let k=0;k<=m;k++){pos.push(...point(j/n,k/m));tint.copy(shade(j/n,k/m));col.push(tint.r,tint.g,tint.b)}
      for(let j=0;j<n;j++)for(let k=0;k<m;k++){const a=at+j*(m+1)+k,b=a+m+1;index.push(a,b,a+1,b,b+1,a+1)}
    },
    done(){
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.setIndex(index);geo.computeVertexNormals();return geo
    }
  }
}
const oranges=[0xff8a1c,0xf47312,0xffa437,0xee6a10].map(x=>new T.Color(x))
// Полоска моркови: тонкая трёхгранная лента по дуге от p через изгиб q.
function strand(s,p,q,r,shade){
  const a=new T.Vector3(...p),b=new T.Vector3(...q),c=new T.Vector3(...r),curve=new T.QuadraticBezierCurve3(a,b,c),v=new T.Vector3()
  s.surface(7,3,(u,k)=>{curve.getPoint(u,v);const w=.017*(1-.5*Math.abs(u*2-1)**4),f=k*2*pi;return [v.x+Math.sin(f)*w*.5,v.y+Math.cos(f)*w,v.z+Math.sin(f)*w]},()=>shade)
}
let shape=null
function hotdog(){
  if(shape)return shape
  const s=sheet(),rand=dice(11),gold=new T.Color(0xd98a36),pale=new T.Color(0xf4cf8c),burnt=new T.Color(0x35180a),meat=new T.Color(0xb4452a),dark=new T.Color(0x7d2a18),c=new T.Color()
  const loaf=(half,r,p=5)=>(u,f)=>{const x=u*2-1,k=(1-Math.abs(x)**p)**.5;return [x*half,Math.cos(f)*r*k,Math.sin(f)*r*k]}
  // Булка: нижняя половина лежит, верхняя откинута назад. На корке полосы от гриля, как на настоящих.
  for(const top of [0,1]){
    const body=loaf(.5,.17),tilt=top?-.5:.42,co=Math.cos(tilt),si=Math.sin(tilt)
    s.surface(34,14,(u,k)=>{const [x,y,z]=body(u,k*2*pi),Y=y*.74,Z=z*1.12;return [x,Y*co-Z*si+(top?.17:-.11),Y*si+Z*co+(top?-.07:.05)]},
      (u,k)=>{const up=Math.cos(k*2*pi)*(top?1:-1),bar=smooth((Math.sin(u*38)-.15)*2)*smooth((up-.05)*2.4)*smooth(u*7)*smooth((1-u)*7);return c.copy(pale).lerp(gold,smooth(up+.75)).lerp(burnt,.86*bar)})
  }
  const body=loaf(.57,.1,8)
  s.surface(22,10,(u,k)=>{const [x,y,z]=body(u,k*2*pi);return [x,y+.03+.09*x*x,z+.05]},(u,k)=>c.copy(meat).lerp(dark,.6*smooth(Math.abs(u*2-1)*5-4)+.25*smooth(Math.sin(k*2*pi+1))))
  // Морковка по-корейски: гора сверху и бахрома через край.
  for(let j=0;j<44;j++){
    const x=(rand()*2-1)*.4,over=j%6===0,h=.1+.1*rand()*(1-x*x*3),way=rand()<.5?-1:1,len=.1+.17*rand()
    const p=[x-way*len,h-.05*rand(),.1+.1*rand()],q=[x,h+.1*rand(),.16+.1*rand()],r=over?[x+way*len*.6,-.08-.09*rand(),.27+.03*rand()]:[x+way*len,h-.08*rand(),.14+.12*rand()]
    strand(s,p,q,r,oranges[j%4])
  }
  return shape=s.done()
}
let tuft=null
// Щепотка моркови: сыплется из руки, пока он ведёт ею над прилавком.
function pinch(){
  if(tuft)return tuft
  const s=sheet(),rand=dice(5);for(let j=0;j<7;j++){const f=()=>(rand()-.5)*.3;strand(s,[f(),f(),f()],[f(),f()+.1,f()],[f(),f(),f()],oranges[j%4])}
  return tuft=s.done()
}
// Морковка на голове у того, в кого попали: пряди свисают, как волосы, сверху лежит хот-дог.
export function wig(root){
  const g=group(root),s=sheet(),rand=dice(29);g.visible=false
  for(let j=0;j<92;j++){
    const a=j*2.4,low=.5+.62*rand(),front=Math.sin(a)>.2,drop=front?.2+.34*rand():low,k=.66+.05*rand(),x=Math.cos(a),z=Math.sin(a)
    strand(s,[x*.16+.1*(rand()-.5),.74+.12*rand(),z*.16],[x*k*1.12,.72-.1*rand(),z*k*1.12],[x*(k+.03)+.08*(rand()-.5),.62-drop,z*(k+.05)],oranges[j%4])
  }
  mesh(g,s.done(),crust,0,0,0);const top=mesh(g,hotdog(),crust,0,.94,.1);top.rotation.set(.3,.35,.12);top.scale.setScalar(.95);return g
}

/* ---------- прилавок ---------- */
const TOP=1.14,DEPTH=1.02
function counter(g){
  const steel=paint(0xb9c2cc,.3,.6),dark=paint(0x23262e,.5,.3)
  box(g,0xffcc00,0,.58,0,2.62,.86,.8,.04);box(g,0xd40511,0,.22,.01,2.64,.14,.81,.03);box(g,steel,0,TOP-.09,0,2.8,.09,.98,.03)
  sign(g,'ХОТ-ДОГИ',0,.63,.412,2.2,.46,'#d40511',null,'900',true)
  for(const x of [-.98,.98])for(const z of [-.24,.3]){const w=tube(g,dark,x,.13,z,.14,.09);w.rotation.x=pi/2}
  // Миска с запасом моркови и щипцы.
  tube(g,paint(0xdfe9f2,.1,.2),-1.17,TOP+.08,.16,.2,.2,.13);const heap=mesh(g,pinch(),crust,-1.17,TOP+.2,.16);heap.scale.setScalar(1.25)
}
function tray(g){
  box(g,paint(0x3f6278,.45,.25),0,0,0,2.3,.05,.86,.02);for(const z of [-.42,.42])box(g,paint(0x547c94,.4,.3),0,.05,z,2.3,.08,.04,.01);for(const x of [-1.14,1.14])box(g,paint(0x547c94,.4,.3),x,.05,0,.04,.08,.86,.01)
}
// Три в ряд, четыре ступеньки. Летят тремя волнами: по волне на удар.
const slots=Array.from({length:12},(_,j)=>{const row=Math.floor(j/3);return {x:-.74+j%3*.77,y:.15+.19*row,z:.27-.18*row,wave:(j+row)%3,lead:j<3}})
export function pashaActs(thing,s){
  const cart=thing(counter),plate=thing(tray),rand=dice(3)
  const dogs=slots.map((o,j)=>({...o,off:(rand()-.5)*.8,late:.07*rand(),turn:rand()*.6-.3,kick:(rand()-.35)*3.4,g:thing(g=>{mesh(g,hotdog(),crust,0,0,0)})}))
  const pinches=Array.from({length:9},(_,j)=>({x:-.95+j*.24,g:thing(g=>{mesh(g,pinch(),crust,0,0,0)})}))
  let spot=0
  const FROM=.18,TO=.44,LIFT=.62 // рука идёт над подносом с FROM до TO, в LIFT поднос подбрасывает
  return {
    hide(){},
    mid(a,def,X,dist,aim,hand,other,first,pos){
      if(first)spot=pos
      const mid=spot+s*.16,up=smooth(a/.13)*(1+.1*Math.exp(-a*14)*Math.sin(a*38)),down=smooth((a-1.05)/.3),low=(up-1-down)*2.3
      const toss=a<LIFT-.1?0:a<LIFT?-.12*smooth((a-LIFT+.1)/.1):.62*Math.sin(pi*clamp((a-LIFT)/.32)),tilt=toss*.42
      cart.visible=plate.visible=a<1.36;cart.position.set(mid,low,DEPTH);plate.position.set(mid,low+TOP+Math.max(-.03,toss),DEPTH);plate.rotation.z=-s*tilt
      for(const {x,g} of pinches){
        const age=a-(FROM+(TO-FROM)*(x+.95)/1.92);if(age<0||age>.2)continue
        g.visible=true;g.position.set(mid+s*x,TOP+.95-.4*age/.2-7*age*age,DEPTH);g.rotation.set(age*9,x*5,age*12);g.scale.setScalar(1.2)
      }
      dogs.forEach((d,j)=>{
        const {g}=d,made=FROM+(TO-FROM)*(d.x+.74)/1.56,age=a-made;if(age<0)return
        const hit=def.hits[d.wave][0]+(d.lead?0:d.late),sx=mid+s*d.x,sy=TOP+d.y,sz=DEPTH+d.z,k=.62
        g.visible=true
        if(a<LIFT){g.position.set(sx,low+sy+(a>LIFT-.1?toss:0)+.16*Math.sin(pi*clamp(age/.13)),sz);g.rotation.set(.32,0,0);g.scale.setScalar(k*smooth(age/.08)*(1+.35*Math.exp(-age*17))+.001);return}
        const ex=X(dist+(d.lead?-.05:d.off)),ey=d.lead?aim.head+.42:lerp(aim.chest,aim.head+.35,(j*7%5)/4),ez=d.lead?.25:.15+.5*((j*5)%4)/4
        if(a<hit){
          const u=(a-LIFT)/(hit-LIFT),grow=lerp(k,.86,smooth(u*2))
          g.position.set(lerp(sx,ex,u),lerp(sy,ey,u)+5.2*u*(1-u),lerp(sz,ez,u));g.rotation.set(.32+.3*Math.sin(u*7+j),d.turn*u,-s*2*pi*u*(j%2?1:2));g.scale.setScalar(grow);return
        }
        // Отскочил от соперника, шлёпнулся на пол и исчез.
        const old=a-hit;if(old>.95){g.visible=false;return}
        const y=ey+1.6*old-9.5*old*old,flat=y<.16
        g.position.set(ex+s*d.kick*Math.min(old,.55),flat?.16:y,ez+.5*Math.min(old,.5));g.rotation.set(flat?.5:.32+old*5,d.turn,flat?0:-s*old*8);g.scale.setScalar(.86*(1-smooth((old-.68)/.25))+.001)
      })
    }
  }
}
