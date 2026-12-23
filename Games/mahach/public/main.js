import {stages,modes,durations,combos,figures,words,heroes,profile,ring,ahead,facing} from './rules.js'
import {moves} from './moves.js'
import {tone,impact,bell,ending,whoosh,clang,roar,beat,rainfall} from './sound.js'
import {prepare,render} from './scene.js'
import {pairUp,think,levels} from './bot.js'
import {lobby} from './lobby.js'
import {announce,warm} from './announcer.js'

// Один телефон — второй боец за компьютером. Состав решается при загрузке и до конца матча не меняется.
const crew=pairUp(Pult.players),solo=!!crew[1].bot
const fighters=crew.map((player,id)=>({player,id,wins:0,best:0,supers:0,hero:heroes[id].id,locked:false}))
// time — часы боя: на ударах они замирают и замедляются. real идёт всегда, по нему живут камера и надписи.
// openedAt — когда открылся экран, по нему идёт шторка между экранами. page, row и pageAt — страница и строка меню.
// victor — кто послал соперника в нокаут: раунд уже его, и добивает только он. go растёт после каждой паузы.
const game={fighters,round:0,phase:'menu',page:'home',row:'ok',openedAt:-9,pageAt:-9,time:0,real:0,left:25,stage:0,mode:'',running:false,
  solo,level:0,events:[],pops:[],stop:0,slow:0,rate:1,cine:null,lag:.016,victor:null,go:0}
// Уровень соперника помним между матчами.
if(solo){const saved=Pult.storage.get('level',0);if(Number.isInteger(saved)&&levels[saved])game.level=saved}
const find=p=>fighters.find(f=>f.player.id===p.id)
const other=f=>fighters[1-f.id]
const full=f=>f.energy===100
const within=(v,a=-1,b=1)=>Math.max(a,Math.min(b,v))
const home=f=>-ahead(f)*ring.home
const gap=()=>fighters[1].x-fighters[0].x

/* ---------- часы и события для картинки ---------- */
const freeze=seconds=>{game.stop=Math.max(game.stop,game.real+seconds)}
const slow=(seconds,rate)=>{game.slow=game.real+seconds;game.rate=rate}
function pace(){
  if(game.cine&&game.real<game.cine.until)return .05
  if(game.real<game.stop)return 0
  return game.real<game.slow?game.rate:1
}
const tell=(type,data)=>{game.events.push({type,...data});if(game.events.length>60)game.events.shift();announce(game,type,data)}
function pop(f,str,kind='say'){
  game.pops=game.pops.filter(p=>game.real-p.at<1.6)
  game.pops.push({id:f?f.id:-1,text:str,kind,at:game.real,n:game.pops.length})
}

/* ---------- что видно на телефоне ---------- */
// На весь матч одна страница, phone.html: пальцы могут лежать на ней, пока меняются отрезки и раунды.
const resting=(mark,title,text='')=>({kind:'wait',right:{mark,title,text,state:'rest'}})
function view(f){
  const {phase,round}=game
  if(hall.has(phase))return hall.view(f)
  if(phase==='trace'){
    if(game.victor&&f!==game.victor)return resting('wait','Смотри на экран',(solo?'Компьютер':'Соперник')+' рисует фаталити')
    if(game.time<f.wakes)return game.time>=game.starts&&late(f)?resting(game.figure,'Поднимаешься','Ещё чуть-чуть'):resting(game.figure,'Приготовься','Эту фигуру рисуй пальцем')
    if(!f.drawn)return {kind:'draw',go:game.go,right:{mark:game.figure,title:f.note?.text??'Нарисуй',text:'Где угодно, одним росчерком'}}
    return {kind:'menu',right:{mark:'seq',text:'Повтори свайпами'},seq:f.seq,at:f.cursor}
  }
  if(phase==='result'){
    const w=game.winner
    return resting(w===f?'check':'wait',!w?'Ничья':w===f?'Раунд твой!':'Раунд за соперником',round===3?'Матч окончен':'Дальше раунд '+(round+1))
  }
  if(phase!=='intro'&&phase!=='fight')return resting('wait','Смотри на экран')
  const keys=game.mode==='keys',sides=f.injury==='Кисть',ready=full(f)
  const right=keys?{mark:'seq'}:
    f.injury?{mark:'swipe',title:'Удары',text:sides?'Вбок слабее':'Вверх и вниз слабее',dim:sides?['left','right']:['up','down']}:
    {mark:'swipe',title:'Удары',text:'Касание: быстрый удар. Держи: блок'}
  // Сила полна: половина телефона светлеет, это заметно краем глаза.
  if(ready){right.title='Супер';right.text='Оба пальца вверх';right.state='ready';if(!keys)right.mark='up'}
  return {kind:'fight',left:{mark:'move',title:'Ходьба',text:'Коротко смахни: рывок'},right,face:ahead(f),super:ready,shield:f.cover,...keys&&{seq:f.seq,at:f.cursor}}
}
const show=f=>{if(!f.player.bot)f.player.pad({type:'page',key:'pult',early:true,data:{color:f.player.color,...view(f)}})}

/* ---------- раунды ---------- */
function combo(f){
  f.seq=combos[(f.pattern++ + game.round+game.stage)%combos.length]
  f.cursor=0
}
const loose=f=>Object.assign(f,{want:0,down:false,held:false,palm:0,cover:false}) // пальцев на телефоне нет
function reset(f){
  loose(f)
  Object.assign(f,{hp:100,energy:0,injury:'',guard:0,guardAt:-9,early:null,stamina:1,spent:false,restedAt:-9,ready:0,swift:0,dazed:0,chain:0,last:-5,hit:-5,dir:'',
    move:null,react:null,pending:[],queue:[],counter:0,streak:0,streakAt:-5,rage:false,cursor:0,seq:[],pattern:0,error:-1,drawn:false,ink:[],note:null,wakes:0,
    steady:0,open:0,x:home(f),vx:0,kick:0,walk:0,gait:0,lunge:0,step:0,dashed:-9,hop:null,farAt:-9,heard:game.real})
}
function round(){
  game.round++;game.beat=0;game.winner=game.victor=null;game.phase='intro';game.left=2.3;game.fatal=false
  game.cine=null;game.since=game.time;game.sinceReal=game.openedAt=game.real
  const pair=game.round%2?['swipe','keys']:['keys','swipe']
  game.order=[0,1,0,1,0].map(n=>pair[n]);game.mode=pair[0]
  // Пальцы уже могут лежать на телефоне: их не сбрасываем.
  for(const f of fighters){const {want,down,held}=f;reset(f);Object.assign(f,{want,down,held});combo(f);f.player.vibrate([27,47,27])}
  tell('intro');beat(game.round)
}
function begin(){
  game.beat=-1;game.phase='fight';nextMode()
  pop(null,'БОЙ!','big');roar(.5)
}
function nextMode(){
  if(++game.beat===game.order.length)return duel()
  game.mode=game.order[game.beat]
  game.left=durations[game.mode];game.changed=game.time;game.changedReal=game.real
  for(const f of fighters){
    f.counter=0;f.ready=Math.min(f.ready,game.time+.3);f.chain=0;f.last=-5;f.queue=f.queue.filter(q=>q.power)
    if(game.beat)combo(f);f.player.vibrate([27,47,27]) // стрелки первого отрезка уже показали на заставке раунда
  }
  if(game.beat)pop(null,modes[game.mode].title.toUpperCase()+'!','mode')
  tell('mode');bell()
}
function finish(left){
  if(game.phase==='end')return
  game.phase='end';rainfall(false) // дождь стихает, пока появляются итоги
  if(solo){
    const [me,foe]=fighters,d=me.wins-foe.wins,score=me.wins+':'+foe.wins
    const how=left?{title:'Матч прерван',win:false}:d>0?{title:'Победа над компьютером!',win:true}:d<0?{title:'Победил компьютер',win:false}:{title:'Ничья с компьютером'}
    return Pult.finish({...how,text:'Уровень: '+levels[game.level].name.toLowerCase(),
      stats:[{label:'Раунды',value:score},{label:'Лучшая серия',value:me.best},{label:'Суперудары',value:me.supers}]})
  }
  const gone=left&&{title:'Соперник вышел',text:'Нажмите «Ещё раз», и соперником станет компьютер'}
  Pult.finish({...gone,scores:Pult.players.map(player=>({player,score:find(player).wins})),unit:['раунд','раунда','раундов']})
}
// Бой окончен: всё, что было в воздухе, отменяется.
const calmDown=f=>Object.assign(f,{guard:0,cover:false,energy:0,pending:[],queue:[],move:null,react:null,dazed:0,lunge:0,step:0,last:-5,hit:-5})
function result(w,reason,fatal=false){
  game.phase='result';game.left=fatal?4.6:4;game.span=game.left;game.winner=w;game.reason=reason;game.fatal=fatal;game.mode=''
  game.since=game.time;game.sinceReal=game.real;game.cine=null
  if(w)w.wins++
  fighters.forEach(calmDown)
  if(w&&!fatal)other(w).react={name:'fall',at:game.time}
  tell('result',{fatal,by:w?.id})
  if(fatal){
    w.move={name:'right3',at:game.time};pop(null,reason.toUpperCase(),'big')
    ending(game.stage);w.player.vibrate([80,70,120]);roar(1)
  }else{bell();if(w)roar(.7)}
}
// Фаталити: сначала видно, что рисовать. После нокаута рисует только победитель, проигравший уже ничего не может.
// Вышло время, а на ногах оба: рисуют наперегонки, и у кого меньше здоровья, тот ещё поднимается и начинает позже.
const READY=1.1,RISE=2
const late=f=>f.wakes>game.starts+.05
function duel(){
  const {victor}=game
  game.phase='trace';game.mode='';game.span=victor?10:15;game.left=game.span+READY;game.figure=figures[game.round-1];game.cine=null
  game.since=game.time;game.sinceReal=game.real;game.starts=game.time+READY
  for(const f of fighters){
    calmDown(f)
    Object.assign(f,{drawn:false,ink:[],note:null,cursor:0,error:-1,seq:stages[game.stage].seq,
      wakes:victor?f===victor?game.starts:Infinity:game.starts+RISE*Math.max(0,other(f).hp-f.hp)/100})
    if(f.wakes<Infinity)f.player.vibrate([60,60,60])
  }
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
    const go=phase==='trace'||phase==='result'?within((home(f)-f.x)*2.4):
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
}
// Кто уже отскочил рывком, за тем не шагаем: рывок назад должен спасать.
const stepIn=f=>{if(gap()<ring.reach+ring.step&&game.time-other(f).dashed>.6)f.step=game.time+.2}
function dash(f,way){
  if(game.phase!=='fight')return
  // Просят, пока боец оглушён или ещё не остановился: рывок выйдет сам, если ждать недолго.
  if(game.time<f.dashed+.45||stunned(f))return void(f.hop={way,until:game.time+.35})
  f.hop=null;f.dashed=game.time;if(way*ahead(f)<0)other(f).step=0;f.kick=way*9.5;whoosh(false);tell('dash',{by:f.id,way});f.player.vibrate(20)
}

/* ---------- блок ---------- */
// Держит палец — держит щит. Щита хватает на 1,6 секунды, потом палец нужно поднять и положить снова.
const LEAST=.12
function shield(f,dt){
  const t=game.time,open=busy(f)||f.open>t // пока идёт свой удар или тебя парировали, щита нет, и показывать его нельзя
  if(f.palm&&!f.held&&t-f.palm>.3)f.palm=0 // лежит, но не держит: палец ползёт, это не блок
  if(f.held&&!f.spent&&!f.cover&&!open){
    if(f.stamina>LEAST){
      f.cover=true;f.guardAt=f.palm;tone(290,.12,'triangle') // остался лежать после своего удара: palm 0, такой щит не парирует
      // Удар пришёл, пока телефон решал, щит это или касание. Щит: закрылись вовремя.
      const e=f.early;f.early=null
      if(e&&e.palm===f.palm){Object.assign(e.by,{pending:e.by.pending.filter(p=>p.power),chain:0});game.pops=game.pops.filter(p=>p.id!==f.id||p.text!=='БЛОК');parry(f,e.by,e.more);tell('block',{by:e.by.id,to:f.id,perfect:true,name:e.name})}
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

/* ---------- удары ---------- */
function charge(f,points){
  if(full(f))return
  f.energy=Math.min(100,f.energy+Math.round(points*(f.rage?1.5:1)))
  if(full(f)){f.player.vibrate([60,36,60]);tone(523,.34,'triangle',1046,.15);tell('charged',{by:f.id})}
}
// Начать приём. Урон придёт в момент касания, его считает connect.
function strike(f,dir,{power=false,combo=false,until=game.time+1}={}){
  const t=game.time
  if(game.phase!=='fight'||power&&!full(f))return false
  // Свайпы в разные стороны идут подряд, как провёл палец. Тот же удар и всё после сильного ждут.
  const next=!power&&!combo&&f.chain&&f.chain<3&&dir!==f.dir
  if(t<(next?f.swift:f.ready)||stunned(f)){
    // Чуть поторопился: удар выйдет следом. Серию помним целиком, а вне её только последний свайп, иначе боец отстанет от пальца.
    if(!next||f.queue.length>1||f.queue[0]?.jab||f.queue[0]?.dir===f.dir)f.queue=f.queue.filter(q=>q.power||q.combo)
    if(f.queue.length>1)f.queue.splice(f.queue.findIndex(q=>!q.power),1) // серии вводят быстрее, чем боец бьёт: старая уже не нужна
    f.queue.push({dir,power,combo,until})
    return false
  }
  const own=facing(f,dir),side=own==='left'||own==='right'
  f.chain=!power&&!combo&&t-f.last<1.7&&dir!==f.dir?f.chain%3+1:1
  const third=!power&&!combo&&f.chain===3
  const name=power?f.hero:combo?'flurry'+({up:'U',left:'L'}[own]??'R'):own+(third?'3':'')
  const m=moves[name],weak=!power&&!combo&&f.injury===(side?'Кисть':'Плечо'),counter=!power&&f.counter>t
  Object.assign(f,{move:{name,at:t},last:t,dir,ready:t+m.wait*(power||combo?.86:.72),swift:t+m.hits.at(-1)[0]+.13,counter:0,palm:0})
  if(!f.cover)f.guard=0
  if(power||combo)f.lunge=t+Math.max(.5,m.hits[0][0]-.05)
  else stepIn(f)
  f.player.vibrate(power?95:30)
  let sum=0
  m.hits.forEach(([at,damage],i)=>{
    const last=i===m.hits.length-1,soft=Math.round((sum+damage)/3)-Math.round(sum/3) // soft — сколько супер снимет сквозь щит
    sum+=damage
    f.pending.push({at:t+at,name,dir:own,power,last,kind:power?'power':combo?'keys':'swipe',heavy:last&&!!m.big,weak,counter:counter&&last,soft,
      damage:Math.max(1,damage-(weak?1+Number(third):0))+(counter&&last?5:0)})
  })
  if(!power){whoosh(m.big);return true}
  f.energy=0;f.supers++
  game.left=Math.max(game.left,m.dur) // не обрываем приём сменой отрезка
  game.cine={id:f.id,at:game.real,until:game.real+(Pult.settings.calm?.45:m.climb?.55:.85),text:profile(f).special}
  tell('super',{by:f.id})
  if(name==='dimos'){
    // Три восьмых под темп вступления, затем бас в момент попадания.
    for(const [j,hz] of [220,330,440].entries())tone(hz,.2,'triangle',hz*1.03,.15,j*.21)
  }else tone(110,.8,'sawtooth',440,.1)
  roar(.8);return true
}
// Касание: быстрый удар без замаха, вдвое слабее свайпа.
function jab(f){
  const t=game.time
  if(game.phase!=='fight')return false
  if(t<f.swift&&t<f.ready||stunned(f)){
    if(!f.queue.length)f.queue.push({jab:true,until:t+.3})
    return false
  }
  const m=moves.jab,[at,damage]=m.hits[0]
  Object.assign(f,{move:{name:'jab',at:t},last:t,dir:'',chain:0,ready:t+m.wait,swift:t+.14,palm:0})
  f.pending.push({at:t+at,name:'jab',dir:'right',power:false,last:true,light:true,kind:'swipe',damage})
  stepIn(f);whoosh(false);return true
}
function power(f){
  if(game.phase!=='fight'||!full(f))return
  // Жест уже закончен: свой удар обрываем, ждать супер не заставляем.
  f.pending=[];f.queue=[]
  if(stunned(f))f.queue=[{power:true,dir:'up',until:game.time+1.5}]
  else{f.ready=game.time;strike(f,'up',{power:true})}
}
// Рывок и удары, которые попросили чуть раньше времени.
function queued(f){
  const h=f.hop
  if(h&&(game.time>=h.until||!stunned(f)&&game.time>=f.dashed+.45)){f.hop=null;if(game.time<h.until)dash(f,h.way)}
  while(f.queue[0]?.until<=game.time)f.queue.shift()
  const q=f.queue[0]
  if(!q||stunned(f)||game.time<(q.jab||!q.power&&!q.combo&&f.chain&&f.chain<3&&q.dir!==f.dir?f.swift:f.ready))return
  f.queue.shift();q.jab?jab(f):strike(f,q.dir,q)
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
  if(gap()>ring.reach+(h.power?.6:h.dir==='down'?.25:0)){
    if(!h.last){
      // Супер с другого края: первые удары приходят раньше, чем боец добежал. Их силу несёт следующий.
      const next=h.power&&f.pending.find(p=>p.power)
      if(next){next.damage+=h.damage;next.soft+=h.soft}
      return
    }
    if(t-b.dashed<.6){pop(b,'МИМО!');tell('dodge',{by:b.id})}
    else if(!f.player.bot&&game.real-f.farAt>1.2){f.farAt=game.real;pop(f,'ДАЛЕКО!')}
    return
  }
  // Паша на заборе почти секунду: супер, начатый после его супера, под ним пролетает. Кто начал первым, тот и попал.
  const climbs=h.power&&b.move&&moves[b.move.name].climb&&b.pending.some(p=>p.power&&!p.last)&&f.move&&b.move.at<=f.move.at
  if(climbs||!h.power&&avoids(b)){
    cancel();pop(b,'МИМО!');tell('dodge',{by:b.id});return
  }
  if(h.soaked)return soak(f,h)
  const palm=b.palm&&b.stamina>LEAST&&!busy(b)
  if(b.open<=t&&(b.guard>t||palm)){
    if(h.power)return soak(f,h)
    // Парирование: палец лёг в последний миг и остался щитом. Кто только что бил или поднимал щит меньше 0,8 секунды назад,
    // тот просто закрылся: ритмом «положил, поднял» не парируют. Касание это или щит, телефон скажет чуть позже: тогда решит shield.
    const up=b.guard>t,from=up?b.guardAt:b.palm,early=t-from>.07&&t-from<=.22&&t-b.last>.45&&from-b.restedAt>.8
    const perfect=early&&(up||b.held),points=h.light?2:8
    cancel();f.chain=0
    b.counter=t+1.4;daze(b,'block',.16);b.kick+=ahead(f)*(h.light?.5:1.6)
    if(perfect)parry(b,f,16)
    else{
      charge(b,points);b.player.vibrate(50)
      freeze(h.light?.02:.05);pop(b,'БЛОК');clang(false)
      if(early)b.early={by:f,palm:b.palm,more:16-points,name:h.name}
    }
    tell('block',{by:f.id,to:b.id,perfect,name:h.name});return
  }
  if(!h.power)charge(f,h.light?2:h.kind==='keys'?(h.last?12:3):8)
  land(f,h)
}
// Супер в щит: проходит только треть, боец стоит на ногах, но щит разбит. Насмерть сквозь щит не бьют.
function soak(f,h){
  const b=other(f),t=game.time,damage=Math.min(h.soft,b.hp-1),{last}=h
  b.hp-=damage;daze(b,'block',last?.3:.16);b.kick+=ahead(f)*(last?3:.8)
  if(damage)pop(b,'−'+damage,'hit')
  freeze(last?.14:.05);b.player.vibrate(last?80:50);impact(last?'heavy':'swipe')
  if(!last)for(const p of f.pending)if(p.power)p.soaked=true // первый удар супера пришёл в щит, значит и второй тоже
  if(last){b.stamina=0;b.counter=t+1.4;charge(b,8);pop(b,'БЛОК');clang(true);roar(.5)}
  tell('block',{by:f.id,to:b.id,perfect:false,name:h.name,power:true,last})
}
function land(f,h){
  const b=other(f),t=game.time,side=h.dir==='left'||h.dir==='right'
  b.hp=Math.max(0,b.hp-h.damage);b.hit=t;b.heavy=h.power||h.heavy
  f.streak=t-f.streakAt<2.4?f.streak+1:1;f.streakAt=t;f.best=Math.max(f.best,f.streak);b.streak=0
  const armored=b.move&&t-b.move.at<moves[b.move.name].dur&&heroes.some(x=>x.id===b.move.name)
  const last=h.power&&h.last,big=h.heavy&&!h.power
  const steady=b.steady>t&&!h.power&&b.hp>0
  if(steady){if(!armored&&!busy(b))b.react={name:h.dir,at:t}} // больно, но боя не прерывает
  else if(!armored||h.power||!b.hp){
    if(big||last)b.steady=t+STEADY
    daze(b,!b.hp?'fall':last?'super':big?(h.kind==='swipe'?h.name:h.dir+'3'):h.dir,!b.hp?9:last?1.2:big?.6:h.power?.75:h.light?.05:.2)
    b.ready=Math.max(b.ready,t+(last?1.3:big?.55:h.light?.05:.16))
    // Чужой супер сорвал свой: сила за удары, которые не успели дойти, возвращается.
    if(h.power)b.energy=Math.max(b.energy,Math.round(b.pending.reduce((sum,p)=>sum+(p.power?p.damage:0),0)/.18))
    // Просьба о супере ждёт, пока боец придёт в себя: телефон уже написал «Супер!».
    if(h.power||big)Object.assign(b,{pending:[],queue:b.queue.filter(q=>q.power).map(q=>({...q,until:t+1.6})),move:null,chain:0,guard:0})
    // Каждый удар теснит соперника к краю арены.
    b.kick+=ahead(f)*(h.weak?0:last?6.5:big?4:h.light?.4:1.1)
  }
  freeze(last?.24:big?.12:h.light?.025:.055)
  if(last&&b.hp)slow(.7,.32)
  pop(b,'−'+h.damage,h.power?'super':big||h.counter?'heavy':'hit')
  if(h.counter)pop(f,'КОНТРА!','gold')
  if(h.weak)pop(f,'СЛАБО')
  if(big||last)pop(b,last?(h.name==='dimos'?'ДРОП!':'БА-БАХ!'):words[h.dir],'word')
  if(b.hp&&b.hp<=55&&!b.injury){
    b.injury=side?'Кисть':'Плечо';b.player.vibrate([70,45,90]);pop(b,'ТРАВМА: '+b.injury.toUpperCase(),'red')
  }else b.player.vibrate(h.power?105:h.light?20:45)
  charge(b,h.light?1:4)
  if(b.hp&&b.hp<=25&&!b.rage){b.rage=true;pop(b,'НА ПРЕДЕЛЕ!','red');tell('rage',{by:b.id})}
  impact(h.power?'power':big?'heavy':h.light?'light':h.kind);if(big||last)roar(last?.9:.35)
  if(h.name==='dimos'){tone(165,.6,'triangle',55,.17);tone(110,.74,'sine',55,.17,.08)}
  tell('hit',{by:f.id,to:b.id,name:h.name,dir:h.dir,power:h.power,heavy:big,light:h.light,last,damage:h.damage,kind:h.kind})
  if(!b.hp){
    game.phase='knock';game.victor=f;game.left=1.9;game.since=t;game.sinceReal=game.real
    slow(1.5,.28);pop(null,f.hp===100?'ИДЕАЛЬНО!':'НОКАУТ!','big');tell('knock',{by:f.id,to:b.id});roar(1)
    for(const x of fighters){x.pending=[];x.queue=[]}
  }
}

/* ---------- стрелки и рисунок ---------- */
function arrow(f,dir,back=false){
  const t=game.time,need=f.seq[f.cursor],duel=game.phase==='trace'
  // Палец просто вернулся на место, вёл его ещё в прошлом отрезке или оба идут вверх на супер: это не ошибка.
  if(dir!==need&&(back||full(f)&&dir==='up'))return
  if(t<f.error+.25||!duel&&t-game.changed<.35)return
  if(dir!==need){
    f.cursor=0;f.error=t;f.player.vibrate([24,32,24]);tone(130,.17,'triangle',75);return
  }
  f.cursor++;tone(350+f.cursor*118,.17)
  if(duel){if(f.cursor===3)result(f,stages[game.stage].fatal,true);return}
  if(f.cursor<3){if(t>=f.ready)f.move={name:f.cursor===1?'feint':'feint2',at:t};return}
  strike(f,dir,{combo:true});combo(f)
}
function drawn(f){
  f.drawn=true;f.cursor=0;f.note=null;f.player.vibrate([40,30,90]);tone(523,.34,'triangle',1046);roar(.4)
}
// Точки приходят кусками, в тысячных долях высоты телефона. Что за фигура, понимает сам телефон: gestures.js.
function sketch(f,m){
  if(game.phase!=='trace'||f.drawn||game.time<f.wakes||!Array.isArray(m.g))return
  if(m.start){f.ink=[];f.note=null}
  for(const p of m.g)if(f.ink.length<2000&&Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))f.ink.push(p)
  if(!m.end)return
  if(m.is===game.figure)return drawn(f)
  if(!m.is&&m.is!=='')return void(f.ink=[]) // просто задели
  f.note={text:m.is==='small'?'Крупнее!':'Не похоже, ещё раз',at:game.real}
  tone(130,.2,'triangle',75);f.player.vibrate([24,32,24])
}
// Руки компьютера.
const act={strike,jab,dash,power,arrow,drawn,
  walk(f,v){f.want=v},hold(f,on){touch(f,on);f.held=on},
  wind(f){f.move={name:'windup',at:game.time};tone(700,.1,'triangle',1050,.12)}}

// До боя: меню и выбор. Там же решается, кто дерётся и где.
const hall=lobby(game,{store:Pult.storage,calm:Pult.settings.calm,fight:round,tell,tone,bell,whoosh})

/* ---------- телефоны ---------- */
// v — ползунок, r — правый палец: 0 поднят, 1 лежит, 2 держит блок. s — свайп, t — касание, d — рывок, u — оба вверх, g — рисунок, out — назад.
Pult.on('message',({player,data:m})=>{
  const f=find(player)
  if(!f||!m||typeof m!=='object'||!game.running)return
  f.heard=game.real
  if('v' in m){f.want=Number.isFinite(m.v)?within(m.v):0;touch(f,!!m.r);f.held=m.r===2;return}
  if(m.g)return sketch(f,m)
  if(thaw)return // удар, который шёл сюда в миг паузы, после неё уже не нужен
  if(hall.has(game.phase))return hall.press(f,m.t?'ok':m.out?'back':m.s)
  if(m.s)f.palm=0 // палец уже повёл: это удар, а не щит
  if(m.d)dash(f,m.d<0?-1:1)
  else if(m.u)power(f)
  else if(m.t)jab(f)
  else if(Object.hasOwn(words,m.s)){
    if(game.phase==='fight'?game.mode==='keys':game.phase==='trace'&&f.drawn)arrow(f,m.s,!!m.back)
    else if(!m.back)strike(f,m.s)
  }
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
  game.real+=raw;game.lag+=(raw-game.lag)*.03
  const dt=raw*pace()
  game.time+=dt;game.left-=dt
  const time=game.time
  hall.step()
  rainfall(stages[game.stage].rain&&game.phase!=='pick') // бойцов выбирают в студии, там сухо
  // Телефон замолчал с пальцем на ползунке: дальше сам не идёт.
  for(const f of fighters){
    if(!f.player.bot&&game.real-f.heard>.7)loose(f)
    if(f.note&&game.real-f.note.at>.8){f.note=null;f.ink=[]}
  }
  if(dt&&['fight','knock','trace','result'].includes(game.phase))walking(dt)
  while(game.phase==='fight'){
    // Касания обоих бойцов разбираем по порядку времени. Пришли в один миг: чей первый, решает жребий, а не номер игрока.
    const lot=Math.random()-.5,next=fighters.filter(f=>f.pending[0]?.at<=time).sort((a,b)=>a.pending[0].at-b.pending[0].at||lot)[0]
    if(!next)break
    connect(next,next.pending.shift())
  }
  if(game.left<=0){
    switch(game.phase){
      case 'menu':case 'pick':case 'select':hall.timeout();break
      case 'intro':begin();break
      case 'fight':nextMode();break
      case 'knock':duel();break
      case 'result':if(game.round===3)return finish();round();break
      case 'trace':{
        const [a,b]=fighters,d=a.hp-b.hp||a.drawn-b.drawn||a.cursor-b.cursor
        result(d>0?a:d<0?b:null,game.victor?'Нокаут':a.hp!==b.hp?'По здоровью':d?'По фаталити':'Ничья')
      }
    }
  }
  if(solo&&dt&&(game.phase==='fight'||game.phase==='trace'))think(game,fighters[1],dt,act)
  if(game.phase==='fight'&&dt)for(const f of fighters){shield(f,dt);queued(f)}
  fighters.forEach(show)
  draw()
})
Pult.ready();warm()
