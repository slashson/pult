// Настя: длинные тёмные волосы со светлыми прядями, чёрный пуховик, змея и доберман на руках и ногти, которыми она бьёт.
import {T,pi,group,mesh,ball,box,tube,hoop,paint,lit,texture,clamp,smooth} from './model.js'
import {curve,surface,mane,eye,brow,nose,mouth,blush,yell} from './sculpt.js'
import {fuse} from './kit.js'
import {limb} from './body.js'
import {shell,last,bust,bump} from './vykroyka.js'

export const skin=0xf3b896
// Песочные часы: узкие плечи под пышными рукавами, видна шея, голова крупнее.
export const figure={shoulder:[.375,.68],hips:.17,head:[1.5,.96],neck:.112,arm:.55,hand:.74,finger:1.08,slim:.88,shoe:.94,crouch:.4,skin}
const lerp=T.MathUtils.lerp
const ink=0x15131c,down=paint(0x2a2836,.5,.07),fold=paint(0x1b1a23,.7,.04),leather=paint(0x1d1a22,.24,.2),steel=paint(0xdfe4ee,.2,.8)
// Тёмно-русые корни, медовые пряди у лица, каштановые концы.
const root=0x4a3222,brown=0x6a4630,chestnut=0x4c2c22,bronde=0x9c7347,gold=0xc99a5f,wheat=0xe0bb80
const gloss=paint(0xcb5f6b,.16,.04),welt=paint(0xe6bf52,.6,.03)
export const chips=[0xff2d6f,0xff7fa8,0xfff0f4]

// Лицо сердечком: большие глаза, мягкие щёки, маленький подбородок.
function portrait(head){
  const face=head.userData.face=bust(head,skin,[
    [-.6,0,0,.14],[-.588,.075,.075,.14],[-.545,.142,.145,.13],[-.46,.24,.255,.094],[-.35,.338,.355,.057],[-.21,.422,.43,.024],
    [-.05,.458,.47,0],[.1,.466,.484,0],[.25,.45,.468,0],[.38,.402,.42,0],[.48,.322,.336,0],[.55,.21,.22,0],[.585,.1,.1,0],[.592,0,0,0]
  ],(x,y)=>.04*bump(Math.abs(x),y,.235,-.2,.13,.12)-.024*bump(Math.abs(x),y,.2,.02,.12,.09)+.028*bump(x,y,0,-.52,.09,.07)+.012*bump(x,y,0,.2,.2,.12))
  head.userData.eyes=[]
  for(const s of [-1,1]){
    head.userData.eyes.push(eye(head,face,s,{x:.198,y:.012,turn:.42,w:.142,h:.122,open:.6,low:.62,tilt:.2,skin,lid:0xc07f77,iris:0x7fa6c4,size:.08,lash:.021,wing:.055}))
    // Густые тёмные брови, обе одинаковые.
    brow(head,face,s,{col:0x38241d,from:[.078,.176],peak:[.265,.24],to:[.385,.166],thick:.036,depth:.022})
    blush(head,face,s,0xe8705f,{x:.29,y:-.15,w:.14,h:.1,power:.5})
  }
  const {tip}=nose(head,face,skin,{top:.03,end:-.165,tip:.092,wide:.066,bridge:.018,round:.045,lift:.03})
  // Ровная улыбка с закрытым ртом: уголки на одной высоте. Наклон (tilt) издалека выглядит как перекошенный рот.
  const smile=mouth(head,face,{y:-.305,w:.15,curve:.06,upper:.034,lower:.05,bow:.014,lips:gloss,line:0x74323a,puff:.032})
  yell(head,face,{y:-.31,w:.125,h:.115,lips:gloss})
  // Пирсинг: ноздря и под губой.
  ball(head,steel,tip[0]+.054,tip[1]+.0,tip[2]-.05,.0135);ball(smile,steel,...face(.045,-.395,.012),.014)
  hair(head)
  return smile
}
// Пышная копна с пробором: чёлка шторкой, у шеи волна внутрь, к концам колокол. Волны соседних прядей идут вместе, поэтому читаются крупно.
function hair(head){
  const m=mane(),part=.05,plain=[root,brown,brown,chestnut],face=[bronde,wheat,wheat,gold,bronde],mix=[root,bronde,bronde,gold,brown],deep=[root,root,chestnut]
  m.cap((u,v)=>{
    const a=(u-.5)*2*pi,c=Math.cos(a),front=Math.max(0,c),end=2.15-1.28*front**.7,t=(1-v)*end,r=Math.sin(t)**.8
    return [.51*r*Math.sin(a),.06+.585*Math.cos(t),-.04+.53*r*c]
  },[root,brown])
  for(const s of [-1,1]){
    // Чёлка шторкой закрывает углы лба: лицо выходит сердечком.
    m.lock({points:[[part-s*.01,.6,.22],[part+s*.1,.585,.43],[s*.31,.43,.5],[s*.475,.17,.42],[s*.53,-.08,.33],[s*.505,-.32,.31],[s*.53,-.54,.29]],r:.105,flat:.42,colors:[root,bronde,wheat,wheat,gold],rings:32,sides:12,tip:.05,curl:.02,turns:1})
    for(let j=0;j<6;j++){
      const t=j/5,out=.05*(j%2)
      m.lock({points:[
        [part+s*.01,.6-.015*t,.12-.34*t],[part+s*(.19+.02*t),.63,.25-.42*t],[s*(.44+.03*t),.42+.04*t,.3-.45*t],
        [s*(.545+.03*t),.08,.17-.36*t],[s*(.54+.04*t),-.25,.06-.34*t],[s*(.5+.05*t+out),-.55,-.08-.3*t],[s*(.5+.05*t+out),-.84-.05*(j%3),-.2-.26*t],[s*(.52+.05*t+out),-1.03-.06*(j%3),-.27-.24*t]
      ],r:.125+.02*(j%2),flat:.52,colors:j<2?face:j<4?mix:j%2?plain:deep,curl:.07,turns:1.55,phase:.5+t*.7,rings:40,sides:12,tip:.2})
    }
  }
  for(let layer=0;layer<2;layer++)for(let j=0;j<8;j++){
    const a=pi*(.6+.8*(j+.5*layer)/7.5),x=Math.sin(a),z=Math.cos(a),k=layer?1.05:.95,low=.055*((j+layer)%3)
    m.lock({points:[[.02+.12*x,.61,-.06+.14*z],[.43*x*k,.5,.43*z*k-.05],[.57*x*k,.17,.56*z*k-.05],[.575*x*k,-.24,.54*z*k-.05],[.58*x*k,-.56,.52*z*k-.06],[.66*x*k,-.88-low,.59*z*k-.07],[.71*x*k,-1.1-low,.62*z*k-.07]],
      r:.17,flat:.46,colors:layer&&j%3===1?[root,brown,bronde,gold,brown]:layer?plain:deep,curl:.07,turns:1.55,phase:1.2+j*.22+layer*.5,rings:40,sides:12,tip:.3})
  }
  // Подложка сзади: между прядями не видно просветов.
  m.cap((u,v)=>{const a=pi*(.44+1.12*u),y=lerp(-.93+.06*Math.sin(u*31),.3,v),k=.5+.05*Math.cos((y+.9)*3.6)+.02*Math.sin(u*31);return [k*Math.sin(a)*1.02,y,k*Math.cos(a)-.05]},[root,root,chestnut],60,18)
  m.build(head)
}
export function outfit(waist,head,side,color){
  const smile=portrait(head)
  // Чокер на шее.
  const strap=shell(waist,ink,[[.9,.114,.114,.03],[.912,.119,.119,.032],[.94,.119,.12,.037],[.952,.113,.114,.039]],{n:28,m:4});hoop(waist,steel,...strap.point(0,.922,.02),.026,.008)
  // Короткий дутый бомбер: пышный на груди, к талии собран резинкой. Складки идут от резинки вверх.
  const pleat=(a,y)=>1+.03*Math.sin(11*a+1)*(1-smooth((y-.16)/.26))+.022*Math.sin(7*a)*Math.exp(-(((y-.46)/.05)**2))-.02*Math.exp(-(((y-.44)/.035)**2))
  const {cloth,on:coat}=shell(waist,down,[[.13,.27,.225],[.15,.325,.27,.005],[.2,.385,.325,.012],[.3,.425,.365,.02],[.44,.44,.375,.03],[.56,.435,.36,.03],[.66,.4,.315,.015],[.745,.325,.255,0],[.8,.245,.21,-.01],[.83,.2,.18,-.01]],{n:72,m:34,fold:pleat})
  const band=(rows,fold)=>shell(waist,ribs(),rows,{n:48,m:6,fold})
  band([[.03,.262,.222],[.05,.282,.24],[.1,.288,.246],[.15,.282,.24],[.17,.262,.222]])
  // Воротник стойкой, чуть распахнут спереди.
  band([[.77,.215,.19,-.01],[.82,.205,.185,-.012],[.86,.212,.195,-.02],[.885,.226,.208,-.028],[.89,.2,.18,-.028]],a=>1)
  for(const s of [-1,1]){
    curve(waist,fold,[coat(s*.19,.37,.006),coat(s*.27,.27,.008)],.014);curve(waist,steel,[coat(s*.196,.368,.016),coat(s*.264,.278,.018)],.005)
  }
  curve(waist,fold,[coat(0,.14,.004),coat(0,.3,.005),coat(0,.5,.005),coat(0,.7,.004),coat(0,.82,.004)],.024)
  curve(waist,steel,[coat(0,.14,.022),coat(0,.3,.023),coat(0,.5,.023),coat(0,.7,.022),coat(0,.82,.02)],.0075)
  box(waist,steel,...coat(0,.79,.05),.026,.075,.014,.005)
  // Кожаная юбка колоколом с мягкими складками, подол качается.
  const wave=(a,y)=>1+.055*Math.sin(9*a+.6)*smooth((.0-y)/.34)
  const skirt=shell(waist,leather,[[-.36,.5,.43],[-.35,.512,.44],[-.27,.475,.41],[-.14,.415,.355],[-.03,.34,.29],[.06,.277,.236]],{n:64,m:12,fold:wave})
  skirt.cloth.userData.soft=[-.12,-1]
  tube(waist,lit(color),0,.045,0,.302,.03,.302).scale.z=.853
  shell(waist,ink,[[-.2,.05,.06],[-.17,.16,.15],[-.08,.26,.21],[.04,.262,.222]],{n:28,m:8}) // под юбкой чёрные шорты: на высоком ударе ногой всё закрыто
  skirts.set(waist.parent,drape(waist,skirt.cloth,64,12,hardware(waist,coat,skirt)))
  badge(waist,coat,side)
  return {smile}
}
// Юбка ложится по бёдрам: там, где нога вышла за ткань, ткань отходит наружу вместе с ней, соседние точки тянутся следом. Без этого бедро торчит сквозь кожу.
const skirts=new WeakMap(),D=new T.Vector3(),turned=new T.Matrix4()
function drape(waist,cloth,n,m,metal){
  const {position}=cloth.geometry.attributes,out=position.array,rest=out.slice(),count=position.count,row=n+1,thighs=[],push=new Float32Array(count),even=new Float32Array(count)
  // Направление от оси наружу, расстояние до неё и насколько точка свободна: у пояса ткань закреплена.
  const far=new Float32Array(count),ex=new Float32Array(count),ez=new Float32Array(count),free=new Float32Array(count)
  for(let k=0;k<count;k++){const x=rest[3*k],z=rest[3*k+2];far[k]=Math.hypot(x,z);ex[k]=x/far[k];ez[k]=z/far[k];free[k]=smooth((.095-rest[3*k+1])/.09)}
  // Цепочки и пряжка висят на ткани и отходят вместе с ней: для каждой точки помним место на развёртке.
  const hung=metal.map(({geometry})=>{
    const q=geometry.attributes.position,at=q.array.slice(),cell=new Uint16Array(q.count),part=new Float32Array(q.count),span=new Float32Array(q.count)
    for(let k=0;k<q.count;k++){
      const x=at[3*k],z=at[3*k+2],u=((Math.atan2(x,z)/(2*pi)+1)%1)*n,v=clamp((rest[1]-at[3*k+1])/(rest[1]-rest[3*count-2]))*m
      cell[k]=Math.min(m,Math.round(v))*row+Math.floor(u);part[k]=u%1;span[k]=1/Math.hypot(x,z)
    }
    return {q,at,cell,part,span}
  })
  return (leg,a,b)=>{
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
        const need=lerp(.228,.17,clamp(along/long*1.5)),A=qx*qx+qy*qy+qz*qz,B=wx*qx+wy*qy+wz*qz,q=B*B-A*(wx*wx+wy*wy+wz*wz-need*need)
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
  }
}
// Металл и швы: цепочка на юбке, пряжка, строчки на бомбере. Всё неподвижное, поэтому склеено по материалам.
const chain=new T.TorusGeometry(.0205,.0068,5,12),stud=new T.SphereGeometry(.0155,8,6)
function hardware(waist,coat,skirt){
  for(const s of [-1,1])curve(waist,fold,[coat(s*.3,.73,.004),coat(s*.37,.62,.005),coat(s*.41,.48,.004)],.008) // шов рукава
  const root=group(waist)
  // Две цепочки от пояса к бедру: звенья через одно повёрнуты.
  for(const [n,from,to,sag] of [[12,-1.15,.06,.17],[10,-1.05,-.1,.085]])for(let j=0;j<=n;j++){
    const u=j/n,a=lerp(from,to,u),ring=mesh(root,chain,steel,...skirt.point(a,-.035-4*sag*u*(1-u),.02));ring.rotation.set(j%2?1.3:0,a+(j%2?.5:0),.5-u)
  }
  // Клёпки и пряжка на поясе юбки.
  for(let j=0;j<9;j++)if(j!==5)mesh(root,stud,steel,...skirt.point(-1.15+j*.29,-.02,.006))
  const plate=group(root,...skirt.point(.3,-.02,.016));plate.rotation.y=.3
  for(const [x,y,w,h] of [[0,.026,.1,.014],[0,-.026,.1,.014],[-.045,0,.014,.06],[.045,0,.014,.06],[.012,0,.06,.01]])box(plate,steel,x,y,0,w,h,.018)
  fuse(root);const metal=[];root.traverse(o=>{if(o.isMesh)metal.push(o)});return metal
}
// Бейдж с работы: по нему понятно, откуда у неё сканер. У второго игрока боец зеркальный, поэтому рисунок переворачиваем.
let tagged
const frame=new T.MeshStandardMaterial({color:0xdfe4ee,roughness:.25,metalness:.7,side:T.DoubleSide})
function badge(waist,coat,side){
  tagged??=new T.MeshStandardMaterial({roughness:.85,side:T.DoubleSide,map:texture((c,w,h)=>{
    c.fillStyle='#ffd21a';c.fillRect(0,0,w,h);c.fillStyle='#d3141c';c.fillRect(0,0,w,h*.46);c.textAlign='center';c.textBaseline='middle'
    c.fillStyle='#fff';c.font='900 '+h*.36+'px Arial';c.fillText('NETTO',w/2,h*.25,w*.86);c.fillStyle='#1b1a23';c.font='800 '+h*.3+'px Arial';c.fillText('Анастейша',w/2,h*.74,w*.9)
  },320,160)})
  const g=group(waist),[x0,x1,y0,y1]=[-.3,-.075,.5,.615]
  surface(g,tagged,8,4,(u,v)=>coat(lerp(x0,x1,side?1-u:u),lerp(y0,y1,v),.02))
  surface(g,frame,8,4,(u,v)=>coat(lerp(x0-.01,x1+.01,u),lerp(y0-.01,y1+.01,v),.012))
}

// Трикотажная резинка: вертикальные рубчики.
let ribbed
const ribs=()=>ribbed??=new T.MeshStandardMaterial({roughness:.9,side:T.DoubleSide,map:texture((c,w,h)=>{
  c.fillStyle='#24222c';c.fillRect(0,0,w,h)
  for(let j=0;j<w;j+=8){c.fillStyle='#121118';c.fillRect(j,0,3,h);c.fillStyle='#35323f';c.fillRect(j+4,0,2,h)}
  c.fillStyle='#d9dbe6';c.fillRect(0,h*.3,w,h*.13);c.fillRect(0,h*.57,w,h*.13) // две светлые полоски: край куртки читается на тёмном
},512,32)})
// Рисунки на предплечьях: справа змея головой к кисти, слева доберман в ошейнике с шипами.
const inks={}
function tattoo(kind){
  return inks[kind]??=new T.MeshStandardMaterial({roughness:.6,transparent:true,depthWrite:false,map:texture((c,w,h)=>{
    c.lineCap=c.lineJoin='round'
    for(const at of [w/6,w/2,w*5/6]){ // три раза по кругу: одна всегда смотрит на зрителя
      c.save();c.translate(at,0)
      if(kind==='snake'){
        const wave=y=>Math.sin(y/h*pi*4.4)*78*(1-.35*y/h)
        const body=(col,t)=>{c.strokeStyle=col;for(let y=14;y<h*.8;y+=5){c.lineWidth=t*(.35+.65*Math.min(1,y/h*2.4));c.beginPath();c.moveTo(wave(y),y);c.lineTo(wave(y+6),y+6);c.stroke()}}
        body('#262732',50);body('#8d7d7c',36)
        c.strokeStyle='#262732';c.lineWidth=4
        for(let y=70;y<h*.8;y+=17){c.beginPath();c.moveTo(wave(y)-17,y-7);c.lineTo(wave(y),y+7);c.lineTo(wave(y)+17,y-7);c.stroke()}
        const x=wave(h*.8),y=h*.84
        c.fillStyle='#262732';c.beginPath();c.ellipse(x,y,33,46,0,0,2*pi);c.fill()
        c.fillStyle='#a5928f';for(const s of [-1,1]){c.beginPath();c.ellipse(x+s*13,y,7,14,s*.3,0,2*pi);c.fill()}
        c.beginPath();c.moveTo(x,y+44);c.lineTo(x,y+62);c.lineTo(x-9,y+74);c.moveTo(x,y+62);c.lineTo(x+9,y+74);c.stroke()
      }else{
        c.fillStyle='#24252f'
        c.fill(new Path2D('M-84 60 Q-70 100 -52 130 Q0 108 52 130 Q70 100 84 60 Q102 130 88 200 Q92 270 66 330 L104 372 L62 366 L52 410 L28 380 L6 470 L-22 382 L-50 412 L-60 366 L-104 372 L-66 330 Q-92 270 -88 200 Q-102 130 -84 60Z'))
        c.fillStyle='#6f6467';for(const s of [-1,1]){c.beginPath();c.ellipse(s*72,122,9,30,s*-.25,0,2*pi);c.fill();c.beginPath();c.ellipse(s*32,166,12,8,s*.4,0,2*pi);c.fill()}
        c.beginPath();c.ellipse(0,262,40,54,0,0,2*pi);c.fill()
        c.fillStyle='#15151c';c.beginPath();c.ellipse(0,240,21,14,0,0,2*pi);c.fill();c.fillRect(-28,282,56,6)
        c.fillStyle='#ff2f3f';for(const s of [-1,1]){c.beginPath();c.ellipse(s*42,190,11,8,s*.3,0,2*pi);c.fill()}
        c.strokeStyle='#c9bcbc';c.lineWidth=6;c.beginPath();c.moveTo(-66,322);c.quadraticCurveTo(0,352,66,322);c.stroke()
      }
      c.restore()
    }
  },1024,512)})
}
// Рука гнётся целиком. Рукав дутый, валиками, собран резинкой ниже локтя, рисунок на предплечье.
export function arm(body,s){
  const roll=[[-.24,.12],[-.06,.15],[.02,.186],[.09,.2],[.15,.178],[.2,.196],[.26,.198],[.31,.17],[.36,.186],[.4,.176],[.44,.125]]
  const bend=limb(body,{r:[[-.24,.1],[0,.12],[.3,.104],[.5,.088],[.61,.095],[.76,.08],[.9,.063],[1,.062]],sides:24,parts:[{from:.36,mat:skin},{from:.53,to:.9,mat:tattoo(s>0?'snake':'dog'),out:.004},
    {to:.17,mat:down,r:roll},{from:.13,to:.33,mat:down,r:roll},{from:.29,to:.44,mat:down,r:roll},{from:.42,to:.505,mat:ribs(),r:[[.42,.108],[.435,.123],[.48,.119],[.505,.104]],out:.01}]})
  const cuff=group(body),wrist=group(body);pocket(cuff);bend.at(.18,cuff);bend.at(.89,wrist)
  hoop(wrist,steel,0,0,0,.075,.0095).rotation.x=pi/2;hoop(wrist,steel,0,.03,0,.078,.006).rotation.x=pi/2+.12
  return bend
}
// Карман на рукаве, как у лётных бомберов, с красной ленточкой на молнии. Смотрит на зрителя: рукав вокруг оси не крутится.
const ribbon=paint(0xe2262e,.6,.02)
function pocket(cuff){
  const g=group(cuff,0,0,.212);g.rotation.x=.04
  box(g,fold,0,0,0,.15,.13,.018,.008);box(g,steel,0,.052,.012,.13,.012,.012);box(g,steel,-.055,.03,.016,.014,.04,.012,.004)
  box(g,ribbon,-.055,-.035,.02,.034,.11,.008,.003);box(g,0xffffff,-.055,-.035,.0245,.008,.08,.003)
}
// Плотные колготки в сетку со стразами.
let mesh1
const tights=()=>mesh1??=new T.MeshStandardMaterial({roughness:.5,map:texture((c,w,h)=>{
  c.fillStyle='#6b4547';c.fillRect(0,0,w,h);c.strokeStyle='#1d141b';c.lineWidth=3
  for(let j=-h;j<w+h;j+=22){c.beginPath();c.moveTo(j,0);c.lineTo(j+h,h);c.moveTo(j+h,0);c.lineTo(j,h);c.stroke()}
  c.fillStyle='#fff';for(let j=0;j<150;j++){c.beginPath();c.arc(j*97%w,j*53%h,2.6,0,2*pi);c.fill()}
},512,512)})
// Нога: полное бедро в шортах, узкое колено, высокий ботинок с ремнями.
export function leg(body){
  const shaft=[[.6,.128],[.612,.15],[.64,.158,.156,-.006],[.72,.156,.152,-.014],[.84,.132,.13,-.006],[.92,.134],[1,.142]]
  const bend=limb(body,{r:[[-.2,.13],[-.06,.17],[.08,.19],[.24,.176],[.42,.128],[.5,.118,.114,.012],[.62,.128,.126,-.012],[1,.1]],sides:24,parts:[{from:-.02,to:.64,mat:tights(),tile:[1,.72]},{to:.2,mat:ink,out:.006},{from:.605,mat:leather,r:shaft,out:.008},
    ...[.665,.77,.875].map(v=>({from:v-.017,to:v+.017,mat:ink,r:shaft,out:.016}))]})
  for(const [v,z] of [[.665,.176],[.77,.162],[.875,.15]]){
    const g=group(body),plate=group(g,.03,0,z+.012);plate.rotation.y=.16
    for(const [x,h,w,q] of [[0,.028,.08,.013],[0,-.028,.08,.013],[-.036,0,.013,.06],[.036,0,.013,.06]])box(plate,steel,x,h,0,w,q,.018,.004)
    box(plate,steel,.01,0,.004,.05,.009,.014,.003);bend.at(v,g)
  }
  const skirt=skirts.get(body),n=skirt?(skirt.legs=(skirt.legs??-1)+1):0
  return (a,b,d,c)=>{bend(a,b,d,c);skirt?.(n,a,b)}
}
// Ботинок на толстой платформе: круглый носок, жёлтая строчка, протектор.
export function shoe(root){
  last(root,ink,[[0,.03,.33,.185],[.015,.035,.365,.205],[.06,.04,.378,.212],[.13,.045,.372,.208],[.155,.045,.36,.2]],{n:48,m:12})
  last(root,welt,[[.142,.045,.366,.204],[.15,.045,.374,.21],[.162,.045,.374,.21],[.17,.045,.362,.2]],{n:48,m:4})
  const upper=last(root,leather,[[.15,.045,.35,.19],[.19,.047,.358,.196],[.25,.035,.335,.193],[.31,-.005,.275,.178],[.36,-.05,.21,.168],[.41,-.075,.165,.152],[.45,-.08,.12,.115],[.465,-.08,.05,.05]],{n:48,m:22})
  for(let j=0;j<4;j++){const y=.27+j*.037;curve(root,welt,[-.95,-.5,0,.5,.95].map(a=>upper(a,y+.012*Math.cos(a*1.6),.007)),.0095)}
  for(let j=0;j<7;j++)box(root,ink,-.26+j*.1,.022,0,.055,.044,.425,.012)
}

// Маникюр. Ноготь — миндаль: у корня светлый, к кончику горячий розовый, чуть загнут. Вся форма в одной сетке, цвет в вершинах.
let almond,lacquer
function talon(){
  if(almond)return almond
  const rows=[[0,0],[.03,-.012],[.043,.02],[.045,.07],[.04,.12],[.028,.17],[.013,.21],[0,.228]],geo=new T.LatheGeometry(rows.map(([w,y])=>new T.Vector2(w,y)),14),{position}=geo.attributes,col=[],a=new T.Color(0xffb3cb),b=new T.Color(0xff1e63),c=new T.Color()
  for(let j=0;j<position.count;j++){
    const w=position.getX(j),u=position.getY(j),d=position.getZ(j)
    position.setXYZ(j,u,w-1.1*u*u,d*.62);c.copy(a).lerp(b,smooth((u-.0)/.1)).toArray(col,j*3)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.computeVertexNormals();return almond=geo
}
// Ногти на кулаке. grow(1) — обычные, больше — когти для удара: длинные и чуть толще.
// Пилка: достаёт, когда стоять скучно.
export function file(hand){
  const g=group(hand.userData.pose.flesh,.1,.02,.24);g.rotation.set(0,-.2,.3);g.visible=false
  box(g,paint(0xffd21a,.5,.05),.3,0,0,.62,.085,.018,.008);box(g,paint(0xd3141c,.5,.05),.3,0,.0,.56,.05,.024,.008);return g
}
export function nails(hand){
  lacquer??=new T.MeshStandardMaterial({vertexColors:true,roughness:.1,metalness:.08,emissive:0xff1450,emissiveIntensity:.22,side:T.DoubleSide})
  const root=group(hand.userData.pose.flesh),list=[]
  for(let j=0;j<4;j++){
    const nail=group(root,.185,.125-j*.084,.1-Math.abs(j-1.5)*.015);mesh(nail,talon(),lacquer,0,0,0)
    nail.rotation.z=(1.5-j)*.1;list.push(nail)
  }
  const thumb=group(root,.13,-.035,.245);thumb.rotation.set(0,-.35,-.1);mesh(thumb,talon(),lacquer,0,0,0);list.push(thumb)
  // Ногти растут из кончиков пальцев и двигаются вместе с ними.
  list.forEach((nail,j)=>{const tip=hand.userData.tips[j];tip.add(nail);nail.position.set(-.03,0,-.012);nail.rotation.set(-pi/2,0,0);nail.children[0].scale.set(1,.7,1.45)})
  for(const [y,x] of [[.118,.19],[.039,.2]])hoop(root,steel,x,y,-.03,.056,.0125).rotation.y=pi/2-.2
  const grow=size=>{const k=.72+.28*size;for(const n of list)n.scale.set(size,k,k)}
  return grow
}
// Росчерк когтей: четыре полосы, внутри белые, снаружи розовые. Живёт в координатах бойца, мимо лица не проходит.
export function scratches(base){
  const root=group(base),marks=[]
  const strip=(r,long)=>{
    const line=new T.CatmullRomCurve3([-1,-.5,0,.5,1].map(u=>new T.Vector3(.62*u*long,.16*(1-u*u),0))),geo=new T.TubeGeometry(line,18,r,6,false),{position}=geo.attributes
    for(let k=0;k<position.count;k++){
      const x=position.getX(k)/long,w=Math.max(0,1-(x/.66)**2),mid=.16*(1-(x/.62)**2)
      position.setY(k,mid+(position.getY(k)-mid)*w);position.setZ(k,position.getZ(k)*w)
    }
    return geo
  }
  const outer=strip(.058,1),core=strip(.024,.8)
  for(let j=0;j<4;j++){
    const g=group(root,0,(1.5-j)*.2,0);mesh(g,outer,lit(j%2?0xff5f95:0xff1e63),0,0,0);mesh(g,core,lit(0xffe3ec),0,0,.05);marks.push(g)
  }
  // age — секунд с касания, tilt — наклон росчерка, size — размер, long — сколько он держится.
  return (age,tilt,x,y,size=1,long=.26)=>{
    root.visible=age>=0&&age<long
    if(!root.visible)return
    root.position.set(x,y,.72);root.rotation.z=tilt;root.scale.setScalar(size)
    const u=clamp(age/.06),fade=1-smooth((age-long*.4)/(long*.6))
    marks.forEach((m,j)=>{const w=Math.max(.01,fade);m.scale.set(Math.max(.01,u)*(1-.12*Math.abs(j-1.5)),w,w)})
  }
}
// Что остаётся на сопернике после «Я мастер»: три царапины на щеке. Лежат по лицу и гаснут последние полсекунды.
export function clawed(root){
  const g=group(root);g.visible=false
  const red=new T.MeshBasicMaterial({color:new T.Color(0xff1e55).multiplyScalar(1.15),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}),edge=new T.MeshBasicMaterial({color:0x7a1030,transparent:true,depthWrite:false})
  for(let j=0;j<3;j++)for(const [m,r,z] of [[edge,.03,0],[red,.019,.012]]){
    const line=new T.CatmullRomCurve3([0,.25,.5,.75,1].map(u=>{const x=lerp(-.33,-.02,u)+j*.1,y=lerp(.2,-.32,u)-j*.03;return new T.Vector3(x,y,.5*Math.sqrt(Math.max(.05,1-(x/.5)**2))+z)})),geo=new T.TubeGeometry(line,16,r,6,false),{position,uv}=geo.attributes,c=new T.Vector3()
    for(let k=0;k<position.count;k++){const u=uv.getX(k),w=Math.sin(pi*Math.min(1,.04+u*.94))**.6;line.getPointAt(u,c);position.setXYZ(k,c.x+(position.getX(k)-c.x)*w,c.y+(position.getY(k)-c.y)*w,c.z+(position.getZ(k)-c.z)*w)}
    mesh(g,geo,m,0,0,0)
  }
  g.userData.fade=k=>{red.opacity=k;edge.opacity=.85*k}
  return g
}
// Светлый хвост за летящей Лизой: к голове ярче, назад тает.
export function comet(base){
  const o=mesh(base,new T.PlaneGeometry(),new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,map:texture((c,w,h)=>{
    for(let j=0;j<9;j++){
      const y=h*(.12+.76*j/8),from=w*(.05+.38*((j*5)%9)/9),t=h*(.03+.035*((j*4)%5)/5),g=c.createLinearGradient(from,0,w,0);g.addColorStop(0,'#ffb23c00');g.addColorStop(.75,'#ffd987');g.addColorStop(1,'#fff2c800')
      c.fillStyle=g;c.beginPath();c.moveTo(from,y);c.lineTo(w*.85,y-t);c.lineTo(w,y);c.lineTo(w*.85,y+t);c.fill()
    }
  },512,128)}),0,0,0)
  o.visible=false;return o
}
