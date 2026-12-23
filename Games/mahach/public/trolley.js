// Тележка из супермаркета: ряд под навесом и большая для добивания. Нос смотрит в +X, ручка сзади.
import {T,pi,group,box,tube,paint,mesh} from './model.js'

const wire=paint(0xc4ccd6,.24,.82),frame=paint(0x9ba5b3,.3,.75),rubber=paint(0x22252d,.7,.05),blue=paint(0x0a4fb0,.34,.08),yellow=paint(0xffdc00,.4,.05)
// Все прутья одной геометрии и растянуты по длине, поэтому целый ряд тележек рисуется одним вызовом.
const bar=new T.CylinderGeometry(1,1,1,6),up=new T.Vector3(0,1,0),way=new T.Vector3()
export function rod(g,col,a,b,r){
  way.set(b[0]-a[0],b[1]-a[1],b[2]-a[2])
  const m=mesh(g,bar,col,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);m.scale.set(r,way.length(),r)
  m.quaternion.setFromUnitVectors(up,way.normalize());return m
}
const mix=(a,b,u)=>a+(b-a)*u
// Точка корзины: u от ручки к носу, h от дна к верху, v от борта к борту. К носу и ко дну корзина уже.
const spot=(u,h,v)=>[mix(mix(-.5,.42,u),mix(-.6,.6,u),h),mix(mix(.46,.54,u),mix(1.02,.92,u),h),v*mix(.4,.31,u)*mix(.8,1,h)]
export function trolley(root,fine=true){
  const g=group(root),thin=.0065,step=fine?14:9
  for(const v of [-1,1]){
    for(let i=0;i<=step;i++)rod(g,wire,spot(i/step,0,v),spot(i/step,1,v),thin)
    for(const h of fine?[.2,.42,.64,.84]:[.34,.68])rod(g,wire,spot(0,h,v),spot(1,h,v),thin)
    for(const h of [0,1])rod(g,frame,spot(0,h,v),spot(1,h,v),.012)
  }
  for(const u of [0,1]){
    for(let i=0;i<=(fine?8:5);i++){const v=mix(-1,1,i/(fine?8:5));rod(g,wire,spot(u,0,v),spot(u,1,v),thin)}
    for(const h of [0,.34,.68,1])rod(g,h===1?frame:wire,spot(u,h,-1),spot(u,h,1),h===1?.012:thin)
  }
  if(fine)for(let i=1;i<step;i++)rod(g,wire,spot(i/step,0,-1),spot(i/step,0,1),thin)
  if(fine)for(let i=1;i<7;i++)rod(g,wire,spot(0,0,mix(-1,1,i/7)),spot(1,0,mix(-1,1,i/7)),thin)
  // Рама, ручка и колёса.
  for(const v of [-1,1]){
    rod(g,frame,[-.74,1.06,v*.36],[-.5,.44,v*.31],.017);rod(g,frame,[-.5,.44,v*.31],[-.52,.16,v*.31],.017)
    rod(g,frame,[-.52,.18,v*.31],[.5,.18,v*.23],.017);rod(g,frame,[.36,.18,v*.24],[.26,.5,v*.27],.014)
    for(const [x,z] of [[-.5,.31],[.46,.23]]){
      const wheel=tube(g,rubber,x,.07,v*z,.07,.035,undefined,14);wheel.rotation.x=pi/2
      box(g,frame,x+.02,.13,v*z,.05,.09,.055)
    }
  }
  rod(g,blue,[-.75,1.07,-.3],[-.75,1.07,.3],.026)
  for(const v of [-1,1])rod(g,yellow,[-.75,1.07,v*.3],[-.75,1.07,v*.42],.027)
  box(g,yellow,-.73,1.1,0,.07,.05,.13,.012)
  return g
}
