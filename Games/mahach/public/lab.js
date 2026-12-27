// Тест-меню: манекен, просмотр ударов, суперов и фаталити, бой двух компьютеров. Открывается строкой «Тест» в главном меню.
// Пока теста нет, game.test пустой, и обычная игра идёт мимо этого файла. Экран рисует labview.js.
import {stages,heroes,finals,ring,ahead,things,sections,SECTION} from './rules.js'
import {moves} from './moves.js'
import {FIGURES} from './gestures.js'

// Второе касание сразу за первым — дребезг. А палец, которым вышли из боя, ещё лежит: первую секунду он не листает дальше назад.
const BOUNCE=.35,LYING=1.2
// Столько держат правый палец, чтобы выйти от манекена.
export const LEAVE=2
// Манекен лечится, когда его не бьют REST секунд, и раньше, если здоровья меньше LOW: до травмы (55) и нокаута дело не доходит.
const REST=1.1,LOW=80

const short=h=>h.short??h.name
// Все приёмы бойца по порядку. dir — свайп бойца слева: вправо прямой. third — третий удар серии, power — сколько секций силы.
export const strikes=(hero,stage)=>[
  {name:'Прямой',dir:'right'},{name:'Хук',dir:'left'},{name:'Апперкот',dir:'up'},{name:'Нога',dir:'down'},
  {name:'Сильный прямой',dir:'right',third:'left'},{name:'Сильный хук',dir:'left',third:'right'},{name:'Сильный апперкот',dir:'up',third:'left'},{name:'Сильная нога',dir:'down',third:'left'},
  {name:'Быстрый удар',jab:true},{name:'Бросок: '+things[stage].name,dir:'right',toss:true},
  {name:hero.mini,note:'мини',power:1},{name:hero.mid,note:'средний',power:2},{name:hero.title??hero.special,note:'главный',power:3}
]
// Все добивания: сначала коронные победителей, потом те, что зависят от побеждённого, потом арены.
export const endings=()=>[
  ...heroes.filter(h=>h.fatal).map(h=>({kind:'hero',id:h.id,name:h.fatal,note:'победа: '+short(h)})),
  ...heroes.filter(h=>h.doom).map(h=>({kind:'foe',id:h.id,name:h.doom,note:'добивают: '+short(h)})),
  ...stages.map((s,id)=>({kind:'arena',id,name:s.fatal,note:'арена: '+s.short})).filter(e=>e.name)
]
const wrap=(n,step,size)=>(n+step+size)%size

export function lab(game,{store,reset,strike,jab,power,round,home,hush,tone,whoosh,bell,beat}){
  const {fighters}=game,[one,two]=fighters
  let touched=-9,opened=-9,kept=null
  // Что выбрано в тесте: бойцы, арена, приём и добивание. Помним между запусками.
  const own=recall()
  const menu=game.lab={row:'free',rows}
  function recall(){
    const s=store.get('test',null)??{},id=(v,d)=>heroes.some(h=>h.id===v)?v:d,index=(v,size)=>Number.isInteger(v)&&v>=0&&v<size?v:0
    return {heroes:[id(s.heroes?.[0],heroes[0].id),id(s.heroes?.[1],heroes[1].id)],stage:index(s.stage,stages.length),move:index(s.move,strikes(heroes[0],0).length),fatal:index(s.fatal,endings().length)}
  }
  const list=()=>strikes(heroes.find(h=>h.id===own.heroes[0]),own.stage)
  const dress=()=>{fighters.forEach((f,i)=>{f.hero=own.heroes[i]});game.stage=own.stage}
  // Строки экрана сверху вниз. value листают вбок.
  function rows(){
    const name=i=>short(heroes.find(h=>h.id===own.heroes[i])),move=list()[own.move],end=endings()[own.fatal]
    return [
      {id:'free',label:'Манекен',note:'бессмертный',phone:'Коснись: в бой с манекеном',help:'Удар: мини. Второй: средний. Третий: главный супер.'},
      {id:'move',label:'Приём',value:move.name,phone:'Вбок: другой. Коснись: посмотреть',help:(own.move+1)+' из '+list().length+(move.note?'  •  '+move.note+' супер':'')+'. Касание: посмотреть'},
      {id:'fatal',label:'Фаталити',value:end.name,phone:'Вбок: другое. Коснись: посмотреть',help:(own.fatal+1)+' из '+endings().length+'  •  '+end.note+'. Касание: посмотреть'},
      {id:'watch',label:'Смотреть бой',note:'два компьютера',phone:'Коснись: дерутся два компьютера',help:'Целый матч с фаталити в конце, управлять не нужно'},
      {id:'one',label:'Боец',value:name(0),phone:'Вбок: другой боец',help:'Кем бить'},
      {id:'two',label:'Соперник',value:name(1),phone:'Вбок: другой соперник',help:'Кого бить'},
      {id:'stage',label:'Арена',value:stages[own.stage].short,phone:'Вбок: другая арена',help:stages[own.stage].name}
    ]
  }

  /* ---------- вход и выход ---------- */
  // Стереть всё, что осталось от прошлого показа: следующий начинается с чистого листа.
  function clean(){
    hush()
    for(const f of fighters){reset(f);Object.assign(f,{wins:0,best:0,supers:0,ai:null})}
    Object.assign(game,{round:0,over:false,winner:null,victor:null,picks:[],pick:null,fatal:'',reason:'',cine:null,thing:null,grip:null,clashed:false,parted:-9,dropAt:Infinity,pops:[],stop:0,slow:0,
      since:game.time,sinceReal:game.real})
  }
  function open(){
    kept??={heroes:fighters.map(f=>f.hero),stage:game.stage}
    game.test=null;clean();dress()
    // Экран ждёт сколько угодно: здесь никто никого не задерживает.
    Object.assign(game,{phase:'menu',page:'test',left:1e6,openedAt:game.real});touched=opened=game.real
    beat(0);whoosh(true)
  }
  function close(){
    fighters.forEach((f,i)=>{f.hero=kept.heroes[i]});game.stage=kept.stage;kept=null
    home()
  }
  function start(kind){
    store.set('test',own);clean();dress()
    game.test={kind,held:0,paid:null,go:0,next:Infinity,name:'',note:''}
    if(game.phase==='menu'){game.openedAt=game.real;beat(1)}
    if(kind==='watch')return round()
    game.round=1;game.left=99
    if(kind==='fatal')return ending()
    game.phase='fight'
    if(kind==='free')return bell()
    const n=list()[own.move];Object.assign(game.test,{name:n.name,note:(own.move+1)+' из '+list().length,go:game.time+.5})
  }
  // Соперник уже побеждён: показываем выбранную фигуру, дальше main.js идёт как после настоящего матча.
  function ending(){
    const e=endings()[own.fatal],{mark}=finals.find(f=>f.kind===e.kind)
    if(e.kind==='hero')one.hero=e.id
    else if(e.kind==='foe')two.hero=e.id
    else game.stage=e.id
    Object.assign(game.test,{name:e.name,note:(own.fatal+1)+' из '+endings().length})
    const pick={kind:e.kind,mark,name:e.name}
    one.ink=FIGURES[mark].points.map(p=>p.map(v=>v*4));one.pickedAt=game.real
    Object.assign(game,{phase:'trace',victor:one,over:true,picks:[pick],pick,span:1,left:.9,starts:game.time})
  }
  // Показать приём: настоящий удар настоящими правилами.
  function perform(){
    const n=list()[own.move],t=game.time
    if(n.power){one.energy=[0,SECTION,2*SECTION,100][n.power];power(one,n.power<3)}
    else if(n.jab)jab(one)
    else{
      if(n.toss)one.item=game.stage+1
      if(n.third)Object.assign(one,{chain:2,last:t,dir:n.third})
      strike(one,n.dir)
    }
    const m=one.move&&moves[one.move.name]
    game.test.next=t+(m?Math.max(m.dur,(m.hits.at(-1)?.[0]??0)+(m.big?1.6:.6)):0)+.7
  }

  /* ---------- жесты ---------- */
  const click=f=>{tone(370,.17,'triangle',550);f.player.vibrate(23)}
  function turn(id,step){
    if(id==='one'||id==='two'){const i=Number(id==='two');own.heroes[i]=heroes[wrap(heroes.findIndex(h=>h.id===own.heroes[i]),step,heroes.length)].id}
    else if(id==='stage')own.stage=wrap(own.stage,step,stages.length)
    else if(id==='move')own.move=wrap(own.move,step,list().length)
    else if(id==='fatal')own.fatal=wrap(own.fatal,step,endings().length)
    else return false
    return true
  }
  // На экране теста.
  function press(f,id){
    if(game.real-touched<BOUNCE&&(id==='ok'||id==='back')||id==='back'&&game.real-opened<LYING)return
    const all=rows().map(r=>r.id),rise={up:-1,down:1}[id],side={left:-1,right:1}[id]
    if(id==='back'){store.set('test',own);click(f);return close()}
    if(rise)menu.row=all[wrap(all.indexOf(menu.row),rise,all.length)]
    else if(side){if(!turn(menu.row,side))return;dress()}
    else if(id==='ok'){if(['free','move','fatal','watch'].includes(menu.row)){touched=game.real;return start(menu.row)};turn(menu.row,1);dress()}
    else return
    click(f)
  }
  // Во время показа: вбок — следующий, касание — ещё раз, держать — назад. С манекеном первый телефон дерётся по-настоящему.
  function control(f,m){
    const {kind}=game.test
    if(kind==='free')return f!==one
    const id=m.t?'ok':m.out?'back':m.back?'':m.s
    if(!id||id==='ok'&&game.real-touched<BOUNCE)return true
    if(id==='back')open()
    else if(kind!=='watch'&&(id==='ok'||id==='left'||id==='right')){if(id!=='ok')turn(kind,id==='left'?-1:1);touched=game.real;click(f);start(kind)}
    return true
  }
  const page=(mark,title,text,back=true)=>({kind:'menu',right:{mark,title,text},back})
  function view(f){
    if(!game.test){const r=rows().find(r=>r.id===menu.row);return page(r.value?'all':'tall',r.value??r.label,r.phone+'. Держи: назад')}
    const {kind,name}=game.test
    if(kind==='free')return f===one?null:{kind:'wait',right:{mark:'wait',title:'Смотри на экран',text:'Первый телефон бьёт манекен',state:'rest'}}
    return kind==='watch'?page('wait','Дерутся компьютеры','Держи палец: назад'):page('side',name,'Вбок: другое. Коснись: ещё раз. Держи: назад')
  }

  /* ---------- каждый кадр ---------- */
  function step(dt){
    const {test}=game;if(!test)return
    if(test.kind==='watch'){for(const f of fighters)f.heard=game.real;return} // за обоих решает компьютер, телефон молчит, и это нормально
    if(test.kind==='fatal')return
    const t=game.time,rested=t-two.hit>REST
    game.left=99;two.energy=two.counter=0
    if(two.hp<LOW||rested)two.hp=100
    if(test.kind==='move'){
      one.want=two.want=0
      if(test.go&&t>=test.go){test.go=0;perform()}
      else if(t>=test.next)start('move')
      return
    }
    // Манекена отбросили: отдохнул и сам возвращается на место, если его не подпирают.
    const way=-ahead(two)*ring.home-two.x
    two.want=rested&&t>two.dazed&&Math.abs(way)>.08&&(way*ahead(two)<0||two.x-one.x>ring.near+.5)?Math.max(-.7,Math.min(.7,way*2)):0
    test.held=one.held?test.held+dt:0
    if(test.held>=LEAVE)open()
  }
  // Время экрана вышло. true — тест разобрался сам, правилам матча делать нечего.
  function over(){
    if(!game.test||game.phase!=='result'||!game.over)return false
    start(game.test.kind);return true
  }
  // Каждый удар, который попал, открывает следующую секцию. Серия из одного приёма считается один раз.
  function energy(f){
    if(game.test.kind!=='free'||f!==one||f.move===game.test.paid)return f.energy
    game.test.paid=f.move
    return [SECTION,2*SECTION,100][Math.min(2,sections(f))]
  }
  return {open,press,control,view,step,over,energy,
    // Манекен и показ: соперник не ловит повторы.
    get tame(){return !!game.test&&game.test.kind!=='watch'},
    get watch(){return game.test?.kind==='watch'}}
}
