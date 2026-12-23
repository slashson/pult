// Диктор. Фразу превращает в голос PALY, живьём через интернет: Pult.audio.say. Нет ключа или сети, и бой идёт без голоса,
// поэтому всё важное есть и на экране. Уходят только эти слова: имён игроков здесь нет.
import {heroes,modes,profile} from './rules.js'

const rounds=['Раунд один','Раунд два','Раунд три']
const named=h=>h.voice??h.name
const wins=h=>'Побеждает '+named(h)+'!'
// После третьего раунда имя звучит, только если он решил и весь бой: иначе голос спорит с итоговым счётом.
const outcome=(game,f)=>{
  const [a,b]=game.fighters,best=a.wins===b.wins?undefined:a.wins>b.wins?a:b
  return game.round===3&&best!==f?'Бой окончен!':f?wins(profile(f)):'Ничья!'
}
let turn=0
// Несколько фраз подряд. Новое событие обрывает прошлое, а фраза, которая опоздала на секунду, уже не нужна.
async function say(...list){
  const mine=++turn
  for(const text of list){await Pult.audio.say(text,{wait:1});if(mine!==turn)return}
}
// Просим всё заранее, по порядку матча: к гонгу звук уже лежит в памяти.
export function warm(){
  Pult.audio.prepare(['Махач!',...heroes.map(named),...rounds.map(r=>r+'.'),'Бой!',...Object.values(modes).map(m=>m.title+'!'),
    'Нокаут!','Идеально!','Добивай!','Кто быстрее?','Фаталити!','Ничья!','Бой окончен!',...heroes.map(h=>h.special+'!'),...heroes.map(wins)])
}
export function announce(game,type,{by,fatal}={}){
  const f=game.fighters[by],hero=f&&profile(f)
  if(type==='start')say('Махач!')
  else if(type==='locked')say(named(hero))
  else if(type==='intro')say(rounds[game.round-1]+'.')
  else if(type==='mode')say(game.beat?modes[game.mode].title+'!':'Бой!')
  else if(type==='super')say(hero.special+'!')
  else if(type==='knock')say(f.hp===100?'Идеально!':'Нокаут!')
  else if(type==='duel')say(game.victor?'Добивай!':'Кто быстрее?')
  else if(type==='result')say(...fatal?['Фаталити!']:[],outcome(game,f))
}
