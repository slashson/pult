// Парковка Lidl в Вайблингене: дождливый вечер, солнце уже село. Всё, что видно, освещают лампы:
// фонари, витрина, вывеска и фары. Здание и предметы расставлены по снимкам места, метр равен единице сцены.
import {T,pi,clamp,smooth,group,add,box,ball,tube,link,paint,sign,shadow,texture,glow,light,batch,mesh} from './model.js'
import {wet,drizzle} from './post.js'
import {rain} from './rain.js'
import {car} from './cars.js'
import {trolley,rod} from './trolley.js'
import {siren} from './sound.js'

const GLASS=-12,EDGE=-9.3 // где стекло витрины и край козырька
const tone=(color,k)=>new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(k)})
const printed=(map,k=1,extra)=>new T.MeshBasicMaterial({map,color:new T.Color(k,k,k),...extra})
const black=paint(0x12141a,.4,.3),steel=paint(0x98a1ad,.28,.8),alu=paint(0x5b5f66,.5,.3),brick=paint(0x511f17,.92,0),slate=paint(0x2c2e37,.9,0),curb=paint(0x4b4b52,.6,.05),blue=paint(0x0a3f92,.4,.1)
const cold=tone(0xeff6ff,2.1),warm=tone(0xffd9a0,4.2),sodium=tone(0xff9a3c,4.4)
function seed(n){return ()=>(n=n*16807%2147483647)/2147483647}

/* ---------- надписи и картинки ---------- */
// Слово на вывеске: синие буквы с засечками и красная наклонная «i». Рисунок 364 на 100, отсюда множитель.
function word(c,x,y,w){
  const L=dx=>{c.beginPath();for(const p of [[0,0],[58,0],[58,18],[46,18],[46,78],[66,78],[80,54],[92,54],[88,100],[0,100],[0,82],[12,82],[12,18],[0,18]])c.lineTo(dx+p[0],p[1]);c.fill()}
  c.save();c.translate(x-w/2,y-w*.137);c.scale(w/364,w/364)
  c.fillStyle='#0b3f9c';L(0);L(272)
  c.beginPath();c.moveTo(154,0);c.lineTo(212,0);c.bezierCurveTo(262,0,264,30,264,50);c.bezierCurveTo(264,70,262,100,212,100);c.lineTo(154,100);c.lineTo(154,82);c.lineTo(166,82);c.lineTo(166,18);c.lineTo(154,18);c.closePath()
  c.moveTo(200,20);c.lineTo(200,80);c.bezierCurveTo(230,82,231,64,231,50);c.bezierCurveTo(231,36,230,18,200,20);c.closePath();c.fill('evenodd')
  c.translate(124,62);c.rotate(.2);c.fillStyle='#e3101c'
  c.fillRect(-12,-28,25,64);c.fillRect(-25,-28,20,13);c.fillRect(6,23,22,13)
  c.translate(-2,-50);c.rotate(pi/4);c.fillRect(-13,-13,26,26)
  c.restore()
}
function badge(c,x,y,s){
  c.fillStyle='#0a4aa8';c.fillRect(x-s/2,y-s/2,s,s)
  for(const [r,col] of [[.462,'#e3101c'],[.42,'#ffe600']]){c.fillStyle=col;c.beginPath();c.arc(x,y,s*r,0,7);c.fill()}
  word(c,x,y,s*.845)
}
const line=(c,str,x,y,size,color,width,font='900')=>{c.font=font+' '+size+'px Arial, sans-serif';c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';c.fillText(str,x,y,width)}
// Плакаты в витрине: у всех чёрная шапка, товар и ценник.
function poster(n){
  return texture((c,w,h)=>{
    c.fillStyle=['#cfe6ee','#163a2b','#d6ecf2'][n];c.fillRect(0,0,w,h)
    c.fillStyle='#15181f';c.fillRect(0,0,w,62);line(c,'Lidl lohnt sich.',w/2,33,31,'#ffffff',w-24,'bold')
    if(n===1){
      line(c,'DEAL',w/2,130,82,'#f4f06a',220);line(c,'DAYS',w/2,205,82,'#f4f06a',220)
      c.fillStyle='#e3101c';c.fillRect(24,256,w-48,58);line(c,'BIS ZU 50 %',w/2,287,34,'#ffffff',190)
      line(c,'RABATT',w/2,346,34,'#ffffff',190)
    }else{
      c.save();c.translate(w*.42,112);c.rotate(-.05);c.fillStyle='#e3101c';c.fillRect(-88,-34,176,68)
      line(c,n?'FRISCH':'HAMMER-',0,-13,31,'#ffffff',160);line(c,n?'& GÜNSTIG':'PREISE',0,17,31,'#ffffff',160);c.restore()
      if(n){
        for(const [r,col] of [[80,'#ffffff'],[62,'#d08a34'],[50,'#e8b64f']]){c.fillStyle=col;c.beginPath();c.arc(w/2,244,r,0,7);c.fill()}
        for(let i=0;i<9;i++){c.fillStyle=i%3?'#c8262a':'#4f8f38';c.beginPath();c.arc(w/2+Math.cos(i*2.4)*32,244+Math.sin(i*2.4)*30,9,0,7);c.fill()}
      }else for(const x of [118,186]){
        c.fillStyle='#1d5b33';c.beginPath();c.roundRect(x-24,206,48,116,16);c.fill();c.fillRect(x-9,164,18,60);c.fillStyle='#d9b44a';c.fillRect(x-10,160,20,24);c.fillStyle='#f2ead2';c.fillRect(x-24,246,48,38)
      }
      c.fillStyle='#e3101c';c.fillRect(w-112,h-70,92,54);c.fillStyle='#ffe600';c.fillRect(w-112,h-92,92,30)
      line(c,'−42 %',w-66,h-77,24,'#c40d18',84);line(c,n?'2.99':'3.44',w-66,h-42,40,'#ffffff',84)
    }
  },256,384)
}
// Полки с товаром: по одной картинке на стеллажи и на дальнюю стену.
function goods(rows,w,h,start){
  const rnd=seed(start),hues=[4,14,28,44,52,96,130,196,212,220,344]
  return texture(c=>{
    c.fillStyle='#4a4d55';c.fillRect(0,0,w,h)
    const dy=h/rows
    for(let r=0;r<rows;r++){
      const base=(r+1)*dy-dy*.14;c.fillStyle='#26282f';c.fillRect(0,r*dy,w,dy*.86)
      for(let x=2;x<w;){
        const bw=8+rnd()*15,bh=dy*(.44+rnd()*.3),n=2+Math.floor(rnd()*4),fill='hsl('+hues[Math.floor(rnd()*hues.length)]+' '+(58+rnd()*34)+'% '+(40+rnd()*30)+'%)',mark=rnd()>.5?'#ffffffcc':'#ffe600cc'
        for(let k=0;k<n&&x<w;k++,x+=bw+1){
          c.fillStyle=fill;c.beginPath();c.roundRect(x,base-bh,bw,bh,rnd()>.6?[bw*.4,bw*.4,0,0]:1);c.fill()
          c.fillStyle=mark;c.fillRect(x+bw*.18,base-bh*.62,bw*.64,bh*.24)
        }
        x+=1+rnd()*4
      }
      c.fillStyle='#d6d9de';c.fillRect(0,base,w,dy*.14)
      for(let x=6;x<w;x+=20+rnd()*22){c.fillStyle=['#ffe600','#ffffff','#e3101c'][Math.floor(rnd()*3)];c.fillRect(x,base+1,13,dy*.11)}
    }
  },w,h)
}

/* ---------- земля ---------- */
// Каждый рисунок покрывает пару метров и повторяется: так асфальт и брусчатка остаются чёткими у самых ног.
const covers={
  asphalt:[5,1024,(c,s,rnd)=>{
    c.fillStyle='#3b3e47';c.fillRect(0,0,s,s)
    for(let i=0;i<15000;i++){const v=rnd();c.fillStyle=v>.62?'#6c707b66':v>.3?'#22242b77':'#8d8a8433';c.fillRect(rnd()*s,rnd()*s,1+rnd()*3,1+rnd()*3)}
  }],
  brick:[1.6,512,(c,s,rnd)=>{
    c.fillStyle='#241d20';c.fillRect(0,0,s,s)
    for(let r=0;r<16;r++)for(let i=-1;i<8;i++){c.fillStyle='hsl('+(6+rnd()*8)+' '+(26+rnd()*14)+'% '+(26+rnd()*10)+'%)';c.fillRect(i*64+(r%2)*32+1.5,r*32+1.5,61,29)}
  }],
  slab:[1.6,512,(c,s,rnd)=>{
    c.fillStyle='#17191e';c.fillRect(0,0,s,s)
    for(let r=0;r<4;r++)for(let i=0;i<4;i++){
      c.fillStyle='hsl(222 6% '+(29+rnd()*9)+'%)';c.fillRect(i*128+2,r*128+2,124,124)
      for(let k=0;k<160;k++){c.fillStyle=rnd()>.5?'#ffffff12':'#00000022';c.fillRect(i*128+3+rnd()*118,r*128+3+rnd()*118,3,3)}
    }
  }]
}
const maps=new Map()
function ground(g,kind,[x0,x1,z0,z1],y,gloss,color=0xffffff){
  const [size,px,draw]=covers[kind]
  if(!maps.has(kind)){const m=texture(c=>draw(c,px,seed(91)),px,px);m.wrapS=m.wrapT=T.RepeatWrapping;m.anisotropy=8;maps.set(kind,m)}
  const map=maps.get(kind).clone();map.repeat.set((x1-x0)/size,(z1-z0)/size)
  const p=mesh(g,new T.PlaneGeometry(x1-x0,z1-z0),wet(new T.MeshStandardMaterial({map,color,roughness:.5,metalness:.05}),gloss,.015,true),(x0+x1)/2,y,(z0+z1)/2)
  p.rotation.x=-pi/2;p.receiveShadow=true
}
function yard(g){
  ground(g,'asphalt',[-26,26,-24,9],0,1.45)
  ground(g,'slab',[-26,26,GLASS,-8.5],.008,1.3)
  ground(g,'brick',[-16,-4.35,-8.5,-3.35],.008,1.05)
  ground(g,'brick',[7.1,16,-6.9,-2.9],.008,1.05)
  ground(g,'slab',[4.9,10.9,-8.5,-6.9],.012,.9,0x55c41e) // зелёная зона у тележек
  box(g,curb,-4.3,.03,-5.9,.12,.1,5.1);box(g,curb,-10.2,.03,-3.3,11.7,.1,.12)
  // Разметка стоянки: линии короче к краям, местами стёрты.
  const worn=texture((c,w,h)=>{c.fillStyle='#b4b7bd';c.fillRect(0,0,w,h);const rnd=seed(29);for(let i=0;i<900;i++){c.fillStyle=rnd()>.4?'#4a4d55aa':'#d8dade66';c.fillRect(rnd()*w,rnd()*h,1+rnd()*4,1+rnd()*9)}},64,512),chalk=wet(new T.MeshStandardMaterial({map:worn,roughness:.5,metalness:.05}),.8,.015,true)
  for(const [x,z,w,d] of [[-3.1,1.5,.11,3],[-3.1,-1.7,.11,1.9],[3.3,1.2,.11,3.4],[3.3,-1.8,.11,1.5],[-5.9,1.2,.11,4],[6.1,1.2,.11,4.4],[8.9,1.2,.11,4.4],[-8.7,1.2,.11,4]]){const m=mesh(g,new T.PlaneGeometry(w,d),chalk,x,.006,z);m.rotation.x=-pi/2;m.receiveShadow=true}
  // Крышка люка.
  const lid=texture((c,w)=>{
    c.fillStyle='#5b5d64';c.fillRect(0,0,w,w);c.fillStyle='#2b2d33';c.beginPath();c.arc(w/2,w/2,w*.43,0,7);c.fill()
    c.fillStyle='#63666e';for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++)if(Math.hypot(i,j)<6)c.fillRect(w/2+i*16-5,w/2+j*16-5,10,10)
  },256,256)
  const cover=mesh(g,new T.CircleGeometry(.43,40),wet(new T.MeshStandardMaterial({map:lid,roughness:.4,metalness:.5}),.9,.015,true),1.12,.012,1.18);cover.rotation.x=-pi/2
}

/* ---------- здание ---------- */
function facade(g){
  // Два красных блока, между ними серая ниша с высоким окном.
  box(g,brick,-3,8,GLASS-.8,13.4,7,1);box(g,slate,6.7,7.7,GLASS-1.3,6.2,6.4,1);box(g,brick,13.3,7.9,GLASS-.8,7.2,6.8,1)
  const pane=paint(0x141b2b,.12,.6),lit=tone(0xffd9a0,.85),lamp=tone(0xfff1d8,2.4)
  const window=(x,y,w,h,z,on)=>{
    box(g,black,x,y,z,w+.12,h+.12,.1);box(g,on?lit:pane,x,y,z+.04,w,h,.06)
    if(on){box(g,lamp,x,y+h*.33,z+.08,w*.62,.05,.02);box(g,brick,x-w*.31,y-h*.3,z+.08,w*.2,h*.36,.02);box(g,slate,x+w*.2,y-h*.36,z+.08,w*.34,h*.24,.02)}
  }
  const wall=GLASS-.28
  for(const [x,w,on] of [[-6.1,1.4,0],[-3.4,1.9,1],[-.9,1.5,0],[1.1,1.5,0]])window(x,5.42,w,1.35,wall,on)
  for(const [x,w,on] of [[-2.2,1.9,0],[.4,1.4,1]])window(x,8.3,w,1.4,wall,on)
  for(const [x,w,on] of [[12,1.7,1],[14,1.5,0]])window(x,5.4,w,1.3,wall,on)
  box(g,brick,6.7,6.8,GLASS-.76,4.7,4.8,.1)
  for(let i=-1;i<=1;i++)for(const y of [5.45,7.8])window(6.7+i*1.42,y,1.3,y>6?2.1:1.9,GLASS-.7,i===0&&y<6)
  // Козырёк: алюминиевые панели со стыками, под ним тёмный потолок с лампами и белые колонны.
  for(let i=-3;i<=5;i++)box(g,alu,i*3.15+.6,4.02,EDGE,3.11,.96,.12)
  const mid=3.79,long=28.4;box(g,alu,mid-long/2,4.02,(EDGE+GLASS)/2,.1,.96,2.7)
  box(g,black,mid,4.5,(EDGE+GLASS)/2-.1,long,.08,2.9);box(g,black,mid,3.55,EDGE-.02,long,.06,.2);box(g,black,mid,3.6,(EDGE+GLASS)/2,long,.1,2.7)
  for(const x of [-9.95,-5.5,.3,6.1,11.9]){tube(g,0xd9dad6,x,1.78,EDGE-.55,.13,3.56);shadow(g,x,.02,EDGE-.55,1,1,.7)}
  for(let i=-5;i<=5;i++){
    const x=i*1.93+.1;tube(g,warm,x,3.53,-10.5,.085,.03)
    light(g,0xffe2b8,x,.02,-10.4,2.3,1.9,.16,true)
  }
}
// Зал за стеклом настоящий, с глубиной: ряды ламп, стеллажи, кассы. Поэтому он сдвигается вместе с камерой.
function hall(g){
  const far=-20.5,mid=(GLASS+far)/2,shelf=printed(goods(5,1024,512,17),.62),wide=goods(4,1024,256,5);wide.wrapS=T.RepeatWrapping;wide.repeat.x=3
  const plaster=tone(0xdfe6ee,.4),dark=tone(0x2b2f38,.8),grey=tone(0x565c68,.8),yellow=tone(0xffd400,.8)
  box(g,plaster,.2,3.42,mid,20.8,.06,8.6);box(g,tone(0xcfd3da,.34),.2,-.02,mid,20.8,.06,8.6)
  box(g,plaster,.2,1.7,far,20.8,3.5,.1);box(g,plaster,-10.2,1.7,mid,.1,3.5,8.6);box(g,plaster,10.6,1.7,mid,.1,3.5,8.6)
  box(g,printed(wide,.6),.2,1.1,far+.1,20.6,2.1,.08)
  for(let i=0;i<9;i++)box(g,cold,i*2.4-9.2,3.34,mid,.1,.05,7.8)
  for(const z of [-13.4,-16.4])box(g,cold,.2,3.33,z,20,.05,.09)
  for(const x of [-8.6,-6.4,1.6,3.8,6,8.2])box(g,shelf,x,.85,-17.6,.95,1.7,3.6)
  for(const [x,c] of [[-8,0x3d8c3a],[-3.4,0xe3101c],[2.6,0x0a4aa8],[7.4,0xffd400]])box(g,tone(c,.75),x,2.72,far+.2,2.4,.44,.06)
  // Слева хлебный отдел, там свет тёплый.
  const crust=tone(0xc98238,.75),glowing=tone(0xffd08a,1.7)
  box(g,tone(0x6b4426,.6),-8.9,1.25,-15.4,2.7,2.5,.6);sign(g,'BACKSHOP',-8.9,2.72,-15.05,2.2,.36,'#ffe9c0','#5b3218')
  for(let r=0;r<4;r++){
    box(g,tone(0x3a2415,.7),-8.9,.5+r*.52,-15.05,2.5,.44,.05);box(g,glowing,-8.9,.7+r*.52,-15,2.4,.03,.05);box(g,tone(0x9b6a3c,.7),-8.9,.3+r*.52,-14.95,2.5,.05,.3)
    for(let i=0;i<9;i++)ball(g,crust,-9.96+i*.265,.4+r*.52,-14.95,.12,r%2?.07:.09,.1)
  }
  // Кассы: лента, экран, номер над головой. За ними люди.
  const coat=[0x2455a8,0x3f9a4c,0xc23a34,0xd6a23a,0x5b6170],skin=tone(0xd89a78,.7)
  for(let i=0;i<4;i++){
    const x=1.2+i*2.5;box(g,dark,x,.46,-14.2,1.7,.92,.62);box(g,grey,x-.1,.95,-14.2,1.5,.06,.5);box(g,yellow,x,.88,-13.88,1.7,.05,.02)
    box(g,dark,x+.62,1.34,-14.25,.34,.28,.05);box(g,tone(0x59b7ff,1.3),x+.62,1.34,-14.21,.29,.22,.02);box(g,yellow,x,2.62,-14.1,.34,.34,.05);sign(g,String(i+1),x,2.62,-14.06,.3,.3,'#0b3f9c',null)
  }
  for(const [i,[x,z]] of [[-7.6,-13.6],[-2.6,-14.4],[-.4,-15],[1.9,-14.9],[4.5,-14.9],[7,-13.4]].entries()){
    ball(g,tone(coat[i%5],.75),x,.86,z,.25,.62,.2);ball(g,skin,x,1.62,z,.17,.2,.17);ball(g,dark,x,1.7,z-.03,.18,.17,.18)
  }
}
function front(g){
  // Стойки и перемычки. У дверей рама выше, справа длинный ряд узких окон.
  for(const y of [.06,3.46])box(g,black,.2,y,GLASS,20.9,.16,.16)
  box(g,black,-3.25,2.42,GLASS,3.9,.12,.18);box(g,black,-9.1,2.42,GLASS,2.2,.1,.14)
  for(const x of [-10.2,-8.15,-5.25,-4.3,-3.25,-2.2,-1.3,...Array.from({length:9},(_,i)=>i*1.32-.02)])box(g,black,x,1.75,GLASS,.09,3.5,.17)
  box(g,steel,5.2,.98,GLASS+.12,10.4,.06,.05)
  // Двери: жёлтые наклейки с часами работы и зелёный указатель выхода.
  const hours=texture((c,w,h)=>{c.fillStyle='#ffe600';c.fillRect(0,0,w,h);line(c,'Geöffnet ab',w/2,46,38,'#0b3f9c',w-20);line(c,'7 Uhr',w/2,122,82,'#0b3f9c',w-24)},256,192)
  for(const x of [-3.78,-2.72])mesh(g,new T.PlaneGeometry(.56,.42),printed(hours,.95),x,1.86,GLASS+.05)
  box(g,tone(0x12b45a,1.5),-3.25,2.78,GLASS-.5,.42,.2,.04);sign(g,'EXIT',-3.25,2.78,GLASS-.47,.36,.16,'#f2fff4',null)
  for(const [n,x] of [[0,1.96],[1,4.6],[2,7.24],[0,9.88]]){mesh(g,new T.PlaneGeometry(1.02,1.53),printed(poster(n),.8),x,2.36,GLASS-.12);box(g,black,x,2.36,GLASS-.15,1.08,1.59,.03)}
  // Под вывеской цветы, у входа стойка с листовками.
  for(let i=0;i<7;i++){const x=-7.95+i*.3;box(g,0x5b3a26,x,.24,GLASS+.62,.24,.3,.24);ball(g,[0xd8344a,0xf2b630,0xe26fa0,0x3c7f3c][i%4],x,.52,GLASS+.62,.15,.17,.15)}
  const news=texture((c,w,h)=>{
    c.fillStyle='#e9eef2';c.fillRect(0,0,w,h);const rnd=seed(31)
    for(let i=0;i<20;i++){
      const x=8+i%5*48,y=8+Math.floor(i/5)*57;c.fillStyle='#ffffff';c.fillRect(x,y,44,53)
      c.fillStyle='hsl('+[8,28,48,95,205,340][Math.floor(rnd()*6)]+' 62% '+(38+rnd()*22)+'%)';c.beginPath();c.roundRect(x+7+rnd()*6,y+5,14+rnd()*12,30+rnd()*8,6);c.fill()
      c.fillStyle='#e3101c';c.fillRect(x+20,y+38,23,13);c.fillStyle='#ffe600';c.fillRect(x+20,y+34,23,5)
    }
    c.fillStyle='#15181f';c.fillRect(0,h-52,w,52);line(c,'Lidl lohnt sich.',w/2,h-25,30,'#ffffff',w-20,'bold')
  },256,288)
  mesh(g,new T.PlaneGeometry(1.15,1.3),printed(news,.72),-.45,1.13,EDGE-.5);box(g,steel,-.45,1.13,EDGE-.54,1.24,1.4,.05)
  for(const s of [-1,1])box(g,steel,-.45+s*.58,.34,EDGE-.54,.05,.68,.05)
  // Вывеска светится сама, на плитку ложится её отсвет.
  const logo=texture((c,w)=>badge(c,w/2,w/2,w),512,512)
  box(g,blue,-7.35,2.2,GLASS+.2,2.06,2.06,.2);mesh(g,new T.PlaneGeometry(2,2),printed(logo,1.05),-7.35,2.2,GLASS+.31)
  glow(g,0xffd21c,-7.35,2.2,GLASS+.5,4.4,.2);light(g,0xffd640,-7.35,.02,-10.2,3.4,3.4,.22,true)
  // Свет витрины на плитке и дальше на асфальте.
  light(g,0xdfeeff,.4,.022,-10.2,24,4.6,.3,true)
  // Дуги для велосипедов.
  for(let i=0;i<6;i++){const z=EDGE-.75,x=2+i*.72;for(const s of [-1,1])rod(g,steel,[x,0,z+s*.4],[x,.78,z+s*.4],.026);rod(g,steel,[x,.79,z-.4],[x,.79,z+.4],.026)}
}

/* ---------- фонари, деревья, улица ---------- */
const beam=texture((c,w,h)=>{
  // Столб света в дожде: узкий у лампы, к земле шире и слабее.
  const img=c.createImageData(w,h)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=y/h,half=.05+.45*v,u=Math.abs(x/w-.5)/half,i=(y*w+x)*4;img.data[i]=img.data[i+1]=img.data[i+2]=255;img.data[i+3]=255*Math.max(0,1-u)**1.5*(1-v)**1.4}
  c.putImageData(img,0,0)
},128,128)
function shaft(g,color,x,top,z,w,power){
  const m=mesh(g,new T.PlaneGeometry(w,top),new T.MeshBasicMaterial({map:beam,color,opacity:power,transparent:true,depthWrite:false,blending:T.AdditiveBlending}),x,top/2,z);m.renderOrder=2
}
function lamps(g){
  // Двурогий фонарь парковки справа и уличный слева, под платаном.
  tube(g,slate,7.5,2.2,-8.9,.06,4.4,.09)
  for(const s of [-1,1]){
    link(g,slate,[7.5,4.3,-8.9],[7.5+s*.95,4.52,-8.9],.035);const head=box(g,slate,7.5+s*1.1,4.52,-8.9,.62,.09,.3,.03);head.rotation.z=s*.16
    const bulb=box(g,warm,7.5+s*1.08,4.465,-8.88,.46,.03,.22);bulb.rotation.z=s*.16
    glow(g,0xffc27a,7.5+s*1.08,4.44,-8.7,2.6,.55);shaft(g,0xffcf94,7.5+s*1.08,4.44,-8.7,4.4,.2)
  }
  light(g,0xffc98a,7.5,.026,-7.6,7,4.6,.2,true);light(g,0xffcf94,7.5,4.05,EDGE+.08,5.4,2,.3)
  tube(g,slate,-8.05,2.15,-8.2,.055,4.3,.08);link(g,slate,[-8.05,4.24,-8.2],[-6.95,4.4,-8.1],.035)
  box(g,slate,-6.8,4.4,-8.1,.6,.1,.28,.03);box(g,sodium,-6.8,4.34,-8.1,.44,.03,.2)
  glow(g,0xff8a2c,-6.8,4.3,-7.9,3.4,.62);shaft(g,0xff9a48,-6.8,4.3,-7.9,5,.24);light(g,0xff8f3a,-6.8,.026,-6.9,7,5,.36,true);light(g,0xff8f3a,-6.8,4.05,EDGE+.08,5,2.2,.42)
}
// Лист платана, пять острых лопастей. Треугольники смотрят в обе стороны, чтобы лист не пропадал с изнанки.
const leaf=(()=>{
  const half=[[.16,.62],[.4,.74],[.36,.44],[.88,.48],[.7,.17],[.98,-.1],[.5,-.2],[.52,-.46],[.05,-.36],[.035,-.9]],s=new T.Shape()
  s.moveTo(0,1);for(const [x,y] of half)s.lineTo(x,y);for(const [x,y] of half.reverse())s.lineTo(-x,y);s.closePath()
  const geo=new T.ShapeGeometry(s),i=[...geo.index.array];geo.setIndex([...i,...i.reverse()]);return geo
})()
function platan(g){
  const rnd=seed(47),bark=paint(0x4e473c,.85,0),pale=paint(0x686050,.85,0),all=group(g,-9.1,0,-7.1)
  tube(all,bark,0,1.7,0,.2,3.4,.3);link(all,bark,[0,3.2,0],[1.5,4.7,.3],.12);link(all,bark,[0,3,0],[-1.2,4.8,.2],.13);link(all,bark,[1.5,4.7,.3],[3.4,5.2,.5],.07);link(all,bark,[0,3.3,0],[.4,5.4,-.3],.12)
  for(let i=0;i<16;i++){const a=rnd()*7,y=.3+rnd()*3;const q=.225-y*.027;ball(all,pale,Math.cos(a)*q,y,Math.sin(a)*q,.09,.12+rnd()*.14,.09)}
  // Каждый лист подсвечен фонарём, который висит под кроной: чем ближе, тем ярче.
  const n=980,leaves=add(all,new T.InstancedMesh(leaf,new T.MeshBasicMaterial(),n)),M=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(),P=new T.Vector3(),S=new T.Vector3(),C=new T.Color(),bulb=new T.Vector3(2.3,4.2,-.9)
  const bunch=[[3.2,5,.6,.95],[2.1,5.3,.4,1.1],[.7,5.5,0,1.3],[-.8,5.2,.2,1.3],[3.9,4.7,.8,.6],[1.2,4.7,1,.8],[-1.8,4.6,.6,.9]]
  for(let i=0;i<n;i++){
    const [x,y,z,r]=bunch[i%bunch.length],a=rnd()*7,b=Math.acos(rnd()*2-1),d=r*Math.cbrt(rnd())
    P.set(x+Math.sin(b)*Math.cos(a)*d*1.25,y+Math.cos(b)*d*.72,z+Math.sin(b)*Math.sin(a)*d)
    leaves.setMatrixAt(i,M.compose(P,Q.setFromEuler(E.set(rnd()*6,rnd()*6,rnd()*6)),S.setScalar(.09+rnd()*.05)))
    leaves.setColorAt(i,C.setHSL(.035+rnd()*.06,.78,.24+rnd()*.16).multiplyScalar(.1+2.4/(1+P.distanceTo(bulb)**2*1.1)))
  }
  leaves.frustumCulled=false
}
// Опавшие листья: гуще у бордюров.
function litter(g){
  const rnd=seed(83),n=230,m=add(g,new T.InstancedMesh(leaf,new T.MeshStandardMaterial({roughness:.45}),n)),M=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(),P=new T.Vector3(),S=new T.Vector3(),C=new T.Color()
  for(let i=0;i<n;i++){
    const k=i%5
    k<2?P.set(-4.16+rnd()*.34,.016,-8.2+rnd()*5.2):k<3?P.set(-14+rnd()*10,.016,-3.12+rnd()*.4):P.set((rnd()-.5)*17,.014,-7+rnd()*9.6)
    m.setMatrixAt(i,M.compose(P,Q.setFromEuler(E.set(-pi/2+(rnd()-.5)*.24,(rnd()-.5)*.24,rnd()*7)),S.setScalar(.06+rnd()*.05)));m.setColorAt(i,C.setHSL(.05+rnd()*.07,.75,.24+rnd()*.2))
  }
  m.receiveShadow=true
}
function street(g){
  // Слева от здания улица: дома, ряд оранжевых фонарей, кусты.
  const rnd=seed(12),house=paint(0x252a3d,.9,0),win=tone(0xffc773,.62),cool=tone(0xbcd4ff,.42),bush=paint(0x14241a,.95,0)
  for(let i=0;i<5;i++){
    const x=-13.4-i*4.4,h=4.2+rnd()*3.4,z=-22-rnd()*3;box(g,house,x,h/2,z,4,h,2)
    for(let y=1.2;y<h-.5;y+=1.15)for(let k=0;k<4;k++)if(rnd()>.62)box(g,rnd()>.3?win:cool,x-1.35+k*.9,y,z+1.02,.42,.62,.03)
  }
  for(let i=0;i<4;i++){const x=-11.8-i*3.4,z=-15.5-i*1.3;tube(g,black,x,2.1,z,.05,4.2);box(g,sodium,x+.3,4.2,z,.5,.05,.16);glow(g,0xff8a2c,x+.3,4.15,z+.1,2.6,.6);light(g,0xff8f3a,x,.03,z+.8,5,3.4,.5,true)}
  for(let i=0;i<14;i++)ball(g,bush,-17.4+i*.62,.42,-9.5+rnd()*.2,.52,.5+rnd()*.14,.42)
}
// Светофор на улице и машина, которая проезжает мимо.
function traffic(dyn){
  tube(dyn,black,-12.4,1.5,-12.6,.045,3);box(dyn,black,-12.4,2.85,-12.6,.3,.86,.2,.04)
  const lamps=[[0xff2a1c,3.12],[0xffb020,2.85],[0x2dff8a,2.58]].map(([c,y])=>{const g=group(dyn,-12.4,y,-12.48);ball(g,tone(c,3),0,0,0,.09,.09,.03);glow(g,c,0,0,.05,1.3,.5);return g})
  const passer=group(dyn);for(const z of [-.5,.5])glow(passer,0xfff0d0,0,.62,z,1.5,.85)
  light(passer,0xffe9c4,1.6,.03,0,4.6,2.4,.7,true);glow(passer,0xff2418,-3.6,.7,.5,1,.6);box(passer,black,-1.8,.7,0,3.5,.6,1.5,.2);box(passer,black,-2,1.15,0,1.9,.5,1.3,.2)
  return t=>{
    const beat=t%15;lamps.forEach((g,i)=>{g.visible=i===(beat<8?2:beat<9.4?1:0)})
    const x=-40+(t*7.5)%62;passer.position.set(x,0,-14.4);passer.visible=t>0&&x<-11.9
  }
}
// Почтовые ячейки: сторона с дверцами, серый бок, лампа на козырьке.
function packstation(root){
  const g=group(root,5.35,0,-6.35);g.rotation.y=-.66
  const doors=texture((c,w,h)=>{
    const fade=c.createLinearGradient(0,0,0,h);fade.addColorStop(0,'#ffd21f');fade.addColorStop(.5,'#f0b400');fade.addColorStop(1,'#a87200')
    c.fillStyle=fade;c.fillRect(0,0,w,h);c.strokeStyle='#5d430688';c.lineWidth=4
    const cols=[0,86,172,258,344,450,556,642,728,814,900,w]
    cols.slice(0,-1).forEach((x,i)=>{
      const n=[7,7,9,7,5,0,7,9,7,7,5][i];c.strokeRect(x,0,cols[i+1]-x,h)
      for(let k=1;k<n;k++){c.beginPath();c.moveTo(x,k*h/n);c.lineTo(cols[i+1],k*h/n);c.stroke()}
      for(let k=0;k<n;k++){c.fillStyle='#ffffff30';c.fillRect(x+3,k*h/n+3,cols[i+1]-x-6,3)}
    })
    c.fillStyle='#20242c';c.beginPath();c.roundRect(466,196,74,150,8);c.fill();c.fillStyle='#8fe0ff';c.fillRect(476,206,54,76);c.fillStyle='#ffcc00';c.fillRect(484,300,38,10)
    c.save();c.transform(1,0,-.2,1,20,0);line(c,'DHL',505,92,46,'#d40511',84);c.restore()
    c.fillStyle='#ffffff';c.fillRect(640,34,372,84);c.font='italic 900 50px Arial, sans-serif';c.textAlign='left';c.textBaseline='middle';c.fillStyle='#d40511';c.fillText('PACK',654,78);c.fillStyle='#1b1d22';c.fillText('STATION',796,78,206)
  },1024,600)
  box(g,0x9da1a8,0,1.19,0,3.5,1.94,.72);mesh(g,new T.PlaneGeometry(3.44,1.9),printed(doors,.86),0,1.19,.366)
  box(g,black,0,.11,0,3.5,.22,.74);box(g,alu,0,2.2,.04,3.6,.09,.86);box(g,curb,0,.03,.3,4.2,.08,1.7)
  box(g,0xffcc00,1.756,1.8,0,.012,.34,.72);const end=sign(g,'DHL',1.766,1.8,0,.6,.3,'#d40511',null,'900',true);end.rotation.y=pi/2
  box(g,alu,-.24,2.27,.5,.5,.05,.5);box(g,warm,-.24,2.24,.62,.44,.03,.12);glow(g,0xffdca0,-.24,2.2,.74,1.7,.5);light(g,0xfff0c8,-.24,1.7,.38,2.9,1.7,.42);light(g,0xffcf5a,0,.09,1.2,4.2,2.2,.2,true)
  shadow(g,0,.075,.1,4.4,1.8,.6)
}
// Щит заправки для электромобилей с вилкой и навес с тележками.
function shelter(g){
  for(const x of [6.5,8.2,9.9])for(const z of [-8.2,-7.1])tube(g,steel,x,1.08,z,.035,2.16)
  light(g,0x9fc4d8,8.2,1.15,-8.2,4.6,2.6,.2);light(g,0x9fc4d8,8.2,1.15,-7.08,4.6,2.6,.1);for(const z of [-8.38,-6.92])box(g,steel,8.2,2.17,z,3.7,.07,.05)
  box(g,cold,8.2,2.12,-7.65,2.9,.03,.06);light(g,0xe6f4ff,8.2,.03,-7.4,4.2,2.4,.2,true);glow(g,0xcfe8ff,8.2,2.1,-7.5,2.4,.2)
  const board=group(g,10.75,0,-7.3);board.rotation.y=-.3
  const s=new T.Shape();s.moveTo(-.75,0);s.lineTo(-.75,2.3);s.quadraticCurveTo(-.7,2.62,0,2.66);s.quadraticCurveTo(.7,2.62,.75,2.3);s.lineTo(.75,0);s.closePath()
  mesh(board,new T.ExtrudeGeometry(s,{depth:.16,bevelEnabled:false}),blue,0,0,-.08)
  mesh(board,new T.PlaneGeometry(.62,.62),printed(texture((c,w)=>badge(c,w/2,w/2,w),256,256),1.1),0,2.1,.09);sign(board,'E-LADESTATION',0,1.62,.09,1.2,.16,'#ffffff',null)
  const fork=group(board,.62,2.5,.12);fork.rotation.z=-.5
  for(const x of [-.1,.1])box(fork,tone(0xfff36a,1.5),x,.36,0,.06,.4,.05);box(fork,tone(0x9be02a,1.2),0,.05,0,.34,.3,.08);box(fork,tone(0x9be02a,1.2),0,-.3,0,.09,.5,.06)
}
// Указатель на въезде: жёлтая стрелка в раме из труб.
function pointer(root){
  const g=group(root,-6.5,0,-3.02);g.rotation.y=.1
  const map=texture((c,w,h)=>{c.fillStyle='#ffe014';c.beginPath();for(const p of [[0,0],[.84,0],[1,.5],[.84,1],[0,1]])c.lineTo(p[0]*w,p[1]*h);c.fill();word(c,w*.42,h*.5,w*.62)},512,160)
  mesh(g,new T.PlaneGeometry(1.5,.47),printed(map,.92,{transparent:true}),0,1.22,.05)
  for(const s of [-1,1])rod(g,steel,[s*.83,0,0],[s*.83,1.53,0],.032);for(const y of [1.53,.92])rod(g,steel,[-.83,y,0],[.83,y,0],.032)
  light(g,0xffe680,0,1.22,.06,1.9,.8,.18)
}

/* ---------- арена ---------- */
export function lidl(scene,g,dyn){
  scene.background=texture((c,w,h)=>{
    // Небо после заката: облака подсвечены только городом снизу.
    const sky=c.createLinearGradient(0,0,0,h);for(const [k,v] of [[0,'#070b1a'],[.3,'#0e1530'],[.5,'#1b2443'],[.62,'#33324d'],[1,'#141726']])sky.addColorStop(k,v)
    c.fillStyle=sky;c.fillRect(0,0,w,h);const rnd=seed(5)
    for(let i=0;i<70;i++){const x=rnd()*w,y=rnd()*h*.6,r=40+rnd()*110,cloud=c.createRadialGradient(x,y,0,x,y,r);cloud.addColorStop(0,i%3?'#2a345814':'#5a486016');cloud.addColorStop(1,'#2a345800');c.fillStyle=cloud;c.fillRect(x-r,y-r,r*2,r*2)}
  },1024,512)
  yard(g);facade(g);hall(g);front(g);lamps(g);platan(g);litter(g);street(g);packstation(g);shelter(g);pointer(g)
  const loud=car(dyn,'mini',0x1b2748,'WN PULT 5',{x:-6.9,z:-4.75,turn:.05})
  car(g,'estate',0xa7adb6,'WN BOXX 1',{x:-7.1,z:-6.95,turn:-.03});car(g,'suv',0xe6e8ea,'WN MAXA 4',{x:9.8,z:-4.5,turn:pi-.04})
  batch(loud.all)
  // Тележки под навесом вложены одна в другую, ещё одну бросили на парковке.
  const carts=group(dyn);for(const z of [-7.95,-7.4])for(let i=0;i<7;i++)trolley(group(carts,6.95+i*.36,0,z),false)
  batch(carts)
  const lost=group(g,6.2,0,-1.9);lost.rotation.y=-2.5;trolley(lost);shadow(lost,0,.02,0,2,1.4,.6)
  const wetAir=rain(dyn,{field:[-13,-9.2,26,17,8.6],eaves:[[-10.4,17,3.5,EDGE+.08]],roofs:[[6.4,-8.4,3.6,1.5,2.23],[-8.4,-5.5,3,1.4,1.46]],
    lamps:[[-2.5,6.4,2.6,1.1,0xffd9a8],[7.5,4.3,-8.5,2.2,0xffc88c],[-6.8,4.2,-7.8,2.6,0xff9440],[.5,2.4,-9.4,1.5,0xdcebff],[6,2.2,-5.6,.9,0xffd77a],[-6.7,2.2,-10.8,.9,0xffd84a]]})
  // Листья, которые ещё падают с платана.
  const leaves=group(dyn),falling=Array.from({length:7},(_,i)=>{const m=mesh(leaves,leaf,tone([0xd9772a,0xb8551f,0xe0a03a][i%3],.6),0,0,0);m.scale.setScalar(.1);return m})
  const road=traffic(dyn)
  let rattle=0,anger=0,alarm=0
  function tick(t,dt){
    drizzle.value=t;wetAir.visible=leaves.visible=t>0 // при уменьшенном движении часы стоят: капли и листья не должны висеть в воздухе
    road(t);rattle*=Math.exp(-dt*4.2);anger*=Math.exp(-dt*.35);alarm=Math.max(0,alarm-dt)
    carts.position.set(Math.sin(t*39)*.024*rattle,Math.abs(Math.sin(t*31))*.03*rattle,0)
    loud.alarm(alarm>0&&(t*1.7)%1<.5)
    loud.all.position.y=Math.abs(Math.sin(t*24))*.03*rattle
    falling.forEach((m,i)=>{
      const u=(t*.13+i*.143)%1
      m.position.set(-8.2+i*.75+Math.sin(u*11+i)*.5+u*.8,4.5*(1-u)+.05,-5.6+i%3*.7);m.rotation.set(u*9+i,u*13,i+u*5)
    })
  }
  // Удары злят сигнализацию: после двух-трёх сильных подряд машина мигает поворотниками.
  tick.jolt=k=>{rattle=Math.max(rattle,k);anger+=k;if(anger>1.3&&!alarm){anger=0;alarm=2.95;siren()}}
  return tick
}
/* ---------- добивание «В корзину!» ---------- */
// Тележка въезжает из-за спины соперника, подхватывает его, разворачивается и увозит. Сверху шлёпается ценник.
export function cartFinish(root){
  const all=group(root),cart=group(all);trolley(cart).scale.setScalar(2.45);batch(cart)
  const tag=group(all),price=texture((c,w,h)=>{
    c.fillStyle='#ffe600';c.fillRect(0,0,w,h);c.fillStyle='#e3101c';c.fillRect(0,h*.3,w,h*.7)
    line(c,'HAMMER-PREIS',w/2,h*.16,50,'#c40d18',w-40);line(c,'−42 %',w/2,h*.66,170,'#ffffff',w-50)
  },512,320)
  const pose=new T.Euler(),bend=new T.Quaternion(),whirl=new T.Quaternion()
  box(tag,0xffe600,0,0,-.03,1.5,.95,.05,.02);mesh(tag,new T.PlaneGeometry(1.44,.9),printed(price,1),0,0,.002)
  return (active,x,s,t,move,calm)=>{
    all.visible=active
    if(!active)return
    const come=smooth((t+.1)/.56),grab=smooth((t-.26)/.32),leave=clamp((t-1.42)/1.2),turn=calm?0:smooth((t-.62)/.55),hop=calm?0:Math.abs(Math.sin((t-.7)*9))*Math.exp(-Math.max(0,t-.7)*3.4)*Number(t>.7)
    const px=x-s*(7.6*(1-come)+8.4*leave*leave),face=(s>0?0:pi)+turn*pi*s,tilt=calm?0:.13*Math.sin((t-.62)*9)*Math.exp(-Math.max(0,t-.62)*3)*Number(t>.62)
    cart.position.set(px,.22*hop,0);cart.rotation.set(0,face,tilt)
    // Соперник валится в корзину на спину, дальше едет вместе с ней. У второго бойца своя ось x смотрит влево.
    move.scale=1-.27*grab;move.x=s*(px-x)*grab;move.y=1.02*grab+1.1*Math.sin(pi*grab)*Number(!calm)+.22*hop;
    // Сначала наклон, потом разворот вместе с тележкой вокруг вертикали.
    bend.setFromEuler(pose.set(0,0,1.02*grab,'XYZ'));whirl.setFromEuler(pose.set(0,turn*pi*s,0,'XYZ')).multiply(bend)
    pose.setFromQuaternion(whirl,'ZYX');move.rx=pose.x;move.ry=pose.y;move.rz=pose.z
    const stick=smooth((t-.98)/.16)
    tag.visible=t>.9;tag.position.set(px,1.76+(1-stick)*3+.22*hop,1.06+(1-stick)*.6);tag.rotation.z=-.1*s+tilt;tag.scale.setScalar(1+.7*(1-stick))
  }
}
