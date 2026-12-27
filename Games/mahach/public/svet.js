// Свет поверх арены: общий блеск бойцов, тени под стопами и настроение на время супера. Числа самих ламп живут в arenas.js, здесь их только ненадолго сдвигаем и возвращаем.
import {T,clamp,smooth,group,add} from './model.js'

/* ---------- материал бойцов ---------- */
// Цвет сцены на краях бойцов: xyz — цвет, w — сила. Один на всех: пока идёт супер, контровой свет в цвет его фона. w меньше нуля — добивание: они сняты под прежний свет, и материал там остаётся как был.
export const stage={uStage:{value:new T.Vector4()}}
export const heights={ // вставка в вершинный шейдер: высота точки над полом
  head:'varying float vHigh;\n',
  body:`#ifdef USE_INSTANCING
      vHigh=(modelMatrix*instanceMatrix*vec4(transformed,1.)).y;
      #else
      vHigh=(modelMatrix*vec4(transformed,1.)).y;
      #endif`
}
export const finish={ // вставка во фрагментный шейдер вместо последних строк света
  head:'uniform float uFlash,uEdge,uGlow;uniform vec3 uRim;uniform vec4 uTint,uStage;varying float vHigh;\n',
  body:`
      float own=step(0.,uStage.w),lit=max(uStage.w,0.),edge=pow(1.-clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.),2.7);
      #if NUM_DIR_LIGHTS>0
      // Граница света и тени чуть горит своим же цветом: кожа и ткань выглядят мягкими, а не пластмассовыми.
      float sun=dot(normal,directionalLights[0].direction),brink=smoothstep(-.4,.05,sun)*smoothstep(.6,.1,sun);
      outgoingLight+=diffuseColor.rgb*diffuseColor.rgb*vec3(.34,.13,.09)*brink*own;
      #endif
      // К полу темнее, к лицу светлее: взгляд сам идёт наверх, а ноги стоят на земле.
      outgoingLight*=mix(1.,mix(.74,1.04,smoothstep(-.1,1.7,vHigh)),own);
      // Облили химией или замёрз: свет остаётся, цвет меняется.
      outgoingLight=mix(outgoingLight,uTint.rgb*(.22+1.1*dot(outgoingLight,vec3(.3,.59,.11))),uTint.w);
      float above=.45+.55*clamp(normal.y+.35,0.,1.);
      outgoingLight+=(uRim*uEdge*(1.-.6*lit)+uStage.rgb*lit*1.5)*edge*uGlow*above;
      // Белое под лампой удара не выгорает в пятно: самое яркое прижимаем.
      float top=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));outgoingLight*=top>.95&&own>.5?(.95+(top-.95)/(1.+(top-.95)*1.5))/top:1.;
      outgoingLight=mix(outgoingLight,min(outgoingLight,vec3(.8))*vec3(1.05,.8,.62)+vec3(.12,.05,.0),uFlash*mix(1.,.8,own))+vec3(1.1,.6,.25)*uFlash*edge*mix(1.9,1.15,own);
      #include <opaque_fragment>`
}

/* ---------- тени под стопами ---------- */
let soft
const blob=()=>{
  if(soft)return soft
  const n=64,data=new Uint8Array(n*n*4)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const r=Math.hypot(x-31.5,y-31.5)/31.5;data[(y*n+x)*4+3]=255*clamp(1-r)**1.7}
  soft=new T.DataTexture(data,n,n);soft.magFilter=soft.minFilter=T.LinearFilter;soft.needsUpdate=true;return soft
}
const spot=new T.Vector3()
export function footing(root){
  const all=group(root),geo=new T.PlaneGeometry(),marks=Array.from({length:4},()=>{const m=add(all,new T.Mesh(geo,new T.MeshBasicMaterial({map:blob(),color:0x07040c,transparent:true,depthWrite:false})));m.rotation.x=-Math.PI/2;m.castShadow=false;m.renderOrder=-1;return m})
  // rigs — оба бойца. Чем выше стопа, тем тень шире и бледнее, в прыжке пропадает.
  return {all,step(rigs,on){
    marks.forEach((m,k)=>{
      const r=rigs[k>>1];m.visible=on&&r.root.visible&&r.spots.lf!==undefined;if(!m.visible)return
      spot.copy(k%2?r.spots.lf():r.spots.rf());const h=Math.max(0,spot.y-.14),dark=1/(1+h*5)
      m.visible=h<1.6;m.position.set(spot.x+(k>>1?.13:-.13),.02+k*.001,spot.z);m.scale.set(1.02+h*.7,.62+h*.4,1);m.material.opacity=.74*dark*dark
    })
  }}
}

/* ---------- настроение ---------- */
const lamps=new WeakMap(),tone=new T.Color()
// k 0…1 — насколько фон супера раскрыт, plain — идёт добивание. Число ламп не меняем: от него зависят все шейдеры.
export function mood(scene,theme,k,plain){
  stage.uStage.value.set(0,0,0,plain?-1:0)
  if(!lamps.has(scene)){
    if(!k)return
    lamps.set(scene,scene.children.filter(o=>o.isHemisphereLight||o.isDirectionalLight).map(o=>({o,power:o.intensity,color:o.color.clone(),back:o.isDirectionalLight&&o.position.z<0,key:o.castShadow})))
  }
  const list=lamps.get(scene);if(!list)return
  for(const {o,power,color,back,key} of list){
    if(!k||!theme){o.intensity=power;o.color.copy(color);continue}
    const [dim,mix,from]=o.isHemisphereLight?[-.42,.55,theme.mid]:back?[.35,.75,theme.hot]:key?[-.12,.12,theme.hot]:[-.18,.2,theme.mid]
    tone.set(from);const loud=Math.max(tone.r,tone.g,tone.b,.05);tone.multiplyScalar(1/loud)
    o.intensity=power*(1+dim*k);o.color.copy(color).lerp(tone,mix*k)
  }
  if(!k||!theme)lamps.delete(scene) // вернули как было и забыли: вдруг арену подправят на ходу
  if(theme&&!plain){tone.set(theme.hot);stage.uStage.value.set(tone.r,tone.g,tone.b,.8*k)}
}
