// Общее для арен: случайность с зерном, светящиеся краски, картинки вдали и склейка неподвижного.
import {T,add,mesh,texture} from './model.js'

export function seed(n){return ()=>(n=n*16807%2147483647)/2147483647}
// Краска, которой не нужен свет. k больше единицы попадает в свечение.
export const tone=(color,k=1)=>new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(k)})
export const printed=(map,k=1,extra)=>new T.MeshBasicMaterial({map,color:new T.Color(k,k,k),...extra})
// Картинка вдали: туман до неё не достаёт.
export const far=(map,extra)=>new T.MeshBasicMaterial({map,fog:false,transparent:true,depthWrite:false,...extra})
export const path=points=>new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),false,'centripetal')
const halo=texture((c,w)=>{const g=c.createRadialGradient(w/2,w/2,0,w/2,w/2,w/2);for(const [k,v] of [[0,'#ffffff'],[.2,'#ffffff70'],[.5,'#ffffff1c'],[1,'#ffffff00']])g.addColorStop(k,v);c.fillStyle=g;c.fillRect(0,0,w,w)},256,256)
export function shine(g,color,x,y,z,size,power){
  const s=add(g,new T.Sprite(new T.SpriteMaterial({map:halo,color,opacity:power,transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending})),x,y,z);s.scale.setScalar(size);return s
}
export function poster(g,draw,x,y,z,w,h,{px=256,k=1,...extra}={}){
  return mesh(g,new T.PlaneGeometry(w,h),printed(texture(draw,px,Math.round(px*h/w)),k,extra),x,y,z)
}
// Надпись широкими буквами: их растягиваем, потому что такого шрифта на телевизоре может не быть.
export function lettering(c,str,x,y,size,wide,color,font='900'){
  c.save();c.translate(x,y);c.scale(wide,1);c.font=font+' '+size+'px Arial, sans-serif';c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';c.fillText(str,0,0);c.restore()
}
// Повторяющийся рисунок: size — сколько единиц сцены занимает одна плитка.
export function tiled(draw,px,w,h,size,py=px){
  const map=texture(draw,px,py);map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=8;map.repeat.set(w/size,h/size*px/py);return map
}
// Склеивает неподвижные детали одного материала в одну сетку: видеокарте не нужно рисовать каждую отдельно.
export function fuse(root){
  root.updateWorldMatrix(true,true)
  const inv=root.matrixWorld.clone().invert(),sets=new Map(),M=new T.Matrix4(),N=new T.Matrix3(),v=new T.Vector3()
  root.traverseVisible(m=>{
    if(!m.isMesh||m.isInstancedMesh||m.material.transparent||m.renderOrder||!m.geometry.attributes.uv)return
    const key=m.material.uuid+m.receiveShadow+m.castShadow+Boolean(m.geometry.attributes.color)
    if(!sets.has(key))sets.set(key,[]);sets.get(key).push(m)
  })
  for(const list of sets.values()){
    if(list.length<2)continue
    const colored=Boolean(list[0].geometry.attributes.color)
    let count=0,total=0;for(const {geometry:q} of list){count+=q.attributes.position.count;total+=q.index?q.index.count:q.attributes.position.count}
    const pos=new Float32Array(count*3),nor=new Float32Array(count*3),uv=new Float32Array(count*2),col=colored?new Float32Array(count*3):null,index=new Uint32Array(total)
    let at=0,to=0
    for(const m of list){
      const {position:p,normal:n,uv:u,color:c}=m.geometry.attributes,own=m.geometry.index;M.multiplyMatrices(inv,m.matrixWorld);N.getNormalMatrix(M)
      for(let i=0;i<p.count;i++){
        v.fromBufferAttribute(p,i).applyMatrix4(M).toArray(pos,(at+i)*3);v.fromBufferAttribute(n,i).applyMatrix3(N).normalize().toArray(nor,(at+i)*3)
        uv[(at+i)*2]=u.getX(i);uv[(at+i)*2+1]=u.getY(i);if(col)v.fromBufferAttribute(c,i).toArray(col,(at+i)*3)
      }
      const size=own?own.count:p.count,flip=M.determinant()<0
      for(let i=0;i<size;i++){const k=flip?i-i%3+2-i%3:i;index[to++]=at+(own?own.getX(k):k)}
      at+=p.count
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('normal',new T.BufferAttribute(nor,3));geo.setAttribute('uv',new T.BufferAttribute(uv,2))
    if(col)geo.setAttribute('color',new T.BufferAttribute(col,3));geo.setIndex(new T.BufferAttribute(index,1))
    const one=add(root,new T.Mesh(geo,list[0].material));one.receiveShadow=list[0].receiveShadow;one.castShadow=list[0].castShadow
    for(const m of list)m.removeFromParent()
  }
}
// Собирает из простых тел одну форму: join([геометрия, x, y, z, поворот x, y, z], ...). Нужна толпе, где каждая часть рисуется одним вызовом.
export function join(...parts){
  const root=new T.Group(),mat=new T.MeshBasicMaterial();for(const [geo,x=0,y=0,z=0,a=0,b=0,c=0,sx=1,sy=sx,sz=sx] of parts){const m=add(root,new T.Mesh(geo,mat),x,y,z);m.rotation.set(a,b,c);m.scale.set(sx,sy,sz)}
  root.add(new T.Mesh(new T.PlaneGeometry(0,0),mat));fuse(root);return root.children[0].geometry
}
