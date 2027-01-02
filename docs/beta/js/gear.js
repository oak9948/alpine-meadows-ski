// Skis and poles released in a fall. The pivot is near the centre of each loose piece.
import { THREE, V, clamp, smooth } from './core.js';
import * as G from './terrain.js';
const n = V(), f = V(), u = V(), t = V(), q1 = new THREE.Quaternion(), m1 = new THREE.Matrix4();
// Underside, upturned ends and bindings, relative to the pivot in Skier.pieces().
// The pole runs along local Y. Its basket holds the shaft off the ground.
const ski = [[0, -.014, 0], [0, -.014, .73], [0, -.014, -.56], [0, .016, .86], [0, .12, -.90], [0, .045, -.20], [0, .066, .21]];
const pole = [[0, .56, 0, .016], [0, 0, 0, .008], [0, -.53, 0, .046], [0, -.605, 0, .004]];

function clearance(o, wide) {
  let gap = Infinity;
  for (const [x, y, z, radius = 0] of o.ski ? ski : pole) {
    t.set(x, y, wide && o.ski ? z * 1.05 : z).applyQuaternion(o.q).add(o.p);
    gap = Math.min(gap, t.y - radius - G.height(t.x, t.z));
  }
  return gap;
}

export class Gear {
  constructor(scene, hero) {
    this.hero = hero;
    this.items = hero.pieces().map((g, i) => {
      g.visible = false; scene.add(g);
      return { g, i, ski: i < 2, on: true, p: V(), v: V(), w: V(), q: new THREE.Quaternion(), rest: 0, age: 0 };
    });
    this.busy = false; this.fade = 0;
  }
  get lost() { return this.items.filter(o => !o.on).length; }
  home(o, p, q) {
    const h = this.hero; h.group.updateMatrixWorld();
    m1.multiplyMatrices(h.group.matrixWorld, h.rig.m[(o.ski ? 16 : 18) + o.i % 2]);
    p.copy(o.g.pivot).applyMatrix4(m1); q.setFromRotationMatrix(m1);
  }
  crash(b) {
    const h = b.hard, R = Math.random;
    for (const o of this.items) {
      if (!o.on || R() > (o.ski ? smooth(.30, .78, h) : smooth(.34, .86, h)) * 1.02) continue;
      this.home(o, o.p, o.q); o.on = false; o.rest = o.age = 0;
      const s = b.fell || b.speed;
      o.v.copy(b.v).multiplyScalar(.7 + R() * .5).add(V((R() - .5) * s * .32, 1.2 + R() * (1.6 + s * .10), (R() - .5) * s * .32));
      o.w.set((R() - .5) * 15, (R() - .5) * 11, (R() - .5) * 15).multiplyScalar(.4 + h * .7);
    }
    this.show(); return this.lost;
  }
  show() { this.hero.un.uGear.value.set(...this.items.map(o => o.on ? 1 : 0)); for (const o of this.items) o.g.visible = !o.on; }
  update(dt) {
    for (const o of this.items) {
      if (o.on) continue;
      const steps = Math.ceil(dt * 120);
      for (let k = 0; k < steps && o.rest < .45; k++) this.fly(o, dt / steps);
      o.g.position.copy(o.p); o.g.quaternion.copy(o.q);
    }
    if (!this.busy) return;
    // A brief cut stands in for walking back to the equipment and clipping in.
    // Leave the loose pieces on the snow until the picture is fully dark.
    this.elapsed += dt;
    this.fade = smooth(.64, .86, this.elapsed) * (1 - smooth(1, 1.27, this.elapsed));
    if (this.elapsed >= .86 && this.lost) {
      for (const o of this.items) o.on = true;
      this.show(); this.found = true;
    }
    if (this.elapsed >= 1.27) this.busy = false;
  }
  fly(o, dt) {
    o.v.y -= 9.81 * dt; o.p.addScaledVector(o.v, dt);
    const w = o.w.length();
    if (w > .001) o.q.premultiply(q1.setFromAxisAngle(t.copy(o.w).multiplyScalar(1 / w), w * dt)).normalize();
    const wide = this.hero.un.uWide.value, gap = clearance(o, wide);
    if (gap > .002) { o.rest = 0; return; }
    G.normal(o.p.x, o.p.z, n, .4);
    const deep = clamp(G.snowAt(o.p.x, o.p.z, {}).loose / .4), vn = -o.v.dot(n);
    if (vn > 0) o.v.addScaledVector(n, vn * (vn > 1.5 ? 1.24 - deep * .2 : 1));
    // Rotate toward the slope about the point of contact. A ski can land either way up.
    u.set(0, 1, 0).applyQuaternion(o.q);
    if (o.ski) {
      f.copy(n).multiplyScalar(u.dot(n) < 0 ? -1 : 1);
    } else {
      f.copy(u).projectOnPlane(n);
      if (f.lengthSq() < .001) f.set(1, 0, 0).projectOnPlane(n);
      f.normalize();
    }
    q1.setFromUnitVectors(u, f).multiply(o.q);
    o.q.slerp(q1, 1 - Math.exp(-dt * 12)); o.w.multiplyScalar(Math.exp(-dt * 10));
    // Re-evaluate both ends after rotation, including on uneven snow.
    const dip = deep * (o.ski ? .04 : .022);
    o.p.y -= clearance(o, wide) + dip;
    o.age += dt;
    const s = o.v.length(), mu = (o.ski ? .26 + Math.min(o.age, 1.4) * .62 : .8) + deep * .6 + clamp(1 - n.y) * 1.2;
    if (s > 0) o.v.multiplyScalar(Math.max(0, s - 9.81 * mu * dt) / s);
    o.rest = s < .45 ? o.rest + dt : 0;
  }
  gather() { this.elapsed = 0; this.busy = this.lost > 0; }
  reset() { for (const o of this.items) o.on = true; this.busy = this.found = false; this.fade = 0; this.show(); }
}
