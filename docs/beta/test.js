// Autopilot checks. In the console: t = await import('./test.js'); t.all()
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/** What a sensible skier would do now to follow a run: aim ahead, keep to a pace, step round trees and rock. */
export function steer(r, m, cap) {
  const { G, body: b, hits, Rn } = window.game; let best = 1e9, s = m.s; for (let q = m.s - 12; q < m.s + 60; q += 2) { if (q < 0 || q > r.length) continue; const o = G.pointOn(r, q), d = Math.hypot(o.x - b.p.x, o.z - b.p.z); if (d < best) { best = d; s = q; } } m.s = s; m.off = Math.max(m.off || 0, best);
  const a = G.pointOn(r, s + 7 + b.speed * 1.05), want = Math.atan2(a.x - b.p.x, -(a.z - b.p.z)), free = h => { for (let d = 2.5; d < 9 + b.speed * 1.7; d += 1.1) { const x = b.p.x + Math.sin(h) * d, z = b.p.z - Math.cos(h) * d; if (hits(x, z, G.height(x, z), .75) || G.rockAt(x, z) > .3) return d; } return 99; };
  let h = want, bd = free(want); if (bd < 90) for (const o of [.18, -.18, .36, -.36, .55, -.55, .8, -.8, 1.1, -1.1]) { const d = free(want + o) - Math.abs(o) * 6; if (d > bd + 1) { bd = d; h = want + o; } } const e = wrap(h - b.h), slow = bd < 90 ? Math.min(cap, 3 + bd * .28) : cap; return { steer: Math.max(-1, Math.min(1, e * 2.2)), brake: b.speed > slow ? 1 : 0, push: b.speed < 4 ? 1 : 0, jump: 0 };
}
export function pilot(r, { cap = r.g ? 13 : 8.5, max = 330 } = {}) {
  const { G, body: b, Rn } = window.game, s0 = Rn.startOf(r), p = G.pointOn(r, s0), m = { s: s0 }; b.place(p.x, p.z, Math.atan2(p.dx, -p.dz)); b.falls = 0; let t = 0, mx = 0, rock = 0; const why = {};
  while (t < max && m.s < r.length - 12) { const i = steer(r, m, cap); for (let k = 0; k < 6; k++) { b.step(i); if (b.event === 'fall') why[b.why] = (why[b.why] || 0) + 1; b.event = null; if (b.rock > .5 && !b.air && b.down <= 0) rock += 1 / 120; } t += .05; mx = Math.max(mx, b.speed); if (isNaN(b.p.x)) return { t: NaN }; }
  return { t: Math.round(t), done: m.s >= r.length - 12, mx: +mx.toFixed(1), falls: b.falls, why, off: Math.round(m.off), len: Math.round(r.length), rock: +rock.toFixed(1) };
}
export function all(o = {}) { const { G } = window.game, bad = []; let n = 0; const L = G.data.runs.filter((r, i) => i % (o.of || 1) === (o.part || 0)); for (const r of L) { n++; const q = pilot(r, o); if (!q.done || q.falls) bad.push([r.name, q]); } return { n, bad }; }
/** Held turns must not gain more speed than gravity gives. */
export function energy() { const { G, body: b } = window.game; let worst = 0; for (const r of G.data.runs.filter(r => r.g && r.length > 300)) for (const st of [-1, 1]) { const p = G.pointOn(r, r.length * .4); b.place(p.x, p.z, Math.atan2(p.dx, -p.dz)); b.v.set(p.dx * 12, 0, p.dz * 12); let e0 = null; for (let k = 0; k < 360 && b.down <= 0; k++) { b.step({ steer: st, brake: 0, push: 0, jump: 0 }); if (b.down > 0) break; const e = .5 * b.v.lengthSq() + 9.81 * b.p.y; if (k === 12) e0 = e; if (k > 12) worst = Math.max(worst, e - e0); } } return worst; }
/** Ride off groomed snow over the ridge at its edge, on run after run: how high above the snow does that throw you, in metres? With a jump on the ridge too. */
export function ridgeTest(v = 13) {
  const { G, body: b, hits } = window.game, out = {}; for (const jump of [0, 1]) { const H = []; for (const r of G.data.runs) for (let s = 20; s < r.length - 20; s += 90) for (const side of [-1, 1]) { const o = G.pointOn(r, s); if (G.groomAt(o.x, o.z) < .9) continue; let w = 0; while (w < 60 && G.groomAt(o.x - o.dz * side * w, o.z + o.dx * side * w) > .5) w += .5; if (w >= 60) continue;
    const ux = o.dx * .54 - o.dz * side * .84, uz = o.dz * .54 + o.dx * side * .84, x0 = o.x - o.dz * side * w, z0 = o.z + o.dx * side * w, x = x0 - ux * 8, z = z0 - uz * 8; if (hits(x, z, G.height(x, z), .4)) continue; b.place(x, z, Math.atan2(ux, -uz)); b.v.set(ux * v, 0, uz * v); let hi = 0; for (let i = 0; i < 300 && b.down <= 0; i++) { const d = (b.p.x - x0) * ux + (b.p.z - z0) * uz; if (d > 12 && !b.air) break; b.step({ steer: 0, brake: 0, push: 0, jump: jump && d > -5 && d < -.3 ? 1 : 0 }); b.event = null; if (b.air && G.parkAt(b.p.x, b.p.z) < .05) hi = Math.max(hi, b.p.y - G.height(b.p.x, b.p.z)); } H.push(hi); }
    H.sort((a, c) => a - c); out[jump ? 'jumping' : 'riding'] = { tries: H.length, usual: +H[H.length >> 1].toFixed(2), high: +H[Math.floor(H.length * .95)].toFixed(2), highest: +H.at(-1).toFixed(2) }; } b.place(b.p.x, b.p.z, b.h); return out;
}
/** Point the skier at bare rock at speed. It must always tell: a fall, or real slowing, or a wobble you can feel. */
export function rockTest(n = 60, v = 13) { const { G, body: b } = window.game, out = { tries: 0, fell: 0, slowed: 0, wobbled: 0, through: 0 }; for (let k = 0; k < 90000 && out.tries < n; k++) { const x = (Math.random() - .5) * 2600, z = -1650 + Math.random() * 3800; if (G.rockAt(x, z) < .9) continue; const N = G.normal(x, z, b.n.clone(), 3), l = Math.hypot(N.x, N.z); if (l < .15) continue; const dx = N.x / l, dz = N.z / l, sx = x - dx * 14, sz = z - dz * 14; if (G.rockAt(sx, sz) > .1) continue; b.place(sx, sz, Math.atan2(dx, -dz)); b.v.set(dx * v, 0, dz * v); b.falls = 0; let on = 0, v0 = 0, v1 = 0, w = 0; for (let i = 0; i < 300 && b.down <= 0; i++) { b.step({ steer: 0, brake: 0, push: 0, jump: 0 }); if (b.rock > .5 && !b.air) { if (!on) v0 = b.speed; on += 1 / 120; v1 = b.speed; w = Math.max(w, b.wob); } } if (on < .1 && !b.falls) continue; out.tries++; if (b.falls) out.fell++; else if (v1 < v0 * .85) out.slowed++; else if (w > .12) out.wobbled++; else out.through++; } return out; }
/** Fall all over the hill at different speeds: how far does each one take you, and is anything left behind? */
export function crashTest(n = 120) { const { G, body: b, gear } = window.game, slip = [], hard = [], out = { bad: 0 }; for (let k = 0, t = 0; t < n && k < 9000; k++) { const x = (Math.random() - .5) * 2400, z = -1000 + Math.random() * 2400, N = G.normal(x, z, b.n.clone(), 3); if (G.rockAt(x, z) > .1 || Math.hypot(N.x, N.z) < .2 || !b.allowed(x, z)) continue; const l = Math.hypot(N.x, N.z), v = 4 + Math.random() * 18; b.place(x, z, Math.atan2(N.x, -N.z)); b.v.set(N.x / l * v, 0, N.z / l * v); b.speed = v; b.edge = Math.random() - .5; b.fall('test', v > 14 ? .25 : 0); const h = b.hard, x0 = b.p.x, z0 = b.p.z; let s = 0; while (b.down > 0 && s < 12) { b.step({ steer: 0, brake: 0, push: 0, jump: 0 }); s += 1 / 120; } t++; const d = Math.hypot(b.p.x - x0, b.p.z - z0); if (s >= 12 || Number.isNaN(d)) out.bad++; (h < .3 ? slip : hard).push([d, s]); } const st = L => { const d = L.map(a => a[0]).sort((a, c) => a - c), t = L.map(a => a[1]).sort((a, c) => a - c); return { n: L.length, usual: +d[L.length >> 1].toFixed(1), furthest: +d.at(-1).toFixed(1), longest: +t.at(-1).toFixed(1) }; }; b.events = null; return { ...out, slip: st(slip), hard: st(hard) }; }
/** How deep the skis ride in loose snow at each speed, on the deepest open slope we can find. */
export function powderTest() { const { G, body: b } = window.game; let best = null, o = {}; for (let k = 0; k < 6000; k++) { const x = (Math.random() - .5) * 2200, z = -900 + Math.random() * 2200; G.snowAt(x, z, o); const N = G.normal(x, z, b.n.clone(), 4); if (o.cat < .05 && G.rockAt(x, z) < .1 && N.y > .9 && N.y < .97 && b.well(x, z) < .01 && (!best || o.loose > best.l)) best = { x, z, l: o.loose, N }; } const out = { loose: +best.l.toFixed(2) }, l = Math.hypot(best.N.x, best.N.z), dx = best.N.x / l, dz = best.N.z / l; for (const v of [0, 2, 5, 9, 14]) { b.place(best.x, best.z, Math.atan2(dx, -dz)); let s = 0; for (let i = 0; i < 240; i++) { b.p.x = best.x; b.p.z = best.z; b.p.y = b.h_(best.x, best.z); b.v.set(dx * v, 0, dz * v); b.air = false; b.down = 0; b.step({ steer: 0, brake: 0, push: 0, jump: 0 }); s = b.sink; } out[v + ' m/s'] = +s.toFixed(2); } return out; }
/** No hollow and nothing to hit where a tree is buried, and full wells round the tall ones. Should be pits 0, solid 0, flat 0. */
export function buriedTest() { const { F, G, body: b, hits } = window.game, T = F.trees, out = { buried: 0, pits: 0, solid: 0, tall: 0, flat: 0 }; for (let t = 0; t < T.count; t++) { const x = T.x[t], z = T.z[t]; if (F.buried(t)) { let alone = true; T.each(x, z, 2.5, q => { if (q !== t && !F.buried(q)) alone = false; }); if (!alone) continue; out.buried++; if (F.wellAt(x, z) > 0) out.pits++; if (hits(x, z, G.heightBase(x, z) - .9, 0)?.why === 'Hit a tree') out.solid++; } else if (T.h[t] > 9 && T.up[t] > 3) { out.tall++; if (F.wellAt(x, z) < .35 * T.deep) out.flat++; } } return out; }
/** Slide slowly into tree wells: you should be caught, and pushing should get you out. */
export function wellTest(n = 30) { const { G, F, body: b } = window.game, T = F.trees, out = { tries: 0, caught: 0, out: 0, deepest: 0 }; for (let k = 0; k < 4000 && out.tries < n; k++) { const t = Math.floor(Math.random() * T.count); if (T.h[t] < 9 || G.rockAt(T.x[t], T.z[t]) > .1) continue; const a = Math.random() * 6.28, R = 2.6, x = T.x[t] + Math.cos(a) * R, z = T.z[t] + Math.sin(a) * R; if (b.well(x, z) > .02 || window.game.hits(x, z, G.height(x, z), .3)) continue; out.tries++; out.deepest = Math.max(out.deepest, F.wellAt(T.x[t] + .3, T.z[t])); b.place(x, z, Math.atan2(T.x[t] - x, -(T.z[t] - z))); b.v.set(-Math.cos(a) * 2, 0, -Math.sin(a) * 2); let c = 0; for (let i = 0; i < 420; i++) { b.step({ steer: 0, brake: 0, push: c ? 1 : 0, jump: 0 }); if (b.event === 'well') c = 1; if (b.event === 'out') { out.out++; b.event = null; break; } b.event = null; } if (c) out.caught++; } out.deepest = +out.deepest.toFixed(2); return out; }
/** Hit every jump at a sensible speed, and slide every rail and box. */
export async function parkTest() { const { parks } = await import('./js/parks.js'), { G, body: b } = window.game, out = {}; for (const p of parks) { const J = p.J.map(j => { const v = p.size === 'SMALL' ? 9 : 13.5; b.place(j.x - j.dx * 14, j.z - j.dz * 14, Math.atan2(j.dx, -j.dz)); b.v.set(j.dx * v, 0, j.dz * v); b.falls = 0; let air = 0, land = null; for (let i = 0; i < 700; i++) { b.step({ steer: 0, brake: 0, push: 0, jump: 0 }); if (b.air) air = Math.max(air, b.airT); else if (air > .25) { land = (b.p.x - j.x) * j.dx + (b.p.z - j.z) * j.dz - j.a; break; } } return `${air.toFixed(2)} s, ${land === null ? 'no landing' : (land - j.b).toFixed(1) + ' m past the flat'}${b.falls ? ', FELL' : ''}`; }), T = p.T.map(t => { b.place(t.x - t.dx * 12, t.z - t.dz * 12, Math.atan2(t.dx, -t.dz)); b.v.set(t.dx * 7.5, 0, t.dz * 7.5); b.falls = 0; let on = 0; for (let i = 0; i < 600; i++) { b.step({ steer: 0, brake: 0, push: 0, jump: 0 }); if (b.rail) on = Math.max(on, b.railS); } return `${t.kind} ${on.toFixed(1)} of ${t.L} m${b.falls ? ', FELL' : ''}`; }); out[p.name] = { J, T }; } return out; }
/** What the arms do through a few thousand poses, from behind and through the goggles, in degrees. Bend of the wrist: toward the thumb is minus, toward the little finger plus. Turn of the hand about the forearm, measured from thumb up: inward is minus, outward plus, and how much of it in a second. Jump: how far any part of an arm turns from one picture to the next. `bad` names everything that an arm cannot do. */
export async function wristTest(from = './js/skier.js') {
  const { Rig } = await import(from), { THREE } = await import('./js/core.js'), V = THREE.Vector3, Q = THREE.Quaternion, M = THREE.Matrix4, S = Math.sin, deg = 57.2958, turn = m => new Q().setFromRotationMatrix(new M().extractRotation(m)), out = { thumbSide: 0, fingerSide: 0, poleInGrip: 0, bad: [] };
  const poses = { stand: s => ({ crouch: .1 }), carve: s => ({ crouch: .3 + .3 * S(s * 2.1), lean: S(s * 1.3) * .8, edge: S(s * 1.3), counter: S(s) * .5 }), tuck: s => ({ crouch: .9, tuck: Math.min(1, s * 2), lean: S(s * 1.3) * .3, edge: S(s * 1.3) * .4 }), push: s => ({ crouch: .3, push: .001 + s / .95 % 1 }), tap: s => ({ crouch: .4, edge: S(s * 2), lean: S(s * 2) * .5, tap: [S(s * 2) > 0 ? 1 : -1, s * 1.6 % 1] }), air: s => ({ crouch: .5, air: s % 2 > .6 }), fall: s => ({ crouch: .7, flail: .8, falling: true, lean: S(s) }), wipe: s => ({ crouch: .55, lean: S(s) * .65, edge: S(s), wipe: s % 1.7 }), lie: s => ({ crouch: .3, lie: 1, flail: .15 }), sit: s => ({ crouch: .3, sit: 1 }), brake: s => ({ crouch: .6, edge: .8 * S(s), lean: .4 * S(s), counter: -.5 * S(s), look: -.6 * S(s) }), wedge: s => ({ crouch: .3, wedge: 1 }), 'push, then tuck': s => s % 3 < 1.5 ? { crouch: .3, push: .001 + s / .95 % 1 } : { crouch: .8, tuck: 1 } };
  for (const view of ['chase', 'goggles']) { const all = out[view] = { inward: 0, outward: 0, perSecond: 0, jump: 0 }; for (const [name, pose] of Object.entries(poses)) {
    const r = new Rig(), o = { inward: 0, outward: 0, perSecond: 0, jump: 0, thumb: 0, finger: 0, grip: 0 }; let was = null; for (let k = 0; k < 420; k++) { const s = k / 60; r.pose({ ...pose(s), fp: view === 'goggles' ? 1 : 0, time: s }, 1 / 60); const now = [], part = [4, 5, 6, 7, 8, 9].map(i => turn(r.m[i]));
      for (const i of [0, 1]) { const g = i ? 1 : -1, arm = n => new V(g * .6428, -.766, 0).transformDirection(r.m[n + i]), up = new V(0, 0, -1).transformDirection(r.m[8 + i]), pole = new V(0, 1, 0).transformDirection(r.m[18 + i]), a = arm(4).multiplyScalar(.285), f = arm(6), reach = a.clone().addScaledVector(f, .262).normalize(), elbow = a.addScaledVector(reach, -a.dot(reach)), thumb = elbow.addScaledVector(f, -elbow.dot(f)).normalize().negate(), side = f.clone().cross(thumb).multiplyScalar(g), bend = Math.asin(Math.max(-1, Math.min(1, f.dot(up)))) * deg, t = Math.atan2(up.dot(side), up.dot(thumb)) * deg;
        now.push(t); o.inward = Math.min(o.inward, t); o.outward = Math.max(o.outward, t); o.thumb = Math.min(o.thumb, bend); o.finger = Math.max(o.finger, bend); o.grip = Math.max(o.grip, up.angleTo(pole) * deg); if (was && k > 20) o.perSecond = Math.max(o.perSecond, Math.abs((t - was.now[i] + 540) % 360 - 180) * 60); }
      if (was && k > 20) part.forEach((q, i) => { o.jump = Math.max(o.jump, q.angleTo(was.part[i]) * deg); }); was = { now, part }; }
    for (const q of Object.keys(all)) all[q] = Math.round(q === 'inward' ? Math.min(all[q], o[q]) : Math.max(all[q], o[q])); out.thumbSide = Math.round(Math.min(out.thumbSide, o.thumb)); out.fingerSide = Math.round(Math.max(out.fingerSide, o.finger)); out.poleInGrip = Math.round(Math.max(out.poleInGrip, o.grip)); if (o.inward < -75 || o.outward > 85 || o.perSecond > 400 || o.jump > 60 || o.thumb < -24 || o.finger > 38 || o.grip > 53) out.bad.push(`${view}, ${name}: ${Object.entries(o).map(([a, b]) => a + ' ' + Math.round(b)).join(', ')}`);
  } } return out;
}
/** Test the final bone matrices, after pole swing, wrist limits and contact corrections.
 * Distances are in metres, in the skier's local slope frame. */
export async function contactTest() {
  const { Rig, stroke } = await import('./js/skier.js'), { THREE, V } = await import('./js/core.js');
  const out = { frames: 0, leg: Infinity, ski: Infinity, tip: Infinity, bad: [] }, seen = new Set();
  const scenarios = {
    turns: (s, e) => ({ tap: [Math.sign(e), s * 1.6 % 1] }),
    tuck: s => ({ tuck: Math.min(1, s) }),
    push: s => ({ push: s / .95 % 1, lean: Math.sin(s) * .24 }),
    brake: (s, e) => ({ wedge: .5 + .5 * Math.sin(s * 2), counter: .5 * e, look: .7 * e }),
    reverse: s => ({ backing: s % 2 < 1.5, lean: 0, crouch: .55 }),
    jump: s => ({ air: s % 2 > .7 }),
    wobble: s => ({ flail: .4, push: s / .95 % 1, lean: Math.sin(s) * .32 }),
    wipe: (s, e) => ({ wipe: s % 1.7, counter: .5 * e, look: .7 * e, tuck: .8 }),
    chair: s => ({ sit: 1, lean: 0, edge: 0, wipe: s % 1.7, look: .7 * Math.sin(s) }),
    rail: s => ({ rail: true, lean: 0, counter: .55, look: .8 }),
    fall: s => ({ falling: true, flail: .8, lie: Math.max(0, Math.sin(s)) }),
  };
  const seg = new THREE.Line3(), closest = V(), sample = V();
  for (const fps of [30, 60]) for (const [name, pose] of Object.entries(scenarios)) {
    const a = new Rig(), b = new Rig(), bad = what => {
      const message = name + ' at ' + fps + ' fps, ' + what;
      if (!seen.has(message)) { out.bad.push(message); seen.add(message); }
    };
    for (let j = 0; j < fps * 5; j++) {
      const s = j / fps, e = Math.sin(s * 3.3), q = { crouch: .58 + .38 * Math.sin(s * 5), edge: e, lean: .8 * e, time: s, wide: s > 2.5 ? 1 : 0, ...pose(s, e) };
      a.pose(q, 1 / fps); b.pose({ ...q, fp: 1, fpLook: .7 * e }, 1 / fps); out.frames++;
      if (a.m.some((m, i) => !m.elements.every(Number.isFinite) || !m.equals(b.m[i]))) bad('invalid pose or different body between views');
      // Rest coordinates from tools/body/bake.py. The pole bone is based at the wrist in the unposed mesh.
      const legs = [-1, 1].map((g, i) => [
        V(g * .095, .93, 0).applyMatrix4(a.m[10 + i]), V(g * .108, .505, -.006).applyMatrix4(a.m[12 + i]),
        V(g * .115, .105, .012).applyMatrix4(a.m[14 + i]),
      ]);
      for (let i = 0; i < 2; i++) {
        const g = i ? 1 : -1, wrist = V(g * .5316, 1.016, .012), palm = wrist.clone().add(V(g * .0333, -.0739, 0)).applyMatrix4(a.m[8 + i]);
        const handle = wrist.applyMatrix4(a.m[18 + i]), dir = V(0, -1, 0).transformDirection(a.m[18 + i]);
        if (handle.distanceTo(palm) > .001) bad('pole left the glove');
        seg.start.copy(handle).addScaledVector(dir, -.075); seg.end.copy(handle).addScaledVector(dir, 1.105);
        if (!q.sit && !q.air && !q.falling) {
          out.tip = Math.min(out.tip, seg.end.y);
          if (seg.end.y < -.016) bad('shaft buried below the basket');
          if (q.push > .27 && q.push < .50 && name === 'push' && seg.end.y > .05) bad('pushing on air');
        }
        for (const leg of legs) for (let k = 0; k <= 20; k++) {
          const t = k < 10 ? 0 : 1;
          sample.lerpVectors(leg[t], leg[t + 1], k * .1 - t);
          const gap = seg.closestPointToPoint(sample, true, closest).distanceTo(sample);
          out.leg = Math.min(out.leg, gap);
          if (gap < .11) bad('pole through a leg');
        }
        if (i && q.wipe >= .34 && q.wipe <= .70) {
          const hand = palm.applyMatrix4(a.m[3].clone().invert());
          if (Math.abs(hand.x - (-.16 + stroke(q.wipe) * .27)) > .065 || Math.abs(hand.y - 1.64) > .07 || Math.abs(hand.z + .25) > .09) bad('glove missed the lens');
        }
      }
      for (const z of [-.93, -.80, .75]) {
        const gap = V(.115, -.044, z).applyMatrix4(a.m[17]).x - V(-.115, -.044, z).applyMatrix4(a.m[16]).x;
        out.ski = Math.min(out.ski, gap);
        if (gap < (q.wide ? .142 : .122)) bad('skis crossed');
      }
    }
  }
  return out;
}
/** Ski with the whole game running: used for pictures. */
export function drive(name, secs, { cap, fps = 30, from } = {}) { const g = window.game, r = g.Rn.run(name); g.testing = true; const s0 = from ?? g.Rn.startOf(r), p = g.G.pointOn(r, s0); g.startAt(p, null); g.trip.pick = r; const m = { s: s0 }, K = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown' }; for (let t = 0; t < secs; t += 1 / fps) { const i = steer(r, m, cap ?? 15); g.keys.clear(); if (i.steer > .22) g.keys.add(K.right); if (i.steer < -.22) g.keys.add(K.left); if (i.brake) g.keys.add(K.down); if (i.push) g.keys.add(K.up); g.frame(1 / fps); if (g.state !== 'ski') break; } return { state: g.state, s: Math.round(m.s), v: +g.body.speed.toFixed(1), falls: g.body.falls }; }
/** Ski a run with everyone else about, and watch them: nobody may vanish, appear or jump while the camera can see them. */
export function people(name, secs = 60, { cap = 12, fps = 30 } = {}) {
  const g = window.game, C = g.crowd, seen = o => C.seen(o.p.x, o.p.z, g.cam), draw = g.post.render, was = new Map(), out = { frames: 0, inView: 0, most: 0, vanished: [], appeared: [], jumped: [], boarded: 0, dist: 0 }; g.testing = true; g.post.render = () => {};
  try {
    const r = g.Rn.run(name), p = g.G.pointOn(r, g.Rn.startOf(r)); g.startAt(p, null); g.trip.pick = r; const m = { s: g.Rn.startOf(r) }; let cur = r;
    for (let t = 0; t < secs; t += 1 / fps) {
      if (m.s > cur.length - 14) { const nx = cur.next.find(e => !e[0].lift) || cur.next[0]; if (nx) { cur = nx[0]; m.s = nx[1]; } else break; }
      const i = steer(cur, m, cap); g.keys.clear(); if (i.steer > .22) g.keys.add('ArrowRight'); if (i.steer < -.22) g.keys.add('ArrowLeft'); if (i.brake) g.keys.add('ArrowDown'); if (i.push) g.keys.add('ArrowUp'); g.frame(1 / fps); if (g.state !== 'ski') break; let n = 0;
      for (const o of C.all) { const w = was.get(o), vis = o.sk.group.visible, s = seen(o), d = Math.hypot(o.p.x - g.cam.position.x, o.p.z - g.cam.position.z); if (vis && s && d < 1000) n++; if (w) { const j = Math.hypot(o.p.x - w.x, o.p.z - w.z); if (w.vis && !vis && w.s) { if (w.mode === 'line') out.boarded++; else out.vanished.push([+t.toFixed(1), Math.round(d), w.mode]); } if (!w.vis && vis && s && t > .2) out.appeared.push([+t.toFixed(1), Math.round(d)]); if (w.vis && vis && j > 2.5 && (w.s || s)) out.jumped.push([+t.toFixed(1), Math.round(d), Math.round(j)]); } was.set(o, { vis, s, mode: o.mode, x: o.p.x, z: o.p.z }); }
      out.frames++; out.inView += n; out.most = Math.max(out.most, n); out.dist = Math.round(m.s);
    }
  } finally { g.post.render = draw; } out.inView = +(out.inView / out.frames).toFixed(1); out.end = g.state; out.near = Math.round(Math.min(...C.all.map(o => o.p.distanceTo(g.body.p)))); return out;
}

/** Ski from the top of a run all the way to a lift, stop there, and leave the results on screen. */
export function descend(name, { cap = 13, max = 400, fps = 30 } = {}) {
  const g = window.game, draw = g.post.render, b = g.body; g.testing = true; g.post.render = () => {}; let t = 0; const path = [name], notes = new Set();
  try { let cur = g.Rn.run(name); const s0 = g.Rn.startOf(cur); g.startAt(g.G.pointOn(cur, s0), 'Summit Six'); g.trip.pick = cur; const m = { s: s0 }; let stop = null;
    for (; t < max && g.state === 'ski'; t += 1 / fps) {
      if (!stop && m.s > cur.length - 16) { if (cur.lift) stop = cur.lift; else { const nx = cur.next[0]; if (!nx) break; cur = nx[0]; m.s = nx[1]; path.push(cur.name); } }
      let i; if (stop) { const L = stop.bottom, d = Math.hypot(L.x - b.p.x, L.z - b.p.z), w = Math.atan2(L.x - b.p.x, -(L.z - b.p.z)), e = Math.atan2(Math.sin(w - b.h), Math.cos(w - b.h)); i = { steer: Math.max(-1, Math.min(1, e * 2)), brake: d < 26 && b.speed > 1 || b.speed > 8 ? 1 : 0, push: d > 26 && b.speed < 3 ? 1 : 0 }; } else i = steer(cur, m, cap);
      g.keys.clear(); if (i.steer > .22) g.keys.add('ArrowRight'); if (i.steer < -.22) g.keys.add('ArrowLeft'); if (i.brake) g.keys.add('ArrowDown'); if (i.push) g.keys.add('ArrowUp'); g.frame(1 / fps); if (g.guide) notes.add(g.guide.kind + ' ' + g.guide.name);
    }
  } finally { g.post.render = draw; g.keys.clear(); } for (let k = 0; k < 20; k++) g.frame(1 / 30); return { state: g.state, t: Math.round(t), path, guide: [...notes], runs: g.trip.runs, falls: b.falls };
}

/** Honest frame time in milliseconds, waiting for the graphics chip to finish each frame. */
export function speed(name, { secs = 4, from, scale = 1, cap = 14 } = {}) {
  const g = window.game, gl = g.R.getContext(), px = new Uint8Array(4); drive(name, 3, { from, cap }); const r = g.Rn.run(name), m = { s: g.Rn.near(r, g.body.p.x, g.body.p.z).s }, T = [], old = g.scale; g.scale = scale; g.size();
  const done = () => { g.R.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }; for (let k = 0; k < 20; k++) { g.frame(1 / 60); } done();
  for (let k = 0; k < secs * 60; k++) { const i = steer(r, m, cap); g.keys.clear(); if (i.steer > .22) g.keys.add('ArrowRight'); if (i.steer < -.22) g.keys.add('ArrowLeft'); if (i.brake) g.keys.add('ArrowDown'); if (i.push) g.keys.add('ArrowUp'); const a = performance.now(); g.frame(1 / 60); done(); T.push(performance.now() - a); }
  const n = g.R.info.render; g.scale = old; g.size(); T.sort((a, b) => a - b); return { mean: +(T.reduce((a, b) => a + b) / T.length).toFixed(1), p50: +T[T.length >> 1].toFixed(1), p95: +T[Math.floor(T.length * .95)].toFixed(1), max: +T.at(-1).toFixed(1), tris: +(n.triangles / 1e6).toFixed(2), calls: n.calls, px: [Math.round(innerWidth * g.dpr * scale), Math.round(innerHeight * g.dpr * scale)] };
}
/** From every lift: are the board's buttons in sight, and does pressing the up arrow get you moving? */
export function startTest(secs = 3) {
  const g = window.game, $ = id => document.getElementById(id), key = (k, d) => dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { code: k, key: k, bubbles: true })), draw = g.post.render, out = { size: innerWidth + 'x' + innerHeight, lifts: 0, hidden: [], stuck: [] }; g.testing = true; g.post.render = () => {};
  try { for (const L0 of g.lifts.filter(l => l.spawn)) for (const L of [L0, L0.stop].filter(Boolean)) { out.lifts++; g.openBoard(L); const B = $('board').getBoundingClientRect(); for (const id of ['free', 'boardmap', 'boardback']) { const r = $(id).getBoundingClientRect(); if (r.height < 20 || r.bottom > B.bottom + 1 || r.bottom > innerHeight || r.top < B.top) out.hidden.push(L.name + ' ' + id); } const li = $('boardlist'), last = li.lastElementChild; last.scrollIntoView({ block: 'nearest' }); if (last.getBoundingClientRect().bottom > li.getBoundingClientRect().bottom + 2) out.hidden.push(L.name + ' last run'); li.scrollTop = 0; $('free').focus();
    const b = g.body, x = b.p.x, z = b.p.z; key('ArrowUp', 1); key('ArrowUp', 1); for (let i = 0; i < secs * 60 && g.state === 'ski'; i++) g.frame(1 / 60); key('ArrowUp', 0); if (g.state !== 'ski' || Math.hypot(b.p.x - x, b.p.z - z) < 2) out.stuck.push([L.name, g.state, +b.speed.toFixed(1)]); } } finally { g.post.render = draw; g.keys.clear(); g.show('home'); g.goHome(g.lifts.find(l => l.name === 'Treeline Cirque')); } return out;
}
/** Go through every screen at this window size: is each button in sight, with nothing on top of it? */
export function screenTest() {
  const g = window.game, $ = id => document.getElementById(id), bad = [], mid = e => { const q = e.getBoundingClientRect(); return [q, document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2)]; }, chair = n => g.lifts.find(l => l.name === n), see = (st, ids) => { for (const id of ids) { const e = $(id); if (e.hidden || !e.getBoundingClientRect().height) { bad.push(`${st}: ${id} not drawn`); continue; } e.scrollIntoView({ block: 'nearest' }); const [q, hit] = mid(e); if (q.bottom > innerHeight + 1 || q.top < -1 || q.right > innerWidth + 1 || q.left < -1) bad.push(`${st}: ${id} off screen`); else if (hit && !e.contains(hit) && !hit.contains(e)) bad.push(`${st}: ${id} covered`); } };
  g.testing = true; g.show('home'); g.goHome(chair('Summit Six')); $('home').scrollTop = 0; { const [q] = mid($('go')); if (q.bottom > innerHeight) bad.push('home: go needs scrolling'); } see('home', ['go', 'friendsbtn', 'homemap', 'morebtn', 'howbtn', 'sound', 'conditionsbtn']);
  $('conditionsbtn').click();
  see('conditions', ['hour', 'sky', 'repon', ...(g.useReport ? ['feed'] : [])]);
  $('conditions').close();
  const cycle = code => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
  const original = $('liftname').textContent;
  cycle('ArrowRight');
  if ($('liftname').textContent === original) bad.push('home: right arrow did not change lift');
  cycle('ArrowLeft');
  if ($('liftname').textContent !== original) bad.push('home: left arrow did not restore lift');
  for (const b of $('lifts').children) {
    b.scrollIntoView({ block: 'nearest' });
    const [, hit] = mid(b);
    if (!b.contains(hit)) bad.push('lift strip: ' + b.dataset.n + ' covered');
    if (!b.dataset.shut && !b.querySelector('.wait').textContent) bad.push('missing wait: ' + b.dataset.n);
  }
  $('morebtn').click();
  see('more', ['dogbtn', 'skibtn', 'aboutbtn']);
  $('aboutbtn').click();
  if ($('more').open) bad.push('more stayed open behind about');
  if (!$('about').open) bad.push('about did not open');
  $('about').close();
  $('friendsbtn').click(); see('friends', ['groupclose', ...(g.Friends.on ? ['invite', 'groupgo', 'groupleave'] : ['myname', 'groupnew', 'joincode', 'groupjoin'])]); $('groupclose').click(); $('morebtn').click(); $('dogbtn').click(); { const L = [...$('dogpick').querySelectorAll('button')]; L.forEach((b, i) => { b.id = 'dog' + i; }); see('dogs', ['dogclose', 'nodog', ...L.map(b => b.id)]); if (L.length !== g.Dogs.KINDS.filter(Boolean).length) bad.push('dogs: some are missing'); const q = document.querySelector('#dogs .in').getBoundingClientRect(); if (innerWidth > 860 && innerHeight > 700 && (q.top < 8 || q.bottom > innerHeight - 8)) bad.push('dogs: the card touches the edges'); } $('dogclose').click();
  if (g.useReport) { $('conditionsbtn').click(); $('feed').click(); see('report', ['repclose', 'reptext', 'repgo', 'r_new24', 'r_surface']); $('repclose').click(); } g.openBoard(chair('Summit Six')); see('board', ['free', 'boardmap', 'boardback']); $('free').click(); see('ski', ['pausebtn', 'sound', 'mini']); $('pausebtn').click(); see('pause', ['resume', 'restart', 'pausemap', 'friendspause', 'howpause', 'tohome']);
  $('gearMenu').querySelector('summary').click();
  see('gear', ['dogpause', 'skipause', 'jacket']);
  $('settingsMenu').querySelector('summary').click();
  see('settings', ['viewbtn', 'labelbtn', 'unitbtn', 'vol', 'linesopt', 'detail']);
  $('pausemap').click(); see('map', ['skithis', 'mapback', 'find', 'zin', 'zout']); $('mapback').click(); { const w = g.Lines.wait, o = $('linesopt'), h = o.value; o.value = 'on'; o.onchange(); g.Lines.wait = () => ({ min: 5, live: false }); g.lineUp(chair('Roundhouse')); see('line', ['lineleft', 'lineskip']); if (g.state !== 'line') bad.push('line: not there'); $('lineskip').click(); if (g.state !== 'ride') bad.push('line: skipping leads to ' + g.state); g.Lines.wait = w; o.value = h; o.onchange(); } g.boardLift(chair('Treeline Cirque')); see('ride', ['offmid', 'offtop', 'skip']); g.show('done'); see('done', ['keep', 'donemap', 'donehome']); g.show('home'); return { size: innerWidth + 'x' + innerHeight, bad };
}
/** How many pictures a second each screen draws, on displays from 60 to 240 Hz, with a made-up clock. */
export function paceTest() {
  const g = window.game, b = g.beat, was = { ...b }, st = g.state, det = g.detail, hold = g.hold, out = {}; g.hold = true;
  try { for (const hz of [60, 75, 90, 120, 144, 165, 240]) { const o = out[hz + ' Hz'] = {}; for (const [name, s, d] of [['ski', 'ski', 'auto'], ['saver', 'ski', 'saver'], ['home', 'home', 'auto'], ['pause', 'pause', 'auto'], ['map', 'map', 'auto']]) { g.state = s; g.detail = d; b.awake = 0; b.at = 0; b.next = 0; b.step = 0; b.tick = 1000 / hz; b.gaps = []; let now = 1000, last = 0, n = 0; for (let i = 0; i < hz * 4; i++) { now += 1000 / hz + (i % 3 - 1) * .2; if (g.due(now, last)) { last = now; if (i >= hz * 2) n++; } } o[name] = n / 2; } } } finally { Object.assign(b, was); g.state = st; g.detail = det; g.hold = hold; } const bad = []; for (const [hz, o] of Object.entries(out)) { if (Math.abs(o.ski - 60) > 1) bad.push(`${hz}: skiing ${o.ski} fps`); if (Math.abs(o.saver - 30) > 1) bad.push(`${hz}: saver ${o.saver} fps`); if (o.pause || o.map) bad.push(`${hz}: idle screen rendered`); } return { focused: document.hasFocus(), bad, ...out };
}
/** What a picture costs from three fixed places, over ten pictures: draws, millions of triangles, passes, and milliseconds of the page's own work. ok is false
 *  when something has made it heavier than the limits allow; the milliseconds depend on the computer, so that limit is a loose one. */
export function costTest(limit = { calls: 360, tris: 2.8, passes: 18, ms: 8 }) {
  const g = window.game, { R, G, Rn } = g, out = { ok: true, over: [] }, set = R.setRenderTarget, hold = g.hold, top = n => { const r = Rn.run(n); return G.pointOn(r, Rn.startOf(r)); }; g.hold = g.testing = true; let n = 0;
  try { for (const [name, p] of [['top of Sunspot', top('Sunspot')], ['Alpine Bowl', G.pointOn(Rn.run('Alpine Bowl'), 120)], ['lodge', { x: -62, z: -952, dx: .05, dz: -1 }]]) { g.startAt(p, null, '', true); g.show('done'); for (let i = 0; i < 30; i++) g.frame(1 / 30);
    const o = out[name] = { calls: 0, tris: 0, passes: 0, ms: 0 }; R.setRenderTarget = function (t, ...a) { if (t !== R.getRenderTarget()) n++; return set.call(R, t, ...a); }; n = 0; for (let i = 0; i < 10; i++) { const a = performance.now(); g.frame(1 / 60); o.ms += (performance.now() - a) / 10; o.calls += R.info.render.calls / 10; o.tris += R.info.render.triangles / 1e7; } R.setRenderTarget = set; o.passes = n / 10;
    for (const k in limit) { o[k] = +o[k].toFixed(k === 'calls' ? 0 : 1); if (o[k] > limit[k]) { out.ok = false; out.over.push(`${name}: ${k} ${o[k]}, at most ${limit[k]}`); } } } } finally { R.setRenderTarget = set; g.hold = hold; g.show('home'); } return out;
}
/** The how-to-ski card: it opens once by itself on every way out to the snow, fits this window, shows the keys you press, and hands you back where you were. */
export function lessonTest() {
  const g = window.game, $ = id => document.getElementById(id), bad = [], was = g.taught, key = (c, d = 1) => document.activeElement.dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { code: c, key: c, bubbles: true, cancelable: true })), open = () => !$('howto').hidden, want = (ok, what) => { if (!ok) bad.push(what); }, home = () => { g.show('home'); g.goHome(g.lifts.find(l => l.name === 'Summit Six')); document.activeElement.blur(); }; g.testing = true;
  for (const [name, out, next] of [['Go skiing', () => $('go').click(), 'board'], ['Enter', () => key('Enter'), 'board'], ['a double click on a lift', () => $('lifts').children[1].dispatchEvent(new MouseEvent('dblclick', { bubbles: true })), 'board'], ['Ski it on the map', () => { $('homemap').click(); g.choose(g.Rn.run('Sunspot')); $('skithis').click(); }, 'ski']]) { home(); g.taught = false; out(); want(open() && g.state !== next, name + ': no card the first time'); $('howgo').click(); want(!open() && g.state === next, `${name}: the card led to ${g.state}`); home(); out(); want(!open() && g.state === next, name + ': asked again'); }
  home(); g.taught = false; $('go').click(); key('Escape'); want(!open() && g.state === 'home', 'Esc did not close it'); for (const id of ['home', 'pause', 'map', 'sound']) want(!$(id).inert, id + ' left switched off');
  for (const [st, b] of [['home', 'howbtn'], ['pause', 'howpause']]) { if (st === 'home') home(); else g.show(st); $(b).click(); want(open(), b + ' did not open it'); for (const e of [...$('howto').querySelectorAll('li'), $('howgo')]) { e.scrollIntoView({ block: 'nearest' }); const q = e.getBoundingClientRect(); if (q.height < 20 || q.top < -1 || q.bottom > innerHeight + 1 || q.left < -1 || q.right > innerWidth + 1) bad.push(`${st}: ${e.id || e.querySelector('h3').textContent} does not fit`); } for (const i of $('howto').querySelectorAll('img')) want(i.complete && i.naturalWidth, 'missing picture ' + i.src); for (const k of $('howto').querySelectorAll('kbd[data-k]')) for (const c of k.dataset.k.split(' ')) { key(c); want(k.classList.contains('on'), c + ' does not light up'); key(c, 0); want(!k.classList.contains('on'), c + ' stays lit'); } key('Enter'); want(!open() && g.state === st, `${st}: Enter led to ${g.state}`); }
  home(); g.taught = was; if (!was) localStorage.removeItem('alpine2.howto'); return { size: innerWidth + 'x' + innerHeight, bad };
}
/** Ski straight at things that should stop you, from every side, at 12 metres a second. */
export function solidTest(n = 40) {
  const { G, body: b, Vi, Lf, F } = window.game, out = {}, go = (kind, L, r) => { const q = out[kind] = { tries: 0, stopped: 0, missed: 0, through: 0, ex: [] };
    for (let k = 0; k < n * 6 && q.tries < n; k++) { const o = L[Math.floor(Math.random() * L.length)], a = Math.random() * 6.283, R = r(o) + 7, x = o.x - Math.sin(a) * R, z = o.z + Math.cos(a) * R; if (!G.inside(x, z, 90) || window.game.hits(x, z, G.height(x, z), .4) || Math.abs(G.heightBase(x, z) - G.heightBase(o.x, o.z)) > 2.6) continue; b.place(x, z, a); b.v.set(Math.sin(a) * 12, 0, -Math.cos(a) * 12); b.falls = 0; q.tries++; let hit = 0, inside = 0; for (let i = 0; i < 150; i++) { b.step({ steer: 0, brake: 0, push: 0, jump: 0 }); if (b.falls || b.event === 'bump') hit = 1; b.event = null; if (kind === 'buildings' ? Vi.hitHouse(b.p.x, b.p.z) : Math.hypot(b.p.x - o.x, b.p.z - o.z) < r(o) * .55 && b.p.y < G.heightBase(o.x, o.z) + Math.min(1, (o.h || 3) * .4)) inside = 1; if (hit && b.down > 0 && i > 40) break; } if (inside) { q.through++; q.ex.push([Math.round(o.x), Math.round(o.z), +r(o).toFixed(1)]); } else if (hit) q.stopped++; else q.missed++; } };
  go('boulders', Vi.rocks.list.filter(o => o.up > .45), o => o.r * .8); go('towers and stations', Lf.solids, o => o.r); go('signs and posts', [...Vi.solids, ...Vi.posts], o => o.r); const T = []; for (let i = 0; i < F.trees.count; i += 97) if (F.trees.h[i] > 5) T.push({ x: F.trees.x[i], z: F.trees.z[i], h: F.trees.h[i] }); go('trees', T, o => .1 + o.h * .011); go('buildings', G.data.buildings.map(h => { const P = h.pts || h.p || h; const c = P.reduce((a, q) => [a[0] + q[0] / P.length, a[1] + q[1] / P.length], [0, 0]); return { x: c[0], z: c[1] }; }).filter(o => window.game.Vi.hitHouse(o.x, o.z)), () => 4); return out;
}
/** The speed you settle at on an even slope, in miles an hour: [in a tuck, standing, in steady turns]. Each spot is a real one on the hill, and the skier is held
 *  to it while air and snow work on them. kinds: name and a test of the snow, from G.snowAt. */
export function speedTest(kinds = { groomed: o => o.cat > .95, packed: o => o.cat < .03 && o.loose < .06, powder: o => o.cat < .03 && o.loose > .35 }, angles = [10, 15, 20, 25, 30]) {
  const { G, body: b } = window.game, o = {}, N = b.n.clone(), out = {}, q = 2.23694; let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const deg = (x, z, e) => { G.normal(x, z, N, e); return Math.acos(N.y) * 57.3; }, spot = (ok, want) => { for (let k = 0; k < 90000; k++) { const x = (rnd() - .5) * 2900, z = -1500 + rnd() * 3500; if (!ok(G.snowAt(x, z, o))) continue; const s = deg(x, z, 3); if (Math.abs(s - want) > .5 || Math.abs(deg(x, z, .55) - want) > 1.2 || G.rockBare(x, z) > .1 || G.bumpAt(x, z) > .05 || b.well(x, z) > .01 || b.stone(x, z) > 0 || G.parkAt(x, z) > 0 || window.game.hits(x, z, G.height(x, z), 1.2)) continue; deg(x, z, .55); const l = Math.hypot(N.x, N.z); return { x, z, h: Math.atan2(N.x / l, -N.z / l), loose: G.snowAt(x, z, o).loose }; } return null; };
  for (const [name, ok] of Object.entries(kinds)) { out[name] = {}; for (const w of angles) { const p = spot(ok, w); if (!p) continue; out[name][w + ' deg'] = ['tuck', 'stand', 'turns'].map(how => { b.place(p.x, p.z, p.h); let d = 0, n = 0; for (let i = 0; i < 6600; i++) { const t = i / 120, e = wrap(p.h - b.h); b.step({ steer: how === 'turns' ? Math.max(-1, Math.min(1, e * 1.2 + Math.sin(t * 2 * Math.PI / 4.4) * .85)) : 0, brake: 0, jump: 0, push: how === 'tuck' || b.speed < 4 ? 1 : 0 }); b.event = null; b.air = false; b.down = 0; b.wob = 0; if (how !== 'turns') b.h = p.h; b.p.set(p.x, b.h_(p.x, p.z), p.z); if (i > 3960) { d += b.speed; n++; } } return Math.round(d / n * q); }).join('/') + (p.loose > .06 ? ` in ${Math.round(p.loose / .0254)} in` : ''); } } return out;
}
/** Send a loaded chair round every lift, in the snow lying now. gap: the least room under anyone's skis, in stations and out on the line. inWay: anything drawn
 *  that a chair would pass through. trees: boughs or trunks in its path. swapped: chairs whose people changed before they reached the top. */
export function liftTest({ inWay = true } = {}) {
  const g = window.game, { G, F, Lf } = g, scene = g.Vi.signs.root.parent, T = F.trees, out = { gap: 99, line: 99, low: [], inWay: [], trees: [], swapped: 0, chairs: 0 }, C = 2, key = (i, j) => i * 100003 + j;
  for (const L of g.lifts) {
    const P = L.loop, foot = L.hang + (L.seats ? .60 : -.1), half = L.edge - .03, wide = !L.seats ? -1.9 : L.S.det ? -1.45 : -.95, S = [], cells = new Map(); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, least = 99, where = 0;
    for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], n = Math.max(1, Math.ceil((b[5] - a[5]) / .5)); for (let k = 0; k < n; k++) { const q = a.map((v, e) => v + (b[e] - v) * k / n), id = S.push(q) - 1, d = Math.min(...L.T.filter(t => t.flat).map(t => Math.hypot(t.x - q[0], t.z - q[2]))); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[2]); z1 = Math.max(z1, q[2]);
      for (const o of [-half, 0, half]) { const c = q[1] - foot - G.height(q[0] - q[4] * o, q[2] + q[3] * o); if (c < least) { least = c; where = q[5]; } if (d > 45) out.line = Math.min(out.line, c); } const ci = Math.floor(q[0] / C), cj = Math.floor(q[2] / C); for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) { const c = key(ci + u, cj + v); (cells.get(c) || cells.set(c, []).get(c)).push(id); }
      T.each(q[0], q[2], half + 1, t => { const y = T.y[t]; if (Math.hypot(T.x[t] - q[0], T.z[t] - q[2]) < half + .2 && y + T.h[t] > Math.max(q[1] - foot, G.heightBase(T.x[t], T.z[t])) && !out.trees.includes(t)) out.trees.push(t); }); } }
    out.gap = Math.min(out.gap, least); if (least < 0) out.low.push([L.name, Math.round(where), +least.toFixed(2)]);
    if (inWay) { const [a, b, c, p] = [0, 1, 2, 3].map(() => g.cam.position.clone()), seen = new Set(); scene.updateMatrixWorld(); scene.traverse(o => {
      const A = o.geometry?.attributes.position; if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !A || o.geometry.isInstancedBufferGeometry) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const B = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); if (B.max.x < x0 - 3 || B.min.x > x1 + 3 || B.max.z < z0 - 3 || B.min.z > z1 + 3 || B.max.x - B.min.x > 3000) return;
      const I = o.geometry.index, n = (I ? I.count : A.count) / 3, at = (v, k) => v.fromBufferAttribute(A, I ? I.getX(k) : k).applyMatrix4(o.matrixWorld); for (let t = 0; t < n; t++) { at(a, t * 3); at(b, t * 3 + 1); at(c, t * 3 + 2); const e = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)); if (e < 2 && !cells.has(key(Math.floor(a.x / C), Math.floor(a.z / C)))) continue; const m = Math.min(60, Math.max(1, Math.ceil(e / .18)));
        for (let u = 0, hit = false; u <= m && !hit; u++) for (let v = 0; v <= m - u && !hit; v++) { p.copy(a).multiplyScalar(1 - (u + v) / m).addScaledVector(b, u / m).addScaledVector(c, v / m); for (const id of cells.get(key(Math.floor(p.x / C), Math.floor(p.z / C))) || []) { const q = S[id], dx = p.x - q[0], dz = p.z - q[2], y = p.y - q[1], side = -dx * q[4] + dz * q[3]; if (y > -.62 || y < -foot || Math.abs(dx * q[3] + dz * q[4]) > .3 || Math.abs(side) > (y < wide ? half : .12)) continue; hit = true; const k = L.name + ' ' + Math.round(q[5] / 3); if (!seen.has(k)) { seen.add(k); out.inWay.push([L.name, Math.round(q[5]) + ' of ' + Math.round(L.upLen) + ' m', 'side ' + side.toFixed(1), 'up ' + (y + L.hang).toFixed(1), Math.round(p.x), Math.round(p.z)]); } break; } } } }); }
    if (L.seats) { const t0 = L.t ?? 0, was = new Map(); for (let k = 0; k < 900; k++) for (const c of Lf.seated(L, t0 + k * L.lap / 450)) { const w = was.get(c.chair), who = c.who.join(); if (w && c.t >= w.t && c.t < L.upT && w.who !== who) out.swapped++; was.set(c.chair, { t: c.t, who }); } out.chairs += was.size; }
  } out.gap = +out.gap.toFixed(2); out.line = +out.line.toFixed(1); return out;
}
/** On Outer Limits the camera is far from the origin of a pole's prototype geometry.
 *  The sign culler must never override the visibility that Lots.focus chose. */
export async function barrierVisibilityTest() {
  const { G, Rn } = window.game, { THREE, V } = await import('./js/core.js'), { Lots, lots, cullBoardMeshes } = await import('./js/parts.js');
  const r = Rn.run('Outer Limits'), p = G.pointOn(r, r.length * .30), root = new THREE.Group(), geom = new THREE.BoxGeometry(.05, 1.7, .05), mat = new THREE.MeshBasicMaterial();
  const items = [{ x: p.x, z: p.z, r: .85, m: new THREE.Matrix4().makeTranslation(p.x, 0, p.z) }], flags = [{ ...items[0], r: .2 }];
  const batches = [new Lots(root, [[geom, mat, 30], [geom, mat, 5, 1e9]], items, 6), new Lots(root, [[geom, mat, 3.2, 1e9]], flags, 6)];
  const near = new THREE.Mesh(geom, mat), distant = new THREE.Mesh(geom, mat); near.position.set(p.x, 0, p.z); root.add(near, distant);
  const out = { frames: 0, visible: 0, hidden: 0, bad: [] };
  try {
    for (const d of [12, 13, 14, 20, 21, 22, 35, 36, 1800]) {
      const eye = V(p.x + d, 2, p.z);
      for (const q of batches) q.focus(eye);
      for (let frame = 0; frame < 3; frame++) {
        cullBoardMeshes(root, eye); out.frames++;
        for (const q of batches) for (const { m } of q.sets) {
          if (m.count) out.visible++; else out.hidden++;
          if (m.visible !== (m.count > 0)) out.bad.push({ d, frame, count: m.count, visible: m.visible });
        }
        if (near.visible !== (d < 900) || distant.visible) out.bad.push({ d, frame, near: near.visible, distant: distant.visible });
      }
    }
  } finally {
    for (const q of batches) { const i = lots.indexOf(q); if (i >= 0) lots.splice(i, 1); for (const { m } of q.sets) m.dispose(); }
    geom.dispose(); mat.dispose();
  }
  return out;
}

/** Signs, ropes and fences, in thin, ordinary and deep snow: every plank names a run that exists and its arrow points there, every run is on a sign, nothing floats, drowns, stands in the middle of a run or under a chair;
 *  ropes, banners and mesh slow you without stopping you; and the same report puts everything in the same places again. `bad` should be empty. */
export async function signTest() {
  const g = window.game, { G, body: b } = g, Sg = await import('./js/signs.js'), Fe = await import('./js/fences.js'), { chairGap } = await import('./js/lifts.js'), was = { report: g.report, day: g.day, use: g.useReport }, out = { boards: Sg.boards.length, planks: 0, days: {}, through: {}, bad: [] }, bad = t => { if (out.bad.length < 25) out.bad.push(t); }, base = { place: 'Alpine Meadows', dir: 'SW', read: [], closed: [] };
  const days = { thin: { ...base, date: '2026-12-08', new24: 0, new5: 0, depth: 22, depthLow: 13, temp: 31, hi: 40, lo: 22, wind: 5, gust: 9, sky: 'clear', surface: 'firm', closed: ['Sherwood Express', 'Lakeview', 'Scott'] }, ordinary: { ...base, date: '2027-02-03', new24: 2, new5: 7, depth: 76, depthLow: 66, temp: 26, hi: 31, lo: 17, wind: 8, gust: 14, sky: 'partly' }, deep: { ...base, date: '2027-03-09', new24: 21, new5: 66, depth: 232, depthLow: 205, temp: 21, hi: 25, lo: 12, wind: 26, gust: 52, sky: 'snow' } };
  const lay = d => { g.useReport = true; g.report = d; g.day = 0; g.layFrom(); return JSON.stringify([Fe.set.nodes.map(n => [n.x, n.y, n.z, n.h, n.tilt, n.way, n.bits.map(q => q.key)]), Fe.set.spans.map(s => s.kind), Fe.set.log, Sg.boards.map(q => [q.x, q.z, q.y])]); };
  try {
    const named = new Set(); for (const B of Sg.boards) for (const p of B.planks) { out.planks++; const r = G.data.runs.find(q => q.name === p.run); if (!r || p.by && !G.data.runs.some(q => q.name === p.by)) { bad(`${B.id}: no run called ${p.run}`); continue; } named.add(r.name); const x = B.x + B.fx * 7, z = B.z + B.fz * 7, [ax, az] = Sg.aim(p, x, z), turn = Math.atan2(ax * B.fz - az * B.fx, -(ax * B.fx + az * B.fz)), say = [0, .785, 1.571, null, null, null, -1.571, -.785][p.k], off = say === null ? (p.k === 3) === (turn > 0) || Math.abs(turn) > 2.9 ? Math.PI - Math.abs(turn) : 9 : Math.abs(wrap(turn - say)); /* a bent arrow: behind you, on that side */ if (off > (say === null ? 1.19 : .42)) bad(`${B.id}: the arrow for ${p.text} is ${Math.round(off * 57.3)} degrees off`); if (!p.lift && !p.lodge && p.kind !== 'gold' && p.kind !== r.d) bad(`${B.id}: ${p.text} in the wrong colour`); }
    for (const r of G.data.runs) if (!named.has(r.name) && !(r.w < 8 && !r.g && r.length < 90)) bad(`no sign for ${r.name}`);
    for (const [name, d] of Object.entries(days)) { const one = lay(d), N = Fe.set.nodes, o = out.days[name] = { ...Fe.set.drawn, closed: Fe.set.shut.size, notice: Fe.set.notice };
      for (const B of Sg.boards) { const s = G.heightBase(B.x, B.z); if (B.y - s < .6 || B.y - s > 3.7) bad(`${name}: ${B.id} hangs ${(B.y - s).toFixed(1)} m above the snow`); if (chairGap(B.x, B.z, B.top - s) < .5) bad(`${name}: ${B.id} is in the way of a chair`); }
      for (const p of g.Vi.posts) if (!Number.isFinite(p.x + p.z + p.h) || p.h < .4) bad(`${name}: a post without a height at ${Math.round(p.x)}, ${Math.round(p.z)}`);
      for (const n of N) { const y = G.height(n.x, n.z), at = `${name}: a pole at ${Math.round(n.x)}, ${Math.round(n.z)}`; if (Math.abs(n.y - y) > .05) bad(`${at} stands ${(n.y - y).toFixed(2)} m off the snow`); if (chairGap(n.x, n.z, n.h) < .4) bad(`${at} is in the way of a chair`); for (const q of n.bits) if (q.up - q.h / 2 < .3 || q.up + q.h / 2 > n.h + .35) bad(`${at} has its ${q.key} at the wrong height`); }
      for (const s of Fe.set.spans) { const m = [(s.a.x + s.b.x) / 2, (s.a.z + s.b.z) / 2], up = (s.a.y + s.b.y) / 2 + (s.kind === 'net' ? 1.1 : .9) - G.height(...m); if (up < -.6 && s.kind !== 'rope') bad(`${name}: ${s.kind} under the snow at ${m.map(Math.round)}`); }
      for (const r of G.data.runs) for (let s = 6; s < r.length - 6; s += 3) { const q = G.pointOn(r, s); for (const n of g.Vi.posts) if (n.why !== 'Hit a pole in the lift line' /* lineTest looks after those */ && Math.abs(n.x - q.x) < 2 && Math.abs(n.z - q.z) < 2 && Math.hypot(n.x - q.x, n.z - q.z) < 1.3 + n.r) { bad(`${name}: something solid in the middle of ${r.name}, ${Math.round(s)} m down (${n.why}, ${Math.round(n.x)}, ${Math.round(n.z)})`); s += 30; break; } if (r.g && N.some(n => Math.abs(n.x - q.x) < 2.6 && Math.abs(n.z - q.z) < 2.6 && Math.hypot(n.x - q.x, n.z - q.z) < 2.6)) { bad(`${name}: a pole in the middle of ${r.name}, ${Math.round(s)} m down`); s += 30; } }
      for (const L of g.lifts) if (L.seats && L.closed && !Fe.set.log.some(l => l[0] === 'chair closed: ' + L.name)) bad(`${name}: ${L.name} is not running and nothing says so`); lay(days[name === 'deep' ? 'thin' : 'deep']); if (lay(d) !== one) bad(`${name}: the same report gives another layout`); o.slow = Fe.set.log.filter(l => l[0] === 'slow').length; }
    lay(days.ordinary); for (const kind of ['rope', 'slow', 'look', 'net']) { let tries = 0, kept = 0; for (const s of Fe.set.spans) { if (s.kind !== kind || tries >= 6) continue; const mx = (s.a.x + s.b.x) / 2, mz = (s.a.z + s.b.z) / 2, l = Math.hypot(s.b.x - s.a.x, s.b.z - s.a.z); let nx = -(s.b.z - s.a.z) / l, nz = (s.b.x - s.a.x) / l; if (G.heightBase(mx + nx * 5, mz + nz * 5) > G.heightBase(mx - nx * 5, mz - nz * 5)) { nx = -nx; nz = -nz; } if ([-3, 0, 3].some(k => g.hits(mx + nx * k, mz + nz * k, G.height(mx + nx * k, mz + nz * k), .5) || G.rockAt(mx + nx * k, mz + nz * k) > .2) || Math.abs(G.heightBase(mx + nx * 3, mz + nz * 3) - G.heightBase(mx - nx * 3, mz - nz * 3)) > 2.5) continue; b.place(mx - nx * 2.5, mz - nz * 2.5, Math.atan2(nx, -nz)); b.v.set(nx * 10, 0, nz * 10); b.falls = 0; let hit = false; for (let i = 0; i < 70; i++) { b.step({ steer: 0, brake: 0, push: 0, jump: 0 }); if (b.event === 'rope') hit = true; b.event = null; } tries++; kept += b.speed; if (!hit && !b.air) bad(`went through ${kind} without noticing`); if (b.falls) bad(`fell over ${kind}: ${b.why}`); if (b.speed < 2) bad(`${kind} stopped the skier`); } for (let i = 0; i < 40; i++) Fe.update(1 / 60); out.through[kind] = `${tries} tries, 10 to ${(kept / (tries || 1)).toFixed(1)} m/s`; if (!tries) bad(`no ${kind} to try`); }
  } finally { Object.assign(g, { report: was.report, day: was.day, useReport: was.use }); g.layFrom(); } return out;
}
/** Ski off the edge of the resort: you should be brought back. */
export function edgeTest() { const g = window.game, B = g.G.data.boundary, out = { tries: 0, back: 0 }, draw = g.post.render; g.post.render = () => {}; g.testing = true; try { for (let i = 6; i < B.length - 6; i += Math.floor(B.length / 14)) { const [x, z] = B[i], [x1, z1] = B[i + 1]; let nx = z1 - z, nz = -(x1 - x); const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; if (!g.offRing(x + nx * 20, z + nz * 20)) { nx = -nx; nz = -nz; } if (!g.offRing(x + nx * 20, z + nz * 20)) continue; const sx = x - nx * 12, sz = z - nz * 12; if (g.offRing(sx, sz)) continue; out.tries++; g.startAt({ x: sx, z: sz, dx: nx, dz: nz }, null); let far = 0; for (let t = 0; t < 420; t++) { const b = g.body; if (b.down <= 0 && !b.air) b.v.set(nx * 9, b.v.y, nz * 9); g.frame(1 / 30); far = Math.max(far, g.offRing(b.p.x, b.p.z)); if (far > 13 && !g.offRing(b.p.x, b.p.z)) { out.back++; far = -1; break; } } if (far >= 0) (out.stuck ??= []).push([Math.round(sx), Math.round(sz), Math.round(far), g.body.why, g.body.falls]); } } finally { g.post.render = draw; } return out; }
/** Look at the skier from any side: turn (0 = behind), tilt, distance, height of the point looked at. */
export function around(az = 0, el = .1, d = 3, h = 1, fov = 40) { const g = window.game, c = g.cam, p = g.hero.group.position, a = g.body.h + az; c.up.set(0, 1, 0); c.position.set(p.x - Math.sin(a) * Math.cos(el) * d, p.y + h + Math.sin(el) * d, p.z + Math.cos(a) * Math.cos(el) * d); c.lookAt(p.x, p.y + h, p.z); const f = c.fov; c.fov = fov; c.updateProjectionMatrix(); g.render(.001); c.fov = f; c.updateProjectionMatrix(); }
/** Ski with friends: three stand-ins join over the real messages (between windows of this browser, no network), a fifth person knocks, two of them cannot hear each other, one rides a lift, the first one leaves.
 *  Then one friend skis on a clock of our own, with messages that come late, out of step or not at all: how far from their true line do you see them, and how evenly do they move? */
export async function friendsTest({ hands = true, over = ['tabs'] } = {}) { // over: ['board0'] sends it all by way of a real message board instead
  const g = window.game, F = g.Friends, $ = id => document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms)), till = async (f, ms = over[0] === 'tabs' ? 9000 : 25000) => { for (const t0 = performance.now(); performance.now() - t0 < ms;) { if (f()) return true; await wait(40); } return false; }, { Link, apart } = await import('./js/link.js'), { THREE } = await import('./js/core.js'), out = {}, was = { name: $('myname').value, kinds: F.kinds, testing: g.testing }, draw = g.post.render;
  const V = THREE.Vector3, state = (x, z, h, sp, more = {}) => ({ p: new V(x, g.G.height(x, z), z), q: new THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), -h), v: new V(Math.sin(h) * sp, 0, -Math.cos(h) * sp), pose: { crouch: .4, edge: Math.sin(x / 9) }, air: false, down: false, phase: 0, gear: [1, 1, 1, 1], run: 0, ride: null, ...more });
  class Mate { // somebody else's game, as far as the messages go
    constructor(code, name, jacket = 0, dog = 0) { const id = (name + Math.random().toString(36).slice(2) + 'zzzzzzzzzzzzzz').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14); this.c = { v: 1, id, name, jacket, dog, rank: 1e5 + Math.random(), fresh: true, snow: '' }; this.hears = new Set(); const all = () => [...this.link.people.values()]; this.link = new Link(code, () => ({ ...this.c }), { join() {}, change() {}, leave() {}, trouble() {}, fast: (q, b) => { if (F.unpack(b)) this.hears.add(q.card.name); }, got: (q, d) => { if (d.k === 'full') { this.full = true; this.stop(); } if (d.k === 'hill') { this.hill = d; if (this.c.fresh) { this.c.fresh = false; this.c.rank = 1 + Math.max(0, ...all().filter(p => !p.card.fresh).map(p => p.card.rank)) + Math.random() * .5; } this.c.snow = F.stamp(); this.link.sendAll({ k: 'hi', ...this.c }); } } }, over); this.timer = setInterval(() => { if (!this.c.fresh) this.link.fastAll(F.pack(this.at?.() || state(-160 + jacket * 4, 200, 0, 0), performance.now())); }, 50); }
    stop() { clearInterval(this.timer); this.link.close(); }
  }
  const mates = [], add = (n, j, dog) => { const m = new Mate(F.code, n, j, dog); mates.push(m); return m; }; g.testing = true; g.post.render = () => {};
  try {
    if (F.on) await F.leave(); F.kinds = over; if (hands) { $('friendsbtn').click(); $('myname').value = 'Host'; $('myname').dispatchEvent(new Event('input')); $('groupnew').click(); } else { $('myname').value = 'Host'; F.enter('TEST' + Math.random().toString(36).slice(2, 4).toUpperCase(), true); } await wait(60);
    const a = add('Ann', 1, 5), b = add('Ben', 2, 99); const here = n => { F.update(1 / 60); return F.list.length === n && F.list.every(f => !f.fresh && f.here); }; out.two = await till(() => here(2)); const c = add('Cat', 3); apart.add(a.c.id + ' ' + c.c.id); out.three = await till(() => here(3)); const d = add('Dee', 4); out.fifthRefused = await till(() => d.full) && F.list.filter(f => !f.fresh).length === 3;
    out.sameSnow = [a, b, c].every(m => JSON.stringify(F.cleanReport(m.hill.report)) === JSON.stringify(F.cleanReport(g.report)) && m.hill.hour === g.hour); out.colours = new Set([F.me.jacket, ...F.list.map(f => f.jacket)]).size; out.passedOn = await till(() => a.hears.has('Cat') && c.hears.has('Ann'), 14000); out.card = $('crewlist').querySelectorAll('li:not(.free)').length; out.dogs = await till(() => { g.frame(1 / 60); const w = [...g.Dogs.pack].filter(([k]) => k !== 'me'), q = w[0]; return w.length === 1 && q[0].name === 'Ann' && q[1].dog && Math.hypot(q[1].dog.p.x - q[0].p.x, q[1].dog.p.z - q[0].p.z) < 3; });
    // the same numbers come back out that went in, and nonsense does not
    const s = { ...state(-200.5, 300.25, 1.1, 14.5), air: true, gear: [1, 0, 1, 0], ride: { i: 2, t: 41.5, seat: 3, clock: 99.25 } }; s.pose = { crouch: .5, lean: -.8, edge: 1, push: .4, tap: [-1, .5], wipe: .52, rail: true }; const u = F.unpack(F.pack(s, 1234)), bad = F.pack(s, 1); new DataView(bad).setFloat32(8, NaN, true); out.packed = u.p.distanceTo(s.p) < .001 && u.q.angleTo(s.q) < .001 && u.v.distanceTo(s.v) < .01 && u.air && u.gear === 5 && u.riding && u.lift === 2 && u.seat === 3 && u.rt === 41.5 && Math.abs(u.pose.lean + .8) < .006 && u.tap[0] === -1 && u.pose.wipe === .52 && u.pose.rail && F.unpack(bad) === null && F.unpack(new ArrayBuffer(9)) === null;
    // one friend on a clock of our own
    const f = F.list.find(q => q.name === 'Ann'), r = g.G.data.runs.find(q => q.name === 'Alpine Bowl'), A = g.G.pointOn(r, 40), B = g.G.pointOn(r, r.length - 60), D = Math.hypot(B.x - A.x, B.z - A.z), dx = (B.x - A.x) / D, dz = (B.z - A.z) / D, line = t => { const e = .02, at = t => { const w = Math.sin(t * 2.2) * 5; return [A.x + dx * t * 12 - dz * w, A.z + dz * t * 12 + dx * w]; }, [x, z] = at(t), [x2, z2] = at(t + e), vx = (x2 - x) / e, vz = (z2 - z) / e, sp = Math.hypot(vx, vz), o = state(x, z, Math.atan2(vx, -vz), sp); o.v.y = (g.G.height(x2, z2) - o.p.y) / e; return o; };
    clearInterval(a.timer); await wait(80); f.buf.length = 0; f.off = undefined; f.jit = 0; let T = 50000; F.clock = () => T; g.hold = true; const rnd = (i => () => (i = (i * 16807) % 2147483647) / 2147483647)(77), post = []; let next = T, far = 0, sum = 0, n = 0, prevP = null, jerk = 0, lateBy = 0;
    for (const t0 = T; T < t0 + 20000; T += 1000 / 60) { while (next <= T) { const k = Math.exp(-rnd() * 3) * 60; if (rnd() > .05) post.push([next + 35 + k, F.pack(line((next - t0) / 1000), next)]); next += 50; } for (let i = 0; i < post.length; i++) if (post[i][0] <= T) { f.take(post[i][1]); post.splice(i--, 1); } f.update(1 / 60, T); if (T < t0 + 1500) { prevP = f.p.clone(); continue; } const tt = (T - t0) / 1000; let best = 1e9, bt = 0; for (let k = .05; k < .5; k += .01) { const q = line(tt - k), e = Math.hypot(q.p.x - f.p.x, q.p.z - f.p.z); if (e < best) { best = e; bt = k; } } far = Math.max(far, best); sum += best; lateBy += bt; n++; const q = line(tt - bt), step = f.p.distanceTo(prevP) * 60 / q.v.length(); jerk = Math.max(jerk, Math.abs(step - 1)); prevP = f.p.clone(); }
    Object.assign(out, { offLine: [+(sum / n).toFixed(3), +far.toFixed(2)], late: +(lateBy / n).toFixed(3), uneven: +jerk.toFixed(2) });
    // a friend on a lift: always on one of your chairs, and your chairs fall in step with theirs
    const L = g.lifts.find(l => l.name === 'Roundhouse'), i = g.lifts.indexOf(L), rate = Math.min(5, Math.max(1, L.upT / 62)), c0 = 41.7; let off = 0, clash = 0; L.t += L.gap * .43; const t1 = T; next = T; post.length = 0;
    for (; T < t1 + 9000; T += 1000 / 60) { while (next <= T) { const e = (next - t1) / 1000 * rate, o = state(L.bottom.x, L.bottom.z, 0, 0); o.ride = { i, t: 2 * L.gap + c0 % L.gap + e, seat: 1, clock: c0 + e }; post.push([next + 40 + rnd() * 20, F.pack(o, next)]); next += 50; } for (let k = 0; k < post.length; k++) if (post[k][0] <= T) { f.take(post[k][1]); post.splice(k--, 1); } L.t += F.rate(L) / 60 || 1 / 60; F.clocks(1 / 60); f.update(1 / 60, T); if (T < t1 + 2500) continue; const want = 2 * L.gap + c0 % L.gap + (T - t1) / 1000 * rate, ph = Math.abs(((f.rt - L.t) % L.gap + L.gap * 1.5) % L.gap - L.gap / 2); off = Math.max(off, Math.abs(f.rt - want)); clash = Math.max(clash, ph); }
    Object.assign(out, { chairLate: +(off / rate).toFixed(3), offChair: +clash.toFixed(4), joinChair: F.chair(L)?.seat }); F.clock = () => performance.now(); g.hold = false;
    // the one who started it leaves; the next one in takes over, and your own snow comes back
    const me = { ...F.me }; a.stop(); out.left = await till(() => F.list.length === 2); await F.leave(); out.alone = !F.on && !F.list.length && $('tags').children.length === 0 && location.hash === '' && !g.scene.children.includes(f.sk.group); g.frame(1 / 60); out.dogLeft = ![...g.Dogs.pack.keys()].some(k => k !== 'me'); out.took = await till(() => [...b.link.people.values()].every(q => q.card.id !== me.id), 9000); return out;
  } finally { F.clock = () => performance.now(); g.hold = false; for (const m of mates) m.stop(); if (F.on) await F.leave(); F.kinds = was.kinds; apart.clear(); $('myname').value = was.name; $('myname').dispatchEvent(new Event('input')); F.close(); g.testing = was.testing; g.post.render = draw; }
}
/** A dog beside you, on autopilot and without pictures: does it stay in sight, keep off trees, rock, houses and your skis, keep its paws on the snow, and never jump while you can see it? Then: does it sit when you stop,
 *  come when you fall, take a seat of its own on the chair, ride in your pack when it is small and you are fast, follow a friend, and cost nothing when nobody has one? Every list that comes back should be empty. */
export async function dogTest({ kinds = [1, 6, 9], secs = 14 } = {}) {
  const g = window.game, D = g.Dogs, { G, body: b } = g, was = { kind: D.kind, testing: g.testing, report: g.useReport }, draw = g.post.render, wait = ms => new Promise(r => setTimeout(r, ms)), out = { bad: [] }, bad = t => { if (out.bad.length < 20) out.bad.push(t); }, get = async k => { D.pick(k); g.frame(1 / 60); for (let i = 0; i < 300 && !D.pack.get('me')?.dog; i++) await wait(30); const d = D.pack.get('me')?.dog; if (!d) bad('the dog never came'); g.frame(1 / 60); return d; };
  const keys = i => { g.keys.clear(); if (i.steer > .22) g.keys.add('ArrowRight'); if (i.steer < -.22) g.keys.add('ArrowLeft'); if (i.brake) g.keys.add('ArrowDown'); if (i.push) g.keys.add('ArrowUp'); }, gap = d => Math.hypot(d.p.x - b.p.x, d.p.z - b.p.z), run = (t, f, i) => { for (let n = 0; n < t * 60; n++) { if (i) keys(i()); g.frame(1 / 60); if (f?.(n)) return n / 60; } return null; }, feet = (d, front) => { const J = d.D.joints, c = Math.cos(-d.h), s = Math.sin(-d.h), v = J.chest.clone(); let low = 9, high = -9; for (const [i, n] of [[18, 'handL'], [19, 'handR'], [26, 'footL'], [27, 'footR']].slice(0, front ? 2 : 4)) { v.copy(J[n]).applyMatrix4(d.fig.m[i]); const x = d.p.x + v.x * c + v.z * s, z = d.p.z - v.x * s + v.z * c, h = d.y + v.y - J[n].y - (G.height(x, z) - d.bs); low = Math.min(low, h); high = Math.max(high, h); } return [low, high]; };
  g.testing = true; g.taught = true; g.post.render = () => {};
  try {
    D.pick(0); g.show('home'); g.frame(1 / 60); if (D.pack.size || D.riders().length) bad('a dog although nobody has one');
    D.KINDS.forEach((K, i) => { D.pick(i + 1); if (D.kind !== (K ? i + 1 : 0)) bad(`dog ${i + 1} is picked as ${D.kind}`); }); D.pick(0); /* one that was taken out counts as no dog */
    for (const k of kinds) { const K = D.KINDS[k - 1], o = out[K.id] = { seen: 0, near: 0, top: 0, low: 0, late: 0 }; let n = 0, last = null, sawIt = false;
      const shook = [], Y = []; for (const [name, cap] of [['Sunspot', K.top * .85], ['Loop Road', K.top * .8], ['North Peril', K.top * .5]]) { Y.length = 0; const r = g.G.data.runs.find(q => q.name === name) || g.G.data.runs.find(q => !q.g && q.length > 300), m = { s: g.Rn.startOf(r) }; g.startAt(G.pointOn(r, m.s), null, ''); const d = await get(k); last = null; run(secs, i => { const p = d.p, at = p.clone().setY(p.y + .4).project(g.cam), saw = !d.pack?.in && Math.max(Math.abs(at.x), Math.abs(at.y)) < 1.1 && at.z < 1 && d.away < 120, q = gap(d); if (i > 90) { n++; o.seen += saw || d.pack?.in ? 1 : 0; o.near += q < 12 ? 1 : 0; } if (saw) { if (sawIt) o.top = Math.max(o.top, d.sp); /* the frame it comes into sight does not count */ Y.push(d.fig.group.position.y + d.P.y); const y = Y.slice(-3); if (y.length === 3 && !d.tum && i > 90) shook.push(Math.abs(y[2] - 2 * y[1] + y[0]) * 367); } else Y.length = 0; if (last && !d.pack?.in && !last[3]) { const j = Math.hypot(p.x - last[0], p.z - last[1]); if (j > 1.2 && (saw || sawIt)) bad(`${K.id} jumps ${j.toFixed(1)} m in sight on ${r.name} at ${(i / 60).toFixed(1)} s`); } last = [p.x, p.z, 0, d.pack?.in]; sawIt = saw; if (!d.pack?.in) { if (g.hits(p.x, p.z, p.y + .15, d.pad - .08)) bad(`${K.id} is inside something on ${r.name}`); if (q < .45 && b.speed > 2) bad(`${K.id} under the skis on ${r.name}`); if (d.away < 20 && !d.air && i % 5 === 0) { const [lo] = feet(d); o.low = Math.min(o.low, lo); if (lo < (r.g ? -.10 : -.20)) { o.deep = (o.deep || 0) + 1; if (o.deep > 3) bad(`${K.id} has a paw ${(-lo * 100).toFixed(0)} cm in the ground on ${r.name}`); } } } return g.state !== 'ski' || m.s > r.length - 12; }, () => steer(r, m, cap)); }
      o.seen = Math.round(o.seen / n * 100); o.near = Math.round(o.near / n * 100); o.top = +o.top.toFixed(1); o.low = +o.low.toFixed(3); shook.sort((a, c) => a - c); o.shake = [.5, .98].map(q => +(shook[Math.floor(shook.length * q)] || 0).toFixed(1)); if (o.shake[0] > 1.3 || o.shake[1] > 3.6) bad(`${K.id} bounces: ${o.shake} g`); if (o.top > K.top * 1.08) bad(`${K.id} runs ${o.top} m/s in sight`); if (o.seen < 70) bad(`${K.id} in sight only ${o.seen}% of the time`);
      // stop: it comes and sits, paws on the snow
      const r = g.Rn.run('Sunspot'); g.startAt(G.pointOn(r, 60), null, ''); let d = await get(k); const m = { s: 60 }; run(3, null, () => steer(r, m, 9)); o.sits = run(12, () => d.sit > .95 && !d.pack?.in && b.speed < .2, () => ({ steer: 0, brake: 1, push: 0 })); run(1); const [lo, hi] = feet(d, true); /* the hind ones are tucked under it */ if (o.sits === null) bad(`${K.id} does not sit when you stop`); else if (gap(d) > 2.4 || gap(d) < .8) bad(`${K.id} sits ${gap(d).toFixed(1)} m away`); if (lo < -.05 || hi > .07) bad(`${K.id} sits with paws from ${(lo * 100).toFixed(0)} to ${(hi * 100).toFixed(0)} cm`); o.sits = +(o.sits ?? 0).toFixed(1);
      // fall: it comes to you; a patrol dog then goes to what you lost
      b.fall('Test', 1); g.frame(1 / 60); let help = 0, find = 0; run(9, () => { help = Math.max(help, d.mode === 'help' && gap(d) < 2.6 ? 1 : 0); if (d.mode === 'find') find = 1; return b.down <= 0 && !g.gear?.busy && !g.gear?.lost; }); if (!help) bad(`${K.id} does not come when you fall`); o.finds = find;
      // the chair: a seat of its own, and nobody else in it
      const L = g.lifts.find(l => l.name === 'Roundhouse'); g.boardLift(L); g.frame(1 / 60); g.frame(1 / 60); const c = D.riders()[0]; if (!c) bad(`${K.id} has no seat on the chair`); else { if (c.seat === (g.ride.seat || 0)) bad(`${K.id} sits in your seat`); const d0 = d.fig.group.position.distanceTo(g.hero.group.position); run(3); const d1 = d.fig.group.position.distanceTo(g.hero.group.position); if (Math.abs(d1 - d0) > .05 || d1 > .9) bad(`${K.id} slides about on the chair: ${d0.toFixed(2)} to ${d1.toFixed(2)} m`); }
      // fast: a big dog keeps up, a small one rides in the pack and gets out again
      const R = g.Rn.run('Sunspot'), M = { s: 25 }; g.startAt(G.pointOn(R, 25), null, ''); d = await get(k); let inPack = 0, fast = 0; run(11, () => { inPack ||= d.pack?.in ? 1 : 0; fast = Math.max(fast, b.speed); return M.s > R.length - 30; }, () => ({ ...steer(R, M, 19), push: b.speed < 17 ? 1 : 0 })); o.fast = +fast.toFixed(1); if (!!K.small !== !!inPack && fast > K.top * 1.15) bad(`${K.id} ${inPack ? 'rides' : 'does not ride'} in the pack`); if (!K.small) { if (gap(d) > 50) bad(`${K.id} falls ${gap(d).toFixed(0)} m behind`); o.back = run(12, () => gap(d) < 4, () => ({ steer: 0, brake: 1, push: 0 })); if (o.back === null) bad(`${K.id} does not catch up when you stop`); d.calm = 0; d.sp = 9; d.tumble(); if (!d.tum) bad(`${K.id} cannot fall`); else if (run(4, () => !d.tum) === null) bad(`${K.id} does not get up`); } if (inPack) { const t = run(9, () => !d.pack.in && !d.air, () => ({ steer: 0, brake: 1, push: 0 })); if (t === null) bad(`${K.id} stays in the pack when you stop`); } }
    // what it costs: one frame of thinking, for one dog and for four
    const d = D.pack.get('me').dog, a = performance.now(); for (let i = 0; i < 400; i++) D.update(1 / 60); out.msPerPicture = +((performance.now() - a) / 400).toFixed(3); D.pick(0); g.frame(1 / 60); if (D.pack.size || g.scene.children.includes(d.fig.group)) bad('the dog stays after you gave it up'); return out;
  } finally { D.pick(was.kind); g.keys.clear(); g.post.render = draw; g.testing = was.testing; g.show('home'); g.goHome(g.lifts.find(l => l.name === 'Treeline Cirque')); }
}
/** The observed kinds of barrier and both Lakeview approach gaps. The lengths are estimates, not surveyed. */
export async function queueBarrierTest() {
  const { queueBarrierLayout } = await import('./js/landmarks.js'), { Lines } = await import('./js/lines.js'), bad = [];
  const lake = queueBarrierLayout('Lakeview');
  if (lake.kind !== 'rope' || lake.sections.length !== 2 || (lake.sections[1][0] - lake.sections[0][1]) * 3 < 5) bad.push('Lakeview: the outside approaches need a gap on both sides');
  if (queueBarrierLayout('Sherwood Express').kind !== 'rope') bad.push('Sherwood: use ropes');
  for (const name of ['Scott', 'Roundhouse']) if (queueBarrierLayout(name).kind !== 'green') bad.push(name + ': use green mesh');
  if (queueBarrierLayout('Summit Six').kind !== 'mesh') bad.push('Unverified lift changed');
  for (const deep of [1, 2, 7]) {
    const P = { L: { name: 'Lakeview' }, a0: 8, tail: 8 + (deep - 1) * 1.85 + 1.1, K: 2 };
    for (let j = 0; j <= P.K + 1; j++) {
      const end = Lines.ropeEnd(P, j), outer = j === 0 || j === P.K + 1;
      if (outer ? !(end < P.tail && end >= P.a0 - .2) : end !== P.tail) bad.push('Lakeview: incorrect rope endpoint for ' + deep + ' rows at divider ' + j);
    }
    P.L.name = 'Scott'; if (Lines.ropeEnd(P, 0) !== P.tail) bad.push('Other queue shortened');
  }
  return { bad };
}

/** Lift lines. Do the waits come out of a saved feed right, does nonsense in it do no harm, is it asked politely, and are live and typical never mixed up? Then stand in line at every lift for each of these minutes: does it move, does everybody keep clear of poles, ropes,
 *  whatever is built there, each other and the chairs, with their skis on the snow, and do you always end on a chair, also when you skip at any moment? of and part share the lifts out between windows. `bad` should be empty. */
export async function lineTest({ mins = [1, 4, 12], of = 1, part = 0 } = {}) {
  const g = window.game, Li = g.Lines, { G, Lf } = g, $ = id => document.getElementById(id), out = { lifts: 0, seconds: 0, people: 0, closest: 9, bad: [] }, bad = s => { if (out.bad.length < 25 && !out.bad.includes(s)) out.bad.push(s); }, pause = ms => new Promise(r => setTimeout(r, ms)), key = c => dispatchEvent(new KeyboardEvent('keydown', { code: c, key: c, bubbles: true })), was = { wait: Li.wait, report: g.report, day: g.day, use: g.useReport, dog: g.Dogs.kind, testing: g.testing, habit: $('linesopt').value }, draw = g.post.render, habit = v => { $('linesopt').value = v; $('linesopt').onchange(); };
  g.testing = true; g.taught = true; g.post.render = () => {};
  try {
    // typical on every kind of day, and nothing is asked of anybody
    const chairs = g.lifts.filter(l => l.seats), own = { ...g.today, date: new Date().toLocaleDateString('en-CA'), given: undefined, past: undefined, closed: [], midOnly: false }, say = name => { Li.paint(); const s = $('waitsay').textContent; if (!/typical/.test(s) || /live/i.test(s)) bad(`${name}: it says "${s}"`); for (const L of chairs) { const w = Li.wait(L); if (!w || !(w.min >= 0 && w.min <= 30)) bad(`${name}: ${L.name} ${w?.min} min`); if (/live/i.test(Li.words(L))) bad(`${name}: the map says "${Li.words(L)}"`); } };
    Object.assign(g, { useReport: true, day: 0, report: own }); g.layFrom(); say('today'); g.report = { ...own, date: '2026-02-03' }; say('an old report'); g.report = own; g.useReport = false; say('no report'); g.useReport = true; if (performance.getEntriesByType('resource').some(e => /mtnpowder/.test(e.name))) bad('the game still reads the lift feed');
    for (const [a, b, c] of [['2026-12-31', 'Thursday', true], ['2027-01-18', 'Monday', true], ['2027-01-25', 'Monday', false], ['2027-02-15', 'Monday', true], ['2027-02-20', 'Saturday', true], ['2027-02-22', 'Monday', false], ['2026-11-27', 'Friday', true], ['2026-02-03', 'Tuesday', false]]) { const d = Li.dayOf(a); if (d.name !== b || d.holiday !== c) bad(`${a} is a ${d.holiday ? 'holiday ' : ''}${d.name}`); } const T = o => Li.typical('Summit Six', { date: '2026-02-03', ...o }); if (!(T({ closed: 5 }) > T() && T({ fresh: 12 }) > T() && T({ date: '2026-02-07' }) > T() && T({ hour: 15.5 }) < T())) bad('typical waits do not follow the day');
    // standing in every line
    habit('on'); const V = g.cam.position.clone().constructor, M = g.hero.group.matrixWorld.clone(), I = M.clone(), v = new V(), force = (L, min) => { Li.wait = l => (l.parent || l) === L ? { min } : was.wait.call(Li, l); }, near = L => { const b = L.bottom, d = b.d; g.startAt({ x: b.x - d[0] * 24, z: b.z - d[1] * 24, dx: d[0], dz: d[1] }, null, ''); for (let i = 0; i < 3; i++) g.frame(1 / 30); }, folk = L => { const o = []; Li.folk(g.cam, (k, m) => { const e = m.elements; if (Math.hypot(e[12] - L.bottom.x, e[14] - L.bottom.z) < 34) o.push([e[12], e[13], e[14], e[8], e[10], e[9]]); }); return o; }, local = (L, x, z) => { const b = L.bottom, d = b.d; x -= b.x; z -= b.z; return [-(x * d[0] + z * d[1]), -x * d[1] + z * d[0]]; };
    for (const [li, L] of chairs.entries()) { if (li % of !== part) continue; out.lifts++; const P = Li.plan(L), spots = new Map(), N = Math.round(L.lap / L.gap); if (P.deep < 2) bad(`${L.name}: lanes for ${P.deep} rows`);
      for (const min of mins) { force(L, min); near(L); g.lineUp(L); const q = Li.q, tag = `${L.name}, ${min} min`; if (!q || g.state !== 'line') { bad(tag + ': no line'); continue; } const first = folk(L).length; let t = 0, x = -1, a = 99, left = 1e9, mates = 0;
        for (let i = 0; t < 30 && g.state === 'line'; i++) { g.frame(1 / 30); t += 1 / 30; if (g.state !== 'line') break; if (q.x < x) bad(tag + ': it goes back'); x = q.x; const m = parseInt($('lineleft').textContent) || 0; if (m > left) bad(tag + ': the minutes go up'); left = m; if (i % 4) continue; const F = folk(L), b = g.body.p, all = [[b.x, b.y, b.z, -Math.sin(b.h || g.body.h), Math.cos(g.body.h), 0, 1], ...F]; if (local(L, b.x, b.z)[0] > a + .01) bad(tag + ': you move back'); a = local(L, b.x, b.z)[0]; mates = F.filter(p => Math.abs(local(L, p[0], p[2])[0] - a) < .2 && a < 0).length; out.people = Math.max(out.people, F.length);
          const C = []; for (let k = -2; k < 2; k++) { const tt = ((k + N) % N) * L.gap + (L.t % L.gap); Lf.chairFrame(L, tt, M); C.push(I.copy(M).invert().clone()); }
          for (const [j, p] of all.entries()) { const [px, py, pz, zx, zz] = p, [pa, ps] = local(L, px, pz), who = j ? 'somebody' : 'you'; spots.set(Math.round(px * 7) + ',' + Math.round(pz * 7), [px, py, pz]); if (Math.abs(py - G.heightBase(px, pz)) > .03) bad(`${tag}: ${who} off the snow`); const h = Math.hypot(zx, zz) || 1; for (const e of [-.8, .7]) { const u = px + zx / h * e, w = pz + zz / h * e, y = j ? py + (p[5] / h) * e : G.heightBase(u, w), c = y - G.heightBase(u, w); if (c < -.13 || c > .22) bad(`${tag}: ski ${(c * 100).toFixed(0)} cm from the snow`); } const c = g.hits(px, pz, py, -.09); if (c) bad(`${tag}: ${who} in "${c.why}" at ${pa.toFixed(1)}, ${ps.toFixed(1)}`);
            if (pa > P.a0 - .2 && pa < P.tail) for (let k = 0; k <= P.K + 1; k++) if (pa < Li.ropeEnd(P, k) && Math.abs(ps - (k > P.K ? P.right : P.left + k * P.W)) < .2) bad(`${tag}: ${who} in a rope`); if (pa > -3.1) for (const c of C) { v.set(px, py, pz).applyMatrix4(c); if (Math.abs(v.x) < L.edge + .12 && Math.abs(v.z) < .45) bad(`${tag}: ${who} in a chair's way at ${pa.toFixed(1)}, ${ps.toFixed(1)}`); } for (let k = 0; k < j; k++) { const e = Math.hypot(px - all[k][0], pz - all[k][2]); out.closest = Math.min(out.closest, +e.toFixed(2)); if (e < .42) bad(`${tag}: ${who} and another ${e.toFixed(2)} m apart at ${pa.toFixed(1)}, ${ps.toFixed(1)}`); } } }
        out.seconds = Math.max(out.seconds, +t.toFixed(1)); const r = g.ride; if (g.state !== 'ride' || r?.L !== L) { bad(`${tag}: ends in ${g.state}`); continue; } if (t > 25.2) bad(`${tag}: ${t.toFixed(1)} s`); if (Math.abs(r.t - L.on) > .3 || !(r.seat >= 0 && r.seat < L.seats)) bad(`${tag}: on a chair ${r.t.toFixed(1)} s out, seat ${r.seat}`); const on = Lf.seated(L).filter(c => Math.abs(c.t - r.t) < 1).flatMap(c => c.who.filter((w, k) => w && k !== r.seat)).length; if (on !== mates) bad(`${tag}: ${mates} stood beside you, ${on} sit there`); if (min > 3 && first < L.seats * 2) bad(`${tag}: only ${first} people`); }
      // what is drawn there: does any of it pass through a place where somebody stood?
      const cells = new Map(), K = (x, z) => Math.floor(x) + ',' + Math.floor(z), A = [0, 1, 2, 3].map(() => new V()); for (const p of spots.values()) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const k = K(p[0] + i, p[2] + j); (cells.get(k) || cells.set(k, []).get(k)).push(p); } g.scene.updateMatrixWorld(); g.scene.traverse(o => { const E = o.geometry, m = o.material, p = E?.attributes.position; if (!o.isMesh || o.isInstancedMesh || E.isInstancedBufferGeometry || !p || !(m.vertexColors || m.map)) return; if (!E.boundingSphere) E.computeBoundingSphere(); v.copy(E.boundingSphere.center).applyMatrix4(o.matrixWorld); if (Math.hypot(v.x - L.bottom.x, v.z - L.bottom.z) > E.boundingSphere.radius + 30) return; const X = E.index, n = (X ? X.count : p.count) / 3, [a, b, c, s] = A;
        for (let t = 0; t < n; t++) { [a, b, c].forEach((q, i) => q.fromBufferAttribute(p, X ? X.getX(t * 3 + i) : t * 3 + i).applyMatrix4(o.matrixWorld)); if (Math.hypot(a.x - L.bottom.x, a.z - L.bottom.z) > 40) continue; const q = Math.min(50, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / .15)); for (let u = 0; u <= q; u++) for (let w = 0; w <= q - u; w++) { s.copy(a).multiplyScalar(1 - (u + w) / q).addScaledVector(b, u / q).addScaledVector(c, w / q); for (const e of cells.get(K(s.x, s.z)) || []) if (s.y > e[1] + .4 && s.y < e[1] + 1.7 && Math.hypot(s.x - e[0], s.z - e[2]) < .17) { const [pa, ps] = local(L, e[0], e[2]); bad(`${L.name}: something built where somebody stands, ${pa.toFixed(1)}, ${ps.toFixed(1)}`); return; } } } });
      // skip at any moment, in every way there is; and the three ways of having no line
      for (const [i, u] of [0, .2, .45, .7, .9, .99].entries()) { force(L, 6); near(L); g.lineUp(L); if (!Li.q) { bad(L.name + ': no line to skip'); break; } L.t += Li.q.end * u; g.frame(1 / 60); [() => $('lineskip').click(), () => key('Enter'), () => key('Escape')][i % 3](); if (g.state !== 'ride' || g.ride.L !== L || Li.q || g.ride.t - L.on > L.gap + .1) bad(`${L.name}: skipping at ${u} leads to ${g.state}`); }
      force(L, .4); near(L); g.lineUp(L); if (g.state !== 'ride') bad(L.name + ': no wait, but a line'); force(L, 6); habit('skip'); near(L); g.lineUp(L); if (g.state !== 'ride') bad(L.name + ': always skip, but a line'); habit('on'); }
    // with a dog, and beside a friend
    const L = g.lifts.find(l => l.name === 'Roundhouse'), P = Li.plan(L); force(L, 8); g.Dogs.pick(1); near(L); for (let i = 0; i < 300 && !g.Dogs.pack.get('me')?.dog; i++) { g.frame(1 / 60); await pause(20); } g.lineUp(L); for (let i = 0; i < 200; i++) { g.frame(1 / 60); const d = g.Dogs.pack.get('me').dog, [da, ds] = local(L, d.p.x, d.p.z), lane = P.left + (Li.q.o % P.K) * P.W; if (i > 30 && (ds < lane + .08 || ds > lane + P.W - .08)) bad(`the dog sits across the rope, ${(ds - lane).toFixed(2)} of ${P.W} m`); if (i > 30 && Math.hypot(d.p.x - g.body.p.x, d.p.z - g.body.p.z) > 2.6) bad('the dog stays behind'); } Li.leave(); g.Dogs.pick(0);
    const F = g.Friends.list, sk = new g.K.Skier(g.scene, { level: 2 }), pal = { here: true, lift: null, rt: 0, seat: 0, name: 'Ann', rank: 1, dog: 0, colour: '#fff', p: sk.group.position, s: { v: new V(), air: false, down: false }, sk, buf: [], q: { id: 'x' }, label() {} }; try { near(L); g.lineUp(L); Li.step(0); const { x, y, z } = g.body.p; Li.leave(); pal.p.set(x, y, z); F.push(pal); near(L); g.lineUp(L); const d = Math.hypot(g.body.p.x - x, g.body.p.z - z); if (!Li.q || d < .7 || d > 2.3) bad(`a friend in line stands ${d.toFixed(1)} m from you`); for (let i = 0; i < 90; i++) { g.frame(1 / 60); if (Li.q) for (const p of folk(L)) if (Math.hypot(p[0] - x, p[2] - z) < .7) bad('somebody stands in your friend'); } if (Li.q) Li.leave(); } finally { const i = F.indexOf(pal); if (i >= 0) F.splice(i, 1); g.scene.remove(sk.group); }
    // the crowd's own way to the chair
    near(L); const some = g.crowd.all.slice(0, 6), b = L.bottom; some.forEach((o, i) => { Object.assign(o, { mode: 'line', L, leg: 0, turn: i, wait: 1, down: 0, v: 3 }); o.p.set(b.x + b.d[0] * (4 + i * 3) + b.d[1] * (i % 2 ? 11 : -11), 0, b.z + b.d[1] * (4 + i * 3) - b.d[0] * (i % 2 ? 11 : -11)); }); let got2 = 0; const gone = new Set(); for (let t = 0; t < 150 && gone.size < 6; t += 1 / 30) { g.frame(1 / 30); for (const o of some) { if (gone.has(o)) continue; if (o.mode !== 'line') { gone.add(o); got2++; continue; } if (o.v < .2 && g.hits(o.p.x, o.p.z, o.p.y, -.09)) bad('a skier of the crowd waits in a pole'); if (o.v < .2 && folk(L).some(p => Math.hypot(p[0] - o.p.x, p[2] - o.p.z) < .4)) bad('a skier of the crowd waits in somebody'); } } out.crowd = `${got2} of 6 got on`; if (got2 < 6) bad(`only ${got2} of 6 skiers of the crowd got on`);
    const a = performance.now(); near(L); for (let i = 0; i < 300; i++) Li.folk(g.cam, () => {}); out.msPerLook = +((performance.now() - a) / 300).toFixed(3); return out;
  } finally { Object.assign(Li, { wait: was.wait }); Object.assign(g, { report: was.report, day: was.day, useReport: was.use, testing: was.testing }); if (Li.q) Li.leave(); habit(was.habit); g.Dogs.pick(was.dog); g.layFrom(); g.post.render = draw; g.keys.clear(); g.show('home'); g.goHome(g.lifts.find(l => l.name === 'Treeline Cirque')); }
}
/** Cornices and wind lips in a dry spell, an ordinary winter, a southwest storm and a northeast wind. Do they stand on the side the wind blows to, grow with wind and snow, and keep off run middles, chairs, stations, houses and signs? Can every tall one be
 *  dropped, slowly and fast? Is the ground that is drawn the ground you hit? Does the same report always give the same ones? `bad` should be empty. */
export async function lipTest({ drops = true } = {}) {
  const g = window.game, { G, body: b, Lf, Vi } = g, Li = await import('./js/lips.js'), { THREE } = await import('./js/core.js'), out = { bad: [] }, bad = t => { if (out.bad.length < 24) out.bad.push(t); }, was = { use: g.useReport, report: g.report, day: g.day }, V3 = THREE.Vector3;
  const day = { date: '2026-02-10', temp: 24, hi: 29, lo: 16, sky: 'clear', dir: 'SW' }, REP = { calm: { ...day, new24: 0, new5: 0, depth: 48, wind: 5, gust: 10 }, winter: { ...day, new24: 4, new5: 12, depth: 80, wind: 14, gust: 28 }, storm: { ...day, new24: 26, new72: 49, new5: 66, depth: 84, wind: 42, gust: 62 }, northeast: { ...day, new24: 10, new5: 14, depth: 80, wind: 35, gust: 58, dir: 'NE' } };
  const fly = (q, v) => { const back = 1.5 + q.h * .7 + v * .6, x = q.x - q.nx * back, z = q.z - q.nz * back, h = Math.atan2(q.nx, -q.nz); b.place(x, z, h); b.v.set(q.nx * v, 0, q.nz * v); b.falls = 0; let top = 0, air = 0, stone = 0, lowest = b.p.y; const y0 = G.height(q.x - q.nx * .5, q.z - q.nz * .5); for (let i = 0; i < 1100; i++) { const p = (b.p.x - q.x) * q.nx + (b.p.z - q.z) * q.nz; b.step({ steer: Math.max(-1, Math.min(1, wrap((b.air && b.speed > 2 ? Math.atan2(b.v.x, -b.v.z) : h) - b.h) * 3)), brake: 0, push: p < 0 && b.speed < v ? 1 : 0, jump: 0 }); b.event = null; if (b.air) { air += 1 / 120; } else { if (air > .12 && p > 0) { top = air; } if (top || b.down > 0) break; air = 0; } lowest = b.p.y; } stone = G.rockAt(b.p.x, b.p.z) > .3 || /rock|tree|boulder/i.test(b.falls ? b.why : ''); return { air: top || air, fell: b.falls ? b.why : '', stone, down: y0 - b.p.y, past: (b.p.x - q.x) * q.nx + (b.p.z - q.z) * q.nz }; };
  try { g.useReport = true; for (const [name, r] of Object.entries(REP)) {
    g.report = { ...r, given: 1 }; g.day = 0; g.layFrom(); const t0 = performance.now(); Li.grow(g.c); const ms = performance.now() - t0, N = Li.now, H = N.map(q => q.h).sort((a, c) => a - c), ne = q => q.nx * .743 - q.nz * .669, tall = N.filter(q => q.h > .5), o = out[name] = { metres: N.length * 4, usual: +(H[H.length >> 1] || 0).toFixed(1), tallest: +(H.at(-1) || 0).toFixed(1), loadedSide: Math.round(tall.filter(q => ne(q) > 0).length / (tall.length || 1) * 100), fresh: 0, freshLee: 0, ms: Math.round(ms) };
    const w = g.c.windFrom * Math.PI / 180, fr = N.filter(q => q.storm > .3); o.fresh = fr.length * 4; o.freshLee = Math.round(fr.filter(q => -q.nx * Math.sin(w) + q.nz * Math.cos(w) > 0).length / (fr.length || 1) * 100); let sum = 7; for (const v of Li.pixels) sum = (sum * 31 + v) | 0; Li.grow(g.c); let again = 7; for (const v of Li.pixels) again = (again * 31 + v) | 0; if (sum !== again) bad(name + ': the same report gives other lips');
    for (const R of G.data.runs) for (let s = 0; s < R.length; s += 4) { const p = G.pointOn(R, s), h = Li.lipHeight(p.x, p.z); if (h > .15) { bad(`${name}: ${h.toFixed(1)} m over the middle of ${R.name}`); break; } if (R.g || R.d === 'easy' || R.d === 'intermediate') { const k = [-R.w, -R.w / 2, R.w / 2, R.w].map(u => Li.lipHeight(p.x - p.dz * u, p.z + p.dx * u)).find(v => v > .6); if (k) { bad(`${name}: ${k.toFixed(1)} m on ${R.name}`); break; } } }
    for (const L of g.lifts) for (const q of L.loop) if (Li.lipHeight(q[0], q[2]) > .12) { bad(`${name}: under ${L.name}`); break; } for (const q of [...Lf.solids, ...Vi.solids, ...Vi.posts]) if (Li.lipHeight(q.x, q.z) > .2) { bad(`${name}: at ${q.why || 'something solid'} ${Math.round(q.x)}, ${Math.round(q.z)}`); break; }
    if (drops) { const T = [], d = o.drops = { tries: 0, landed: 0, rock: 0, air: 0 }; for (const q of [...N].sort((a, c) => c.h - a.h)) if (q.h >= 1.5 && b.allowed(q.x + q.nx * 12, q.z + q.nz * 12) && T.every(t => Math.hypot(t.x - q.x, t.z - q.z) > 22)) T.push(q); for (const q of T) for (const v of [3, 9]) { const k = fly(q, v); d.tries++; if (k.stone) { d.rock++; continue; } d.air = Math.max(d.air, +k.air.toFixed(1)); if (!k.fell && k.past > 0 && k.down > q.h * .45) d.landed++; else bad(`${name}: ${q.h.toFixed(1)} m at ${Math.round(q.x)}, ${Math.round(q.z)}, ${v} m/s: ${k.fell || `air ${k.air.toFixed(1)} s, ${k.past.toFixed(1)} m past, ${k.down.toFixed(1)} m down`}`); } }
    if (name === 'storm') { // draw the ground alone from above, with its own shader writing down where each dot lies, and compare
      const A = g.scene.children.find(m => m.updatePatches), m0 = A.children[0].material, mat = new THREE.ShaderMaterial({ uniforms: m0.uniforms, defines: m0.defines, lights: true, vertexShader: m0.vertexShader, fragmentShader: 'varying vec3 vP;varying float vF;void main(){gl_FragColor=vec4(vP,vF);}' }), n = 96, rt = new THREE.WebGLRenderTarget(n, n, { type: THREE.FloatType }), cam = new THREE.PerspectiveCamera(40, 1, .5, 200), sc = new THREE.Scene(), px = new Float32Array(n * n * 4), e = []; let parent = A.parent; A.children[0].material = mat; sc.add(A);
      for (const q of [...N].sort((a, c) => c.h - a.h).filter((_, i) => i % 40 === 0).slice(0, 12)) { const y = G.height(q.x, q.z); cam.position.set(q.x + q.nx * 2, y + 22, q.z + q.nz * 2); cam.lookAt(q.x + q.nx * 2, y, q.z + q.nz * 2 - .001); cam.updateMatrixWorld(); A.updatePatches(cam); g.R.setRenderTarget(rt); g.R.setClearColor(0, 0); g.R.clear(); g.R.render(sc, cam); g.R.readRenderTargetPixels(rt, 0, 0, n, n, px); for (let i = 0; i < n * n; i++) if (px[i * 4 + 3] === 0 || px[i * 4 + 3] === 1) { const x = px[i * 4], z = px[i * 4 + 2], a = Li.lipAt(x, z); if (!x || a.A > .1 && a.s > -.6 && a.s < 1.3 || G.rockCell(x, z) > .03 || b.well(x, z) > .005) continue; /* rock has its own roughness, wells are drawn by the track map */ e.push(Math.abs(px[i * 4 + 1] - G.height(x, z))); } }
      g.R.setRenderTarget(null); A.children[0].material = m0; parent.add(A); rt.dispose(); mat.dispose(); e.sort((a, c) => a - c); o.drawn = { dots: e.length, usual: +e[e.length >> 1].toFixed(3), worst1in100: +e[Math.floor(e.length * .99)].toFixed(2) }; if (!e.length || o.drawn.worst1in100 > .25) bad('the ground drawn is not the ground hit'); } }
    const { calm, winter, storm, northeast: e } = out; if (!(calm.tallest < winter.tallest && winter.usual <= storm.usual && storm.metres > winter.metres * .9 && winter.metres > calm.metres * .9)) bad('they do not grow with snow and wind'); if (calm.loadedSide < 85 || winter.loadedSide < 85 || storm.loadedSide < 85) bad('too many on the windward side'); if (storm.freshLee < 95 || e.freshLee < 95 || e.fresh < 400) bad('fresh ones are not where the wind drops its snow'); if (calm.fresh) bad('fresh lips without wind or snow');
  } finally { g.useReport = was.use; g.report = was.report; g.day = was.day; g.layFrom(); g.show('home'); } return out;
}

/** Does every post of every lift station reach the ground? Looks straight down the drawn triangles at each thing you can hit there, with the least snow. `bad` should be empty. */
export async function postTest() {
  const g = window.game, { G, Lf } = g, { THREE } = await import('./js/core.js'), was = { r: g.report, u: g.useReport, d: g.day }, out = { posts: 0, bad: [] }, ray = new THREE.Raycaster(), dir = new THREE.Vector3(0, 1, 0);
  try { g.useReport = true; g.day = 0; g.report = { date: '2026-12-08', new24: 0, new5: 0, depth: 14, depthLow: 8, temp: 31, hi: 38, lo: 22, wind: 5, gust: 9, sky: 'clear', dir: 'SW', given: 1 }; g.layFrom(); g.scene.updateMatrixWorld(true); const M = []; g.scene.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.geometry.isInstancedBufferGeometry && o.geometry.attributes.position && o.material.vertexColors) M.push(o); });
    for (const q of Lf.solids) { if (q.why !== 'Hit the lift station' || q.r > 1.1) continue; out.posts++; const y = G.heightBase(q.x, q.z); let low = Infinity; for (const [a, b] of [[0, 0], [.12, 0], [-.12, .1], [0, -.14]]) { ray.set(new THREE.Vector3(q.x + a, y - 25, q.z + b), dir); ray.far = 40; for (const m of M) { const s = m.material.side; m.material.side = THREE.DoubleSide; const h = ray.intersectObject(m, false)[0]; m.material.side = s; if (h) low = Math.min(low, h.point.y); } } if (low > y + .1) out.bad.push(`${Math.round(q.x)}, ${Math.round(q.z)}: ${low === Infinity ? 'nothing there' : (low - y).toFixed(1) + ' m above the snow'}`); } return out;
  } finally { Object.assign(g, { report: was.r, useReport: was.u, day: was.d }); g.layFrom(); }
}

/** Powder skis against the usual pair: do they ride higher and faster in deep snow, turn wider and hold less on hard snow, and does nothing end up under the snow? `bad` should be empty. */
export function skiTest() {
  const g = window.game, { G, body: b } = g, was = { w: b.wide, r: g.report, u: g.useReport, d: g.day }, out = { bad: [] }, ride = (r, s, v, steer, secs) => { const p = G.pointOn(r, s); b.place(p.x, p.z, Math.atan2(p.dx, -p.dz)); b.v.set(p.dx * v, 0, p.dz * v); let sink = 0, n = 0, top = 0; const h0 = b.h; for (let i = 0; i < secs * 120; i++) { b.step({ steer, brake: 0, push: 0, jump: 0 }); b.event = null; if (b.down) break; sink += b.sink; n++; top = Math.max(top, b.speed); } return { sink: sink / n, end: b.speed, top, turned: Math.abs(b.h - h0), fell: b.down > 0 }; };
  try { g.useReport = true; g.day = 0; const day = { date: '2026-02-10', temp: 20, hi: 26, lo: 14, sky: 'clear', dir: 'SW', depth: 96, wind: 8, gust: 14, given: 1 }; for (const [name, rep, run, v, steer] of [['powder', { ...day, new24: 16, new5: 26 }, 'North Peril', 6, 0], ['groomed', { ...day, new24: 0, new5: 2 }, 'Alpine Bowl', 11, .8]]) { g.report = rep; g.layFrom(); const r = g.G.data.runs.find(q => q.name === run), o = out[name] = {}; for (const w of [0, 1]) { b.wide = w; const k = ride(r, 60, v, steer, name === 'powder' ? 6 : 2); o[w ? 'wide' : 'usual'] = Object.fromEntries(Object.entries(k).map(([a, q]) => [a, typeof q === 'number' ? +q.toFixed(2) : q])); } }
    const { powder: p, groomed: c } = out; if (!(p.wide.sink < p.usual.sink * .85)) out.bad.push('they do not float'); if (!(p.wide.end > p.usual.end)) out.bad.push('they are not faster in powder'); if (!(c.wide.turned < c.usual.turned)) out.bad.push('they turn as sharply on hard snow'); return out;
  } finally { b.wide = was.w; Object.assign(g, { report: was.r, useReport: was.u, day: was.d }); g.layFrom(); }
}

/** Scott's beta road: the hairpin stays groomed and makes a gentler, continuous descent. */
export function scottHairpinTest() {
  const { G } = window.game, P = G.data.strips?.roads.find(P => P.some(([x, z]) => Math.hypot(x - 930.3, z + 488.7) < 1));
  if (!P) return { skipped: 'No beta Scott hairpin' };
  const b = P.findIndex(([x, z]) => Math.hypot(x - 930.3, z + 488.7) < 1);
  let maxGrade = 0, maxCross = 0, minGroom = 1;
  for (let i = b - 2; i <= b + 4; i++) {
    const [x, z] = P[i], [ax, az] = P[i - 1], [bx, bz] = P[i + 1];
    maxGrade = Math.max(maxGrade, Math.abs(G.heightBase(x, z) - G.heightBase(ax, az)) / Math.hypot(x - ax, z - az));
    const l = Math.hypot(bx - ax, bz - az), dx = 4 * (bz - az) / l, dz = 4 * (ax - bx) / l;
    maxCross = Math.max(maxCross, Math.abs(G.heightBase(x + dx, z + dz) - G.heightBase(x - dx, z - dz)) / 8);
    minGroom = Math.min(minGroom, G.groomAt(x, z));
  }
  return { maxGrade: +maxGrade.toFixed(3), maxCross: +maxCross.toFixed(3), minGroom: +minGroom.toFixed(3), pass: maxGrade < .17 && maxCross < .29 && minGroom > .9 };
}

/** Groomers fill only enclosed pits inside a packed strip; a plane, an open trough and off-piste remain untouched. */
export function divotTest() {
  const { G } = window.game, n = 25, c = 12 * n + 12, mask = new Uint8Array(n*n).fill(255), plane = () => Float32Array.from({ length:n*n }, (_,k) => 2200 + (k % n)*.5 + Math.floor(k/n)*.25), a = plane(), b = plane(), g = plane(), un = plane();
  a[c] -= 1.2; b[c] -= 1.2; un[c] -= 1.2;
  for (let j=0;j<n;j++) g[j*n+12] -= 1.2;
  const p = plane(), test = { plane: G.fillHollows(p,mask,n,n,()=>1), pit: G.fillHollows(a,mask,n,n,()=>1), ungroomed: G.fillHollows(b,mask,n,n,()=>0), openTrough: G.fillHollows(g,mask,n,n,()=>1), outsideMask: G.fillHollows(un,new Uint8Array(n*n),n,n,()=>1), fill: +(a[c]-b[c]).toFixed(3), packedWell: G.wellKeep(2,1), offPisteWell: G.wellKeep(-2,1), ungroomedWell: G.wellKeep(2,0), edgeWell: G.wellKeep(0,1) };
  test.pass = test.plane===0 && test.pit===1 && test.ungroomed===0 && test.openTrough===0 && test.outsideMask===0 && test.fill>.59 && test.fill<=.601 && test.packedWell===0 && test.offPisteWell===1 && test.ungroomedWell===1 && test.edgeWell>0 && test.edgeWell<1;
  return test;
}
/** Tofu uses the same gait/terrain/pack tests as the dogs, including getting in and out of the pack. */
export async function tofuTest() { return dogTest({kinds:[10],secs:14}); }

/** Run repeatable impacts, jumps and rail entries without moving the player. */
export async function motionTest() {
  const { Body, DT } = await import('./js/physics.js'), { skierContact } = await import('./js/people.js');
  const { V } = await import('./js/core.js'), { G, Rn } = window.game;
  const p = G.pointOn(Rn.run('Weasel Run'), 80), y = G.height(p.x, p.z), b = new Body(() => null);
  const coast = { steer: 0, jump: 0, brake: 0, push: 0 }, out = { checks: 0, bad: [] };
  const check = (good, name) => { out.checks++; if (!good) out.bad.push(name); };
  const reset = () => { b.place(p.x, p.z, 0); b.rails = []; };
  b.h_ = () => y;
  function meet(x, z, v, other, dy = 0) {
    reset(); b.p.y += dy; b.v.z = -v; b.speed = Math.abs(v);
    const start = b.p.clone(), from = V(p.x + x, y, p.z - z), dt = .05;
    const o = { p: from.clone(), v: Math.abs(other), h: other < 0 ? Math.PI : 0, down: 0, sk: { group: { scale: V(1, 1, 1) } } };
    b.p.z -= v * dt; o.p.z -= other * dt;
    skierContact(b, start, o, from, dt);
    return o;
  }
  meet(.7, 0, 14, 14); check(!b.down && b.speed === 14, 'parallel skiers');
  meet(0, -.6, 12, 4); check(!b.down && b.speed === 12, 'moving apart');
  meet(0, 1, 13, -9, 2); check(!b.down, 'jumping over a skier');
  const slow = meet(0, .8, 7, 5);
  check(!slow.down && !b.down && b.speed < 7 && slow.v > 5 && Math.abs(slow.v + b.speed - 12) < 1e-5, 'gentle contact');
  const hit = meet(0, 1.1, 28, -16);
  check(hit.down && b.down && b.event === 'fall', 'fast crossing between frames');
  meet(0, .92, 0, -9); check(b.down && b.speed > 3, 'struck from rest');
  reset(); b.hit = () => ({ x: p.x, z: p.z, rr: .65, why: 'post' });
  b.v.z = -8; b.speed = 8; b.collide();
  check(b.down && Math.abs(b.p.z - p.z - .65) < 1e-5, 'direct post impact');
  b.hit = () => null;
  reset(); b.v.x = 9; b.step({ ...coast, brake: 1 });
  check(!b.backing, 'sideways skid is not a reverse start');
  reset(); for (let j = 0; j < 90; j++) b.step({ ...coast, brake: 1, push: 1 });
  check(b.backing && b.v.z > 0 && b.v.z < 1.6 && !b.plant && !b.tuck, 'shuffle from rest');
  reset(); b.plant = b.tuck = 1; b.lat = 8; b.edge = 1; b.takeOff(1);
  check(!b.plant && !b.lat && !b.tuck && b.load === 1, 'leave the carved turn');
  b.p.y += 2; b.v.z = -12; b.edge = -1; b.step({ ...coast, steer: -1 });
  check(b.spin > 0 && b.v.x === 0, 'spin reversal has inertia and preserves trajectory');
  const land = (degrees, vy = -4) => {
    reset(); b.takeOff(1); b.h = b.spun = degrees * Math.PI / 180; b.airT = .7;
    b.v.set(0, vy, -10); b.step(coast);
  };
  land(130); check(!b.trick, 'partial spin');
  land(180); check(b.trick === 180 && b.switch && b.compress > .4 && b.v.y === 0, 'backwards landing');
  for (let j = 0; j < 30; j++) b.step(coast);
  check(Math.abs(b.h - Math.PI) < .1 && b.compress < .15, 'ride out backwards and rebound');
  land(90); check(b.down && !b.trick, 'sideways landing');
  land(360, -20); check(b.down && !b.trick, 'hard landing');
  land(360); check(!b.down && b.trick === 360, 'full rotation');
  const q = { x: p.x, z: p.z - 4, a: V(p.x, y + .55, p.z), b: V(p.x, y + .15, p.z - 8), dx: 0, dz: -1, w: .28, L: 8 };
  const rail = (gap, vy) => {
    reset(); b.rails = [q]; b.takeOff(1); b.p.set(p.x, y + .45 + gap, p.z - 2); b.v.set(0, vy, -8);
    return b.catchRail();
  };
  check(!rail(.18, -2) && !rail(-.25, -2) && !rail(0, 1), 'no rail snap from above, below or on ascent');
  check(rail(.01, -2) && Math.abs(b.p.y - y - .45) < 1e-5, 'land on the rail');
  const energy = () => b.v.lengthSq() * .5 + 9.81 * b.p.y, e = energy();
  for (let j = 0; j < 20; j++) b.step({ ...coast, jump: 1 });
  check(energy() < e, 'rail friction');
  b.step(coast); b.step(coast);
  check(!b.rail && b.air && b.v.y > 0, 'pop clear of the rail');
  return out;
}
