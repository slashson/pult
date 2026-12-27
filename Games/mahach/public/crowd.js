// Зрители за спинами бойцов: у каждой арены свои люди. Болеют за оба цвета, снимают драку на телефон и подпрыгивают от сильных ударов.
import {T,pi,smooth,add,lit,texture} from './model.js'
import {seed,join} from './kit.js'

const M=new T.Matrix4(),W=new T.Matrix4(),L=new T.Matrix4(),Q=new T.Quaternion(),P=new T.Vector3(),S=new T.Vector3(),E=new T.Euler(),C=new T.Color()
const put=(m,x,y,z,a=0,b=0,c=0,k=1,h=k,d=k)=>m.compose(P.set(x,y,z),Q.setFromEuler(E.set(a,b,c)),S.set(k,h,d))
// Где стоят, во что одеты и что держат. thin: в середине один ряд, чтобы не закрыть главный вид арены.
const looks=[
  {x:3.55,z:-3.95,rows:2,thin:1.1,wear:[0x2b2540,0xe9e2d6,0x8a2f4f,0x2f5a63,0xd98a4a,0x3a3f58,0xb9a7d0],under:[0xf2ece2,0x1d1b26,0xe9b85c],legs:[0x20222e,0x35456b,0xbfae94],sticks:true,phones:3,caps:.18,cap:[0xe8e0d2,0x22202c,0x2f6d62]},
  {x:3.1,z:-3.75,rows:2,wear:[0xffc400,0xffc400,0xd40511,0xffc400,0x2a2d38],under:[0xd40511,0x2a2d38],legs:[0x22242e,0x2c3040],phones:2,caps:.45,cap:[0xffc400,0xd40511,0x24262f],vest:true},
  {x:3.3,z:-4.85,rows:1,wear:[0xe9edf2,0xbfd2e8,0x3b4660,0xf2e6dc,0x59463e],under:[0xf4f1ea],legs:[0x23283a,0x4a4038],phones:2,ties:[0xa3202c,0x1f5b46,0x274b8a,0xc18a22],hats:[0xe0a92c,0xb3202e,0x2c6fb0,0x7c3fa0],glasses:.6},
  null,
  {x:3.15,z:-5.3,rows:1,many:9,wear:[0xe0a81c,0x1f4a9a,0xb3302c,0x2f7550,0x5a6276],under:[0xe8e6e0,0x2a2d38],legs:[0x23304c,0x2a2b33],rain:[0x1b56c4,0xe2242c,0xffd21a,0x2f9a5a,0xf0f2f5],bags:true,phones:1},
  null,
  null
]
const flesh=[0xf0b48f,0xd99a72,0xf6c7a4,0xa86c48,0xe5a57e],shades=[0x221814,0x4a2c1c,0x15141c,0x8a5a2c,0xc99a55,0x5a2a1e]
// Два лица на всех: спокойное и орущее. Меняются, когда толпа заводится.
let faces
const masks=()=>faces??=[0,1].map(loud=>texture((c,w,h)=>{
  for(const s of [-1,1]){
    const x=w/2+s*w*.17,y=h*.44;c.fillStyle='#fdf8f2';c.beginPath();c.ellipse(x,y,w*.088,h*(loud?.115:.1),0,0,7);c.fill();c.fillStyle='#241a1c';c.beginPath();c.ellipse(x-s*w*.008,y+h*.008,w*.05,h*.066,0,0,7);c.fill();c.fillStyle='#fff';c.beginPath();c.arc(x-w*.018,y-h*.02,w*.016,0,7);c.fill()
    c.strokeStyle='#2a1a16';c.lineWidth=w*.034;c.lineCap='round';c.beginPath();c.moveTo(x-s*w*.07,y-h*(loud?.19:.15));c.quadraticCurveTo(x+s*w*.03,y-h*(loud?.24:.185),x+s*w*.1,y-h*(loud?.17:.13));c.stroke()
    c.fillStyle='#e8604a2e';c.beginPath();c.ellipse(x+s*w*.07,h*.62,w*.075,h*.05,0,0,7);c.fill()
  }
  c.fillStyle='#8a4a3055';c.beginPath();c.ellipse(w/2,h*.57,w*.045,h*.032,0,0,7);c.fill()
  if(loud){c.fillStyle='#4a1418';c.beginPath();c.ellipse(w/2,h*.75,w*.115,h*.105,0,0,7);c.fill();c.fillStyle='#fff';c.fillRect(w*.42,h*.655,w*.16,h*.04);c.fillStyle='#d8606a';c.beginPath();c.ellipse(w/2,h*.815,w*.07,h*.035,0,0,7);c.fill()}
  else{c.strokeStyle='#5a2420';c.lineWidth=w*.028;c.beginPath();c.moveTo(w*.4,h*.705);c.quadraticCurveTo(w*.5,h*.785,w*.6,h*.705);c.stroke()}
},160,160))
const bone=(r,h)=>new T.CapsuleGeometry(r,h,3,10),orb=(r,a=14,b=10,...rest)=>new T.SphereGeometry(r,a,b,...rest)
// Рука растёт из плеча вниз и согнута в локте, чтобы её можно было просто повернуть.
const upper=[bone(.066,.17),0,-.12,.01,-.12],lower=[bone(.056,.16),0,-.31,.075,-.72],hand=[orb(.07,10,8),0,-.4,.155]
const body={
  torso:()=>join([new T.LatheGeometry([[0,-.3],[.185,-.3],[.205,-.22],[.19,-.04],[.215,.12],[.2,.22],[.12,.285],[0,.3]].map(([x,y])=>new T.Vector2(x,y)),18),0,0,0,0,0,0,1,1,.72],[bone(.075,.3),0,.18,0,0,0,pi/2]),
  shirt:()=>join([new T.CylinderGeometry(.2,.198,.44,10,1,true,-.34,.68),0,-.03,.006,0,0,0,1.02,1,.76]),
  legs:()=>join([bone(.09,.36),-.105,-.17,0],[bone(.09,.36),.105,-.17,0]),
  shoes:()=>join([orb(.1,10,8),-.115,-.44,.045,0,0,0,.9,.62,1.5],[orb(.1,10,8),.115,-.44,.045,0,0,0,.9,.62,1.5]),
  head:()=>join([orb(.235,20,14),0,0,0,0,0,0,1,1.04,.96],[orb(.05,8,6),-.235,-.02,0],[orb(.05,8,6),.235,-.02,0],[new T.CylinderGeometry(.075,.085,.14,10),0,-.27,-.01]),
  face:()=>join([orb(.241,16,12,pi*.5-.95,1.9,pi*.5-.86,1.72),0,0,0,0,0,0,1,1.04,.96]),
  short:()=>join([orb(.252,18,10,0,2*pi,0,pi*.5),0,.02,-.022,-.34],[orb(.1,8,6),.08,.2,.13,0,0,0,1.5,.7,1]),
  long:()=>join([orb(.258,18,10,0,2*pi,0,pi*.52),0,.02,-.024,-.36],[bone(.15,.24),0,-.13,-.13,0,0,0,1.45,1,.62],[orb(.09,8,6),-.2,-.1,.02,0,0,0,.7,2,1],[orb(.09,8,6),.2,-.1,.02,0,0,0,.7,2,1]),
  bun:()=>join([orb(.252,18,10,0,2*pi,0,pi*.5),0,.02,-.024,-.38],[orb(.11,10,8),0,.27,-.1]),
  cap:()=>join([orb(.262,18,8,0,2*pi,0,pi*.46),0,.045,-.01,-.1],[new T.CylinderGeometry(.19,.19,.024,16,1,false,-pi/2,pi),0,.075,.19,.14,0,0,1,1,1.15]),
  cone:()=>join([new T.ConeGeometry(.125,.32,12),0,.38,-.02,-.12],[orb(.04,8,6),0,.54,-.045]),
  sleeve:()=>join(upper,lower),fist:()=>join(hand),
  tie:()=>join([new T.BoxGeometry(.055,.3,.02),0,.0,.158,-.05],[new T.BoxGeometry(.07,.05,.035),0,.165,.135]),
  glasses:()=>join([new T.TorusGeometry(.062,.012,6,16),-.085,.03,.222],[new T.TorusGeometry(.062,.012,6,16),.085,.03,.222],[new T.BoxGeometry(.05,.012,.012),0,.035,.23]),
  phone:()=>join([new T.BoxGeometry(.12,.22,.018),0,-.44,.2,1.2]),
  stripe:()=>join([new T.CylinderGeometry(.207,.207,.05,18,1,true),0,-.08,0,0,0,0,1.02,1,.75]),
  stick:()=>join([new T.CapsuleGeometry(.032,.36,3,8),0,-.44,.34,pi/2-.2]),
  bag:()=>join([new T.BoxGeometry(.3,.32,.13),0,-.66,.12],[new T.TorusGeometry(.09,.012,5,12,pi),0,-.5,.12])
}
const forms={},form=k=>forms[k]??=body[k]()

export function crowd(root,stage,colors){
  const look=looks[stage],{x:wide,z,rows,wear,under,legs,y:lift=0,many=11,rain}=look,rnd=seed(7+stage*31),people=[],pick=a=>a[Math.floor(rnd()*a.length)]
  for(let r=0;r<rows;r++){
    const n=many-r
    for(let i=0;i<n;i++){
      const x=((i+.5)/n*2-1)*wide+(rnd()-.5)*.16;if(look.thin&&r&&Math.abs(x-.2)<look.thin)continue
      const capped=!rain&&rnd()<(look.caps??0)
      people.push({x,z:z-r*.62+rnd()*.2,h:.93+rnd()*.14+r*.08,phase:rnd()*7,speed:5+rnd()*2,main:rnd()<.5?0:1,wild:.5+rnd()*.6,turn:-x*.11+(rnd()-.5)*.3,skin:pick(flesh),top:pick(wear),tee:pick(under),pants:pick(legs),dye:pick(shades),hair:capped?'cap':pick(['short','short','long','bun','long']),clap:rnd()<.45,glass:rnd()<(look.glasses??.16)})
    }
  }
  // Кто-то обязательно снимает на телефон.
  people.filter((p,i)=>i%4===2).slice(0,look.phones??0).forEach(p=>p.film=true)
  const cloth=new T.MeshStandardMaterial({roughness:.82}),skin=new T.MeshStandardMaterial({roughness:.62}),sets=[]
  // Часть тела на всех, кому она положена: один вызов отрисовки.
  const part=(name,owners,mat,tint)=>{if(!owners.length)return;const m=add(root,new T.InstancedMesh(form(name),mat,owners.length));m.frustumCulled=false;if(tint)owners.forEach((p,i)=>m.setColorAt(i,C.set(tint(p,i))));const s={m,owners};sets.push(s);return s}
  const on=(name,at,owners,mat,tint)=>{const s=part(name,owners,mat,tint);if(s)s.at=at;return s}
  const all=people,half=(name,at,owners,mat,tint)=>{for(const s of [0,1])on(name,at+s,owners,mat,tint)}
  on('legs','low',all,cloth,p=>p.pants);on('shoes','low',all,cloth,(p,i)=>i%3?0xe9e6e0:0x1c1a22);on('torso','core',all,cloth,p=>p.top);on('shirt','core',all.filter(p=>!look.vest),cloth,p=>p.tee)
  if(look.vest)on('stripe','core',all,cloth,p=>p.top===0xffc400?0xd40511:0xffc400)
  on('head','head',all,skin,p=>p.skin);masks().forEach((map,i)=>on('face','face'+i,all,new T.MeshStandardMaterial({map,transparent:true,roughness:.6,polygonOffset:true,polygonOffsetFactor:-1})))
  for(const k of ['short','long','bun','cap'])on(k,'head',all.filter(p=>p.hair===k),cloth,p=>k==='cap'?pick(look.cap):p.dye)
  half('sleeve','arm',all,cloth,p=>p.top);half('fist','arm',all,skin,p=>p.skin)
  const dark=new T.MeshStandardMaterial({color:0x15141c,roughness:.35,metalness:.3})
  on('glasses','head',all.filter(p=>p.glass),dark);if(look.ties)on('tie','core',all,cloth,()=>pick(look.ties));if(look.hats)on('cone','head',all.filter(p=>p.hair!=='bun'),cloth,()=>pick(look.hats))
  const shooters=all.filter(p=>p.film);on('phone','arm1',shooters,dark)
  if(look.sticks)for(const c of [0,1])for(const s of [0,1])on('stick','arm'+s,all.filter(p=>!p.film&&p.main===s&&(p.phase*10&1)===c),lit(colors[c]))
  if(look.bags)on('bag','bag',all.filter((p,i)=>i%2),cloth,(p,i)=>i%2?0x0050aa:0xffe000)
  // Под дождём каждый второй с зонтом.
  let tops,poles;if(rain){all.forEach((p,i)=>p.dry=!(i%2)&&!p.film);const dome=new T.SphereGeometry(.68,8,4,0,2*pi,0,pi*.36);dome.scale(1,.74,1);forms.dome??=dome;forms.pole??=new T.CylinderGeometry(.014,.014,.8,6);const own=all.filter(p=>p.dry);tops=on('dome','dome',own,new T.MeshStandardMaterial({roughness:.6,flatShading:true,side:T.DoubleSide}),(p,i)=>rain[i%rain.length]);poles=on('pole','pole',own,cloth,()=>0x9aa3b0)}
  let mood=0,loud=0
  const slots=people.map(()=>({low:new T.Matrix4(),core:new T.Matrix4(),head:new T.Matrix4(),face0:new T.Matrix4(),face1:new T.Matrix4(),arm0:new T.Matrix4(),arm1:new T.Matrix4(),bag:new T.Matrix4(),dome:new T.Matrix4(),pole:new T.Matrix4()}))
  people.forEach((p,i)=>p.i=i)
  return {
    cheer(v){mood=Math.min(1.5,Math.max(mood,v))},
    step(t,dt){
      mood*=Math.exp(-dt*1.25);loud+=(Number(mood>.3)-loud)*Math.min(1,dt*9)
      people.forEach((p,i)=>{
        const o=slots[i],e=Math.min(1,mood*p.wild+.1),beat=Math.sin(t*p.speed*(.62+.4*e)+p.phase),j=Math.abs(beat),jump=j*(.012+.32*e*Number(mood>.12)),sway=Math.sin(t*2.2+p.phase)
        put(W,p.x+sway*.03,lift+jump+.49*p.h,p.z,0,p.turn,-sway*.035,p.h)
        const set=(m,...a)=>m.multiplyMatrices(W,put(L,...a))
        set(o.low,0,0,0);set(o.core,0,.32,0,.05+.08*e*beat,sway*.08);const nod=.06*Math.sin(t*4.4+p.phase),yell=mood>.3&&p.wild*mood>.28
        set(o.head,sway*.012,.86,.02,nod-.1*e,sway*.12,-sway*.05);o.face0.copy(o.head);o.face1.copy(o.head);(yell?o.face0:o.face1).scale(S.setScalar(0))
        const raise=smooth(e*1.3-.12)
        for(const s of [0,1]){
          const d=s?1:-1;let out=.16+.05*sway*d,fore=-.25-.1*j
          if(p.film){out=.12;fore=-1.75+.05*beat;if(!s){out=.2;fore=-.5}}
          else if(p.dry&&s===p.main){out=.1;fore=-1.25}
          else if(mood>.18){const up=raise*(s===p.main?1:mood>.45?1:.25);out+=2.35*up+.22*j*up;fore*=1-up*.6}
          else if(p.clap){out=-.3-.1*beat;fore=-1.05}
          else if(look.sticks&&s===p.main){out=.5+.35*beat;fore=-1.35}
          set(o['arm'+s],d*.235,.52,0,fore,0,d*out)
        }
        set(o.bag,p.main?-.3:.3,.5,.05,.06*sway)
        if(p.dry){const d=p.main?1:-1;set(o.dome,d*.2+sway*.02,1.12,.22,.12,p.phase,-d*.12);set(o.pole,d*.22,.92,.3,.12,0,-d*.1)}
      })
      for(const {m,owners,at} of sets){owners.forEach((p,i)=>m.setMatrixAt(i,slots[p.i][at]));m.instanceMatrix.needsUpdate=true}
    }
  }
}
