// Выкройка Анастейши и Лизы: одежда, ботинки и головы из сечений, без труб, шариков и коробок. Руки и ноги гнёт body.js.
import {T,pi,mesh,clamp,smooth} from './model.js'

const lerp=T.MathUtils.lerp
// Плавная кривая через точки [t, a, b, …], t растёт. Без петель и выбросов: касательные ограничены.
export function through(rows){
  const n=rows.length,w=rows[0].length-1,slope=rows.map((_,k)=>Array.from({length:w},(_,j)=>{
    if(!k||k===n-1)return 0
    const l=(rows[k][j+1]-rows[k-1][j+1])/(rows[k][0]-rows[k-1][0]),r=(rows[k+1][j+1]-rows[k][j+1])/(rows[k+1][0]-rows[k][0])
    return l*r<=0?0:2*l*r/(l+r)
  }))
  for(const [k,o] of [[0,1],[n-1,n-2]])slope[k]=slope[k].map((_,j)=>1.5*(rows[o][j+1]-rows[k][j+1])/(rows[o][0]-rows[k][0])-.5*slope[o][j])
  return t=>{
    let k=0;while(k<n-2&&t>rows[k+1][0])k++
    const a=rows[k],b=rows[k+1],h=b[0]-a[0],u=clamp((t-a[0])/h),v=u*u*(3-2*u),d=u*(1-u)*(1-u)*h,e=u*u*(u-1)*h
    return slope[k].map((s,j)=>lerp(a[j+1],b[j+1],v)+s*d+slope[k+1][j]*e)
  }
}
const across=(root,material,n,m,point,closed)=>{
  const geo=new T.PlaneGeometry(1,1,n,m),{position,uv,normal}=geo.attributes
  for(let j=0;j<position.count;j++)position.setXYZ(j,...point(uv.getX(j),uv.getY(j)))
  geo.computeVertexNormals()
  if(closed)for(let j=0;j<=m;j++){ // шов по кругу не виден
    const a=j*(n+1),b=a+n,s=new T.Vector3().fromBufferAttribute(normal,a).add(new T.Vector3().fromBufferAttribute(normal,b)).normalize()
    normal.setXYZ(a,...s);normal.setXYZ(b,...s)
  }
  return mesh(root,geo,material,0,0,0)
}
// Тело из сечений [высота, полуширина, полуглубина, сдвиг вперёд]. fold(a,y) — складки, 1 без складок.
// Возвращает on(x,y,off): точка на передней стороне, off — насколько поднять над тканью. По ней крепятся карманы и молнии.
export function shell(root,material,rows,{n=52,m=26,fold=()=>1}={}){
  const at=through(rows),[low]=rows[0],[high]=rows.at(-1)
  const point=(a,y,off=0)=>{const [w,d,z=0]=at(y),k=fold(a,y);return [(w*k+off)*Math.sin(a),y,z+(d*k+off)*Math.cos(a)]}
  const cloth=across(root,material,n,m,(u,v)=>point(2*pi*u,lerp(low,high,v)),true)
  const on=(x,y,off=0)=>{const [w]=at(y);return point(Math.asin(Math.max(-1,Math.min(1,x/w))),y,off)}
  return {cloth,point,on,at}
}
// Подошва и ботинок: сечения [высота, центр, полудлина, полуширина]. Носок круглый и шире пятки.
export function last(root,material,rows,{n=40,m=18,round=1.25}={}){
  const at=through(rows),low=rows[0][0],high=rows.at(-1)[0]
  const point=(a,y,off=0)=>{
    const [c,l,w]=at(y),x=Math.cos(a),z=Math.sin(a),p=2/(2*round)
    return [c+(l+off)*Math.sign(x)*Math.abs(x)**p,y,(w+off)*Math.sign(z)*Math.abs(z)**p*(1+.13*x)]
  }
  across(root,material,n,m,(u,v)=>point(-2*pi*u,lerp(low,high,v)),true)
  return point
}

// Голова с рельефом: щёки, глазницы, подбородок. relief(x,y) — насколько лицо выступает в этом месте.
// Возвращает face(x,y,off), как shape в sculpt.js: на неё ложатся глаза, брови, нос и рот.
export function bust(root,color,rows,relief=()=>0){
  const at=through(rows),low=rows[0][0],high=rows.at(-1)[0]
  const face=(x,y,off=0)=>{const [w,d,z=0]=at(y);return [x,y,z+d*Math.sqrt(Math.max(0,1-(x/(w||1e-4))**2))+relief(x,y)+off]}
  across(root,color,64,44,(u,v)=>{
    // Сечения гуще у подбородка и макушки: там кривизна больше.
    const y=lerp(low,high,.5-.5*Math.cos(pi*v)),a=2*pi*u-pi,[w,d,z=0]=at(y),x=w*Math.sin(a),front=Math.cos(a)
    return [x,y,z+d*front+(front>0?relief(x,y)*smooth(front*3):0)]
  },true)
  return face
}
export const bump=(x,y,cx,cy,rx,ry)=>Math.exp(-(((x-cx)/rx)**2)-((y-cy)/ry)**2)
