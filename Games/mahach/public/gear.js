// Канаты по краям и вещи, которые падают на арену: у каждой арены своя. Живут в координатах сцены, поэтому подходят к любой арене.
import {T,pi,clamp,smooth,group,box,ball,tube,hoop,link,lit,paint,sign,mesh} from './model.js'
import {ring} from './rules.js'
import {spring} from './motion.js'
const lerp=T.MathUtils.lerp

/* ---------- канаты ---------- */
// Два столбика и два каната с каждой стороны. От удара спиной прогибаются и дрожат.
// Дальний столбик гибкий, как на парковке: Субару DiMos кладёт его на пол, а потом он с дрожью встаёт.
export function ropes(root,colors){
  const up=new T.Vector3(0,1,0),d=new T.Vector3(),near=1.05,far=-1.5
  let cab=null,course=1
  const sides=[-1,1].map((s,i)=>{
    const all=group(root,s*(ring.edge+.62),0,0),steel=paint(0x2a2c38,.35,.6),bend=spring(260,9),strips=[],posts=[]
    for(const z of [far,near]){
      const post=group(all,0,.04,z);posts.push(post)
      tube(all,steel,0,.04,z,.24,.08,.28);tube(post,steel,0,.82,0,.055,1.62);ball(post,0xffc42c,0,1.68,0,.1)
    }
    for(const [y,col] of [[1.42,colors[i]],[.92,0xf4efe4]])for(const k of [0,1]){
      const m=tube(all,paint(col,.5),0,0,0,.045,1);strips.push({m,y,z:k?near:far})
    }
    return {all,s,bend,strips,post:posts[0],tilt:0,rush:0,over:false}
  })
  return {
    hit(i){sides[i].bend.push(9)},
    // x — середина машины, null — машины нет. Возвращает стороны, чей столбик она только что сбила.
    ram(x){
      const way=x===null||cab===null?0:Math.sign(x-cab);if(way)course=way;cab=x
      return sides.filter(o=>{const was=o.over;o.over=x!==null&&Math.abs(x-o.all.position.x)<3.3;if(o.over&&!was)o.fall=course;return o.over&&!was}).map(o=>o.all.position.x)
    },
    step(dt,shown){
      for(const o of sides){
        const {all,s,bend,strips,post}=o
        // Лёг сразу, встаёт пружиной.
        if(o.over){o.tilt+=(1.5*o.fall-o.tilt)*(1-Math.exp(-dt*45));o.rush=0}
        else for(let k=0;k<4;k++){o.rush+=(-150*o.tilt-6.5*o.rush)*dt/4;o.tilt+=o.rush*dt/4}
        post.rotation.z=-o.tilt;const sin=Math.sin(o.tilt),cos=Math.cos(o.tilt)
        // К фаталити канаты уходят в пол: туда заезжают тележка, коробка и утка.
        all.position.y+=((shown?0:-2.1)-all.position.y)*(1-Math.exp(-dt*7));all.visible=all.position.y>-2
        const out=s*bend.step(dt)*1.1
        for(const {m,y,z} of strips){const px=z===far?y*sin:0,py=z===far?Math.max(.06,y*cos):y,mx=out+y*sin*.5,my=(z===far?py+y:y+Math.max(.06,y*cos))/2-Math.abs(out)*.12;d.set(mx-px,my-py,(far+near)/2-z);m.position.set(px+d.x/2,py+d.y/2,z+d.z/2);m.scale.y=d.length();m.quaternion.setFromUnitVectors(up,d.normalize())}
      }
    }
  }
}

/* ---------- вещи ---------- */
const make=[
  g=>{ // спасательный круг
    const r=group(g);for(let k=0;k<8;k++){const a=new T.Mesh(new T.TorusGeometry(.36,.13,12,8,pi/4+.01),paint(k%2?0xf6f1e6:0xf0522c,.5));a.rotation.z=k*pi/4;r.add(a)}
    hoop(r,0xf6f1e6,0,0,0,.5,.022)
  },
  g=>{ // посылка
    box(g,0xc98f4e,0,0,0,.74,.54,.56,.03);box(g,0xffcc00,0,0,0,.16,.55,.57);box(g,0xffcc00,0,.02,0,.75,.13,.57);for(const s of [-1,1])sign(g,'DHL',0,.02,s*.292,.42,.16,'#d40511','#ffcc00','900',true).rotation.y=s<0?pi:0
  },
  g=>{ // папка с бумагами
    for(const s of [-1,1])box(g,0x23262e,s*.12,0,0,.03,.74,.58);box(g,0x23262e,0,0,-.285,.26,.74,.03);box(g,0xf7f2e2,0,-.01,.02,.2,.68,.5)
    for(const s of [-1,1])sign(g,'MAHNUNG',s*.137,.1,0,.5,.16,'#c3141c','#f7f2e2').rotation.y=s*pi/2
    ball(g,0xc3141c,0,-.2,-.31,.06,.06,.02)
  },
  g=>{ // сковорода
    const iron=paint(0x1d1f26,.32,.55);tube(g,iron,0,0,0,.42,.1,.34,32).rotation.x=pi/2;tube(g,paint(0x34373f,.25,.4),0,0,.045,.37,.02,.37,32).rotation.x=pi/2
    link(g,0xa8322a,[.4,0,0],[1.0,.05,0],.055);ball(g,0xa8322a,1.02,.05,0,.07)
  },
  g=>{ // арбуз
    const m=ball(g,0x58a83f,0,0,0,.42,.4,.4);for(let k=0;k<8;k++){const a=new T.Mesh(new T.TorusGeometry(.388,.036,6,24,pi),paint(0x1c5a2a,.45));a.rotation.y=k*pi/4;a.rotation.z=pi/2;g.add(a)}
    link(g,0x7a5a2e,[0,.38,0],[.06,.5,0],.022);return m
  },
  g=>{ // резиновая уточка
    ball(g,0xffc81f,0,-.08,0,.4,.3,.32);ball(g,0xffc81f,.2,.3,0,.24);ball(g,0xffc81f,-.36,.06,0,.14,.13,.12);box(g,0xf2641e,.44,.27,0,.16,.07,.17,.03)
    for(const s of [-1,1]){ball(g,0x15161a,.33,.38,s*.14,.045);ball(g,0xf5b912,-.04,-.04,s*.29,.22,.14,.07)}
  },
  g=>{ // дорожный конус
    box(g,0xe2531d,0,-.36,0,.68,.07,.68,.02);tube(g,0xf2641e,0,0,0,.06,.7,.26);tube(g,0xf6f1e6,0,.06,0,.13,.16,.178);tube(g,0xf6f1e6,0,-.18,0,.203,.1,.236)
  }
]
const crumbs=[{c:[0xf0522c,0xf6f1e6,0x9fe5fb],s:[.09,.09,.06]},{c:[0xc98f4e,0xffcc00,0xe8b26a],s:[.24,.2,.02]},{c:[0xf7f2e2,0xffffff,0xc3141c],s:[.26,.34,.012]},{c:[0xffc333,0xffe78a],s:[.036,.24,.036]},
  {c:[0xe8323a,0xf0525a,0x2f8a3c,0x15161a],s:[.13,.1,.08]},{c:[0xffc81f,0xffdf6a],s:[.12,.12,.05]},{c:[0xf2641e,0xf6f1e6],s:[.16,.1,.03]}]
export function things(root){
  const bank=[],flown=new T.Vector3()
  // Одна вещь лежит или летит, вторая может быть в руке соперника.
  const get=(n,k)=>(bank[n*2+k]??=(()=>{const g=group(root);make[n](g);g.traverse(o=>{if(o.isMesh)o.castShadow=true});g.visible=false;return g})())
  const halo=group(root,0,.03,0),circle=hoop(halo,lit(0xffd23f),0,0,0,.62,.022);circle.rotation.x=pi/2;halo.visible=false
  let gone=[null,null]
  return {
    crumbs,
    // Собрать всё заранее, чтобы первая вещь не дёрнула кадр.
    all(){return make.map((_,n)=>get(n,0))},
    step(g,rigs,calm){
      for(const b of bank)if(b)b.visible=false
      const {thing}=g,t=g.time;halo.visible=false
      if(thing){
        const o=get(thing.n-1,0),a=t-thing.at,u=clamp(a/.45),drop=5.6*(1-u*u),hop=a>.45?Math.abs(Math.sin((a-.45)*9))*.5*Math.exp(-(a-.45)*4.2):0,left=thing.until-t
        o.visible=left>1.4||Math.sin(left*26)>-.2 // скоро пропадёт: мигает
        o.position.set(thing.x,.5+drop+hop+(calm?0:.05*Math.sin(t*3.2)),.34);o.rotation.set(0,calm?.4:t*1.7,(1-u)*2.4);o.scale.setScalar(1.18)
        halo.visible=a>.2;halo.position.x=thing.x;halo.position.z=.34;halo.scale.setScalar((1+(calm?0:.09*Math.sin(g.real*7)))*smooth((a-.2)/.2)+.001)
      }
      g.fighters.forEach((f,i)=>{
        const s=i?-1:1,m=f.move,flying=m?.name==='toss'&&m.item,n=flying?m.item:f.item
        const hand=rigs[i].spots.R()
        if(flying||f.item){
          const o=get(n-1,i),a=flying?t-m.at:0,go=.21,land=.36
          if(a<land){
            const u=clamp((a-go)/(land-go));o.visible=true
            const foe=rigs[1-i].spots.head();flown.copy(foe);flown.x-=s*.42
            o.position.set(lerp(hand.x+s*.1,flown.x,u),lerp(hand.y+(flying?.24*smooth(a/.12):0),flown.y,u)+.42*Math.sin(pi*u),lerp(hand.z+.14,.34,u))
            o.rotation.set(0,i?pi:0,-s*u*7);o.scale.setScalar(u?1.12:flying?.92:.8)
            gone[i]=u?{o,at:null}:null
          }else if(gone[i]?.at===null)gone[i].at=t // не попал: улетает дальше
        }
        // Попала и отскочила. Мимо, если увернулись: летит за край.
        const e=gone[i]
        if(e&&e.o&&e.at!==null){
          const a=t-e.at;if(a>.8||g.phase==='intro'){gone[i]=null;return}
          e.from??=e.o.position.clone();e.o.visible=true
          e.o.position.set(e.from.x+(e.hit?-s*1.5:s*9)*a,Math.max(.3,e.from.y+(e.hit?4.2:1)*a-9*a*a),e.from.z+a*(e.hit?1.1:0));e.o.rotation.z=-s*(7+a*(e.hit?-9:14));e.o.scale.setScalar(1.12*(1-smooth((a-.55)/.25))+.001)
        }
      })
    },
    strike(i,t){if(gone[i]){gone[i].hit=true;gone[i].at??=t}},
    clear(){gone=[null,null]}
  }
}
