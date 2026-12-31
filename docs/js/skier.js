// The jointed skier, the snow thrown by the skis, and the tracks left behind.
import * as THREE from 'three';
import * as G from './terrain.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), tmp = V(), tq = new THREE.Quaternion();
const std = (c, r = .8, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const lathe = pts => { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 14); return g; };
const LIMB = lathe([[0, -.09], [.6, -.06], [.95, .04], [1, .2], [.95, .5], [.82, .85], [.7, .98], [.45, 1.05], [0, 1.08]]);
const ROD = new THREE.CylinderGeometry(1, 1, 1, 8).translate(0, .5, 0), BALL = new THREE.SphereGeometry(1, 20, 14), BOX = new THREE.BoxGeometry(1, 1, 1);
const TORSO = lathe([[0, -.06], [.155, -.05], [.185, .02], [.178, .12], [.17, .22], [.19, .34], [.205, .42], [.19, .49], [.12, .545], [.07, .57], [0, .58]]);
function skiGeo() { // sidecut, tip and tail rocker
  const p = [], ix = [], n = 26; for (let i = 0; i <= n; i++) { const f = i / n, z = -(f - .46) * 1.78, w = (.048 + .018 * Math.abs(f - .45) * 2) * (f > .93 ? Math.sqrt(Math.max(.02, 1 - ((f - .93) / .07) ** 2)) : 1), y = f > .84 ? ((f - .84) / .16) ** 2 * .13 : f < .06 ? ((.06 - f) / .06) ** 2 * .025 : 0; for (const [x, h] of [[-w, 0], [w, 0], [w, .02], [-w, .02]]) p.push(x, y + h, z); if (i < n) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + (k + 1) % 4; ix.push(a, a + 4, b, b, a + 4, b + 4); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const q = g.toNonIndexed(); q.computeVertexNormals(); return q;
}
const SKI = skiGeo();
export class Skier {
  constructor(scene, o = {}) {
    const c = { jacket: '#e8b52a', trim: '#1d4a3a', pants: '#1f2a30', helmet: '#f3f1ea', ski: '#d4472b', ...o }, g = this.group = new THREE.Group(); scene.add(g); this.parts = [];
    const add = (geo, mat, hide) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = !o.npc; g.add(m); if (hide) this.parts.push(m); return m; };
    const J = std(c.jacket, .72), Tm = std(c.trim, .72), P = std(c.pants, .85), K = std('#1b1e21', .5), B = std('#e9e7e2', .45), Gv = std('#26292c', .8), Mt = std('#b9c0c4', .3, .8);
    this.leg = [0, 1].map(() => ({ thigh: add(LIMB, P, 1), shin: add(LIMB, P, 1), boot: add(BOX, B), cuff: add(LIMB, B), ski: add(SKI, std(c.ski, .32, .1)), bind: add(BOX, K), stripe: add(BOX, std('#f4f1e8', .4)) }));
    this.arm = [0, 1].map(() => ({ up: add(LIMB, J), low: add(LIMB, Tm), hand: add(BALL, Gv), pole: add(ROD, Mt), grip: add(ROD, K), basket: add(ROD, K) }));
    this.torso = add(TORSO, J, 1); this.hem = add(TORSO, Tm, 1); this.band = add(TORSO, Tm, 1); this.pack = add(BOX, K, 1); this.pack.visible = !o.npc;
    this.head = new THREE.Group(); g.add(this.head); this.parts.push(this.head); const h = (geo, mat, s, p) => { const m = new THREE.Mesh(geo, mat); m.scale.set(...s); m.position.set(...p); m.castShadow = true; this.head.add(m); return m; };
    h(BALL, std(c.helmet, .35), [.135, .145, .155], [0, .05, .01]); h(BALL, K, [.115, .1, .125], [0, -.045, -.01]); h(BALL, std('#d87a2b', .12, .6), [.112, .055, .06], [0, .012, -.115]); h(BOX, K, [.275, .035, .2], [0, .015, .02]); h(BALL, Tm, [.09, .07, .1], [0, -.12, 0]);
    this.s = { c: 0, e: 0, t: 0, plant: 0, side: 1 };
  }
  // pose: crouch, edge (-1..1, + is a right turn), tuck, plant (0..1 push), air, lean (radians), sink
  pose(p, dt) {
    const s = this.s, k = r => 1 - Math.exp(-dt * r); s.c += (p.crouch - s.c) * k(9); s.e += (p.edge - s.e) * k(11); s.t += (p.tuck - s.t) * k(5); s.lean = (s.lean || 0) + (p.lean - (s.lean || 0)) * k(9);
    const { c, e, t } = s, side = Math.sign(e) || 1, ae = Math.abs(e), hip = V(-e * .06, .93 - .3 * c - .05 * ae, .1 * c + .16 * t + .02), pitch = .22 + .38 * c + .75 * t + (p.plant ? .35 * Math.sin(p.plant * Math.PI) : 0), roll = -e * .16;
    this.leg.forEach((L, i) => {
      const q = i ? 1 : -1, inside = q === side, f = V(q * (.115 + .035 * ae), p.air ? .03 : 0, (inside ? -.1 : .05) * ae), ank = V(f.x, f.y + .16, f.z + .02), h = V(hip.x + q * .1, hip.y, hip.z), kn = knee(ank, h, .43, .45, V(e * .35, .05, -1));
      place(L.shin, V(f.x, f.y + .3, f.z - .03), kn, .078); place(L.thigh, kn, h, .1); L.cuff.scale.set(.082, 1, .092); place(L.cuff, ank, V().lerpVectors(ank, kn, .55), .08);
      L.boot.position.set(f.x, f.y + .1, f.z - .02); L.boot.scale.set(.105, .13, .31); const slip = q * .02; L.ski.position.copy(f).setY(f.y + .015); L.ski.rotation.set(p.air ? .1 : 0, slip, -e * .25); L.bind.position.set(f.x, f.y + .042, f.z); L.bind.scale.set(.075, .035, .5); L.boot.rotation.z = L.bind.rotation.z = -e * .25;
      L.stripe.position.set(f.x, f.y + .037, f.z - .5); L.stripe.scale.set(.03, .004, .5); L.stripe.rotation.z = -e * .25;
    });
    const Q = tq.setFromEuler(new THREE.Euler(-pitch, 0, roll, 'YXZ')).clone(); for (const m of [this.torso, this.hem, this.band]) { m.position.copy(hip); m.quaternion.copy(Q); }
    this.torso.scale.set(1.12, 1, .82); this.hem.scale.set(1.16, .28, .87); this.hem.position.add(V(0, -.05, 0).applyQuaternion(Q)); this.band.scale.set(1.145, .1, .845); this.band.position.add(V(0, .33, 0).applyQuaternion(Q));
    this.pack.position.copy(hip).add(V(0, .3, .19).applyQuaternion(Q)); this.pack.quaternion.copy(Q); this.pack.scale.set(.25, .36, .12);
    const at = (x, y, z) => V(x, y, z).applyQuaternion(Q).add(hip); this.head.position.copy(at(0, .7, -.03)); this.head.rotation.set(-.1 - t * .1, -e * .25, -roll * .4);
    this.arm.forEach((A, i) => {
      const q = i ? 1 : -1, sh = at(q * .2, .47, 0), pl = p.plant ? Math.sin(p.plant * Math.PI) : 0, reach = V(q * (.36 - .25 * t + .06 * ae), .82 - .2 * c + .3 * t * .35, -.42 - .12 * t + .75 * pl), bal = Math.sin((p.time || 0) * 1.7 + i * 2) * .02; reach.y += bal + (q === -side ? .05 : -.05) * ae + (p.air ? .1 : 0) - pl * .12;
      const el = knee(sh, reach, .29, .28, V(q * .7, -.6, .35)); place(A.up, sh, el, .066); place(A.low, el, reach, .054); A.hand.position.copy(reach); A.hand.scale.set(.052, .058, .062);
      const dir = V(q * .1, -1, .28 + .95 * t + .55 * c * (1 - pl) - .3 * pl).normalize(), tip = reach.clone().addScaledVector(dir, 1.06); if (t < .3 && tip.y < 0) tip.y = 0; place(A.pole, reach, tip, .0085, 1); place(A.grip, reach.clone().addScaledVector(dir, -.07), reach.clone().addScaledVector(dir, .08), .017, 1); const b = V().lerpVectors(reach, tip, .94); place(A.basket, b, b.clone().addScaledVector(dir, .012), .045, 1);
    });
  }
  firstPerson(on) { this.parts.forEach(m => m.visible = !on || (m === this.pack && false)); if (!on) this.pack.visible = true; this.arm.forEach(a => a.up.visible = !on); }
}
function place(m, a, b, r, rod) { tmp.subVectors(b, a); const L = tmp.length() || 1e-4; m.position.copy(a); m.quaternion.setFromUnitVectors(UP, tmp.divideScalar(L)); m.scale.set(r, L, r); }
function knee(a, b, l1, l2, hint) { const d = V().subVectors(b, a), L = Math.min(d.length(), l1 + l2 - .004); d.normalize(); const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); hint.addScaledVector(d, -hint.dot(d)).normalize(); return a.clone().addScaledVector(d, x).addScaledVector(hint, h); }

export class Spray {
  constructor(scene, n = 1800) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.a = new Float32Array(n * 2); this.l = new Float32Array(n); this.m = new Float32Array(n);
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('a', new THREE.BufferAttribute(this.a, 2));
    this.u = { col: { value: new THREE.Color(1, 1, 1) }, px: { value: 900 } };
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: 'attribute vec2 a;varying float o;uniform float px;void main(){vec4 q=modelViewMatrix*vec4(position,1.);o=a.y*smoothstep(.5,1.6,-q.z);gl_Position=projectionMatrix*q;gl_PointSize=min(a.x*px/max(.3,-q.z),160.);}', fragmentShader: 'varying float o;uniform vec3 col;void main(){float d=length(gl_PointCoord-.5)*2.;float k=smoothstep(1.,.1,d)*o;if(k<.004)discard;gl_FragColor=vec4(col,k);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; m.renderOrder = 5; scene.add(m);
  }
  emit(x, y, z, vx, vy, vz, mist) { const i = this.i = (this.i + 1) % this.n; this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.l[i] = 1; this.m[i] = mist; }
  update(dt) {
    for (let i = 0; i < this.n; i++) { if (this.l[i] <= 0) { this.a[i * 2 + 1] = 0; continue; } const k = i * 3, mist = this.m[i], dr = Math.exp(-dt * (mist ? 3.2 : 1.1)); this.l[i] -= dt / (mist ? 1.5 : .8); this.v[k] *= dr; this.v[k + 1] = this.v[k + 1] * dr - (mist ? .9 : 8.5) * dt; this.v[k + 2] *= dr; for (let q = 0; q < 3; q++) this.p[k + q] += this.v[k + q] * dt; const l = Math.max(0, this.l[i]); this.a[i * 2] = mist ? .35 + (1 - l) * 1.5 : .045 + .05 * (i % 3); this.a[i * 2 + 1] = mist ? l * l * .2 : Math.min(1, l * 2.5) * .9; }
    this.g.attributes.position.needsUpdate = this.g.attributes.a.needsUpdate = true;
  }
}
export class Tracks { // two ribbons, longest-ago overwritten first
  constructor(scene, n = 1400) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 12); const ix = []; for (let i = 0; i < n; i++) { const a = i * 4; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    this.g = new THREE.BufferGeometry(); this.g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); this.g.setIndex(ix); this.last = [null, null];
    this.m = new THREE.Mesh(this.g, new THREE.MeshBasicMaterial({ color: '#6f8db5', transparent: true, opacity: .34, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); this.m.frustumCulled = false; scene.add(this.m);
  }
  cut() { this.last = [null, null]; }
  add(k, x, z, rx, rz, w) { const L = this.last[k], y = (a, b) => G.height(a, b) + .025, q = [x - rx * w, 0, z - rz * w, x + rx * w, 0, z + rz * w]; if (L && Math.hypot(x - L.x, z - L.z) < .3) return; q[1] = y(q[0], q[2]); q[4] = y(q[3], q[5]); if (L && Math.hypot(x - L.x, z - L.z) < 4) { this.p.set([...L.q, ...q], this.i * 12); this.i = (this.i + 1) % this.n; this.g.attributes.position.needsUpdate = true; } this.last[k] = { x, z, q }; }
}
export class Flakes {
  constructor(scene, n = 7000) {
    const p = new Float32Array(n * 3).map(() => Math.random()), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); this.u = { o: { value: V() }, t: { value: 0 }, v: { value: V() }, px: { value: 900 } };
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: 'uniform vec3 o,v;uniform float t,px;varying float k;void main(){vec3 b=vec3(36.,24.,36.),q=position*b+vec3(sin(t*.7+position.y*20.)*.5+t*2.,-t*(1.6+position.x),t*.7+cos(t*.6+position.x*30.)*.5);q=o+mod(q-o+b*.5,b)-b*.5;vec4 e=modelViewMatrix*vec4(q,1.);k=smoothstep(18.,9.,-e.z)*smoothstep(.4,1.4,-e.z);gl_Position=projectionMatrix*e;gl_PointSize=clamp(.045*px/-e.z,1.,14.);}', fragmentShader: 'varying float k;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(1.,1.,1.,smoothstep(1.,.2,d)*k*.85);}' })); this.m.frustumCulled = false; this.m.renderOrder = 6; scene.add(this.m);
  }
}
