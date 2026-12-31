// Everything standing on the snow: trees, boulders, lifts, lodges, signs, and the sky over it.
import * as THREE from 'three';
import * as G from './terrain.js';
const { T, U } = G;

// Haze that settles in the valleys, for every material in the scene.
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogP;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n{vec4 fw=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nfw=instanceMatrix*fw;\n#endif\nvFogP=(modelMatrix*fw).xyz;}\n#endif';
THREE.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\nuniform vec3 fogColor;varying vec3 vFogP;uniform float fogDensity;\n#endif';
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
{float fd=length(vFogP-cameraPosition),fy=(vFogP.y+cameraPosition.y)*.5-1950.;gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,1.-exp(-fd*fogDensity*clamp(exp(-fy/520.),.12,1.6)));}
#endif`;

let seed = 7; export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const V = (x, y, z) => new THREE.Vector3(x, y, z), C = c => new THREE.Color(c), Y = V(0, 1, 0);

// Collects coloured parts into one mesh, so a whole resort is a handful of draw calls.
export class Parts {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(geo, m, color) {
    const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, Nn = g.attributes.normal, nm = new THREE.Matrix3().getNormalMatrix(m), v = V(), c = C(color);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(Nn, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); this.c.push(c.r, c.g, c.b); }
    return this;
  }
  box(w, h, d, x, y, z, color, base, ry = 0, rx = 0, rz = 0) { const m = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(w, h, d)); if (base) m.premultiply(base); return this.add(BOX, m, color); }
  rod(a, b, r, color, base, r2 = r, seg = 7) { const d = V().subVectors(b, a), L = d.length(), m = new THREE.Matrix4().compose(V().addVectors(a, b).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(Y, d.normalize()), V(1, 1, 1)); if (base) m.premultiply(base); return this.add(new THREE.CylinderGeometry(r2, r, L, seg), m, color); }
  ball(x, y, z, rx, ry, rz, color, base) { const m = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion(), V(rx, ry, rz)); if (base) m.premultiply(base); return this.add(BALL, m, color); }
  geometry() { const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', this.p], ['normal', this.n], ['color', this.c]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); return g; }
}
const BOX = new THREE.BoxGeometry(1, 1, 1), BALL = new THREE.SphereGeometry(1, 9, 7);
export const paint = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, metalness: .05 });

// ---------- forest ----------
function nearTree(snowy) {
  const p = [], c = [], n = [], tri = (a, b, d, ca, cb, cd) => { const N = V().crossVectors(V().subVectors(b, a), V().subVectors(d, a)).normalize(); for (const [v, k] of [[a, ca], [b, cb], [d, cd]]) { p.push(v.x, v.y, v.z); c.push(k.r, k.g, k.b); n.push(N.x * .6 + v.x * 1.2, N.y * .6 + .55, N.z * .6 + v.z * 1.2); } };
  const bark = C('#4a3a30'), dark = C('#12241d'), green = C('#2c4a35'), snow = C(snowy ? '#eef4fb' : '#cfdce2');
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, b = a + Math.PI / 3, q = (t, r, y) => V(Math.cos(t) * r, y, Math.sin(t) * r); tri(q(a, .021, -.04), q(a, .004, .95), q(b, .021, -.04), bark, bark, bark); tri(q(b, .021, -.04), q(a, .004, .95), q(b, .004, .95), bark, bark, bark); }
  const L = 11;
  for (let l = 0; l < L; l++) {
    const f = l / (L - 1), y = .13 + f * .8, R = (.185 * (1 - f) ** .8 + .018) * (.88 + rnd() * .24), k = l > 8 ? 6 : 9, off = rnd() * 6, up = V((rnd() - .5) * .01, y + .075 + .03 * (1 - f), (rnd() - .5) * .01);
    for (let i = 0; i < k; i++) {
      const a = off + i / k * 6.283 + rnd() * .25, r = R * (.72 + rnd() * .42), w = 3.1 / k, y0 = y - r * .34, tip = V(Math.cos(a) * r, y0, Math.sin(a) * r), s = d => V(Math.cos(a + d) * r * .62, y0 + r * .13, Math.sin(a + d) * r * .62), mid = V(Math.cos(a) * r * .6, y0 + r * .3, Math.sin(a) * r * .6);
      const load = rnd() < (snowy ? .85 : .5) ? snow : green;
      tri(up, mid, s(-w), dark, load, green); tri(up, s(w), mid, dark, green, load); tri(mid, tip, s(-w), load, green, dark); tri(mid, s(w), tip, load, dark, green); tri(s(-w), tip, V(0, y + .01, 0), dark, dark, dark); tri(tip, s(w), V(0, y + .01, 0), dark, dark, dark);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return g;
}
function farTree() {
  const p = [], c = [], n = [], a = C('#152a21'), b = C('#3c5346'), s = C('#a9bcc2');
  for (const [y0, y1, r] of [[.1, .55, .165], [.32, .8, .125], [.58, 1, .078]]) for (let i = 0; i < 5; i++) { const t = i * 1.2566 + y0 * 3, u = t + 1.2566; p.push(Math.cos(t) * r, y0, Math.sin(t) * r, 0, y1, 0, Math.cos(u) * r, y0, Math.sin(u) * r); for (const k of [i % 2 ? a : b, s, a]) c.push(k.r, k.g, k.b); for (const q of [t, (t + u) / 2, u]) n.push(Math.cos(q) * .8, .6, Math.sin(q) * .8); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return g;
}
function treeMat(isNear) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: isNear ? THREE.DoubleSide : THREE.FrontSide });
  m.onBeforeCompile = s => {
    s.uniforms.uTC = U.uTC; s.uniforms.uL = U.uL;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uTC;uniform sampler2D uL;varying float vVis;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvec3 tp=instanceMatrix[3].xyz;vVis=texture2D(uL,(tp.xz+1728.)/3456.).r;${isNear ? '' : 'if(distance(tp.xz,uTC.xz)<NEAR)transformed*=0.;'}`.replace('NEAR', NEAR.toFixed(1)));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vVis;').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse*=vVis;');
  };
  return m;
}
const NEAR = 105, CH = 216, NC = 16, SMALL = 16, NS = 216;
export function plantForest(scene, keepOut) {
  const xs = [], zs = [], hs = [], cell = 6.3, n = Math.floor(T.half * 2 / cell);
  for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
    const x = (i + rnd()) * cell - T.half, z = (j + rnd()) * cell - T.half, d = G.treeAt(x, z), r = rnd(), s = rnd();
    if (r > d * .82 || G.maskAt(0, x, z) > .02 || G.maskAt(3, x, z) > .6 || G.maskAt(2, x, z) > .3 && r > d * .25 || keepOut(x, z)) continue;
    const y = G.heightBase(x, z), high = Math.min(1, Math.max(0, (y - 2230) / 260)); xs.push(x); zs.push(z); hs.push((9 + s * s * 17) * (1 - high * .5) * (.7 + d * .35));
  }
  const count = xs.length, trees = { count, x: new Float32Array(xs), z: new Float32Array(zs), h: new Float32Array(hs) };
  const by = Array.from({ length: NC * NC }, () => []), small = Array.from({ length: NS * NS }, () => null);
  for (let t = 0; t < count; t++) {
    by[Math.floor((zs[t] + T.half) / CH) * NC + Math.floor((xs[t] + T.half) / CH)].push(t);
    const k = Math.floor((zs[t] + T.half) / SMALL) * NS + Math.floor((xs[t] + T.half) / SMALL); (small[k] ??= []).push(t);
  }
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), at = t => M.compose(V(xs[t], G.heightBase(xs[t], zs[t]) - .3, zs[t]), q.setFromAxisAngle(Y, t * 2.4), V(hs[t] * (.85 + (t % 7) * .05), hs[t], hs[t] * (.85 + (t % 7) * .05)));
  const far = farTree(), fm = treeMat(false);
  for (const list of by) { if (!list.length) continue; const m = new THREE.InstancedMesh(far, fm, list.length); list.forEach((t, i) => m.setMatrixAt(i, at(t))); m.computeBoundingSphere(); m.matrixAutoUpdate = false; scene.add(m); }
  const nm = treeMat(true), kinds = [nearTree(true), nearTree(true), nearTree(false)].map(g => { const m = new THREE.InstancedMesh(g, nm, 900); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; scene.add(m); return m; });
  let last = V(1e9, 0, 0);
  trees.focus = (x, z) => {
    if (Math.hypot(x - last.x, z - last.z) < 14) return; last.set(x, 0, z); U.uTC.value.set(x, 0, z); const c = [0, 0, 0];
    trees.each(x, z, NEAR, t => { const k = t % 3; if (c[k] < 900) kinds[k].setMatrixAt(c[k]++, at(t)); });
    kinds.forEach((m, k) => { m.count = c[k]; m.instanceMatrix.needsUpdate = true; });
  };
  trees.each = (x, z, r, f) => {
    const a = v => Math.min(NS - 1, Math.max(0, Math.floor((v + T.half) / SMALL)));
    for (let j = a(z - r); j <= a(z + r); j++) for (let i = a(x - r); i <= a(x + r); i++) { const l = small[j * NS + i]; if (l) for (const t of l) if ((xs[t] - x) ** 2 + (zs[t] - z) ** 2 < r * r) f(t); }
  };
  return trees;
}
export function boulders(scene, keepOut) {
  const list = [], g = new THREE.IcosahedronGeometry(1, 2), P = g.attributes.position, col = [], v = V();
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const k = 1 + .22 * Math.sin(v.x * 4 + 1) * Math.sin(v.y * 5) + .16 * Math.sin(v.z * 7 + v.x * 3); v.multiplyScalar(k); P.setXYZ(i, v.x, v.y * .8, v.z); }
  g.computeVertexNormals(); const N = g.attributes.normal; for (let i = 0; i < P.count; i++) { const s = N.getY(i) > .62, c = C(s ? '#e6edf5' : i % 3 ? '#5b4d43' : '#6c5f54'); col.push(c.r, c.g, c.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  for (let i = 0; i < 90000 && list.length < 1500; i++) { const x = (rnd() - .5) * 3300, z = (rnd() - .5) * 3300, k = G.maskAt(3, x, z); if (k > .25 && k < .75 && G.maskAt(0, x, z) < .01 && !keepOut(x, z)) list.push({ x, z, r: .6 + rnd() ** 3 * 2.6 }); }
  const m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }), list.length), M = new THREE.Matrix4();
  list.forEach((b, i) => m.setMatrixAt(i, M.compose(V(b.x, G.heightBase(b.x, b.z) + b.r * .15, b.z), new THREE.Quaternion().setFromAxisAngle(Y, i), V(b.r, b.r * .9, b.r * 1.15)))); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m);
  return list;
}

// ---------- signs ----------
export const DIFF = { novice: ['circle', '#1f9d55'], easy: ['circle', '#1f9d55'], intermediate: ['square', '#1d6fd1'], advanced: ['diamond', '#141414'], expert: ['double', '#141414'], extreme: ['double', '#141414'] };
export function symbol(g, d, x, y, s) {
  const [k, c] = DIFF[d] || DIFF.intermediate; g.fillStyle = c; g.strokeStyle = '#fff'; g.lineWidth = s * .12;
  const dia = q => { g.beginPath(); g.moveTo(q, y - s * .62); g.lineTo(q + s * .5, y); g.lineTo(q, y + s * .62); g.lineTo(q - s * .5, y); g.closePath(); g.stroke(); g.fill(); };
  if (k === 'circle') { g.beginPath(); g.arc(x, y, s * .5, 0, 7); g.stroke(); g.fill(); } else if (k === 'square') { g.strokeRect(x - s * .45, y - s * .45, s * .9, s * .9); g.fillRect(x - s * .45, y - s * .45, s * .9, s * .9); } else if (k === 'diamond') dia(x); else { dia(x - s * .32); dia(x + s * .32); }
}
function board(w, h, px, draw) { const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w); draw(c.getContext('2d'), c.width, c.height); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: .6, side: THREE.DoubleSide })); m.castShadow = true; return m; }
const FONT = 'Overpass, "Helvetica Neue", Arial, sans-serif';
const banner = name => board(6.2, .95, 1024, (g, w, h) => { g.fillStyle = '#12382c'; g.fillRect(0, 0, w, h); g.fillStyle = '#f5b700'; g.fillRect(0, h - 14, w, 14); g.fillStyle = '#fff'; let s = 96; do g.font = `900 ${s -= 4}px ${FONT}`; while (g.measureText(name).width > w - 80); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, w / 2, h / 2 - 2); });
const facing = (m, x, y, z, dx, dz) => { m.position.set(x, y, z); m.rotation.y = Math.atan2(dx, dz); return m; };

// ---------- lifts ----------
const CREW = ['#c8452c', '#2f6fb0', '#e8b52a', '#3f8f6b', '#e9e4da', '#6b4c8a', '#d8703a', '#274a63'];
function sitter(P, x, i) {
  const j = CREW[i % 8], q = i % 2 ? '#23282e' : '#39424a', b = null, k = .92 + (i % 3) * .06;
  P.rod(V(x, -1.95, .02), V(x, -1.4 * k - .07, -.05), .17, j, b, .2).ball(x, -1.45, -.03, .22, .13, .15, j).ball(x, -1.18, -.1, .135, .15, .15, i % 3 ? '#20262c' : '#dfe3e6').box(.2, .08, .05, x, -1.18, -.235, '#e08a2c');
  for (const s of [-1, 1]) { P.rod(V(x + s * .1, -1.95, -.02), V(x + s * .11, -1.95, -.5), .095, q); P.rod(V(x + s * .11, -1.95, -.5), V(x + s * .11, -2.42, -.56), .075, q); P.box(.12, .16, .3, x + s * .11, -2.47, -.6, '#2a2d31'); P.box(.09, .025, 1.65, x + s * .11, -2.57, -.68, CREW[(i + 3) % 8], b, 0, -.12); P.rod(V(x + s * .24, -1.5, -.05), V(x + s * .2, -1.72, -.42), .06, j); }
}
export function buildLifts(scene, lifts) {
  const P = new Parts(), lines = [], solids = [];
  for (const L of lifts) {
    let pts = L.pts.filter(p => Math.abs(p[0]) < 1700 && Math.abs(p[1]) < 1700); if (pts.length < 2) continue;
    const gon = L.kind === 'gondola', up = gon ? 14 : 10.5, dir = i => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    const tw = pts.map((p, i) => ({ x: p[0], z: p[1], y: G.heightBase(...p) + (i && i < pts.length - 1 ? up : 4.6), d: dir(i) }));
    for (let i = 1; i < tw.length - 1; i++) { // no rope below the snow
      const a = tw[i - 1], b = tw[i]; for (let f = .2; f < 1; f += .2) { const need = G.heightBase(a.x + (b.x - a.x) * f, a.z + (b.z - a.z) * f) + 4.5 - (a.y + (b.y - a.y) * f); if (need > 0) b.y = Math.min(b.y + need / f, G.heightBase(b.x, b.z) + 20); }
    }
    const path = []; let s = 0;
    for (let i = 0; i < tw.length - 1; i++) { const a = tw[i], b = tw[i + 1], len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), k = Math.max(2, Math.ceil(len / 8)); for (let j = i ? 1 : 0; j <= k; j++) { const f = j / k, q = [a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f - 4 * f * (1 - f) * len * .012, a.z + (b.z - a.z) * f, a.d[0] * (1 - f) + b.d[0] * f, a.d[1] * (1 - f) + b.d[1] * f]; const o = path.at(-1); if (o) s += Math.hypot(q[0] - o[0], q[1] - o[1], q[2] - o[2]); path.push([...q, s]); } }
    L.path = path; L.length = s; L.tw = tw; L.gauge = gon ? 3.4 : 2.7; L.w = gon ? 0 : Math.max(2, L.cap || 3);
    for (const sd of [-1, 1]) for (let i = 1; i < path.length; i++) for (const p of [path[i - 1], path[i]]) lines.push(p[0] - p[4] * sd * L.gauge, p[1], p[2] + p[3] * sd * L.gauge);
    tw.forEach((t, i) => {
      const gy = G.heightBase(t.x, t.z), B = new THREE.Matrix4().makeRotationY(Math.atan2(-t.d[0], -t.d[1])).setPosition(t.x, gy, t.z), h = t.y - gy;
      if (i && i < tw.length - 1) {
        P.rod(V(0, -2, 0), V(0, h + .5, 0), .42, '#8e9a9c', B, .3, 10).box(L.gauge * 2 + 1, .32, .42, 0, h + .55, 0, '#7f8b8d', B).box(1.1, .8, 1.1, 0, .3, 0, '#b9b5ab', B);
        for (const sd of [-1, 1]) { P.box(.16, .22, 2.7, sd * L.gauge, h + .2, 0, '#2c3133', B); for (let k = -2; k <= 2; k++) P.box(.12, .34, .34, sd * L.gauge, h + .02, k * .52, '#3f4648', B); P.box(.7, .06, 2.9, sd * (L.gauge + .55), h + .1, 0, '#6d7779', B); }
        for (let y = 1; y < h - .5; y += .45) P.box(.34, .035, .035, 0, y, .46, '#5d676a', B);
        P.box(.62, .42, .05, 0, Math.min(5.2, h * .5), .45, '#f5b700', B); solids.push({ x: t.x, z: t.z, r: .55, h: 12 });
      } else {
        const e = i ? -1 : 1, W = L.gauge * 2 + 2; // the station: deck roof, bullwheel, legs and an operator's hut
        P.box(W, .5, 11, 0, h + 1.5, -e * 1.5, '#1d4a3a', B).box(W + .5, .16, 11.5, 0, h + 1.83, -e * 1.5, '#eef3f8', B).box(W - .8, .5, 10, 0, h + 1.05, -e * 1.5, '#424b4d', B);
        P.add(new THREE.CylinderGeometry(L.gauge, L.gauge, .22, 28), new THREE.Matrix4().makeTranslation(0, h + .35, e * 1).premultiply(B), '#343b3d').rod(V(0, h, e), V(0, h + 1.3, e), .28, '#8e9a9c', B);
        for (const z of [e * 2.6, -e * 5.4]) P.box(.75, h + 3, .9, 0, (h + 1) / 2 - 1, z, '#99a3a3', B).box(1.3, 1.5, 1.5, 0, .1, z, '#c9632b', B);
        P.box(2.3, 2.5, 2.6, L.gauge + 3.6, 1.1, e * 1, '#7a5238', B).box(2.7, .25, 3, L.gauge + 3.6, 2.45, e, '#edf2f7', B).box(.05, .9, 1.7, L.gauge + 2.43, 1.55, e, '#24343c', B).box(1.4, .9, .05, L.gauge + 3.6, 1.55, e + 1.31, '#24343c', B);
        for (const [z, r] of [[e * 2.6, 1], [-e * 5.4, 1]]) { const q = V(0, 0, z).applyMatrix4(B); solids.push({ x: q.x, z: q.z, r, h: 5 }); } const q = V(L.gauge + 3.6, 0, e).applyMatrix4(B); solids.push({ x: q.x, z: q.z, r: 1.7, h: 3 });
        for (const z of [4.3, -7.2]) { const b = banner(L.name), c = V(0, h + 1.55, z - (e > 0 ? 0 : -3) + 0).applyMatrix4(B), sg = z > 0 ? 1 : -1; const k = V(0, h + 1.5, -e * 1.5 + sg * 5.62).applyMatrix4(B); facing(b, k.x, k.y, k.z, -t.d[0] * sg, -t.d[1] * sg); scene.add(b); }
      }
    });
    L.bottom = tw[0]; L.top = tw.at(-1);
  }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3)); scene.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x23282b })));
  const st = new THREE.Mesh(P.geometry(), paint()); st.castShadow = st.receiveShadow = true; st.frustumCulled = false; scene.add(st);
  // chairs
  const live = lifts.filter(l => l.path), sets = [];
  for (const L of live) {
    const w = L.w * .52, c = new Parts(), r = new Parts();
    if (!L.w) { c.rod(V(0, 0, 0), V(0, -2.2, 0), .06, '#5b6568').box(2, 2.1, 2.2, 0, -3.3, 0, '#1d4a3a').box(2.04, 1, 1.7, 0, -3, 0, '#1b2a31').box(1.7, 1, 2.24, 0, -3, 0, '#1b2a31').box(2.1, .12, 2.3, 0, -2.2, 0, '#eef3f8'); }
    else { c.box(.16, .3, .5, 0, 0, 0, '#2c3133').rod(V(0, 0, 0), V(0, -1.15, .3), .05, '#6b7577').box(w + .1, .06, .06, 0, -1.15, .3, '#6b7577'); for (const s of [-1, 1]) c.rod(V(s * w / 2, -1.15, .3), V(s * w / 2, -2.05, .22), .035, '#6b7577').rod(V(s * w / 2, -1.7, .2), V(s * w / 2, -1.72, -.42), .03, '#6b7577'); c.box(w, .08, .5, 0, -2.07, -.05, '#252b2e').box(w, .55, .07, 0, -1.76, .24, '#252b2e', null, 0, .12).box(w, .045, .045, 0, -1.7, -.44, '#f5b700'); for (let i = 0; i < L.w; i++) if ((i * 7 + live.indexOf(L)) % 5) sitter(r, (i - (L.w - 1) / 2) * .52, i + live.indexOf(L) * 3); }
    const k = Math.max(2, Math.floor(L.length / (L.w ? 26 : 60))), cm = new THREE.InstancedMesh(c.geometry(), paint(), k * 2); cm.frustumCulled = false; cm.castShadow = true; scene.add(cm);
    let rm = null; if (L.w) { rm = new THREE.InstancedMesh(r.geometry(), paint(), k); rm.frustumCulled = false; scene.add(rm); }
    sets.push({ L, k, cm, rm, gap: L.length / k }); L.gap = L.length / k;
  }
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), O = V(1, 1, 1), p = V(), e = new THREE.Euler();
  const update = (t, cam) => {
    for (const S of sets) {
      const { L, k, gap } = S, off = (t * (L.w > 3 || !L.w ? 5 : 2.5)) % gap; L.off = off; let r = 0;
      for (let i = 0; i < k * 2; i++) {
        const up = i < k, s = up ? i * gap + off : L.length - ((i - k) * gap + off); along(L, s, up ? 1 : -1, p);
        q.setFromEuler(e.set(0, Math.atan2(-p.dx, -p.dz) + (up ? 0 : Math.PI), Math.sin(t * .9 + i) * .02)); M.compose(p, q, O); S.cm.setMatrixAt(i, M);
        if (up && S.rm && i % 4 !== 1 && p.distanceToSquared(cam) < 250000 && !(L.riding && Math.abs(s - L.riding) < gap * .7)) S.rm.setMatrixAt(r++, M);
      }
      S.cm.instanceMatrix.needsUpdate = true; if (S.rm) { S.rm.count = r; S.rm.instanceMatrix.needsUpdate = true; }
    }
  };
  return { live, solids, update };
}
export function along(L, s, side, out) {
  const P = L.path; s = Math.min(L.length - .01, Math.max(0, s)); let a = 0, b = P.length - 1; while (b - a > 1) { const m = (a + b) >> 1; P[m][5] <= s ? a = m : b = m; }
  const A = P[a], B = P[b], f = (s - A[5]) / (B[5] - A[5] || 1), dx = A[3] + (B[3] - A[3]) * f, dz = A[4] + (B[4] - A[4]) * f;
  out.set(A[0] + (B[0] - A[0]) * f - dz * side * L.gauge, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f + dx * side * L.gauge); out.dx = dx; out.dz = dz; return out;
}

// ---------- lodges ----------
export function buildVillage(scene, list) {
  const P = new Parts(), polys = [], wall = ['#6b4a34', '#7d5a3e', '#58636a', '#5a4030'];
  list.forEach((b, i) => {
    const pts = b.pts.slice(0, -1); if (pts.length < 3) return; const hs = pts.map(p => G.heightBase(...p)), lo = Math.min(...hs), area = Math.abs(THREE.ShapeUtils.area(pts.map(p => new THREE.Vector2(...p)))); if (area < 12) return;
    const top = Math.max(...hs) + (area > 900 ? 10 : area > 250 ? 6.5 : 3.6), sh = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], -p[1])));
    const ex = (d, y, c, bevel) => { const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: !!bevel, bevelSize: bevel, bevelThickness: .25, bevelSegments: 1 }); P.add(g, new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, y, 0), c); };
    ex(top - lo + 2, lo - 2, wall[i % 4]); ex(.35, top, '#3a2c24', .55); ex(.55, top + .5, '#f1f5fa', .3);
    for (let k = 0; k < pts.length; k++) { const a = pts[k], c = pts[(k + 1) % pts.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.floor(l / 3.2); for (let y = top - 2; y > lo + 1.4; y -= 3.1) for (let j = 0; j < n; j++) { const f = (j + .5) / n; P.box(1.7, 1.35, .12, a[0] + (c[0] - a[0]) * f, y, a[1] + (c[1] - a[1]) * f, (j * 7 + k * 3 + i) % 4 ? '#22323b' : '#d9a860', null, -Math.atan2(c[1] - a[1], c[0] - a[0])); } }
    polys.push({ pts, top, x0: Math.min(...pts.map(p => p[0])), x1: Math.max(...pts.map(p => p[0])), z0: Math.min(...pts.map(p => p[1])), z1: Math.max(...pts.map(p => p[1])) });
  });
  const m = new THREE.Mesh(P.geometry(), paint()); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m);
  polys.hit = (x, z) => polys.some(b => { if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) return false; let c = false; for (let i = 0, j = b.pts.length - 1; i < b.pts.length; j = i++) { const [a, d] = b.pts[i], [e, f] = b.pts[j]; if (d > z !== f > z && x < (e - a) * (z - d) / (f - d) + a) c = !c; } return c; });
  return polys;
}
export function buildSigns(scene, runs, lifts, solids) {
  const P = new Parts(), post = (x, z, h, c = '#5a4232') => { const y = G.heightBase(x, z); P.rod(V(x, y - .5, z), V(x, y + h, z), .075, c); solids.push({ x, z, r: .15, h, soft: 1 }); };
  for (const r of runs) {
    const [a, b] = r.pts, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
    if (r.name) {
      const off = r.g ? 15.5 : 5, x = a[0] + dx * 12 - dz * off, z = a[1] + dz * 12 + dx * off, m = board(2.9, .72, 512, (g, w, h) => { g.fillStyle = '#12382c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(9, 9, w - 18, h - 18); symbol(g, r.d, 66, h / 2, 52); g.fillStyle = '#fff'; g.textBaseline = 'middle'; let s = 62; do g.font = `800 ${s -= 3}px ${FONT}`; while (g.measureText(r.name).width > w - 160); g.fillText(r.name, 122, h / 2 + 3); });
      scene.add(facing(m, x, G.heightBase(x, z) + 2.1, z, -dx, -dz)); post(x - dz * 1.2 + dx * .08, z + dx * 1.2 + dz * .08, 2.4); post(x + dz * 1.2 + dx * .08, z - dx * 1.2 + dz * .08, 2.4);
    }
    if (r.g) for (let s = 30; s < r.length - 20; s += 75) { const p = pointOn(r, s), sd = (s / 75 | 0) % 2 ? 1 : -1, x = p.x - p.dz * 15 * sd, z = p.z + p.dx * 15 * sd; if (G.maskAt(0, x, z) < .3) { const y = G.heightBase(x, z); P.rod(V(x, y - .3, z), V(x, y + 2, z), .025, '#e2571e'); P.rod(V(x, y + 1.6, z), V(x, y + 1.85, z), .032, '#1b1b1b'); } }
  }
  for (const L of lifts) if (L.w) { // the summit board
    const near = runs.filter(r => r.name && Math.hypot(r.pts[0][0] - L.top.x, r.pts[0][1] - L.top.z) < 1100).sort((a, b) => Math.hypot(a.pts[0][0] - L.top.x, a.pts[0][1] - L.top.z) - Math.hypot(b.pts[0][0] - L.top.x, b.pts[0][1] - L.top.z)).filter((r, i, l) => l.findIndex(q => q.name === r.name) === i).slice(0, 5);
    const s = L.spawn, x = s.x + s.dx * 17 + s.dz * 7.5, z = s.z + s.dz * 17 - s.dx * 7.5, feet = Math.round((L.top.y - 4.6) * 3.2808);
    const m = board(3.8, 2.3, 1024, (g, w, h) => {
      g.fillStyle = '#12382c'; g.fillRect(0, 0, w, h); g.fillStyle = '#f5b700'; g.fillRect(0, 0, w, 128); g.fillStyle = '#14231d'; g.textBaseline = 'middle'; g.font = `900 66px ${FONT}`; g.fillText(L.name, 40, 70); g.textAlign = 'right'; g.font = `700 44px ${FONT}`; g.fillText(feet.toLocaleString('en-US') + ' ft', w - 40, 70); g.textAlign = 'left';
      near.forEach((r, i) => { const y = 192 + i * 86, ang = Math.atan2(r.pts[0][0] - s.x, -(r.pts[0][1] - s.z)) - Math.atan2(s.dx, -s.dz); g.save(); g.translate(76, y); g.rotate(ang); g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.moveTo(0, 26); g.lineTo(0, -24); g.moveTo(-16, -8); g.lineTo(0, -26); g.lineTo(16, -8); g.stroke(); g.restore(); symbol(g, r.d, 172, y, 44); g.fillStyle = '#fff'; g.font = `800 54px ${FONT}`; g.fillText(r.name, 226, y + 3); });
      if (!near.length) { g.fillStyle = '#fff'; g.font = `800 58px ${FONT}`; g.fillText('Ski with care. Unmarked', 50, 260); g.fillText('obstacles may exist.', 50, 335); }
    });
    scene.add(facing(m, x, G.heightBase(x, z) + 2.35, z, -s.dx, -s.dz)); for (const k of [-1.7, 1.7]) post(x - s.dz * k + s.dx * .1, z + s.dx * k + s.dz * .1, 3.5);
  }
  const m = new THREE.Mesh(P.geometry(), paint()); m.castShadow = true; m.frustumCulled = false; scene.add(m);
}
// Past any lip at the top, to where the run first heads down.
export function startOf(r) { let s = Math.min(4, r.length * .1); const y = q => { const p = pointOn(r, q); return G.heightBase(p.x, p.z); }; while (s < r.length * .5 && y(s) - y(s + 14) < .7) s += 3; return s < r.length * .5 ? s : Math.min(4, r.length * .1); }
export function pointOn(r, s) { s = Math.min(r.length, Math.max(0, s)); let i = 1; while (i < r.len.length - 1 && r.len[i] < s) i++; const a = r.pts[i - 1], b = r.pts[i], l = r.len[i] - r.len[i - 1] || 1, f = (s - r.len[i - 1]) / l; return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l }; }

// ---------- sky ----------
export const SKIES = {
  morning: { name: 'Early morning', az: 102, el: 13, sun: '#ffc592', si: 3.1, top: '#4d7db4', hor: '#f0cfae', hemi: ['#a9c3e6', '#c7b9b4', 1.25], fog: .00016, cloud: .28, snow: 0, ex: .95 },
  bluebird: { name: 'Bluebird', az: 148, el: 38, sun: '#fff3e0', si: 4.3, top: '#1c55a6', hor: '#a9cdee', hemi: ['#7fb0f2', '#b9cbe2', 1.15], fog: .000055, cloud: .12, snow: 0, ex: .84 },
  sunset: { name: 'Last light', az: 236, el: 11, sun: '#ff9a5c', si: 3.3, top: '#3b5590', hor: '#ffb58a', hemi: ['#93a2d6', '#c9a3a0', 1.2], fog: .00012, cloud: .45, snow: 0, ex: .95 },
  cloudy: { name: 'Overcast', az: 170, el: 40, sun: '#eef3fa', si: .85, top: '#8fa0b2', hor: '#ccd6df', hemi: ['#dbe5f0', '#c9d1da', 2.1], fog: .00022, cloud: 1, snow: 0, ex: .88 },
  storm: { name: 'Snowfall', az: 170, el: 40, sun: '#eef3fa', si: .45, top: '#a9b5c0', hor: '#ccd4dc', hemi: ['#dfe6ee', '#cfd6de', 2.2], fog: .0014, cloud: 1, snow: 1, ex: .86 },
};
export const sunDir = s => { const a = s.az * Math.PI / 180, e = s.el * Math.PI / 180; return V(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); };
export function makeSky() {
  const u = { top: { value: C(0) }, hor: { value: C(0) }, sun: { value: C(0) }, dir: { value: V(0, 1, 0) }, cloud: { value: 0 }, t: { value: 0 } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: u,
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*position*1000.,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 top,hor,sun,dir;uniform float cloud,t;
      float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*n(p);p=p*2.03+vec2(11.3,5.1);a*=.5;}return s;}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,top,pow(1.-pow(1.-y,2.6),.8));float s=max(dot(v,dir),0.);
        c+=sun*(pow(s,7.)*.16+pow(s,60.)*.22)*(1.-cloud*.8);c+=sun*smoothstep(.99955,.9998,s)*9.*step(cloud,.9);
        if(v.y>.015){vec2 p=v.xz/(v.y+.09)*1.05+t*.0025;float f=fb(p*vec2(1.,1.7)),g=fb(p*vec2(1.,1.7)+dir.xz*.13);float k=smoothstep(.72-cloud*.5,.98-cloud*.32,f);
          vec3 cl=mix(hor*.72+top*.12,vec3(1.)*.94*mix(vec3(1),sun,.5)+.05,clamp(.5+(f-g)*3.2,0.,1.));c=mix(c,cl,k*smoothstep(.015,.16,v.y)*(cloud>.9?.6:.85));}
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); m.frustumCulled = false; m.renderOrder = -10; m.u = u; return m;
}
