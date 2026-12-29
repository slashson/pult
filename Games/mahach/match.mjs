// node Games/mahach/match.mjs: матчи без экрана. Настоящие правила из main.js, вместо телефонов сообщения, которые шлёт pad.js.
import * as rules from './public/rules.js'
import {moment,moves,reacts,TAP} from './public/moves.js'
import {pairUp,think,levels} from './public/bot.js'
import {lobby} from './public/lobby.js'
import {lab,strikes as labStrikes,endings,LEAVE} from './public/lab.js'
import {FIGURES,shape} from './public/gestures.js'
import {announce,warm} from './public/announcer.js'
import {scenes,sceneOf} from './public/cues.js'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const {stages,borders,tips,heroes,ring,ahead,directions,finals,finishers,bout}=rules
// Случайность повторяемая: node match.mjs 17 сыграет те же матчи ещё раз.
let seed=Number(process.argv[2])||1
Math.random=()=>{seed=seed+0x6d2b79f5|0;let x=Math.imul(seed^seed>>>15,1|seed);x=x+Math.imul(x^x>>>7,61|x)^x;return((x^x>>>14)>>>0)/4294967296}
const code=fs.readFileSync(new URL('./public/main.js',import.meta.url),'utf8').replace(/^import .*$/gm,'')
const noop=()=>{}
// Диктор: heard — что он сказал, ready — что игра попросила приготовить.
const heard=[],ready=new Set();globalThis.Pult={audio:{say:async text=>(heard.push(text),true),prepare:list=>list.forEach(text=>ready.add(text))}}
const figures=Object.keys(FIGURES)
const KINDS=['fight','draw','menu','wait'],MARKS=['move','swipe','side','all','tall','tap','up','wait','picks',...figures]
// Телефон показывает только то, что умеет, и слова на нём короткие.
function page(p){
  // Матч решён, и от этого телефона больше ничего не нужно: сообщение без кнопок. Такой телефон «Пульт» не ждёт.
  if(p.type==='notice'){assert.deepEqual(Object.keys(p).sort(),['icon','key','text','title','type']);assert(p.title&&[...p.title].length<=40&&[...p.text].length<=90);return}
  assert.equal(p.type,'page');assert.equal(p.key,'pult');const {data:d}=p
  assert(KINDS.includes(d.kind),d.kind);assert(MARKS.includes(d.right.mark),d.right.mark);JSON.stringify(d)
  for(const side of [d.left,d.right].filter(Boolean)){assert([...side.title??''].length<=26,side.title);assert([...side.text??''].length<=60,side.text)}
  assert.equal(!!d.left,d.kind==='fight');assert(!('seq' in d||'combo' in d),'на телефоне ничего не читают: смотреть надо на бойцов')
  assert.equal(!!d.picks,d.right.mark==='picks');if(d.picks){assert(d.picks.length>0&&d.picks.length<=3);for(const q of d.picks){assert(figures.includes(q.mark));assert([...q.name].length<=26,q.name)}}
}
// stop — на каком экране остановиться: menu, pick или arena. disk — память игры между матчами, people — сколько телефонов.
// extras — вещи с арены и «Сцепились!». По умолчанию выключены: остальные проверки меряют обычные удары.
function start(stop='arena',{people=2,disk={},calm=false,extras=false,sounds={}}={}){
  const events={},players=[0,1].slice(0,people).map(id=>({id,number:id+1,name:'Игрок',color:['#ff9a3d','#4fd8e8'][id],hand:{v:0,r:0},vibrate:noop,pad(p){page(p);this.p=p}}))
  let tick,count=0,scores,final,beat=0
  const pult={players,settings:{calm},ready:noop,on:(ev,cb)=>events[ev]=cb,loop:cb=>tick=cb,finish:r=>{count++;final=r;scores=r.scores?.map(s=>s.score)},
    storage:{get:(k,d)=>disk[k]??d,set:(k,v)=>{disk[k]=v}}}
  const kit={Pult:pult,sceneOf,finale:noop,cutFinale:noop,render:noop,prepare:noop,tone:noop,bell:noop,impact:noop,bump:noop,ending:noop,whoosh:noop,clang:noop,roar:noop,beat:noop,rainfall:noop,rustle:noop,oink:noop,shatter:noop,foley:noop,riser:noop,neverFake:noop,loadTrack:noop,loadTapes:noop,TAP,...sounds,...rules,...extras?{}:{drops:{...rules.drops,from:1e9},clash:{...rules.clash,after:1e9}},moves,reacts,pairUp,think,levels,lobby,lab,announce,warm}
  const [game,turns]=Function(...Object.keys(kit),code+';return [game,turns]')(...Object.values(kit))
  // Просьбы о супере игра копит до начала кадра. Здесь разбираем их сразу, а send оставляет ждать кадра, как в жизни.
  const [one,two]=game.fighters,send=(i,data)=>events.message({player:players[i],data}),say=(i,data)=>{send(i,data);turns()}
  // Пальцы: v — ползунок, r — правый палец (0 поднят, 1 лежит, 2 держит блок). Пока лежат, телефон повторяет это раз в 0,3 секунды.
  const hand=(i,h)=>say(i,Object.assign(players[i].hand,h))
  const run=(t,each)=>{for(let k=0;k<Math.round(60*t);k++){if(++beat%18===0)players.forEach((p,i)=>{if(p.hand.v||p.hand.r)say(i,p.hand)});tick(1/60,game.time);each?.()}}
  // То же по часам боя: на крупном плане они почти стоят.
  const play=t=>{for(const to=game.time+t-1e-6;game.time<to;)run(1/60)}
  // Палец лёг, через 0,14 секунды телефон понимает, что это блок.
  const block=i=>{hand(i,{r:1});run(.14);hand(i,{r:2})},free=i=>hand(i,{v:0,r:0}),chase=(i,v=1)=>hand(i,{v:v*(i?-1:1)})
  const swipe=(i,s)=>say(i,{s}),tap=i=>say(i,{t:1}),power=i=>say(i,{u:1}),dash=(i,d)=>say(i,{d})
  const press=(i,what)=>say(i,what==='ok'?{t:1}:what==='back'?{out:1}:{s:what})
  const outcome=()=>{assert.equal(count,1);return final},score=()=>{assert.equal(count,1);return scores}
  const until=phase=>{for(let j=0;j<9000&&game.phase!==phase;j++)run(1/60);assert.equal(game.phase,phase)}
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
  const fight=()=>{press(0,'ok');assert.equal(game.phase,'intro');until('fight');run(.4)}
  // Боец i берёт раунд нокаутом. last — и вместе с ним весь матч.
  const take=(i,last)=>{until('fight');const w=game.fighters[i],l=game.fighters[1-i];if(last){w.wins=bout.wins-1;l.wins=0}const own=players[i];if(players[1-i])free(1-i);if(own)chase(i);while(game.phase==='fight'||game.phase==='clash'){l.hp=1;l.guard=l.palm=0;l.held=l.cover=false;w.hp=Math.max(w.hp,50);if(own)swipe(i,'up');run(.1)}if(own)free(i);assert.equal(game.phase,'knock');assert.equal(game.victor,w)}
  // Оба соглашаются на бойцов, которые сейчас на экране.
  const agree=()=>{press(0,'ok');press(1,'ok');assert.equal(game.phase,'select');run(.4)}
  return {send,agree,take,outcome,ended:()=>count,disk,game,one,two,players,run,play,press,swipe,tap,power,dash,say,hand,block,free,chase,score,events,until,tick,fight,draw,gap:()=>two.x-one.x,look:i=>{const {type,data,title,text}=players[i].p;return type==='page'?data:{kind:'wait',right:{title,text}}}}
}
const done=what=>console.log('OK: '+what)

/* ---------- тест-меню ---------- */
for(const people of [1,2]){
  const disk={},m=start('menu',{people,disk}),{game,one,two}=m,was=game.fighters.map(f=>f.hero),stage=game.stage
  const row=id=>{for(let k=0;k<9&&game.lab.row!==id;k++)m.press(0,'down');assert.equal(game.lab.row,id)}
  // back — палец держат. Сразу после выхода из боя он ещё лежит и дальше назад не листает.
  const enter=()=>{for(let k=0;k<9&&game.row!=='test';k++)m.press(0,'down');assert.equal(game.row,'test');m.run(.4);m.press(0,'ok');assert.equal(game.page,'test');m.run(.5)}
  enter();m.press(0,'back');assert.equal(game.page,'test','палец ещё лежит');m.run(400);assert.equal(game.page,'test','экран ждёт сколько угодно')
  // Каждая строка листается по кругу и возвращается туда же.
  for(const [id,size] of [['move',13],['fatal',endings().length],['one',7],['two',7],['stage',stages.length]]){row(id);const value=()=>game.lab.rows().find(r=>r.id===id).value,first=value(),seen=new Set();for(let k=0;k<size;k++){seen.add(value());m.press(0,'right');m.run(1/60)}assert.equal(value(),first);assert.equal(seen.size,size,id)}
  // Манекен: первый удар мини, второй средний, третий главный, и так сколько угодно раз. Он не умирает, не бьёт и не ловит повторы.
  row('free');m.press(0,'ok');assert.equal(game.phase,'fight');m.run(.5)
  for(let n=0;n<3;n++)for(let level=1;level<=3;level++){
    for(let k=1;k<=level;k++){m.chase(0);m.swipe(0,'up');m.run(.9);assert.equal(rules.sections(one),k,'удар '+k)}
    m.free(0);m.say(0,{u:-1});m.run(.1);assert.equal(one.move.name,one.hero+['','Mini','Mid',''][level]);m.run(9);assert.equal(one.energy,0);assert.equal(two.hp,100)
  }
  for(let k=0;k<60;k++){m.chase(0);k%2?m.tap(0):m.swipe(0,directions[k%4]);m.run(.35);assert(two.hp>55&&!two.injury);assert(!two.move&&!two.pending.length&&one.snared<0)}
  m.chase(0,-1);m.run(2);m.free(0);m.run(200);assert.equal(game.phase,'fight');assert(Math.abs(two.x-ring.home)<.3,'манекен вернулся на место')
  if(people===2){m.swipe(1,'left');m.say(1,{v:1,r:0});m.run(.3);assert(!two.move);assert.equal(m.look(1).kind,'wait')}
  m.block(0);m.run(LEAVE+.2);m.free(0);assert.equal(game.page,'test');m.run(1.5)
  // Все приёмы всех бойцов: каждый попадает и повторяется сам.
  for(const h of heroes){
    row('one');for(let k=0;k<9&&one.hero!==h.id;k++)m.press(0,'right');assert.equal(one.hero,h.id);row('move');m.run(.4);m.press(0,'ok')
    for(const n of labStrikes(h,game.stage)){assert.equal(game.test.name,n.name);let hit=false,at=new Set();m.run(n.power?9:5,()=>{hit||=two.hp<100;if(one.move)at.add(one.move)});assert(hit,h.id+' '+n.name);assert(at.size>1,'не повторился '+n.name);if(n.power)assert([...at][0].name===h.id+['','Mini','Mid',''][n.power]);if(n.third)assert([...at][0].name.endsWith('3'));m.press(0,'right');m.run(.4)}
    m.press(0,'back');assert.equal(game.page,'test');m.run(1.3)
  }
  // Все добивания подряд, каждое идёт целиком и начинается заново.
  row('fatal');m.press(0,'ok')
  for(const e of endings()){assert.equal(game.pick.name,e.name);m.until('result');assert.deepEqual([game.fatal,game.reason,game.winner],[e.kind,e.name,one]);assert.equal(sceneOf(e.kind,one,two,game.stage),scenes[e.kind==='arena'?'arena'+e.id:e.id+(e.kind==='hero'?'Fatal':'Doom')]);assert.equal(m.look(0).kind,'menu');m.until('trace');assert.equal(game.pick.name,e.name);m.run(.4);m.press(0,'right');m.run(.4)}
  m.press(0,'back');m.run(1.3)
  // Два компьютера играют матч до конца, потом следующий.
  row('watch');m.press(0,'ok');let moved=0;for(let k=0;k<30000&&!(game.phase==='result'&&game.over);k++){m.run(1/60);if(one.move)moved++}assert(moved>100&&game.over);for(let k=0;k<3000&&game.phase!=='intro';k++)m.run(1/60);assert.equal(game.round,1);assert.deepEqual([one.wins,two.wins,m.ended()],[0,0,0]);m.run(20);m.press(0,'back');m.run(1.3)
  // Вышли: бойцы и арена прежние, обычный матч идёт по обычным правилам и до конца.
  m.press(0,'back');assert.equal(game.page,'home');assert.deepEqual(game.fighters.map(f=>f.hero),was);assert.equal(game.stage,stage);assert(!game.test);assert(game.left>=20)
  game.row='ok';m.run(.4);m.press(0,'ok');assert.equal(game.phase,'pick');m.until('intro');assert.equal(game.round,1);m.until('fight');m.run(.5);if(people===2){m.swipe(0,'up');m.run(.6);assert(one.energy<33)}for(let k=0;k<4e4&&game.phase!=='end';k++)m.run(1/60);assert.equal(m.ended(),1)
  // Снова открыли: выбор теста сохранился. Испорченная память не мешает. Вышли посреди показа: матч прерван.
  const again=start('menu',{people,disk});for(let k=0;k<9&&again.game.row!=='test';k++)again.press(0,'down');again.run(.4);again.press(0,'ok');assert.equal(again.one.hero,heroes.at(-1).id);again.run(.5);again.press(0,'ok');again.run(1);again.events.leave();assert.equal(again.ended(),1)
  for(const test of [5,'x',{heroes:['никто'],stage:99,move:-1,fatal:1.5}]){const q=start('menu',{people,disk:{test}});for(let k=0;k<9&&q.game.row!=='test';k++)q.press(0,'down');q.run(.4);q.press(0,'ok');q.run(.5);q.press(0,'ok');q.run(1);assert.equal(q.game.phase,'fight')}
}
done('тест-меню: манекен, секции силы за каждый удар, все приёмы и все добивания, бой компьютеров, выход в обычную игру')

/* ---------- раунды и фаталити ---------- */
// Раунд ещё не решил матч: короткий нокаут, упавший лежит, где упал, и сразу следующий раунд. Матч решён: победитель выбирает добивание рисунком.
for(let n=0;n<stages.length;n++)for(const side of [0,1]){
  const m=start();for(let k=0;k<n;k++)m.press(0,'right');assert.equal(m.game.stage,n);m.fight()
  const w=m.game.fighters[side],l=m.game.fighters[1-side],i=side,j=1-side
  // Счёт 1:1, потом решающий. Каждый второй матч кончается всухую, 2:0.
  for(const [who,over] of n%2?[[i,false],[i,true]]:[[i,false],[j,false],[i,true]]){
    m.take(who);const fell=m.game.fighters[1-who];if(over)break
    m.until('result');assert(!m.game.over&&!m.game.fatal&&!m.game.victor);assert.equal(m.game.reason,'Нокаут');const {at}=fell.react,{x}=fell;assert(at<m.game.time-.3,'падает второй раз')
    const t=m.game.real;let traced=false;m.run(1,()=>{traced||=m.game.phase==='trace'});assert(Math.abs(fell.x-x)<.01,'лежачий поехал');m.until('intro');assert(!traced&&m.game.real-t<3,'между раундами долго');assert.equal(m.look(0).kind,'fight')
  }
  m.until('trace');assert(m.game.over);assert.equal(m.game.victor,w);assert.equal(w.wins,bout.wins)
  const {picks}=m.game,arena=picks.find(p=>p.kind==='arena');assert.equal(arena.name,stages[n].fatal);assert.deepEqual(m.look(i).picks,picks)
  const left=m.game.left;m.tick(0,m.game.time);assert.equal(m.game.left,left,'на паузе время стоит');assert.equal(m.look(i).kind,'wait');m.draw(i,arena.mark);assert(!m.game.pick,'пока фигуры показывают, рисовать рано')
  m.run(1);assert.equal(m.look(i).kind,'draw');assert.equal(m.draw(i,arena.mark),arena.mark);assert.equal(m.game.pick,arena);m.run(1/60);assert.deepEqual([m.look(i).kind,m.look(i).right.title],['wait',arena.name])
  m.run(.8);assert.equal(m.game.phase,'result');assert.deepEqual([m.game.fatal,m.game.reason,m.game.winner],['arena',stages[n].fatal,w]);assert.equal(m.look(i).right.title,'Победа!');assert.equal(m.look(j).right.title,'Победил соперник');m.until('end')
  const want=[];want[i]=2;want[j]=n%2?0:1;assert.deepEqual(m.score(),want)
}
done('раунды без фаталити, матч до '+bout.wins+' побед, добивания '+stages.length+' арен рисунком')
// Три фигуры на выбор: какую нарисовал, такое добивание и вышло. Пока у бойцов сцен нет, подставляем названия, а потом убираем.
assert.equal(new Set(finals.map(f=>f.mark)).size,finals.length);for(const f of finals)assert(figures.includes(f.mark))
let m
const [hero,victim]=['voviko','dimos'].map(id=>heroes.find(h=>h.id===id)),spare=[hero.fatal,victim.doom];Object.assign(hero,{fatal:'Проба героя'});Object.assign(victim,{doom:'Проба жертвы'})
for(const {kind,mark} of finals){
  m=start();m.fight();m.take(0,true);m.until('trace');assert.deepEqual(m.game.picks.map(p=>p.kind),finals.map(f=>f.kind));m.run(1.2);assert.equal(m.draw(0,mark),mark);assert.equal(m.game.pick.kind,kind);m.until('result');assert.equal(m.game.fatal,kind);assert.equal(m.game.reason,{hero:'Проба героя',foe:'Проба жертвы',arena:stages[0].fatal}[kind])
}
// Победил другой: ни его сцены, ни сцены для этого побеждённого нет, остаётся арена.
m=start();m.fight();m.take(1,true);m.until('trace');assert.deepEqual(m.game.picks.map(p=>p.kind),finals.filter(f=>f.name(victim,hero,stages[0])).map(f=>f.kind))
{const seen=new Set();for(let k=0;k<40;k++){const m=start('pick',{people:1,disk:{level:2}});m.press(0,'ok');m.run(.5);m.press(0,'ok');m.run(.5);m.one.hero='dimos';m.two.hero='voviko';m.press(0,'ok');m.until('fight');m.take(1,true);m.until('result');if(m.game.fatal)seen.add(m.game.fatal)}assert.equal(seen.size,finals.length,'компьютер выбирает одно и то же: '+[...seen])}
for(const [h,key,was] of [[hero,'fatal',spare[0]],[victim,'doom',spare[1]]])if(was===undefined)delete h[key];else h[key]=was
// Сцены бойцов: у каждого названия есть сцена и наоборот, звуки существуют, всё успевает до имени победителя, а оно до конца.
{
  const sounds=fs.readFileSync(new URL('./public/sound.js',import.meta.url),'utf8'),made=fs.readFileSync(new URL('./public/finales.js',import.meta.url),'utf8')
  const own=Object.keys(scenes).filter(k=>/^arena\d$/.test(k)),named=heroes.flatMap(h=>[h.fatal&&h.id+'Fatal',h.doom&&h.id+'Doom']).filter(Boolean);assert.deepEqual([...named,...own].sort(),Object.keys(scenes).sort());assert(own.every(k=>stages[k.slice(5)]))
  for(const [key,{reveal,steps}] of Object.entries(scenes)){
    assert(made.includes(key+':'),key);assert(steps.every(([at],k)=>at<reveal&&(!k||at>=steps[k-1][0])),key)
    for(const [,what,text] of steps)text?assert(['loser','winner','announcer'].includes(what)&&text.split('\n').every(line=>[...line].length<=22),text):assert(sounds.includes('  '+what+'(){'),what)
    const id=key.replace(/Fatal|Doom/,''),kind=key.endsWith('Fatal')?'hero':key.endsWith('Doom')?'foe':'arena'
    for(const side of [0,1]){
      const heard=[],m=start('arena',{sounds:{finale:name=>heard.push(name)}}),w=m.game.fighters[side],l=m.game.fighters[1-side];if(kind==='arena')m.game.stage=+key.slice(5);else (kind==='hero'?w:l).hero=id;m.fight();m.take(side,true);m.until('trace');m.run(1.2)
      m.draw(side,m.game.picks.find(p=>p.kind===kind).mark);m.until('result');assert.deepEqual([m.game.winner,m.game.fatal,m.game.reveal],[w,kind,reveal],key);assert(!w.move);m.until('end')
      assert.equal(heard.length,steps.filter(s=>!s[2]).length,key)
    }
  }
}
console.log('OK: добивания бойцов: двенадцать сцен, парковка Lidl и ночная улица с обеих сторон, звуки и реплики по порядку')
done('выбор из трёх добиваний, компьютер тоже выбирает разное')
m=start();m.fight();m.take(0,true);m.until('trace');m.run(1.2);const other=figures.find(id=>!m.game.picks.some(p=>p.mark===id)),mine=m.game.picks.at(-1).mark
if(other){m.draw(0,other);assert(!m.game.pick);assert(m.one.note.text.startsWith('Не похоже'));m.run(1);assert.equal(m.one.note,null);assert.equal(m.one.ink.length,0)}
m.draw(0,mine,{size:90});assert.equal(m.one.note.text,'Крупнее!') // 90 тысячных высоты — это 31 px
m.draw(0,mine,{last:false});assert(m.one.ink.length>20);m.say(0,{g:[],end:1,is:null});assert.equal(m.one.ink.length,0,'экран просто задели')
for(const g of [null,5,'x',[[1]],[[NaN,2]],[['a',1]],[{}]])m.say(0,{g,start:true,end:0});assert.equal(m.one.ink.length,0)
m.draw(0,mine,{from:[1700,-60]});assert(m.game.pick,'рисовать можно где угодно');const chosen=m.game.pick;m.draw(0,other??mine,{last:true});m.until('result');assert.equal(m.game.reason,chosen.name,'передумать уже нельзя')
done('фаталити: не та фигура, мелкая фигура, задетый экран, мусор вместо точек')
// Добивает только победитель матча. Проигравший рисует и машет сколько угодно. Не успел или бросил: соперник просто падает.
for(const side of [0,1])for(const how of ['фаталити','молчит']){
  m=start();m.fight();m.take(side,true);const w=m.game.fighters[side],l=m.game.fighters[1-side],i=side,j=1-side,{mark}=finals.at(-1)
  m.draw(j,mark);m.until('trace');m.run(1.2);assert.equal(m.look(i).kind,'draw');assert.deepEqual([m.look(j).kind,m.look(j).right.text],['wait','Соперник рисует фаталити'])
  assert.equal(m.draw(j,mark),mark);assert(!m.game.pick&&!l.ink.length,'проигравший рисует');for(const d of directions){m.swipe(j,d);m.swipe(i,d)}m.power(j);m.tap(j);m.tap(i);assert.equal(m.game.phase,'trace')
  if(how==='фаталити')m.draw(i,mark)
  m.until('result');assert.equal(m.game.winner,w,how);assert.deepEqual([m.game.fatal,m.game.reason],how==='фаталити'?['arena',stages[0].fatal]:['','Нокаут']);if(how==='молчит')assert.equal(l.react.name,'fall');assert.equal(w.wins,bout.wins);assert.equal(l.wins,0);m.until('end');assert.equal(m.ended(),1)
}
done('добивает только победитель матча, не успел — соперник просто падает')
// Время вышло, оба на ногах: раунд берёт тот, у кого больше здоровья, хоть на единицу. Поровну: ничья, и рисовать нечего.
const expire=(m,a,b)=>{m.until('fight');m.one.hp=a;m.two.hp=b;m.game.left=.01;m.run(1/30)}
for(const [a,b,who] of [[50,49,0],[1,100,1],[70,70,null]]){
  m=start();m.fight();expire(m,a,b);assert.equal(m.game.phase,'result');assert.equal(m.game.winner,who===null?null:m.game.fighters[who]);assert.equal(m.game.reason,who===null?'Ничья':'По здоровью');assert.deepEqual([m.one.wins,m.two.wins],[Number(who===0),Number(who===1)])
}
// Раунды: + взял первый, − второй, 0 ничья. Кто добивает и какой счёт.
for(const [list,champion,wins] of [['++',0,[2,0]],['--',1,[0,2]],['+-+',0,[2,1]],['+-0',null,[1,1]],['+00',0,[1,0]],['0-0',1,[0,1]],['00-',1,[0,1]],['0+-',null,[1,1]],['000',null,[0,0]]]){
  m=start();m.fight();[...list].forEach((r,k)=>{expire(m,...{'+':[60,40],'-':[40,60],0:[50,50]}[r]);if(k<list.length-1){assert.equal(m.game.phase,'result',list);m.until('intro')}})
  assert(m.game.over,list);assert.equal(m.game.phase,champion===null?'result':'trace',list);if(champion!==null){assert.equal(m.game.victor.id,champion);m.until('result');assert.equal(m.game.winner.id,champion);assert.equal(m.game.reason,list.at(-1)==='0'?'По раундам':'По здоровью')}
  m.until('end');assert.deepEqual(m.score(),wins,list)
}
done('время вышло: раунд по здоровью, ничьи, счёт матча')

/* ---------- без ввода, уход ---------- */
m=start();m.run(300);assert.deepEqual(m.score(),[0,0]);assert.equal(m.outcome().title,undefined) // это ничья, а не уход
m=start('menu');m.run(345);assert.deepEqual(m.score(),[0,0])
m=start();m.fight();m.events.leave();m.events.leave();m.run(200);m.score();assert.equal(m.outcome().title,'Соперник вышел');assert([...m.outcome().text].length<=90)
// Матч решён: кто бы ни вышел после этого, победа остаётся победой, и в итогах оба. Телефон, от которого больше ничего не нужно, матч не ждёт.
for(const side of [0,1])for(const goes of [0,1])for(const phase of ['knock','trace','picked','result']){
  m=start();m.fight();m.take(side,true);const {mark}=finals.at(-1),waits=()=>m.players.map(p=>p.p.type==='page')
  if(phase!=='knock'){m.until('trace');m.run(1.2);assert.deepEqual(waits(),[side===0,side===1],'ждём только того, кто рисует')}
  if(phase==='picked'||phase==='result'){m.draw(side,mark);m.run(1/60);assert.deepEqual(waits(),[false,false])}
  if(phase==='result')m.until('result')
  const [gone]=m.players.splice(goes,1);m.events.leave({player:gone});const {title,scores}=m.outcome(),want=[];want[side]=bout.wins;want[1-side]=0
  assert.equal(title,undefined,phase+': победу отняли');assert.deepEqual(scores.map(({player,score})=>[player.id,score]),want.map((n,id)=>[id,n]))
}
// Раунд решён, а матч нет: соперник вышел, но взятый нокаутом раунд уже записан.
m=start();m.fight();m.take(0);m.events.leave({player:m.players.pop()});assert.equal(m.outcome().title,'Соперник вышел');assert.deepEqual(m.score(),[1])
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
m=start();m.fight();m.chase(0);m.run(.5);for(let k=0;k<12;k++){m.one.memory=[];m.tap(0);m.run(1/6)}m.run(.4);assert(m.two.hp<=90,'касания теряются: '+m.two.hp)
m=start();m.fight();m.chase(0);for(let k=0;k<8;k++){m.one.memory=[];m.swipe(0,'right');m.run(.25)}m.swipe(0,'up');m.run(.55);assert.equal(m.one.move?.name,'up');m.run(.7);assert.equal(m.one.queue.length,0)
// Частые касания не запирают: соперник под ними бьёт и вводит стрелки.
m=start();m.fight();m.chase(0);m.chase(1);let through=0
for(let k=0;k<360;k++){m.game.left=9;m.one.memory=[];if(k%8===0)m.tap(0);if(k%36===30)m.swipe(1,['left','up','right'][(k/36|0)%3]);m.one.hp=m.two.hp=100;m.run(1/60);through+=m.game.events.splice(0).filter(e=>e.type==='hit'&&e.by===1&&!e.light).length}
assert(through>=8,'под касаниями не ударить: '+through+' из 10')
done('серия из трёх ударов, слитные свайпы, быстрый удар, частые касания и свайпы')

/* ---------- повторы, промахи, разбег ---------- */
const said=text=>m.game.pops.some(p=>p.text===text),fresh=()=>{m=start();m.fight();m.chase(0);m.run(.3);m.free(0)}
for(const [what,limit,harm] of [['tap',5,1],['right',4,2]]){
  const hit=()=>{what==='tap'?m.tap(0):m.swipe(0,what);m.run(.6)}
  fresh();for(let k=1;k<limit;k++)hit();assert.equal(m.two.hp,100-harm*(limit-1),what);assert(said('ПОВТОР!'),what);assert(!said('ЛЕЩ!'));assert.equal(m.look(0).right.title,'Меняй удары!')
  hit();assert.equal(m.two.hp,100-harm*(limit-1),what+': повтор не проходит');assert.equal(m.one.hp,97,'лещ');assert(said('ЛЕЩ!'));assert(m.one.dazed>m.game.time);assert.equal(m.look(1).right.title,'Отвечай!')
  // Пойманный открыт: ответ сильнее, а щит не поднять.
  m.block(0);m.swipe(1,'left');m.run(.3);assert.equal(m.one.hp,97-7,'ответ после леща');m.free(0)
  // Сделал паузу или сменил удар: повтор забыт.
  fresh();for(let k=1;k<limit;k++)hit();m.run(2.5);hit();assert(!said('ЛЕЩ!'),'пауза');fresh();for(let k=1;k<limit;k++)hit();m.swipe(0,'up');m.run(.9);hit();assert(!said('ЛЕЩ!'),'сменил удар')
}
// Два вида ударов по кругу и одна и та же серия тоже надоедают, а разные серии нет.
const loop=(list,n)=>{fresh();for(let k=0;k<n;k++){m.game.left=9;m.one.hp=m.two.hp=100;m.one.energy=0;m.swipe(0,list[k%list.length]);m.run(.75);if(said('ЛЕЩ!'))return k+1}return 0}
assert.equal(loop(['right','left'],14),9);assert.equal(loop(['right','up','left'],14),9);assert.equal(loop(['right','up','left','down'],24),0,'четыре стороны по кругу')
// Щит останавливает повтор раньше, чем его ловят, а оглушённый не ловит вовсе.
fresh();for(let k=1;k<4;k++){m.swipe(0,'right');m.run(.6)}m.two.dazed=m.game.time+9;m.swipe(0,'right');m.run(.4);assert(!said('ЛЕЩ!'));assert.equal(m.two.hp,92)
// Промах: миг без щита, а соперник рядом отвечает сильнее. Издалека промах никому ничего не даёт.
m=start();m.fight();m.swipe(1,'left');m.run(.08);m.dash(0,-1);m.run(.12);assert.equal(m.two.react.name,'miss');assert(m.two.bare>m.game.time);assert(m.one.counter>m.game.time);assert.equal(m.look(0).right.title,'Отвечай!')
m.block(1);m.run(.02);assert(!m.look(1).shield,'на промахе щита нет');m.run(1);assert(m.look(1).shield,'потом щит снова есть')
m=start();m.fight();m.one.x=-ring.edge;m.two.x=ring.edge;m.swipe(0,'right');m.run(.3);assert(m.one.bare>m.game.time);assert(!(m.two.counter>m.game.time))
// С разбега больнее. Оттолкнулся от своего края: сразу сильный удар.
m=start();m.fight();m.one.x-=.9;m.dash(0,1);m.run(.15);m.swipe(0,'right');m.run(.3);assert.equal(m.two.hp,96);assert(said('С РАЗБЕГА!'))
m=start();m.fight();m.one.x=-4.2;m.two.x=.9;m.dash(0,1);assert(m.one.slung);m.run(.25);m.swipe(0,'right');m.run(.45);assert.equal(m.two.hp,93,'от края');assert(said(borders[m.game.stage][0].off))
m=start();m.fight();m.one.x-=.9;m.dash(0,-1);m.run(.1);assert(!m.one.slung&&!m.one.rush,'назад не разбег')
// Сильный удар в щит отскакивает: сам на миг открыт.
m=start();m.fight();m.chase(0);for(const d of ['right','up']){m.swipe(0,d);m.run(.35)}m.block(1);m.swipe(0,'left');m.run(.3);assert(m.one.bare>m.game.time);m.free(1);m.swipe(1,'left');m.block(0);m.run(.3);assert(m.one.hp<=93,'ответ в открытого')
// Стоит на месте и стучит: проигрывает уже лёгкому компьютеру, и это видно по здоровью.
{let won=0;for(let k=0;k<6;k++){const m=start('pick',{people:1,disk:{level:k%3}});m.press(0,'ok');m.run(.5);m.press(0,'ok');m.run(.5);m.press(0,'ok');m.until('fight');let n=0;while(!m.game.over&&n++<60*300){if(m.game.phase==='fight'&&n%10===0)m.tap(0);m.run(1/60)}won+=m.one.wins>m.two.wins}assert.equal(won,0,'стоять и стучать хватает для победы: '+won+' из 6')}
// «Лёгкий» ловит позже: седьмое касание и пятый одинаковый свайп. «Средний» как люди.
for(const [level,taps,swipes] of [[0,7,5],[1,5,4]])for(const [what,limit] of [['tap',taps],['right',swipes]]){
  const m=start('pick',{people:1,disk:{level}});m.press(0,'ok');m.run(.5);m.press(0,'ok');m.run(.5);m.press(0,'ok');m.until('fight');let n=0
  for(;n<12&&!m.one.snared.toFixed(0).match(/^[1-9]/)&&m.one.snared<0;n++){Object.assign(m.two,{ai:undefined,hp:100,open:0,bare:0,dazed:0,guard:0,palm:0,pending:[],move:null,x:1});Object.assign(m.one,{hp:100,x:-1,dazed:0,ready:0,swift:0});m.game.left=9;m.game.mode='swipe';what==='tap'?m.tap(0):m.swipe(0,what);m.run(.3)}
  assert.equal(n,limit,'уровень '+level+', '+what)
}
done('повтор ловят, промах открывает, разбег от края, стоять и стучать мало')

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
// Касание и медленный свайп, начатые перед самым ударом: телефон ещё не знает, что это не щит.
for(const lead of [.06,.08,.1,.12])for(const long of [.1,.13])for(const tap of [true,false]){m=start();m.fight();m.swipe(0,'up');m.run(.14-lead);m.hand(1,{r:1});m.run(long);tap?m.tap(1):m.swipe(1,'left');m.hand(1,{r:0});m.run(1);if(long>lead+.02)assert.equal(m.two.hp,100);own+=perfect(m)}
assert.equal(own,0,'касание парирует: '+own)
// Тот же миг, но палец остался лежать: это щит, и он парирует. Лёг раньше или позже — обычный блок.
for(const lead of [.08,.1,.12,.15,.18]){m=start();m.fight();m.two.x=1;m.swipe(0,'up');const wait=lead-.14;if(wait>0){m=start();m.fight();m.hand(1,{r:1});m.run(wait);m.swipe(0,'up');m.run(.14-wait);m.hand(1,{r:2});m.run(.3)}else{m.run(-wait);m.block(1);m.run(.3)}assert.equal(perfect(m),1,'щит за '+lead);assert.equal(m.one.react.name,'parried');assert.equal(m.two.energy,16);assert.deepEqual(m.game.pops.filter(p=>p.id===m.two.id).map(p=>p.text),['ПАРИРОВАНИЕ!'],'щит за '+lead)}
// Ударил и оставил палец лежать: это щит, но лёг он давно.
m=start();m.fight();m.hand(1,{r:1});m.run(.05);m.swipe(1,'left');m.run(.6);m.hand(1,{r:2});m.run(3/60);m.swipe(0,'up');m.run(.3);assert.equal(perfect(m),0,'палец остался после удара');assert.equal(m.two.hp,100)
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

/* ---------- края арены, уклон, вещи с арены, сцепились ---------- */
const texts=m=>m.game.pops.map(p=>p.text)
// Отлетел к краю от удара: край добавляет 3 и толкает обратно. Сам прыгнул к краю: ничего. Насмерть край не бьёт.
m=start();m.fight();m.two.x=ring.edge;m.one.x=ring.edge-2.4;m.swipe(0,'right');m.run(.8);m.swipe(0,'up');m.run(.8);m.swipe(0,'left');m.run(.7);assert.equal(m.two.hp,100-2-2-5-3);assert(texts(m).includes(borders[m.game.stage][1].into+' −3'));m.run(.4);assert(m.two.x<ring.edge)
m=start();m.fight();m.dash(0,-1);m.run(.6);m.dash(0,-1);m.run(.6);m.dash(0,-1);m.run(.6);assert.equal(m.one.x,-ring.edge);assert.equal(m.one.hp,100)
m=start();m.fight();m.two.x=ring.edge;m.one.x=ring.edge-2.4;m.two.hp=6;m.swipe(0,'right');m.run(.8);m.two.hp=6;m.swipe(0,'up');m.run(.8);m.two.hp=6;m.swipe(0,'left');m.run(.7);assert.equal(m.two.hp,1);assert.equal(m.game.phase,'fight')
// Отскочил в последний миг: ответный удар сильнее. Отскочил заранее: просто мимо.
m=start();m.fight();m.swipe(0,'right');m.dash(1,1);m.run(.4);assert.equal(m.two.hp,100);assert(texts(m).includes('УКЛОН!'));assert(m.two.counter>m.game.time);m.dash(1,-1);m.run(.5);m.swipe(1,'right');m.run(.5);assert.equal(m.one.hp,100-2-5)
m=start();m.fight();m.dash(1,1);m.run(.4);m.swipe(0,'right');m.run(.4);assert(texts(m).includes('МИМО!')&&!texts(m).includes('УКЛОН!'));assert.equal(m.two.energy,0,'сила только за уклон в последний миг')
// Ударили, и сам ушёл рывком к краю: это не отлёт, край молчит.
m=start();m.fight();m.two.x=ring.edge-.9;m.one.x=m.two.x-2.4;m.swipe(0,'right');m.run(.5);assert.equal(m.two.hp,98);m.dash(1,1);m.run(.6);assert.equal(m.two.x,ring.edge);assert.equal(m.two.hp,98,'свой рывок к краю не ранит');assert(!texts(m).some(s=>s.startsWith('ОБ ')))
// У каждой арены свои края: слова на экране и голос вещи.
assert.equal(borders.length,stages.length);const voices=fs.readFileSync(new URL('./public/sound.js',import.meta.url),'utf8')
borders.forEach((pair,n)=>[0,1].forEach(i=>{
  const s=i?1:-1,{into,off,sound}=pair[i];assert(/^ОБ .+!$/.test(into)&&/^ОТ .+!$/.test(off),into);assert(voices.includes(`\n  ${sound}(){`),'нет голоса '+sound)
  m=start();for(let k=0;k<n;k++)m.press(0,'right');m.fight();assert.equal(m.game.stage,n);const f=m.game.fighters[i];f.x=s*ring.edge;m.game.fighters[1-i].x=s*(ring.edge-2.4)
  for(const way of ['right','up','left']){m.swipe(1-i,way);m.run(.8)}
  assert(texts(m).includes(into+' −3'),into);assert(Math.abs(f.x)<ring.edge,'край толкает обратно')
}))
// Нокаут у края: боец влетает спиной в вещь, она гремит один раз. Посреди арены и у чужого края биться не обо что.
for(const i of [0,1])for(const [x,wall] of [[ring.edge,true],[ring.edge-.6,true],[1.6,false],[-1,false]]){
  m=start();m.fight();const s=i?1:-1,f=m.game.fighters[i],heard=[],listen=()=>{for(const e of m.game.events.splice(0))if(e.type==='slam')heard.push([e.to,m.game.time-f.react.at])}
  f.x=s*x;m.game.fighters[1-i].x=s*(x-2.4);f.hp=1;m.swipe(1-i,'right');m.run(.5,listen);assert.equal(m.game.phase,'knock');assert.equal(f.react.name,'fall');assert.equal(!!f.react.wall,wall,'край '+x);m.run(1.5,listen)
  assert.equal(heard.length,+wall);if(wall)assert(heard[0][0]===i&&heard[0][1]>=rules.crash&&heard[0][1]<rules.crash+.05);assert.equal(f.hp,0)
}
// Где начинается каждая вещь и какой толщины каждый боец, записано в kraya.js: без этих чисел упавший прошёл бы сквозь вещь.
{const page=fs.readFileSync(new URL('./public/kraya.js',import.meta.url),'utf8'),value=(name,end)=>Function('return '+page.split(`const ${name}=`)[1].split(end)[0])()
  const faces=value('faces','\n'),girth=value('girth',',someone');assert.equal(faces.length,stages.length);assert(faces.flat().every(([top,face])=>top>1&&face>ring.edge+.9&&face<6.2));for(const {id} of heroes)assert.equal(girth[id]?.length,3,'нет толщины '+id)}
// Соперник бьёт воздух издалека: рывок в любую сторону силы не приносит.
for(const way of [1,-1]){m=start();m.fight();m.one.x=-ring.edge;m.two.x=ring.edge-1.4;m.swipe(0,'right');m.dash(1,way);m.run(.4);assert(!texts(m).includes('УКЛОН!'));assert.equal(m.two.energy,0);assert.equal(m.two.counter,0)}
done('края арен и уклон в последний миг')
for(let n=0;n<stages.length;n++){
  m=start('arena',{extras:true});for(let k=0;k<n;k++)m.press(0,'right');m.fight();m.game.clashed=true;m.game.dropAt=m.game.time;m.run(.1);assert.equal(m.game.thing.n,n+1);m.run(.3);assert.equal(m.one.item+m.two.item,0,'ещё летит')
  m.chase(0);m.run(1);assert.equal(m.one.item,n+1);assert.equal(m.game.thing,null);assert.equal(m.look(0).right.title,'Бросок')
  m.chase(0,-1);m.run(1.2);m.free(0);assert(m.gap()>ring.reach+.8);m.swipe(0,'up');m.run(.7);assert.equal(m.two.hp,94,'достаёт издалека');assert.equal(m.one.item,0);m.chase(0);m.run(.8);m.swipe(0,'up');m.run(.5);assert.equal(m.two.hp,92,'дальше обычный удар')
}
m=start();m.fight();m.one.item=1;m.block(1);m.run(.4);m.swipe(0,'left');m.run(.6);assert.equal(m.two.hp,100,'щит держит')
m=start();m.fight();m.one.item=1;m.swipe(0,'left');m.run(.2);m.dash(1,1);m.run(.4);assert.equal(m.two.hp,100,'от броска можно отскочить')
m=start();m.fight();m.chase(0);m.two.item=2;for(const d of ['left','up','right']){m.swipe(0,d);m.run(.4)}assert.equal(m.two.item,0,'сильный удар выбивает вещь из рук');assert(texts(m).includes('ВЫПАЛО!'))
m=start('arena',{extras:true});m.fight();m.game.clashed=true;m.game.dropAt=m.game.time;m.chase(0,-1);m.chase(1,-1);m.run(8);assert.equal(m.game.thing,null,'никто не взял: пропала')
done('вещи с арены: '+stages.length+' штук, бросок издалека, блок, рывок')
const lock=()=>{const m=start('arena',{extras:true});m.fight();m.game.dropAt=1e9;m.run(rules.clash.after);m.chase(0);m.run(.4);m.free(0);m.swipe(0,'right');m.swipe(1,'right');m.run(.3);assert.equal(m.game.phase,'clash');return m}
for(const w of [0,1]){
  m=lock();const kept=m.game.kept,a=m.game.fighters[w],b=m.game.fighters[1-w],hp=b.hp;assert.equal(m.look(0).right.mark,'tap');assert(m.look(0).mash);m.block(w);m.free(w);m.run(.4)
  for(let k=0;k<rules.clash.lead;k++){m.tap(w);m.run(.12)}
  // Лишние касания сразу после сцепки не бьют оглушённого.
  for(let k=0;k<4;k++){m.tap(w);m.run(.1)}
  assert.equal(m.game.phase,'fight');assert.equal(b.hp,hp-rules.clash.damage-(b.walled>0?3:0));assert.equal(a.hp,100);assert(m.game.left<=kept&&m.game.left>kept-1,'время раунда стояло');assert(m.game.clashed)
}
m=lock();m.run(rules.clash.time+.3);assert.equal(m.game.phase,'fight');assert.deepEqual([m.one.hp,m.two.hp],[100,100],'никто не стучал: ничья');m.run(1);m.swipe(0,'right');m.swipe(1,'right');m.run(.4);assert.equal(m.game.phase,'fight','второй раз за раунд не бывает')
m=lock();m.two.hp=3;m.run(.3);for(let k=0;k<rules.clash.lead;k++){m.tap(0);m.run(.12)}assert.equal(m.two.hp,1,'насмерть не бьёт')
done('сцепились: кто быстрее стучит, ничья, раз за раунд')

/* ---------- супер ---------- */
m=start();m.fight();assert(!m.look(0).super);m.power(0);m.run(.4);assert.equal(m.two.hp,100);m.chase(0)
let strikes=0;while(m.one.energy<100){assert(!m.look(0).super);m.one.memory=[];m.swipe(0,'up');m.run(.8);strikes++;if(m.two.hp<40)m.two.hp=60;if(m.game.left<2)m.game.left=9}
assert.equal(strikes,13);assert(m.look(0).super);assert.deepEqual([m.look(0).right.title,m.look(0).right.state],['Супер','ready']);const was=m.two.hp
m.block(1);m.power(0);assert.equal(m.one.energy,0);m.run(3.1);assert.equal(m.two.hp,was-6,'в щит проходит треть');assert(!m.two.stamina||!m.two.cover,'щит разбит');m.power(0);m.run(1);assert.equal(m.two.hp,was-6)
// Жест начинается свайпом вверх: апперкот обрывается, супер идёт сразу и достаёт издалека.
m=start();m.fight();m.chase(1,-1);m.run(1);m.free(1);m.one.energy=100;m.swipe(0,'up');m.run(1/60);m.power(0);assert.equal(m.one.move.name,m.one.hero);assert.equal(m.one.energy,0);m.run(3.1);assert.equal(m.two.hp,82-3,'край добавляет');assert(m.game.pops.some(p=>p.text===borders[m.game.stage][1].into+' −3'));assert(m.game.pops.some(p=>p.kind==='super'),'число супера остаётся на экране')
// Попросили, пока боец оглушён: супер выйдет, как только он придёт в себя.
m=start();m.fight();m.one.energy=100;m.one.dazed=m.game.time+.6;m.power(0);assert.equal(m.one.energy,100);m.run(3.4);assert.equal(m.two.hp,82)
// Попросили между двумя ударами чужой серии: телефон уже написал «Супер!», значит, супер будет.
m=start();m.fight();m.chase(1);m.one.energy=100;for(const d of ['left','up','right']){m.swipe(1,d);m.run(.11)}while(m.one.hp>96)m.run(1/60);m.one.dazed=m.game.time+.6;m.power(0);assert.equal(m.one.energy,100);while(m.one.hp>91)m.run(1/60);m.run(4);assert(m.two.hp<=82,'сильный удар стёр супер')
// Щит против супера каждого героя: держали заранее, закрылись на крупном плане, просто положили палец. Снимает 6, не роняет, не добивает.
for(const hero of heroes)for(const how of ['заранее','на крупном плане','палец'])for(const hp of [100,4]){
  m=start();m.one.hero=hero.id;m.fight();m.one.energy=100;m.two.hp=hp;m.two.injury='Кисть';m.two.rage=true;if(how==='заранее')m.block(1);m.power(0)
  if(how==='на крупном плане'){m.run(.5);m.block(1)}else if(how==='палец'){while(m.one.pending.length&&m.game.time<m.one.pending[0].at-.05)m.run(1/60);m.block(1)}
  let fell=false;m.run(3.1,()=>{fell||=m.two.react?.name==='super'});assert.equal(m.two.hp,hp===4?1:94,hero.id+' '+how);assert(!fell,'упал за щитом');assert.equal(m.game.phase,'fight');assert(m.two.counter>0)
}
// Щит на экране есть только тогда, когда он держит: пока идёт свой удар, его нет.
for(const own of ['left','up'])for(let x=.15;x<.75;x+=.05){
  m=start();m.fight();m.run(1);m.swipe(1,own);const t=m.two.move.at;m.hand(1,{r:1});m.run(.14);m.hand(1,{r:2});m.one.pending=[{at:t+x,name:'right',dir:'right',last:true,kind:'swipe',damage:2}]
  let shown=false;while(m.game.time<t+x+.02)m.run(1/60,()=>{if(m.game.time<t+x)shown=m.two.cover});assert.equal(m.two.hp,shown?100:98,`щит ${shown?'горит':'погашен'}, ${x.toFixed(2)} с после своего удара`)
}
// Удары в один кадр: побеждает не всегда первый игрок.
const luck=[0,0];for(let k=0;k<60;k++){m=start();m.fight();m.run(1);m.one.hp=m.two.hp=1;m.swipe(0,'right');m.swipe(1,'left');m.one.pending[0].at=m.two.pending[0].at;m.run(.5);luck[m.game.victor.id]++}assert(Math.min(...luck)>15,'поровну: '+luck)
done('супер только при полной силе, издалека, в щит треть; щит на экране не врёт; удары в один миг поровну')

/* ---------- раунд ---------- */
// Весь раунд один обычный бой, без отрезков: ровно bout.time секунд, на телефоне всё это время удары. Вещи падают несколько раз.
for(let k=0;k<6;k++){
  m=start('arena',{extras:true});m.press(0,'ok');m.until('fight');const from=m.game.time,falls=[];let last=m.game.left;assert(last>bout.time-.1);m.game.clashed=true
  while(m.game.phase==='fight'){m.run(1/60);if(m.game.phase!=='fight')break;assert(m.game.left<last);last=m.game.left;assert.equal(m.look(0).right.title,'Удары');for(const e of m.game.events.splice(0))if(e.type==='drop')falls.push(m.game.time-from)}
  assert(Math.abs(m.game.time-from-bout.time)<.1,'раунд длился '+(m.game.time-from));assert(falls[0]>=rules.drops.from&&falls[0]<=rules.drops.from+rules.drops.spread+.1);assert(falls.length>=2&&falls.length<=3,'вещей за раунд: '+falls)
}
// Подсказок хватает на весь матч без повторов, и они не наезжают друг на друга.
assert(tips.lines.length>=tips.at.length*bout.rounds);assert.equal(new Set(tips.lines).size,tips.lines.length);tips.at.forEach((s,k)=>assert(!k||s>=tips.at[k-1]+tips.show));assert(tips.at.at(-1)+tips.show<bout.time-5)
// Серии одна за другой не держат соперника оглушённым: он отвечает своими и может отпустить супер.
for(const pace of [.15,.25]){
  m=start();m.fight();m.game.clashed=true;const next=[0,0],turn=[0,2];let hp=[100,100],row=[0,0],long=0
  const hands=who=>()=>{if(m.game.phase!=='fight')return;m.game.left=9;for(const i of who){m.gap()>3.2?m.chase(i):m.hand(i,{v:0});if(m.game.time>next[i]){m.swipe(i,directions[turn[i]++%4]);next[i]=m.game.time+pace*(.9+Math.random()*.2)}}
    m.game.fighters.forEach((f,i)=>{if(f.hp<hp[i]){row[1-i]+=hp[i]-f.hp;row[i]=0;long=Math.max(long,row[1-i])}hp[i]=f.hp})}
  m.one.energy=m.two.energy=0;m.run(7,hands([0,1]));assert(long<=30,`серии без ответа: ${long} урона подряд, удар раз в ${pace} с`)
  m=start();m.fight();m.game.clashed=true;next.fill(0);hp=[100,100];const alone=hands([1]);m.run(2,alone);m.one.hp=100;m.one.energy=100;m.power(0);m.run(2.5,()=>{m.one.hp=Math.max(m.one.hp,50);alone()});assert.equal(m.one.supers,1,`супер не вышел из-под серий, удар раз в ${pace} с`)
}
done('раунд: один обычный бой, вещи, подсказки, серии не держат оглушённым')

/* ---------- травма, второе дыхание, нокаут ---------- */
m=start();m.fight();m.chase(0);m.chase(1);m.two.hp=57;m.swipe(0,'right');m.run(.4);assert.equal(m.two.injury,'Кисть');assert(!m.two.rage);assert.deepEqual(m.look(1).right.dim,['left','right'])
m.run(.5);m.swipe(1,'left');m.run(.4);assert.equal(m.one.hp,99,'больной рукой слабее')
m.two.hp=26;m.run(.5);m.swipe(0,'right');m.run(.4);assert(m.two.rage);const before=m.two.energy;m.run(.5);m.swipe(1,'up');m.run(.4);assert.equal(m.two.energy,before+12)
m.two.hp=1;m.run(.6);m.swipe(0,'up');m.run(.4);assert.equal(m.game.phase,'knock');assert.equal(m.two.react.name,'fall');m.until('result')
m=start();m.fight();m.swipe(0,'up');m.until('result');assert.equal(m.game.winner,m.one);assert.equal(m.game.reason,'По здоровью')
done('травма, второе дыхание, нокаут, решение по здоровью')

/* ---------- герои ---------- */
// Суперудар каждого героя с обеих сторон снимает 18 и не обрывается концом раунда.
for(const hero of heroes)for(const side of [0,1])for(const far of [0,1]){
  const m=start('pick'),f=m.game.fighters[side],b=m.game.fighters[1-side];f.hero=hero.id;m.agree();m.fight()
  // Издалека: от края до края, и соперник ещё отступает.
  if(far){m.one.x=-ring.edge;m.two.x=ring.edge;m.chase(1-side,-1)}
  f.energy=100;m.game.left=.04;m.power(side);assert.equal(m.game.cine.text,hero.title??hero.special);m.run(3.4);assert.equal(b.hp+(far&&b.walled>0?3:0),82,hero.id+(far?' издалека':''));m.run(1.2);assert.equal(m.game.phase,'result','раунд кончился сразу после супера')
}
// Never Fake: трек включается один раз, гаснет вместе с супером, а удары приходят на его доли (125 в минуту).
{const music=[];m=start('pick',{sounds:{neverFake:on=>{if(on!==(music.at(-1)?.on??false))music.push({on,at:m.game.real})}}});m.one.hero='ira';m.agree();m.fight();m.one.energy=100;const hits=[];m.power(0)
m.run(5,()=>{for(const e of m.game.events.splice(0))if(e.type==='hit')hits.push(m.game.real)});assert.deepEqual(music.map(x=>x.on),[true,false]);assert.equal(hits.length,3)
hits.forEach((at,k)=>{const off=at-music[0].at-.48*(k+2);assert(Math.abs(off)<.04,`удар ${k+1} мимо доли на ${off.toFixed(3)} с`)})
music.length=0;m.one.energy=100;m.power(0);m.run(2.2);m.one.move=null;m.run(1/30);assert.deepEqual(music.map(x=>x.on),[true,false],'сорванный супер глушит трек')}
// Паша над забором уходит от обычного удара.
m=start('pick');m.agree();m.fight();m.one.energy=100;m.power(0);while(m.game.time-m.one.move.at<.2)m.run(1/60);m.swipe(1,'left');m.run(2.4);assert.equal(m.one.hp,100);assert.equal(m.two.hp,82)
done('суперудары всех героев с обеих сторон, Never Fake на долях трека, уклонение Паши')
/* ---------- мини-суперы ---------- */
// Одна секция силы: 7 урона с любого расстояния, у каждого героя и с обеих сторон. Шкала после него пуста.
const SMALL=7,{chip}=rules
for(const hero of heroes)for(const side of [0,1])for(const far of [0,1]){
  const m=start('pick'),f=m.game.fighters[side],b=m.game.fighters[1-side];f.hero=hero.id;m.agree();m.fight();const mini=()=>m.say(side,{u:-1})
  if(far){m.one.x=-ring.edge;m.two.x=ring.edge}
  f.energy=rules.SECTION-1;assert(!m.look(side).mini);mini();assert.equal(f.move,null,'секция не полна')
  m.game.left=9;for(let n=1;n<=3;n++){f.energy=rules.SECTION;mini();assert.equal(f.energy,0);assert.equal(f.move.name,hero.id+'Mini');assert(!moves[hero.id+'Mini'].prep||m.game.cine.small);assert.equal(f.supers,0);m.play(1.7);assert.equal(b.hp,100-n*SMALL,hero.id+(far?' издалека':''))}
  mini();m.play(.8);assert.equal(b.hp,100-3*SMALL,'сила кончилась')
}
for(const hero of heroes){
  const go=()=>{const m=start('pick');m.one.hero=hero.id;m.agree();m.fight();m.one.energy=40;return m}
  // Сквозь щит проходит chip.mini, насмерть он не бьёт. Рывок в последний миг уводит, парирование закрывает целиком.
  let m=go();m.block(1);m.say(0,{u:-1});m.play(1.2);assert.equal(m.two.hp,100-chip.mini,hero.id+' в щит');assert.equal(m.two.energy,8)
  m=go();m.two.hp=1;m.block(1);m.say(0,{u:-1});m.play(1.2);assert.equal(m.two.hp,1);assert.equal(m.game.phase,'fight')
  // Палец лёг в последний миг: сперва это просто блок, а когда телефон скажет, что щит, урон возвращается.
  m=go();m.say(0,{u:-1});while(m.one.pending[0].at-m.game.time>.13)m.run(1/60);m.hand(1,{r:1});m.run(.3);m.hand(1,{r:2});m.run(.3);assert(m.game.pops.some(p=>p.text==='ПАРИРОВАНИЕ!'),hero.id+' парирование');assert.equal(m.two.hp,100)
  m=go();m.say(0,{u:-1});while(m.one.pending[0].at-m.game.time>.1)m.run(1/60);m.dash(1,1);m.run(.2);assert(m.game.pops.some(p=>p.text==='УКЛОН!'),hero.id);m.play(1);assert.equal(m.two.hp,100,hero.id+' мимо')
  // Жест начинается свайпом вниз: нога обрывается. Попросили оглушённым: выйдет чуть позже.
  m=go();m.swipe(0,'down');m.run(1/60);m.say(0,{u:-1});assert.equal(m.one.move.name,hero.id+'Mini');m.play(1.3);assert.equal(m.two.hp,100-SMALL)
  m=go();m.one.dazed=m.game.time+.6;m.say(0,{u:-1});assert.equal(m.one.energy,40);m.play(2);assert.equal(m.two.hp,100-SMALL)
  // Добить мини-супером можно.
  m=go();m.two.hp=3;m.say(0,{u:-1});m.play(.9);assert(['knock','result'].includes(m.game.phase),hero.id);assert.equal(m.game.victor,m.one)
}
// Телефон говорит про мини, пока шкала не полна, и про главный супер, когда полна.
m=start();m.fight();m.one.energy=50;m.run(.1);assert.deepEqual([m.look(0).mini,m.look(0).super],[true,false]);assert(m.look(0).right.text.includes('вниз'));m.one.energy=100;m.run(.1);assert(m.look(0).super);assert(m.look(0).right.text.includes('вверх'))
// Компьютер тратит секции и сам закрывается от мини.
{const used=[0,0,0];let shut=0;for(const level of [0,1,2])for(let k=0;k<20;k++){m=start('menu',{people:1,disk:{level}});m.press(0,'ok');m.run(.4);m.press(0,'ok');m.run(.4);m.press(0,'ok');m.run(.4);m.press(0,'ok');m.until('fight');m.run(25,()=>{m.one.hp=m.two.hp=90;m.two.energy=Math.max(m.two.energy,40);if(m.one.energy<40&&m.game.time%24<12)m.one.energy=40;if(m.one.energy>=33&&m.game.time>m.one.ready+.8)m.say(0,{u:-1});for(const e of m.game.events.splice(0)){if(['mini','mid'].includes(e.type)&&e.by===1)used[level]++;if(e.type==='block'&&e.to===1&&/Mi(ni|d)$/.test(e.name))shut++}})}
assert(Math.min(...used)>3,'компьютер почти не тратит секции: '+used);assert(shut>10,'компьютер не закрывается от мини: '+shut)}
// Крупный план: бой почти стоит, поэтому удары приходят в ту же секунду боя, что и без него, а закрыться можно прямо на нём.
for(const hero of heroes)for(const [energy,name] of [[40,'Mini'],[70,'Mid']]){
  const def=moves[hero.id+name],go=()=>{const m=start('pick');m.one.hero=hero.id;m.agree();m.fight();m.one.energy=energy;m.say(0,{u:-1});return m}
  let m=go(),from=m.game.time;assert.equal(m.game.cine.id,0);assert(m.game.cine.small);assert(Math.abs(m.game.cine.until-m.game.cine.at-def.prep-.05)<1e-9);m.run(def.prep);assert(m.game.time-from<.09,hero.id+name)
  const seen=[];m.run(4,()=>{for(const e of m.game.events.splice(0))if(e.type==='hit')seen.push(m.game.time-from)})
  assert.equal(seen.length,def.hits.length);seen.forEach((t,n)=>assert(Math.abs(t-def.hits[n][0])<.03,hero.id+name+' удар '+n))
  m=go();m.run(.3);m.block(1);m.play(1.5);assert.equal(m.two.hp,100-chip[name.toLowerCase()],hero.id+name+': щит на крупном плане')
  // Вещи и позы идут по часам картинки: без рывков назад и ровно к удару.
  let was=-9;for(let t=0;t<def.prep+def.dur;t+=.01){const a=moment(def,t);assert(a>=was-1e-9,hero.id+name);was=a}
  assert(Math.abs(moment(def,def.prep+def.hits[0][0])-def.hits[0][0])<1e-9)
}
done('мини-суперы: секции силы, все герои, щит, рывок, добивание, крупный план, компьютер')
/* ---------- три ступени силы ---------- */
// Одна секция: мини, две: средний, три: главный. Любой обнуляет шкалу.
const MIDDLE=13
for(const hero of heroes)for(const side of [0,1])for(const far of [0,1]){
  const go=energy=>{const m=start('pick');m.game.fighters[side].hero=hero.id;m.agree();m.fight();if(far){m.one.x=-ring.edge;m.two.x=ring.edge};m.game.left=9;m.game.fighters[side].energy=energy;m.run(.1);return m}
  // Главный издалека отбрасывает к краю, а край снимает ещё 3.
  for(const [energy,u,name,damage] of [[40,-1,'Mini',SMALL],[70,-1,'Mid',MIDDLE],[100,-1,'',18],[100,1,'',18]]){
    const m=go(energy),f=m.game.fighters[side],b=m.game.fighters[1-side];assert.equal(m.look(side).mid,energy>=66);m.say(side,{u})
    assert.equal(f.move.name,hero.id+name);assert.equal(f.energy,0,'шкала должна обнулиться');m.say(side,{u:-1});m.play(2.4);assert(b.hp===100-damage||!name&&far&&b.hp===97-damage,hero.id+name+(far?' издалека ':' ')+b.hp);assert.equal(f.supers,Number(!name))
  }
  // Попросил, пока били: выходит ступень, на которую хватает силы уже в ту секунду, когда боец пришёл в себя.
  for(const [before,after,name] of [[40,70,'Mid'],[70,100,'']]){const m=go(before),f=m.game.fighters[side];f.dazed=m.game.time+.4;m.say(side,{u:-1});assert.equal(f.move,null);f.energy=after;m.run(.45);assert.equal(f.move.name,hero.id+name);assert.equal(f.energy,0)}
  let m=go(70),f=m.game.fighters[side],b=m.game.fighters[1-side];m.block(1-side);m.say(side,{u:-1});m.play(1.5);assert.equal(b.hp,100-chip.mid,hero.id+'Mid в щит')
  m=go(70);f=m.game.fighters[side];b=m.game.fighters[1-side];m.say(side,{u:-1});while(f.pending[0].at-m.game.time>.1)m.run(1/60);m.dash(1-side,1);m.play(1.4);assert.equal(b.hp,100,hero.id+'Mid мимо')
  // Первый удар уже дошёл: щит, поднятый между ударами, остальные не держит. Даже если бойца сейчас нельзя оглушить.
  for(const [energy,name,damage] of [[40,'Mini',SMALL],[70,'Mid',MIDDLE]])if(moves[hero.id+name].hits.length>1)for(const steady of [0,9]){
    m=go(energy);f=m.game.fighters[side];b=m.game.fighters[1-side];b.steady=m.game.time+steady;m.say(side,{u:-1});for(let k=0;k<200&&b.hp===100;k++)m.run(1/60);assert(b.hp<100&&b.hp>100-damage)
    m.block(1-side);m.play(1.5);assert.equal(b.hp,100-damage,hero.id+name+': щит посреди приёма')
  }
  // Третий удар серии мини срывает, а средний нет.
  if(!far)for(const [energy,left] of [[70,100-MIDDLE],[40,100]]){m=go(energy);f=m.game.fighters[side];b=m.game.fighters[1-side];m.say(side,{u:-1});m.run(.05);Object.assign(b,{chain:2,last:m.game.time,dir:'left'});m.swipe(1-side,'up');m.play(1.9);assert(f.hp<98,hero.id);assert.equal(b.hp,left,hero.id+energy)}
  m=go(70);f=m.game.fighters[side];b=m.game.fighters[1-side];b.hp=9;m.say(side,{u:-1});m.play(1.4);assert.equal(m.game.victor,f)
}
// Компьютер с тремя ступенями бьёт и мини, и средним, и главным.
{const seen={mini:0,mid:0,super:0};for(const id of heroes.map(h=>h.id))for(let k=0;k<14;k++){m=start('menu',{people:1,disk:{level:1}});m.press(0,'ok');m.run(.4);m.press(0,'ok');m.run(.4);m.press(0,'ok');m.run(.4);m.two.hero=id;m.press(0,'ok');m.until('fight');m.run(30,()=>{m.one.hp=m.two.hp=90;for(const e of m.game.events.splice(0))if(e.by===1&&e.type in seen)seen[e.type]++})}
assert(Math.min(...Object.values(seen))>3,'компьютер забывает ступень: '+JSON.stringify(seen))}
done('три ступени силы: мини, средний и главный, любой обнуляет шкалу')

/* ---------- умения по очереди ---------- */
// Пока одно умение на сцене, второе не начинается: ни ударов, ни крупного плана, ни звука. Сила у второго цела, и он бьёт сразу после.
const LEVELS=[[40,-1,'Mini',SMALL],[70,-1,'Mid',MIDDLE],[100,1,'',18]],flies=f=>f.pending.some(p=>p.power||p.mini)
// Смотрит каждый кадр: две сцены сразу и чужой оборванный крупный план — ошибка.
const referee=m=>{const {game}=m;let cine=null;return name=>{
  const on=game.fighters.filter(f=>f.move?.skill&&(flies(f)||game.time-f.move.at<moves[f.move.name].dur));assert(on.length<2,name+': обе сцены сразу')
  if(game.cine===cine)return;assert(!cine||!game.cine||game.real>=cine.until||game.fighters[cine.id].move!==cine.move,name+': чужой крупный план оборван');cine=game.cine
}}
// Все пары бойцов и ступеней, второй просит через 0–2,8 секунды после первого, а потом ещё раз, когда можно.
{let k=0;for(const a of heroes)for(const b of heroes)for(const [energy,u,level,damage] of LEVELS)for(const [energy2,u2,level2,damage2] of LEVELS){
  const side=k%2,wait=k++%9*.35,m=start('pick'),f=m.game.fighters[side],s=m.game.fighters[1-side],name=`${a.id+level}, через ${wait.toFixed(2)} с ${b.id+level2}`,look=referee(m),go=t=>m.run(t,()=>look(name))
  f.hero=a.id;s.hero=b.id;m.agree();m.fight();m.game.left=30;f.energy=energy;s.energy=energy2;m.say(side,{u});go(wait)
  if(flies(f)){
    m.say(1-side,{u:u2});go(1/60);assert(!s.move?.skill&&!s.queue.length&&s.energy>=energy2,name+': второй не должен начать')
    const d=m.look(1-side);assert(d.barred&&!m.look(side).barred);assert.deepEqual([d.right.title,d.right.state],['Подожди',undefined]);assert(d.no>0)
    while(flies(f))go(1/60);assert.equal(s.hp,100-damage,name);go(1/60);assert(!m.look(1-side).barred,'снова можно')
  }
  if(!s.move?.skill){m.say(1-side,{u:u2});assert(s.move?.skill||s.queue.length===1,name+': просьбу забыли')}
  let late=0;while(!s.move?.skill){go(1/60);late+=1/60;assert(late<3,name+': супер так и не вышел')}
  assert.equal(s.move.name,b.id+level2);while(flies(s))go(1/60);assert.equal(f.hp,100-damage2,name);go(2)
}}
// Нажали в один кадр: кто первый, решает жребий. Второй ничего не тратит.
for(const [energy,u] of LEVELS){const won=[0,0];for(let k=0;k<60;k++){
  m=start();m.fight();m.one.energy=m.two.energy=energy;m.send(0,{u});m.send(1,{u});m.run(1/60);const {id}=m.game.cine,l=m.game.fighters[1-id];won[id]++;assert(!l.move&&l.energy===energy);assert(l.denied===m.game.fighters[1-id].denied&&l.denied>0)
}assert(Math.min(...won)>15,'поровну: '+won)}
// Оба просили оглушёнными и очнулись в один миг: первым выходит тот, кто раньше попросил, а при равенстве решает жребий. Второй сразу следом.
{const won=[0,0];for(let k=0;k<60;k++){m=start();m.fight();m.one.energy=m.two.energy=100;m.one.dazed=m.two.dazed=m.game.time+.5;m.send(0,{u:1});m.send(1,{u:1});m.run(.6);won[m.game.cine.id]++}assert(Math.min(...won)>15,'поровну: '+won)}
for(const i of [0,1]){m=start();m.fight();m.one.energy=m.two.energy=100;m.one.dazed=m.two.dazed=m.game.time+.5;const look=referee(m);m.power(i);m.run(.1);m.power(1-i);m.run(.5);assert.equal(m.game.cine.id,i);m.run(9,()=>look('оба оглушены'));assert.deepEqual([m.one.hp,m.two.hp],[82,82],'обещанный супер не вышел')}
// Просил оглушённым, а соперник успел раньше: супер выйдет, когда чужая сцена кончится.
for(const [energy,u,level,damage] of LEVELS){m=start();m.fight();const look=referee(m);m.one.energy=100;m.two.energy=energy;m.one.dazed=m.game.time+.5;m.power(0);m.run(.1);m.say(1,{u});assert(m.two.move.skill);m.run(9,()=>look('обещанный'));assert.deepEqual([m.one.hp,m.two.hp],[100-damage,82],level)}
for(const hero of heroes)for(const [energy,u,level,damage] of LEVELS){
  const go=()=>{const m=start('pick');m.one.hero=hero.id;m.agree();m.fight();m.game.left=30;m.one.energy=energy;m.two.energy=100;return m},name=hero.id+level
  // Жест «оба вверх» начинается апперкотом. Супер не вышел: апперкота тоже нет, и щит успевает.
  let m=go();m.say(0,{u});m.swipe(1,'up');m.run(.05);m.power(1);assert(!m.two.pending.length&&!m.two.move);m.block(1);while(m.one.pending.length)m.run(1/60);assert.deepEqual([m.one.hp,m.two.hp],[100,100-(level?chip[level.toLowerCase()]:6)],name+': отказ мешает закрыться')
  // Закрылся и сразу просит свой: он выходит, как только первый доиграл.
  const end=m.one.move.at+moves[name].dur,look=referee(m);m.free(1);m.power(1);const from=m.game.time;while(!m.two.move?.skill){m.run(1/60,()=>look(name));assert(m.game.time<Math.max(end,from+.3)+.05,name+': ответ опоздал')}m.run(6,()=>look(name));assert.equal(m.one.hp,82,name)
  // Обычные удары чужое умение не запрещает.
  if(!moves[name].air){m=go();m.say(0,{u});m.swipe(1,'left');while(m.one.pending.length)m.run(1/60);assert.equal(m.one.hp,98,name+': обычный удар не прошёл')}
}
// Мини сорвали посреди крупного плана: план сразу кончается, и соперник может бить своим.
m=start();m.fight();m.one.energy=40;m.two.energy=100;Object.assign(m.two,{chain:2,last:m.game.time,dir:'left'});m.swipe(1,'up');while(m.two.pending[0].at-m.game.time>.02)m.run(1/60);m.say(0,{u:-1});assert(m.game.cine);while(m.one.move)m.run(1/60);m.run(1/60);assert(!m.game.cine,'крупный план без приёма');m.power(1);assert(m.two.move.skill);m.run(5);assert(m.one.hp<=100-5-18)
// Отказали Ире: её трек не трогает музыку боя.
{const log=[];m=start('pick',{sounds:{riser:()=>log.push('тише'),neverFake:on=>on&&log.push('трек')}});m.two.hero='ira';m.agree();m.fight();m.one.energy=m.two.energy=100;m.power(0);m.run(.3);m.power(1);while(m.one.pending.length)m.run(1/60);assert.deepEqual(log,[]);m.power(1);m.run(8);assert(log.includes('трек'));assert.equal(m.one.hp,82)}
done('умения по очереди: все пары, один кадр по жребию, сила цела, щит после отказа, ответ сразу после чужой сцены')
// Выбор на двух телефонах.
m=start('pick');assert.deepEqual([m.one.hero,m.two.hero],['pasha','voviko']);m.press(0,'ok');m.press(0,'right');assert.equal(m.one.hero,'pasha')
m.press(0,'ok');assert(m.one.locked,'двойное касание не отменяет выбор');m.run(.4);assert.equal(m.look(0).right.title,'Готово');m.press(0,'ok');assert(!m.one.locked);m.press(0,'right');m.run(.4);m.press(0,'ok');m.press(1,'ok')
assert.deepEqual([m.one.hero,m.two.hero],['voviko','voviko']);assert.equal(m.game.phase,'select');m.run(.4);m.press(0,'ok');m.until('result');m.until('fight');assert.deepEqual([m.one.hero,m.two.hero],['voviko','voviko'])
for(const people of [1,2]){
  const d=start('pick',{people}),j=people-1;d.press(0,'left');d.run(1/60);assert.equal(d.look(0).right.title,'Ирина Викторовна');d.press(0,'left');d.run(1/60);assert.equal(d.look(0).right.title,'Альбина');d.press(0,'left');d.run(1/60);assert.equal(d.look(0).right.title,'Анастейша');d.press(0,'left');d.run(1/60);assert.equal(d.look(0).right.title,'Янчик');d.press(0,'left');d.run(1/60);assert.equal(d.look(0).right.title,'DiMos (SoAmI)');d.press(0,'ok');d.run(.4);d.press(j,'right');assert.equal(d.two.hero,'dimos')
  d.press(j,'ok');d.run(.4);d.press(0,'ok');d.until('fight');d.run(.35);assert.deepEqual(d.disk.last.heroes,['dimos','dimos'])
  if(people===2){d.one.energy=100;d.power(0);d.run(1.3);d.block(1);assert(d.two.held);assert.equal(d.two.hp,100);assert.equal(d.one.energy,0);d.run(.45);assert.equal(d.two.hp,96);d.run(1.6);assert.equal(d.two.hp,94)}
}
done('выбор бойцов, одинаковые герои, DiMos на обоих телефонах и басовая волна в блок')

/* ---------- меню, приёмы и память о прошлом матче ---------- */
const row=(m,i,id)=>{for(let k=0;k<6&&m.game.row!==id;k++)m.press(i,'down');assert.equal(m.game.row,id)}
m=start('menu');m.run(1/60);assert.equal(m.game.row,'ok');assert.deepEqual([m.look(0).kind,m.look(1).right.title],['menu','В бой']);assert.equal(m.game.last,null)
m.press(1,'left');m.press(1,'right');m.press(1,'back');assert.equal(m.game.phase,'menu');m.press(1,'down');assert.equal(m.game.row,'moves');m.press(0,'down');assert.equal(m.game.row,'test');m.press(0,'down');assert.equal(m.game.row,'ok','строки идут по кругу');m.press(0,'up');m.press(0,'up');assert.equal(m.game.row,'moves')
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
// «Ещё раз» сразу после матча: курсор уже на «Реванше», но нетерпеливое второе касание бой не начинает. Через час или без прошлого матча курсор на «В бой».
for(const people of [1,2]){
  const disk={last:{heroes:['ira','dimos'],stage:4},ended:Date.now()-2e4},n=start('menu',{people,disk});n.run(1/60);assert.equal(n.look(0).right.title,'Реванш')
  n.press(0,'ok');assert.equal(n.game.phase,'menu');n.run(.4);n.press(0,'ok');assert.equal(n.game.phase,'intro');assert.deepEqual([n.one.hero,n.two.hero,n.game.stage],['ira','dimos',4])
  for(const ended of [Date.now()-36e5,Date.now()+36e5,'вчера',null])assert.equal(start('menu',{people,disk:{...disk,ended}}).game.row,'ok');assert.equal(start('menu',{people,disk:{ended:disk.ended}}).game.row,'ok')
}
m=start();m.fight();assert(!m.disk.ended);m.take(0,true);m.until('trace');m.run(.1);assert(Date.now()-m.disk.ended<6e4);assert.equal(start('menu',{disk:m.disk}).game.row,'again')
// Чужие слова вместо направления ничего не двигают и не ломают ни один экран.
for(const people of [1,2])for(const stop of people===1?['menu','pick']:['menu','pick','arena'])for(const word of ['constructor','__proto__','toString','','ок',undefined,null,0,{},['left']]){
  const n=start(stop,{people}),before=JSON.stringify([n.game.phase,n.game.row,n.game.page,n.game.stage,n.game.level,n.one.hero,n.two.hero,n.one.locked,n.two.locked]);n.say(0,{s:word});n.run(1/60)
  assert.equal(JSON.stringify([n.game.phase,n.game.row,n.game.page,n.game.stage,n.game.level,n.one.hero,n.two.hero,n.one.locked,n.two.locked]),before,String(word));assert(n.look(0).right.title)
}
// Подсказка на телефоне не обрывается точкой, когда дороги назад нет.
for(const people of [1,2])for(const real of [0,200]){const n=start('pick',{people});for(const stop of ['pick','select']){n.game.real=real;n.run(1/60);assert.doesNotMatch(n.look(0).right.text,/[.]$/);for(let k=0;k<3&&n.game.phase===stop;k++){n.press(0,'ok');if(people>1&&stop==='pick')n.press(1,'ok');n.game.real+=.4}if(n.game.phase!=='select')break}}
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
  assert(t<420,'слишком долгий матч');assert.equal(m.outcome().win,false);assert.equal(m.outcome().title,'Победил компьютер');assert.equal(m.two.wins,bout.wins)
}
done('соло: выбор бойца и соперника, матч без ввода')
// Перед каждым обычным ударом виден замах не короче обещанного. На паузе компьютер стоит.
for(const level of [0,1,2]){
  const m=alone(level);m.enter();let seen=0
  for(let k=0;k<2500&&m.game.phase==='fight';k++){
    const before=m.two.move;m.run(1/60);const now=m.two.move;if(now!==before&&/^(up|down|left|right)3?$/.test(now?.name)){seen++;assert.equal(before?.name,'windup');assert(now.at-before.at>=levels[level].wind-.001)}
  }
  assert(seen>=3,'компьютер почти не бьёт: '+seen);const state=()=>JSON.stringify([m.two.ai,m.two.x,m.two.move]),frozen=state();for(let k=0;k<50;k++)m.tick(0,m.game.time);assert.equal(state(),frozen)
}
// По знаку «!» успевают закрыться и отскочить. Третий удар серии сбивает замах.
const wound=m=>{while(m.two.move?.name!=='windup')m.run(1/60)}
for(const level of [0,1,2]){
  let saved=0,far=0;for(let n=0;n<120;n++)for(const how of ['block','dash']){
    m=alone(level);m.enter();wound(m);m.run(.18);const hp=m.one.hp;how==='block'?m.block(0):m.dash(0,-1);m.run(.6);if(m.one.hp===hp)how==='block'?saved++:far++}
  assert(saved>=116,`уровень ${level}: блок по знаку спас ${saved} из 120`);assert(far>=116,`уровень ${level}: рывок по знаку спас ${far} из 120`)
}
m=alone(0);m.enter();const still=s=>m.run(s,()=>quiet(m));m.chase(0);still(.2);m.swipe(0,'right');still(.85);m.swipe(0,'up');still(.85);m.swipe(0,'left');still(.1);m.two.ai.dir='up';m.two.ai.go=m.game.time+.3;m.two.move={name:'windup',at:m.game.time}
m.run(.5);assert.equal(m.two.hp+(m.two.walled>0?3:0),91);assert.notEqual(m.two.move?.name,'windup');assert.equal(m.one.hp,100)
done('соло: замах виден, блок и рывок по знаку, срыв замаха, пауза')
// Супер, удары и фаталити компьютера.
m=alone(2);m.enter();m.two.energy=100;m.run(3.5);assert(m.two.supers===1&&m.one.hp<=82);m=alone(1);m.enter();m.run(10);assert(m.one.hp<=92,'удары компьютера: '+m.one.hp)
// Матч взял человек: компьютер не рисует и не мешает. Взял он сам: рисует он, а телефон смотрит.
const square=finals.find(f=>f.kind==='arena').mark
for(const level of [0,1,2]){m=alone(level);m.enter();m.take(0,true);m.until('trace');m.until('result');assert.equal(m.game.winner,m.one);assert.equal(m.game.reason,'Нокаут');assert(!m.two.ink.length&&!m.game.pick)}
let shows=0;for(const level of [0,1,2])for(let k=0;k<20;k++){
  m=alone(level);m.enter();m.take(1,true);m.until('trace');m.run(1.2);assert.equal(m.look(0).right.text,'Компьютер рисует фаталити')
  m.draw(0,square);assert(!m.one.ink.length);m.until('result');assert.equal(m.game.winner,m.two);if(m.game.fatal)shows++;else assert.equal(m.game.reason,'Нокаут')
}
assert(shows>=40,'компьютер почти не добивает: '+shows+' из 60')
m=alone(1);m.enter();m.take(0,true);m.until('trace');m.run(1.2);m.draw(0,square);m.until('result');assert.equal(m.game.winner,m.one);assert.equal(m.game.fatal,'arena');m.until('end');assert.equal(m.outcome().title,'Победа над компьютером!')
// Телефон ушёл в любой момент: один итог, без ошибок.
for(const phase of ['menu','pick','select','intro','fight','knock','trace','result']){
  const m=phase==='menu'?start('menu',{people:1}):alone(2);if(phase!=='pick'&&phase!=='menu')m.until(phase==='knock'?'fight':phase);if(phase==='knock'){m.one.hp=1;m.until('knock')}
  m.players.length=0;m.events.leave({player:m.one.player});m.events.leave({player:m.one.player});m.run(5);assert.equal(m.outcome().title,phase==='trace'?'Победил компьютер':'Матч прерван',phase)
}
// Супер человека компьютер тоже иногда встречает щитом.
const kept=[0,1,2].map(level=>{let n=0;for(let k=0;k<60;k++){m=alone(level);m.enter();m.run(.3+k%20*.1);m.one.hp=m.two.hp=m.one.energy=100;m.two.energy=0;m.game.left=9;m.power(0);let cut=false;m.run(3,()=>{const h=m.two.hp;cut||=m.one.supers===1&&h===94});n+=cut}return n});assert(kept[1]>3&&kept[2]>3,'щит компьютера против супера: '+kept)
// Умения с компьютером тоже по очереди. Просят в один кадр: жребий. Он ждёт конца чужой сцены и отвечает своим, а не просит впустую.
for(const level of [0,1,2]){const won=[0,0];let answers=0
  for(let k=0;k<40;k++){m=alone(level);m.enter();m.run(.3);Object.assign(m.two.ai,{fire:m.game.time,small:Infinity});for(const f of m.game.fighters)Object.assign(f,{energy:100,x:f.id?1.5:-1.5,dazed:0,move:null,pending:[]});m.run(1/60);m.send(0,{u:1});m.run(1/60);won[m.game.cine.id]++}
  assert(Math.min(...won)>8,'компьютер и человек поровну: '+won)
  for(let k=0;k<20;k++){m=alone(level);m.enter();m.run(.3+k*.07);const look=referee(m);m.one.energy=m.two.energy=100;m.two.ai.fire=Infinity;m.power(0);m.two.ai.fire=m.game.time;m.run(9,()=>{m.game.left=9;m.one.hp=m.two.hp=90;look('против компьютера');for(const e of m.game.events.splice(0))if(e.type==='super'&&e.by===1)answers++});assert(m.two.denied<0,'компьютер просит, когда нельзя')}
  assert(answers>12,'компьютер не отвечает своим супером: '+answers)
}
done('соло: супер и щит от него, стрелки, фаталити, выход в любой момент, умения по очереди')

/* ---------- диктор ---------- */
const later=()=>new Promise(setImmediate) // фразы подряд ждут друг друга
heard.length=0;m=start();m.fight();assert.deepEqual(heard,['Вовико','Димос','Раунд один.','Бой!'])
m.one.energy=100;m.power(0);m.run(.1);assert.equal(heard.at(-1),'Вайбкодер!');m.run(4);m.two.hp=1;m.one.hp=60;m.chase(0);while(m.game.phase==='fight'){m.swipe(0,'up');m.run(.1)}
assert.equal(heard.at(-1),'Нокаут!');m.free(0);m.until('result');await later();assert.equal(heard.at(-1),'Побеждает Вовико!');assert(!heard.includes('Добивай!'));m.until('fight');assert.deepEqual(heard.slice(-2),['Раунд два.','Бой!'])
// Никто не упал, здоровья поровну: ничья.
m.game.left=.01;m.until('result');await later();assert.equal(heard.at(-1),'Ничья!')
m.until('fight');m.run(.4);m.two.hp=1;m.one.hp=100;m.chase(0);while(m.game.phase==='fight'){m.swipe(0,'up');m.run(.1)}assert.equal(heard.at(-1),'Идеально!')
m.until('trace');assert.equal(heard.at(-1),'Добивай!');m.run(1.2);m.draw(0,square);m.until('result');await later();assert.deepEqual(heard.slice(-2),['Фаталити!','Побеждает Вовико!'])
// Третий раунд взял один, а бой другой: имени нет, счёт покажет PALY.
for(const [one,two,by,word] of [[2,1,0,'Побеждает Вовико!'],[1,2,1,'Побеждает Димос!'],[2,1,1,'Бой окончен!'],[1,1,1,'Бой окончен!'],[1,0,undefined,'Бой окончен!'],[1,1,undefined,'Ничья!']]){
  m.one.wins=one;m.two.wins=two;m.game.round=3;announce(m.game,'result',{by});assert.equal(heard.at(-1),word)
}
done('диктор: каждое событие названо, новое обрывает прошлое')

/* ---------- случайные матчи ---------- */
// Любые касания, любая частота кадров, все герои, арены и уровни.
let played=0
for(let n=0;n<120;n++){
  const people=n%3?1:2,m=start('menu',{people,calm:n%5===0,disk:{level:n%3,last:n%4?undefined:{heroes:['voviko','pasha'],stage:Math.floor(n/4)%stages.length,opening:'keys'}}}),rnd=k=>Math.floor(Math.random()*k),look=referee(m);let t=0,life=0
  while(!m.ended()&&t<600){
    const dt=[1/120,1/60,1/30,.05][rnd(4)];m.tick(dt,m.game.time);t+=dt;life+=dt;if(life>.3){life=0;m.players.forEach((p,i)=>m.say(i,p.hand))}
    // Забрели в тест-меню: две минуты балуемся и там, потом выходим и доигрываем матч.
    if(t>120&&(m.game.test||m.game.page==='test')){if(m.game.test?.kind==='free')m.hand(0,{r:2});else m.press(0,'back')}else if(t>120&&m.game.phase==='menu')m.game.row='ok'
    if(Math.random()<dt*7&&!(t>120&&(m.game.test||m.game.page==='test'))){
      const i=rnd(people),what=rnd(12),f=m.game.fighters[i]
      if(what<3)m.swipe(i,directions[rnd(4)]);else if(what<4)m.tap(i);else if(what<6)m.hand(i,{v:Math.random()*2-1});else if(what<8)m.hand(i,{r:rnd(3)});else if(what<9)m.dash(i,rnd(2)*2-1);else if(what<10)rnd(2)?m.power(i):m.say(i,{u:-1});else if(what<11)m.press(i,'back');else m.say(i,{s:f.seq?.[f.cursor]??'up',back:rnd(2)})
      if(m.game.phase==='trace'&&!m.game.pick&&Math.random()<.4)m.say(i,{g:[[rnd(1000),rnd(1000)]],start:!rnd(3),end:rnd(2),is:[null,'','small',...figures][rnd(6)]})
    }
    for(const f of m.game.fighters){
      assert(Number.isFinite(f.hp)&&f.hp>=0&&f.hp<=100);assert(Number.isInteger(f.energy)&&f.energy>=0&&f.energy<=100);assert(Math.abs(f.x)<=ring.edge+.01);assert(f.stamina>=0&&f.stamina<=1);assert(f.queue.length<=2)
      if(f.move)assert(moves[f.move.name],f.move.name);if(f.react)assert(f.react.name)
    }
    look('случайный матч');assert(m.gap()>=ring.near-.02,'прошли друг сквозь друга: '+m.gap());m.game.events.length=0
  }
  assert(t<600,'матч не кончился');m.outcome();assert(m.one.wins+m.two.wins<=bout.rounds&&Math.max(m.one.wins,m.two.wins)<=bout.wins);played++
}
// Всё, что диктор сказал за эти матчи, приготовлено заранее. Имён игроков и цифр в его словах нет.
await later();for(const text of heard)assert(ready.has(text),'не приготовлено: '+text);for(const text of ready)assert(/^[А-ЯЁ][а-яё А-ЯЁ,-]*[.!?]?$/.test(text)&&text.length<=30,text)
assert(ready.size<=60&&[...ready].join('').length<560,'фраз '+ready.size)
done(played+' случайных матчей: вдвоём и против компьютера')
