// Суперы DiMos. Средний: Дима запрыгивает в люк Субару и сбивает ею соперника. Главный: с неба падает диджейская стойка, и звук бьёт из колонок.
import {T,pi,clamp,smooth,group,mesh,box,ball,tube,hoop,lit,paint,sign,glow,texture} from './model.js'
import {car} from './cars.js'
import {fuse} from './kit.js'
import {volna} from './volny.js'
const lerp=T.MathUtils.lerp
export const scrap=[0x1f4fc4,0x15171c,0xe0a92c]
const neon=[0xff388e,0x8e66ff,0x4feaff]

/* ---------- Субару ---------- */
// Где середина машины в секунду a, считая от Димы к сопернику: подлетает задом наперёд экрана, газует, бьёт носом, сдаёт назад.
const HIT=.96,BACK=1.08,IN=[.12,.44],OUT=[1.16,1.54],HATCH=-.35,SEAT=.5,NOSE=3.5
// Вплотную разбегается с места поближе: иначе машина не влезла бы в кадр.
export const runway=dist=>Math.min(-1.7,dist-NOSE-1.5)
export function drive(a,dist){
  const stop=dist-NOSE,start=runway(dist)
  if(a<IN[1])return start-11*(1-clamp((a-.02)/.42))**2
  if(a<.54)return start
  if(a<HIT)return lerp(start,stop,((a-.54)/(HIT-.54))**2)
  if(a<BACK)return stop+.8*(1-(1-(a-HIT)/(BACK-HIT))**2)
  // Назад уезжает так быстро, чтобы Дима приземлился уже на пустое место, как бы далеко ни стоял соперник.
  return stop+.8-Math.max(26,(stop+5)/(OUT[1]-BACK)**2)*(a-BACK)**2
}
// Где в это время сам Дима: прыжок в люк, поездка, прыжок обратно.
export function seat(a,dist,out){
  const at=t=>drive(t,dist)+HATCH
  if(a<IN[1]){const u=clamp((a-IN[0])/(IN[1]-IN[0]));out.x=lerp(0,at(IN[1]),u);out.y=SEAT*u+1.5*u*(1-u)}
  else if(a<OUT[0]){out.x=at(a);out.y=SEAT+(a>HIT?.24*Math.sin(pi*clamp((a-HIT)/.16)):.02*Math.sin(a*70))}
  else{const u=clamp((a-OUT[0])/(OUT[1]-OUT[0]));out.x=lerp(at(OUT[0]),0,u);out.y=SEAT*(1-u)+2.8*u*(1-u)}
  return out
}
// Веер света от фар, дым из-под колёс и лучи над колонками: мягкие, света на арене не добавляют.
const soft=(color,opacity)=>new T.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide})
function beam(g,color,long,near,far,opacity){
  const geo=new T.BufferGeometry(),c=new T.Color(color)
  geo.setAttribute('position',new T.Float32BufferAttribute([0,near,0,0,-near,0,long,far,0,long,-far,0],3))
  geo.setAttribute('color',new T.Float32BufferAttribute([c.r,c.g,c.b,c.r,c.g,c.b,0,0,0,0,0,0],3));geo.setIndex([0,1,2,1,3,2])
  const m=soft(0xffffff,opacity);m.vertexColors=true;return mesh(g,geo,m,0,0,0)
}
let cloud
const smoke=()=>cloud??=texture((c,w,h)=>{for(let k=0;k<9;k++){const x=w*(.5+.2*Math.cos(k*2.4)),y=h*(.5+.2*Math.sin(k*2.4)),r=w*.26,q=c.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,'#ffffffa0');q.addColorStop(1,'#ffffff00');c.fillStyle=q;c.fillRect(0,0,w,h)}},128,128)
const PLATE='SO AMI 1',GOLD=0xe0a92c,BLUE=0x1f4fc4
function plate(g){box(g,0x15171c,0,0,0,.8,.24,.03,.02);box(g,0xf2f4f8,0,0,.012,.76,.2,.02,.015);box(g,0x1546b0,-.34,0,.02,.075,.2,.012);sign(g,PLATE,.035,0,.028,.62,.16,'#15161a',null,'bold')}
// Передний бампер. После удара он отваливается и прыгает по арене.
function bumper(g){
  box(g,BLUE,0,0,0,.16,.24,1.72,.06);box(g,0x0b0c10,-.07,-.02,0,.05,.12,1.0,.02);box(g,0x15171c,0,-.125,0,.15,.02,1.64,.008);box(g,GOLD,-.085,-.1,0,.02,.025,1.6,.008)
  for(const k of [-1,1]){tube(g,0x15171c,-.075,0,k*.66,.085,.04).rotation.z=pi/2;ball(g,lit(0xffd98a),-.09,0,k*.66,.03,.06,.06)}
  const card=group(g,-.1,.03,0);card.rotation.y=-pi/2;card.scale.setScalar(.7);plate(card);fuse(g)
}
function subaru(g,i){
  const {all:body}=car(g,'estate',BLUE,PLATE,{x:0,z:0,turn:i?0:pi})
  // Воздухозаборник на капоте, шесть звёзд на носу, рейлинги, два выхлопа и золотая полоса по борту.
  box(body,BLUE,-1.42,.965,0,.44,.13,.62,.05);box(body,0x07080c,-1.63,.965,0,.04,.075,.5,.015)
  const badge=group(body,-2.29,.66,0);ball(badge,0x15307c,0,0,0,.03,.075,.15);for(const [y,z,r] of [[.012,-.07,.028],[.03,.02,.016],[.03,.075,.016],[-.012,0,.016],[-.03,.055,.016],[-.012,.1,.016]])ball(badge,lit(0xdfe6f2),-.026,y,z,.012,r,r)
  for(const k of [-1,1]){box(body,0x15171c,.55,1.45,k*.6,1.5,.035,.04,.012);tube(body,0xb9c1cc,2.3,.27,k*.5,.07,.2).rotation.z=pi/2;tube(body,0x07080c,2.37,.27,k*.5,.052,.1).rotation.z=pi/2;box(body,GOLD,-.02,.47,k*.925,2.0,.035,.02)}
  fuse(body)
  // Золотые диски со спицами. Крутятся, и видно, что машина буксует и едет.
  g.userData.wheels=[-1,1].flatMap(k=>[-1.42,1.36].map(x=>{
    const w=group(body,x,.33,k*.965);tube(w,0x0b0c10,0,0,0,.235,.02,.235,32).rotation.x=pi/2;hoop(w,GOLD,0,0,k*.012,.218,.022)
    for(let n=0;n<6;n++){const a=n*pi/3;box(w,GOLD,Math.sin(a)*.11,Math.cos(a)*.11,k*.016,.034,.2,.02).rotation.z=-a}
    ball(w,GOLD,0,0,k*.022,.045,.045,.02);fuse(w);return w
  }))
  bumper(g.userData.bumper=group(body,-2.3,.42,0))
  const rays=[.1,-.12].map(z=>{const r=group(body,-2.3,.68,z+.6*(i?1:-1));r.rotation.z=pi+.03;beam(r,0xffe2a0,2.7,.09,.46,.24);return r});g.userData.rays=rays
  for(const k of [-1,1])sign(body,'SUBARU',.1,.62,k*.935,1.15,.26,'#ffd34a').rotation.y=k<0?pi:0
  box(body,0x1f4fc4,2.05,1.28,0,.34,.05,1.5,.02);for(const k of [-1,1])box(body,0x15171c,2.05,1.14,k*.55,.1,.26,.05)
  for(const k of [-1,1])ball(body,lit(0xfff0c0),-2.24,.68,k*.58,.07,.1,.2)
  // Открытый люк, из него Дима торчит по пояс.
  box(body,0xb9c1cc,.25,1.455,0,.86,.05,.98,.02);box(body,0x07080c,.25,1.47,0,.74,.04,.86,.02);box(body,0x15171c,.86,1.5,0,.44,.04,.9,.015)
  g.scale.setScalar(1.4)
}

/* ---------- диджейская стойка ---------- */
// Нота: вылетает из колонок вместе с басом.
function note(g,j){const m=lit(neon[j%3]);ball(g,m,0,0,0,.11,.085,.05).rotation.z=.4;box(g,m,.095,.2,0,.03,.42,.03);if(j%2){box(g,m,.29,.39,0,.42,.07,.03);box(g,m,.48,.2,0,.03,.42,.03);ball(g,m,.385,0,0,.11,.085,.05).rotation.z=.4}else box(g,m,.17,.33,0,.16,.05,.03).rotation.z=-.7;fuse(g)}
// След на сопернике: розовая этикетка с пластинки или номер Субару на лбу.
export function souvenir(root){
  const g=group(root),label=group(g),card=group(g),notes=group(g);g.visible=false
  tube(label,0x1b1826,0,0,0,.235,.02,.235,36).rotation.x=pi/2;tube(label,0xd73175,0,0,.012,.215,.02,.215,36).rotation.x=pi/2
  sign(label,'SoAmI',0,.05,.026,.36,.13,'#fff9ef',null,'900',true);tube(label,0x141421,0,-.05,.016,.026,.02).rotation.x=pi/2
  card.scale.setScalar(1.05);plate(card);for(const k of [-1,1])ball(card,0xb9c1cc,k*.36,.08,.03,.018)
  const ring=[0,1,2].map(j=>{const n=group(notes);note(n,j);n.scale.setScalar(.55);return n})
  g.userData.show=(kind,old,calm)=>{
    label.visible=notes.visible=kind==='label';card.visible=kind==='plate'
    const slap=Math.exp(-old*9)*Math.sin(old*38);label.rotation.z=.2+.7*slap;card.rotation.z=-.16+.6*slap
    ring.forEach((n,j)=>{const a=(calm?1:4.2)*old+j*2.1;n.position.set(.72*Math.cos(a),.42+.12*Math.sin(a*1.7),.3*Math.sin(a));n.rotation.z=.25*Math.sin(old*9+j)})
  }
  return g
}
const TOP=1.22,DEPTH=1.0,SIDE=1.42
function booth(g){
  const shell=paint(0x1b1826,.4,.3),metal=paint(0xaab0c0,.3,.6)
  box(g,shell,0,.56,0,2.2,1.1,.66,.05);box(g,lit(neon[0]),0,1.1,.335,2.1,.035,.02);box(g,lit(neon[2]),0,.05,.335,2.1,.035,.02)
  sign(g,'SoAmI',0,.74,.338,1.7,.5,'#fff6fb',null,'900',true)
  g.userData.bars=Array.from({length:15},(_,j)=>box(g,lit(neon[j%3]),-.94+j*.134,.12,.34,.09,.1,.02))
  // Верх наклонён к зрителям: видно, что именно он крутит.
  const deck=group(g,0,TOP,0);deck.rotation.x=.42
  box(deck,shell,0,0,0,2.3,.1,.86,.03);box(deck,metal,0,.055,0,.52,.02,.76,.01)
  const plates=[-.76,.76].map(x=>{
    tube(deck,metal,x,.06,0,.37,.03);const p=group(deck,x,.09,0);tube(p,paint(0x15131f,.3,.5),0,0,0,.33,.03,.33,40)
    for(const r of [.2,.26,.31])hoop(p,0x4a4260,0,.018,0,r,.005).rotation.x=pi/2
    tube(p,0xd73175,0,.012,0,.13,.03);box(p,0xffffff,0,.03,.2,.035,.01,.18);return p
  })
  const pads=[];for(let j=0;j<8;j++)pads.push(box(deck,lit(neon[j%3]),-.17+(j%4)*.113,.075,.14+Math.floor(j/4)*.12,.085,.03,.085))
  box(deck,0x0b0a12,0,.07,-.02,.44,.01,.03);const fader=box(deck,0xffffff,-.18,.1,-.02,.07,.08,.12,.01)
  const knob=group(deck,0,.07,-.23);tube(knob,0x3a0d14,0,0,0,.15,.05);const button=tube(knob,lit(0xff2433),0,.05,0,.12,.08)
  Object.assign(g.userData,{plates,pads,fader,button})
}
function speaker(g){
  const wood=paint(0x17151f,.55,.15),rim=paint(0xaab0c0,.3,.6),cone=paint(0x2c2a38,.7,.05)
  box(g,wood,0,1.35,0,1.02,2.7,.8,.05);box(g,lit(neon[1]),0,2.62,.405,.9,.04,.02);box(g,lit(neon[0]),0,.08,.405,.9,.04,.02)
  g.userData.cones=[[.62,.42],[1.52,.42],[2.24,.2]].map(([y,r],j)=>{
    tube(g,rim,0,y,.4,r,.05,r,36).rotation.x=pi/2;const c=group(g,0,y,.42)
    tube(c,cone,0,0,.01,r*.88,.05,r*.88,36).rotation.x=pi/2;ball(c,lit(neon[j]),0,0,.05,r*.34,r*.34,r*.24);hoop(c,0x4a4260,0,0,.035,r*.68,.014);return c
  })
  g.userData.halo=glow(g,neon[0],0,1.5,.6,2.6,.5)
}
// Машина всегда впереди декораций: сначала её силуэт стирает глубину арены, потом рисуется она сама. Иначе такси, колонка или стена у края протыкала бы её на ходу.
const clear=new T.ShaderMaterial({colorWrite:false,depthFunc:T.AlwaysDepth,fragmentShader:'void main(){gl_FragColor=vec4(0.);}',vertexShader:'void main(){vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\ngl_Position=projectionMatrix*modelViewMatrix*p;gl_Position.z=gl_Position.w*.99999;}'})
function wayFor(g){
  const list=[];g.traverse(o=>{if(o.isMesh&&!o.material.transparent)list.push(o)})
  for(const o of list){const m=o.isInstancedMesh?new T.InstancedMesh(o.geometry,clear,o.count):new T.Mesh(o.geometry,clear);if(o.isInstancedMesh)m.instanceMatrix=o.instanceMatrix;m.renderOrder=-5;m.name='просвет';o.add(m)}
}
export function dimosActs(thing,s,i,def){
  const ride=thing(g=>{subaru(g,i);wayFor(g)}),table=thing(booth),towers=[-1,1].map(()=>thing(speaker))
  // Звук из колонок: по волне из каждой, живут по тому, что играет.
  const sound=[0,1].map(j=>thing(g=>{g.userData.wave=volna(g,{colors:j?[neon[0],neon[1],neon[2]]:[neon[2],neon[1],neon[0]]})}))
  // Дым из-под колёс: [секунда приёма, с какой оси, сколько держится].
  const puffs=[.24,.29,.34,.39,.44,.5,.55,.59,.63,.67,.72,.77].map((at,j)=>{const g=thing(g=>{const m=new T.Sprite(new T.SpriteMaterial({map:smoke(),color:j%3?0xd9dbe6:0xb9a9cf,transparent:true,depthWrite:false}));g.add(m);g.userData.m=m.material;m.material.rotation=j*1.3});return {g,at,axle:at<.46?j%2?1:-1:-1}})
  const loose=thing(bumper),notes=Array.from({length:10},(_,j)=>thing(g=>note(g,j)))
  const lasers=Array.from({length:6},(_,j)=>thing(g=>beam(g,neon[j%3],6.4,.02,.13,.75)))
  let spot=0,far=3,rushing=false
  // Соперник после удара может отойти, а машина уже едет по своей дороге.
  const road=(a,dist)=>{if(a<HIT)far=dist;return far}
  return {
    hide(){rushing=false},
    seat(a,dist,out){return seat(a,road(a,dist),out)},
    mid(a,def,X,dist){
      const x=drive(a,road(a,dist)),still=drive(Math.max(0,a-.03),far),push=(x-still)/.03
      if(a>1.95)return
      rushing=ride.visible=true;ride.position.set(X(x),.03*Math.abs(Math.sin(a*42)),-.12)
      // Клюёт носом на тормозах, приседает на разгоне, вздрагивает от удара.
      const dive=(a<IN[1]?-.05*smooth(a/.4):a<HIT?.05*smooth((a-.54)/.1):a<BACK?-.09*Math.sin(pi*(a-HIT)/(BACK-HIT)):-.04)*Math.min(1,Math.abs(push)/4)
      ride.rotation.set(0,s*.015*Math.sin(a*24),s*dive)
      // Колёса крутятся от дороги, а перед рывком ещё и буксуют. Фары бьют в соперника до самого удара.
      const {wheels,bumper:own,rays}=ride.userData,slip=a>.4&&a<.8?(a-.4)*46:a>=.8?18.4:0
      for(const w of wheels)w.rotation.z=x/.46+slip
      for(const r of rays)r.visible=a>.12&&a<HIT
      own.visible=a<HIT
      puffs.forEach(({g,at,axle},j)=>{
        const u=(a-at)/.42;if(u<=0||u>=1)return
        g.visible=true;g.position.set(X(drive(at,far)+axle*1.95-.5*u-(axle<0?.5*u:0)),.28+.75*u*(1+j%3*.3),.95+.06*(j%4))
        g.scale.setScalar(.8+1.9*u);g.userData.m.opacity=.95*(1-u)**1.2*smooth(u*8)
      })
      // Бампер подлетает и скачет в сторону зрителя.
      const b=a-HIT;loose.visible=b>=0&&b<.95
      if(loose.visible){
        const one=b<.5,u=one?b/.5:Math.min(1,(b-.5)/.26),h=one?1.5:.4
        loose.position.set(X(far-.55-1.5*Math.min(.76,b)),.2+(one?.4*(1-u):0)+4*h*u*(1-u),.7+.9*Math.min(.76,b));loose.rotation.set(b<.76?.5*Math.sin(b*9):.1,(i?0:pi)+b*.9,s*(b<.76?-b*16.5:-12.566));loose.scale.setScalar(1.4*(1-smooth((b-.8)/.15))+.001)
      }
    },
    main(a,show,def,X,dist,first,pos,aim,hand,other){
      if(first){spot=pos;for(const g of sound)g.userData.wave.hide()}
      const prep=def.prep,gone=smooth((show-prep-def.dur+.3)/.3),near=spot
      const drop=(at,g)=>{const u=clamp((show-at+.26)/.26),bump=u<1?0:.12*Math.exp(-(show-at)*14)*Math.cos((show-at)*36);g.visible=show<prep+def.dur;g.position.y=7.5*(1-u*u)+(g===table?-1.7:8)*gone*gone;g.scale.set(1+bump*.5,1-bump,1+bump*.5)}
      // Удар баса: колонки подпрыгивают, диффузоры вылетают. До него они тихо качают в такт его рукам.
      let boom=0;for(const [at] of def.hits){const old=show-prep-at+.2;if(old>0)boom=Math.max(boom,Math.exp(-old*6))}
      const tick=[.52,.76,.95,1.09].reduce((m,at)=>show>at?Math.max(m,Math.exp(-(show-at)*12)):m,0),pulse=Math.max(boom,tick*.45)
      drop(.3,table) // колонки в конце улетают вверх, а пульт уходит в пол: он стоит перед Димой и закрыл бы ему лицо
      table.position.x=near+s*.1;table.position.z=DEPTH
      towers.forEach((g,j)=>{
        drop(.2+j*.06,g);g.position.x=near+s*(j?SIDE:-SIDE);g.position.z=-.72;g.position.y+=.16*boom*Math.abs(Math.sin(show*40));g.rotation.y=s*.5
        for(const c of g.userData.cones)c.scale.set(1+.1*pulse,1+.1*pulse,1+3.4*pulse)
        g.userData.halo.material.opacity=.1+.8*pulse
      })
      const {plates,pads,fader,button,bars}=table.userData,busy=show>.84&&show<1.2
      // Пластинка под рукой ходит вместе с ней, вторая крутится сама.
      const own=s>0?0:1;plates[own].rotation.y=busy?-(hand.x-near)*4.6:-show*3;plates[1-own].rotation.y=-show*3
      fader.position.x=clamp((show-.66)/.1)*.36*s-.18*s;button.position.y=.05-.045*Math.max(0,...[.52,2.06].map(at=>show>at-.02?Math.exp(-(show-at)*9):0))
      pads.forEach((p,j)=>{p.scale.y=.03*(1+2.2*(Math.sin(show*17+j*2.4)>.2?1:0)*(.3+pulse))})
      bars.forEach((b,j)=>{const h=.07+.26*(.25+pulse)*(.55+.45*Math.sin(j*1.9+show*26));b.scale.y=h;b.position.y=.09+h/2})
      // Из ближней к сопернику колонки волна бежит в него и доходит ровно к удару, из другой уходит за край кадра. Обе чуть позади бойцов: лица, руки и попадание остаются видны.
      const flow=smooth((show-.5)/.12)*(1-gone)
      sound.forEach((g,j)=>{
        if(flow<.01)return
        const side=near+s*(j?SIDE+.3:-SIDE-.3);g.visible=true
        g.userData.wave.show({t:show,beat:pulse,travel:.2,power:flow*(j?.7+.3*boom:.55+.2*boom),width:j?.95+.3*boom:.8,from:[side,1.5,-.45],to:j?[X(dist+.25),aim.chest,-.35]:[side-s*4.2,1.7,-.9],push:j})
      })
      // Ноты несёт той же волной, после удара они разлетаются вокруг соперника.
      notes.forEach((g,j)=>{
        const at=def.hits[j%2][0],u=(a-at+.3-(j>>1)*.025)/.3;if(u<=0||u>2.7)return
        const k=Math.min(1,u),after=Math.max(0,u-1),w=j*2.4,x=lerp((j%4<2?SIDE:-SIDE)+.3,(X(dist-.2)-near)*s,k)
        g.visible=true;g.position.set(near+s*(x+after*.7*Math.cos(w)),lerp(2.1,aim.head-.1,k)+.6*Math.sin(pi*k)*Math.sin(w)+after*(.5+.45*Math.sin(w))-.2*after*after,lerp(-.6,.55,smooth((x-.75)/.7)))
        g.rotation.z=.4*Math.sin(show*9+j);g.scale.setScalar((.75+.6*k)*(1-smooth((after-1.1)/.6))+.001)
      })
      // Лучи над колонками загораются с нарастанием и бьют вместе с басом.
      lasers.forEach((g,j)=>{
        const tower=towers[j%2],lit=smooth((show-1.2)/.2)*(1-gone);if(lit<.01)return
        g.visible=true;g.position.set(tower.position.x,2.72+tower.position.y,-.78);g.rotation.z=pi/2+(j%2?-1:1)*s*(.18+.34*(j>>1))+(Pult.settings.calm?0:.22*Math.sin(show*5+j*1.7))
        g.children[0].material.opacity=lit*(.28+.6*boom)
      })
    },
    get rushing(){return rushing}
  }
}
