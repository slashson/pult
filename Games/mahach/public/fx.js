// Искры, пыль, обломки, следы ударов. Всё берётся из заранее созданных запасов.
import {T,pi,clamp,smooth,add,group,texture} from './model.js'
import {bursts,waves,streak} from './udar.js'

const up=new T.Vector3(0,1,0),v=new T.Vector3(),M=new T.Matrix4(),Q=new T.Quaternion(),S=new T.Vector3(),C=new T.Color()
const rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a)

// Светящиеся точки и клубы пыли: один вызов на весь запас.
function dots(root,count,soft){
  const geo=new T.BufferGeometry(),pos=new Float32Array(count*3),col=new Float32Array(count*4),size=new Float32Array(count)
  geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('tone',new T.BufferAttribute(col,4));geo.setAttribute('size',new T.BufferAttribute(size,1))
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:soft?T.NormalBlending:T.AdditiveBlending,uniforms:{tall:{value:1080}},
    vertexShader:'attribute vec4 tone;attribute float size;uniform float tall;varying vec4 c;void main(){c=tone;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=size*tall*1.69/max(.4,-p.z);}',
    fragmentShader:soft?'varying vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c.rgb,c.a*smoothstep(1.,.1,d));}':
      'varying vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;float g=max(0.,1.-d);gl_FragColor=vec4(c.rgb*c.a*(g*g*.9+smoothstep(.34,.12,d)*1.4),1.);}'})
  const cloud=add(root,new T.Points(geo,mat));cloud.frustumCulled=false
  const live=Array.from({length:count},()=>({life:0,p:new T.Vector3(),s:new T.Vector3(),c:new T.Color()}));let next=0
  return {
    mat,
    spawn(x,y,z,vx,vy,vz,color,big,life,{fall=0,drag=1.5,alpha=1,grow=0}={}){
      const d=live[next++%count]
      d.p.set(x,y,z);d.s.set(vx,vy,vz);d.c.set(color);d.big=big;d.life=d.span=life;d.fall=fall;d.drag=drag;d.alpha=alpha;d.grow=grow
    },
    step(dt){
      live.forEach((d,i)=>{
        if(d.life<=0){size[i]=0;return}
        d.life-=dt;d.s.y-=d.fall*dt;d.s.multiplyScalar(Math.exp(-d.drag*dt));d.p.addScaledVector(d.s,dt)
        if(d.p.y<.03&&d.fall){d.p.y=.03;d.s.y*=-.4}
        const u=clamp(d.life/d.span)
        d.p.toArray(pos,i*3);d.c.toArray(col,i*4);col[i*4+3]=d.alpha*(soft?u*(2-u)*.5+u*.5:u);size[i]=d.big*(soft?1+d.grow*(1-u):.35+.65*u)
      })
      for(const a in geo.attributes)geo.attributes[a].needsUpdate=true
    }
  }
}
// Вытянутые искры и твёрдые обломки.
function bits(root,count,material,streak){
  const items=add(root,new T.InstancedMesh(new T.BoxGeometry(),material,count));items.frustumCulled=false
  const live=Array.from({length:count},()=>({life:0,p:new T.Vector3(),s:new T.Vector3(),r:new T.Vector3(),w:new T.Vector3()}));let next=0
  M.makeScale(0,0,0);live.forEach((_,i)=>{items.setMatrixAt(i,M);items.setColorAt(i,C.set(0xffffff))})
  return {
    items,
    spawn(x,y,z,vx,vy,vz,color,w,h,d,life,fall=9){
      const i=next++%count,b=live[i]
      b.p.set(x,y,z);b.s.set(vx,vy,vz);b.w.set(w,h,d);b.life=b.span=life;b.fall=fall;b.r.set(rnd(-9,9),rnd(-9,9),rnd(-9,9));b.a=rnd(6)
      items.setColorAt(i,C.set(color).multiplyScalar(streak?2.4:1));items.instanceColor.needsUpdate=true
    },
    step(dt){
      live.forEach((b,i)=>{
        if(b.life<=-9)return
        b.life-=dt
        const u=clamp(b.life/b.span);if(b.life<=0)b.life=-9
        b.s.y-=b.fall*dt;b.s.multiplyScalar(Math.exp(-(streak?3.4:.7)*dt));b.p.addScaledVector(b.s,dt)
        if(b.p.y<b.w.z*.5+.02&&b.p.z>-4.6){b.p.y=b.w.z*.5+.02;b.s.y*=-.42;b.s.x*=.7;b.s.z*=.7;b.r.multiplyScalar(.6)}
        b.a+=dt
        if(streak){Q.setFromUnitVectors(up,v.copy(b.s).normalize());S.set(b.w.x*u,b.w.y*Math.min(1.6,.2+b.s.length()*.13)*u,b.w.x*u)}
        else{Q.setFromAxisAngle(v.copy(b.r).normalize(),b.a*b.r.length());S.copy(b.w).multiplyScalar(smooth(u*4))}
        items.setMatrixAt(i,M.compose(b.p,Q,S))
      })
      items.instanceMatrix.needsUpdate=true
    }
  }
}
// Лента за клинком или кулаком.
function ribbon(root,color){
  const n=64,geo=new T.BufferGeometry(),pos=new Float32Array(n*6),fade=new Float32Array(n*2),index=[]
  for(let i=0;i<n-1;i++)index.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2)
  geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('fade',new T.BufferAttribute(fade,1));geo.setIndex(index)
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{color:{value:new T.Color(color)},power:{value:1}},
    vertexShader:'attribute float fade;varying float f;varying float e;void main(){f=fade;e=mod(float(gl_VertexID),2.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:streak}) // clamp в нём нужен: ребром к камере e выходит за 0, и pow от минуса даёт чёрное пятно на полкадра
  const mesh=add(root,new T.Mesh(geo,mat));mesh.frustumCulled=false
  let path=[]
  return {
    mat,
    step(dt,a,b,span){
      for(const p of path)p.age+=dt
      path=path.filter(p=>p.age<span)
      if(a){
        // Между кадрами дорисовываем дугу: поворачиваем клинок по кругу, а не по прямой.
        const last=path[0]
        if(last&&last.b.distanceTo(b)>.12){
          const d0=last.b.clone().sub(last.a),d1=b.clone().sub(a),l0=d0.length(),l1=d1.length(),q=new T.Quaternion(),half=new T.Quaternion().setFromUnitVectors(d0.normalize(),d1.normalize())
          for(let k=1;k<5;k++){
            const u=k/5,p=last.a.clone().lerp(a,u),d=d0.clone().applyQuaternion(q.identity().slerp(half,u)).multiplyScalar(l0+(l1-l0)*u)
            path.unshift({a:p,b:d.add(p),age:last.age*(1-u)})
          }
        }
        path.unshift({a:a.clone(),b:b.clone(),age:0})
      }
      if(path.length>n)path.length=n
      mesh.visible=path.length>1
      if(!mesh.visible)return
      for(let i=0;i<n;i++){
        const p=path[Math.min(i,path.length-1)]
        p.a.toArray(pos,i*6);p.b.toArray(pos,i*6+3);fade[i*2]=fade[i*2+1]=i<path.length?1-p.age/span:0
      }
      geo.attributes.position.needsUpdate=true;geo.attributes.fade.needsUpdate=true
    },
    cut(){path=[]}
  }
}
// Вспышка удара пустая в середине: видно кулак и куда он попал.
function star(a,b){
  return texture((c,w,h)=>{
    c.translate(w/2,h/2)
    const spike=(n,a,b,color,turn)=>{
      c.fillStyle=color;c.beginPath()
      for(let i=0;i<n*2;i++){
        const r=i%2?b:a*(.68+.32*Math.abs(Math.sin(i*7.3))),q=i*pi/n+turn
        c.lineTo(Math.cos(q)*r,Math.sin(q)*r)
      }
      c.closePath();c.fill()
    }
    spike(13,252,84,a,.1);spike(13,214,76,b,.16);spike(9,168,70,'#ffffff',.3)
    const hole=c.createRadialGradient(0,0,34,0,0,112);hole.addColorStop(0,'#000');hole.addColorStop(.5,'#000000d0');hole.addColorStop(1,'#00000000')
    c.globalCompositeOperation='destination-out';c.fillStyle=hole;c.beginPath();c.arc(0,0,112,0,7);c.fill()
  },512,512)
}
export function effects(root,colors,calm){
  const all=group(root),glows=dots(all,460,false),dust=dots(all,150,true)
  const sparks=bits(all,150,new T.MeshBasicMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false}),true)
  const chips=bits(all,150,new T.MeshStandardMaterial({roughness:.6}),false);chips.items.castShadow=true
  const trails=colors.map(c=>ribbon(all,c)),second=colors.map(c=>ribbon(all,c))
  const warm=star('#ff7a1e','#ffd23f'),plain=star('#b9b9b9','#ececec'),ringGeo=new T.RingGeometry(.93,1,72),flashes=[],rings=[]
  for(let i=0;i<5;i++){
    const m=add(all,new T.Sprite(new T.SpriteMaterial({map:warm,transparent:true,depthTest:false,depthWrite:false})));m.renderOrder=6
    flashes.push({m,life:0})
    const r=add(all,new T.Mesh(ringGeo,new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending})))
    rings.push({m:r,life:0})
  }
  const hits=bursts(all),shocks=waves(all) // вспышки и волны боя. Старые flash и ring остались фаталити: их вид Вова одобрил.
  const lamp=add(all,new T.PointLight(0xffc070,0,9,1.4))
  let nf=0,nr=0,heat=0
  const api={
    glows,dust,sparks,chips,trails,second,lamp,
    // burst(p,size,{way,color,core,force}): вспышка вытянута по way — [вправо, вверх]. wave(p,size,color,span,floor): ударная волна.
    burst:hits.fire,wave:shocks.fire,shaped:[...hits.pool,...shocks.pool].map(x=>x.m),
    flash(p,size,tint=0xffffff){
      const f=flashes[nf++%5];f.life=f.span=.13;f.size=size;f.m.position.copy(p);f.m.material.rotation=rnd(6);f.m.material.map=tint===0xffffff?warm:plain;f.m.material.color.set(tint).multiplyScalar(1.15)
    },
    ring(p,size,color,span=.34,floor=false){
      const r=rings[nr++%5];r.life=r.span=span;r.size=size;r.m.position.copy(p);r.m.material.color.set(color).multiplyScalar(1.7)
      r.m.rotation.set(floor?-pi/2:0,floor?0:rnd(-.5,.5),0);if(floor)r.m.position.y=.04
    },
    light(p,color,power){lamp.position.copy(p).setZ(p.z+1.1);lamp.color.set(color);heat=Math.max(heat,power)},
    // Искры веером: dir — куда летят (1 вправо, −1 влево).
    spray(p,dir,count,color,force=1){
      for(let i=0;i<count;i++){
        const a=rnd(-1.25,1.25),s=rnd(4,11)*force
        sparks.spawn(p.x,p.y,p.z+.1,dir*Math.cos(a)*s,Math.sin(a)*s+1.6,rnd(-2,3.4),i%3?color:0xffffff,rnd(.02,.038),rnd(.24,.5),0,rnd(.2,.46))
        if(i%2)glows.spawn(p.x,p.y,p.z+.1,dir*Math.cos(a)*s*.5,Math.sin(a)*s*.5+1,rnd(-1,2.4),color,rnd(.05,.12),rnd(.3,.7),{fall:5,drag:1.2})
      }
    },
    // То же для боя: искры сразу отходят от места удара, и лицо под ними не выгорает в белое пятно.
    shower(p,dir,count,color,force=1){
      const tone=new T.Color(color).multiplyScalar(.62),pale=new T.Color(0xffffff).lerp(tone,.35).multiplyScalar(.6)
      for(let i=0;i<count;i++){
        const a=rnd(-1.25,1.25),s=rnd(4,11)*force,x=dir*Math.cos(a),y=Math.sin(a),off=rnd(.24,.5)
        sparks.spawn(p.x+x*off,p.y+y*off,p.z+.1,x*s,y*s+1.6,rnd(-2,3.4),i%3?tone:pale,rnd(.02,.036),rnd(.24,.5),0,rnd(.2,.46))
        if(i%3===0)glows.spawn(p.x+x*off,p.y+y*off,p.z+.1,x*s*.5,y*s*.5+1,rnd(-1,2.4),tone,rnd(.04,.09),rnd(.3,.7),{fall:5,drag:1.2,alpha:.7})
      }
    },
    sweat(p,dir,count){
      for(let i=0;i<count;i++)glows.spawn(p.x,p.y,p.z+.2,dir*rnd(.6,4),rnd(1,4.4),rnd(-1,2),0xbfe8ff,rnd(.04,.075),rnd(.35,.6),{fall:11,drag:.4,alpha:.8})
    },
    puff(x,z,count,force=1,color=0xcdb9a6){
      for(let i=0;i<count;i++){const a=rnd(2*pi),s=rnd(.8,2.8)*force;dust.spawn(x+Math.cos(a)*.2,.1,z+Math.sin(a)*.1,Math.cos(a)*s,rnd(.1,.9)*force,Math.sin(a)*s*.6+.2,color,rnd(.3,.6),rnd(.5,1.1),{drag:2.6,alpha:.3,grow:1.5})}
    },
    debris(x,y,z,count,colors,shape,force=1){
      for(let i=0;i<count;i++){
        const [w,h,d]=shape,k=rnd(.6,1.25),a=rnd(2*pi),s=rnd(1.4,5)*force
        chips.spawn(x+rnd(-.3,.3),y+rnd(-.2,.3),z,Math.cos(a)*s,rnd(2,6.6)*force,Math.sin(a)*s*.7+.6,colors[i%colors.length],w*k,h*k,d*k,rnd(1,1.9),d<.03?5:10)
      }
    },
    // burst — время вспышек. Оно идёт и на стоп-кадре: иначе вспышка висела бы на лице соперника почти полсекунды.
    step(dt,tall,burst=dt){
      glows.mat.uniforms.tall.value=dust.mat.uniforms.tall.value=tall
      glows.step(dt);dust.step(dt);sparks.step(dt);chips.step(dt);hits.step(burst);shocks.step(dt)
      for(const f of flashes){
        f.life-=burst;f.m.visible=f.life>0
        if(f.m.visible){const u=1-f.life/f.span;f.m.scale.setScalar(f.size*(.45+.95*Math.sqrt(u)));f.m.material.opacity=1-u**2}
      }
      for(const r of rings){
        r.life-=dt;r.m.visible=r.life>0
        if(r.m.visible){const u=1-r.life/r.span;r.m.scale.setScalar(r.size*(.15+.95*Math.sqrt(u)));r.m.material.opacity=(1-u)**2*.9}
      }
      heat*=Math.exp(-burst*11);lamp.intensity=heat*(calm?6:15)
    }
  }
  return api
}
