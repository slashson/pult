// Мягкая лепка DiMos: гладкие объёмы по сечениям и рука или нога одной оболочкой, без цилиндров и шаров на сгибах.
import {T,pi,clamp,smooth,mesh,texture} from './model.js'

const lerp=T.MathUtils.lerp
// Кривая через строки [t, значения…] без углов и без лишних горбов между ними.
export function flow(rows){
  const n=rows.length,w=rows[0].length-1,h=[],m=rows.map(()=>[])
  for(let k=0;k<n-1;k++)h.push(rows[k+1][0]-rows[k][0])
  for(let c=1;c<=w;c++){
    const d=h.map((x,k)=>(rows[k+1][c]-rows[k][c])/x)
    for(let k=0;k<n;k++)m[k][c]=k===0?d[0]:k===n-1?d[n-2]:d[k-1]*d[k]<=0?0:3*(h[k-1]+h[k])/((2*h[k]+h[k-1])/d[k-1]+(h[k]+2*h[k-1])/d[k])
  }
  return t=>{
    let k=0;while(k<n-2&&t>rows[k+1][0])k++
    const x=h[k],u=clamp((t-rows[k][0])/x),a=(1+2*u)*(1-u)**2,b=u*(1-u)**2*x,p=u*u*(3-2*u),q=u*u*(u-1)*x
    return Array.from({length:w},(_,j)=>a*rows[k][j+1]+b*m[k][j+1]+p*rows[k+1][j+1]+q*m[k+1][j+1])
  }
}
// Тело по сечениям снизу вверх: [y, полуширина, полуглубина, сдвиг вперёд]. На концах само закругляется.
// relief(x,y,k) — горбы и впадины: k от 1 спереди до −1 сзади. Шов сзади, u=.5 спереди.
// Возвращает точку той же поверхности: at(x,y,off) спереди, ring(a,y,off) по углу от 0 спереди.
export function solid(root,mat,rows,{relief=()=>0,n=56,m=44}={}){
  const y0=rows[0][0],y1=rows.at(-1)[0],cut=flow(rows),cap=Math.min(.09,(y1-y0)*.16)
  const size=y=>{
    const [w,d,z=0]=cut(y),low=clamp((y-y0)/cap),high=clamp((y1-y)/cap),k=Math.sqrt(1-(1-low)**2)*Math.sqrt(1-(1-high)**2)
    return [w*k,d*k,z]
  }
  const at=(a,y,off=0)=>{
    const [w,d,z]=size(y),s=Math.sin(a),c=Math.cos(a),x=w*s
    return [x+off*s,y,z+d*c+Math.sign(c||1)*relief(x,y,c)*smooth(Math.abs(c)*2.4)+off*c]
  }
  const geo=new T.PlaneGeometry(1,1,n,m),{position,uv}=geo.attributes
  for(let j=0;j<position.count;j++){
    const v=uv.getY(j),y=lerp(y0,y1,lerp(v,.5-.5*Math.cos(pi*v),.7));position.setXYZ(j,...at((uv.getX(j)-.5)*2*pi,y));uv.setY(j,(y-y0)/(y1-y0))
  }
  geo.computeVertexNormals();seam(geo,n,m)
  const body=mesh(root,geo,mat,0,0,0)
  return {body,ring:at,face:(x,y,off=0)=>{const [w]=size(y),s=Math.max(-.985,Math.min(.985,x/(w||1)));const p=at(Math.asin(s),y);p[0]=x;p[2]+=off;return p}}
}
const na=new T.Vector3(),nb=new T.Vector3()
function seam(geo,n,m){
  const {normal}=geo.attributes
  for(let j=0;j<=m;j++){
    const a=j*(n+1),b=a+n;na.fromBufferAttribute(normal,a).add(nb.fromBufferAttribute(normal,b)).normalize()
    normal.setXYZ(a,na.x,na.y,na.z);normal.setXYZ(b,na.x,na.y,na.z)
  }
}

// Рука или нога: гладкая труба вдоль плечо → локоть → кисть. radius — строки [доля пути, радиус], доля .5 — это сгиб.
// shape(t,a,bent) — добавка к радиусу по углу: икра, бицепс, складки. front — куда смотрит a=0, она же u=.5 развёртки.
export function hose(root,mat,{radius,shape,from=0,to=1,rings=26,sides=16,front=[0,0,1],round=.44,cap=false}){
  const geo=new T.PlaneGeometry(1,1,sides,rings),{position,normal,uv}=geo.attributes,size=flow(radius)
  const index=geo.index.array
  // Строки сетки идут от начала к концу, кольца гуще у сгиба.
  // У плеча купол: cap — где он кончается, там кольца идут чаще, чтобы макушка плеча была круглой.
  const dome=cap===false?0:8,ts=Array.from({length:rings+1},(_,j)=>{if(j<dome)return lerp(from,cap,1-Math.cos(pi/2*j/dome));const x=(j-dome)/(rings-dome)*2-1;return lerp(dome?cap:from,to,.5+.5*(x*.7+.3*x**3))})
  for(let j=0;j<=rings;j++)for(let k=0;k<=sides;k++)uv.setXY(j*(sides+1)+k,k/sides,1-ts[j])
  for(let i=0;i<index.length;i+=3){const q=index[i];index[i]=index[i+1];index[i+1]=q}
  const tube=mesh(root,geo,mat,0,0,0);tube.frustumCulled=false
  const A=new T.Vector3(),B=new T.Vector3(),D=new T.Vector3(),p=new T.Vector3(),q=new T.Vector3(),t=new T.Vector3(),t0=new T.Vector3(),n=new T.Vector3(),b=new T.Vector3(),d1=new T.Vector3(),d2=new T.Vector3(),turn=new T.Quaternion()
  let l1=1,l2=1,bent=0
  // Точка и направление на доле пути u.
  const point=(u,out,dir)=>{
    const L=u*2,c1=1-round,c2=1+round
    if(L<c1){dir?.copy(d1);return out.copy(A).addScaledVector(d1,l1*L)}
    if(L>c2){dir?.copy(d2);return out.copy(B).addScaledVector(d2,l2*(L-1))}
    const x=(L-c1)/(2*round),r1=l1*round,r2=l2*round
    out.copy(B).addScaledVector(d1,-r1*(1-x)**2).addScaledVector(d2,r2*x*x)
    dir?.copy(d1).multiplyScalar(r1*(1-x)).addScaledVector(d2,r2*x).normalize()
    return out
  }
  const steps=Array.from({length:sides+1},(_,k)=>{const a=(k/sides-.5)*2*pi;return [Math.cos(a),Math.sin(a),a]})
  const update=(a,j,d)=>{
    A.copy(a);D.copy(d);B.copy(j)
    d1.subVectors(B,A);l1=d1.length()||1e-4;d1.divideScalar(l1);d2.subVectors(D,B);l2=d2.length()||1e-4;d2.divideScalar(l2)
    bent=1-Math.max(-1,d1.dot(d2)) // 0 прямая, 1 под прямым углом, 2 сложена
    // Сгиб срезает угол: локоть чуть выносим наружу.
    q.subVectors(d1,d2);const out=q.length();if(out>1e-3){B.addScaledVector(q,round*.16*Math.min(l1,l2));d1.subVectors(B,A);l1=d1.length();d1.divideScalar(l1);d2.subVectors(D,B);l2=d2.length();d2.divideScalar(l2)}
    n.set(...front)
    for(let i=0;i<=rings;i++){
      const u=ts[i];point(u,p,t)
      if(i)n.applyQuaternion(turn.setFromUnitVectors(t0,t))
      n.addScaledVector(t,-n.dot(t)).normalize();b.crossVectors(t,n);t0.copy(t)
      const [r]=size(u),[r2]=size(u+.012),slope=(r2-r)/.012/(l1+l2)
      for(let k=0;k<=sides;k++){
        const [c,s,ang]=steps[k],w=r+(shape?shape(u,ang,bent):0),id=i*(sides+1)+k
        q.copy(n).multiplyScalar(c).addScaledVector(b,s)
        position.setXYZ(id,p.x+q.x*w,p.y+q.y*w,p.z+q.z*w)
        q.addScaledVector(t,-slope).normalize();normal.setXYZ(id,q.x,q.y,q.z)
      }
    }
    position.needsUpdate=normal.needsUpdate=true
  }
  const X=new T.Vector3(),Y=new T.Vector3(),Z=new T.Vector3(),M=new T.Matrix4()
  // Посадить вещь на долю пути: ось y вдоль конечности, z к зрителю.
  const seat=(obj,u,ref=front)=>{point(u,obj.position,Y);Y.negate();Z.set(...ref);Z.addScaledVector(Y,-Z.dot(Y)).normalize();X.crossVectors(Y,Z);obj.quaternion.setFromRotationMatrix(M.makeBasis(X,Y,Z))}
  return {tube,update,seat,point,get bent(){return bent}}
}

// Рисование тканей. Размытия у холста нет в старых браузерах, поэтому мягкий мазок собираем из нескольких линий.
export function brush(c,points,width,color,power=1,soft=6){
  c.save();c.lineCap=c.lineJoin='round';c.strokeStyle=color
  for(let j=soft;j>0;j--){
    c.globalAlpha=power/soft*(1.25-.25*j/soft);c.lineWidth=Math.max(.6,width*j/soft);c.beginPath();c.moveTo(...points[0])
    for(let k=1;k<points.length-1;k++){const [x,y]=points[k],[u,v]=points[k+1];c.quadraticCurveTo(x,y,k<points.length-2?(x+u)/2:u,k<points.length-2?(y+v)/2:v)}
    if(points.length===2)c.lineTo(...points[1]);c.stroke()
  }
  c.restore()
}
// Пара карт одного рисунка: цвет и рельеф. draw(c,w,h,bump) вызываем дважды.
export function cloth(draw,w,h,{color=0xffffff,roughness=.76,scale=2.2}={}){
  const map=texture((c,W,H)=>draw(c,W,H,false),w,h),bumpMap=texture((c,W,H)=>draw(c,W,H,true),w,h);bumpMap.colorSpace=T.NoColorSpace
  return new T.MeshStandardMaterial({color,map,bumpMap,bumpScale:scale,roughness,metalness:0})
}
