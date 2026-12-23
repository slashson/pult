// node Games/mahach/match.mjs: матчи без экрана. Настоящие правила из main.js, вместо телефонов сообщения, которые шлёт pad.js.
import * as rules from './public/rules.js'
import {moves} from './public/moves.js'
import {pairUp,think,levels} from './public/bot.js'
import {lobby} from './public/lobby.js'
import {FIGURES,shape} from './public/gestures.js'
import {announce,warm} from './public/announcer.js'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const {stages,modes,durations,heroes,ring,ahead,directions,figures}=rules
// Случайность повторяемая: node match.mjs 17 сыграет те же матчи ещё раз.
let seed=Number(process.argv[2])||1
Math.random=()=>{seed=seed+0x6d2b79f5|0;let x=Math.imul(seed^seed>>>15,1|seed);x=x+Math.imul(x^x>>>7,61|x)^x;return((x^x>>>14)>>>0)/4294967296}
const code=fs.readFileSync(new URL('./public/main.js',import.meta.url),'utf8').replace(/^import .*$/gm,'')
const noop=()=>{}
// Диктор: heard — что он сказал, ready — что игра попросила приготовить.
const heard=[],ready=new Set();globalThis.Pult={audio:{say:async text=>(heard.push(text),true),prepare:list=>list.forEach(text=>ready.add(text))}}
const KINDS=['fight','draw','menu','wait'],MARKS=['move','swipe','seq','side','all','tall','tap','up','wait','check','square','bolt']
// Телефон показывает только то, что умеет, и слова на нём короткие.
function page(p){
  assert.equal(p.type,'page');assert.equal(p.key,'pult');const {data:d}=p
  assert(KINDS.includes(d.kind),d.kind);assert(MARKS.includes(d.right.mark),d.right.mark);JSON.stringify(d)
  for(const side of [d.left,d.right].filter(Boolean)){assert([...side.title??''].length<=26,side.title);assert([...side.text??''].length<=60,side.text)}
  assert.equal(!!d.left,d.kind==='fight');if(d.right.mark==='seq'){assert(d.seq.every(x=>directions.includes(x)));assert(d.at>=0&&d.at<=3)}
}
// stop — на каком экране остановиться: menu, pick или arena. disk — память игры между матчами, people — сколько телефонов.
function start(stop='arena',{people=2,disk={},calm=false}={}){
  const events={},players=[0,1].slice(0,people).map(id=>({id,number:id+1,name:'Игрок',color:['#ff9a3d','#4fd8e8'][id],hand:{v:0,r:0},vibrate:noop,pad(p){page(p);this.p=p}}))
  let tick,count=0,scores,final,beat=0
  const pult={players,settings:{calm},ready:noop,on:(ev,cb)=>events[ev]=cb,loop:cb=>tick=cb,finish:r=>{count++;final=r;scores=r.scores?.map(s=>s.score)},
    storage:{get:(k,d)=>disk[k]??d,set:(k,v)=>{disk[k]=v}}}
  const kit={Pult:pult,render:noop,prepare:noop,tone:noop,bell:noop,impact:noop,ending:noop,whoosh:noop,clang:noop,roar:noop,beat:noop,rainfall:noop,...rules,moves,pairUp,think,levels,lobby,announce,warm}
  const game=Function(...Object.keys(kit),code+';return game')(...Object.values(kit))
  const [one,two]=game.fighters,say=(i,data)=>events.message({player:players[i],data})
  // Пальцы: v — ползунок, r — правый палец (0 поднят, 1 лежит, 2 держит блок). Пока лежат, телефон повторяет это раз в 0,3 секунды.
  const hand=(i,h)=>say(i,Object.assign(players[i].hand,h))
  const run=(t,each)=>{for(let k=0;k<Math.round(60*t);k++){if(++beat%18===0)players.forEach((p,i)=>{if(p.hand.v||p.hand.r)say(i,p.hand)});tick(1/60,game.time);each?.()}}
  // Палец лёг, через 0,14 секунды телефон понимает, что это блок.
  const block=i=>{hand(i,{r:1});run(.14);hand(i,{r:2})},free=i=>hand(i,{v:0,r:0}),chase=(i,v=1)=>hand(i,{v:v*(i?-1:1)})
  const swipe=(i,s)=>say(i,{s}),tap=i=>say(i,{t:1}),power=i=>say(i,{u:1}),dash=(i,d)=>say(i,{d})
  const press=(i,what)=>say(i,what==='ok'?{t:1}:what==='back'?{out:1}:{s:what})
  const outcome=()=>{assert.equal(count,1);return final},score=()=>{assert.equal(count,1);return scores}
  const until=phase=>{for(let j=0;j<6000&&game.phase!==phase;j++)run(1/60);assert.equal(game.phase,phase)}
  const during=mode=>{for(let j=0;j<6000&&!(game.phase==='fight'&&game.mode===mode);j++)run(1/60);assert.equal(game.mode,mode);run(.4)}
  // Рисунок уходит кусками, как с настоящего телефона, и фигуру узнаёт та же функция.
  const draw=(i,id,{size=300,from=[900,200],last=true}={})=>{
    const path=[],nodes=FIGURES[id].points;for(let n=1;n<nodes.length;n++)for(let k=0;k<12;k++)path.push(nodes[n-1].map((v,j)=>from[j]+(v+(nodes[n][j]-v)*k/12)*size/100))
    path.push(nodes.at(-1).map((v,j)=>from[j]+v*size/100))
    const is=shape(path.map(p=>p.map(v=>v*.342)));for(let k=0;k<path.length;k+=5){say(i,{g:path.slice(k,k+5).map(p=>p.map(Math.round)),start:!k});run(1/30)}
    if(last)say(i,{g:[],start:false,end:1,is});return is
  }
  events.start();assert.equal(game.phase,'menu')
  // Второе касание сразу за первым не считается, поэтому между экранами ждём.
  if(stop!=='menu'){press(0,'ok');assert.equal(game.phase,'pick');run(.4)}
  if(stop==='arena'){
    for(let i=0;i<2;i++){press(i,'right');press(i,'ok')}
    assert.equal(game.phase,'select');run(.4);assert.deepEqual(game.fighters.map(f=>f.hero),['voviko','dimos'])
  }
  const fight=(mode='swipe')=>{press(0,'ok');assert.equal(game.phase,'intro');during(mode)}
  const series=i=>{for(const d of [...game.fighters[i].seq]){swipe(i,d);run(.1)}}
  // Оба соглашаются на бойцов, которые сейчас на экране.
  const agree=()=>{press(0,'ok');press(1,'ok');assert.equal(game.phase,'select');run(.4)}
  return {agree,outcome,ended:()=>count,disk,game,one,two,players,run,press,swipe,tap,power,dash,say,hand,block,free,chase,score,events,until,during,tick,fight,series,draw,gap:()=>two.x-one.x,look:i=>players[i].p.data}
}
const done=what=>console.log('OK: '+what)

/* ---------- фаталити ---------- */
for(let n=0;n<stages.length;n++){
  const m=start();for(let k=0;k<n;k++)m.press(0,'right');assert.equal(m.game.stage,n);m.fight()
  for(let k=0;k<3;k++){
    m.until('trace');const left=m.game.left,i=k%2,f=m.game.fighters[i];m.tick(0,m.game.time);assert.equal(m.game.left,left,'на паузе время стоит')
    assert.equal(m.look(i).kind,'wait');m.draw(i,figures[k]);assert(!f.drawn,'пока фигуру показывают, рисовать рано')
    m.run(1);assert.equal(m.look(i).kind,'draw');assert.equal(m.look(i).right.mark,figures[k])
    assert.equal(m.draw(i,figures[k]),figures[k]);assert(f.drawn);m.run(1/60);assert.deepEqual([m.look(i).kind,m.look(i).right.mark],['menu','seq'])
    for(const d of stages[n].seq){m.swipe(i,d);m.run(.1)}
    assert.equal(m.game.phase,'result');assert(m.game.fatal);assert.equal(m.game.winner,f);m.run(4.8)
  }
  assert.deepEqual(m.score(),[2,1])
}
done(stages.length+' арены, '+stages.length*figures.length+' фаталити рисунком')
let m=start();m.fight();m.until('trace');m.run(1.2)
m.draw(0,'check');assert(!m.one.drawn);assert(m.one.note.text.startsWith('Не похоже'));m.run(1);assert.equal(m.one.note,null);assert.equal(m.one.ink.length,0)
m.draw(0,'square',{size:90});assert.equal(m.one.note.text,'Крупнее!') // 90 тысячных высоты — это 31 px
m.draw(0,'square',{last:false});assert(m.one.ink.length>20);m.say(0,{g:[],end:1,is:null});assert.equal(m.one.ink.length,0,'экран просто задели')
m.draw(0,'square',{from:[1700,-60]});assert(m.one.drawn,'рисовать можно где угодно')
const [need]=stages[0].seq;m.swipe(0,'down');assert.equal(m.one.cursor,0);m.run(.3);m.swipe(0,need);assert.equal(m.one.cursor,1)
m.say(0,{s:'right',back:1});assert.equal(m.one.cursor,1,'палец вернулся на место: это не ошибка')
for(const g of [null,5,'x',[[1]],[[NaN,2]],[['a',1]],[{}]])m.say(1,{g,start:true,end:1,is:'square'});assert(m.two.ink.length===0)
done('фаталити: не та фигура, мелкая фигура, задетый экран, мусор вместо точек')
// Время вышло, оба на ногах: рисуют наперегонки, но у кого меньше здоровья, тот начинает позже.
m=start();m.fight();m.two.hp=20;m.until('trace');assert(m.two.wakes-m.one.wakes>1.5);assert.equal(m.look(1).right.title,'Приготовься');m.run(1.2);assert.equal(m.look(0).kind,'draw');assert.equal(m.look(1).kind,'wait');assert.equal(m.look(1).right.title,'Поднимаешься')
m.draw(1,'square');assert(!m.two.drawn);m.run(1.7);assert.equal(m.look(1).kind,'draw');m.draw(1,'square');assert(m.two.drawn)
for(const d of stages[0].seq){m.run(.1);m.swipe(1,d)}assert.equal(m.game.winner,m.two)
done('фаталити: фора за здоровье и возвращение')
// Нокаут: добивает только победитель. Проигравший рисует и машет сколько угодно, но раунд уже не его.
for(const side of [0,1])for(const how of ['фаталити','молчит','рисует и бросает']){
  m=start();m.fight();const w=m.game.fighters[side],l=m.game.fighters[1-side],i=side,j=1-side;m.chase(i);l.hp=1;m.swipe(i,'up');m.run(.3);assert.equal(m.game.phase,'knock');assert.equal(m.game.victor,w)
  m.draw(j,'square');assert(!l.drawn);m.until('trace');m.run(1.2);assert.equal(m.look(i).kind,'draw');assert.deepEqual([m.look(j).kind,m.look(j).right.text],['wait','Соперник рисует фаталити']);m.run(2.6) // дольше любой форы
  assert.equal(m.draw(j,'square'),'square');assert(!l.drawn&&!l.ink.length,'проигравший рисует');for(const d of l.seq){m.swipe(j,d);m.run(.1)}m.power(j);m.tap(j);assert.equal(m.game.phase,'trace');assert.equal(l.cursor,0)
  if(how!=='молчит'){m.draw(i,'square');assert(w.drawn)}
  if(how==='фаталити')for(const d of w.seq){m.run(.1);m.swipe(i,d)}
  m.until('result');assert.equal(m.game.winner,w,how);assert.deepEqual([m.game.fatal,m.game.reason],how==='фаталити'?[true,stages[0].fatal]:[false,'Нокаут']);assert.equal(l.wins,0);m.until('intro');assert.equal(m.game.victor,null)
}
done('нокаут: добивает только победитель, а раунд его в любом случае')

/* ---------- без ввода, уход ---------- */
m=start();m.run(300);assert.deepEqual(m.score(),[0,0]);assert.equal(m.outcome().title,undefined) // это ничья, а не уход
m=start('menu');m.run(345);assert.deepEqual(m.score(),[0,0])
m=start();m.fight();m.events.leave();m.events.leave();m.run(200);m.score();assert.equal(m.outcome().title,'Соперник вышел');assert([...m.outcome().text].length<=90)
done('матч без ввода и выход игрока')

/* ---------- удары ---------- */
// До гонга бить нельзя. Урон приходит в момент касания, а не свайпа.
m=start();m.press(0,'ok');m.swipe(0,'up');m.run(.5);assert.equal(m.two.hp,100)
m.until('fight');m.run(.35);m.swipe(0,'right');assert.equal(m.two.hp,100);m.run(.1);assert.equal(m.two.hp,100);m.run(.07);assert.equal(m.two.hp,98)
done('вступление и урон в момент касания')
// Три удара с разных сторон: третий сильный. Повтор одной стороны серию не строит. Удары теснят соперника.
m=start();m.fight();m.chase(0);const from=m.two.x
m.swipe(0,'right');m.run(.85);m.swipe(0,'up');m.run(.85);assert.equal(m.two.hp,96);m.swipe(0,'left');m.run(.5);assert.equal(m.two.hp,91);assert(m.two.x>from+.3,'соперника теснят')
m.run(.8);for(let j=0;j<3;j++){m.swipe(0,'up');m.run(.85)}assert.equal(m.two.hp,85)
// Без отрыва: три свайпа за треть секунды — та же серия, ничего не потеряно.
m=start();m.fight();m.chase(0);for(const d of ['right','up','left']){m.swipe(0,d);m.run(.11)}m.run(1.2);assert.equal(m.two.hp,91)
// Касание быстрее, но вдвое слабее. Серию оно обрывает.
m=start();m.fight();m.chase(0);m.tap(0);m.run(.11);assert.equal(m.two.hp,99);m.run(.25);m.tap(0);m.run(.4);assert.equal(m.two.hp,98)
m.swipe(0,'right');m.run(.8);m.swipe(0,'up');m.run(.8);m.tap(0);m.run(.4);m.swipe(0,'left');m.run(.6);assert.equal(m.two.hp,98-2-2-1-2)
// Стучат 6 раз в секунду: почти каждое касание бьёт. Свайпают чаще, чем боец успевает: он не отстаёт от пальца, выходит последний свайп.
m=start();m.fight();m.chase(0);m.run(.5);for(let k=0;k<12;k++){m.tap(0);m.run(1/6)}m.run(.4);assert(m.two.hp<=90,'касания теряются: '+m.two.hp)
m=start();m.fight();m.chase(0);for(let k=0;k<8;k++){m.swipe(0,'right');m.run(.25)}m.swipe(0,'up');m.run(.55);assert.equal(m.one.move?.name,'up');m.run(.7);assert.equal(m.one.queue.length,0)
// Частые касания не запирают: соперник под ними бьёт и вводит стрелки.
m=start();m.fight();m.chase(0);m.chase(1);let through=0
for(let k=0;k<360;k++){m.game.left=9;if(k%8===0)m.tap(0);if(k%36===30)m.swipe(1,['left','up','right'][(k/36|0)%3]);m.one.hp=m.two.hp=100;m.run(1/60);through+=m.game.events.splice(0).filter(e=>e.type==='hit'&&e.by===1&&!e.light).length}
assert(through>=8,'под касаниями не ударить: '+through+' из 10')
done('серия из трёх ударов, слитные свайпы, быстрый удар, частые касания и свайпы')

/* ---------- ходьба ---------- */
m=start();m.fight();assert(Math.abs(m.gap()-ring.home*2)<.01);m.chase(0);m.run(1.5);assert(Math.abs(m.gap()-ring.near)<.05,'подошёл вплотную: '+m.gap());m.chase(1);m.run(1);assert(m.gap()>=ring.near-.01)
m.chase(0,-1);m.chase(1,-1);m.run(3);assert(m.one.x>=-ring.edge&&m.two.x<=ring.edge);assert(m.gap()>8,'разошлись по краям')
m.swipe(0,'right');m.run(.6);assert.equal(m.two.hp,100);assert(m.game.pops.some(p=>p.text==='ДАЛЕКО!'))
m.chase(0);m.run(4);assert(m.gap()<2.3);m.swipe(0,'right');m.run(.5);assert.equal(m.two.hp,98)
// Телефон замолчал с пальцем на ползунке: боец останавливается сам.
m=start();m.fight();m.say(0,{v:-1,r:0});m.run(.6);const moving=m.one.x;assert(moving<-2);m.run(.5);const stood=m.one.x;m.run(1);assert(Math.abs(m.one.x-stood)<.01)
for(const v of [NaN,'1',null,undefined,7,-9,{}])m.say(0,{v,r:0});assert(Math.abs(m.one.want)<=1);m.run(.1);assert(Number.isFinite(m.one.x))
// Рывок назад спасает от удара, рывок вперёд сближает.
m=start();m.fight();m.dash(0,-1);m.run(.35);assert(m.gap()>ring.reach+.5,'рывок назад: '+m.gap());m.swipe(1,'left');m.run(.5);assert.equal(m.one.hp,100);assert(m.game.pops.some(p=>p.text==='МИМО!'))
m=start();m.fight();m.swipe(1,'left');m.run(.08);m.dash(0,-1);m.run(.5);assert.equal(m.one.hp,100,'рывок на замахе')
m=start();m.fight();m.chase(0,-1);m.chase(1,-1);m.run(1);m.free(0);m.free(1);m.run(.4);const apart=m.gap();m.dash(0,1);m.run(.4);assert(m.gap()<apart-1.1,'рывок вперёд: '+(apart-m.gap()))
// Просят рывок сразу после пропущенного удара: он выходит, как только боец пришёл в себя. После долгого оглушения уже нет.
m=start();m.fight();m.swipe(1,'left');while(m.one.hp===100)m.run(1/60);m.dash(0,-1);assert(m.one.hop);m.run(.6);assert(m.gap()>ring.reach+.5,'рывок после удара: '+m.gap())
m=start();m.fight();m.one.dazed=m.game.time+.9;m.dash(0,-1);m.run(1.4);assert(m.one.dashed<0&&!m.one.hop,'человек уже передумал')
m=start();m.fight();m.dash(0,-1);m.run(.2);m.dash(0,1);m.run(.4);assert(m.one.dashed>m.game.time-.2,'рывок назад и сразу вперёд')
// Бьют друг друга и не идут вперёд: удары расталкивают, но бойцы сами дошагивают. Раньше почти всё уходило мимо, хотя на экране они рядом.
for(let n=0;n<stages.length;n++)for(const what of ['swipe','tap']){
  m=start();for(let k=0;k<n;k++)m.press(0,'right');m.fight();let missed=0,hits=0
  for(let k=0;k<60;k++){m.game.left=9;m.one.hp=m.two.hp=100;for(const i of [0,1])m[what](i,directions[(k+i)%4]);m.run(.3);hits+=m.game.events.splice(0).filter(e=>e.type==='hit').length;missed+=m.game.pops.filter(p=>p.text==='ДАЛЕКО!'&&p.at>m.game.real-.3).length}
  assert(hits>30&&!missed,stages[n].short+': попаданий '+hits+', мимо '+missed);assert(m.gap()<ring.reach+ring.step)
}
// Рывок назад спасает в любой миг замаха, и когда бойцы стояли на краю досягаемости.
for(const far of [0,.5])for(const wait of [.02,.05,.08]){
  m=start();m.fight();m.one.x-=far;m.swipe(1,'left');m.run(wait);m.dash(0,-1);m.run(.5);assert.equal(m.one.hp,100,'рывок от удара: '+far+' '+wait)
}
done('ходьба, края, рывок, замолчавший телефон')

/* ---------- блок ---------- */
m=start();m.fight();m.block(1);m.run(.3);m.swipe(0,'up');m.run(.3)
assert.equal(m.two.hp,100);assert.equal(m.two.energy,8);assert.equal(m.two.react.name,'block');assert(m.look(1).shield)
m.free(1);m.swipe(1,'right');m.run(.45);assert.equal(m.one.hp,93,'ответ после блока сильнее на пять')
// Парирование: палец лёг в последний миг, щит на экране ещё не поднялся.
m=start();m.fight();m.swipe(0,'up');m.run(.05);m.block(1);m.run(.16);assert.equal(m.two.hp,100);assert.equal(m.one.react.name,'parried');assert.equal(m.two.energy,16)
const dazed=m.one.last;m.swipe(0,'up');m.run(.1);assert.equal(m.one.last,dazed,'после парирования бить нельзя')
// Частые касания не парируют: кто сам только что бил, тот просто закрылся.
m=start();m.fight();let parried=0;for(let k=0;k<240;k++){if(k%16===0)m.hand(1,{r:1});if(k%16===5){m.hand(1,{r:0});m.tap(1)}if(k%50===0)m.swipe(0,['up','right'][k/50%2]);m.run(1/60);parried+=m.game.events.splice(0).filter(e=>e.type==='block'&&e.perfect).length}assert(parried<=1,'касаниями парируют: '+parried)
// Щита хватает на полторы секунды с небольшим. Потом палец надо поднять: лежащий вечно не закрывает.
m=start();m.fight();m.block(1);let up=0;m.run(4,()=>{up+=m.two.cover/60});assert(up>1.4&&up<1.8,'щит держится '+up);m.chase(0);m.swipe(0,'up');m.run(.4);assert.equal(m.two.hp,98,'щит кончился, а палец лежит')
m.free(1);m.run(2.6);m.block(1);m.run(.2);m.swipe(0,'right');m.run(.4);assert.equal(m.two.hp,98,'отдохнул и снова закрылся')
m=start();m.fight();m.swipe(1,'left');m.run(.05);m.block(1);m.run(.2);assert(m.two.cover||m.two.held)
// Пропало сообщение «палец лежит»: следующее всё исправит, вечного щита не выйдет.
m=start();m.fight();m.hand(1,{r:1});m.run(3);m.chase(0);m.swipe(0,'up');m.run(.4);assert.equal(m.two.hp,98,'палец, который лежит без блока, не закрывает вечно')
// На паузе пальцы подняли, а телефон сказать об этом не мог.
m=start();m.fight();m.chase(0);m.block(1);m.events.pause();assert(!m.one.want&&!m.two.held&&!m.two.palm);for(const p of m.players)p.hand={v:0,r:0};m.say(0,{v:1,r:0});m.say(1,{v:0,r:2});const place=m.one.x;m.run(1);assert(Math.abs(m.one.x-place)<.2,'после паузы боец ушёл сам');assert(!m.two.cover)
// Удары, которые шли сюда в миг паузы, после неё уже не нужны.
m=start();m.fight();m.one.energy=100;m.events.pause();for(const d of ['right','up'])m.swipe(0,d);m.tap(0);m.dash(0,-1);m.power(0);m.run(2.6);assert.deepEqual([m.one.energy,m.two.hp,m.one.move],[100,100,null])
done('блок, парирование, запас щита, пауза')
// Парирование не выходит само. Палец коснулся экрана перед своим же свайпом или стрелкой: удар закрыт, но это не парирование.
const perfect=m=>m.game.events.splice(0).filter(e=>e.type==='block'&&e.perfect).length
m=start();m.fight();let sure=0,own=0
for(let k=0;k<12;k++){m.swipe(0,['up','right'][k%2]);m.run(.1);m.hand(1,{r:1});m.run(.05);m.swipe(1,['left','up'][k%2]);m.hand(1,{r:0});m.run(1);own+=perfect(m)}
assert.equal(own,0,'свой свайп парирует: '+own);own=0
m=start();m.fight('keys');for(let k=0;k<6;k++){m.game.left=9;const [a,b,c]=m.one.seq;m.swipe(0,a);m.run(.1);m.swipe(0,b);m.run(.1);m.hand(1,{r:1});m.run(.02);m.swipe(0,c);m.run(.05);m.two.ready=m.game.time+.4;m.swipe(1,m.two.seq[m.two.cursor]);m.run(1);m.hand(1,{r:0});m.run(1.6);own+=perfect(m);m.one.hp=m.two.hp=100}
assert.equal(own,0,'своя стрелка парирует: '+own)
// Касание и медленный свайп, начатые перед самым ударом: телефон ещё не знает, что это не щит.
for(const lead of [.06,.08,.1,.12])for(const long of [.1,.13])for(const tap of [true,false]){m=start();m.fight();m.swipe(0,'up');m.run(.14-lead);m.hand(1,{r:1});m.run(long);tap?m.tap(1):m.swipe(1,'left');m.hand(1,{r:0});m.run(1);if(long>lead+.02)assert.equal(m.two.hp,100);own+=perfect(m)}
assert.equal(own,0,'касание парирует: '+own)
// Тот же миг, но палец остался лежать: это щит, и он парирует. Лёг раньше или позже — обычный блок.
for(const lead of [.08,.1,.12,.15,.18]){m=start();m.fight();m.two.x=1;m.swipe(0,'up');const wait=lead-.14;if(wait>0){m=start();m.fight();m.hand(1,{r:1});m.run(wait);m.swipe(0,'up');m.run(.14-wait);m.hand(1,{r:2});m.run(.3)}else{m.run(-wait);m.block(1);m.run(.3)}assert.equal(perfect(m),1,'щит за '+lead);assert.equal(m.one.react.name,'parried');assert.equal(m.two.energy,16);assert.deepEqual(m.game.pops.filter(p=>p.id===m.two.id).map(p=>p.text),['ПАРИРОВАНИЕ!'],'щит за '+lead)}
// Провёл стрелку и оставил палец лежать: это щит, но лёг он давно.
m=start();m.fight('keys');m.hand(1,{r:1});m.run(.05);m.swipe(1,m.two.seq[0]);m.run(.2);m.hand(1,{r:2});m.run(1/60);m.one.cursor=2;m.swipe(0,m.one.seq[2]);m.run(.3);assert.equal(perfect(m),0,'палец остался после стрелки');assert.equal(m.two.hp,100)
for(const lead of [.03,.3]){m=start();m.fight();if(lead>.14){m.block(1);m.run(lead-.28);m.swipe(0,'up');m.run(.4)}else{m.swipe(0,'up');m.run(.14-lead);m.block(1);m.run(.3)}assert.equal(perfect(m),0,'обычный блок за '+lead);assert.equal(m.two.hp,100);assert.equal(m.two.energy,8)}
// Пока телефон решал, нападающий начал следующий удар: парирование отменяет и его.
m=start();m.fight();m.swipe(0,'up');m.run(.05);m.hand(1,{r:1});m.run(.1);m.one.pending.push({at:m.game.time+.12,damage:2,name:'left1',dir:'left',kind:'swipe'});m.run(.04);m.hand(1,{r:2});m.run(.5);assert.equal(m.two.hp,100);assert.equal(m.one.react.name,'parried');assert.equal(m.one.pending.length,0)
// Кладёт и поднимает палец по ритму, не глядя на экран: закрывается, но почти не парирует.
m=start();m.fight();m.chase(0);for(let k=0;k<1800;k++){if(k%30===0)m.hand(1,{r:1});if(k%30===8)m.hand(1,{r:2});if(k%30===21)m.hand(1,{r:0});if(k%47===0)m.swipe(0,['up','right','left'][k/47%3]);m.game.left=9;m.one.hp=m.two.hp=100;m.run(1/60);sure+=perfect(m)}assert(sure<=2,'ритмом парируют: '+sure)
// Кого парировали, тот открыт: палец на экране не спасает, и щит не горит. Прошло 0,9 секунды, и щит снова держит.
for(const [after,hurt] of [[.3,true],[.75,true],[1.1,false]]){
  m=start();m.fight();m.run(1);m.swipe(0,'right');m.run(.03);m.block(1);let t=0;m.run(.6,()=>{if(!t&&m.one.react?.name==='parried')t=m.one.react.at});assert(t,'не парировал');m.free(1)
  m.game.slow=0;m.hand(0,{r:1});m.run(.14);m.hand(0,{r:2})
  while(m.game.time<t+after-.05)m.run(1/60);assert.equal(m.one.cover,!hurt,'щит на экране после парирования');m.two.pending=[{at:t+after,name:'left',dir:'left',last:true,kind:'swipe',damage:2}];while(m.game.time<t+after+.02)m.run(1/60);assert.equal(m.one.hp,hurt?98:100,`${after} с после парирования`)
}
done('парирование только нарочно: не свайпом, не стрелкой и не по ритму; парированный закрыться не может')

/* ---------- супер ---------- */
m=start();m.fight();assert(!m.look(0).super);m.power(0);m.run(.4);assert.equal(m.two.hp,100);m.chase(0)
let strikes=0;while(m.one.energy<100){assert(!m.look(0).super);m.swipe(0,'up');m.run(.8);strikes++;if(m.two.hp<40)m.two.hp=60;if(m.game.left<2)m.game.left=9}
assert.equal(strikes,13);assert(m.look(0).super);assert.deepEqual([m.look(0).right.title,m.look(0).right.state],['Супер','ready']);const was=m.two.hp
m.block(1);m.power(0);assert.equal(m.one.energy,0);m.run(2.6);assert.equal(m.two.hp,was-6,'в щит проходит треть');assert(!m.two.stamina||!m.two.cover,'щит разбит');m.power(0);m.run(1);assert.equal(m.two.hp,was-6)
// Жест начинается свайпом вверх: апперкот обрывается, супер идёт сразу и достаёт издалека.
m=start();m.fight();m.chase(1,-1);m.run(1);m.free(1);m.one.energy=100;m.swipe(0,'up');m.run(1/60);m.power(0);assert.equal(m.one.move.name,m.one.hero);assert.equal(m.one.energy,0);m.run(2.6);assert.equal(m.two.hp,82)
// Попросили, пока боец оглушён: супер выйдет, как только он придёт в себя.
m=start();m.fight();m.one.energy=100;m.one.dazed=m.game.time+.6;m.power(0);assert.equal(m.one.energy,100);m.run(3.4);assert.equal(m.two.hp,82)
// Попросили между двумя ударами чужой серии или под смену отрезка: телефон уже написал «Супер!», значит, супер будет.
m=start();m.fight();m.chase(1);m.one.energy=100;for(const d of ['left','up','right']){m.swipe(1,d);m.run(.11)}while(m.one.hp>96)m.run(1/60);m.one.dazed=m.game.time+.6;m.power(0);assert.equal(m.one.energy,100);while(m.one.hp>91)m.run(1/60);m.run(4);assert(m.two.hp<=82,'сильный удар стёр супер')
m=start();m.fight();m.one.energy=100;m.one.dazed=m.game.time+.5;m.game.left=.2;m.power(0);m.run(3.5);assert.equal(m.game.mode,'keys');assert.equal(m.two.hp,82,'смена отрезка стёрла супер')
// Два супера почти сразу: выходит один, а сорванному сила возвращается.
for(const pause of [.15,.4,.7]){m=start();m.fight();m.one.energy=m.two.energy=100;m.power(0);m.run(pause);m.power(1);m.run(4);const [won,lost]=m.one.hp<m.two.hp?[m.two,m.one]:[m.one,m.two];assert(lost.energy>=30,`сила сгорела: ${lost.energy}, пауза ${pause}`);assert(won.hp>lost.hp)}
// Щит против супера каждого героя: держали заранее, закрылись на крупном плане, просто положили палец. Снимает 6, не роняет, не добивает.
for(const hero of heroes)for(const how of ['заранее','на крупном плане','палец'])for(const hp of [100,4]){
  m=start();m.one.hero=hero.id;m.fight();m.one.energy=100;m.two.hp=hp;m.two.injury='Кисть';m.two.rage=true;if(how==='заранее')m.block(1);m.power(0)
  if(how==='на крупном плане'){m.run(.5);m.block(1)}else if(how==='палец'){while(m.one.pending.length&&m.game.time<m.one.pending[0].at-.05)m.run(1/60);m.block(1)}
  let fell=false;m.run(2.6,()=>{fell||=m.two.react?.name==='super'});assert.equal(m.two.hp,hp===4?1:94,hero.id+' '+how);assert(!fell,'упал за щитом');assert.equal(m.game.phase,'fight');assert(m.two.counter>0)
}
// Щит на экране есть только тогда, когда он держит: пока идёт свой удар, его нет.
for(const own of ['left','up'])for(let x=.15;x<.75;x+=.05){
  m=start();m.fight();m.run(1);m.swipe(1,own);const t=m.two.move.at;m.hand(1,{r:1});m.run(.14);m.hand(1,{r:2});m.one.pending=[{at:t+x,name:'right',dir:'right',last:true,kind:'swipe',damage:2}]
  let shown=false;while(m.game.time<t+x+.02)m.run(1/60,()=>{if(m.game.time<t+x)shown=m.two.cover});assert.equal(m.two.hp,shown?100:98,`щит ${shown?'горит':'погашен'}, ${x.toFixed(2)} с после своего удара`)
}
// Удары в один кадр: побеждает не всегда первый игрок.
const luck=[0,0];for(let k=0;k<60;k++){m=start();m.fight();m.run(1);m.one.hp=m.two.hp=1;m.swipe(0,'right');m.swipe(1,'left');m.one.pending[0].at=m.two.pending[0].at;m.run(.5);luck[m.game.victor.id]++}assert(Math.min(...luck)>15,'поровну: '+luck)
done('супер только при полной силе, издалека, в щит треть; щит на экране не врёт; удары в один миг поровну')

/* ---------- комбинации ---------- */
m=start();m.fight('keys');assert.equal(m.look(1).right.mark,'seq');m.chase(1);m.series(1);m.run(1);assert.equal(m.one.hp,92);assert.equal(m.two.energy,18)
const no=directions.find(d=>d!==m.two.seq[0]);m.swipe(1,m.two.seq[0]);assert.equal(m.two.cursor,1);m.swipe(1,m.two.seq[0]);assert.equal(m.two.cursor,0,'ошибка начинает серию заново');m.run(.1);m.swipe(1,m.two.seq[0]);assert.equal(m.two.cursor,0,'сразу после ошибки ещё рано');m.run(.3)
m.swipe(1,m.two.seq[0]);const [,next]=m.two.seq,back={left:'right',right:'left',up:'down',down:'up'}[m.two.seq[0]];assert.notEqual(next,back);m.say(1,{s:back,back:1});assert.equal(m.two.cursor,1,'возврат пальца не ошибка')
m.two.energy=100;m.run(1/60);assert.deepEqual([m.look(1).right.mark,m.look(1).right.title],['seq','Супер']);m.power(1);assert.equal(m.two.energy,0);m.run(2.6);assert.equal(m.one.hp,74);assert(no)
// На стыке серий нет противоположных стрелок: палец, который не отрывают, не ошибётся.
for(const list of [rules.combos,stages.map(s=>s.seq)])for(const seq of list)for(let k=1;k<3;k++)assert.notEqual(seq[k],{left:'right',right:'left',up:'down',down:'up'}[seq[k-1]])
rules.combos.forEach((seq,i)=>{const then=rules.combos[(i+1)%rules.combos.length];assert.notEqual(then[0],{left:'right',right:'left',up:'down',down:'up'}[seq[2]],seq+' → '+then)})
// Серии одна за другой не держат соперника оглушённым: он отвечает своими и может отпустить супер.
for(const pace of [.15,.25]){
  m=start();m.fight('keys');const next=[0,0];let hp=[100,100],row=[0,0],long=0
  const hands=who=>()=>{if(m.game.phase!=='fight')return;m.game.left=9;for(const i of who){m.gap()>3.2?m.chase(i):m.hand(i,{v:0});if(m.game.time>next[i]){const f=m.game.fighters[i];m.swipe(i,f.seq[f.cursor]);next[i]=m.game.time+pace*(.9+Math.random()*.2)}}
    m.game.fighters.forEach((f,i)=>{if(f.hp<hp[i]){row[1-i]+=hp[i]-f.hp;row[i]=0;long=Math.max(long,row[1-i])}hp[i]=f.hp})}
  m.one.energy=m.two.energy=0;m.run(7,hands([0,1]));assert(long<=30,`серии без ответа: ${long} урона подряд, стрелка раз в ${pace} с`)
  m=start();m.fight('keys');next.fill(0);hp=[100,100];const alone=hands([1]);m.run(2,alone);m.one.hp=100;m.one.energy=100;m.power(0);m.run(2.5,()=>{m.one.hp=Math.max(m.one.hp,50);alone()});assert.equal(m.one.supers,1,`супер не вышел из-под серий, стрелка раз в ${pace} с`)
}
done('комбинации, ошибка, возврат пальца, супер, серии не держат оглушённым')

/* ---------- травма, второе дыхание, нокаут ---------- */
m=start();m.fight();m.chase(0);m.chase(1);m.two.hp=57;m.swipe(0,'right');m.run(.4);assert.equal(m.two.injury,'Кисть');assert(!m.two.rage);assert.deepEqual(m.look(1).right.dim,['left','right'])
m.run(.5);m.swipe(1,'left');m.run(.4);assert.equal(m.one.hp,99,'больной рукой слабее')
m.two.hp=26;m.run(.5);m.swipe(0,'right');m.run(.4);assert(m.two.rage);const before=m.two.energy;m.run(.5);m.swipe(1,'up');m.run(.4);assert.equal(m.two.energy,before+12)
m.two.hp=1;m.run(.6);m.swipe(0,'up');m.run(.4);assert.equal(m.game.phase,'knock');assert.equal(m.two.react.name,'fall');m.until('trace')
m=start();m.fight();m.swipe(0,'up');m.until('trace');m.run(17);assert.equal(m.game.winner,m.one);assert.equal(m.game.reason,'По здоровью')
done('травма, второе дыхание, нокаут, решение по здоровью')

/* ---------- герои ---------- */
// Суперудар каждого героя с обеих сторон снимает 18 и не обрывается сменой отрезка.
for(const hero of heroes)for(const side of [0,1])for(const far of [0,1]){
  const m=start('pick'),f=m.game.fighters[side],b=m.game.fighters[1-side];f.hero=hero.id;m.agree();m.fight()
  // Издалека: от края до края, и соперник ещё отступает.
  if(far){m.one.x=-ring.edge;m.two.x=ring.edge;m.chase(1-side,-1)}
  f.energy=100;m.game.left=.04;m.power(side);assert.equal(m.game.cine.text,hero.special);m.run(2.4);assert.equal(b.hp,82,hero.id+(far?' издалека':''));m.during('keys')
}
// Паша над забором уходит от обычного удара.
m=start('pick');m.agree();m.fight();m.one.energy=100;m.power(0);while(m.game.time-m.one.move.at<.2)m.run(1/60);m.swipe(1,'left');m.run(2.4);assert.equal(m.one.hp,100);assert.equal(m.two.hp,82)
// Кто начал супер первым, тот и попал, хотя Паша лезет дольше всех. Сорванному сила возвращается, если удар не успел дойти.
for(const foe of heroes)for(const side of [0,1])for(let wait=.05;wait<1;wait+=.05)for(const first of [true,false]){
  m=start('pick');const f=m.game.fighters[side],b=m.game.fighters[1-side];f.hero='pasha';b.hero=foe.id;m.agree();m.fight();f.energy=b.energy=100
  const [one,two]=first?[side,1-side]:[1-side,side],lead=m.game.fighters[one];m.power(one);while(m.game.time-lead.move.at<wait)m.run(1/60)
  const due=lead.pending[0]?.at??0;m.power(two);if(!first&&!lead.pending.some(p=>p.last))continue
  m.run(4);const name=`Паша ${first?'первый':'второй'} против ${foe.id}, через ${wait.toFixed(2)} с`
  assert.deepEqual([lead.hp,m.game.fighters[two].hp],[100,82],name);assert(due)
}
done('суперудары всех героев с обеих сторон, уклонение Паши, супер против супера: выигрывает начавший первым')
// Выбор на двух телефонах.
m=start('pick');assert.deepEqual([m.one.hero,m.two.hero],['pasha','voviko']);m.press(0,'ok');m.press(0,'right');assert.equal(m.one.hero,'pasha')
m.press(0,'ok');assert(m.one.locked,'двойное касание не отменяет выбор');m.run(.4);assert.equal(m.look(0).right.title,'Готово');m.press(0,'ok');assert(!m.one.locked);m.press(0,'right');m.run(.4);m.press(0,'ok');m.press(1,'ok')
assert.deepEqual([m.one.hero,m.two.hero],['voviko','voviko']);assert.equal(m.game.phase,'select');m.run(.4);m.press(0,'ok');m.until('trace');m.until('fight');assert.deepEqual([m.one.hero,m.two.hero],['voviko','voviko'])
for(const people of [1,2]){
  const d=start('pick',{people}),j=people-1;d.press(0,'left');d.run(1/60);assert.equal(d.look(0).right.title,'DiMos (SoAmI)');d.press(0,'ok');d.run(.4);d.press(j,'left');d.press(j,'left');assert.equal(d.two.hero,'dimos')
  d.press(j,'ok');d.run(.4);d.press(0,'ok');d.until('fight');d.run(.35);assert.deepEqual(d.disk.last.heroes,['dimos','dimos'])
  if(people===2){d.one.energy=100;d.power(0);d.run(.9);d.block(1);assert(d.two.held);assert.equal(d.two.hp,100);assert.equal(d.one.energy,0);d.run(.45);assert.equal(d.two.hp,94);d.run(1.6);assert.equal(d.two.hp,94)}
}
done('выбор бойцов, одинаковые герои, DiMos на обоих телефонах и басовая волна в блок')

/* ---------- меню, приёмы и память о прошлом матче ---------- */
const row=(m,i,id)=>{for(let k=0;k<6&&m.game.row!==id;k++)m.press(i,'down');assert.equal(m.game.row,id)}
m=start('menu');m.run(1/60);assert.equal(m.game.row,'ok');assert.deepEqual([m.look(0).kind,m.look(1).right.title],['menu','В бой']);assert.equal(m.game.last,null)
m.press(1,'left');m.press(1,'right');m.press(1,'back');assert.equal(m.game.phase,'menu');m.press(1,'down');assert.equal(m.game.row,'moves');m.press(0,'down');assert.equal(m.game.row,'ok','строки идут по кругу');m.press(0,'up');assert.equal(m.game.row,'moves')
m.press(1,'ok');assert.equal(m.game.page,'moves');m.press(0,'ok');assert.equal(m.game.page,'moves','двойное касание не закрывает приёмы');m.run(.4);m.press(0,'ok');assert.equal(m.game.page,'home')
m.run(.4);m.press(0,'ok');m.run(.4);m.press(1,'back');assert.equal(m.game.page,'home');m.run(.4);row(m,0,'ok');m.press(1,'ok');assert.equal(m.game.phase,'pick','начать может любой телефон')
m=start('menu');row(m,0,'moves');m.press(0,'ok');m.run(44);assert.equal(m.game.page,'moves');m.run(2);assert.equal(m.game.page,'home');assert.equal(m.game.phase,'menu')
// Никто не трогает телефон: каждый экран сам уступает место следующему.
m=start('menu');m.run(24.5);assert.equal(m.game.phase,'menu');m.run(1);assert.equal(m.game.phase,'pick');m.run(20);assert.equal(m.game.phase,'select');m.run(16);assert.equal(m.game.phase,'intro')
// Кто-то листает без конца: через три минуты время кончается, и бой всё равно начнётся.
for(const people of [1,2])for(const stop of ['menu','pick','arena']){
  m=start(people===1&&stop==='arena'?'pick':stop,{people});if(people===1&&stop==='arena')for(const _ of [0,1]){m.press(0,'ok');m.run(.4)}
  const here=m.game.phase;let k=0;const fuss=()=>{m.press(k%people,here==='menu'?['down','up','right'][k%3]:'right');k++;m.run(.5)}
  while(m.game.real<178)fuss();assert.equal(m.game.phase,here,'три минуты можно листать');while(m.game.real<215)fuss();assert(m.game.round===1,'листают без конца: '+m.game.phase)
}
m=start('pick',{people:1});m.game.real=179;m.run(.5);assert(m.look(0).back);m.press(0,'ok');m.run(1);assert(!m.look(0).back);m.press(0,'back');assert(m.one.locked,'три минуты вышли: назад нельзя')
// За меню идёт показательный бой. Он никого не ранит и кончается вместе с меню.
m=start('menu');const shown=new Set();for(let k=0;k<1400;k++){m.tick(1/60,m.game.time);for(const e of m.game.events.splice(0))shown.add(e.type)}
assert(shown.has('hit')&&[...shown].every(type=>type==='hit'||type==='block'),[...shown].join());assert(m.game.fighters.every(f=>f.hp===100&&f.energy===0&&!f.pending.length))
m.press(0,'ok');assert(m.game.fighters.every(f=>!f.move&&!f.react));m.run(3);assert(m.game.fighters.every(f=>!f.move));m=start('menu',{calm:true});m.run(20);assert(m.game.fighters.every(f=>!f.move)) // просили меньше движения
// Дорога назад: палец подержали. Арена → бойцы → меню.
m=start();m.press(1,'right');assert.equal(m.game.stage,1,'арену листает любой');m.press(0,'left');m.press(0,'up');assert.equal(m.game.level,0);m.press(1,'back');assert.equal(m.game.phase,'pick');assert(!m.one.locked&&!m.two.locked);assert.deepEqual([m.one.hero,m.two.hero],['voviko','dimos'])
m.press(1,'left');assert.equal(m.two.hero,'voviko');m.run(.4);m.agree();m.fight()
m=start('menu',{people:1});m.press(0,'ok');m.run(.4);m.press(0,'back');assert.equal(m.game.phase,'menu');m.run(.4);for(let k=0;k<3;k++){m.press(0,'ok');m.run(.4)}assert.equal(m.game.phase,'select')
m.press(0,'back');assert.equal(m.game.phase,'pick');assert(m.one.locked&&!m.two.locked);m.run(1/60);assert.match(m.look(0).right.title,/^Соперник/);m.run(.4);m.press(0,'back');assert(!m.one.locked);m.run(.4);m.press(0,'back');assert.equal(m.game.phase,'menu')
// Уровень меняют в меню и на арене, он запоминается, мусор из памяти не ломает игру.
m=start('menu',{people:1});row(m,0,'level');for(const [id,n] of [['right',1],['right',2],['right',0],['left',2],['ok',0]]){m.press(0,id);assert.equal(m.game.level,n);assert.equal(m.disk.level??0,n);m.run(.4)}
row(m,0,'ok');for(let k=0;k<3;k++){m.press(0,'ok');m.run(.4)}assert.equal(m.game.phase,'select');for(const [id,n] of [['up',1],['up',2],['up',2],['down',1]]){m.press(0,id);assert.equal(m.game.level,n)}assert.equal(m.disk.level,1)
assert.equal(start('menu',{people:1,disk:{level:2}}).game.level,2);for(const level of ['constructor',7,-1,null,1.5])assert.equal(start('menu',{people:1,disk:{level}}).game.level,0)
// Реванш: те же бойцы и арена одним касанием. Обычный путь начинается с прошлого выбора.
m=start();m.press(0,'right');m.fight();assert.deepEqual(m.disk.last,{heroes:['voviko','dimos'],stage:1})
for(const people of [1,2])for(const old of [{},{opening:'tilt'}]){
  const n=start('menu',{people,disk:{last:{...m.disk.last,...old}}});assert.deepEqual([n.one.hero,n.two.hero,n.game.stage],['voviko','dimos',1]);row(n,people-1,'again');n.press(people-1,'ok');assert.equal(n.game.phase,'intro');n.until('fight');assert.deepEqual([n.one.hero,n.two.hero,n.game.stage],['voviko','dimos',1])
}
for(const last of [null,5,{heroes:['granny','hardhat'],stage:1},'voviko',[],{},{heroes:['voviko']},{heroes:['voviko','nobody'],stage:0},{heroes:['voviko','pasha'],stage:'constructor'},{heroes:['voviko','pasha'],stage:9}]){
  const n=start('menu',{disk:{last}});assert.equal(n.game.last,null);assert.deepEqual([n.one.hero,n.two.hero],['pasha','voviko']);n.press(0,'down');assert.equal(n.game.row,'moves','реванша нет')
}
done('меню свайпами: строки, приёмы, уровень, реванш, дорога назад, время ожидания')

/* ---------- один телефон против компьютера ---------- */
const alone=(level,disk={})=>{
  const m=start('pick',{people:1,disk:{level,...disk}})
  m.enter=(own='pasha',foe='voviko')=>{m.one.hero=own;m.press(0,'ok');m.run(.5);m.two.hero=foe;m.press(0,'ok');m.run(.5);assert.equal(m.game.phase,'select');m.press(0,'ok');m.until('fight')}
  return m
}
const quiet=m=>{const ai=m.two.ai;if(ai){ai.next=Infinity;ai.cover=Infinity;ai.turn=Infinity;ai.goal=2.9}}
m=start('pick',{people:1});assert(m.game.solo);assert.equal(m.game.level,0);assert(m.two.player.bot);assert.notEqual(m.two.player.color,m.one.player.color)
m.press(0,'right');assert.deepEqual([m.one.hero,m.two.hero],['voviko','voviko']);m.press(0,'ok');assert(m.one.locked);assert.notEqual(m.two.hero,'voviko')
m.press(0,'ok');assert.equal(m.game.phase,'pick','двойное касание не выбирает соперника');m.press(0,'right');assert.equal(m.one.hero,'voviko');const foe=m.two.hero;m.run(.4)
m.press(0,'back');assert(!m.one.locked);m.press(0,'left');assert.deepEqual([m.one.hero,m.two.hero],['pasha',foe]);m.run(.5);m.press(0,'ok');m.run(.5);m.press(0,'ok');assert.equal(m.game.phase,'select')
m.press(0,'ok');assert.equal(m.game.phase,'select','двойное касание не начинает бой');m.run(.5);m.press(0,'right');assert.equal(m.game.stage,1);m.press(0,'left');m.press(0,'left');assert.equal(m.game.stage,stages.length-1);m.press(0,'ok');assert.equal(m.game.phase,'intro')
assert.equal(m.disk.last.stage,stages.length-1)
for(const people of [1,2]){
  const rematch=start('menu',{people,disk:{last:m.disk.last}})
  row(rematch,0,'again');rematch.press(0,'ok');rematch.until('fight')
  assert.equal(rematch.game.stage,stages.length-1)
}
// Никто ничего не делает: одинаковые бойцы не выпадают, матч кончается сам, компьютер побеждает.
for(const level of [0,1,2]){
  const m=alone(level);m.press(0,'right');m.until('fight');assert.notEqual(m.one.hero,m.two.hero);let t=0;while(!m.ended()&&t<600){m.run(1);t++}
  assert(t<420,'слишком долгий матч');assert.equal(m.outcome().win,false);assert.equal(m.outcome().title,'Победил компьютер');assert.equal(m.two.wins,3)
}
done('соло: выбор бойца и соперника, матч без ввода')
// Перед каждым обычным ударом виден замах не короче обещанного. На паузе компьютер стоит.
for(const level of [0,1,2]){
  const m=alone(level);m.enter();let seen=0
  for(let k=0;k<2500&&m.game.phase==='fight'&&m.game.mode==='swipe';k++){
    const before=m.two.move;m.run(1/60);const now=m.two.move;if(now!==before&&/^(up|down|left|right)3?$/.test(now?.name)){seen++;assert.equal(before?.name,'windup');assert(now.at-before.at>=levels[level].wind-.001)}
  }
  assert(seen>=3,'компьютер почти не бьёт: '+seen);const state=()=>JSON.stringify([m.two.ai,m.two.x,m.two.move]),frozen=state();for(let k=0;k<50;k++)m.tick(0,m.game.time);assert.equal(state(),frozen)
}
// По знаку «!» успевают закрыться и отскочить. Третий удар серии сбивает замах.
const wound=m=>{while(m.two.move?.name!=='windup')m.run(1/60)}
for(const level of [0,1,2]){
  let saved=0,far=0;for(let n=0;n<30;n++)for(const how of ['block','dash']){
    m=alone(level);m.enter();wound(m);m.run(.18);const hp=m.one.hp;how==='block'?m.block(0):m.dash(0,-1);m.run(.6);if(m.one.hp===hp)how==='block'?saved++:far++}
  assert(saved>=29,`уровень ${level}: блок по знаку спас ${saved} из 30`);assert(far>=29,`уровень ${level}: рывок по знаку спас ${far} из 30`)
}
m=alone(0);m.enter();const still=s=>m.run(s,()=>quiet(m));m.chase(0);still(.2);m.swipe(0,'right');still(.85);m.swipe(0,'up');still(.85);m.swipe(0,'left');still(.1);m.two.ai.dir='up';m.two.ai.go=m.game.time+.3;m.two.move={name:'windup',at:m.game.time}
m.run(.5);assert.equal(m.two.hp,91);assert.notEqual(m.two.move?.name,'windup');assert.equal(m.one.hp,100)
done('соло: замах виден, блок и рывок по знаку, срыв замаха, пауза')
// Супер, стрелки и фаталити компьютера.
m=alone(2);m.enter();m.two.energy=100;m.run(3.5);assert(m.two.supers===1&&m.one.hp<=82);m=alone(1);m.enter();m.during('keys');m.one.hp=100;while(m.game.mode==='keys')m.run(1/60);assert(m.one.hp<=92,'стрелки компьютера: '+m.one.hp)
// После нокаута компьютер не рисует и не отыгрывается. Нокаутировал он сам — рисует он, а телефон смотрит.
const down=m=>{quiet(m);m.two.hp=1;m.two.held=m.two.cover=false;m.two.palm=m.two.guard=0;m.chase(0);while(m.game.phase==='fight'){quiet(m);m.swipe(0,'up');m.run(.1)}m.until('trace')}
for(const level of [0,1,2]){m=alone(level);m.enter();down(m);m.until('result');assert.equal(m.game.winner,m.one);assert.equal(m.game.reason,'Нокаут');assert(!m.two.ink.length&&!m.two.drawn)}
let shows=0;for(const level of [0,1,2])for(let k=0;k<20;k++){
  m=alone(level);m.enter();m.one.hp=1;m.block(0);m.free(0);while(m.game.phase!=='knock')m.run(1/60);assert.equal(m.game.victor,m.two);m.until('trace');m.run(1.2);assert.equal(m.look(0).right.text,'Компьютер рисует фаталити');if(k%2)m.run(2.2)
  m.draw(0,'square');for(const d of stages[0].seq){m.swipe(0,d);m.run(.1)}assert(!m.one.drawn);m.until('result');assert.equal(m.game.winner,m.two);if(m.game.fatal)shows++;else assert.equal(m.game.reason,'Нокаут')
}
assert(shows>=40,'компьютер почти не добивает: '+shows+' из 60')
// Время вышло: наперегонки рисует и компьютер.
m=alone(2);m.enter();m.game.beat=4;m.game.left=.01;m.until('trace');assert.equal(m.game.victor,null);assert(m.game.left>14);m.until('result');assert.equal(m.game.winner,m.two);assert(m.game.fatal)
m=alone(1);m.enter();down(m);m.run(1.2);m.draw(0,'square');for(const d of stages[0].seq){m.run(.12);m.swipe(0,d)}assert.equal(m.game.winner,m.one)
// Телефон ушёл в любой момент: один итог, без ошибок.
for(const phase of ['menu','pick','select','intro','fight','knock','trace','result']){
  const m=phase==='menu'?start('menu',{people:1}):alone(2);if(phase!=='pick'&&phase!=='menu')m.until(phase==='knock'?'fight':phase);if(phase==='knock'){m.one.hp=1;m.until('knock')}
  m.players.length=0;m.events.leave({player:m.one.player});m.events.leave({player:m.one.player});m.run(5);assert.equal(m.outcome().title,'Матч прерван')
}
// Супер человека компьютер тоже иногда встречает щитом.
const kept=[0,1,2].map(level=>{let n=0;for(let k=0;k<60;k++){m=alone(level);m.enter();m.run(.3+k%20*.1);m.one.hp=m.two.hp=m.one.energy=100;m.two.energy=0;m.game.left=9;m.power(0);let cut=false;m.run(3,()=>{const h=m.two.hp;cut||=m.one.supers===1&&h===94});n+=cut}return n});assert(kept[1]>3&&kept[2]>3,'щит компьютера против супера: '+kept)
done('соло: супер и щит от него, стрелки, фаталити, выход в любой момент')

/* ---------- диктор ---------- */
const later=()=>new Promise(setImmediate) // фразы подряд ждут друг друга
heard.length=0;m=start();m.fight();assert.deepEqual(heard,['Махач!','Вовико','Димос','Раунд один.','Бой!'])
m.during('keys');assert.equal(heard.at(-1),'Комбинации!');m.during('swipe');assert.equal(heard.at(-1),'Удары!')
m.one.energy=100;m.power(0);m.run(.1);assert.equal(heard.at(-1),'Удар в полёте!');m.during('keys');m.during('swipe');m.two.hp=1;m.one.hp=60;m.chase(0);while(m.game.phase==='fight'){m.swipe(0,'up');m.run(.1)}
assert.equal(heard.at(-1),'Нокаут!');m.until('trace');assert.equal(heard.at(-1),'Добивай!');m.run(1.2);m.draw(0,'square');m.free(0);for(const d of stages[0].seq){m.run(.12);m.swipe(0,d)}
await later();assert.deepEqual(heard.slice(-2),['Фаталити!','Побеждает Вовико!']);m.until('fight');assert.deepEqual(heard.slice(-2),['Раунд два.','Бой!'])
// Никто не упал: рисуют наперегонки. Не вышло ни у кого, и это ничья.
m.game.beat=4;m.game.left=.01;m.until('trace');assert.equal(heard.at(-1),'Кто быстрее?');m.until('result');await later();assert.equal(heard.at(-1),'Ничья!')
m.until('fight');m.during('swipe');m.two.hp=1;m.one.hp=100;m.chase(0);while(m.game.phase==='fight'){m.swipe(0,'up');m.run(.1)}assert.equal(heard.at(-1),'Идеально!')
// Третий раунд взял один, а бой другой: имени нет, счёт покажет PALY.
for(const [one,two,by,word] of [[2,1,0,'Побеждает Вовико!'],[1,2,1,'Побеждает Димос!'],[2,1,1,'Бой окончен!'],[1,1,1,'Бой окончен!'],[1,0,undefined,'Бой окончен!'],[1,1,undefined,'Ничья!']]){
  m.one.wins=one;m.two.wins=two;m.game.round=3;announce(m.game,'result',{by});assert.equal(heard.at(-1),word)
}
done('диктор: каждое событие названо, новое обрывает прошлое')

/* ---------- случайные матчи ---------- */
// Любые касания, любая частота кадров, все герои, арены и уровни.
let played=0
for(let n=0;n<120;n++){
  const people=n%3?1:2,m=start('menu',{people,calm:n%5===0,disk:{level:n%3,last:n%4?undefined:{heroes:['voviko','pasha'],stage:Math.floor(n/4)%stages.length,opening:'keys'}}}),rnd=k=>Math.floor(Math.random()*k);let t=0,life=0
  while(!m.ended()&&t<600){
    const dt=[1/120,1/60,1/30,.05][rnd(4)];m.tick(dt,m.game.time);t+=dt;life+=dt;if(life>.3){life=0;m.players.forEach((p,i)=>m.say(i,p.hand))}
    if(Math.random()<dt*7){
      const i=rnd(people),what=rnd(12),f=m.game.fighters[i]
      if(what<3)m.swipe(i,directions[rnd(4)]);else if(what<4)m.tap(i);else if(what<6)m.hand(i,{v:Math.random()*2-1});else if(what<8)m.hand(i,{r:rnd(3)});else if(what<9)m.dash(i,rnd(2)*2-1);else if(what<10)m.power(i);else if(what<11)m.press(i,'back');else m.say(i,{s:f.seq?.[f.cursor]??'up',back:rnd(2)})
      if(m.game.phase==='trace'&&!f.drawn&&Math.random()<.4)m.say(i,{g:[[rnd(1000),rnd(1000)]],start:!rnd(3),end:rnd(2),is:[null,'','small',...figures][rnd(6)]})
    }
    for(const f of m.game.fighters){
      assert(Number.isFinite(f.hp)&&f.hp>=0&&f.hp<=100);assert(Number.isInteger(f.energy)&&f.energy>=0&&f.energy<=100);assert(Math.abs(f.x)<=ring.edge+.01);assert(f.stamina>=0&&f.stamina<=1);assert(f.cursor>=0&&f.cursor<=3);assert(f.queue.length<=2)
      if(f.move)assert(moves[f.move.name],f.move.name);if(f.react)assert(f.react.name)
    }
    assert(m.gap()>=ring.near-.02,'прошли друг сквозь друга: '+m.gap());m.game.events.length=0
  }
  assert(t<600,'матч не кончился');m.outcome();assert(m.one.wins+m.two.wins<=3);played++
}
// Всё, что диктор сказал за эти матчи, приготовлено заранее. Имён игроков и цифр в его словах нет.
await later();for(const text of heard)assert(ready.has(text),'не приготовлено: '+text);for(const text of ready)assert(/^[А-ЯЁ][а-яё А-ЯЁ-]*[.!?]?$/.test(text)&&text.length<=30,text)
assert(ready.size<=40&&[...ready].join('').length<500,'фраз '+ready.size)
done(played+' случайных матчей: вдвоём и против компьютера')
