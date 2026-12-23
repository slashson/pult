// Вовико. Гардероб, портрет и обувь строятся без загрузки фотографий.
import {T,pi,paint,lit,group,mesh,ball,box,tube,link,texture} from './model.js'

const white=0xfffcf4, red=0xca3048, wine=0x861832
const silver=paint(0xceced2,.26,.56), jeans=paint(0x282731,.9), onyx=0x12121a
export const skin=0xe6a57d
let seed=327
function random(){
  seed=seed*16807%2147483647
  return seed/2147483647
}
function cloth(bg,colors,length,count){
  const map=texture((c,w,h)=>{
    c.fillStyle=bg;c.fillRect(0,0,w,h)
    for(let i=0;i<count;i++){
      const x=random()*w,y=random()*h,a=(random()-.5+Math.sin(y*.046+x*.015)*.32)
      const l=random()*length
      c.globalAlpha=.16+random()*.57
      c.strokeStyle=colors[i%colors.length];c.lineWidth=.56+random()*1.7
      c.beginPath();c.moveTo(x,y);c.lineTo(x+a*l,y+l);c.stroke()
    }
  },512,512)
  map.wrapS=map.wrapT=T.RepeatWrapping
  return new T.MeshStandardMaterial({map,roughness:.88})
}
let materials
function fabrics(){
  return materials??={
    coat:cloth('#4f5360',['#171826','#ebedf0','#999eaf','#20212c','#868994'],20,38000),
    hat:cloth('#45434a',['#737173','#222327','#505257','#949599'],4,50000),
    stubble:cloth('#83523a',['#4d3222','#51332b','#e2a982','#bf8260'],10,46000)
  }
}
// Тонкие пряди по краю меха. Один буфер на деталь.
function fur(obj,count,length){
  const geo=obj.geometry,norm=geo.attributes.normal,pos=geo.attributes.position
  const indices=geo.index,triangles=indices?indices.count:pos.count
  const verts=[],colors=[],col=new T.Color()
  const v=new T.Vector3(),n=new T.Vector3(),tmp=new T.Vector3()
  for(let j=0;j<count;j++){
    const k=3*Math.floor(random()*triangles/3)
    const a=random(),b=(1-a)*random()
    v.set(0,0,0);n.set(0,0,0)
    for(let l=0;l<3;l++){
      const ix=indices?indices.getX(k+l):k+l,weight=[a,b,1-a-b][l]
      v.addScaledVector(tmp.fromBufferAttribute(pos,ix),weight)
      n.addScaledVector(tmp.fromBufferAttribute(norm,ix),weight)
    }
    const width=.0025+random()*.0059
    const h=(.38+.62*random())*length
    const u=n.z*width,w=n.x*width
    verts.push(v.x-u,v.y,v.z+w,v.x+u,v.y,v.z-w,v.x+n.x*h,v.y+n.y*h-h*.71,v.z+n.z*h)
    col.set([0xc3c7d0,0x6d7181,0x3c3e4a,0x292a36,0x9ca3af][j%5])
    for(const l of [.36,.36,.925])colors.push(col.r*l,col.g*l,col.b*l)
  }
  const fibers=new T.BufferGeometry()
  fibers.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  fibers.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  mesh(obj,fibers,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),0,0,0)
  return obj
}
function curve(g,col,points,r){
  const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
  return mesh(g,new T.TubeGeometry(path,36,r,12,false),col,0,0,0)
}
function patch(g,w,h,point,material){
  const geo=new T.PlaneGeometry(1,1,w,h)
  const {position,uv}=geo.attributes
  for(let j=0;j<position.count;j++)position.setXYZ(j,...point(uv.getX(j),uv.getY(j)))
  position.needsUpdate=true;geo.computeVertexNormals()
  return mesh(g,geo,material,0,0,0)
}
function cap(head,side){
  const hat=group(head,0,.245,.064)
  const {hat:fabric}=fabrics()
  // Опускаем до козырька только нижний край тульи.
  const crown=new T.SphereGeometry(1,48,20,0,2*pi,0,pi*.54)
  mesh(hat,crown,fabric,0,.041,0).scale.set(.529,.417,.555)
  const visor=(u,v)=>{
    const x=(u-.5)*1.116,depth=Math.sqrt(Math.max(0,1-(2*u-1)**2))
    return [x,.038-.147*(2*u-1)**2-.032*v,.103+depth*(.263+.501*v)]
  }
  const brim=fabric.clone();brim.side=T.DoubleSide
  patch(hat,40,8,visor,brim)
  curve(hat,0x56545a,Array.from({length:31},(_,i)=>visor(i/30,1)),.021)
  curve(hat,0x8c8990,Array.from({length:31},(_,i)=>visor(i/30,.914)),.004)
  const embroidery=texture((c,w,h)=>{
    c.textAlign='center';c.fillStyle='#fffcf3';c.font='900 72px Arial'
    if(side){c.translate(w,0);c.scale(-1,1)}
    c.fillText('What The Fuck',w/2,80,w-10)
    c.fillText('Is Indie Dance?',w/2,158,w-10)
  },640,196)
  const text=new T.MeshBasicMaterial({map:embroidery,transparent:true,side:T.DoubleSide})
  patch(hat,36,9,(u,v)=>{
    const a=(u-.5)*1.38,y=.084+.213*v
    const r=.535*Math.sqrt(1-((y-.041)/.417)**2)
    return [Math.sin(a)*r,y,.005+Math.cos(a)*(r*1.05)]
  },text)
}
function portrait(head,side){
  const {coat,stubble}=fabrics()
  // Два вложенных капюшона, верхний с серебристым ворсом.
  // Срез передней полусферы сохраняет проём для лица даже при повороте.
  function hood(col,y,z,w,h,d,limit){
    const geo=new T.SphereGeometry(1,36,26)
    const p=geo.attributes.position
    for(let i=0;i<p.count;i++)p.setZ(i,Math.min(p.getZ(i),limit))
    geo.computeVertexNormals()
    const obj=mesh(head,geo,col,0,y,z)
    obj.scale.set(w,h,d)
    return obj
  }
  fur(hood(coat,.025,-.199,.689,.712,.646,.414),2700,.067)
  hood(red,-.013,-.086,.576,.637,.573,.41)
  box(head,wine,0,-.339,.133,.924,.52,.163,.08)
  const path=[[-.46,-.612,.15],[-.607,-.185,.173],[-.577,.259,.16],[-.371,.543,.164],[0,.639,.153],
              [.371,.543,.164],[.577,.259,.16],[.607,-.185,.173],[.46,-.612,.15]]
  fur(curve(head,coat,path,.109),3900,.045)
  for(const s of [-1,1]){
    curve(head,red,[[s*.127,-.57,.356],[s*.414,-.417,.274],[s*.503,-.116,.164],[s*.477,.268,.126]],.079)
    curve(head,wine,[[s*.16,-.537,.378],[s*.397,-.355,.339],[s*.471,.167,.224]],.012)
  }
  const eyes=head.userData.eyes=[]
  head=group(head,0,.007,.048)
  ball(head,skin,0,-.004,.041,.455,.531,.455)
  // Контур щетины вдоль челюсти с открытой зоной губ.
  patch(head,64,14,(u,v)=>{
    const a=(u-.5)*3.94,y=-.532+v*(.187+.295*Math.pow(Math.sin(a),2))
    const r=.461*Math.sqrt(Math.max(0,1-((y+.004)/.532)**2))
    return [r*Math.sin(a),y,.042+r*Math.cos(a)]
  },stubble)
  for(const s of [-1,1]){
    const eye=group(head,s*.172,-.026,.456);eye.rotation.y=s*.386;eyes.push(eye)
    ball(eye,white,0,0,0,.132,.076,.031)
    ball(eye,0x59402a,0,.007,.024,.062,.07,.02)
    ball(eye,0x211c22,0,.006,.04,.039,.052,.013)
    ball(eye,lit(0xffffff),-.017,.027,.051,.011)
    const brow=ball(eye,0x5d3928,0,.122,.037,.133,.022,.021)
    brow.rotation.z=s*.143
    const lid=ball(eye,skin,0,.068,.04,.133,.028,.017)
    lid.rotation.z=s*.119
    const moustache=ball(head,stubble,.075*s,-.202,.463,.086,.016,.018)
    moustache.rotation.set(0,s*.175,-s*.13)
  }
  ball(head,skin,0,-.077,.48,.079,.095,.074)
  ball(head,0x904537,0,-.252,.443,.113,.019,.016)
  ball(head,0xda8567,0,-.279,.431,.073,.013,.012)
  cap(head,side)
}
function bottle(hand){
  const glass=paint(0x103184,.15,.31)
  const b=group(hand,0,0,0)
  tube(b,glass,0,-.412,0,.121,.442,.12)
  tube(b,glass,0,-.143,0,.065,.12,.122)
  tube(b,glass,0,.059,0,.057,.329)
  tube(b,glass,0,.216,0,.073,.048)
  tube(b,onyx,0,.242,0,.049,.004)
  ball(b,glass,0,-.626,0,.12,.028,.12)
  return b
}
export function outfit(waist,head,side,color){
  const {coat}=fabrics()
  portrait(head,side)
  box(waist,jeans,0,-.112,0,.907,.338,.656,.134)
  box(waist,white,0,.018,0,1.043,.18,.759,.078)
  fur(box(waist,coat,0,.472,-.06,1.174,.989,.831,.226),2200,.044)
  box(waist,red,0,.527,.323,.618,.874,.168,.083)
  box(waist,wine,0,.531,.417,.023,.852,.018,.009)
  box(waist,silver,0,.801,.437,.046,.09,.028,.012)
  for(const s of [-1,1]){
    fur(curve(waist,coat,[[s*.24,.097,.364],[s*.297,.558,.362],[s*.405,.887,.288]],.121),1500,.045)
    curve(waist,white,[[s*.027,.012,.377],[s*.041,-.137,.387],[s*.057,-.279+s*.032,.391]],.014)
  }
  box(waist,lit(color),0,.085,.418,.47,.036,.014,.006)
}
export function coatLimbs(body,arm,hand){
  const fabric=arm?fabrics().coat:jeans
  const r=arm ? 0.213:.209
  const upper=tube(body,fabric,0,0,0,r,1,r*1.075)
  const lower=tube(body,fabric,0,0,0,r*.946,1,r)
  const joint=ball(body,fabric,0,0,0,r*1.008)
  const start=ball(body,fabric,0,0,0,r*1.079)
  const cuff=tube(body,arm?fabric:onyx,0,0,0,r,.122)
  if(arm){
    fur(upper,780,.062);fur(lower,790,.064);fur(cuff,460,.058)
    hand.userData.prop=bottle(hand)
  }else{
    for(const s of [-1,1])for(let n=0;n<2;n++)
      box(lower,white,-.016+n*.042,-.13,s*r*.978,.019,.481,.013)
  }
  const up=new T.Vector3(0,1,0),delta=new T.Vector3()
  function segment(obj,a,b){
    obj.position.lerpVectors(a,b,.5)
    delta.subVectors(b,a);obj.scale.y=delta.length()
    obj.quaternion.setFromUnitVectors(up,delta.normalize())
  }
  return (a,b,d)=>{
    segment(upper,a,b);segment(lower,b,d)
    joint.position.copy(b);start.position.copy(a)
    cuff.position.lerpVectors(b,d,arm ? 0.797:.853)
    cuff.quaternion.copy(lower.quaternion)
  }
}
// AJ4 Flight Club. Кремовая кожа, шнуровка, сетчатые вставки и окно в подошве.
export function flightClub(g,mirror){
  const sail=0xefe9d9,scarlet=0xe3152a
  box(g,onyx,.084,.049,0,.837,.086,.438,.041)
  box(g,sail,.082,.101,0,.838,.102,.456,.047)
  box(g,onyx,-.087,.122,0,.469,.089,.46,.032)
  box(g,white,.082,.207,0,.808,.158,.454,.077)
  box(g,sail,-.081,.302,0,.466,.304,.432,.099)
  box(g,white,.132,.303,0,.409,.189,.389,.072).rotation.z=-.426
  box(g,onyx,-.291,.373,0,.064,.209,.344,.027).rotation.z=.182
  box(g,sail,.384,.188,0,.224,.098,.444,.048)
  box(g,onyx,-.298,.419,0,.044,.138,.257,.018)
  for(let n=0;n<3;n++)box(g,0x333139,-.322,.443-.031*n,0,.017,.014,.225,.006)
  const tongue=group(g,.157,.429,0);tongue.rotation.z=.342
  box(tongue,white,0,0,0,.061,.302,.29,.025)
  const tag=texture((c,w,h)=>{
    c.fillStyle='#fffef4';c.fillRect(0,0,w,h)
    if(mirror){c.translate(w,0);c.scale(-1,1)}
    c.textAlign='center';c.font='italic 900 48px Arial'
    c.fillStyle='#c51420';c.fillText('Flight',w/2,50,w-6)
    c.fillStyle='#171822';c.fillText('Club',w/2,98,w-6)
  },146,108)
  const logo=mesh(tongue,new T.PlaneGeometry(.204,.132),new T.MeshBasicMaterial({map:tag}),.032,.068,0)
  logo.rotation.y=pi/2
  for(let n=0;n<4;n++){
    const lace=box(g,white,.185+n*.044,.423-.026*n,0,.031,.029,.307,.012)
    lace.rotation.y=n%2 ? 0.102:-.102
  }
  for(const s of [-1,1]){
    box(g,0x64666a,-.153,.111,s*.23,.205,.048,.013,.006)
    box(g,0xcacccd,-.153,.111,s*.237,.182,.033,.011,.005)
    box(g,0x918b82,.068,.261,s*.216,.202,.107,.013)
    for(let n=0;n<6;n++)box(g,white,-.016+n*.033,.26,s*.226,.012,.103,.009).rotation.z=-.179
    for(let n=0;n<3;n++)box(g,white,.068,.228+n*.032,s*.229,.192,.012,.009)
    link(g,onyx,[-.17,.169,s*.221],[.041,.381,s*.207],.026)
    link(g,onyx,[-.17,.169,s*.221],[-.103,.374,s*.217],.026)
    box(g,onyx,-.022,.374,s*.212,.176,.056,.031,.013)
    box(g,onyx,.25,.273,s*.195,.08,.063,.041,.016).rotation.z=-.42
    for(let n=0;n<3;n++)ball(g,0x4c4947,-.065+n*.046,.374,s*.23,.009)
    box(g,onyx,-.026,.452,s*.129,.149,.032,.138,.015)
    box(g,scarlet,.291,.031,s*.213,.105,.023,.014)
  }
}
