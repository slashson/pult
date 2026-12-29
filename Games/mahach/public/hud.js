import {tips,bout,profile,sections} from './rules.js'
import {c,now,ink,white,gold,gray,red,clamp,out,spring,begin,rect,slab,font,text,fit,fade,arrow,figure,badge,shield,tone,column,strip,plate,glass,glint,title,paints,boom} from './draw.js'
import {menu,pick,select,curtain} from './screens.js'
import {testClock,testBottom} from './labview.js'

/* ---------- бой ---------- */
// Белый след за полосой здоровья: видно, сколько снял последний удар.
const ghosts=[100,100],lit=[{n:0,at:-9},{n:0,at:-9}]
// Портрет: голова чуть выступает за верхний край рамки. Полная шкала — рамка золотая и дышит.
function face(x,y,size,color,img,flash,ready){
  const m=x+size/2,k=(size+8)*POP/2,edge=()=>{c.beginPath();c.roundRect(x+3.5,y+3.5,size-7,size-7,25)},pic=()=>img&&c.drawImage(img,m-k,y+size/2-k,k*2,k*2)
  if(ready)for(const [w,a] of [[26,.12],[18,.2],[11,.3]]){c.lineWidth=w;c.strokeStyle='rgba(255,210,93,'+a*(.75+.25*Math.sin(now*6))+')';c.beginPath();c.roundRect(x,y,size,size,28);c.stroke()}
  rect(x-4,y-4,size+8,size+8,'#05050ce0',32)
  c.save();c.beginPath();c.roundRect(x+2,y+2,size-4,size-4,27);c.clip()
  const g=c.createRadialGradient(m,y+size*.55,8,m,y+size*.55,size*.78);g.addColorStop(0,tone(color,.12));g.addColorStop(.55,tone(color,-.5));g.addColorStop(1,'#100d1c');c.fillStyle=g;c.fillRect(x,y,size,size)
  c.fillStyle='rgba(255,255,255,.08)';for(let j=0;j<9;j++){const a=j*.698+(Pult.settings.calm?0:now*.25);c.beginPath();c.moveTo(m,y+size*.55);c.lineTo(m+Math.cos(a)*size,y+size*.55+Math.sin(a)*size);c.lineTo(m+Math.cos(a+.3)*size,y+size*.55+Math.sin(a+.3)*size);c.fill()}
  pic();c.fillStyle=column(y+size*.55,size*.45,[0,'rgba(8,6,18,0)'],[1,'rgba(8,6,18,.55)']);c.fillRect(x,y+size*.55,size,size*.45)
  if(flash>0){c.fillStyle='rgba(255,72,56,'+flash*.5+')';c.fillRect(x,y,size,size)}
  c.restore()
  c.lineWidth=7;c.strokeStyle=ready?column(y,size,[0,'#fffbe0'],[.5,gold],[1,'#e08a1e']):column(y,size,[0,tone(color,.5)],[.4,color],[1,tone(color,-.35)]);edge();c.stroke()
  if(img){c.save();c.beginPath();c.rect(x+9,y-34,size-18,43);c.clip();pic();c.restore()}
}
const POP=1.235 // портрет снят с запасом по краям: во столько раз картинка больше рамки
function player(f,g,view,dt){
  const {name,color}=f.player,i=f.id,mir=(x,w=0)=>i?1920-x-w:x,side=i?'right':'left',calm=Pult.settings.calm
  // barred — соперник бьёт умением, своё пока нельзя: шкала тусклая. Попросил всё равно: шкала коротко мотает головой.
  const flash=clamp(1-(g.real-(f.flash??-9))/.3),full=f.energy===100,barred=f.barred&&sections(f)>0,no=clamp(1-(g.real-f.denied)/.45)
  // Здоровье: тёмный жёлоб в металлической рамке, краска с объёмом, яркий край там, где здоровье кончается.
  ghosts[i]=g.phase==='intro'?100:ghosts[i]>f.hp&&g.real-(f.flash??-9)>.42?Math.max(f.hp,ghosts[i]-dt*46):Math.max(ghosts[i],f.hp)
  c.save();if(i){c.translate(1920,0);c.scale(-1,1)}
  slab(219,120,598,62,'#05050cc8');slab(225,125,584,52,column(125,52,[0,'#6b6788'],[.12,'#34314a'],[1,'#14121f']));slab(231,130,570,42,'#07060e')
  const low=f.hp<=25?.5+.5*Math.sin(now*9):0,long=f.hp/100*564,tint=low>.5?red:color
  if(ghosts[i]>f.hp)slab(234,132,ghosts[i]/100*564,38,flash>.5?'#ffffff':column(132,38,[0,'#fff3d2'],[1,'#ffb46a']))
  plate(234,132,long,38,tint,.32,.26);glint(234,132,long,38,.32,6.4,i*2.1,.42)
  for(let j=1;j<10;j++){slab(234+j*56.4-1,132,2.5,38,'#0a0a147a');if(j*10<f.hp)slab(234+j*56.4+1.5,132,1.5,38,'#ffffff30')}
  if(f.hp>0&&f.hp<100)slab(234+long-6,132,6,38,low>.5?'#ffe1d6':'#fffbea')
  if(low)slab(231,130,570,42,'rgba(255,60,44,'+.16*low+')')
  if(['fight','knock','intro','clash'].includes(g.phase)){
    const n=full?3:sections(f),l=lit[i];if(n!==l.n){if(n>l.n)l.at=now;l.n=n}
    c.save();if(no&&!calm)c.translate(Math.sin(no*22)*11*no,0)
    slab(228,182,396,28,no?red:'#05050cc8');slab(231,185,390,22,column(185,22,[0,'#3a3752'],[1,'#12101c']))
    // Три секции: заполненная горит золотом, та, что копится, бледнее. Набралась новая — вспыхивает.
    for(let k=0;k<3;k++){
      const u=clamp((f.energy-k*33)/(k===2?34:33)),x=235+k*131.7,fresh=k===n-1?clamp(1-(now-l.at)/.4):0
      slab(x,188,116.6,16,'#07060e');if(u)plate(x,188,116.6*u,16,u===1?gold:'#a9742f',.32,u===1?.55:.25)
      if(full&&!barred)slab(x,188,116.6,16,'rgba(255,255,255,'+(.16+.16*Math.sin(now*7-k*.9))+')')
      if(fresh)slab(x-4*fresh,188-4*fresh,116.6+8*fresh,16+8*fresh,'rgba(255,255,255,'+fresh+')')
    }
    if(full&&!barred)glint(235,188,380,16,.32,1.5,i*.4,.9)
    if(barred)slab(235,188,380,16,'rgba(8,6,18,.5)')
    // Разделители выше самой шкалы: сколько секций набрано, видно с дивана и на пустой, и на полной.
    for(const k of [1,2]){slab(215+k*131.7,179,19,34,'#0a0a14');slab(221.6+k*131.7,181,7,30,column(181,30,[0,'#ffffff'],[1,'#cfc6b4']))}
    c.restore()
  }
  c.restore()
  face(mir(96,122),126+(flash&&!calm?Math.sin(now*60)*5*flash:0),122,color,view.faces[i+f.hero],flash,full&&!barred&&g.phase==='fight')
  badge(f.player,mir(236,56),64)
  text(name,mir(308),92,fit(name,38,258),white,258,side,false,8)
  text(f.hp,mir(806),93,42+6*flash,f.rage||flash>.4?red:white,110,i?'left':'right',false,8)
  // Победы: гранёные камни.
  for(let k=0;k<bout.wins;k++){
    const u=mir(630+k*34),won=k<f.wins
    c.save();c.translate(u,92);c.rotate(Math.PI/4);rect(-13,-13,26,26,ink,6);rect(-10,-10,20,20,won?gold:'#4a4458',4);c.fillStyle=won?'#fff6cc':'#6a6480';c.beginPath();c.moveTo(-8,-8);c.lineTo(8,-8);c.lineTo(-8,8);c.fill();c.restore()
  }
  if(g.phase!=='fight'||g.cine&&g.real<g.cine.until)return
  const ready=full,mini=!ready&&sections(f),label=ready?'СУПЕР':mini?(mini>1?'СРЕДНИЙ':'МИНИ'):'СИЛА '+f.energy+'%'
  text(label,mir(640),197,label==='СРЕДНИЙ'?24:28,barred?gray:ready||mini?gold:white,180,side,false,7)
  // Две стрелки: вверх главный супер, вниз мини или средний. Так и надо провести двумя пальцами.
  if((ready||mini)&&!barred){
    const w=c.measureText(label).width,up=Math.abs(Math.sin(now*6))*5
    for(const k of [0,1])arrow(mir(640+w+30+k*32),197-(ready?up:-up),ready?'up':'down',32,gold,4)
  }
}
function clock(g){
  if(g.test&&g.test.kind!=='watch')return testClock(g)
  if(g.phase==='clash')g={...g,phase:'fight',left:g.kept} // пока борются, время раунда стоит
  // Раунд решён: круг сразу уходит, на его месте голова победителя. Счёт дальше стоит внизу, рядом с именем.
  const shown=g.phase==='result'?clamp(1-(g.real-g.sinceReal)/.35):1
  if(!shown)return
  c.save();c.globalAlpha*=shown
  const total=g.phase==='trace'?g.span:bout.time,u=g.phase==='intro'?1:g.phase==='knock'?0:clamp(g.left/total)
  const hot=g.phase==='fight'&&g.left<=10,tick=hot&&!Pult.settings.calm?14*clamp((g.left%1-.7)/.3):0 // последние десять секунд цифра вздрагивает
  text('РАУНД '+g.round,960,50,28,gold,300,'center',false,7)
  // Часы: металлический обод, тёмное стекло, дуга времени с яркой точкой на конце.
  const disc=(r,fill)=>{c.fillStyle=fill;c.beginPath();c.arc(960,146,r,0,7);c.fill()},end=-Math.PI/2+Math.PI*2*u,ring=hot?red:gold
  disc(79,'#05050cc8');disc(74,column(72,148,[0,'#7a7699'],[.3,'#34314a'],[1,'#14121f']));disc(69,'#0b0a14')
  c.lineWidth=10;c.strokeStyle='#2c2940';c.beginPath();c.arc(960,146,62,0,7);c.stroke()
  if(u>0){
    c.strokeStyle=column(84,124,[0,tone(ring,.45)],[.5,ring],[1,tone(ring,-.25)]);c.lineCap='round';c.beginPath();c.arc(960,146,62,-Math.PI/2,end);c.stroke()
    if(u<1){c.fillStyle='#fffbea';c.beginPath();c.arc(960+62*Math.cos(end),146+62*Math.sin(end),6.5,0,7);c.fill()}
  }
  {const lens=c.createRadialGradient(944,118,6,960,146,58);lens.addColorStop(0,hot?'#5a2030':'#3a3656');lens.addColorStop(1,'#0c0b16');disc(55,lens)}
  if(g.phase==='knock')text('КО',960,149,50,red)
  else if(g.phase==='intro')text(bout.time,960,149,58,gray)
  else if(g.phase!=='result')text(Math.max(0,Math.ceil(Math.min(total,g.left))),960,149,58+tick,hot?red:white)
  c.restore()
}
function controls(f,g){
  const x=f.id?1600:320,col=f.player.color,t=g.time
  // Щит: пока держат блок, он тает, потом наполняется снова.
  if(f.cover){const m=x-(f.id?-176:176),g=c.createRadialGradient(m,964,8,m,964,74);g.addColorStop(0,'rgba(255,210,93,.55)');g.addColorStop(1,'rgba(255,210,93,0)');c.fillStyle=g;c.fillRect(m-74,890,148,148)}
  shield(x-(f.id?-176:176),962,f.cover?35:30,f.spent?'#77778a':f.cover?gold:col,f.stamina)
  // Серия: два удара и третий, сильный.
  const s=f.id?-1:1,chain=t-f.last<1.7?f.chain:0,again=t-f.repeat<1.4 // повтор, который соперник уже ждёт: отметки краснеют
  for(let k=0;k<3;k++){
    const on=k<chain,big=k===2,w=big?92:64,at=x+s*(-74+k*84)
    const h=big?40:28,y=964-h/2,pop=on&&k===chain-1?clamp(1-(t-f.last)/.22):0
    slab(at-w/2-4,y-4,w+8,h+8,'#05050cb0');if(on||again)plate(at-w/2-pop*5,y-pop*5,w+pop*10,h+pop*10,again?red:big?gold:col);else glass(at-w/2,y,w,h,.32)
    if(pop)slab(at-w/2-pop*5,y-pop*5,w+pop*10,h+pop*10,'rgba(255,255,255,'+pop*.8+')')
    if(big)text(again?'!':'×3',at+6,966,28,again?white:on?ink:gray)
  }
}
// Подсказка, которая сейчас висит внизу: в начале раунда две подряд, потом по одной. Весь остальной бой там пусто.
function hint(g){
  const {at,show,lines,solo}=tips,age=bout.time-g.left,k=at.findIndex(s=>age>=s&&age<s+show),n=(g.round-1)*at.length+k
  return k<0?'':g.solo&&n<2?[solo,lines[0]][n]:lines[n%lines.length]
}
// Сцепились: полоса, которую перетягивают. Граница едет к тому, кто стучит медленнее.
function tugging(g){
  fade(820,260,true,.85)
  const w=1180,x=960-w/2,y=950,at=x+w*(.5+.5*Math.max(-1,Math.min(1,g.grip.push))),[a,b]=g.fighters,beat=1+.05*Math.sin(now*26)
  slab(x-14,y-40,w+28,80,'#0a0a14f2');c.save();c.beginPath();c.rect(x-40,y-60,at-x+40,120);c.clip();slab(x,y-28,w,56,a.player.color);c.restore()
  c.save();c.beginPath();c.rect(at,y-60,x+w+40-at,120);c.clip();slab(x,y-28,w,56,b.player.color);c.restore()
  c.save();c.translate(at,y);c.rotate(Math.PI/4);rect(-30,-30,60,60,ink,10);rect(-21,-21,42,42,white,7);c.restore()
  c.save();c.translate(960,868);c.scale(beat,beat);text('СТУЧИТЕ ПО ТЕЛЕФОНУ!',0,0,58,gold,1300,'center',false,14);c.restore()
  for(const f of g.fighters)text(f.tugs,f.id?x+w+66:x-66,y,58,f.player.color,120,'center',false,12)
}
// Вещь лежит: стрелка вниз и слово, пока никто не подобрал.
function lying(g,view){
  if(!view.thing||g.phase!=='fight'||g.cine&&g.real<g.cine.until)return // на крупном плане супера вещь всё равно не взять
  const y=view.thing.y-26-10*Math.abs(Math.sin(now*6))
  text('БЕРИ!',view.thing.x,y-46,34,gold,240,'center',false,9);arrow(view.thing.x,y,'down',44,gold,5)
}
function bottom(g){
  const {phase}=g
  if(g.test&&testBottom(g,controls))return
  if(phase==='result'){
    const w=g.winner,u=out((g.real-g.sinceReal-(g.reveal??.5))/.4),score=(w?[w,g.fighters[1-w.id]]:g.fighters).map(f=>f.wins).join(':') // первым счёт того, чьё имя рядом
    fade(790,290,true);c.globalAlpha=u
    g.fatal?title('ФАТАЛИТИ',960,912,52,paints.hot,{width:1560}):text(g.reason.toUpperCase(),960,916,40,gold,1560,'center',false,8)
    title((w?w.player.name:'Поровну')+'  '+score,960,992,74,w?[tone(w.player.color,.75),tone(w.player.color,.25),w.player.color,tone(w.player.color,-.2)]:paints.white,{width:1420,side:w?tone(w.player.color,-.66):'#6d1c26'})
    c.globalAlpha=1;return
  }
  if(phase==='clash')return tugging(g)
  if(phase!=='fight'||g.cine&&g.real<g.cine.until)return
  fade(880,200,true,.8)
  for(const f of g.fighters)controls(f,g)
  const snared=g.fighters.some(f=>!f.player.bot&&g.real-f.snared<4),help=snared?tips.caught:hint(g)
  if(g.left<=5)text('РАУНД КОНЧАЕТСЯ!',960,968,40,gold,760,'center',false,9)
  else if(help)text(help,960,968,36,white,840,'center',true,9)
}

/* ---------- надписи поверх боя ---------- */
const numbers=new Set(['hit','heavy','super'])
const paint={hit:paints.white,heavy:paints.gold,super:paints.hot}
const styles={hit:[62,white,.75],heavy:[92,gold,.95],super:[132,'#ff7a3a',1.3],say:[40,white,.8],gold:[50,gold,1.1],red:[46,white,1.4]}
function pops(g,view){
  const rows=[0,0]
  for(const p of g.pops){
    const age=g.real-p.at
    if(age<0)continue // реплика ещё впереди
    if(p.kind==='big'||p.kind==='mode'){
      const life=p.text==='БОЙ!'?.72:p.kind==='big'?1.25:1.05
      if(age>life)continue
      const s=.4+.6*spring(age/.3),size=p.kind==='big'?178:112
      c.save();c.translate(960,p.kind==='mode'?g.phase==='result'?960:380:g.phase==='knock'||g.phase==='result'?800:520);c.scale(s,s*Math.max(.01,out((life-age)/.16)));c.transform(1,0,-.12,1,0,0)
      // Лента тает к краям кадра: бойцы сверху и снизу остаются видны.
      const wide=1000/s,h=size*1.16,band=(...stops)=>{const l=c.createLinearGradient(-wide,0,wide,0);for(const [at,color] of stops)l.addColorStop(at,color);return l},[a,b]=g.fighters.map(f=>f.player.color)
      c.fillStyle=band([0,'rgba(8,7,18,0)'],[.22,'rgba(8,7,18,.72)'],[.78,'rgba(8,7,18,.72)'],[1,'rgba(8,7,18,0)']);c.fillRect(-wide,-h/2,wide*2,h)
      c.fillStyle=band([.08,a+'00'],[.36,a],[.64,b],[.92,b+'00']);for(const y of [-h/2-3,h/2-3])c.fillRect(-wide,y,wide*2,6)
      title(p.text,0,4,size,p.text==='НОКАУТ!'?paints.hot:p.text==='БОЙ!'||p.kind==='mode'?paints.gold:paints.white,{width:1560})
      c.restore();continue
    }
    const at=view.spots[p.id],away=p.id?1:-1
    if(p.kind==='cry'&&g.pops.some(q=>q.kind==='cry'&&q.id===p.id&&q.at>p.at&&q.at<=g.real))continue // сказал новое, старое облачко убираем
    if(p.kind==='cry'){const out=at.x<view.spots[1-p.id].x?1:-1;const outer=g.fatal!=='foe'||p.text.includes('\n');speech(p,at,outer?out:-out,age,g.fatal&&outer?64:0);continue} // сторону берём с экрана: в сцене бойцы меняются местами. Облачко не закрывает того, кто добивает, а большое всегда снаружи
    // На супере число и слово внизу, у ног: лицо и след удара видно сразу. Высоту слова даёт main.js, число стоит над ним.
    const low=p.low||(p.kind==='super'?838:0)
    if(p.kind==='word'){
      if(age>.72||g.pops.some(q=>q.kind==='word'&&q.id===p.id&&q.at>p.at&&q.at<=g.real))continue // пришло новое слово, старое под ним не нужно
      const s=.3+.7*spring(age/.24),x=Math.max(330,Math.min(1590,at.x+away*190)),y=low||Math.max(410,at.y+156)
      const k=s*Math.max(.01,clamp((.72-age)/.13));c.save();c.translate(x,y);c.rotate(away*.13);c.scale(k,k)
      boom(0,0,128);title(p.text,0,2,p.text.length>6?60:76,paints.white,{width:330,edge:18});c.restore();continue
    }
    const [size,color,life]=styles[p.kind]
    if(age>life)continue
    const number=numbers.has(p.kind)
    // Из нескольких цифр подряд показываем последнюю.
    if(number&&g.pops.some(q=>q.id===p.id&&q.at>p.at&&numbers.has(q.kind)))continue
    const s=.45+.55*spring(age/.22)
    const row=number?0:rows[p.id]++
    // Над машиной места нет: название приёма встаёт позади Димы.
    const aside=g.fighters[p.id].move?.name==='dimosMid'?away*250:0
    const wide=number?0:(font(size),Math.min(560,c.measureText(p.text).width))
    // low у надписи: встаёт ниже окна, между бойцами, число остаётся снаружи.
    const x=number?at.x+away*(176+age*40):p.low?Math.max(410,Math.min(1510,at.x))-away*wide/2:at.x+aside,y=number?low?low-178-30*out(age/life):at.y+16-70*out(age/life):(p.low||Math.max(252,at.y-138))+row*(p.kind==='red'?62:48)
    const gone=clamp((life-age)/.16),k=paint[p.kind]?s*Math.max(.01,gone):s
    c.save();if(!paint[p.kind])c.globalAlpha=gone;c.translate(Math.max(p.kind==='red'?270:230,Math.min(p.kind==='red'?1650:1690,x)),Math.max(248,y));c.scale(k,k)
    // Плохие новости на красной плашке: цветные буквы терялись на ярких аренах.
    if(p.kind==='red'){const w=wide+40,h=58;slab(-w/2-15,-h/2-5,w+10,h+10,ink);plate(-w/2-10,-h/2,w,h,'#d92f27',.32,.2)}
    if(paint[p.kind])title(p.text,0,0,size,paint[p.kind],{width:560,edge:size*.2})
    else text(p.text,0,p.kind==='red'?3:0,size,color,560,'center',false,p.kind==='red'?0:Math.max(10,size*.2))
    c.restore()
  }
}
// Реплика в добивании: белое облачко с хвостиком к говорящему.
// gap — на сколько отодвинуть облачко: в добиваниях головы крупнее, хвостик не должен лезть на глаза.
function speech(p,at,away,age,gap=0){
  const lines=p.text.split('\n'),life=p.life??(lines.length>1?2.3:1.5),tall=(lines.length-1)*30;if(age>life)return
  const s=.4+.6*spring(age/.26);c.save();c.font='900 54px Arial';const w=Math.max(260,Math.max(...lines.map(l=>l.length))*36+70),x=Math.max(w/2+40,Math.min(1880-w/2,at.x-away*(w/2+110+gap))),y=Math.max(300+tall*.6,Math.min(790-tall,at.y-70)) // не под шкалами и не на имени победителя
  c.globalAlpha=clamp((life-age)/.18);c.translate(x,y);c.scale(s,s)
  c.fillStyle=white;c.strokeStyle=ink;c.lineWidth=10;c.lineJoin='round';c.beginPath();c.roundRect(-w/2,-56-tall,w,112+2*tall,34);c.stroke();c.beginPath();c.moveTo(away*(w/2-70),40+tall);c.lineTo(away*(w/2+44),86+tall);c.lineTo(away*(w/2-14),10);c.closePath();c.stroke();c.fill();c.beginPath();c.roundRect(-w/2,-56-tall,w,112+2*tall,34);c.fill()
  lines.forEach((l,k)=>text(l,0,4+(k*2-lines.length+1)*30,54,ink,w-50,'center',false,0));c.restore()
}
// Серия попаданий без ответа.
function streak(f,g){
  if(g.phase!=='fight'||f.streak<3||g.time-f.streakAt>2||g.cine&&g.real<g.cine.until)return
  const x=f.id?1700:220,s=1+.35*Math.exp(-(g.time-f.streakAt)*9),a=clamp((2-(g.time-f.streakAt))/.3)
  c.save();c.globalAlpha=a;c.translate(x,480);c.scale(s,s) // ниже вывески ларька Янчика
  title('×'+f.streak,0,-4,100,[tone(f.player.color,.8),tone(f.player.color,.3),f.player.color,tone(f.player.color,-.2)],{width:300,side:tone(f.player.color,-.66)});text('СЕРИЯ',0,66,32,white,300,'center',false,9);c.restore()
}
// Компьютер замахнулся: есть время поставить блок или ударить навстречу.
function alarm(f,g,view){
  if(g.phase!=='fight'||f.move?.name!=='windup')return
  const at=view.spots[f.id],s=spring(clamp((g.time-f.move.at)/.16))
  c.save();c.translate(at.x+(f.id?-1:1)*150,Math.max(300,at.y-10));c.scale(s,s)
  boom(0,0,64);title('!',0,2,74,paints.white,{width:90,edge:16});c.restore()
}
// Соперник открылся: пока горит «БЕЙ!», ответный свайп сильнее. Компьютеру подсказка не нужна.
function opening(f,g,view){
  if(g.phase!=='fight'||f.player.bot||f.counter<=g.time||f.dazed>g.time||g.cine&&g.real<g.cine.until)return
  const at=view.spots[f.id],s=(.92+.08*Math.sin(now*16))*clamp((f.counter-g.time)/.12)
  c.save();c.translate(Math.max(150,Math.min(1770,at.x-(f.id?-1:1)*190)),Math.max(400,at.y+100));c.rotate((f.id?1:-1)*.08);c.scale(s,s)
  slab(-92,-38,184,76,ink,.25);plate(-84,-31,168,62,gold,.25,.5);text('БЕЙ!',0,3,50,ink,150);c.restore()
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
// Лента с названием приёма: края в цвет игрока, внутри бегут косые полосы.
function ribbon(y,h,edge,color){
  slab(-200,y,2400,h,column(y,h,[0,tone(color,.4)],[.5,color],[1,tone(color,-.35)]),-.16);slab(-200,y+edge,2400,h-edge*2,column(y+edge,h-edge*2,[0,'#1d1a30'],[1,'#08070f']),-.16)
  const run=Pult.settings.calm?0:now*150%120;c.save();c.globalAlpha*=.1;for(let x=-240;x<2160;x+=120)slab(x+run,y+edge,46,h-edge*2,color,.5);c.restore()
}
function banner(g){
  const s=g.cine
  if(!s||g.real>=s.until)return
  const f=g.fighters[s.id],u=out((g.real-s.at)/.2),gone=clamp((s.until-g.real)/.12),dir=s.id?1:-1
  c.save();c.globalAlpha=gone;c.translate(dir*(1-u)*1900,0)
  // У мини и среднего полоса ниже и тоньше: главное на экране — герой и вещь.
  if(s.small){
    ribbon(900,130,11,f.player.color)
    c.translate(960+dir*(g.real-s.at)*-46,966);c.transform(1,0,-.16,1,0,0);title(s.text.toUpperCase(),0,0,74,paints.white,{width:1640,side:tone(f.player.color,-.6)});c.restore();return
  }
  c.translate(0,128)
  ribbon(722,204,14,f.player.color)
  text(f.player.name+'  •  СУПЕРУДАР',960,770,34,f.player.color,1500,'center',true)
  c.translate(960+dir*(g.real-s.at)*-46,856);c.transform(1,0,-.16,1,0,0);title(s.text.toUpperCase(),0,0,84,paints.white,{width:1640,side:tone(f.player.color,-.6)})
  c.restore()
}
// Кого герой зовёт на помощь: облако над его головой, в нём лицо.
function calling(g,view){
  const s=g.cine;if(!s?.call||g.real>=s.until)return
  const age=g.real-s.at,u=spring(clamp((age-.16)/.3)),gone=clamp((s.until-g.real)/.14),side=s.id?1:-1,x=960+side*575,y=452+(Pult.settings.calm?0:6*Math.sin(age*7)),size=290
  if(age<.16)return
  c.save();c.globalAlpha=gone
  // Хвост из трёх пузырей тянется к его голове.
  for(const [k,dx,dy,r] of [[0,-270,64,15],[1,-222,44,24]]){const v=clamp((age-.04-k*.06)/.12);c.fillStyle=white;c.beginPath();c.arc(x+side*dx,y+dy,r*v,0,7);c.fill()}
  c.translate(x,y);c.scale(u,u);c.fillStyle=white
  c.beginPath();for(let k=0;k<11;k++){const a=k/11*6.283,px=Math.cos(a)*142,py=Math.sin(a)*122;c.moveTo(px+64,py);c.arc(px,py,64,0,7)}c.ellipse(0,0,160,140,0,0,7);c.fill()
  const img=view.roster?.[s.call];c.fillStyle=gold;c.beginPath();c.arc(0,0,122,0,7);c.fill();c.clip();if(img)c.drawImage(img,-size/2,-size/2-2,size,size)
  c.restore()
}
// Экран ноутбука Вовико: просьба печатается, ноутбук отвечает «Готово!».
function screen(g){
  const s=g.cine;if(!s?.ask)return
  const age=g.real-s.at,u=out(age/.16),gone=clamp((s.until+.12-g.real)/.2);if(gone<=0||g.phase!=='fight'&&g.phase!=='knock')return
  const side=s.id?-1:1,w=700,h=330,x=960+side*570-w/2,y=300,done=age>1.3
  c.save();c.globalAlpha=u*gone;c.translate(x,y+(1-u)*60)
  rect(-14,-14,w+28,h+28,'#aeb6c4',34);rect(0,0,w,h,'#10131c',22);rect(0,0,w,46,'#232838',[22,22,0,0])
  for(const [k,col] of [red,gold,'#5fd37a'].entries())rect(24+k*32,15,16,16,col,8)
  text('ВАЙБКОДЕР 3000',w/2,24,22,gray,500,'center',true)
  // Две строки печатаются одна за другой: приветствие и просьба с именем бойца.
  let left=Math.ceil(s.ask.join('').length*clamp((age-.12)/.95))
  text('>',34,112,44,'#5fd37a',60,'left')
  s.ask.forEach((line,k)=>{
    const typed=line.slice(0,Math.max(0,left)),here=left>=0&&(left<line.length||k===s.ask.length-1),size=fit(line,50,w-140),y=112+k*70;left-=line.length
    text(typed,84,y,size,k?white:'#c5d3ff',w-120,'left')
    if(here&&!done&&Math.sin(now*16)>0)rect(84+Math.min(w-120,c.measureText(typed).width)+10,y-size*.45,size*.4,size*.9,'#5fd37a')
  })
  if(done)text('Готово!',84,268,62,'#5fd37a',w-130,'left')
  c.restore()
}
function intro(g){
  // Карточки въезжают с боков и туда же уезжают, надписи схлопываются.
  const t=g.time-g.since,off=clamp((t-1.85)/.25),u=out((t-.15)/.35)-off*off,left=Math.max(.01,1-off)
  if(off>=1)return
  c.save()
  for(const f of g.fighters){
    const s=f.id?1:-1,x=960+s*(470+(1-u)*900),hero=profile(f)
    slab(x-376,814,752,130,'#05050ca0',.2);slab(x-370,820,740,118,column(820,118,[0,tone(f.player.color,.45)],[.5,f.player.color],[1,tone(f.player.color,-.35)]),.2);slab(x-362,828,740-16,102,column(828,102,[0,'#25223a'],[1,'#0a0912']),.2)
    text(f.player.name,x+6,862,48,white,640);text(hero.name,x-2,908,32,f.player.color,640,'center',true)
  }
  const k=spring(clamp((t-.35)/.35))*left
  if(t>.35){c.save();c.translate(960,880);c.scale(k,k);title('VS',0,0,100,paints.gold,{width:300,edge:22});c.restore()}
  const r=spring(clamp((t-.75)/.35))*left
  if(t>.75){c.save();c.translate(960,722);c.scale(r,r);c.transform(1,0,-.12,1,0,0);title('РАУНД '+g.round,0,0,140,paints.white,{width:1500});c.restore()}
  c.restore()
}

/* ---------- фаталити: сбоку рисунок победителя матча, внизу фигуры на выбор, бойцы в центре ---------- */
// Линию ставим посередине плашки, где бы человек ни рисовал на телефоне, и ужимаем, если не помещается.
const lens=[{n:0},{n:0}]
function handwriting(f,x,y,color,dt,done){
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
  const [a,b]=f.ink.at(-1),r=16+3*Math.sin(now*8);if(!done&&!f.note)rect(x+(a-l.x)*l.k-r,y+(b-l.y)*l.k-r,r*2,r*2,gold,r)
  c.restore()
}
function drawDuel(g,dt){
  const f=g.victor,{name,color}=f.player,bot=f.player.bot||!!g.test,call=name+' добивает!',{picks,pick}=g
  const i=f.id,x=i?1624:296,y=548,u=out((g.real-g.sinceReal)/.35),soon=g.time<g.starts
  fade(760,320,true,.9)
  title('ФАТАЛИТИ',960,254,76,paints.hot,{width:900})
  text(call,960,336,fit(call,44,900),color,900,'center',false,12)
  // Рисунок ставим сбоку от бойцов. Фигура одна: обводят её по точкам, на выбор: лист чистый.
  c.save();c.translate((i?1:-1)*(1-u)*420,0)
  rect(x-200,284,400,560,'#0d0d18e8',44);c.lineWidth=6;c.strokeStyle=soon?'#5b5870':pick?gold:color;c.beginPath();c.roundRect(x-197,287,394,554,41);c.stroke()
  const wrong=f.note?clamp(1-(g.real-f.note.at)/.35):0
  if(picks.length===1&&!pick)figure(picks[0].mark,x,y,290,soon?'#4b4d62':'#8a8ca4',14,[2,30])
  c.save();c.translate(Math.sin(now*55)*12*wrong,0);handwriting(f,x,y,f.note?red:pick?gold:color,dt,!!pick);c.restore()
  text(pick?'ЕСТЬ!':f.note?.text??(soon?'ПРИГОТОВЬТЕСЬ':bot?'РИСУЕТ…':'РИСУЙТЕ!'),x,786,f.note?32:36,f.note?red:soon?gray:gold,360)
  c.restore()
  if(!bot&&!pick)text(picks.length>1?'Нарисуйте одну из фигур на телефоне':'Нарисуйте фигуру на телефоне одним росчерком',960,846,34,white,1100,'center',true,9)
  // Карточки добиваний: выбранная загорается, остальные гаснут.
  const w=330,gap=26,h=150,top=882
  picks.forEach((p,k)=>{
    const on=p===pick,at=960+(k-(picks.length-1)/2)*(w+gap),s=on?1+.06*spring((g.real-(f.pickedAt??g.real))/.3):1
    c.save();c.globalAlpha=u*(pick&&!on?.3:1);c.translate(at,top+h/2+(1-u)*160);c.scale(s,s)
    rect(-w/2,-h/2,w,h,on?column(-h/2,h,[0,'#fff0b0'],[.4,gold],[1,'#f0a030']):column(-h/2,h,[0,'#2a2740f2'],[1,'#0b0a14f2']),30);if(!on){c.lineWidth=5;c.strokeStyle='#ffd25d80';c.beginPath();c.roundRect(-w/2+2.5,-h/2+2.5,w-5,h-5,28);c.stroke()}
    figure(p.mark,0,-24,66,on?ink:gold,9);text(p.name,0,47,30,on?ink:white,w-36,'center',true);c.restore()
  })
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
  fade(0,250,false,.7)
  // После раунда полосы уходят: в кадре остаются победитель, а под ним имя и счёт.
  c.globalAlpha=g.phase==='result'?1-clamp((g.real-g.sinceReal-1.2)/.35):1
  if(c.globalAlpha>0)for(const f of g.fighters)player(f,g,view,dt)
  c.globalAlpha=1
  clock(g)
  if(g.phase==='trace')drawDuel(g,dt)
  else bottom(g)
  for(const f of g.fighters){streak(f,g);alarm(f,g,view);opening(f,g,view)}
  lying(g,view)
  if(g.phase==='intro')intro(g)
  pops(g,view);calling(g,view);banner(g);screen(g)
}
