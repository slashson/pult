// Чтобы мини и средний супер читались без слов: сияние за вещью, струя, шапка из пены, окурок на лбу, цветок на голове.
import {T,pi,clamp,smooth,group,box,ball,tube,mesh,texture,paint} from './model.js'
const {lerp}=T.MathUtils

// Лучи и ореол за вещью, которую герой показывает на крупном плане.
let rays
const burst=()=>rays??=texture((c,w)=>{
  c.translate(w/2,w/2)
  for(let k=0;k<14;k++){c.rotate(2*pi/14);const g=c.createLinearGradient(0,0,w/2,0);g.addColorStop(.1,'#ffffffb0');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.beginPath();c.moveTo(0,0);c.lineTo(w/2,-w*.05);c.lineTo(w/2,w*.05);c.fill()}
  const g=c.createRadialGradient(0,0,0,0,0,w*.34);g.addColorStop(0,'#ffffffd0');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(-w/2,-w/2,w,w)
},512,512)
export function shine(g){
  const m=mesh(g,new T.PlaneGeometry(),new T.MeshBasicMaterial({map:burst(),transparent:true,depthWrite:false,blending:T.AdditiveBlending}),0,0,0)
  g.userData.shine=(color,power,turn)=>{m.material.color.set(color);m.material.opacity=power;m.rotation.z=turn}
}

// Струя: сплошная труба вдоль дуги. Толщина и видимый отрезок меняются каждый кадр, цвет переходит от начала к концу.
export function hose(g,[near,far],seg=22,sides=10){
  const n=(seg+1)*(sides+1),pos=new Float32Array(n*3),norm=new Float32Array(n*3),tone=new Float32Array(n*3),idx=[],a=new T.Color(near),b=new T.Color(far),c=new T.Color()
  for(let i=0;i<=seg;i++)for(let j=0;j<=sides;j++){
    const k=i*(sides+1)+j;c.copy(a).lerp(b,smooth(i/seg*1.3)).toArray(tone,k*3)
    if(i<seg&&j<sides)idx.push(k,k+sides+1,k+1,k+1,k+sides+1,k+sides+2)
  }
  const geo=new T.BufferGeometry();geo.setIndex(idx)
  for(const [name,list] of [['position',pos],['normal',norm],['color',tone]])geo.setAttribute(name,new T.BufferAttribute(list,3))
  const m=mesh(g,geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.22,emissive:0xffffff,emissiveIntensity:.06,side:T.DoubleSide}),0,0,0);m.frustumCulled=false
  // Точка дуги: arc — насколько она выгнута вверх. Сечение лежит поперёк струи.
  g.userData.pour=(from,to,arc,start,end,thick,t)=>{
    for(let i=0;i<=seg;i++){
      const u=lerp(start,end,i/seg),x=lerp(from.x,to.x,u),y=lerp(from.y,to.y,u)+4*arc*u*(1-u),z=lerp(from.z,to.z,u)
      const dx=to.x-from.x,dy=to.y-from.y+4*arc*(1-2*u),long=Math.hypot(dx,dy)||1,nx=-dy/long,ny=dx/long
      for(let j=0;j<=sides;j++){
        const w=j/sides*2*pi,r=thick(u)*(i===seg?.3:i===seg-1?.8:1)*(1+.09*Math.sin(u*21-t*46+j*2.1)),k=(i*(sides+1)+j)*3,p=Math.cos(w),q=Math.sin(w)
        pos[k]=x+nx*p*r;pos[k+1]=y+ny*p*r;pos[k+2]=z+q*r;norm[k]=nx*p;norm[k+1]=ny*p;norm[k+2]=q
      }
    }
    geo.attributes.position.needsUpdate=geo.attributes.normal.needsUpdate=true
  }
}

const M=new T.Matrix4(),Q=new T.Quaternion(),P=new T.Vector3(),S=new T.Vector3()
function balls(g,list,color,glow=.12){
  const items=new T.InstancedMesh(new T.SphereGeometry(1,12,9),new T.MeshStandardMaterial({color,roughness:.5,emissive:color,emissiveIntensity:glow}),list.length)
  list.forEach(([x,y,z,r],j)=>items.setMatrixAt(j,M.compose(P.set(x,y,z),Q,S.setScalar(r))));items.frustumCulled=false;g.add(items);return items
}
// Пена на голове: шапка, борода и подтёки. Глаза остаются открыты.
export function suds(root){
  const g=group(root),list=[];g.visible=false
  for(let j=0;j<30;j++){const k=j/30,a=j*2.4,r=.62*Math.sqrt(k)+.06;list.push([Math.cos(a)*r,.86-.42*k*k+.05*Math.sin(j*5),Math.sin(a)*r,.2-.05*k])}
  for(let j=0;j<11;j++){const a=.2+j/10*(pi-.4);list.push([Math.cos(a)*.5,-.42-.1*Math.sin(a),.2+.42*Math.sin(a),.13+.03*(j%2)])}
  for(let j=0;j<8;j++){const s=j%2?1:-1;list.push([s*(.6-.02*j),.3-.14*(j>>1),.3-.12*(j>>1),.12-.012*j])}
  balls(g,list,0xfff8e6,.25);return g
}
// Цветок из разбитого горшка так и торчит на голове, вокруг земля.
export function planted(root){
  const g=group(root),dirt=[];g.visible=false
  for(let j=0;j<24;j++){const k=j/24,a=j*2.4,r=.56*Math.sqrt(k);dirt.push([Math.cos(a)*r,.8-.2*k,Math.sin(a)*r,.15-.04*k])}
  balls(g,dirt,0x4a3122,0)
  const stem=group(g,0,.72,.1);stem.rotation.z=.42 // клонится набок, чтобы цветок не ушёл под шкалы
  tube(stem,0x3f8b46,0,.2,0,.035,.4);for(const s of [-1,1])ball(stem,0x4d9f4f,s*.18,.2,0,.19,.055,.1).rotation.z=s*.5
  for(let j=0;j<8;j++){const a=j*pi/4;ball(stem,0xff7fae,Math.cos(a)*.21,.54+Math.sin(a)*.21,.03,.125,.125,.07)}ball(stem,0xffc22e,0,.54,.08,.125,.125,.08)
  return g
}
// Окурок прилип ко лбу и дымит.
export function stub(root){
  const g=group(root);g.visible=false
  const s=group(g);s.rotation.set(pi/2-.7,0,-.5);tube(s,0xf6f1e6,0,.17,0,.075,.4);tube(s,0xe2a44e,0,-.02,0,.078,.12);tube(s,0x3a2a20,0,.38,0,.07,.05)
  for(const x of [-.05,.06])box(g,paint(0xffffff,.9),x,.0,0,.02,.02,.02);return g
}
