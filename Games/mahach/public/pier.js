// Fridas Pier: верхняя палуба грузового судна на Неккаре в Штутгарте, закат. По снимкам места: слева причал с портальным краном
// и красным контейнером, вдали Газкессель, справа шатёр и светящийся бар, над водой на крюке висит диско-шар.
import {T,pi,smooth,group,add,box,ball,tube,link,hoop,paint,shadow,texture,glow,light,batch,mesh} from './model.js'
import {wet} from './post.js'
import {seed,tone,far,shine,poster,lettering,tiled} from './kit.js'

const pine=paint(0x9a6638,.62,.02),larch=paint(0x7a4c2a,.7,.02),iron=paint(0x1c1d26,.5,.35),rust=paint(0x7d3f26,.72,.3),crane=paint(0x4c5268,.7,.25),rope=paint(0x17151b,.9,0)
const bulb=tone(0xffd9a0,2.6),neon=tone(0xeaf1ff,1.5),white=paint(0xd9d3cc,.55,.05)
const EDGE=-5.3 // здесь кончается палуба, дальше вода

/* ---------- закат ---------- */
function heavens(g){
  const rnd=seed(41)
  mesh(g,new T.PlaneGeometry(100,42),far(texture((c,w,h)=>{
    const s=c.createLinearGradient(0,0,0,h);for(const [k,v] of [[0,'#120f2e'],[.3,'#2c1a4f'],[.46,'#6a2a66'],[.57,'#b9446a'],[.65,'#f0764f'],[.71,'#ffb765'],[.76,'#ffd892'],[1,'#ffd892']])s.addColorStop(k,v)
    c.fillStyle=s;c.fillRect(0,0,w,h)
    // Солнце только что ушло за холмы, облака подсвечены снизу.
    const sun=c.createRadialGradient(w*.5,h*.745,0,w*.5,h*.745,w*.2);sun.addColorStop(0,'#fff2c8');sun.addColorStop(.25,'#ffd07acc');sun.addColorStop(1,'#ff8a4a00');c.fillStyle=sun;c.fillRect(0,0,w,h)
    for(let i=0;i<150;i++){
      const y=h*(.3+rnd()*.4),x=rnd()*w,r=20+rnd()*90,low=(y/h-.3)/.4;c.save();c.translate(x,y);c.scale(3.4+rnd()*4,.34)
      const q=c.createRadialGradient(0,r*.25,0,0,0,r);q.addColorStop(0,low>.55?'#ffc58a55':'#e0607a44');q.addColorStop(.6,low>.5?'#c04a6a30':'#4a245a38');q.addColorStop(1,'#4a245a00');c.fillStyle=q;c.fillRect(-r,-r,r*2,r*2);c.restore()
    }
    for(let i=0;i<120;i++){c.fillStyle='rgba(255,240,225,'+rnd()*.7+')';c.fillRect(rnd()*w,rnd()*h*.3,1.4,1.4)}
  },2048,860),{transparent:false}),0,13,-55)
  // Холмы Штутгарта: виноградники террасами, огни домов, телебашня.
  mesh(g,new T.PlaneGeometry(76,9.5),far(texture((c,w,h)=>{
    const ridge=(base,amp,k,p)=>x=>h*(base-amp*(Math.sin(x*k+p)*.6+Math.sin(x*k*2.3+p*2)*.28+Math.sin(x*k*7+p)*.06))
    for(const [f,a,b,lamps] of [[ridge(.42,.2,.0052,.6),'#7a3560','#5d2a55',90],[ridge(.62,.16,.0071,2.2),'#4b2250','#33183f',260],[ridge(.82,.06,.013,1),'#28132f','#180d22',320]]){
      const q=c.createLinearGradient(0,h*.2,0,h);q.addColorStop(0,a);q.addColorStop(1,b);c.fillStyle=q;c.beginPath();c.moveTo(0,h);for(let x=0;x<=w;x+=4)c.lineTo(x,f(x));c.lineTo(w,h);c.fill()
      c.save();c.clip();c.strokeStyle='#00000022';c.lineWidth=1.4;for(let i=0;i<16;i++){c.beginPath();for(let x=0;x<=w;x+=12)c.lineTo(x,f(x)+8+i*7+Math.sin(x*.02)*3);c.stroke()}c.restore()
      for(let i=0;i<lamps;i++){const x=rnd()*w,y=f(x)+6+rnd()**1.5*(h-f(x));c.fillStyle=rnd()>.25?'#ffd48acc':'#cfe4ffbb';c.fillRect(x,y,1.5+rnd()*1.6,1.5+rnd()*1.6)}
    }
    // Телебашня на гребне: тонкий ствол, корзина, красно-белая антенна.
    const x=w*.4,y=h*.44;c.fillStyle='#4a2250';c.beginPath();c.moveTo(x-4.5,y);c.lineTo(x-2,y-92);c.lineTo(x+2,y-92);c.lineTo(x+4.5,y);c.fill()
    c.fillStyle='#3a1b45';c.beginPath();c.moveTo(x-7,y-90);c.lineTo(x-10.5,y-108);c.lineTo(x+10.5,y-108);c.lineTo(x+7,y-90);c.fill();c.fillStyle='#ffd48a';c.fillRect(x-9,y-105,18,2);c.fillRect(x-8,y-99,16,2)
    for(let i=0;i<6;i++){c.fillStyle=i%2?'#f1dcd4':'#c23a3a';c.fillRect(x-1.2,y-116-i*6,2.4,6)}
  },2432,304)),0,3.55,-54).renderOrder=1
}
// Газкессель: сто метров гофрированной стали, пояса галерей и красные огни по кромке.
function gasholder(g){
  const W=360,H=540
  mesh(g,new T.PlaneGeometry(6.6,9.9),far(texture((c,w,h)=>{
    const top=h*.1,x0=w*.06,x1=w*.94,body=c.createLinearGradient(x0,0,x1,0);for(const [k,v] of [[0,'#3d2450'],[.18,'#54305f'],[.5,'#7b4468'],[.78,'#c26a63'],[.93,'#ffb070'],[1,'#c9705a']])body.addColorStop(k,v)
    c.fillStyle=body;c.fillRect(x0,top,x1-x0,h-top);c.fillStyle='#6b3d63';c.beginPath();c.ellipse(w/2,top,(x1-x0)/2,h*.022,0,0,7);c.fill()
    c.beginPath();c.moveTo(x0+30,top);c.quadraticCurveTo(w/2,top-h*.05,x1-30,top);c.fill()
    // Рёбра ближе к краям сгущаются, как на настоящем цилиндре.
    for(let i=1;i<30;i++){const x=w/2-(x1-x0)/2*Math.cos(i/30*pi);c.fillStyle=i%3?'#2a163a33':'#2a163a88';c.fillRect(x-1,top,i%3?1.2:2.4,h-top);c.fillStyle='#ffe0b018';c.fillRect(x+1.4,top,1.2,h-top)}
    for(let y=top;y<h;y+=5){c.fillStyle='#1d0f2e1f';c.fillRect(x0,y,x1-x0,2)}
    for(let i=0;i<6;i++){const y=top+i*(h-top)/5.6;c.strokeStyle='#23122fcc';c.lineWidth=5;c.beginPath();c.ellipse(w/2,y,(x1-x0)/2+3,h*.02,0,0,pi);c.stroke();c.strokeStyle='#ffc08a66';c.lineWidth=1.4;c.beginPath();c.ellipse(w/2,y-3,(x1-x0)/2+3,h*.02,0,0,pi);c.stroke()}
    c.fillStyle='#2b1738';c.fillRect(w*.3,top-h*.045,w*.045,h) // лифтовая шахта
    for(let i=0;i<14;i++){c.fillStyle='#ffd99a';c.fillRect(w*.312,top+20+i*36,5,4)}
    for(const k of [.08,.3,.5,.7,.92]){c.fillStyle='#ff4a3a';c.beginPath();c.arc(w*k,top-(k===.5?14:3),4.5,0,7);c.fill()}
  },W,H)),4.9,3.1,-50).renderOrder=2
  for(const [x,y] of [[2.15,7.12],[4.9,7.3],[7.65,7.12]])shine(g,0xff4030,x,y,-49.6,1.2,.8)
}

/* ---------- вода, причал, кран ---------- */
function river(g,dyn){
  const rnd=seed(9)
  const map=tiled((c,w,h)=>{
    c.fillStyle='#3a2350';c.fillRect(0,0,w,h)
    for(let i=0;i<900;i++){const k=rnd();c.fillStyle=k>.8?'#ffb06acc':k>.5?'#c2566faa':k>.25?'#5a2f6688':'#1c1236aa';c.fillRect(rnd()*w,rnd()*h,14+rnd()*90,1+rnd()*2.6)}
  },1024,90,46,16)
  const water=mesh(dyn,new T.PlaneGeometry(90,46),new T.MeshBasicMaterial({map}),0,-1.15,EDGE-23);water.rotation.x=-pi/2
  // Солнечная дорожка к палубе.
  const gleam=mesh(g,new T.PlaneGeometry(13,44),far(texture((c,w,h)=>{for(let i=0;i<520;i++){const y=rnd()*h,k=1-y/h,s=w*(.08+.4*(1-k));c.fillStyle='rgba(255,'+Math.round(170+rnd()*60)+',110,'+(.12+k*.4*rnd())+')';c.fillRect(w/2+(rnd()-.5)*s*2-20,y,10+rnd()*50,1.5+rnd()*2.5)}},256,1024),{blending:T.AdditiveBlending}),2.4,-1.13,-27);gleam.rotation.x=-pi/2
  // Пассажирский теплоход с огнями идёт вниз по реке.
  const boat=group(dyn);box(boat,paint(0xe8e2da,.5,.05),0,-.55,0,7,.8,1.5,.1);box(boat,paint(0x7b2230,.5,.05),0,-.82,0,7.02,.3,1.52);box(boat,paint(0x2a2038,.3,.3),.3,.18,0,5.2,.7,1.2);box(boat,white,.3,.58,0,5.6,.09,1.5)
  for(let i=0;i<11;i++)box(boat,tone(0xffd08a,1.5),-2+i*.46,.18,.61,.34,.42,.02);for(let i=0;i<13;i++)ball(boat,bulb,-2.4+i*.45,.98,.6,.035);link(boat,iron,[-2.5,.98,.6],[3.1,.98,.6],.012)
  batch(boat)
  return t=>{map.offset.set(Math.sin(t*.21)*.004,t*.006);boat.position.set(20-((t*.8+13)%40),.05*Math.sin(t*1.3),-15)}
}
function quay(g){
  // Стенка из стальных шпунтов, булыжник, деревья.
  const pile=tiled((c,w,h)=>{const q=c.createLinearGradient(0,0,w,0);for(const [k,v] of [[0,'#2a2331'],[.3,'#6a5560'],[.55,'#54434f'],[.8,'#1c1722'],[1,'#2a2331']])q.addColorStop(k,v);c.fillStyle=q;c.fillRect(0,0,w,h);c.fillStyle='#8a4a2e55';c.fillRect(0,h*.7,w,h*.3)},128,40,2,.62)
  const wall=new T.MeshStandardMaterial({map:pile,roughness:.8,metalness:.2}),stone=paint(0x2b2432,.95,0)
  const side=mesh(g,new T.PlaneGeometry(40,2),wall,-4.15,-.55,-27.4);side.rotation.y=pi/2;mesh(g,new T.PlaneGeometry(26,2),wall,-17.15,-.55,-7.4)
  box(g,stone,-17,.35,-27.4,25.7,.2,40);box(g,paint(0x5d4f55,.8,0),-4.2,.5,-27.4,.34,.14,40);box(g,paint(0x5d4f55,.8,0),-17.1,.5,-7.5,26,.14,.34)
  const rnd=seed(77),leaf=texture((c,w)=>{const r=seed(5);for(let i=0;i<620;i++){const a=r()*7,d=Math.sqrt(r())*w*.42,x=w/2+Math.cos(a)*d*.92,y=w*.46+Math.sin(a)*d;c.fillStyle=['#1d1430','#2a1a38','#3d2440','#7a4148','#b8644a'][Math.min(4,Math.floor(r()*2.6+(x-y*.4)/w*2.6))];c.beginPath();c.ellipse(x,y,5+r()*11,4+r()*7,r()*3,0,7);c.fill()}c.fillStyle='#1a1024';c.fillRect(w*.48,w*.7,w*.04,w*.3)},256,256)
  const crown=far(leaf);for(const [x,z,s] of [[-15.5,-30,7],[-12,-34,6.4],[-8.8,-38,5.6],[-6.6,-42,4.8],[-20,-27,8],[-5.4,-46,4]])mesh(g,new T.PlaneGeometry(s,s),crown,x+rnd(),.4+s*.48,z).renderOrder=3
  // Другой берег справа.
  for(const [x,z,s] of [[17,-40,5.4],[21,-37,6.6],[13.5,-44,4.6],[25,-34,7.4],[29,-32,8]])mesh(g,new T.PlaneGeometry(s,s),crown,x,-.7+s*.46,z).renderOrder=3
}
function gantry(g){
  // Портальный кран: две ноги на рельсах, балка нависает над водой, под ней кабина. На балке буквы.
  const z=-17,lattice=texture((c,w,h)=>{c.fillStyle='#565c74';c.fillRect(0,0,w,h);c.strokeStyle='#23263a';c.lineWidth=13;for(let i=0;i<8;i++){const x=i*w/8;c.beginPath();c.moveTo(x,h);c.lineTo(x+w/16,0);c.lineTo(x+w/8,h);c.stroke()}c.fillStyle='#737a94';c.fillRect(0,0,w,15);c.fillRect(0,h-15,w,15);c.fillStyle='#8a4a2e44';for(let i=0;i<30;i++)c.fillRect(i*37%w,h*.5+i%5*6,9,30)},1024,64)
  const truss=new T.MeshStandardMaterial({map:lattice,roughness:.7,metalness:.25})
  for(const dz of [-.8,.8])box(g,truss,-5.4,6.05,z+dz,21.4,.95,.16)
  box(g,crane,-5.4,6.55,z,21.4,.1,1.9);box(g,crane,-5.4,5.56,z,21.4,.08,1.9)
  for(const x of [-7.4,-13.4]){for(const dz of [-1.7,1.7]){link(g,crane,[x,.4,z+dz*1.25],[x,5.7,z+dz*.45],.21);link(g,crane,[x-.9*Math.sign(x+10),5.6,z+dz*.45],[x,3.7,z+dz*.78],.11)}box(g,crane,x,.62,z,.6,.42,4.8);box(g,crane,x,2.6,z,.18,.2,2.9)}
  box(g,crane,-9.6,5,z+.4,1.9,1.1,1.6);box(g,tone(0xffd591,1.35),-9.6,5.1,z+1.22,1.5,.56,.03);for(const dx of [-.38,.38])box(g,iron,-9.6+dx,5.1,z+1.25,.06,.6,.03)
  for(const x of [-16,-6,5.1])shine(g,0xff4030,x,6.75,z+.3,1.1,.75)
  link(g,rope,[3.4,5.5,z],[3.4,3.6,z],.03);box(g,iron,3.4,3.5,z,.3,.34,.2);hoop(g,iron,3.4,3.2,z,.13,.045)
  // Буквы Fridas Pier: белые, широкие, светятся.
  const tubes=new T.Color(1,.95,.9)
  for(const [word,x,w] of [['FRIDAS',-3,5.3],['PIER',2.75,3.5]])mesh(g,new T.PlaneGeometry(w,1.08),new T.MeshBasicMaterial({map:texture((c,q,h)=>lettering(c,word,q/2,h*.54,h*.94,1.42,'#ffffff'),w*120|0,130),color:tubes,transparent:true,fog:false,depthWrite:false}),x,4.78,z+1.2).renderOrder=4
  box(g,iron,-.6,5.38,z+1.1,10.4,.05,.05);box(g,iron,-.6,4.2,z+1.1,10.4,.05,.05);for(let i=0;i<9;i++)link(g,iron,[-5.6+i*1.25,5.6,z+1],[-5.6+i*1.25,4.2,z+1.1],.018)
  light(g,0xffd9c4,.2,4.78,z+1.15,12,2.6,.22)
}
function container(g,dyn){
  // Красный морской контейнер на причале, на крыше пляшут неоновые человечки.
  const steel=texture((c,w,h)=>{
    for(let i=0;i<64;i++){const x=i*w/64,q=c.createLinearGradient(x,0,x+w/64,0);for(const [k,v] of [[0,'#a3241f'],[.35,'#c8352a'],[.55,'#8d1c1c'],[1,'#7a1719']])q.addColorStop(k,v);c.fillStyle=q;c.fillRect(x,0,w/64+1,h)}
    c.fillStyle='#5f1115';c.fillRect(0,0,w,13);c.fillRect(0,h-15,w,15)
    lettering(c,'FRIDAS PIER',w*.7,h*.5,h*.34,1.36,'#f6ece4');c.font='900 23px Arial, sans-serif';c.fillStyle='#f6ece4cc';c.textAlign='left';c.fillText('STGT 707188  5',26,48);c.fillText('MAX. BEATS 126 BPM',26,h-36)
    const r=seed(8);for(let i=0;i<70;i++){c.fillStyle='#3a0b0c40';c.fillRect(r()*w,r()*h,3+r()*22,2+r()*9)}
  },1024,224)
  const x=-10,z=-10.6;box(g,paint(0x7a1719,.6,.2),x,1.75,z,11.4,2.6,2.4);mesh(g,new T.PlaneGeometry(11.4,2.6),new T.MeshStandardMaterial({map:steel,roughness:.55,metalness:.15,emissive:0x3a0a0a}),x,1.75,z+1.21)
  light(g,0xff5a4a,x+2,.62,z+2.4,9,2.4,.35,true)
  // Каждый человечек рисуется двумя позами, они сменяются в такт музыке.
  const poses=[[[-.42,1.9],[.45,1.62],[-.34,0],[.36,.06]],[[-.5,1.12],[.38,1.98],[-.16,0],[.5,.16]],[[-.52,1.7],[.52,1.74],[-.46,.05],[.18,0]],[[-.3,2.02],[.56,1.2],[-.4,.1],[.24,0]]]
  const dancer=([la,ra,ll,rl],px,lean)=>{
    const d=group(dyn,px,3.06,z+.7);d.rotation.z=lean;const hip=[0,.78,0],neck=[0,1.42,0],r=.045,bend=(a,b,k)=>{const m=[(a[0]+b[0])/2+k,(a[1]+b[1])/2,0];link(d,neon,a,m,r);link(d,neon,m,b,r);ball(d,neon,...m,r)}
    link(d,neon,hip,neck,r);hoop(d,neon,0,1.66,0,.17,.036);bend(neck,[la[0],la[1],0],-.1);bend(neck,[ra[0],ra[1],0],.1);bend(hip,[ll[0],ll[1],0],-.12);bend(hip,[rl[0],rl[1],0],.14);glow(d,0xb9d0ff,0,1,0,2.6,.13);batch(d);return d
  }
  const crew=[[-13.1,0,1],[-10.9,2,3],[-8.7,1,2],[-6.4,3,0]].map(([px,a,b],i)=>[dancer(poses[a],px,.08),dancer(poses[b],px,-.1),i])
  return t=>crew.forEach(([a,b,i])=>{const on=Math.floor(t*1.05+i*.5)%2===0;a.visible=on;b.visible=!on})
}

/* ---------- палуба ---------- */
function deck(g){
  const rnd=seed(57),map=texture((c,w,h)=>{
    const rows=22,dh=h/rows
    for(let i=0;i<rows;i++)for(let x=-((i*389)%700);x<w;){
      const dw=520+rnd()*420,y=i*dh,l=30+rnd()*13;c.fillStyle='hsl('+(17+rnd()*8)+' '+(34+rnd()*12)+'% '+l+'%)';c.fillRect(x,y,dw-2,dh-2.5)
      c.save();c.beginPath();c.rect(x,y,dw-2,dh-2.5);c.clip()
      for(let k=0;k<46;k++){c.strokeStyle=rnd()>.45?'#2a140f33':'#ffcf9a22';c.lineWidth=.6+rnd()*1.6;const yy=y+rnd()*dh,s=x+rnd()*dw;c.beginPath();c.moveTo(s,yy);c.bezierCurveTo(s+80,yy+rnd()*5-2,s+160,yy+rnd()*5-2,s+120+rnd()*260,yy);c.stroke()}
      if(rnd()>.55){const kx=x+rnd()*dw,ky=y+dh*(.3+rnd()*.4);for(let r=9;r>1;r-=2){c.strokeStyle='#2a140f77';c.lineWidth=1.2;c.beginPath();c.ellipse(kx,ky,r*1.8,r*.8,0,0,7);c.stroke()}}
      c.restore();c.fillStyle='#ffdcae2c';c.fillRect(x,y,dw-2,1.6);c.fillStyle='#120a12';for(const d of [9,dh-11]){c.fillRect(x+7,y+d,4,4);c.fillRect(x+dw-14,y+d,4,4)}
      x+=dw
    }
  },2048,1024)
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=8;map.repeat.set(2,14.3/9.5);map.offset.set(-.5,.1)
  const m=mesh(g,new T.PlaneGeometry(38,14.3),wet(new T.MeshStandardMaterial({map,roughness:.6,metalness:.06}),1.25,.012),0,0,1.85);m.rotation.x=-pi/2;m.receiveShadow=true
  box(g,larch,0,-.5,EDGE-.05,38,1,.12)
  // Фальшборт: белая сталь с именем судна, сверху доска, дальше стойки с тросами.
  box(g,white,-11.6,.36,EDGE,14.5,.66,.08);poster(g,(c,w,h)=>{c.fillStyle='#d9d3cc';c.fillRect(0,0,w,h);c.fillStyle='#8a4a2e33';for(let i=0;i<26;i++)c.fillRect(i*41%w,h*.2+i%7*9,2+i%3,h);lettering(c,'WILHELM KNIPSCHEER',w/2,h*.54,h*.6,1.16,'#7a2a20')},-7,.38,EDGE+.05,4.6,.56,{px:1024,k:.62})
  box(g,pine,0,1.06,EDGE,38,.09,.2,.02)
  for(let j=-11;j<=11;j++)box(g,iron,j*1.5,.53,EDGE,.06,1.02,.07)
  for(const y of [.3,.55,.8])link(g,rope,[-4.4,y,EDGE],[17,y,EDGE],.014)
  // Спасательный круг.
  for(const x of [-4.55,4.1]){
    const r=group(g,x,.72,EDGE+.12);for(let i=0;i<8;i++){const q=mesh(r,new T.TorusGeometry(.33,.085,10,10,pi/4),paint(i%2?0xe23a2c:0xf4efe8,.45,0),0,0,0);q.rotation.z=i*pi/4}
  }
}
function bar(g){
  // Стойка из белых светящихся реек с деревом между ними, на ней бутылки.
  const x=7.5,z=-4.35,milk=tone(0xffd9a6,1.5);box(g,milk,x,.56,z,4.5,1.02,.7);box(g,pine,x,1.13,z+.06,4.8,.1,1.05,.02);box(g,larch,x,.05,z+.02,4.6,.1,.86)
  for(let i=0;i<8;i++)box(g,pine,x,.17+i*.125,z+.37,4.56,.032,.05);for(const s of [-2.26,-.75,.75,2.26])box(g,larch,x+s,.56,z+.37,.07,1.04,.07)
  light(g,0xffc88a,x,.012,z+1.5,7,3.2,.62,true);glow(g,0xffb066,x,.7,z+.7,4.6,.3)
  const rnd=seed(3),glassy=[0x2f6b3a,0x7a3a16,0xe6d9b8,0x9c1f3a,0x2b5a8a].map(c=>paint(c,.12,.3))
  for(let i=0;i<16;i++){const bx=x-2.05+i*.27+rnd()*.05,h=.26+rnd()*.1,m=glassy[Math.floor(rnd()*5)];tube(g,m,bx,1.18+h/2,z-.12+rnd()*.18,.052,h);tube(g,m,bx,1.18+h+.06,z-.03,.02,.13)}
  // Подсвеченный шкаф за баром.
  box(g,larch,x,1.5,z-1.15,4.4,1.5,.1);for(const y of [1.28,1.75]){box(g,pine,x,y,z-1,4.3,.05,.3);box(g,tone(0xff9a5a,1.8),x,y+.04,z-1.08,4.2,.02,.02);for(let i=0;i<15;i++){const m=glassy[Math.floor(rnd()*5)];tube(g,m,x-1.95+i*.28,y+.18,z-.98,.05,.27);tube(g,m,x-1.95+i*.28,y+.37,z-.98,.018,.1)}}
  light(g,0xff8a4a,x,1.7,z-1.09,5.4,2,.5)
}
function tent(g){
  // Растянутый шатёр цвета фуксии на деревянных шестах, край прогибается между оттяжками.
  const poles=[[4.3,-3.1,3.42],[8.1,-3.05,3.3],[6.1,-4.4,4.3],[10.2,-4.6,4.2],[4.5,-5.6,3.3],[8.6,-6.4,3.5]],nx=34,nz=18,geo=new T.PlaneGeometry(1,1,nx,nz),p=geo.attributes.position,color=new Float32Array(p.count*3),C=new T.Color(),warm=new T.Color(0xff9a62),rich=new T.Color(0xc01f63),deep=new T.Color(0x4f0f3c)
  for(let i=0;i<p.count;i++){
    const u=p.getX(i)+.5,v=p.getY(i)+.5,x=3.7+u*8.2,z=-7+v*4.6;let w=0,y=0
    for(const [a,b,h] of poles){const k=1/(.12+(x-a)**2+(z-b)**2)**1.15;w+=k;y+=h*k}
    y/=w;const sag=.34*(1-Math.min(1,poles.reduce((m,[a,b])=>Math.min(m,Math.hypot(x-a,z-b)),9)/1.5))
    y+=sag-.2;const rim=Math.min(u,1-u,v,1-v);y-=.3*Math.exp(-rim*16)
    p.setXYZ(i,x,y,z);const heat=Math.exp(-((x-7.4)**2/9+(z+4.4)**2/3))
    C.copy(deep).lerp(rich,.35+.65*smooth((y-2.7)/1.3)).lerp(warm,.8*heat);C.toArray(color,i*3)
  }
  geo.setAttribute('color',new T.BufferAttribute(color,3));geo.computeVertexNormals()
  mesh(g,geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.85,side:T.DoubleSide,emissive:0x9a1c4e,emissiveIntensity:.62}),0,0,0)
  for(const [x,z,h] of poles){tube(g,pine,x,h/2,z,.05,h,.065);tube(g,rope,x,h-.02,z,.085,.06)}
  for(const [a,b] of [[[3.7,2.75,-2.6],[2.95,1.08,EDGE]],[[3.75,2.7,-6.6],[2.6,1.06,EDGE]],[[11.9,2.7,-2.6],[13,0,-3.2]]])link(g,rope,a,b,.016)
}
function furniture(g){
  // Лежак с чёрной тканью, красные бочки, колонки, кадка с оливой.
  const cloth=texture((c,w,h)=>{c.fillStyle='#17151c';c.fillRect(0,0,w,h);lettering(c,'FRIDAS',w/2,h*.26,58,1.2,'#f4eee6');lettering(c,'PIER',w/2,h*.4,58,1.2,'#f4eee6')},256,512)
  for(const [x,z,turn] of [[5.55,-3.75,-.35],[-5.75,-3.8,.4]]){
    const d=group(g,x,0,z);d.rotation.y=turn
    for(const s of [-1,1]){link(d,pine,[s*.36,.06,.72],[s*.36,1.12,-.72],.03);link(d,pine,[s*.32,.06,-.62],[s*.32,.6,.42],.027)}
    for(const [y,zz] of [[1.12,-.72],[.26,.5],[.06,-.62]])link(d,pine,[-.38,y,zz],[.38,y,zz],.026)
    const geo=new T.PlaneGeometry(.66,1,1,14),p=geo.attributes.position;for(let i=0;i<p.count;i++){const v=p.getY(i)+.5;p.setXYZ(i,p.getX(i),.27+.85*v-.26*Math.sin(pi*v),.5-1.22*v-.02)}geo.computeVertexNormals()
    mesh(d,geo,new T.MeshStandardMaterial({map:cloth,roughness:.9,side:T.DoubleSide}),0,0,0);shadow(d,0,.012,0,1.3,1.6,.6)
  }
  const drum=paint(0xb5261f,.4,.25);for(const [x,z] of [[4.5,-3.4],[-4.5,-3.7]]){tube(g,drum,x,.5,z,.32,1,.32,28);for(const y of [.02,.34,.67,.98])hoop(g,drum,x,y,z,.325,.022).rotation.x=pi/2;tube(g,pine,x,1.04,z,.42,.06,.42,28);tube(g,paint(0xe9b04a,.12,.2),x-.12,1.15,z+.05,.045,.17);tube(g,paint(0xe8d6c4,.12,.2),x+.14,1.17,z-.06,.045,.2);shadow(g,x,.012,z,1.1,1.1,.7)}
  // Колонка клуба: два рупора и басовик.
  const stack=group(g,-7.25,0,-3.95);stack.rotation.y=.42;box(stack,iron,0,.62,0,1.35,1.24,1.05,.04);
  for(const [r,y] of [[.46,.62]]){const c=tube(stack,paint(0x07080c,.6,.1),0,y,.52,r,.04);c.rotation.x=pi/2;hoop(stack,paint(0x4a4f60,.4,.6),0,y,.53,r,.035);ball(stack,paint(0x23252f,.4,.3),0,y,.53,.19,.19,.07)}
  box(stack,tone(0xff2f55,2),0,1.25,.3,1.1,.02,.02);shadow(stack,0,.012,0,2.3,2,.7);tube(stack,pine,.3,1.32,.1,.2,.05);box(stack,paint(0x2b2d3a,.4,.4),-.25,1.31,0,.6,.1,.5,.02);tube(stack,paint(0x0c0d12,.3,.2),-.25,1.37,0,.21,.02)
  const pot=group(g,10.4,0,-3.7);box(pot,larch,0,.36,0,.8,.72,.8);const rnd=seed(21),green=[0x3c5a34,0x56703f,0x2c4530].map(c=>paint(c,.8,0));tube(pot,larch,0,1.1,0,.05,.9);for(let i=0;i<70;i++){const a=rnd()*7,b=rnd()*pi,r=.62*Math.cbrt(rnd());ball(pot,green[i%3],Math.sin(b)*Math.cos(a)*r,1.85+Math.cos(b)*r*.9,Math.sin(b)*Math.sin(a)*r,.13,.05,.08).rotation.set(a,b,a)}
}
function festoon(g){
  const span=(a,b,sag,n)=>{let last;for(let i=0;i<=n;i++){const u=i/n,q=a.map((v,k)=>v+(b[k]-v)*u);q[1]-=sag*4*u*(1-u);if(last)link(g,rope,last,q,.011);last=q;if(i&&i<n){tube(g,iron,q[0],q[1]-.06,q[2],.026,.09);ball(g,bulb,q[0],q[1]-.15,q[2],.06,.075,.06);glow(g,0xff9f40,q[0],q[1]-.15,q[2],.62,.72)}}}
  tube(g,larch,-5.3,2.4,-4.9,.06,4.8,.08);span([-5.3,4.7,-4.9],[4.3,3.4,-3.1],.95,20);span([-5.3,4.7,-4.9],[4.5,3.3,-5.6],.7,16);span([-5.3,4.7,-4.9],[-13,4.9,-3],.8,14)
}
// Диско-шар на крюке ржавой стрелы. Зайчики ползут по палубе.
function mirrorball(g,dyn){
  const x=.3,y=3.75,z=-4.75;link(g,rust,[4.05,0,EDGE+.35],[3.55,4.55,z-.2],.1);link(g,rust,[3.55,4.55,z-.2],[x-.25,4.74,z],.085);link(g,rope,[4.6,1.05,EDGE],[1.9,4.66,z],.018);link(g,rust,[3.72,3.1,z-.05],[2.6,4.62,z-.05],.05)
  for(let i=0;i<4;i++){const h=hoop(g,iron,x,4.62-i*.115,z,.05,.018);h.rotation.y=i%2*pi/2}
  const orb=group(dyn,x,y,z),rnd=seed(13),tiles=texture((c,w,h)=>{
    c.fillStyle='#0b0a12';c.fillRect(0,0,w,h);const rows=16,dh=h/rows
    for(let j=0;j<rows;j++){const n=Math.max(4,Math.round(30*Math.sin((j+.5)/rows*pi))),dw=w/n;for(let i=0;i<n;i++){const k=rnd();c.fillStyle=k>.9?'#ffffff':k>.75?'#f3b3cf':k>.55?'#8d86b4':k>.3?'#5a4f7c':'#2c2546';c.fillRect(i*dw+dw*.05,j*dh+1.4,dw*.9,dh-2.8)}}
  },1024,256)
  mesh(orb,new T.SphereGeometry(.46,40,28),new T.MeshStandardMaterial({map:tiles,metalness:.75,roughness:.2,emissive:0xffffff,emissiveMap:tiles,emissiveIntensity:.32,envMapIntensity:1.3}),0,0,0);tube(orb,iron,0,.47,0,.08,.08)
  shine(g,0xffd0e6,x,y,z-.3,2.2,.3)
  const stars=[[-.2,.18],[.16,-.05],[.02,.3],[-.08,-.24],[.28,.14]].map(([a,b])=>shine(dyn,0xffffff,x+a,y+b,z+.48,.5,.8))
  const count=26,spots=add(dyn,new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:texture((c,w)=>{const q=c.createRadialGradient(w/2,w/2,0,w/2,w/2,w/2);q.addColorStop(0,'#fff');q.addColorStop(.55,'#ffffffb0');q.addColorStop(1,'#ffffff00');c.fillStyle=q;c.fillRect(0,0,w,w)},64,64),transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.34}),count)),M=new T.Matrix4(),Q=new T.Quaternion().setFromEuler(new T.Euler(-pi/2,0,0)),P=new T.Vector3(),S=new T.Vector3(),C=new T.Color()
  spots.frustumCulled=false;spots.renderOrder=1;for(let i=0;i<count;i++)spots.setColorAt(i,C.set([0xffffff,0xff9ad0,0x9adfff,0xffd59a][i%4]))
  return t=>{
    orb.rotation.y=t*.5;stars.forEach((s,i)=>{const v=Math.max(0,Math.sin(t*1.7+i*2.1));s.scale.setScalar(.06+.42*v**3)})
    for(let i=0;i<count;i++){const a=t*.16+i*2.4,r=1.4+(i*.37%1)*5.4;spots.setMatrixAt(i,M.compose(P.set(x*.5+Math.cos(a)*r*1.25,.014,-.7+Math.sin(a)*r*.62),Q,S.set(.3+r*.05,.2+r*.03,1)))}
    spots.instanceMatrix.needsUpdate=true
  }
}

export function pier(scene,g,dyn){
  scene.background=new T.Color(0x3a1c44)
  heavens(g);gasholder(g);quay(g);gantry(g);deck(g);bar(g);tent(g);furniture(g);festoon(g)
  const parts=[river(g,dyn),container(g,dyn),mirrorball(g,dyn)]
  const tick=t=>parts.forEach(f=>f(t));tick(0);return tick
}
