// Удары, щит и полная шкала: всё рисуют шейдеры. Вспышка вытянута туда, куда бьют, и пустая в середине: лицо видно, и ясно, откуда прилетело.
import {T,clamp,smooth,group,add} from './model.js'

const over={transparent:true,depthWrite:false,blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor} // цвет уже умножен на непрозрачность: светится и закрывает сразу
const plane=new T.PlaneGeometry(2,2)
const noise=`float sq(float x){return x*x;}
  float h1(float n){return fract(sin(n*91.7+3.1)*43758.5453);}
  float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y);}
  `
// Плоскость всегда лицом к камере, ось x повёрнута по направлению удара.
const facing=`varying vec2 q;uniform vec2 way;uniform float size;
  void main(){q=position.xy;vec2 d=length(way)>.01?normalize(way):vec2(1.,0.);vec4 c=viewMatrix*modelMatrix*vec4(0.,0.,0.,1.);c.xy+=(q.x*d+q.y*vec2(-d.y,d.x))*size;gl_Position=projectionMatrix*c;}`

/* ---------- вспышка удара ---------- */
const burst=`varying vec2 q;uniform float u,seed,force;uniform vec2 way;uniform vec3 c0,c1;${noise}
  void main(){
    float aim=step(.01,length(way)),r=length(q),a=atan(q.y,q.x),n=11.+4.*force,x=a/6.2831853*n,id=mod(floor(x+.5),n),f=abs(fract(x+.5)-.5)*2.,near=max(.5+.5*cos(a),0.);
    // Лучи длинные вперёд и короткие назад. Без направления — ровная звезда.
    float grow=1.-pow(max(1.-u,0.),3.),wild=.72+.4*h1(id+seed),len=mix(.66,.26+.7*pow(near,1.5),aim)*wild*(.5+.5*grow),body=mix(.34,.2+.2*near,aim)*(.7+.3*grow);
    float tip=min(mix(len,body,pow(f,.62)),.9),e=fwidth(r)*1.3,rim=.05+.02*force;
    // Середина пустая, и пустота растёт: вспышка съедает сама себя изнутри.
    float hole=.2+.02*force+.86*smoothstep(.16,1.,u)*(.55+.45*wild),in_=smoothstep(hole-e,hole+e,r);
    float outer=smoothstep(tip+rim+e,tip+rim-e,r)*in_,fill=smoothstep(tip+e,tip-e,r)*in_,core=smoothstep(tip*.66+e,tip*.66-e,r)*in_;
    // Серп сжатого воздуха впереди удара.
    float R=.3+.62*grow,thick=.055*(1.-u)*(.4+.6*force),arc=smoothstep(thick+e,thick-e,abs(length(q-vec2(-.08,0.))-R))*smoothstep(.55,.95,near)*aim*(1.-u);
    vec3 c=mix(vec3(.05,.015,.07),mix(c0,c1,core),fill);
    float alpha=max(outer*mix(.8,1.,fill),arc);c=mix(c,c1,arc*(1.-fill));
    gl_FragColor=vec4(c*alpha,alpha*(1.-.25*core));
  }`
export function bursts(root){
  const pool=Array.from({length:6},()=>{
    const m=add(root,new T.Mesh(plane,new T.ShaderMaterial({vertexShader:facing,fragmentShader:burst,...over,depthTest:false,uniforms:{u:{value:0},seed:{value:0},force:{value:0},size:{value:1},way:{value:new T.Vector2()},c0:{value:new T.Color()},c1:{value:new T.Color()}}})))
    m.frustumCulled=false;m.castShadow=false;m.visible=false;m.renderOrder=6;return {m,life:0,span:1}
  });let n=0
  return {
    pool,
    // way — [вправо, вверх] на экране, без него звезда ровная. force 0…1: обычный или последний удар.
    fire(p,size,{color=0xffb23c,core=0xfff2c0,way=null,force=0,span=.17}={}){
      const b=pool[n++%pool.length],{uniforms:v}=b.m.material;b.life=b.span=span;b.m.position.copy(p);v.size.value=size;v.seed.value=Math.floor(Math.random()*40);v.force.value=force
      v.way.value.set(...way??[0,0]);v.c0.value.set(color);v.c1.value.set(core).multiplyScalar(1.05)
    },
    step(dt){for(const b of pool){b.life-=dt;b.m.visible=b.life>0;if(b.m.visible)b.m.material.uniforms.u.value=1-b.life/b.span}}
  }
}

/* ---------- кольца: ударная волна в воздухе и по полу ---------- */
const wave=`varying vec2 q;uniform float u,seed,lying;uniform vec3 c0;${noise}
  void main(){
    float r=length(q),a=atan(q.y,q.x),e=fwidth(r)*1.3,left=max(1.-u,0.),R=.12+.84*(1.-pow(left,2.6)),wide=.02+.26*pow(left,1.6);
    // Край рваный, внутри тянется тающий хвост.
    float torn=vn(vec2(a*(4.+2.*lying)+seed,u*3.))*vn(vec2(a*11.-seed,2.)),in_=clamp((r-R+wide)/wide,0.,1.),out_=smoothstep(R+e,R-e,r),tail=out_*step(R-wide,r)*in_*in_*(.35+1.1*torn),lip=out_*smoothstep(R-.035-.03*(1.-u),R-.01,r)*(1.-u)*(.08+1.6*torn);
    float k=(tail*.26+lip)*(1.-u*u);vec3 c=mix(c0,vec3(1.),lip*.55);
    gl_FragColor=vec4(c*k,k*.35);
  }`
export function waves(root){
  const lie=`varying vec2 q;uniform float size;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position*size,1.);}`
  const pool=Array.from({length:7},()=>{
    const m=add(root,new T.Mesh(plane,new T.ShaderMaterial({vertexShader:lie,fragmentShader:wave,...over,side:T.DoubleSide,uniforms:{u:{value:0},seed:{value:0},lying:{value:0},size:{value:1},c0:{value:new T.Color()}}})))
    m.frustumCulled=false;m.castShadow=false;m.visible=false;return {m,life:0,span:1}
  });let n=0
  return {
    pool,
    fire(p,size,color,span,floor){
      const r=pool[n++%pool.length],{uniforms:v}=r.m.material;r.life=r.span=span;r.m.position.copy(p);v.size.value=size*1.08;v.seed.value=Math.random()*30;v.lying.value=floor?1:0;v.c0.value.set(color).multiplyScalar(1.35)
      r.m.rotation.set(floor?-Math.PI/2:0,floor?0:(Math.random()-.5)*.7,0);if(floor)r.m.position.y=.045
    },
    step(dt){for(const r of pool){r.life-=dt;r.m.visible=r.life>0;if(r.m.visible)r.m.material.uniforms.u.value=1-r.life/r.span}}
  }
}

/* ---------- след за кулаком ---------- */
// e — поперёк ленты: 1 у кулака, 0 у локтя. f — свежесть. Сплошной яркий край, за ним рваные полосы ветра.
export const streak=`uniform vec3 color;uniform float power;varying float f;varying float e;
  void main(){float k=clamp(e,0.,1.),q=clamp(f,0.,1.),lines=pow(max(.5+.5*sin(k*31.+2.*sin(k*9.)),0.),3.),lead=smoothstep(.8,.97,k),a=q*q*(.05+.5*k*k*(.35+.65*lines)+lead*.75);
  gl_FragColor=vec4((color*1.7+vec3(1.)*(pow(k,6.)*.6+lead*.7*q)*q)*a*power,1.);}`

/* ---------- щит ---------- */
// Выгнутый кусок силового поля перед бойцом. Соты раскрываются от середины, от удара по ним бежит круг.
const shellShader={
  vertexShader:`varying vec2 q;varying vec3 n,v;void main(){q=uv;vec4 p=modelViewMatrix*vec4(position,1.);v=-p.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*p;}`,
  fragmentShader:`varying vec2 q;varying vec3 n,v;uniform vec3 tone;uniform float open,hit,t,gold;${noise}
    void main(){
      vec2 g=(q-.5)*vec2(8.4,11.),s=vec2(1.,1.7320508),h=s*.5,a=mod(g,s)-h,b=mod(g-h,s)-h,c=dot(a,a)<dot(b,b)?a:b,id=g-c;c=abs(c);
      float d=.5-max(dot(c,normalize(s)),c.x),w=fwidth(d)*1.2,far=length((q-.5)*vec2(1.65,1.9)),mine=length(id/vec2(8.4,11.)*vec2(1.65,1.9)),n1=h2(floor(id*3.+.5));
      float cell=smoothstep(0.,.25,open*1.35-mine-.18*n1),wall=smoothstep(.05+w,.05-w,d),slope=pow(1.-clamp(abs(dot(normalize(n),normalize(v))),0.,1.),1.6),rim=smoothstep(.72,.93,far)*smoothstep(1.,.95,far);
      float out_=smoothstep(1.,.96,far),run=hit*1.5,ring=exp(-sq((mine-run)*7.))*(1.-hit),pulse=.75+.25*sin(t*3.+n1*9.);
      float k=(.07+.12*n1*pulse+.3*wall*(.5+.5*slope)+.62*slope+.75*rim+ring*(.3+.6*wall))*cell*out_;
      vec3 c0=mix(tone,vec3(1.,.82,.36),gold*(1.-hit)),c1=mix(c0,vec3(1.),clamp(.5*rim+.7*ring+.25*slope,0.,.85));
      gl_FragColor=vec4(c1*k*1.25,k*.42);
    }`
}
let dome
export function guardShell(parent,color){
  // Кусок сферы, выпуклый к сопернику: x вперёд. Сбоку виден как согнутый лист, а не черта.
  dome??=new T.SphereGeometry(1,40,28,Math.PI-1.12,2.24,.42,1.95)
  const tone=new T.Color(color);tone.lerp(new T.Color(0xffffff),.12)
  const mat=new T.ShaderMaterial({...shellShader,...over,side:T.DoubleSide,uniforms:{tone:{value:tone},open:{value:0},hit:{value:1},t:{value:0},gold:{value:0}}}),root=group(parent,-.12,1.86,.04),m=add(root,new T.Mesh(dome,mat));m.castShadow=false;m.renderOrder=4
  root.scale.set(1.24,1.3,1.16);root.visible=false
  let struck=-9,now=0
  // hit зовёт scene.js, когда удар пришёлся в щит. fine — поймал в последний миг: круг золотой.
  return {root,hit(fine){struck=now;mat.uniforms.gold.value=fine?1:0},step(guard,t,calm){
    const v=mat.uniforms,old=(t-struck)/.42;now=t;guard=Math.max(guard,old>=0&&old<1?1-old**3:0);root.visible=guard>.02
    v.open.value=calm&&guard>.02?1:guard;v.hit.value=old<0?1:clamp(old);v.t.value=calm?0:t
  }}
}

/* ---------- полная шкала ---------- */
// Круг на полу и языки золотого пламени вокруг ног. Лицо и руки остаются чистыми.
export function fullPower(parent){
  const root=group(parent,0,0,0),shared={t:{value:0},k:{value:0}}
  const glow=add(root,new T.Mesh(plane,new T.ShaderMaterial({...over,uniforms:shared,vertexShader:'varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position*1.55,1.);}',
    fragmentShader:`varying vec2 q;uniform float t,k;${noise}
      void main(){float r=length(q),a=atan(q.y,q.x),e=fwidth(r)*1.3,fire=vn(vec2(a*3.2+9.,r*5.-t*2.2)),R=.62+.03*sin(t*5.);
        float ring=smoothstep(.016+e,.016-e,abs(r-R)),two=smoothstep(.007+e,.007-e,abs(r-R-.07)),tick=step(.6,fract((a+t*.9)/6.2831853*24.))*smoothstep(.02+e,.02-e,abs(r-R-.13)),haze=exp(-sq((r-R)*5.))*(.3+.7*fire)+.35*exp(-r*r*7.);
        float m=(ring+two*.7+tick*.8+haze*.42)*k;gl_FragColor=vec4((mix(vec3(1.,.42,.06),vec3(1.,.86,.42),clamp(ring+tick+two,0.,1.))*m)*1.25,m*.3);}`})),0,.034,0);glow.rotation.x=-Math.PI/2
  const flame=add(root,new T.Mesh(new T.CylinderGeometry(1.12,.9,1.7,44,1,true),new T.ShaderMaterial({...over,side:T.DoubleSide,uniforms:shared,vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 q;uniform float t,k;${noise}
      void main(){vec2 g=vec2(q.x*22.,q.y*2.1-t*2.3);float n=vn(g)*.62+vn(g*vec2(2.,1.8)+vec2(3.,-t*1.6))*.38,y=q.y,up=smoothstep(y*.78+.24,y*.78+.44,n),lick=up*(1.-smoothstep(y*.78+.44,y*.78+.62,n))*.8+up*.45;
        vec3 c=mix(vec3(1.,.78,.28),vec3(1.,.26,.04),smoothstep(0.,.75,y));float m=lick*(1.-y)*(1.-y)*k;gl_FragColor=vec4(c*m*1.3,m*.35);}`})),0,.86,0)
  for(const m of [glow,flame]){m.castShadow=false;m.frustumCulled=false;m.renderOrder=1}
  let k=0;root.visible=false
  return {root,step(on,x,t,dt,calm){k+=((on?1:0)-k)*(1-Math.exp(-dt*7));root.visible=k>.01;root.position.x=x;shared.k.value=k*(calm?.7:1);shared.t.value=calm?0:t}}
}
