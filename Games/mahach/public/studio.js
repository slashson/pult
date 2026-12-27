import {T,pi,add,box,lit,tube,hoop,glow,mesh} from './model.js'

// Два подиума для выбора героя. Стороны окрашены в цвета телефонов. Между ними внизу экрана ряд портретов.
export const SPREAD=2.86
const calm=Pult.settings.calm
const helpers=`float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y);}
  `
// Стена: за каждым бойцом его цвет, лучи и растр, как на обложке комикса, посередине трещина. Там, где стоят слова, темно и тихо.
const wallShader=`varying vec2 q;uniform float t;uniform vec2 lock;uniform vec3 c0,c1;${helpers}
  void main(){
    vec2 p=q*vec2(1.777,1.);float zig=abs(fract(p.y*1.7+.2)-.5)*.34-.085+.03*(vn(vec2(p.y*9.,t*3.))-.5),s=p.x-p.y*.16+zig,side=step(0.,s);
    vec3 tone=mix(c0,c1,side);vec2 o=p-vec2(mix(-1.02,1.02,side),-.06);float r=length(o*vec2(1.,.82)),a=atan(o.y,o.x),spin=t*mix(.06,-.06,side),hit=mix(lock.x,lock.y,side);
    float halo=exp(-r*r*2.1),ray=smoothstep(.12,.5,abs(fract((a+spin)/6.2831853*14.)-.5)*2.-.25)*smoothstep(.2,.75,r)*exp(-r*1.15);
    // Растр: точки мельче к середине кадра.
    vec2 g=mat2(.7071,-.7071,.7071,.7071)*p*21.;float dot_=length(fract(g)-.5),big=.5*clamp(1.25-r*.86,0.,1.)*smoothstep(.34,.85,r),e=fwidth(g.x)*1.2,dots=smoothstep(big+e,big-e,dot_)*step(.02,big);
    float bands=smoothstep(.46,.5,fract((p.x*mix(1.,-1.,side)+p.y*.55)*1.35-t*.035))*smoothstep(1.,.96,fract((p.x*mix(1.,-1.,side)+p.y*.55)*1.35-t*.035));
    vec3 c=vec3(.0042,.0036,.0105)+tone*(halo*.24+ray*.075+dots*.075*(.4+halo)+bands*.012);
    // Выбрал бойца — по его половине расходится круг.
    float wave=hit*1.9;c+=tone*exp(-(r-wave)*(r-wave)*49.)*(1.-hit)*.9+tone*halo*(1.-hit)*(1.-hit)*.5;
    c*=mix(.16,1.,smoothstep(.0,.92,abs(p.x)));
    // Трещина посередине: белая сердцевина, по бокам цвета игроков. У слов она почти гаснет.
    float line=abs(s),keep=mix(.16,1.,smoothstep(.02,.34,p.y));c+=(vec3(1.,.93,.8)*smoothstep(.009,.002,line)*1.1+tone*exp(-line*26.)*.55)*keep;
    gl_FragColor=vec4(c*smoothstep(-1.02,-.5,p.y),1.);
  }`
// Верх подиума: тёмное стекло, кольца и бегущие деления в цвет игрока.
const topShader=`varying vec2 q;uniform float t,on;uniform vec3 tone;
  void main(){float r=length(q),a=atan(q.y,q.x),e=fwidth(r)*1.3;
    float rings=smoothstep(.012+e,.012-e,abs(r-.9))+.5*smoothstep(.006+e,.006-e,abs(r-.8)),tick=step(.55,fract((a+t*.25)/6.2831853*36.))*smoothstep(.03+e,.03-e,abs(r-.72)),pulse=exp(-(r-fract(t*.32))*(r-fract(t*.32))*81.)*(1.-fract(t*.32));
    vec3 c=vec3(.012,.011,.026)+tone*(exp(-r*r*2.6)*.2+rings*.9+tick*(.3+.5*on)+pulse*.22);
    gl_FragColor=vec4(c,1.);}`
const flat='varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'
export function studio(fighters){
  const scene=new T.Scene(),tones=fighters.map(f=>new T.Color(f.player.color))
  scene.background=new T.Color(0x0d0e1c)
  const look={t:{value:0},lock:{value:new T.Vector2(1,1)},c0:{value:tones[0]},c1:{value:tones[1]}},tops=[]
  mesh(scene,new T.PlaneGeometry(17.5,9.85),new T.ShaderMaterial({uniforms:look,vertexShader:flat,fragmentShader:wallShader}),0,1.43,-6)
  box(scene,0x151522,0,-.224,0,22,.046,14)
  for(const f of fighters){
    const x=f.id?SPREAD:-SPREAD,color=f.player.color
    tube(scene,0x252638,x,-.114,0,1.23,.217,1.3,64)
    tube(scene,lit(color),x,-.089,0,1.29,.032,1.29,64)
    hoop(scene,lit(color),x,.007,0,1.12,.014).rotation.x=pi/2
    const u={t:look.t,on:{value:0},tone:{value:tones[f.id]}};tops.push(u)
    mesh(scene,new T.CircleGeometry(1.1,64),new T.ShaderMaterial({uniforms:u,vertexShader:flat,fragmentShader:topShader}),x,.0,0).rotation.x=-pi/2
    // Неоновая стойка только с внешней стороны: с внутренней стоят имена.
    const n=x*1.7
    box(scene,lit(color),n,1.81,-1.7,.029,2.38,.03)
    glow(scene,color,n,1.81,-1.69,1.27,.361)
    add(scene,new T.PointLight(color,11,6),x,2.432,-1.4)
  }
  add(scene,new T.HemisphereLight(0xfff3ff,0x8a6a78,.7))
  add(scene,new T.DirectionalLight(0xfff0cc,1.7),-3,6,5)
  add(scene,new T.DirectionalLight(0xffdb94,1.7),2,3,-2)
  add(scene,new T.DirectionalLight(0xfff1e2,.9),.4,2.4,8)
  return {scene,tick(t){
    look.t.value=calm?0:t
    fighters.forEach((f,i)=>{const age=(t-(f.lockedAt??-9))/.7;look.lock.value.setComponent(i,!calm&&f.locked&&age>=0&&age<1?age:1);tops[i].on.value=f.locked?1:0})
  }}
}
