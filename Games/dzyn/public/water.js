// Вода: крупные грани, волны считает видеокарта, у края стола белая пена той же формы
import * as T from './lib/three.js';
import { CUT, RIM, mesh } from './kit.js';

export function water(parent, y, { deep, light, foam = '#ffffff', sun = '#000000', high = .5, rough = .35, shine = .8 }) {
  const uTime = { value: 0 }, mat = new T.MeshStandardMaterial({ roughness: rough, flatShading: true, envMapIntensity: shine }), color = c => ({ value: new T.Color(c) });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uTime, uShape: CUT.uShape, uDeep: color(deep), uLight: color(light), uFoam: color(foam), uSun: color(sun) });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; varying float vH; varying vec2 vSea;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vSea = vec2( position.x, -position.y ); vH = sin( vSea.x * .31 + uTime * 1.1 ) * .5 + sin( vSea.y * .43 - uTime * .9 + vSea.x * .13 ) * .35 + sin( ( vSea.x + vSea.y ) * .9 + uTime * 1.7 ) * .15; transformed.z += vH * ${high.toFixed(2)};`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uTime; uniform vec3 uDeep, uLight, uFoam, uSun; varying float vH; varying vec2 vSea; ${RIM}`).replace('#include <map_fragment>', `
      vec2 q = vSea + vec2( sin( vSea.y * .5 + uTime * .7 ), sin( vSea.x * .4 - uTime * .6 ) ) * 1.1; float swell = sin( q.x * .42 + uTime * .5 ) * .5 + sin( q.y * .75 - uTime * .8 + q.x * .2 ) * .5, crest = sin( q.y * 1.5 + sin( q.x * .7 + uTime * .5 ) * 1.3 - uTime * 1.2 ) * .5 + .5; crest = smoothstep( .93, .985, crest ) * smoothstep( .1, .7, swell ); diffuseColor.rgb = mix( mix( uDeep, uLight, smoothstep( -.8, .9, swell ) ), uFoam, crest * .5 ); diffuseColor.rgb += uSun * ( crest * .5 + smoothstep( -.2, .8, swell ) * .35 + .2 ) * smoothstep( 34., 2., abs( vSea.x - 14. + vSea.y * .5 ) ) * smoothstep( 14., -26., vSea.y ); float off = uShape.y > 0. ? rimOut( vSea ) : 99., lap = .55 + .3 * sin( atan( vSea.y, vSea.x ) * 9. + uTime * 1.6 ) + .2 * vH; diffuseColor.rgb = mix( diffuseColor.rgb, uFoam, ( 1. - smoothstep( lap, lap + .12, off ) ) * .85 + ( 1. - smoothstep( .05, .12, abs( off - 1.9 - lap ) ) ) * .35 );`);
  };
  mat.customProgramCacheKey = () => `water${high}`; const m = mesh(parent, new T.PlaneGeometry(190, 130, 100, 68), mat, 0, y, 0); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; return t => { uTime.value = t; };
}
