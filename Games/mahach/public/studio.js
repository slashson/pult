import {T,pi,add,box,lit,tube,hoop,glow,texture,mesh} from './model.js'

// Два подиума для выбора героя. Стороны окрашены в цвета телефонов. Между ними внизу экрана ряд портретов.
export const SPREAD=2.86
export function studio(fighters){
  const scene=new T.Scene()
  scene.background=new T.Color(0x0d0e1c)
  const map=texture((c,w,h)=>{
    c.fillStyle='#10101d';c.fillRect(0,0,w,h)
    for(const f of fighters){
      const x=w*(f.id ? 0.71:.29),y=h*.47
      const g=c.createRadialGradient(x,y,0,x,y,w*.305)
      g.addColorStop(0,f.player.color);g.addColorStop(1,'#11101d00')
      c.fillStyle=g;c.globalAlpha=.58;c.fillRect(0,0,w,h)
    }
    c.globalAlpha=.084;c.fillStyle='#000'
    for(let i=-500;i<w+500;i+=14){
      c.beginPath();c.moveTo(i,0);c.lineTo(i+6,0);c.lineTo(i-436,h);c.lineTo(i-442,h);c.fill()
    }
  },1536,864)
  const wall=mesh(scene,new T.PlaneGeometry(17.5,9.85),new T.MeshBasicMaterial({map}),0,1.43,-6)
  box(scene,0x151522,0,-.224,0,22,.046,14)
  for(const f of fighters){
    const x=f.id?SPREAD:-SPREAD,color=f.player.color
    tube(scene,0x252638,x,-.114,0,1.23,.217,1.3,64)
    tube(scene,lit(color),x,-.089,0,1.29,.032,1.29,64)
    hoop(scene,lit(color),x,.007,0,1.12,.014).rotation.x=pi/2
    // Неоновая стойка только с внешней стороны: с внутренней стоят имена.
    const u=x*1.7
    box(scene,lit(color),u,1.81,-1.7,.029,2.38,.03)
    glow(scene,color,u,1.81,-1.69,1.27,.361)
    add(scene,new T.PointLight(color,11,6),x,2.432,-1.4)
  }
  add(scene,new T.HemisphereLight(0xfff3ff,0x8a6a78,.7))
  add(scene,new T.DirectionalLight(0xfff0cc,1.7),-3,6,5)
  add(scene,new T.DirectionalLight(0xffdb94,1.7),2,3,-2)
  add(scene,new T.DirectionalLight(0xfff1e2,.9),.4,2.4,8)
  return {scene,tick(){}}
}
