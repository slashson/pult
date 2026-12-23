// Головы, костюмы и реквизит новых бойцов. Все надписи создаются локально.
import {T,pi,group,box,ball,tube,link,hoop,paint,lit,mesh,texture,clamp,smooth} from './model.js'

const ink=0x211c30,white=0xfffbf2,red=0xc51a32,yellow=0xffc42c,berry=0xa11149,
      cocoa=0x47202a,blond=0x7d5b3a,honey=0xa07a4e,brass=paint(0xffbf45,.28,.48)
export const skinTone={pasha:0xf2ab85,yulia:0xf8ac82}
const decals=new Map()
function lettering(root,kind,mirror,x,y,z,w,h){
  if(!decals.has(kind)){
    const map=texture((c,W,H)=>{
      if(kind==='dhl'){
        c.fillStyle='#cc0026';c.font='italic 1000 135px Arial'
        c.textAlign='center';c.textBaseline='middle'
        c.fillText('DHL',256,86,336)
        for(let j=0;j<3;j++)for(const a of [0,407])c.fillRect(a+5-j*2,74+15*j,98,9)
      }else if(kind==='post'){
        c.fillStyle='#141424';c.font='bold 62px Arial';c.fillText('Deutsche Post',21,106,470)
      }else{
        const g=c.createLinearGradient(0,0,0,H)
        ;['#b36112','#ffce46','#fff6ae','#e89812','#ffc83c','#a95d19'].forEach((col,j)=>g.addColorStop(j/5,col))
        c.fillStyle=g;c.fillRect(0,0,W,H)
        for(const x of [0,W-44])for(let i=0;i<6;i++){
          c.fillStyle=i%2?'#9c40185c':'#fff4b180';c.fillRect(x+i*7,0,7,H)
        }
        c.textAlign='center';c.textBaseline='middle'
        c.font='italic 1000 156px Arial'
        c.lineJoin='round'
        for(const [color,width] of [['#6d250e',29],['#fff9d9',19]]){
          c.strokeStyle=color;c.lineWidth=width;c.strokeText('TWIX',250,95,374)
        }
        c.fillStyle='#d20b24';c.fillText('TWIX',250,95,374)
      }
    },512,176)
    decals.set(kind,new T.MeshBasicMaterial({map,transparent:kind!=='twix'}))
  }
  const label=mesh(root,new T.PlaneGeometry(w,h),decals.get(kind),x,y,z)
  if(mirror)label.scale.x=-1
  return label
}
function smile(head,pasha){
  // Две дуги по поверхности лица, с приподнятыми уголками.
  function ribbon(col,top,bottom,half,depth){
    const verts=[]
    function point(u,line){
      const x=u*half,y=line(u)
      return [x,y,depth+.484*Math.sqrt(1-(x/.474)**2-(y/.565)**2)]
    }
    for(let j=0;j<18;j++){
      const a=j/9-1,b=(j+1)/9-1
      verts.push(...point(a,top),...point(a,bottom),...point(b,top),...point(b,top),...point(a,bottom),...point(b,bottom))
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.computeVertexNormals()
    mesh(head,geo,col,0,0,0)
  }
  if(pasha){
    ribbon(0x802932,u=>-.184+.036*u*u,u=>-.297+.135*u*u,.245,.017)
    ribbon(white,u=>-.196+.024*u*u,u=>-.264+.087*u*u,.207,.024)
  }else{
    ribbon(0xaf1841,u=>-.196+.069*u*u,u=>-.258+.125*u*u,.169,.022)
  }
}
function portrait(head,pasha){
  const skin=pasha?skinTone.pasha:skinTone.yulia
  const hair=pasha?0x462e27:blond
  ball(head,skin,0,0,0,.477,.565,.484)
  for(const s of [-1,1]){
    ball(head,skin,s*.466,-.049,0,.099,.141,.098)
    ball(head,0xd4715c,s*.506,-.052,.063,.049,.083,.045)
    const eye=group(head,s*.187,.026,.441)
    eye.rotation.y=s*.37;(head.userData.eyes??=[]).push(eye)
    const radius=pasha ? 0.089:.122
    ball(eye,hair,0,.012,0,.133,radius,.039)
    ball(eye,white,0,0,.008,.13,radius,.042)
    ball(eye,pasha?0x545646:0x743c1b,.01,0,.041,radius*.702,radius*.908,.02)
    ball(eye,ink,.01,.002,.058,radius*.48,radius*.69,.013)
    ball(eye,lit(0xffffff),-.006,.036,.069,.018)
    const brow=ball(eye,hair,0,.166,.003,.144,pasha ? 0.037:.026,.03)
    brow.rotation.z=s*(pasha ? 0.128:.227)
    if(!pasha){
      link(eye,ink,[s*.088,.059,.015],[s*.158,.092,.034],.012)
      hoop(head,brass,s*.485,-.207,.034,.082,.021).rotation.y=s*.59
      for(let j=0;j<3;j++)ball(eye,0xcd6b4a,s*(.022+j*.035),-.135+j%2*.017,-.008,.011)
    }
  }
  ball(head,skin,0,-.074,.47,pasha ? 0.086:.064,.065,pasha ? 0.101:.065)
  smile(head,pasha)
  if(pasha){
    // Короткая стрижка с выбритыми висками.
    ball(head,0x684338,0,.189,-.062,.492,.396,.437)
    ball(head,hair,0,.382,-.026,.456,.226,.414)
    for(const s of [-1,1])ball(head,0x674234,s*.428,.196,.035,.053,.141,.169)
    for(let j=-5;j<=5;j++){
      const a=j*.197
      ball(head,hair,Math.sin(a)*.347,.435-.024*j*j/12,.309*Math.cos(a)-.003,.094,.116,.087).rotation.z=-.29
    }
    return
  }
  ball(head,hair,0,.136,-.144,.566,.592,.537)
  for(const s of [-1,1]){
    const lock=ball(head,honey,s*.415,.216,.142,.139,.362,.187);lock.rotation.z=.203*s
    ball(head,hair,s*.248,.414,.235,.32,.184,.198).rotation.z=-s*.48
    const clip=box(head,brass,s*.426,.31,.294,.059,.195,.041,.018)
    clip.rotation.set(.195,s*.56,s*.54)
  }
  const tail=group(head,0,.516,-.479)
  ball(tail,berry,0,0,0,.226,.205,.191)
  ball(tail,brass,0,.01,-.062,.225,.21,.159)
  ball(tail,blond,0,-.138,-.349,.32,.486,.312).rotation.x=.64
  ball(tail,honey,0,-.552,-.513,.222,.359,.256).rotation.x=-.156
  ball(tail,blond,0,-.758,-.598,.172,.143,.26)
  return tail
}
function wrapper(parent,mirror){
  const p=group(parent)
  box(p,brass,0,0,0,.63,.213,.086,.036)
  for(const s of [-1,1]){
    for(let k=0;k<4;k++){
      const pleat=box(p,k%2?brass:0xffe083,s*.331,(k-1.5)*.052,0,.064,.052,.026)
      pleat.rotation.y=s*(k%2 ? 0.46:-.46)
    }
    const label=lettering(p,'twix',mirror,0,0,s*.044,.652,.212)
    if(s<0)label.rotation.y=pi
  }
  return p
}
function handbag(parent,mirror){
  const bag=group(parent,-.534,-.013,-.086)
  bag.rotation.y=-.87
  box(bag,0x681b36,0,0,0,.886,.55,.323,.114)
  box(bag,0xb5204e,0,-.013,.11,.874,.474,.177,.079)
  box(bag,brass,0,.226,0,.901,.047,.325,.019)
  box(bag,ink,0,.253,0,.821,.019,.243,.008)
  lettering(bag,'twix',mirror,0,-.022,.204,.679,.225)
  for(const s of [-1,1]){
    hoop(bag,brass,s*.419,.239,0,.054,.018)
    const bar=wrapper(bag,mirror)
    bar.scale.setScalar(.68);bar.position.set(s*.189,.312,0);bar.rotation.z=s*.67
  }
  return bag
}
export function customLook(base,waist,head,hero,side,color){
  const pasha=hero==='pasha'
  const tail=portrait(head,pasha)
  const fabric=pasha?white:berry
  // Юля фигуристая: шире в бёдрах и в груди, куртка сидит объёмно.
  if(pasha)box(waist,fabric,0,.467,0,.974,1.013,.665,.221)
  else{box(waist,fabric,0,.4,0,.93,.86,.66,.22);ball(waist,ink,0,-.06,-.02,.62,.31,.5)}
  tube(waist,ink,0,.022,0,.489,.151,.486).scale.z=.73
  tube(waist,lit(color),0,.017,0,.495,.061,.49).scale.z=.742
  tube(waist,skinTone[hero],0,.976,0,.219,.24)
  tube(waist,pasha?ink:yellow,0,.929,0,.247,.097,.315).scale.z=.92
  if(pasha){
    box(waist,ink,0,-.116,0,.897,.276,.617,.13)
    for(const s of [-1,1]){
      link(waist,ink,[s*.222,.899,.206],[0,.739,.335],.033)
      link(waist,white,[s*.023,.016,.374],[s*.055,-.206,.381],.015)
      box(waist,red,s*.472,.431,0,.041,.525,.117,.017)
    }
    lettering(waist,'post',side,0,.627,.337,.593,.185)
    lettering(waist,'dhl',side,0,.433,.338,.769,.251)
    box(waist,yellow,0,.241,.334,.57,.032,.011)
    return {fence:planks(base)}
  }
  box(waist,0xffb629,0,.602,0,1.03,.66,.72,.2)
  ball(waist,0xffb629,0,.56,.17,.5,.27,.36)
  link(waist,0x601930,[0,.88,.36],[0,.58,.535],.024);link(waist,0x601930,[0,.58,.535],[0,.29,.37],.024)
  link(waist,cocoa,[.322,.872,.31],[0,.6,.54],.058);link(waist,cocoa,[0,.6,.54],[-.424,.142,.37],.058)
  link(waist,cocoa,[-.424,.142,.37],[-.568,.226,.016],.053)
  const bag=handbag(waist,side)
  return {tail,bag,spill:spill(base,bag,side)}
}
function spill(base,bag,side){
  const pool=Array.from({length:14},()=>({obj:wrapper(base,side),start:-9,origin:new T.Vector3()}))
  let count=0,last=-2,action=-5
  const source=new T.Vector3()
  return (g,f)=>{
    const t=g.time,calm=Pult.settings.calm
    const active=['pick','select','fight','knock'].includes(g.phase)
    const attack=f.last!==action&&f.last>=0
    action=f.last
    if(active&&(attack||t-last>(calm?2.45:1.04))){
      last=t
      source.set(0,.307,.045)
      bag.localToWorld(source);base.worldToLocal(source)
      const n=attack&&f.burst&&!calm?8:attack&&!calm?3:1
      for(let j=0;j<n;j++){
        const w=pool[count++%pool.length]
        w.start=t+j*.028;w.origin.copy(source);w.id=count
        w.kick=f.burst&&attack;w.angle=(count%5-2)*.22
      }
    }
    for(const {obj,start,origin,id,kick,angle} of pool){
      const a=t-start
      obj.visible=active&&a>=0&&a<1.53
      if(!obj.visible)continue
      // По высокой дуге фантики летят за спиной, низкие уходят в стороны.
      const forward=kick&&id%2===0
      const speed=kick?2.54+(id%4)*.91:1.7+(id%4)*.36
      const air=(speed+Math.sqrt(speed*speed+19.6*(origin.y-.09)))/9.8
      const u=Math.min(a,air),v=Math.max(0,a-air)
      const dx=forward?3.16+(id%3)*1.045:kick?-1.643-(id%4)*.605:-1.57+angle
      const dz=forward?-3.32:.57+angle
      obj.position.set(origin.x+dx*(u+.19*v),origin.y+speed*u-4.9*u*u+Math.max(0,1.37*v-4.9*v*v),origin.z+dz*u)
      obj.rotation.set(-1.28*smooth(v/.38),.21*Math.sin(u*4),angle+u*(calm ? 0.4:1.38)*(id%2?1:-1))
      obj.scale.setScalar((kick ? 0.856:.902)*(1-smooth((a-1.09)/.44)))
    }
  }
}
// Забор, через который лезут Паша и Юля. x — где он стоит относительно Паши в начале приёма, top — верх перекладины.
export const fence={x:-.4,top:2.04}
function planks(base){
  const g=group(base)
  g.rotation.y=-.99
  for(let j=-5;j<=5;j++){
    const x=j*.262,h=1.82+(j%2?.05:-.03)
    box(g,[0xd58743,0xa55327,0xc27336][(j+6)%3],x,h/2,0,.232,h,.1,.024)
    for(const y of [.42,1.5])ball(g,0x594035,x,y,.07,.026)
  }
  for(const y of [.42,1.5])box(g,0x71351e,0,y,-.09,2.96,.15,.1,.02)
  box(g,0x663223,0,1.95,0,3.06,.18,.27,.04)
  for(const s of [-1,1]){
    box(g,0x773d22,s*1.5,1.05,0,.2,2.1,.27,.03)
    box(g,brass,s*1.5,2.14,0,.25,.11,.31,.03)
  }
  return g
}
