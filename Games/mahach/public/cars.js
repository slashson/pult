// Машины на парковке. Кузов вырезан по профилю сбоку, нос смотрит в −X. К крыше и к бамперам он сужается.
import {T,pi,smooth,group,box,ball,tube,paint,sign,shadow,glow,light,mesh} from './model.js'

// Контур со скруглёнными углами. Третье число точки: свой радиус.
function outline(points,r){
  const s=new T.Shape(),n=points.length
  points.forEach((p,i)=>{
    const near=([x,y])=>{const d=Math.hypot(x-p[0],y-p[1]),u=Math.min(.5,(p[2]??r)/d);return [p[0]+(x-p[0])*u,p[1]+(y-p[1])*u]}
    const a=near(points[(i+n-1)%n]),b=near(points[(i+1)%n])
    i?s.lineTo(...a):s.moveTo(...a);s.quadraticCurveTo(p[0],p[1],...b)
  })
  s.closePath();return s
}
// Почти ровные стыки граней сглаживаем, острые рёбра остаются острыми.
function soften(geo){
  const p=geo.attributes.position,n=geo.attributes.normal,at=new Map(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),flat=[]
  const key=i=>[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*500)).join()
  for(let i=0;i<p.count;i+=3){
    a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1).sub(a);c.fromBufferAttribute(p,i+2).sub(a)
    const face=b.clone().cross(c)
    for(let k=0;k<3;k++){flat.push(face);const id=key(i+k);at.has(id)?at.get(id).push(face):at.set(id,[face])}
  }
  for(let i=0;i<p.count;i++){
    const own=flat[i];a.set(0,0,0)
    for(const f of at.get(key(i)))if(f.dot(own)>.72*f.length()*own.length())a.add(f)
    a.normalize();n.setXYZ(i,a.x,a.y,a.z)
  }
  return geo
}
const kinds={
  // Городской малыш, универсал и внедорожник. belt — где кончается дверь и начинается стекло.
  mini:{wide:1.6,long:3.6,belt:.94,tall:1.5,wheel:[-1.17,1.2,.3],hull:[[-1.76,.24,.08],[-1.85,.5],[-1.8,.74],[-1.5,.9,.3],[-.98,.99,.2],[1.62,1.02],[1.79,.92],[1.84,.55],[1.76,.24,.08]],
    cabin:[[-1.1,.92,.05],[-.44,1.42,.24],[.2,1.5,.3],[1.16,1.47,.2],[1.56,1.3],[1.74,.92,.05]],rear:[[1.02,.95,.05],[1.1,1.4,.12],[1.55,1.27],[1.72,.95,.05]],post:[[.14,.95],[.16,1.46],[.28,1.46],[.27,.95]],lamp:.76,tail:.95},
  estate:{wide:1.82,long:4.6,belt:.9,tall:1.42,wheel:[-1.42,1.36,.33],hull:[[-2.2,.24,.08],[-2.31,.48],[-2.24,.7],[-1.7,.85,.3],[-.98,.93,.2],[2.12,.97],[2.27,.86],[2.31,.5],[2.22,.24,.08]],
    cabin:[[-1.12,.88,.05],[-.32,1.33,.3],[.4,1.42,.3],[1.36,1.38,.2],[1.96,1.14],[2.12,.88,.05]],rear:[[1.44,.92,.05],[1.42,1.34,.12],[1.95,1.12],[2.1,.92,.05]],post:[[.32,.92],[.3,1.4],[.42,1.4],[.44,.92]],lamp:.68,tail:.84},
  suv:{wide:1.92,long:4.64,belt:1.08,tall:1.66,wheel:[-1.44,1.43,.39],hull:[[-2.2,.3,.08],[-2.32,.6],[-2.27,.9],[-1.9,1.04,.3],[-1.04,1.11,.2],[2.08,1.15],[2.27,1],[2.33,.62],[2.24,.3,.08]],
    cabin:[[-1.18,1.06,.05],[-.38,1.57,.28],[.3,1.66,.3],[1.52,1.6,.2],[2,1.36],[2.16,1.06,.05]],rear:[[1.5,1.1,.05],[1.46,1.52,.12],[1.98,1.33],[2.14,1.1,.05]],post:[[.34,1.1],[.3,1.62],[.42,1.62],[.46,1.1]],lamp:.86,tail:1.0}
}
const rubber=paint(0x0d0e12,.8,0),hole=paint(0x050609,.9,0),glassy=paint(0x0b1018,.08,.5),chrome=paint(0xb9c1cc,.22,.85),trim=paint(0x15171c,.55,.1)
const tone=(color,k)=>new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(k)})
const red=tone(0xff1a12,2.6),amber=tone(0xff9a1a,4),pale=paint(0xc9d6e4,.12,.5)
// Возвращает группу и alarm(k): мигалки сигнализации, k от 0 до 1.
export function car(g,kind,color,plate,{x,z,turn=0}){
  const {wide,long,belt,tall,wheel:[front,back,r],hull,cabin,rear,post,lamp,tail}=kinds[kind],all=group(g,x,0,z);all.rotation.y=turn
  const body=paint(color,.2,.42),half=wide/2
  const narrow=(px,py)=>(1-.24*smooth((py-belt)/(tall-belt)))*(1-.15*smooth((Math.abs(px)/(long/2)-(px>0?.8:.76))/.22))
  const carve=(points,width,bevel,mat,round=.09)=>{
    const geo=new T.ExtrudeGeometry(outline(points,round),{depth:width-bevel*2,bevelThickness:bevel,bevelSize:bevel*.7,bevelOffset:-bevel*.7,bevelSegments:3,curveSegments:5}),p=geo.attributes.position
    for(let i=0;i<p.count;i++)p.setZ(i,(p.getZ(i)-width/2+bevel)*narrow(p.getX(i),p.getY(i)))
    return mesh(all,soften(geo),mat,0,0,0)
  }
  carve(hull,wide,.13,body);carve(cabin,wide-.06,.05,glassy)
  // Крыша тонкой скорлупой поверх стекла, стойки чуть шире стекла только с боков.
  const top=cabin.slice(1,5);carve([...top.map(([a,b])=>[a,b+.035,.12]),...top.map(([a,b])=>[a+(a<0?.1:-.06),b-.055,.1]).reverse()],wide-.1,.05,body)
  for(const points of [rear,post])for(const s of [-1,1]){
    const geo=new T.ExtrudeGeometry(outline(points,.04),{depth:.05,bevelEnabled:false,curveSegments:3}),p=geo.attributes.position
    for(let i=0;i<p.count;i++)p.setZ(i,(s*(half-.05)+p.getZ(i)-.025)*narrow(p.getX(i),p.getY(i)))
    geo.computeVertexNormals();mesh(all,geo,points===rear?body:trim,0,0,0)
  }
  for(const s of [-1,1]){
    for(const wx of [front,back]){
      const arch=tube(all,hole,wx,r+.03,s*(half-.09),r+.085,.2);arch.rotation.x=pi/2
      const tyre=tube(all,rubber,wx,r,s*(half-.07),r,.2);tyre.rotation.x=pi/2
      const rim=tube(all,chrome,wx,r,s*(half+.026),r*.66,.03);rim.rotation.x=pi/2
      const dish=tube(all,hole,wx,r,s*(half+.036),r*.58,.02);dish.rotation.x=pi/2
      for(let k=0;k<5;k++){const a=k*pi*.4;box(all,chrome,wx+Math.sin(a)*r*.31,r+Math.cos(a)*r*.31,s*(half+.047),r*.15,r*.6,.02).rotation.z=-a}
      ball(all,chrome,wx,r,s*(half+.05),r*.13,r*.13,.02)
    }
    box(all,trim,0,.29,s*(half-.05),long*.5,.09,.1)
    for(const hx of [-.42,.72])box(all,chrome,hx,belt-.1,s*(half-.004),.17,.026,.03,.01)
    const ear=group(all,cabin[0][0]+.34,belt+.07,s*(half+.05));ball(ear,body,0,0,0,.075,.075,.1);box(ear,trim,.05,0,0,.03,.1,.15)
    const lens=ball(all,pale,-long/2+.13,lamp,s*half*.64,.12,.085,.19);lens.rotation.y=s*.42
    const rearLamp=box(all,red,long/2-.09,tail,s*half*.7,.09,.13,.3,.03);rearLamp.rotation.y=-s*.3
  }
  box(all,trim,-long/2+.06,.44,0,.08,.2,wide*.62,.03);box(all,trim,long/2-.05,.36,0,.09,.17,wide*.68,.03)
  for(const s of [-1,1]){
    const px=s*(long/2-.005+.02*Number(s>0)),card=group(all,px,s>0?tail-.24:.5,0);card.rotation.y=s*pi/2
    box(card,0xe9ebee,0,0,0,.52,.12,.02,.008);box(card,0x1546b0,-.24,0,.003,.04,.12,.02);sign(card,plate,.02,0,.014,.45,.11,'#15161a',null,'bold')
  }
  shadow(all,0,.02,0,long*1.25,wide*1.6,.9)
  // Задние фонари светят на мокрый асфальт.
  for(const s of [-1,1])glow(all,0xff2418,long/2+.03,tail,s*half*.7,.8,.5)
  light(all,0xff2a18,long/2+.9,.03,0,2.6,2.2,.34,true)
  const blink=group(all);blink.visible=false
  for(const e of [-1,1])for(const s of [-1,1]){
    ball(blink,amber,e*(long/2-.12),e<0?lamp-.02:tail-.02,s*half*.9,.07,.06,.09);glow(blink,0xff8a1c,e*(long/2-.05),e<0?lamp:tail,s*half*.92,1.7,.85)
  }
  light(blink,0xff8a1c,0,.035,half+.7,long*1.3,2.4,.55,true)
  return {all,alarm:on=>{blink.visible=on}}
}
