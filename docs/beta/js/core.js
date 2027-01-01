// Shared by everything: small maths, data files, the light every material uses, haze and sun shadows.
import * as THREE from 'three';
export { THREE };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = c => new THREE.Color(c), Y = V(0, 1, 0);
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
export const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---------- files ----------
// Every file is asked for with the version in index.html, so an update never mixes old files with new ones.
export async function bytes(url, onByte, tries = 4) { // a dropped connection gets another go
  for (let k = 0; ; k++) try { return await grab(url, onByte); } catch (e) { if (k >= tries - 1) throw e; await new Promise(r => setTimeout(r, 300 * 3 ** k)); }
}
async function grab(url, onByte) {
  const r = await fetch(url + new URL(import.meta.url).search); if (!r.ok) throw new Error(url + ' ' + r.status);
  const rd = r.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onByte?.(value.length); }
  const b = new Blob(parts), head = new Uint8Array(await b.slice(0, 2).arrayBuffer());
  return new Uint8Array(await (head[0] === 31 && head[1] === 139 ? new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b.arrayBuffer()));
}
// Grids are stored as the difference from what the neighbouring cells predict.
export function grids(u8) {
  const out = []; let o = 0; const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  while (o < u8.length) {
    const kind = u8[o + 3], w = dv.getUint32(o + 4, true), h = dv.getUint32(o + 8, true), step = dv.getFloat32(o + 12, true), lo = dv.getFloat32(o + 16, true), n = w * h; o += 20;
    if (kind === 71) { // G: heights
      const a = new Float32Array(n), q = new Int32Array(n);
      for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) {
        const z = u8[o + k] | u8[o + n + k] << 8, r = z & 1 ? -(z + 1 >> 1) : z >> 1;
        q[k] = r + (j ? i ? q[k - 1] + q[k - w] - q[k - w - 1] : q[k - w] : i ? q[k - 1] : 0); a[k] = q[k] * step + lo;
      }
      out.push({ w, h, a }); o += 2 * n;
    } else { const a = new Uint8Array(n); for (let j = 0, k = 0; j < h; j++) { let v = 0; for (let i = 0; i < w; i++, k++) a[k] = v = v + u8[o + k] & 255; } out.push({ w, h, a }); o += n; }
  }
  return out;
}
export const image = async (url, onByte) => createImageBitmap(new Blob([await bytes(url, onByte)]), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
export function tex(img, { srgb, repeat = true, aniso = 8, mip = true } = {}) {
  const t = new THREE.Texture(img); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso; t.generateMipmaps = mip; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.needsUpdate = true; return t;
}
export function dataTex(a, w, h, f, t, { linear, repeat, mip, aniso = 1 } = {}) {
  const x = new THREE.DataTexture(a, w, h, f, t); x.magFilter = linear ? THREE.LinearFilter : THREE.NearestFilter; x.minFilter = mip ? THREE.LinearMipmapLinearFilter : x.magFilter; x.generateMipmaps = !!mip;
  if (repeat) x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = aniso; x.needsUpdate = true; return x;
}

// ---------- light ----------
const REACH = [130, 260, 620];
export const CASC = [10, 52, 235]; // half widths of the three sun-shadow maps, metres
export const U = {
  uSun: { value: V(0, 1, 0) }, uSunE: { value: C(0xffffff) }, uSkyE: { value: C(0xffffff) }, uGndE: { value: C(0xffffff) }, uHaze: { value: C(0xffffff) }, uHazeSun: { value: C(0xffffff) },
  uHz: { value: new THREE.Vector4(1e-5, 900, 0, 1980) }, uTime: { value: 0 }, uBake: { value: null }, uFocus: { value: V() }, uWind: { value: 1 },
  uS0: { value: null }, uS1: { value: null }, uS2: { value: null }, // the sun's three shadow maps, which the graphics chip compares and smooths by itself
};
// uBake covers the ski area: r = sun not hidden by a mountain, g = sun not hidden by trees.
export const LIGHT = `
uniform vec3 uSun,uSunE,uSkyE,uGndE,uHaze,uHazeSun;uniform vec4 uHz;uniform float uTime;uniform sampler2D uBake;
vec4 baked(vec2 p){vec2 u=(p+vec2(1728.,2048.))/vec2(3456.,4608.);if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return vec4(1.);return texture2D(uBake,u);}
// The picture is kept in 11, 11 and 10 bits: this spreads the rounding over neighbouring dots, so that no steps show in a smooth sky or slope.
vec3 grain(vec3 c){return c*(1.+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)*vec3(.0117,.0117,.0234));}
vec3 haze(vec3 c,vec3 wp){vec3 v=wp-cameraPosition;float d=length(v);v/=max(d,.001);float a=(cameraPosition.y-1950.)/uHz.y,b=(wp.y-1950.)/uHz.y,k=abs(b-a)<.02?exp(-a):(exp(-a)-exp(-b))/(b-a);
 float od=d*uHz.x*clamp(k,0.,5.);if(uHz.z>0.){float lo=min(wp.y,cameraPosition.y),f=smoothstep(uHz.w+130.,uHz.w-60.,lo);od+=f*(1.-exp(-d*uHz.z))*1.6;}
 vec3 e=exp(-od*vec3(.70,.98,1.42));float g=max(dot(v,uSun),0.);float g2=g*g,g4=g2*g2,g9=g4*g4*g,g18=g9*g9;return grain(c*e+(uHaze+uHazeSun*(g4*g*.42+g18*g18*.75))*(1.-e));}
vec3 ambient(vec3 n){return mix(uGndE,uSkyE,.5+.5*n.y);}
`;
const SH = THREE.ShaderChunk;
SH.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vWP;\n#endif';
SH.fog_vertex = '#ifdef USE_FOG\n{vec4 fw=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nfw=instanceMatrix*fw;\n#endif\nvWP=(modelMatrix*fw).xyz;}\n#endif';
SH.fog_pars_fragment = '#ifdef USE_FOG\nvarying vec3 vWP;\n' + LIGHT + '\n#endif';
SH.fog_fragment = '#ifdef USE_FOG\ngl_FragColor.rgb=haze(gl_FragColor.rgb,vWP);\n#endif';
// Soft shadow lookup, tightest map first, fading into the baked light where the maps end.
export const SHADOW = `
#if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>2
uniform highp sampler2DShadow uS0,uS1,uS2;
float pcf(highp sampler2DShadow m,vec3 c,float n,float r){float e=r/n;return(texture(m,c)*2.+texture(m,c+vec3(e,.4*e,0.))+texture(m,c+vec3(-.4*e,e,0.))+texture(m,c+vec3(-e,-.4*e,0.))+texture(m,c+vec3(.4*e,-e,0.)))/6.;}
float room(vec3 c){vec2 q=abs(c.xy-.5);return c.z>1.||c.z<0.?1.:max(q.x,q.y)*2.;}
float pcf3(highp sampler2DShadow m,vec3 c,float n){float e=1./n;return(texture(m,c)*2.+texture(m,c+vec3(.9*e,.5*e,0.))+texture(m,c-vec3(.9*e,.5*e,0.)))/4.;}
// One map is read for each point, two where they meet; round the skier the finest map adds the skier's own shadow to the trees'.
float sunShade(vec3 wp){vec4 b=baked(wp.xz);if(b.r<=.002)return 0.;vec3 c0=vDirectionalShadowCoord[0].xyz,c1=vDirectionalShadowCoord[1].xyz,c2=vDirectionalShadowCoord[2].xyz;float r0=room(c0),r1=room(c1),r2=room(c2),s;
 float k1=smoothstep(.84,.97,r1),k2=smoothstep(.86,.98,r2);
 if(k1<=0.)s=pcf(uS1,c1-vec3(0,0,.00016),SMAP,1.15);else{float f=k2<1.?mix(pcf3(uS2,c2-vec3(0,0,.00045),SMAP2),b.g,k2):b.g;s=k1<1.?mix(pcf(uS1,c1-vec3(0,0,.00016),SMAP,1.15),f,k1):f;}
 if(r0<.96)s=min(s,mix(pcf(uS0,c0-vec3(0,0,.00008),SMAP,1.3),1.,smoothstep(.8,.96,r0)));return s*b.r;}
// Half the work, for needles and leaves, where nobody can see how soft the edge is.
float leafShade(vec3 wp){vec4 b=baked(wp.xz);if(b.r<=.002)return 0.;vec3 c1=vDirectionalShadowCoord[1].xyz,c2=vDirectionalShadowCoord[2].xyz;return b.r*(room(c1)<.95?pcf3(uS1,c1-vec3(0,0,.00016),SMAP):room(c2)<.96?texture(uS2,c2-vec3(0,0,.00045)):b.g);}
#else
float sunShade(vec3 wp){vec4 b=baked(wp.xz);return b.r*b.g;}
float leafShade(vec3 wp){return sunShade(wp);}
#endif
`;
export const quality = { smap: 2048, smap2: 2048 };
const shadowDefs = s => s.replaceAll('SMAP2', quality.smap2.toFixed(1)).replaceAll('SMAP', quality.smap.toFixed(1));
SH.lights_fragment_begin = SH.lights_fragment_begin.replace(/#if \( NUM_DIR_LIGHTS > 0 \) && defined\( RE_Direct \)[\s\S]*?#pragma unroll_loop_end\s*#endif/, `#if NUM_DIR_LIGHTS>0&&defined(RE_Direct)
 getDirectionalLightInfo(directionalLights[0],directLight);
 #ifdef USE_FOG
 directLight.color*=receiveShadow?sunShade(vWP):1.;
 #endif
 RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
#endif`);
if (!SH.lights_fragment_begin.includes('sunShade')) console.error('light patch did not apply');
/** A standard material that uses the shared light, shadows and haze. `more(shader)` can patch it further. */
export function std(p = {}, more) {
  const m = new THREE.MeshStandardMaterial({ roughness: .75, metalness: 0, ...p });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.fragmentShader = s.fragmentShader.replace('#include <lights_pars_begin>', '#include <lights_pars_begin>').replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n#ifdef USE_FOG\n' + shadowDefs(SHADOW) + '\n#endif'); more?.(s); };
  m.customProgramCacheKey = () => (more ? more.toString().length + (more.key || '') : '') + quality.smap; return m;
}
/** A hand-written material that still receives the sun's shadow maps. */
export function raw(o) {
  const m = new THREE.ShaderMaterial({ ...o, lights: true, defines: { ...o.defines }, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...U, ...o.uniforms },
    vertexShader: '#include <common>\n#include <shadowmap_pars_vertex>\n' + o.vertexShader, fragmentShader: '#include <common>\n#include <packing>\n#include <lights_pars_begin>\n#include <shadowmap_pars_fragment>\n' + LIGHT + shadowDefs(SHADOW) + o.fragmentShader });
  return m;
}
export class Sun {
  constructor(scene) { this.l = CASC.map((h, i) => { const l = new THREE.DirectionalLight(0xffffff, 1); l.castShadow = true; const n = i === 2 ? quality.smap2 : quality.smap; l.shadow.mapSize.set(n, n); Object.assign(l.shadow.camera, { left: -h, right: h, top: h, bottom: -h, near: 1, far: REACH[i] * 1.75 }); l.shadow.bias = 0; l.shadow.normalBias = [.012, .05, .18][i]; l.shadow.camera.updateProjectionMatrix();
    const d = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; l.shadow.map = new THREE.WebGLRenderTarget(n, n, { format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: d }); U['uS' + i].value = d; /* only the depth is read, so the colour is kept as small as it can be */ scene.add(l, l.target); return l; }); }
  set(dir, col, e) { this.dir = dir; this.last = null; for (const l of this.l) { l.color.copy(col); l.intensity = e * Math.PI; } }
  /** Each map sits a little ahead of the skier and moves in whole texels, so edges do not crawl. The wide ones are redrawn less often: nothing in them moves fast enough to show. */
  aim(c, fwd) {
    const k = this.k = (this.k || 0) + 1, cut = !this.last || this.last.distanceTo(c) > 12; (this.last ??= V()).copy(c); this.l.forEach((l, i) => { l.shadow.autoUpdate = false; l.shadow.needsUpdate = cut || i === 0 || (i === 1 ? k % 2 === 0 : k % 5 === 1); }); const z = this.dir, x = V().crossVectors(Y, z).normalize(), y = V().crossVectors(z, x);
    this.l.forEach((l, i) => { if (!l.shadow.needsUpdate) return; const h = CASC[i], t = 2 * h / l.shadow.mapSize.x, p = c.clone().addScaledVector(fwd, h * (i ? .62 : .25)), a = Math.round(p.dot(x) / t) * t, b = Math.round(p.dot(y) / t) * t; l.target.position.copy(x).multiplyScalar(a).addScaledVector(y, b).addScaledVector(z, p.dot(z)); l.position.copy(l.target.position).addScaledVector(z, REACH[i]); l.target.updateMatrixWorld(); l.updateMatrixWorld(); });
  }
}
/** Draw only some stretches of a mesh's list of corners, without setting anything up again in between. pick(list, camera, the shadow's camera or nothing) writes
 *  start, count, start, count... into the list and returns how many numbers it wrote. */
export function stretches(m, pick) {
  const L = [], g = m.geometry; let n = 0; const first = (cam, sc) => { n = pick(L, cam, sc); g.setDrawRange(n ? L[0] : 0, n ? L[1] : 0); }, rest = r => { if (n < 3) return; const gl = r.getContext(); for (let i = 2; i < n; i += 2) { gl.drawElements(gl.TRIANGLES, L[i + 1], gl.UNSIGNED_INT, L[i] * 4); r.info.update(L[i + 1], gl.TRIANGLES, 1); } };
  m.onBeforeRender = (r, s, cam) => first(cam); m.onBeforeShadow = (r, o, cam, sc) => first(cam, sc); m.onAfterRender = m.onAfterShadow = rest;
}
