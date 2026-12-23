// Зрители за спинами бойцов. Болеют за оба цвета и подпрыгивают от сильных ударов.
import {T,pi,add,lit} from './model.js'
const M=new T.Matrix4(),Q=new T.Quaternion(),P=new T.Vector3(),S=new T.Vector3(),E=new T.Euler(),C=new T.Color()
const looks=[
  {x:3.55,z:-3.95,rows:2,wear:[0x35264f,0x57315f,0x2b3a5e,0x7a3a56,0x243048],sticks:true,y:0},
  {x:3.1,z:-3.75,rows:2,wear:[0xd9a520,0xb3271f,0x2c3e57,0xd9a520,0x3b4b60],y:.1},
  {x:3.3,z:-4.85,rows:1,wear:[0x35506b,0x7b3f34,0x39433e,0x8f7a55,0x2b2f3d],y:.12},
  null,
  {x:3.15,z:-5.3,rows:1,many:9,wear:[0xe0a81c,0x1f4a9a,0xb3302c,0x2f7550,0x5a6276],y:0,rain:[0x1b56c4,0xe2242c,0xffd21a,0x2f9a5a,0xf0f2f5]},
  null,
  null
]
export function crowd(root,stage,colors){
  const {x:wide,z,rows,wear,sticks,y:lift,many=11,rain}=looks[stage],people=[]
  let k=7;const rnd=()=>(k=k*16807%2147483647)/2147483647
  for(let r=0;r<rows;r++){
    const n=many-r
    for(let i=0;i<n;i++)people.push({x:((i+.5)/n*2-1)*wide+(rnd()-.5)*.2,z:z-r*.62+rnd()*.2,h:.92+rnd()*.2+r*.12,phase:rnd()*7,speed:5+rnd()*2,side:rnd()<.5?0:1,wild:.5+rnd()*.6,tone:Math.floor(rnd()*99)})
  }
  const n=people.length,cloth=new T.MeshStandardMaterial({roughness:.8}),skin=new T.MeshStandardMaterial({roughness:.7})
  const make=(geo,mat,count)=>{const m=add(root,new T.InstancedMesh(geo,mat,count));m.frustumCulled=false;return m}
  const body=make(new T.CapsuleGeometry(.24,.62,4,12),cloth,n),head=make(new T.SphereGeometry(.21,16,12),skin,n),hair=make(new T.SphereGeometry(.225,16,10,0,2*pi,0,pi*.56),cloth,n)
  const eyes=make(new T.SphereGeometry(.03,8,6),new T.MeshBasicMaterial({color:0x1c1420}),n*2)
  const arms=make(new T.CapsuleGeometry(.07,.46,3,8),cloth,n*2),stick=sticks?[0,1].map(i=>make(new T.CapsuleGeometry(.035,.36,3,8),lit(colors[i]),n)):null
  // Под дождём каждый второй с зонтом, остальные в капюшонах.
  const dome=rain&&new T.SphereGeometry(.66,8,3,0,2*pi,0,pi*.36),tops=rain&&make(dome,cloth,n),poles=rain&&make(new T.CylinderGeometry(.016,.016,1,6),cloth,n)
  const flesh=[0xe8a884,0xc98660,0xf2bd98,0x9a6243],hue=[0x2a1c1c,0x5a3826,0x1b1b26,0x8c5a2c]
  people.forEach((p,i)=>{
    body.setColorAt(i,C.set(wear[p.tone%wear.length]));head.setColorAt(i,C.set(flesh[p.tone%4]));hair.setColorAt(i,C.set(rain?wear[p.tone%wear.length]:stage===1&&i%2?0xffc400:hue[p.tone%4]))
    if(rain){tops.setColorAt(i,C.set(rain[i%rain.length]));poles.setColorAt(i,C.set(0x9aa3b0))}
    for(const s of [0,1])arms.setColorAt(i*2+s,C.set(wear[p.tone%wear.length]))
  })
  let mood=0
  return {
    cheer(v){mood=Math.min(1.5,Math.max(mood,v))},
    step(t,dt){
      mood*=Math.exp(-dt*1.25)
      people.forEach((p,i)=>{
        const e=Math.min(1,mood*p.wild+.12),j=Math.abs(Math.sin(t*p.speed*(.62+.4*e)+p.phase)),y=lift+j*(.04+.34*e*Number(mood>.12))
        const sway=Math.sin(t*2.2+p.phase)*.05
        M.compose(P.set(p.x+sway,y+p.h*.62,p.z),Q.setFromEuler(E.set(0,0,-sway*.6)),S.set(1,p.h,1));body.setMatrixAt(i,M)
        M.compose(P.set(p.x+sway*1.5,y+p.h*1.32,p.z+.03),Q,S.setScalar(1));head.setMatrixAt(i,M)
        for(const s of [0,1]){M.compose(P.set(p.x+sway*1.5+(s?.075:-.075),y+p.h*1.32+.02,p.z+.225),Q.setFromEuler(E.set(0,0,0)),S.set(1,1.5,.5));eyes.setMatrixAt(i*2+s,M)}
        S.setScalar(rain?1.14:1);M.compose(P.set(p.x+sway*1.5,y+p.h*1.35,p.z),Q.setFromEuler(E.set(rain?-.62:-.25,0,0)),S);hair.setMatrixAt(i,M)
        if(rain){
          const open=i%2?0:1,side=p.side?1:-1,tilt=-side*.1+sway*1.4,px=p.x+sway+side*.2,top=y+p.h*1.32+.52
          Q.setFromEuler(E.set(.1,p.phase,tilt));M.compose(P.set(px-Math.sin(tilt)*.4,top-.5,p.z+.1),Q,S.set(1,.72,1).multiplyScalar(open));tops.setMatrixAt(i,M)
          M.compose(P.set(px,top-.56,p.z+.12),Q.setFromEuler(E.set(.1,0,tilt)),S.set(open,1.1*open,open));poles.setMatrixAt(i,M)
        }
        const raise=Math.min(1,e*1.25)
        for(const s of [0,1]){
          // Рука с зонтом занята, машет вторая.
          const d=s?1:-1,hold=rain&&!(i%2)&&s===p.side,up=raise*(s===p.side?1:mood>.35?1:.2),a=d*(hold?2.5:.35+2.3*up+.18*j*up)
          const ax=p.x+sway+d*.27,ay=y+p.h*.98
          M.compose(P.set(ax+Math.sin(a)*.26,ay-Math.cos(a)*.26,p.z+.08),Q.setFromEuler(E.set(0,0,a)),S.setScalar(1));arms.setMatrixAt(i*2+s,M)
          if(stick&&s===p.side){
            const g=a+Math.sin(t*p.speed*.6+p.phase)*.3
            for(const c of [0,1]){
              M.compose(P.set(ax+Math.sin(a)*.55+Math.sin(g)*.14,ay-Math.cos(a)*.55-Math.cos(g)*.14,p.z+.1),Q.setFromEuler(E.set(0,0,g)),S.setScalar(c===p.side?1:0));stick[c].setMatrixAt(i,M)
            }
          }
        }
      })
      for(const m of [body,head,hair,eyes,arms,...(stick??[]),...(rain?[tops,poles]:[])])m.instanceMatrix.needsUpdate=true
    }
  }
}
