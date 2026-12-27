// Выкройка Анастейши и Лизы, юбка и баска Янчика: одежда, ботинки и головы из сечений, без труб, шариков и коробок. Руки и ноги гнёт body.js.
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
// Юбка и баска ложатся по бёдрам: там, где нога вышла за ткань, ткань отходит наружу вместе с ней, соседние точки тянутся следом. Без этого бедро торчит насквозь.
// cloth — сетка n на m вокруг пояса. worn — канты, цепочки и швы на ней: отходят вместе с тканью. Выше top ткань закреплена, thick — толщина бедра у паха и у колена, back — доля круга, где у сетки шов.
const skirts=new WeakMap(),D=new T.Vector3(),turned=new T.Matrix4()
export function drape(waist,cloth,n,m,worn=[],{top=.095,fade=.09,thick=[.228,.17],back=0}={}){
  const {position}=cloth.geometry.attributes,out=position.array,rest=out.slice(),count=position.count,row=n+1,thighs=[],push=new Float32Array(count),even=new Float32Array(count)
  // Направление от оси наружу, расстояние до неё и насколько точка свободна: у пояса ткань закреплена.
  const far=new Float32Array(count),ex=new Float32Array(count),ez=new Float32Array(count),free=new Float32Array(count)
  for(let k=0;k<count;k++){const x=rest[3*k],z=rest[3*k+2];far[k]=Math.hypot(x,z);ex[k]=x/far[k];ez[k]=z/far[k];free[k]=smooth((top-rest[3*k+1])/fade)}
  // Цепочки и пряжка висят на ткани и отходят вместе с ней: для каждой точки помним место на развёртке.
  const level=y=>{let r=0;for(let j=1;j<=m;j++)if(Math.abs(rest[3*j*row+1]-y)<Math.abs(rest[3*r*row+1]-y))r=j;return r}
  const hung=worn.map(({geometry})=>{
    const q=geometry.attributes.position,at=q.array.slice(),cell=new Uint16Array(q.count),part=new Float32Array(q.count),span=new Float32Array(q.count)
    for(let k=0;k<q.count;k++){
      const x=at[3*k],z=at[3*k+2],u=((Math.atan2(x,z)/(2*pi)+1+back)%1)*n
      cell[k]=level(at[3*k+1])*row+Math.floor(u);part[k]=u%1;span[k]=1/Math.hypot(x,z)
    }
    return {q,at,cell,part,span}
  })
  skirts.set(waist.parent,{legs:0,lay:(leg,a,b)=>{
    const own=thighs[leg]??=[new T.Vector3(),new T.Vector3()];waist.updateMatrix();turned.copy(waist.matrix).invert()
    own[0].copy(a).applyMatrix4(turned);own[1].copy(b).applyMatrix4(turned)
    if(!leg)return
    push.fill(0)
    for(const [from,to] of thighs){
      D.subVectors(to,from);const long=D.length(),dx=D.x/long,dy=D.y/long,dz=D.z/long
      for(let k=0;k<count;k++){
        if(!free[k])continue
        const px=rest[3*k]-from.x,py=rest[3*k+1]-from.y,pz=rest[3*k+2]-from.z,along=px*dx+py*dy+pz*dz,e=ex[k]*dx+ez[k]*dz
        const wx=px-dx*along,wy=py-dy*along,wz=pz-dz*along,qx=ex[k]-dx*e,qy=-dy*e,qz=ez[k]-dz*e
        const need=lerp(...thick,clamp(along/long*1.5)),A=qx*qx+qy*qy+qz*qz,B=wx*qx+wy*qy+wz*qz,q=B*B-A*(wx*wx+wy*wy+wz*wz-need*need)
        if(q>0){const s=(Math.sqrt(q)-B)/A;if(s>0&&along+s*e>-.12)push[k]=Math.max(push[k],Math.min(.42,s*free[k]))}
      }
    }
    for(let pass=0;pass<3;pass++){ // натяжение: рядом с ногой ткань уходит плавно
      for(let o=0;o<count;o+=row)for(let c=0;c<=n;c++)even[o+c]=Math.max(push[o+c],.46*(push[o+(c?c-1:n-1)]+push[o+(c<n?c+1:1)]))
      push.set(even)
    }
    for(let k=0;k<count;k++){out[3*k]=ex[k]*(far[k]+push[k]);out[3*k+2]=ez[k]*(far[k]+push[k])}
    position.needsUpdate=true;cloth.geometry.computeVertexNormals()
    const N=cloth.geometry.attributes.normal.array
    for(let o=0;o<count;o+=row){ // шов спереди не виден: у его краёв общая нормаль
      const i=3*o,j=3*(o+n),x=N[i]+N[j],y=N[i+1]+N[j+1],z=N[i+2]+N[j+2],l=Math.hypot(x,y,z)||1;N[i]=N[j]=x/l;N[i+1]=N[j+1]=y/l;N[i+2]=N[j+2]=z/l
    }
    for(const {q,at,cell,part,span} of hung){
      const to=q.array
      for(let k=0;k<q.count;k++){const c=cell[k],u=1+(push[c]*(1-part[k])+push[c+1]*part[k])*span[k];to[3*k]=at[3*k]*u;to[3*k+2]=at[3*k+2]*u}
      q.needsUpdate=true
    }
  }})
}
// Нога под юбкой: согнулась сама и подвинула ткань.
export function under(body,bend){
  const skirt=skirts.get(body),n=skirt?skirt.legs++:0
  return skirt?(a,b,d,c)=>{bend(a,b,d,c);skirt.lay(n,a,b)}:bend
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
