// Автобус 60 и его водитель для добивания «Бус фарер!» на парковке Lidl. Водитель собирательный, выбрать его нельзя.
import {T,pi,smooth,group,box,ball,tube,hoop,paint,lit,glow,light,shadow,mesh,texture,batch} from './model.js'
import {shape,eye,brow,nose,mouth,blush,yell,ear} from './sculpt.js'
import {skull,limb,boot} from './body.js'

/* ---------- водитель ---------- */
const skin=0xd9a07e,shirt=paint(0x23262e,.85,.02),slacks=paint(0x2c3140,.85,.03),leather=paint(0x15151a,.4,.1),grey=paint(0xb9bcc2,.9,.02),steel=paint(0xdfe4ee,.2,.8)
// Худое вытянутое лицо и узкая спина.
const bones=[
  [-.62,0,0,.1],[-.6,.12,.13,.1],[-.54,.21,.23,.09],[-.43,.29,.315,.07],[-.27,.36,.39,.04],
  [-.09,.405,.44],[.05,.41,.455],[.2,.41,.45],[.33,.39,.42],[.45,.33,.35],[.54,.25,.255],[.595,.15,.16],[.612,0,0]
]
const torso=[[-.62,0,0],[-.61,.36,.29],[-.3,.36,.28],[0,.38,.28],[.3,.42,.3],[.55,.46,.31],[.72,.43,.29],[.84,.3,.25],[.92,.19,.19],[.93,0,0]]
const inks=[]
// Наколка на плече: маленький автобус «60». Текст рисуем зеркально тому, кто сам отражён.
const ink=side=>inks[side]??=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:texture((c,w,h)=>{
  c.clearRect(0,0,w,h);if(side){c.translate(w,0);c.scale(-1,1)}
  for(let k=0;k<3;k++){const x=w*(k+.5)/3;c.fillStyle='#1d3350';c.beginPath();c.roundRect(x-66,h*.2,132,h*.52,16);c.fill();c.fillStyle=`#${new T.Color(skin).getHexString()}`;c.font='900 56px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('60',x,h*.47);c.fillStyle='#1d3350';for(const d of [-36,36]){c.beginPath();c.arc(x+d,h*.76,15,0,7);c.fill()}}
},512,150)})
let mirrored=0
export const driver={
  skin,figure:{shoulder:[.46,.68],hips:.17,head:[1.44,1],neck:.15,hand:.9,shoe:1,crouch:1},
  outfit(waist,head,side){
    mirrored=side?1:0;const at=skull(head,skin,bones),chest=shape(waist,shirt,torso);head.userData.eyes=[]
    const collar=hoop(waist,shirt,0,.9,0,.185,.04);collar.rotation.x=pi/2
    const badge=box(waist,0xf7f7f4,...chest(.2,.42,.012),.2,.12,.02);badge.rotation.y=.4;box(waist,0xd0202a,...chest(.2,.45,.02),.17,.03,.02).rotation.y=.4
    const belt=hoop(waist,leather,0,-.36,0,.36,.045);belt.rotation.x=pi/2;belt.scale.y=.8;box(waist,steel,0,-.36,.31,.14,.1,.03,.01)
    for(const s of [-1,1]){
      head.userData.eyes.push(eye(head,at,s,{x:.165,y:.02,w:.1,h:.07,open:.42,low:.55,tilt:-.05,skin,lid:0xb9805f,iris:0x4b3a2c,size:.052,lash:.006}))
      brow(head,at,s,{col:0x8a8c92,from:[.05,.11],peak:[.2,.2],to:[.32,.16],thick:.034})
      ear(head,skin,s,.42,-.02,-.02);blush(head,at,s,0x7a7f88,{power:.45,x:.2,y:-.33,w:.26,h:.2})
    }
    // Нос ломали: на переносице сдвиг в одну сторону, кончик ушёл в другую.
    const n=nose(head,at,skin,{top:.1,end:-.19,tip:.17,wide:.085,bridge:.075,round:.052}),tip=head.children.at(-1),p=n.obj.geometry.attributes.position
    const off=y=>{const v=(.1-y)/.29;return .055*smooth(v*3.2)-.15*smooth((v-.32)/.5)}
    for(let j=0;j<p.count;j++)p.setX(j,p.getX(j)+off(p.getY(j)));p.needsUpdate=true;n.obj.geometry.computeVertexNormals();tip.position.x+=off(n.tip[1])
    const scar=box(head,0xb56a55,.05,.045,n.tip[2]-.075,.1,.018,.02);scar.rotation.z=.4
    const smile=mouth(head,at,{y:-.33,w:.14,curve:-.05,upper:.018,lower:.026,bow:.003,gap:0,lips:0xb06a58,line:0x6b3a34,puff:.012})
    yell(head,at,{y:-.33,w:.11,h:.09,lips:0xb06a58})
    // Короткая седая стрижка, на висках ещё короче.
    const cut=new T.Mesh(new T.SphereGeometry(1,36,16,0,2*pi,0,pi*.5),grey);cut.scale.set(.435,.43,.475);cut.position.set(0,.235,-.045);cut.rotation.x=-.24;head.add(cut)
    for(const s of [-1,1])ball(head,grey,s*.375,.14,-.05,.07,.2,.22)
    ball(head,grey,0,.05,-.27,.36,.34,.22)
    return {smile}
  },
  arm(body){
    return limb(body,{r:[[-.28,.14],[0,.18],[.1,.184],[.28,.155],[.44,.12],[.5,.114],[.61,.132],[.74,.118],[.88,.086],[1,.09]],bulge:.18,parts:[{from:.1,mat:skin},{to:.26,mat:shirt,out:.03,cloth:.01},{from:.27,to:.42,mat:ink(mirrored),out:.005}]})
  },
  leg(body){return limb(body,{r:[[-.2,.17],[0,.186],[.2,.172],[.42,.145],[.5,.138],[.7,.142],[1,.13]],parts:[{mat:slacks,cloth:.018}]})},
  shoe(root){boot(root,{col:leather,sole:0x08080a,thick:.07,width:.37,top:[[0,.18],[.1,.29],[.24,.33],[.42,.29],[.6,.22],[.8,.17],[1,.11]]})}
}

/* ---------- автобус ---------- */
// Ноль посередине передней двери, нос смотрит в +X, борт с дверью к камере. s=-1, если весь автобус отражён: тогда надписи отражаем обратно.
export const TALL=4.95
export function bus(root,s){
  const all=group(root),hull=group(all),red=paint(0xc3202c,.28,.25),white=paint(0xeceef2,.3,.1),dark=paint(0x12141b,.35,.3),rubber=paint(0x0d0e12,.8,0),chrome=paint(0xc9d1de,.2,.85),W=2,F=W/2,DOOR=.8,TOP=4.1,LOW=.42,TAIL=-9.2,NOSE=1.5
  // Кузов из кусков, чтобы дверь была настоящим проёмом.
  const mid=(TAIL-DOOR)/2,long=-DOOR-TAIL
  box(hull,red,mid,1.2,0,long,1.5,W,.12);box(hull,white,mid,2.03,0,long,.22,W+.02,.05);box(hull,dark,mid,3.0,0,long,1.9,W-.06,.1);box(hull,red,mid,4.42,0,long,.98,W,.2)
  box(hull,red,(DOOR+NOSE)/2,1.2,0,NOSE-DOOR,1.5,W,.12);box(hull,dark,(DOOR+NOSE)/2-.05,3.0,0,NOSE-DOOR-.1,2.4,W-.06,.12)
  box(hull,red,0,4.52,0,3,.82,W,.2);box(hull,dark,0,LOW-.06,0,1.7,.14,W-.1);box(hull,red,0,2.2,-F+.08,1.7,3.6,.16)
  box(hull,white,-4.2,TALL+.06,0,3,.22,1.3,.08);box(hull,white,-7.4,TALL+.04,0,1.4,.16,1.2,.06)
  for(const x of [-DOOR,DOOR])box(hull,chrome,x,2.25,F-.02,.07,3.7,.08,.02)
  // Салон за дверью: тёплый свет, поручень, водительское кресло.
  box(hull,lit(0xffe2ac),0,2.3,-F+.18,1.5,3.5,.02);box(hull,lit(0xfff3d6),0,TOP-.03,0,1.5,.05,1.5);tube(hull,paint(0xffc71f,.35,.1),-.6,2.2,.1,.035,3.5);box(hull,paint(0x39415a,.8,0),.35,1.55,-.55,.6,1.5,.3,.1)
  // Окна с пассажирами.
  const people=texture((c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#ffe9bd');g.addColorStop(1,'#a8793f');c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#fff6dd';c.fillRect(0,14,w,16)
    for(let k=0;k<11;k++){const x=70+k*(w-120)/10.4+(k*37%23),y=h*(.6+.05*(k%3)),r=27+k%3*3;c.fillStyle=['#3b2c39','#26364e','#4b3524','#2f4238'][k%4];c.beginPath();c.arc(x,y,r,0,7);c.fill();c.beginPath();c.roundRect(x-r*1.6,y+r*.9,r*3.2,h,26);c.fill();c.fillStyle='#2b2f3c';c.beginPath();c.roundRect(x+r*1.9,h*.62,26,h,8);c.fill()}
    c.fillStyle='#ffffff20';for(let k=0;k<6;k++){c.beginPath();c.moveTo(k*340+60,0);c.lineTo(k*340+170,0);c.lineTo(k*340+20,h);c.lineTo(k*340-90,h);c.fill()}
  },2048,400)
  mesh(all,new T.PlaneGeometry(long-.5,1.6),new T.MeshBasicMaterial({map:people}),mid,3.0,F-.02);for(let k=0;k<6;k++)box(hull,dark,TAIL+.6+k*1.55,3.0,F-.01,.13,1.7,.05)
  // Табло: маршрут крупно, как на настоящем автобусе.
  const board=(x,y,w,h,text,size)=>{const m=mesh(all,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(1.7,1.7,1.7),map:texture((c,W2,H)=>{c.fillStyle='#0b0a08';c.fillRect(0,0,W2,H);c.fillStyle='#ffc53a';c.font=`900 ${size}px Arial`;c.textAlign='center';c.textBaseline='middle';c.fillText(text,W2/2,H*.54,W2-30);c.fillStyle='#0b0a0838';for(let k=0;k<W2;k+=8)c.fillRect(k,0,2,H);for(let k=0;k<H;k+=8)c.fillRect(0,k,W2,2)},1024,Math.round(1024*h/w))}),x,y,F+.02);m.scale.x=s;return m}
  board(-2.75,4.42,3.5,.74,'60  WAIBLINGEN',176);board(0,4.5,1.4,.66,'60',420);board(-7,4.42,1.5,.74,'60',430)
  const side=mesh(all,new T.PlaneGeometry(1.9,1),new T.MeshBasicMaterial({transparent:true,map:texture((c,w,h)=>{c.fillStyle='#f4f5f7';c.font='italic 900 250px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('60',w/2,h*.55)},512,270)}),-4.4,1.25,F+.02);side.scale.x=s
  // Колёса, фары, зеркало.
  const wheels=[-1.95,-7.1].map(x=>{const arch=tube(hull,dark,x,.72,F-.06,.78,.2);arch.rotation.x=pi/2;const w=group(all,x,.6,F-.08),tyre=tube(w,rubber,0,0,0,.6,.3);tyre.rotation.x=pi/2;const rim=tube(w,paint(0x9aa2ae,.75,.05),0,0,.13,.34,.08);rim.rotation.x=pi/2;for(let k=0;k<6;k++)ball(w,dark,Math.cos(k*pi/3)*.21,Math.sin(k*pi/3)*.21,.18,.05);return w})
  for(const z of [-.7,.7]){ball(hull,lit(0xfff3d0),NOSE,1.05,z,.08,.17,.2);glow(all,0xffe9b8,NOSE+.12,1.05,z,2,.7);box(hull,lit(0xff2418),TAIL,1.3,z,.06,.5,.2);glow(all,0xff2418,TAIL-.08,1.3,z,1.4,.55)}
  light(all,0xffe9c4,NOSE+2.4,.04,0,5,3,.55,true);light(all,0xffd89a,0,.045,F+.7,2.6,2.4,.5,true);shadow(all,mid+.7,.02,0,12.5,3.6,.8)
  box(hull,dark,NOSE+.12,3.5,F+.12,.12,.7,.26,.05);box(hull,dark,NOSE+.06,3.9,F,.3,.06,.06)
  batch(hull)
  // Две створки, распахиваются наружу.
  const pane=new T.MeshStandardMaterial({color:0x9fc4de,roughness:.08,metalness:.2,transparent:true,opacity:.34})
  const leaves=[-1,1].map(d=>{const g=group(all,d*(DOOR-.03),0,F-.01),w=DOOR-.05,x=-d*w/2;mesh(g,new T.PlaneGeometry(w-.1,3.3),pane,x,2.3,.01);for(const [a,b,c,e] of [[x,.52,w,.12],[x,4.0,w,.1],[x-w/2+.04,2.25,.08,3.6],[x+w/2-.04,2.25,.08,3.6]])box(g,dark,a,b,0,c,e,.06);const h=tube(g,paint(0xffc71f,.35,.1),x,2.0,.07,.03,1);h.castShadow=false;return {g,d}})
  return {all,wheels,open(k){for(const {g,d} of leaves)g.rotation.y=d*1.75*k},roll(x){for(const w of wheels)w.rotation.z=-x/.6}}
}
