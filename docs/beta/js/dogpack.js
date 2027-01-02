// The backpack a small dog rides in once you ski faster than it can run. It is worn on the chest bone and built in the coordinates of the resting skier.
import { THREE, V, C, clamp, damp, smooth, std } from './core.js';
const RIM = 1.30, FOOT = .90, MID = .282, GREY = C('#22272b'), DARK = C('#0c0d0e'), CLOTH = C('#b5552a'), FLAP = C('#8d3f1f'); let geo = null;
function build() {
  const P = [], col = [], ix = [], n = 28, loop = (y, sx, sz, c, z = MID) => { const at = P.length / 3; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, k = v => Math.sign(v) * Math.pow(Math.abs(v), .62); P.push(k(Math.cos(a)) * sx, y, z + k(Math.sin(a)) * sz); col.push(c.r, c.g, c.b); } return at; }, join = (a, b) => { for (let i = 0; i < n; i++) { const j = (i + 1) % n; ix.push(a + i, b + i, a + j, a + j, b + i, b + j); } };
  // the bag, from the bottom up: a dark base, cloth, a padded rim, then down into the dark inside
  let was = loop(FOOT, .075, .045, GREY); for (const [y, sx, sz, c] of [[FOOT + .012, .118, .078, GREY], [FOOT + .05, .142, .100, GREY], [FOOT + .085, .146, .104, GREY], [FOOT + .087, .148, .106, CLOTH], [1.05, .153, .111, CLOTH], [1.15, .154, .112, CLOTH], [1.235, .150, .110, CLOTH], [1.237, .152, .112, FLAP], [RIM - .016, .150, .110, FLAP], [RIM - .014, .158, .118, GREY], [RIM + .004, .160, .120, GREY], [RIM + .012, .150, .110, GREY], [RIM + .004, .138, .098, GREY], [RIM - .03, .132, .092, DARK]]) { const a = loop(y, sx, sz, c); join(was, a); was = a; }
  { const a = P.length / 3; P.push(0, RIM - .045, MID); col.push(DARK.r, DARK.g, DARK.b); for (let i = 0; i < n; i++) ix.push(was + i, a, was + (i + 1) % n); } { const a = P.length / 3; P.push(0, FOOT - .004, MID); col.push(GREY.r, GREY.g, GREY.b); for (let i = 0; i < n; i++) ix.push(i, i + 1 === n ? 0 : i + 1, a); }
  // a pocket on the outside, and two straps over the shoulders and back under the arms
  const box = (x0, x1, y0, y1, z0, z1, c) => { const a = P.length / 3; for (const [x, y, z] of [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0 * .9, y0 + .012, z1], [x1 * .9, y0 + .012, z1], [x1 * .9, y1 - .012, z1], [x0 * .9, y1 - .012, z1]]) { P.push(x, y, z); col.push(c.r, c.g, c.b); } for (const [p, q, r, s] of [[4, 5, 6, 7], [0, 4, 7, 3], [5, 1, 2, 6], [3, 7, 6, 2], [0, 1, 5, 4]]) ix.push(a + p, a + q, a + r, a + p, a + r, a + s); }; box(-.095, .095, .985, 1.145, .385, .415, FLAP); box(-.095, .095, 1.135, 1.160, .385, .421, GREY);
  for (const g of [-1, 1]) { const L = [[.088, 1.27, .178], [.095, 1.36, .196], [.100, 1.43, .186], [.103, 1.492, .122], [.104, 1.538, .060], [.104, 1.538, -.012], [.104, 1.490, -.084], [.107, 1.425, -.126], [.115, 1.35, -.150], [.126, 1.25, -.158], [.142, 1.15, -.156], [.168, 1.06, -.136], [.203, 1.02, -.060], [.210, 1.01, .030], [.182, 1.00, .130], [.130, .99, .188]].map(p => V(p[0] * g, p[1], p[2])), curve = new THREE.CatmullRomCurve3(L), m = 44; let row = -1; for (let i = 0; i <= m; i++) { const p = curve.getPoint(i / m), t = curve.getTangent(i / m), out = V(p.x * .55, 0, p.z - .01).normalize(); if (p.y > 1.45) out.lerp(V(0, 1, 0), smooth(1.45, 1.53, p.y)).normalize(); const s = V().crossVectors(t, out).normalize(), w = i > 30 ? .011 : .020, a = P.length / 3; for (const [u, k] of [[-w, 0], [-w * .9, .009], [w * .9, .009], [w, 0]]) { P.push(p.x + s.x * u + out.x * k, p.y + s.y * u + out.y * k, p.z + s.z * u + out.z * k); col.push(GREY.r, GREY.g, GREY.b); } if (row >= 0) for (const j of [0, 1, 2, 3]) { const q = (j + 1) % 4; ix.push(row + j, a + j, row + q, row + q, a + j, a + q); } row = a; } }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); G.setIndex(ix); G.computeVertexNormals(); G.boundingSphere = new THREE.Sphere(V(0, 1.2, .1), .6); return G;
}
/** Leave out everything of the dog that is down inside the bag: one plane, in the dog's own frame. */
/** How fast this kind runs when it sinks in this deep (sink and its own height H in metres). */
export const pace = (K, sink, H) => K.top * (1 - .42 * clamp(sink / (H * .8)));
export function clipped(fig) {
  const u = { value: new THREE.Vector4(0, 0, 0, 1) }, cut = (m, own) => { const old = m.onBeforeCompile; m.onBeforeCompile = s => { if (!own) old(s); s.uniforms.uClip = u; s.vertexShader = s.vertexShader.replace('void main() {', 'varying float vClip;uniform vec4 uClip;\nvoid main() {').replace('#include <project_vertex>', 'vClip=dot(uClip.xyz,transformed)+uClip.w;\n#include <project_vertex>'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vClip;\nvoid main() {\nif(vClip<0.)discard;'); }; const key = m.customProgramCacheKey.bind(m); m.customProgramCacheKey = () => key() + 'clip'; }; cut(fig.mesh.material); cut(fig.hair.material);
  const d = fig.mesh.customDepthMaterial; d.uniforms.uClip = u; d.vertexShader = d.vertexShader.replace('void main(){gl_Position=projectionMatrix*modelViewMatrix*(skinM()*vec4(position,1.));}', 'varying float vClip;uniform vec4 uClip;void main(){vec4 q=skinM()*vec4(position,1.);vClip=dot(uClip.xyz,q.xyz)+uClip.w;gl_Position=projectionMatrix*modelViewMatrix*q;}'); d.fragmentShader = d.fragmentShader.replace('void main(){', 'varying float vClip;void main(){if(vClip<0.)discard;'); return u;
}
const M = new THREE.Matrix4(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), s1 = V(), at = V(), YA = V(0, 1, 0);
export class Pack {
  constructor(X, dog) { this.X = X; this.dog = dog; geo ??= build(); this.mesh = new THREE.Mesh(geo, std({ roughness: .78, vertexColors: true })); this.mesh.matrixAutoUpdate = false; this.mesh.castShadow = this.mesh.receiveShadow = true; X.scene.add(this.mesh); this.clip = clipped(dog.fig); this.in = false; this.up = 0; this.slow = 0; this.yaw = 2.5; this.fast = 0; this.jump = null; this.at = { loose: 0, cat: 0, ice: 0, wet: 0, scour: 0 }; }
  /** Worn all the time; true while the dog is in it. */
  update(dt, o) {
    const d = this.dog, X = this.X, A = X.G.snowAt(o.p.x, o.p.z, this.at), top = pace(d.K, Math.min(A.loose * .85 * (1 - A.wet * .35), d.D.H * 1.2), d.D.H); /* how fast it could run in this snow */ if (!o.back) return false; o.back(M); this.mesh.matrix.copy(M); this.mesh.matrixWorldNeedsUpdate = true; const far = X.cam().position.distanceTo(o.p); this.mesh.visible = far < 260 && !o.lead && !o.ride; /* off your back while you sit on a chair */ const lon = (d.p.x - o.p.x) * Math.sin(o.h) - (d.p.z - o.p.z) * Math.cos(o.h);
    if (!this.in) {
      if (d.K.cat) {
        // A cat gets a visible hop into the pack instead of the corgi's out-of-sight transition.
        this.fast = !o.ride && !o.down && !d.lost && o.speed > top * 1.08 ? this.fast + dt : 0;
        if (this.fast < .32 || d.air || d.tum) return false;
        const gap = Math.hypot(d.p.x-o.p.x,d.p.z-o.p.z);
        if (gap > 5 && d.seen(d.p.x,d.y,d.p.z)) return false;
        if (gap <= 5) this.jump = { offset: d.fig.group.position.clone().sub(o.p), q: d.fig.group.quaternion.clone(), age: 0 };
      } else if (o.ride || o.down || o.speed < top * 1.02 || lon > -2.5 || d.lost || d.seen(d.p.x, d.y, d.p.z)) return false;
      this.in = true; this.up = this.slow = 0;
    }
    this.slow = o.speed < top * .62 ? this.slow + dt : 0; if (o.ride || (d.K.cat && d.lost) || d.owner.distanceTo(o.p) > 7 + o.speed * dt * 4) { this.leave(); d.lost = true; return false; } d.owner.copy(o.p); const out = o.down || this.slow > 1.1; this.up = clamp(this.up + (out ? -dt / .22 : dt / .6)); if (out && this.up <= 0) { this.hop(o); return false; }
    // sitting in the bag, turned half backwards: nose over the side, paws on the rim
    d.mode = 'chair'; d.tum = 0; d.sit = 1; d.sp = d.w = d.bs = d.dy = d.th = d.skid = d.deep = d.fast = d.air = 0; d.warm *= Math.exp(-dt * .05); d.t += dt; this.yaw += (2.55 + Math.sin(d.t * .23) * .5 - this.yaw) * damp(1, dt); M.decompose(at, q0, s1); const e = q1.setFromAxisAngle(YA, this.yaw), J = d.D.joints, sit = d.seat; q0.multiply(e); d.h = Math.atan2(Math.sin(o.h - this.yaw), Math.cos(o.h - this.yaw)); d.p.copy(o.p); d.y = o.p.y; d.pose(dt, o, null, 0);
    const c = d.bones.pos.chest || (d.bones.pos.chest = V()); c.copy(J.chest).applyMatrix4(d.fig.m[2]); c.z += (s1.copy(J.armL).applyMatrix4(d.fig.m[12]).z - c.z) * .85; /* the deepest part of its chest in the middle of the bag */ const lift = RIM + .055 * d.D.U / .5 + (smooth(0, 1, this.up) - 1) * .42 - c.y, g = d.fig.group; at.set(-c.x, lift, -c.z).applyQuaternion(e).add(s1.set(0, 0, MID + .012)).applyMatrix4(M); const P = d.P, u = s1.set(0, 1, 0).applyQuaternion(q2.copy(q0).invert()), rim = RIM + .016 - lift, dx = Math.sin(this.yaw) / .158, dz = Math.cos(this.yaw) / .118, r = 1 / Math.hypot(dx, dz); // your back leans: it keeps its head level, and holds on to the rim
    P.look[1] = clamp(P.look[1] + Math.atan2(u.z, u.y) * .85, -1, .9); P.tilt += clamp(-Math.atan2(u.x, u.y), -.5, .5) * .7; for (const i of [0, 1]) { const f = P.f[i]; f.x = c.x + (i ? 1 : -1) * .052; f.y = rim + d.bones.legs[i].d.y; f.z = c.z - r - .010; f.a = -.35; f.t = .25; } P.reach = true; d.bones.solve(P); P.reach = false; g.position.copy(at); g.quaternion.copy(q0); this.clip.value.set(0, 1, 0, -(RIM - .032 - lift));
    if (this.jump) {
      const j=this.jump; j.age += dt;
      const t=clamp(j.age/.48), f=smooth(0,1,t);
      g.position.lerp(s1.copy(o.p).add(j.offset),1-f); g.position.y += Math.sin(Math.PI*t)*.45;
      g.quaternion.slerp(j.q,1-f);
      if(t<.86) this.clip.value.set(0,0,0,1);
      if(t>=1) this.jump=null;
    }
    d.show(dt, o); return true;
  }
  leave() { this.in = false; this.up = 0; this.fast = 0; this.jump = null; this.clip.value.set(0, 0, 0, 1); }
  /** Down it jumps, behind you, and runs along. */
  hop(o) { const d = this.dog, s = Math.sin(o.h), c = -Math.cos(o.h); this.leave(); d.p.set(o.p.x - s * .62 - c * .45 * d.side, 0, o.p.z - c * .62 + s * .45 * d.side); d.y = d.p.y = o.p.y + 1.0; d.h = o.h; d.sp = Math.min(d.K.top, o.speed * .85); d.vy = .9; d.air = 1; d.sit = 0; d.settle = 2; d.hist.length = 0; d.still = 0; }
  remove() { this.X.scene.remove(this.mesh); this.mesh.material.dispose(); }
}
