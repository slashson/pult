// Вещи из суперов и мини-суперов: бутылка, ёршик, пластинка, горшок, сканер и окна с ошибками.
// Живут в координатах арены, а не бойца: летят сами, и надписи на них не зеркалятся у второго игрока.
import {T,pi,clamp,smooth,group,box,ball,tube,hoop,lit,paint,sign,texture,mesh,glow} from './model.js'
import {moves,headstart,moment} from './moves.js'
import {profile} from './rules.js'
import {shine,hose} from './splash.js'
import {record} from './dimos.js'
import {albinaActs} from './kabany.js'
import {yanchikActs} from './larek.js'
import {pashaActs} from './hotdogs.js'
import {jaeger,cork} from './pavel.js'
import {dimosActs} from './booth.js'
import {iraActs} from './ult.js'
import {volna} from './volny.js'
import {between,thrown,FLIP} from './hvat.js'
const lerp=T.MathUtils.lerp
export const clay=[0xb5562f,0xd0703f,0x8f3f22,0x4a3122],panes=[0xe9edf5,0x2b6be0,0xe0392f]

export function brush(g){
  tube(g,0xf4f6fa,0,.34,0,.045,.9);ball(g,0xf4f6fa,0,-.1,0,.075)
  tube(g,0xdfe7f2,0,1.02,0,.2,.46);for(let j=0;j<5;j++)hoop(g,0x9db4d6,0,.84+j*.09,0,.2,.03).rotation.x=pi/2
  ball(g,0xdfe7f2,0,1.24,0,.2,.13,.2);for(const [x,y] of [[-.1,1.02],[.08,1.14],[.03,.9]])ball(g,0x7a5226,x,y,.17,.05,.035,.04)
}
function pot(g){
  tube(g,0xb5562f,0,0,0,.27,.36,.19);tube(g,0xd0703f,0,.2,0,.31,.1);tube(g,0x4a3122,0,.25,0,.26,.02)
  tube(g,0x3f8b46,0,.5,0,.025,.5);for(const s of [-1,1])ball(g,0x4d9f4f,s*.13,.42,0,.14,.04,.07).rotation.z=s*.5
  for(let j=0;j<8;j++){const a=j*pi/4;ball(g,0xff7fae,Math.cos(a)*.15,.78+Math.sin(a)*.15,0,.09,.09,.05)}
  ball(g,0xffc22e,0,.78,.03,.09,.09,.06)
}
// Унитаз: в один Вовико макает ёршик, из другого тот вылетает под соперником.
export function toilet(g){
  const white=paint(0xf4f7fc,.16,.04)
  tube(g,white,0,.17,0,.17,.34,.27);tube(g,white,0,.46,0,.43,.32,.2);hoop(g,white,0,.63,0,.37,.075).rotation.x=pi/2;tube(g,lit(0x3aa0e8),0,.6,0,.34,.02)
  box(g,white,.56,.86,0,.28,.8,.84,.06);box(g,0xdfe6f0,.56,1.28,0,.33,.08,.9,.03);tube(g,paint(0xc9d2de,.2,.7),.56,1.34,0,.07,.05)
}
// Лучи сканера: красный веер.
function rays(g){
  const s=new T.Shape();s.moveTo(0,0);s.lineTo(1,.5);s.lineTo(1,-.5);mesh(g,new T.ShapeGeometry(s),new T.MeshBasicMaterial({color:0xff2a1c,transparent:true,opacity:.34,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}),0,0,0)
}
function scanner(g){
  const shell=paint(0x23262e,.4,.1),sun=paint(0xffd21a,.4,.04)
  box(g,shell,.02,.07,0,.44,.18,.21,.05);box(g,sun,-.03,.165,0,.32,.035,.17,.012);box(g,shell,.225,.07,0,.07,.23,.26,.03) // раструб
  box(g,lit(0xff2a1c),.262,.07,0,.012,.13,.19);box(g,shell,-.11,-.15,0,.13,.32,.15,.045);box(g,sun,-.108,-.3,0,.145,.03,.165,.01)
  box(g,0xd3141c,-.02,-.055,0,.045,.09,.07,.015) // курок
  const face=group(g,-.21,.1,0);box(face,shell,0,.02,0,.04,.17,.2,.015);box(face,lit(0x7dffb0),-.022,.03,0,.006,.1,.15)
  // Надпись с обеих сторон: читается и у второго игрока.
  for(const s of [-1,1])sign(g,'NETTO',.0,.075,s*.108,.33,.115,'#ffffff','#d3141c').rotation.y=s<0?pi:0
}
// Кольцо света, которым сканер проходит по сопернику сверху вниз и обратно.
function ring(g){
  const soft=k=>new T.MeshBasicMaterial({color:0xff2a1c,transparent:true,opacity:k,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide})
  hoop(g,lit(0xff3524),0,0,0,.8,.026).rotation.x=pi/2;hoop(g,soft(.5),0,0,0,.8,.075).rotation.x=pi/2
  mesh(g,new T.CylinderGeometry(.8,.8,.5,40,1,true),soft(.16),0,.0,0);g.scale.z=.8
}
function laptop(g){
  const metal=paint(0x9aa3b2,.35,.7)
  box(g,metal,0,0,0,.62,.035,.86,.015);box(g,0x20232b,.08,.02,0,.34,.01,.76);box(g,0x7d8696,-.19,.02,0,.17,.008,.28)
  for(let r=0;r<4;r++)for(let k=0;k<9;k++)box(g,r===1&&k===0?lit(0x5fd37a):0x3a3f4b,.2-r*.08,.028,-.33+k*.0825,.062,.012,.066) // зелёная — Enter
  const lid=group(g,.3,.02,0)
  box(lid,metal,0,.29,0,.03,.58,.86,.015);box(lid,0x0b0d13,-.0155,.29,0,.004,.55,.83)
  // Снаружи светится значок и наклейки, внутри экран: сначала строчки кода, потом «Готово!», потом всё горит.
  sign(lid,'</>',.019,.3,0,.36,.21,'#bfe0ff').rotation.y=pi/2
  for(const [y,z,w,h,col,bg,word] of [[.49,-.29,.2,.09,'#ffffff','#ca3048','VIBE'],[.1,.28,.22,.09,'#14161c','#ffd23f','1% FIX'],[.47,.31,.13,.1,'#ffffff','#2b6be0','OK']])sign(lid,word,.0185,y,z,w,h,col,bg).rotation.set(0,pi/2,0)
  const page=draw=>{const m=mesh(lid,new T.PlaneGeometry(.78,.5),new T.MeshBasicMaterial({map:texture(draw,400,256)}),-.019,.3,0);m.rotation.y=-pi/2;return m}
  const back=(c,col)=>{c.fillStyle=col;c.fillRect(0,0,400,256)}
  const code=page(c=>{back(c,'#10182c');['#5fd37a','#8fd0ff','#ffd23f','#ff8fb0','#c5d3ff'].forEach((col,k)=>{for(let j=0;j<2;j++){c.fillStyle=col;c.fillRect(24+(k%3)*26+j*150,24+k*44,110-(k*37+j*19)%60,18)}})})
  const word=(text,col,bg)=>page(c=>{back(c,bg);c.fillStyle=col;c.font='900 78px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(text,200,132,360)})
  const done=word('Готово!','#0d2414','#5fd37a'),fail=word('ОЙ','#ffffff','#e0392f')
  const shine=glow(lid,0x6fb4ff,-.22,.42,0,1.5,.3)
  g.userData.lid=(open,stage)=>{lid.rotation.z=lerp(pi/2-.03,-.32,open);code.visible=stage===0;done.visible=stage===1;fail.visible=stage===2;shine.visible=stage<2&&open>.5}
}
// Окна с ошибками, как в старой системе.
const errors=['Ошибка 404','Билд упал','undefined','Исправлено: 0','Опять ошибка','Всё сломалось']
const views=errors.map(()=>null)
function pane(g,j){
  views[j]??=new T.MeshBasicMaterial({side:T.DoubleSide,map:texture((c,w,h)=>{
    c.fillStyle='#e9edf5';c.fillRect(0,0,w,h);c.fillStyle='#2b6be0';c.fillRect(0,0,w,h*.2);c.fillStyle='#e0392f';c.fillRect(w-h*.2,0,h*.2,h*.2)
    c.strokeStyle='#fff';c.lineWidth=7;c.beginPath();c.moveTo(w-h*.15,h*.05);c.lineTo(w-h*.05,h*.15);c.moveTo(w-h*.05,h*.05);c.lineTo(w-h*.15,h*.15);c.stroke()
    c.fillStyle='#e0392f';c.beginPath();c.arc(h*.24,h*.5,h*.14,0,7);c.fill();c.fillStyle='#fff';c.font='900 '+h*.2+'px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('!',h*.24,h*.51)
    c.fillStyle='#15161a';c.font='700 '+h*.15+'px Arial';c.textAlign='left';c.fillText(errors[j],h*.44,h*.5,w-h*.5)
    c.fillStyle='#c6cfdf';c.fillRect(w*.36,h*.74,w*.28,h*.17);c.fillStyle='#15161a';c.font='700 '+h*.11+'px Arial';c.textAlign='center';c.fillText('OK',w/2,h*.83)
  },512,300)})
  return mesh(g,new T.PlaneGeometry(1.15,.68),views[j],0,0,0)
}
// Последнее, самое большое окно: «Павел не отвечает». Имя того бойца, на которого оно упало.
const frozen=new Map()
function verdict(hero){
  if(!frozen.has(hero))frozen.set(hero,new T.MeshBasicMaterial({side:T.DoubleSide,map:texture((c,w,h)=>{
    const who=profile({hero}),line=(text,x,y,size,col,wide,align='left')=>{c.fillStyle=col;c.font='900 '+size+'px Arial';c.textAlign=align;c.textBaseline='middle';c.fillText(text,x,y,wide)}
    c.fillStyle='#e9edf5';c.fillRect(0,0,w,h);c.fillStyle='#2b6be0';c.fillRect(0,0,w,h*.17);line('махач.exe',22,h*.09,34,'#ffffff',w*.6)
    c.fillStyle='#e0392f';c.fillRect(w-h*.17,0,h*.17,h*.17);line('×',w-h*.085,h*.09,56,'#ffffff',h*.17,'center')
    line(who.short??who.name,w/2,h*.36,92,'#e0392f',w*.92,'center');line('не отвечает',w/2,h*.58,72,'#15161a',w*.9,'center')
    for(const [x,text,bg,col] of [[.07,'Подождать','#c6cfdf','#15161a'],[.53,'Добить','#e0392f','#ffffff']]){c.fillStyle=bg;c.beginPath();c.roundRect(w*x,h*.74,w*.4,h*.18,14);c.fill();line(text,w*(x+.2),h*.835,44,col,w*.36,'center')}
    c.strokeStyle='#15161a';c.lineWidth=8;c.strokeRect(0,0,w,h)
  },768,456)}))
  return frozen.get(hero)
}

export function stunts(root,i,hero){
  const s=i?-1:1,all=group(root),items=[],thing=make=>{const g=group(all);make(g);g.visible=false;items.push(g);return g}
  const item=thing({pasha:jaeger,voviko:brush,dimos:g=>{record(g,0);hoop(g,lit(0xff5fb0),0,0,0,.388,.02)},yanchik:pot,nastya:scanner}[hero]??(()=>{}))
  const beam=hero==='nastya'?thing(g=>box(g,lit(0xff2418),0,0,0,1,.03,.03)):null,fan=beam?thing(rays):null,lap=beam?thing(ring):null
  const gulp=hero==='pasha'?thing(g=>hose(g,[0xb8621a,0xffb347],12,8)):null,plug=gulp?thing(cork):null,NECK=.46,POP=.92,DROP=.8,bowls=hero==='voviko'?[0,1].map(()=>thing(toilet)):[]
  // Труба под полом у ёршика и фонтан из чужого унитаза.
  const pipe=bowls[0]?thing(g=>hose(g,[0xe8eef8,0xe8eef8],44,12)):null,geyser=pipe?thing(g=>hose(g,[0x4fb4f0,0xe6f6ff],14,10)):null
  // Хвост за пластинкой: те же кольца, где она была мгновение назад.
  const tail=hero==='dimos'?Array.from({length:6},(_,j)=>thing(g=>{hoop(g,new T.MeshBasicMaterial({color:0xff5fb0,transparent:true,opacity:.5-.07*j,depthWrite:false}),0,0,0,.36,.05)})):[]
  const groove=hero==='dimos'?thing(g=>{g.userData.wave=volna(g,{kind:'rings',colors:[0xff5fb0,0x8e66ff,0x4feaff]})}):null // круги звука от пластинки, пока он ею скретчит
  const TIP=new T.Vector3(),LIPS=new T.Vector3(),mid3=new T.Vector3(),LOW=new T.Vector3(),AHEAD=new T.Vector3(0,0,1),over=new T.Quaternion(),UP=new T.Vector3(),FACE=new T.Vector3(),shot=new T.Vector3(),loose=new T.Quaternion(),turned=new T.Matrix4()
  const pc=hero==='voviko'?thing(laptop):null,falls=pc?errors.map((_,j)=>thing(g=>pane(g,j))):[],last=pc?thing(g=>{g.userData.face=mesh(g,new T.PlaneGeometry(2.3,1.366),views[0],0,0,0)}):null
  const acts={pasha:pashaActs,albina:albinaActs,yanchik:yanchikActs,dimos:dimosActs,ira:iraActs}[hero]?.(thing,s,i)
  // Лучи за вещью на крупном плане: сразу видно, на что смотреть.
  const halo=thing(shine),gleam={pasha:0xffb84a,voviko:0x8fd0ff,dimos:0xff5fb0,yanchik:0xff9fc0,nastya:0xffd84a,albina:0x9dff8a,ira:0xffd36a}[hero]
  const flight=thrown() // пока вещь в руке, она в хвате, а летит оттуда, где её отпустили
  let move=null,began=-9,name='',first=false
  // hand — ближний кулак, other — дальний, lips — губы, в координатах арены. dist — честное расстояние до соперника.
  // grip — хват обеих рук, см. hvat.js: grip.R.put(вещь, y) кладёт вещь прямо в кулак.
  function update(f,g,pos,dist,aim,hand,other,lips,grip){
    for(const it of items)it.visible=false
    acts?.hide();first=false
    const m=f.move,t=g.time
    if(m&&m!==move&&[hero,hero+'Mini',hero+'Mid'].includes(m.name)){move=m;began=m.at;name=m.name;first=true;flight.forget()}
    const raw=t-began,def=moves[name],show=def?raw+headstart(def,g,i):raw,a=def?moment(def,show):raw // a — секунда приёма: по ней стоят вещи, show — часы картинки вместе с крупным планом
    // Сорвали до удара: вещь пропадает вместе с приёмом.
    if(!def||raw<0||raw>2.6||g.phase!=='fight'&&g.phase!=='knock'||raw<def.hits[0][0]-.02&&f.move!==move)return
    const mini=name===hero+'Mini',mid=name===hero+'Mid',main=name===hero,X=d=>pos+s*d,hit=def.hits[0][0]
    if(acts){
      if(mini)acts.mini?.(a,def,began,X,dist,aim,hand,other,show,grip,first)
      if(mid)acts.mid?.(a,def,X,dist,aim,hand,other,first,pos,lips,show,grip)
      if(main)acts.main?.(raw,show,def,X,dist,first,pos,aim,hand,other,grip)
    }
    const {prep=0}=def,ready=show<prep // ещё крупный план
    if(mini&&hero==='pasha'&&show>.1&&a<DROP+1){
      // Бутылка стоит на дальней ладони, ближняя держит за горлышко. Открутил пробку, опрокинул сопернику в рот: струя идёт точно в губы. Пустую выкинул через голову.
      const BIG=1.7,k=BIG*smooth((show-.1)/.14)+.001,away=a-DROP,off=show-POP,flow=smooth((a-hit+.05)/.05)*(1-smooth((a-.72)/.05))
      item.visible=true
      if(away<0||first){
        item.scale.setScalar(k);grip.R.put(item,NECK)
        // Горлышко круглое, поэтому бутылку в кулаке можно повернуть этикеткой к зрителю.
        UP.set(0,1,0).applyQuaternion(item.quaternion);FACE.set(0,0,1).addScaledVector(UP,-UP.z).normalize();item.quaternion.setFromRotationMatrix(turned.makeBasis(mid3.crossVectors(UP,FACE),UP,FACE))
        item.position.copy(grip.R.at(LOW)).addScaledVector(UP,-NECK*k);TIP.copy(item.position).addScaledVector(UP,.6*k);LOW.copy(item.position);over.copy(item.quaternion)
        item.userData.fill(ready?.94:.94-.9*smooth((a-hit+.04)/.36),Math.atan2(UP.x,UP.y))
      }else{item.position.set(LOW.x-s*3.9*away,Math.max(.4,LOW.y+5.6*away-9.8*away*away),LOW.z-.5*away);item.quaternion.setFromAxisAngle(AHEAD,s*11*away).multiply(over);item.scale.setScalar(BIG*(1-smooth((away-.84)/.12))+.001)}
      if(off<0||first){
        // Пробку крутит ладонью сверху, на .84 сорвал (там же хлопок в sound.js), и она остаётся в этой ладони.
        plug.scale.setScalar(k);const pull=smooth((show-.81)/.05),twist=smooth((show-.6)/.2)
        if(pull>0){grip.L.put(plug,{at:[0,.1,0],axis:[0,-1,0]});shot.copy(plug.position);loose.copy(plug.quaternion)}
        plug.position.copy(TIP).addScaledVector(UP,.05*k*twist);plug.quaternion.copy(item.quaternion);plug.rotateY(-s*4*twist)
        if(pull>0){plug.position.lerp(shot,pull);plug.quaternion.slerp(loose,pull)}
        shot.copy(plug.position)
      }
      else{plug.position.set(shot.x-s*.7*off,shot.y+7.5*off-7*off*off,shot.z+.6*off);plug.rotation.set(off*17,0,-s*off*11)} // вверх за кадр, чтобы не упала перед лицом
      plug.visible=off<.6;plug.scale.setScalar(k)
      gulp.visible=flow>.05;if(gulp.visible)gulp.userData.pour(TIP,aim.lips,.03,0,1,u=>(.1+.06*u+.024*Math.sin(a*62+u*9))*flow,a)
    }
    if(mini&&hero==='voviko'&&show>.1){
      // Показал ёршик, макнул в свой унитаз, а вылетел он из чужого.
      // Между унитазами труба, по ней бежит бугор: видно, куда ёршик делся и откуда сейчас выскочит. Соперник стоит прямо в чужом.
      const [here,there]=bowls,BIG=1.1,rise=smooth((show-.4)/.2)*(1-smooth((a-.62)/.2)),pop=smooth((show-prep+.1)/.12)*(1-smooth((a-1)/.2)),knock=.09*Math.exp(-Math.max(0,a-hit+.08)*7)*Math.sin(a*70)*Number(a>hit-.08)
      const run=clamp((a-.1)/(hit-.18)),Z=.42,grown=smooth((show-prep+.12)/.12)*(1-smooth((a-.66)/.2))
      here.visible=rise>.01;here.position.set(X(1.02),-1.5*(1-rise),.4);here.scale.set(s,1,1)
      there.visible=pop>.01;there.position.set(X(dist+.05),-1.7*(1-pop),Z);there.scale.set(s*1.12*(1+knock),1.12*(1-knock*2),1.12*(1+knock))
      pipe.visible=grown>.01
      if(pipe.visible){LIPS.set(X(1.2),.1,.62);TIP.set(X(dist-.1),.1,Z+.16);pipe.userData.pour(LIPS,TIP,0,0,1,u=>(.1+(run>0&&run<1?.21*Math.exp(-(((u-run)*TIP.distanceTo(LIPS)/.26)**2)):0))*grown+.001,0)}
      const gush=smooth((a-hit+.1)/.07)*(1-smooth((a-hit-.2)/.2));geyser.visible=gush>.02
      if(geyser.visible){LIPS.set(there.position.x,.66,Z);TIP.set(there.position.x-s*.04,.7+(aim.head-1.75)*gush,Z+.02);geyser.userData.pour(LIPS,TIP,0,0,1,u=>.26-.03*u+.2*u*u*u,a)}
      if(ready||a<.3){
        const sink=ready?0:smooth((a-.02)/.12) // отпустил, и он ушёл в трубу
        const wide=BIG*smooth((show-.1)/.12)+.001;item.visible=sink<.98;item.scale.set(wide*(1-.5*smooth(sink*3)),wide,wide*(1-.5*smooth(sink*3)));
        const flip=clamp((show-FLIP[0])/(FLIP[1]-FLIP[0]))
        if(flip<=0)flight.go(item,()=>grip.R.put(item,.14),0)
        else{
          // Подбросил: летит от прежнего хвата к новому и переворачивается щёткой вниз.
          if(!sink){grip.R.put(item,{at:[0,.42,0],axis:[0,-1,0]});if(flip<1){item.position.lerpVectors(flight.p,mid3.copy(item.position),flip);item.position.y+=.6*Math.sin(pi*flip);item.quaternion.premultiply(over.setFromAxisAngle(AHEAD,s*pi*(1-flip)))};LOW.copy(item.position)}
          else item.position.set(LOW.x,LOW.y-1.6*sink,LOW.z)
        }
      }else if(a>.34&&a<1.05){
        const k=smooth((a-.34)/.1)-smooth((a-.62)/.36),up=smooth((a-.34)/.1) // k — насколько ёршик вылез; внутри унитаза он тоньше, чтобы не торчал сквозь стенки
        // Щётка торчит над водой и толкает соперника вверх: видно, что ударило.
        item.visible=k>.3;item.scale.setScalar(1.5);item.scale.x=item.scale.z=1.5*(.45+.55*smooth((k-.36)/.2));item.position.set(X(dist-.02),lerp(-1.3,aim.head-1.9,k),Z+.14*up);item.rotation.set(0,a*14,-s*.1)
      }
    }
    if(mini&&hero==='dimos'&&show>.1&&a<def.dur){
      const h=aim.head+.02,[one,two]=def.hits.map(h=>h[0]),far=X(dist+2.5),head=X(dist-.25),back=X(dist+.3)
      const way=(a,out)=>{
        if(a<one){const u=(a-.22)/(one-.22);return out.set(lerp(flight.p.x,head,u),lerp(flight.p.y,h,u),lerp(flight.p.z,.4,u))}
        if(a<two){const u=(a-one)/(two-one),k=Math.sin(pi*u);return out.set(u<.5?lerp(head,far,k):lerp(back,far,k),h+.35*k,.4-1.1*Math.sin(2*pi*u))}
        const u=smooth((a-two)/.2);grip.R.at(LIPS);return out.set(lerp(back,LIPS.x,u),lerp(h,LIPS.y,u)+.5*Math.sin(pi*u),lerp(.45,LIPS.z,u)) // обратно прямо в ладонь
      }
      item.visible=true
      // Четыре скретча стоят в foley: на каждый пластинка даёт волну.
      const spin=smooth((show-.2)/.1)*(1-smooth((a-.16)/.1));if(first)groove.userData.wave.hide();if(spin>.01){let hit=0;for(let k=0;k<4;k++){const old=show-.28-k*.11;if(old>=0)hit=Math.max(hit,Math.exp(-old*9))};groove.visible=true;groove.userData.wave.show({t:show,beat:hit,power:spin,size:1.7,travel:.26,push:.5,dir:[s*.2,.1,1],from:[hand.x,hand.y+.3,-.55]})}
      if(a<=.22||a>two+.2){
        // Лежит на ладони и ходит под пальцами другой руки: четыре скретча вперёд-назад, потом раскрутил.
        const pull=smooth((show-.24)/.06)*(1-smooth((show-.72)/.06));item.scale.setScalar(lerp(1.7,1.8,clamp(a/.22))*smooth((show-.1)/.14)+.001)
        flight.go(item,()=>grip.R.put(item,{at:[0,0,-.02],axis:[0,0,1],front:[0,1,0]}),0);item.rotateZ(-s*(show*5-1.5*pull*Math.sin((show-.28)*pi/.11)))
      }else{
        way(a,item.position);item.scale.setScalar(1.8);item.rotation.set(a<two+.14?-.85:0,0,-s*a*26,'XYZ')
        tail.forEach((g,j)=>{const b=a-.022*(j+1);if(b<.22||a>two+.12)return;g.visible=true;way(b,g.position);g.scale.setScalar(1.8*(1-.1*j));g.rotation.set(-.85,0,0)})
      }
    }
    if(mini&&hero==='yanchik'&&show>.1&&a<hit){
      // Держит горшок двумя руками, нюхает цветок, поднимает над головой и бросает.
      // Замахивается сбоку, на уровне пояса, и кидает дном вперёд: цветок тянется сзади и не уходит под шкалы.
      const u=clamp((a-.24)/(hit-.24)),back=.95*smooth((show-.76)/.18);item.visible=true;item.scale.setScalar(1.32*smooth((show-.1)/.14)+.001)
      flight.go(item,()=>between(grip,item,{at:[0,-.01,0],lift:[-s*Math.sin(back),Math.cos(back),0]}),u,mid3.set(X(dist-.06),aim.head+.62,.3),.2,s*(pi-.95)*u)
    }
    if(mini&&hero==='nastya'&&show>.1&&a<def.dur){
      const k=1.95*smooth((show-.1)/.14)*(1-smooth((a-def.dur+.1)/.1))+.001
      item.visible=true;item.scale.setScalar(k);grip.R.put(item,{at:[-.11,-.16,0]})
      const muzzle=TIP.set(.27,.07,0).multiplyScalar(k).applyQuaternion(item.quaternion).add(item.position),x0=muzzle.x,y0=muzzle.y,y1=aim.head+.1
      // Кольцо идёт от макушки к ботинкам и обратно ко лбу, луч держится за него: видно, что соперника пробивают, как товар.
      const u=clamp((a-.03)/(hit-.05)),y2=lerp(lerp(aim.head+.42,.3,Math.sin(pi*u)),y1,smooth((u-.8)/.2)),x2=X(dist-.5),far=Math.hypot(x2-x0,y2-y0),way=Math.atan2(y2-y0,x2-x0)
      beam.visible=fan.visible=a>0&&a<.56&&(a<hit||Math.sin(a*90)>-.3);lap.visible=a>0&&a<hit+.05
      beam.position.set((x0+x2)/2,(y0+y2)/2,muzzle.z+.02);beam.scale.set(far,a>hit-.02&&a<hit+.07?3.4:1.5,1);beam.rotation.z=way
      fan.position.set(x0,y0,muzzle.z-.02);fan.scale.set(far,.55,1);fan.rotation.z=way
      lap.position.set(X(dist),y2,.06);lap.scale.setScalar(smooth(a/.05)*(1+.25*smooth((a-hit+.02)/.06)));lap.scale.z*=.8
    }
    // Сияние разгорается, когда вещь уже в руке, и гаснет вместе с крупным планом.
    const own=g.cine?.id===i&&g.real<g.cine.until&&!f.move?.late,held=mid&&hero==='nastya',prize=own&&(held?mid3.set(hand.x,hand.y-.45,0):g.cine.small?acts?.prize??(item.visible?item.position:null):main&&['yanchik','nastya'].includes(hero)?hand:null)
    if(prize){const k=smooth((show-(held?.72:.16))/.16)*(1-smooth((show-(held?1.08:def.prep)+.12)/.12));halo.visible=k>.01;halo.position.set(prize.x,prize.y,-.62);halo.scale.setScalar((acts?.glory??3.4)*(.8+.2*k));halo.userData.shine(gleam,.62*k,Pult.settings.calm?0:g.real*.5)}
    if(main&&pc){
      // Держит ноутбук крышкой к зрителю и печатает, потом разворачивает экраном: «Готово!». Пошли ошибки: экран краснеет.
      const live=show>.06&&a<def.dur-.03,turned=smooth((show-1.36)/.2),open=smooth((show-.18)/.18),angle=-pi/2+.42+(pi-.16)*turned
      pc.visible=live;pc.userData.lid(open,show<1.29?0:a<hit?1:2)
      grip.L.at(pc.position) // лежит на дальней ладони
      pc.rotation.set(0,i?pi-angle:angle,0);pc.scale.setScalar(1.36*smooth((show-.06)/.12)*(1-smooth((a-def.dur+.15)/.1))+.001);pc.position.y+=.02*pc.scale.y
      falls.forEach((w,j)=>{
        const land=j<3?def.hits[0][0]+j*.05:def.hits[1][0]-.14+(j-3)*.05,u=(a-land+.3)/.3 // вторая волна чуть раньше большого окна, оно накрывает её сверху
        if(u<0||a>land+.42)return
        const drop=clamp(u)**2,after=clamp((a-land)/.42),way=[-1,1,.25][j%3]
        w.visible=true;w.position.set(X(dist+(j%3-1)*.36)+s*way*after*1.25,lerp(6.4,aim.head+.3-(j%3)*.26,drop)+after*.8-after*after*3,.8+j*.03)
        w.rotation.set(0,0,-s*way*(.12+after*1.5));w.scale.setScalar(1.35*(1-smooth((after-.7)/.3))+.001)
      })
      // Большое окно сбивает с ног и висит над лежачим. Закрылся щитом: окно отскакивает и падает.
      const foe=g.fighters[1-i],land=def.hits[1][0],u=(a-land+.26)/.26,down=['super','fall'].includes(foe.react?.name)&&foe.react.at>=began+land-.03
      if(u>0&&a<(down?2.3:land+.6)){
        const drop=clamp(u)**2,after=Math.max(0,a-land),away=smooth(after/.4),lost=clamp(after/.6);last.visible=true;last.userData.face.material=verdict(foe.hero)
        if(down||a<land)last.position.set(lerp(X(dist),X(dist+.95),away),lerp(lerp(7,aim.head+.1,drop),2.12+(Pult.settings.calm?0:.04*Math.sin(a*5)),away),lerp(1.25,-.3,away))
        else last.position.set(X(dist-.5*lost),aim.head+.1+1.2*lost-4*lost*lost,1)
        last.rotation.set(0,0,-s*(down||a<land?.1*Math.exp(-after*4)*Math.cos(after*22):2*lost));last.scale.setScalar((down?1-smooth((a-2.1)/.2):1-smooth((lost-.7)/.3))+.001)
      }
    }
  }
  return {update,items,seat:acts?.seat,get driving(){return !!acts?.rushing},get club(){return acts?.club??0},get beat(){return acts?.beat??0}}
}
// Ценник NETTO на лбу у того, кого пробили сканером.
export function pricetag(root){
  const g=group(root);g.visible=false
  mesh(g,new T.PlaneGeometry(.86,.44),new T.MeshBasicMaterial({map:texture((c,w,h)=>{
    c.fillStyle='#ffd21a';c.fillRect(0,0,w,h);c.fillStyle='#d3141c';c.fillRect(0,0,w,h*.25);c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle'
    c.font='900 '+h*.19+'px Arial';c.fillText('NETTO',w/2,h*.135);c.fillStyle='#d3141c';c.font='900 '+h*.52+'px Arial';c.fillText('-50%',w/2,h*.56,w*.92)
    c.fillStyle='#15161a';for(let x=w*.1,j=0;x<w*.9;j++){const t=[3,7,4,10,3,5,8][j*5%7];c.fillRect(x,h*.83,t,h*.13);x+=t+[4,3,7,5][j%4]} // штрихкод
  },512,262)}),0,0,0)
  return g
}
