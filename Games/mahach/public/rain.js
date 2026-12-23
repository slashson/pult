// Дождь: струи, капель с крыш и брызги. Каждую каплю ведёт видеокарта по часам дождя, процессор её не трогает.
// Капля видна, только когда рядом лампа: сама по себе она не светится.
import {T,add} from './model.js'
import {drizzle} from './post.js'

const LAMPS=6
// Общий кусок шейдеров: сколько света приходит в точку от ламп.
const shine=`uniform vec4 lamps[${LAMPS}];uniform vec3 tints[${LAMPS}];uniform float t;
  vec3 lit(vec3 p){vec3 sum=vec3(.012,.016,.028);for(int i=0;i<${LAMPS};i++){vec3 d=lamps[i].xyz-p;sum+=tints[i]*lamps[i].w/(1.+dot(d,d)*.42);}return sum;}`
const soft=(vertexShader,fragmentShader,uniforms)=>new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending})
// Один прямоугольник на все капли, у каждой свои числа.
function quads(root,count,material,numbers){
  const geo=new T.InstancedBufferGeometry(),flat=new T.PlaneGeometry()
  geo.index=flat.index;geo.setAttribute('position',flat.attributes.position)
  geo.instanceCount=count
  for(const [name,size,fill] of numbers){
    const data=new Float32Array(count*size)
    for(let i=0;i<count;i++)data.set(fill(i),i*size)
    geo.setAttribute(name,new T.InstancedBufferAttribute(data,size))
  }
  const m=add(root,new T.Mesh(geo,material));m.frustumCulled=false;m.renderOrder=3
  return m
}
// lamps: [x, y, z, сила, цвет]. field: где идёт дождь [x0, z0, ширина, глубина, высота].
// eaves: края крыш, с которых капает [x0, x1, y, z]. roofs: где кроме земли видны брызги [x0, z0, ширина, глубина, высота].
export function rain(root,{lamps,field,eaves=[],roofs=[],count=1500}){
  const all=add(root,new T.Group()),rnd=(a=1)=>Math.random()*a
  const uniforms={t:drizzle,
    lamps:{value:Array.from({length:LAMPS},(_,i)=>new T.Vector4(...(lamps[i]??[0,-99,0,0]).slice(0,4)))},
    tints:{value:Array.from({length:LAMPS},(_,i)=>new T.Color(lamps[i]?.[4]??0))}}
  const [x0,z0,wide,deep,tall]=field
  // Струя вытянута вдоль полёта и повёрнута к зрителю. Ветер сносит её вбок. У самой камеры она тает: иначе перечеркнёт экран.
  const streak=soft(`attribute vec4 seed;attribute vec4 path;varying vec3 c;varying vec2 q;${shine}
    void main(){
      float high=path.x-path.y,fallen=mod(seed.y*high+t*path.z,high);
      vec3 head=vec3(seed.x-path.w*fallen,path.x-fallen,seed.z),tail=head+normalize(vec3(path.w,1.,0.))*seed.w;
      vec4 a=modelViewMatrix*vec4(head,1.),b=modelViewMatrix*vec4(tail,1.),p=mix(a,b,position.y+.5);
      vec3 side=normalize(cross(b.xyz-a.xyz,a.xyz));
      p.xyz+=side*position.x*max(.011,-a.z*.0013);
      q=position.xy;c=lit(head)*smoothstep(1.6,4.5,-a.z);
      gl_Position=projectionMatrix*p;
    }`,`varying vec3 c;varying vec2 q;
    void main(){float a=(1.-abs(q.x)*1.7)*smoothstep(.5,-.3,q.y)*smoothstep(-.5,-.42,q.y);gl_FragColor=vec4(c*a,1.);}`,uniforms)
  const drips=eaves.flatMap(([a,b,y,z])=>Array.from({length:Math.round((b-a)*3.4)},()=>[a+rnd(b-a),y,z]))
  quads(all,count+drips.length,streak,[
    ['seed',4,i=>i<count?[x0+rnd(wide),rnd(),z0+rnd(deep),.34+rnd(.42)]:[drips[i-count][0],rnd(),drips[i-count][2],.1+rnd(.16)]],
    ['path',4,i=>i<count?[tall,0,10.5+rnd(4),.13+rnd(.05)]:[drips[i-count][1],0,3.4+rnd(2.4),0]]
  ])
  // Брызги: венчик живёт треть секунды, потом вырастает в другом месте.
  const zones=[[x0,z0,wide,deep,0],...roofs],areas=zones.map(([,,w,d])=>w*d),total=areas.reduce((a,b)=>a+b)
  const drops=Math.round(count*.3),spots=zones.flatMap((z,i)=>Array(i?Math.max(5,Math.round(areas[i]*3)):drops).fill(z))
  const crown=soft(`attribute vec4 area;attribute vec4 seed;varying vec3 c;varying vec2 q;varying float age;${shine}
    float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    void main(){
      float n=t*(2.3+seed.y)+seed.x*31.,k=mod(floor(n),97.);age=fract(n);
      vec3 p=vec3(area.x+hash(vec2(k,seed.z))*area.z,seed.w+.01,area.y+hash(vec2(seed.x,k))*area.w);
      vec4 e=modelViewMatrix*vec4(p,1.);
      float size=(.5+seed.x)*(.35+.65*age);
      q=vec2(position.x*2.,position.y+.5);
      e.x+=position.x*size*.34;e.y+=q.y*size*.17;
      c=lit(p)*(1.-age)*smoothstep(2.,5.,-e.z);
      gl_Position=projectionMatrix*e;
    }`,`varying vec3 c;varying vec2 q;varying float age;
    void main(){
      // Плоское кольцо у земли и три капли, которые подлетают и падают.
      float a=smoothstep(.2,0.,abs(length(vec2(q.x,(q.y-.13)*6.))-.15-.7*age))*.8;
      for(float k=-1.;k<2.;k++)a+=smoothstep(.13,.03,length((q-vec2(k*.62*age,.13+(2.6-.7*abs(k))*age*(1.-age)))*vec2(1.,.5)));
      gl_FragColor=vec4(c*a*1.5,1.);
    }`,uniforms)
  quads(all,spots.length,crown,[['area',4,i=>spots[i].slice(0,4)],['seed',4,i=>[rnd(),rnd(),rnd(),spots[i][4]]]])
  return all
}
