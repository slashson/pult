import {stages,borders,corner,crash,bout,finishers,words,heroes,profile,ring,ahead,facing,sections,things,drops,clash,chip,habit,miss,rush} from './rules.js'
import {moves,reacts,TAP} from './moves.js'
import {sceneOf} from './cues.js'
import {finale,cutFinale,tone,impact,bump,bell,ending,whoosh,clang,roar,beat,rainfall,rustle,oink,shatter,foley,riser,neverFake,loadTrack,loadTapes} from './sound.js'
import {prepare,render} from './scene.js'
import {pairUp,think,levels} from './bot.js'
import {lobby} from './lobby.js'
import {lab} from './lab.js'
import {announce,warm} from './announcer.js'

// Один телефон — второй боец за компьютером. Состав решается при загрузке и до конца матча не меняется.
const crew=pairUp(Pult.players),solo=!!crew[1].bot
const fighters=crew.map((player,id)=>({player,id,wins:0,best:0,supers:0,hero:heroes[id].id,locked:false}))
// time — часы боя: на ударах они замирают и замедляются. real идёт всегда, по нему живут камера и надписи.
// openedAt — когда открылся экран, по нему идёт шторка между экранами. page, row и pageAt — страница и строка меню.
// victor — в нокауте тот, кто свалил соперника, а когда матч решён, его победитель: добивает только он. over — матч решён.
// picks — из каких добиваний он выбирает, pick — какое нарисовал. go растёт после каждой паузы.
const game={fighters,round:0,phase:'menu',page:'home',row:'ok',openedAt:-9,pageAt:-9,time:0,real:0,left:25,stage:0,running:false,thing:null,grip:null,
  solo,level:0,events:[],pops:[],stop:0,slow:0,rate:1,cine:null,lag:.016,victor:null,over:false,picks:[],pick:null,go:0}
// Уровень соперника помним между матчами.
if(solo){const saved=Pult.storage.get('level',0);if(Number.isInteger(saved)&&levels[saved])game.level=saved}
const find=p=>fighters.find(f=>f.player.id===p.id)
const other=f=>fighters[1-f.id]
const full=f=>f.energy===100
const vow=q=>q.power||q.mini // супер и мини, о которых просили: телефон уже ответил, терять их нельзя
const within=(v,a=-1,b=1)=>Math.max(a,Math.min(b,v))
const home=f=>-ahead(f)*ring.home
const gap=()=>fighters[1].x-fighters[0].x

/* ---------- часы и события для картинки ---------- */
const freeze=seconds=>{game.stop=Math.max(game.stop,game.real+seconds)}
const slow=(seconds,rate)=>{game.slow=game.real+seconds;game.rate=rate}
function pace(){
  if(game.act&&game.act.f.move!==game.act.move){game.act.hush?.();game.act=null} // сорвали: приём замолкает
  if(game.cine&&fighters[game.cine.id].move!==game.cine.move)game.cine=null // и крупного плана больше нет
  if(game.cine&&game.real<game.cine.until)return .05
  if(game.real<game.stop)return 0
  const a=game.act // мини и средний до последнего удара идут чуть медленнее: видно, что летит
  if(a&&a.f.move===a.move&&game.time<a.till)return a.rate
  return game.real<game.slow?game.rate:1
}
const tell=(type,data)=>{game.events.push({type,...data});if(game.events.length>60)game.events.shift();announce(game,type,data)}
// low — на какой высоте экрана слово: число встаёт над ним. Без него надпись держится у головы.
// У головы висит окно «… не отвечает» от «Вайбкодера»: надписи уходят под него, чтобы не закрыть имя.
const under=f=>game.time-f.boxed<1.8?690:0
function pop(f,str,kind='say',low=0){
  game.pops=game.pops.filter(p=>game.real-p.at<(p.text.includes('\n')?2.4:1.6))
  game.pops.push({id:f?f.id:-1,text:str,kind,low,at:game.real,n:game.pops.length})
}

/* ---------- что видно на телефоне ---------- */
// На весь матч одна страница, phone.html: пальцы могут лежать на ней, пока меняются раунды.
const resting=(mark,title,text='')=>({kind:'wait',right:{mark,title,text,state:'rest'}})
function view(f){
  const {phase,round}=game
  if(hall.has(phase))return hall.view(f)
  const own=game.test&&test.view(f);if(own)return own
  if(phase==='trace'){
    if(f!==game.victor)return resting('wait','Смотри на экран',(solo?'Компьютер':'Соперник')+' рисует фаталити')
    if(game.pick)return resting(game.pick.mark,game.pick.name)
    const soon=game.time<game.starts,many=game.picks.length>1
    return {kind:soon?'wait':'draw',go:game.go,picks:game.picks,right:{mark:'picks',title:f.note?.text??(soon?'Приготовься':'Нарисуй'),
      text:many?'Одну фигуру на выбор, одним росчерком':'Где угодно, одним росчерком',state:soon?'rest':''}}
  }
  if(phase==='result'){
    const w=game.winner,won=game.victor // матч решён, и у него есть победитель
    return resting(w===f?'check':'wait',!w?'Ничья':w===f?(won?'Победа!':'Раунд твой!'):won?'Победил '+(solo?'компьютер':'соперник'):'Раунд за соперником',!game.over?'Дальше раунд '+(round+1):won||!w?'Матч окончен':'Матч окончен вничью')
  }
  if(phase==='clash')return {kind:'fight',mash:true,left:{mark:'tap',title:'Стучи!',text:'Можно двумя пальцами',state:'ready'},right:{mark:'tap',title:'Стучи!',text:'Быстро-быстро, кто кого',state:'ready'},face:ahead(f),super:false,mini:false,shield:false}
  if(phase!=='intro'&&phase!=='fight')return resting('wait','Смотри на экран')
  // Соперник бьёт умением: своё подождёт. Половина телефона гаснет, а когда снова можно, загорается: это заметно краем глаза.
  const {barred}=f,sides=f.injury==='Кисть',ready=full(f)&&!barred
  const right=f.injury?{mark:'swipe',title:'Удары',text:sides?'Вбок слабее':'Вверх и вниз слабее',dim:sides?['left','right']:['up','down']}:
    {mark:'swipe',title:'Удары',text:'Касание: быстрый удар. Держи: блок'}
  if(f.item)Object.assign(right,{title:'Бросок',text:'Смахни: '+things[f.item-1].name+' полетит в соперника',state:'ready'})
  if(barred&&sections(f)&&!f.item)right.text='Сейчас супер соперника. Держи: блок'
  if(!ready&&!barred&&sections(f)>0){const mid=sections(f)>1;right.text=f.item?'Свайп: бросить. Оба вниз: '+(mid?'средний':'мини'):'Оба пальца вниз: '+(mid?'средний супер':'мини-супер')}
  // Соперник открылся или повтор уже ждут: коротко говорим, что делать прямо сейчас.
  if(!f.item&&!ready){
    if(f.counter>game.time)Object.assign(right,{title:'Отвечай!',text:'Свайп сейчас сильнее',state:'ready'})
    else if(game.time-f.repeat<1.6)Object.assign(right,{title:'Меняй удары!',text:'Ещё один такой же, и его поймают'})
  }
  // Сила полна: половина телефона светлеет, это заметно краем глаза.
  if(ready){right.title='Супер';right.text='Оба пальца вверх или вниз';right.state='ready';right.mark='up'}
  if(barred&&game.real-f.denied<1.6)Object.assign(right,{title:'Подожди',text:'Сила цела. Свой супер сразу после'})
  return {kind:'fight',left:{mark:'move',title:'Ходьба',text:'Коротко смахни: рывок'},right,face:ahead(f),super:full(f),mini:sections(f)>0,mid:sections(f)>1,barred,no:Math.round(f.denied*60),shield:f.cover}
}
// Матч решён, и этому телефону делать больше нечего: проигравшему сразу, победителю, когда фигура выбрана.
// Сообщение без кнопок «Пульт» не ждёт: телефон погас или вышел из сети, а фаталити доиграет без паузы «Нет связи».
const idle=f=>game.over&&!game.test&&(game.phase==='result'||game.phase==='trace'&&(f!==game.victor||!!game.pick))
const show=f=>{
  if(f.player.bot)return
  const page=view(f),{title,text}=page.right
  f.player.pad(idle(f)?{type:'notice',key:'end',icon:f===game.victor?'trophy':'info',title,text}:{type:'page',key:'pult',early:true,data:{color:f.player.color,...page}})
}

/* ---------- раунды ---------- */
const loose=f=>Object.assign(f,{want:0,down:false,held:false,palm:0,cover:false}) // пальцев на телефоне нет
function reset(f){
  loose(f)
  Object.assign(f,{hp:100,energy:0,injury:'',guard:0,guardAt:-9,early:null,stamina:1,spent:false,restedAt:-9,ready:0,swift:0,dazed:0,chain:0,last:-5,hit:-5,dir:'',
    move:null,react:null,pending:[],queue:[],counter:0,streak:0,streakAt:-5,rage:false,learnt:0,ink:[],note:null,
    steady:0,open:0,denied:-9,barred:false,item:0,walled:-9,boxed:-9,from:0,memory:[],repeat:-9,snared:-9,bare:0,rush:0,slung:false,tugs:0,x:home(f),vx:0,kick:0,walk:0,gait:0,lunge:0,step:0,dashed:-9,hop:null,farAt:-9,heard:game.real})
}
function round(){
  game.round++;game.winner=game.victor=null;game.phase='intro';game.left=2.3;game.fatal='';game.over=false;game.picks=[];game.pick=null
  game.cine=null;game.since=game.time;game.sinceReal=game.openedAt=game.real
  game.thing=null;game.drops=0;game.grip=null;game.clashed=false;game.parted=-9
  // Пальцы уже могут лежать на телефоне: их не сбрасываем.
  for(const f of fighters){const {want,down,held}=f;reset(f);Object.assign(f,{want,down,held});f.player.vibrate([27,47,27])}
  tell('intro');beat(game.round)
}
function begin(){
  game.phase='fight';game.left=bout.time;game.dropAt=game.time+drops.from+Math.random()*drops.spread
  for(const f of fighters)f.player.vibrate([27,47,27])
  pop(null,'БОЙ!','big');roar(.5);tell('gong');bell()
}
// Время вышло, а на ногах оба: раунд берёт тот, у кого больше здоровья.
function timeout(){
  const [a,b]=fighters,d=a.hp-b.hp
  settle(d>0?a:d<0?b:null,d?'По здоровью':'Ничья')
}
function finish(left){
  if(game.phase==='end')return
  if(game.phase==='knock')tally(game.victor) // нокаут уже был, раунд просто не успели записать
  const cut=left&&(!game.over||!!game.test) // матч уже решён: кто бы ни вышел во время фаталити, победа остаётся победой
  game.phase='end';rainfall(false) // дождь стихает, пока появляются итоги
  game.act?.hush?.();game.act=null;if(game.tune){game.tune=null;neverFake(false)} // вышли посреди супера: он тоже замолкает
  if(solo){
    const [me,foe]=fighters,d=me.wins-foe.wins,score=me.wins+':'+foe.wins
    const how=cut?{title:'Матч прерван',win:false}:d>0?{title:'Победа над компьютером!',win:true}:d<0?{title:'Победил компьютер',win:false}:{title:'Ничья с компьютером'}
    return Pult.finish({...how,text:'Уровень: '+levels[game.level].name.toLowerCase(),
      stats:[{label:'Раунды',value:score},{label:'Лучшая серия',value:me.best},{label:'Суперудары',value:me.supers}]})
  }
  const gone=cut&&{title:'Соперник вышел',text:'Нажмите «Ещё раз», и соперником станет компьютер'}
  Pult.finish({...gone,scores:(cut?Pult.players.map(find):fighters).map(({player,wins})=>({player,score:wins})),unit:['раунд','раунда','раундов']})
}
// Бой окончен: всё, что было в воздухе, отменяется.
const calmDown=f=>Object.assign(f,{item:0,guard:0,cover:false,energy:0,pending:[],queue:[],move:null,react:null,dazed:0,lunge:0,step:0,last:-5,hit:-5})
// Записать раунд за w. Вернёт того, кто впереди по раундам.
function tally(w){
  if(w)w.wins++
  const [a,b]=fighters,best=a.wins===b.wins?null:a.wins>b.wins?a:b
  game.over=game.round===bout.rounds||best?.wins===bout.wins
  return best
}
// Раунд кончился, w его взял. Матч ещё идёт: коротко показываем, чей раунд, и дальше в бой. Матч решён: победитель добивает.
function settle(w,reason){
  const best=tally(w)
  game.victor=game.over?best:null
  if(!game.victor)return result(w,reason)
  game.reason=w===best?reason:'По раундам' // последний раунд вничью, а матч всё равно его
  duel()
}
// fatal — какое добивание показать: hero, foe или arena. Пусто — соперник просто падает.
function result(w,reason,fatal=''){
  const l=w&&other(w),lying=l?.react?.name==='fall'?l.react:null // уже упал в нокауте: второй раз не роняем
  game.thing=null;game.phase='result';game.left=fatal?4.6:game.over?4:2.6;game.reveal=fatal?1.35:.5;game.winner=w;game.reason=reason;game.fatal=fatal
  game.since=game.time;game.sinceReal=game.real;game.cine=null
  fighters.forEach(calmDown)
  if(l&&!fatal)l.react=lying??{name:'fall',at:game.time}
  const scene=fatal?sceneOf(fatal,w,l,game.stage):null
  tell('result',{fatal,by:w?.id,talks:scene?.talks})
  if(fatal){
    // Арена добивает вместе с ударом победителя, а у бойцов и у ночной улицы целые сцены: cues.js — звук и слова, finales.js — картинка.
    game.steps=scene?[...scene.steps]:[]
    if(scene){game.reveal=scene.reveal;game.left=scene.reveal+2.3}
    else{w.move={name:'right3',at:game.time};ending(game.stage)}
    pop(null,reason.toUpperCase(),scene?'mode':'big')
    w.player.vibrate([80,70,120]);roar(1)
  }else{bell();if(w)roar(.7)}
}
// Что в добивании уже пора услышать или сказать.
function perform(){
  const t=game.time-game.since
  while(game.steps.length&&game.steps[0][0]<=t){
    const [,what,text,life]=game.steps.shift()
    if(what==='announcer')tell('line',{text})
    else if(text){pop(what==='loser'?other(game.winner):game.winner,text,'cry');if(life)game.pops.at(-1).life=life}
    else finale(what)
  }
}
// Фаталити: READY секунд видно, из чего выбирать, потом DRAW секунд победитель матча рисует. SHOWN — сколько видно выбранное, прежде чем начнётся сцена.
const READY=1.1,DRAW=8,SHOWN=.7
function duel(){
  const {victor}=game
  game.thing=null;game.phase='trace';game.span=DRAW;game.left=DRAW+READY;game.cine=null
  game.picks=finishers(victor,other(victor),game.stage);game.pick=null
  game.since=game.time;game.sinceReal=game.real;game.starts=game.time+READY
  for(const f of fighters){calmDown(f);f.ink=[];f.note=null}
  victor.player.vibrate([60,60,60])
  tell('duel');tone(330,.5,'triangle',990)
}

/* ---------- ходьба ---------- */
const ease=(dt,k)=>1-Math.exp(-dt*k)
const busy=f=>{const m=f.move&&moves[f.move.name];return !!m&&game.time-f.move.at<Math.min(m.dur,m.wait||m.dur)*.8}
const stunned=f=>game.time<f.dazed
const daze=(f,name,seconds)=>{f.react={name,at:game.time};f.dazed=Math.max(f.dazed,game.time+seconds)}
function walking(dt){
  const {phase,time}=game,[a,b]=fighters
  for(const f of fighters){
    // К фаталити бойцы сами возвращаются на свои места: там их ждёт камера.
    const go=phase==='trace'||phase==='result'&&game.over?within((home(f)-f.x)*2.4):
      phase==='fight'&&!stunned(f)?f.want*(busy(f)?.3:f.cover?.45:1):0
    f.vx+=(go*(go*ahead(f)<0?ring.retreat:ring.speed)-f.vx)*ease(dt,16)
    f.kick*=Math.exp(-dt*7);if(Math.abs(f.kick)<.02)f.kick=0
    // Супер и серия сами подтягивают к сопернику, чтобы красивый приём не ушёл в воздух.
    if(f.lunge>time){const need=gap()-3;if(need>0)f.x+=ahead(f)*Math.min(need,dt*16)}
    // Обычный удар делает короткий шаг, если соперник чуть дальше удара: после обмена ударами бойцы расходятся, а на экране стоят рядом.
    else if(f.step>time){const need=gap()-ring.reach+.1;if(need>0)f.x+=ahead(f)*Math.min(need,dt*10)}
    f.x+=(f.vx+f.kick)*dt
    f.walk+=(within(f.vx*ahead(f)/ring.speed)-f.walk)*ease(dt,18)
    f.gait+=Math.sign(f.walk)*Math.min(1,Math.abs(f.walk)*3)*dt*ring.speed*Math.PI/.8
  }
  // Друг сквозь друга не проходят: кто идёт, тот упирается, а второй чуть отступает.
  const lack=ring.near-gap()
  if(lack>0){
    const [p,q]=a.vx>0&&b.vx>=0?[.35,.65]:b.vx<0&&a.vx<=0?[.65,.35]:[.5,.5]
    a.x-=lack*p;b.x+=lack*q
  }
  a.x=within(a.x,-ring.edge,ring.edge-ring.near);b.x=within(b.x,a.x+ring.near,ring.edge);a.x=Math.min(a.x,b.x-ring.near)
  if(phase==='fight')for(const f of fighters)slam(f)
  if(phase==='knock')for(const f of fighters)thud(f)
}
// Первый игрок бьётся спиной только о левый край, второй только о правый: каждый стоит со своей стороны.
const border=f=>borders[game.stage][f.id]
// Отлетел от удара до самого края: спиной об колонку, посылки, стену. Край добавляет и толкает обратно. Свой рывок к краю не вредит, и насмерть край не бьёт.
function slam(f){
  const t=game.time,out=-ahead(f)*f.kick
  if(Math.abs(f.x)<ring.edge-.02||out<1.6||t-f.hit>.7||f.dashed>f.hit||t-f.walled<1.2)return
  f.walled=t;f.kick*=-.75;impact('heavy');bump(border(f).sound);tell('slam',{to:f.id})
  const damage=Math.min(3,f.hp-1);f.hp-=damage
  if(!worse(f))f.player.vibrate(70)
  f.dazed=Math.max(f.dazed,t+.3);freeze(.07);pop(f,border(f).into+(damage?' −'+damage:''),'red',under(f)) // урон в той же строке: отдельное число вытеснило бы число самого удара
}
// Нокаут у края: в миг, когда спина встречает вещь, она гремит. Здоровья уже нет, назад не толкает.
function thud(f){
  const {react}=f
  if(!react?.wall||react.hit||game.time-react.at<crash)return
  react.hit=true;f.kick=0;impact('heavy');bump(border(f).sound);tell('slam',{to:f.id})
}
// Увернулся рывком. В последний миг: время замедляется, и ответный удар сильнее.
function dodge(b){
  const t=game.time,fine=t-b.dashed<.27
  tell('dodge',{by:b.id,fine})
  b.react={name:'sway',at:t}
  if(!fine)return pop(b,'МИМО!')
  b.counter=t+1.7;b.ready=Math.min(b.ready,t);charge(b,10);slow(.5,.35)
  pop(b,'УКЛОН!','gold');b.player.vibrate([20,30,70]);tone(700,.22,'triangle',1400,.12);roar(.4)
}
// Кто уже отскочил рывком, за тем не шагаем: рывок назад должен спасать.
const stepIn=f=>{if(gap()<ring.reach+ring.step&&game.time-other(f).dashed>.6)f.step=game.time+.2}
function dash(f,way){
  if(game.phase!=='fight')return
  // Просят, пока боец оглушён или ещё не остановился: рывок выйдет сам, если ждать недолго.
  if(game.time<f.dashed+.45||stunned(f))return void(f.hop={way,until:game.time+.35})
  const t=game.time,on=way*ahead(f)>0
  // Стоял спиной к краю и рванул вперёд: оттолкнулся от того, что за спиной, и летит дальше обычного.
  f.slung=on&&-ahead(f)*f.x>ring.edge-rush.back;f.rush=on?t+rush.time:0
  f.hop=null;f.dashed=t;f.from=f.x;if(!on)other(f).step=0;f.kick=way*(f.slung?rush.kick:9.5);whoosh(f.slung);f.player.vibrate(f.slung?45:20)
  tell('dash',{by:f.id,way,slung:f.slung})
}

/* ---------- блок ---------- */
// Держит палец — держит щит. Щита хватает на 1,6 секунды, потом палец нужно поднять и положить снова.
const LEAST=.12
function shield(f,dt){
  const t=game.time,open=busy(f)||f.open>t||f.bare>t // пока идёт свой удар или тебя парировали, щита нет, и показывать его нельзя
  if(f.palm&&!f.held&&t-f.palm>.3)f.palm=0 // лежит, но не держит: палец ползёт, это не блок
  if(f.held&&!f.spent&&!f.cover&&!open){
    if(f.stamina>LEAST){
      f.cover=true;f.guardAt=f.palm;tone(290,.12,'triangle') // остался лежать после своего удара: palm 0, такой щит не парирует
      // Удар пришёл, пока телефон решал, щит это или касание. Щит: закрылись вовремя.
      const e=f.early;f.early=null
      if(e&&e.palm===f.palm){Object.assign(e.by,{pending:e.by.pending.filter(p=>p.power),chain:0});f.hp+=e.through;game.pops=game.pops.filter(p=>p.id!==f.id||p.text!=='БЛОК'&&p.text!=='−'+e.through);parry(f,e.by,e.more);tell('block',{by:e.by.id,to:f.id,perfect:true,name:e.name})}
    }else f.spent=true
  }
  if(f.cover&&(!f.held||open)){f.cover=false;f.restedAt=t}
  if(!f.cover){if(t-f.restedAt>.4)f.stamina=Math.min(1,f.stamina+dt/1.8);return}
  f.stamina=Math.max(0,f.stamina-dt/1.6)
  if(f.stamina){f.guard=t+.14;return}
  f.cover=false;f.spent=true;f.palm=0;f.restedAt=t;tone(180,.2,'triangle',90);f.player.vibrate([12,40,12])
}
// Парирование: нападающий открыт почти на секунду, отвечать можно сразу.
function parry(f,by,more){
  const t=game.time
  f.counter=t+1.8;charge(f,more);f.player.vibrate([40,30,90])
  daze(by,'parried',.9);by.open=t+.9;by.guard=by.palm=0;by.ready=Math.max(by.ready,t+1);f.ready=t;f.dazed=t
  freeze(.1);slow(.55,.35);pop(f,'ПАРИРОВАНИЕ!','gold');clang(true);roar(.4)
}
// Палец лёг или поднялся. Закрыт сразу: щит на экране поднимется чуть позже, когда станет понятно, что это не свайп.
function touch(f,down){
  if(down===f.down)return
  f.down=down;f.spent=false;f.palm=down&&f.stamina>LEAST?game.time:0
}

/* ---------- соперник читает повторы ---------- */
// Помнит последние удары соперника, пока тот не сделал паузу. Возвращает true, если такой удар он уже ждёт.
const tail=(list,same)=>{let n=0;while(n<list.length&&same(list.at(-1-n)))n++;return n}
function recall(f,kind,end=''){
  const t=game.time
  if(t-f.last>habit.fade)f.memory=[]
  f.memory=[...f.memory,{kind,end}].slice(-12)
  if(test.tame)return false
  const {memory}=f,kinds=new Set(),ends=memory.filter(m=>m.end),soft=Number(solo&&!game.level) // «Лёгкий» ловит позже: новичок успевает понять, чего от него хотят
  const same=tail(memory,m=>m.kind===kind),two=tail(memory,m=>kinds.add(m.kind).size<3),tie=end?tail(ends,m=>m.end===end):0,limit=kind==='jab'?habit.jab+2*soft:Math.max(3,habit.swipe+soft-f.learnt),pair=habit.two+3*soft,same3=habit.ends+soft
  if(same>=limit||two>=pair||tie>=same3)return true
  // Следующий такой же поймают: успеваем предупредить и на экране, и на телефоне.
  if(same===limit-1||two===pair-1||tie===same3-1){f.repeat=t;pop(f,'ПОВТОР!','red',under(f));f.player.vibrate([18,30,18])}
  return false
}
// Поймать удар может тот, кто стоит на ногах и сам не занят сильным приёмом.
const alert=b=>!stunned(b)&&b.open<=game.time&&b.bare<=game.time&&!b.pending.some(p=>p.power||p.mini||p.toss||p.heavy)&&!avoids(b)
// Поймал за руку: удара нет, в ответ лещ, и ещё есть время ударить самому.
function snatch(f,h){
  const b=other(f),t=game.time,m=moves.catch,[at,damage]=m.hits[0]
  if(!h.light)f.learnt++ // до конца раунда одинаковые свайпы ловит на один раньше, но не раньше третьего: иначе после леща выгодно начать то же самое
  Object.assign(f,{pending:[],queue:f.queue.filter(vow),memory:[],chain:0,streak:0,guard:0,palm:0,move:null,open:t+1.1})
  daze(f,'caught',1.1);f.ready=Math.max(f.ready,t+1.1);f.player.vibrate([50,30,90])
  Object.assign(b,{move:{name:'catch',at:t},pending:[{at:t+at,name:'catch',dir:'left',power:false,last:true,slap:true,kind:'swipe',damage}],queue:b.queue.filter(vow),chain:0,react:null,last:t,ready:t+m.wait,swift:t+m.wait,counter:t+1.6})
  b.player.vibrate([30,30,60]);f.snared=game.real;freeze(.1);slow(.3,.5);clang(false);tell('catch',{by:b.id,to:f.id})
}
// Промах: проваливается вперёд, закрыться не может, а соперник рядом успевает ответить.
function whiff(f,h){
  const b=other(f),t=game.time
  if(h.power||h.mini||h.toss||h.slap||stunned(f))return
  const long=h.light?miss.jab:miss.swipe
  daze(f,'miss',long);f.bare=t+long;f.ready=Math.max(f.ready,t+long);f.chain=0
  if(!stunned(b)&&gap()<ring.reach+miss.near)b.counter=Math.max(b.counter,t+miss.window)
}

/* ---------- удары ---------- */
function charge(f,points){
  if(full(f))return
  const had=sections(f)
  f.energy=test.tame?test.energy(f):Math.min(100,f.energy+Math.round(points*(f.rage?1.5:1)))
  if(full(f)){f.player.vibrate([60,36,60]);tone(523,.34,'triangle',1046,.15);tell('charged',{by:f.id})}
  else if(sections(f)>had){f.player.vibrate(30);tone(392*sections(f),.2,'triangle',523*sections(f),.12);tell('section',{by:f.id})}
}
// Начать приём. Урон придёт в момент касания, его считает connect.
function strike(f,dir,{power=false,mini=false,until=game.time+1}={}){
  // Ступень выбираем в ту секунду, когда приём выходит: пока просьба ждала, сила могла подрасти.
  if(game.phase!=='fight'||power&&!full(f)||mini&&!sections(f))return false
  if(mini&&full(f)){power=true;mini=false;dir='up'}
  else if(mini)mini=sections(f)
  const t=game.time,plain=!power&&!mini
  // Свайпы в разные стороны идут подряд, как провёл палец. Тот же удар и всё после сильного ждут.
  const next=plain&&f.chain&&f.chain<3&&dir!==f.dir
  if(t<(next?f.swift:f.ready)||stunned(f)){
    // Чуть поторопился: удар выйдет следом. Серию помним целиком, а вне её только последний свайп, иначе боец отстанет от пальца.
    if(!next||f.queue.length>1||f.queue[0]?.jab||f.queue[0]?.dir===f.dir)f.queue=f.queue.filter(vow)
    if(f.queue.length>1)f.queue.splice(f.queue.findIndex(q=>!vow(q)),1) // серии вводят быстрее, чем боец бьёт: старая уже не нужна
    f.queue.push({dir,power,mini,until})
    return false
  }
  if(plain&&f.item)return toss(f,dir)
  const own=facing(f,dir),side=own==='left'||own==='right'
  // Рывок вперёд, и сразу удар: с разбега больнее, а оттолкнулся от края — сразу сильный.
  const running=plain&&f.rush>t
  f.chain=running&&f.slung?3:plain&&t-f.last<1.7&&dir!==f.dir?f.chain%3+1:1
  const third=plain&&f.chain===3
  const name=power?f.hero:mini?f.hero+(mini===2?'Mid':'Mini'):own+(third?'3':'')
  const m=moves[name],weak=plain&&f.injury===(side?'Кисть':'Плечо'),counter=!power&&!mini&&f.counter>t
  const stale=plain&&recall(f,own,third?own:'')
  if(!plain)f.memory=[]
  Object.assign(f,{move:{name,at:t,skill:!plain},last:t,dir,ready:t+m.wait*(plain?.72:.86),swift:t+m.hits.at(-1)[0]+.13,counter:0,palm:0,rush:0})
  if(!f.cover)f.guard=0
  if(!m.far&&(power||m.near))f.lunge=t+Math.max(.5,m.hits[0][0]-.05)
  else if(!mini)stepIn(f)
  f.player.vibrate(power?95:mini?60:30)
  let sum=0
  const leak=mini?chip[mini===2?'mid':'mini']/m.hits.reduce((n,h)=>n+h[1],0):1/3 // какая доля урона проходит сквозь щит
  m.hits.forEach(([at,damage],i)=>{
    const last=i===m.hits.length-1,soft=Math.round((sum+damage)*leak)-Math.round(sum*leak) // soft — сколько супер снимет сквозь щит
    sum+=damage
    f.pending.push({at:t+at,from:t,n:i,name,dir:own,power,mini,far:m.far,last,kind:power?'power':'swipe',heavy:last&&!!m.big,weak,stale,running,counter:counter&&last,soft,
      damage:Math.max(1,damage-(weak?1+Number(third):0))+(counter&&last?5:running?rush.damage:0)})
  })
  if(plain){whoosh(m.big);return true}
  game.left=Math.max(game.left,m.dur) // не обрываем приём концом раунда
  if(mini){
    const text=profile(f)[mini===2?'mid':'mini'];f.energy=0;whoosh(true);tone(220,.3,'triangle',660,.12)
    if(m.prep){
      closeup(f,m.prep+.05,{text,small:true,call:m.call})
      // На «Ты меня уважаешь?» соперник отвечает, как в той истории.
      if(name==='pashaMini')game.pops.push({id:1-f.id,text:'Ну да…',kind:'cry',life:1,at:game.real+.42,n:game.pops.length})
    }
    game.act={f,move:f.move,till:t+m.hits.at(-1)[0],rate:m.rate??1}
    const {prep=0,cut=0,rate=1}=m,H=m.hits[0][0]
    game.act.hush=foley(name,s=>s,a=>a<cut?a*prep/cut:prep+.05+(a<H?(a-cut)*H/(H-cut):a)/rate)
    tell(mini===2?'mid':'mini',{by:f.id});return true
  }
  f.energy=0;f.supers++
  closeup(f,name==='voviko'?1.95:m.prep?m.prep+.1:Pult.settings.calm?.45:m.climb?.55:.85,{text:profile(f).title??profile(f).special})
  // Вовико просит ноутбук: просьбу надо успеть прочитать, поэтому пауза длиннее.
  if(name==='voviko'){game.cine.ask=['Привет, Клод!','Отъеби '+profile(other(f)).whom];for(let k=0;k<13;k++)tone(1500+k%3*220,.03,'square',1300,.03,.12+k*.08);tone(190,.12,'triangle',70,.2,1.29);for(const [k,hz] of [784,1047,1568].entries())tone(hz,.16,'triangle',hz,.09,1.36+k*.07)} // Enter и «Готово!»
  // Ира включает трек пальцем на телефоне: музыка идёт по часам картинки, удары стоят на её долях.
  if(name==='ira'){game.tune={f,at:game.real+TAP*(m.prep+.06)/m.prep-.075,move:f.move};riser()}
  tell('super',{by:f.id})
  // Соперник сам напросился: так её называть нельзя.
  if(name==='nastya'){
    pop(fighters[1-f.id],'МАНИКЮРЩИЦА!','word',730)
    for(let k=0;k<5;k++)tone(1500+k*330,.16,'triangle',2300+k*420,.06,.36+k*.055) // когти выросли, один за другим
    for(const d of [.8,.86])tone(3200,.22,'triangle',2500,.07,d) // и звякнули друг о друга
  }
  if(name==='albina'){pop(f,'Я НА МИНУТКУ!','word');rustle()}
  if(name==='dimos'){
    // Стойка грохнулась, кнопка, фейдер, скретч, нарастание. Бас вступает в момент попадания.
    tone(62,.4,'sine',34,.3,.32);tone(880,.14,'square',880,.07,.56);tone(1320,.14,'square',1320,.05,.6);tone(260,.18,'sawtooth',1300,.06,.76)
    for(let k=0;k<5;k++)tone(k%2?1500:420,.07,'sawtooth',k%2?420:1500,.08,.95+k*.075)
    tone(180,.42,'sawtooth',960,.08,1.34)
  }else tone(110,.8,'sawtooth',440,.1)
  roar(.8);return true
}
// Крупный план: бой почти стоит, а герой на картинке показывает, чем ударит.
function closeup(f,long,more){
  if(game.tune){game.tune=null;neverFake(false)} // Ира своё отыграла, теперь его выход
  game.cine={id:f.id,move:f.move,at:game.real,until:game.real+long,...more}
}
// Бросок вещи, которую подобрал: летит через всю арену. Закрыться или отскочить можно, как от обычного удара.
function toss(f,dir){
  const t=game.time,m=moves.toss,[at,damage]=m.hits[0],n=f.item
  Object.assign(f,{item:0,move:{name:'toss',at:t,item:n},last:t,dir,chain:0,ready:t+m.wait,swift:t+at+.13,counter:0,palm:0});if(!f.cover)f.guard=0
  f.pending.push({at:t+at,name:'toss',dir:'up',power:false,toss:n,last:true,kind:'swipe',heavy:true,damage})
  whoosh(true);f.player.vibrate(40);tell('toss',{by:f.id});return true
}
// Касание: быстрый удар без замаха, вдвое слабее свайпа.
function jab(f){
  const t=game.time
  if(game.phase!=='fight')return false
  if(t<f.swift&&t<f.ready||stunned(f)){
    if(!f.queue.length)f.queue.push({jab:true,until:t+.3})
    return false
  }
  // Касания подряд: ближней в голову, дальней в голову, ближней в живот.
  const stale=recall(f,'jab'),turn=(tail(f.memory,x=>x.kind==='jab')-1)%3,name=['jab','jab2','jab3'][turn]
  const m=moves[name],[at,damage]=m.hits[0]
  Object.assign(f,{move:{name,at:t},last:t,dir:'',chain:0,ready:t+m.wait,swift:t+.14,palm:0})
  f.pending.push({at:t+at,name,dir:['right','left','down'][turn],power:false,last:true,light:true,stale,kind:'swipe',damage})
  stepIn(f);whoosh(false);return true
}
// Два пальца вверх — главный супер, вниз — тот, на который хватает силы: мини, средний или главный.
function power(f,mini=false){
  if(game.phase!=='fight'||!(mini?sections(f):full(f)))return
  const foe=other(f)
  if(flying(foe))return deny(f,mini)
  // Жест уже закончен: свой удар обрываем, ждать супер не заставляем.
  f.pending=[];f.queue=[]
  const ask=mini?{mini:true}:{power:true},dir=mini?'right':'up',shut=stunned(f)
  if(!shut)f.ready=game.time
  if(shut||onstage(foe))f.queue=[{...ask,dir,asked:game.real,until:game.time+1.5}]
  else strike(f,dir,ask)
}
// Умения идут по очереди: пока одно на сцене, второе не начинается. Раньше шли оба сразу и ломали друг другу крупный план, фон, звук и вещи.
// Летит: удары ещё впереди, и просить своё рано.
const flying=f=>f.pending.some(p=>p.power||p.mini)
// Удары кончились, но боец ещё не вышел из приёма: просьбу уже принимаем, а сцену даём, когда он доиграет.
const onstage=f=>flying(f)||!!f.move?.skill&&game.time-f.move.at<moves[f.move.name].dur
// Рано: сила остаётся, телефон коротко отвечает «Подожди». Удар, с которого начался сам жест, отменяем, чтобы успеть закрыться.
function deny(f,mini){
  f.denied=game.real;f.player.vibrate([12,40,12])
  f.queue=f.queue.filter(vow)
  if([mini?'down':'up',mini?'down3':'up3'].includes(f.move?.name)&&f.pending.length&&game.time-f.move.at<.35)Object.assign(f,{pending:[],move:null,chain:0,ready:game.time,swift:game.time})
}
// Просьбы за один кадр разбираем вместе: нажали в один миг, кто первый, решает жребий, а не номер игрока.
const asks=[]
function turns(){
  const list=asks.splice(0);if(list.length>1&&Math.random()<.5)list.reverse()
  for(const {f,mini} of list)power(f,mini)
}
// Never Fake играет, пока идёт супер. Сорвали его или кончился раунд — трек гаснет.
function dance(){
  const q=game.tune;if(!q)return
  const live=['fight','knock'].includes(game.phase)&&q.f.move===q.move&&game.time-q.move.at<moves.ira.dur
  if(!live)game.tune=null
  if(!live||game.real>=q.at)neverFake(live)
}
// Рывок и удары, которые попросили чуть раньше времени.
function queued(f){
  const h=f.hop
  if(h&&(game.time>=h.until||!stunned(f)&&game.time>=f.dashed+.45)){f.hop=null;if(game.time<h.until)dash(f,h.way)}
  // Соперник ещё на сцене: обещанный супер дождётся конца, а обычные удары идут своим чередом.
  const wait=onstage(other(f));if(wait)for(const q of f.queue)if(vow(q))q.until=Math.max(q.until,game.time+.5)
  f.queue=f.queue.filter(q=>q.until>game.time)
  const q=f.queue.find(q=>!wait||!vow(q))
  if(!q||stunned(f)||game.time<(q.jab||!vow(q)&&f.chain&&f.chain<3&&q.dir!==f.dir?f.swift:f.ready))return
  f.queue.splice(f.queue.indexOf(q),1);q.jab?jab(f):strike(f,q.dir,q)
}
const avoids=f=>{
  const m=f.move&&moves[f.move.name],age=game.time-(f.move?.at??0)
  return !!m?.air&&age>m.air[0]&&age<m.air[1]
}
// Столько после сильного удара бойца нельзя оглушить снова: иначе серия за серией не дают ему ни ударить, ни отпустить супер.
const STEADY=1.4
// Кулак дошёл до цели: решаем, что это было — попадание, блок, парирование или промах.
function connect(f,h){
  const b=other(f),t=game.time,cancel=()=>{f.pending=f.pending.filter(p=>p.name!==h.name)}
  // Мини летит через всю арену. Увернуться можно рывком в последний миг.
  const flies=h.mini||h.toss||h.far
  if(flies&&t-b.dashed<.3){cancel();return dodge(b)}
  if(!flies&&gap()>ring.reach+(h.power||h.slap?.6:h.dir==='down'&&!h.light?.25:0)){
    if(!h.last){
      // Супер с другого края: первые удары приходят раньше, чем боец добежал. Их силу несёт следующий.
      const next=h.power&&f.pending.find(p=>p.power)
      if(next){next.damage+=h.damage;next.soft+=h.soft}
      return
    }
    // Уклон только там, где без рывка удар бы достал. Иначе рывок вдалеке приносил бы силу ни за что.
    if(t-b.dashed<.6&&Math.abs(f.x-b.from)<=ring.reach+ring.step)dodge(b)
    else if(!f.player.bot&&game.real-f.farAt>1.2){f.farAt=game.real;pop(f,'ДАЛЕКО!')}
    return whiff(f,h)
  }
  if(!h.power&&avoids(b)){
    cancel();pop(b,'МИМО!');tell('dodge',{by:b.id});return
  }
  if(h.soaked)return soak(f,h)
  // Ударили навстречу друг другу почти в один миг: сцепились. Не чаще раза за раунд и не с первых секунд.
  const q=b.pending[0],plain=x=>x.kind==='swipe'&&!x.light&&!x.mini&&!x.toss
  if(!game.clashed&&plain(h)&&q&&plain(q)&&q.at-t<clash.window&&game.left>1.5&&t-game.since>clash.after)return grapple()
  const palm=b.palm&&b.stamina>LEAST&&!busy(b)
  if(b.open<=t&&b.bare<=t&&(b.guard>t||palm)){
    if(h.power)return soak(f,h)
    // Парирование: палец лёг в последний миг и остался щитом. Кто только что бил или поднимал щит меньше 0,8 секунды назад,
    // тот просто закрылся: ритмом «положил, поднял» не парируют. Касание это или щит, телефон скажет чуть позже: тогда решит shield.
    const up=b.guard>t,from=up?b.guardAt:b.palm,early=t-from>.07&&t-from<=.22&&t-b.last>.45&&from-b.restedAt>.8
    const perfect=early&&(up||b.held),points=h.light?2:8
    // Мини и средний щит останавливает целиком, вместе с ударами, которые ещё в пути, но часть урона проходит. Насмерть сквозь щит не бьют.
    const through=h.mini&&!perfect?Math.min(b.hp-1,f.pending.reduce((n,p)=>n+(p.name===h.name?p.soft:0),h.soft)):0
    cancel();f.chain=0
    b.counter=t+1.4;daze(b,'block',.16);b.kick+=ahead(f)*(h.light?.5:1.6)
    if(perfect)parry(b,f,16)
    else{
      charge(b,points);b.player.vibrate(50)
      freeze(h.light?.02:.05);pop(b,'БЛОК');clang(false)
      if(through){b.hp-=through;pop(b,'−'+through,'hit');if(!early)worse(b)} // early: щит ещё может оказаться парированием и вернуть здоровье
      if(early)b.early={by:f,palm:b.palm,more:16-points,name:h.name,through}
    }
    // Сильный удар и удар с разбега отскакивают от щита: на миг сам открыт.
    if(!perfect&&(h.heavy||h.running)&&h.kind==='swipe'&&!h.mini&&!h.toss){f.bare=t+miss.swipe;f.ready=Math.max(f.ready,t+miss.swipe);f.kick-=ahead(f)*2}
    tell('block',{by:f.id,to:b.id,perfect,name:h.name});return
  }
  if(h.stale&&alert(b))return snatch(f,h)
  if(!h.power&&!h.mini)charge(f,h.light?2:8)
  land(f,h)
}
// Супер в щит: проходит только треть, боец стоит на ногах, но щит разбит. Насмерть сквозь щит не бьют.
function soak(f,h){
  const b=other(f),t=game.time,damage=Math.min(h.soft,b.hp-1),{last}=h
  if(h.name==='voviko')b.boxed=t
  b.hp-=damage;daze(b,'block',last?.3:.16);b.kick+=ahead(f)*(last?3:.8)
  if(!worse(b))b.player.vibrate(last?80:50)
  if(damage)pop(b,'−'+damage,'hit',under(b)&&838)
  freeze(last?.14:.05)
  impact(last?'heavy':'swipe')
  if(!last)for(const p of f.pending)if(p.power)p.soaked=true // первый удар супера пришёл в щит, значит и второй тоже
  if(last){b.stamina=0;b.counter=t+1.4;charge(b,8);pop(b,'БЛОК','say',under(b));clang(true);roar(.5)}
  tell('block',{by:f.id,to:b.id,perfect:false,name:h.name,power:true,last})
}
// Здоровье падает не только от ударов: ещё сквозь щит, об край и в сцепке. Травма и «На пределе» наступают от любого урона.
function maim(b,side=false){
  if(!b.hp||b.hp>55||b.injury)return false
  b.injury=side?'Кисть':'Плечо';b.player.vibrate([70,45,90]);pop(b,'ТРАВМА: '+b.injury.toUpperCase(),'red',under(b));return true
}
function rile(b){if(b.hp&&b.hp<=25&&!b.rage){b.rage=true;pop(b,'НА ПРЕДЕЛЕ!','red',under(b));tell('rage',{by:b.id})}}
// Вернёт true, если это травма: у неё своя вибрация.
const worse=b=>{const hurt=maim(b);rile(b);return hurt}
// Бутылка, баночка или трусики попали: до следующей соперник не успевает ни закрыться, ни отскочить.
const chained=(f,t)=>Math.max(.2,(f.pending[0]?.at??t)-t+.05)
function land(f,h){
  const b=other(f),t=game.time,side=h.dir==='left'||h.dir==='right'
  if(h.name==='voviko')b.boxed=t
  b.hp=Math.max(0,b.hp-h.damage);b.hit=t;b.heavy=h.power||h.heavy
  f.streak=t-f.streakAt<2.4?f.streak+1:1;f.streakAt=t;f.best=Math.max(f.best,f.streak);b.streak=0
  const armored=b.move&&t-b.move.at<moves[b.move.name].dur&&heroes.some(x=>[x.id,x.id+'Mid'].includes(b.move.name)) // средний и главный третьим ударом серии не сорвать
  const last=h.power&&h.last,big=h.heavy&&!h.power,stun=moves[h.name]?.stun??.6 // у каждого среднего супера своё: сколько соперник приходит в себя
  // Ещё летит от прошлого удара: обычный удар добавляет урон, но на землю раньше времени не ставит.
  const fly=b.react&&reacts[b.react.name]?.fly,aloft=fly&&t-b.react.at<fly&&!big&&!h.power&&b.hp>0
  const steady=b.steady>t&&!h.power&&b.hp>0
  if(big&&b.item){b.item=0;pop(b,'ВЫПАЛО!')}
  if(h.mini&&!h.last)b.bare=Math.max(b.bare,t+chained(f,t)) // первый удар мини или среднего дошёл: щит до следующего уже не поднять
  if(aloft);
  else if(steady){if(!armored&&!busy(b))b.react={name:h.dir,at:t}} // больно, но боя не прерывает
  else if(!armored||!b.hp){
    if(big||last)b.steady=t+STEADY
    daze(b,!b.hp?'fall':last?'super':h.power&&reacts[h.name+'Bass']?h.name+'Bass':big?(h.mini||h.kind==='swipe'?h.name:h.dir+'3'):h.dir,!b.hp?9:last?1.2:big?stun:h.power?.75:h.mini?chained(f,t):h.light?.05:.2)
    b.ready=Math.max(b.ready,t+(last?1.3:big?stun-.05:h.light?.05:.16))
    // Просьба о супере ждёт, пока боец придёт в себя: телефон уже написал «Супер!».
    if(h.power||big)Object.assign(b,{pending:[],queue:b.queue.filter(vow).map(q=>({...q,until:t+1.6})),move:null,chain:0,guard:0})
    // Каждый удар теснит соперника к краю арены.
    b.kick+=ahead(f)*(h.weak||h.mini?0:last?8.5:h.toss?3:big?5.5:h.running?3.4:h.light?.4:h.slap?1.6:1.1)
  }
  freeze(last?.24:big?.12:h.light?.025:.055)
  if(last&&b.hp)slow(.7,.32)
  if(big&&h.mini&&b.hp)slow(.5,.5) // задерживаемся на результате: облит, в дыму, с цветком на голове
  // Где у лица ценник, пластинка или сам соперник летит вверх, надписи внизу, как на главном супере.
  const low=h.power||big&&['nastyaMini','dimosMini','dimosMid'].includes(h.name)?838:0
  pop(b,'−'+h.damage,h.power?'super':big||h.counter?'heavy':'hit',low)
  if(h.name==='ira'&&!h.last)pop(b,'БУМ!','word',low)
  if(h.slap){pop(b,'ЛЕЩ!','word');tone(1500,.05,'square',420,.12);tone(700,.09,'triangle',160,.2);roar(.4)}
  if(h.counter)pop(f,'КОНТРА!','gold')
  else if(h.running)pop(f,h.heavy?border(f).off:'С РАЗБЕГА!','gold')
  if(h.weak)pop(f,'СЛАБО')
  if(big||last)pop(b,h.toss?things[h.toss-1].word:h.mini?({pashaMini:'ПЕЙ!',vovikoMini:'ШЛЁП!',dimosMini:'ДЗЫНЬ!',yanchikMini:'БАМ!',nastyaMini:'ПИП!',albinaMini:'ПШШШ!',iraMini:'МОКРО!',iraMid:'ДОКУРИЛА!',pashaMid:'С МОРКОВКОЙ!',dimosMid:'ПОДВЁЗ!',nastyaMid:'ФИНГАЛ!',vovikoMid:b.hero==='nastya'?'САМА СЕБЯ!':'НЕ ТРОГАЙ ЕГО!',albinaMid:'ТРУСИКИ!',yanchikMid:'ПЕЙ ДО ДНА!'})[h.name]:last?({dimos:'БАСЫ!',voviko:'ОШИБКА!',yanchik:'НА, НЮХАЙ!',nastya:'ПОД КОРЕНЬ!',albina:'КАБАНЫ!'}[h.name]??'БА-БАХ!'):words[h.dir],'word',low)
  if(!maim(b,side))b.player.vibrate(h.power?105:h.light?20:45)
  charge(b,h.light?1:4);rile(b)
  impact(h.power?'power':big?'heavy':h.light?'light':h.kind);if(big||last)roar(last?.9:.35)
  if(h.name==='dimos'){tone(165,.6,'triangle',last?41:55,.17);tone(110,.74,'sine',last?36:55,.2,.05)}
  if(h.name==='dimosMid'){clang(true);tone(900,.4,'sawtooth',520,.05,.1)}
  if(h.name==='voviko')for(const d of last?[0,.12,.24]:[0,.09])tone(last?330:494,.1,'square',last?262:494,.07,d) // гудок ошибки
  if(h.name==='up'&&f.hero==='voviko')tone(1760,.18,'triangle',1500,.07) // бутылкой: дзынь
  if(h.name==='albina')oink(h.n)
  if(['albinaMini','yanchikMid'].includes(h.name))shatter()
  if(h.name==='nastyaMini')for(const d of [0,.11])tone(1480,.09,'square',1480,.08,d)
  if(h.name==='yanchikMini'||h.toss&&things[h.toss-1].rings)clang(false)
  tell('hit',{by:f.id,to:b.id,name:h.name,n:h.n,from:h.from,toss:h.toss,dir:h.dir,power:h.power,heavy:big,light:h.light,running:h.running,last,damage:h.damage,kind:h.kind})
  if(!b.hp){
    game.phase='knock';game.victor=f;game.left=1.9;game.since=t;game.sinceReal=game.real
    slow(1.5,.28);pop(null,f.hp===100?'ИДЕАЛЬНО!':'НОКАУТ!','big');tell('knock',{by:f.id,to:b.id});roar(1)
    for(const x of fighters){x.pending=[];x.queue=[]}
    // Долетит до края: бьётся о вещь спиной и сползает по ней, см. slump в kraya.js.
    if(Math.min(ring.edge,ahead(f)*(b.x+b.kick/7))>corner)b.react.wall=true
  }
}

/* ---------- вещи на арене ---------- */
// На арену падает вещь: кто первый подошёл, тот поднял. Падает ближе к тому, кому хуже.
function pickups(){
  const t=game.time,[a,b]=fighters,{thing}=game
  if(!thing){
    if(t<game.dropAt||game.left<4||fighters.some(f=>f.item)||game.cine&&game.real<game.cine.until)return
    game.dropAt=t+drops.every+Math.random()*drops.spread
    const lead=Math.abs(a.hp-b.hp)<12?0:a.hp<b.hp?-.45:.45
    game.thing={n:game.stage+1,x:within((a.x+b.x)/2+lead+(Math.random()-.5)*.3,-3.4,3.4),at:t,until:t+drops.stay}
    tell('drop');tone(900,.3,'triangle',300,.1);return
  }
  if(t<thing.at+.45)return
  if(!thing.down){thing.down=true;impact('light');tell('landed')}
  if(t>thing.until)return void(game.thing=null)
  const near=fighters.filter(f=>!stunned(f)&&Math.abs(f.x-thing.x)<1.12&&!f.pending.some(p=>p.power)).sort((p,q)=>Math.abs(p.x-thing.x)-Math.abs(q.x-thing.x)||p.hp-q.hp)[0]
  if(!near)return
  near.item=thing.n;game.thing=null;pop(near,things[near.item-1].name.toUpperCase()+'!','gold');near.player.vibrate([20,30,50]);tone(520,.16,'triangle',1040,.13);tell('picked',{by:near.id})
}

/* ---------- сцепились ---------- */
// Оба упёрлись друг в друга: кто быстрее стучит пальцем, тот и отбросит другого. Время раунда на это не тратится.
function grapple(){
  game.phase='clash';game.clashed=true;game.thing=null;game.kept=game.left;game.left=clash.time
  game.grip={at:game.time,x:(fighters[0].x+fighters[1].x)/2,push:0}
  for(const f of fighters){
    Object.assign(f,{tugs:0,pending:[],queue:[],guard:0,cover:false,react:null,dazed:0,lunge:0,step:0,kick:0,vx:0,walk:0,chain:0,move:{name:'grip',at:game.time}})
    f.player.vibrate([60,40,60])
  }
  freeze(.12);clang(true);roar(.8);pop(null,'СЦЕПИЛИСЬ!','mode');tell('clash')
}
function tug(f){
  if(game.phase!=='clash'||game.time-game.grip.at<.25)return
  f.tugs++;f.player.vibrate(10);tone(220+f.tugs*18,.05,'triangle',260+f.tugs*18,.05);tell('tug',{by:f.id})
}
function wrestle(dt){
  const {grip}=game,[a,b]=fighters,lead=a.tugs-b.tugs
  grip.push+=(within(lead/clash.lead)-grip.push)*(1-Math.exp(-dt*9))
  const mid=within(grip.x+grip.push*.9,-ring.edge+clash.gap/2,ring.edge-clash.gap/2)
  a.x+=(mid-clash.gap/2-a.x)*(1-Math.exp(-dt*14));b.x+=(mid+clash.gap/2-b.x)*(1-Math.exp(-dt*14))
  if(Math.abs(lead)>=clash.lead)game.left=0
}
function release(){
  const [a,b]=fighters,t=game.time,w=a.tugs===b.tugs?null:a.tugs>b.tugs?a:b
  game.phase='fight';game.left=Math.max(1.2,game.kept);game.grip=null;game.parted=game.real
  for(const f of fighters){f.move=null;f.ready=t+.2;f.steady=t+1.6}
  freeze(.12);impact('heavy')
  if(!w){for(const f of fighters){daze(f,'block',.3);f.kick=-ahead(f)*5}pop(null,'НИЧЬЯ!','mode');return tell('parted',{})}
  const l=other(w),damage=Math.min(clash.damage,l.hp-1)
  w.move={name:'shove',at:t};l.hp-=damage;l.hit=t;l.heavy=true;l.item=0;daze(l,'super',1.2);l.ready=t+1.3;l.kick=ahead(w)*8.5;charge(w,14);charge(l,6)
  if(!worse(l))l.player.vibrate(90)
  if(damage)pop(l,'−'+damage,'super');pop(w,'СИЛЬНЕЕ!','gold');slow(.5,.35);roar(1);w.player.vibrate([30,30,60])
  tell('parted',{by:w.id,to:l.id})
}

/* ---------- рисунок ---------- */
// Фигура узнана: выбор сделан, сцена начнётся через миг.
function drawn(f,pick){
  game.pick=pick;f.pickedAt=game.real;game.left=SHOWN;f.note=null;f.player.vibrate([40,30,90]);tone(523,.34,'triangle',1046);roar(.4)
}
// Точки приходят кусками, в тысячных долях высоты телефона. Что за фигура, понимает сам телефон: gestures.js.
function sketch(f,m){
  if(game.phase!=='trace'||f!==game.victor||game.pick||game.time<game.starts||!Array.isArray(m.g))return
  if(m.start){f.ink=[];f.note=null}
  for(const p of m.g)if(f.ink.length<2000&&Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))f.ink.push(p)
  if(!m.end)return
  const pick=game.picks.find(p=>p.mark===m.is)
  if(pick)return drawn(f,pick)
  if(!m.is&&m.is!=='')return void(f.ink=[]) // просто задели
  f.note={text:m.is==='small'?'Крупнее!':'Не похоже, ещё раз',at:game.real}
  tone(130,.2,'triangle',75);f.player.vibrate([24,32,24])
}
// Руки компьютера.
const act={strike,jab,dash,drawn,tug,
  power(f,mini){asks.push({f,mini})},clear:f=>!onstage(other(f)), // просит супер на тех же правах, что и человек
  walk(f,v){f.want=v},hold(f,on){touch(f,on);f.held=on},
  wind(f){f.move={name:'windup',at:game.time};tone(700,.1,'triangle',1050,.12)}}

// Тест-меню. Приём, который ещё звучит, и запись из добивания при выходе замолкают.
const test=lab(game,{store:Pult.storage,reset,strike,jab,power,round,tone,whoosh,bell,beat,home:()=>hall.home(),
  hush(){game.act?.hush?.();game.act=null;if(game.tune){game.tune=null;neverFake(false)}cutFinale()}})
// До боя: меню и выбор. Там же решается, кто дерётся и где.
const hall=lobby(game,{test,store:Pult.storage,calm:Pult.settings.calm,fight:round,tell,tone,bell,whoosh})

/* ---------- телефоны ---------- */
// v — ползунок, r — правый палец: 0 поднят, 1 лежит, 2 держит блок. s — свайп, t — касание, d — рывок, u — оба вверх (1) или вниз (−1), g — рисунок, out — назад.
Pult.on('message',({player,data:m})=>{
  const f=find(player)
  if(!f||!m||typeof m!=='object'||!game.running)return
  f.heard=game.real
  if('v' in m&&game.test&&test.control(f,{}))return
  if('v' in m){f.want=Number.isFinite(m.v)?within(m.v):0;touch(f,!!m.r);f.held=m.r===2;return}
  if(m.g)return sketch(f,m)
  if(thaw)return // удар, который шёл сюда в миг паузы, после неё уже не нужен
  if(game.test&&test.control(f,m))return
  if(hall.has(game.phase))return hall.press(f,m.t?'ok':m.out?'back':m.s)
  if(game.phase==='clash'){if(m.t||m.s)tug(f);return}
  if(m.t&&game.real-game.parted<.6)return // ещё стучит по привычке: это не быстрые удары
  if(m.s)f.palm=0 // палец уже повёл: это удар, а не щит
  if(m.d)dash(f,m.d<0?-1:1)
  else if(m.u)asks.push({f,mini:m.u<0})
  else if(m.t)jab(f)
  else if(Object.hasOwn(words,m.s))strike(f,m.s)
})
// То, что телефон успел послать до паузы, PALY отдаёт после неё: первый кадр это стирает, иначе боец побежит сам.
let thaw=false
Pult.on('pause',()=>{thaw=true;fighters.forEach(loose)})
Pult.on('leave',()=>finish(true))
Pult.on('start',()=>{game.running=true;beat(0);announce(game,'start')})
fighters.forEach(f=>{reset(f);show(f)})
prepare(game);render(game)
// Проверка гоняет время пачками по несколько шагов за кадр, рисовать хватает последний.
let waiting=false
function draw(){
  if(waiting)return
  waiting=true
  queueMicrotask(()=>{waiting=false;render(game)})
}
Pult.loop(raw=>{
  if(game.phase==='end')return
  // Время стоит, но картинка могла измениться: догрузился шрифт, окно стало другим.
  if(!game.running||!raw)return draw()
  if(thaw){thaw=false;game.go++;fighters.forEach(loose)}
  turns()
  game.real+=raw;game.lag+=(raw-game.lag)*.03
  const dt=raw*pace()
  game.time+=dt;game.left-=dt
  const time=game.time
  hall.step();dance()
  rainfall(stages[game.stage].rain&&game.phase!=='pick') // бойцов выбирают в студии, там сухо
  // Телефон замолчал с пальцем на ползунке: дальше сам не идёт.
  for(const f of fighters){
    if(!f.player.bot&&game.real-f.heard>.7)loose(f)
    if(f.note&&game.real-f.note.at>.8){f.note=null;f.ink=[]}
  }
  test.step(raw)
  if(dt&&['fight','knock','trace','result'].includes(game.phase))walking(dt)
  if(dt&&game.phase==='clash')wrestle(dt)
  if(dt&&game.phase==='result'&&game.fatal)perform()
  if(dt&&game.phase==='fight')pickups()
  while(game.phase==='fight'){
    // Касания обоих бойцов разбираем по порядку времени. Пришли в один миг: чей первый, решает жребий, а не номер игрока.
    const lot=Math.random()-.5,next=fighters.filter(f=>f.pending[0]?.at<=time).sort((a,b)=>a.pending[0].at-b.pending[0].at||lot)[0]
    if(!next)break
    connect(next,next.pending.shift())
  }
  if(game.left<=0&&!test.over()){
    switch(game.phase){
      case 'menu':case 'pick':case 'select':hall.timeout();break
      case 'intro':begin();break
      case 'fight':timeout();break
      case 'clash':release();break
      case 'knock':settle(game.victor,'Нокаут');break
      case 'result':if(game.over)return finish();round();break
      case 'trace':game.pick?result(game.victor,game.pick.name,game.pick.kind):result(game.victor,game.reason)
    }
  }
  if((solo&&!test.tame||test.watch)&&dt&&['fight','trace','clash'].includes(game.phase))think(game,fighters[1],dt,act)
  if(test.watch&&dt&&['fight','trace','clash'].includes(game.phase))think(game,fighters[0],dt,act)
  if(game.phase==='fight'&&dt){
    fighters.forEach(f=>shield(f,dt))
    // Два обещанных супера созрели в одном кадре: первым выходит тот, кого попросили раньше, а если и тут поровну, решает жребий.
    const [a,b]=fighters.map(f=>f.queue[0]?.asked??0),second=a&&b&&(a-b||Math.random()-.5)>0
    for(const f of second?[...fighters].reverse():fighters)queued(f)
  }
  for(const f of fighters)f.barred=flying(other(f))
  fighters.forEach(show)
  draw()
})
loadTrack();loadTapes();Pult.ready();warm()
