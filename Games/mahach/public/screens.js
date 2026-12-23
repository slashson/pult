// Экраны до боя: меню, приёмы, ряд бойцов внизу, карточки арен. Что выбрано, решает lobby.js.
import {stages,figures,heroes,lessons,profile} from './rules.js'
import {levels} from './bot.js'
import {c,now,ink,white,gold,gray,clamp,out,rect,slab,text,font,fit,fade,arrow,figure,badge,burst,shield} from './draw.js'
const calm=Pult.settings.calm

function frame(x,y,w,h,r,color,width){
  c.lineWidth=width;c.strokeStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.stroke()
}
// Картинка заполняет карточку целиком, лишнее срезается по краям.
function picture(img,x,y,w,h,r){
  c.save();c.beginPath();c.roundRect(x,y,w,h,r);c.clip()
  if(img){
    const k=Math.max(w/img.width,h/img.height)
    c.drawImage(img,x+(w-img.width*k)/2,y+(h-img.height*k)/2,img.width*k,img.height*k)
  }
  c.restore()
}
function paragraph(str,x,y,size,width,color,step){
  font(size,true);let line=''
  for(const word of str.split(' ')){
    const next=line?line+' '+word:word
    if(line&&c.measureText(next).width>width){text(line,x,y,size,color,width,'left',true);y+=step;line=word}
    else line=next
  }
  text(line,x,y,size,color,width,'left',true)
  return y
}
// Шторка между экранами: закрывает смену картинки и уезжает вправо.
export function curtain(g){
  const t=(g.real-g.openedAt)/.5
  if(!(t>=0&&t<1))return
  if(calm){c.globalAlpha=1-t;rect(0,0,1920,1080,ink);c.globalAlpha=1;return}
  const x=-420+out(t)*2500,[a,b]=g.fighters
  slab(x,0,2700,1080,ink,.3);slab(x-46,0,30,1080,a.player.color,.3);slab(x-92,0,30,1080,b.player.color,.3)
}
const seconds=(g,y,size=51)=>text(Math.max(0,Math.ceil(g.left)),960,y,size,gold,300,'center',false,9)
// Что делать пальцем. Подробнее то же самое написано на самом телефоне.
const hint=(str,y,x=960,align='center')=>text(str,x,y,30,gray,1100,align,true,8)

/* ---------- меню ---------- */
let mark
// Название рисуем один раз: объёмные буквы складываются из многих слоёв.
function logo(){
  if(mark)return mark
  const card=document.createElement('canvas');card.width=820;card.height=250
  const k=card.getContext('2d'),word='МАХАЧ',x=34,y=116
  k.font='800 150px "Unbounded",sans-serif';k.textBaseline='middle';k.lineJoin='round';k.transform(1,0,-.12,1,26,0)
  k.lineWidth=28;k.strokeStyle=ink
  for(let i=15;i>=0;i-=3)k.strokeText(word,x+i*.8,y+i)
  k.fillStyle='#a5231c';for(let i=15;i>0;i--)k.fillText(word,x+i*.8,y+i)
  const g=k.createLinearGradient(0,y-58,0,y+58)
  g.addColorStop(0,'#fffbe6');g.addColorStop(.46,'#ffd25d');g.addColorStop(.54,'#ff9a2e');g.addColorStop(1,'#ff5a36')
  k.fillStyle=g;k.fillText(word,x,y)
  if(document.fonts.check(k.font))mark=card
  return card
}
function icon(id,x,y,color,level,on){
  c.save();c.translate(x,y);c.fillStyle=c.strokeStyle=color;c.lineWidth=7;c.lineCap=c.lineJoin='round'
  if(id==='ok'){c.beginPath();c.moveTo(-11,-17);c.lineTo(18,0);c.lineTo(-11,17);c.closePath();c.fill();c.stroke()}
  if(id==='again'){
    c.beginPath();c.arc(0,0,17,-.25,-1.75,false);c.stroke()
    c.beginPath();c.moveTo(-4,-29);c.lineTo(11,-17);c.lineTo(-5,-5);c.closePath();c.fill()
  }
  if(id==='level')for(let i=0;i<3;i++)rect(-23+i*17,4-i*11,12,17+i*11,i<=level?color:on?'#0d0d1840':'#5b5870',4)
  if(id==='moves')for(let i=-1;i<2;i++){rect(-22,i*15-4,9,8,color,4);rect(-6,i*15-4,30,8,color,4)}
  c.restore()
}
function pair(g,x,y){
  g.fighters.forEach((f,i)=>{
    if(i){text('VS',x+30,y,30,gold,80,'center',false,7);x+=78}
    const {name,color}=f.player,size=fit(name,38,250);badge(f.player,x,y-28);x+=72
    font(size);const w=Math.min(250,c.measureText(name).width)
    text(name,x,y+1,size,color,250,'left',false,8);x+=w+22
  })
}
export function menu(g){
  const shade=c.createLinearGradient(0,0,1180,0)
  shade.addColorStop(0,'rgba(8,8,18,.94)');shade.addColorStop(.55,'rgba(8,8,18,.72)');shade.addColorStop(1,'rgba(8,8,18,0)')
  rect(0,0,1920,1080,shade);fade(860,220,true,.8)
  if(g.page==='moves')return moves(g)
  c.drawImage(logo(),80,84)
  pair(g,112,360)
  const last=g.last&&g.last.heroes.map(id=>heroes.find(h=>h.id===id)).map(h=>h.short??h.name).join(' — ')
  const rows=[['ok','В бой'],last&&['again','Реванш',last],g.solo&&['level','Уровень',levels[g.level].name.toLowerCase()],['moves','Приёмы']].filter(Boolean)
  let y=430
  rows.forEach(([id,label,note],j)=>{
    const on=g.row===id,h=96,u=g.openedAt<0?1:out((g.real-Math.max(g.openedAt,g.pageAt)-.12-.06*j)/.32)
    c.save();c.globalAlpha=u;c.translate((u-1)*140+(on?22:0),0)
    slab(104,y,on?760:720,h,on?gold:'#12121fe8',.2)
    if(!on)slab(104,y,12,h,gold,.2)
    icon(id,180,y+h/2,on?ink:gold,g.level,on)
    text(label.toUpperCase(),240,y+h/2+2,on?44:36,on?ink:white,420,'left')
    if(note){
      const wide=id==='level'&&on
      text(note,wide?786:790,y+h/2+1,30,on?ink:gray,318,'right',true)
      // Уровень листают вбок, прямо в этой строке.
      if(wide){const w=c.measureText(note).width;arrow(786-w-34,y+h/2,'left',34,ink);arrow(820,y+h/2,'right',34,ink)}
    }
    c.restore();y+=h+18
  })
  if(g.left<=10)text('Начнём сами через '+Math.ceil(g.left),112,y+42,32,gold,700,'left',true,7)
  else hint('Свайп вверх и вниз: листать. Касание: выбрать',y+42,112,'left')
}

/* ---------- приёмы ---------- */
function keycap(x,y,dir,size,color=gold){
  rect(x-size/2,y-size/2,size,size,color,size*.24);arrow(x,y,dir,size*.62,ink)
}
// Палец на стекле: точка и кольцо, как на телефоне.
function finger(x,y,color,r=22){
  rect(x-r,y-r,r*2,r*2,color,r);c.lineWidth=6;c.strokeStyle=color;c.beginPath();c.arc(x,y,r+16,0,7);c.stroke()
}
const drawing={
  // Ползунок, как на телефоне. Палец уходит вбок и возвращается, стрелки за краем — рывок.
  walk(x,y){
    const k=calm?.7:Math.sin(now*1.8)
    rect(x-150,y-37,300,74,'#0d0d18',37);c.lineWidth=5;c.strokeStyle=white;c.beginPath();c.roundRect(x-150,y-37,300,74,37);c.stroke()
    rect(x-44+k*90,y-24,88,48,'#ff9a3d',24)
    for(const s of [-1,1])for(const n of [0,1]){
      c.save();c.globalAlpha=.4+.6*clamp(k*s*2-n*.5);c.lineWidth=9;c.strokeStyle=gold;c.lineCap=c.lineJoin='round'
      c.beginPath();c.moveTo(x+s*(180+n*28),y-20);c.lineTo(x+s*(198+n*28),y);c.lineTo(x+s*(180+n*28),y+20);c.stroke();c.restore()
    }
  },
  swipe(x,y){
    for(const [dx,dy,dir] of [[-1,0,'left'],[0,-1,'up'],[1,0,'right'],[0,1,'down']])arrow(x-126+dx*39,y+dy*39,dir,46,gold)
    for(let k=0;k<3;k++){const big=k===2;slab(x+(big?104:18+k*42),y-(big?28:18),big?92:34,big?56:36,big?gold:'#ff9a3d',.32)}
    text('×3',x+159,y+2,36,ink)
  },
  block(x,y){finger(x-86,y+2,white);burst(x+84,y-4,62,'#ff4a2e',.2);burst(x+84,y-4,48,gold,.05);shield(x+30,y,56,'#4fd8e8',1)},
  keys(x,y){['left','up','right'].forEach((d,i)=>keycap(x+(i-1)*104,y,d,88))},
  super(x,y){
    const u=calm?1:Math.min(1,now*.45%1.5),lift=u===1&&!calm?Math.abs(Math.sin(now*6))*8:0
    slab(x-216,y-24,256,48,'#0a0a14');slab(x-208,y-17,240*u,34,gold)
    c.save();c.globalAlpha=u===1?1:.3;for(const k of [0,1])arrow(x+112+k*76,y-lift,'up',84,gold);c.restore()
  },
  fatal(x,y){figures.forEach((id,i)=>figure(id,x+(i-1)*166,y,84,gold,11))}
}
function moves(g){
  const age=g.real-g.pageAt
  c.globalAlpha=out(age/.2)*.8;rect(0,0,1920,1080,'#080812');c.globalAlpha=1
  text('ПРИЁМЫ',110,96,60,gold,900,'left');hint('Коснитесь телефона, чтобы вернуться',101,520,'left') // справа вверху у мыши кнопка «Пауза»
  lessons.forEach(({id,title,text:words},j)=>{
    const u=out((age-.04*j)/.28),x=110+j%3*576,y=164+Math.floor(j/3)*440,w=548,h=416
    c.save();c.globalAlpha=u;c.translate(0,(1-u)*40)
    rect(x,y,w,h,'#191927f2',34);rect(x,y,w,150,'#25253aee',[34,34,0,0])
    // Арены в две колонки: имя и три стрелки.
    if(id==='fatal')stages.forEach((s,i)=>{
      const right=i%2,at=x+34+right*274,name=right?90:144,row=y+313+Math.floor(i/2)*28
      text(s.short,at,row,27,gray,name,'left',true)
      s.seq.forEach((d,n)=>keycap(at+name+23+n*35,row,d,26))
    })
    drawing[id](x+w/2,y+76)
    text(title.toUpperCase(),x+34,y+190,36,gold,w-60,'left')
    paragraph(words,x+34,y+240,30,w-64,white,38)
    c.restore()
  })
}

/* ---------- выбор бойца ---------- */
const tile={w:126,h:168,gap:16,y:842}
const tileX=j=>960+(j-(heroes.length-1)/2)*(tile.w+tile.gap)-tile.w/2
const cursor=[null,null]
function info(f,g,hidden){
  const i=f.id,x=i?1356:564,side=i?'right':'left',hero=profile(f),{name,color}=f.player,mir=(d,w=0)=>i?x-d-w:x+d
  const u=out((g.real-(f.shown??-9))/.26),push=(1-u)*(i?50:-50)
  badge(f.player,mir(0,56),518)
  text(name,mir(72),547,fit(name,36,310),color,310,side,false,8)
  if(hidden)return
  c.save();c.globalAlpha=u;c.translate(push,0)
  text(hero.name,mir(0),620,fit(hero.name,62,384),white,384,side,false,14)
  text(hero.special,mir(0),682,32,gold,384,side,true,8)
  text(hero.tag,mir(0),726,30,gray,384,side,true,8)
  c.restore()
}
function roster(g,view,dt,shown){
  heroes.forEach((hero,j)=>{
    const picked=shown.filter(f=>f.hero===hero.id),on=picked.length>0,x=tileX(j),y=tile.y-(on?10:0)
    const flash=clamp(1-Math.min(...picked.map(f=>g.real-(f.lockedAt??-9)),9)/.35)
    rect(x-4,y-4,tile.w+8,tile.h+8,'#05050ccc',26)
    const back=c.createLinearGradient(0,y,0,y+tile.h)
    back.addColorStop(0,on?picked[0].player.color:'#3a3950');back.addColorStop(1,'#15151f')
    rect(x,y,tile.w,tile.h,back,22)
    c.save();if(!on)c.globalAlpha=.62
    picture(view.roster?.[hero.id],x,y,tile.w,tile.h-42,[22,22,0,0]);c.restore()
    rect(x,y+tile.h-46,tile.w,46,on?ink:'#0d0d18e0',[0,0,22,22])
    text(hero.short??hero.name,x+tile.w/2,y+tile.h-22,29,on?white:gray,tile.w-16,'center',true)
    if(flash>0){c.globalAlpha=flash*.8;rect(x,y,tile.w,tile.h,white,22);c.globalAlpha=1}
  })
  // Курсоры в цветах игроков. Если оба на одном бойце, рамка делится пополам.
  const same=shown.length===2&&shown[0].hero===shown[1].hero
  for(const f of shown){
    const i=f.id,to=tileX(heroes.indexOf(profile(f)));cursor[i]=cursor[i]===null||calm?to:cursor[i]+(to-cursor[i])*(1-Math.exp(-dt*22))
    const x=cursor[i]-7,y=tile.y-17,w=tile.w+14,h=tile.h+14,beat=f.locked||calm?0:2*Math.sin(now*6)
    c.save()
    if(same&&Math.abs(cursor[0]-cursor[1])<20){c.beginPath();c.rect(i?x+w/2:x-40,y-60,w/2+40,h+120);c.clip()}
    frame(x-beat,y-beat,w+beat*2,h+beat*2,28,ink,16);frame(x-beat,y-beat,w+beat*2,h+beat*2,28,f.player.color,9)
    c.restore()
  }
  for(const f of shown){
    const i=f.id,x=cursor[i]-7,y=tile.y-17,w=tile.w+14
    badge(f.player,i?x+w-64:x+8,y-24)
    if(f.locked){
      const shift=same?24:86,at=i?x+w-shift:x+shift,cy=y+(same?47:4)
      rect(at-18,cy-19,36,38,gold,12);text('✓',at,cy,30,ink)
    }
  }
  if(shown.length<2)cursor[1]=null
}
export function pick(g,view,dt){
  const [one]=g.fighters,early=g.solo&&!one.locked
  fade(0,210);fade(835,245,true,.34)
  text(!g.solo?'ВЫБЕРИТЕ БОЙЦОВ':early?'ВЫБЕРИТЕ СВОЕГО БОЙЦА':'ВЫБЕРИТЕ СОПЕРНИКА',960,84,50,white,1200);seconds(g,166)
  hint('Свайп вбок: другой боец. Касание: выбрать',222)
  for(const f of g.fighters)info(f,g,early&&f.id===1)
  text('VS',960,412,128,gold,300,'center',false,26)
  // Соперник ещё не выбран: на его месте вопрос.
  if(early)text('?',1590,560,300,g.fighters[1].player.color,400,'center',false,26)
  roster(g,view,dt,early?[one]:g.fighters)
}

/* ---------- выбор арены ---------- */
// Семь арен стоят в один ряд, поэтому карточки узкие.
const card={w:240,h:135,gap:18,y:794}
export function select(g,view){
  const arena=stages[g.stage]
  fade(0,400,false,.97);fade(620,460,true,.96)
  text('ВЫБЕРИТЕ АРЕНУ',960,84,50,white,1200);seconds(g,166);hint('Свайп вбок: другая арена. Касание: в бой!',222)
  stages.forEach(({short},i)=>{
    const on=g.stage===i,k=on?1.05:.94,w=card.w*k,h=card.h*k,x=960+(i-(stages.length-1)/2)*(card.w+card.gap)-w/2,y=card.y+(card.h-h)/2
    rect(x-4,y-4,w+8,h+8,'#05050ccc',30)
    c.save();if(!on)c.globalAlpha=.6
    picture(view.cards?.[i],x,y,w,h,26);c.restore()
    rect(x,y+h-48,w,48,on?gold:'#0d0d18e0',[0,0,26,26])
    text(short,x+w/2,y+h-23,30,on?ink:gray,w-30)
    if(on){frame(x-5,y-5,w+10,h+10,31,ink,16);frame(x-5,y-5,w+10,h+10,31,gold,9)}
  })
  text(arena.name+'   •   '+arena.place,960,708,34,gold,1500,'center',true,9)
  // Уровень соперника рядом с ареной: его меняют тем же пальцем, вверх и вниз.
  if(g.solo){
    const u=1+.12*Math.exp(-(g.real-(g.levelAt??-9))*7),label='УРОВЕНЬ: '+levels[g.level].name.toUpperCase()
    c.save();c.translate(960,1026);c.scale(u,u);text(label,0,0,34,white,800,'center',false,9)
    const w=c.measureText(label).width/2+44
    for(const [s,dir,off] of [[-1,'down',!g.level],[1,'up',g.level===levels.length-1]]){c.globalAlpha=off?.25:1;arrow(s*w,0,dir,36,gold,4)}
    c.restore()
  }
}
