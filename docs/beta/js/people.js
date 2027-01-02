// Everyone else on the hill. They ski whole runs, choose the next one, and queue for the chairs.
// Nobody appears or disappears while you can see them.
import { THREE, V, clamp, lerp, damp, rng, U } from './core.js';
import { data, height, heightBase, normal, pointOn, rockAt, runAt, snowAt } from './terrain.js';
import { Skier, PALETTES, Rig, troop } from './skier.js';
import { near, lifts } from './runs.js';
import { thinAt } from './fences.js';
import { trees } from './forest.js';
import { crew } from './stations.js';
import { Lines } from './lines.js';
const SN = {}, F = new THREE.Frustum(), M = new THREE.Matrix4(), S3 = new THREE.Sphere(), n1 = V(), f1 = V(), r1 = V(), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), Zax = V(0, 0, 1);
export const frame = (g, p, h, up) => { f1.set(Math.sin(h), 0, -Math.cos(h)); f1.addScaledVector(up, -f1.dot(up)).normalize(); r1.crossVectors(f1, up).normalize(); g.position.copy(p); g.quaternion.setFromRotationMatrix(m4.makeBasis(r1, up, f1.negate())); };
// Sweep the distance between the skiers over this frame. Only motion closing
// the gap at first contact counts. Two friends gliding abreast can brush sleeves.
export function skierContact(me, start, o, from, dt) {
  if (dt <= 0 || me.down > 0 || me.rail || o.down > 0) return;
  const x = start.x - from.x, z = start.z - from.z, dx = me.p.x - o.p.x - x, dz = me.p.z - o.p.z - z;
  const size = o.sk.group.scale.x, radius = .39 * (1 + size);
  const a = dx * dx + dz * dz, b = x * dx + z * dz, c = x * x + z * z - radius * radius;
  const disc = b * b - a * c;
  if (c > 0 && (b >= 0 || disc < 0)) return;
  const t = c <= 0 ? 0 : c / (Math.sqrt(disc) - b);
  if (t > 1) return;
  const gap = lerp(start.y - from.y, me.p.y - o.p.y, t);
  if (gap > 1.42 * size || gap < -1.42) return;
  const hitX = x + dx * t, hitZ = z + dz * t, dist = Math.hypot(hitX, hitZ);
  const nx = dist ? hitX / dist : -Math.cos(o.h), nz = dist ? hitZ / dist : -Math.sin(o.h);
  const vx = o.v * Math.sin(o.h), vz = -o.v * Math.cos(o.h);
  const closing = (vx - me.v.x) * nx + (vz - me.v.z) * nz;
  if (closing <= 0) return;
  // Share the normal impulse, keeping each skier's motion along the contact.
  const impulse = closing * .55, sx = vx - impulse * nx, sz = vz - impulse * nz;
  me.v.x += impulse * nx; me.v.z += impulse * nz; me.speed = me.v.length();
  o.v = Math.hypot(sx, sz);
  if (o.v > .1) o.h = Math.atan2(sx, -sz);
  const overlap = radius - (me.p.x - o.p.x) * nx - (me.p.z - o.p.z) * nz;
  if (overlap > 0) {
    o.p.x -= nx * overlap; o.p.z -= nz * overlap;
    o.p.y = height(o.p.x, o.p.z);
  }
  if (closing > 3.5) {
    me.fall('Ran into another skier', clamp((closing - 4) / 20));
    o.down = 3;
  } else if (closing > 1) me.event = 'bump';
}
const before = V();
export class Crowd {
  constructor(scene, n = 72) {
    this.busy = 1; /* how full the hill is: the report and the lifts decide */ this.r = rng(Date.now() & 65535); const r = this.r; this.all = Array.from({ length: n }, (_, i) => { const kid = i % 9 === 4, sk = new Skier(scene, { pal: PALETTES[1 + i % 9], level: 3 }); sk.group.scale.setScalar(kid ? .74 : .95 + r() * .09); return { sk, p: V(), v: 6, h: 0, s: 0, run: null, lane: 0, want: 0, ph: r() * 6, skill: kid ? .55 : .62 + r() * .75, per: 16 + r() * 14, amp: 2.2 + r() * 3.4, up: V(0, 1, 0), lean: 0, tick: i, mode: 'none', wait: 0, down: 0 }; });
    this.trails = this.all.map(() => [{}, {}]); this.next = 0;
  }
  /** Could the camera see somebody standing here? */
  seen(x, z, cam, edge = 1.6, tall = 1) { const y = heightBase(x, z) + tall, d = Math.hypot(x - cam.position.x, z - cam.position.z); if (d > 1300) return false; if (!F.intersectsSphere(S3.set(V(x, y, z), edge))) return false; if (d < 60) return true; const c = cam.position; for (let k = 1; k < 16; k++) { const f = k / 16; if (heightBase(lerp(c.x, x, f), lerp(c.z, z, f)) > lerp(c.y, y, f) + .5) return false; } return true; }
  side(run) { return (this.r() - .5) * Math.max(0, run.w - 7) * 1.2; }
  put(o, run, s, lane = this.side(run)) { const q = pointOn(run, s); o.run = run; o.s = s; o.lane = o.want = lane; o.p.set(q.x - q.dz * o.lane, 0, q.z + q.dx * o.lane); o.h = Math.atan2(q.dx, -q.dz); o.p.y = height(o.p.x, o.p.z); o.v = 5; o.mode = 'ski'; o.fresh = 1; o.down = 0; }
  /** The runs round about, closest first, with how far down each one we are; then the runs they lead to. */
  around(c) { const L = []; for (const r of data.runs) if (r.g || r.d === 'advanced') { const q = near(r, c.x, c.z); if (q.d < 140 && q.s < r.length - 40) L.push([r, q.s, q.d + (r.g ? 0 : 60)]); } L.sort((a, b) => a[2] - b[2]); for (const [r, s] of L.slice(0, 3)) if (r.length - s < 420) for (const [q, at] of r.next.slice(0, 2)) if (!L.some(e => e[0] === q)) L.push([q, Math.max(0, at - (r.length - s)), 999]); this.close = L.slice(0, 7); this.open ??= data.runs.filter(r => r.length > 150 && (r.g || r.d === 'advanced')); }
  /** Most people are on the runs near you, and more of them below you than above. */
  spot(k) { const R = this.r; if (k && this.close.length) { const [r, s0] = this.close[Math.floor(R() ** 1.5 * this.close.length)]; return [r, s0 + (R() < .78 ? 30 + R() * R() * 560 : -25 - R() * 170)]; } const r = this.open[Math.floor(R() * this.open.length)]; return [r, R() * r.length * .85]; }
  /** A fresh hillful of people, for when the view has just cut to somewhere new. */
  scatter(c) {
    this.around(c); this.at = c.clone(); for (const o of this.all) { o.mode = 'none'; o.sk.group.visible = false; } const put = [];
    this.all.forEach((o, i) => { if (i >= this.all.length * this.busy) return; for (let k = 0; k < 60; k++) { const [r, s] = this.spot(i % 10 < 6 && k < 40); if (s < 4 || s > r.length - 25) continue; const q = pointOn(r, s), d = Math.hypot(q.x - c.x, q.z - c.z); if (d < 26 || d > (i % 10 < 8 ? 700 : 1700) || put.some(p => Math.hypot(p.x - q.x, p.z - q.z) < 10)) continue; put.push(q); this.put(o, r, s); break; } });
  }
  /** Somebody far behind joins in again near the skier, always out of sight. */
  move(o, c, cam) { for (let k = 0; k < 10; k++) { const [r, s] = this.spot(k < 8); if (s < 4 || s > r.length - 60) continue; const q = pointOn(r, s), d = Math.hypot(q.x - c.x, q.z - c.z), lane = this.side(r); if (d < 80 || d > 640 || this.seen(q.x, q.z, cam, 34, 4) || this.seen(q.x - q.dz * lane, q.z + q.dx * lane, cam, 34, 4) || this.all.some(p => p !== o && p.mode === 'ski' && Math.hypot(p.p.x - q.x, p.p.z - q.z) < 12)) continue; this.put(o, r, s, lane); return true; } return false; }
  clear(x, z) { let ok = rockAt(x, z) < .3 && !thinAt(x, z); if (ok) trees.each(x, z, 1.7, () => { ok = false; }); return ok; }
  update(dt, cam, me, fx) {
    F.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const c = me.p, t = this.t = (this.t || 0) + dt; const o0 = this.all[this.next = (this.next + 1) % this.all.length]; if (this.next % 24 === 0) this.around(c); if (o0.mode !== 'none' && o0.p.distanceTo(c) > (this.next % 5 ? 560 : 1500) && !this.seen(o0.p.x, o0.p.z, cam, 34)) this.move(o0, c, cam);
    for (const [i, o] of this.all.entries()) {
      if (o.mode === 'none') { o.sk.group.visible = false; if (i === this.next && i < this.all.length * this.busy) this.move(o, c, cam); continue; }
      const dc = o.p.distanceTo(cam.position), dm = o.p.distanceTo(c); o.tick++; before.copy(o.p);
      if (o.down > 0) { o.down -= dt; o.v *= Math.exp(-dt * 2.5); if (o.down <= 0) o.v = 1; }
      else if (o.mode === 'ski') {
        const r = o.run; let q = near(r, o.p.x, o.p.z); o.s = Math.max(o.s, q.s); if (o.s > r.length - 9) { const nx = r.next.slice(0, 4), k = nx.length ? nx[Math.min(nx.length - 1, Math.floor(this.r() ** 1.6 * nx.length))] : null; if (k && !(r.lift && this.r() < .8)) { o.run = k[0]; o.s = k[1]; o.want = 0; } else { o.mode = 'line'; o.L = (r.lift && !r.lift.closed ? r.lift : null) || lifts.filter(l => l.seats && !l.closed).sort((a, b) => Math.hypot(a.bottom.x - o.p.x, a.bottom.z - o.p.z) - Math.hypot(b.bottom.x - o.p.x, b.bottom.z - o.p.z))[0]; o.leg = 0; o.turn = this.turn = (this.turn || 0) + 1; o.wait = 1 + this.r() * 5; } continue; }
        const look = 7 + o.v * .75, pt = pointOn(r, o.s + look), lim = Math.max(.5, r.w - 5); if ((o.tick & 15) === 0) { o.deep = 1 - .45 * clamp(snowAt(o.p.x, o.p.z, SN).loose / .5); /* powder slows them too */ const ck = l => this.clear(pt.x - pt.dz * l, pt.z + pt.dx * l); if (!ck(o.want)) for (const d of [2.5, -2.5, 5, -5, 8, -8, 12, -12]) if (ck(o.want + d)) { o.want += d; break; } for (const p of this.all) { const e = p !== o && p.mode === 'ski' ? Math.hypot(p.p.x - o.p.x, p.p.z - o.p.z) : 99; if (e < 6) { o.want += (p.lane > o.lane ? -1 : 1) * 2.2; break; } } if (dm < 16 && dm > .1) { const side = Math.sign((c.x - o.p.x) * -pt.dz + (c.z - o.p.z) * pt.dx) || 1; o.want -= side * 3; } for (const f of fx.others || []) { const dx = f.p.x - o.p.x, dz = f.p.z - o.p.z; if (f.here && dx * dx + dz * dz < 200) o.want -= (Math.sign(dx * -pt.dz + dz * pt.dx) || 1) * 3; } o.want = clamp(o.want, -lim, lim); }
        o.lane += clamp(o.want - o.lane, -3 * dt, 3 * dt); o.ph += o.v / o.per * 6.283 * dt; const sw = Math.sin(o.ph) * Math.min(o.amp, lim * .7), tx = pt.x - pt.dz * (o.lane + sw), tz = pt.z + pt.dx * (o.lane + sw), want = Math.atan2(tx - o.p.x, -(tz - o.p.z)); let dh = Math.atan2(Math.sin(want - o.h), Math.cos(want - o.h)); const turn = clamp(dh * 2.6, -1.5, 1.5); o.h += turn * dt;
        normal(o.p.x, o.p.z, n1, 1.2); const g = -(n1.x * Math.sin(o.h) - n1.z * Math.cos(o.h)) / n1.y * -1, vt = o.skill * clamp(4 + g * 20, 3, 12.5) * (o.deep ?? 1) * (dm < 9 && dm > 1 ? .8 : 1); o.v += (vt - o.v) * damp(.7, dt); o.lean += (clamp(turn * o.v / 9.81, -.75, .75) - o.lean) * damp(5, dt);
      } else { // off to the lift: round the lanes to the far end of the one for singles, up it, and on to a chair
        const L = o.L, w = Lines.single(o, this.all, dt), ds = Math.hypot(w.x - o.p.x, w.z - o.p.z), want = ds > .6 ? Math.atan2(w.x - o.p.x, -(w.z - o.p.z)) : w.h, dh = Math.atan2(Math.sin(want - o.h), Math.cos(want - o.h)); o.h += clamp(dh * 3, -2.4, 2.4) * dt; o.v += (Math.min(w.v, ds * .9) * (Math.abs(dh) < 1.2 ? 1 : .3) - o.v) * damp(1.9, dt); o.lean *= Math.exp(-dt * 4); if (ds < .5) o.v *= Math.exp(-dt * 7);
        if (o.leg === 2 && ds < 1.6 && fx.board(L, i)) { o.mode = 'none'; o.sk.group.visible = false; continue; }
      }
      o.p.x += Math.sin(o.h) * o.v * dt; o.p.z -= Math.cos(o.h) * o.v * dt; o.p.y = height(o.p.x, o.p.z); o.sk.group.visible = true;
      if (fx.start && dm < 5) skierContact(me, fx.start, o, before, dt);
      const rate = dc < 90 ? 1 : dc < 320 ? 3 : 9; if (o.fresh || o.tick % rate === 0) { o.fresh = 0; normal(o.p.x, o.p.z, n1, .9); o.up.lerp(n1, .35).normalize(); frame(o.sk.group, o.p, o.h, o.up); o.sk.setLevel(dc < 9 ? 0 : dc < 32 ? 1 : dc < 85 ? 2 : 3); const st = o.mode === 'line' && o.v < .5; o.sk.pose({ crouch: st ? .02 : .30 + .22 * Math.abs(o.lean), lean: o.lean, edge: clamp(o.lean * 1.5, -1, 1), look: st ? Math.sin(t * .5 + i) * .5 : -o.lean * .2, wedge: o.skill < .6 && o.mode === 'ski' ? .7 : 0, push: o.mode === 'line' && o.v > .4 && o.v < 2 ? (t * .9 + i) % 1 : 0, falling: o.down > 0, flail: o.down > 0 ? clamp(o.down) * .8 : 0, time: t + i * 3 }, dt * rate); if (o.down > 0) { o.sk.group.quaternion.multiply(q4.setFromAxisAngle(Zax, 1.25 * clamp(o.down * 2))); o.sk.rig.support(o.sk.group, height, 0); } }
      if (dc < 48 && o.v > .8 && o.down <= 0 && fx.trails) o.sk.rig.tracks(fx.trails, this.trails[i], o.sk.group, { edge: o.lean }); else { this.trails[i][0].on = this.trails[i][1].on = 0; }
    }
  }
}
/** People standing about: in the lift lines, on the lodge and Chalet decks, and the lift operators. */
export class Standing {
  constructor(scene) {
    const r = rng(6), at = []; for (let i = 0; i < 46; i++) { const chalet = i < 16; at.push(chalet ? [202 + r() * 12, -557 + r() * 24, r() * 6.28, 0] : [-85 + r() * 62, -1072 + r() * 17, r() * 6.28, 0]); }
    const COAT = ['#a8242a', '#1c2126', '#eceae2', '#1f242b', '#1c2126', '#e9e6de', '#d8481f', '#2a2e33', '#1a1d22']; for (const [x, z, h, L] of crew) at.push([x, z, h, 1, L]); // lift operators, in the same red jacket
    this.sets = Array.from({ length: 4 }, (_, k) => { const rig = new Rig(), L = at.filter((a, i) => (a[3] ? 3 : i % 3) === k).map(([x, z, h, , lift]) => { q4.setFromAxisAngle(V(0, 1, 0), -h); return { x, z, lift, m: new THREE.Matrix4().compose(V(x, heightBase(x, z) - .03, z), q4, V(1, 1, 1).multiplyScalar(.93 + r() * .1)) }; }); return { t: troop(scene, rig, k === 3 ? COAT : PALETTES[(k * 3 + 6) % 10], L.length, 2), rig, L, k: k + 5 }; }); this.at = at; this.t = this.n = 0;
    this.line = [3, 1, 6, 7, 2, 9].map(p => { const rig = new Rig(); return { rig, t: troop(scene, rig, PALETTES[p], 96) }; }); /* the jackets that ride the chairs, so whoever gets on looks the same once seated */ this.was = V(1e9);
  }
  pose(s, k, dt, push = 0) { s.rig.pose({ crouch: .03 + .03 * Math.sin(this.t * .7 + k), lean: Math.sin(this.t * .45 + k * 2) * .05, look: Math.sin(this.t * .33 + k * 1.7) * .7, counter: Math.sin(this.t * .27 + k) * .15, push, time: this.t * .5 + k * 5 }, dt); }
  update(dt, cam) {
    this.t += dt; const n = this.n++, s = this.sets[n % this.sets.length]; this.pose(s, s.k, dt * 4); s.t.begin(); for (const p of s.L) { const d = Math.hypot(p.x - cam.position.x, p.z - cam.position.z); if (d < 900 && !p.lift?.closed) s.t.add(p.m, d); } s.t.end();
    const on = !!Lines.q, L = this.line, cut = this.was.distanceTo(cam.position) > 30; this.was.copy(cam.position); if (on) L.forEach((s, k) => this.pose(s, k, dt, Lines.q.move > .01 ? (this.t * .8 + k * .17) % 1 * Lines.q.move + 1e-3 : 0)); else this.pose(L[n % 6], n % 6, dt * 6); if (!on && !cut && n % 6) return; // while you stand in line they move with every picture, otherwise hardly anything changes
    for (const s of L) s.t.begin(); Lines.folk(cam, (k, m, d) => L[k].t.add(m, d), cut); for (const s of L) s.t.end();
  }
}
