// Звуки синтезируем на лету и отдаём в общий микшер PALY.
let hiss,wood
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
  o.connect(g).connect(sounds);o.start(t);o.stop(t+duration)
}
// Шум через фильтр: хлопки, свист, крик зала. rise — доля времени на нарастание.
function burst(from,to,duration,volume,{type='bandpass',q=1,delay=0,rise=.02}={}){
  const {context:c,sounds}=Pult.audio,t=c.currentTime+delay,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain()
  s.buffer=noise(c);s.loop=true
  f.type=type;f.Q.value=q;f.frequency.setValueAtTime(from,t);f.frequency.exponentialRampToValueAtTime(to,t+duration)
  g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(volume,t+duration*rise);g.gain.exponentialRampToValueAtTime(.001,t+duration)
  s.connect(f).connect(g).connect(sounds);s.start(t,Math.random());s.stop(t+duration)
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
  const melody=[[493,369,246,123],[523,659,784,1046],[392,349,261,196],[659,784,988,1318],[587,740,880,1175],[523,659,587,784],[330,392,494,659]][stage]
  melody.forEach((v,i)=>tone(v,.45,'triangle',v,.24,.1+i*.117))
  if(stage===3)for(const f of [354,883,1486])tone(f,.83,'sine',f*.96,.17,1)
  // Тележка гремит, касса пробивает ценник.
  if(stage===4){
    for(let i=0;i<7;i++)burst(5200-i*300,2400,.05,.13,{q:2,delay:.12+i*.075})
    tone(1480,.13,'square',1480,.05,1.42);for(const f of [2093,2637,3136])tone(f,.5,'triangle',f*.995,.07,1.56)
  }
  // Утка пищит, когда на неё давят, и ещё раз потише, когда расправляется.
  if(stage===5)for(const [d,v] of [[.92,.17],[1.32,.1],[1.7,.06]]){tone(620,.13,'sawtooth',1150,v,d);tone(1150,.16,'sawtooth',540,v,d+.12);tone(1240,.2,'triangle',2300,v,d)}
  // Указатель стучит по макушке трижды, с каждым разом ниже, потом дребезжит на месте.
  if(stage===6){
    [.64,1.12,1.6].forEach((d,i)=>{for(const f of [1310,1960,2870])tone(f*(1-i*.12),.4,'triangle',f*(.98-i*.12),.09,d);burst(1500-i*300,240,.16,.34,{type:'lowpass',delay:d});if(i)tone(150-i*20,.3,'triangle',34,.34,d)})
    for(let i=0;i<6;i++)tone(1560,.07,'triangle',1500,.05-i*.007,2.42+i*.09)
  }
  tone(154,.49,'triangle',32,.38,stage===0?1.18:.64)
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
