// Альбина: белый защитный комбинезон с капюшоном, голубые перчатки и бахилы, маска под подбородком и баночки с химией на поясе.
import {T,pi,group,mesh,ball,box,tube,paint,lit,texture,clamp,smooth} from './model.js'
import {curve,surface,shape,dice,mane,eye,arch,moods,nose,mouth,blush,yell} from './sculpt.js'
import {skull,limb,boot} from './body.js'
import {brews,jar} from './kabany.js'

export const skin=0xf9c5a9,glove=0x2f9fe0
const lerp=T.MathUtils.lerp
const seam=paint(0xcfd6e0,.8,.02),piping=paint(0x4aa9e6,.6,.02),pad=paint(0xc3d3e4,.85,.02),tape=paint(0xffffff,.7,.02),net=paint(0x6cc3ee,.7,.02),strap=paint(0x2a2f3a,.6,.1),mask=paint(0xfdfdfb,.82,.01)
// Нетканый материал: мелкие заломы видны только рельефом.
let cloth
function suit(){
  if(cloth)return cloth
  const rand=dice(63),map=texture((c,w,h)=>{
    c.fillStyle='#808080';c.fillRect(0,0,w,h);c.lineCap='round'
    for(let j=0;j<90;j++){
      const x=rand()*w,y=rand()*h,a=rand()*7,l=40+rand()*130,k=rand()>.5?255:0
      for(const [dx,dy] of [[0,0],[w,0],[-w,0],[0,h],[0,-h]]){
        c.strokeStyle=`rgba(${k},${k},${k},.09)`;c.lineWidth=5+j%5*5
        c.beginPath();c.moveTo(x+dx,y+dy);c.lineTo(x+dx+Math.cos(a)*l,y+dy+Math.sin(a)*l);c.stroke()
      }
    }
  },512,512)
  map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.NoColorSpace
  return cloth=new T.MeshStandardMaterial({color:0xe6ebf2,roughness:.82,metalness:.02,bumpMap:map,bumpScale:3,side:T.DoubleSide})
}

function portrait(head){
  // Лицо слеплено по пяти фото: мягкий овал, полные щёки, к подбородку сужается, подбородок маленький и круглый.
  const face=skull(head,skin,[
    [-.565,0,0,.12],[-.553,.085,.1,.12],[-.51,.175,.2,.105],[-.425,.268,.3,.072],
    [-.29,.372,.398,.036],[-.13,.43,.452,.006],[.05,.438,.466],[.2,.432,.458],
    [.32,.41,.424],[.43,.356,.356],[.515,.27,.26],[.566,.174,.177],[.583,0,0]
  ],{cheek:.9,apple:1.35,socket:.85,brow:.25,chin:.85,muzzle:1.2,jaw:.3,temple:.5})
  head.userData.eyes=[]
  const lips=0xcf6b74,E={x:.183,y:.006,w:.121,h:.096,open:.66,low:.56,tilt:.2}
  for(const s of [-1,1]){
    // Тёплые карие глаза, внешний угол выше, длинные загнутые ресницы веером.
    const whole=eye(head,face,s,{...E,skin,melt:true,lid:0xdc9684,iris:0x7a4520,size:.073,lash:.0135,wing:.018})
    head.userData.eyes.push(whole)
    for(const [a,long] of [[-.32,.03],[.02,.036],[.32,.043],[.58,.05],[.82,.052]]){
      const x=s*a*E.w*1.02,y=E.tilt*E.h*a+E.h*E.open*(1-Math.abs(a)**2.3),z=.036*Math.sqrt(1-a*a*.8)+.012,out=s*(.12+a*.75)*long
      const hair=mesh(whole.children[0],new T.ConeGeometry(.0062,long,6),0x1d1620,x+out*.5,y+long*.42,z+long*.22);hair.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(out,long*.85,long*.45).normalize())
    }
    // Светло-русые брови: у переносицы низко, к виску поднимаются и сходят на нет.
    arch(head,face,s,{col:0x8a6048,from:[.088,.158],peak:[.225,.202],to:[.342,.158],thick:.0165})
    blush(head,face,s,0xf27a74,{power:.5,x:.285,y:-.125,w:.16,h:.12})
  }
  // Узкая прямая спинка, мягкий круглый кончик.
  nose(head,face,skin,{top:.07,end:-.158,tip:.084,wide:.068,bridge:.026,round:.041,lift:.006})
  // Главная примета: очень полные губы, верхняя с выемкой, уголки чуть вверх.
  const smile=moods(head,mouth(head,face,{y:-.272,w:.134,curve:.046,upper:.045,lower:.062,bow:.019,lips,line:0x8f3a4c,puff:.031}),
    mouth(head,face,{y:-.252,w:.146,curve:.058,gap:.056,teeth:.044,upper:.038,lower:.05,bow:.015,lips,puff:.032}))
  // Блеск на нижней губе.
  const shine=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.38,depthWrite:false}),calm=smile.children[0]
  for(const [x,w] of [[-.035,.021],[.022,.011]]){const [a,b,c]=face(x,-.301,.042);ball(calm,shine,a,b,c,w,.0062,.004)}
  yell(head,face,{y:-.28,w:.116,h:.11,lips})
  hair(head,face)
  hood(head,face)
  // Маска KN95: в бою спущена под подбородок, к химии поднята на лицо.
  const cup=(root,mid,high,low,w,out)=>{
    const at=(x,v)=>{const [,,z]=face(x*w*.98,mid+(v-.5)*(high+low)*.8),y=mid+lerp(-low,high,v)*(1-.34*x*x)+.02*x*x;return [x*w,y,z+out*(1-Math.abs(x)**1.5)*(.35+.65*Math.sin(pi*clamp(v*.86+.1)))+.022]}
    surface(root,mask,26,12,(u,v)=>at(2*u-1,v))
    curve(root,seam,[-.86,-.5,0,.5,.86].map(x=>{const p=at(x,.93);p[2]+=.006;return p}),.005)
    curve(root,seam,[.04,.3,.6,.96].map(v=>{const p=at(0,v);p[2]+=.004;return p}),.007)
    box(root,seam,...at(0,.86).map((k,j)=>j===2?k+.006:k),.13,.026,.008,.004)
    for(const s of [-1,1])curve(root,tape,[at(s*.97,.76),[s*(w+.035),mid+high*.7,.13],[s*(w+.03),mid+high*.95,-.02]],.01)
  }
  const worn=group(head),glass=new T.MeshStandardMaterial({color:0xa8ecff,roughness:.08,metalness:.1,transparent:true,opacity:.26,depthWrite:false,side:T.DoubleSide})
  // Защитные очки надевает вместе с маской: сразу видно, что сейчас будет химия.
  const lens=(x,v)=>{const X=x*.375,Y=.012+(v-.5)*.27*(1-.3*x**4)-.02*(1-x*x)*Number(v<.5),[,,z]=face(X*.96,Y);return [X,Y,z+.1-.05*x**4+.1*(1-x*x)*clamp(1-1.6*v)]} // снизу оправа ложится поверх маски
  surface(worn,glass,26,10,(u,v)=>lens(2*u-1,v))
  mesh(worn,new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({length:40},(_,j)=>{const a=2*pi*j/40,c=Math.cos(a),q=Math.sin(a);return new T.Vector3(...lens(Math.sign(c)*Math.abs(c)**.45,.5+.5*Math.sign(q)*Math.abs(q)**.45))}),true),90,.019,8,true),piping,0,0,0)
  curve(worn,lit(0xffffff),[lens(-.62,.8),lens(-.46,.84),lens(-.3,.85)],.008)
  const slack=group(head,0,-.41,.05);cup(worn,-.24,.2,.27,.37,.15);worn.visible=false
  // Спущенная висит под подбородком чашкой вперёд.
  cup(slack,-.24,.2,.27,.37,.13);slack.scale.set(.74,.54,.8);slack.rotation.x=.5
  return {smile,wear(on){worn.visible=on;slack.visible=!on;return on}}
}
// Каштановые волосы на прямой пробор: видны из-под шапочки и у щёк, внутри капюшона.
function hair(head,face){
  const dark=[0x4a2e1f,0x6b442b,0x8f5e3a],warm=[0x5c3a26,0x8f5e3a,0xbd8650],curls=mane()
  const edge=[[-.012,.352],[.11,.325],[.222,.258],[.308,.15],[.354,.015],[.362,-.13],[.335,-.28],[.27,-.41]]
  for(const s of [-1,1]){
    for(let j=0;j<4;j++)curls.lock({points:edge.map(([x,y],k)=>{const out=1+j*.055,[a,b,c]=face(s*Math.min(.425,x*out),y+j*.022*(1-k/8),.012-.004*j);return [a,b,c]}),r:.04+.005*j,colors:j%2?warm:dark,flat:.42,curl:.006,turns:3,phase:j,rings:34,tip:.35,root:.7})
    // Тонкая прядка выбилась на щёку.
    curls.lock({points:[[.27,.235],[.352,.1],[.352,-.05],[.318,-.19],[.334,-.3]].map(([x,y])=>face(s*x,y,.03)),r:.011,colors:warm,flat:.6,curl:.01,turns:1.2,rings:26,tip:.05,root:.4})
  }
  curls.build(head).userData.soft=false
}
// Капюшон: край на резинке идёт вокруг лица, над лбом выглядывает голубая шапочка.
function hood(head,face){
  const rim=a=>{
    const s=Math.sin(a),c=Math.cos(a),x=.418*Math.sign(s)*Math.abs(s)**.86,y=-.075+(c>0?.475:.5)*c,[,,z]=face(x*.97,Math.max(-.5,Math.min(.44,y)))
    return [x,y,Math.max(.2,z)+.05+.02*Math.max(0,-c)]
  }
  const back=(a,w)=>{
    const t=lerp(1.12,pi,w),s=Math.sin(t),up=Math.max(0,Math.cos(a))
    return [.62*s*Math.sin(a)*(1+.1*up*Math.abs(Math.sin(a))),-.03+(Math.cos(a)>0?.69:.61)*s*Math.cos(a),-.05+(Math.cos(t)>0?.5:.55)*Math.cos(t)-.02*up*s]
  }
  const at=(u,v)=>{
    const a=(u-.5)*2*pi,k=clamp(v/.24),p=rim(a),q=back(a,clamp((v-.24)/.76)),ripple=.017*Math.sin(a*34)*Math.exp(-(((v-.05)/.07)**2))
    const out=.12*Math.sin(pi*k)*(1-.3*Math.max(0,Math.cos(a)))*(1-.45*Math.max(0,-Math.cos(a)))+ripple,e=smooth(k)*.5+k*.5
    return [lerp(p[0],q[0],e)+out*Math.sin(a),lerp(p[1],q[1],e)+out*Math.cos(a),lerp(p[2],q[2],e)+out*.6]
  }
  const shell=surface(head,suit(),128,30,at);shell.material=suit()
  const loop=(k,r,col,from=-pi,to=pi,n=72)=>mesh(head,new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({length:n},(_,j)=>{const p=rim(lerp(from,to,j/n));return new T.Vector3(p[0]*k,(p[1]+.075)*k-.075,p[2]+.004)}),true),120,r,7,true),col,0,0,0)
  loop(1,.028,piping)
  // Шов по гребню.
  const thread=(points,r,n)=>mesh(head,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),n,r,7),seam,0,0,0)
  thread(Array.from({length:40},(_,j)=>{const p=at(.5,lerp(.05,.93,j/39));return [p[0],p[1]-.003,p[2]]}),.011,90)
  // Клапан выдоха на затылке: резиновое кольцо и крышка с прорезями.
  const vent=group(head,0,-.03,-.6);vent.rotation.x=-pi/2
  mesh(vent,new T.CylinderGeometry(.112,.128,.03,36),seam,0,.004,0);mesh(vent,new T.CylinderGeometry(.09,.1,.05,36),piping,0,.018,0);mesh(vent,new T.TorusGeometry(.09,.012,8,40),piping,0,.042,0).rotation.x=pi/2
  for(let j=0;j<6;j++){const a=j*pi/3,slot=box(vent,tape,.052*Math.cos(a),.044,.052*Math.sin(a),.046,.006,.013,.003);slot.rotation.y=-a}
  ball(vent,tape,0,.044,0,.017,.008,.017)
  // Пелерина: капюшон сзади и с боков спускается в воротник, голой шеи не видно.
  const cape=surface(head,suit(),44,8,(u,v)=>{const a=lerp(.85,2*pi-.85,u),k=smooth(v*1.15),r=lerp(.4,.215,k)+.008*Math.sin(a*13)*Math.sin(pi*v);return [r*1.02*Math.sin(a),lerp(-.47,-.78,v),lerp(-.06,.0,k)+r*Math.cos(a)]}),{uv}=cape.geometry.attributes;for(let j=0;j<uv.count;j++)uv.setXY(j,uv.getX(j)*.7,uv.getY(j)*.16) // рисунок складок не сжат в полоску
  // Резинка капюшона на затылке собрана мелкими складками.
  thread(Array.from({length:97},(_,j)=>{const a=lerp(1.0,2*pi-1.0,j/96),r=.402+.007*Math.sin(j*1.3);return [r*1.03*Math.sin(a),-.478,-.06+r*1.02*Math.cos(a)]}),.015,240)
  // Шапочка: гофрированная полоска внутри края, шире всего надо лбом.
  surface(head,net,90,4,(u,v)=>{
    const a=(u-.5)*3.5,p=rim(a),wide=.02*Math.max(.12,Math.cos(a*.9)),k=1-(v*wide)/.47,w=.008*Math.sin(a*42)
    const x=p[0]*k,y=(p[1]+.075)*k-.075,[,,z]=face(x*.97,y);return [x,y,Math.max(z+.014,p[2]*.35+z*.65)+w*.6]
  }).material.side=T.DoubleSide
}

// Комбинезон свободный, но подпоясан: видно талию.
export const figure={shoulder:[.36,.67],hips:.185,head:[1.52,.9],neck:.115,hand:.8,finger:1.02,shoe:.98,crouch:.2,skin}
export function outfit(waist,head,side,color){
  const {smile,wear}=portrait(head)
  const coat=shape(waist,suit(),[
    [-.39,0,0],[-.38,.22,.19],[-.3,.37,.31],[-.18,.435,.36],[-.04,.37,.305],[.06,.275,.235],[.15,.335,.28],[.25,.385,.315],[.36,.402,.325],
    [.48,.42,.322],[.6,.41,.305],[.69,.36,.272],[.77,.275,.23],[.84,.215,.205],[.92,.205,.2],[.93,0,0]
  ],{mould:(x,y)=>.05*Math.exp(-(((Math.abs(x)-.16)/.14)**2)-(((y-.48)/.13)**2))})
  // Планка и молния, заломы у пояса.
  const front=[.0,.2,.38,.56,.74,.86]
  curve(waist,tape,front.map(y=>coat(.035,y,.006)),.03);curve(waist,seam,front.map(y=>coat(-.012,y,.012)),.0065);curve(waist,seam,front.map(y=>coat(.08,y,.006)),.005)
  box(waist,seam,...coat(-.012,.8,.03),.03,.07,.014,.005)
  for(const s of [-1,1]){
    curve(waist,seam,[coat(s*.33,.62,.002),coat(s*.26,.54,.004),coat(s*.2,.4,.003)],.006)
    curve(waist,seam,[coat(s*.31,.22,.002),coat(s*.22,.18,.005),coat(s*.12,.2,.003)],.006)
    // Голубая лента по швам, как у настоящего защитного комбинезона.
    curve(waist,piping,[.12,.2,.3,.42,.54,.65].map((y,j)=>coat(s*[.2,.255,.285,.295,.3,.29][j],y,.004)),.019)
  }
  // Спина: средний шов, кокетка и большой знак химии, чтобы и сзади было видно, кто это.
  const rear=(x,y,off=0)=>{const [a,b,z]=coat(x,y,off);return [a,b,-z]}
  curve(waist,seam,[.12,.28,.46,.62,.78].map(y=>rear(0,y,.004)),.006)
  curve(waist,piping,[-.34,-.22,-.1,0,.1,.22,.34].map(x=>rear(x,.665-.05*Math.cos(x*4.4),.004)),.014)
  for(const s of [-1,1])curve(waist,seam,[rear(s*.3,.2,.003),rear(s*.2,.17,.006),rear(s*.09,.19,.004)],.006)
  const sign=(k,off,mat)=>surface(waist,mat,14,14,(u,v)=>{const p=(u-.5)*k,q=(v-.5)*k;return rear(-(p-q)*.7071,.43+(p+q)*.7071,off)})
  sign(.31,.007,paint(0x20242c,.7,.02));sign(.262,.011,paint(0xffc21c,.6,.02))
  const flat=(pts,mat)=>surface(waist,mat,1,pts.length-1,(u,v)=>{const [y,w]=pts[Math.round(v*(pts.length-1))];return rear((.5-u)*w,.43+y,.016)})
  flat([[-.082,.15],[-.074,.17],[-.05,.15],[.0,.07],[.02,.045],[.075,.045]],paint(0x20242c,.7,.02));flat([[.075,.08],[.092,.08]],paint(0x20242c,.7,.02))
  // Знак химии на груди и пропуск на прищепке.
  const mark=group(waist,...coat(.2,.54,.024));mark.rotation.set(-.12,.5,pi/4)
  box(mark,0x20242c,0,0,0,.17,.17,.014,.006);box(mark,lit(0xffb300),0,0,.007,.145,.145,.008);const flask=group(mark,0,0,.014);flask.rotation.z=-pi/4
  mesh(flask,new T.CircleGeometry(.043,3),0x20242c,0,-.012,0).rotation.z=pi/2;box(flask,0x20242c,0,.03,0,.024,.045,.002);box(flask,0x20242c,0,.054,0,.044,.012,.002)
  const pass=group(waist,...coat(-.21,.46,.032));pass.rotation.set(-.06,-.5,.05)
  box(pass,0xfdfdfd,0,0,0,.15,.2,.014,.006);box(pass,0x2f7fe0,0,.075,.006,.15,.05,.006);ball(pass,skin,-.03,.012,.007,.026,.032,.006);for(const y of [-.04,-.065])box(pass,0x9aa6b6,0,y,.007,.1,.011,.004);box(pass,strap,0,.115,.004,.04,.04,.02,.004)
  // Пояс цвета игрока, на нём висят баночки.
  tube(waist,lit(color),0,.105,0,.345,.055,.33,40).scale.z=.84
  tube(waist,strap,0,.045,0,.328,.075,.345,40).scale.z=.84
  ;[[-.225,brews[0]],[-.1,brews[3]],[.11,brews[1]],[.225,brews[4]]].forEach(([x,col])=>{
    const {g,tint}=jar(waist,.52),p=coat(x,.0,.06);tint(col);g.position.set(...p);g.rotation.y=x*1.7
    box(waist,strap,p[0],.045,p[2]-.02,.05,.08,.05,.01)
  })
  return {smile,wear}
}
// Широкие рукава на резинке, из-под неё — перчатка.
export function arm(body,s){
  const r=[[-.26,.14],[0,.165],[.14,.163],[.32,.142],[.5,.136],[.64,.176],[.75,.19],[.82,.165],[.86,.112]],cuff=group(body)
  for(let j=0;j<12;j++){const a=j*pi/6;ball(cuff,suit(),Math.cos(a)*.108,0,Math.sin(a)*.108,.024,.05,.024)}
  const bend=limb(body,{r:[...r.slice(0,-1),[.86,.1],[1,.09]],parts:[{to:.85,mat:suit(),r,out:.01,cloth:.018},{from:.02,to:.8,mat:piping,r,out:.016,arc:[-.032,.032]},{from:.865,to:.895,mat:tape,out:.02},{from:.84,mat:glove,out:.004}]})
  bend.at(.85,cuff);return bend
}
export function leg(body){
  const r=[[-.2,.2],[0,.218],[.2,.198],[.4,.152],[.52,.15],[.66,.198],[.79,.225],[.87,.2],[.93,.125]],hem=group(body)
  for(let j=0;j<12;j++){const a=j*pi/6;ball(hem,suit(),Math.cos(a)*.13,0,Math.sin(a)*.13,.03,.055,.03)}
  // Накладка на колене утоплена в ткань: край сходит на нет.
  const bend=limb(body,{r:[...r.slice(0,-1),[.93,.11],[1,.11]],parts:[{to:.92,mat:suit(),r,out:.01,cloth:.024},{from:.04,to:.86,mat:piping,r,out:.017,arc:[-.022,.022]},{from:.37,to:.6,mat:pad,r,out:.034,arc:[-.02,.42],fade:.3},{from:.935,to:.96,mat:tape,out:.024},{from:.9,mat:0x17181f}]})
  bend.at(.915,hem);return bend
}
// Вода: после победы восстанавливает водный баланс.
export function water(fist){
  const g=group(fist,0,.02,0),blue=new T.MeshStandardMaterial({color:0x8fd8ff,transparent:true,opacity:.72,roughness:.1,emissive:0x2f8fd0,emissiveIntensity:.25})
  tube(g,blue,0,.02,0,.17,.62,.17,20);tube(g,blue,0,.42,0,.07,.2,.17,20);tube(g,0xffffff,0,.02,0,.176,.22,.176,20);tube(g,0x2f7fe0,0,.02,0,.179,.08,.179,20)
  g.visible=false;return g
}
// Белые кроссовки в прозрачных голубых бахилах.
let film
export function shoe(root){
  film??=new T.MeshStandardMaterial({color:0x3fb4ef,roughness:.2,metalness:.05,transparent:true,opacity:.62,depthWrite:false,side:T.DoubleSide})
  boot(root,{col:0xfdfdfd,sole:0xe3e8ee,length:.68,width:.38,x:.03,top:[[0,.18],[.1,.29],[.24,.33],[.42,.3],[.58,.24],[.78,.2],[1,.13]]})
  surface(root,film,48,16,(u,v)=>{
    const a=2*pi*u,flat=lerp(.8,1,v),c=Math.sign(Math.cos(a))*Math.abs(Math.cos(a))**flat,q=Math.sign(Math.sin(a))*Math.abs(Math.sin(a))**flat,top=smooth((v-.42)/.58),puff=Math.sin(pi*Math.min(1,.18+v*.62)),w=1+.03*Math.sin(a*9+v*4)*Math.sin(pi*v)+.03*Math.sin(a*22)*smooth((v-.7)/.3)
    const long=lerp((c>0?.45:.43)*(.72+.28*puff),c>0?.15:.16,top),wide=lerp((.285+.035*c)*(.7+.3*puff),.155,top)
    return [lerp(.05,-.11,top)+c*long*w,.012+.4*v+.03*top*Math.max(0,-c),q*wide*w]
  })
  curve(root,net,Array.from({length:25},(_,j)=>{const a=2*pi*j/24,c=Math.cos(a);return [-.11+c*(c>0?.15:.16),.4+(c<0?-.03*c:0),Math.sin(a)*.155]}),.02)
}
