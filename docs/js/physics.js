// Skiing, at a fixed 120 steps a second. No drawing in here, so it can be run on its own.
import { THREE, V, clamp, lerp, smooth } from './core.js';
import * as G from './terrain.js';
import { lipAt, brink } from './lips.js';
export const DT = 1 / 120;
const g0 = 9.81, n = V(), f = V(), r = V(), a = V(), ax = V(), dq = new THREE.Quaternion(), toward = (x, t, d) => x < t ? Math.min(t, x + d) : Math.max(t, x - d);
// ---------- what holds you back ----------
// Air pushes back with half its density, times the area you show it, times your speed squared. Snow is slippery when you go slowly and less so the faster
// you go: tests on real slopes found a ski's friction climbing from about .03 at 5 metres a second to about .1 at 22. Loose snow has to be squashed and
// thrown aside as well, more of it the deeper you ride, and wet snow sucks at the base.
export const MASS = 82, AREA = { tuck: .54, stand: .84, turn: .06, brake: .10, air: .90 }; // kilograms with gear; square metres of drag area
export const airAt = (y, f) => 1.293 * 273.15 / (273.15 + (f - 32) / 1.8) * Math.exp(-y / 8000); // kilograms in a cubic metre, y metres up at f °F
/** The share of your weight that a flat ski loses to rubbing, at v metres a second. Best a little below freezing; bitter cold makes snow squeak and drag. */
export const rub = (A, f, v) => Math.max(.030, .018 + .0034 * v * (1 - .45 * A.ice)) - .010 * A.ice + .055 * A.wet + .012 * clamp((A.loose - .02) / .34) + .016 * clamp((25 - f) / 30);
/** Snow thrown aside, as a deceleration for each metre a second squared: a centimetre or so on hard snow, and as deep as you ride in soft. */
export const plough = (A, sink, density, wide = 0) => .5 / MASS * .6 * (lerp(350, 450, A.cat) * .17 * lerp(.016, .005, A.cat) * (1 - .8 * A.ice) + density * 1000 * (.17 * (1 + .33 * wide) + .8 * sink) * sink);
export class Body {
  /** hit(x, z, y, pad): what solid thing is here. well(x, z): how deep the hollow round the nearest tree is here. rails: things to slide along. */
  constructor(hit, well = () => 0) { this.hit = hit; this.well = well; this.rails = []; this.allowed = () => true; this.stone = () => 0; /* how far a low stone lifts you here */ this.p = V(); this.v = V(); this.n = V(0, 1, 0); this.at = { loose: 0, cat: 0, ice: 0, wet: 0, scour: 0 }; this.feel = { grip: 1, soft: 0, brake: 1 }; this.wind = V(); this.wide = 0; /* 1: powder skis. They float sooner and higher, and on hard snow they are slower from edge to edge and hold a little less */ this.temp = 24; this.tk = 0; this.q = new THREE.Quaternion(); this.w = V(); this.density = .1; this.falls = 0; this.place(0, 0, 0); }
  h_(x, z) { return G.height(x, z) - this.well(x, z) + this.stone(x, z); }
  normal(x, z, o, e = .5) { const b = brink(x, z); if (b) [x, z] = b; return o.set(this.h_(x - e, z) - this.h_(x + e, z), 2 * e, this.h_(x, z - e) - this.h_(x, z + e)).normalize(); }
  /** The ridge beside a groomed strip is steep but only knee high, and your legs soak up most of it. Leaving the ground there, you rise as the hill under the ridge
   *  would send you, and a hop on top: fast enough for half the ridge's height again. Without this its steep face,
   *  or the side of a tree well beside it, threw skiers several metres up. */
  hop(share = 1) {
    const p = this.p, v = this.v, hs = Math.hypot(v.x, v.z); if (hs < .5 || G.parkAt(p.x, p.z) > .12) return; const ux = v.x / hs, uz = v.z / hs, y = k => G.height(p.x - ux * k, p.z - uz * k) - G.ridgeAt(p.x - ux * k, p.z - uz * k); let top = 0; for (let k = -.8; k < 1.7; k += .4) top = Math.max(top, G.ridgeAt(p.x - ux * k, p.z - uz * k));
    if (top > .01) v.y = Math.min(v.y, (y(0) - y(.4)) / .4 * hs + share * Math.sqrt(g0 * top));
  }
  place(x, z, h) { this.p.set(x, this.h_(x, z), z); this.v.set(0, 0, 0); this.h = h; this.steer = this.edge = this.slip = this.brake = this.lat = 0; this.air = false; this.airT = 0; this.down = 0; this.plant = 0; this.load = 1; this.crouch = 0; this.jumpHeld = 0; this.speed = 0; this.wob = 0; this.onRock = 0; this.rock = 0; this.bump = 0; this.lastRise = undefined; this.normal(x, z, this.n, .6); this.safe = [x, z, h]; this.since = 0; this.sink = 0; this.stuck = 0; this.rail = null; this.spun = 0; this.rise = 0; this.still = 0; this.tk = this.tuck = this.slide = this.big = 0; this.backing = this.wasBrake = this.switch = false; this.spin = this.airGap = this.compress = this.trick = this.land = 0; this.event = null; G.snowAt(x, z, this.at); this.sink = Math.min(.78, this.at.loose) * (1 - this.at.cat * .85) * .55; this.soft = clamp((this.at.loose - .02) / .34) * (1 - this.at.wet * .4); }
  /** hard: how much of the blow the body took, 0 a slip to 1 a wreck. Gear comes off in the hard ones. */
  fall(why, extra = 0) {
    if (this.down > 0) return; const s = this.speed; this.fell = s; this.hard = clamp((s - 6) / 13 + extra); this.down = 9; this.downT = 0; this.slid = 0; this.reach = lerp(3.5, 21, Math.pow(this.hard, 1.25)) * (1 + this.at.ice * .3) * (1 - clamp(this.at.loose / .5) * .45); /* how far this fall may carry you before you have dug in */ this.q.identity(); this.falls++; this.why = why; this.event = 'fall'; this.air = false; this.plant = this.tuck = this.wob = this.jumpHeld = 0; this.still = 0; this.rail = null; this.stuck = 0; this.backing = this.switch = false;
    // which way the body goes: over the front, or sliding out on a hip
    const l = Math.hypot(this.v.x, this.v.z) || 1, side = Math.sign(this.edge) || (this.falls & 1 ? 1 : -1), over = this.hard > .25 && (Math.abs(this.edge) < .55 || extra > .15); ax.set(-this.v.z / l, 0, this.v.x / l); this.w.copy(ax).multiplyScalar((over ? -1 : -.12) * Math.min(9, s * .62)); this.w.y += side * Math.min(3.4, .6 + s * .16); f.set(this.v.x / l, 0, this.v.z / l).multiplyScalar(-side * (over ? .8 : 2.1)); this.w.add(f); this.v.y += over ? Math.min(2.6, .5 + s * .10) : .2;
  }
  takeOff(big, ramp = false) {
    this.fromRamp = ramp;
    this.air = true; this.backing = false; this.big = big; this.jumpHeld = 0; this.airT = this.airGap = this.spun = this.compress = this.trick = 0;
    this.plant = this.tuck = this.slip = this.lat = 0; this.load = 1; this.lastRise = undefined;
    this.spin = this.edge * (big ? 2.6 : 1.3);
    this.crouch = .18;
  }
  step(inp) { // steer -1..1, brake 0..1, push, jump
    const d = DT, p = this.p, v = this.v, A = G.snowAt(p.x, p.z, this.at), S = this.feel; this.speed = v.length(); // the snow right here: loose snow floats and drags, slush grabs, ice lets go
    const so = S.soft = this.soft = clamp((A.loose - .02) / .34) * (1 - A.wet * .4); S.grip = 1 - so * .2 - A.wet * .07; S.brake = 1 + so * .15 + A.wet * .06;
    if (this.down > 0) return this.tumble(d);
    this.compress *= Math.exp(-d * 7);
    this.steer = toward(this.steer, inp.steer, d * (Math.abs(inp.steer) > .01 ? 2 * (Math.sign(inp.steer) !== Math.sign(this.steer) ? 2.6 : 1.5) : 1 / .21));
    this.edge += (this.steer - this.edge) * (1 - Math.exp(-d / (.11 * (1 + .5 * this.wide * (1 - clamp(this.at.loose / .2)))))); this.brake = toward(this.brake, inp.brake, d * 5);
    const gr = A.cat, rock = this.rock = this.stone(p.x, p.z) > .02 ? 1 : G.rockAt(p.x, p.z), ice = this.ice = A.ice * (1 - rock), bm = this.bump = G.bumpAt(p.x, p.z); this.groomed = gr;
    const grip = (S.grip + gr * .1) * (1 - ice * .62) * (1 - rock * .6), y = this.h_(p.x, p.z);
    if (this.rail) return this.grind(inp, d);
    if (this.air) {
      v.y -= g0 * d; this.blow(AREA.air, d);
      // Carry rotation off the lip. Changing the pose adjusts the spin over time
      // without steering the flight path or instantly reversing the rotation.
      const rate = lerp(1.6, this.big ? 5.4 : 2.9, smooth(.12, .45, this.airT));
      this.spin = toward(this.spin, this.edge * rate, d * (this.big ? 13 : 8));
      this.h += this.spin * d; this.spun += this.spin * d; this.airT += d;
      p.addScaledVector(v, d);
      if (this.catchRail()) return;
      const yy = this.h_(p.x, p.z), gap = Math.max(0, p.y - yy);
      const closing = (this.airGap - gap) / d;
      this.airGap = gap;
      // Pull up the knees, then reach down for the slope just before contact.
      const prepare = smooth(0, .14, gap / Math.max(.5, closing));
      this.crouch = .18 + .42 * smooth(.04, .26, this.airT) * prepare;
      if (closing > 0 && gap < 1.5) this.n.lerp(this.normal(p.x, p.z, n), .18).normalize();
      if (yy - p.y > .9 && lipAt(p.x, p.z).A > .5) { p.x -= v.x * d; p.z -= v.z * d; v.x *= -.15; v.z *= -.15; this.collide(); return; } // into the face of a lip from below
      if (p.y <= yy) {
        this.normal(p.x, p.z, n); const vn = Math.max(0, -v.dot(n)), hs = Math.hypot(v.x, v.z); if (this.big && this.airT < .2 && hs > 2 && G.parkAt(p.x, p.z) > .12) { const back = (yy - this.h_(p.x - v.x / hs * .25, p.z - v.z / hs * .25)) / .25; if (back * hs > v.y - 1.5 && back > -.1) { v.y = Math.max(v.y, back * hs); p.y = yy; this.airT = 0; this.collide(); return; } } /* still on the last of the ramp: it goes on lifting you to the lip */
        const along = hs > 3 ? (v.x * Math.sin(this.h) - v.z * Math.cos(this.h)) / hs : 1;
        const snow = G.snowAt(p.x, p.z, A), deep = clamp(snow.loose / .5);
        this.rock = this.stone(p.x, p.z) > .02 ? 1 : G.rockAt(p.x, p.z);
        p.y = yy; this.air = false; this.n.copy(n); this.lastRise = undefined;
        this.load = 1; this.land = clamp(vn / 7); this.compress = this.land;
        this.event = 'land'; v.addScaledVector(n, vn); this.speed = v.length();
        this.sink = Math.max(this.sink, Math.min(snow.loose * (1 - .85 * snow.cat) * .8, vn * .055));
        if (this.rock > .5 && vn > 2.5) this.fall('Landed on rock', .4);
        else if (vn > 11.5 + deep * 6) this.fall('Landed too hard', .3);
        else if (Math.abs(along) < .5 && hs > 6) this.fall('Landed sideways', .15);
        const turns = Math.round(Math.abs(this.spun) / Math.PI);
        this.trick = !this.down && this.airT > .45 && Math.abs(Math.abs(this.spun) - turns * Math.PI) < Math.PI / 6 ? turns * 180 : 0;
        this.switch = along < -.5 && (this.switch || this.trick > 0);
        this.spun = this.spin = this.big = 0;
      }
      this.collide(); return;
    }
    this.normal(p.x, p.z, n, .55); this.n.lerp(n, .25).normalize();
    f.set(Math.sin(this.h), 0, -Math.cos(this.h)); f.addScaledVector(n, -f.dot(n)).normalize(); r.crossVectors(f, n).normalize();
    v.addScaledVector(n, -v.dot(n)); a.set(0, -g0, 0).addScaledVector(n, g0 * n.y); v.addScaledVector(a, d);
    let vf = v.dot(f), vl = v.dot(r); const sp = Math.abs(vf), ab = Math.abs(this.edge);
    // Powder: standing still you go in up to the knees; with speed the skis plane up and run on top. Heavy snow holds you higher but drags more.
    const L = Math.min(.78, A.loose) * (1 - gr * .85), stiff = clamp((this.density - .06) / .16), want = L * (.13 - .05 * this.wide + (.64 - .22 * stiff) * (1 - .2 * this.wide) * Math.exp(-Math.pow(sp / (6.4 - stiff - 1.4 * this.wide), 1.35)) + .10 * ab + .12 * this.brake); this.sink += (want - this.sink) * (1 - Math.exp(-d / (want > this.sink ? .42 : .30))); this.float = L > .06 ? 1 - clamp(this.sink / (L * .77)) : 1;
    // Turning: radius closes from 75 m to 11 m with edge angle, held back by grip; at a walk you simply step round. Buried skis answer slowly.
    const bury = clamp(this.sink / .34), R = 75 + (11 + so * 3 * (1 - this.wide * .8) + 3 * this.wide * (1 - so) - 75) * Math.pow(ab, .55), hold = 8.6 * (1 - .08 * this.wide * (1 - so)) * grip * (1 + .2 * this.load), carve = Math.min(sp / R, hold / Math.max(sp, 1)), pivot = 1.5 * Math.exp(-sp / 5) * ab * (1 - bury * .45);
    const yaw = Math.sign(this.edge) * (carve * (ab > .02 ? 1 : 0) + pivot) * (1 - bury * .30) * (vf < -.5 ? -1 : 1); this.h += yaw * d;
    if (vf > -.5) this.switch = false;
    if (vf < -.9 && !this.backing && !this.switch) this.h += (this.edge < 0 || (ab < .1 && vl < 0) ? -1 : 1) * Math.min(3.2, -vf * 1.6) * d;   // sliding backwards: swing the tips round
    this.lat = yaw * sp; const side = Math.max(0, 1 - this.brake * .55); f.set(Math.sin(this.h), 0, -Math.cos(this.h)); f.addScaledVector(n, -f.dot(n)).normalize(); r.crossVectors(f, n).normalize(); vf = v.dot(f); vl = v.dot(r);
    const kept = toward(vl, 0, hold * d * side), carved = ab > .05 ? (vl * vl - kept * kept) * Math.min(.96, .82 + .14 * grip) * (1 - .3 * bury) : 0; vl = kept; vf = Math.sign(vf) * Math.sqrt(vf * vf + carved); /* a turn keeps energy, never adds it */ this.slip = Math.abs(vl);
    const tuck = inp.push && !inp.handsBusy && !inp.brake && !inp.jump && vf > 6 ? 1 : 0; this.tuck = tuck; this.tk += (tuck - this.tk) * (1 - Math.exp(-d / .35)); this.crouch = tuck ? .8 : .22 + ab * .34 + this.brake * .35 + inp.jump * .5 + bm * .22 + bury * .12;
    // A turn presses you into the snow and the edges cut it, so every turn costs speed; that is how skiers hold theirs.
    const side1 = Math.abs(this.lat); let drag = this.snowDrag = rub(A, this.temp, sp) * Math.hypot(g0 * n.y, side1) + side1 * (.15 + A.wet * .05) + plough(A, this.sink, this.density, this.wide) * sp * sp + this.sink * (2.5 + 2.2 * stiff + 1.6 * ab) * Math.min(1, sp / .8) + bm * (.25 + .05 * sp) + (1 - gr) * (1 - so) * .12 * Math.min(1, sp / 3); drag += this.brake * 7.6 * S.brake * (1 - ice * .7);
    // Low rock grinds under the bases: it slows you and shakes you loose. Go straight and stay quiet and you may ride it out; speed, hard turns, rough rock or too much of it throws you.
    if (rock > .5) { const tall = smooth(.62, .96, G.rockBare(p.x, p.z)); if (!this.onRock && sp > 2) { this.wob += .10 + sp * .010 + tall * .12; vf *= .965 - tall * .06; this.event ??= 'scrape'; } this.onRock += sp * d; drag += sp < 1.8 ? 1.6 : 2.6 + sp * .30 + tall * (2.5 + sp * .25); if (sp > 1.5) this.wob += d * (.15 + sp * .036 + ab * 1.4 + this.brake * .8 + tall * (.35 + sp * .075)); if (n.y < .60 && sp > 3.5) this.fall('Went over the rocks', .4); else if (this.wob >= 1) this.fall('Lost it on the rocks', .12 + tall * .25); } else this.onRock = Math.max(0, this.onRock - d * 4);
    if (this.down > 0) return; // A fall on rock already set the tumble velocity.
    // A tree well: the walls are steep and loose, and slow skiers slide in.
    const lip = lipAt(p.x, p.z); this.kick = G.parkAt(p.x, p.z) > .12 || lip.A > .25 && lip.s > -3 && lip.s < 1 ? 1 : 0; /* a jump or the edge of a lip */ const pit = this.well(p.x, p.z); if (pit > .34 && sp < 3.2) { if (!this.stuck) this.event = 'well'; this.stuck += inp.push ? d : d * .0001; drag += 5; if (this.stuck > 1.15) { this.climb(); return; } } else if (pit < .05) this.stuck = 0;
    if (inp.brake && !this.wasBrake && this.speed < .6) this.backing = true; if (!inp.brake) this.backing = false; this.wasBrake = !!inp.brake;
    if (this.backing) {
      // A backwards shuffle works against gravity. Keep braking if the pitch
      // or ice overpowers it, rather than accelerating downhill with brake held.
      const effort = (3.8 - 1.6 * bury) * (1 - .65 * ice);
      vf = toward(vf, -1.55, effort * d);
      if (vf > 0 || vf < -1.55) vf = toward(vf, vf > 0 ? 0 : -1.55, drag * d);
      if (vf > .6) this.backing = false;
    } else vf = toward(vf, 0, drag * d);
    if (inp.brake || this.switch || inp.jump) this.plant = 0;
    if (inp.push && !inp.jump && !inp.brake && !inp.handsBusy && !this.backing && !this.switch && sp < 6 && this.plant <= 0) { this.plant = 1; this.event = 'plant'; } if (this.plant > 0) { if (this.plant > .38 && this.plant < .80 && vf < 6.5) vf += (14 + this.sink * 7) * (1 - bury * .22) * d; this.plant -= d / .95; }
    if (sp < .35 && !inp.push && !this.backing && Math.abs(a.dot(f)) < 1.6 + this.brake * 9 + this.sink * 6) vf = toward(vf, 0, 2.6 * d);  // skis across the hill hold
    v.copy(f).multiplyScalar(vf).addScaledVector(r, vl); if (sp > .5) this.blow(lerp(AREA.stand, AREA.tuck, this.tk) + AREA.turn * ab + AREA.brake * this.brake, d);
    if (inp.jump) this.jumpHeld = Math.min(1, this.jumpHeld + d * 2.2); else if (this.jumpHeld > 0) { this.hop(.35); /* legs that push you up cannot also be thrown up by the ridge */ v.addScaledVector(n, (1.9 + 2.3 * this.jumpHeld) * (1 - bury * .35)); this.jumpHeld = 0; this.takeOff(1); this.event = 'jump'; p.y += .03; }
    p.addScaledVector(v, d); const y1 = this.h_(p.x, p.z), rise = (y1 - y) / d, jerk = (rise - (this.lastRise ?? rise)) / d / g0;
    if (!this.air) { this.load = clamp(this.load + (jerk * .5 + 1 - this.load) * .05, .2, 3); this.lastRise = rise; }
    if (!this.air) { // you leave the ground when it falls away faster than you can: compare where you would fly with where the snow goes
      const hs = Math.hypot(v.x, v.z), t = this.kick ? .035 : .09; let fly = p.y > y1 + .06 + sp * .0015 + bm * .07 + this.sink * .25 && (sp > 6 || this.kick); if (hs > (this.kick ? 3 : 7)) { const ux = v.x / hs, uz = v.z / hs, back = (y1 - this.h_(p.x - ux * .4, p.z - uz * .4)) / .4, ahead = (this.h_(p.x + ux * hs * t, p.z + uz * hs * t) - y1) / (hs * t), gap = (back - ahead) * hs * t - .5 * g0 * t * t; if (gap > (this.kick ? .02 : .11 + bm * .12 + this.sink * .4)) { fly = true; v.y = back * hs; } }
      if (fly) { this.hop(); this.takeOff(this.kick, true); p.y = Math.max(p.y, y1); } else p.y = y1; }
     if (!this.air && this.rails.length && this.catchRail()) return;
    // Charging the bumps shakes you loose; turning or braking settles it.
    this.wob = clamp(this.wob + (rock > .5 ? 0 : bm > .25 ? (sp - 12.5 - (ab + this.brake) * 5) * bm * .055 : -.75) * d, 0, 1.2); if (this.wob >= 1 && !this.down) this.fall('Lost it in the bumps', .1);
    this.collide(); this.since += d; if (this.since > 1.5 && !this.air && (gr > .5 || L > .1) && pit < .02 && this.allowed(p.x, p.z)) { this.safe = [p.x, p.z, this.h]; this.since = 0; }
  }
  /** Air resistance, with whatever wind reaches you here: a head wind holds you, a tail wind helps. */
  blow(area, d) { const w = this.wind, e = .25 + .5 * (this.at.scour || 0), v = this.v, x = v.x - w.x * e, z = v.z - w.z * e, k = this.airDrag = .5 * airAt(this.p.y, this.temp) * area / MASS * Math.hypot(x, v.y, z); v.x -= k * x * d; v.y -= k * v.y * d; v.z -= k * z * d; }
  /** After a fall: the body rolls, bounces and slides until the hill lets it stop. */
  tumble(d) {
    const p = this.p, v = this.v, A = this.at, w = this.w, y = this.h_(p.x, p.z); this.downT += d; this.normal(p.x, p.z, n, .6); this.n.lerp(n, .1).normalize(); const rk = G.rockAt(p.x, p.z), deep = clamp(A.loose / .45), sp = this.speed;
    if (this.still) { this.down = Math.max(0, this.still -= d); if (this.still <= 0) this.recover(); return; }
    this.slid += v.length() * d; const late = smooth(.25, .7, this.slid / this.reach); v.y -= g0 * d * (1 + late * 2.4); p.addScaledVector(v, d); const y1 = this.h_(p.x, p.z); // every metre counts toward stopping, in the air or not
    if (p.y <= y1 + .01 + late * .6) { const vn = -v.dot(n); p.y = y1; if (vn < 0 && late > .1) v.addScaledVector(n, vn); if (vn > 0) { v.addScaledVector(n, vn * (1 + (vn > 1.6 ? .26 * (1 - deep * .8) * (1 - late) : 0))); if (vn > 2.2) { this.event ??= 'thud'; this.land = Math.min(1, vn / 7); } }
      const s = v.length(), mu = lerp(.34, .20, A.ice) + deep * .34 + rk * .35 + A.wet * .12; const dig = smooth(.1, .75, this.slid / this.reach), left = Math.max(.7, this.reach - this.slid), dec = g0 * mu * n.y + dig * (g0 * (1 + late * 2.4) * Math.sqrt(Math.max(0, 1 - n.y * n.y)) * 1.04 + s * s / (2 * left) + late * 1.5); if (s > 0) v.multiplyScalar(Math.max(0, s - dec * d) / s); // edges, elbows and boots bite: gravity wins only for a few metres
      ax.crossVectors(n, v).multiplyScalar(1 / .62); const k = 1 - Math.exp(-d * (sp > 5 ? 2.4 : 5)); if (sp > 5 && this.hard > .25) w.lerp(ax.multiplyScalar(-.55), k); else w.multiplyScalar(Math.exp(-d * (3.2 + deep * 4))); w.multiplyScalar(Math.exp(-d * (.35 + deep * 1.5)));
    } const wl = w.length(); if (wl > 1e-4) this.q.premultiply(dq.setFromAxisAngle(ax.copy(w).multiplyScalar(1 / wl), wl * d)).normalize();
    this.collide(true); this.speed = v.length(); if (p.y < y1 + .1 && ((this.speed < .55 && this.downT > .7) || this.downT > 8)) { v.set(0, 0, 0); this.still = .75 + this.hard * .55; this.down = this.still; this.stopT = this.still; }
  }
  /** The nearest place to stand: open snow, clear of anything solid. Below you if there is one, so the same rocks do not get you twice. */
  clear(pad, far) {
    const p = this.p, ok = (x, z, k = pad) => G.inside(x, z, 80) && this.allowed(x, z) && !this.hit(x, z, this.h_(x, z), k) && this.well(x, z) < .04 && Math.max(G.rockAt(x, z), G.rockAt(x + .8, z), G.rockAt(x - .8, z), G.rockAt(x, z + .8), G.rockAt(x, z - .8)) < .3 && this.stone(x, z) < .02; if (ok(p.x, p.z)) return;
    G.normal(p.x, p.z, n, 3); const a0 = Math.atan2(n.x, -n.z); for (const [reach, turns, room] of [[8, 6, pad], [8, 14, pad * .4], [Math.min(far, 22), 6, pad * .6], [far, 14, pad * .4]]) for (let R = .7; R <= reach; R += .7) for (let k = 0; k < turns; k++) { const a = a0 + (k + 1 >> 1) * (k & 1 ? 1 : -1) * .449, x = p.x + Math.sin(a) * R, z = p.z - Math.cos(a) * R; if (ok(x, z, room)) { p.x = x; p.z = z; return; } }
  }
  recover() { // stand up where you stopped, or as near as you can, looking down the hill or across it, whichever has less rock in the way
    const p = this.p, s = this.falls, t = this.hard; this.clear(1.2, 40); G.normal(p.x, p.z, n, 3); const a0 = Math.atan2(n.x, -n.z), steep = n.y < .85; let h = a0, best = 1e9; for (const o of steep ? [.9, -.9, 1.3, -1.3, 0] : [0, .6, -.6, 1.2, -1.2, 2, -2]) { let bad = Math.abs(o) * .1; for (let d = 1; d <= 9; d++) { const x = p.x + Math.sin(a0 + o) * d, z = p.z - Math.cos(a0 + o) * d; if (G.rockAt(x, z) > .4 || this.hit(x, z, this.h_(x, z), .3)) bad += 3 / (d + 1); } if (bad < best - 1e-6) { best = bad; h = a0 + o; } }
    this.place(p.x, p.z, h); this.falls = s; this.hard = t; this.event = 'up';
  }
  climb() { const h = this.h, s = this.falls; this.clear(.5, 12); this.place(this.p.x, this.p.z, h); this.falls = s; this.event = 'out'; }
  // ---------- boxes and rails ----------
  catchRail() {
    const p = this.p, v = this.v;
    for (const q of this.rails) {
      if (Math.abs(p.x - q.x) > q.L || Math.abs(p.z - q.z) > q.L) continue;
      const s = (p.x - q.a.x) * q.dx + (p.z - q.a.z) * q.dz;
      const off = (p.z - q.a.z) * q.dx - (p.x - q.a.x) * q.dz;
      if (s < -.06 || s > q.L - .4 || Math.abs(off) > q.w) continue;
      const forward = v.x * q.dx + v.z * q.dz, dy = (q.b.y - q.a.y) / q.L;
      if (forward < 1 || forward < .7 * Math.hypot(v.x, v.z)) continue;
      const gap = p.y - (q.a.y + dy * s), rise = v.y - forward * dy;
      // Ski straight on from the ramp or touch down from above. A jump away
      // from the steel must clear it, even when the rail slopes downhill.
      const entry = s < .24 && (!this.air || this.fromRamp && this.airT < .21) && rise < 3.6;
      if (entry ? gap < -.08 || gap > .075 : rise > 0 || gap > .025 || gap < -.035 + rise * DT) continue;
      this.railV = (forward + dy * v.y) / (1 + dy * dy);
      if (this.railV <= 0) continue;
      this.rail = q; this.railSide = this.edge < 0 ? -1 : 1; this.railS = Math.max(0, s);
      this.railT = 0; this.air = this.switch = false;
      this.plant = this.tuck = this.sink = this.slip = this.lat = this.compress = this.spun = this.spin = 0;
      this.load = 1; this.lastRise = undefined;
      // Keep the visual angle continuous as both skis rotate across the rail.
      const h = Math.atan2(q.dx, -q.dz);
      this.slide = Math.atan2(Math.sin(this.h + this.slide - h), Math.cos(this.h + this.slide - h));
      this.h = h; this.n.set(-q.dx * dy, 1, -q.dz * dy).normalize();
      this.event = 'rail'; this.onRail(q, dy);
      return true;
    }
    return false;
  }
  onRail(q, dy) {
    const s = this.railS, speed = this.railV;
    this.p.set(q.a.x + q.dx * s, q.a.y + dy * s, q.a.z + q.dz * s);
    this.v.set(q.dx * speed, dy * speed, q.dz * speed);
    this.speed = this.v.length(); this.crouch = .45 + .3 * this.jumpHeld;
  }
  grind(inp, d) {
    const q = this.rail, dy = (q.b.y - q.a.y) / q.L;
    // railS and railV are horizontal. Project gravity onto the sloping steel.
    this.railV = Math.max(0, this.railV + (-dy * g0 - .35) / (1 + dy * dy) * d);
    this.railS += this.railV * d; this.railT += d; this.onRail(q, dy);
    if (inp.jump) this.jumpHeld = Math.min(1, this.jumpHeld + d * 2.2);
    const pop = !inp.jump && this.jumpHeld > 0;
    if (pop) this.v.y += 1.9 + 2 * this.jumpHeld;
    if (this.railS >= q.L || pop || !this.railV) {
      this.rail = null; this.takeOff(1); this.jumpHeld = 0; this.event = 'offrail';
    }
  }
  collide(limp) {
    const p = this.p, v = this.v; this.thin?.(this); /* ropes and bamboo */ if (!G.inside(p.x, p.z, 70)) { this.event = 'edge'; return; }
    const c = this.hit(p.x, p.z, p.y); if (!c) return; let dx = p.x - c.x, dz = p.z - c.z; if (dx === 0 && dz === 0) { dx = -v.x; dz = -v.z; if (!dx && !dz) dx = 1; }
    const l = Math.hypot(dx, dz); dx /= l; dz /= l; const into = -(v.x * dx + v.z * dz); p.x = c.x + dx * c.rr; p.z = c.z + dz * c.rr;
    if (into > 0) { v.x += dx * into * 1.35; v.z += dz * into * 1.35; if (limp) { if (into > 3) { this.event ??= 'thud'; this.land = Math.min(1, into / 9); this.w.y += (Math.random() - .5) * into * .6; this.w.multiplyScalar(.7); } } else if (into > (c.soft ? 14 : 5)) { const s = this.speed; v.multiplyScalar(.45); this.fall(c.why, c.soft ? 0 : .25 + into * .02); this.fell = s; } else if (into > 1) this.event = 'bump'; }
  }
}
