// Массовка для добиваний: две бомжихи забирают Янчика, водитель автобуса стоит в avtobus.js. Сами не дерутся, выбрать их нельзя.
import {T,pi,group,ball,box,hoop,tube,paint,texture} from './model.js'
import {driver} from './avtobus.js'
import {curve,surface,shape,mane,eye,brow,nose,mouth,blush,yell,ear} from './sculpt.js'
import {skull,limb,boot} from './body.js'

const steel=paint(0xdfe4ee,.2,.8)
const heads=[
  [-.58,0,0,.1],[-.564,.13,.13,.1],[-.512,.24,.225,.086],[-.42,.33,.315,.058],[-.27,.4,.405,.026],
  [-.09,.44,.455],[.05,.445,.468],[.2,.435,.456],[.32,.41,.422],[.43,.355,.356],[.515,.27,.26],[.566,.174,.177],[.583,0,0]
]
const bodies={
  coat:[[-.62,0,0],[-.61,.56,.44],[-.3,.52,.41],[-.05,.5,.4],[.2,.5,.39],[.42,.47,.37],[.58,.46,.345],[.7,.41,.31],[.79,.31,.26],[.87,.22,.21],[.88,0,0]]
}
const wool=(base,line)=>new T.MeshStandardMaterial({roughness:.92,side:T.DoubleSide,map:texture((c,w,h)=>{
  c.fillStyle=base;c.fillRect(0,0,w,h);c.strokeStyle=line;c.lineWidth=9
  for(let k=0;k<w;k+=64){c.beginPath();c.moveTo(k,0);c.lineTo(k,h);c.stroke()}
  for(let k=0;k<h;k+=64){c.beginPath();c.moveTo(0,k);c.lineTo(w,k);c.stroke()}
},512,256)})
const dotted=(base,dot)=>new T.MeshStandardMaterial({roughness:.85,side:T.DoubleSide,map:texture((c,w,h)=>{
  c.fillStyle=base;c.fillRect(0,0,w,h);c.fillStyle=dot;for(let j=0;j<64;j++){c.beginPath();c.arc((j%8+.3+(j>>3)%2*.5)*w/8,((j>>3)+.5)*h/8,13,0,7);c.fill()}
},512,256)})
let plaid,kerchief
const looks={
  // Клетчатое пальто с заплатками, красный платок в горошек, красный нос.
  lida:{skin:0xe3a386,coat:()=>plaid??=wool('#7a5638','#4d3423'),legs:paint(0x4b4038,.9,.02),shoe:paint(0x2f2a28,.8,.03),glove:0x6b7f4a},
  // Зелёный пуховик, подпоясанный верёвкой, вязаная шапка, фингал.
  toma:{skin:0xd9977a,coat:()=>paint(0x5f7350,.8,.03),legs:paint(0x3a3d52,.9,.02),shoe:paint(0x59473a,.8,.03),glove:0xa8543f}
}
function face(head,id,skin){
  const at=skull(head,skin,heads);head.userData.eyes=[]
  for(const s of [-1,1]){
    head.userData.eyes.push(eye(head,at,s,{x:.178,y:0,w:.108,h:.076,open:.5,low:.6,tilt:-.08,skin,lid:id==='toma'&&s<0?0x6a3f74:0xc98a70,iris:0x5b6d76,size:.056,lash:.008}))
    brow(head,at,s,{col:0x6f6862,from:[.06,.1],peak:[.21,.18],to:[.35,.13],thick:.036})
    ear(head,skin,s,.455,-.03,-.02)
    blush(head,at,s,0xd9483e,{power:.6,y:-.12})
  }
  const {tip}=nose(head,at,skin,{top:.08,end:-.18,tip:.13,wide:.095,bridge:.045,round:.06})
  ball(head,0xc8564a,tip[0],tip[1],tip[2]-.035,.07,.06,.055)
  const smile=mouth(head,at,{y:-.285,w:.16,curve:.09,upper:.022,lower:.034,bow:.004,gap:.05,teeth:.03,lips:0xb8655c,line:0x6b3a34,puff:.016})
  yell(head,at,{y:-.29,w:.12,h:.1,lips:0xb8655c})
  // Чумазые щёки и морщины, одного зуба нет.
  for(const [x,y,w,h] of [[.26,-.24,.1,.06],[-.3,-.2,.07,.09],[.1,.3,.12,.05]])blush(head,at,1,0x4a3a2c,{x,y,w,h,power:.55})
  for(const s of [-1,1])for(const [y,l] of [[-.09,.1],[-.13,.07]])curve(head,0x8a5a48,[0,.5,1].map(u=>at(s*(.13+l*u),y-.03*u,.003)),.0055)
  ball(head,0x2a1512,...at(.035,-.285,-.004),.02,.024,.02)
  if(id==='toma')blush(head,at,-1,0x4b1f63,{x:.185,y:-.05,w:.18,h:.125,power:.8})
  // Седые пряди из-под платка и шапки.
  const m=mane();for(const s of [-1,1])for(let j=0;j<4;j++)m.lock({points:[[s*.2,.42,.36],[s*(.4+.02*j),.22,.3-.1*j],[s*(.47+.03*(j%2)),-.1,.2-.12*j],[s*(.43+.05*(j%2)),-.42-.06*j,.16-.1*j]],r:.06,flat:.4,colors:[0x8d8882,0xb9b4ac,0xd8d3ca],curl:.03,turns:2,phase:j,rings:16});m.build(head)
  if(id==='lida'){
    // Платок сидит по голове: лоб открыт, сзади косынка, узел под подбородком.
    kerchief??=dotted('#b3202f','#fff3e0')
    const o=head.userData.cap=new T.Mesh(new T.SphereGeometry(1,44,22,0,2*pi,0,pi*.6),kerchief);o.scale.set(.565,.62,.6);o.position.set(0,.09,-.09);o.rotation.x=-.52;head.add(o)
    const hem=[];for(let k=0;k<=22;k++){const a=k/22*pi*1.0;hem.push([Math.cos(a)*.52,.08+Math.sin(a)*.42,.2+.16*Math.sin(a)])}curve(head,0x8f1826,hem,.032)
    for(const s of [-1,1]){curve(head,0xb3202f,[[s*.52,.08,.2],[s*.5,-.28,.2],[s*.3,-.54,.28],[0,-.62,.3]],.055);const t=ball(head,0xb3202f,s*.13,-.74,.33,.065,.16,.035);t.rotation.z=s*.5}ball(head,0x8f1826,0,-.62,.33,.09,.075,.07)
    const back=ball(head,kerchief,0,-.2,-.46,.36,.42,.1);back.rotation.x=.25
  }else{
    // Ушанка: мех, козырёк и уши торчат в стороны.
    const hide=paint(0x4a3a30,.85,.02),fur=paint(0x8a7058,1,0),o=new T.Mesh(new T.SphereGeometry(1,36,18,0,2*pi,0,pi*.5),hide);o.scale.set(.56,.56,.58);o.position.set(0,.2,-.04);o.rotation.x=-.12;head.add(o)
    const tuft=(x,y,z,r)=>{const b=ball(head,fur,x,y,z,r,r*.92,r*.9);b.rotation.set(x*3,y*5,z*4)};for(let k=0;k<20;k++){const a=k/20*2*pi;tuft(Math.sin(a)*.5,.24+.03*Math.cos(a),Math.cos(a)*.5-.04,.105+.02*(k%3))}
    for(let k=-3;k<=3;k++)for(const y of [.34,.43])tuft(k*.1,y+.05*Math.cos(k*.5),.42-.02*k*k,.09);ball(head,steel,0,.4,.52,.06,.06,.03)
    for(const s of [-1,1]){const flap=group(head,s*.5,.2,-.06);flap.rotation.z=s*(s>0?.95:.35);ball(flap,fur,0,-.2,0,.1,.31,.24);ball(flap,hide,s*.055,-.2,0,.05,.22,.15)}
  }
  return smile
}
const kits={}
// Собирает то же, что модуль бойца: одежду, руки, ноги и обувь.
export const extra=id=>id==='driver'?driver:looks[id]&&(kits[id]??=make(id,looks[id]))
function make(id,{skin,coat,legs,shoe,glove}){
  return {
    skin:glove,figure:{shoulder:[.42,.67],hips:.21,head:[1.44,.95],neck:.15,hand:.82,shoe:.94,crouch:1,skin},
    outfit(waist,head,side){
      const cloth=coat(),smile=face(head,id,skin),at=shape(waist,cloth,bodies.coat)
      // У Лиды серая шаль с бахромой, у Томы стёганый пуховик с меховым воротом. Из карманов торчат бутылка и газета.
      if(id==='lida'){
        const wrap=paint(0x8d8a92,.95,0);for(let k=0;k<3;k++){const ring=[];for(let j=0;j<=20;j++){const a=j/20*2*pi;ring.push([Math.sin(a)*(.33+.075*k),.84-.1*k-.05*Math.cos(a),Math.cos(a)*(.27+.06*k)])}curve(waist,wrap,ring,.075)}
        for(let j=-4;j<=4;j++)curve(waist,0x6f6c75,[at(j*.08,.56-.02*Math.abs(j),.03),at(j*.085,.44-.02*Math.abs(j),.035)],.014)
        const flask=group(waist,.4,-.08,.3);flask.rotation.z=-.2;tube(flask,paint(0x2f7a3f,.12,.15),0,0,0,.07,.34);tube(flask,paint(0x2f7a3f,.12,.15),0,.24,0,.028,.16)
      }else{
        for(let k=0;k<5;k++){const y=.62-.2*k,seam=[];for(let j=0;j<=14;j++)seam.push(at((j/7-1)*.44,y,.004));curve(waist,0x3f4f36,seam,.016)}
        for(let j=0;j<15;j++){const a=(j/7-1)*pi*.95;const b=ball(waist,paint(0x8a7058,1,0),Math.sin(a)*.3,.84+.02*(j%2),-Math.cos(a)*.26+.02,.12,.1,.11);b.rotation.set(j,j*2,0)}
        const paper=tube(waist,paint(0xe6e0d0,.9,0),-.42,0,.26,.055,.42);paper.rotation.z=.25
      }
        for(let j=0;j<3;j++)ball(waist,steel,...at(.02,.6-j*.3,.02),.035)
        // Заплатки и верёвка вместо пояса.
        for(const [x,y,c] of [[-.25,.32,0xd9a441],[.24,-.05,0x4f86a8]]){const p=box(waist,paint(c,.9,0),...at(x,y,.012),.2,.2,.02);p.rotation.set(0,x*1.3,.2)}
        if(id==='toma'){const o=hoop(waist,0xcdb27a,0,.06,0,.5,.032);o.rotation.x=pi/2;o.scale.y=.8;curve(waist,0xcdb27a,[at(.1,.05,.03),at(.13,-.12,.05),at(.1,-.3,.04)],.026)}
      return {smile}
    },
    arm(body){
      const cloth=coat()
      return limb(body,{r:[[-.26,.16],[0,.2],[.14,.2],[.34,.176],[.5,.166],[.7,.165],[.86,.15],[1,.1]],parts:[{to:.88,mat:cloth,out:.01,cloth:.022},{from:.85,mat:glove,out:-.012}]})
    },
    leg(body){return limb(body,{r:[[-.2,.2],[0,.21],[.2,.196],[.42,.165],[.5,.158],[.7,.16],[1,.14]],parts:[{mat:legs,cloth:.022}]})},
    shoe(root){const at=boot(root,{col:shoe,sole:0x0b0b0e,thick:.08});surface(root,paint(0xc9a35a,.9,0),6,6,(u,v)=>at(.52+.2*u,.2+.5*v,.006)).material.side=T.DoubleSide}
  }
}
