// Диктор. Голос фраз записан в ../voice, играет их Pult.audio.say. Незаписанную фразу PALY озвучит живьём через интернет, а нет ключа или сети, и она не прозвучит,
// поэтому всё важное есть и на экране. Уходят только эти слова: имён игроков здесь нет.
import {heroes,profile} from './rules.js'
import {scenes} from './cues.js'

const rounds=['Раунд один','Раунд два','Раунд три']
const named=h=>h.voice??h.name
const cry=h=>h.cry??h.mini+'!'
const mid=h=>/[!?.]$/.test(h.mid)?h.mid:h.mid+'!'
const wins=h=>'Побеждает '+named(h)+'!'
// После последнего раунда имя звучит, только если он решил и весь бой: иначе голос спорит с итоговым счётом.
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
// Всё, что диктор говорит, по порядку матча. Изменили слова здесь или в rules.js: npm run voice -- mahach запишет новые и удалит ненужные.
export const phrases=[...new Set([...heroes.map(named),...rounds.map(r=>r+'.'),'Бой!','Сцепились!','Нокаут!','Идеально!','Добивай!','Фаталити!','Ничья!','Бой окончен!',...heroes.map(h=>h.special+'!'),...heroes.map(cry),...heroes.map(mid),...heroes.map(wins),...Object.values(scenes).flatMap(s=>s.steps.filter(x=>x[1]==='announcer').map(x=>x[2]))])]
// Просим всё заранее: к гонгу звук уже лежит в памяти.
export function warm(){Pult.audio.prepare(phrases)}
export function announce(game,type,{by,fatal,talks,text}={}){
  const f=game.fighters[by],hero=f&&profile(f)
  if(type==='line')say(text)
  else if(type==='locked')say(named(hero))
  else if(type==='intro')say(rounds[game.round-1]+'.')
  else if(type==='gong')say('Бой!')
  else if(type==='super')say(hero.special+'!')
  else if(type==='mini')say(cry(hero))
  else if(type==='mid')say(mid(hero))
  else if(type==='clash')say('Сцепились!')
  else if(type==='knock')say(f.hp===100?'Идеально!':'Нокаут!')
  else if(type==='duel')say('Добивай!')
  else if(type==='result')say(...fatal?['Фаталити!']:[],...talks?[]:[outcome(game,f)])
}
