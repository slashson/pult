// Всё до боя: меню, приёмы, выбор бойца и арены. Управляют свайпами в любом месте телефона: свайп листает, касание выбирает,
// палец подержали — назад. Когда выбор сделан, зовёт fight(), дальше правит main.js.
import {stages,heroes,profile} from './rules.js'
import {levels} from './bot.js'
import {moves} from './moves.js'

// Сколько секунд экран ждёт, если никто ничего не нажимает.
const patience={menu:25,moves:45,pick:20,select:16}
// А на всё до боя вместе — три минуты. Потом каждый экран ждёт недолго, нажатия время не добавляют, и назад дороги нет: иначе один листает, а второй скучает.
const PATIENCE=180,HURRY=8
// Второе касание сразу за первым — это дребезг пальца: следующий экран оно проскочить не должно.
const BOUNCE=.35
// Меню открылось не позже чем через столько минут после матча — значит, нажали «Ещё раз»: курсор сразу стоит на «Реванше».
const AGAIN=5

export function lobby(game,{test,store,calm,fight,tell,tone,bell,whoosh}){
  const {fighters,solo}=game,[one,two]=fighters
  let touched=-9,fresh=0 // fresh — с какой секунды считаем общее ожидание: время в тест-меню не в счёт
  const late=()=>game.real-fresh>PATIENCE,longer=seconds=>{if(!late())game.left=Math.max(game.left,seconds)}
  game.last=recall()
  if(game.last)restore()
  // Нетерпеливое второе касание по «Ещё раз» бой начать не должно, поэтому отсчёт дребезга идёт с нуля.
  if(game.last&&Math.abs(Date.now()-store.get('ended',0))<AGAIN*6e4){game.row='again';touched=0}
  let ended=false
  // Прошлый матч берём из памяти, только если в нём всё ещё существует.
  function recall(){
    const saved=store.get('last',null),pair=saved?.heroes
    if(!Array.isArray(pair)||pair.length!==2||!pair.every(id=>heroes.some(h=>h.id===id)))return null
    return Number.isInteger(saved.stage)&&stages[saved.stage]?{heroes:pair,stage:saved.stage}:null
  }
  function restore(){fighters.forEach((f,i)=>{f.hero=game.last.heroes[i]});game.stage=game.last.stage}
  // Строки меню сверху вниз. Их же рисует screens.js.
  const rows=()=>['ok',game.last&&'again',solo&&'level','moves','test'].filter(Boolean)
  const level=()=>levels[game.level].name.toLowerCase()

  /* ---------- что видно на телефоне ---------- */
  const page=(mark,title,text,back=false)=>({kind:'menu',right:{mark,title,text},back})
  const RETURN='. Держи: назад'
  function view(f){
    if(game.phase==='menu'){
      if(game.page==='test')return test.view(f)
      if(game.page==='moves')return page('tap','Приёмы','Они на большом экране. Коснись: назад')
      return {ok:page('tall','В бой','Коснись, чтобы начать'),again:page('tall','Реванш','Те же бойцы и арена. Коснись, чтобы начать'),
        level:page('all','Уровень: '+level(),'Влево и вправо: другой'),moves:page('tall','Приёмы','Коснись, чтобы посмотреть'),
        test:page('tall','Тест','Манекен, все удары и фаталити. Коснись, чтобы открыть')}[game.row]
    }
    const back=!late()
    if(game.phase==='pick'){
      // В одиночку сначала свой боец, потом соперник.
      const rival=solo&&one.locked,hero=profile(rival?two:f)
      if(!solo&&f.locked)return page('check','Готово','Ждём соперника. Коснись, чтобы изменить')
      return page('side',(rival?'Соперник: '+(hero.short??hero.name):hero.name),'Коснись: выбрать'+(solo&&back?RETURN:''),solo&&back)
    }
    return page(solo?'all':'side',stages[game.stage].name,(solo?'Уровень: '+level()+'. ':'')+'Коснись: в бой'+(back?RETURN:''),back)
  }

  /* ---------- экраны ---------- */
  function open(phase){
    game.phase=phase;game.page='home';game.left=late()?HURRY:patience[phase];game.openedAt=touched=game.real
    for(const f of fighters){f.move=f.react=null;f.guard=0}
    landing=null;whoosh(true)
  }
  function turnPage(page){
    game.page=page;game.left=late()?Math.min(game.left,HURRY):patience[page==='moves'?'moves':'menu'];game.pageAt=touched=game.real
  }
  // rival — в одиночку сразу к выбору соперника, свой боец уже есть.
  function toRoster(rival=false){
    one.locked=rival;two.locked=false;open('pick')
  }
  // Одинаковых бойцов можно взять нарочно, но сами собой они не выпадают.
  function unlike(){
    if(solo&&one.hero===two.hero)turn(two,1)
  }
  function turn(f,step){
    f.hero=heroes[(heroes.indexOf(profile(f))+heroes.length+step)%heroes.length].id;f.shown=game.real
  }
  function toArenas(){
    if(!one.locked)unlike()
    for(const f of fighters)f.locked=true
    open('select');bell()
  }
  function begin(){
    game.last={heroes:fighters.map(f=>f.hero),stage:game.stage}
    store.set('last',game.last)
    for(const f of fighters)f.locked=true
    fight()
  }

  /* ---------- жесты: left, right, up, down, ok, back ---------- */
  const click=f=>{tone(370,.17,'triangle',550);f.player.vibrate(23)}
  function setLevel(f,n){
    if(!solo||n===game.level)return
    game.level=n;store.set('level',n);game.levelAt=game.real;longer(8);click(f)
  }
  function menu(f,id){
    if(game.page==='test')return test.press(f,id)
    if(game.page==='moves'){if(id==='ok'||id==='back'){turnPage('home');click(f)}return}
    const list=rows(),step={up:-1,down:1}[id],side={left:-1,right:1}[id]
    if(step){game.row=list[(list.indexOf(game.row)+step+list.length)%list.length];longer(12);return click(f)}
    if(side){if(game.row==='level')setLevel(f,(game.level+side+levels.length)%levels.length);return}
    if(id!=='ok')return
    if(game.row==='ok')return toRoster()
    if(game.row==='again'){restore();return begin()}
    if(game.row==='test')return test.open()
    if(game.row==='moves'){turnPage('moves');return click(f)}
    setLevel(f,(game.level+1)%levels.length)
  }
  function pick(f,id){
    const who=solo&&one.locked?two:f,step={left:-1,right:1}[id]
    if(step){
      if(who.locked)return
      turn(who,step);longer(8)
    }else if(id==='back'&&solo){
      if(late())return
      if(!one.locked)return open('menu')
      one.locked=false;touched=game.real
    }else if(id==='ok'){
      if(game.real-(who.lockedAt??-9)<BOUNCE)return
      who.locked=!who.locked;who.lockedAt=game.real
      if(who.locked)tell('locked',{by:who.id})
      if(solo&&who===one){unlike();longer(12);touched=game.real}
    }else return
    f.player.vibrate(24);tone(who.locked?647:392,.11,'triangle')
    if(fighters.every(x=>x.locked))toArenas()
  }
  // Арену и начало боя решает любой из двоих.
  function arena(f,id){
    const step={left:-1,right:1}[id],rise={up:1,down:-1}[id]
    if(id==='ok')return begin()
    // Назад к последнему шагу: в одиночку это выбор соперника.
    if(id==='back')return late()?undefined:toRoster(solo)
    if(rise)return setLevel(f,Math.max(0,Math.min(levels.length-1,game.level+rise)))
    if(!step)return
    game.stage=(game.stage+step+stages.length)%stages.length;longer(8);click(f)
  }

  /* ---------- показательный бой за меню: движения и искры, без урона ---------- */
  let landing=null,next=1,left=0,by=0,dir=''
  function spar(){
    const t=game.time
    if(landing&&t>=landing.at){
      const {f,name,side,heavy,block}=landing,b=fighters[1-f.id];landing=null
      b.react={name:block?'block':heavy?name:side,at:t}
      tell(block?'block':'hit',{by:f.id,to:b.id,name,dir:side,kind:'swipe',heavy,damage:0})
    }
    if(t<next)return
    if(!left){left=1+Math.floor(Math.random()*3);by=1-by}
    left--
    const sides=['left','right','up','down'].filter(s=>s!==dir),heavy=!left&&Math.random()<.4,f=fighters[by]
    dir=sides[Math.floor(Math.random()*sides.length)]
    const name=dir+(heavy?'3':'')
    f.move={name,at:t};landing={f,name,side:dir,heavy,block:!heavy&&Math.random()<.35,at:t+moves[name].hits[0][0]}
    next=t+(left?.8:1.5+Math.random())
  }

  const KNOWN=['left','right','up','down','ok','back']
  return {
    view,rows,
    // Вернулись из тест-меню.
    home(){fresh=game.real;turnPage('home')},
    has:phase=>phase==='menu'||phase==='pick'||phase==='select',
    press(f,id){
      if(!KNOWN.includes(id))return
      if((id==='ok'||id==='back')&&game.page!=='test'&&game.real-touched<BOUNCE)return
      if(game.phase==='menu')menu(f,id)
      else if(game.phase==='pick')pick(f,id)
      else arena(f,id)
    },
    // Время вышло: берём то, что сейчас на экране.
    timeout(){
      if(game.phase==='menu'){
        if(game.page==='moves')return turnPage('home')
        if(game.row!=='again')return toRoster()
        restore();return begin()
      }
      if(game.phase==='pick')return toArenas()
      begin()
    },
    step(){
      if(game.over&&!game.test&&!ended){ended=true;store.set('ended',Date.now())}
      if(game.phase==='menu'&&!calm)spar()
    }
  }
}
