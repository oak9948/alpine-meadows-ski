// Small kit for built things: coloured pieces gathered into one mesh, lettering, and ropes.
import { THREE, V, C, Y, U, std, raw, quality } from './core.js';
const BOX = new THREE.BoxGeometry(1, 1, 1), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), n3 = new THREE.Matrix3(), t = new THREE.Vector3(), CYL = {};
const cyl = (a, b, s) => CYL[a + ',' + b + ',' + s] ??= new THREE.CylinderGeometry(b, a, 1, s, 1);
export class Parts {
  constructor() { this.p = []; this.n = []; this.c = []; this.r = []; this.s = []; this.b = null; } // s: how big the piece is that each triangle belongs to
  at(b) { this.b = b; return this; }                                   // everything after this is placed in frame b
  add(g, m, color, rough = .62, metal = 0) {
    const G = g.index ? g.toNonIndexed() : g, P = G.attributes.position, N = G.attributes.normal, c = color.isColor ? color : C(color), M = this.b ? new THREE.Matrix4().multiplyMatrices(this.b, m) : m, k = this.p.length; n3.getNormalMatrix(M);
    for (let i = 0; i < P.count; i++) { t.fromBufferAttribute(P, i).applyMatrix4(M); this.p.push(t.x, t.y, t.z); t.fromBufferAttribute(N, i).applyMatrix3(n3).normalize(); this.n.push(t.x, t.y, t.z); this.c.push(c.r, c.g, c.b); this.r.push(rough, metal); } return this.sized(k);
  }
  sized(k) { const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9], p = this.p; for (let i = k; i < p.length; i++) { const q = (i - k) % 3; if (p[i] < a[q]) a[q] = p[i]; if (p[i] > b[q]) b[q] = p[i]; } const s = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2; for (let i = k; i < p.length; i += 9) this.s.push(s); return this; }
  box(w, h, d, x, y, z, color, o = {}) { return this.add(BOX, m4.compose(V(x, y, z), q4.setFromEuler(e4.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), V(w, h, d)).clone(), color, o.r, o.m); }
  rod(a, b, r, color, o = {}) { const d = V().subVectors(b, a), L = d.length() || .001; return this.add(cyl(r, o.r2 ?? r, o.s || 8), m4.compose(V().addVectors(a, b).multiplyScalar(.5), q4.setFromUnitVectors(Y, d.divideScalar(L)), V(1, L, 1)).clone(), color, o.r ?? .5, o.m); }
  pipe(pts, r, color, o) { for (let i = 1; i < pts.length; i++) this.rod(pts[i - 1], pts[i], r, color, o); return this; }
  disc(r, h, x, y, z, color, o = {}) { return this.add(cyl(r, r, o.s || 32), m4.makeScale(1, h, 1).setPosition(x, y, z).clone(), color, o.r ?? .5, o.m); }
  ball(x, y, z, r, color, o = {}) { return this.add(new THREE.SphereGeometry(r, o.s || 20, o.s2 || 14), m4.makeTranslation(x, y, z).clone(), color, o.r, o.m); }
  /** A shell through cross sections [{z, s, dy, pts:[[x,y]..]}]; paint(edge, section) gives each strip its colour. */
  loft(secs, paint, o = {}) {
    const P = [], N = [], cs = [], rs = [], quad = (a, b, c, d, k) => { const n = V().crossVectors(V().subVectors(b, a), V().subVectors(d, a)).normalize(); for (const v of [a, b, c, a, c, d]) { P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); cs.push(k[0]); rs.push(k[1] ?? .5, k[2] ?? 0); } }, at = (S, i) => { const [x, y] = S.pts[(i + S.pts.length) % S.pts.length]; return V(x * (S.s ?? 1), y * (S.sy ?? S.s ?? 1) + (S.dy || 0), S.z); };
    for (let j = 1; j < secs.length; j++) for (let i = 0; i < secs[0].pts.length; i++) quad(at(secs[j - 1], i), at(secs[j - 1], i + 1), at(secs[j], i + 1), at(secs[j], i), paint(i, j));
    if (!o.open) for (const [S, f] of [[secs[0], 0], [secs.at(-1), 1]]) for (let i = 1; i < S.pts.length - 1; i++) { const k = paint(-1, f), a = at(S, 0), b = at(S, i), c = at(S, i + 1), n = V(0, 0, f ? Math.sign(secs.at(-1).z - secs[0].z) : -Math.sign(secs.at(-1).z - secs[0].z)); for (const v of f ? [a, b, c] : [a, c, b]) { P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); cs.push(k[0]); rs.push(k[1] ?? .5, k[2] ?? 0); } }
    const B = this.b || new THREE.Matrix4(), k = this.p.length; n3.getNormalMatrix(B); for (let i = 0; i < P.length / 3; i++) { t.fromArray(P, i * 3).applyMatrix4(B); this.p.push(t.x, t.y, t.z); t.fromArray(N, i * 3).applyMatrix3(n3).normalize(); this.n.push(t.x, t.y, t.z); const c = C(cs[i]); this.c.push(c.r, c.g, c.b); this.r.push(rs[i * 2], rs[i * 2 + 1]); } return this.sized(k);
  }
  geometry() { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['rm', this.r, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); return g; }
  /** One mesh per patch of ground, so what is behind you costs nothing. The big pieces come first in each: from afar, those smaller than a pixel are left off the end. */
  split(scene, cell, o = {}) {
    const B = new Map(), n = this.p.length / 9; for (let i = 0; i < n; i++) { const k = Math.floor(this.p[i * 9] / cell) + ',' + Math.floor(this.p[i * 9 + 2] / cell); (B.get(k) || B.set(k, []).get(k)).push(i); }
    for (const L of B.values()) { L.sort((a, b) => this.s[b] - this.s[a]); const sizes = Float32Array.from(L, t => this.s[t]), g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', this.p, 9], ['normal', this.n, 9], ['color', this.c, 9], ['rm', this.r, 6]]) { const f = new Float32Array(L.length * s); L.forEach((t, i) => { for (let q = 0; q < s; q++) f[i * s + q] = a[t * s + q]; }); g.setAttribute(k, new THREE.BufferAttribute(f, s / 3)); } g.computeBoundingSphere(); const m = new THREE.Mesh(g, paint()); m.castShadow = !o.flat; m.receiveShadow = true; m.matrixAutoUpdate = false; const S = g.boundingSphere, half = cam => Math.max(0, S.center.distanceTo(cam.position) - S.radius) * cables.pix.value * .5, show = s => { let a = 0, b = sizes.length; while (a < b) { const q = a + b >> 1; sizes[q] >= s ? a = q + 1 : b = q; } g.setDrawRange(0, a * 3); };
      m.onBeforeRender = (r, sc, cam) => show(half(cam)); m.onBeforeShadow = (r, q, cam, sc) => show(o.small && sc.right > 200 ? 1e9 : Math.max(half(cam), sc.right / quality.smap)); scene.add(m); }
  }
  mesh(scene, o = {}) { const m = new THREE.Mesh(this.geometry(), paint(o.double)); m.castShadow = m.receiveShadow = true; if (o.sphere) m.geometry.boundingSphere = o.sphere; scene.add(m); return m; }
}
/** Many copies of one thing. Each copy is drawn with the plainest shape that will do for the size it looks from p, and not at all once it is smaller than a pixel.
 *  shapes, finest first: [geometry, material, good down to this many pixels across, reach of the widest shadow map it is left out of]; items: { x, z, r, m: matrix, c: colour, off } */
export const lots = [];
export class Lots {
  constructor(scene, shapes, items, step = 8) {
    this.items = items; this.step = step; this.at = V(1e9); this.sets = shapes.map(([g, mat, px, skip = 0]) => { const m = new THREE.InstancedMesh(g, mat, items.length); m.count = 0; m.visible = false; m.castShadow = skip < 1e9; m.receiveShadow = true; m.frustumCulled = false; if (skip) { m.onBeforeShadow = (r, o, c, sc) => { if (sc.right < skip) { m.userData.n = m.count; m.count = 0; } }; m.onAfterShadow = (r, o, c, sc) => { if (sc.right < skip) m.count = m.userData.n; }; } scene.add(m); return { m, px }; }); lots.push(this);
  }
  again() { this.at.set(1e9, 0, 0); }
  focus(p) {
    if (Math.hypot(p.x - this.at.x, p.z - this.at.z) < this.step) return; this.at.copy(p); for (const s of this.sets) s.m.count = 0;
    for (const b of this.items) { if (b.off) continue; const w = 2 * b.r / (Math.hypot(b.x - p.x, b.z - p.z) + 1) / .0008; for (const { m, px } of this.sets) if (w > px) { m.setMatrixAt(m.count, b.m); if (b.c) m.setColorAt(m.count, b.c); m.count++; break; } }
    for (const { m } of this.sets) { m.visible = m.count > 0; for (const [a, n] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) if (a && m.count) { a.clearUpdateRanges(); a.addUpdateRange(0, m.count * n); a.needsUpdate = true; } }
  }
}
export const coat = { value: 1 }; // how much winter lies on roofs, cars and chairs: the report sets it
const MAT = {};
export const paint = double => MAT[double ? 1 : 0] ??= std({ vertexColors: true, side: double ? THREE.DoubleSide : THREE.FrontSide }, wear);
const NOISE = 'float wh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float wn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(wh(i),wh(i+vec3(1,0,0)),f.x),mix(wh(i+vec3(0,1,0)),wh(i+vec3(1,1,0)),f.x),f.y),mix(mix(wh(i+vec3(0,0,1)),wh(i+vec3(1,0,1)),f.x),mix(wh(i+vec3(0,1,1)),wh(i+vec3(1,1,1)),f.x),f.y),f.z);}';
function wear(s) { // mountain weather: every piece has its own shine, dirt runs down the sides, frost and snow settle on top
  s.uniforms.uCoat = coat;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 rm;varying vec2 vRM;varying vec3 vOP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRM=rm;vOP=position;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRM;varying vec3 vOP;float wF;uniform float uCoat;' + NOISE)
    .replace('#include <roughnessmap_fragment>', `float wq=wn(vOP*vec3(1.7,.6,1.7))*.6+wn(vOP*9.)*.4,clean=1.-smoothstep(.10,.20,vRM.x),up=inverseTransformDirection(normalize(vNormal),viewMatrix).y;if(!gl_FrontFacing)up=-up;
      float roofSnow=step(.885,vRM.x)*step(.78,diffuseColor.b);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.33,.36,.375),diffuseColor.rgb,smoothstep(.12+.3*wq,.32+.3*wq,uCoat)),roofSnow);float run=wn(vOP*vec3(5.,.32,5.))*.6+wn(vOP*vec3(17.,.7,17.))*.4;float roughnessFactor=clamp(vRM.x+(wq-.5)*.26,.04,1.);diffuseColor.rgb*=mix((.80+.34*wq)*(1.-.34*smoothstep(.50,.78,run)*(1.-abs(up))),1.,clean);
      wF=0.;
      #ifndef USE_INSTANCING
      wF=smoothstep(.60,.78,up*.72+(wn(vOP*3.1)-.5)*.42+(wn(vOP*17.)-.5)*.22)*(1.-clean)*smoothstep(.05,.5,uCoat);float stuck=smoothstep(.60,.74,wn(vOP*2.3)*.45+wn(vOP*7.)*.35+wn(vOP*29.)*.20)*.38*(1.-clean)*step(-.3,up)*smoothstep(.25,.9,uCoat);wF=max(wF,stuck);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.90,.95),wF);roughnessFactor=mix(roughnessFactor,.9,wF);
      #endif`)
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vRM.y*(1.-wF);')
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+(vec3(wn(vOP*.8),wn(vOP*.8+7.3),wn(vOP*.8+13.7))-.5)*.07);');
}
function grime(s) { // signs: faded a little, with wind-packed snow stuck to them
  s.uniforms.uCoat = coat;
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uCoat;uniform vec4 uBack;' + NOISE).replace('#include <map_fragment>', `#include <map_fragment>
    if(uBack.a>.5&&!gl_FrontFacing)diffuseColor.rgb=uBack.rgb*(.72+.5*wn(vWP*vec3(9.,.9,9.)));
    {float q=wn(vWP*vec3(1.3,.5,1.3))*.6+wn(vWP*7.)*.4;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),.10)*(.80+.32*q);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.90,.95),smoothstep(.67,.80,wn(vWP*3.)*.4+wn(vWP*11.)*.3+wn(vWP*41.)*.3)*.4*smoothstep(.3,1.,uCoat));}`);
}
export const FONT = 'Overpass, "Helvetica Neue", Arial, sans-serif';
/** A flat sign: draw(context, width, height) paints it. */
export function board(w, h, px, draw, o = {}) { const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w); draw(c.getContext('2d'), c.width, c.height); const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 16; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std({ map: x, roughness: o.r ?? .55, transparent: !!o.clear, alphaTest: o.clear ? .35 : 0, side: o.single ? THREE.FrontSide : THREE.DoubleSide }, s => { const c = C(o.back || '#6d5a45'); s.uniforms.uBack = { value: new THREE.Vector4(c.r, c.g, c.b, o.clear ? 0 : 1) }; grime(s); })); m.castShadow = !o.clear; m.receiveShadow = true; return m; }
export const facing = (m, x, y, z, dx, dz) => { m.position.set(x, y, z); m.rotation.y = Math.atan2(dx, dz); m.updateMatrix(); m.matrixAutoUpdate = false; return m; };
export const DIFF = { easy: ['circle', '#1a9850'], intermediate: ['square', '#1c74d8'], advanced: ['diamond', '#15171a'], expert: ['double', '#15171a'] };
export function symbol(g, d, x, y, s, edge = '#fff') {
  const [k, c] = DIFF[d] || DIFF.intermediate; g.fillStyle = c; g.strokeStyle = edge; g.lineWidth = s * .12; g.lineJoin = 'miter';
  const dia = q => { g.beginPath(); g.moveTo(q, y - s * .60); g.lineTo(q + s * .47, y); g.lineTo(q, y + s * .60); g.lineTo(q - s * .47, y); g.closePath(); g.stroke(); g.fill(); };
  if (k === 'circle') { g.beginPath(); g.arc(x, y, s * .48, 0, 7); g.stroke(); g.fill(); } else if (k === 'square') { g.strokeRect(x - s * .43, y - s * .43, s * .86, s * .86); g.fillRect(x - s * .43, y - s * .43, s * .86, s * .86); } else if (k === 'diamond') dia(x); else { dia(x - s * .36); dia(x + s * .36); }
}
/** Ropes and cables: ribbons that face the camera and never get thinner than a pixel. */
export function cables(scene, lines, r, color, o = {}) {
  const p = [], q = [], s = [], ix = []; for (const L of lines) for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], k = p.length / 3; for (const e of [0, 1]) for (const d of [-1, 1]) { const A = e ? b : a, B = e ? a : b; p.push(A.x, A.y, A.z); q.push(B.x, B.y, B.z); s.push(d * (e ? -1 : 1)); } ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('other', new THREE.Float32BufferAttribute(q, 3)); g.setAttribute('sd', new THREE.Float32BufferAttribute(s, 1)); g.setIndex(ix);
  const u = { col: { value: C(color) }, rad: { value: r }, pix: cables.pix, stripe: { value: o.stripe || 0 }, col2: { value: C(o.color2 || color) } }, m = new THREE.Mesh(g, raw({ side: THREE.DoubleSide, uniforms: u, vertexShader: `attribute vec3 other;attribute float sd;uniform float rad,pix;varying vec3 vP;varying float vS,vA;
    void main(){vec3 d=normalize(other-position),v=cameraPosition-position;float l=length(v);vec3 n=normalize(cross(d,v/l));float w=max(rad,l*pix*.62);vA=clamp(rad/(l*pix*.62)*1.5,.35,1.);vP=position+n*sd*w;vS=dot(position,vec3(1.,.3,1.));
    #if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
    #pragma unroll_loop_start
    for(int i=0;i<NUM_DIR_LIGHT_SHADOWS;i++){vDirectionalShadowCoord[i]=directionalShadowMatrix[i]*vec4(vP,1.);}
    #pragma unroll_loop_end
    #endif
    gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`, fragmentShader: `uniform vec3 col,col2;uniform float stripe;varying vec3 vP;varying float vS,vA;void main(){vec3 c=stripe>0.?mix(col,col2,step(.5,fract(vS/stripe))):col;vec3 L=c*(uSunE*.62*sunShade(vP)+ambient(vec3(0.,.3,0.)));gl_FragColor=vec4(haze(L,vP),vA);}`, transparent: true, depthWrite: false })); m.frustumCulled = false; m.renderOrder = 4; scene.add(m); return m;
}
cables.pix = { value: .001 };
