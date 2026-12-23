import {wet} from './post.js'
import {kitchen} from './kitchen.js'
import {homestudio} from './homestudio.js'
import {lidl} from './lidl.js'
import {street} from './street.js'
import {T,pi,group,add,box,ball,tube,link,hoop,paint,lit,sign,shadow,texture,glow,batch,mesh} from './model.js'
const iron=0x202335,brass=0xb57136,cream=0xffe6ae,yellow=0xffb000,steel=0x45566a
const lamp=lit(0xffe1ad),ice=lit(0xa6f3ff),pink=lit(0xff5082)
function seed(n){
  let x=n
  return ()=> (x=x*16807%2147483647)/2147483647
}
function sky(scene,colors){
  const map=texture((c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h)
    colors.forEach((v,j)=>g.addColorStop(j/(colors.length-1),v))
    c.fillStyle=g;c.fillRect(0,0,w,h)
  },16,1024)
  scene.background=map
}
function floor(g,kind){
  const rnd=seed(57)
  const map=texture((c,w,h)=>{
    c.fillStyle=['#311e25','#242936','#222330'][kind];c.fillRect(0,0,w,h)
    const rows=[24,8,12][kind],dh=h/rows
    for(let i=0;i<rows;i++){
      const dw=[512,256,dh][kind]
      for(let x=kind?0:-(i%3)*dw/3;x<w;x+=dw){
        const y=i*dh
        c.fillStyle=kind===0?'hsl(17 35% '+(35+rnd()*10)+'%)':kind===1?'hsl(213 14% '+(35+rnd()*4)+'%)':(i+Math.round(x/dw))%2?'#555456':'#736964'
        c.fillRect(x+1,y+1,dw-2,dh-3)
        c.fillStyle='#ffe9b530';c.fillRect(x+2,y+2,dw-3,2)
        if(!kind){
          for(let k=0;k<95;k++){
            c.fillStyle=rnd()>.5?'#ffcd9821':'#3f1e291a'
            c.fillRect(x+rnd()*dw,y+rnd()*dh,rnd()*76,1)
          }
          for(const d of [9,dh-9]){c.fillStyle='#291823';c.fillRect(x+6,y+d,4,4)}
        }
      }
    }
    if(kind===1){
      for(const x of [560,1488]){
        c.fillStyle='#efac26';c.fillRect(x,0,14,h)
        for(let i=0;i<h;i+=53)c.fillRect(x-19,i,52,7)
      }
    }
  },2048,1024)
  // Рисунок рассчитан на 19 × 9,5 м вокруг бойцов, дальше он повторяется. Пол шире сцены: камера на выходе бойцов видит его с высоты.
  // Палуба сзади кончается у воды, на складе и в офисе пол доходит до стены.
  const half=kind?19:9.5,back=kind?-10:-5.3,front=9
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.repeat.set(half/9.5,(front-back)/9.5);map.offset.set(.5-half/19,(4.2-front)/9.5)
  const ground=mesh(g,new T.PlaneGeometry(half*2,front-back),wet(new T.MeshStandardMaterial({map,roughness:.62,metalness:.1}),[1.5,.9,.75][kind],[.012,.007,.006][kind]),0,0,(front+back)/2)
  ground.rotation.x=-pi/2;ground.receiveShadow=true
}
function pier(scene,g,dyn){
  const rnd=seed(233)
  sky(scene,['#0d0a26','#33184f','#a33a5c','#f08a4e','#5c2850','#2a1838','#171428'])
  const sun=ball(g,lit(0xffdd94),-.75,3.54,-28,3.24,3.24,.13)
  glow(g,0xff8840,sun.position.x,3.54,-27.5,15,.7)
  const river=box(g,0x243d62,0,-.87,-12,70,.15,18)
  river.material=paint(0x33476c,.19,.29)
  for(let k=0;k<160;k++){
    const z=-4-rnd()*15,x=(rnd()-.5)*26
    box(g,Math.abs(x)<2?lamp:k%2?pink:ice,x,-.762,z,rnd()*1.14+.15,.018,.036)
  }
  for(let j=0;j<39;j++){
    const x=(j-19)*1.13,h=(1.03+rnd()*3.24)*(.46+Math.min(.95,Math.abs(x)/13))
    box(g,j%2?0x36264c:0x4b3051,x,h/2-.84,-23,1.34,h,2)
    for(let k=0;k<h*2;k++)if(rnd()>.44)box(g,j%4?lamp:ice,x+.22,k*.45-.53,-21.985,.368,.155,.03)
  }
  // Газгольдер и стальные фермы гавани.
  tube(g,0x342f49,8.94,1.04,-18,2.38,4)
  for(let j=0;j<12;j++){
    const a=pi*j/6
    tube(g,iron,8.94+2.42*Math.cos(a),2.14,-18+2.42*Math.sin(a),.053,6.1,undefined,8)
  }
  for(let y=.4;y<5.6;y+=1.17)hoop(g,iron,8.94,y,-18,2.45,.063).rotation.x=pi/2
  for(const x of [-10.1,-13.7]){
    const crane=group(g,x,0,-15)
    for(const s of [-1,1])link(crane,iron,[s*1,-1,0],[0,4.7,0],.158)
    box(crane,iron,0,4.44,0,1.555,1.064,1.4)
    box(crane,lamp,.34,4.51,.71,.67,.324,.03)
    link(crane,iron,[-1.3,4,0],[4.5,6.72,0],.107)
    link(crane,iron,[0,4.46,0],[4.5,6.55,0],.055)
    tube(crane,iron,4.26,5.63,0,.03,1.88)
    ball(crane,pink,4.5,6.75,0,.12)
  }
  for(const y of [.26,.63,1.04])box(g,iron,0,y,-3.35,18,.06,.073)
  for(let j=-7;j<=7;j++)box(g,steel,j*1.14,.522,-3.35,.068,1.061,.09)
  for(const s of [-1,1]){
    tube(g,iron,s*4.77,2.62,-2.61,.086,5.44)
    for(let k=0;k<2;k++){
      const speaker=group(g,s*(4.35+k*.95),.89,-1.99);speaker.rotation.y=-s*.29
      box(speaker,iron,0,0,0,1.04,1.798,.89,.059)
      for(const y of [-.395,.398]){
        const cone=tube(speaker,0x090c16,0,y,.461,.369,.05);cone.rotation.x=pi/2
        hoop(speaker,steel,0,y,.492,.326,.032)
        ball(speaker,0x323441,0,y,.502,.177,.177,.05)
      }
      box(speaker,s>0?ice:pink,0,.84,.452,.891,.021,.022)
    }
    const neon=s>0?ice:pink
    box(g,neon,s*4.758,2.668,-2.51,.049,1.71,.04)
    glow(g,s>0?0x34c7ff:0xff165d,s*4.758,2.668,-2.45,2)
  }
  for(let k=0;k<2;k++){
    let last
    for(let j=-11;j<=11;j++){
      const x=j*.5,y=3.63+.042*j*j*.23+k*.63+.28*Math.sin(j*.29+k*3),z=-2.66-k*1.8
      const pt=[x,y,z]
      if(last)link(g,iron,last,pt,.011)
      last=pt
      tube(g,iron,x,y-.06,z,.026,.13)
      ball(g,lamp,x,y-.148,z,.061)
      glow(g,0xff9f40,x,y-.143,z,.586,.76)
    }
  }
  const banner=group(g,0,2.78,-4.26)
  banner.scale.x=.87
  box(banner,0x272035,0,0,0,3.11,.617,.14,.05)
  sign(banner,'FRIDAS PIER',0,0,.074,2.96,.53,'#ffb196',null,'900',true)
  for(const s of [-1,1]){
    tube(banner,iron,s*1.302,-1.43,-.03,.047,2.82)
    box(banner,pink,0,s*.296,.078,3,.015,.015)
  }
  glow(banner,0xff562f,0,0,.089,3,.18)
  const boat=group(dyn)
  box(boat,iron,0,-.6,0,3.76,.54,.91);box(boat,cream,-.85,-.092,0,1.104,.63,.83)
  box(boat,lamp,-.85,0,.427,.84,.282,.035)
  for(let j=0;j<4;j++)box(boat,j%2?steel:brass,.017+j*.45,-.193,0,.408,.348,.73)
  return t=>boat.position.set(13-((t*.84+6)%26),.06*Math.sin(t*2),-9)
}
function parcel(g,x,y,z,k=1){
  const p=group(g,x,y,z);p.scale.setScalar(k)
  box(p,0xbf8144,0,0,0,.81,.661,.624)
  box(p,0xf6c174,0,0,0,.145,.669,.632)
  box(p,ivoryColor,.185,.063,.321,.234,.166,.012)
  for(let j=0;j<5;j++)box(p,iron,.108+j*.028,.057,.329,.012,.09,.01)
  return p
}
const ivoryColor=0xfff9df
function depot(scene,g,dyn){
  sky(scene,['#112338','#49536b','#f4be74'])
  box(g,steel,0,3,-10,42,8,.35)
  for(let j=-5;j<=5;j++){
    const x=j*3.76
    box(g,iron,x,2.322,-9.6,3.59,4.644,.1)
    for(let n=0;n<11;n++)box(g,0x486076,x,n*.376+.218,-9.49,3.416,.339,.08)
    box(g,ice,x,4.54,-9.42,3.237,.123,.16)
    box(g,yellow,x-1.715,1.2,-9.29,.156,2.4,.15)
    sign(g,String(j+6).padStart(2,'0'),x,3.21,-9.41,1.14,.837,'#f9f2cf','#243348')
    for(let n=0;n<6;n++)box(g,n%2?iron:yellow,x-1.718,n*.238+.12,-9.208,.16,.134,.03)
  }
  for(let j=0;j<4;j++){
    const z=-1.85-j*2.355
    box(g,iron,0,5.04,z,24,.219,.19)
    for(const s of [-1,1]){
      const x=s*5.72
      box(g,iron,x,2.53,z,.2,5.1,.2)
      link(g,iron,[x,3.63,z],[x*.747,5,z],.086)
      box(g,lit(0xc2ecff),s*3.57,4.882,z,3.67,.074,.184)
      glow(g,0x99dbff,s*3.42,4.72,z,2.419,.35)
    }
  }
  for(const s of [-1,1]){
    for(let j=0;j<3;j++){
      const x=s*(4.54+j*1.69)
      for(let n=0;n<4;n++){
        const y=.42+n*.99
        box(g,0x235877,x,y-.47,-3.24,1.65,.105,1.153)
        box(g,0xff7c18,x-.82,y,-2.647,.122,1.33,.115)
        for(let k=0;k<2;k++)if((j+k+n*2)%7)parcel(g,x-.4+k*.807,y,-3.21,.95)
      }
    }
  }
  box(g,yellow,0,3.08,-5.09,4.634,1.116,.162)
  sign(g,'DHL',0,3.063,-4.99,2.754,1.13,'#dc0820','#ffcc00','1000',true)
  for(const s of [-1,1]){
    box(g,lit(0xffcc00),s*1.835,3.08,-4.998,.963,1.105,.018)
    for(let k=-1;k<=1;k++)box(g,lit(0xdc0820),s*1.758,3.08+k*.097,-4.975,.669,.048,.013)
    tube(g,iron,s*1.651,4.23,-5.09,.043,1.309)
  }
  box(g,iron,0,.626,-2.797,18,.26,1.04)
  for(let i=-22;i<23;i++){
    const roller=tube(g,steel,i*.369,.773,-2.797,.17,1.068,undefined,10);roller.rotation.x=pi/2
  }
  box(g,yellow,0,.775,-2.228,18,.17,.09)
  for(let j=-7;j<8;j++){
    box(g,iron,j,.322,-2.477,.121,.644,.122)
    box(g,lamp,j,.787,-2.171,.12,.064,.03)
  }
  const parcels=Array.from({length:8},(_,j)=>parcel(dyn,0,1.26,-2.791,1))
  return t=>parcels.forEach((p,j)=>p.position.x=(t*1.197+j*2.3)%18.4-9.2)
}
function office(scene,g,dyn){
  const walnut=0x643a2c,pine=0x194446
  const rnd=seed(79)
  sky(scene,['#5c88c7','#f7c486','#ffefc9'])
  // Стена выше кадра: в меню камера смотрит чуть вверх, и край был бы виден.
  box(g,pine,0,4.6,-7,36,9.6,.25);box(g,walnut,0,5.62,-6.83,36,.2,.2);box(g,brass,0,5.48,-6.82,36,.05,.18)
  box(g,walnut,0,.658,-6.79,36,1.314,.17)
  for(let j=-26;j<=26;j++)box(g,brass,j*.68,.66,-6.66,.044,1.3,.064)
  for(const s of [-1,1]){
    const x=s*3.12
    box(g,walnut,x,2.72,-6.65,3.24,4.119,.243)
    box(g,lit(0xffd69a),x,2.74,-6.502,2.925,3.911,.074)
    for(let j=0;j<13;j++)box(g,brass,x,1.74+j*.241,-6.348,3.015,.082,.231).rotation.x=-.44
    box(g,walnut,x,2.7,-6.241,.087,3.92,.109)
    glow(g,0xffcd6f,x,2.94,-6.031,5.3,.43)
    const shelf=group(g,s*5.62,0,-3.93);shelf.rotation.y=-s*.422
    box(shelf,walnut,0,2.286,0,2.536,4.56,.758)
    for(let n=0;n<5;n++){
      box(shelf,brass,0,.203+n*.856,.216,2.494,.069,.616)
      for(let j=-5;j<=5;j++){
        const x=j*.211,y=.593+n*.856
        box(shelf,[0xc05c36,0x366479,0x253538,0xe4cc96][Math.floor(rnd()*4)],x,y,.388,.183,.694,.484)
        box(shelf,ivoryColor,x,y+.107,.635,.119,.248,.02)
        box(shelf,nightColor,x,y-.143,.635,.068,.07,.022)
      }
    }
    const plant=group(g,s*3.52,0,-2.904)
    tube(plant,0x9b5932,0,.327,0,.355,.642,.273)
    for(let k=0;k<12;k++){
      const b=group(plant,0,.533,0);b.rotation.y=k*2.4
      ball(b,k%2?0x266339:0x4f893f,.195,.559+k%3*.15,0,.154,.68,.069).rotation.z=-.242-k%5*.103
    }
    box(g,iron,s*1.325,.563,-3.807,.114,1.154,.828)
    box(g,nightColor,s*1.192,1.579,-3.945,1.022,.649,.1,.047)
    box(g,steel,s*1.192,1.226,-3.945,.092,.286,.07)
    for(let k=0;k<3;k++)box(g,ivoryColor,s*2.116,1.18+k*.085,-3.692,.513,.079,.498).rotation.y=k*.172
    const light=group(g,s*3.79,4.5,-2.92)
    tube(light,nightColor,0,2.04,0,.024,5)
    tube(light,pine,0,-.37,0,.097,.355,.454)
    tube(light,lamp,0,-.555,0,.414,.034);glow(light,0xffab42,0,-.627,0,1.73)
  }
  box(g,walnut,0,1.08,-3.865,5.45,.137,1.461,.047)
  box(g,walnut,0,.592,-3.72,4.32,.93,.144)
  box(g,brass,0,2.944,-5.643,3.26,.928,.141)
  sign(g,'STEUERBERATUNG',0,2.952,-5.559,3.17,.791,'#ffe9ac','#13373a','bold')
  for(const s of [-1,1])tube(g,brass,s*1.31,4.235,-5.66,.02,1.708)
  const clock=group(g,0,4.094,-6.381)
  ball(clock,ivoryColor,0,0,0,.476,.476,.061)
  hoop(clock,brass,0,0,.01,.472,.035)
  link(clock,iron,[0,0,.063],[-.219,.134,.065],.029)
  const hand=group(dyn,0,4.094,-6.3);box(hand,iron,0,.158,.014,.026,.316,.025)
  const sheets=Array.from({length:12},()=>box(dyn,ivoryColor,0,0,0,.32,.012,.44))
  return t=>{
    hand.rotation.z=-t*.8
    sheets.forEach((p,j)=>{
      p.position.set((j%2?1:-1)*(3.58+Math.sin(j+t*.857)),(j*1.28+60-t*.441%5)%5,-2.2+Math.cos(j+t))
      p.rotation.set(j+t*.96,0,t+j)
    })
  }
}
const nightColor=0x141526
export function arena(index){
  const scene=new T.Scene(),g=group(scene),dyn=group(scene)
  scene.fog=new T.FogExp2([0x6a2a50,0x3d5470,0x7c5536,0x695a72,0x1a2138,0x4a4e56,0x0e1424][index],[.03,.041,.038,.019,.021,.012,.021][index])
  if(index<3)floor(g,index)
  const tick=[pier,depot,office,kitchen,lidl,homestudio,street][index](scene,g,dyn)
  batch(g)
  add(scene,new T.HemisphereLight([0xffdbef,0xe9faff,0xfff2d5,0xffeff0,0x8fa4dc,0xc3d2e6,0x8ea6e0][index],0x8a5560,[.62,.8,.8,.68,.5,.5,.46][index]))
  const key=add(scene,new T.DirectionalLight(index===5?0xeef0f6:0xffe3c2,[1.75,1.9,1.9,1.66,1.7,1.15,1.35][index]),-3,7,4.2)
  key.castShadow=true;key.shadow.mapSize.set(1024,1024)
  Object.assign(key.shadow.camera,{left:-5,right:5,bottom:-4,top:4,near:.1,far:17})
  key.shadow.normalBias=.019;key.shadow.bias=-.0002
  add(scene,new T.DirectionalLight([0xff8841,0xffbd3b,0xffc359,0x436eff,0xff9034,0xdcebff,0xa9c2ff][index],[2.5,2,2,1.69,2.3,2.7,2.9][index]),-3.5,index===3 ? .8 : 3,-4.2)
  add(scene,new T.DirectionalLight([0x63dfff,0x63dfff,0x63dfff,0xffbe86,0xd5e8ff,0xeaf3ff,0xffdfb0][index],[2.2,1.8,1.2,1.95,2.3,2.7,1.8][index]),4.8,2,-2.46)
  // Мягкий свет от зрителя, чтобы лица читались с дивана.
  add(scene,new T.DirectionalLight(0xfff1e2,[1.15,1,1,.92,.72,.85,.8][index]),.6,2.6,8)
  return {scene,tick,jolt:tick.jolt}
}
