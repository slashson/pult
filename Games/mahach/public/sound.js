// Звуки синтезируем на лету и отдаём в общий микшер PALY.
let hiss,wood,bus=null // bus — отдельный выход для звуков одного приёма: сорвали приём, замолчали и они
function noise(c){
  if(hiss)return hiss
  hiss=c.createBuffer(1,c.sampleRate*1.5,c.sampleRate)
  const d=hiss.getChannelData(0)
  for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
  return hiss
}
export function tone(freq,duration=.18,type='sine',end=freq,volume=.19,delay=0){
  const {context:c,sounds}=Pult.audio,t=c.currentTime+delay,o=c.createOscillator(),g=c.createGain()
  o.type=type;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(Math.max(1,end),t+duration)
  g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(volume,t+.008);g.gain.exponentialRampToValueAtTime(.001,t+duration)
  o.connect(g).connect(bus??sounds);o.start(t);o.stop(t+duration)
}
// Шум через фильтр: хлопки, свист, крик зала. rise — доля времени на нарастание.
function burst(from,to,duration,volume,{type='bandpass',q=1,delay=0,rise=.02}={}){
  const {context:c,sounds}=Pult.audio,t=c.currentTime+delay,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain()
  s.buffer=noise(c);s.loop=true
  f.type=type;f.Q.value=q;f.frequency.setValueAtTime(from,t);f.frequency.exponentialRampToValueAtTime(to,t+duration)
  g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(volume,t+duration*rise);g.gain.exponentialRampToValueAtTime(.001,t+duration)
  s.connect(f).connect(g).connect(bus??sounds);s.start(t,Math.random());s.stop(t+duration)
}
export function impact(kind){
  if(kind==='light'){burst(2800,900,.055,.26,{q:.8});tone(230,.1,'triangle',80,.16);return}
  const big=kind==='power'?2:kind==='heavy'?1:0
  // Шлепок, тело удара и низкий толчок.
  burst(2600,520,.075+.05*big,.42+.1*big,{q:.7});burst(900,120,.13+.09*big,.4,{type:'lowpass'})
  tone(190-28*big,.17+.12*big,'triangle',42,.36+.05*big);tone(88,.2+.2*big,'sine',30,.34+.07*big)
  if(big===2){tone(56,.85,'sine',21,.46,.03);burst(500,70,.8,.32,{type:'lowpass',delay:.02})}
}
export function whoosh(big){
  burst(big?420:760,big?1900:2500,big?.26:.14,big?.2:.13,{q:1.5,rise:.6})
}
export function clang(big){
  for(const [f,v] of [[1870,.1],[2790,.075],[4130,.05]])tone(f,big?.55:.24,'triangle',f*.985,big?v:v*.6)
  burst(6200,2600,.09,big?.3:.16,{q:1.2})
}
export function roar(volume){
  burst(620,980,1.5,.15*volume,{q:.8,rise:.18});burst(1300,1750,1.2,.08*volume,{q:1.6,rise:.25,delay:.05})
}
export function bell(){
  for(const f of [621,917,1375])tone(f,.76,'sine',f*.998,.1)
}
export function ending(stage){
  const melody=[[493,369,246,123],[523,659,784,1046],[392,349,261,196],[659,784,988,1318],[587,740,880,1175],[523,659,587,784]][stage]
  melody.forEach((v,i)=>tone(v,.45,'triangle',v,.24,.1+i*.117))
  if(stage===3)for(const f of [354,883,1486])tone(f,.83,'sine',f*.96,.17,1)
  // Тележка гремит, касса пробивает ценник.
  if(stage===4){
    for(let i=0;i<7;i++)burst(5200-i*300,2400,.05,.13,{q:2,delay:.12+i*.075})
    tone(1480,.13,'square',1480,.05,1.42);for(const f of [2093,2637,3136])tone(f,.5,'triangle',f*.995,.07,1.56)
  }
  // Утка пищит, когда на неё давят, и ещё раз потише, когда расправляется.
  if(stage===5)for(const [d,v] of [[.92,.17],[1.32,.1],[1.7,.06]]){tone(620,.13,'sawtooth',1150,v,d);tone(1150,.16,'sawtooth',540,v,d+.12);tone(1240,.2,'triangle',2300,v,d)}
  tone(154,.49,'triangle',32,.38,stage===0?1.18:.64)
}
// Звуки добиваний бойцов, по шагам из cues.js.
const finals={
  thud(){crash(0);burst(240,60,.4,.3,{type:'lowpass'})},
  // Вентилятор: щелчок рубильника, мотор раскручивается, ветер воет.
  engine(){tone(1500,.05,'square',700,.12);tone(48,3.6,'sawtooth',132,.16,.05);tone(96,3.6,'triangle',268,.1,.05);for(const [d,f] of [[.2,480],[.9,760],[1.7,620],[2.4,980],[3,820]]){burst(f,f*1.9,.95,.4,{q:2.6,delay:d,rise:.5});tone(f,.9,'sine',f*1.4,.025,d)}},
  gulp(){for(let i=0;i<5;i++){tone(170+i%2*30,.1,'sine',380,.24,i*.19);burst(500,260,.05,.12,{delay:i*.19+.07})}},
  gush(){burst(1100,2600,2.25,.5,{q:.5,rise:.08});burst(320,520,2.25,.4,{type:'lowpass',rise:.1});for(let i=0;i<11;i++)tone(150+i*14,.12,'sine',330+i*24,.12,.15+i*.19)},
  stretch(){for(let i=0;i<7;i++)tone(240+i*46,.2,'sawtooth',300+i*70,.035+.006*i,i*.25)},
  pop(){crash(0);tone(900,.1,'square',90,.3);splash(0,.7);splash(.12,.5);splash(.3,.35);burst(2600,500,1.1,.5,{q:.4,rise:.03});burst(5200,1800,1.3,.2,{q:.5,delay:.25})},
  poke(){burst(700,240,.1,.34,{type:'lowpass'});tone(420,.12,'triangle',240,.18)},
  drop(){crash(0);tone(70,.4,'sine',30,.4)},
  whistle(){[784,988,1175,988,1319].forEach((f,i)=>tone(f,.14,'sine',f*1.02,.09,i*.12))},
  bonk(){tone(180,.26,'sine',720,.3);splash(0,.34);burst(900,300,.12,.4,{type:'lowpass'})},
  launch(){tone(260,.34,'triangle',1900,.2);swish(0,.3)},
  crack(){crash(0);burst(1800,300,.3,.5,{q:.5});for(let i=0;i<6;i++)burst(1500-i*150,500,.06,.18,{q:1.2,delay:.2+i*.09})},
  water(){for(let i=0;i<14;i++){burst(3000+i%3*700,1700,.12,.1,{q:.8,delay:i*.08});tone(500+i%4*130,.06,'sine',900+i%3*200,.05,i*.08)}},
  grow(){tone(170,.95,'triangle',880,.17);for(let i=0;i<6;i++)burst(900+i*300,1800+i*300,.08,.12,{q:3,delay:i*.15})},
  bloom(){[784,988,1175,1568].forEach((f,i)=>ding(f,.14,i*.06))},
  steps(){for(let i=0;i<9;i++)burst(420,120,.07,.34,{type:'lowpass',delay:i*.11})},
  clank(){for(const [f,d] of [[310,0],[467,0],[742,.01],[290,.3]])tone(f,.5,'triangle',f*.97,.12,d)},
  acid(){for(let i=0;i<6;i++)tone(190+i%3*50,.16,'sine',330+i%2*80,.16,i*.18);burst(2400,900,1.2,.2,{q:.6,rise:.1})},
  melt(){burst(6200,2200,1.3,.24,{q:.6,rise:.2});tone(420,1.2,'sawtooth',50,.09)},
  irina(){tape('irina',1.15,[0,.5,1.77])},
  song(){tape('pesnya',1,[.87,3.01,4.3])},
  // Хруст: сухие щелчки один за другим и глухой удар.
  crunch(){for(let i=0;i<9;i++)burst(2600-i%4*420,700,.035,.42,{q:1.4,delay:i*.021+.012*(i%3)});burst(420,110,.16,.5,{type:'lowpass',delay:.16});tone(150,.16,'triangle',60,.22,.16)},
  // Ткань рвётся; клешня щёлкает; лапы вылезают одна за другой.
  tear(){burst(1400,4200,.3,.55,{q:.8,rise:.1});for(let i=0;i<9;i++)burst(1800+i*260,900,.03,.3,{q:1.6,delay:i*.028})},
  snip(){burst(3600,1500,.04,.5,{q:1.5});tone(1250,.06,'square',620,.09);burst(2600,900,.05,.35,{q:1.2,delay:.05})},
  sprout(){[320,420,540,690,860].forEach((f,i)=>tone(f,.12,'triangle',f*1.7,.18,i*.09))},
  burp(){tone(92,.42,'sawtooth',58,.2);tone(140,.36,'square',74,.07,.02);burst(420,180,.36,.2,{type:'lowpass'})},
  retch(){tone(210,.5,'sawtooth',96,.13);tone(118,.5,'square',70,.06);burst(900,420,.6,.42,{q:.7,rise:.05});burst(1700,600,.45,.2,{q:1.2,delay:.12});for(let i=0;i<5;i++)burst(520,160,.07,.26,{type:'lowpass',delay:.36+i*.075})},
  // Маникюрный фрезер: щелчок, тонкий вой мотора, скрежет, выдох на насадку.
  toggle(){tone(1700,.04,'square',900,.13);burst(3000,1200,.03,.3,{q:1.4})},
  whirr(){tone(180,4.3,'sawtooth',620,.045);tone(360,4.3,'triangle',1240,.05);burst(3200,4200,4.3,.07,{q:3,rise:.3})},
  drill(){tone(760,1,'sawtooth',430,.09);tone(1130,1,'square',690,.045,.03);burst(2600,1700,1,.5,{q:1.1,rise:.06});for(let i=0;i<9;i++)burst(900+i%3*260,500,.05,.22,{delay:.06+i*.1})},
  blow(){burst(900,2600,.5,.5,{q:.7,rise:.12})},
  // Автобус 60: приехал и зашипел тормозами, двери, удар с разворота, уехал с гудком.
  arrive(){tone(92,1.5,'sawtooth',46,.2);tone(184,1.5,'triangle',80,.12);burst(500,180,1.4,.5,{type:'lowpass'});burst(1500,700,1.2,.3,{q:.6,delay:.1});tone(1900,.45,'sine',1500,.035,.95);burst(4200,1800,.5,.45,{q:.8,delay:1.42})},
  doors(){burst(3800,1500,.32,.42,{q:.8});tone(150,.12,'triangle',70,.25,.28);burst(500,200,.1,.4,{type:'lowpass',delay:.28})},
  punch(){burst(700,2600,.1,.4,{q:1});tone(150,.4,'sine',38,.6,.03);burst(1600,260,.16,1,{q:.6,delay:.03});crash()},
  depart(){for(const d of [0,.24])for(const f of [392,494])tone(f,.17,'square',f*.99,.06,d);tone(52,1.7,'sawtooth',128,.2,.1);tone(104,1.7,'triangle',250,.12,.1);burst(180,620,1.6,.5,{type:'lowpass',delay:.1})},
  // Батон по голове, тележка грохнулась, тележка покатилась.
  baton(){burst(900,240,.11,.8,{type:'lowpass'});tone(210,.12,'triangle',90,.35);for(let i=0;i<4;i++)burst(4200-i*500,2400,.025,.22,{delay:.03+i*.022})},
  trolley(){crash(0);for(const [f,d] of [[523,0],[831,.02],[1244,.05],[1661,.09],[988,.16],[1397,.24]])tone(f,.3,'triangle',f*.97,.1,d);burst(3800,1400,.35,.45,{q:.7})},
  rattle(){for(let i=0;i<16;i++){const d=i*.065;tone(1100+i%3*330,.05,'square',900,.05*(1-i/20),d);burst(2600,900,.05,.35*(1-i/20),{delay:d})}burst(240,120,1.1,.4,{type:'lowpass'})},
  // «Гвоздь программы»: щелчок, программа открылась, гвоздь, и техно 140 ударов в минуту. Двенадцатая бочка — взрыв, на пятнадцатой тело падает.
  click(){burst(3200,1500,.03,.4,{q:1});tone(1400,.03,'square',900,.05)},
  boot8(){[523,784,1047].forEach((f,i)=>tone(f,.16,'triangle',f,.1,i*.07))},
  spike(){burst(5200,1800,.05,.6,{q:.8});for(const f of [1180,1930,3150])tone(f,.22,'triangle',f*.98,.09);tone(170,.12,'sine',60,.5);splash(.03,.4)},
  rave(){
    const B=60/140,last=17,now=Pult.audio.context.currentTime,v=song?.volume;v?.setTargetAtTime(0,now,.03);v?.setTargetAtTime(.3,now+last*B+.3,.4)
    for(let k=0;k<=last;k++){
      const at=k*B,soft=k>14?.6-.13*(k-15):1;if(k===11){}else{tone(168,.3,'sine',41,.85*soft,at);tone(82,.2,'square',38,.11*soft,at);burst(2600,500,.025,.55*soft,{delay:at})}
      // Гул между бочками, тарелка на слабую долю, кислотная партия.
      for(const j of [1,2,3])tone(k%4===3?49:41,.1,'sawtooth',36,.17*soft,at+j*B/4)
      burst(9500,7200,.07,.3*soft,{q:.7,delay:at+B/2});if(k%2)burst(2100,1300,.13,.42*soft,{q:.6,delay:at})
      if(k>=2&&k<11)for(let j=0;j<4;j++){const f=[82,82,164,98,82,123,82,196][(k*4+j)%8]*(k>7?1.5:1);tone(f*2,.09,'sawtooth',f*(1.2+k*.12),.05+.004*k,at+j*B/4)}
    }
    // Нарастание перед взрывом: дробь всё чаще и вой вверх, потом полдоли тишины.
    for(let j=0;j<28;j++){const u=j/28,at=(8+3.4*(1-(1-u)**1.5))*B;burst(1800+1600*u,1100,.05,.12+.3*u,{q:.7,delay:at})}
    tone(180,3.4*B,'sawtooth',1500,.07,8*B);burst(500,8000,3.4*B,.2,{q:1.4,delay:8*B,rise:3.2*B})
    const boom=12*B;crash(boom);crash(boom+.05);tone(110,.9,'sine',28,.9,boom);burst(1400,120,.8,1,{type:'lowpass',delay:boom});for(let j=0;j<7;j++)splash(boom+.06+j*.08,.55)
    for(const k of [13,14])splash(k*B,.4);crash(15*B+.42);splash(15*B+.45,.5)
  },
  // «На вертушку!»: мотор раскрутился, игла села и пошёл хаус, потом она упёрлась в Диму: один и тот же кусок заедает восемь раз и садится всё ниже.
  spinup(){tone(40,1.1,'sawtooth',120,.12);burst(200,900,1,.2,{type:'lowpass'})},
  groove(){
    burst(3200,900,.09,.7,{q:.6});for(let i=0;i<14;i++)burst(5200+i%3*900,3000,.012,.22,{delay:i*.11});const B=.48
    for(let k=0;k<3;k++){tone(150,.22,'sine',44,.7,k*B+.1);burst(8800,7000,.06,.22,{q:.7,delay:k*B+.1+B/2});for(const f of [220,277,330,415])tone(f,.16,'sawtooth',f,.04,k*B+.1+B/2)}
  },
  stuck(){
    const now=Pult.audio.context.currentTime,v=song?.volume;v?.setTargetAtTime(0,now,.03);v?.setTargetAtTime(.3,now+4.6,.4)
    for(let k=0;k<8;k++){const at=k*.46,p=1-.075*k // пластинка тормозит, тон ползёт вниз
      tone(150*p,.24,'sine',40*p,.8,at);for(const f of [220,277,330,415]){tone(f*p,.13,'sawtooth',f*p*.93,.06,at);tone(f*p,.08,'sawtooth',f*p*1.5,.05,at+.23)}
      burst(2600*p,420,.2,.75,{q:.9,delay:at});tone(720*p,.2,'sawtooth',260*p,.12,at);burst(500,2600,.09,.5,{q:1.2,delay:at+.23});splash(at+.03,.5);splash(at+.13,.3)}
  },
  unplug(){tone(300,1.5,'sawtooth',28,.16);tone(150,1.5,'square',18,.08);burst(1600,90,1.3,.35,{type:'lowpass'});splash(.05,.5)},
  // Сцена с глазами: сердце, насадка вошла и мотор просел, фонтан, рывок с хлопком.
  heart(){for(const d of [0,.34]){tone(62,.16,'sine',38,.7,d);tone(54,.2,'sine',32,.5,d+.13)}tone(900,.75,'sine',1500,.03)},
  pierce(){tone(1500,.22,'sawtooth',420,.16);tone(420,.85,'sawtooth',250,.13,.16);tone(610,.85,'square',330,.05,.16);burst(1500,320,.2,.9,{q:.6});for(let i=0;i<10;i++)burst(700+i%3*260,240,.06,.42,{type:'lowpass',delay:.08+i*.085})},
  gore(){burst(900,2200,.85,.4,{q:.5,rise:.1});for(let i=0;i<9;i++){splash(.05+i*.09,.3);tone(190+i%4*70,.07,'sine',90,.12,i*.09)}},
  yank(){burst(400,2600,.12,.6,{q:.8});tone(260,.12,'square',1300,.2);tone(950,.12,'square',90,.32,.12);splash(.12,.9);crash(.12)},
  boot(){burst(520,120,.14,.6,{type:'lowpass'});tone(130,.2,'sine',55,.36);for(const f of [330,505])tone(f,.22,'triangle',f*.96,.08,.04)},
  smash(){crash(0);burst(5200,2400,.5,.9,{q:.5});for(let i=0;i<12;i++)ding(2100+i%5*430,.07,.02+i*.045);burst(900,2600,.5,.4,{q:.6,rise:.05,delay:.05});tone(150,.3,'sine',40,.5)},
  drag(){for(let i=0;i<5;i++)burst(520+i%2*160,300,.16,.26,{type:'lowpass',rise:.06,delay:i*.2})},
  slap(){burst(2400,600,.07,.6,{q:.7});tone(300,.08,'triangle',150,.2)},
  bubbles(){for(let i=0;i<5;i++)tone(180+i%3*70,.1,'sine',520+i%2*160,.17,i*.13)}
}
// Все звуки одного добивания идут через свой выход, чтобы их можно было оборвать на полуслове.
let stage=null,playback=null
export function finale(name){
  const {context:c,sounds}=Pult.audio
  if(!stage){stage=c.createGain();stage.connect(sounds)}
  const was=bus;bus=stage;finals[name]?.();bus=was
}
// Добивание прервали: его звуки и запись замолкают, музыка боя возвращается.
export function cutFinale(){
  if(!stage)return
  const now=Pult.audio.context.currentTime,v=song?.volume
  stage.gain.setTargetAtTime(0,now,.05);stage=null;playback?.stop(.2);playback=null
  v?.cancelScheduledValues(now);v?.setTargetAtTime(.3,now+.1,.3)
}
// Кусты шуршат, кабан хрюкает и визжит, баночка бьётся и шипит.
export function rustle(){for(let i=0;i<7;i++)burst(2600+i%3*900,1500,.1,.1,{q:.9,delay:i*.09,rise:.3})}
export function oink(n){
  for(let i=0;i<3;i++){tone(118-n*12,.09,'sawtooth',72,.12,i*.11);burst(760,320,.09,.2,{q:3,delay:i*.11})}
  if(n)tone(640,.16,'sawtooth',1420,.05,.08);tone(1420,.22,'sawtooth',520,.045,.24)
}
export function shatter(){for(const f of [3100,4300,5600])tone(f,.12,'triangle',f*.96,.05,f/90000);burst(6800,3800,.09,.24,{q:.9});burst(5200,2600,.5,.07,{q:.6,delay:.05})}
// Звуки мини и средних суперов стоят по картинке. show — секунда крупного плана, at — секунда самого приёма, обе превращаются в задержку от касания.
const ding=(f,v,delay)=>{for(const k of [1,2.76])tone(f*k,.32,'sine',f*k*.995,v/k,delay)}
const splash=(delay,v=.26)=>{burst(1500,260,.3,v,{type:'lowpass',delay});burst(4200,1700,.2,v*.5,{q:.7,delay:delay+.03})}
const swish=(delay,v=.18)=>burst(480,2200,.22,v*1.6,{q:1.5,delay,rise:.6})
const crash=delay=>{burst(700,90,.24,.42,{type:'lowpass',delay});tone(92,.34,'sine',34,.36,delay)}
const foleys={
  // Чокнулся с воздухом, выдернул пробку, льёт соперника в горло: бульк за бульком.
  pashaMini(show,at){ding(1960,.1,show(.3));ding(2340,.07,show(.46));tone(340,.07,'triangle',1050,.2,show(.84));for(let i=0;i<6;i++)tone(210+i*26,.09,'sine',400+i*34,.2,at(.42)+.04+i*.105)},
  // Унитаз встал на пол, ёршик макнули, а вылетел он из другого.
  vovikoMini(show,at){crash(show(.5));ding(760,.06,show(.52));splash(show(.82));splash(show(.98),.14);tone(150,.3,'sine',620,.22,at(.3));splash(at(.4),.3)},
  // Скретч, пока крутит пластинку, свист туда и обратно.
  dimosMini(show,at){for(let i=0;i<4;i++){burst(i%2?2600:700,i%2?700:2600,.09,.42,{q:2.2,delay:show(.28+i*.11)});tone(i%2?640:240,.09,'sawtooth',i%2?240:640,.09,show(.28+i*.11))}for(let i=0;i<5;i++)burst(900+i*160,1900,.06,.24,{q:2,delay:at(.2)+i*.055});swish(at(.52),.2)},
  yanchikMini(show,at){ding(620,.07,show(.24));for(const s of [.6,.7])burst(2300,4600,.09,.08,{q:1.6,delay:show(s),rise:.7});swish(at(.24),.22);burst(1900,300,.22,.34,{q:.6,delay:at(.46)});for(const f of [980,1430,2210])tone(f,.1,'triangle',f*.9,.06,at(.46)+f/60000)},
  // Сканер пищит, пока ищет код, и громко, когда нашёл.
  nastyaMini(show,at){tone(1980,.08,'square',1980,.07,show(.3));tone(2480,.08,'square',2480,.07,show(.42));for(const a of [.12,.2,.28])tone(1480,.045,'square',1480,.06,at(a))},
  albinaMini(show,at){[1320,1660,2090].forEach((f,i)=>ding(f,.12,show(.24+i*.09)));burst(3200,5200,.4,.05,{q:.8,delay:show(.4),rise:.4});for(const a of [.24,.4,.56])swish(at(a),.13)},
  // Трясёт «Корону», пробка вылетает, струя шипит.
  iraMini(show,at){for(let i=0;i<8;i++)burst(900,2400,.06,.17,{q:1.4,delay:show(.36+i*.075)});tone(300,.09,'triangle',980,.24,show(.83));burst(3000,5200,.3,.14,{q:.7,delay:show(.84),rise:.2});burst(2600,6800,at(1)-at(.36),.24,{q:.6,delay:at(.36),rise:.12});splash(at(.6),.2)},
  // Хот-доги шкворчат и ложатся стопками, поднос подлетает.
  pashaMid(show,at){burst(5200,7400,1,.09,{q:.6,delay:show(.1),rise:.3});for(let i=0;i<9;i++)tone(170+i%3*30,.06,'triangle',90,.13,show(.36+i*.065));crash(at(.62));swish(at(.64),.24)},
  // Кричит «Настя!», шлёпается на пол, она выскакивает.
  vovikoMid(show,at){for(let k=0;k<3;k++)tone(720+k*60,.18,'triangle',1050-k*40,.16,show(.05+k*.17));burst(420,110,.16,.26,{type:'lowpass',delay:show(.6)});swish(at(.38),.26)},
  // Подлетает с визгом шин, сигналит, газует.
  dimosMid(show,at){burst(300,900,.6,.16,{type:'lowpass',delay:show(0),rise:.7});tone(1100,.36,'sawtooth',620,.05,show(.36));for(const a of [.78,.94])for(const hz of [392,494])tone(hz,.12,'square',hz,.06,show(a));tone(70,.8,'sawtooth',230,.15,at(.46))},
  // Ларёк упал, бутылка звякнула.
  yanchikMid(show,at){tone(1500,.5,'sine',320,.05,show(.1));crash(at(.17));burst(2600,900,.25,.2,{q:.7,delay:at(.17)});ding(1760,.1,at(.24));ding(2210,.06,at(.27));for(const a of [.4,.6,.94])swish(at(a),.15)},
  // Свистнула, Лиза прибежала, схватила за шкирку, прицелилась ею, как дротиком, бросила.
  nastyaMid(show,at){tone(1900,.16,'sine',2500,.12,show(.04));for(let i=0;i<6;i++)burst(420,130,.06,.36,{type:'lowpass',delay:show(.16+i*.09)});burst(1500,2600,.12,.16,{q:1.4,delay:at(.25)});tone(520,.16,'triangle',980,.11,at(.27));[.46,.57].forEach(a=>swish(at(a),.1));tone(620,.42,'triangle',1700,.12,at(.72));swish(at(.71),.3)},
  albinaMid(show,at){tone(180,.24,'triangle',120,.2,show(.12));tone(260,.3,'triangle',250,.12,show(.34));for(const a of [.33,.56,.82])swish(at(a),.17)},
  // Затяжка: стик потрескивает, дым выходит, плевок, айкос летит.
  iraMid(show,at){tone(880,.07,'sine',880,.06,show(.3));tone(1175,.09,'sine',1175,.05,show(.38));burst(1300,3200,.42,.22,{q:1.8,delay:show(.68),rise:.75});for(let i=0;i<5;i++)burst(5200,3000,.02,.07,{q:2,delay:show(.72+i*.07)});burst(1500,600,.6,.26,{q:.7,delay:at(.06),rise:.2});burst(1800,3600,.06,.3,{q:1.2,delay:at(.73)});swish(at(1.08),.2)}
}
export function foley(name,show,at){
  const {context:c,sounds}=Pult.audio,own=bus=c.createGain();own.connect(sounds);foleys[name]?.(show,at);bus=null
  return ()=>own.gain.setTargetAtTime(0,c.currentTime,.04)
}

/* ---------- Never Fake: главный супер Иры ---------- */
// Отрывок трека Павла Петрова лежит в never-fake.mp3 только на Маке: в GitHub ему нельзя, см. BRIEF.md.
// Нет файла — играет свой короткий бит с той же скоростью, 125 ударов в минуту, и супер работает так же.
let club,playing,hushed=false // hushed — музыку боя заглушили, её надо вернуть, даже если трек так и не начался
export async function loadTrack(){
  try{
    // MP3 начинается с крошечной тишины, а первая доля должна прийти ровно по касанию: отрезаем её.
    const from=await Pult.audio.load('never-fake.mp3'),d=from.getChannelData(0);let n=0
    while(n<d.length&&Math.abs(d[n])<.02)n++
    const out=new AudioBuffer({length:from.length-n,numberOfChannels:from.numberOfChannels,sampleRate:from.sampleRate})
    for(let c=0;c<from.numberOfChannels;c++)out.copyToChannel(from.getChannelData(c).subarray(n),c)
    club=out
  }catch{club=null}
}
function techno(c){
  const rate=c.sampleRate,beat=.48,size=Math.round(beat*12*rate),out=c.createBuffer(1,size,rate),d=out.getChannelData(0)
  for(let i=0;i<size;i++){
    const t=i/rate,k=t%beat,o=(t+beat/2)%beat,s=t%(beat/4),n=Math.floor(t/beat*4)
    d[i]=Math.tanh(1.5*Math.sin(6.283*(44*k+8*(1-Math.exp(-k*30))))*Math.exp(-k*7)+.5*Math.tanh(3*Math.sin(6.283*[49,49,58.3,49][Math.floor(t/beat)%4]*t))*Math.min(1,k*9)*.5
      +(Math.random()*2-1)*(.2*Math.exp(-o*26)+.06*Math.exp(-s*70))+.14*Math.sin(6.283*[392,466,587,466,392,784,587,466][n%8]*t)*Math.exp(-s*16))*.8
  }
  return out
}
// Колонка выезжает, нарастает шум, музыка боя уходит.
export function riser(){
  const now=Pult.audio.context.currentTime
  hushed=true;song?.volume?.cancelScheduledValues(now);song?.volume?.setTargetAtTime(0,now,.12)
  tone(46,.42,'sawtooth',88,.12,.38);burst(180,520,.36,.3,{type:'lowpass',delay:.38});tone(1560,.05,'sine',1560,.06,.2)
  burst(400,7200,.74,.12,{q:1.2,delay:.46,rise:.96});tone(120,.72,'sawtooth',480,.035,.48)
}
export function neverFake(on){
  const {context:c}=Pult.audio
  if(on){playing??=Pult.audio.play(club??=techno(c),{volume:.95});return}
  playing?.stop(.9);playing=null
  if(hushed)song?.volume?.setTargetAtTime(.3,c.currentTime+.5,.35)
  hushed=false
}
/* ---------- записи Вовы в добиваниях: пылесос Ирины Викторовны и песня Вовико ---------- */
const tapes={}
export async function loadTapes(){for(const name of ['irina','pesnya'])try{tapes[name]=await Pult.audio.load(name+'.mp3')}catch{tapes[name]=null}}
function tape(name,volume,spare){
  const own=tapes[name];if(!own){spare.forEach(at=>crash(at));return} // файла нет: хотя бы грохот
  const now=Pult.audio.context.currentTime,v=song?.volume
  playback=Pult.audio.play(own,{volume});v?.setTargetAtTime(.03,now,.1);v?.setTargetAtTime(.3,now+own.duration,.4)
}
/* ---------- дождь на парковке: ровный шум и капли вразнобой ---------- */
let shower,pouring
function drops(c){
  if(shower)return shower
  const rate=c.sampleRate,size=rate*5,seam=rate>>1,raw=new Float32Array(size+seam);let high=0,low=0
  shower=c.createBuffer(1,size,rate);const d=shower.getChannelData(0)
  for(let i=0;i<raw.length;i++){high+=(Math.random()*2-1-high)*.4;low+=(high-low)*.05;raw[i]=(high-low)*(.5+.08*Math.sin(i/rate*1.7)+.05*Math.sin(i/rate*4.3))}
  // Конец петли плавно переходит в начало, стыка не слышно.
  for(let i=0;i<size;i++){const u=Math.min(1,i/seam);d[i]=raw[i]*Math.sqrt(u)+(u<1?raw[size+i]*Math.sqrt(1-u):0)}
  for(let k=0;k<240;k++){
    const from=Math.floor(Math.random()*size),f=800+Math.random()*2400,v=.04+Math.random()*.14
    for(let i=0;i<rate*.03;i++){const t=i/rate;d[(from+i)%size]+=Math.sin(6.283*f*t*(1+t*7))*Math.exp(-t*180)*v}
  }
  return shower
}
export function rainfall(on){
  if(!on===!pouring)return
  if(on)pouring=Pult.audio.play(drops(Pult.audio.context),{volume:.03,loop:true})
  else{pouring.stop(.8);pouring=null}
}
// Спиной об край арены: у каждой вещи свой голос. Имена стоят в rules.js, поле borders.
const bumps={
  bass(){tone(64,.55,'sine',30,.42);tone(128,.24,'triangle',52,.16);burst(300,60,.34,.24,{type:'lowpass'})}, // басовик выдохнул
  glass(){burst(700,160,.14,.26,{type:'lowpass'});for(let i=0;i<7;i++)tone(2150+i*5%7*330,.17,'sine',2120+i*5%7*330,.04,.03+i*.047)},
  cart(){burst(420,120,.14,.24,{type:'lowpass'});for(let i=0;i<8;i++)burst(5000-i*320,2300,.05,.14*(1-i/11),{q:2,delay:i*.045})},
  boxes(){for(let i=0;i<4;i++)burst(560-i*70,130,.13,.3-.06*i,{type:'lowpass',delay:i*.075})},
  drawer(){burst(460,120,.15,.3,{type:'lowpass'});for(let i=0;i<3;i++){burst(1500-i*150,620,.07,.14,{q:1.2,delay:.07+i*.085});tone(840-i*90,.05,'triangle',560,.05,.1+i*.085)}},
  copier(){burst(700,180,.13,.28,{type:'lowpass'});tone(300,.7,'sawtooth',400,.02,.1);for(let i=0;i<5;i++)burst(3600,1700,.06,.11,{q:.9,delay:.18+i*.1})},
  car(){burst(380,90,.2,.34,{type:'lowpass'});tone(136,.2,'triangle',66,.18);for(const d of [.26,.6])for(const f of [415,523])tone(f,.2,'square',f,.028,d)}, // капот, потом клаксон
  fence(){burst(3200,1400,.26,.15,{q:1.5});for(let i=0;i<9;i++)tone(610+i*4%5*170,.12,'triangle',600+i*4%5*168,.05*(1-i/11),i*.036)},
  bin(){for(const [d,v] of [[0,.34],[.1,.22],[.2,.13]]){burst(270,90,.15,v,{type:'lowpass',delay:d});tone(118,.13,'sine',72,v*.5,d)}burst(1200,520,.06,.16,{q:1,delay:.26})},
  wall(){burst(240,70,.2,.4,{type:'lowpass'});tone(72,.24,'sine',36,.3);for(let i=0;i<5;i++)burst(2600-i*200,1400,.04,.06,{q:1.2,delay:.12+i*.05})}
}
export const bump=kind=>bumps[kind]()
// Сигнализация машины, до которой докатился удар.
export function siren(){
  for(let i=0;i<5;i++)tone(i%2?622:784,.26,'square',i%2?622:784,.03,i*.59)
}
// Поролон: треск клея и мягкий шлепок об пол.
export function unstick(corner){
  for(let i=0;i<(corner?3:6);i++)burst(2400+i*260,1300,.035,corner?.1:.15,{q:1.4,delay:i*.028})
}
export function thump(){burst(520,110,.16,.3,{type:'lowpass'});tone(96,.13,'sine',48,.2)}
/* ---------- музыка боя: четыре такта по кругу, каждый раунд чуть быстрее ---------- */
function track(c){
  if(wood)return wood
  const rate=c.sampleRate,bpm=126,step=60/bpm/4,size=Math.round(step*64*rate),out=c.createBuffer(1,size,rate),d=out.getChannelData(0)
  const put=(at,len,fn)=>{
    const from=Math.round(at*step*rate),n=Math.round(len*rate)
    // Хвост звука заворачиваем в начало, чтобы стык петли не щёлкал.
    for(let i=0;i<n;i++)d[(from+i)%size]+=fn(i/rate)*Math.min(1,(n-i)/(rate*.004))
  }
  const bass=[45,45,48,43],hop=[0,0,12,0,0,7,0,10]
  for(let bar=0;bar<4;bar++){
    for(let s=0;s<16;s++){
      const at=bar*16+s
      if(s%4===0||bar===3&&s===14)put(at,.24,t=>Math.sin(6.283*(46*t+7*(1-Math.exp(-t*28))))*Math.exp(-t*13)*.62)
      if(s%8===4)put(at,.18,t=>(Math.random()*2-1)*Math.exp(-t*24)*.27+Math.sin(6.283*190*t)*Math.exp(-t*30)*.2)
      if(s%2===0||bar===3)put(at,.045,t=>(Math.random()*2-1)*Math.exp(-t*90)*(s%4===2?.15:.07))
      if(s%2===0){
        const f=440*2**((bass[bar]+hop[s/2]-69)/12)
        put(at,step*1.7,t=>Math.tanh(2.4*Math.sin(6.283*f*t)+.7*Math.sin(12.566*f*t))*Math.exp(-t*7)*.23)
      }
      if([3,6,11,14].includes(s)&&bar%2)put(at,.2,t=>{const f=440*2**((bass[bar]+24+(s%4===3?3:7)-69)/12);return (((f*t)%1)*2-1)*Math.exp(-t*17)*.075})
    }
  }
  return wood=out
}
let song
export function beat(round){
  const {context:c}=Pult.audio
  song??=Pult.audio.play(track(c),{volume:.3,loop:true,music:true})
  // В меню та же музыка, но медленнее и ниже.
  if(song?.source)song.source.playbackRate.value=round?1+.035*(round-1):.86
}
