// Small kit for built things: coloured pieces gathered into one mesh, lettering, and ropes.
import { THREE, V, C, Y, U, std, raw, quality, stretches } from './core.js';
import { view, within, behind } from './hills.js';
const BOX = new THREE.BoxGeometry(1, 1, 1), m4 = new THREE.Matrix4(), m5 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), n3 = new THREE.Matrix3(), t = new THREE.Vector3(), CYL = {};
const cyl = (a, b, s) => CYL[a + ',' + b + ',' + s] ??= new THREE.CylinderGeometry(b, a, 1, s, 1);
const grow = (a, n) => { if (n <= a.length) return a; const b = new a.constructor(Math.max(n, a.length * 2)); b.set(a); return b; };
export class Parts {
  constructor() { this.p = new Float32Array(768); this.n = new Float32Array(768); this.c = new Float32Array(768); this.r = new Float32Array(512); this.i = new Uint32Array(1536); this.nv = this.ni = 0; this.q = []; this.b = null; } // corners: place, normal, colour, shine; i: three corners to a triangle; q: the pieces, each with its first and last index, how big it is, and where it stands
  at(b) { this.b = b; return this; }                                   // everything after this is placed in frame b
  room(v, i) { const a = this.nv + v; this.p = grow(this.p, a * 3); this.n = grow(this.n, a * 3); this.c = grow(this.c, a * 3); this.r = grow(this.r, a * 2); this.i = grow(this.i, this.ni + i); }
  /** One more corner, already in place: where it is, which way it faces, its colour, how rough and how much like metal. */
  corner(x, y, z, nx, ny, nz, c, rough, metal) { const k = this.nv++, a = k * 3; this.p[a] = x; this.p[a + 1] = y; this.p[a + 2] = z; this.n[a] = nx; this.n[a + 1] = ny; this.n[a + 2] = nz; this.c[a] = c.r; this.c[a + 1] = c.g; this.c[a + 2] = c.b; this.r[k * 2] = rough; this.r[k * 2 + 1] = metal; return k; }
  add(g, m, color, rough = .62, metal = 0) {
    const P = g.attributes.position.array, N = g.attributes.normal.array, ix = g.index?.array, v = P.length / 3, c = color.isColor ? color : C(color), e = (this.b ? m5.multiplyMatrices(this.b, m) : m).elements, k = this.nv, k0 = this.ni; n3.getNormalMatrix(this.b ? m5 : m); const q = n3.elements; this.room(v, ix ? ix.length : v);
    for (let i = 0; i < v * 3; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2], u = N[i], w = N[i + 1], o = N[i + 2], a = q[0] * u + q[3] * w + q[6] * o, b = q[1] * u + q[4] * w + q[7] * o, d = q[2] * u + q[5] * w + q[8] * o, l = 1 / (Math.sqrt(a * a + b * b + d * d) || 1); this.corner(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14], a * l, b * l, d * l, c, rough, metal); }
    for (let i = 0, n = ix ? ix.length : v; i < n; i++) this.i[this.ni++] = k + (ix ? ix[i] : i); return this.sized(k, k0);
  }
  sized(k, k0) { let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; const p = this.p; for (let i = k * 3, e = this.nv * 3; i < e; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; } this.q.push({ a: k0, b: this.ni, s: Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2, x0, y0, z0, x1, y1, z1 }); return this; }
  box(w, h, d, x, y, z, color, o = {}) { return this.add(BOX, m4.compose(V(x, y, z), q4.setFromEuler(e4.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), V(w, h, d)), color, o.r, o.m); }
  rod(a, b, r, color, o = {}) { const d = V().subVectors(b, a), L = d.length() || .001; return this.add(cyl(r, o.r2 ?? r, o.s || 8), m4.compose(V().addVectors(a, b).multiplyScalar(.5), q4.setFromUnitVectors(Y, d.divideScalar(L)), V(1, L, 1)), color, o.r ?? .5, o.m); }
  pipe(pts, r, color, o) { for (let i = 1; i < pts.length; i++) this.rod(pts[i - 1], pts[i], r, color, o); return this; }
  disc(r, h, x, y, z, color, o = {}) { return this.add(cyl(r, r, o.s || 32), m4.makeScale(1, h, 1).setPosition(x, y, z), color, o.r ?? .5, o.m); }
  ball(x, y, z, r, color, o = {}) { return this.add(new THREE.SphereGeometry(r, o.s || 20, o.s2 || 14), m4.makeTranslation(x, y, z), color, o.r, o.m); }
  /** A shell through cross sections [{z, s, dy, pts:[[x,y]..]}]; paint(edge, section) gives each strip its colour. */
  loft(secs, paint, o = {}) {
    const B = this.b || new THREE.Matrix4(), k0 = this.nv, i0 = this.ni, at = (S, i) => { const [x, y] = S.pts[(i + S.pts.length) % S.pts.length]; return V(x * (S.s ?? 1), y * (S.sy ?? S.s ?? 1) + (S.dy || 0), S.z); }, n3b = new THREE.Matrix3().getNormalMatrix(B), face = (L, n, k) => { const c = C(k[0]), a = this.nv, m = (L.length - 2) * 3; this.room(L.length, m); n.applyMatrix3(n3b).normalize(); for (const v of L) { v.applyMatrix4(B); this.corner(v.x, v.y, v.z, n.x, n.y, n.z, c, k[1] ?? .5, k[2] ?? 0); } for (let i = 1; i < L.length - 1; i++) { this.i[this.ni++] = a; this.i[this.ni++] = a + i; this.i[this.ni++] = a + i + 1; } };
    for (let j = 1; j < secs.length; j++) for (let i = 0; i < secs[0].pts.length; i++) { const a = at(secs[j - 1], i), b = at(secs[j - 1], i + 1), c = at(secs[j], i + 1), d = at(secs[j], i); face([a, b, c, d], V().crossVectors(V().subVectors(b, a), V().subVectors(d, a)).normalize(), paint(i, j)); }
    if (!o.open) for (const [S, f] of [[secs[0], 0], [secs.at(-1), 1]]) { const L = S.pts.map((_, i) => at(S, i)), z = Math.sign(secs.at(-1).z - secs[0].z); if (!f) L.push(...L.splice(1).reverse()); if (L.length > 2) face(L, V(0, 0, f ? z : -z), paint(-1, f)); }
    return this.sized(k0, i0);
  }
  geometry() { const g = new THREE.BufferGeometry(), n = this.nv; for (const [k, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['rm', this.r, 2]]) g.setAttribute(k, new THREE.BufferAttribute(a.slice(0, n * s), s)); g.setIndex(new THREE.BufferAttribute(n > 65535 ? this.i.slice(0, this.ni) : Uint16Array.from(this.i.subarray(0, this.ni)), 1)); return g; }
  /** Into the one mesh that holds everything built in this scene, patch of ground by patch of ground. */
  split(scene, cell, o = {}) { (yards.get(scene) || yards.set(scene, new Yard(scene)).get(scene)).put(this, cell, o); }
  mesh(scene, o = {}) { const m = new THREE.Mesh(this.geometry(), paint(o.double)); m.castShadow = m.receiveShadow = true; if (o.sphere) m.geometry.boundingSphere = o.sphere; scene.add(m); return m; }
}
const yards = new Map(), PATCH = 300;
/** Everything built, as one mesh in patches. Only the patches in sight are drawn, and only from the big pieces down to those that would be smaller than a pixel. */
class Yard {
  constructor(scene) { this.scene = scene; this.L = []; this.nv = this.ni = 0; this.blocks = []; }
  put(P, cell, o) { this.L.push({ P, v: this.nv, o }); this.nv += P.nv; this.ready = false; }
  /** One grid for all of them, whoever built it: every patch is one thing to draw. */
  patches() {
    const B = new Map(); for (const { P, v, o } of this.L) for (const q of P.q) { const k = Math.floor((q.x0 + q.x1) / 2 / PATCH) + ',' + Math.floor((q.z0 + q.z1) / 2 / PATCH) + (o.small ? 's' : '') + (o.flat ? 'f' : ''); q.P = P; q.v = v; (B.get(k) || B.set(k, Object.assign([], { o })).get(k)).push(q); }
    for (const L of B.values()) { const o = L.o; L.sort((a, b) => b.s - a.s); const b = { L, i: this.ni, n: 0, small: o.small, flat: o.flat, size: Float32Array.from(L, q => q.s), end: new Uint32Array(L.length), lo: V(1e9, 1e9, 1e9), hi: V(-1e9, -1e9, -1e9) }; L.forEach((q, k) => { b.n += q.b - q.a; b.end[k] = b.n; b.lo.min(t.set(q.x0, q.y0, q.z0)); b.hi.max(t.set(q.x1, q.y1, q.z1)); }); b.mid = V().addVectors(b.lo, b.hi).multiplyScalar(.5); b.half = V().subVectors(b.hi, b.lo).multiplyScalar(.5); b.r = b.half.length(); b.wide = Math.hypot(b.half.x, b.half.z); this.ni += b.n; this.blocks.push(b); }
  }
  /** Lay out the corners of all patches, once everything has been put in. */
  settle() {
    this.ready = true; this.patches(); const n = this.nv, p = new Float32Array(n * 3), N = new Int16Array(n * 4), c = new Uint16Array(n * 4), r = new Uint16Array(n * 2), ix = new Uint32Array(this.ni); for (const { P, v } of this.L) { p.set(P.p.subarray(0, P.nv * 3), v * 3); for (let i = 0, a = 0, b = v * 4; i < P.nv; i++, a += 3, b += 4) { N[b] = P.n[a] * 32767; N[b + 1] = P.n[a + 1] * 32767; N[b + 2] = P.n[a + 2] * 32767; c[b] = P.c[a] * 65535 + .5; c[b + 1] = P.c[a + 1] * 65535 + .5; c[b + 2] = P.c[a + 2] * 65535 + .5; } for (let i = 0, b = v * 2; i < P.nv * 2; i++) r[b + i] = P.r[i] * 65535 + .5; }
    const g = new THREE.BufferGeometry(), at = { position: new THREE.BufferAttribute(p, 3), normal: new THREE.BufferAttribute(N, 4, true), color: new THREE.BufferAttribute(c, 4, true), rm: new THREE.BufferAttribute(r, 2, true) }; for (const k in at) g.setAttribute(k, at[k]); const find = new THREE.Group(); find.visible = false; find.updateMatrixWorld = () => {};
    for (const b of this.blocks) { let k = b.i; for (const q of b.L) for (let i = q.a; i < q.b; i++) ix[k++] = q.P.i[i] + q.v; const h = new THREE.BufferGeometry(); h.setAttribute('position', at.position); h.setIndex(new THREE.BufferAttribute(ix.subarray(b.i, k), 1)); h.boundingBox = new THREE.Box3(b.lo, b.hi); h.boundingSphere = new THREE.Sphere(b.mid, b.r); find.add(new THREE.Mesh(h, yardPaint())); b.L = null; } /* find: never drawn, for whoever wants to know what is built where */
    g.setIndex(new THREE.BufferAttribute(ix, 1)); g.boundingSphere = new THREE.Sphere(V(), 9000); g.boundingBox = new THREE.Box3(V(-9000, -9000, -9000), V(9000, 9000, 9000)); this.L.length = 0; const m = this.m = new THREE.Mesh(g, yardPaint()); m.castShadow = m.receiveShadow = true; m.frustumCulled = m.matrixAutoUpdate = false; stretches(m, (L, cam, sc) => this.pick(L, cam, sc)); this.scene.add(m, find);
  }
  pick(L, cam, sc) {
    const p = view(sc || cam), e = cam.position, px = cables.pix.value * .5, least = sc ? sc.right / quality.smap : 0; let n = 0;
    for (const b of this.blocks) { if (sc && (b.flat || b.small && sc.right > 200)) continue; const { mid, half } = b; if (!within(p, mid.x, mid.y, mid.z, half.x, half.y, half.z)) continue; const s = Math.max(least, (mid.distanceTo(e) - b.r) * px); if (b.size[0] < s || !sc && behind(mid.x, mid.z, b.wide, b.hi.y)) continue;
      let i = 0, j = b.size.length; while (i < j) { const q = i + j >> 1; b.size[q] >= s ? i = q + 1 : j = q; } const k = b.end[i - 1]; if (n && L[n - 2] + L[n - 1] === b.i) L[n - 1] += k; else { L[n++] = b.i; L[n++] = k; } } return n;
  }
}
/** Before a picture: finish what has been built since the last one, and forget what has been taken down. */
export function tidy() { for (const [s, y] of yards) if (!s.parent && !s.isScene) yards.delete(s); else if (!y.ready) { if (y.m) { y.scene.remove(y.m); y.m.geometry.dispose(); } y.settle(); } }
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
/** Cull ordinary sign meshes by their world-space bounds. Instanced meshes (patrol poles and rope flags)
 *  have local prototype geometry at the origin; Lots.focus owns their visibility and distance LOD. */
export function cullBoardMeshes(root, p) {
  for (const o of root?.children || []) {
    if (o.userData.far || o.isInstancedMesh) continue;
    const s = o.geometry?.boundingSphere, far = o.material?.map ? 420 : 900;
    if (!s && !o.geometry) continue;
    if (!s) o.geometry.computeBoundingSphere();
    const c = o.geometry.boundingSphere, x = c.center.x + o.position.x, z = c.center.z + o.position.z;
    o.visible = Math.hypot(x - p.x, z - p.z) - c.radius < far;
  }
}
export const coat = { value: 1 }; // how much winter lies on roofs, cars and chairs: the report sets it
export const rime = { value: new THREE.Vector4(0, 1, 0, 0) }; // where the last storm came from (x, z) and how thickly it plastered what faced it
const MAT = {};
const yardPaint = () => MAT.yard ??= std({ vertexColors: true }, wear); // its own copy: a material shared by single and repeated things is looked up again at every change from one to the other
export const paint = double => MAT[double ? 1 : 0] ??= std({ vertexColors: true, side: double ? THREE.DoubleSide : THREE.FrontSide }, wear);
const NOISE = 'float wh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float wn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(wh(i),wh(i+vec3(1,0,0)),f.x),mix(wh(i+vec3(0,1,0)),wh(i+vec3(1,1,0)),f.x),f.y),mix(mix(wh(i+vec3(0,0,1)),wh(i+vec3(1,0,1)),f.x),mix(wh(i+vec3(0,1,1)),wh(i+vec3(1,1,1)),f.x),f.y),f.z);}';
function wear(s) { // mountain weather: every piece has its own shine, dirt runs down the sides, frost and snow settle on top
  s.uniforms.uCoat = coat; s.uniforms.uRime = rime;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 rm;varying vec2 vRM;varying vec3 vOP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRM=rm;vOP=position;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRM;varying vec3 vOP;float wF;uniform float uCoat;uniform vec4 uRime;' + NOISE)
    .replace('#include <roughnessmap_fragment>', `float wq=wn(vOP*vec3(1.7,.6,1.7))*.6+wn(vOP*9.)*.4,clean=1.-smoothstep(.10,.20,vRM.x),up=inverseTransformDirection(normalize(vNormal),viewMatrix).y;if(!gl_FrontFacing)up=-up;
      float roofSnow=step(.885,vRM.x)*step(.78,diffuseColor.b);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.33,.36,.375),diffuseColor.rgb,smoothstep(.12+.3*wq,.32+.3*wq,uCoat)),roofSnow);float run=wn(vOP*vec3(5.,.32,5.))*.6+wn(vOP*vec3(17.,.7,17.))*.4;float roughnessFactor=clamp(vRM.x+(wq-.5)*.26,.04,1.);diffuseColor.rgb*=mix((.80+.34*wq)*(1.-.34*smoothstep(.50,.78,run)*(1.-abs(up))),1.,clean);
      wF=0.;
      #ifndef USE_INSTANCING
      wF=smoothstep(.60,.78,up*.72+(wn(vOP*3.1)-.5)*.42+(wn(vOP*17.)-.5)*.22)*(1.-clean)*smoothstep(.05,.5,uCoat);float stuck=smoothstep(.60,.74,wn(vOP*2.3)*.45+wn(vOP*7.)*.35+wn(vOP*29.)*.20)*.38*(1.-clean)*step(-.3,up)*smoothstep(.25,.9,uCoat);wF=max(wF,stuck);float pl=uRime.z*smoothstep(.10,1.,dot(inverseTransformDirection(normalize(vNormal),viewMatrix).xz,uRime.xy))*mix(.35,1.,smoothstep(2150.,2450.,vWP.y));wF=max(wF,step(.03,pl)*smoothstep(.72-.60*pl,.94-.50*pl,wn(vOP*2.9)*.4+wn(vOP*9.)*.35+wn(vOP*27.)*.25)*(.55+.45*pl));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.90,.95),wF);roughnessFactor=mix(roughnessFactor,.9,wF);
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
export function board(w, h, px, draw, o = {}) { const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w); draw(c.getContext('2d'), c.width, c.height); const b = C(o.back || '#6d5a45'), back = new THREE.Vector4(b.r, b.g, b.b, o.clear ? 0 : 1), x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 16; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std({ map: x, roughness: o.r ?? .55, transparent: !!o.clear, alphaTest: o.clear ? .35 : 0, side: o.single ? THREE.FrontSide : THREE.DoubleSide }, s => { s.uniforms.uBack = { value: back }; grime(s); })); m.material.forceSinglePass = true; if (!o.clear && !o.single) m.material.userData.face = { c, back, h }; m.castShadow = !o.clear; m.receiveShadow = true; return m; }
export const CLOSE = 34; // metres: a sign nearer than this is drawn by itself, with all its lettering
/** All the signs under root as one mesh with one picture, for when they are farther off. Each sign still stands there by itself as well, to be read from close by. */
export function gather(root) {
  const L = root.children.filter(o => o.isMesh && o.material.userData?.face && o.geometry.parameters?.width), T = new Map(), n = L.length; if (!n) return; let x = 2, y = 2, row = 0; for (const m of [...L].sort((a, b) => b.geometry.parameters.height - a.geometry.parameters.height)) { const { c } = m.material.userData.face; if (T.has(c)) continue; const w = Math.min(c.width, Math.round(m.geometry.parameters.width * 96)), h = Math.round(w * c.height / c.width); if (x + w + 4 > 2048) { x = 2; y += row + 4; row = 0; } T.set(c, [x, y, w, h]); x += w + 4; row = Math.max(row, h); }
  const A = document.createElement('canvas'); A.width = 2048; A.height = Math.min(8192, 2 ** Math.ceil(Math.log2(y + row + 2))); const g = A.getContext('2d'); g.imageSmoothingQuality = 'high'; for (const [c, [x, y, w, h]] of T) { g.drawImage(c, x - 2, y - 2, w + 4, h + 4); /* its own edge, smeared outward, so that no neighbour shines through */ g.drawImage(c, x, y, w, h); }
  const P = new Float32Array(n * 12), N = new Float32Array(n * 12), U = new Float32Array(n * 8), B = new Float32Array(n * 16), S = new Float32Array(n * 12), ix = []; L.forEach((m, i) => { const { c, back } = m.material.userData.face, [x, y, w, h] = T.get(c), q = m.geometry.attributes; m.updateMatrix(); n3.getNormalMatrix(m.matrix); for (let k = 0; k < 4; k++) { const o = i * 4 + k; t.fromBufferAttribute(q.position, k).applyMatrix4(m.matrix).toArray(P, o * 3); t.fromBufferAttribute(q.normal, k).applyMatrix3(n3).normalize().toArray(N, o * 3); U[o * 2] = (x + q.uv.getX(k) * w) / 2048; U[o * 2 + 1] = 1 - (y + (1 - q.uv.getY(k)) * h) / A.height; back.toArray(B, o * 4); m.position.toArray(S, o * 3); } for (const k of m.geometry.index.array) ix.push(i * 4 + k); m.castShadow = false; m.userData.far = true; });
  const G = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['back', B, 4], ['spot', S, 3]]) G.setAttribute(k, new THREE.BufferAttribute(a, s)); G.setIndex(ix); G.boundingSphere = new THREE.Sphere(V(), 9000); G.boundingBox = new THREE.Box3(V(-9000, -9000, -9000), V(9000, 9000, 9000)); const x1 = new THREE.CanvasTexture(A); x1.colorSpace = THREE.SRGBColorSpace; x1.anisotropy = 16;
  const m = new THREE.Mesh(G, std({ map: x1, roughness: .55, side: THREE.DoubleSide }, Object.assign(s => { grime(s); s.fragmentShader = s.fragmentShader.replace('uniform vec4 uBack;', 'varying vec4 uBack;'); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 back;attribute vec3 spot;varying vec4 uBack;').replace('#include <project_vertex>', `#include <project_vertex>\nuBack=back;{float q=distance(spot,cameraPosition);if(q<${(CLOSE - .05).toFixed(2)}||distance(spot.xz,cameraPosition.xz)>421.)gl_Position=vec4(2.,2.,2.,1.);}`); }, { key: 'signs' }))); m.castShadow = m.receiveShadow = true; m.frustumCulled = m.matrixAutoUpdate = false; root.add(m);
}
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
