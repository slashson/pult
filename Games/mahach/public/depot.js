// Ночная смена в сортировочном центре DHL: у ворот 04 грузится жёлтый фургон, под крышей идёт красный конвейер,
// посылки съезжают по фанерным горкам к сеткам на колёсах. От сильных ударов горки сыплют быстрее.
import {T,pi,clamp,group,add,box,ball,tube,link,hoop,paint,shadow,texture,glow,light,mesh} from './model.js'
import {wet} from './post.js'
import {seed,tone,poster,printed,shine,lettering,tiled} from './kit.js'

const amber=paint(0xffc400,.42,.05),red=paint(0xd40511,.45,.05),steel=paint(0x8d97a3,.45,.5),dark=paint(0x1e2029,.55,.3),white=paint(0xdfe3e6,.6,.1),ply=paint(0xc99a5e,.75,.02),rubber=paint(0x121318,.85,.02)
const tubeLight=tone(0xeaf4ff,2.1)
// Знак DHL: тяжёлые наклонные буквы и полосы по бокам.
function mark(c,x,y,h,stripes=0){
  c.save();c.translate(x,y);c.transform(1,0,-.24,1,0,0);c.fillStyle='#d40511';c.font='900 '+h*1.36+'px "Arial Black", Arial, sans-serif';c.textAlign='center';c.textBaseline='alphabetic'
  const w=c.measureText('DHL').width,k=h*3.05/w;c.save();c.scale(k,1);c.fillText('DHL',0,h*.49);c.lineWidth=h*.05;c.strokeStyle='#d40511';c.strokeText('DHL',0,h*.49);c.restore()
  if(stripes)for(const s of [-1,1])for(let i=0;i<3;i++){const a=h*1.72,yy=h*(.06+i*.155);c.fillRect(s>0?a:-a-stripes,yy,stripes,h*.085)}
  c.restore()
}
// Коробки: обычный картон с наклейкой и жёлтая фирменная.
let skins
const cartons=()=>skins??=[0,1].map(own=>new T.MeshStandardMaterial({roughness:.8,map:texture((c,w)=>{
  const r=seed(own+4);c.fillStyle=own?'#ffc814':'#c08a4e';c.fillRect(0,0,w,w)
  for(let i=0;i<160;i++){c.fillStyle=own?'#b9780018':'#6a3f1c1c';c.fillRect(r()*w,r()*w,20+r()*70,1)}
  c.fillStyle='#00000022';for(const [x,y,a,b] of [[0,0,w,5],[0,w-5,w,5],[0,0,5,w],[w-5,0,5,w]])c.fillRect(x,y,a,b)
  if(own){mark(c,w/2,w*.46,w*.2,0);c.fillStyle='#d40511';c.fillRect(0,w*.7,w,w*.035)}
  else{c.fillStyle='#e8c690cc';c.fillRect(w*.42,0,w*.16,w);c.fillStyle='#fdfbf4';c.fillRect(w*.6,w*.12,w*.32,w*.4);c.fillStyle='#ffcc00';c.fillRect(w*.6,w*.12,w*.32,w*.085);c.fillStyle='#d40511';c.font='900 '+w*.075+'px Arial';c.textAlign='center';c.fillText('DHL',w*.76,w*.19);c.fillStyle='#1a1a1e';for(let i=0;i<15;i++)c.fillRect(w*(.625+i*.018),w*.34,w*(.004+r()*.008),w*.14);c.fillRect(w*.63,w*.24,w*.2,2);c.fillRect(w*.63,w*.28,w*.15,2)}
},256,256)}))
export const parcel=(g,x,y,z,k=1,r=Math.random)=>{const own=r()<.36?1:0,m=add(g,new T.Mesh(cube,cartons()[own]),x,y,z);m.scale.set(k*(.8+r()*.35),k*(.6+r()*.25),k*(.62+r()*.2));m.rotation.y=(r()-.5)*.3;return m}
const cube=new T.BoxGeometry()

function hall(g){
  const rnd=seed(12)
  // Профлист: светлый верх, жёлтая полоса, серый низ.
  const sheet=tiled((c,w,h)=>{
    c.fillStyle='#8f9aa6';c.fillRect(0,0,w,h);c.fillStyle='#e9b200';c.fillRect(0,h*.42,w,h*.17);c.fillStyle='#c0101a';c.fillRect(0,h*.595,w,h*.018);c.fillStyle='#626d7a';c.fillRect(0,h*.613,w,h)
    for(let x=0;x<w;x+=16){const q=c.createLinearGradient(x,0,x+16,0);q.addColorStop(0,'#ffffff26');q.addColorStop(.45,'#ffffff00');q.addColorStop(.7,'#00000030');q.addColorStop(1,'#00000008');c.fillStyle=q;c.fillRect(x,0,16,h)}
  },512,46,9,4)
  mesh(g,new T.PlaneGeometry(46,9),new T.MeshStandardMaterial({map:sheet,roughness:.7,metalness:.15}),0,4.5,-11.2)
  box(g,paint(0x39424e,.9,0),0,8.4,-3,46,.1,18)
  // Фермы крыши и длинные лампы: белый зал, как на настоящих базах.
  for(let j=0;j<4;j++){
    const z=-9.8+j*2.7,y=5.75;box(g,white,0,y+.8,z,40,.13,.16);box(g,white,0,y,z,40,.1,.13)
    for(let i=-13;i<13;i++)link(g,white,[i*1.5,y+(i%2?.8:0),z],[i*1.5+1.5,y+(i%2?0:.8),z],.035)
    if(j<3)for(let i=-2;i<=2;i++){box(g,tubeLight,i*4.6,5.35,z+1.2,3.5,.06,.16);box(g,dark,i*4.6,5.42,z+1.2,3.6,.06,.24)}
  }
  for(const x of [-9.4,-3.75,3.95,9.4]){box(g,white,x,3.2,-9.5,.26,6.4,.26);for(let i=0;i<6;i++)box(g,i%2?dark:amber,x,.13+i*.24,-9.34,.29,.24,.06)}
  // Ворота: за открытыми ночь и второй фургон.
  const gate=(x,num,open)=>{
    box(g,dark,x,1.95,-11.05,3.7,3.9,.12)
    if(open){box(g,tone(0x0c1c38,1),x,1.8,-10.95,3.3,3.5,.05);for(let i=0;i<26;i++)box(g,tone(i%3?0xffd48a:0xbfe0ff,1.4),x-1.6+rnd()*3.2,1.4+rnd()*1.2,-10.9,.035,.035,.02)}
    else for(let i=0;i<7;i++)box(g,paint(0xb4bcc4,.5,.3),x,.3+i*.5,-10.95,3.3,.46,.08)
    for(const s of [-1,1])for(let i=0;i<9;i++)box(g,i%2?dark:amber,x+s*1.78,.2+i*.4,-10.9,.17,.4,.1)
    poster(g,(c,w,h)=>{c.fillStyle='#d40511';c.fillRect(0,0,w,h);c.fillStyle='#fff';c.font='900 '+h*.86+'px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(num,w/2,h*.55)},x,4.15,-10.9,1.15,.72,{px:256,k:1})
  }
  gate(-7.2,'03');gate(-12,'02');gate(7.1,'05',true);gate(12,'06')
}
function ground(g){
  const rnd=seed(57),map=texture((c,w,h)=>{
    c.fillStyle='#6c7075';c.fillRect(0,0,w,h)
    for(let i=0;i<620;i++){const x=rnd()*w,y=rnd()*h,r=20+rnd()*130,q=c.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,rnd()>.5?'#ffffff0d':'#0000000f');q.addColorStop(1,'#00000000');c.fillStyle=q;c.fillRect(x-r,y-r,r*2,r*2)}
    c.fillStyle='#3a3d44';for(const y of [h*.25,h*.75])c.fillRect(0,y,w,3);for(const x of [w*.02,w*.35,w*.68])c.fillRect(x,0,3,h)
    // Следы шин и потёртости.
    for(let i=0;i<26;i++){c.strokeStyle='#1c1d2222';c.lineWidth=9;c.beginPath();const x=rnd()*w,y=rnd()*h;c.moveTo(x,y);c.bezierCurveTo(x+200,y+rnd()*80-40,x+300,y+rnd()*200-100,x+500,y+rnd()*300-150);c.stroke()}
  },2048,1024)
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=8;map.repeat.set(2.1,2.9)
  const m=mesh(g,new T.PlaneGeometry(40,29),wet(new T.MeshStandardMaterial({map,roughness:.5,metalness:.1}),.95,.007),0,0,3.3);m.rotation.x=-pi/2;m.receiveShadow=true
  // Разметка: дорожка для людей, места под сетки, номер ворот.
  const paintwork=texture((c,w,h)=>{
    const s=w/20,line=(x,y,a,b)=>c.fillRect(x*s,y*s,a*s,b*s);c.fillStyle='#f6bd12'
    line(0,2.15,20,.12);line(0,8.6,20,.12);for(const x of [1.2,3.4,16.4,18.6])line(x,2.27,.1,2.1)
    c.save();c.beginPath();c.rect(0,2.27*s,1.2*s,2.1*s);c.rect(18.7*s,2.27*s,1.3*s,2.1*s);c.clip();c.lineWidth=.16*s;c.strokeStyle='#f6bd12';for(let i=-4;i<44;i++){c.beginPath();c.moveTo(i*.5*s,4.6*s);c.lineTo((i*.5+2.4)*s,2.2*s);c.stroke()}c.restore()
    c.font='900 '+1.5*s+'px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('TOR 04',10*s,7.6*s)
    c.globalCompositeOperation='destination-out';for(let i=0;i<900;i++){c.fillStyle='rgba(0,0,0,'+rnd()*.5+')';c.fillRect(rnd()*w,rnd()*h,2+rnd()*22,1+rnd()*4)}
  },2048,1024)
  const o=mesh(g,new T.PlaneGeometry(20,10),new T.MeshStandardMaterial({map:paintwork,transparent:true,roughness:.6,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}),0,.004,-.6);o.rotation.x=-pi/2;o.receiveShadow=true
}
// Фургон боком: жёлтый кузов с большим знаком, кабина справа.
function truck(g){
  const v=group(g,.1,0,-7),glass=paint(0x0f1a26,.08,.6),side=printed(texture((c,w,h)=>{
    c.fillStyle='#ffcc00';c.fillRect(0,0,w,h);const q=c.createLinearGradient(0,0,0,h);q.addColorStop(0,'#ffffff2a');q.addColorStop(.5,'#ffffff00');q.addColorStop(1,'#a0600033');c.fillStyle=q;c.fillRect(0,0,w,h)
    mark(c,w/2,h*.42,h*.4,w*.2);c.fillStyle='#d40511';c.font='700 '+h*.062+'px Arial';c.textAlign='center';c.fillText('GoGreen · Zustellbasis Stuttgart',w/2,h*.9)
    c.fillStyle='#c79400';for(let x=0;x<w;x+=w/9)c.fillRect(x,0,3,h)
  },1536,650),.74)
  box(v,amber,-.75,2.32,0,6.3,2.75,2.1,.05);mesh(v,new T.PlaneGeometry(6.2,2.64),side,-.75,2.32,1.06)
  box(v,dark,-.75,.86,0,6.3,.2,2);box(v,dark,.6,.72,0,8.4,.24,1.5)
  for(const x of [-3.85,2.36])box(v,steel,x,2.32,1.02,.07,2.75,.12);box(v,steel,-.75,3.7,1.02,6.3,.06,.12)
  // Кабина.
  const cab=new T.Shape();cab.moveTo(0,.62);cab.lineTo(1.95,.62);cab.lineTo(2,1.35);cab.lineTo(1.72,1.72);cab.lineTo(1.2,2.72);cab.lineTo(0,2.8);cab.closePath()
  const shell=add(v,new T.Mesh(new T.ExtrudeGeometry(cab,{depth:1.8,bevelEnabled:true,bevelThickness:.06,bevelSize:.05,bevelSegments:2}),amber),2.5,0,-.9)
  const pane=new T.Shape();pane.moveTo(.22,1.62);pane.lineTo(1.5,1.62);pane.lineTo(1.06,2.5);pane.lineTo(.22,2.54);pane.closePath();add(v,new T.Mesh(new T.ShapeGeometry(pane),glass),2.5,0,.975)
  box(v,dark,3.28,1.62,.98,1.4,.03,.03);box(v,dark,2.72,1.3,.99,.16,.04,.04);box(v,dark,3.5,.62,0,2.1,.3,1.92,.06);box(v,tone(0xfff2cc,2.4),4.46,1.08,.72,.1,.24,.34);shine(v,0xffe0a0,4.56,1.08,.95,1.7,.7);box(v,dark,3.92,1.86,1.12,.09,.36,.2,.03)
  for(const x of [-2.6,3.35]){tube(v,rubber,x,.5,.86,.5,.34,.5,28).rotation.x=pi/2;tube(v,steel,x,.5,1.04,.27,.03,.27,18).rotation.x=pi/2;for(let i=0;i<5;i++){const a=i*pi*.4;ball(v,dark,x+Math.cos(a)*.17,.5+Math.sin(a)*.17,1.06,.035)}hoop(v,dark,x,.52,.99,.57,.05)}
  box(v,tone(0xff9a2a,1.8),-3.7,1.02,1.02,.16,.07,.04);box(v,tone(0xff9a2a,1.8),.6,1.02,1.02,.16,.07,.04)
  shadow(v,0,.012,0,10.5,3.2,.85);light(g,0xffc21a,0,.014,-5.2,9,2.4,.34,true)
}
// Красный конвейер под крышей и сканер.
function belt(g,dyn){
  const y=4.28,z=-8.7;box(g,dark,0,y,z,40,.1,1);for(const s of [-1,1]){box(g,red,0,y+.06,z+s*.54,40,.34,.07);box(g,steel,0,y-.18,z+s*.54,40,.08,.09)}
  for(let x=-16;x<=16;x+=4){for(const s of [-1,1])box(g,steel,x,y/2-.1,z+s*.5,.1,y-.1,.1);link(g,steel,[x,1.2,z+.5],[x+1,y-.2,z+.5],.035);box(g,steel,x,1.2,z,.08,.08,1)}
  poster(g,(c,w,h)=>{c.fillStyle='#ffcc00';c.fillRect(0,0,w,h);mark(c,w/2,h/2,h*.6,w*.13)},-8.1,y+.06,z+.585,1.7,.3,{px:512,k:1});poster(g,(c,w,h)=>{c.fillStyle='#ffcc00';c.fillRect(0,0,w,h);mark(c,w/2,h/2,h*.6,w*.13)},8.3,y+.06,z+.585,1.7,.3,{px:512,k:1})
  box(g,dark,-5.6,y+.62,z,.9,1.1,1.3,.04);box(g,tone(0xff2a2a,2.2),-5.6,y+.32,z+.67,.6,.025,.02);box(g,tone(0x5aff8a,1.6),-5.32,y+.98,z+.67,.1,.06,.02);glow(g,0xff3030,-5.6,y+.3,z+.8,1.3,.5)
  const r=seed(31),load=Array.from({length:11},(_,i)=>{const p=parcel(dyn,0,y+.42,z,.86,r);p.position.y=y+.06+p.scale.y/2;return [p,i*2.4+r()*.9]})
  return clock=>load.forEach(([p,o])=>p.position.x=(clock*1.05+o)%26.4-13.2)
}
// Фанерная горка: посылки съезжают с конвейера вниз, к сеткам.
function chute(g,dyn,x,s,phase){
  const top=[x+s*1.1,4.1,-8],low=[x,1.05,-4.9],a=new T.Vector3(...top),b=new T.Vector3(...low),dir=b.clone().sub(a),len=dir.length(),slide=group(g);slide.position.copy(a).lerp(b,.5)
  const frame=new T.Matrix4(),fz=dir.clone().normalize(),fx=new T.Vector3(1,0,0).addScaledVector(fz,-fz.x).normalize(),fy=new T.Vector3().crossVectors(fz,fx);frame.makeBasis(fx,fy,fz);slide.quaternion.setFromRotationMatrix(frame)
  box(slide,ply,0,0,0,1.5,.07,len);for(const k of [-1,1]){box(slide,ply,k*.76,.24,0,.07,.55,len);box(slide,amber,k*.76,.53,0,.1,.05,len)}
  for(let i=0;i<4;i++)box(slide,paint(0xe8c48c,.5,.02),-.55+i*.37,.04,0,.05,.02,len)
  box(g,ply,x,.92,-4.3,1.6,.1,1.3);box(g,amber,x,.98,-3.67,1.66,.24,.08);for(const k of [-1,1]){box(g,steel,x+k*.74,.45,-3.75,.09,.92,.09);box(g,steel,x+k*.74,.45,-4.8,.09,.92,.09);link(g,steel,[x+k*.7,0,-6],[x+s*.5+k*.7,2.1,-6.1],.045)}
  const r=seed(60+x*3|0),rest=[[-.36,-4.35],[.4,-4.25]];for(const [dx,z] of rest){const p=parcel(g,x+dx,0,z,.8,r);p.position.y=.97+p.scale.y/2}
  const q=new T.Vector3(),load=Array.from({length:3},(_,i)=>[parcel(dyn,0,0,0,.74,r),i/3+phase])
  return clock=>load.forEach(([p,o],i)=>{
    const u=(clock*.11+o)%1,k=clamp(u/.8),fall=k*k*(1.6-.6*k);q.copy(a).lerp(b,fall);p.position.copy(q).addScaledVector(fy,.05+p.scale.y/2);p.position.x+=Math.sin(i*2+o*9)*.28
    p.quaternion.copy(slide.quaternion);p.rotateY(Math.sin(o*20+k*3)*.5);p.visible=u<.97;const grow=u>.8?1-(u-.8)/.17:1;p.position.z+=(1-grow)*.7;p.position.y-=(1-grow)*.12
  })
}
// Сетка на колёсах, полная посылок. Отдаёт саму сетку и посылки: у края арены они подпрыгивают отдельно от неё, см. kraya.js.
export function cage(g,x,z,turn,n,mode){
  const o=group(g,x,0,z);o.rotation.y=turn
  const w=1.05,d=.85,h=1.95;box(o,steel,0,.24,0,w,.06,d);for(const a of [-1,1])for(const b of [-1,1]){tube(o,rubber,a*.42,.09,b*.32,.09,.07,.09,12).rotation.x=pi/2;box(o,amber,a*w/2,.24+h/2,b*d/2,.055,h,.055)}
  for(const y of [.27,1.2,.24+h]){for(const b of [-1,1])if(b<0||y<2)box(o,amber,0,y,b*d/2,w,.045,.045);for(const a of [-1,1])box(o,amber,a*w/2,y,0,.045,.045,d)}
  for(let i=1;i<6;i++){box(o,steel,-w/2+i*w/6,.24+h/2,-d/2,.014,h,.014);if(i<5)for(const a of [-1,1])box(o,steel,a*w/2,.24+h/2,-d/2+i*d/5,.014,h,.014)}for(let i=1;i<7;i++){box(o,steel,0,.24+i*h/7,-d/2,w,.014,.014);for(const a of [-1,1])box(o,steel,a*w/2,.24+i*h/7,0,.014,.014,d)}
  for(let i=1;i<6;i++)box(o,steel,-w/2+i*w/6,.73,d/2,.014,.94,.014)
  const r=seed(mode),load=[];let y=.27;for(let i=0;i<n;i++){const k=.62+r()*.14,p=parcel(o,(r()-.5)*.24,0,(r()-.5)*.1,k,r);p.position.y=y+p.scale.y/2;y+=p.scale.y;load.push(p)}
  shadow(o,0,.012,0,1.7,1.5,.7);return {o,load}
}
function yard(g){
  cage(g,-6.6,-3.62,.25,4,5);cage(g,-8.05,-3.75,.1,3,6);cage(g,6.7,-3.62,-.25,4,7);cage(g,8.1,-3.75,-.12,4,8)
  // Паллета с коробками в плёнке и отбойники.
  const r=seed(17);for(const [px,pz] of [[-10.3,-5],[10.4,-5]]){for(let i=0;i<3;i++)box(g,ply,px,.07,pz-.5+i*.5,1.9,.12,.18);for(let j=0;j<3;j++)for(let i=0;i<4;i++){const p=parcel(g,px-.45+(i%2)*.9,0,pz-.35+(i>>1)*.7,.86,r);p.position.y=.14+j*.62+p.scale.y/2}}
  for(const x of [-3.55,3.75]){for(const s of [-.55,.55])tube(g,amber,x+s,.42,-4.95,.065,.84);box(g,amber,x,.78,-4.95,1.24,.13,.13,.04);box(g,red,x,.44,-4.95,1.1,.1,.1);shadow(g,x,.012,-4.95,1.6,.6,.6)}
  // Табло смены.
  poster(g,(c,w,h)=>{c.fillStyle='#0a0d12';c.fillRect(0,0,w,h);c.font='700 '+h*.3+'px "Courier New", monospace';c.fillStyle='#ffb52a';c.textAlign='left';c.fillText('NACHTSCHICHT',w*.05,h*.36);c.fillStyle='#ff4a3a';c.fillText('TOR 04  23:58',w*.05,h*.78)},5.65,3.35,-9.3,2.5,.78,{px:512,k:1.5});box(g,dark,5.65,3.35,-9.38,2.66,.94,.1)
}

export function depot(scene,g,dyn){
  scene.background=new T.Color(0x2a303a)
  hall(g);ground(g);truck(g);yard(g)
  const line=belt(g,dyn),slides=[chute(g,dyn,-4.75,-1,0),chute(g,dyn,4.95,1,.5)]
  let last=0,extra=0,rush=0
  const tick=t=>{const d=clamp((t-last)*8)/8;last=t;rush*=Math.exp(-d*.9);extra+=rush*d*3.4;line(t);slides.forEach(f=>f(t+extra))};tick.jolt=k=>{if(k>.3)rush=Math.min(1.4,rush+k)}
  tick(0);return tick
}
