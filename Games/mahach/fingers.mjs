// node Games/mahach/fingers.mjs: понимает ли телефон пальцы. Искусственный палец водит с дрожью, перекосом и разной скоростью.
import assert from 'node:assert/strict'
import {FIGURES,Slider,Strokes,TUNE,guess,shape} from './public/gestures.js'

let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647,spread=v=>(rnd()*2-1)*v
const test=(name,run)=>{run();console.log('OK: '+name)}
// Палец идёт по ломаной: points в px, speed px/мс, hz частота датчика, shake дрожь, stop остановка в углах, hold сколько лежит в конце.
function draw(points,{speed=1,hz=60,shake=1,stop=0,hold=0}={}){
  const said=[],s=new Strokes(TUNE,m=>said.push({...m,at:t}));let t=1000,[x,y]=points[0];const dt=1000/hz
  const wait=ms=>{for(let w=0;w<ms;w+=16){t+=16;s.tick(t)}}
  s.down(x,y,t)
  for(const [px,py] of points.slice(1)){
    const n=Math.max(1,Math.round(Math.hypot(px-x,py-y)/speed/dt)),[ox,oy]=[x,y]
    for(let i=1;i<=n;i++){t+=dt;s.tick(t);x=ox+(px-ox)*i/n;y=oy+(py-oy)*i/n;s.move(x+spread(shake),y+spread(shake),t)}
    wait(stop)
  }
  wait(hold);s.up(x,y,t);return said
}
const names=list=>list.map(m=>m.t==='swipe'?m.dir+(m.back?'~':''):m.t==='hold'?'hold'+(m.on?'+':'-'):m.t).join(' ')
const V={right:[1,0],left:[-1,0],up:[0,-1],down:[0,1]},rot=([x,y],deg)=>{const a=deg*Math.PI/180;return[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)]}

test('свайп в любую сторону, при любой скорости и частоте датчика',()=>{
  for(const [dir,v] of Object.entries(V))for(const speed of [.3,.6,1,2,3.5])for(const hz of [60,120])for(const len of [45,66,90,160])for(const tilt of v[0]?[-42,-28,0,28,42]:[-28,0,28]){
    const [dx,dy]=rot(v,tilt),got=names(draw([[200,200],[200+dx*len,200+dy*len]],{speed,hz}))
    assert.equal(got,dir,`${dir}, скорость ${speed}, ${hz} Гц, ${len} px, перекос ${tilt}: вышло «${got}»`)
  }
})
test('удар засчитан раньше, чем палец поднимут',()=>{const [m]=draw([[0,0],[150,0]],{shake:0});assert(m.at-1000<=45,'узнали за '+(m.at-1000)+' мс')})
test('короткий смах тоже удар',()=>assert.equal(names(draw([[0,0],[26,3]],{speed:.8,shake:0})),'right'))
// Большой палец ходит вбок по дуге вокруг своего основания, а не по линейке.
test('свайп по дуге',()=>{
  for(const [px,py] of [[90,260],[150,220],[40,300]])for(const way of [1,-1])for(const len of [50,70,110])for(const speed of [.4,.8,1.6]){
    const r=Math.hypot(px,py),from=Math.atan2(-py,-px),path=Array.from({length:12},(_,i)=>{const a=from+way*len/r*i/11;return[500+r*Math.cos(a),400+r*Math.sin(a)]})
    const got=names(draw(path,{speed}));assert.equal(got,way>0?'right':'left',`основание ${px},${py}, путь ${len}, скорость ${speed}: вышло «${got}»`)
  }
})
test('касание и удержание',()=>{
  for(let i=0;i<40;i++)assert.equal(names(draw([[0,0],[spread(6),spread(6)]],{speed:.08,shake:1.5})),'tap')
  assert.equal(names(draw([[0,0],[2,1]],{speed:.1,hold:170})),'hold+ tap hold-','касание чуть дольше порога блока остаётся касанием')
  assert.equal(names(draw([[0,0],[3,2]],{speed:.1,hold:400})),'hold+ hold-')
})
test('из блока бьют сразу, не поднимая палец, даже коротко',()=>{
  for(const len of [28,40,120])for(const [dir,[dx,dy]] of Object.entries(V))assert(names(draw([[0,0],[1,0],[1+dx*len,dy*len]],{stop:300,shake:.5})).startsWith('hold+ hold- '+dir),dir+' '+len)
})
test('палец ползёт или стоит: это не удар',()=>{const got=names(draw([[0,0],[90,0]],{speed:.06,shake:.4}));assert(!got.includes('right'),got)})
test('в ту же сторону после остановки: второй удар',()=>assert.equal(names(draw([[0,0],[80,0],[160,0]],{stop:110,shake:.3})).replace(/hold[+-] ?/g,'').trim(),'right right'))
// Телефон замер посреди движения: ни кадров, ни точек, а потом всё сразу. Свайп от этого не раздваивается и не теряется.
test('телефон подвис посреди свайпа: удар всё равно один',()=>{
  for(const [dir,[dx,dy]] of Object.entries(V))for(const len of [60,90,160])for(const freeze of [60,110,200,450])for(let at=1;at<=6;at++)for(const skip of [0,1,2]){
    const said=[],s=new Strokes(TUNE,m=>said.push(m)),n=7;let t=1000;s.down(0,0,t)
    for(let i=1;i<=n;i++){t+=i===at?freeze:14;if(i>=at&&i<at+skip)continue;s.move(dx*len*i/n,dy*len*i/n,t);s.tick(t)}
    t+=14;s.up(dx*len,dy*len,t);assert.equal(names(said),dir,`${dir}, ${len} px, замер на ${freeze} мс в точке ${at}, пропало ${skip}: вышло «${names(said)}»`)
  }
})
test('палец вернулся на место: это не удар в обратную сторону',()=>{
  assert.equal(names(draw([[0,0],[100,0],[0,0]],{speed:1.2})),'right left~');assert.equal(names(draw([[0,0],[0,100],[0,0],[0,100]],{speed:1.2})),'down up~ down')
  for(const stop of [0,40,100,200])assert.equal(names(draw([[0,0],[90,0],[0,4]],{speed:.8,stop,shake:.5})).replace(/hold[+-] ?/g,'').trim(),'right left~','стоял '+stop+' мс')
  for(const h of [8,16,22])for(const speed of [.7,1.2,2]){const got=names(draw([[0,0],[90,0],[94,h/2],[88,h],[0,h-4]],{speed}));assert.equal(got,'right left~',`возврат по дуге ${h}, скорость ${speed}: «${got}»`)}
})
test('крючок в конце свайпа вторым ударом не становится',()=>{for(const h of [10,18,24])assert.equal(names(draw([[0,0],[110,0],[108,h]],{speed:1.4})),'right')})
// Три удара серии: слитно, не поднимая палец, и с возвратом на середину после каждой.
test('три удара подряд набираются не отрывая палец',()=>{
  for(const seq of [['left','up','right'],['down','right','up'],['right','down','right'],['up','left','down'],['right','up','left'],['left','down','left']]){
    for(const speed of [.5,1,1.8])for(const len of [55,80]){
      let p=[0,0];const joined=[p,...seq.map(d=>p=[p[0]+V[d][0]*len,p[1]+V[d][1]*len])]
      assert.equal(names(draw(joined,{speed})),seq.join(' '),'слитно, '+speed)
      const home=[[0,0],...seq.flatMap(d=>[[V[d][0]*len,V[d][1]*len],[0,0]])]
      assert.equal(draw(home,{speed}).filter(m=>m.t==='swipe'&&!m.back).map(m=>m.dir).join(' '),seq.join(' '),'с возвратом, '+speed)
    }
  }
})
test('ползунок: стоячая середина, край, разворот',()=>{
  const s=new Slider(TUNE),R=TUNE.travel;s.down(300,100,0);assert.equal(s.v,0)
  s.move(300+TUNE.dead-1,100,20);assert.equal(s.v,0,'лежащий палец съезжает, а боец стоит')
  s.move(300+TUNE.dead+1,100,40);assert(s.v>=.3,'первый шаг виден: '+s.v)
  s.move(300+R,100,80);assert.equal(s.v,1);s.move(300+R*3,100,100);assert.equal(s.v,1)
  s.move(300+R*3-R*1.4,100,120);assert(s.v<0,'после дальнего ухода разворот сразу');assert.equal(s.up(300,100,2000),0);assert.equal(s.v,0)
})
test('рывок: и сразу, и пальцем, который уже лежал',()=>{
  const s=new Slider(TUNE),lift=(...list)=>{s.down(100,100,0);for(const p of list.slice(0,-1))s.move(...p);return s.up(...list.at(-1))}
  assert.equal(lift([125,102,30],[150,104,60],[160,104,80]),1);assert.equal(lift([70,100,60],[40,100,130],[36,100,140]),-1);assert.equal(lift([130,100,90],[170,100,180],[178,100,200]),1)
  assert.equal(lift([140,100,300],[140,100,900],[110,100,930],[80,100,960],[70,100,970]),-1,'шёл вперёд и смахнул назад')
  assert.equal(lift([103,100,90]),0,'просто коснулись');assert.equal(lift([150,100,80],[152,100,160],[152,100,250]),0,'шагнули и остановились')
  assert.equal(lift([180,100,100],[180,100,600]),0,'шли');assert.equal(lift([110,60,60],[130,20,120],[132,10,130]),0,'смахнули вверх')
})
// Неровная рука: углы съезжают, стороны гнутся, фигура повёрнута, растянута и не замкнута. rest — сколько палец полежал до рисунка и после.
function sketch(id,wild,size=230,rest=0){
  const closed=id==='square';let v=FIGURES[id].points.slice(0,closed?-1:undefined).map(([x,y])=>[x+spread(wild*12),y+spread(wild*12)])
  if(closed){const k=Math.floor(rnd()*v.length);v=[...v.slice(k),...v.slice(0,k)];v.push([v[0][0]+spread(wild*26),v[0][1]+spread(wild*26)])}
  if(rnd()<.5)v.reverse()
  const turn=spread(wild*18),sx=1+spread(wild*.35),out=[]
  for(let i=1;i<v.length;i++){const [a,b]=[v[i-1],v[i]],bow=spread(wild*9),nx=a[1]-b[1],ny=b[0]-a[0],n=Math.hypot(nx,ny);for(let j=0;j<14;j++){const k=j/14,s=Math.sin(k*Math.PI)*bow;out.push([a[0]+(b[0]-a[0])*k+nx/n*s,a[1]+(b[1]-a[1])*k+ny/n*s])}}
  const path=[...out,v.at(-1)].map(p=>rot([p[0]*sx,p[1]],turn).map(k=>k*size/100)),still=p=>Array.from({length:rest},()=>p)
  return [...still(path[0]),...path,...still(path.at(-1))].map(([x,y])=>[x+spread(1.2),y+spread(1.2)])
}
test('фигуру узнаём, даже когда рисуют не глядя',()=>{
  // Сравниваем одни и те же рисунки, сколько бы серий свайпов ни было у арен.
  seed=7
  for(const [wild,least] of [[.5,.98],[1,.93],[1.5,.75]])for(const id of Object.keys(FIGURES))for(const [size,rest] of [[230,0],[120,0],[230,40]]){
    let ok=0;for(let i=0;i<300;i++)ok+=shape(sketch(id,wild,size,rest))===id;assert(ok/300>=least-(size<200?.05:0),`${FIGURES[id].name}, небрежность ${wild}, размер ${size}, палец лежал ${rest}: ${(ok/3).toFixed(1)}%`)
  }
  for(const r of [34,60])for(const way of [1,-1])assert.equal(shape(Array.from({length:40},(_,i)=>{const a=way*i/39*6;return[r*Math.cos(a),r*Math.sin(a)]})),'square','круг сходит за квадрат')
})
test('недорисованный квадрат не выдаём за галочку',()=>{
  seed=11;FIGURES.half={points:FIGURES.square.points.slice(0,4)}
  for(const [wild,most] of [[.5,.03],[1,.1],[1.5,.2]]){let wrong=0;for(let i=0;i<600;i++)wrong+=['check','bolt'].includes(shape(sketch('half',wild,i%2?230:120)));assert(wrong/600<=most,`небрежность ${wild}: ${(wrong/6).toFixed(1)}%`)}
  delete FIGURES.half
})
test('начал рисовать раньше разрешения: фигура та же, а возня до неё не мешает',()=>{
  seed=13;const marks=Object.keys(FIGURES),timed=(list,t0,gap)=>list.map(([x,y],i)=>[x+300,y+100,t0+i*gap])
  for(const id of marks)for(const part of [.1,.3,.5,.7]){let ok=0;for(let i=0;i<200;i++){const path=timed(sketch(id,.7),0,14);ok+=guess(path,Math.floor(path.length*part),marks)===id}assert(ok/200>=.95,`${FIGURES[id].name}, раньше на ${part}: ${ok/2}%`)}
  // Водил пальцем, остановился, дождался и нарисовал.
  for(const id of marks){let ok=0;for(let i=0;i<200;i++){const idle=[];for(let k=0;k<20;k++)idle.push([300+120*Math.sin(k*.5+i),200+60*Math.cos(k*.9),k*14]);const path=timed(sketch(id,.7),700,14),[x,y]=path[0];for(let k=0;k<20;k++)idle.push([x+spread(2),y+spread(2),300+k*20]);ok+=guess([...idle,...path],idle.length,marks)===id}assert(ok/200>=.95,`${FIGURES[id].name} после возни: ${ok/2}%`)}
})
test('линия, туда-обратно и задетый экран фигурой не становятся, мелкое просим крупнее',()=>{
  const path=(...nodes)=>nodes.flatMap((p,i)=>i?Array.from({length:14},(_,k)=>nodes[i-1].map((v,j)=>v+(p[j]-v)*(k+1)/14+spread(1))):[p])
  for(let i=0;i<2000;i++){const x=80+spread(40),y=spread(100);assert(['','small'].includes(shape(path([0,0],[x,y]))),x+','+y);assert(!['square'].includes(shape(path([0,0],[x,y],[4,4],[x,y+5]))))}
  assert.equal(shape([[0,0],[5,3],[9,4],[12,8]]),null);assert.equal(shape(path([0,0],[30,0],[30,30],[0,30],[0,0])),'small')
})
