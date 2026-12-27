// Хват: вещь лежит в руке, а не висит рядом с кулаком. Здесь записано, кто что держит и куда вещь повёрнута,
// а кисть подстраивается сама: поворачивается по вещи (не дальше, чем гнётся запястье), и пальцы сжимаются ровно по её толщине.
//
// holds[приём], holds['pick:боец'], holds['win:боец'], things[номер вещи с арены] → {R:хват, L:хват}, R — ближняя к зрителю рука.
// Хват — это объект:
//   r    — радиус того места вещи, что внутри кулака, в единицах арены (с учётом масштаба вещи);
//   up   — куда смотрит ось вещи от мизинца к большому пальцу: [x вперёд, y вверх, z к зрителю] или (show,a,p,limbs)=>[x,y,z],
//          show — часы картинки вместе с крупным планом, a — секунда приёма по тем же часам (см. moment в moves.js), p — поза тела, как в motion.js, limbs — где кулаки и стопы;
//   palm — вместо up: куда смотрит ладонь. Для плоского, для вещи на ладони и для вещи между двумя ладонями;
//   face — куда смотрят костяшки, если важно, куда вещь нацелена: сканер, горлышко. Без него они смотрят туда же, куда рука;
//   pose — поза пальцев вместо обхвата: 'tray' (плоская ладонь), 'cup' (горстью), 'plate' (плоское за край, большой палец сверху), 'pinch', 'point'… (см. FOLD в body.js);
//   seat — где на кисти лежит вещь, если не там, где обычно у этой позы: [к пальцам, к большому пальцу, от ладони];
//   when — (show,a)=>держит ли сейчас. Нет when — держит весь приём. Если за приём рука держит по-разному, вместо хвата список: работает первый, чьё время.
// Если вещь лежит между двумя ладонями, рядом с R и L стоит wide — её ширина: руки сами сойдутся или разойдутся до неё. Число или (show,a)=>число.
// Саму вещь ставит на место grips.R.put(вещь, как), на две руки — between и rod, а бросок из руки — thrown.
import {T,smooth} from './model.js'

/* ---------- кто что держит ---------- */
const {lerp}=T.MathUtils,pi=Math.PI
const lean=(back,out=0)=>[-Math.sin(back),Math.cos(back),out] // стоячая вещь: насколько отклонена назад и к зрителю
const swing=(a,at,from,to,after)=>lerp(lerp(from,to,smooth((a-at+.1)/.1)),after,smooth((a-at-.16)/.3)) // замах, удар, вернул
export const TRAY=.8 // когда Альбина отпускает лоток с баночками
export const FLIP=[.46,.7] // когда ёршик в воздухе, по часам картинки
export const DISC=[0,.75,.66] // как пластинка наклонена к зрителю
const DECK=[0,-.91,-.41] // ладонью на пульт
const toward=(a,b)=>(show,t,p,l)=>[l[b].x-l[a].x,l[b].y-l[a].y,l[b].z-l[a].z] // от кулака к кулаку
const palms=(when,pose='cup')=>({R:{pose,palm:toward('R','L'),when},L:{pose,palm:toward('L','R'),when}}) // ладони друг к другу, вещь между ними
const along=(show,a,p,l)=>[l.L.x-l.R.x,l.L.y-l.R.y,l.L.z-l.R.z] // вещь в обоих кулаках: от ближнего к дальнему
export const CORONA=1.17 // от донышка до места на горлышке, за которое держит Ирина Викторовна
export const SIP=.86 // сколько от кулака до губ, когда Ирина Викторовна затягивается
export const puff=(show,a,prep)=>show<prep?smooth((show-.52)/.13)*(1-smooth((show-1.04)/.12)):smooth((a-.36)/.1)*(1-smooth((a-.58)/.06)) // айкос у губ
const grown=(show,from=.1,over=.14)=>smooth((show-from)/over) // вещь выросла в руке
export const dipOf=high=>.3*smooth((high-2.38)/.7) // поднос с хот-догами: чем выше обе руки (сумма высот), тем сильнее он наклонён к зрителю
const flat=(show,a,p,l)=>[l.R.y-l.L.y,Math.max(.2,l.L.x-l.R.x),(l.L.x-l.R.x)*dipOf(l.R.y+l.L.y)] // ладони под подносом, вдоль его дна
const board=way=>[way*Math.cos(.6),0,way*Math.sin(.6)] // вдоль забора: он стоит наискосок, см. fence в portraits.js
export const holds={
  // Паша: бутылка стоит на дальней ладони, ближняя держит за горлышко. Дальней откручивает пробку, опрокидывает бутылку горлышком вниз, а пустой ладонью подгоняет: до дна!
  // Переворачивает через зрителя, чтобы донышко не прошло у него по лицу.
  pashaMini:{R:{r:.085,up:(show,a)=>{const e=smooth((a-.08)/.24),k=2.72*e+.05*Math.sin(a*55)*Number(a>.36&&a<.72);return [.1+.36*e,Math.cos(k),.1+.95*Math.sin(pi*e)]},when:(show,a)=>show>.08&&a<.8},
    L:[{pose:'tray',palm:[.05,1,.1],when:show=>show>.12&&show<.52},{pose:'cup',palm:[-.1,-1,.05],when:show=>show>.55&&show<.92},{pose:'tray',palm:[.1,1,.1],when:(show,a)=>a>.3&&a<.76}]},
  // Посылка: снизу ладонь, сверху прижата второй. В ударе остаётся одна нижняя.
  pashaUp:{R:{pose:'tray',palm:[.06,1,.05],when:(show,a)=>a<.24},L:{pose:'tray',palm:[.05,-1,.1],when:(show,a)=>a<.1}},
  // Забор держит за верх досок, сверху. Юля лезет следом.
  pasha:{R:{r:.052,up:board(-1),when:(show,a)=>a>.24&&a<.57},L:{r:.052,up:board(1),when:(show,a)=>a>.24&&a<.57}},
  ally:{R:{r:.052,up:board(-1),when:(show,a)=>a>.03&&a<.31},L:{r:.052,up:board(1),when:(show,a)=>a>.03&&a<.16}},
  // Щепоть моркови из миски, потом обе ладони под краем подноса, большие пальцы сверху. В конце дальняя: угощайся.
  pashaMid:{R:[{pose:'pinch',palm:[.1,-1,.2],when:(show,a)=>a>.09&&a<.46},{pose:'plate',palm:flat,when:(show,a)=>a>=.46&&a<.99}],
    L:[{pose:'plate',palm:flat,when:(show,a)=>a>.05&&a<.99},{pose:'tray',palm:[.1,1,.2],when:(show,a)=>a>1.03&&a<1.36}]},
  // Вовико: на выборе ближняя бутылка поднята за донышко, дальняя висит за горлышко. В победе чокается, а в ударе вверх бьёт донышком.
  'pick:voviko':{R:{r:.119,up:lean(-.12,.12)},L:{r:.056,up:lean(.1,.06)}},
  'win:voviko':{R:{r:.119,up:lean(-.1,.12)},L:{r:.119,up:lean(.1,.12)}},
  vovikoUp:{R:{r:.078,up:(show,a)=>lean(lerp(1.5,-.55,smooth((a-.06)/.1))+.5*smooth((a-.28)/.2)),when:(show,a)=>a<.5}},
  // Ёршик: показал щёткой вверх, подбросил, тот перевернулся, поймал за ручку щёткой вниз и макает. Ноутбук лежит на дальней ладони, ближняя печатает.
  vovikoMini:{R:[{pose:'cup',palm:[.1,1,.3],when:show=>show>FLIP[0]&&show<FLIP[1]-.03},{r:.05,up:show=>show<FLIP[1]?[.2,1,.12]:[.06,1,.06],when:(show,a)=>show>.08&&a<.03}]},
  voviko:{L:{pose:'tray',palm:[0,1,0],when:(show,a)=>show>.06&&a<1.31}},
  // Пластинка лежит на ближней ладони, дальней DiMos её скретчит. После броска ловит туда же.
  // Пульт: фейдер двигает двумя пальцами, пластинку ведёт раскрытой ладонью. Верх пульта наклонён к зрителю, см. booth.js.
  dimos:{R:{pose:'tray',palm:DECK,when:show=>show>.84&&show<1.22},L:[{pose:'pinch',palm:DECK,when:show=>show>.58&&show<.71},{pose:'tray',palm:DECK,when:show=>show>.71&&show<.83}]},
  dimosMini:{R:{pose:'tray',palm:DISC,when:(show,a)=>show>.08&&(a<.22||a>.86)},L:{pose:'tray',palm:DISC.map(v=>-v),when:show=>show>.2&&show<.76}},
  // Горшок между ладонями.
  yanchikMini:{...palms((show,a)=>show>.1&&a<.25),wide:show=>.6*grown(show)},
  // Сканер за рукоятку: на крупном плане повёрнут к зрителю, потом точно на соперника.
  nastyaMini:{R:{r:.13,up:[-.06,1,.08],face:show=>{const k=.5*(1-smooth((show-.66)/.14));return [Math.cos(k),0,Math.sin(k)]},when:show=>show>.08}},
  // Лизу берёт сзади за капюшон, а над головой держит на ладони.
  nastyaMid:{R:[{r:.12,up:[-.2,1,.2],when:(show,a)=>a>.23&&a<.38},{pose:'cup',palm:[0,1,.12],when:(show,a)=>a>=.38&&a<.755}]},
  // Водка: первые две за горлышко, в замахе донышко отстаёт, третью, самую большую, двумя руками.
  yanchikMid:{R:[{r:.1,up:(show,a)=>lean(-.5*smooth((a-.29)/.07),.06+.42*smooth((a-.29)/.07)),when:(show,a)=>a>.2&&a<.4},{pose:'cup',palm:toward('R','L'),when:(show,a)=>a>.73&&a<.94}],
    L:[{r:.09,up:lean(-.8),when:(show,a)=>a>.46&&a<.6},{pose:'cup',palm:toward('L','R'),when:(show,a)=>a>.73&&a<.94}],wide:(show,a)=>a>.73&&.54},
  // Баночки в лотке, лоток двумя руками. Потом лоток летит вниз, а баночки она ловит и кидает по одной.
  albinaMini:{R:[{pose:'cup',palm:toward('R','L'),when:show=>show>.08&&show<TRAY},{r:.2,up:(show,a)=>lean(-.5*smooth((a-.12)/.06)),when:(show,a)=>show>=TRAY&&a<.26||a>.42&&a<.58}],
    L:[{pose:'cup',palm:toward('L','R'),when:show=>show>.08&&show<TRAY},{r:.2,up:lean(-.3),when:(show,a)=>a>.28&&a<.42}],wide:show=>show<TRAY&&1.44*grown(show)},
  // Трусики растянуты за резинку: кулаки большими пальцами друг к другу.
  albinaMid:{R:[{r:.03,up:toward('R','L'),when:show=>show>.4&&show<.9},{r:.03,up:[.2,1,.2],when:(show,a)=>show>=.9&&a<.33||a>.68&&a<.82}],L:[{r:.03,up:toward('L','R'),when:show=>show>.4&&show<.86},{r:.03,up:[.2,1,.2],when:(show,a)=>a>.44&&a<.56}]},
  // «Корона»: ближняя ладонь под донышком, дальняя держит горлышко, трясёт и целится обеими. Так видно этикетку.
  iraMini:{R:{pose:'cup',palm:along,when:(show,a)=>show>.1&&a<1.04},L:{r:.105,up:along,when:(show,a)=>show>.1&&a<1.04},wide:show=>CORONA*grown(show,.12,.12)},
  iraMid:{R:{r:.15,up:(show,a)=>{const k=puff(show,a,1.3);return [.16-.55*k,1-.14*k,.06-.4*k]},bend:.97,when:(show,a)=>show>.1&&a<1.09}},
  // Телефон в дальней руке за нижний край, ближняя жмёт «играть».
  ira:{L:{pose:'plate',palm:[.12,.12,1],face:[.12,1,0],when:show=>show>.1&&show<3.55},R:{pose:'point',up:[-.3,1,.2],face:(show,a,p,l)=>[l.L.x-l.R.x+.1,l.L.y-l.R.y+.42,l.L.z-l.R.z+.14],when:show=>show>.96&&show<1.32}},
  // Пластинку DiMos держит за край: большой палец спереди, остальные сзади.
  'pick:dimos':{R:{pose:'plate',palm:[.1,0,1]}},
  // Букет держит за стебли.
  'pick:yanchik':{R:{r:.062,up:lean(0,.16)}},
  'win:yanchik':{R:{r:.062,up:lean(0,.1)}},
  yanchik:{R:{r:.088,up:(show,a)=>lean(swing(a,.5,.12+.75*smooth((show-.8)/.2),-.52,-.05),.1),when:(show,a)=>show>.12&&a<1.16}},
  yanchikUp:{R:{r:.068,up:(show,a)=>lean(swing(a,.15,.75,-.52,-.05),.1),when:(show,a)=>a<.5}},
  // Альбина пьёт из бутылки, Ирина Викторовна из кружки: p.sip наклоняет их к губам.
  'win:albina':{R:{r:.138,up:(show,a,p)=>lean(-.1+1.5*(p.sip??0),.1)}},
  'pick:ira':{L:{r:.026,up:lean(.03)}},
  'win:ira':{L:{r:.026,up:(show,a,p)=>lean(.03+.85*(p.sip??0))}},
}
// Вещи с арены: номера те же, что в gear.js. at — где рука держит вещь в стойке, лицо должно быть видно; how — за что держит, см. grips.R.put ниже.
export const things=[null,
  {at:[.3,.3,.6],R:{r:.104,up:[.05,1,.12]},how:{at:[-.36,0,0]}}, // круг висит на руке сбоку
  {at:[.5,.0,.6],R:{pose:'tray',palm:[.08,1,.05]},how:{at:[-.04,-.27,0]}}, // посылка на ладони, как у курьера
  {at:[.5,-.04,.6],R:{pose:'tray',palm:[.1,1,.05]},how:{at:[0,-.37,0],front:[0,0,1]}}, // папка стоит на ладони обложкой к зрителю
  {at:[.36,.1,.6],R:{r:.044,up:[.34,1,.12]},how:{at:[.76,.03,0],axis:[-1,-.083,0],front:[0,1,0]}}, // сковорода за ручку, как ракетка
  {at:[.48,-.02,.62],R:{pose:'cup',palm:[.1,1,.05]},how:{at:[0,-.4,0]}},
  {at:[.5,.0,.6],R:{pose:'cup',palm:[.1,1,.05]},how:{at:[0,-.37,0]}},
  {at:[.46,.5,.6],R:{r:.11,up:[.1,1,.08]},how:.08} // конус держит под самой макушкой
]
export const holdOf=(spec,show,a)=>Array.isArray(spec)?spec.find(one=>one.when(show,a))??null:spec&&(!spec.when||spec.when(show,a))?spec:null

/* ---------- кисть по вещи ---------- */
const U=new T.Vector3(),P=new T.Vector3(),BEND=.82 // насколько гнётся запястье: синус угла
// dir — куда смотрит предплечье, side — зеркало кисти (1 левая, −1 правая). В X и Y пишет оси кисти: к костяшкам и к большому пальцу.
const TURN=.9 // и вбок: угол
export function align(spec,dir,side,show,a,p,limbs,X,Y){
  const read=way=>typeof way==='function'?way(show,a,p,limbs):way
  U.set(...read(spec.up??spec.palm)).normalize()
  const s=U.dot(dir),most=spec.bend??(spec.palm?.94:BEND),k=Math.max(-most,Math.min(most,s))
  P.copy(U).addScaledVector(dir,-s);if(P.lengthSq()<1e-4)P.set(0,0,1).addScaledVector(dir,-dir.z)
  U.copy(dir).multiplyScalar(k).addScaledVector(P.normalize(),Math.sqrt(1-k*k)) // дальше запястье не гнётся: вещь наклоняется вместе с рукой
  X.copy(dir).addScaledVector(U,-k).normalize()
  if(spec.face){P.set(...read(spec.face));P.addScaledVector(U,-P.dot(U));if(P.lengthSq()>1e-4){const off=X.angleTo(P.normalize());X.lerp(P,off<TURN?1:TURN/off).normalize()}}
  if(spec.up)Y.copy(U);else Y.crossVectors(U,X).multiplyScalar(side)
}

/* ---------- вещь в кисти ---------- */
const X=new T.Vector3(),Y=new T.Vector3(),Z=new T.Vector3(),O=new T.Vector3(),A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3(),M=new T.Matrix4(),N=new T.Matrix4()
const PALM=[.03,0,.068],SEAT={plate:[.2,.02,.085],pinch:[.075,.13,.115]} // где лежит плоская вещь: на ладони, между пальцами, в щепоти
// O, X, Y — место и оси хвата в арене. Переводим их туда, где вещь живёт (второй игрок отражён в зеркале), и ставим вещь: её ось b ложится на X, a — на Y.
function settle(item,at,b=[1,0,0],a=[0,1,0]){
  const home=item.parent
  if(home){home.updateWorldMatrix(true,false);M.copy(home.matrixWorld).invert();O.applyMatrix4(M);X.transformDirection(M);Y.transformDirection(M)}
  Y.addScaledVector(X,-Y.dot(X)).normalize();Z.crossVectors(X,Y);M.makeBasis(X,Y,Z)
  A.set(...a).normalize();B.set(...b);B.addScaledVector(A,-A.dot(B)).normalize();C.crossVectors(B,A);N.makeBasis(B,A,C).transpose()
  item.quaternion.setFromRotationMatrix(M.multiply(N));item.position.copy(O).sub(A.set(...at).multiply(item.scale).applyQuaternion(item.quaternion))
}
// Место хвата одной кисти. put(вещь, y) ставит вещь так, что её ось y проходит сквозь кулак, а точка y на этой оси лежит в его середине.
// Вместо y можно {at:[x,y,z] — за какую точку держит, axis — какая ось вещи идёт вдоль кулака (у ладони: от ладони), front — какая смотрит вперёд, к костяшкам}.
// Масштаб вещи задавай до вызова.
export function gripOf(hand){
  const {pose,socket}=hand.userData,{flesh}=pose
  const frame=()=>{
    const {hold}=hand.userData,flat=hold?.palm,at=hold?.seat??SEAT[hold?.pose]??(flat&&PALM),node=at?flesh:socket;node.updateWorldMatrix(true,false)
    X.setFromMatrixColumn(node.matrixWorld,0).normalize();Y.setFromMatrixColumn(node.matrixWorld,flat?2:1).normalize()
    if(at)node.localToWorld(O.set(...at));else O.setFromMatrixPosition(node.matrixWorld)
  }
  return hand.userData.grip={
    put(item,how=0){const {at=[0,0,0],axis,front}=typeof how==='number'?{at:[0,how,0]}:how;frame();settle(item,at,front,axis)},
    // Середина хвата и ось вещи в координатах арены.
    at(out){frame();return out.copy(O)},
    axis(out){frame();return out.copy(Y)}
  }
}
// Вещь между двумя руками: середина между ладонями, x вещи от руки к руке, z к зрителю, верх — lift. at — какая точка вещи посередине.
const E=new T.Vector3(),F=new T.Vector3()
export function between(grips,item,{at=[0,0,0],lift=[0,1,0]}={}){
  grips.R.at(E);grips.L.at(F);O.addVectors(E,F).multiplyScalar(.5);E.sub(F).normalize();if(E.x<.1)E.negate();Y.set(...lift);Y.addScaledVector(E,-Y.dot(E)).normalize();X.copy(E)
  settle(item,at)
}
// Длинная вещь в двух кулаках: ось идёт от ближнего к дальнему, at — точка вещи в ближнем кулаке, front — какая её сторона смотрит к зрителю.
export function rod(grips,item,at=0,front=[0,0,1]){
  grips.R.at(E);grips.L.at(F);O.copy(E);Y.copy(F).sub(E).normalize();X.set(0,0,1);settle(item,[0,at,0],front)
}
// Бросок: пока вещь в руке, помним, где она. Отпустили — летит оттуда же, без скачка. put — как она лежит в руке, u — какую долю пути пролетела,
// to — куда, arc — насколько выгнута дуга, turn — на сколько повернулась в полёте.
const AHEAD=new T.Vector3(0,0,1)
export function thrown(){
  const p=new T.Vector3(),q=new T.Quaternion();let known=false
  return {
    p,forget(){known=false},
    go(item,put,u,to,arc=0,turn=0){
      if(u<=0||!known){put();p.copy(item.position);q.copy(item.quaternion);known=true}
      if(u>0){item.position.lerpVectors(p,to,u);item.position.y+=arc*Math.sin(Math.PI*u);item.quaternion.setFromAxisAngle(AHEAD,turn).multiply(q)}
    }
  }
}
