// Skis and poles that come off in a hard crash: they fly, slide and stick, and you collect them when you get up.
import { THREE, V, clamp, smooth } from './core.js';
import * as G from './terrain.js';
const n = V(), f = V(), u = V(), r = V(), t = V(), q1 = new THREE.Quaternion(), m1 = new THREE.Matrix4(), ONE = V(1, 1, 1), NAMES = ['left ski', 'right ski', 'left pole', 'right pole'];
export class Gear {
  constructor(scene, hero) { this.hero = hero; this.items = hero.pieces().map((g, i) => { g.visible = false; scene.add(g); return { g, i, ski: i < 2, on: true, p: V(), v: V(), w: V(), q: new THREE.Quaternion(), rest: 0, k: 0 }; }); this.busy = false; }
  get lost() { return this.items.filter(o => !o.on).length; }
  /** Where a piece belongs on the skier right now. */
  home(o, p, q) { const h = this.hero; h.group.updateMatrixWorld(); m1.multiplyMatrices(h.group.matrixWorld, h.rig.m[(o.ski ? 16 : 18) + o.i % 2]); m1.multiply(new THREE.Matrix4().makeTranslation(o.g.pivot.x, o.g.pivot.y, o.g.pivot.z)).decompose(p, q, r); }
  /** Bindings let go when the blow is hard enough; hands open a little later. */
  crash(b) {
    const h = b.hard, R = Math.random; for (const o of this.items) { if (!o.on || R() > (o.ski ? smooth(.30, .78, h) : smooth(.34, .86, h)) * 1.02) continue; this.home(o, o.p, o.q); o.on = false; o.rest = 0; o.k = 0; o.wait = 0; const s = b.fell || b.speed; o.v.copy(b.v).multiplyScalar(.7 + R() * .5).add(V((R() - .5) * s * .32, 1.2 + R() * (1.6 + s * .10), (R() - .5) * s * .32)); o.w.set((R() - .5) * 15, (R() - .5) * 11, (R() - .5) * 15).multiplyScalar(.4 + h * .7); o.stick = R(); o.p.y += .15; }
    this.show(); return this.lost;
  }
  show() { const g = this.hero.un.uGear.value; g.set(...this.items.map(o => o.on ? 1 : 0)); for (const o of this.items) o.g.visible = !o.on; }
  update(dt) {
    for (const o of this.items) { if (o.on) continue; if (o.k > 0) { this.fetch(o, dt); continue; } if (o.rest < 1) this.fly(o, Math.min(dt, .034)); o.g.position.copy(o.p); o.g.quaternion.copy(o.q); }
  }
  fly(o, dt) {
    const y = G.height(o.p.x, o.p.z); G.normal(o.p.x, o.p.z, n, .4); const A = G.snowAt(o.p.x, o.p.z, {}), deep = clamp(A.loose / .4); o.v.y -= 9.81 * dt; o.p.addScaledVector(o.v, dt); const w = o.w.length(); if (w > .001) o.q.premultiply(q1.setFromAxisAngle(t.copy(o.w).multiplyScalar(1 / w), w * dt)).normalize();
    const lift = o.ski ? .035 : .02, dip = deep * (o.ski ? .05 : .03); if (o.p.y > y + lift + .02) return; const vn = -o.v.dot(n); o.p.y = y + lift - dip * clamp(o.rest * 2); if (vn > 0) o.v.addScaledVector(n, vn * (vn > 1.5 ? 1.24 - deep * .2 : 1));
    // it lies down along the snow; now and then a ski digs in tail first and stays standing
    f.set(0, 0, -1).applyQuaternion(o.q); u.set(0, 1, 0).applyQuaternion(o.q); const flip = u.dot(n) < 0 ? -1 : 1; f.addScaledVector(n, -f.dot(n)); if (f.lengthSq() < .01) f.set(1, 0, 0).addScaledVector(n, -n.x); f.normalize(); if (o.ski && o.stick > .72 && deep > .25) f.multiplyScalar(.42).addScaledVector(n, .9).normalize(); t.crossVectors(f, n).normalize(); if (o.ski && o.stick > .72 && deep > .25) t.set(f.z, 0, -f.x).normalize(); u.crossVectors(t, f).multiplyScalar(flip); t.crossVectors(f, u); q1.setFromRotationMatrix(m1.makeBasis(t, u, r.copy(f).negate())); o.q.slerp(q1, 1 - Math.exp(-dt * 9)); o.w.multiplyScalar(Math.exp(-dt * 8));
    const s = o.v.length(), mu = (o.ski ? .26 + clamp(o.age = (o.age || 0) + dt, 0, 1.4) * .62 : .8) + deep * .6 + clamp(1 - n.y) * 1.2; /* ski brakes drop and bite */ if (s > 0) o.v.multiplyScalar(Math.max(0, s - 9.81 * mu * dt) / s); if (s < .45) o.rest += dt * 2.5;
  }
  /** Up again: one by one the pieces come back to where they belong. */
  gather() { let d = .25; for (const o of this.items.filter(q => !q.on).sort((a, b) => a.p.distanceTo(this.hero.group.position) - b.p.distanceTo(this.hero.group.position))) { o.k = 1e-6; o.wait = d; d += o.ski ? .42 : .24; o.from = o.p.clone(); o.fq = o.q.clone(); o.T = clamp(.40 + o.p.distanceTo(this.hero.group.position) * .012, .40, .85); } this.busy = this.lost > 0; }
  fetch(o, dt) { if (o.wait > 0) { o.wait -= dt; o.g.position.copy(o.p); o.g.quaternion.copy(o.q); return; } o.k += dt / o.T; const e = smooth(0, 1, o.k); this.home(o, t, q1); o.g.position.lerpVectors(o.from, t, e); o.g.position.y = Math.max(o.g.position.y + Math.sin(e * Math.PI) * .55, G.height(o.g.position.x, o.g.position.z) + .03); o.g.quaternion.slerpQuaternions(o.fq, q1, e); if (o.k >= 1) { o.on = true; o.k = 0; o.age = 0; this.show(); this.found = NAMES[o.i]; this.busy = this.lost > 0; } }
  /** Everything back at once, for a restart. */
  reset() { for (const o of this.items) { o.on = true; o.k = o.age = 0; } this.busy = false; this.show(); }
}
