// Autopilot checks. In the console: (await import('./test.js')).all()
export function pilot(r, { cap = 13, log } = {}) {
  const { W, body: b } = window.game, s0 = W.startOf(r), p = W.pointOn(r, s0); b.place(p.x, p.z, Math.atan2(p.dx, -p.dz)); b.falls = 0; let t = 0, mx = 0, off = 0, last = s0; const why = {}, tr = [];
  while (t < 240) {
    let best = 1e9, s = last; for (let q = last - 10; q < last + 40; q += 2) { if (q < 0 || q > r.length) continue; const o = W.pointOn(r, q), d = Math.hypot(o.x - b.p.x, o.z - b.p.z); if (d < best) { best = d; s = q; } } last = s; if (s > r.length - 12) break; off = Math.max(off, best);
    const a = W.pointOn(r, s + 8 + b.speed * 1.1); let e = Math.atan2(a.x - b.p.x, -(a.z - b.p.z)) - b.h; e = Math.atan2(Math.sin(e), Math.cos(e));
    const i = { steer: Math.max(-1, Math.min(1, e * 2.2)), brake: b.speed > cap ? 1 : 0, push: b.speed < 4 ? 1 : 0, jump: 0 };
    for (let k = 0; k < 6; k++) { b.step(i); if (b.event === 'fall') why[b.why] = (why[b.why] || 0) + 1; b.event = null; } t += .05; mx = Math.max(mx, b.speed); if (isNaN(b.p.x)) return { t: NaN };
    if (log && Math.round(t * 20) % log === 0) tr.push([Math.round(s), +best.toFixed(1), +b.speed.toFixed(1), +e.toFixed(2), b.air ? 'air' : '', +(Math.acos(b.n.y) * 57.3).toFixed(0)].join(' '));
  }
  return { t: Math.round(t), mx: +mx.toFixed(1), falls: b.falls, why, off: Math.round(off), len: Math.round(r.length), tr };
}
export function all(o) { const { G } = window.game, bad = []; let n = 0; for (const r of G.data.runs) if (r.g && r.length >= 150) { n++; const q = pilot(r, o); if (!(q.t < 240) || q.falls) bad.push([r.id, r.name, JSON.stringify(q)]); } return { n, bad }; }
// A held turn on any slope must not gain more than gravity gives: checks energy step by step.
export function energy() { const { G, W, body: b } = window.game; let worst = 0; for (const r of G.data.runs.filter(r => r.g && r.length > 300)) for (const st of [-1, 1]) { const p = W.pointOn(r, r.length * .4); b.place(p.x, p.z, Math.atan2(p.dx, -p.dz)); b.v.set(p.dx * 12, 0, p.dz * 12); let e0 = null; for (let k = 0; k < 360 && b.down <= 0; k++) { b.step({ steer: st, brake: 0, push: 0, jump: 0 }); if (b.down > 0) break; const e = .5 * b.v.lengthSq() + 9.81 * b.p.y; if (k === 12) e0 = e; if (k > 12) worst = Math.max(worst, e - e0); } } return worst; }
