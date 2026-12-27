// Налоговая консультация в ночь на 31 декабря: в окне Штутгарт с телебашней и салютом, вокруг стеллажи с папками,
// ёлка, стол бухгалтера и календарь с последним днём года. От сильных ударов с полок летят бумаги.
import {T,pi,clamp,smooth,group,add,box,ball,tube,link,hoop,paint,shadow,texture,glow,light,mesh} from './model.js'
import {wet} from './post.js'
import {seed,tone,far,poster,printed,shine,lettering} from './kit.js'

const walnut=paint(0x6a3d29,.5,.04),deep=paint(0x482519,.55,.04),wall=paint(0x1f5148,.85,0),brass=paint(0xc08a3e,.3,.75),iron=paint(0x1b1c26,.45,.3),paper=paint(0xf6f1e2,.8,0),green=paint(0x1a5a40,.3,.1)
const Z=-7

/* ---------- ночной Штутгарт за стеклом ---------- */
function panorama(g,dyn){
  const rnd=seed(23)
  mesh(g,new T.PlaneGeometry(15,7.5),far(texture((c,w,h)=>{
    const s=c.createLinearGradient(0,0,0,h);for(const [k,v] of [[0,'#081028'],[.45,'#16265a'],[.52,'#3a3a78'],[.66,'#8a6290'],[1,'#7a5a8a']])s.addColorStop(k,v);c.fillStyle=s;c.fillRect(0,0,w,h)
    for(let i=0;i<150;i++){c.fillStyle='rgba(230,238,255,'+rnd()*.8+')';c.fillRect(rnd()*w,rnd()*h*.5,1.6,1.6)}
    const ridge=(b,a,k,p)=>x=>h*(b-a*(Math.sin(x*k+p)*.6+Math.sin(x*k*2.4+p*3)*.3))
    for(const [f,a,b,n] of [[ridge(.63,.05,.0037,2.05),'#1d2450','#141a3c',330],[ridge(.72,.03,.006,.4),'#11183a','#0b1029',420]]){
      const q=c.createLinearGradient(0,h*.55,0,h);q.addColorStop(0,a);q.addColorStop(1,b);c.fillStyle=q;c.beginPath();c.moveTo(0,h);for(let x=0;x<=w;x+=4)c.lineTo(x,f(x));c.lineTo(w,h);c.fill()
      for(let i=0;i<n;i++){const x=rnd()*w,y=f(x)+5+rnd()**1.3*(h-f(x));c.fillStyle=rnd()>.2?'#ffce7a':'#d6e6ff';c.globalAlpha=.45+rnd()*.55;c.fillRect(x,y,2+rnd()*2.4,2+rnd()*2.4)}c.globalAlpha=1
    }
    // Телебашня: бетонная игла с корзиной, её узнают по силуэту.
    const x=w*.572,y=h*.615,k=h/2150;c.save();c.translate(x,y);c.scale(k,k)
    const m=c.createLinearGradient(-14,0,14,0);m.addColorStop(0,'#6d7690');m.addColorStop(.45,'#dfe3ee');m.addColorStop(1,'#7c84a0');c.fillStyle=m;c.beginPath();c.moveTo(-15,20);c.lineTo(-7,-330);c.lineTo(7,-330);c.lineTo(15,20);c.fill()
    c.fillStyle='#aeb6cc';c.beginPath();c.moveTo(-14,-322);c.lineTo(-38,-346);c.lineTo(-38,-392);c.lineTo(-30,-402);c.lineTo(30,-402);c.lineTo(38,-392);c.lineTo(38,-346);c.lineTo(14,-322);c.fill()
    for(const [yy,hh] of [[-354,8],[-372,8],[-390,8]]){c.fillStyle='#ffdf96';c.fillRect(-37,yy,74,hh);c.fillStyle='#2a3154';for(let i=-5;i<6;i++)c.fillRect(i*7-1,yy,1.6,hh)}
    c.fillStyle='#dfe3ee';c.fillRect(-20,-414,40,12);for(let i=0;i<7;i++){c.fillStyle=i%2?'#f2f2f4':'#e03a34';c.fillRect(-4+i*.3,-438-i*24,8-i*.6,24)}c.fillStyle='#ff5a48';c.beginPath();c.arc(0,-590,8,0,7);c.fill();c.restore()
  },2048,1024),{transparent:false}),0,3.1,Z-3.2)
  // Салют: мягкие вспышки, каждая живёт пару секунд.
  const burst=texture((c,w)=>{
    c.translate(w/2,w/2);for(let i=0;i<54;i++){const a=i*2.399,r=w*(.2+.28*((i*.618)%1));c.strokeStyle='rgba(255,255,255,.55)';c.lineWidth=2.2;c.beginPath();c.moveTo(Math.cos(a)*r*.45,Math.sin(a)*r*.45);c.lineTo(Math.cos(a)*r,Math.sin(a)*r);c.stroke();c.fillStyle='#fff';c.beginPath();c.arc(Math.cos(a)*r,Math.sin(a)*r,3.6,0,7);c.fill()}
  },256,256)
  const shows=[[-1.9,3.7,0xffc04a,0],[.3,4,0xff5a7a,1.3],[2.3,3.6,0x6ad0ff,2.5],[-.8,3.3,0x9aff8a,3.6],[1.9,4.1,0xffe08a,4.5],[-2.4,4,0xc79aff,5.4]].map(([x,y,color,o])=>{
    const m=mesh(dyn,new T.PlaneGeometry(),new T.MeshBasicMaterial({map:burst,color,transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending}),x,y,Z-3.1);return [m,o,y]
  })
  return t=>shows.forEach(([m,o,y])=>{const u=((t+o+.9)%6.4)/2.6,on=u<1;m.visible=on;if(!on)return;m.scale.setScalar(.25+1.5*(1-(1-u)**3));m.position.y=y-.35*u*u;m.material.opacity=.95*smooth(u*7)*(1-u)**1.4})
}
function room(g){
  // Стена с проёмом под окно.
  for(const s of [-1,1]){box(g,wall,s*11.3,4.6,Z,18,9.6,.25);box(g,walnut,s*11.3,.62,Z+.16,18,1.24,.12);box(g,deep,s*11.3,1.28,Z+.2,18,.1,.2)
    for(let i=0;i<19;i++)box(g,deep,s*(2.75+i*.92),.62,Z+.24,.05,1.1,.05)
    // Полосатые обои держат ритм стены.
    for(let i=0;i<30;i++)box(g,paint(0x27604f,.85,0),s*(2.6+i*.55),4.4,Z+.128,.24,6.2,.01)}
  box(g,wall,0,.55,Z,4.8,1.3,.25);box(g,wall,0,6.65,Z,4.8,5.45,.25);box(g,walnut,0,.62,Z+.16,4.7,1.24,.12);box(g,walnut,0,1.26,Z+.3,4.9,.1,.55,.02)
  // Рама: две створки и форточки.
  for(const x of [-2.36,-.06,.06,2.36])box(g,paper,x,2.59,Z+.02,.13,2.7,.22);for(const y of [1.32,3.24,3.88])box(g,paper,0,y,Z+.02,4.8,.12,.22);for(const x of [-1.2,1.2])box(g,paper,x,3.56,Z+.04,.06,.6,.12)
  mesh(g,new T.PlaneGeometry(4.6,2.5),new T.MeshStandardMaterial({color:0x9ab4ff,transparent:true,opacity:.07,roughness:.05,metalness:.4,depthWrite:false}),0,2.59,Z+.04)
  for(const s of [-1,1]){const cloth=paint(0x7a1f2c,.85,0);for(let i=0;i<5;i++)tube(g,cloth,s*(2.5+i*.13),2.55,Z+.36+(i%2)*.06,.085,2.96,.1,10);box(g,brass,s*2.76,1.9,Z+.5,.66,.06,.06)}
  link(g,brass,[-3.3,4.04,Z+.38],[3.3,4.04,Z+.38],.035);for(const s of [-1,1])ball(g,brass,s*3.34,4.04,Z+.38,.085)
  light(g,0x9ab0ff,0,.015,-5.4,5,2.4,.3,true)
  // Вывеска фирмы.
  poster(g,(c,w,h)=>{const q=c.createLinearGradient(0,0,0,h);q.addColorStop(0,'#f0cf86');q.addColorStop(.5,'#b98a3e');q.addColorStop(1,'#e2bc6c');c.fillStyle=q;c.fillRect(0,0,w,h);c.strokeStyle='#5a3a14';c.lineWidth=5;c.strokeRect(9,9,w-18,h-18);lettering(c,'STEUERBERATUNG',w/2,h*.54,h*.56,1.22,'#3a200c')},0,4.38,Z+.42,4.7,.5,{px:1024,k:1.05});box(g,deep,0,4.38,Z+.36,4.84,.63,.09,.02)
}
function parquet(g){
  // Ёлочка: дубовые плашки под сорок пять градусов.
  const rnd=seed(57),map=texture((c,w,h)=>{
    c.fillStyle='#3a2015';c.fillRect(0,0,w,h);const a=w/8,b=a/4
    for(let j=-2;j<36;j++)for(let i=-2;i<10;i++)for(const s of [0,1]){
      c.save();c.translate(i*a+(j%4)*b+(s?b*0:0),j*b);if(s){c.translate(a,0);c.rotate(pi/2);c.translate(0,0)}
      const l=26+rnd()*13;c.fillStyle='hsl('+(20+rnd()*7)+' '+(42+rnd()*10)+'% '+l+'%)';c.fillRect(1,1,a-2,b-2);c.fillStyle='#ffd9a01e';c.fillRect(1,1,a-2,2);for(let k=0;k<7;k++){c.fillStyle=rnd()>.5?'#2a120a2a':'#ffcf9a16';c.fillRect(1+rnd()*a*.4,rnd()*b,a*(.3+rnd()*.3),1)}c.restore()
    }
  },1024,1024)
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=8;map.repeat.set(8,6);map.rotation=pi/4
  const m=mesh(g,new T.PlaneGeometry(38,26),wet(new T.MeshStandardMaterial({map,roughness:.46,metalness:.04}),.85,.006),0,0,5.9);m.rotation.x=-pi/2;m.receiveShadow=true
  // Ковёр с каймой под бойцами.
  const rug=mesh(g,new T.PlaneGeometry(9.6,4.3),new T.MeshStandardMaterial({roughness:.95,map:texture((c,w,h)=>{c.fillStyle='#7a1d26';c.fillRect(0,0,w,h);for(const [d,q,l] of [[14,'#d9a552',7],[34,'#1f4438',20],[60,'#d9a552',4]]){c.strokeStyle=q;c.lineWidth=l;c.strokeRect(d,d,w-d*2,h-d*2)}
    c.fillStyle='#d9a55233';for(let j=0;j<6;j++)for(let i=0;i<15;i++){const x=110+i*(w-220)/14,y=96+j*(h-192)/5;c.save();c.translate(x,y);c.rotate(pi/4);c.fillRect(-9,-9,18,18);c.restore()}for(let i=0;i<3000;i++){c.fillStyle=rnd()>.5?'#00000014':'#ffffff0c';c.fillRect(rnd()*w,rnd()*h,3,2)}},1024,460)}),0,.006,.15);rug.rotation.x=-pi/2;rug.receiveShadow=true
}
// Стеллаж: папки-регистраторы с цветными корешками и подписями.
function shelves(g,x,z,turn,w,num){
  const o=group(g,x,0,z);o.rotation.y=turn;const rows=5,hh=.88,H=rows*hh+.12
  box(o,deep,0,H/2,-.26,w,H,.06);for(const s of [-1,1])box(o,walnut,s*w/2,H/2,0,.1,H,.6);for(let j=0;j<=rows;j++)box(o,walnut,0,.06+j*hh,0,w,.07,.6);box(o,walnut,0,H+.05,.02,w+.22,.12,.7,.02)
  const rnd=seed(num),names=['BELEGE','EINSPRUCH','UMSATZ','MAHNUNG','LOHN','BILANZ','ELSTER','SOLI','REISE','KFZ'],n=Math.floor((w-.16)/.215)
  // Одна картинка на полку: так вся стена папок рисуется почти даром.
  for(let j=0;j<rows;j++){
    const y=.1+j*hh
    const front=texture((c,W,h)=>{
      c.clearRect(0,0,W,h);const s=W/n
      for(let i=0;i<n;i++){
        if(rnd()<.05){c.fillStyle='#1c0f0a';c.fillRect(i*s,0,s,h);continue}
        const col=['#23262e','#23262e','#b3282c','#1f4f8a','#2c6b4a','#d9a42c','#5a2f6a','#c7c3b8'][Math.floor(rnd()*8)],up=rnd()*.05*h;c.fillStyle='#120a08';c.fillRect(i*s,0,s,h);c.fillStyle=col;c.fillRect(i*s+2,up,s-4,h-up)
        const q=c.createLinearGradient(i*s,0,i*s+s,0);q.addColorStop(0,'#00000055');q.addColorStop(.25,'#ffffff30');q.addColorStop(.6,'#00000000');q.addColorStop(1,'#00000066');c.fillStyle=q;c.fillRect(i*s+2,up,s-4,h-up)
        c.fillStyle='#f7f3e8';c.fillRect(i*s+s*.17,h*.13,s*.66,h*.5);c.save();c.translate(i*s+s*.5,h*.38);c.rotate(-pi/2);c.fillStyle='#1a1a22';c.font='900 '+s*.36+'px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(names[Math.floor(rnd()*names.length)],0,-s*.13,h*.47);c.fillStyle='#b3282c';c.fillText(String(2011+Math.floor(rnd()*15)),0,s*.2);c.restore()
        c.fillStyle='#d8dde2';c.beginPath();c.arc(i*s+s*.5,h*.8,s*.19,0,7);c.fill();c.fillStyle='#0c0a0c';c.beginPath();c.arc(i*s+s*.5,h*.8,s*.12,0,7);c.fill()
      }
    },1024,Math.round(1024*.74/(w-.16)))
    box(o,iron,0,y+.36,-.06,w-.16,.7,.42);mesh(o,new T.PlaneGeometry(w-.16,.74),new T.MeshStandardMaterial({map:front,roughness:.6}),0,y+.37,.165)
    box(o,tone(0xffc98a,1.25),0,.06+(j+1)*hh-.045,.27,w-.2,.014,.02)
  }
  light(o,0xffb867,0,H*.55,.35,w*1.2,H,.14)
  const r=seed(num+1);for(let i=0;i<4;i++){const q=box(o,i%2?paper:paint(0xc9a26a,.8,0),-w*.3+i*w*.21,H+.2+r()*.05,.02,.5,.2+r()*.16,.4);q.rotation.y=(r()-.5)*.4}
  return H
}
function tree(g){
  const x=5.4,z=-4.3,rnd=seed(88),needle=[0x1f5a34,0x2b6e40,0x174628].map(c=>paint(c,.85,0));tube(g,deep,x,.3,z,.11,.7);tube(g,paint(0xa3262c,.5,.1),x,.2,z,.36,.4,.28)
  for(let j=0;j<5;j++){
    const y=.62+j*.52,r=1.12-j*.2;const n=new T.Mesh(new T.ConeGeometry(r,.95,14,1),needle[j%3]);add(g,n,x,y+.42,z)
    for(let i=0;i<15-j*2;i++){const a=i/(15-j*2)*2*pi+j,b=link(g,needle[(i+j)%3],[x+Math.cos(a)*r*.4,y+.25,z+Math.sin(a)*r*.4],[x+Math.cos(a)*r*1.1,y-.05,z+Math.sin(a)*r*1.1],.075);b.scale.y*=1}
    for(let i=0;i<7-j;i++){const a=i/(7-j)*2*pi+j*1.7,q=r*.86;if(Math.sin(a)<-.35)continue;ball(g,paint([0xd9a441,0xc02a34,0xdfe6ee,0x2f6fb0][(i+j)%4],.15,.7),x+Math.cos(a)*q,y+.1,z+Math.sin(a)*q+.06,.095)}
    for(let i=0;i<9-j;i++){const a=i/(9-j)*2*pi+j*.9,q=r*.8;if(Math.sin(a)<-.2)continue;const p=[x+Math.cos(a)*q,y+.27,z+Math.sin(a)*q+.1];ball(g,tone([0xffd27a,0xff6a5a,0x7ad0ff,0x9aff9a][(i+j)%4],2.1),...p,.034);glow(g,[0xffb84a,0xff5a4a,0x5ab8ff,0x7aff7a][(i+j)%4],...p,.42,.55)}
  }
  const star=new T.Shape();for(let i=0;i<10;i++){const a=i*pi/5+pi/2,r=i%2?.1:.24;star[i?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r)}add(g,new T.Mesh(new T.ExtrudeGeometry(star,{depth:.04,bevelEnabled:false}),tone(0xffd36a,1.7)),x,3.83,z);shine(g,0xffc861,x,3.83,z+.1,1.5,.55)
  shadow(g,x,.012,z,2.8,2.2,.7);light(g,0xffb060,x,.016,z+1,4,2,.35,true)
  // Подарки: коробки с бантами, одна от налоговой.
  for(const [dx,dz,s,a,b] of [[-1.15,.7,.44,0x2a5fa0,0xf4e6c0],[.8,.82,.5,0xb52530,0xf0c860],[-.15,1.05,.34,0xe0e4e8,0xb52530]]){const o=group(g,x+dx,s/2,z+dz);o.rotation.y=dx;box(o,paint(a,.5,.05),0,0,0,s,s,s);box(o,paint(b,.4,.1),0,0,0,s*.18,s*1.02,s*1.02);box(o,paint(b,.4,.1),0,0,0,s*1.02,s*1.02,s*.18);for(const k of [-1,1])ball(o,paint(b,.4,.1),k*.08,s/2+.05,0,.085,.05,.045).rotation.z=k*.5}
}
// Стол бухгалтера: зелёная лампа, монитор с декларацией, счётная машинка с длинной лентой, шампанское.
function desk(g){
  const o=group(g,-5.85,0,-3.98);o.rotation.y=.18;box(o,walnut,0,1,0,3.3,.1,1.35,.03);box(o,paint(0x1e4a3a,.7,0),0,1.055,.05,2.3,.014,.95)
  for(const s of [-1,1]){box(o,walnut,s*1.24,.48,0,.66,.95,1.15,.02);for(let i=0;i<3;i++){box(o,deep,s*1.24,.2+i*.29,.58,.56,.24,.03);tube(o,brass,s*1.24,.2+i*.29,.61,.03,.04).rotation.x=pi/2}}box(o,deep,0,.62,-.45,2,.7,.06)
  // Лампа банкира.
  tube(o,brass,-1.1,1.08,.2,.17,.05);link(o,brass,[-1.1,1.1,.2],[-1.1,1.62,.12],.028);const shade=mesh(o,new T.CylinderGeometry(.17,.17,.62,18,1,true,pi*.5,pi),new T.MeshStandardMaterial({color:0x14724c,roughness:.15,metalness:.1,emissive:0x16a060,emissiveIntensity:.75,side:T.DoubleSide}),-1.1,1.6,.2);shade.rotation.set(0,0,pi/2)
  box(o,tone(0xffe6b0,2.2),-1.1,1.6,.24,.5,.03,.05);glow(o,0x7affb0,-1.1,1.65,.35,1.3,.4);light(o,0xffd48a,-1,1.075,.3,1.7,1.1,.6,true)
  // Монитор.
  box(o,iron,.05,1.1,-.22,.5,.05,.3,.02);box(o,iron,.05,1.3,-.26,.08,.4,.06);box(o,iron,.05,1.86,-.24,1.34,.84,.07,.03);poster(o,(c,w,h)=>{c.fillStyle='#eef3f7';c.fillRect(0,0,w,h);c.fillStyle='#1c4f8a';c.fillRect(0,0,w,h*.17);c.fillStyle='#fff';c.font='900 '+h*.12+'px Arial';c.fillText('STEUERERKLÄRUNG',w*.04,h*.13);c.fillStyle='#8895a4';for(let i=0;i<5;i++)c.fillRect(w*.05,h*(.27+i*.1),w*(.3+i%3*.1),h*.035);c.fillStyle='#d8242e';c.font='900 '+h*.19+'px Arial';c.fillText('FRIST: HEUTE',w*.05,h*.93);c.fillStyle='#2f9a5a';c.fillRect(w*.62,h*.3,w*.32,h*.3)},.05,1.86,-.2,1.26,.74,{px:512,k:1.05})
  light(o,0xa8d0ff,.05,1.075,.1,1.3,.7,.4,true)
  // Машинка с чековой лентой до пола.
  box(o,iron,.98,1.13,.18,.42,.13,.5,.03);box(o,tone(0x8affb0,1.2),.98,1.21,.02,.3,.012,.08);for(let i=0;i<12;i++)box(o,i%4===3?paint(0xc03a30,.5,0):paper,.86+i%4*.08,1.205,.16+Math.floor(i/4)*.09,.055,.03,.06)
  const strip=new T.PlaneGeometry(.2,1.6,1,18),p=strip.attributes.position;for(let i=0;i<p.count;i++){const v=.5-p.getY(i)/1.6;p.setXYZ(i,p.getX(i),v<.3?1.24+Math.sin(v/.3*pi)*.18:1.24-(v-.3)*1.55+Math.sin(v*14)*.02,v<.3?.4+v*1.1:.74+Math.sin((v-.3)*9)*.05)}strip.computeVertexNormals();mesh(o,strip,new T.MeshStandardMaterial({roughness:.8,side:T.DoubleSide,map:texture((c,w,h)=>{c.fillStyle='#fffdf4';c.fillRect(0,0,w,h);c.fillStyle='#33343c';for(let i=0;i<60;i++)c.fillRect(w*.3,i*h/60+2,w*.55,2.6);c.fillStyle='#d8242e';c.fillRect(w*.1,h*.9,w*.8,8)},64,512)}),.98,0,0)
  // Шампанское.
  tube(o,paint(0x9aa4ae,.2,.8),-.52,1.2,.36,.15,.26,.12);const bottle=group(o,-.5,1.34,.36);bottle.rotation.z=-.3;tube(bottle,paint(0x1d4a2a,.12,.2),0,.05,0,.07,.32);tube(bottle,brass,0,.29,0,.032,.19,.05);for(const dx of [-.86,-.72]){tube(o,paint(0xf0c862,.08,.1),dx,1.24,.45,.035,.16,.022,12);tube(o,paper,dx,1.12,.45,.008,.1);tube(o,paper,dx,1.066,.45,.045,.012)}
  const r=seed(4);for(let i=0;i<9;i++){const q=box(o,paper,1.36,1.075+i*.045,-.25,.42,.04,.56);q.rotation.y=(r()-.5)*.35}shadow(o,0,.012,0,4.4,2.4,.8)
}
function details(g,dyn){
  // Отрывной календарь и настенные часы: до полуночи пять минут.
  poster(g,(c,w,h)=>{c.fillStyle='#fffaf0';c.fillRect(0,0,w,h);c.fillStyle='#c4202a';c.fillRect(0,0,w,h*.25);c.fillStyle='#fff';c.font='900 '+h*.135+'px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('DEZEMBER',w/2,h*.135);c.fillStyle='#17161c';c.font='900 '+h*.52+'px Arial';c.fillText('31',w/2,h*.58);c.font='700 '+h*.075+'px Arial';c.fillStyle='#c4202a';c.fillText('LETZTER TAG!',w/2,h*.9)},4.35,2.95,Z+.62,1.15,1.35,{px:384,k:.9});box(g,deep,4.35,2.95,Z+.56,1.27,1.47,.08,.02)
  const x=-3.72,y=3.75;tube(g,deep,x,y,Z+.5,.58,.12).rotation.x=pi/2;tube(g,paper,x,y,Z+.57,.5,.03).rotation.x=pi/2;hoop(g,brass,x,y,Z+.58,.52,.05);for(let i=0;i<12;i++){const a=i*pi/6,b=box(g,iron,x+Math.sin(a)*.41,y+Math.cos(a)*.41,Z+.595,.03,i%3?.07:.12,.01);b.rotation.z=-a}
  link(g,iron,[x,y,Z+.61],[x-.02,y+.25,Z+.61],.024);link(g,iron,[x,y,Z+.62],[x-.18,y+.33,Z+.62],.017)
  const hand=group(dyn,x,y,Z+.64);box(hand,paint(0xc4202a,.5,0),0,.14,0,.014,.44,.01)
  // Гирлянда флажков и шары под потолком.
  const flags=[0xc4202a,0xe0a93a,0x2f6fb0,0x2f8a5a];for(let k=0;k<2;k++){let last;for(let i=0;i<=18;i++){const u=i/18,q=[(k?1:-1)*(3.05+5.6*u),4.2-.42*4*u*(1-u),-5.1];if(last){link(g,iron,last,q,.008);if(i%2){const f=mesh(g,new T.ConeGeometry(.13,.26,3),paint(flags[(i+k>>1)%4],.7,0),(last[0]+q[0])/2,(last[1]+q[1])/2-.15,-5.1);f.rotation.set(pi,0,0);f.scale.z=.12}}last=q}}
  for(const [bx,by,col] of [[-8.1,3.3,0xe0a93a],[-7.75,3.75,0xc4202a],[8.05,3.4,0xe0a93a],[7.7,3.85,0x2f6fb0]]){ball(g,paint(col,.18,.25),bx,by,-4.3,.27,.32,.27);link(g,iron,[bx,by-.3,-4.3],[bx*.985,1.1,-4.35],.007)}
  for(const s of [-1,1]){const lx=s*3.1;link(g,iron,[lx,8,-3.6],[lx,4.75,-3.6],.02);const c=mesh(g,new T.ConeGeometry(.5,.36,28,1,true),new T.MeshStandardMaterial({color:0x14724c,roughness:.3,side:T.DoubleSide}),lx,4.6,-3.6);c.renderOrder=0;ball(g,tone(0xffdda0,2.3),lx,4.5,-3.6,.13);glow(g,0xffb45a,lx,4.45,-3.6,2,.42)}
}
// Бумаги: несколько листов всегда кружат, от удара с полок срывается пачка.
function sheets(dyn){
  const form=texture((c,w,h)=>{c.fillStyle='#fffdf5';c.fillRect(0,0,w,h);c.fillStyle='#2f6f4a';c.fillRect(w*.08,h*.06,w*.5,h*.05);c.fillStyle='#8a90a0';for(let i=0;i<12;i++)c.fillRect(w*.08,h*(.17+i*.06),w*(.5+i*37%30/100),h*.02);c.strokeStyle='#d8242e';c.lineWidth=5;c.strokeRect(w*.52,h*.74,w*.38,h*.16)},128,180)
  const mat=new T.MeshStandardMaterial({map:form,roughness:.8,side:T.DoubleSide}),geo=new T.PlaneGeometry(.34,.48,1,4),p=geo.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,.05*Math.sin((p.getY(i)/.48+.5)*pi));geo.computeVertexNormals()
  const rnd=seed(15),list=Array.from({length:22},(_,i)=>({m:mesh(dyn,geo,mat,0,-9,0),free:i<6,born:i<6?-i*1.9:-99,x:(rnd()<.5?-1:1)*(3+rnd()*4),z:-2.4-rnd()*2.6,o:rnd()*7}));let next=6,time=0
  return {step(t){time=t;for(const s of list){
    let a=t-s.born;const life=8.4;if(s.free){a=((a%11.4)+11.4)%11.4}if(a<0||a>life){s.m.visible=false;continue}s.m.visible=true
    const y=Math.max(.03,4.5-a*.62-.2*Math.sin(a*2.1+s.o));s.m.position.set(s.x+Math.sin(a*1.5+s.o)*.6,y,s.z);const down=smooth((.3-y)*4);s.m.rotation.set(-pi/2+(1-down)*(.5+.6*Math.sin(a*2.1+s.o)),(1-down)*Math.sin(a*1.7+s.o)*.7,s.o+a*.5*(1-down))
  }},drop(k){for(let i=0;i<Math.round(2+k*4);i++){const s=list[next];s.born=time-i*.12;s.x=(i%2?-1:1)*(3.2+rnd()*3.6);next=next<21?next+1:6}}}
}

export function office(scene,g,dyn){
  scene.background=new T.Color(0x14201f)
  room(g);parquet(g);shelves(g,-6.6,-5.75,.2,3.9,5);shelves(g,7.3,-5.75,-.2,3.9,9);tree(g);desk(g);details(g,dyn)
  const sky=panorama(g,dyn),papers=sheets(dyn),tick=t=>{sky(t);papers.step(t)};tick.jolt=k=>{if(k>.3)papers.drop(k)}
  tick(0);return tick
}
