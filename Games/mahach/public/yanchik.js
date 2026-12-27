// Янчик: рыжие волны, брекеты, ветка на левой руке и букет, которым бьют по лицу.
import {T,pi,clamp,smooth,group,mesh,ball,box,tube,hoop,paint,lit,texture} from './model.js'
import {curve,surface,shape,mane,eye,arch,nose,mouth,blush,yell,dice} from './sculpt.js'
import {skull,limb} from './body.js'
import {drape as follow,under} from './vykroyka.js'

export const skin=0xf7bd9c
const {lerp}=T.MathUtils
const ink=0x1d1826,white=0xf4f0e8,seam=0xa8946a,gold=paint(0xf2b544,.28,.5),steel=paint(0xd5dbe6,.25,.7)
// Рыже-русые: у корней темнее, к концам в мёд.
const roots=0x93481d,ginger=0xcd6a28,honey=0xe89a45,sunny=0xf5c077
export const petals=[0xff5f8f,0xfff3ea,0xffb03b,0xc06bff]

// Ткани: лён с заметным переплетением и белый твил с мягкими складками. Рисуем один раз на всех.
let cloth
function fabrics(){
  if(cloth)return cloth
  const rand=dice(53),fold=(c,w,h,x,power)=>{const g=c.createLinearGradient(x-34,0,x+34,0);g.addColorStop(0,'#5d574c00');g.addColorStop(.5,`rgba(93,87,76,${power})`);g.addColorStop(.62,`rgba(255,255,255,${power})`);g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(x-34,0,68,h)}
  const weave=texture((c,w,h)=>{
    c.fillStyle='#e6cfa6';c.fillRect(0,0,w,h)
    for(let j=0;j<2600;j++){
      const x=rand()*w,y=rand()*h,l=14+rand()*50,across=j%2;c.globalAlpha=.1+rand()*.2;c.fillStyle=j%3?'#c2a26c':'#fbf0d6'
      across?c.fillRect(x,y,l,1.4+rand()*1.4):c.fillRect(x,y,1.4+rand()*1.4,l)
    }
    c.globalAlpha=1
  },512,512)
  const twill=texture((c,w,h)=>{
    c.fillStyle='#f1ece2';c.fillRect(0,0,w,h);c.strokeStyle='#d9d2c4';c.lineWidth=1.4;c.globalAlpha=.55
    for(let x=-h;x<w;x+=7){c.beginPath();c.moveTo(x,h);c.lineTo(x+h,0);c.stroke()}
    c.globalAlpha=1;for(const [x,k] of [[60,.2],[190,.13],[318,.22],[430,.14]])fold(c,w,h,x,k)
    // Боковой шов двойной строчкой.
    c.strokeStyle='#b9ae9a';c.lineWidth=2;c.setLineDash([9,6]);for(const x of [250,262]){c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke()}
  },512,256)
  weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.repeat.set(3,2)
  return cloth={linen:new T.MeshStandardMaterial({map:weave,roughness:.92,side:T.DoubleSide}),twill:new T.MeshStandardMaterial({map:twill,roughness:.86,side:T.DoubleSide})}
}

/* ---------- мягкая лепка ---------- */
// Сечения [y, полуширина, полуглубина, сдвиг к лицу] проводим плавной кривой: ни граней, ни изломов.
function plump(rows,n=44){
  const cat=(a,b,c,d,t)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t)
  return Array.from({length:n+1},(_,j)=>{
    const x=j/n*(rows.length-1),k=Math.min(rows.length-2,Math.floor(x)),t=x-k,q=i=>rows[Math.max(0,Math.min(rows.length-1,i))]
    return [0,1,2,3].map(c=>{const val=cat(...[k-1,k,k+1,k+2].map(i=>q(i)[c]??0),t);return c===1||c===2?Math.max(0,val):val})
  })
}
// Ткань вокруг тела: те же сечения, но с волнами. ripple(угол, y) — множитель толщины.
function drape(root,mat,rows,ripple,n=72){
  const list=plump(rows,26),m=list.length-1,obj=surface(root,mat,n,m,(u,v)=>{
    const [y,w,d,z=0]=list[Math.round(v*m)],a=u*2*pi+pi,k=ripple(a,y);return [Math.sin(a)*w*k,y,z+Math.cos(a)*d*k]
  })
  // Шов на спине сглаживаем.
  const {normal}=obj.geometry.attributes
  for(let j=0;j<=m;j++){const a=j*(n+1),b=a+n;v1.fromBufferAttribute(normal,a).add(v2.fromBufferAttribute(normal,b)).normalize();normal.setXYZ(a,v1.x,v1.y,v1.z);normal.setXYZ(b,v1.x,v1.y,v1.z)}
  return obj
}
const v1=new T.Vector3(),v2=new T.Vector3()
function portrait(head){
  // Круглые щёки, маленький подбородок: голова как у игрушки, а не яйцо.
  const face=skull(head,skin,[
    [-.535,0,0,.09],[-.53,.075,.08,.092],[-.5,.16,.17,.09],[-.43,.27,.28,.07],[-.33,.375,.375,.04],[-.2,.45,.445,.012],
    [-.06,.482,.475],[.1,.485,.48],[.25,.46,.455],[.38,.4,.395],[.48,.305,.3],[.545,.19,.19],[.575,.08,.08],[.58,0,0]
  ],{cheek:.5,apple:1,socket:.9,brow:.5,chin:.7,muzzle:.8,jaw:.3,temple:.4})
  head.userData.eyes=[]
  for(const s of [-1,1]){
    hoop(head,gold,.49*s,-.2,.02,.042,.015).rotation.y=s*.6
    head.userData.eyes.push(eye(head,face,s,{x:.188,y:-.005,turn:.36,w:.134,h:.138,open:.76,low:.8,tilt:.13,skin,melt:true,lid:0xf0a588,iris:0x869a72,size:.09,px:-.012,lash:.015,wing:.045}));head.userData.eyes.at(-1).position.z-=.024
    arch(head,face,s,{col:0x9a5426,from:[.085,.2],peak:[.215,.262],to:[.345,.196],thick:.03,depth:.022})
    blush(head,face,s,0xff6f76,{x:.315,y:-.155,w:.13,h:.1,power:.5})
  }
  nose(head,face,skin,{top:-.03,end:-.165,tip:.082,wide:.05,bridge:.01,round:.052,lift:.02})
  // Полные губы, широкая улыбка и брекеты.
  const grin=mouth(head,face,{y:-.265,w:.178,curve:.085,gap:.092,teeth:.056,upper:.024,lower:.036,bow:.01,lips:0xe0686f,braces:steel,puff:.024})
  yell(head,face,{y:-.285,w:.13,h:.125,lips:0xe0686f,braces:steel})
  hair(head)
  return grin
}
// Волосы крупными мягкими локонами. Каждый локон: лента с двумя бороздками, от корня к круглому кончику, цвет темнее в бороздках.
const threads=(()=>{const rand=dice(12),map=texture((c,w,h)=>{
  c.fillStyle='#f3f3f3';c.fillRect(0,0,w,h)
  for(let j=0;j<330;j++){const x=rand()*w,g=Math.round(168+87*rand());c.strokeStyle=`rgba(${g},${g},${g},.55)`;c.lineWidth=.7+rand()*2.4;c.beginPath();c.moveTo(x,-4);c.bezierCurveTo(x+6*rand(),h*.3,x-6*rand(),h*.6,x,h+4);c.stroke()}
},256,256);map.wrapS=map.wrapT=T.RepeatWrapping;return map})()
const silk=new T.MeshStandardMaterial({vertexColors:true,map:threads,bumpMap:threads,bumpScale:1.9,roughness:.46,metalness:.02,side:T.DoubleSide});silk.userData.rim=.45
function curls(){
  const verts=[],shades=[],uvs=[],index=[],c=new T.Vector3(),t=new T.Vector3(),n=new T.Vector3(),b=new T.Vector3(),h=new T.Vector3(),col=new T.Color(),rand=dice(31)
  return {
    // tip: с какой доли локон сужается, curl и turns: размах и число волн.
    lock({points,r,flat=.55,colors,rings=34,sides=18,root=.55,centre=[0,.05,-.06],lobes=3,curl=.04,turns=1.5,phase=0,tip=.5}){
      const raw=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),mid=new T.Vector3(...centre),first=verts.length/3,list=colors.map(x=>new T.Color(x)),light=.94+.12*rand(),turn=rand()*2
      // Рамка едет вдоль оси и только подправляется к середине головы: на завитке она не переворачивается.
      const frame=(line,u,start)=>{
        line.getPoint(u,c);line.getTangent(u,t);h.copy(c).sub(mid);h.addScaledVector(t,-h.dot(t))
        const sure=smooth((h.length()/Math.max(.01,c.distanceTo(mid))-.35)/.4);h.normalize()
        if(start)n.copy(h);else n.addScaledVector(t,-n.dot(t)).normalize().lerp(h,.35*sure*(n.dot(h)>0?1:0)).normalize()
        b.crossVectors(t,n)
      }
      const wavy=Array.from({length:19},(_,j)=>{const u=j/18;frame(raw,u,!j);const k=curl*smooth((u-.2)*2.2),a=phase+turns*2*pi*u;return c.clone().addScaledVector(b,Math.sin(a)*k).addScaledVector(n,Math.cos(a)*k*.45)})
      const line=new T.CatmullRomCurve3(wavy)
      for(let j=0;j<=rings;j++){
        const u=j/rings;frame(line,u,!j)
        const e=clamp((u-tip)/(1-tip)),w=r*lerp(root,1,smooth(u*3.4))*lerp(1,.1,e**1.5)*Math.sqrt(Math.max(.0004,1-Math.max(0,(u-.91)/.09)**2)),x=u*(list.length-1),k=Math.min(list.length-2,Math.floor(x)),f=lerp(flat,.7,e)
        for(let q=0;q<=sides;q++){
          const a=2*pi*q/sides,groove=(.5+.5*Math.cos(a*lobes+turn))*(1-.7*e),out=1-.17*groove,X=Math.cos(a)*w*out,Y=Math.sin(a)*w*f*out
          verts.push(c.x+b.x*X+n.x*Y,c.y+b.y*X+n.y*Y,c.z+b.z*X+n.z*Y)
          col.copy(list[k]).lerp(list[k+1],x-k).multiplyScalar(1.12*light*(1.05-.34*groove)*(.8+.2*Math.max(0,Math.sin(a))));shades.push(col.r,col.g,col.b);uvs.push(q/sides*Math.max(1,Math.round(r*13)),u*1.3+turn)
          if(j<rings&&q<sides){const e0=first+j*(sides+1)+q,e1=e0+sides+1;index.push(e0,e0+1,e1,e0+1,e1+1,e1)}
        }
      }
    },
    build(root){
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setAttribute('color',new T.Float32BufferAttribute(shades,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));geo.setIndex(index);geo.computeVertexNormals()
      const obj=mesh(root,geo,silk,0,0,0);obj.userData.soft=true;return obj // концы качаются, см. enliven в fighters.js
    }
  }
}
function hair(head){
  const under=mane(),m=curls(),part=.13,all=[roots,ginger,honey],light=[ginger,honey,sunny],deep=[roots,roots,ginger]
  under.cap((u,v)=>{
    const a=(u-.5)*2*pi,c=Math.cos(a),front=Math.max(0,c)
    const end=2.2-1.28*front**.7+.06*Math.sin(a)*front-.2*Math.exp(-((((a>pi?a-2*pi:a)-.2)/.42)**2)),t=(1-v)*end,r=Math.sin(t)**.8
    return [.525*r*Math.sin(a),.04+.6*Math.cos(t),-.04+.52*r*c]
  },[0xb3571f,ginger]).build(head)
  // Боковые локоны: от пробора через лоб за щёку и волной вниз, концы завиты наружу.
  for(const s of [-1,1])for(let j=0;j<5;j++){
    const t=j/4,low=[-.02,.1,.0,.12,.04][j]*(s<0?1:.8),w=s<0?0:.03
    m.lock({points:[
      [part+s*.02,.6-.02*t,.16-.32*t],[part+s*.17,.645-.03*t,.32-.44*t],[s*(.42+.04*t)+w,.47,.32-.42*t],[s*(.545+.02*t),.17,.2-.34*t],
      [s*(.54+.04*t),-.1,.18-.3*t],[s*(.6+.02*t),-.32-low*.5,.2-.33*t],[s*(.56+.02*t),-.5-low,.25-.36*t],[s*(.61+.02*t),-.66-low,.29-.38*t],[s*(.7+.02*t),-.72-low,.3-.38*t],[s*(.78+.02*t),-.7-low,.29-.37*t]
    ],r:.155-.02*(j%2),colors:j===1||j===4?light:j===3?deep:all,rings:40,phase:j*1.1+(s>0?.8:0),tip:.62})
  }
  // Чёлка на пробор: две крупные пряди обрамляют лицо, лоб открыт.
  for(const [s,x] of [[-1,0],[1,.02]])m.lock({points:[
    [part+s*.02,.6,.2],[part+s*.14,.63,.4],[s*.36+.03,.48,.42],[s*.5+x,.22,.33],[s*.51,-.05,.3],[s*.56,-.26,.31],[s*.51,-.43,.37],[s*.54,-.55,.41],[s*.61,-.61,.42],[s*.68,-.6,.41]
  ],r:.092,colors:light,rings:36,root:.6,curl:.02,phase:s,tip:.6})
  // Макушка: пряди перекрывают пробор и чуть приподняты.
  for(const [x,z,k] of [[.07,.24,1],[-.12,.16,.9]])m.lock({points:[[part+x*.6,.6,z],[part+x-.06,.69,z-.14],[x,.7,-.12],[x*1.4,.62,-.36],[x*1.8,.36,-.53]],r:.15*k,flat:.42,colors:all,rings:20,curl:0,tip:.7})
  // Затылок тремя ярусами: верхние пряди короче, волны вразнобой, концы сходятся дугой.
  for(let layer=0;layer<3;layer++)for(let j=0;j<6;j++){
    const a=pi*(.62+.76*(j+.5*(layer%2))/5.5),x=Math.sin(a),z=Math.cos(a),k=[.88,.97,1.04][layer],end=[0,.1,.34][layer],low=[-.04,.07,.01,.1,.03,-.02][(j+layer*2)%6]+.08*Math.cos((j-2.5)*.6)
    m.lock({points:[[.06+.14*x,.62,-.06+.16*z],[.44*x*k,.5,.44*z*k-.05],[.56*x*k,.17,.53*z*k-.05],[.56*x*k,-.1+end*.3,.52*z*k-.05],[.61*x*k,-.32+end*.5-low*.5,.55*z*k-.04],[.56*x*k,-.5+end*.8-low,.51*z*k-.03],[.575*x*k,-.68+end-low,.53*z*k-.03],[.62*x*k,-.79+end-low,.57*z*k-.03],[.7*x*k,-.84+end-low,.64*z*k-.03]],
      r:.185-.025*(j%2),colors:[deep,all,j%2?light:all][layer],rings:36,curl:.055,phase:j*1.7+layer*2.3,tip:.5})
  }
  m.build(head)
}

// Маленькая и лёгкая: узкие плечи, тонкая талия, широкие брюки.
export const figure={shoulder:[.33,.68],hips:.16,head:[1.445,.95],neck:.11,arm:.54,leg:.9,hand:.68,finger:1.05,slim:.88,shoe:.84,skin}
export function outfit(waist,head,side,color){
  const smile=portrait(head),{linen,twill}=fabrics()
  // Песочные часы: узкая талия и короткая волнистая баска, бёдра под ней свободны.
  const lines=[[-.16,.475,.425,.01],[-.1,.44,.385,.005],[-.03,.38,.32],[.05,.318,.264],[.13,.284,.236],[.28,.305,.246,.006],[.44,.345,.27,.015],[.56,.352,.27,.012],[.665,.33,.245,.004]]
  const wave=(a,y)=>1+.05*smooth((.06-y)/.2)*Math.sin(a*9)
  const peplum=drape(waist,linen,lines,wave),worn=[]
  const list=plump(lines,40),top=(x,y,off=0)=>{let k=1;while(k<list.length-1&&y>list[k][0])k++;const [y0,w0,d0,z0]=list[k-1],[y1,w1,d1,z1]=list[k],u=clamp((y-y0)/(y1-y0)),w=lerp(w0,w1,u),a=Math.asin(clamp(Math.abs(x)/w))*Math.sign(x);return [x,y,lerp(z0,z1,u)+lerp(d0,d1,u)*Math.cos(a)*wave(a,y)+off]}
  shape(waist,skin,[[.56,.3,.21],[.66,.342,.236],[.74,.31,.215],[.81,.2,.165],[.87,.13,.13],[.95,.1,.1],[.96,0,0]])
  for(const s of [-1,1]){
    // Пухлые бретели и вытачки.
    curve(waist,linen,[[s*.21,.64,.23],[s*.225,.745,.19],[s*.235,.81,.02],[s*.222,.745,-.16],[s*.2,.63,-.225]],.036)
    worn.push(curve(waist,seam,[top(s*.19,.65,.004),top(s*.18,.45,.004),top(s*.14,.16,.004),top(s*.19,-.04,.004)],.006))
  }
  // Планка с крючками, мягкий кант сверху и снизу.
  for(let j=0;j<6;j++)ball(waist,gold,...top(0,.58-j*.1,.008),.019,.016,.013)
  const ring=(y,grow,r,mat)=>{const u=list.reduce((b,q)=>Math.abs(q[0]-y)<Math.abs(b[0]-y)?q:b),pts=Array.from({length:48},(_,j)=>{const a=j/48*2*pi,k=wave(a,y);return new T.Vector3(Math.sin(a)*(u[1]*k+grow),y,(u[3]??0)+Math.cos(a)*(u[2]*k+grow))});return mesh(waist,new T.TubeGeometry(new T.CatmullRomCurve3(pts,true),96,r,8,true),mat,0,0,0)}
  ring(.665,-.004,.022,linen);worn.push(ring(-.16,-.006,.02,linen));follow(waist,peplum,72,26,worn,{top:.135,fade:.07,thick:[.208,.2],back:.5})
  // Бёдра в белых брюках под баской.
  shape(waist,twill,[[-.31,0,0,-.01],[-.295,.15,.14,-.01],[-.24,.28,.24,-.01],[-.16,.34,.285,-.005],[-.08,.345,.285],[.02,.31,.255],[.04,0,0]])
  // Пояс цвета игрока с бантом сбоку.
  const team=new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.45,roughness:.6}),bow=group(waist,.19,0,.236);ring(.13,.004,.034,team);bow.rotation.y=.55
  for(const [x,y,z,w,h,t] of [[.066,.165,0,.092,.05,.5],[-.066,.165,0,.092,.05,-.5],[.045,.045,0,.032,.092,.35],[-.045,.045,0,.032,.092,-.35],[0,.133,.018,.037,.037,0]])ball(bow,team,x,y,z,w,h,.032).rotation.z=t
  // Цепочка с подвеской.
  curve(waist,gold,[[-.13,.86,.06],[-.1,.8,.165],[0,.72,.232],[.1,.8,.165],[.13,.86,.06]],.012)
  const charm=group(waist,0,.69,.255)
  box(charm,gold,0,0,0,.09,.09,.024,.01).rotation.z=pi/4
  ball(charm,0xfff2cf,0,0,.015,.024,.024,.011)
  return {smile}
}

// Татуировка: ветка с цветами от плеча до запястья. Рисунок один на обеих частях руки.
let sleeveInk
function tattoo(){
  return sleeveInk??=new T.MeshStandardMaterial({roughness:.6,transparent:true,depthWrite:false,map:texture((c,w,h)=>{
    c.strokeStyle=c.fillStyle='#2f2f3a';c.lineCap=c.lineJoin='round'
    const bloom=(x,y,r,a)=>{
      for(let j=0;j<5;j++){const b=j*2*pi/5+a;c.lineWidth=4;c.beginPath();c.ellipse(x+Math.cos(b)*r,y+Math.sin(b)*r,r*.85,r*.55,b,0,2*pi);c.fillStyle='#8d6f6a55';c.fill();c.stroke()}
      c.fillStyle='#2f2f3a';c.beginPath();c.arc(x,y,r*.35,0,2*pi);c.fill()
    }
    const leaf=(x,y,a)=>{c.save();c.translate(x,y);c.rotate(a);c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(14,-13,32,0);c.quadraticCurveTo(14,13,0,0);c.fill();c.restore()}
    // Ветка вьётся вокруг руки сверху вниз, от неё отходят побеги с цветами.
    for(const shift of [0,256])for(const lap of [-512,0,512]){
      const at=y=>shift+lap+118+70*Math.sin(y/h*2*pi)+40*Math.sin(y/h*4*pi)
      c.lineWidth=13;c.beginPath();for(let y=-10;y<=h+10;y+=8)c.lineTo(at(y),y);c.stroke()
      for(let j=0;j<7;j++){
        const y=30+j*74,s=j%2?1:-1,x=at(y),ex=x+s*58,ey=y+42
        c.lineWidth=7;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+s*44,y+2,ex,ey);c.stroke()
        if(j%3===2){leaf(ex,ey,s>0?.6:2.5);leaf(ex-s*16,ey-16,s>0?-.5:3.6)}else bloom(ex,ey,j%3?13:17,j)
        leaf(x-s*2,y+26,s>0?2.6:.5)
      }
    }
  },512,512)})
}
export function arm(body,s){
  const own=[[-.26,.1],[0,.124],[.1,.126],[.28,.106],[.45,.086],[.5,.084],[.61,.094],[.74,.082],[.9,.062],[1,.062]],wrist=group(body)
  const bend=limb(body,{r:own,bulge:.08,parts:[{mat:skin},...(s<0?[{from:.03,to:.5,mat:tattoo(),out:.003},{from:.5,to:.9,mat:tattoo(),out:.003}]:[])]})
  if(s<0){tube(wrist,gold,0,0,0,.078,.05,.078);box(wrist,gold,0,0,.072,.12,.14,.04,.018);box(wrist,0x3a2a1a,0,0,.094,.08,.1,.008,.003)}
  else for(const y of [-.025,.025])hoop(wrist,gold,0,y,0,.078,.011).rotation.x=pi/2
  bend.at(.86,wrist);return bend
}
// Широкие белые брюки, книзу шире: видно, что штанина пустая.
export function leg(body){
  const {twill}=fabrics(),r=[[-.2,.09],[0,.165],[.2,.186],[.42,.158],[.52,.156],[.7,.185],[.86,.222],[1,.25]]
  return under(body,limb(body,{r,sides:44,parts:[{mat:twill,to:.985,out:.012,cloth:.006,relief:(v,a)=>.035*smooth((v-.55)/.45)*Math.sin(a*5)},{from:.925,to:.94,mat:seam,out:.015,relief:(v,a)=>.035*smooth((v-.55)/.45)*Math.sin(a*5)},{from:.8,mat:skin,r:[[.8,.1],[1,.075]]}]}))
}

// Пухлые белые кеды: круглый носок, толстая мягкая подошва, шнурки бантиком и бежевый задник.
const last=a=>{const c=Math.cos(a),s=Math.sin(a);return [.035+.395*Math.sign(c)*Math.abs(c)**.92,(.205+.035*c)*Math.sign(s)*Math.abs(s)**.9]}
export function shoe(root){
  const cream=0xe9dfca,tan=0xcdae80
  // Подошва: контур стопы, обкатанный по высоте.
  const sole=(mat,low,high,grow)=>surface(root,mat,56,14,(u,v)=>{const [x,z]=last(-u*2*pi),b=v*pi,k=Math.min(1,Math.sin(b)**.45)*grow;return [.035+(x-.035)*k,lerp(low,high,.5-.5*Math.cos(b))+.03*smooth((x-.2)/.25),z*k]})
  sole(paint(cream,.7,0),.0,.15,1.05);sole(paint(tan,.7,0),.085,.118,1.07)
  // Верх: пухлый купол, у носка ниже, у щиколотки выше.
  const rise=x=>lerp(.155,.262,smooth((.3-x)/.36))-.05*smooth((-.12-x)/.24)
  const half=x=>{const c=Math.min(1,(Math.abs(x-.035)/.395)**(1/.92))*Math.sign(x-.035);return (.205+.035*c)*Math.max(0,1-c*c)**.45}
  // Точка верха: x вдоль стопы, k от -1 до 1 поперёк.
  const skinOf=(x,z,out=0)=>{const r=Math.min(1,Math.hypot((x-.035)/.395,z/(.205+.035*clamp((x-.035)/.395))));return [x,.1+(rise(x)+out)*Math.sqrt(Math.max(0,1-r**2.6))+.03*smooth((x-.2)/.25),z*(1+out)]}
  const upper=(mat,out,from,to)=>surface(root,mat,40,22,(u,v)=>{const x=lerp(from,to,.5-.5*Math.cos(v*pi)),z=-half(x)*Math.cos(u*pi);return skinOf(x,z,out)})
  upper(paint(white,.7,0),0,-.358,.428);upper(paint(cream,.62,0),.01,.262,.43);upper(paint(tan,.7,0),.01,-.36,-.235)
  // Шнурки валиками и бант.
  for(let j=0;j<4;j++){const x=.03+j*.058;curve(root,0xfffaf0,[-.12,-.06,0,.06,.12].map(z=>skinOf(x,z,.008)),.017)}
  for(const s of [-1,1]){const o=hoop(root,0xfffaf0,.03,skinOf(.03,0)[1]+.02,s*.065,.045,.0145);o.rotation.set(pi/2-.5*s,0,.3);o.scale.y=.75}
  ball(root,0xfffaf0,.03,skinOf(.03,0)[1]+.018,0,.027)
  // Полоска по борту.
  for(const s of [-1,1])curve(root,tan,[skinOf(-.14,s*.16),skinOf(-.03,s*.185),skinOf(.1,s*.2)],.016)
}

// Один цветок лицом вверх: kind 1 — ромашка, 0 — роза с завитком внутри.
function flower(root,x,y,z,col,kind,size){
  const f=group(root,x,y,z);f.scale.setScalar(size)
  if(kind){
    for(let j=0;j<8;j++){const a=j*pi/4;ball(f,col,Math.cos(a)*.085,0,Math.sin(a)*.085,.058,.02,.036).rotation.y=-a}
    ball(f,0xffc22e,0,.016,0,.052,.034,.052)
  }else{
    const deep=new T.Color(col).multiplyScalar(.62).getHex(),mid=new T.Color(col).multiplyScalar(.82).getHex()
    ball(f,mid,0,0,0,.115,.09,.115)
    for(let j=0;j<5;j++){const a=j*1.257;ball(f,col,Math.cos(a)*.068,.022,Math.sin(a)*.068,.074,.082,.07)}
    for(let j=0;j<3;j++){const a=j*2.094+.5;ball(f,mid,Math.cos(a)*.03,.075,Math.sin(a)*.03,.04,.05,.04)}
    ball(f,deep,0,.112,0,.022,.022,.022)
  }
  return f
}
// Букет: крафтовая бумага, лента и цветы. Ось вверх, рука держит за стебли.
export function bouquet(body,color){
  const root=group(body),tied=group(root),heads=[]
  for(let j=0;j<7;j++){
    const a=j*.9,stalk=tube(tied,0x4d8f3f,Math.cos(a)*.04,-.2,Math.sin(a)*.04,.016,.3)
    stalk.rotation.set(Math.sin(a)*.2,0,-Math.cos(a)*.2)
  }
  const paper=paint(0xc99b63,.85,.01);paper.side=T.DoubleSide
  surface(tied,paper,40,4,(u,v)=>{
    const a=2*pi*u,r=.075+.27*v**.85+.022*v*Math.sin(a*9)
    return [r*Math.cos(a),-.04+.5*v+.045*v*Math.sin(a*5),r*Math.sin(a)]
  })
  tube(tied,lit(color),0,.02,0,.105,.06,.09)
  for(const s of [-1,1])ball(tied,lit(color),s*.075,.03,.1,.075,.042,.03).rotation.z=s*.5
  const bloom=(x,y,z,col,kind,size)=>{const f=flower(tied,x,y,z,col,kind,size);f.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(x,.32,z).normalize());heads.push(f)}
  bloom(0,.58,0,petals[0],0,1.15)
  for(let j=0;j<6;j++){const a=j*pi/3;bloom(Math.cos(a)*.18,.52,Math.sin(a)*.18,petals[j%4],j%2,1.05)}
  for(let j=0;j<9;j++){const a=j*2*pi/9+.3;bloom(Math.cos(a)*.31,.43,Math.sin(a)*.31,petals[(j+1)%4],(j+1)%2,.95)}
  for(let j=0;j<8;j++){const a=j*pi/4+.1;ball(tied,0x3f8b46,Math.cos(a)*.35,.4,Math.sin(a)*.35,.05,.13,.02).rotation.set(Math.sin(a)*.8,-a,-Math.cos(a)*.8)}
  // left — сколько цветов осталось: после суперудара половина разлетается.
  return {root,strip(left){heads.forEach((f,j)=>{f.visible=(j*7%heads.length)<heads.length*left})}}
}

/* ---------- следы на сопернике ---------- */
// Ноль в середине головы, z смотрит из лица. front — насколько лицо вынесено вперёд: у Вовико капюшон и козырёк.
const front=hero=>({voviko:.1,albina:.06}[hero]??0)
// Букет в лицо: сперва расплющенный букет целиком, потом он сваливается, а цветы торчат в волосах, за ухом и в зубах.
export function posy(root){
  const all=group(root),flat=group(all),left=group(all);all.visible=false
  const face=(g,x,y,z,col,kind,size,tilt=0)=>{const f=flower(g,x,y,z,col,kind,size);f.rotation.set(pi/2-tilt,0,-x*1.2);return f}
  const cone=mesh(flat,new T.CylinderGeometry(.5,.16,.34,20,1,true),new T.MeshStandardMaterial({color:0xc99b63,roughness:.85,side:T.DoubleSide}),0,0,.72);cone.rotation.x=-pi/2
  face(flat,0,.02,.62,petals[0],0,1.7);for(let j=0;j<7;j++){const a=j*2*pi/7;face(flat,Math.cos(a)*.34,Math.sin(a)*.34,.56,petals[(j+1)%4],j%2,1.6)}
  for(let j=0;j<6;j++){const a=j*pi/3+.3;const l=ball(flat,0x3f8b46,Math.cos(a)*.52,Math.sin(a)*.52,.5,.14,.06,.02);l.rotation.z=a}
  for(let j=0;j<5;j++){const t=tube(flat,0x4d8f3f,(j-2)*.035,(j%2)*.05,1.05,.018,.5);t.rotation.x=pi/2+(j-2)*.06}
  // Остаётся: роза в зубах поперёк рта, ромашка на лбу, цветы в волосах и лепестки на щеках.
  const bite=group(left,0,-.27,.5);tube(bite,0x4d8f3f,0,0,0,.022,.62).rotation.z=pi/2;face(bite,.36,.03,.02,petals[0],0,1.35,.4);for(const x of [-.2,.16])ball(bite,0x3f8b46,x,.045,.01,.085,.035,.02).rotation.z=x*3
  for(const f of [[-.2,.42,.42,petals[1],1,1.7,.5],[.34,.5,.2,petals[3],1,1.6,1],[-.46,.2,.24,petals[2],0,1.2,.3],[.08,.64,.1,petals[0],0,1.3,1.3]])face(left,...f)
  const bits=[[.3,-.05,.44],[-.3,-.12,.43],[.13,.33,.43]].map(([x,y,z],j)=>{const p=ball(left,petals[j],x,y,z,.07,.05,.014);p.rotation.z=j*1.3;return p})
  return {root:all,stay:2.6,show(old,hero){
    const off=smooth((old-.34)/.3),gone=smooth((old-2.25)/.3),z=front(hero)
    flat.visible=off<.98;flat.position.set(0,-.75*off,z+.12*off);flat.rotation.x=.9*off;flat.scale.set(1+.25*Math.exp(-old*16),1+.25*Math.exp(-old*16),(1-.45*Math.exp(-old*9))).multiplyScalar(1-off*.7)
    left.visible=old>.2;left.position.set(0,0,z);left.scale.setScalar(1-gone+.001)
    bits.forEach((p,j)=>p.position.y=[-.05,-.12,.33][j]-[.16,.16,.02][j]*smooth((old-.7)/1))
  }}
}
// Палёная водка: красный нос, горящие щёки и пузыри изо рта.
export function boozy(root){
  const all=group(root),red=new T.MeshStandardMaterial({color:0xff3b30,roughness:.35,emissive:0xff2010,emissiveIntensity:.35}),glowing=new T.MeshBasicMaterial({map:texture((c,w,h)=>{const g=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);g.addColorStop(0,'#ff3a2ce0');g.addColorStop(.5,'#ff3a2c80');g.addColorStop(1,'#ff3a2c00');c.fillStyle=g;c.fillRect(0,0,w,h)},128,128),transparent:true,depthWrite:false});all.visible=false
  const nose=ball(all,red,0,-.1,.56,.1,.092,.085),cheeks=[-1,1].map(s=>{const m=mesh(all,new T.PlaneGeometry(.36,.28),glowing,s*.27,-.13,.47);m.rotation.y=s*.55;return m})
  const film=new T.MeshStandardMaterial({color:0xd8f4ff,roughness:.05,transparent:true,opacity:.5,emissive:0x9fdcff,emissiveIntensity:.3}),bubbles=Array.from({length:7},(_,j)=>ball(all,film,0,0,0,.05+.022*(j%3)))
  return {root:all,stay:1.6,show(old,hero,calm){
    const k=smooth(old/.18)*(1-smooth((old-1.35)/.25)),z=front(hero),pulse=calm?1:1+.12*Math.sin(old*16)
    nose.position.z=.56+z;nose.scale.set(.1,.092,.085).multiplyScalar(k*pulse+.001);for(const c of cheeks){c.position.z=.47+z;c.scale.setScalar(k+.001)}
    bubbles.forEach((b,j)=>{const u=(old-.12-j*.17)/.75;b.visible=u>0&&u<1;b.position.set(.08*Math.sin(j*2.3+u*7)+.1*(j%3-1)*u,-.24+1.05*u,.6+z+.25*u);b.scale.setScalar((.06+.03*(j%3))*smooth(u*5)*(1-smooth((u-.85)/.15))+.001)})
  }}
}
