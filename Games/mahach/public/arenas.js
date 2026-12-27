import {kitchen} from './kitchen.js'
import {homestudio} from './homestudio.js'
import {lidl} from './lidl.js'
import {street} from './street.js'
import {pier} from './pier.js'
import {depot} from './depot.js'
import {office} from './office.js'
import {edges} from './kraya.js'
import {fuse} from './kit.js'
import {T,group,add,batch} from './model.js'
export function arena(index){
  const scene=new T.Scene(),g=group(scene),dyn=group(scene)
  scene.fog=new T.FogExp2([0x6a2a50,0x6f7a88,0x3a2a22,0x695a72,0x1a2138,0x4c4b4a,0x0e1424][index],[.013,.017,.02,.019,.021,.012,.021][index])
  const tick=[pier,depot,office,kitchen,lidl,homestudio,street][index](scene,g,dyn)
  batch(g);fuse(g)
  add(scene,new T.HemisphereLight([0xffdbef,0xe9faff,0xfff2d5,0xffeff0,0x8fa4dc,0xc3d2e6,0x8ea6e0][index],0x8a5560,[.62,.8,.8,.68,.5,.5,.4][index]))
  const key=add(scene,new T.DirectionalLight(index===5?0xf6efe2:index===6?0xffdca8:0xffe3c2,[1.75,1.9,1.9,1.66,1.7,1.15,1.6][index]),-3,7,4.2)
  key.castShadow=true;key.shadow.mapSize.set(1024,1024)
  Object.assign(key.shadow.camera,{left:-5,right:5,bottom:-4,top:4,near:.1,far:17})
  key.shadow.normalBias=.019;key.shadow.bias=-.0002
  add(scene,new T.DirectionalLight([0xff8841,0xffbd3b,0xffc359,0x436eff,0xff9034,0xfff0d8,0xa9c2ff][index],[2.5,2,2,1.69,2.3,2.7,2.9][index]),-3.5,index===3 ? .8 : 3,-4.2)
  add(scene,new T.DirectionalLight([0x63dfff,0x63dfff,0x63dfff,0xffbe86,0xd5e8ff,0xeaf3ff,0xffdfb0][index],[2.2,1.8,1.2,1.95,2.3,2.7,1.8][index]),4.8,2,-2.46)
  // Мягкий свет от зрителя, чтобы лица читались с дивана.
  add(scene,new T.DirectionalLight(0xfff1e2,[1.15,1,1,.92,.72,.85,.8][index]),.6,2.6,8)
  return {scene,tick,jolt:tick.jolt,edge:edges(index,scene,tick)}
}
