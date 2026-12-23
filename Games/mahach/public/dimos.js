// DiMos (SoAmI). Сетка лица, одежда и вышивка собираются локально.
import {T,pi,group,mesh,ball,box,tube,hoop,paint,lit,texture,clamp,smooth} from './model.js'

export const skin=0xe6a682
const coffee=0x422a24,ink=0x141421,white=0xfafaff,jersey=paint(0xebebf6,.74,.01)
const silver=paint(0xbab9cc,.32,.6),rubber=paint(0x171524,.61,.09),pink=0xff87ac
const up=new T.Vector3(0,1,0),temp=new T.Vector3()
function align(part,a,b){
  part.position.lerpVectors(a,b,.5)
  temp.subVectors(b,a)
  part.scale.y=temp.length()
  part.quaternion.setFromUnitVectors(up,temp.normalize())
}
function curve(root,col,points,r){
  const line=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
  return mesh(root,new T.TubeGeometry(line,18,r,7,false),col,0,0,0)
}
function surface(root,material,n,m,point){
  const geo=new T.PlaneGeometry(1,1,n,m),{position,uv}=geo.attributes
  for(let j=0;j<position.count;j++)position.setXYZ(j,...point(uv.getX(j),uv.getY(j)))
  geo.computeVertexNormals()
  return mesh(root,geo,material,0,0,0)
}
// Сечения от подбородка к макушке. Улыбка и родинка лежат на той же поверхности.
function shape(root,col,rows){
  const geo=new T.LatheGeometry(rows.map(([y,w])=>new T.Vector2(w,y)),48)
  const {position}=geo.attributes
  for(let j=0;j<position.count;j++){
    const [,w,d,z=0]=rows[j%rows.length]
    position.setZ(j,z+position.getZ(j)*d/(w||1))
  }
  geo.computeVertexNormals()
  // Сгладить шов развёртки на передней стороне.
  const normal=geo.attributes.normal,last=position.count-rows.length
  for(let j=0;j<rows.length;j++){
    const n=new T.Vector3().fromBufferAttribute(normal,j)
    n.add(temp.fromBufferAttribute(normal,j+last)).normalize()
    normal.setXYZ(j,n.x,n.y,n.z);normal.setXYZ(j+last,n.x,n.y,n.z)
  }
  mesh(root,geo,col,0,0,0)
  return (x,y,offset=0)=>{
    let k=1
    while(k<rows.length-1&&y>rows[k][0])k++
    const a=rows[k-1],b=rows[k],u=clamp((y-a[0])/(b[0]-a[0]))
    const value=i=>T.MathUtils.lerp(a[i]??0,b[i]??0,u)
    return [x,y,value(3)+value(2)*Math.sqrt(Math.max(0,1-(x/value(1))**2))+offset]
  }
}

function portrait(head){
  const face=shape(head,skin,[
    [-.56,0,0,.09],[-.544,.126,.135,.087],[-.49,.232,.235,.079],[-.398,.323,.318,.053],
    [-.255,.397,.407,.022],[-.09,.448,.46],[.05,.454,.471],[.2,.445,.459],
    [.32,.42,.424],[.43,.362,.358],[.515,.274,.261],[.566,.176,.178],[.583,0,0]
  ])
  head.userData.eyes=[]
  for(const s of [-1,1]){
    ball(head,skin,.445*s,-.033,-.027,.1,.152,.096).rotation.z=-s*.18
    ball(head,0xc67357,.48*s,-.04,.04,.05,.089,.036)
    ball(head,skin,.46*s,-.081,.067,.033,.042,.022)
    const eye=group(head,...face(s*.181,.009,.002))
    eye.rotation.y=s*.405
    head.userData.eyes.push(eye)
    const pupil=.01-s*.021
    ball(eye,coffee,0,.009,0,.119,.078,.036)
    ball(eye,white,0,0,.01,.117,.076,.039)
    ball(eye,0x505c52,pupil,0,.044,.059,.073,.018)
    ball(eye,ink,pupil,.002,.058,.04,.055,.012)
    ball(eye,lit(0xffffff),pupil-.015,.031,.069,.015)
    const lift=s===1?.018:0
    curve(head,coffee,[face(s*.076,.131+lift,.008),face(s*.169,.169+lift,.012),
      face(s*.249,.165+lift,.012),face(s*.307,.127+lift,.003)],.025)
    ball(head,coffee,...face(s*.139,.151+lift,.004),.083,.032,.024).rotation.set(0,s*.345,s*.34)
  }
  ball(head,skin,0,-.064,.447,.058,.116,.063)
  ball(head,skin,0,-.103,.47,.074,.061,.086)
  const grin=group(head)
  function smile(col,w,top,bottom,depth){
    surface(grin,col,28,5,(u,v)=>{
      const x=2*u-1
      return face(w*x,T.MathUtils.lerp(bottom(x),top(x),v)+.013*x,depth)
    })
  }
  smile(0x9d4246,.207,x=>-.196+.024*x*x,x=>-.309+.137*x*x,.009)
  smile(0x531e2b,.2,x=>-.212+.038*x*x,x=>-.293+.119*x*x,.015)
  smile(0xfffaf1,.171,x=>-.21+.024*x*x,x=>-.267+.081*x*x,.021)
  ball(head,0x713b33,...face(.08,-.403,.002),.018,.018,.012)
  // Короткий ёжик с приподнятыми висками и короткими боками.
  const cropped=paint(0x543b31,.88,.015)
  const cut=(u,v)=>{
    const a=(u-.5)*2*pi,c=Math.cos(a),end=1.64-.7*c+.054*Math.cos(a*4)*Math.max(0,c)**4
    const t=(1-v)*end,r=Math.sin(t)**.76
    return [.472*r*Math.sin(a),.054+.56*Math.cos(t),-.006+.501*r*c]
  }
  const hair=surface(head,cropped,64,23,cut)
  pile(hair,3400,.026,[0x34241e,0x452922,0x785442,0x56372c])
  return grin
}

// Рисунок логотипа и маленький крокодил из ниток на левой штанине.
const badges={}
function patch(id,draw){
  return badges[id]??=new T.MeshBasicMaterial({map:texture(draw,384,224),transparent:true,depthWrite:false,side:T.DoubleSide})
}
function armour(c){
  c.fillStyle='#111220'
  for(let i=0;i<2;i++){
    c.save()
    if(i){c.translate(384,166);c.rotate(pi)}
    c.fill(new Path2D('M50 24 Q80 6 115 5 C105 60 136 91 192 91 C248 91 279 60 269 5 Q304 6 334 24 C314 75 250 100 192 100 C134 100 70 75 50 24Z'))
    c.restore()
  }
  c.textAlign='center';c.font='900 33px Arial';c.fillText('UNDER ARMOUR',192,210,364)
}
function lacoste(c){
  c.fillStyle='#007346'
  c.fill(new Path2D('M10 44 Q44 101 108 88 L127 75 L139 79 L156 64 L167 71 L184 59 L198 68 L218 57 L234 69 L254 65 L272 83 L285 80 L295 65 L310 75 L358 68 L373 81 L349 101 L296 101 L350 120 Q322 144 274 132 L247 157 L263 172 L212 173 L211 144 L149 142 L122 164 L139 178 L89 178 L95 140 Q29 135 10 44Z'))
  c.fillStyle='#df2539';c.fill(new Path2D('M289 101 L363 92 L348 115Z'))
  c.fillStyle='#fff'
  for(let j=0;j<6;j++)c.fillRect(135+20*j,95-(j%2)*9,6,6)
  c.beginPath();c.arc(296,80,4,0,2*pi);c.fill()
}
function headphones(waist,color){
  curve(waist,rubber,[[-.229,.897,.289],[-.341,.933,.06],[-.29,.95,-.2],[0,.957,-.29],[.29,.95,-.2],[.341,.933,.06],[.229,.897,.289]],.048)
  for(const s of [-1,1]){
    const cup=group(waist,s*.187,.856,.333)
    cup.rotation.set(-.3,s*.43,s*-.17)
    ball(cup,rubber,0,0,-.031,.163,.161,.084)
    tube(cup,0x2a2a3c,0,0,.03,.151,.078,.147,36).rotation.x=pi/2
    hoop(cup,0x5d5c6e,0,0,.071,.133,.012)
    tube(cup,ink,0,0,.076,.124,.024,.122,36).rotation.x=pi/2
    hoop(cup,lit(color),0,0,.09,.087,.007)
    for(let n=-2;n<=2;n++)box(cup,silver,n*.021,0,.093,.012,[.042,.078,.11,.056,.031][2+n],.006)
  }
  curve(waist,ink,[[-.144,.74,.385],[-.191,.57,.329],[-.148,.237,.301],[-.214,.062,.28],[-.296,.014,.254]],.009)
}
export function outfit(waist,head,side,color){
  const smile=portrait(head)
  const shirt=shape(waist,jersey,[
    [-.035,0,0],[0,.377,.285],[.19,.385,.294],[.34,.414,.307],[.55,.48,.342],
    [.706,.519,.344],[.79,.493,.33],[.862,.383,.286],[.925,.218,.204],[.93,0,0]
  ])
  tube(waist,skin,0,.978,0,.186,.238,.212)
  tube(waist,white,0,.921,0,.231,.052,.25).scale.z=.93
  for(const s of [-1,1]){
    curve(waist,0xd3d5e4,[shirt(.215*s,.885),shirt(.348*s,.78),shirt(.405*s,.663),shirt(.423*s,.57)],.008)
    curve(waist,white,[shirt(.215*s,.893),shirt(.361*s,.781),shirt(.418*s,.664),shirt(.434*s,.576)],.006)
  }
  surface(waist,patch('ua',armour),16,8,(u,v)=>shirt(.214+(side?.5-u:u-.5)*.274,.501+.16*v,.008))
  box(waist,white,0,-.105,0,.86,.31,.607,.123)
  for(let i=0;i<3;i++)tube(waist,i===1?white:0xe1e3ee,0,.071-i*.045,0,.42+i*.008,.049,.43+i*.008).scale.z=.748
  for(const s of [-1,1])curve(waist,white,[[0,.054,.327],[s*.036,.017,.359],[s*.046,-.131+s*.025,.351]],.012)
  headphones(waist,color)
  return {smile}
}

// Волокна растут по нормали сетки, по одному буферу на деталь. Свой генератор
// сохраняет узор на обеих сторонах и не меняет случайные события боя.
const fur=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
function pile(obj,count,length,swatches){
  let seed=127
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  const {position,normal}=obj.geometry.attributes,index=obj.geometry.index
  const a=new T.Vector3(),n=new T.Vector3(),p=new T.Vector3()
  const shades=swatches.map(s=>new T.Color(s)),vertices=[],colors=[]
  for(let j=0;j<count;j++){
    const k=3*Math.floor(rand()*index.count/3),u=Math.sqrt(rand()),v=rand()
    a.set(0,0,0);n.set(0,0,0)
    for(let i=0;i<3;i++){
      const id=index.getX(k+i),w=i===0?1-u:i===1?u*(1-v):u*v
      a.addScaledVector(p.fromBufferAttribute(position,id),w)
      n.addScaledVector(p.fromBufferAttribute(normal,id),w)
    }
    const w=length*(.065+.08*rand()),l=length*(.31+.69*rand())
    n.normalize()
    p.set(rand()-.5,rand()-.5,rand()-.5).cross(n).normalize().multiplyScalar(w)
    vertices.push(a.x-p.x,a.y-p.y,a.z-p.z,a.x+p.x,a.y+p.y,a.z+p.z,
      a.x+(n.x+.49*rand()-.26)*l,a.y+(n.y+.34*rand()-.35)*l,a.z+(n.z+.5*rand()-.24)*l)
    const col=shades[j%shades.length]
    for(const light of [.72,.72,1.14])colors.push(light*col.r,light*col.g,light*col.b)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  mesh(obj,geo,fur,0,0,0)
}

export function sleeve(body,s,color){
  const upper=tube(body,jersey,0,0,0,.137,1,.17)
  const lower=tube(body,jersey,0,0,0,.105,1,.14)
  const shoulder=ball(body,jersey,0,0,0,.17),elbow=ball(body,jersey,0,0,0,.14)
  const wrist=group(body)
  tube(wrist,white,0,0,0,.125,.11,.134)
  if(s<0){
    tube(wrist,rubber,0,0,0,.143,.098)
    box(wrist,ink,0,0,.126,.176,.154,.052,.025)
    box(wrist,0x44455c,0,0,.153,.143,.125,.012,.006)
  }else{
    tube(wrist,0x2545b2,0,-.04,0,.14,.059)
    tube(wrist,lit(color),0,.017,0,.138,.027)
  }
  return (a,b,d)=>{
    align(upper,a,b);align(lower,b,d)
    shoulder.position.copy(a);elbow.position.copy(b)
    wrist.position.lerpVectors(b,d,.665);wrist.quaternion.copy(lower.quaternion)
  }
}

export function leg(body,s,side){
  const thigh=group(body),calf=tube(body,skin,0,0,0,.102,1,.147)
  const knee=ball(body,skin,0,0,0,.158),hip=ball(body,white,0,0,0,.22)
  tube(thigh,skin,0,.5,0,.168,1,.154)
  tube(thigh,white,0,.603,0,.239,.888,.217)
  tube(thigh,0xe3e5ee,0,.17,0,.22,.059,.223)
  tube(thigh,white,0,.14,0,.225,.025,.225)
  // Наружная строчка и эмблема на левой ноге.
  curve(thigh,0xd7d9e8,[[-s*.196,.16,.098],[-s*.206,.57,.098],[-s*.218,.986,.091]],.007)
  if(s<0)surface(thigh,patch('croc',lacoste),18,2,(u,v)=>{
    const a=(side?.5-u:u-.5)*1.21+.32,y=.242+.246*v
    return [(.221+.026*y)*Math.sin(a),y,(.221+.026*y)*Math.cos(a)]
  })
  const sock=group(body)
  tube(sock,white,0,.218,0,.147,.611,.135)
  tube(sock,0xf1f1fc,0,.498,0,.152,.094)
  for(const z of [-1,1]){
    const swoosh=group(sock,0,.309,.144*z)
    swoosh.rotation.y=z===1?0:pi
    surface(swoosh,patch('sock',c=>{
      c.fillStyle='#141422'
      c.fill(new Path2D('M72 48 C49 142 122 140 161 129 L364 71 L127 177 C37 215 5 125 72 48Z'))
    }),14,2,(u,v)=>[.16*(u-.5),.18*(v-.5),.005-.021*(2*u-1)**2])
  }
  const y=new T.Vector3(),x=new T.Vector3(),z=new T.Vector3(),axes=new T.Matrix4()
  return (a,b,d)=>{
    hip.position.copy(a);knee.position.copy(b)
    thigh.position.copy(b);y.subVectors(a,b)
    thigh.scale.y=y.length();y.normalize()
    z.set(.26,0,1)
    x.crossVectors(y,z).normalize();z.crossVectors(x,y)
    thigh.quaternion.setFromRotationMatrix(axes.makeBasis(x,y,z))
    align(calf,b,d);align(sock,d,b);sock.position.copy(d)
  }
}

// Тапочки с открытым носком. Общая сетка для обеих ног и второго игрока.
let slide
export function slipper(shoe){
  if(slide){shoe.add(slide.clone());return}
  slide=group(shoe)
  const plush=paint(pink,.99,0),fibers=[0xff99bd,0xff78a4,0xffc7d7,0xf4789c,0xffabc3]
  const round=x=>Math.sign(x)*Math.abs(x)**.726
  const sole=surface(slide,plush,48,15,(u,v)=>{
    const a=2*pi*u,b=(v-.5)*pi,t=round(Math.cos(b))
    return [.049+.46*t*round(Math.sin(a)),.079+.065*round(Math.sin(b)),.26*t*round(Math.cos(a))]
  })
  pile(sole,5400,.036,fibers)
  // Пятка, стопа и белый носок выходят за обе стороны перемычки.
  ball(slide,white,-.102,.218,0,.203,.127,.167)
  ball(slide,white,-.085,.287,0,.145,.154,.14)
  ball(slide,white,.144,.211,0,.298,.099,.177)
  const bridge=surface(slide,plush,15,32,(u,v)=>{
    const a=(.5-v)*pi*1.04
    return [.155+.333*(u-.5)-.011*Math.cos(a),.106+(.24+.025*(1-u))*Math.cos(a),.222*Math.sin(a)]
  })
  // У дуги две мягкие кромки, которые видны и спереди, и в профиль.
  for(const s of [-1,1]){
    curve(slide,s===1?0xff98af:0xff9ebe,Array.from({length:15},(_,j)=>{
      const a=pi*(j/14-.5)
      return [.147+s*.136,.114+(.222-.011*s)*Math.cos(a),.198*Math.sin(a)]
    }),.034)
  }
  pile(bridge,4700,.048,fibers)
}

// Пластинка на экране выбора. Этикетка читается с обеих сторон.
export function record(body,side){
  const disc=group(body)
  tube(disc,paint(0x1b1826,.31,.52),0,0,0,.373,.027,.373,56).rotation.x=pi/2
  for(const r of [.198,.251,.277,.323,.351])hoop(disc,0x443c59,0,0,.014,r,.003)
  tube(disc,0xd73175,0,0,.018,.166,.012,.166,36).rotation.x=pi/2
  const label=patch('artist',c=>{
    c.fillStyle='#fff9ef';c.font='italic 900 106px Arial';c.textAlign='center'
    c.fillText('SoAmI',192,144)
  })
  mesh(disc,new T.PlaneGeometry(.31,.16),label,0,.044,.026).scale.x=side?-1:1
  ball(disc,ink,0,-.026,.028,.021)
  return disc
}

// Фронт звуковой волны идёт от рук к сопернику. Время берём из дорожки удара.
export function soundwave(base){
  const wave=group(base),levels=group(wave),rings=[]
  const colors=[0xff388e,0x8e66ff,0x4feaff]
  const bars=Array.from({length:17},(_,j)=>box(levels,lit(colors[j%3]),j*.078-.624,0,0,.047,1,.047))
  for(let n=0;n<3;n++){
    const ring=hoop(wave,lit(colors[n]),0,0,0,1,.026)
    ring.rotation.y=1.16
    rings.push(ring)
  }
  return (age,at,aim,calm)=>{
    const u=(age-at+.245)/.48
    wave.visible=u>0&&u<1
    if(!wave.visible)return
    const radius=Math.sin(pi*u)*(calm?.68:1)
    wave.position.set(1.39+smooth(u*1.95)*(aim.dist-1.72),2.06+smooth(u*1.95)*(aim.head-2.06),.4)
    for(let n=0;n<3;n++){
      rings[n].position.x=-n*.32
      rings[n].scale.setScalar(radius*(.96-.19*n))
    }
    levels.position.x=-.48
    bars.forEach((bar,j)=>{bar.scale.y=radius*(.12+Math.sin(pi*j/16)*(.41+.34*Math.cos(j*2.7+u*5)))})
  }
}
