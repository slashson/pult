// Звуковые волны: шейдер рисует то, что сейчас играет. Бежит от источника, прыгает по громкости и басу, на бочке бьёт сильнее.
// Сделать один раз:   const w=volna(корень,{kind:'ribbon',colors:[0xff388e,0x8e66ff,0x4feaff]})
// Лента от источника:  w.show({t,from,to,width:.7,power:1,beat})      kind 'ribbon'
// Круги в плоскости:   w.show({t,from,dir,size:2,power:1,beat})       kind 'rings', dir — куда смотрит плоскость: (0,1,0) лежат на полу
// t — секунды сцены: пошли назад, и волна пойдёт назад. power — сила 0…1. beat — удар бочки 0…1 по часам сцены: по нему волна живёт, когда звука нет.
// Точки в координатах арены. Дали within: предмет — значит, в его координатах, хоть он и отражён. Не позвали show в этом кадре — спрячьте: w.hide().
import {T,clamp,add} from './model.js'

/* ---------- что сейчас слышно ---------- */
const heard={at:-9,bass:0,mid:0,high:0,live:false},top=[90,90,90],low=[0,0,0]
let ear=null,bins=null,sound=-9 // sound — когда что-то звучало в последний раз: пауза между ударами бочки тоже музыка
export function listen(){
  const now=performance.now();if(now-heard.at<5)return heard
  heard.at=now;heard.live=false
  try{
    const {context,sounds,music}=Pult.audio
    if(context?.state!=='running'||!sounds?.connect){heard.bass=heard.mid=heard.high=0;return heard}
    if(ear?.context!==context){ear=context.createAnalyser();ear.fftSize=1024;ear.smoothingTimeConstant=.35;bins=new Uint8Array(ear.frequencyBinCount);sounds.connect(ear);music?.connect(ear)}
    ear.getByteFrequencyData(bins)
    // Низ до 190 Гц, середина до 2 кГц, верх до 9. Каждую полосу меряем между её недавними тишиной и пиком: волна прыгает и на тихом звуке, и на плотном треке.
    const band=(k,a,b)=>{let sum=0,peak=0;for(let j=a;j<b;j++){sum+=bins[j];peak=Math.max(peak,bins[j])}const v=(sum/(b-a)+peak)/2;top[k]=Math.max(90,v,top[k]-(top[k]-v)*.012);low[k]=Math.min(v,low[k]+(v-low[k])*.03);return clamp((v-low[k])/Math.max(34,top[k]-low[k]))**1.6}
    heard.bass=band(0,1,5);heard.mid=band(1,6,42);heard.high=band(2,60,200);if(heard.bass+heard.mid+heard.high>.06)sound=now;heard.live=now-sound<900 // тишина дольше секунды — волна живёт по долям сцены
  }catch{}
  return heard
}

/* ---------- шейдер ---------- */
const LONG=128,RATE=60 // память волны: 128 отсчётов по 1/60 секунды
const common=`uniform sampler2D tape;uniform vec3 from,to,c0,c1,c2;uniform float t,travel,power,size,beat,calm,len;varying vec2 q;
  vec3 loud(float u){return texture2D(tape,vec2((t-clamp(u,0.,1.)*travel)*${RATE}./${LONG}.-.5/${LONG}.,.5)).rgb;}
  vec3 dye(float u){u=clamp(u,0.,1.)*2.;return u<1.?mix(c0,c1,u):mix(c1,c2,u-1.);}`
const shaders={
  ribbon:{
    vertexShader:common+`void main(){q=position.xy;vec3 dir=to-from,p=mix(from,to,q.x);vec3 side=cross(normalize(cameraPosition-p),dir);
      p+=side/max(length(side),.0001)*q.y*size;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:common+`void main(){
      float u=q.x,x=u*len,fast=mix(1.,.35,calm);vec3 m=loud(u);
      float env=smoothstep(-.03,.2,u)*(1.-.8*smoothstep(.7,1.,u)),near=length(vec2(dFdx(q.y),dFdy(q.y)))*size;
      vec3 c=vec3(0.);float dark=0.;
      // Столбики, как у эквалайзера: каждый стоит на месте и растёт, когда до него дошёл звук.
      float cell=.13,n=x/cell,id=floor(n);vec3 b=loud((id+.5)*cell/len);float jag=.55+.45*sin(id*2.4+floor(t*8.*fast)*1.7);
      float tall=env*(.05+.8*b.r*jag+.25*b.g*(1.-jag)),bar=smoothstep(.36,.3,abs(fract(n)-.5))*smoothstep(tall+.02,tall-.02,abs(q.y));
      c+=dye(u)*bar*(.3+.45*b.r);dark+=bar*.55;
      // Три цветные линии, у каждой своя длина волны: переплетаются, как в проигрывателе. Верх звука даёт мелкую рябь.
      for(int i=0;i<3;i++){
        float k=float(i),y=env*((.1+.68*m.r)*sin(x*(3.1+.9*k)-t*(12.+2.*k)*fast+k*2.1)*(1.-.16*k)+.2*m.g*sin(x*(5.2-.8*k)-t*16.*fast+k)+.035*m.b*sin(x*19.-t*40.*fast+k*2.)),f=q.y-y;
        float d=abs(f)/max(length(vec2(dFdx(f),dFdy(f))),1e-5)*near,w=.026+.018*m.r,core=smoothstep(w,w*.4,d),halo=exp(-d*d/(.006+.01*m.r));
        vec3 hue=i==0?c0:i==1?c1:c2,own=mix(hue,vec3(1.),.28*smoothstep(w*.6,0.,d))*core*(.95+.2*m.r)+hue*halo*(.2+.14*m.r);
        c=c+own-min(c,own)*.7;dark=max(dark,max(core*.95,halo*.5)); // не складываем до белого: цвета остаются цветами
      }
      float show=clamp(power*1.3,0.,1.)*smoothstep(1.,.88,abs(q.y))*smoothstep(0.,.03,u)*smoothstep(1.,.93,u);
      gl_FragColor=vec4(c*1.25*show,clamp(dark,0.,1.)*show);}`
  },
  rings:{
    // q — место на круге от −1 до 1. Поверхность и сама идёт волной, как вода.
    vertexShader:common+`void main(){q=position.xy;float r=length(q);vec3 n=normalize(to),a=normalize(cross(n,abs(n.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),b=cross(n,a),m=loud(r);
      vec3 p=from+(a*q.x+b*q.y)*size+n*(size*.09*power*m.r*(1.-r)*sin(r*17.-t*15.*mix(1.,.35,calm))+.01);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:common+`void main(){
      float r=length(q),w=atan(q.y,q.x),fast=mix(1.,.35,calm);if(r>1.)discard;vec3 m=loud(r);
      // Край дрожит по середине и верху, как круговой визуализатор.
      float s=r+(m.g*.035*sin(w*9.+t*3.)+m.b*.022*sin(w*31.-t*11.*fast))*power*smoothstep(.1,.5,r),k=s*6.5-t*5.2*fast,f=abs(fract(k)-.5);
      float px=length(vec2(dFdx(s),dFdy(s)))*6.5,wide=.035+.085*m.r,d=.5-f,core=smoothstep(wide+px,wide*.4,d),halo=exp(-d*d*(48.-22.*m.r));
      float spokes=smoothstep(.42,.3,abs(fract(w*9.549)-.5))*smoothstep(.0,.3,m.g)*.35;
      float loudness=.16+.95*m.r+.3*m.g,edge=smoothstep(1.,.7,r)*smoothstep(.0,.1,r);
      vec3 hue=dye(fract(floor(k)*.29+.1)),c=mix(hue,vec3(1.),core*.22)*core*(1.+.25*m.r)+hue*halo*.17+hue*spokes*halo;
      float show=clamp(power*loudness,0.,1.)*edge;gl_FragColor=vec4(c*show,clamp(core*.7+halo*.22,0.,1.)*show);}`
  }
}
const shapes={}
function shape(kind){
  if(shapes[kind])return shapes[kind]
  if(kind==='rings')return shapes[kind]=new T.RingGeometry(0,1,72,28)
  const g=new T.PlaneGeometry(1,2,28,1);g.translate(.5,0,0);return shapes[kind]=g
}

/* ---------- волна ---------- */
const P=new T.Vector3(),Q=new T.Vector3(),M3=new T.Matrix3()
const air={at:new T.Vector3(),wide:0,force:0} // самый сильный толчок воздуха в этом кадре
export function volna(root,{kind='ribbon',colors=[0xff388e,0x8e66ff,0x4feaff]}={}){
  const data=new Uint8Array(LONG*4),tape=new T.DataTexture(data,LONG,1,T.RGBAFormat,T.UnsignedByteType);tape.wrapS=T.RepeatWrapping;tape.magFilter=tape.minFilter=T.LinearFilter
  const hues=colors.length>2?colors:[colors[0],colors[1]??colors[0],colors[0]],u={tape:{value:tape},from:{value:new T.Vector3()},to:{value:new T.Vector3(1,0,0)},t:{value:0},travel:{value:.35},power:{value:0},size:{value:1},beat:{value:0},calm:{value:0},len:{value:1}}
  hues.slice(0,3).forEach((c,j)=>u['c'+j]={value:new T.Color(c)})
  const mat=new T.ShaderMaterial({...shaders[kind],uniforms:u,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor})
  const m=add(root,new T.Mesh(shape(kind),mat));m.frustumCulled=false;m.name='волна';m.renderOrder=2
  let last=null
  const put=(v,to)=>Array.isArray(v)?to.set(...v):to.copy(v)
  return {
    mesh:m,
    hide(){m.visible=false;last=null},
    show({t,from,to,dir,size,width,power=1,beat=0,travel=.35,color,within,push=1}){
      const calm=!!Pult.settings.calm,s=listen();m.visible=power>.004;if(!m.visible)return
      // Пишем громкость на ленту. Назад — не пишем, а перечитываем: волна возвращается к источнику.
      if(last===null||t-last>.4||t<last-1.4){data.fill(0);last=t-1/RATE}
      const flow=.5+.5*Math.sin(t*7.3)*Math.sin(t*3.1+1),k=calm?.6:1
      const bass=clamp(Math.max(beat,s.live?s.bass*.85:.1+.12*flow))*k,mid=clamp(s.live?s.mid:.22+.35*flow+.3*beat)*k,high=clamp(s.live?s.high:.2+.5*Math.abs(Math.sin(t*13)))*k
      for(let n=Math.floor(last*RATE)+1,end=Math.floor(t*RATE);n<=end;n++){const j=(n%LONG+LONG)%LONG*4;data[j]=bass*255;data[j+1]=mid*255;data[j+2]=high*255;data[j+3]=255}
      last=t;tape.needsUpdate=true
      put(from,u.from.value);if(kind==='ribbon')put(to,u.to.value);else put(dir??[0,1,0],u.to.value)
      if(within){
        within.updateWorldMatrix(true,false);u.from.value.applyMatrix4(within.matrixWorld)
        if(kind==='ribbon')u.to.value.applyMatrix4(within.matrixWorld);else u.to.value.applyMatrix3(M3.getNormalMatrix(within.matrixWorld))
      }
      if(kind==='rings')u.to.value.normalize()
      u.len.value=Math.max(.01,u.from.value.distanceTo(u.to.value));u.size.value=size??width??.7;u.t.value=t%(LONG*20/RATE);u.travel.value=travel;u.power.value=clamp(power);u.beat.value=beat;u.calm.value=calm?1:0
      if(color!==undefined)[color].flat().slice(0,3).forEach((c,j)=>u['c'+j].value.set(c))
      const force=calm?0:beat*clamp(power)*push;if(force>air.force){air.force=force;air.at.copy(u.from.value);air.wide=1-beat}
    }
  }
}
// Воздух: от удара бочки по кадру расходится тонкое кольцо, за которым картинка чуть сдвинута. Зовёт scene.js перед обработкой кадра.
export function sway(camera,ripple){
  if(air.force<.03){ripple.set(0,0,0,0);return}
  P.copy(air.at);Q.copy(P).applyMatrix4(camera.matrixWorldInverse);P.project(camera)
  ripple.set(P.x*.5+.5,P.y*.5+.5,.06+.85*air.wide,Q.z<0?.011*air.force:0);air.force=0
}
