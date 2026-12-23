// Приёмы по ключевым кадрам. Здесь только числа: их читают и правила, и анимация.
//
// t       секунда от начала приёма, hold — сколько держать кадр, e — разгон к кадру ('in' резко, 'out' мягко)
// x y h   сдвиг тела вперёд, вверх и присед
// yaw lean  поворот корпуса и наклон (минус вперёд), nod look  голова
// turn roll оборот всего тела вокруг себя и сальто
// R L     ближний и дальний кулак [вперёд, вверх от пояса, к камере], rf lf  ближняя и дальняя стопа, rs ls  носок вверх
// Вместо числа можно цель: 'hit' (до соперника), 'head' 'chest' 'belly' 'shin' (высота на сопернике)
//
// hits: [секунда касания, урон]. wait: когда можно бить снова.
const same=(key,t)=>({...key,t})
const cross={x:1.02,yaw:.86,lean:-.2,h:-.1,R:['hit','chest',.08],L:[.34,.84,-.46],lf:[.6,0,-.24],nod:-.1}
const hook={x:1.0,yaw:-.56,lean:-.16,h:-.08,L:['hit','chest',.02],R:[.12,.72,.5],lf:[.62,0,-.24],look:.12}
const upper={x:.98,y:.12,h:.06,yaw:.74,lean:.08,R:['hit','head',.05],L:[.2,.6,-.48],lf:[.52,0,-.22],nod:.16}
const teep={x:.98,h:.03,yaw:.42,lean:.36,rf:['hit','belly',.06],rs:1.22,R:[.2,.5,.6],L:[.42,.9,-.42],nod:-.2}
const round={x:.94,h:.1,yaw:.94,lean:.5,rf:['hit','head',.04],rs:.66,R:[-.42,.42,.66],L:[.5,.74,-.4],nod:-.28,lf:[.1,0,-.1]}

export const moves={
  right:{hits:[[.14,2]],wait:.72,dur:.56,trail:'R',keys:[
    {t:.06,x:-.07,yaw:-.36,h:-.07,R:[.06,.6,.58]},{...cross,t:.14,e:'in',hold:.07}]},
  left:{hits:[[.15,2]],wait:.72,dur:.58,trail:'L',keys:[
    {t:.065,x:-.03,yaw:.36,h:-.08,L:[.36,.72,-.86]},{...hook,t:.15,e:'in',hold:.07}]},
  up:{hits:[[.15,2]],wait:.72,dur:.6,trail:'R',keys:[
    {t:.07,x:.16,h:-.24,yaw:-.22,lean:-.2,R:[.34,.1,.46]},{...upper,t:.15,e:'in',hold:.08}]},
  down:{hits:[[.17,2]],wait:.72,dur:.62,trail:'rf',keys:[
    {t:.075,x:.18,h:.02,lean:.1,yaw:.2,rf:[.22,.72,.3],rs:.3},{...teep,t:.17,e:'in',hold:.07}]},

  // Третий удар серии с разных сторон.
  right3:{hits:[[.24,5]],wait:.92,dur:.86,trail:'rf',big:true,keys:[
    {t:.1,x:.2,h:-.1,yaw:-.3,lean:-.06,rf:[-.3,.3,.7],R:[.3,.6,.5]},
    {t:.17,x:.6,h:.06,yaw:.5,lean:.24,rf:[.42,1.12,.78],rs:.4,R:[.1,.5,.64]},
    {...round,t:.24,e:'in',hold:.1},{t:.52,x:.5,rf:[.34,.7,.3],rs:.2,lean:.12}]},
  left3:{hits:[[.26,5]],wait:.92,dur:.86,trail:'L',big:true,keys:[
    {t:.08,x:.12,h:-.14,yaw:.4,turn:-.5,L:[.3,.7,-.4],R:[.3,.8,.4]},
    {t:.26,e:'in',x:1.0,h:-.02,yaw:-.3,turn:-6.283,lean:-.06,L:['hit','head',-.02],R:[-.3,.5,.5],hold:.1},
    {t:.52,turn:-6.283,x:.6},{t:.86,turn:-6.283}]},
  up3:{hits:[[.24,5]],wait:.98,dur:.94,trail:'R',big:true,keys:[
    {t:.12,x:.5,h:-.42,yaw:-.4,lean:-.32,R:[.3,-.06,.5],L:[.36,.72,-.4]},
    {...upper,t:.24,e:'in',x:1.02,y:.2,yaw:.9,turn:0},
    {t:.4,e:'out',x:1.0,y:.56,h:.04,yaw:1.1,turn:-3.1,lean:.1,R:[.3,1.6,.16],L:[-.1,.1,-.4],rf:[-.1,.5,.2],lf:[.24,.86,-.2],rs:-.7,ls:-.3},
    {t:.62,e:'in',x:.8,y:0,h:-.24,turn:-6.283,R:[.5,.5,.44]},{t:.94,turn:-6.283}]},
  down3:{hits:[[.26,5]],wait:.98,dur:.9,trail:'rf',big:true,keys:[
    {t:.12,x:.4,h:-.5,yaw:-.3,lean:-.3,turn:.5,R:[.5,.1,.5],L:[.3,.2,-.6],rf:[-.6,.1,.5]},
    {t:.26,e:'in',x:.86,h:-.62,turn:-6.283,lean:.2,rf:['hit','shin',.1],rs:.2,lf:[-.1,0,-.1],R:[-.3,-.1,.6],L:[.2,.5,-.5],hold:.09},
    {t:.5,x:.6,h:-.4,turn:-6.283},{t:.9,turn:-6.283}]},

  // Касание: быстрый удар ближней рукой, урон вдвое меньше свайпа.
  jab:{hits:[[.09,1]],wait:.3,dur:.34,trail:'L',keys:[
    {t:.09,e:'in',x:.9,yaw:-.3,lean:-.16,h:-.06,L:['hit','head',-.08],R:[.24,.8,.44],lf:[.52,0,-.24],nod:-.08,hold:.04}]},

  // Ложный выпад на каждую верную стрелку, чтобы серия была видна до последнего нажатия.
  feint:{hits:[],wait:0,dur:.26,keys:[{t:.08,e:'out',x:.24,yaw:.3,lean:-.1,R:[1.1,.8,.24]}]},
  // Замах компьютера: его видно, поэтому удар можно успеть встретить блоком.
  windup:{hits:[],wait:0,dur:.9,keys:[{t:.14,e:'out',x:-.2,h:-.14,yaw:-.5,lean:.12,R:[-.1,.92,.62],L:[.62,.96,-.3],hold:.6}]},
  feint2:{hits:[],wait:0,dur:.26,keys:[{t:.08,e:'out',x:.3,yaw:-.3,lean:-.1,L:[1.2,.92,-.2]}]}
}
// Комбинация со стрелок: два быстрых удара и добивающий по последней стрелке.
const flurry=(end,last,extra={})=>({hits:[[.1,2],[.24,2],[.42,4]],wait:.86,dur:.92,trail:last,big:true,keys:[
  {t:.04,x:.24,yaw:-.3,R:[.1,.6,.56]},{...cross,t:.1,e:'in',hold:.03},
  {t:.17,x:.94,yaw:.4,L:[.36,.7,-.7],R:[.4,.6,.4]},{...hook,t:.24,e:'in',hold:.03},
  {t:.33,x:.9,h:-.2,yaw:-.2,R:[.2,.2,.5],rf:[.1,.5,.6],...extra},{...end,t:.42,e:'in',hold:.1}]})
moves.flurryU=flurry({...upper,y:.3},'R',{rf:undefined})
moves.flurryR=flurry(round,'rf')
moves.flurryL=flurry({...cross,yaw:1.1,R:['hit','head',.06]},'R',{rf:undefined})

// Суперудары. Удар в сумме 18, у каждого героя свой рисунок.
Object.assign(moves,{
  // DiMos ловит ритм, затем двумя руками посылает басовую волну.
  dimos:{hits:[[.56,18]],wait:1.28,dur:1.22,trail:'',big:true,keys:[
    {t:.067,yaw:-.61,lean:.06,nod:-.13,look:-.22,R:[-.25,1.15,.54],L:[.62,.45,-.28]},
    {t:.22,e:'out',x:-.18,h:-.22,lean:.18,yaw:-.73,nod:.21,R:[-.44,1.09,.57],L:[.52,1.03,-.35]},
    {t:.35,e:'in',x:.32,h:-.16,yaw:.45,lean:-.22,nod:-.12,R:[1.14,.64,.24],L:[1.21,.85,-.16],
      lf:[.76,0,-.3],rf:[-.73,0,.32],hold:.21},
    {t:.72,e:'out',x:.09,h:-.23,yaw:.08,lean:.15,R:[.68,.78,.39],L:[.82,1.01,-.21],lf:[.65,0,-.29]}]},
  // Паша отскакивает, перелезает через забор и бьёт двумя ногами. Второй удар — Юли Твикс: она лезет следом, её приём ally.
  // 'bar' — верх забора, y на заборе — 1.5: стопы стоят на высоте fence.top.
  pasha:{hits:[[1,9],[1.64,9]],wait:2.56,dur:2.3,trail:'rf',big:true,climb:true,air:[.17,.98],keys:[
    {t:.08,e:'out',x:-.7,y:.26,h:-.05,lean:-.1,R:[.4,.3,.5],L:[.5,.5,-.5]},
    {t:.17,e:'in',x:-1.38,y:0,h:-.36,lean:-.3,R:[.2,.2,.6],L:[.3,.3,-.6]},
    {t:.33,e:'out',x:-1.08,y:.3,h:0,lean:-.12,R:'bar',L:'bar',rf:[.34,.45,.26],lf:[-.3,.1,-.2],rs:.5,ls:-.5},
    {t:.5,x:-.98,y:.86,h:0,lean:-.24,R:'bar',L:'bar',rf:[.06,.2,.26],lf:[.42,.72,-.2],rs:-.3,ls:.5},
    {t:.66,e:'out',x:-.46,y:1.5,h:-.46,lean:-.34,R:[.5,.5,.8],L:[.4,.6,-.9],rf:[.16,.54,.24],lf:[-.12,.54,-.22],rs:0,ls:0,hold:.12},
    {t:.9,x:.5,y:1.62,h:0,roll:.45,lean:.1,L:[.1,.5,-.7],R:[-.2,.5,.7],rf:[.5,.95,.24],lf:[.5,.9,-.16],rs:.5,ls:.5},
    {t:1,e:'in',x:1.12,y:1.0,roll:.74,lean:.2,rf:['hit','head',.14],lf:['hit','head',-.14],rs:1.2,ls:1.2,R:[-.5,.8,.7],L:[-.3,.8,-.7],hold:.07},
    {t:1.32,e:'in',x:.85,y:0,h:-.5,roll:0,lean:-.42,R:[.6,.2,.5],L:[.6,.3,-.5],rf:[-.12,0,.3],lf:[.42,0,-.26],rs:0,ls:0,hold:.4},{t:1.94,x:.85,h:0,lean:0,R:null,L:null,rf:[-.12,0,.3],lf:[.42,0,-.26]}]},
  ally:{hits:[],wait:0,dur:1.05,trail:'',big:true,keys:[
    {t:.09,e:'out',y:.5,h:0,lean:-.2,R:'bar',L:'bar',rf:[.3,.5,.26],lf:[-.3,.2,-.2],rs:.4,ls:-.5},
    {t:.26,y:1.5,h:0,lean:-.4,R:'bar',L:[.2,1.1,-.8],rf:[.3,.72,.34],lf:[-.3,.8,-.1],rs:-.3,ls:-.6},
    {t:.44,e:'out',y:1.5,h:0,lean:.1,roll:.2,R:[.1,1.5,.5],L:[.1,1.5,-.5],rf:[.3,.66,.24],lf:[.2,.7,-.2],rs:.2,ls:.2},
    {t:.64,e:'in',y:1.35,h:-.1,roll:.5,lean:.1,rf:['hit','head',.16],lf:['hit','head',-.16],rs:.9,ls:.9,R:[-.3,1.1,.7],L:[-.2,1.1,-.7],hold:.05},
    {t:.92,e:'in',y:0,h:-.3,roll:0,lean:-.2,R:[.5,.3,.6],L:[.5,.4,-.6],rf:null,lf:null,rs:0,ls:0}]},
  voviko:{hits:[[.4,18]],wait:1.16,dur:1.1,trail:'rf',big:true,keys:[
    {t:.1,x:.06,h:-.34,yaw:-.4,lean:-.2,R:[-.2,.3,.6],L:[.3,.3,-.6]},
    {t:.26,e:'out',x:.62,y:.6,turn:-3.3,yaw:.2,roll:.1,rf:[.1,.8,.4],lf:[-.3,.5,-.2],ls:-.6,R:[-.5,.9,.5],L:[.4,.9,-.5]},
    {t:.4,e:'in',x:1.1,y:.58,turn:-6.283,yaw:.7,roll:.46,lean:.16,rf:['hit','head',.05],rs:1.05,lf:[-.42,.42,-.22],ls:-.7,R:[-.84,.7,.5],L:[.3,.96,-.5],hold:.1},
    {t:.72,e:'in',x:.8,y:0,h:-.3,turn:-6.283,roll:0,lean:-.2},{t:1.1,turn:-6.283}]}
})

// Как соперник принимает удар. Числа прибавляются к его позе, limp — насколько обмякли руки и ноги.
export const reacts={
  up:{dur:.5,keys:[{t:.05,e:'out',x:-.24,y:.07,lean:.34,nod:.62,limp:.4,hold:.03}]},
  down:{dur:.52,keys:[{t:.05,e:'out',x:-.3,h:-.13,lean:-.46,nod:-.42,limp:.45,hold:.05}]},
  right:{dur:.48,keys:[{t:.05,e:'out',x:-.26,yaw:.5,lean:.16,look:-.72,nod:.2,limp:.35,hold:.03}]},
  left:{dur:.48,keys:[{t:.05,e:'out',x:-.24,yaw:-.5,lean:.12,look:.72,nod:.16,limp:.35,hold:.03}]},
  block:{dur:.36,keys:[{t:.04,e:'out',x:-.2,h:-.07,lean:.08,hold:.04}]},
  parried:{dur:1,keys:[{t:.1,e:'out',x:-.36,lean:.36,yaw:-.7,nod:.3,limp:.8,hold:.3},{t:.7,h:-.14,lean:-.16,nod:-.3,limp:.5}]},
  // Третьи удары серии закручивают, подбрасывают и подсекают.
  right3:{dur:.86,keys:[{t:.08,e:'out',x:-.3,look:-1,nod:.3,limp:.7},{t:.42,e:'out',x:-.62,turn:6.283,lean:.1,h:-.18,limp:.8},{t:.86,turn:6.283}]},
  left3:{dur:.86,keys:[{t:.08,e:'out',x:-.3,look:1,nod:.3,limp:.7},{t:.42,e:'out',x:-.62,turn:-6.283,lean:.1,h:-.18,limp:.8},{t:.86,turn:-6.283}]},
  up3:{dur:.94,keys:[{t:.2,e:'out',x:-.34,y:.62,roll:.5,nod:.6,limp:1},{t:.44,e:'in',x:-.58,y:0,roll:.12,h:-.36,nod:-.2,limp:.6},{t:.94}]},
  down3:{dur:.94,keys:[{t:.12,e:'out',x:-.1,y:.4,roll:-.9,limp:1},{t:.34,e:'in',x:-.28,y:-.24,roll:-1.1,limp:.9,hold:.1},{t:.94}]},
  // Суперудар: полёт, удар о землю и подъём.
  super:{dur:1.5,keys:[{t:.3,e:'out',x:-.62,y:1.2,roll:1.3,limp:1},{t:.62,e:'in',x:-1.0,y:'lie',roll:1.5,limp:1},{t:.7,e:'out',x:-1.06,y:'bounce',roll:1.6,limp:1},
    {t:.8,e:'in',x:-1.1,y:'lie',roll:1.52,limp:1,hold:.18},{t:1.24,e:'out',x:-.6,y:.1,h:-.34,roll:.1,limp:.3},{t:1.5}]},
  fall:{dur:99,keys:[{t:.34,e:'out',x:-.5,y:1.02,roll:1.1,nod:.4,limp:1},{t:.7,e:'in',x:-.9,y:'lie',roll:1.52,limp:1},{t:.82,e:'out',x:-.98,y:'bounce',roll:1.6,limp:1},
    {t:.94,e:'in',x:-1.04,y:'lie',roll:1.54,limp:1},{t:99,x:-1.04,y:'lie',roll:1.54,limp:1}]}
}

// Разворачиваем кадры в дорожки: у каждой величины свои точки, между ними пустые места держат стойку.
const marks=new Set(['t','e','hold'])
function compile(def){
  const tracks={}
  const put=(key,t)=>{
    for(const c in key){
      if(marks.has(c)||key[c]===undefined)continue
      ;(tracks[c]??=[{t:0,v:null,e:''}]).push({t,v:key[c],e:key.e||''})
    }
  }
  for(const key of def.keys){
    put(key,key.t)
    if(key.hold)put(same(key),key.t+key.hold)
  }
  for(const c in tracks)if(tracks[c].at(-1).t<def.dur)tracks[c].push({t:def.dur,v:null,e:''})
  def.tracks=tracks
}
for(const def of [...Object.values(moves),...Object.values(reacts)])compile(def)

const ease=(u,e)=>e==='in'?u*u*u*.75+u*.25:e==='out'?1-(1-u)**2.4:u*u*(3-2*u)
// Вызывает put(имя, откуда, куда, доля) для каждой дорожки в момент age.
export function sample(def,age,put){
  for(const c in def.tracks){
    const list=def.tracks[c]
    let j=1
    while(j<list.length&&list[j].t<=age)j++
    if(j===list.length){put(c,list[j-1].v,list[j-1].v,1);continue}
    const a=list[j-1],b=list[j]
    put(c,a.v,b.v,ease((age-a.t)/(b.t-a.t),b.e))
  }
}
