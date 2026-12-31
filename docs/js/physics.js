// Skiing, at a fixed 120 steps a second. No drawing in here, so it can be run on its own.
import * as THREE from 'three';
import * as G from './terrain.js';
export const DT = 1 / 120;
export const SNOWS = {
  packed: { name: 'Packed powder', grip: 1, glide: .036, soft: 0, brake: 1 }, powder: { name: 'Deep powder', grip: .8, glide: .056, soft: 1, brake: .9 },
  wet: { name: 'Heavy, wet snow', grip: .92, glide: .074, soft: .5, brake: 1.05 }, icy: { name: 'Firm, some ice', grip: .9, glide: .03, soft: 0, brake: .85 },
};
const g0 = 9.81, n = new THREE.Vector3(), f = new THREE.Vector3(), r = new THREE.Vector3(), a = new THREE.Vector3(), toward = (x, t, d) => x < t ? Math.min(t, x + d) : Math.max(t, x - d);
export class Body {
  constructor(hit) { this.hit = hit; this.p = new THREE.Vector3(); this.v = new THREE.Vector3(); this.n = new THREE.Vector3(0, 1, 0); this.snow = SNOWS.packed; this.place(0, 0, 0); }
  place(x, z, h) { this.p.set(x, G.height(x, z), z); this.v.set(0, 0, 0); this.h = h; this.steer = this.edge = this.slip = this.brake = 0; this.air = false; this.airT = 0; this.down = 0; this.plant = 0; this.load = 1; this.crouch = 0; this.jumpHeld = 0; this.falls ??= 0; this.speed = 0; G.normal(x, z, this.n, .6); this.safe = [x, z, h]; this.since = 0; }
  fall(why) { if (this.down > 0) return; this.down = 2.6; this.falls++; this.why = why; this.event = 'fall'; }
  step(inp) { // steer -1..1, brake 0..1, push, jump
    const d = DT, p = this.p, v = this.v, S = this.snow; this.speed = v.length();
    if (this.down > 0) {
      this.down -= d; const y = G.height(p.x, p.z); G.normal(p.x, p.z, n, .6); this.n.lerp(n, .1);
      if (p.y > y + .05) v.y -= g0 * d; else { p.y = y; const vn = v.dot(n); v.addScaledVector(n, -vn); a.set(0, -g0, 0).addScaledVector(n, g0 * n.y); v.addScaledVector(a, d); const s = v.length(); v.multiplyScalar(Math.max(0, s - g0 * .75 * n.y * d) / (s || 1)); }
      p.addScaledVector(v, d); this.collide(true); if (this.down <= 0) this.recover(); return;
    }
    this.steer = toward(this.steer, inp.steer, d * (Math.abs(inp.steer) > .01 ? 1 / .5 * (Math.sign(inp.steer) !== Math.sign(this.steer) ? 2.6 : 1.5) : 1 / .21));
    this.edge += (this.steer - this.edge) * (1 - Math.exp(-d / .11)); this.brake = toward(this.brake, inp.brake, d * 5);
    const gr = G.maskAt(0, p.x, p.z), rock = G.maskAt(3, p.x, p.z) * (1 - S.soft * .6), ice = S === SNOWS.icy ? this.iceAt(p.x, p.z) : 0; this.groomed = gr; this.rock = rock; this.ice = ice;
    const grip = (S.grip + gr * .1) * (1 - ice * .62), y = G.height(p.x, p.z);
    if (this.air) {
      v.y -= g0 * d; v.multiplyScalar(1 - .003 * this.speed * d); this.h += this.edge * 1.6 * d; this.airT += d; p.addScaledVector(v, d);
      const yy = G.height(p.x, p.z);
      if (p.y <= yy) { G.normal(p.x, p.z, n); const vn = -v.dot(n), sin = Math.sin(this.h), cos = -Math.cos(this.h), along = Math.hypot(v.x, v.z) > 3 ? (v.x * sin + v.z * cos) / Math.hypot(v.x, v.z) : 1; p.y = yy; this.air = false; this.land = Math.min(1, vn / 7); this.event = 'land'; v.addScaledVector(n, vn); if (vn > 11.5 + S.soft * 3) this.fall('Landed too hard'); else if (along < .35 && this.speed > 6) this.fall('Landed sideways'); }
      this.collide(); return;
    }
    G.normal(p.x, p.z, n, .55); this.n.lerp(n, .25).normalize();
    f.set(Math.sin(this.h), 0, -Math.cos(this.h)); f.addScaledVector(n, -f.dot(n)).normalize(); r.crossVectors(f, n).normalize();
    v.addScaledVector(n, -v.dot(n)); a.set(0, -g0, 0).addScaledVector(n, g0 * n.y); v.addScaledVector(a, d);
    let vf = v.dot(f), vl = v.dot(r); const sp = Math.abs(vf), ab = Math.abs(this.edge);
    // Turning: radius closes from 75 m to 11 m with edge angle, held back by grip; at a walk you simply step round.
    const R = 75 + (11 - 75) * Math.pow(ab, .55), hold = 8.6 * grip * (1 + .2 * this.load), carve = Math.min(sp / R, hold / Math.max(sp, 1)), pivot = 1.5 * Math.exp(-sp / 5) * ab;
    const yaw = Math.sign(this.edge) * (carve * (ab > .02 ? 1 : 0) + pivot) * (1 - S.soft * .12) * (vf < -.5 ? -1 : 1); this.h += yaw * d;
    if (vf < -.9 && !this.backing) this.h += (this.edge < 0 || (Math.abs(this.edge) < .1 && vl < 0) ? -1 : 1) * Math.min(3.2, -vf * 1.6) * d;   // sliding backwards: swing the tips round
    this.lat = yaw * sp; // sideways slip is scrubbed by the edges
    const cs = Math.cos(yaw * d), sn = Math.sin(yaw * d), side = Math.max(0, 1 - this.brake * .55); f.set(Math.sin(this.h), 0, -Math.cos(this.h)); f.addScaledVector(n, -f.dot(n)).normalize(); r.crossVectors(f, n).normalize(); vf = v.dot(f); vl = v.dot(r);
    const scrub = hold * d * side; const kept = toward(vl, 0, scrub), carved = ab > .05 ? (vl * vl - kept * kept) * Math.min(.96, .82 + .14 * grip) : 0; vl = kept; vf = Math.sign(vf) * Math.sqrt(vf * vf + carved); /* the turn keeps energy, never adds it */ this.slip = Math.abs(vl);
    const tuck = inp.push && sp > 5 ? 1 : 0; this.tuck = tuck; this.crouch = tuck ? .8 : .25 + ab * .35 + this.brake * .35 + inp.jump * .5;
    let drag = S.glide * g0 * n.y * (1 + S.soft * (1 - gr) * Math.exp(-sp / 7) * 1.1) + (tuck ? .0031 : .0052) * sp * sp + ab * ab * .55 + this.brake * 7.6 * S.brake * (1 - ice * .7) + (rock > .5 && gr < .1 ? 5.5 : 0);
    if (inp.brake && !this.wasBrake && sp < .6) this.backing = true; if (!inp.brake) this.backing = false; this.wasBrake = !!inp.brake;
    if (this.backing) { drag -= this.brake * 7.6 * S.brake; vf = Math.max(vf - 2.2 * d, -1.8); } else vf = toward(vf, 0, drag * d);
    if (inp.push && sp < 5 && this.plant <= 0) { this.plant = 1; this.event = 'plant'; } if (this.plant > 0) { if (this.plant > .35 && vf < 5.5) vf += 6 * d; this.plant -= d / .85; }
    if (sp < .35 && !inp.push && !this.backing && Math.abs(a.dot(f)) < 1.6 + this.brake * 9) vf = toward(vf, 0, 2.6 * d);  // skis across the hill hold
    v.copy(f).multiplyScalar(vf).addScaledVector(r, vl);
    // jumps and lips
    if (inp.jump) this.jumpHeld = Math.min(1, this.jumpHeld + d * 2.2); else if (this.jumpHeld > 0) { v.addScaledVector(n, 1.9 + 2.3 * this.jumpHeld); this.jumpHeld = 0; this.air = true; this.airT = 0; this.event = 'jump'; p.y += .03; }
    const vy = v.y; p.addScaledVector(v, d); const y1 = G.height(p.x, p.z), rise = (y1 - y) / d;
    this.load += ((rise - (this.lastRise ?? rise)) / d / g0 * .5 + 1 - this.load) * .05; this.lastRise = rise; this.load = Math.min(3, Math.max(.2, this.load));
    if (!this.air) { if (p.y > y1 + .06 + sp * .0015 && sp > 6) { this.air = true; this.airT = 0; } else p.y = y1; }
    if (rock > .8 && gr < .05 && sp > 17) this.fall('Caught bare rock'); 
    this.collide(); this.since += d; if (this.since > 1.5 && !this.air && gr > .5) { this.safe = [p.x, p.z, this.h]; this.since = 0; }
  }
  iceAt(x, z) { const h = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }, i = Math.floor(x * .055 + 4), j = Math.floor(z * .055 + 4); return h(i, j) > .72 ? 1 : 0; }
  collide(limp) {
    const p = this.p, v = this.v, m = G.T.half - 60; if (Math.abs(p.x) > m || Math.abs(p.z) > m) { this.event = 'edge'; return; }
    const c = this.hit(p.x, p.z, p.y); if (!c) return; let dx = p.x - c.x, dz = p.z - c.z, l = Math.hypot(dx, dz) || .01; dx /= l; dz /= l; const into = -(v.x * dx + v.z * dz); p.x = c.x + dx * c.rr; p.z = c.z + dz * c.rr;
    if (into > 0) { v.x += dx * into * 1.35; v.z += dz * into * 1.35; if (!limp && into > (c.soft ? 14 : 5)) { v.multiplyScalar(.45); this.fall(c.why); } else if (into > 1) this.event = 'bump'; }
  }
  recover() { // stand up where you stopped, facing down the hill and clear of anything solid
    const p = this.p; for (let k = 0; k < 30 && this.hit(p.x, p.z, p.y, 1.2); k++) { p.x += this.n.x * 1.5 + .4; p.z += this.n.z * 1.5; } const s = this.falls; G.normal(p.x, p.z, n, 3); const h = Math.atan2(n.x, -n.z); this.place(p.x, p.z, h + (n.y < .85 ? .9 : 0)); this.falls = s;
  }
}
