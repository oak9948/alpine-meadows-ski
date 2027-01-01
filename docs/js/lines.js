// Lift lines: how many minutes each chair's line takes, live from the resort or typical for the day, and standing in it.
import { THREE, V, clamp, lerp, smooth, rng } from './core.js';
import { heightBase, rockAt } from './terrain.js';
import { Parts, board, cables, FONT } from './parts.js';
import { trees } from './forest.js';
import { seat } from './lifts.js';
import { LIFT_ALIAS } from './report.js';
const $ = id => document.getElementById(id), MIN = 6e4, ease = u => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);

// ---------- what the resort says ----------
/** The resort's feed, read straight from this browser. The last word of the address is ours: the network in front of the feed keeps a copy of every address for a few minutes, and hands a copy that was made for some other program to web pages too, which may then not read it. */
export const FEED = 'https://www.mtnpowder.com/feed?resortId=61&via=web';
const RUNS = /^\s*(open\b(?!.*(school|only for))|windy|mid-?\s?station)/i, stamp = s => { const m = typeof s === 'string' && /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.\d+)?(?:([+-]\d\d):?(\d\d)|Z)$/.exec(s); return m ? Date.parse(m[1] + (m[2] ? m[2] + ':' + m[3] : 'Z')) : NaN; };
/** Minutes in line from one lift's entry, or null when it does not say. WaitTime counts seconds, and 10 of them mean that nobody is waiting; WaitTimeString gives the same in whole minutes, as "2-5"; "--" is no answer. WaitTimeStatus only repeats the Status as a number: 1 running, 0 closed, 2 not open yet, 3 on hold. */
export function minutes(l) {
  const t = l?.WaitTime, n = typeof t === 'number' ? t : typeof t === 'string' && /^\d{1,5}$/.test(t) ? +t : NaN, b = typeof l?.WaitTimeString === 'string' && /^\s*(\d{1,3})\s*(?:(?:-|–|to)\s*(\d{1,3})|(\+))?\s*(?:min\w*\.?)?\s*$/i.exec(l.WaitTimeString), lo = b ? +b[1] : 0, hi = b ? b[2] ? +b[2] : b[3] ? 120 : lo : 0, fits = m => m >= lo - 1 && m <= hi + 1; let m = null;
  if (n > 0) m = !b || hi < lo || fits(n / 60) ? n / 60 : fits(n) ? n : b[3] ? lo : (lo + hi) / 2; else if (b && hi > 0 && hi >= lo) m = b[3] ? lo : (lo + hi) / 2; return m !== null && m >= 0 && m <= 120 ? m : null;
}
/** The whole feed, checked and boiled down: when it was made, how many of Alpine's lifts run, and the minutes at each (null: it runs but does not say, or it does not run). Anything that is not the feed we know gives null. */
export function read(j, now = Date.now()) {
  const at = stamp(j?.LastUpdate), A = j && Array.isArray(j.MountainAreas) ? j.MountainAreas.slice(0, 60) : null; if (!A || !(at < now + 10 * MIN)) return null; const o = { at: Math.min(at, now), up: 0, wait: {} };
  for (const a of A) for (const l of Array.isArray(a?.Lifts) ? a.Lifts.slice(0, 80) : []) { const k = typeof l?.Name === 'string' ? l.Name.trim() : '', n = Object.hasOwn(LIFT_ALIAS, k) ? LIFT_ALIAS[k] : null; if (!n || n in o.wait) continue; const on = typeof l.Status === 'string' && RUNS.test(l.Status); o.up += on ? 1 : 0; o.wait[n] = on ? minutes(l) : null; } return o;
}

// ---------- what is usual ----------
// Fitted to some 1,450 readings of that feed from 27 December 2025 to 9 January 2026. For each chair: the minutes around eleven on a quiet weekday with every chair running, and what ten inches of new snow multiply them by. Alpine Bowl, Yellow and Meadow gave no readings, so theirs are judged by their neighbours.
const USUAL = { 'Summit Six': [.8, 1.25], Roundhouse: [.35, 1.35], 'Treeline Cirque': [.22, 1.15], Scott: [.25, 3], 'Sherwood Express': [.15, 1.6], Lakeview: [.2, 1.1], 'Alpine Bowl': [.5, 1.6], Yellow: [.2, 1], Kangaroo: [.4, 1], Meadow: [.4, 1], Subway: [.5, 1] };
const HOURS = [[8.5, 1.1], [9.5, 1.1], [10.5, 1], [11.5, 1], [12.5, .85], [13.5, .83], [14.5, .67], [15.5, .48], [16.5, .4]], DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** What kind of day a date is: its name, and whether schools are out: Christmas to early January, the long weekends of Thanksgiving, Martin Luther King and Presidents' Day, and the week after the last. */
export function dayOf(date) {
  const t = new Date((/^\d{4}-\d\d-\d\d$/.test(date) ? date : '2026-02-03') + 'T12:00:00Z'), w = t.getUTCDay(), m = t.getUTCMonth() + 1, d = t.getUTCDate(), first = ((w - d + 1) % 7 + 7) % 7, monday = 15 + (8 - first) % 7, thanks = 22 + (11 - first) % 7; /* the third Monday and the fourth Thursday of this month */
  return { name: DAYS[w], end: w === 0 || w === 6, holiday: m === 12 ? d >= 20 : m === 1 ? d <= 4 || d >= monday - 2 && d <= monday : m === 2 ? d >= monday - 2 && d <= monday + 6 : m === 11 && d >= thanks && d <= thanks + 3 };
}
/** Minutes that are usual for a chair: by the kind of day, the hour, how many chairs are closed (their people stand in the other lines) and the inches of new snow. */
export function typical(name, { date, hour = 10.5, closed = 0, fresh = 0 } = {}) {
  const [base, deep] = USUAL[name] || [.3, 1.2], k = dayOf(date), h = clamp(hour, 8.5, 16.5), i = Math.min(HOURS.length - 2, Math.floor(h - 8.5)), f = lerp(HOURS[i][1], HOURS[i + 1][1], h - HOURS[i][0]); return Math.min(30, base * (k.end ? k.holiday ? 2.1 : 1.9 : k.holiday ? 1.7 : 1) * f * 1.3 ** clamp(closed, 0, 10) * deep ** (clamp(fresh, 0, 30) / 10));
}
const whole = m => m < .75 ? 0 : Math.max(1, Math.round(m)); // less than three quarters of a minute is no line

// ---------- asking, politely ----------
let X = null, feed = null, fails = 0, busy = false, next = 0, timer = 0, habit = 'on';
/** Is the hill you ski today's? Only then do today's lines belong on it: not with a pasted report, a day from the past, a forecast or the report switched off. */
const today = () => { const g = X.game, r = g.report || {}; return !!g.useReport && !g.day && !r.past && (!r.given || /sensor/i.test(r.src || '')) && Math.abs(Date.now() - new Date(r.date + 'T12:00:00')) < 36 * 36e5; };
const isLive = () => today() && !!feed && Date.now() - feed.at < 30 * MIN && Object.values(feed.wait).some(m => m !== null);
/** Every two minutes while somebody looks, one question at a time; every ten while no lift runs; further and further apart when there is no answer; not at all while the page is hidden or its snow is not today's. */
async function ask() {
  clearTimeout(timer); if (!X || busy || document.hidden || !today()) return; const left = next - Date.now(); if (left > 0) { timer = setTimeout(ask, Math.min(left, 30 * MIN) + 20); return; } busy = true; const stop = new AbortController(), t = setTimeout(() => stop.abort(), 15000);
  try { const s = await Lines.get(FEED, stop.signal), f = s.length < 3e6 ? read(JSON.parse(s)) : null; if (!f) throw new Error('not the feed we know'); feed = f; fails = 0; } catch { fails++; } clearTimeout(t); busy = false; next = Date.now() + (fails ? Math.min(30, 2 ** fails) : feed.up ? 2 : 10) * MIN; paint(); ask();
}

// ---------- the lanes ----------
// Places are measured from the wheel at the bottom: a metres behind it, s metres to the right of the line, where the chairs go up. Times are the lift's own seconds.
const ROW = 1.85, ON = -3.45; // from one row to the next, a ski and a little more; where you get on
/** Everything built that stands between knee and head near the foot of a lift, as it is drawn: fences, boards and posts, each as a short line on the snow. So the lanes keep clear of whatever is put up there. */
function walls(L) {
  const b = L.bottom, W = [], seen = new Set(), x0 = b.x - b.d[0] * 14, z0 = b.z - b.d[1] * 14, A = [V(), V(), V()]; X.game.scene.updateMatrixWorld(); X.game.scene.traverse(o => {
    const g = o.geometry, p = g?.attributes.position, m = o.material; if (!o.isMesh || o.isInstancedMesh || g.isInstancedBufferGeometry || !p || !(m.vertexColors || m.map)) return; if (!g.boundingSphere) g.computeBoundingSphere(); const s = pos.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld); if (Math.hypot(s.x - x0, s.z - z0) > g.boundingSphere.radius + 22) return;
    const I = g.index, n = (I ? I.count : p.count) / 3; for (let k = 0; k < n; k++) { A.forEach((v, i) => v.fromBufferAttribute(p, I ? I.getX(k * 3 + i) : k * 3 + i).applyMatrix4(o.matrixWorld)); const [u, v, w] = A; if (Math.hypot(u.x - x0, u.z - z0) > 22) continue; const y = heightBase(u.x, u.z), lo = Math.min(u.y, v.y, w.y) - y, hi = Math.max(u.y, v.y, w.y) - y; if (hi < .25 || lo > 1.9) continue;
      let e = [u, v], d = 0; for (const [i, j] of [[u, v], [v, w], [w, u]]) { const q = Math.hypot(i.x - j.x, i.z - j.z); if (q >= d) { d = q; e = [i, j]; } } const key = e.map(q => Math.round(q.x * 8) + ',' + Math.round(q.z * 8)).sort().join(); if (!seen.has(key)) { seen.add(key); W.push([e[0].x, e[0].z, e[1].x, e[1].z]); } } }); return W;
}
/** The ground behind the wheel in squares of 30 cm: 1 something stands here, 2 too steep or under a tree, 4 chairs swing through. */
function ground(L, at) {
  const NA = 84, NS = 62, C = .3, G = new Uint8Array(NA * NS), b = L.bottom, d = b.d, g = L.gauge, w = L.edge + .35, cell = (a, s) => { const i = Math.round((a + 2) / C), j = Math.round(s / C) + 31; return i < 0 || j < 0 || i >= NA || j >= NS ? 1 : G[i * NS + j]; };
  for (let i = 0; i < NA; i++) for (let j = 0; j < NS; j++) { const a = i * C - 2, s = (j - 31) * C, [x, z] = at(a, s), y = heightBase(x, z), e = .9; let k = X.game.hits(x, z, y, .05) || rockAt(x, z) > .3 ? 1 : 0; if (Math.abs(heightBase(x + d[0] * e, z + d[1] * e) - heightBase(x - d[0] * e, z - d[1] * e)) > .66 || Math.abs(heightBase(x - d[1] * e, z + d[0] * e) - heightBase(x + d[1] * e, z - d[0] * e)) > .56) k |= 2; trees.each(x, z, 1.4, t => { if (trees.h[t] > 1) k |= 2; }); if (a > 0 ? Math.abs(Math.hypot(a, s) - g) < w : Math.abs(Math.abs(s) - g) < w) k |= 4; G[i * NS + j] = k; }
  for (const [ax, az, bx, bz] of walls(L)) { const q = (x, z) => { x -= b.x; z -= b.z; return [-(x * d[0] + z * d[1]), -x * d[1] + z * d[0]]; }, [a0, s0] = q(ax, az), [a1, s1] = q(bx, bz), da = a1 - a0, ds = s1 - s0, l = da * da + ds * ds || 1; for (let i = Math.max(0, Math.floor((Math.min(a0, a1) + 1.6) / C)); i <= Math.min(NA - 1, Math.ceil((Math.max(a0, a1) + 2.4) / C)); i++) for (let j = Math.max(0, Math.floor((Math.min(s0, s1) - .4) / C) + 31); j <= Math.min(NS - 1, Math.ceil((Math.max(s0, s1) + .4) / C) + 31); j++) { const a = i * C - 2, s = (j - 31) * C, t = clamp(((a - a0) * da + (s - s0) * ds) / l); if (Math.hypot(a - a0 - da * t, s - s0 - ds * t) < .36) G[i * NS + j] |= 1; } } return cell;
}
/** How people stand at a lift: lanes between ropes, two or three side by side, and a narrow lane for singles nearest the chairs. They go where there is room for the longest line, as near to the usual place as possible. Everybody's copy of the game lays them out alike. */
function layOut(L) {
  const n = L.seats, g = L.gauge, b = L.bottom, d = b.d, B = n % 3 ? 2 : 3, per = n > 3 ? 2 : 1, K = n === 6 ? 3 : n === 4 ? 4 : 2, W = B === 3 ? 2.5 : 1.85, one = 1, wide = K * W + one, turn = Math.PI * g / (L.S.det ? 1.15 : L.speed), usual = wide > 7 ? 8.6 : n === 3 ? 8 : 7.2, aw = g + L.edge + 1.05, at = (a, s) => [b.x - d[0] * a - d[1] * s, b.z - d[1] * a + d[0] * s], t2 = L.on + Math.max(1.5, turn * .31), t1 = L.on + L.gap + turn * .18;
  const P = { L, n, g, B, per, K, W, at, aw, gap: L.gap, h: Math.atan2(d[0], -d[1]), t2, t1, tb: t1 + 1.2, t0: t1 + L.gap - .3, who: new Map() }, cell = P.cell = ground(L, at), out = {}; let best = null; // t0 before its chair comes a row leaves the lanes, at tb it stands at the WAIT HERE posts, at t1 it follows the chair before, by t2 it stands where you get on
  for (const back of [0, .9, 1.8, 2.7]) for (let m = 0; m < 29; m++) { const o = (m % 2 ? 1 : -1) * Math.ceil(m / 2) * .3, left = o - wide / 2, a0 = usual + back; let i = 0; for (; i < 7; i++) { let ok = true; for (let e = -.6; ok && e < .7; e += .3) for (let s = left; ok && s < left + wide + .15; s += .3) ok = !cell(a0 + i * ROW + e, s); if (!ok) break; } const most = i - Math.abs(o) * .4 - back * .4; if (!i || best && most <= best.score) continue;
    for (const bend of [.55, .35, .15]) { Object.assign(P, { a0, left, bend, deep: i }); let hit = 0; for (let o = 0; o < K * per; o++) for (let c = 0; c < B; c++) for (let u = 0; u <= 1; u += .05) { spot(P, 0, o, c, seatOf(P, o, c), Math.floor(o / per) * L.gap - lerp(P.t0, P.t1, u), out); if (cell(out.a, out.s) & 5) hit++; } const score = most - Math.min(5, hit * .4) - (.55 - bend); if (!best || score > best.score) best = { score, a0, left, bend, deep: i }; } }
  const e = best || { a0: usual, left: -wide / 2, bend: .55, deep: 0 }; return Object.assign(P, { a0: e.a0, left: e.left, bend: e.bend, deep: e.deep, right: e.left + wide, single: e.left + wide - one / 2, tail: e.a0 + (e.deep - 1) * ROW + 1.1 });
}
/** Where somebody of row o is, x seconds after the count began, if the first chair after that came at f: how far behind and beside, which way they face (0: up the line), how far through a shuffle they are (mv), and how long until their own chair (left). Rows are counted from the front across the lanes; col is the place in the row, k the seat. */
function spot(P, f, o, col, k, x, out) {
  const left = f + Math.floor(o / P.per) * P.gap - x; let i = Math.floor(o / P.K), mv = 0; for (let q = o - P.K, m = 1; q >= 0; q -= P.K, m++) { const u = (x - f - Math.floor(q / P.per) * P.gap + P.t0 - m * .9) / 5; if (u <= 0) continue; i -= ease(u); if (u < 1) mv = u; }
  let a = P.a0 + i * ROW, s = P.left + (o % P.K + .5) * P.W + (col - (P.B - 1) / 2) * (P.B === 3 ? .78 : .92), h = 0; if (left < P.t0) { const w = P.g + (k - (P.n - 1) / 2) * .58, u = ease((P.t0 - left) / (P.t0 - P.tb)), v = 1 - u, r = (P.a0 - P.aw) * P.bend, p = s; a = P.a0 * v ** 3 + 3 * (P.a0 - r) * v * v * u + 3 * (P.aw + r) * v * u * u + P.aw * u ** 3; s = p + (w - p) * u * u * (3 - 2 * u); h = Math.atan2(6 * u * v * (w - p), 3 * r * v * v + 6 * (P.a0 - P.aw - 2 * r) * u * v + 3 * r * u * u); mv = u > 0 && u < 1 ? u : 0; }
  if (left < P.t1) { const u = ease((P.t1 - left) / (P.t1 - P.t2)); a = lerp(P.aw, ON, u); s = P.g + (k - (P.n - 1) / 2) * lerp(.58, .53, u); h = 0; mv = u > 0 && u < 1 ? u : 0; } out.a = a; out.s = s; out.h = h; out.mv = mv; out.left = left; out.i = i; return out;
}
/** Which seat each place in a row has: a chair takes people as they stand, from left to right. */
const seatOf = (P, o, col) => { if (P.per === 1) return col; const m = (o % P.per ? o - 1 : o + 1) % P.K; return (o % P.K > m ? P.B : 0) + col; };
/** The same people stand in the same places for everybody: a jacket, a height, and how they stand; now and then nobody. */
function person(P, o, col) { const key = o * 4 + col; let w = P.who.get(key); if (w === undefined) { const r = rng(P.L.name.length * 977 + P.L.name.charCodeAt(0) * 131 + o * 29 + col * 7); r(); w = r() < .13 ? null : { pal: Math.floor(r() * 6), size: /Meadow|Subway/.test(P.L.name) && r() < .35 ? .68 + r() * .14 : .93 + r() * .1, a: (r() - .5) * .24, s: (r() - .5) * .1, h: (r() - .5) * .3 }; P.who.set(key, w); } return w; }
/** How many chairs are taken by the people before you, in a line of so many minutes: what the lanes hold is the most. */
const before = (P, f, T) => clamp(Math.round((T * 3.4 - f) / P.gap), Math.ceil((P.tb - f) / P.gap), Math.max(Math.ceil((P.tb - f) / P.gap), Math.floor((P.t0 - f) / P.gap) + Math.floor(P.deep * P.K / P.per))), lasts = m => Math.min(25, m * 3 + 2); // three seconds stand for a real minute, and two more to get on

// ---------- you, in line ----------
let q = null; const me = {}, tmp = {}, pos = V(), nrm = V(), Q = new THREE.Quaternion(), Qy = new THREE.Quaternion(), UP = V(0, 1, 0), ONE = V(1, 1, 1);
/** Lay a figure at (a, s) on the snow, its skis along the slope. */
const lay = (P, a, s, h, size, m) => { const [x, z] = P.at(a, s), e = .7, y = heightBase(x, z); nrm.set(heightBase(x - e, z) - heightBase(x + e, z), 2 * e, heightBase(x, z - e) - heightBase(x, z + e)).normalize(); Q.setFromUnitVectors(UP, nrm).multiply(Qy.setFromAxisAngle(UP, -(P.h + h))); return m.compose(pos.set(x, y, z), Q, V(size, size, size)); };
/** Friends who stand in this line, and where. */
const mates = P => { const o = []; for (const f of X.game.Friends.list) { if (!f.here || f.lift) continue; const b = P.L.bottom, d = b.d, x = f.p.x - b.x, z = f.p.z - b.z, a = -(x * d[0] + z * d[1]), s = -x * d[1] + z * d[0]; if (a > ON - .5 && a < P.tail + 4 && s > P.left - .4 && s < P.right + .4) o.push({ f, a, s }); } return o; };
const dogs = () => { const D = X.game.Dogs, P = q.P; for (const [key, w] of D.pack) { if (!w.dog) continue; if (key === 'me') { w.dog.side = q.col ? -1 : 1; continue; } const m = q.mates.find(e => e.f === key); if (m) w.dog.side = (m.s - P.left) % P.W > P.W / 2 ? -1 : 1; } }; // every dog sits on the side that is still inside the lane
function paint() {
  if (!X) return; const live = isLive(); let any = false; for (const b of $('lifts').children) { const e = b.querySelector('.wait'), L = X.game.lifts.find(l => l.name === b.dataset.n), w = Lines.wait(L); if (!e) continue; const m = w && (w.live || !live) ? whole(w.min) : null, t = m === null ? '' : m ? m + ' min' : 'No wait'; if (w) any = true; if (e.textContent !== t) e.textContent = t; }
  const k = dayOf(X.game.now?.date), old = live ? Math.round((Date.now() - feed.at) / MIN) : 0, part = { first: ' at first chair', morning: ' morning', noon: ' at noon', afternoon: ' afternoon', last: ' at last run' }[X.game.hour] || '', why = !today() ? '' : fails ? ' The resort’s live times are not answering.' : !feed || live ? '' : feed.up ? ' The resort is not giving live times right now.' : ' Live times start when the lifts do.'; $('waitsay').textContent = !any ? '' : live ? `Minutes in line: live from the resort, ${old < 1 ? 'just now' : old + ' min ago'}.` : `Minutes in line: typical for a ${k.holiday ? 'holiday ' : ''}${k.name}${part}.${why}`; if (X.game.state === 'map') X.map();
}
export const Lines = {
  get: (url, signal) => fetch(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' }).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); }), ask, read, minutes, typical, dayOf, paint, spot, isLive, get feed() { return feed; }, set feed(f) { feed = f; fails = 0; }, get next() { return next; }, set next(t) { next = t; }, /** The line you stand in, or null. */ get q() { return q; },
  /** x: what the game lends: itself, the memory, a cut to another place, and the words on the map. */
  init(x) { X = x; const o = $('linesopt'); habit = o.value = X.mem.get('lines', 'on') === 'skip' ? 'skip' : 'on'; o.onchange = () => { habit = o.value; X.mem.set('lines', habit); }; $('lineskip').onclick = () => this.leave(); document.addEventListener('visibilitychange', () => { paint(); ask(); }); setInterval(() => { if (!document.hidden && ['home', 'map'].includes(X.game.state)) paint(); }, 20000); this.again(); },
  /** Another report, day or hour: other waits, and perhaps the live ones. */
  again() { if (!X) return; paint(); ask(); },
  /** Minutes in line for a chair, and whether the resort says so or it is only usual. Null where no line stands: that chair is not running. */
  wait(L) { L = L?.parent || L; if (!X || !L?.seats || L.closed) return null; const m = isLive() ? feed.wait[L.name] : null, g = X.game; return m !== null && m !== undefined ? { min: m, live: true } : { min: typical(L.name, { date: g.now?.date, hour: X.hours[g.hour]?.[1], closed: g.c.closed.size, fresh: g.c.n24 }), live: false }; },
  /** For a button that says "Ride": the minutes, if there is a line. */
  tail(L) { const w = this.wait(L), m = w ? whole(w.min) : 0; return m ? `, ${m} min` : ''; },
  /** For the map: a sentence of its own. */
  words(L) { const w = this.wait(L); if (!w) return ' Not running in this report.'; const m = whole(w.min); return m ? ` ${m} ${m === 1 ? 'minute' : 'minutes'} in line, ${w.live ? 'live' : 'typical'}.` : ` No wait, ${w.live ? 'live' : 'typical'}.`; },
  plan: L => L.lanes ??= layOut(L),
  /** Poles, ropes and signs of every line, set in the snow again whenever its depth changes. Gives back what is solid. */
  set(root, posts) {
    const T = new Parts(), ropes = [], mine = [], tag = [], wait = []; for (const L of X.game.lifts) { if (!L.seats) continue; L.lanes = null; const P = L.lanes = this.plan(L); L.shown = null; if (P.deep < 1) continue; const a1 = P.a0 - .2, n = Math.max(1, Math.round((P.tail - a1) / 3.4));
      for (let j = 0; j <= P.K + 1; j++) { const s = j > P.K ? P.right : P.left + j * P.W, line = []; for (let i = 0; i <= n; i++) { const a = lerp(a1, P.tail, i / n), [x, z] = P.at(a, s), y = heightBase(x, z); T.rod(V(x, y - .5, z), V(x, y + 1.18, z), .021, '#1c2022', { s: 6 }).disc(.033, .05, x, y + 1.19, z, '#1c2022', { s: 6 }); mine.push({ x, z, r: .06, h: 1.2, soft: 1, why: 'Hit a pole in the lift line' }); if (i) { const o = line.at(-1), mx = (o.x + x) / 2, mz = (o.z + z) / 2; line.push(V(mx, Math.max((o.y + y + 1.06) / 2 - .07, heightBase(mx, mz) + .6), mz)); } line.push(V(x, y + 1.06, z)); } ropes.push(line); }
      { const [x, z] = P.at(P.tail + .03, P.right), y = heightBase(x, z); tag.push([x, y + 1.44, z, P.h]); T.rod(V(x, y + 1.1, z), V(x, y + 1.62, z), .021, '#1c2022', { s: 6 }); } for (const e of [-1, 1]) { const s = P.g + e * (P.n * .29 + .5), [x, z] = P.at(P.aw - .3, s), y = heightBase(x, z); if (P.cell(P.aw - .3, s) & 1) continue; wait.push([x, y + .86, z, P.h]); T.rod(V(x, y - .5, z), V(x, y + 1.5, z), .02, '#4b5355', { s: 6 }); mine.push({ x, z, r: .07, h: 1.5, soft: 1, why: 'Hit a sign' }); } }
    T.split(root, 200, { small: 1 }); cables(root, ropes, .0075, '#23282a'); const hang = (key, w, h, px, draw, list, off) => { const b = board[key] ??= board(w, h, px, draw), M = new THREE.Matrix4(), m = new THREE.InstancedMesh(b.geometry.clone(), b.material, list.length); list.forEach(([x, y, z, a], i) => m.setMatrixAt(i, M.makeRotationY(-a).setPosition(x - Math.sin(a) * off, y, z + Math.cos(a) * off))); m.frustumCulled = false; m.receiveShadow = true; m.geometry.boundingSphere = new THREE.Sphere(V(), 1e4); /* they stand all over the hill */ root.add(m); }; // each faces the people who come up to it
    hang('singles', .5, .3, 256, (c, w, h) => { c.fillStyle = '#15181a'; c.fillRect(0, 0, w, h); c.strokeStyle = c.fillStyle = '#f4f4ef'; c.lineWidth = 5; c.strokeRect(8, 8, w - 16, h - 16); c.font = `900 50px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SINGLES', w / 2, h * .54); }, tag, .03);
    hang('waithere', .17, 1.1, 96, (c, w, h) => { c.fillStyle = '#f0cf1c'; c.fillRect(0, 0, w, h); c.fillStyle = '#15181a'; c.font = `900 64px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; [...'WAIT HERE'].forEach((t, i) => c.fillText(t, w / 2, h * (i + .8) / 9.6)); }, wait, .03); posts.push(...mine); return mine;
  },
  // ---------- joining, moving up, getting on ----------
  /** How fast this lift turns while you stand in its line; 0 if you do not. */
  rate(L) { if (q && X.game.state !== 'line') { q.L.shown = null; q = null; } /* something else took you away */ return q?.L === L ? q.r : 0; },
  /** Stand at the back of this lift's line, or beside a friend who stands in it. False when there is no line, or you always skip it: then you go straight to the chair. */
  join(L) {
    L = L.parent || L; const w = this.wait(L); if (habit === 'skip' || !w || !whole(w.min)) return false; const P = this.plan(L); if (P.deep < 1) return false; const f = (((L.on - L.t) % P.gap) + P.gap) % P.gap || P.gap, gone = Math.floor((P.t0 - f) / P.gap) + 1, T = lasts(w.min), dog = X.game.Dogs.pack.get('me')?.dog, M0 = before(P, f, T), set = o => ({ o, c: Math.floor(o / P.per) }); let R = set(M0 * P.per), col = dog?.side > 0 ? 0 : P.B - 1; if (P.per > 1 && (R.o + 1) % P.K > R.o % P.K) R = set(R.o + 1); /* of the two rows a chair takes, the one nearer to it */ const all = mates(P).filter(m => m.a > P.aw - 1);
    if (all.length) { const m = all.reduce((a, b) => a.a > b.a ? a : b), lane = clamp(Math.floor((m.s - P.left) / P.W), 0, P.K - 1), mid = P.left + (lane + .5) * P.W; let off = 9; for (let i = 0; i <= P.deep; i++) { const o = (i + Math.ceil(Math.max(0, gone * P.per - lane) / P.K)) * P.K + lane, a = spot(P, f, o, 0, 0, 0, tmp).a, here = all.filter(e => Math.abs(e.a - a) < .95 && Math.abs(e.s - mid) < P.W / 2), open = [col, P.B - 1 - col, 1].find(c => c < P.B && !here.some(e => Math.abs(e.s - mid - (c - (P.B - 1) / 2) * (P.B === 3 ? .78 : .92)) < .5)); if (open === undefined || Math.abs(a - m.a) >= off) continue; off = Math.abs(a - m.a); R = set(o); R.col = open; } col = R.col ?? col; } // the free place nearest to them
    const end = f + R.c * P.gap; q = { L, P, f, o: R.o, c: R.c, col, k: seatOf(P, R.o, col), min: w.min * (all.length ? Math.min(1.2, end / (f + M0 * P.gap)) : 1), live: w.live, end, r: end / Math.min(T, end / 2.2), t0: L.t, x: 0, seated: -1, move: 0, look: 0, pitch: 0, mates: all, dog: !!dog, say: '' }; if (all.length) q.r = clamp(end / lasts(w.min * end / (f + M0 * P.gap)), 2.2, 5); spot(P, f, q.o, col, q.k, 0, me); this.nudge(); const [x, z] = P.at(me.a, me.s); X.cut(x, z, P.h); if (dog && !dog.pack?.in) { const u = P.at(me.a - .2, me.s + (col ? -1.2 : 1.2)), y = heightBase(...u); dog.place({ p: X.game.body.p, h: P.h, speed: 0 }); dog.p.set(u[0], y, u[1]); dog.y = y; dog.owner.copy(X.game.body.p); } /* beside you, inside the ropes */ $('linename').textContent = L.name; $('linebar').style.width = '0%'; X.game.show('line'); this.step(0); if (all.length) X.say(`In line with ${all[0].f.name}`); return true;
  },
  /** For every picture while you stand in line: the lift has turned, so move up. */
  step(dt) {
    if (!q) return; const { L, P } = q, b = X.game.body; q.x = Math.max(q.x, L.t - q.t0); if (q.x >= q.end - 1e-6) return this.leave(true); q.mates = mates(P); dogs();
    const ph = (L.t % P.gap + P.gap) % P.gap, c = Math.round((q.x + L.on - ph - q.f) / P.gap); if (ph > .15 && ph < L.on && c > q.seated && c <= q.c) { q.seated = c; const who = Array(P.n).fill(0); for (let o = c * P.per; o < (c + 1) * P.per; o++) for (let i = 0; i < P.B; i++) { const w = this.body(o, i); if (w) who[seatOf(P, o, i)] = w.pal + 1; } seat(L, who); } // the chair that has just come round takes the people who stand there for it
    spot(P, q.f, q.o, q.col, q.k, q.x, me); this.nudge(); q.move += ((me.mv ? 1 : .35) - q.move) * Math.min(1, dt * 3); const [x, z] = P.at(me.a, me.s); b.p.set(x, heightBase(x, z), z); b.h = P.h + me.h; b.v.set(0, 0, 0); b.speed = b.edge = b.brake = 0; b.plant = me.mv ? clamp(1 - me.mv, .02, 1) : 0; b.at.loose = Math.min(b.at.loose, .03); /* trodden down by everybody before you */ b.n.copy(UP);
    const m = q.min * (1 - q.x / q.end), t = m < .75 ? 'Less than a minute left' : `${Math.round(m)} ${Math.round(m) === 1 ? 'minute' : 'minutes'} left`; if (t !== q.say) { q.say = t; $('lineleft').textContent = t; } $('linebar').style.width = (q.x / q.end * 100).toFixed(1) + '%';
  },
  /** With a dog beside you, stand nearer to the rope: it needs the rest of the lane. */
  nudge() { if (q.dog) me.s += (q.col ? .14 : -.14) * clamp((me.left - q.P.tb) / 3); },
  /** Who stands in row o, place i, of the line you are in: nobody in your own row, nor where your dog needs room. */
  body(o, i) { const P = q.P; if (o === q.o || o >= (q.c + 1) * P.per) return null; if (q.dog && Math.floor(o / P.per) === q.c) { const d = (seatOf(P, o, i) - q.k) * (q.col ? -1 : 1); if (d > 0 && d < 4) return null; } return person(P, o, i); },
  /** To the chair: because it is your turn, or because you skip the rest. */
  leave(turn = false) { if (!q) return; const { L, k } = q; q = null; L.shown = null; L.phase = (L.t % L.gap + L.gap) % L.gap; if (turn && Math.abs(L.phase - L.on) < .05) L.phase = L.on; /* the chair that is here this very moment */ X.game.boardLift(L, null, turn ? k : 0); },
  /** The camera: behind you and a little above, so that you see over the heads, or through your goggles. Drag to look round, as on a chair. Gives back how wide it sees. */
  view(cam, hero, fpv, sway) {
    const g = hero.group, P = q.P, y = P.h + q.look + sway, t = q.pitch; cam.up.set(0, 1, 0); if (fpv) { pos.copy(hero.rig.eye).applyMatrix4(g.matrixWorld.compose(g.position, g.quaternion, g.scale)); cam.position.copy(pos); cam.lookAt(pos.x + Math.sin(y) * Math.cos(t - .05), pos.y + Math.sin(t - .05), pos.z - Math.cos(y) * Math.cos(t - .05)); return 72; }
    const o = y + .2, h = clamp(.3 - t, -.1, 1.25), D = 4.5, back = Math.max(0, P.g + P.L.edge + 1.1 - me.a - D * Math.cos(h) * Math.cos(o - P.h)), sx = Math.sin(P.h), cz = Math.cos(P.h); /* it stays out of the way of the chairs while you glide up to yours */ cam.position.set(g.position.x - Math.sin(o) * Math.cos(h) * D - sx * back, g.position.y + .95 + Math.sin(h) * D, g.position.z + Math.cos(o) * Math.cos(h) * D + cz * back); cam.position.y = Math.max(cam.position.y, heightBase(cam.position.x, cam.position.z) + 1); cam.lookAt(g.position.x + Math.sin(y) * 2.9, g.position.y + 1.05 + t * 1.5, g.position.z - Math.cos(y) * 2.9); return 60;
  },
  // ---------- everybody else ----------
  /** Where a skier of the crowd who has come down to this lift should go now: { x, z, h: the way to face there, v: how fast at most }. First round the lanes, then up the singles' lane one behind the other, then to the chair just after one has gone by. */
  single(o, all, dt) {
    const L = o.L, P = this.plan(L), b = L.bottom, d = b.d, x = o.p.x - b.x, z = o.p.z - b.z, a = -(x * d[0] + z * d[1]), s = -x * d[1] + z * d[0], go = (a, s, v, h = P.h) => { const [x, z] = P.at(a, s); wp.x = x; wp.z = z; wp.h = h; wp.v = v; return wp; };
    if (!o.leg) { const E = P.tail + 1.4; if (Math.hypot(a - E, s - P.single) < 1.5) { o.leg = 1; o.turn = ++turns; } else if (a < P.tail + .4) { const side = s > (P.left + P.right) / 2 ? P.right + 1.6 : P.left - 1.6; return go(Math.abs(s - side) > 1.6 && a < P.a0 - 2 ? Math.max(a, -6) : P.tail + 2.6, side, 6); } else return go(E, P.single, a > E + 6 ? 6 : 4); }
    if (o.leg === 1) { let n = 0; for (const p of all) if (p !== o && p.mode === 'line' && p.L === L && p.leg === 1 && p.turn < o.turn) n++; const A = P.a0 + n * 1.75; if (!n && Math.abs(a - A) < .6 && (o.wait -= dt) < 0 && q?.L !== L && L.phase < .5) o.leg = 2; else return go(A, P.single, 2.2); }
    return go(ON, P.g, 5);
  },
  /** All the people in every line near the camera: add(jacket, matrix, metres away). Where you stand in line yourself they move; the other lines only change while nobody looks. */
  folk(cam, add, cut) {
    if (!X) return; const c = cam.position; cam.getWorldDirection(nrm); const fx = nrm.x, fz = nrm.z; for (const L of X.game.lifts) { if (!L.seats || L.closed || !L.lanes?.deep) continue; const P = L.lanes, [x, z] = P.at(P.a0 + 6, 0), dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz); if (d > 900) { L.shown = null; continue; } const away = dx * fx + dz * fz < -32, M = L.folkM ??= new THREE.Matrix4();
      if (q?.L === L) { const near = q.mates; for (let o = Math.max(0, Math.floor((q.x - q.f) / P.gap)) * P.per; o < (q.c + 1) * P.per; o++) for (let i = 0; i < P.B; i++) { const w = this.body(o, i); if (!w) continue; spot(P, q.f, o, i, seatOf(P, o, i), q.x, tmp); if (tmp.left <= 0 || near.some(m => Math.hypot(m.a - tmp.a, m.s - tmp.s) < .8)) continue; const v = clamp((tmp.left - P.tb) / 3); lay(P, tmp.a + w.a * v, tmp.s + w.s * v, tmp.h + w.h * v, w.size, M); add(w.pal, M, pos.distanceTo(c) * 1.7, tmp.mv); } continue; }
      if (!L.shown || L.shown.w !== this.wait(L).min && (away || cut || d > 420)) { const min = this.wait(L).min, f = P.gap * .5, n = whole(min) ? before(P, f, lasts(min)) * P.per : 0, S = L.shown = { w: min, m: [] }; for (let o = 0; o < n; o++) for (let i = 0; i < P.B; i++) { const w = person(P, o, i); if (!w) continue; spot(P, f, o, i, seatOf(P, o, i), 0, tmp); if (tmp.left < P.t0) continue; S.m.push([w.pal, lay(P, tmp.a + w.a, tmp.s + w.s, w.h, w.size, new THREE.Matrix4()), pos.x, pos.y, pos.z]); } }
      if (!away) for (const [k, m, px, py, pz] of L.shown.m) { const e = Math.hypot(px - c.x, py - c.y, pz - c.z); if (near2(px, pz)) continue; add(k, m, e * 1.25, 0); } }
  },
};
const wp = {}; let turns = 0;
const near2 = (x, z) => { for (const f of X.game.Friends.list) if (f.here && !f.lift && Math.hypot(f.p.x - x, f.p.z - z) < .8) return true; return false; }; // room for a friend who stands in a line you only look at
