// Лепка из мягких объёмов: шары и капсулы сливаются друг с другом без швов, как пластилин.
// parts — список [вид, ...]: ball(x,y,z,rx,ry,rz), limb(a,b,ra,rb). k — насколько мягко сливается, cut — вдавить, tilt — поворот вокруг z и x.
import {T,clamp} from './model.js'

export const ball=(x,y,z,rx,ry=rx,rz=rx,{k=.08,cut=false,tilt=0,pitch=0,turn=0}={})=>{
  const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,turn,tilt,'YXZ')).invert().elements,ax=1/rx,ay=1/ry,az=1/rz
  return {k,cut,box:Math.max(rx,ry,rz)+k,x,y,z,at(X,Y,Z){
    X-=x;Y-=y;Z-=z;const a=(m[0]*X+m[4]*Y+m[8]*Z)*ax,b=(m[1]*X+m[5]*Y+m[9]*Z)*ay,c=(m[2]*X+m[6]*Y+m[10]*Z)*az
    const far=Math.sqrt(a*a+b*b+c*c),grad=Math.sqrt(a*a*ax*ax+b*b*ay*ay+c*c*az*az)
    return grad<1e-6?-Math.min(rx,ry,rz):far*(far-1)/grad
  }}
}
export const limb=([x,y,z],[u,v,w],ra,rb=ra,{k=.08,cut=false}={})=>{
  const dx=u-x,dy=v-y,dz=w-z,long=dx*dx+dy*dy+dz*dz||1
  return {k,cut,at(X,Y,Z){
    X-=x;Y-=y;Z-=z;const h=clamp((X*dx+Y*dy+Z*dz)/long);return Math.hypot(X-dx*h,Y-dy*h,Z-dz*h)-ra-(rb-ra)*h
  }}
}
// Расстояние до слепленного тела: меньше нуля внутри.
export const field=parts=>(x,y,z)=>{
  let d=parts[0].at(x,y,z)
  for(let j=1;j<parts.length;j++){
    const {k,cut}=parts[j],e=cut?-parts[j].at(x,y,z):parts[j].at(x,y,z),h=Math.max(0,k-Math.abs(d-e))/k
    d=cut?Math.max(d,e)+h*h*k*.25:Math.min(d,e)-h*h*k*.25
  }
  return d
}
// Сетка по полю: одна точка на клетку, через которую проходит поверхность, потом точка ложится ровно на неё.
export function carve(f,[x0,y0,z0],[x1,y1,z1],step){
  const nx=Math.ceil((x1-x0)/step)+1,ny=Math.ceil((y1-y0)/step)+1,nz=Math.ceil((z1-z0)/step)+1,row=nx,slab=nx*ny
  const value=new Float32Array(slab*nz).fill(9),B=4
  // Сначала крупные кубики: где поверхности заведомо нет, мелкую сетку не считаем.
  for(let c=0;c<nz;c+=B)for(let b=0;b<ny;b+=B)for(let a=0;a<nx;a+=B){
    const mid=f(x0+(a+B/2)*step,y0+(b+B/2)*step,z0+(c+B/2)*step);if(Math.abs(mid)>step*B*1.35){if(mid<0)for(let k=c;k<Math.min(nz,c+B);k++)for(let j=b;j<Math.min(ny,b+B);j++)for(let i=a;i<Math.min(nx,a+B);i++)value[i+j*row+k*slab]=-9;continue}
    for(let k=c;k<Math.min(nz,c+B);k++)for(let j=b;j<Math.min(ny,b+B);j++)for(let i=a;i<Math.min(nx,a+B);i++)value[i+j*row+k*slab]=f(x0+i*step,y0+j*step,z0+k*step)
  }
  const id=new Int32Array(slab*nz).fill(-1),pos=[],nor=[],index=[],e=step*.35
  const slope=(x,y,z)=>{const a=f(x+e,y,z)-f(x-e,y,z),b=f(x,y+e,z)-f(x,y-e,z),c=f(x,y,z+e)-f(x,y,z-e),l=Math.hypot(a,b,c)||1;return [a/l,b/l,c/l]}
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
    const at=i+j*row+k*slab;let inside=0
    for(let n=0;n<8;n++)if(value[at+(n&1)+(n>>1&1)*row+(n>>2)*slab]<0)inside++
    if(!inside||inside===8)continue
    let sx=0,sy=0,sz=0,count=0
    for(let n=0;n<8;n++)for(const bit of [1,2,4]){
      if(n&bit)continue;const m=n|bit,p=value[at+(n&1)+(n>>1&1)*row+(n>>2)*slab],q=value[at+(m&1)+(m>>1&1)*row+(m>>2)*slab]
      if(p<0===q<0)continue;const u=p/(p-q);sx+=(n&1)+(bit===1?u:0);sy+=(n>>1&1)+(bit===2?u:0);sz+=(n>>2)+(bit===4?u:0);count++
    }
    let x=x0+(i+sx/count)*step,y=y0+(j+sy/count)*step,z=z0+(k+sz/count)*step
    for(let n=0;n<2;n++){const d=Math.max(-step,Math.min(step,f(x,y,z))),g=slope(x,y,z);x-=g[0]*d;y-=g[1]*d;z-=g[2]*d}
    id[at]=pos.length/3;pos.push(x,y,z);nor.push(...slope(x,y,z))
  }
  for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){
    const at=i+j*row+k*slab,s=value[at]<0
    for(const [n,p,q] of [[1,row,slab],[row,slab,1],[slab,1,row]]){
      if(value[at+n]<0===s)continue
      const a=id[at],b=id[at-p],c=id[at-p-q],d=id[at-q];if(a<0||b<0||c<0||d<0)continue
      s?index.push(a,b,c,a,c,d):index.push(a,c,b,a,d,c)
    }
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('normal',new T.Float32BufferAttribute(nor,3));geo.setIndex(index)
  return geo
}
// Поверхность спереди: z самой ближней к зрителю точки над (x, y). Нужна глазам, бровям и рту.
export const front=(f,from=.8)=>(x,y,offset=0)=>{
  let z=from
  for(let n=0;n<60;n++){const d=f(x,y,z);if(d<.0005)break;z-=Math.max(.0006,d*.8);if(z<-.2){z=-.2;break}}
  return [x,y,z+offset]
}
// Краска по точкам: tint(x,y,z,цвет) меняет цвет точки.
export function dye(geo,color,tint){
  const {position}=geo.attributes,col=new Float32Array(position.count*3),c=new T.Color()
  for(let j=0;j<position.count;j++){c.set(color);tint(position.getX(j),position.getY(j),position.getZ(j),c);c.toArray(col,j*3)}
  geo.setAttribute('color',new T.BufferAttribute(col,3));return geo
}
