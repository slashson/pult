// Экран «Тест» и надписи во время показа. Что происходит, решает lab.js.
import {LEAVE} from './lab.js'
import {c,ink,white,gold,gray,clamp,out,rect,slab,text,font,fade,arrow,title,row as line} from './draw.js'

export function testMenu(g){
  const {rows,row}=g.lab,all=rows(),x=104,h=84,step=98,top=186
  title('ТЕСТ',112,100,78,undefined,{width:700,align:'left'})
  all.forEach(({id,label,value,note},j)=>{
    const on=id===row,y=top+j*step,u=out((g.real-g.openedAt-.12-.04*j)/.3),w=on?790:740
    c.save();c.globalAlpha=u;c.translate((u-1)*140+(on?22:0),0)
    line(x,y,w,h,on)
    text(label.toUpperCase(),x+48,y+h/2+2,on?34:30,on?ink:white,360,'left')
    const said=value??note,right=x+w-(on&&value?70:28)
    font(30,true);const wide=Math.min(400,c.measureText(said).width)
    text(said,right,y+h/2+1,30,on?ink:value?gold:gray,400,'right',true)
    if(on&&value){arrow(right-wide-34,y+h/2,'left',34,ink);arrow(right+36,y+h/2,'right',34,ink)}
    c.restore()
  })
  text(all.find(r=>r.id===row).help,112,top+all.length*step+30,32,white,1000,'left',true,8)
  text('Свайп вверх и вниз: листать. Вбок: менять. Держать палец: назад',112,top+all.length*step+82,30,gray,1000,'left',true,8)
}
// Вместо часов раунда: что сейчас показываем. Манекену время не нужно.
export function testClock(g){
  const {kind,note}=g.test
  if(kind==='fatal')return
  slab(822,24,266,68,'#0a0a14e6',.2);text(kind==='free'?'МАНЕКЕН':note.toUpperCase(),962,60,34,gold,226)
}
// Нижняя строка. Возвращает true, если обычная не нужна.
export function testBottom(g,controls){
  const {kind,name,held}=g.test
  const shown=g.cine&&g.real<g.cine.until
  if(kind==='watch'){
    if(g.phase!=='fight'||shown||g.left<=5)return false
    fade(880,200,true,.8);for(const f of g.fighters)controls(f,g)
    text('Держать палец: назад в тест',960,968,36,white,840,'center',true,9)
    return true
  }
  if(kind==='fatal'){
    if(g.phase!=='result')return true
    const u=out((g.real-g.sinceReal-g.reveal)/.4)
    if(u>0){fade(850,230,true);c.globalAlpha=u;text(name,960,966,60,gold,1500,'center',false,14);text('Вбок: другое. Касание: ещё раз. Держать палец: назад',960,1030,32,white,1300,'center',true,8);c.globalAlpha=1}
    return true
  }
  if(shown)return true
  fade(900,180,true,.8)
  if(kind==='move'){text(name.toUpperCase(),960,966,46,gold,1100,'center',false,10);text('Вбок: другой приём. Касание: ещё раз. Держать палец: назад',960,1030,32,white,1400,'center',true,8);return true}
  controls(g.fighters[0],g)
  const part=clamp((held-.3)/(LEAVE-.3))
  text(part?'Держите: назад в тест':'Держать правый палец две секунды: назад',960,1000,34,part?gold:white,900,'center',true,8)
  if(part){rect(760,1034,400,14,'#0a0a14e6',7);rect(760,1034,400*part,14,gold,7)}
  return true
}
