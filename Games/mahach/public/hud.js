import {stages,modes,durations,profile} from './rules.js'
import {c,now,ink,white,gold,gray,red,clamp,out,spring,begin,rect,slab,text,fit,fade,arrow,figure,badge,burst,shield} from './draw.js'
import {menu,pick,select,curtain} from './screens.js'

function arrows(f,x,y,g){
  rect(x-161,y-53,322,106,'#0d0d18e6',31)
  f.seq.forEach((v,j)=>{
    const a=x+(j-1)*100,active=f.cursor===j,prev=j<f.cursor,wrong=active&&g.time-f.error<.23
    const s=active?43+2*Math.sin(now*7):43
    rect(a-s,y-s,s*2,s*2,active?(wrong?red:gold):prev?f.player.color:'#343545',21)
    arrow(a,y,v,54,active||prev?ink:white)
  })
}

/* ---------- бой ---------- */
// Белый след за полосой здоровья: видно, сколько снял последний удар.
const ghosts=[100,100]
function face(x,y,size,color,img,flash){
  c.save()
  c.beginPath();c.roundRect(x,y,size,size,28);c.fillStyle='#14131f';c.fill();c.clip()
  const g=c.createRadialGradient(x+size/2,y+size*.6,10,x+size/2,y+size*.6,size*.75)
  g.addColorStop(0,color);g.addColorStop(1,'#14131f');c.save();c.globalAlpha*=.6;c.fillStyle=g;c.fillRect(x,y,size,size);c.restore()
  if(img)c.drawImage(img,x-4,y-4,size+8,size+8)
  if(flash>0){c.fillStyle='rgba(255,87,73,'+flash*.55+')';c.fillRect(x,y,size,size)}
  c.restore()
  c.lineWidth=6;c.strokeStyle=color;c.beginPath();c.roundRect(x+3,y+3,size-6,size-6,25);c.stroke()
}
function player(f,g,view,dt){
  const {name,color}=f.player,i=f.id,mir=(x,w=0)=>i?1920-x-w:x,side=i?'right':'left'
  const flash=clamp(1-(g.real-(f.flash??-9))/.3)
  face(mir(96,122),126+(flash?Math.sin(now*60)*5*flash:0),122,color,view.faces[i+f.hero],flash)
  badge(f.player,mir(236,56),64)
  text(name,mir(308),92,fit(name,38,258),white,258,side,false,8)
  text(f.hp,mir(806),93,42,f.rage?red:white,110,i?'left':'right',false,8)
  for(let k=0;k<3;k++){
    const u=mir(596+k*34),won=k<f.wins
    c.save();c.translate(u,92);c.rotate(Math.PI/4);rect(-10,-10,20,20,won?gold:'#4a4458',4);c.restore()
  }
  // Здоровье.
  ghosts[i]=g.phase==='intro'?100:ghosts[i]>f.hp&&g.real-(f.flash??-9)>.42?Math.max(f.hp,ghosts[i]-dt*46):Math.max(ghosts[i],f.hp)
  c.save();if(i){c.translate(1920,0);c.scale(-1,1)}
  slab(226,126,582,50,'#0a0a14f2');slab(234,132,(ghosts[i]/100)*564,38,'#fff1d6')
  const fill=c.createLinearGradient(0,132,0,170),low=f.hp<=25?.5+.5*Math.sin(now*9):0
  fill.addColorStop(0,'#fff6e0');fill.addColorStop(.16,low>.5?red:color);fill.addColorStop(.62,low>.5?red:color);fill.addColorStop(1,'#00000066')
  slab(234,132,(f.hp/100)*564,38,low>.5?red:color);c.save();c.globalAlpha*=.38;slab(234,132,(f.hp/100)*564,38,fill);c.restore()
  for(let j=1;j<10;j++)slab(234+j*56.4-1,132,3,38,'#0a0a1470')
  if(g.phase==='fight'||g.phase==='knock'||g.phase==='intro'){
    const full=f.energy===100
    slab(230,184,390,24,'#0a0a14f2');slab(235,188,380*f.energy/100,16,full?(Math.sin(now*10)>0?'#fff3c0':gold):gold)
  }
  c.restore()
  if(g.phase!=='fight'||g.cine&&g.real<g.cine.until)return
  const ready=f.energy===100,label=ready?'СУПЕР':'СИЛА '+f.energy+'%'
  text(label,mir(640),197,28,ready?gold:white,180,side,false,7)
  // Две стрелки вверх: так и надо провести двумя пальцами.
  if(ready){
    const w=c.measureText(label).width,up=Math.abs(Math.sin(now*6))*5
    for(const k of [0,1])arrow(mir(640+w+30+k*32),197-up,'up',32,gold,4)
  }
}
function clock(g){
  const total=g.phase==='trace'?g.span:durations[g.mode]||15,u=clamp(g.left/total),hot=g.phase==='fight'&&g.left<=3
  text('РАУНД '+g.round,960,50,28,gold,300,'center',false,7)
  c.fillStyle='#0a0a14e6';c.beginPath();c.arc(960,146,72,0,7);c.fill()
  c.lineWidth=11;c.strokeStyle='#3a374c';c.beginPath();c.arc(960,146,62,0,7);c.stroke()
  c.strokeStyle=hot?red:gold;c.lineCap='round';c.beginPath();c.arc(960,146,62,-Math.PI/2,-Math.PI/2+Math.PI*2*u);c.stroke()
  if(g.phase==='result')text(g.fighters.map(f=>f.wins).join(':'),960,149,44)
  else if(g.phase==='knock')text('КО',960,149,50,red)
  else if(g.phase!=='intro')text(Math.max(0,Math.ceil(Math.min(total,g.left))),960,149,58,hot?red:white)
}
function controls(f,g){
  const x=f.id?1600:320,col=f.player.color,t=g.time
  // Щит: пока держат блок, он тает, потом наполняется снова.
  shield(x-(f.id?-176:176),962,f.cover?34:30,f.spent?'#77778a':f.cover?gold:col,f.stamina)
  if(g.mode==='keys')return arrows(f,f.id?1481:439,964,g)
  // Серия: два удара и третий, сильный.
  const s=f.id?-1:1,chain=t-f.last<1.7?f.chain:0
  for(let k=0;k<3;k++){
    const on=k<chain,big=k===2,w=big?92:64,at=x+s*(-74+k*84)
    slab(at-w/2,964-(big?20:14),w,big?40:28,on?(big?gold:col):'#0d0d18e6',.32)
    if(big)text('×3',at+6,966,28,on?ink:gray)
  }
}
// Подсказки по кругу: в «Ударах» по две за отрезок, каждый следующий отрезок продолжает. В одиночку первая про «!»: компьютер бьёт сразу.
function hint(g){
  const {lines,solo}=modes[g.mode],half=Math.floor(g.beat/2),n=(g.mode==='swipe'?(g.round-1+half)*2+Number(g.real-g.changedReal>4.5):[0,2,5][g.round-1]+half)%lines.length
  return g.solo&&solo&&n<2?[solo,lines[0]][n]:lines[n]
}
function bottom(g){
  const {phase}=g
  if(phase==='result'){
    const w=g.winner,u=out((g.real-g.sinceReal-(g.fatal?1.35:.5))/.4)
    fade(790,290,true);c.globalAlpha=u
    text(g.fatal?'ФАТАЛИТИ':g.reason.toUpperCase(),960,916,40,gold,1560,'center',false,8)
    text(w?w.player.name:'Поровну',960,990,72,w?w.player.color:white,1420,'center',false,16)
    c.globalAlpha=1;return
  }
  if(phase!=='fight'||g.cine&&g.real<g.cine.until)return
  fade(880,200,true,.8)
  for(const f of g.fighters)controls(f,g)
  const next=modes[g.order[g.beat+1]]?.title||'Фаталити',soon=g.left<=2.4,help=g.real-g.changedReal<(g.mode==='swipe'?9:4.5)
  text(soon?'ДАЛЬШЕ: '+next.toUpperCase():modes[g.mode].title.toUpperCase(),960,help?942:964,40,gold,g.mode==='keys'?640:760,'center',false,9)
  if(help)text(hint(g),960,998,34,white,g.mode==='keys'?640:800,'center',true,8)
}

/* ---------- надписи поверх боя ---------- */
const numbers=new Set(['hit','heavy','super'])
const styles={hit:[62,white,.75],heavy:[92,gold,.95],super:[132,'#ff7a3a',1.3],say:[40,white,.8],gold:[50,gold,1.1],red:[42,red,1.3]}
function pops(g,view){
  const rows=[0,0]
  for(const p of g.pops){
    const age=g.real-p.at
    if(p.kind==='big'||p.kind==='mode'){
      const life=p.kind==='big'?1.25:1.05
      if(age>life)continue
      const s=.4+.6*spring(age/.3),size=p.kind==='big'?178:112
      c.save();c.globalAlpha=clamp((life-age)/.22);c.translate(960,p.kind==='mode'?380:g.phase==='knock'||g.phase==='result'?800:520);c.scale(s,s);c.transform(1,0,-.12,1,0,0)
      slab(-960/s,-size*.62,1920/s*1.1,size*1.2,'#0a0a1499',0)
      text(p.text,0,6,size,p.text==='БОЙ!'||p.kind==='mode'?gold:white,1560,'center',false,26)
      c.restore();continue
    }
    const at=view.spots[p.id],away=p.id?1:-1
    if(p.kind==='word'){
      if(age>.72)continue
      const s=.3+.7*spring(age/.24),x=Math.max(330,Math.min(1590,at.x+away*190)),y=Math.max(400,at.y+130)
      c.save();c.globalAlpha=clamp((.72-age)/.16);c.translate(x,y);c.rotate(away*.13);c.scale(s,s)
      burst(0,0,128,'#ff4a2e',.2);burst(0,0,108,'#ffd23f',.05)
      text(p.text,0,4,p.text.length>6?60:76,white,330,'center',false,20);c.restore();continue
    }
    const [size,color,life]=styles[p.kind]
    if(age>life)continue
    const number=numbers.has(p.kind)
    // Из нескольких цифр подряд показываем последнюю.
    if(number&&g.pops.some(q=>q.id===p.id&&q.at>p.at&&numbers.has(q.kind)))continue
    const s=.45+.55*spring(age/.22)
    const row=number?0:rows[p.id]++
    const x=number?at.x+away*(176+age*40):at.x,y=number?at.y+16-70*out(age/life):Math.max(252,at.y-138)+row*48
    c.save();c.globalAlpha=clamp((life-age)/.2);c.translate(Math.max(230,Math.min(1690,x)),Math.max(248,y));c.scale(s,s)
    text(p.text,0,0,size,color,560,'center',false,Math.max(10,size*.2));c.restore()
  }
}
// Серия попаданий без ответа.
function streak(f,g){
  if(g.phase!=='fight'||f.streak<3||g.time-f.streakAt>2)return
  const x=f.id?1700:220,s=1+.35*Math.exp(-(g.time-f.streakAt)*9),a=clamp((2-(g.time-f.streakAt))/.3)
  c.save();c.globalAlpha=a;c.translate(x,356);c.scale(s,s)
  text('×'+f.streak,0,0,96,f.player.color,300,'center',false,20);text('СЕРИЯ',0,66,32,white,300,'center',false,9);c.restore()
}
// Компьютер замахнулся: есть время поставить блок или ударить навстречу.
function alarm(f,g,view){
  if(g.phase!=='fight'||f.move?.name!=='windup')return
  const at=view.spots[f.id],s=spring(clamp((g.time-f.move.at)/.16))
  c.save();c.translate(at.x+(f.id?-1:1)*150,Math.max(300,at.y-10));c.scale(s,s)
  burst(0,0,58,'#ff4a2e',.2);burst(0,0,46,gold,.05);text('!',0,4,72,white,90,'center',false,16);c.restore()
}
function speedlines(power,x,y){
  if(power<.05)return
  const seed=Math.floor(now*18)
  c.save();c.translate(x,y);c.fillStyle='rgba(255,246,224,'+.2*power+')'
  for(let i=0;i<46;i++){
    const k=Math.sin(i*91.7+seed*13.1)*43758.5,r=k-Math.floor(k),a=i/46*6.283+r*.13,near=560+r*330
    c.beginPath();c.moveTo(Math.cos(a)*near,Math.sin(a)*near*.7);c.lineTo(Math.cos(a-.012)*1500,Math.sin(a-.012)*1500);c.lineTo(Math.cos(a+.012)*1500,Math.sin(a+.012)*1500);c.fill()
  }
  c.restore()
}
function banner(g){
  const s=g.cine
  if(!s||g.real>=s.until)return
  const f=g.fighters[s.id],u=out((g.real-s.at)/.2),gone=clamp((s.until-g.real)/.12),dir=s.id?1:-1
  c.save();c.globalAlpha=gone;c.translate(dir*(1-u)*1900,0)
  slab(-200,722,2400,204,f.player.color,-.16);slab(-200,736,2400,176,'#0d0d18',-.16)
  text(f.player.name+'  •  СУПЕРУДАР',960,770,34,f.player.color,1500,'center',true)
  c.translate(960+dir*(g.real-s.at)*-46,856);c.transform(1,0,-.16,1,0,0);text(s.text.toUpperCase(),0,0,82,white,1640)
  c.restore()
}
function intro(g){
  const t=g.time-g.since,u=out((t-.15)/.35),off=clamp((t-1.85)/.25)
  c.save();c.globalAlpha=1-off
  for(const f of g.fighters){
    const s=f.id?1:-1,x=960+s*(470+(1-u)*900),hero=profile(f)
    slab(x-370,820,740,118,f.player.color,.2);slab(x-362,828,740-16,102,'#0d0d18',.2)
    text(f.player.name,x+6,862,48,white,640);text(hero.name,x-2,908,32,f.player.color,640,'center',true)
  }
  const k=spring(clamp((t-.35)/.35))
  if(t>.35){c.save();c.translate(960,880);c.scale(k,k);text('VS',0,0,92,gold,300,'center',false,22);c.restore()}
  const r=spring(clamp((t-.75)/.35))
  if(t>.75){c.save();c.translate(960,430);c.scale(r,r);c.transform(1,0,-.12,1,0,0);text('РАУНД '+g.round,0,0,150,white,1500,'center',false,28);c.restore()}
  c.restore()
}

/* ---------- фаталити: рисунки по краям, бойцы в центре. После нокаута рисует один победитель ---------- */
// Линию ставим посередине плашки, где бы человек ни рисовал на телефоне, и ужимаем, если не помещается.
const lens=[{n:0},{n:0}]
function handwriting(f,x,y,color,dt){
  const l=lens[f.id],n=f.ink.length
  if(!n){l.n=0;return}
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity
  for(const [a,b] of f.ink){x0=Math.min(x0,a);x1=Math.max(x1,a);y0=Math.min(y0,b);y1=Math.max(y1,b)}
  const to={x:(x0+x1)/2,y:(y0+y1)/2,k:Math.min(.73,330/Math.max(1,x1-x0,y1-y0))},u=n<l.n||!l.n?1:1-Math.exp(-dt*9)
  for(const k of ['x','y','k'])l[k]=(l[k]??to[k])+(to[k]-(l[k]??to[k]))*u
  l.n=n
  c.save();c.lineCap=c.lineJoin='round'
  for(const [paint,width] of [[ink,30],[color,20]]){
    c.beginPath();c.strokeStyle=paint;c.lineWidth=width
    for(const [a,b] of f.ink)c.lineTo(x+(a-l.x)*l.k,y+(b-l.y)*l.k)
    c.stroke()
  }
  const [a,b]=f.ink.at(-1),r=16+3*Math.sin(now*8);if(!f.drawn&&!f.note)rect(x+(a-l.x)*l.k-r,y+(b-l.y)*l.k-r,r*2,r*2,gold,r)
  c.restore()
}
function drawDuel(g,dt){
  fade(880,200,true,.8)
  const w=g.victor,call=w&&w.player.name+' добивает!'
  text('ФАТАЛИТИ',960,w?266:292,72,gold,900,'center',false,18)
  if(w)text(call,960,332,fit(call,44,900),w.player.color,900,'center',false,12)
  text(w?.player.bot?'Раунд за компьютером':'Нарисуйте фигуру одним росчерком, потом повторите три стрелки',960,962,36,white,1240,'center',true,9)
  if(!w?.player.bot)text(w?'Раунд уже выигран, фаталити — для красоты':'Не успеет никто — решит здоровье',960,1010,30,gray,1100,'center',true,8)
  for(const f of w?[w]:g.fighters){
    const i=f.id,x=i?1624:296,y=548,col=f.player.color,u=out((g.real-g.sinceReal)/.35),down=g.time<f.wakes
    c.save();c.translate((i?1:-1)*(1-u)*420,0)
    rect(x-200,284,400,560,'#0d0d18e8',44);c.lineWidth=6;c.strokeStyle=down?'#5b5870':col;c.beginPath();c.roundRect(x-197,287,394,554,41);c.stroke()
    if(f.drawn){
      text('СВАЙПЫ!',x,420,48,gold,360);arrows(f,x,560,g);text(stages[g.stage].fatal,x,712,32,white,360)
    }else{
      const wrong=f.note?clamp(1-(g.real-f.note.at)/.35):0
      figure(g.figure,x,y,290,down?'#4b4d62':'#8a8ca4',14,[2,30])
      c.save();c.translate(Math.sin(now*55)*12*wrong,0);handwriting(f,x,y,f.note?red:col,dt);c.restore()
      const rises=down&&f.wakes>g.starts+.05&&g.time>=g.starts
      text(f.note?.text??(rises?'ПОДНИМАЕТСЯ':down?'ГОТОВЬТЕСЬ':f.player.bot?'РИСУЕТ…':'РИСУЙТЕ!'),x,786,f.note?32:36,f.note?red:down?gray:gold,360)
    }
    c.restore()
  }
}
let before=0
export function drawHud(canvas,g,view){
  begin(canvas,g.real)
  const dt=Math.min(.1,Math.max(0,now-before)),screen={menu,pick,select}[g.phase];before=now
  if(screen)screen(g,view,dt)
  else fight(g,view,dt)
  curtain(g)
}
function fight(g,view,dt){
  speedlines(view.streaks,960,540)
  fade(0,250,false,.82)
  // После раунда полосы уходят: в кадре остаются победитель и счёт.
  c.globalAlpha=g.phase==='result'?1-clamp((g.real-g.sinceReal-1.2)/.35):1
  if(c.globalAlpha>0)for(const f of g.fighters)player(f,g,view,dt)
  c.globalAlpha=1
  clock(g)
  if(g.phase==='trace')drawDuel(g,dt)
  else bottom(g)
  for(const f of g.fighters){streak(f,g);alarm(f,g,view)}
  if(g.phase==='intro')intro(g)
  pops(g,view);banner(g)
}
