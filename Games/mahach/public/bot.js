// Соперник для игры в одиночку. Дерётся теми же приёмами, с теми же перерывами и уроном, что и человек:
// всё идёт через функции act из main.js. Часы у него тоже игровые, поэтому пауза и замедление действуют и на него.
import {ring,ahead,sections,rush} from './rules.js'
import {FIGURES} from './gestures.js'

// wind — замах перед ударом, его видно на экране; beat — от удара до нового замаха внутри серии; rest — передышка между сериями;
// combo — доли серий из 1, 2 и 3 ударов; vary — как часто меняет сторону; cover — ждёт удар в блоке; parry — ловит удар в последний миг;
// foot — как быстро ходит; near — как часто держится рядом; leap — отскакивает от третьего удара; jab — быстрых ударов в секунду; tug — касаний в секунду, когда сцепились;
// answer — как часто отвечает, когда соперник открылся; charge — как часто начинает издалека, рывком; read — ждёт повтор и отскакивает, чтобы удар ушёл в воздух;
// slip — доля ошибок в рисунке; hold — сколько держит готовый супер; draw — секунд на всю фигуру; small — как часто тратит секцию силы на мини-супер.
export const levels=[
  {name:'Лёгкий',wind:.55,beat:.62,rest:[.7,1.5],combo:[.45,.3,.25],vary:.65,cover:.15,parry:0,foot:.5,near:.55,leap:.05,answer:.3,charge:.08,read:.05,jab:0,tug:3.4,slip:.11,hold:[1.3,2.8],draw:4.8,small:.45},
  {name:'Средний',wind:.32,beat:.38,rest:[.15,.5],combo:[.2,.3,.5],vary:.92,cover:.73,parry:.22,foot:.72,near:.68,leap:.18,answer:.7,charge:.3,read:.3,jab:.12,tug:4.9,slip:.04,hold:[.5,1.3],draw:3.3,small:.6},
  {name:'Сложный',wind:.2,beat:.24,rest:[0,.15],combo:[.05,.15,.8],vary:1,cover:.78,parry:.48,foot:.95,near:.85,leap:.35,answer:.5,charge:.2,read:.15,jab:.4,tug:6.3,slip:.01,hold:[.1,.35],draw:2.3,small:.8}
]
const bot={id:'bot',bot:true,number:0,name:'Компьютер',color:'',online:true,pad(){},vibrate(){}}
const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16))
const far=(a,b)=>Math.hypot(...rgb(a).map((v,i)=>v-rgb(b)[i]))
// Пара бойцов: два человека или человек и компьютер. Цвет компьютеру берём тот, что дальше от цвета человека.
export function pairUp(players){
  if(players.length>1)return players.slice(0,2)
  const own=/^#[0-9a-f]{6}$/i.test(players[0].color)?players[0].color:'#ff9a3d'
  bot.color=far(own,'#4fd8e8')>far(own,'#ff9a3d')?'#4fd8e8':'#ff9a3d'
  return [players[0],bot]
}

const rnd=([a,b])=>a+Math.random()*(b-a),chance=p=>Math.random()<p
const between=(f,o)=>Math.abs(f.x-o.x)
function pickSide(f,s){
  const sides=['left','right'],tall=['up','down']
  const strong=f.injury==='Кисть'?tall:f.injury==='Плечо'?sides:[...sides,...tall]
  const list=(chance(s.vary)?strong:[...sides,...tall]).filter(d=>d!==f.dir||!chance(s.vary))
  return list.length?list[Math.floor(Math.random()*list.length)]:strong.find(d=>d!==f.dir)
}
// Темп: в каждом раунде компьютер в разной форме. Если ведёт, расслабляется, если проигрывает, торопится.
const pace=(f,o)=>f.form*(1+.3*Math.max(-1,Math.min(1,(f.hp-o.hp)/45)))
const winding=f=>f.move?.name==='windup'

function feet(g,f,o,s,t,dt,act){
  const ai=f.ai,way=ahead(f),gap=between(f,o)
  // Упала вещь: идёт за ней, но не бросает ради неё замах.
  if(g.thing&&!winding(f)&&g.time-g.thing.at>.25){
    if(ai.wants!==g.thing){ai.wants=g.thing;ai.fetch=chance(s.foot)}
    if(ai.fetch)return act.walk(f,Math.sign(g.thing.x-f.x)*(Math.abs(g.thing.x-f.x)>.3?Math.max(.6,s.foot):0))
  }
  // На замахе подходит, но не гонится за тем, кто отскочил уже после знака «!»: рывок должен спасать.
  if(winding(f))return act.walk(f,gap>2.9&&o.dashed<f.move.at?way*.8:0)
  if(t>=ai.turn){
    ai.turn=t+rnd([1.2,2.6])
    ai.goal=ai.left||chance(s.near)?rnd([2.7,3.2]):rnd([3.9,5])
  }
  // У края отступать некуда: возвращается к середине.
  const cornered=f.x*-way>ring.edge-.5,off=gap-(cornered?2.8:ai.goal)
  act.walk(f,Math.abs(off)<.18?0:way*Math.sign(off)*Math.min(1,Math.abs(off)*1.4)*s.foot)
  if(off>1.6&&t>ai.jump&&chance(dt*1.2*s.foot)){ai.jump=t+2;act.dash(f,way)}
}
// Щит: поднять на время и опустить. Пока держит, сам не бьёт.
function guard(f,t,act){
  const ai=f.ai
  if(t>=ai.cover){ai.cover=Infinity;ai.lower=Math.max(ai.till,t+rnd([.35,.8]));act.hold(f,true)}
  if(t>=ai.lower){ai.lower=Infinity;act.hold(f,false)}
  return f.held
}
// Соперник начал супер: бросить замах, закрыться до первого удара и держать до последнего. Среди своего удара уже поздно.
function brace(f,o,s,t){
  const ai=f.ai,list=o.pending.filter(p=>p.power)
  if(!list.length||o.move===ai.braced)return
  // Паша лезет почти секунду. Решаем тогда же, когда и на быстрый супер: заранее закрываться нечестно.
  if(list[0].at-t>.56)return
  ai.braced=ai.seen=o.move
  if(!chance(s.cover))return
  if(winding(f)){f.move=null;ai.left=0}
  ai.cover=Math.max(t,list[0].at-.1);ai.till=list.at(-1).at+.08
  if(chance(list.length===1?.75:.2))ai.next=Math.max(ai.next,list[0].at) // иногда не лезет со своим ударом, иначе щит не поднимется. У Янчика удар один, второй половины уже не спасти: под ним лезет редко
}
function swipes(f,o,s,t,dt,act){
  const ai=f.ai,gap=between(f,o)
  if(winding(f)){
    // Замах. Если его собьют сильным ударом, move сменится и удара не будет.
    if(t<ai.go||t<f.ready)return
    // Начал издалека: после замаха рывок, и удар уже на бегу.
    if(ai.far&&!f.item){
      if(!ai.ran){ai.ran=t;return act.dash(f,ahead(f))}
      if(gap>ring.reach-.2&&t-ai.ran<rush.time-.15)return
    }
    ai.far=ai.ran=0
    if(gap<ring.reach+.3||f.item)act.strike(f,ai.dir)
    if(winding(f)){f.move=null;ai.left=0}
    return
  }
  if(o.move!==ai.seen){
    ai.seen=o.move
    // Мини летит издалека: щит поднимают к самому удару, а не по замаху.
    if(o.pending[0]?.mini||o.pending[0]?.toss){if(chance(s.cover*.7)){ai.cover=Math.max(t,o.pending[0].at-.1);ai.till=o.pending.at(-1).at+.08}}
    else if(o.pending.length&&!o.pending[0].power&&gap<ring.reach+.6){
      const series=o.chain===2
      if(chance(s.parry))ai.cover=t
      // Опять тот же удар: отскочить, пусть провалится, и ответить.
      else if(t-o.repeat<.5&&chance(s.read)){act.dash(f,-ahead(f));ai.goal=2.9}
      else if(series&&chance(s.leap))act.dash(f,-ahead(f))
      // Соперник ведёт серию: следующий удар лучше встретить в блоке.
      else ai.cover=chance(s.cover*(series?1:.35))?(o.chain&&o.chain<3?o.swift:o.ready)-.06:Infinity
    }
  }
  if(guard(f,t,act)||t<f.ready||t<f.dazed)return
  // Соперник открылся: промахнулся, попался на повторе или ударил в щит. Отвечает сразу, замах короче.
  const open=f.counter>t+.25&&f.counter
  if(open&&ai.open!==open){
    const again=ai.open&&open-ai.open<.5;ai.open=open
    if(!again&&chance(s.answer)&&gap<ring.reach+1.1){ai.left=1;ai.dir=pickSide(f,s);ai.goal=2.7;ai.turn=t+.6;ai.far=gap>ring.reach+.15;ai.ran=0;ai.go=t+s.wind*.6;act.wind(f);ai.next=ai.go+s.beat+rnd(s.rest)*pace(f,o);return}
  }
  if(gap<3.3&&chance(dt*s.jab))return act.jab(f)
  if(t<ai.next||t-f.dashed<.3)return // после своего рывка ещё скользит: замах на ходу доставал бы того, кто честно отскочил
  // Не достаёт: сначала подойти. Замахиваться издалека нечестно, «!» должен означать удар.
  if(gap>ring.reach+.15&&!f.item){
    if(gap<ring.reach+1.4&&!ai.left&&chance(dt*3*s.charge)){ai.far=true;ai.ran=0;ai.dir=pickSide(f,s);ai.goal=2.9;ai.turn=t+1;ai.go=t+s.wind;act.wind(f);ai.next=ai.go+s.beat+rnd(s.rest)*pace(f,o);return}
    if(chance(s.charge*.5)&&t<ai.turn)return // держится на расстоянии рывка
    ai.goal=2.9;ai.turn=t+.5;return
  }
  if(!ai.left){
    const dice=Math.random();ai.left=dice<s.combo[0]?1:dice<s.combo[0]+s.combo[1]?2:3
  }
  ai.left--;ai.dir=pickSide(f,s);ai.goal=2.9
  ai.go=t+s.wind;act.wind(f)
  ai.next=ai.go+s.beat+(ai.left?Math.random()*.12:rnd(s.rest)*pace(f,o))
}
// Рука компьютера не идеальна: углы съезжают, линия дрожит. Точки в тысячных долях высоты, как с телефона.
function scribble(figure){
  const nodes=FIGURES[figure].points.map(([x,y])=>[x+rnd([-6,6]),y+rnd([-6,6])]),out=[]
  for(let i=1;i<nodes.length;i++)for(let k=0;k<12;k++)
    out.push(nodes[i-1].map((v,j)=>Math.round((v+(nodes[i][j]-v)*k/12)*7+100+rnd([-6,6]))))
  return [...out,nodes.at(-1).map(v=>Math.round(v*7+100))]
}
// Победил в матче: сам выбирает добивание и рисует. Иногда рисунок не выходит с первого раза.
function duel(g,f,s,t,act){
  const ai=f.ai
  if(g.victor!==f||g.pick||t<g.starts)return
  ai.pick??=g.picks[Math.floor(Math.random()*g.picks.length)]
  if(!ai.path){ai.path=scribble(ai.pick.mark);ai.from=t+.35;ai.took=s.draw*(.8+Math.random()*.4)*(ai.failed?.6:1)}
  const part=(t-ai.from)/ai.took
  f.ink=ai.path.slice(0,Math.ceil(ai.path.length*Math.max(0,Math.min(1,part))))
  if(part<1)return
  if(!ai.failed&&chance(s.slip*2)){ai.failed=true;ai.path=null;return}
  act.drawn(f,ai.pick)
}
export function think(g,f,dt,act){
  const o=g.fighters[1-f.id],s=levels[g.level],t=g.time,mark=g.round+g.phase
  if(f.ai?.mark!==mark){
    if(f.ai?.round!==g.round)f.form=.75+Math.random()*.5
    // Новый раунд или только что расцепились: осмотреться, прежние намерения забыть.
    f.ai={mark,round:g.round,next:t+.6+s.beat+Math.random()*.4,seen:o.move,cover:Infinity,lower:Infinity,till:0,small:t+rnd([2,7]),
      left:0,go:0,dir:'',far:false,ran:0,open:0,fire:0,turn:0,goal:2.9,jump:0,path:null,pick:null,failed:false}
    act.hold(f,false);if(winding(f))f.move=null
  }
  if(g.phase==='trace')return duel(g,f,s,t,act)
  if(g.phase==='clash'){if(chance(dt*s.tug))act.tug(f);return}
  const ai=f.ai
  feet(g,f,o,s,t,dt,act)
  // Соперник ещё показывает своё умение: ждёт конца и берёт паузу, а не бьёт в первый же кадр.
  const clear=act.clear(f)
  if(f.energy<100)ai.fire=0
  else{
    ai.fire||=t+rnd(s.hold);if(!clear)ai.fire=Math.max(ai.fire,t+s.hold[0])
    if(t>=ai.fire&&!winding(f)&&t>=f.dazed&&between(f,o)<4.8)return act.power(f)
  }
  // Секция полна: иногда тратит её сразу, иногда копит дальше. Любой супер обнуляет шкалу, поэтому первую секцию он чаще бережёт.
  if(sections(f)&&ai.small<=t&&!winding(f)&&t>=f.dazed&&!f.pending.length&&clear){
    ai.small=t+rnd([3,8]);if(f.energy<100&&chance(s.small*(sections(f)<2?.35:1)))return act.power(f,true)
  }
  brace(f,o,s,t)
  swipes(f,o,s,t,dt,act)
}
