// Последняя обработка кадра: свечение, размытие от удара, цвет. Здесь же отражение в мокром полу.
import {T} from './model.js'

const quad=new T.Mesh(new T.PlaneGeometry(2,2)),flat=new T.OrthographicCamera(-1,1,1,-1,0,1)
quad.frustumCulled=false
const vertexShader='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}'
const shader=(fragmentShader,uniforms,extra)=>new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,depthTest:false,depthWrite:false,...extra})

// Битая точка (NaN) не проходит ни одно сравнение и становится чёрной, а не расползается свечением на полкадра. Одного max мало: какой из двух он вернёт, решает видеокарта.
const whole='vec3 whole(vec3 c){return c.r+c.g+c.b<2e5?max(c,0.):vec3(0.);}'
const bright=shader(`varying vec2 v;uniform sampler2D map;uniform vec2 px;${whole}
  vec3 tap(vec2 o){vec3 c=min(whole(texture2D(map,v+o*px).rgb),vec3(7.));float l=max(c.r,max(c.g,c.b));return c*smoothstep(1.25,2.6,l);}
  void main(){gl_FragColor=vec4((tap(vec2(-1.,-1.))+tap(vec2(1.,-1.))+tap(vec2(-1.,1.))+tap(vec2(1.,1.)))*.25,1.);}`,{map:{value:null},px:{value:new T.Vector2()}})
const down=shader(`varying vec2 v;uniform sampler2D map;uniform vec2 px;
  void main(){vec3 c=texture2D(map,v).rgb*4.;
  c+=texture2D(map,v+px*vec2(-1.5,-1.5)).rgb+texture2D(map,v+px*vec2(1.5,-1.5)).rgb+texture2D(map,v+px*vec2(-1.5,1.5)).rgb+texture2D(map,v+px*vec2(1.5,1.5)).rgb;
  gl_FragColor=vec4(c/8.,1.);}`,{map:{value:null},px:{value:new T.Vector2()}})
const up=shader(`varying vec2 v;uniform sampler2D map;uniform vec2 px;
  void main(){vec3 c=texture2D(map,v).rgb*4.;
  c+=2.*(texture2D(map,v+px*vec2(-1.,0.)).rgb+texture2D(map,v+px*vec2(1.,0.)).rgb+texture2D(map,v+px*vec2(0.,1.)).rgb+texture2D(map,v+px*vec2(0.,-1.)).rgb);
  c+=texture2D(map,v+px*vec2(-1.,-1.)).rgb+texture2D(map,v+px*vec2(1.,-1.)).rgb+texture2D(map,v+px*vec2(-1.,1.)).rgb+texture2D(map,v+px).rgb;
  gl_FragColor=vec4(c/16.,1.);}`,{map:{value:null},px:{value:new T.Vector2()}},{blending:T.AdditiveBlending,transparent:true})
// Глубина: на сколько точка дальше плоскости, где стоят бойцы. Общая для размытия и теней в углах.
const depthOf=`uniform highp sampler2D deep;uniform vec2 lensNear;
  float far(vec2 p){float z=texture2D(deep,p).x*2.-1.;return 2.*lensNear.x*lensNear.y/(lensNear.y+lensNear.x-z*(lensNear.y-lensNear.x));}`
const sight={deep:{value:null},lensNear:{value:new T.Vector2(.06,72)},focus:{value:9},range:{value:new T.Vector2(1.6,9)},soft:{value:0}}
// Дальний план: размываем только то, что за бойцами, а самих бойцов в размытие не берём, иначе вокруг них был бы ореол.
const backdrop=shader(`varying vec2 v;uniform sampler2D map;uniform vec2 px,range;uniform float focus,soft;${depthOf}${whole}
  float away(float d){return smoothstep(range.x,range.y,d-focus);}
  void main(){vec4 c=vec4(0.);
    for(int i=0;i<4;i++){vec2 p=v+px*vec2(i<2?-.5:.5,mod(float(i),2.)<.5?-.5:.5)*2.;float k=away(far(p));c+=vec4(min(whole(texture2D(map,p).rgb),vec3(6.))*k,k);}
    gl_FragColor=c*.25;}`,{map:{value:null},px:{value:new T.Vector2()},...sight})
const disc=shader(`varying vec2 v;uniform sampler2D map;uniform vec2 px;uniform float soft;
  void main(){vec4 c=texture2D(map,v);
    for(int i=0;i<16;i++){float a=float(i)*2.39996,r=sqrt((float(i)+.5)/16.);c+=texture2D(map,v+px*vec2(cos(a),sin(a))*r*soft);}
    gl_FragColor=c/17.;}`,{map:{value:null},px:{value:new T.Vector2()},soft:{value:0}})
// Мягкая тень там, где детали сходятся: под мышками, под козырьком, у пола и на полках.
const corners=shader(`varying vec2 v;uniform vec2 cone;uniform float seed;${depthOf}
  float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  // Глубина прочитана в середине точки экрана, поэтому и место берём там же: иначе на стенах, уходящих вдаль, проступают полосы.
  vec3 at(vec2 p){vec2 n=vec2(textureSize(deep,0));p=(floor(p*n)+.5)/n;float d=far(p);return vec3((p*2.-1.)*cone*d,-d);}
  void main(){
    vec3 p=at(v),n=cross(dFdx(p),dFdy(p));if(-p.z>30.){gl_FragColor=vec4(1.);return;}
    n/=max(length(n),1e-9);
    float turn=hash(floor(gl_FragCoord.xy))*6.283,sum=0.,reach=.36;
    for(int i=0;i<10;i++){
      float a=turn+float(i)*2.39996,r=reach*sqrt((float(i)+.6)/10.);
      vec2 o=vec2(cos(a),sin(a))*r/(cone*-p.z)*.5;
      vec3 d=at(v+o)-p;float l=length(d);
      sum+=max(0.,dot(n,d)/max(l,.001)-.12)*smoothstep(reach*2.2,reach*.4,l);
    }
    gl_FragColor=vec4(clamp(1.-sum/10.*2.6,0.,1.));}`,{cone:{value:new T.Vector2()},...sight})
const tidy=shader(`varying vec2 v;uniform sampler2D map;uniform vec2 px;${depthOf}
  void main(){float d0=far(v),sum=0.,w=0.;
    for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){vec2 p=v+(vec2(x,y)-.5)*px;float k=max(.001,1.-abs(far(p)-d0)*5.);sum+=texture2D(map,p).r*k;w+=k;}
    gl_FragColor=vec4(sum/w);}`,{map:{value:null},px:{value:new T.Vector2()},...sight})
const final=shader(`varying vec2 v;uniform sampler2D map,glow,behind,nooks;uniform float blur,split,glare,dim,seed,soft,nook,focus;uniform vec2 at,range;uniform vec3 shade,tint;uniform vec4 ripple;uniform float wide;${depthOf}${whole}
  float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+seed)*43758.5453);}
  // Волна звука чуть сдвигает воздух: ripple — середина, радиус в долях высоты кадра и сила. Зовут из volny.js.
  vec2 sway(vec2 p){if(ripple.w<.0004)return p;vec2 d=(p-ripple.xy)*vec2(wide,1.);float l=length(d),k=(l-ripple.z)/.06;return p-d/max(l,.001)/vec2(wide,1.)*ripple.w*exp(-k*k)*(1.-.6*k);}
  vec3 curve(vec3 x){const float a=.58;vec3 k=(x-a)/(1.-a);return mix(x,a+(1.-a)*tanh(min(k,9.)),step(a,x));}
  void main(){
    vec2 w=sway(v),d=w-at;vec3 c;
    if(blur>.002){
      c=vec3(0.);float j=hash(gl_FragCoord.xy);
      for(int i=0;i<9;i++){float k=1.-blur*(float(i)+j)/9.;c+=whole(texture2D(map,at+d*k).rgb);}
      c/=9.;
    }else c=texture2D(map,w).rgb;
    if(nook>0.){float l=max(c.r,max(c.g,c.b));c*=mix(1.,mix(texture2D(nooks,w).r,1.,smoothstep(.9,1.8,l)),nook);}
    if(soft>.01){vec4 b=texture2D(behind,w);float k=smoothstep(range.x,range.y,far(w)-focus);c=mix(c,b.rgb/max(b.a,.001),clamp(k*1.6,0.,1.)*step(.004,b.a));}
    if(split>.0004){c.r=mix(c.r,texture2D(map,w+d*split).r,.85);c.b=mix(c.b,texture2D(map,w-d*split).b,.85);}
    c+=texture2D(glow,v).rgb*glare;
    float r=length((v-.5)*vec2(1.12,1.));
    c*=mix(1.,.5,smoothstep(.36,.86,r))*(1.-dim*smoothstep(.12,.62,length(d*vec2(1.4,1.))));
    float l=dot(c,vec3(.2126,.7152,.0722));
    c=mix(vec3(l),c,1.1);
    c=mix(c*shade,c*tint,smoothstep(.0,.7,l));
    c=curve(whole(c));
    c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
    c=mix(c,c*c*(3.-2.*c),.2)+(hash(gl_FragCoord.xy+.5)-.5)*.012;
    gl_FragColor=vec4(c,1.);
  }`,{map:{value:null},glow:{value:null},blur:{value:0},split:{value:0},glare:{value:.62},dim:{value:0},seed:{value:0},at:{value:new T.Vector2(.5,.5)},shade:{value:new T.Vector3(1,1,1)},tint:{value:new T.Vector3(1,1,1)},behind:{value:null},nooks:{value:null},nook:{value:0},ripple:{value:new T.Vector4()},wide:{value:1.78},...sight})

export const lens=final.uniforms
export function pipeline(renderer){
  const float=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float')
  let main=null,chain=[],level=2,half=null,rear=null,dark=[] // half, rear — дальний план до и после размытия, dark — тени в углах
  const pass=(material,target)=>{quad.material=material;renderer.setRenderTarget(target);renderer.render(quad,flat)}
  function drop(){main?.depthTexture?.dispose();for(const t of [main,half,rear,...chain,...dark])t?.dispose();main=half=rear=null;chain=[];dark=[]}
  return {
    get rich(){return float&&level>0},
    // Заранее отдаёт видеокарте все шейдеры и не ждёт: они собираются параллельно. what — что готовим, scene — под чьим светом: от него шейдер зависит.
    warm(what,camera,scene=what){renderer.setRenderTarget(main);renderer.compile(what,camera,scene);renderer.setRenderTarget(null)},
    resize(w,h,quality){
      drop();level=quality
      if(!float||!level)return
      main=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,samples:level>1?4:2})
      if(level>1){
        main.depthTexture=new T.DepthTexture(w,h,T.UnsignedIntType);main.depthTexture.minFilter=main.depthTexture.magFilter=T.NearestFilter
        const small=type=>new T.WebGLRenderTarget(w>>1,h>>1,{type,depthBuffer:false})
        half=small(T.HalfFloatType);rear=small(T.HalfFloatType);dark=[small(T.UnsignedByteType),small(T.UnsignedByteType)]
      }
      for(let i=1;i<=(level>1?6:5);i++)chain.push(new T.WebGLRenderTarget(Math.max(2,w>>i),Math.max(2,h>>i),{type:T.HalfFloatType,depthBuffer:false}))
    },
    render(scene,camera){
      if(!main){renderer.setRenderTarget(null);renderer.render(scene,camera);return}
      renderer.setRenderTarget(main);renderer.render(scene,camera)
      const auto=renderer.autoClear
      bright.uniforms.map.value=main.texture;bright.uniforms.px.value.set(1/main.width,1/main.height);pass(bright,chain[0])
      for(let i=1;i<chain.length;i++){
        down.uniforms.map.value=chain[i-1].texture;down.uniforms.px.value.set(1/chain[i-1].width,1/chain[i-1].height);pass(down,chain[i])
      }
      final.uniforms.nook.value=0
      if(half){
        // Размываем дальний план и считаем тени в углах в половинном размере.
        sight.deep.value=main.depthTexture;sight.lensNear.value.set(camera.near,camera.far)
        const px=[1/half.width,1/half.height],tall=Math.tan(camera.fov*Math.PI/360)
        corners.uniforms.cone.value.set(tall*camera.aspect,tall);pass(corners,dark[0])
        tidy.uniforms.map.value=dark[0].texture;tidy.uniforms.px.value.set(...px);pass(tidy,dark[1])
        final.uniforms.nooks.value=dark[1].texture;final.uniforms.nook.value=.85
        if(sight.soft.value>.01){
          backdrop.uniforms.map.value=main.texture;backdrop.uniforms.px.value.set(1/main.width,1/main.height);pass(backdrop,half)
          disc.uniforms.map.value=half.texture;disc.uniforms.px.value.set(...px);disc.uniforms.soft.value=sight.soft.value*half.height/540;pass(disc,rear)
          final.uniforms.behind.value=rear.texture
        }
      }
      renderer.autoClear=false
      for(let i=chain.length-1;i>0;i--){
        up.uniforms.map.value=chain[i].texture;up.uniforms.px.value.set(1/chain[i].width,1/chain[i].height);pass(up,chain[i-1])
      }
      final.uniforms.map.value=main.texture;final.uniforms.glow.value=chain[0].texture
      final.uniforms.seed.value=(final.uniforms.seed.value+.37)%17
      const soft=sight.soft.value;if(!half)sight.soft.value=0
      pass(final,null);sight.soft.value=soft
      renderer.autoClear=auto
    }
  }
}

/* ---------- мокрый пол ---------- */
const mirror={wetMap:{value:null},wetMatrix:{value:new T.Matrix4()},wetPower:{value:0},wetTime:{value:0}}
// Часы дождя в секундах: по ним падают капли и расходятся круги на лужах.
export const drizzle=mirror.wetTime
// Рисует сцену глазами камеры из-под пола, пол затем показывает этот снимок.
export function puddle(renderer){
  let target=null
  const eye=new T.PerspectiveCamera(),dir=new T.Vector3(),plane=new T.Plane(),clip=new T.Vector4(),q=new T.Vector4(),up3=new T.Vector3(0,1,0)
  return {
    resize(w,h,on){
      target?.dispose();target=null;mirror.wetMap.value=null
      if(on){target=new T.WebGLRenderTarget(w>>1,h>>1,{type:T.HalfFloatType,samples:2});mirror.wetMap.value=target.texture}
      mirror.wetPower.value=on?1:0
    },
    render(scene,camera){
      if(!target)return
      camera.updateMatrixWorld()
      camera.getWorldDirection(dir)
      eye.position.set(camera.position.x,-camera.position.y,camera.position.z)
      eye.up.set(0,1,0)
      eye.lookAt(eye.position.x+dir.x,eye.position.y-dir.y,eye.position.z+dir.z)
      eye.projectionMatrix.copy(camera.projectionMatrix);eye.updateMatrixWorld();eye.matrixWorldInverse.copy(eye.matrixWorld).invert()
      mirror.wetMatrix.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse)
      // Всё, что ниже пола, отрезаем ближней плоскостью.
      plane.setFromNormalAndCoplanarPoint(up3,dir.set(0,.004,0)).applyMatrix4(eye.matrixWorldInverse)
      clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant)
      const e=eye.projectionMatrix.elements
      q.set((Math.sign(clip.x)+e[8])/e[0],(Math.sign(clip.y)+e[9])/e[5],-1,(1+e[10])/e[14])
      clip.multiplyScalar(2/clip.dot(q));e[2]=clip.x;e[6]=clip.y;e[10]=clip.z+1;e[14]=clip.w
      eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert()
      // Пол не может отражать сам себя: на время снимка отключаем в нём отражение.
      mirror.wetMap.value=null;mirror.wetPower.value=0
      renderer.setRenderTarget(target);renderer.render(scene,eye);renderer.setRenderTarget(null)
      mirror.wetMap.value=target.texture;mirror.wetPower.value=1
    }
  }
}
// gloss: сколько отражения, stretch: насколько его смазывает вниз, rain: по лужам бьют капли.
export function wet(material,gloss,stretch,rain=false){
  if(rain)material.defines={...material.defines,RAIN:1}
  material.onBeforeCompile=s=>{
    Object.assign(s.uniforms,mirror,{gloss:{value:gloss},stretch:{value:stretch}})
    s.vertexShader='varying vec3 vWet;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvWet=(modelMatrix*vec4(transformed,1.)).xyz;')
    s.fragmentShader=`varying vec3 vWet;uniform sampler2D wetMap;uniform mat4 wetMatrix;uniform float wetPower,gloss,stretch;
      float wh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
      float wn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wh(i),wh(i+vec2(1.,0.)),f.x),mix(wh(i+vec2(0.,1.)),wh(i+1.),f.x),f.y);}
      #ifdef RAIN
      uniform float wetTime;
      // Круг от капли сдвигает отражение. В каждой клетке своя капля, следующая падает уже в другое место.
      vec3 ring(vec2 p){
        vec2 c=floor(p),f=fract(p);float h=wh(c),n=wetTime*(.8+.7*h)+h*17.,k=mod(floor(n),61.),age=fract(n);
        vec2 d=f-.3-.4*vec2(wh(c+k),wh(c-k*1.7));float l=length(d),r=age*.29,w=smoothstep(.055,0.,abs(l-r))*(1.-age)*(1.-age);
        return vec3(d/max(l,.001)*sin((l-r)*60.),1.)*w;
      }
      #endif
      `+s.fragmentShader.replace('#include <opaque_fragment>',`
      if(wetPower>0.){
        float pools=smoothstep(.34,.72,wn(vWet.xz*vec2(.55,.9)+3.)*.68+wn(vWet.xz*vec2(1.7,2.6))*.32);
        vec4 at=wetMatrix*vec4(vWet,1.);vec2 uw=at.xy/at.w;
        float ripple=(wn(vWet.xz*vec2(3.,26.))-.5)*.012*(1.4-pools);
        uw.x+=ripple;vec3 img=vec3(0.);
        #ifdef RAIN
        vec3 hit=ring(vWet.xz*1.9)+ring(vWet.xz*2.7+7.3)+ring(vWet.xz*4.1+3.1)*.7;
        float near=smoothstep(17.,6.,length(vViewPosition))*step(.001,wetTime); // часы стоят при уменьшенном движении: застывших кругов не рисуем
        uw+=hit.xy*.016*near;
        #endif
        for(int i=0;i<5;i++){float k=(float(i)-1.)*stretch;img+=min(texture2D(wetMap,uw+vec2(ripple*float(i)*.3,k)).rgb,vec3(3.));}
        float slope=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.);
        #ifdef RAIN
        // Фонарь освещает круг у бойцов, дальше асфальт темнеет.
        outgoingLight*=.2+.8*smoothstep(8.2,1.4,length((vWet.xz-vec2(-.4,.6))*vec2(1.,1.35)));
        #endif
        outgoingLight=outgoingLight*(1.-.3*pools)+img/5.*gloss*(.3+.7*pools)*(.25+.95*slope);
        #ifdef RAIN
        outgoingLight*=1.+hit.z*near*.8;
        #endif
      }
      #include <opaque_fragment>`)
  }
  return material
}
