// Вещи, которые падают на арену: у каждой арены своя. Живут в координатах сцены, поэтому подходят к любой арене.
import {T,pi,clamp,smooth,group,box,ball,tube,hoop,link,lit,paint,sign,mesh} from './model.js'
import {things as grabs,thrown} from './hvat.js'
const lerp=T.MathUtils.lerp

/* ---------- вещи ---------- */
const ahead=new T.Vector3(0,0,1)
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
  const bank=[],flown=new T.Vector3(),flight=[thrown(),thrown()]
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
        if(flying||f.item){
          const o=get(n-1,i),a=flying?t-m.at:0,go=.21,land=.36
          if(a<land){
            const u=clamp((a-go)/(land-go))
            const foe=rigs[1-i].spots.head();flown.copy(foe);flown.x-=s*.42
            const {stash}=rigs[i];o.visible=stash<.98;o.scale.setScalar(lerp(.8*(1-stash)+.001,1.12,smooth(u*3)))
            // Лежит в руке, а в полёт уходит с того места, где рука её отпустила.
            flight[i].go(o,()=>rigs[i].grips.R.put(o,grabs[n].how),u,flown.setZ(.34),.42,-s*u*7)
            gone[i]=u?{o,at:null}:null
          }else if(gone[i]?.at===null)gone[i].at=t // не попал: улетает дальше
        }
        // Попала и отскочила. Мимо, если увернулись: летит за край.
        const e=gone[i]
        if(e&&e.o&&e.at!==null){
          const a=t-e.at;if(a>.8||g.phase==='intro'){gone[i]=null;return}
          e.from??=e.o.position.clone();e.o.visible=true
          e.o.position.set(e.from.x+(e.hit?-s*1.5:s*9)*a,Math.max(.3,e.from.y+(e.hit?4.2:1)*a-9*a*a),e.from.z+a*(e.hit?1.1:0));e.q??=e.o.quaternion.clone();e.o.quaternion.setFromAxisAngle(ahead,-s*a*(e.hit?-9:14)).multiply(e.q);e.o.scale.setScalar(1.12*(1-smooth((a-.55)/.25))+.001)
        }
      })
    },
    strike(i,t){if(gone[i]){gone[i].hit=true;gone[i].at??=t}},
    clear(){gone=[null,null]}
  }
}
