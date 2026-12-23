// Последняя обработка кадра: свечение, размытие от удара, цвет. Здесь же отражение в мокром полу.
import {T} from './model.js'

const quad=new T.Mesh(new T.PlaneGeometry(2,2)),flat=new T.OrthographicCamera(-1,1,1,-1,0,1)
quad.frustumCulled=false
const vertexShader='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}'
const shader=(fragmentShader,uniforms,extra)=>new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,depthTest:false,depthWrite:false,...extra})

const bright=shader(`varying vec2 v;uniform sampler2D map;uniform vec2 px;
  vec3 tap(vec2 o){vec3 c=min(texture2D(map,v+o*px).rgb,vec3(7.));float l=max(c.r,max(c.g,c.b));return c*smoothstep(1.25,2.6,l);}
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
const final=shader(`varying vec2 v;uniform sampler2D map,glow;uniform float blur,split,glare,dim,seed;uniform vec2 at;uniform vec3 shade,tint;
  float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+seed)*43758.5453);}
  vec3 curve(vec3 x){const float a=.58;vec3 k=(x-a)/(1.-a);return mix(x,a+(1.-a)*tanh(k),step(a,x));}
  void main(){
    vec2 d=v-at;vec3 c;
    if(blur>.002){
      c=vec3(0.);float j=hash(gl_FragCoord.xy);
      for(int i=0;i<9;i++){float k=1.-blur*(float(i)+j)/9.;c+=texture2D(map,at+d*k).rgb;}
      c/=9.;
    }else c=texture2D(map,v).rgb;
    if(split>.0004){c.r=mix(c.r,texture2D(map,v+d*split).r,.85);c.b=mix(c.b,texture2D(map,v-d*split).b,.85);}
    c+=texture2D(glow,v).rgb*glare;
    float r=length((v-.5)*vec2(1.12,1.));
    c*=mix(1.,.5,smoothstep(.36,.86,r))*(1.-dim*smoothstep(.12,.62,length(d*vec2(1.4,1.))));
    float l=dot(c,vec3(.2126,.7152,.0722));
    c=mix(vec3(l),c,1.1);
    c=mix(c*shade,c*tint,smoothstep(.0,.7,l));
    c=curve(max(c,0.));
    c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
    c=mix(c,c*c*(3.-2.*c),.2)+(hash(gl_FragCoord.xy+.5)-.5)*.012;
    gl_FragColor=vec4(c,1.);
  }`,{map:{value:null},glow:{value:null},blur:{value:0},split:{value:0},glare:{value:.62},dim:{value:0},seed:{value:0},at:{value:new T.Vector2(.5,.5)},shade:{value:new T.Vector3(1,1,1)},tint:{value:new T.Vector3(1,1,1)}})

export const lens=final.uniforms
export function pipeline(renderer){
  const float=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float')
  let main=null,chain=[],level=2
  const pass=(material,target)=>{quad.material=material;renderer.setRenderTarget(target);renderer.render(quad,flat)}
  function drop(){main?.dispose();chain.forEach(t=>t.dispose());main=null;chain=[]}
  return {
    get rich(){return float&&level>0},
    // Заранее отдаёт видеокарте все шейдеры сцены и не ждёт: они собираются параллельно.
    warm(scene,camera){renderer.setRenderTarget(main);renderer.compile(scene,camera);renderer.setRenderTarget(null)},
    resize(w,h,quality){
      drop();level=quality
      if(!float||!level)return
      main=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,samples:level>1?4:2})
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
      renderer.autoClear=false
      for(let i=chain.length-1;i>0;i--){
        up.uniforms.map.value=chain[i].texture;up.uniforms.px.value.set(1/chain[i].width,1/chain[i].height);pass(up,chain[i-1])
      }
      final.uniforms.map.value=main.texture;final.uniforms.glow.value=chain[0].texture
      final.uniforms.seed.value=(final.uniforms.seed.value+.37)%17
      pass(final,null)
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
