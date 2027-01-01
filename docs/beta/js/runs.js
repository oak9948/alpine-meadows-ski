// How the mountain connects: what each lift serves, what each run leads to, and pointing the way.
import { V, clamp } from './core.js';
import { data, heightBase, pointOn, normal } from './terrain.js';
// From the resort's trail map and the boards at the top of each chair.
const MENU = {
  'Summit Six': ['Alpine Bowl', 'Sunspot', 'Peril Ridge', "Pete's Peril", 'North Peril', 'D-8', 'D-7', 'D-6', 'D-5', 'Wolverine Bowl', 'Wolverine Saddle', "Idiot's Delight", 'Lower Beaver Entrance', 'South Beaver', 'Beaver Bowl', 'Estelle Bowl', "Bernie's Bowl", 'The Buttress', 'Top Alpine Bowl', 'High Traverse', 'Upper Saddle', 'Sun Bowl', 'Big Bend Bowl', 'S.P. Bowl', 'Grouse Saddle', 'Grouse Rock'],
  Roundhouse: ['Rock Garden', "Werner's Schuss", 'Charity', 'Dance Floor', 'Boomerang', "Ladies' Slalom", 'Sympathy Face', 'Banana Chute', 'Upper Weasel One', 'Loop Road'],
  'Alpine Bowl': ['Alpine Bowl', 'Palisades', 'High Traverse', 'Upper Saddle', 'CB Chute', 'Keyhole Slopes', 'The Keyhole', 'Lower Saddle', "Terry's Return", 'South Face', 'West Gully', 'East Gully', 'Sun Bowl', 'Big Bend Bowl', 'Big Bend Keyhole', 'S.P. Bowl', 'CK Bench'],
  Yellow: ["Ladies' Slalom", 'Dance Floor', 'Yellow Trail', 'Fall Line', 'Loop Road', 'Hot Wheels Gully'], Kangaroo: ['Kangaroo Main Run', "Nick's Run", 'Kangaroo Ridge'],
  'Treeline Cirque': ['Sherwood Run', "Nottingham's Notch", 'Hidden Knolls', 'Sherwood Cliffs', "Art's Knob", 'Expert Shortcut', 'Return Road', "Reily's Run", 'Weasel Run', 'East Creek', 'Skateboard Alley', 'To Lakeview'],
  'Sherwood Express': ['Sherwood Run', 'Robin Hood', 'Maid Marian', 'South Face Access', 'South Face', 'Sherwood Face', 'Counterweight Gully', 'Our Father', 'High Yellow Gully', 'High Yellow Face', 'West Gully', 'East Gully', 'Return Road', "Reily's Run"],
  Scott: ['Scott Ridge', "Bobby's Run", 'Standard Run', 'Summer Road', 'Winter Road', 'Scott Chute', 'Chute That Seldom Slides', 'Promised Land', 'Subway Cirque', 'Gentian Gully', 'Lower 40 Face', 'Lower 40 Gully', 'Lakeview to Weasel'],
  Lakeview: ['Outer Limits', 'Mountain View', "Scotty's Beam", 'Twilight Zone', 'Leisure Lane', 'Shooting Star', 'Scott Meadow', "Ray's Rut", "Reily's Run"], Meadow: ['Meadow Beginner Area', 'Tiegel'], Subway: ['Subway Beginner Area'] };
const MID = ['Weasel Run', 'East Creek', 'Skateboard Alley', 'Tiegel', 'Hot Wheels Gully', "Gunner's Knob", 'Return Road']; // from Treeline's mid-station
export let lifts = []; const byName = {};
export const run = n => byName[n];
export function connect(L) {
  lifts = L; for (const r of data.runs) byName[r.name] = r;
  const H = (r, s) => { const p = pointOn(r, s); return heightBase(p.x, p.z); };
  for (const r of data.runs) { // where skiers go when a run ends
    const e = r.pts.at(-1), y = heightBase(...e); r.top = Math.round(H(r, 0) * 3.28084); r.drop = Math.round((H(r, 0) - H(r, r.length)) * 3.28084); r.next = [];
    r.lift = lifts.filter(l => l.seats && Math.hypot(l.bottom.x - e[0], l.bottom.z - e[1]) < 120).sort((a, b) => Math.hypot(a.bottom.x - e[0], a.bottom.z - e[1]) - Math.hypot(b.bottom.x - e[0], b.bottom.z - e[1]))[0] || null;
    for (const q of data.runs) { if (q === r) continue; let bd = 48, bs = -1; for (let s = 0; s < q.length - 60; s += 9) { const p = pointOn(q, s), d = Math.hypot(p.x - e[0], p.z - e[1]); if (d < bd) { bd = d; bs = s; } } if (bs >= 0 && y - H(q, q.length) > 6 && H(q, bs) < y + 4) r.next.push([q, bs, bd]); }
    r.next.sort((a, b) => (a[0].g ? 0 : 30) + a[2] - (b[0].g ? 0 : 30) - b[2]);
  }
  const setOff = (l, t, menu) => { const n = normal(t.x, t.z, V(), 14); l.menu = menu.map(run).filter(Boolean); const p = { x: t.x + t.d[0] * 15, z: t.z + t.d[1] * 15 }, f = l.menu[0], q = f ? near(f, p.x, p.z, f.length * .5) : null, g = q ? pointOn(f, q.s + 26) : { x: p.x + n.x * 20, z: p.z + n.z * 20 }, a = g.x - p.x, b = g.z - p.z, len = Math.hypot(a, b) || 1; l.spawn = { ...p, dx: a / len, dz: b / len }; };
  for (const l of lifts) if (l.seats) { setOff(l, l.top, MENU[l.name] || []); const i = l.T.findIndex(t => t.mid); if (i > 0) { const t = l.T[i]; l.stop = { name: l.name + ' mid-station', parent: l, top: t, bottom: l.bottom, seats: l.seats, S: l.S, feet: Math.round(t.g * 3.28084), length: 0 }; setOff(l.stop, t, MID.filter(n => { const q = run(n), a = near(q, t.x, t.z); return heightBase(q.pts.at(-1)[0], q.pts.at(-1)[1]) < t.g - 8 && a.d < 420; })); } }
}
/** The closest point on a run: distance along it, and how far away. */
export function near(r, x, z, max = r.length) { let d = 1e9, s = 0; const P = r.pts, L = r.len; for (let i = 1; i < P.length && L[i - 1] < max; i++) { const [ax, az] = P[i - 1], dx = P[i][0] - ax, dz = P[i][1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)), q = Math.hypot(x - ax - dx * t, z - az - dz * t); if (q < d) { d = q; s = L[i - 1] + (L[i] - L[i - 1]) * t; } } return { d, s }; }
/** Past any flat or lip at the top, to where a run first heads down. */
export function startOf(r) { let s = Math.min(3, r.length * .05); const y = q => { const p = pointOn(r, q); return heightBase(p.x, p.z); }; while (s < r.length * .4 && y(s) - y(s + 14) < .7) s += 3; return s < r.length * .4 ? s : Math.min(3, r.length * .05); }
/** What the arrow at the top of the screen should say. */
export function guide(b, pick, ctx) {
  const { x, z } = b.p; if (pick && !ctx.done) { const early = near(pick, x, z, Math.max(140, pick.length * .55)), any = near(pick, x, z); if (any.d < pick.w + 4) ctx.on = true; if (!ctx.on) { const p = pointOn(pick, early.s + Math.min(18, early.d * .3)); return { kind: 'To run', name: pick.name, d: early.d, x: p.x, z: p.z }; } if (any.s > pick.length - 22) ctx.done = true; else if (any.d > pick.w + 22) { const p = pointOn(pick, any.s + 20); return { kind: 'Back to', name: pick.name, d: any.d, x: p.x, z: p.z }; } else return null; }
  const y = b.p.y; let best = null, bd = 1e9; for (const l of lifts) if (l.seats) { const d = Math.hypot(l.bottom.x - x, l.bottom.z - z), dy = y - l.bottom.g; if (dy < -6) continue; if (d < bd) { bd = d; best = l; } } if (best && bd > 28 && (ctx.done || !pick) && bd < 420) return { kind: 'To lift', name: best.name, d: bd, x: best.bottom.x, z: best.bottom.z, lift: best }; return null;
}
