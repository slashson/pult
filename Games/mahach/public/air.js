// Воздух арен: столбы света от ламп, пылинки и снежинки в них, пятна фонарей на земле. Всё считает видеокарта, новых источников света нет.
import {T,add,smooth,texture} from './model.js'

const noise=`float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
  float cloud(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}`
// Одни часы на весь воздух. Их переводит tick арены, при уменьшенном движении они стоят.
export const clock={value:0}
const soft=(vertexShader,fragmentShader,uniforms,extra)=>new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{t:clock,...uniforms},transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,...extra})

// Столб света от лампы from вниз до to: у лампы яркий и узкий, к земле широкий и тает. smoke — насколько в нём видна дымка.
export function beam(g,color,from,to,narrow,wide,power,smoke=.5){
  const a=new T.Vector3(...from),b=new T.Vector3(...to),long=a.distanceTo(b),geo=new T.CylinderGeometry(narrow,wide,long,40,1,true)
  const m=add(g,new T.Mesh(geo,soft(`varying vec3 n,e;varying vec2 q;varying vec3 w;
    void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-p.xyz;q=uv;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*p;}`,
  `varying vec3 n,e;varying vec2 q;varying vec3 w;uniform vec3 tint;uniform float power,smoke,t;${noise}
    void main(){
      float edge=pow(abs(dot(normalize(n),normalize(e))),2.2),fade=pow(max(q.y,0.),1.5)*smoothstep(0.,.25,q.y); // на краю столба сглаживание уводит q.y чуть ниже нуля, а корень из минуса даёт не число
      float haze=mix(1.,cloud(w.xy*.9+vec2(t*.12,-t*.05))*.9+cloud(w.xy*2.3-vec2(t*.09,0.))*.5,smoke);
      gl_FragColor=vec4(tint*power*edge*fade*haze,1.);
      #include <colorspace_fragment>
    }`,{tint:{value:new T.Color(color)},power:{value:power},smoke:{value:smoke}})),(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2)
  m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),a.sub(b).normalize());m.renderOrder=2;return m
}
// Плоский луч из окна: верхний край у окна, нижний на полу. Края мягкие, внутри плывёт пыль.
export function ray(g,color,[x0,y0,z0,w0],[x1,y1,z1,w1],power){
  const geo=new T.PlaneGeometry(1,1,1,12),p=geo.attributes.position
  for(let i=0;i<p.count;i++){const u=p.getX(i),v=.5-p.getY(i);p.setXYZ(i,x0+(x1-x0)*v+u*(w0+(w1-w0)*v),y0+(y1-y0)*v,z0+(z1-z0)*v)}
  const m=add(g,new T.Mesh(geo,soft(`varying vec2 q;varying vec3 w;void main(){q=uv;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  `varying vec2 q;varying vec3 w;uniform vec3 tint;uniform float power,t;${noise}
    void main(){
      float edge=smoothstep(0.,.42,q.x)*smoothstep(1.,.58,q.x),fade=smoothstep(0.,.5,q.y)*smoothstep(1.,.8,q.y);
      gl_FragColor=vec4(tint*power*edge*fade*(.55+.75*cloud(vec2(q.x*5.+t*.1,w.y*.7-t*.06))),1.);
      #include <colorspace_fragment>
    }`,{tint:{value:new T.Color(color)},power:{value:power}})));m.frustumCulled=false;m.renderOrder=2;return m
}
// Пылинки или снежинки. area: [x0, y0, z0, ширина, высота, глубина], fall: скорость вниз, sway: снос вбок.
// Каждая видна, только когда рядом лампа: lamps: [x, y, z, сила, цвет], их до четырёх. base — свет вдали от ламп.
export function motes(g,{count,area,size,fall=.05,sway=.25,base=0x000000,lamps=[],reach=.3,seed=5}){
  const rnd=()=>(seed=seed*16807%2147483647)/2147483647,geo=new T.InstancedBufferGeometry(),flat=new T.PlaneGeometry(),data=new Float32Array(count*4)
  geo.index=flat.index;geo.setAttribute('position',flat.attributes.position);geo.instanceCount=count
  for(let i=0;i<data.length;i++)data[i]=rnd()
  geo.setAttribute('seed',new T.InstancedBufferAttribute(data,4))
  const [x,y,z,w,h,d]=area
  const m=add(g,new T.Mesh(geo,soft(`attribute vec4 seed;varying vec3 c;varying vec2 q;uniform vec3 from,span,base;uniform vec4 lamps[4];uniform vec3 tints[4];uniform float t,size,fall,sway,reach;
    void main(){
      float slow=.6+.8*seed.w;vec3 p=seed.xyz;p.y=fract(p.y-t*fall*slow/span.y);p.x=fract(p.x+t*sway*.12*slow/span.x);p=from+p*span;
      p.x+=sin(t*(.5+seed.w)+seed.x*40.)*sway;p.z+=cos(t*(.4+seed.y)+seed.z*40.)*sway*.6;
      c=base;for(int i=0;i<4;i++){vec3 k=lamps[i].xyz-p;c+=tints[i]*lamps[i].w/(1.+dot(k,k)*reach);}
      float level=(p.y-from.y)/span.y;c*=smoothstep(0.,.08,level)*smoothstep(1.,.9,level);
      vec4 e=modelViewMatrix*vec4(p,1.);c*=smoothstep(2.,5.,-e.z);
      e.xy+=position.xy*max(size*(.55+.9*seed.w*seed.w),-e.z*.0022);q=position.xy;gl_Position=projectionMatrix*e;
    }`,`varying vec3 c;varying vec2 q;void main(){float a=smoothstep(.5,.08,length(q));gl_FragColor=vec4(c*a,1.);
      #include <colorspace_fragment>
    }`,{from:{value:new T.Vector3(x,y,z)},span:{value:new T.Vector3(w,h,d)},base:{value:new T.Color(base)},size:{value:size},fall:{value:fall},sway:{value:sway},reach:{value:reach},
      lamps:{value:[0,1,2,3].map(i=>new T.Vector4(...(lamps[i]??[0,-99,0,0]).slice(0,4)))},tints:{value:[0,1,2,3].map(i=>new T.Color(lamps[i]?.[4]??0))}})))
  // При уменьшенном движении часы стоят: пылинки и снег не должны висеть в воздухе.
  m.frustumCulled=false;m.renderOrder=3;m.onBeforeRender=()=>{geo.instanceCount=clock.value>0?count:0};return m
}
// Клубы пара или дыма. at(u, i) отдаёт [x, y, z, размер] клуба номер i, u идёт от 0 до 1 за его жизнь.
let fluff
export function vapor(g,{count,color,power,speed,at}){
  fluff??=texture((c,w,h)=>{let n=19;const rnd=()=>(n=n*16807%2147483647)/2147483647;for(let i=0;i<14;i++){const x=w*(.32+rnd()*.36),y=h*(.32+rnd()*.36),r=w*(.12+rnd()*.17),q=c.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,'#ffffff3a');q.addColorStop(1,'#ffffff00');c.fillStyle=q;c.fillRect(0,0,w,h)}},128,128)
  const list=Array.from({length:count},()=>add(g,new T.Sprite(new T.SpriteMaterial({map:fluff,color,transparent:true,depthWrite:false,fog:false}))))
  return t=>list.forEach((s,i)=>{const u=(t*speed+i/count)%1,[x,y,z,size]=at(u,i);s.position.set(x,y,z);s.scale.setScalar(size);s.material.opacity=power*smooth(u*6)*(1-u);s.material.rotation=i*2.4+u*1.4})
}
// Земля под фонарями: у ламп светло и тепло, между ними ночь. lamps: [x, z, радиус, сила]. grit — блеск крошки в асфальте.
export function lamplit(material,{lamps,night,day,grit=0}){
  const inner=material.onBeforeCompile,n=lamps.length
  material.onBeforeCompile=(s,r)=>{
    inner.call(material,s,r)
    Object.assign(s.uniforms,{pools:{value:lamps.map(l=>new T.Vector4(...l))},night:{value:new T.Color(...night)},day:{value:new T.Color(...day)},grit:{value:grit}})
    s.vertexShader='varying vec3 vSpot;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvSpot=(modelMatrix*vec4(transformed,1.)).xyz;')
    s.fragmentShader=`varying vec3 vSpot;uniform vec4 pools[${n}];uniform vec3 night,day;uniform float grit;
      float gh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}\n`+s.fragmentShader.replace('#include <opaque_fragment>',`
      {
        float near=0.;for(int i=0;i<${n};i++){vec2 d=(vSpot.xz-pools[i].xy)/pools[i].z;near+=pools[i].w*exp(-dot(d,d)*1.6);}
        outgoingLight*=mix(night,day,min(near,1.4));
        if(grit>0.){
          // Слюда в асфальте вспыхивает под своим углом: пока камера плывёт, крошка мерцает.
          vec2 cell=floor(vSpot.xz*95.);float h=gh(cell),l=length(vViewPosition);
          float spark=step(.984,h)*pow(max(0.,.5+.5*sin(h*931.+dot(normalize(vViewPosition),vec3(37.,11.,23.))*(3.+h*5.))),14.)*smoothstep(15.,6.,l);
          outgoingLight+=day*spark*grit*min(near,1.);
        }
      }
      #include <opaque_fragment>`)
  }
  // Разным землям разные программы: иначе Three.js взял бы одну на всех.
  const key='lamplit'+n+(grit>0)+inner.toString().length;material.customProgramCacheKey=()=>key;return material
}
