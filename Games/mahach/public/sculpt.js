// Лепка голов и одежды: поверхности, пряди волос, глаза с веками, брови, нос и губы.
import {T,pi,group,mesh,ball,paint,lit,texture,clamp,smooth} from './model.js'

const up=new T.Vector3(0,1,0),temp=new T.Vector3(),lerp=T.MathUtils.lerp
export function align(part,a,b){
  part.position.lerpVectors(a,b,.5)
  temp.subVectors(b,a)
  part.scale.y=temp.length()
  part.quaternion.setFromUnitVectors(up,temp.normalize())
}
export function curve(root,col,points,r){
  const line=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
  return mesh(root,new T.TubeGeometry(line,18,r,7,false),col,0,0,0)
}
export function surface(root,material,n,m,point){
  const geo=new T.PlaneGeometry(1,1,n,m),{position,uv}=geo.attributes
  for(let j=0;j<position.count;j++)position.setXYZ(j,...point(uv.getX(j),uv.getY(j)))
  geo.computeVertexNormals()
  return mesh(root,geo,material,0,0,0)
}
// Плавная кривая через строки [место, число, число...]: не проскакивает крайних значений. Возвращает (место, номер числа).
export function flow(rows){
  const n=rows.length,wide=Math.max(...rows.map(r=>r.length))-1,at=(j,c)=>rows[j][c+1]??0,slopes=[]
  for(let c=0;c<wide;c++){
    const d=[],m=[]
    for(let j=0;j<n-1;j++)d.push((at(j+1,c)-at(j,c))/((rows[j+1][0]-rows[j][0])||1e-6))
    for(let j=0;j<n;j++){const l=d[Math.max(0,j-1)],r=d[Math.min(n-2,j)];m.push(j===0||j===n-1?d[j?n-2:0]??0:l*r<=0?0:2*l*r/(l+r))}
    slopes.push(m)
  }
  return (x,c)=>{
    if(c>=wide)return 0
    if(x<=rows[0][0])return at(0,c);if(x>=rows[n-1][0])return at(n-1,c)
    let j=1;while(x>rows[j][0])j++
    const h=rows[j][0]-rows[j-1][0],t=(x-rows[j-1][0])/h,t2=t*t,t3=t2*t,m=slopes[c]
    return (2*t3-3*t2+1)*at(j-1,c)+(t3-2*t2+t)*h*m[j-1]+(3*t2-2*t3)*at(j,c)+(t3-t2)*h*m[j]
  }
}
// Те же сечения чаще: силуэт выходит гладким, а не гранёным. Короткие ступеньки остаются острыми.
export function fine(rows){
  const at=flow(rows),list=[]
  for(let j=0;j<rows.length;j++){
    list.push([rows[j][0],rows[j][1],rows[j][2]??0,rows[j][3]??0])
    const gap=j<rows.length-1?rows[j+1][0]-rows[j][0]:0,n=Math.min(6,Math.floor(gap/.028))
    for(let k=1;k<n;k++){const y=rows[j][0]+gap*k/n;list.push([y,at(y,0),at(y,1),at(y,2)])}
  }
  return list
}
// Сечения от подбородка к макушке. Возвращает точку на той же поверхности.
// square — насколько сечение прямоугольное (1 — овал, меньше — площе спереди), mould(x,y) — лепка спереди, back(x,y) — сзади.
export function shape(root,col,coarse,{mould=null,back=null,square=1}={}){
  const rows=fine(coarse),geo=new T.LatheGeometry(rows.map(([y,w])=>new T.Vector2(w,y)),56),bow=(k,n)=>Math.sign(k)*Math.abs(k)**n
  const {position}=geo.attributes
  for(let j=0;j<position.count;j++){
    const [y,w,d,z=0]=rows[j%rows.length],a=Math.floor(j/rows.length)/56*2*pi,s=bow(Math.sin(a),square),c=bow(Math.cos(a),square),x=w*s,swell=c>0?mould:back
    position.setXYZ(j,x,y,z+d*c+(swell?swell(x,y)*Math.min(1,Math.abs(c)*2.2)*Math.sign(c)*Math.min(1,w*9):0))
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
    const a=rows[k-1],b=rows[k],u=clamp((y-a[0])/((b[0]-a[0])||1))
    const value=i=>lerp(a[i],b[i],u),w=value(1),c=Math.max(0,1-Math.min(1,Math.abs(x/(w||1)))**(2/square))**(square/2)
    return [x,y,value(3)+value(2)*c+(mould?mould(x,y)*Math.min(1,c*2.2)*Math.min(1,w*9):0)+offset]
  }
}

// Свой генератор: одинаковый узор с обеих сторон и никакого влияния на случайность боя.
export function dice(seed=127){return ()=>((seed=seed*16807%2147483647)/2147483647)}

// Короткие волоски по нормали сетки, одним буфером на деталь.
const fur=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
export function pile(obj,count,length,swatches,comb=[-.01,-.18,.01]){
  const rand=dice(),{position,normal}=obj.geometry.attributes,index=obj.geometry.index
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
      a.x+(n.x+.5*(rand()-.5)+comb[0])*l,a.y+(n.y+.34*(rand()-.5)+comb[1])*l,a.z+(n.z+.5*(rand()-.5)+comb[2])*l)
    const col=shades[j%shades.length]
    for(const light of [.72,.72,1.14])colors.push(light*col.r,light*col.g,light*col.b)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return mesh(obj,geo,fur,0,0,0)
}

// Волокна вдоль пряди: один рисунок на цвет и на рельеф.
let hairs
export function hairMaterial(){
  if(hairs)return hairs
  const rand=dice(41),map=texture((c,w,h)=>{
    c.fillStyle='#e9e9e9';c.fillRect(0,0,w,h)
    for(let j=0;j<420;j++){
      const x=rand()*w,g=Math.round(120+135*rand())
      c.strokeStyle=`rgba(${g},${g},${g},.5)`;c.lineWidth=.6+rand()*2.2
      c.beginPath();c.moveTo(x,-4);c.bezierCurveTo(x+5*rand(),h*.3,x-5*rand(),h*.6,x,h+4);c.stroke()
    }
  },256,256)
  map.wrapS=map.wrapT=T.RepeatWrapping
  hairs=new T.MeshStandardMaterial({vertexColors:true,map,bumpMap:map,bumpScale:1.6,roughness:.5,metalness:.04,side:T.DoubleSide});hairs.userData.rim=.45 // тёмные волосы не синеют от контрового света
  return hairs
}
// Причёска из прядей: всё складываем в одну сетку. colors — от корня к концу.
export function mane(){
  const verts=[],normals=[],uvs=[],colors=[],index=[],rand=dice(77)
  const c=new T.Vector3(),t=new T.Vector3(),n=new T.Vector3(),b=new T.Vector3(),q=new T.Vector3(),shade=new T.Color(),tone=new T.Color()
  const tint=(list,u)=>{const x=clamp(u)*(list.length-1),k=Math.min(list.length-2,Math.floor(x));return shade.copy(list[k]).lerp(list[k+1]??list[k],x-k)}
  return {
    // points — путь пряди, r — полуширина, flat — толщина к ширине, curl/turns/phase — волна.
    lock({points,r,colors:list,flat=.5,curl=0,turns=2,phase=0,rings=22,sides=10,tip=.06,root=.5,centre=[0,0,-.04]}){
      const line=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),mid=new T.Vector3(...centre),light=.93+.14*rand(),first=verts.length/3,cols=list.map(x=>new T.Color(x))
      const ridge=Array.from({length:sides},()=>.88+.24*rand())
      const wavy=u=>{
        line.getPoint(clamp(u),c);line.getTangent(clamp(u),t)
        n.copy(c).sub(mid);n.addScaledVector(t,-n.dot(t)).normalize();b.crossVectors(t,n)
        const a=phase+turns*2*pi*u,k=curl*smooth((u-.2)*1.7)
        return c.addScaledVector(b,Math.sin(a)*k).addScaledVector(n,(.5+.5*Math.cos(a))*k*.7)
      }
      for(let j=0;j<=rings;j++){
        const u=j/rings,ahead=wavy(Math.min(1,u+.01)).clone(),behind=wavy(Math.max(0,u-.01)).clone()
        wavy(u);t.subVectors(ahead,behind).normalize()
        n.copy(c).sub(mid);n.addScaledVector(t,-n.dot(t)).normalize();b.crossVectors(t,n)
        const w=r*(lerp(root,1,smooth(u*3.2)))*lerp(1,tip,smooth((u-.62)/.38)**1.3)*Math.sqrt(Math.max(.003,1-Math.max(0,(u-.9)/.1)**2)) // конец сходится, а не обрублен
        tint(cols,u)
        for(let k=0;k<=sides;k++){
          const a=2*pi*k/sides,s=ridge[k%sides],x=Math.cos(a),y=Math.sin(a)
          q.copy(c).addScaledVector(b,x*w*s).addScaledVector(n,y*w*flat*s)
          verts.push(q.x,q.y,q.z)
          q.set(0,0,0).addScaledVector(b,x*flat).addScaledVector(n,y).normalize();normals.push(q.x,q.y,q.z)
          uvs.push(k/sides*Math.max(.3,r*5)+first*.013,u*1.4)
          tone.copy(shade).multiplyScalar(light*(.82+.18*Math.max(0,y))*(.9+.2*(s-.88)/.24))
          colors.push(tone.r,tone.g,tone.b)
          if(j<rings&&k<sides){const i=first+j*(sides+1)+k;index.push(i,i+sides+1,i+1,i+1,i+sides+1,i+sides+2)}
        }
      }
      return this
    },
    // Шапка волос под прядями. point(u,v) — поверхность, u идёт вокруг головы, v вверх.
    cap(point,list,n=64,m=16){
      const first=verts.length/3,cols=list.map(x=>new T.Color(x)),grid=[]
      for(let j=0;j<=m;j++)for(let k=0;k<=n;k++){
        const p=point(k/n,j/m);grid.push(p);verts.push(...p);uvs.push(k/n*7,j/m)
        tint(cols,1-j/m);tone.copy(shade).multiplyScalar(.86+.14*Math.sin(k*2.4)*Math.sin(k*.9));colors.push(tone.r,tone.g,tone.b)
        if(j<m&&k<n){const i=first+j*(n+1)+k;index.push(i,i+1,i+n+1,i+1,i+n+2,i+n+1)}
      }
      for(let j=0;j<=m;j++)for(let k=0;k<=n;k++){
        const at=(a,b)=>grid[a*(n+1)+b],l=at(j,k?k-1:n-1),r=at(j,k<n?k+1:1),d=at(Math.max(0,j-1),k),h=at(Math.min(m,j+1),k)
        t.set(r[0]-l[0],r[1]-l[1],r[2]-l[2]);b.set(h[0]-d[0],h[1]-d[1],h[2]-d[2]);n0.crossVectors(t,b)
        if(n0.lengthSq()<1e-10)n0.set(0,1,0)
        n0.normalize();normals.push(n0.x,n0.y,n0.z)
      }
      return this
    },
    build(root){
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
      geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(index)
      const hair=mesh(root,geo,hairMaterial(),0,0,0)
      hair.userData.soft=true // длинные концы качаются, см. enliven в fighters.js
      return hair
    }
  }
}
const n0=new T.Vector3()

// Валик переменной ширины по точкам лица: бровь, ресницы.
function stroke(root,col,points,width,depth,ends=false){
  const line=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),rings=ends?30:18,sides=ends?12:8
  const geo=new T.TubeGeometry(line,rings,1,sides,false),{position}=geo.attributes,c=new T.Vector3(),p=new T.Vector3(),t=new T.Vector3(),side=new T.Vector3(),out=new T.Vector3()
  for(let j=0;j<=rings;j++){
    const u=ends?.5-.5*Math.cos(pi*j/rings):j/rings // у концов кольца чаще, чтобы скругление было гладким
    line.getPointAt(u,c);line.getTangentAt(u,t)
    out.set(c.x*.9,0,1);out.addScaledVector(t,-out.dot(t)).normalize();side.crossVectors(out,t)
    for(let k=0;k<=sides;k++){
      const a=2*pi*k/sides
      p.copy(c).addScaledVector(side,-Math.cos(a)*width(u)).addScaledVector(out,Math.sin(a)*depth*Math.min(1,width(u)*60))
      position.setXYZ(j*(sides+1)+k,p.x,p.y,p.z)
    }
  }
  geo.computeVertexNormals()
  return mesh(root,geo,col,0,0,0)
}
// Бровь s-стороны: from/peak/to — точки [x,y] от переносицы к виску, thick — полутолщина, round — концы скруглены, а не обрублены.
export function brow(head,face,s,{col,from,peak,to,thick,depth=.017,round=false}){
  const mid=[(from[0]+peak[0])/2,(from[1]+peak[1])/2+.008]
  return stroke(head,paint(col,.8,0),[from,mid,peak,to].map(([x,y],j)=>face(s*x,y,j===3?.003:.007)),u=>thick*(.62+.5*smooth(u*4))*(1-.86*smooth((u-.55)/.45))*(round?Math.sqrt(Math.max(0,1-Math.max(0,1-u/.07)**2))*Math.sqrt(Math.max(0,1-Math.max(0,(u-.95)/.05)**2)):1),depth,round)
}

// Бровь на петле: в покое стоит на месте, а fighters.js хмурит её и поднимает (head.userData.brows, сначала дальняя сторона −1, потом 1).
export function arch(head,face,s,look){
  const hinge=group(head,s*.2,.17,0),own=group(hinge,-s*.2,-.17,0);(head.userData.brows??=[]).push(hinge)
  return brow(own,face,s,{round:true,...look})
}
// Два рта: спокойный сомкнут, во втором видны зубы. fighters.js показывает второй в ударе и в победе: head.userData.cheer(да).
export function moods(head,calm,teeth){
  const both=group(head);both.add(calm,teeth);head.userData.mouth=both;head.userData.cheer=on=>{teeth.visible=!!on;calm.visible=!on};head.userData.cheer(false)
  return both
}

const irises=new Map(),veil=new T.MeshStandardMaterial({vertexColors:true,roughness:.58,metalness:0}),BRUISED=new T.Color(0x7c57c4),swollen=veil.clone();swollen.color.copy(BRUISED)
function iris(col){
  if(!irises.has(col)){
    const base=new T.Color(col),css=(k,add=0)=>'#'+base.clone().multiplyScalar(k).lerp(new T.Color(0xffffff),add).getHexString(),rand=dice(9)
    irises.set(col,new T.MeshStandardMaterial({roughness:.25,map:texture((c,w,h)=>{
      const g=c.createRadialGradient(w/2,h/2,w*.16,w/2,h/2,w/2)
      g.addColorStop(0,css(1.15,.16));g.addColorStop(.55,css(1));g.addColorStop(.84,css(.62));g.addColorStop(.93,css(.2));g.addColorStop(1,css(.12))
      c.fillStyle=g;c.fillRect(0,0,w,h);c.translate(w/2,h/2)
      for(let j=0;j<54;j++){
        c.rotate(2*pi/54);c.strokeStyle=j%3?css(1.35,.25):css(.5);c.globalAlpha=.2+.35*rand();c.lineWidth=1.6
        c.beginPath();c.moveTo(w*.2,0);c.lineTo(w*(.33+.1*rand()),0);c.stroke()
      }
      c.globalAlpha=1;c.fillStyle='#120e16';c.beginPath();c.arc(0,0,w*.225,0,2*pi);c.fill()
    },128,128)}))
  }
  return irises.get(col)
}
// Глаз с веками. w,h — размер белка, open/low — доля высоты над и под серединой, tilt — приподнятый внешний угол.
export function eye(head,face,s,{x=.18,y=.012,turn=.4,w=.116,h=.092,open=.62,low=.66,tilt=.1,skin,lid=skin,iris:col,size=.064,px=0,lash=.011,wing=0,ink=0x1d1620,melt=false}){
  const whole=group(head,...face(s*x,y,.0)),g=group(whole),shut=group(whole);whole.rotation.y=s*turn
  const D=.042,z0=.004,depth=(a,b,k=1,q=1,e=0)=>z0+e+D*q*Math.sqrt(Math.max(0,1-(a/(w*k))**2-(b/(h*k))**2))
  ball(g,paint(0xfbf7f2,.3,0),0,0,z0,w,h,D)
  const disc=new T.RingGeometry(.0001,1,30,4),{position}=disc.attributes
  for(let j=0;j<position.count;j++){const a=px*s+position.getX(j)*size,b=.004+position.getY(j)*size*1.04;position.setXYZ(j,a,b,depth(a,b)+.004+.004*(1-position.getX(j)**2-position.getY(j)**2))}
  disc.computeVertexNormals();mesh(g,disc,iris(col),0,0,0)
  ball(g,lit(0xffffff),px*s-.02,.03,depth(px*s-.02,.03)+.008,.0135)
  ball(g,lit(0xffffff),px*s+.022,-.022,depth(px*s+.022,-.022)+.007,.006)
  // Края век сходятся в углах глаза, внешний угол выше внутреннего.
  const corner=a=>tilt*h*a*s,top=a=>corner(a)+h*open*(1-Math.abs(a)**2.3),bottom=a=>corner(a)-h*low*(melt?1.15:1)*(1-Math.abs(a)**2.1)
  // melt: у края веко получает цвет и нормаль кожи под ним и сливается с лицом, накладки не видно. far(u,v) — близость к краю, pale — сколько кожи в самом веке.
  const turned=whole.rotation.y,C=Math.cos(turned),S=Math.sin(turned),blend=(part,far,pale=0)=>{
    if(!melt)return part
    const {position,normal,uv}=part.geometry.attributes,shades=new Float32Array(position.count*3),bare=new T.Color(skin),own=new T.Color(lid).lerp(bare,pale),tone=new T.Color(),a=new T.Vector3(),b=new T.Vector3(),e=.008
    for(let j=0;j<position.count;j++){
      const k=far(uv.getX(j),uv.getY(j)),px=position.getX(j),pz=position.getZ(j),X=whole.position.x+px*C+pz*S,Y=whole.position.y+position.getY(j)
      tone.copy(own).lerp(bare,smooth((k-.05)/.65)).toArray(shades,j*3)
      b.set((face(X-e,Y,0)[2]-face(X+e,Y,0)[2])/(2*e),(face(X,Y-e,0)[2]-face(X,Y+e,0)[2])/(2*e),1).normalize();b.set(b.x*C-b.z*S,b.y,b.x*S+b.z*C)
      a.fromBufferAttribute(normal,j).lerp(b,smooth((k-.2)/.6)).normalize();normal.setXYZ(j,a.x,a.y,a.z)
    }
    part.geometry.setAttribute('color',new T.BufferAttribute(shades,3));part.material=veil;return part
  }
  // Подбитый глаз: у каждого века есть лиловый двойник, whole.userData.sore(да) меняет их местами.
  const lids=[],twin=part=>{const sore=mesh(part.parent,part.geometry,melt?swollen:paint(new T.Color(lid).multiply(BRUISED).getHex(),.62,0),0,0,0);sore.visible=false;lids.push([part,sore])}
  const cover=(edge,dir,puff,reach)=>twin(blend(surface(g,paint(lid,.62,0),24,melt?12:7,(u,v)=>{
    const a=(dir>0?u:1-u)*2-1,X=a*w*1.13,from=edge(a),end=dir*h*reach*Math.sqrt(Math.max(0,1-a*a*.98)),Y=lerp(from,dir>0?Math.max(end,from):Math.min(end,from),v)
    const rim=Math.sqrt(Math.max(0,1-(X/(w*1.18))**2-(Y/(h*reach*1.05))**2))
    return [X,Y,z0-.012+(D+puff)*rim]
  }),(u,v)=>Math.max(v,smooth((Math.abs(u*2-1)-.8)/.2)),dir>0?0:.5))
  cover(top,1,.016,1.36);cover(bottom,-1,melt?.0145:.002,1.12) // нижнее веко лежит поверх белка, иначе край глаза идёт зубцами
  const rim=(edge,lift)=>[-1,-.7,-.35,0,.35,.7,1].map(a=>{const X=a*w*1.02,Y=edge(a);return [X,Y,Math.max(.012,depth(X,Y,1.16,1.3)+lift)]})
  const line=rim(top,.004);if(s<0)line.reverse()
  if(wing)line.push([s*(w*1.02+wing),line.at(-1)[1]+wing*.62,.002])
  const list=line.map(p=>new T.Vector3(...p)),geo=new T.CatmullRomCurve3(list),pts=geo.getPoints(12).map(p=>p.toArray())
  stroke(g,ink,pts,u=>lash*(.45+.75*smooth(u*1.6))*(1-.82*smooth((u-.8)/.2)),.008)
  // Закрытый глаз: веко целиком и тёмная складка дугой вниз.
  twin(blend(surface(shut,paint(lid,.62,0),20,12,(u,v)=>{
    const a=u*2-1,b=v*2-1,k=Math.sqrt(1-a*a*.96),X=a*w*1.12,Y=corner(a)*.6+b*h*1.02*k
    return [X,Y,z0-.012+(D+.012)*Math.sqrt(Math.max(0,1-(X/(w*1.16))**2-(b*k/1.06)**2))]
  }),(u,v)=>Math.max(Math.abs(u*2-1),Math.abs(v*2-1))))
  const crease=[-1,-.6,-.2,.2,.6,1].map(a=>{const X=a*w*.98,Y=corner(a)*.6-h*.3*(1-a*a);return [X*s,Y,z0-.004+(D+.014)*Math.sqrt(Math.max(0,1-(X/(w*1.16))**2-(Y/(h*1.06))**2))]}).map(([X,Y,Z])=>[X*s,Y,Z])
  if(s<0)crease.reverse()
  stroke(shut,ink,crease,u=>lash*(.5+.7*u)*(1-.7*smooth((u-.86)/.14)),.008)
  shut.visible=false
  // k: 1 — открыт, меньше .45 — закрыт.
  whole.userData.sore=on=>{for(const [well,sore] of lids){well.visible=!on;sore.visible=on}}
  whole.userData.squint=k=>{shut.visible=k<.45;g.visible=!shut.visible;g.scale.y=Math.max(.45,k)}
  return whole
}
// Мягкий румянец без края.
let blushMap
export function blush(head,face,s,col,{x=.27,y=-.13,w=.13,h=.1,power=.55}={}){
  blushMap??=texture((c,W,H)=>{
    const g=c.createRadialGradient(W/2,H/2,0,W/2,H/2,W/2);g.addColorStop(0,'#ffffffff');g.addColorStop(.45,'#ffffff88');g.addColorStop(1,'#ffffff00')
    c.fillStyle=g;c.fillRect(0,0,W,H)
  },128,128)
  surface(head,new T.MeshStandardMaterial({map:blushMap,color:col,transparent:true,opacity:power,depthWrite:false,roughness:.6}),10,8,(u,v)=>face(s*x+(u-.5)*2*w,y+(v-.5)*2*h,.009))
}
// Место на лице у ближнего к камере глаза: группа, точка на коже и сам глаз.
function cheek(head){
  let owner=head;head.traverse(o=>{if(o.userData.face)owner=o})
  const {face}=owner.userData,eyes=head.userData.eyes??[],place=group(owner);place.visible=false
  if(eyes.length<2||!face)return {place}
  head.updateWorldMatrix(true,true)
  const [[l,eye]]=eyes.map(e=>[owner.worldToLocal(e.getWorldPosition(new T.Vector3())),e]).sort((a,b)=>a[0].x-b[0].x)
  return {place,face,l,eye}
}
// Пластырь лежит по щеке, как бы она ни была вылеплена. dy — насколько ниже глаза.
export function plaster(head,dy,turn=-.5,w=.235,h=.084){
  const {place,face,l,eye}=cheek(head);if(!l)return place
  const C=Math.cos(turn),S=Math.sin(turn),strip=(W,H,lift,col,power)=>surface(place,paint(col,.75,0),18,8,(u,v)=>{
    const a=u*2-1,b=v*2-1,x=a*W/2,y=b*H/2*(1-.4*Math.abs(a)**power)
    return face(l.x*1.2+x*C-y*S,l.y+dy+x*S+y*C,-.004+lift*(1-Math.abs(a)**10)*(1-Math.abs(b)**6))
  })
  strip(w,h,.017,0xe8b98a,7);strip(w*.32,h*.74,.024,0xf6dcc0,12)
  place.userData.eye=eye;return place
}
// Синяк под глазом, что ближе к камере: ложится на лицо, какой бы ни была лепка. spots — [цвет, вбок от глаза, вверх, ширина, высота, сила].
// Лицо берём из head.userData.face: его оставляет skull, а своя лепка пусть положит туда свою функцию точки на лице.
export function bruise(head,spots){
  const {place,face,l}=cheek(head)
  if(l)for(const [color,x,y,w,h,power] of spots)blush(place,face,1,color,{x:l.x+x,y:l.y+y,w,h,power})
  return place
}
// Нос одной поверхностью: спинка, кончик и крылья. tip — вылет, wide — полуширина у ноздрей.
export function nose(head,face,skin,{top=.08,end=-.17,tip=.1,wide=.082,bridge=.034,round=.045,lift=0}){
  const at=(a,v)=>{
    const y=lerp(top,end,v),rise=.012+bridge*smooth(v*2.4)+(tip-bridge)*smooth((v-.3)/.46),fall=1-smooth((v-.8)/.2)
    const half=lerp(.04,wide,smooth((v-.35)/.45))*(1-.25*smooth((v-.88)/.12)),x=a*half
    const wing=.024*Math.exp(-(((Math.abs(a)-.72)/.2)**2))*smooth((v-.55)/.2)*fall
    const [,,z]=face(x,y)
    return [x,y+lift*smooth((v-.4)/.4),z-.006+rise*fall*Math.cos(a*pi/2)**lerp(1.9,1,smooth((v-.4)/.3))+wing]
  }
  const obj=surface(head,skin,20,24,(u,v)=>at(u*2-1,1-v))
  const [,ty,tz]=at(0,.76);ball(head,skin,0,ty,tz-round*.72,round,round*.86,round*.9)
  return {obj,tip:[0,ty,tz]}
}
// Губы и улыбка. Высоты считаем от линии рта: y + curve·x². gap — насколько открыт рот.
export function mouth(head,face,{y=-.24,w=.16,curve:bend=.05,tilt=0,upper=.03,lower=.044,bow=.008,gap=0,teeth=.04,lips=0xc9626a,inner=0x5a1c2c,puff=.02,line=0x7a2f3a,braces}){
  const root=head.userData.mouth=group(head),mid=x=>y+bend*x*x+tilt*x,taper=x=>Math.sqrt(Math.max(0,1-x*x)),floor=x=>mid(x)-gap*taper(x)**1.5
  const band=(from,to,k)=>surface(root,paint(lips,.42,0),30,6,(u,v)=>{const x=2*u-1;return face(w*x,lerp(from(x),to(x),v),.003+k*Math.sin(pi*v)*taper(x)**.8)})
  if(gap){
    surface(root,paint(inner,.8,0),30,4,(u,v)=>{const x=2*u-1;return face(w*x*.97,lerp(floor(x),mid(x),v),.005)})
    surface(root,paint(0xfffaf4,.25,0),30,3,(u,v)=>{const x=(2*u-1)*.93;return face(w*x,lerp(Math.max(floor(x)+.004,mid(x)-teeth*taper(x)**.7),mid(x)+.002,v),.011+.004*v)})
    if(braces){
      const row=x=>mid(x)-teeth*.52*taper(x)**.7
      curve(root,braces,[-.86,-.6,-.3,0,.3,.6,.86].map(x=>face(w*x,row(x),.02)),.0042)
      for(let j=-4;j<=4;j++){const x=j*.2;ball(root,braces,...face(w*x,row(x),.02),.0105,.0115,.007)}
    }
  }
  band(mid,x=>mid(x)+upper*taper(x)**1.1-bow*Math.exp(-((x/.16)**2)),puff)
  band(x=>floor(x)-lower*taper(x)**.9,floor,puff*1.25)
  if(!gap)stroke(root,line,[-1,-.6,-.2,.2,.6,1].map(x=>face(w*x,mid(x),.008)),()=>.0055,.004)
  return root
}
// Крик вместо обычного рта: губы кольцом, верхние зубы, язык. Лежит по лицу, растёт из своего центра.
export function yell(head,face,{y=-.255,w=.122,h=.112,lips=0xc9626a,inner=0x4a1020,teeth=.036,braces}){
  const centre=new T.Vector3(...face(0,y)),root=head.userData.shout=group(head,...centre.toArray())
  const at=(x,v,out)=>{const [a,b,c]=face(x,y+v,out);return [a,b-centre.y,c-centre.z]}
  // Книзу рот шире: челюсть отвисла.
  const edge=(a,k)=>[Math.sin(a)*w*k*(1-.16*Math.cos(a)),Math.cos(a)*h*k]
  surface(root,paint(inner,.8,0),36,5,(u,v)=>{const [x,b]=edge(u*2*pi,v*1.02);return at(x,b,.012)})
  surface(root,paint(0xe0566a,.5,0),20,6,(u,v)=>{const a=(u*2-1),top=-h*(.28+.1*a*a),low=-h*.93*Math.sqrt(1-(a*.66)**2),b=lerp(low,top,v);return at(a*w*.7,b,.016+.016*Math.sin(pi*v)*Math.sqrt(1-a*a))})
  surface(root,paint(0xfffaf4,.25,0),20,3,(u,v)=>{const a=u*2-1,x=a*w*.72,top=h*.99*Math.sqrt(1-(a*.8)**2);return at(x,lerp(top-teeth*(1-.45*a*a),top,v),.02)})
  if(braces)for(let j=-2;j<=2;j++){const a=j*.36,top=h*.99*Math.sqrt(1-(a*.8)**2);ball(root,braces,...at(a*w*.72,top-teeth*.5,.027),.0095,.0105,.006)}
  surface(root,paint(lips,.42,0),44,8,(u,v)=>{const b=v*pi,[x,c]=edge(u*2*pi,1.13-.17*Math.cos(b));return at(x,c,.004+.03*Math.sin(b))})
  root.visible=false
  return root
}
// Ухо: раковина с завитком.
export function ear(head,skin,s,x,y,z,size=1){
  const g=group(head,s*x,y,z);g.rotation.set(0,s*.3,-s*.16);g.scale.setScalar(size)
  ball(g,skin,0,0,0,.052,.118,.082)
  const rim=curve(g,skin,[[s*.012,-.05,.07],[s*.03,.04,.082],[s*.032,.105,.03],[s*.026,.09,-.045],[s*.02,.0,-.075],[s*.016,-.08,-.03],[s*.012,-.112,.02]],.021)
  ball(g,new T.Color(typeof skin==='number'?skin:0xd99a7a).multiply(new T.Color(.9,.68,.62)).getHex(),s*.034,-.004,.022,.02,.062,.036)
  return rim
}
