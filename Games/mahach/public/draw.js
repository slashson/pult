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
export function font(size,small){c.font=small?'700 '+size+'px "Golos Text",sans-serif':'800 '+size+'px "Unbounded",sans-serif'}
export function text(str,x,y,size,color=white,width=1600,align='center',small=false,edge=0){
  font(size,small)
  c.textBaseline='middle';c.textAlign=align
  if(edge){c.lineJoin='round';c.lineWidth=edge;c.strokeStyle=ink;c.strokeText(str,x,y,width)}
  c.fillStyle=color;c.fillText(str,x,y,width)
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
  rect(x,y,w,h,color,14)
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
export function shield(x,y,s,color,part){
  const path=()=>{c.beginPath();c.moveTo(x,y-s);c.lineTo(x+s*.84,y-s*.64);c.lineTo(x+s*.76,y+s*.3);c.quadraticCurveTo(x+s*.5,y+s*.8,x,y+s*1.06);c.quadraticCurveTo(x-s*.5,y+s*.8,x-s*.76,y+s*.3);c.lineTo(x-s*.84,y-s*.64);c.closePath()}
  path();c.fillStyle='#2e2c40';c.fill()
  c.save();path();c.clip();c.fillStyle=color;c.fillRect(x-s,y+s*1.1-s*2.1*part,s*2,s*2.2);c.restore()
  path();c.lineWidth=5;c.strokeStyle=ink;c.stroke()
}
