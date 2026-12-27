// Место действия: лаковый стол, в котором всё отражается, прожектор, диафрагма за спиной, пыль в луче, искры и конфетти.
import * as T from './lib/three.js';
import { PAINTS } from './places.js';

const TAU = Math.PI * 2, ease = (dt, half) => 1 - 2 ** (-dt / half);
export const linear = hex => new T.Color(hex);

export function world(renderer, scene) {
  const tint = linear(PAINTS[0].a), deep = linear(PAINTS[0].b), goal = { tint: tint.clone(), deep: deep.clone() }, paint = { tint: { value: tint }, deep: { value: deep }, time: { value: 0 }, mood: { value: 0 } };

  /* ---------- задник: диафрагма, как в прицеле ---------- */
  const wall = new T.Mesh(new T.PlaneGeometry(52, 30), new T.ShaderMaterial({ depthWrite: false, uniforms: paint, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 p;uniform vec3 tint,deep;uniform float time,mood;
      float band(float x,float w){return smoothstep(w,w-.05,abs(x));}
      void main(){vec2 q=p-vec2(0.,.2);float r=length(q),a=atan(q.y,q.x),v=0.;
        for(int i=0;i<5;i++){float n=float(i),R=2.4+n*1.75,turn=time*(.05+.022*n)*(mod(n,2.)<.5?1.:-1.),k=6.+n*3.,cut=smoothstep(.02,.05,abs(fract((a+turn)/6.2832*k)-.5)-.06);v+=band(r-R,.62)*cut*(.55-.075*n)*(.75+.25*sin(a*2.+turn*6.+n));v+=smoothstep(.05,.02,abs(r-R+.78))*.35;}
        float ray=smoothstep(.35,.65,.5+.5*sin(a*22.+time*.1))*.12;float glow=exp(-r*r*.028);
        vec3 c=mix(deep*.16,deep*.62,glow)+tint*(v*.32+ray*.5)*(.25+.95*glow)+tint*exp(-r*r*.16)*(.35+mood*.6);gl_FragColor=vec4(c*.62,1.);}` }));
  wall.position.set(0, 2.6, -9); scene.add(wall); scene.background = new T.Color(0x050409);

  /* ---------- стол ---------- */
  const mirror = { map: { value: null }, at: { value: new T.Matrix4() }, power: { value: 0 } };
  const table = new T.Mesh(new T.CircleGeometry(6.4, 96), new T.MeshStandardMaterial({ color: 0x0c0b10, roughness: .5, metalness: .1, envMapIntensity: .25 })); table.rotation.x = -Math.PI / 2; table.receiveShadow = true;
  table.material.onBeforeCompile = s => {
    Object.assign(s.uniforms, { wetMap: mirror.map, wetAt: mirror.at, wetPower: mirror.power, tint: paint.tint, deep: paint.deep, time: paint.time, mood: paint.mood });
    s.vertexShader = `varying vec3 vAt;\n${s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvAt=(modelMatrix*vec4(transformed,1.)).xyz;')}`;
    s.fragmentShader = `varying vec3 vAt;uniform sampler2D wetMap;uniform mat4 wetAt;uniform float wetPower,time,mood;uniform vec3 tint,deep;float gInlay;
      float ringAt(float r,float R,float w){return smoothstep(w,w*.4,abs(r-R));}\n${s.fragmentShader}`
      .replace('#include <map_fragment>', `float r=length(vAt.xz),a=atan(vAt.z,vAt.x);gInlay=ringAt(r,2.05,.022)+ringAt(r,2.16,.009)+ringAt(r,5.9,.03);
        float leaf=abs(sin(a*12.))*.34+2.3;gInlay+=ringAt(r,leaf+.28,.012)*.8;gInlay=min(gInlay,1.);diffuseColor.rgb=mix(diffuseColor.rgb+deep*.10*smoothstep(6.,0.,r)+deep*.12*step(r,2.05)*smoothstep(-.2,.2,sin(a*36.)),vec3(1.,.74,.36),gInlay);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.5,gInlay);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mix(metalness,.8,gInlay);')
      .replace('#include <opaque_fragment>', `if(wetPower>0.){vec4 w=wetAt*vec4(vAt,1.);vec2 uw=w.xy/w.w;vec3 img=vec3(0.);for(int i=0;i<7;i++){float k=float(i);img+=min(texture2D(wetMap,uw+vec2(sin(k*2.4)*.0022,-k*.0034)).rgb,vec3(3.))*(1.-k*.09);}
        float slope=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.2);outgoingLight+=img/5.1*(.13+.62*slope);}
        outgoingLight*=smoothstep(6.4,5.2,length(vAt.xz))*.92+.08;outgoingLight/=1.+.75*max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));\n#include <opaque_fragment>`);
  };
  scene.add(table);

  /* ---------- свет ---------- */
  const key = new T.SpotLight(0xfff1dd, 3.6, 0, .72, .75, 0), rim = new T.DirectionalLight(0xffffff, 1.7), sky = new T.HemisphereLight(0xdfe4ff, 0x30222a, .62); key.position.set(-2.4, 8.6, 7); key.target.position.set(0, 1.4, 0); key.castShadow = true; key.shadow.mapSize.setScalar(2048); key.shadow.camera.near = 3; key.shadow.camera.far = 18; key.shadow.bias = -.0004; key.shadow.normalBias = .012; key.shadow.radius = 5; rim.position.set(-.7, 3.6, -7);
  scene.add(key, key.target, rim, sky);
  const cone = new T.Mesh(new T.CylinderGeometry(.5, 2.7, 8, 48, 1, true), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { ...paint, power: { value: .1 } }, vertexShader: 'varying vec2 v;varying float e;void main(){v=uv;vec3 n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);e=abs(dot(n,normalize(-p.xyz)));gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 v;varying float e;uniform float power;uniform vec3 tint;void main(){gl_FragColor=vec4(mix(vec3(1.,.93,.8),tint,.25)*pow(clamp(e,0.,1.),2.2)*(.1+.9*v.y*v.y)*power,1.);}' })); cone.position.set(0, 4, .2); scene.add(cone);

  /* ---------- пыль в луче ---------- */
  const DUST = 260, motes = new T.BufferGeometry(), at = new Float32Array(DUST * 3); for (let i = 0; i < DUST; i++) at.set([(Math.random() - .5) * 11, Math.random() * 5.6, (Math.random() - .5) * 8], i * 3); motes.setAttribute('position', new T.BufferAttribute(at, 3));
  const dust = new T.Points(motes, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { ...paint, size: { value: 1 } }, vertexShader: 'uniform float time,size;varying float a;void main(){vec3 p=position;p.x+=sin(time*.13+position.y*3.)*.5;p.y=mod(p.y+time*.05*(1.+fract(position.x*7.)),5.6);p.z+=cos(time*.1+position.x*2.)*.4;vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;float s=.5+.5*fract(position.z*13.);gl_PointSize=size*s*26./-m.z;a=.16*s*(.55+.45*sin(time*(.5+s)+position.x*9.))*smoothstep(0.,.6,p.y);}', fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.,.9,.75)*smoothstep(.5,.0,d)*a,1.);}' })); dust.frustumCulled = false; scene.add(dust);

  /* ---------- искры и конфетти ---------- */
  const BITS = 420, bits = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ side: T.DoubleSide, transparent: true }), BITS), pool = Array.from({ length: BITS }, () => ({ life: 0 })), body = new T.Object3D(), tone = new T.Color(); bits.frustumCulled = false; bits.instanceMatrix.setUsage(T.DynamicDrawUsage); scene.add(bits); let turn = 0;
  for (let i = 0; i < BITS; i++) { bits.setColorAt(i, tone.set(0xffffff)); body.scale.setScalar(0); body.updateMatrix(); bits.setMatrixAt(i, body.matrix); }
  const rnd = (a, b) => a + Math.random() * (b - a);
  function burst(p, count, { colors = [0xffcf6a], speed = 3, up = 1.5, size = .05, life = 1.1, gravity = 3.2, drag = 1.6, spread = .1, glow = 1.6, long = 1 } = {}) {
    for (let i = 0; i < count; i++) {
      const b = pool[turn = (turn + 1) % BITS], a = Math.random() * TAU, z = rnd(-1, 1), k = Math.sqrt(1 - z * z), v = speed * rnd(.35, 1);
      Object.assign(b, { life: life * rnd(.6, 1), all: life, gravity, drag, size: size * rnd(.6, 1.3), long, x: p.x + rnd(-spread, spread), y: p.y + rnd(-spread, spread), z: p.z + rnd(-spread, spread), vx: Math.cos(a) * k * v, vy: Math.sin(a) * k * v + up, vz: z * v, rx: rnd(0, 6), ry: rnd(0, 6), wx: rnd(-9, 9), wy: rnd(-9, 9) });
      bits.setColorAt(turn, tone.set(colors[i % colors.length]).multiplyScalar(glow)); bits.instanceColor.needsUpdate = true;
    }
  }
  const wave = new T.Mesh(new T.PlaneGeometry(12, 12), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: { value: 9 }, color: { value: new T.Color(1, .8, .5) } }, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 p;uniform float t;uniform vec3 color;void main(){float r=length(p),R=t*7.*(1.-t*.35),k=max(0.,1.-t*1.35);gl_FragColor=vec4(color*exp(-pow((r-R)*3.2,2.))*k*k*1.5,1.);}' })); wave.rotation.x = -Math.PI / 2; wave.position.y = .012; scene.add(wave);

  /* ---------- отражение: сцена глазами камеры из-под стола ---------- */
  let target = null; const eye = new T.PerspectiveCamera(), dir = new T.Vector3();
  function reflect(camera) {
    if (!target) return; camera.updateMatrixWorld(); camera.getWorldDirection(dir); eye.position.set(camera.position.x, -camera.position.y, camera.position.z); eye.up.set(0, 1, 0); eye.lookAt(eye.position.x + dir.x, eye.position.y - dir.y, eye.position.z + dir.z); eye.projectionMatrix.copy(camera.projectionMatrix); eye.projectionMatrixInverse.copy(camera.projectionMatrixInverse); eye.updateMatrixWorld();
    mirror.at.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    table.visible = wave.visible = cone.visible = false; renderer.setRenderTarget(target); renderer.render(scene, eye); renderer.setRenderTarget(null); table.visible = wave.visible = cone.visible = true;
  }
  return {
    burst, key, rim, paint, dust,
    shock(color = 0xffcf8a) { wave.material.uniforms.t.value = 0; wave.material.uniforms.color.value.set(color); },
    // Краски раунда: стол, задник и свет сзади перекрашиваются плавно
    dye(i, now) { goal.tint.copy(linear(PAINTS[i].a)); goal.deep.copy(linear(PAINTS[i].b)); if (now) { tint.copy(goal.tint); deep.copy(goal.deep); } },
    alarm(hex) { goal.tint.copy(linear(hex)); },
    resize(w, h, quality) { target?.dispose(); target = quality ? new T.WebGLRenderTarget(w >> 1, h >> 1, { type: T.HalfFloatType, samples: quality > 1 ? 2 : 0 }) : null; mirror.map.value = target?.texture ?? null; mirror.power.value = target ? 1 : 0; dust.material.uniforms.size.value = h / 1080; },
    reflect,
    update(dt, { mood = 0, beam = .1, calm = false }) {
      paint.time.value += dt * (calm ? .3 : 1); const k = ease(dt, .35); tint.lerp(goal.tint, k); deep.lerp(goal.deep, k); paint.mood.value += (mood - paint.mood.value) * ease(dt, .2); rim.color.copy(tint).lerp(tone.set(0xffffff), .25); cone.material.uniforms.power.value += (beam - cone.material.uniforms.power.value) * ease(dt, .3); wave.material.uniforms.t.value += dt * 1.1;
      let any = false; for (let i = 0; i < BITS; i++) { const b = pool[i]; if (b.life <= 0) continue; any = true; b.life -= dt; const f = Math.exp(-b.drag * dt); b.vx *= f; b.vy = b.vy * f - b.gravity * dt; b.vz *= f; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < .02) { b.y = .02; b.vy *= -.25; b.vx *= .6; b.vz *= .6; b.wx *= .5; } b.rx += b.wx * dt; b.ry += b.wy * dt;
        const s = b.life > 0 ? b.size * Math.min(1, b.life / (b.all * .35)) : 0; body.position.set(b.x, b.y, b.z); body.rotation.set(b.rx, b.ry, 0); body.scale.set(s, s * b.long, s); body.updateMatrix(); bits.setMatrixAt(i, body.matrix); }
      if (any) bits.instanceMatrix.needsUpdate = true;
    },
  };
}
