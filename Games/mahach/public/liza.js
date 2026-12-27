// Лиза, подруга Насти. Сама не дерётся: прибегает из-за экрана, Настя кидает её в соперника. Чёрная выцветшая худи, светлее бомбера Насти, чтобы вплотную они не сливались, пирсинг и вечный фингал.
import {T,pi,ball,tube,hoop,paint,lit,texture,smooth} from './model.js'
import {curve,surface,mane,eye,brow,nose,mouth,blush,bruise,yell,ear} from './sculpt.js'
import {limb} from './body.js'
import {shell,last,bust,bump} from './vykroyka.js'

export const skin=0xf6c4a8
// Маленькая и взъерошенная: большая голова, худи на вырост, тонкая шея, широкие штаны.
export const figure={shoulder:[.345,.65],hips:.16,head:[1.45,1],neck:.108,arm:.55,hand:.72,finger:1.05,slim:.88,shoe:.94,skin}
const cloth=paint(0x5f5c70,.86,.02),both=new T.MeshStandardMaterial({color:0x5f5c70,roughness:.86,metalness:.02,side:T.DoubleSide}),fold=paint(0x201f28,.9,.02),cord=paint(0xd9dbe2,.7,.02),steel=paint(0xdfe4ee,.2,.8),pants=paint(0x24232c,.8,.03),sole=paint(0xf1f1f4,.6,.02)
// Русые корни, светлые концы.
const root=0x5b4430,brown=0x7d5f42,honey=0xb08d5e,wheat=0xd9bb86,pale=0xe8d2a2

function portrait(head){
  // Взрослое скуластое лицо: впалые щёки, острый подбородок.
  const face=head.userData.face=bust(head,skin,[
    [-.58,0,0,.13],[-.568,.075,.08,.13],[-.525,.15,.155,.118],[-.44,.24,.255,.082],[-.33,.325,.34,.046],[-.19,.4,.412,.02],
    [-.04,.442,.46,0],[.1,.45,.472,0],[.25,.432,.452,0],[.37,.388,.402,0],[.47,.31,.32,0],[.54,.2,.21,0],[.574,.09,.09,0],[.583,0,0,0]
  ],(x,y)=>.034*bump(Math.abs(x),y,.27,-.12,.11,.08)-.018*bump(Math.abs(x),y,.25,-.32,.1,.1)-.024*bump(Math.abs(x),y,.19,.02,.12,.08)+.026*bump(x,y,0,-.5,.08,.06))
  head.userData.eyes=[]
  for(const s of [-1,1]){
    // Тяжёлые веки, тёмные ресницы.
    head.userData.eyes.push(eye(head,face,s,{x:.19,y:.0,w:.134,h:.106,open:.44,low:.6,tilt:.1,skin,melt:true,lid:s<0?0x9c6a86:0xd9a58c,iris:0x6d6350,size:.07,lash:.015}))
    brow(head,face,s,{col:0x3f2d22,from:[.075,.135+.02*s],peak:[.25,.196+.02*s],to:[.36,.13+.01*s],thick:.03,round:true})
    ear(head,skin,s,.455,-.03,-.02)
    ball(head,steel,s*.475,-.15,.02,.016);ball(head,steel,s*.487,-.115,.0,.013)
  }
  blush(head,face,1,0xe8857a,{power:.35})
  // Фингал всегда на той стороне, что к камере: лиловый под глазом, красный на скуле.
  blush(head,face,-1,0x4b1f63,{x:.195,y:-.05,w:.2,h:.15,power:.85});blush(head,face,-1,0x5a2466,{x:.21,y:-.105,w:.145,h:.075,power:.95});blush(head,face,-1,0xb42845,{x:.29,y:-.175,w:.11,h:.075,power:.7})
  const {tip}=nose(head,face,skin,{top:.05,end:-.17,tip:.098,wide:.068,bridge:.028,round:.043,lift:.02})
  // Ровная улыбка: уголки на одной высоте.
  const smile=mouth(head,face,{y:-.275,w:.14,curve:.03,upper:.03,lower:.044,bow:.012,lips:0xc26a6c,line:0x74323a,puff:.022})
  yell(head,face,{y:-.285,w:.118,h:.108,lips:0xc26a6c})
  // Кольцо в ноздре и шарик под губой.
  const ring=hoop(head,steel,tip[0]-.066,tip[1]-.012,tip[2]-.04,.03,.0065);ring.rotation.y=-.9
  ball(smile,steel,...face(-.06,-.372,.012),.0145)
  hair(head);return smile
}
// Такой же фингал она ставит сопернику: последним ударом в «Лети, Лиза!». Место берём от глаза, поэтому подходит всем.
export const shiner=head=>bruise(head,[[0x571f6b,-.01,-.03,.25,.23,1],[0x3f1857,-.01,-.05,.22,.19,1],[0xb42845,-.07,-.14,.19,.13,1]])
// Прямой пробор, взъерошенные волосы до плеч: у ушей заправлены, концы торчат в стороны, у лица выбились тонкие прядки.
function hair(head){
  const m=mane()
  m.cap((u,v)=>{
    const a=(u-.5)*2*pi,c=Math.cos(a),front=Math.max(0,c),end=2.05-1.16*front**.75,t=(1-v)*end,r=Math.sin(t)**.8
    return [.486*r*Math.sin(a),.05+.566*Math.cos(t),-.03+.51*r*c]
  },[root,brown])
  for(const s of [-1,1]){
    for(let j=0;j<6;j++){
      const t=j/5,flick=.1*(j%2)+.05*(j%3)
      m.lock({points:[[s*.012,.59-.01*t,.2-.36*t],[s*(.18+.02*t),.585,.32-.45*t],[s*(.4+.03*t),.38+.05*t,.29-.4*t],[s*(.5+.02*t),.1,.09-.3*t],[s*(.5+.04*t),-.18,-.08-.22*t],[s*(.51+.04*t+.3*flick),-.42,-.12-.24*t],[s*(.6+.05*t+flick),-.58-.04*(j%3),-.1-.28*t]],
        r:.11,flat:.46,colors:j%3===1?[root,brown,honey,wheat,pale]:[root,brown,honey,honey,wheat],curl:.03,turns:1.2,phase:t*2,rings:28,sides:12,tip:.1})
    }
    m.lock({points:[[s*.02,.575,.3],[s*.16,.52,.45],[s*.36,.32,.47],[s*.455,.05,.37],[s*.45,-.2,.35],[s*.47,-.36,.36]],r:.036,flat:.5,colors:[root,brown,wheat,pale],curl:.03,turns:1.5,phase:s,rings:26,tip:.05})
  }
  // Пара прядей торчит на макушке.
  for(const [x,z,k] of [[.1,-.1,1],[-.12,-.2,-1],[.02,-.32,1]])m.lock({points:[[x*.5,.56,z],[x,.66,z-.04],[x+.07*k,.73,z-.12]],r:.04,flat:.5,colors:[root,brown,honey],rings:10,tip:.05})
  for(let layer=0;layer<2;layer++)for(let j=0;j<8;j++){
    const a=pi*(.64+.72*(j+.5*layer)/7.5),x=Math.sin(a),z=Math.cos(a),k=layer?1.03:.95,flick=.12*((j+layer)%2)
    m.lock({points:[[.1*x,.6,-.06+.12*z],[.42*x*k,.48,.42*z*k-.04],[.52*x*k,.14,.52*z*k-.04],[.52*x*k,-.2,.5*z*k-.04],[.55*x*k,-.44,.51*z*k-.04],[(.64+flick)*x*k,-.62-.05*((j+layer)%3),(.6+flick)*z*k-.03]],r:.145,flat:.44,colors:layer?[root,brown,honey,wheat,pale]:[root,root,brown,honey],curl:.04,turns:1.2,phase:j,rings:26,sides:12,tip:.1})
  }
  m.build(head)
}
// Белый рисунок на груди, как на её футболке: кулак в круге и лучи.
function art(c,w,h){
  c.translate(w/2,h/2);c.strokeStyle=c.fillStyle='#f2f1f6';c.lineWidth=9;c.lineCap='round'
  c.beginPath();c.arc(0,0,104,0,7);c.stroke();c.lineWidth=5;c.beginPath();c.arc(0,0,90,0,7);c.stroke()
  for(let j=0;j<24;j++){const a=j*pi/12,k=j%2?128:146;c.beginPath();c.moveTo(Math.cos(a)*116,Math.sin(a)*116);c.lineTo(Math.cos(a)*k,Math.sin(a)*k);c.stroke()}
  for(let j=0;j<4;j++){c.beginPath();c.roundRect(-52+j*26,-52+Math.abs(j-1.5)*5,23,56,10);c.fill()}
  c.beginPath();c.roundRect(-56,-2,104,30,14);c.fill();c.beginPath();c.roundRect(-40,20,78,44,10);c.fill()
}
export function outfit(waist,head,side,color){
  const smile=portrait(head)
  // Худи на вырост: грушей, низ собран резинкой, поверх неё напуск.
  const sag=(a,y)=>1+.028*Math.sin(8*a+.7)*(1-smooth((y+.12)/.3))+.02*Math.sin(5*a+2)*Math.exp(-(((y-.36)/.1)**2))
  const {on:coat}=shell(waist,cloth,[[-.2,.32,.27],[-.18,.38,.32],[-.12,.435,.37,.005],[0,.45,.385,.015],[.16,.425,.37,.02],[.34,.4,.345,.02],[.5,.385,.325,.015],[.62,.355,.295,.005],[.71,.29,.24,-.005],[.78,.205,.185,-.01],[.81,.15,.15,-.01]],{n:64,m:30,fold:sag})
  shell(waist,fold,[[-.3,.31,.262],[-.28,.335,.284],[-.2,.34,.29],[-.17,.32,.275]],{n:48,m:5});tube(waist,lit(color),0,-.3,0,.318,.03,.318).scale.z=.85
  // Капюшон лежит на плечах мешком, спереди сходится клином.
  surface(waist,cloth,56,14,(u,v)=>{
    const a=2*pi*u,b=2*pi*v,back=.5-.5*Math.cos(a),R=.235+.04*back,r=.066+.065*back**1.5,x=Math.sin(a)*(R+r*Math.cos(b)),z=Math.cos(a)*(R*.9+r*Math.cos(b)*(1+.3*back))
    return [x,.79+.07*back-.07*(1-back)**2+r*Math.sin(b)*(1-.1*back)-.1*back**3*Math.max(0,Math.cos(b)),z-.02]
  }).material=both
  for(const s of [-1,1]){curve(waist,cord,[coat(s*.075,.74,.055),coat(s*.095,.62,.035),coat(s*.085,.46+.05*s,.022)],.0125);ball(waist,steel,...coat(s*.085,.44+.05*s,.025),.018,.03,.018)}
  // Карман-кенгуру и белый рисунок на груди.
  curve(waist,fold,[coat(-.28,-.1,.008),coat(-.27,.04,.01),coat(-.17,.17,.01),coat(.17,.17,.01),coat(.27,.04,.01),coat(.28,-.1,.008)],.012)
  const print=(from,to,low,high,draw)=>surface(waist,new T.MeshBasicMaterial({map:texture(draw,384,320),transparent:true,depthWrite:false,side:T.DoubleSide}),18,10,(u,v)=>coat(from+(side?1-u:u)*(to-from),low+v*(high-low),.01))
  print(-.23,.23,.2,.58,art)
  return {smile}
}
// Рукава длинные, собрались гармошкой у запястья.
export function arm(body){
  const sleeve=[[-.24,.12],[0,.15],[.12,.164],[.3,.152],[.5,.145],[.6,.156],[.68,.142],[.735,.154],[.78,.138],[.82,.146],[.86,.1]]
  return limb(body,{r:[[-.24,.1],[0,.12],[.5,.1],[.86,.072],[1,.066]],sides:22,parts:[{from:.84,mat:skin},{to:.56,mat:cloth,r:sleeve,cloth:.02},{from:.52,to:.71,mat:cloth,r:sleeve},{from:.69,to:.86,mat:cloth,r:sleeve},{from:.84,to:.915,mat:fold,r:[[.84,.09],[.855,.105],[.9,.1],[.915,.085]],out:.01}]})
}
// Широкие штаны, низ лежит на кроссовках складками.
export function leg(body){
  const r=[[-.2,.16],[0,.185],[.16,.19],[.36,.172],[.5,.162],[.62,.172],[.76,.164],[.82,.178],[.87,.162],[.93,.182],[.98,.165],[1,.13]]
  return limb(body,{r,sides:22,parts:[{to:.62,mat:pants,cloth:.02},{from:.58,to:.78,mat:pants},{from:.75,to:.89,mat:pants},{from:.86,mat:pants}]})
}
// Пухлые кроссовки с толстой подошвой и язычком.
export function shoe(root){
  last(root,sole,[[0,.03,.35,.2],[.02,.035,.378,.218],[.07,.045,.392,.226],[.13,.045,.38,.218],[.15,.045,.36,.2]],{n:44,m:12})
  const upper=last(root,cloth,[[.14,.04,.362,.2],[.19,.045,.36,.202],[.25,.03,.33,.196],[.31,-.01,.268,.182],[.36,-.055,.205,.165],[.41,-.08,.15,.14],[.43,-.08,.08,.08]],{n:44,m:18})
  for(let j=0;j<4;j++){const y=.255+j*.034;curve(root,cord,[-.9,-.45,0,.45,.9].map(a=>upper(a,y+.012*Math.cos(a*1.6),.009)),.0125)}
  ball(root,cord,.33,.16,0,.07,.055,.13)
}
