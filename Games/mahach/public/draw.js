// Кисти экрана. Всё рисуется в макете 1920 × 1080, настоящий размер холста подставляет begin().
import {FIGURES} from './gestures.js'
export const ink='#0d0d18',white='#fff7e8',gold='#ffd25d',gray='#c5c6cf',red='#ff5749'
export let c,now=0
export const clamp=x=>Math.max(0,Math.min(1,x)),out=u=>1-(1-clamp(u))**3
// Пружинка: выскакивает чуть больше нужного и встаёт на место.
export const spring=u=>u>=1?1:1-Math.cos(u*Math.PI*1.5)*Math.exp(-u*3.4)
export function begin(canvas,time){
  c=canvas.getContext('2d');now=time
  c.setTransform(canvas.width/1920,0,0,canvas.height/1080,0,0)
  c.clearRect(0,0,1920,1080)
}
export function rect(x,y,w,h,fill,r=0){
  if(w<=0)return
  c.fillStyle=fill;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
}
// Скошенная плашка: все полосы интерфейса наклонены одинаково.
export function slab(x,y,w,h,fill,lean=.32){
  if(w<=0)return
  const s=h*lean
  c.fillStyle=fill;c.beginPath();c.moveTo(x+s,y);c.lineTo(x+w+s,y);c.lineTo(x+w,y+h);c.lineTo(x,y+h);c.closePath();c.fill()
}

/* ---------- объём ---------- */
// Тот же цвет светлее (k > 0) или темнее (k < 0). Светлый уходит в тепло, тёмный в холод: краска выглядит объёмной.
const tones=new Map()
export function tone(color,k){
  const key=color+k
  if(!tones.has(key)){
    const n=parseInt(color.slice(1,7),16),to=k>0?[255,248,228]:[18,8,38],u=Math.abs(k)
    tones.set(key,'rgb('+[16,8,0].map((s,i)=>Math.round((n>>s&255)*(1-u)+to[i]*u)).join()+')')
  }
  return tones.get(key)
}
// Заливка сверху вниз: [доля, цвет], [доля, цвет]…
export function column(y,h,...stops){const g=c.createLinearGradient(0,y,0,y+h);for(const [at,color] of stops)g.addColorStop(at,color);return g}
// Часть скошенной плашки по высоте, от from до to: края идут по той же косой.
export function strip(x,y,w,h,lean,from,to,fill){slab(x+h*(1-to)*lean,y+h*from,w,h*(to-from),fill,lean)}
// Краска с объёмом: сверху светлее, снизу темнее, у верхнего края стеклянный блик.
export function plate(x,y,w,h,color,lean=.32,shine=.34){
  if(w<=0)return
  slab(x,y,w,h,column(y,h,[0,tone(color,.3)],[.4,color],[.58,tone(color,-.04)],[1,tone(color,-.42)]),lean)
  strip(x,y,w,h,lean,.08,.43,column(y,h*.43,[0,'rgba(255,255,255,'+shine+')'],[1,'rgba(255,255,255,'+shine*.2+')']))
}
// Тёмное стекло с тонкой светлой кромкой сверху.
export function glass(x,y,w,h,lean=.2,power=.9){
  slab(x,y,w,h,column(y,h,[0,'rgba(44,42,66,'+power+')'],[.5,'rgba(19,18,32,'+power+')'],[1,'rgba(10,10,20,'+power+')']),lean)
  strip(x,y,w,h,lean,0,2.5/h,'rgba(255,255,255,.2)')
}
// Блик пробегает по плашке раз в span секунд. В спокойном режиме его нет.
export function glint(x,y,w,h,lean=.32,span=5,shift=0,power=.5){
  const u=((now+shift)%span)/.8;if(u>1||w<20||Pult.settings.calm)return
  const wide=Math.max(46,h*1.1),at=x-wide+(w+wide)*u,l=Math.max(x,at),r=Math.min(x+w,at+wide);if(r-l<2)return
  const g=c.createLinearGradient(at,0,at+wide+h*lean,0);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.5,'rgba(255,255,255,'+power+')');g.addColorStop(1,'rgba(255,255,255,0)')
  slab(l,y,r-l,h,g,lean)
}
// Строка меню: выбранная золотая с бликом, остальные из стекла с золотым краем.
export function row(x,y,w,h,on){
  if(on){slab(x-6,y-5,w+12,h+12,'#0a0a1488',.2);plate(x,y,w,h,gold,.2,.5);glint(x,y,w,h,.2,3.2,0,.75)}
  else{glass(x,y,w,h);slab(x,y,12,h,column(y,h,[0,'#fff0b0'],[.4,gold],[1,'#d98a24']),.2)}
}
export function font(size,small){c.font=small?'700 '+size+'px "Golos Text",sans-serif':'800 '+size+'px "Unbounded",sans-serif'}
export function text(str,x,y,size,color=white,width=1600,align='center',small=false,edge=0){
  font(size,small)
  c.textBaseline='middle';c.textAlign=align
  if(edge){c.lineJoin='round';c.lineWidth=edge;c.strokeStyle=ink;c.strokeText(str,x,y,width)}
  c.fillStyle=color;c.fillText(str,x,y,width)
}
// Крупная надпись с толщиной, как у названия игры: тёмный контур, бок буквы, краска сверху вниз.
export const paints={gold:['#fffbe6','#ffd968','#ffbe3a','#f58a1f'],white:['#ffffff','#fffaf0','#ffecc9','#f0c48c'],hot:['#fff3c4','#ffb63f','#ff7a2c','#de2f28'],cold:['#ffffff','#c9f6ff','#7fe6f6','#2f9fc4']}
export function title(str,x,y,size,paint=paints.gold,{width=1600,align='center',deep=size*.07,side='#6d1c26',edge=size*.17}={}){
  font(size);c.textBaseline='middle';c.textAlign=align;c.lineJoin='round'
  c.lineWidth=edge;c.strokeStyle=ink;for(const k of [deep,0])c.strokeText(str,x,y+k,width)
  c.fillStyle=side;for(let k=deep;k>0;k-=Math.max(1.5,deep/6))c.fillText(str,x,y+k,width)
  c.fillStyle=column(y-size*.4,size*.8,[0,paint[0]],[.47,paint[1]],[.55,paint[2]],[1,paint[3]]);c.fillText(str,x,y,width)
}
// Длинное имя пишем мельче, а не сплющиваем: рядом стоят значки побед.
export function fit(str,size,width){
  font(size);return Math.max(28,Math.min(size,size*width/c.measureText(str).width))
}
export function fade(y,height,reverse=false,power=.9){
  const g=c.createLinearGradient(0,y,0,y+height)
  g.addColorStop(reverse?1:0,'rgba(8,8,18,'+power+')')
  g.addColorStop(.5,'rgba(8,8,18,'+power*.55+')')
  g.addColorStop(reverse?0:1,'rgba(8,8,18,0)')
  rect(0,y,1920,height,g)
}
const TURN={left:-1,up:0,right:1,down:2}
export function arrow(x,y,dir,size,color,edge=0){
  c.save();c.translate(x,y);c.rotate(TURN[dir]*Math.PI/2)
  c.lineCap='round';c.lineJoin='round'
  c.beginPath();c.moveTo(0,size*.38);c.lineTo(0,-size*.38);c.moveTo(-size*.34,-size*.024)
  c.lineTo(0,-size*.38);c.lineTo(size*.34,-size*.024)
  if(edge){c.strokeStyle=ink;c.lineWidth=size*.138+edge*2;c.stroke()}
  c.strokeStyle=color;c.lineWidth=size*.138;c.stroke();c.restore()
}
// Фигура фаталити. Те же точки, по которым её узнаёт телефон. x, y — середина.
export function figure(id,x,y,size,color,width,dash){
  c.save();c.strokeStyle=color;c.lineWidth=width;c.lineCap=c.lineJoin='round';if(dash)c.setLineDash(dash)
  c.beginPath();for(const [a,b] of FIGURES[id].points)c.lineTo(x+(a-50)/100*size,y+(b-50)/100*size)
  c.stroke();c.restore()
}

// Номер игрока, а у компьютера вместо него голова робота.
export function badge({bot,number,color},x,y,w=56,h=54){
  rect(x,y,w,h,column(y,h,[0,tone(color,.4)],[.45,color],[1,tone(color,-.3)]),14);rect(x+4,y+3,w-8,h*.38,'rgba(255,255,255,.22)',11)
  if(!bot)return text(number,x+w/2,y+28,32,ink)
  const m=x+w/2
  rect(m-17,y+18,34,26,ink,8);rect(m-2,y+9,4,10,ink);rect(m-5,y+6,10,8,ink,4)
  for(const s of [-1,1])rect(m+s*8-3.5,y+27,7,8,color,3)
}
export function burst(x,y,r,color,turn){
  c.fillStyle=color;c.beginPath()
  for(let i=0;i<26;i++){
    const k=i%2?r*.72:r*(1+.16*Math.sin(i*5.3)),a=i*Math.PI/13+turn
    c.lineTo(x+Math.cos(a)*k*1.5,y+Math.sin(a)*k*.86)
  }
  c.closePath();c.fill()
}
// Взрыв под словом «БАЦ!»: рваные края в три слоя и точки растра, как в комиксе. Рисуем один раз.
let blast
export function boom(x,y,r){
  if(!blast){
    const keep=c;blast=document.createElement('canvas');blast.width=640;blast.height=400;c=blast.getContext('2d')
    burst(320,200,172,ink,.2);burst(320,200,158,'#e8352b',.2)
    const g=c.createRadialGradient(320,190,20,320,200,190);g.addColorStop(0,'#fff6b8');g.addColorStop(.45,'#ffd23f');g.addColorStop(1,'#ff8a1f')
    burst(320,200,130,g,.05);c.globalCompositeOperation='source-atop';c.fillStyle='#ff6a1c'
    for(let j=0;j<34;j++)for(let i=0;i<54;i++){const px=i*12+j%2*6,py=j*12,d=Math.hypot((px-320)/1.5,(py-200)/.86)/130,k=clamp((d-.45)*1.5);if(k>0&&d<1.02){c.globalAlpha=.75;c.beginPath();c.arc(px,py,5.2*k,0,7);c.fill()}}
    c=keep
  }
  const k=r/158;c.drawImage(blast,x-320*k,y-200*k,640*k,400*k)
}
export function shield(x,y,s,color,part){
  const path=()=>{c.beginPath();c.moveTo(x,y-s);c.lineTo(x+s*.84,y-s*.64);c.lineTo(x+s*.76,y+s*.3);c.quadraticCurveTo(x+s*.5,y+s*.8,x,y+s*1.06);c.quadraticCurveTo(x-s*.5,y+s*.8,x-s*.76,y+s*.3);c.lineTo(x-s*.84,y-s*.64);c.closePath()}
  path();c.fillStyle='#2e2c40';c.fill()
  c.save();path();c.clip();c.fillStyle=column(y-s,s*2.1,[0,tone(color,.45)],[.45,color],[1,tone(color,-.4)]);c.fillRect(x-s,y+s*1.1-s*2.1*part,s*2,s*2.2)
  c.fillStyle='rgba(255,255,255,.2)';c.fillRect(x-s,y-s,s,s*2.2);c.restore() // левая половина светлее: у щита есть ребро
  path();c.lineWidth=5;c.strokeStyle=ink;c.stroke()
}
