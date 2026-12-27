// Альбина: белый защитный комбинезон с капюшоном, голубые перчатки и бахилы, маска под подбородком и баночки с химией на поясе.
import {T,pi,group,mesh,ball,box,tube,paint,lit,texture,clamp,smooth} from './model.js'
import {curve,surface,shape,dice,eye,arch,moods,nose,mouth,blush,yell} from './sculpt.js'
import {skull,limb,boot} from './body.js'
import {brews,jar} from './kabany.js'

export const skin=0xf8c0a4,glove=0x2f9fe0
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
  // Круглое лицо: щёки шире, подбородок мягкий.
  const face=skull(head,skin,[
    [-.565,0,0,.1],[-.55,.11,.12,.1],[-.5,.215,.225,.085],[-.41,.31,.32,.056],
    [-.27,.392,.408,.026],[-.09,.436,.455],[.05,.446,.468],[.2,.438,.456],
    [.32,.412,.422],[.43,.356,.356],[.515,.27,.26],[.566,.174,.177],[.583,0,0]
  ])
  head.userData.eyes=[]
  for(const s of [-1,1]){
    head.userData.eyes.push(eye(head,face,s,{x:.186,y:.0,w:.12,h:.1,open:.6,low:.6,tilt:.16,skin,melt:true,lid:0xdf9c80,iris:0x5b3a22,size:.071,lash:.014}))
    // Тонкие русые брови, почти прямые, к виску чуть вниз.
    arch(head,face,s,{col:0x7d5a42,from:[.085,.155],peak:[.23,.2],to:[.345,.135],thick:.019})
    blush(head,face,s,0xee7f78,{power:.42,x:.275})
  }
  nose(head,face,skin,{top:.06,end:-.165,tip:.09,wide:.08,bridge:.03,round:.044})
  // Спокойная улыбка с закрытым ртом, полные губы.
  const smile=moods(head,mouth(head,face,{y:-.262,w:.128,curve:.036,upper:.036,lower:.048,bow:.013,lips:0xdc7d7c,line:0x8a3f42,puff:.025}),
    mouth(head,face,{y:-.246,w:.142,curve:.062,gap:.06,teeth:.046,upper:.03,lower:.04,bow:.011,lips:0xdc7d7c,puff:.024}))
  yell(head,face,{y:-.275,w:.116,h:.11,lips:0xdc7d7c})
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
  const lens=(x,v)=>{const X=x*.375,Y=.012+(v-.5)*.27*(1-.3*x**4)-.02*(1-x*x)*Number(v<.5),[,,z]=face(X*.96,Y);return [X,Y,z+.1-.05*x**4]}
  surface(worn,glass,26,10,(u,v)=>lens(2*u-1,v))
  mesh(worn,new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({length:40},(_,j)=>{const a=2*pi*j/40,c=Math.cos(a),q=Math.sin(a);return new T.Vector3(...lens(Math.sign(c)*Math.abs(c)**.45,.5+.5*Math.sign(q)*Math.abs(q)**.45))}),true),90,.019,8,true),piping,0,0,0)
  curve(worn,lit(0xffffff),[lens(-.62,.8),lens(-.46,.84),lens(-.3,.85)],.008)
  const slack=group(head,0,-.41,.05);cup(worn,-.24,.2,.27,.37,.15);worn.visible=false
  // Спущенная висит под подбородком чашкой вперёд.
  cup(slack,-.24,.2,.27,.37,.13);slack.scale.set(.74,.54,.8);slack.rotation.x=.5
  return {smile,wear(on){worn.visible=on;slack.visible=!on;return on}}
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
    const a=(u-.5)*3.5,p=rim(a),wide=.075*Math.max(.12,Math.cos(a*.9)),k=1-(v*wide)/.47,w=.008*Math.sin(a*42)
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
