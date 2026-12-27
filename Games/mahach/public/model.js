// Общие геометрии, материалы и световые ореолы для игрушечного мира.
import * as T from './lib/three.js'
import {RoundedBoxGeometry} from './lib/RoundedBoxGeometry.js'
export {T}
export const pi=Math.PI, clamp=x=>Math.max(0,Math.min(1,x)), smooth=x=>clamp(x)**2*(3-2*clamp(x))
const shapes=new Map(),paints=new Map()
function cached(cache,key,make){
  if(!cache.has(key))cache.set(key,make())
  return cache.get(key)
}
export function paint(color,shine=.43,metal=.08){
  if(typeof color==='object')return color
  return cached(paints,[color,shine,metal].join(),()=>new T.MeshStandardMaterial({color,roughness:shine,metalness:metal}))
}
export function lit(color){
  return cached(paints,'lit'+color,()=>new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(1.5)}))
}
export function add(root,item,x=0,y=0,z=0){
  item.position.set(x,y,z);root.add(item);return item
}
export const group=(root,...p)=>add(root,new T.Group(),...p)
export function mesh(root,geo,col,x,y,z){
  return add(root,new T.Mesh(geo,paint(col)),x,y,z)
}
export function box(g,col,x,y,z,w,h,d,r=0){
  if(r){
    const geom=cached(shapes,[w,h,d,r].join(),()=>new RoundedBoxGeometry(w,h,d,2,r))
    return mesh(g,geom,col,x,y,z)
  }
  const m=mesh(g,cached(shapes,'box',()=>new T.BoxGeometry()),col,x,y,z)
  m.scale.set(w,h,d);return m
}
export function ball(g,col,x,y,z,w,h=w,d=w){
  const m=mesh(g,cached(shapes,'sphere',()=>new T.SphereGeometry(1,24,16)),col,x,y,z)
  m.scale.set(w,h,d);return m
}
export function tube(g,col,x,y,z,r,h,base=r,n=24){
  const geo=cached(shapes,'c'+[r,h,base,n].join(),()=>new T.CylinderGeometry(r,base,h,n))
  return mesh(g,geo,col,x,y,z)
}
export function hoop(g,col,x,y,z,r,thick){
  return mesh(g,cached(shapes,'o'+[r,thick].join(),()=>new T.TorusGeometry(r,thick,8,40)),col,x,y,z)
}
export function link(g,col,a,b,r){
  const [x,y,z]=a,[u,v,w]=b
  const obj=tube(g,col,(x+u)/2,(y+v)/2,(z+w)/2,r,Math.hypot(u-x,v-y,w-z),r,10)
  obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(u-x,v-y,w-z).normalize())
  return obj
}
export function texture(draw,w=512,h=256){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
  draw(canvas.getContext('2d'),w,h)
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map
}
const halos={}
function radial(soft){
  return halos[soft]??=texture((c,w,h)=>{
    const g=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2)
    g.addColorStop(0,'white');g.addColorStop(.33,soft?'#ffffff32':'#ffffffaa');g.addColorStop(1,'#ffffff00')
    c.fillStyle=g;c.fillRect(0,0,w,h)
  },128,128)
}
export function glow(g,color,x,y,z,size,opacity=.55){
  const m=cached(paints,'halo'+color+opacity,()=>new T.SpriteMaterial({map:radial(true),color,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending}))
  const s=add(g,new T.Sprite(m),x,y,z);s.scale.setScalar(size);return s
}
export function shadow(g,x,y,z,w,d,opacity=.65){
  const m=cached(paints,'shade'+opacity,()=>new T.MeshBasicMaterial({map:radial(false),color:0x100b1f,transparent:true,opacity,depthWrite:false}))
  const o=mesh(g,cached(shapes,'plane',()=>new T.PlaneGeometry()),m,x,y,z)
  o.name='тень';o.rotation.x=-pi/2;o.scale.set(w,d,1);return o
}
// Мягкие пятна света на стенах и полу без дополнительных источников для каждого диода.
let spot
const lightMap=()=>spot??=texture((c,w,h)=>{
  const grad=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2)
  for(const [t,col] of [[0,'#fff'],[.31,'#ffffffaa'],[.73,'#ffffff23'],[1,'#ffffff00']])grad.addColorStop(t,col)
  c.fillStyle=grad;c.fillRect(0,0,w,h)
},128,128)
const plane=new T.PlaneGeometry()
export function light(g,col,x,y,z,w,h,power,floor=false){
  const m=new T.MeshBasicMaterial({map:lightMap(),color:col,opacity:power,blending:T.AdditiveBlending,transparent:true,depthWrite:false})
  const p=mesh(g,plane,m,x,y,z);p.scale.set(w,h,1)
  if(floor)p.rotation.x=-pi/2
  return p
}
export function shade(g,x,y,z,w,h,k){
  const m=new T.MeshBasicMaterial({map:lightMap(),color:0x161429,opacity:k,transparent:true,depthWrite:false})
  const p=mesh(g,plane,m,x,y,z);p.scale.set(w,h,1)
  p.renderOrder=-1
}
export function sign(g,str,x,y,z,w,h,color,bg,font='900',italic=false){
  const map=texture((c,W,H)=>{
    if(bg){c.fillStyle=bg;c.fillRect(0,0,W,H)}
    c.font=(italic?'italic ':'')+font+' '+Math.round(H*.76)+'px Arial, sans-serif'
    c.fillStyle=color;c.textAlign='center';c.textBaseline='middle'
    c.fillText(str,W/2,H*.54,W*.93)
  },1024,Math.min(512,Math.round(1024*h/w)))
  return mesh(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:!bg}),x,y,z)
}
// Наклейка на бутылке: плоскую вывеску гнём по стеклу радиуса r. Ставить её надо на это же расстояние от оси.
export function roll(plate,r){
  const {width,height}=plate.geometry.parameters,geo=new T.PlaneGeometry(width,height,14,1),p=geo.attributes.position
  for(let j=0;j<p.count;j++){const a=p.getX(j)/r;p.setXYZ(j,r*Math.sin(a),p.getY(j),r*(Math.cos(a)-1))}
  geo.computeVertexNormals();plate.geometry=geo;return plate
}
// Неподвижные детали с общей геометрией рисуются одним вызовом.
export function batch(root){
  root.updateWorldMatrix(true,true)
  const inv=root.matrixWorld.clone().invert(),sets=new Map()
  root.traverseVisible(m=>{
    if(!m.isMesh||m.material.transparent)return
    const key=m.geometry.uuid+m.material.uuid
    if(!sets.has(key))sets.set(key,[])
    sets.get(key).push(m)
  })
  for(const list of sets.values()){
    if(list.length<3)continue
    const {geometry,material}=list[0],items=new T.InstancedMesh(geometry,material,list.length)
    list.forEach((m,i)=>{items.setMatrixAt(i,new T.Matrix4().multiplyMatrices(inv,m.matrixWorld));m.removeFromParent()})
    root.add(items)
  }
}
