// Skiing with friends: who is in the group, whose snow you are on, where everybody is, and how they look on your hill.
import { THREE, V, clamp, lerp } from './core.js';
import * as G from './terrain.js';
import { Skier, PALETTES } from './skier.js';
import { chairFrame } from './lifts.js';
import { SKY_WORDS, SURFACE_WORDS, WINDS } from './report.js';
import { Link, PLACES, newCode, tidyCode, isCode } from './link.js';
import { Dogs, dogNumber } from './dogs.js';
const $ = id => document.getElementById(id), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const VERSION = 1, POSE = ['crouch', 'lean', 'edge', 'tuck', 'wedge', 'push', 'lie', 'look', 'counter', 'flail', 'brake', 'slide'], SIZE = 64, rateOf = L => clamp(L.upT / 62, 1, 5), turn = (d, lap) => d - Math.round(d / lap) * lap, clockNow = () => Friends.clock();
const cleanName = s => String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e]/g, '').trim().slice(0, 14) || 'Skier';

// ---------- one report of where somebody is, in 64 bytes ----------
/** s: p, q, v, pose, air, down, phase (0 skiing, 1 paused, 2 choosing where to go), gear, run, ride { i, t, seat, clock }. */
// Bits 5 and 6 mark a rail slide and backing up. Byte 51 holds the wipe phase plus one, so older senders still mean no wipe.
export function pack(s, t) {
  const d = new DataView(new ArrayBuffer(SIZE)), P = s.pose, R = s.ride, i16 = (o, v) => d.setInt16(o, clamp(Math.round(v), -32767, 32767), true); d.setUint8(0, VERSION); d.setUint8(1, (s.air ? 1 : 0) | (s.down ? 2 : 0) | (R ? 4 : 0) | (s.phase & 3) << 3 | (P.rail ? 32 : 0) | (P.backing ? 64 : 0)); d.setUint8(2, s.gear.reduce((a, on, i) => a | (on ? 1 << i : 0), 0)); d.setUint8(3, R ? R.i : 255); d.setUint32(4, Math.round(t) >>> 0, true);
  [s.p.x, s.p.y, s.p.z].forEach((v, i) => d.setFloat32(8 + i * 4, v, true)); [s.q.x, s.q.y, s.q.z, s.q.w].forEach((v, i) => i16(20 + i * 2, v * 32767)); [s.v.x, s.v.y, s.v.z].forEach((v, i) => i16(28 + i * 2, v * 100)); i16(34, s.run ?? -1);
  POSE.forEach((k, i) => d.setInt8(36 + i, clamp(Math.round((+P[k] || 0) * 100), -127, 127))); d.setInt8(48, P.tap ? P.tap[0] : 0); d.setInt8(49, P.tap ? clamp(Math.round(P.tap[1] * 100), 0, 127) : 0); d.setUint8(50, R?.seat || 0); d.setUint8(51, P.wipe >= 0 ? 1 + Math.round(clamp(P.wipe) * 100) : 0); d.setFloat32(52, R?.t || 0, true); d.setFloat32(56, R?.clock || 0, true); return d.buffer;
}
/** Read one. It comes from another computer, so anything that cannot be right is thrown away. */
export function unpack(b) {
  if (!(b instanceof ArrayBuffer) || b.byteLength !== SIZE) return null; const d = new DataView(b), f = o => d.getFloat32(o, true), i16 = o => d.getInt16(o, true), fl = d.getUint8(1); if (d.getUint8(0) !== VERSION) return null;
  const s = { t: d.getUint32(4, true), p: V(f(8), f(12), f(16)), q: new THREE.Quaternion(i16(20), i16(22), i16(24), i16(26)), v: V(i16(28) / 100, i16(30) / 100, i16(32) / 100), air: !!(fl & 1), down: !!(fl & 2), riding: !!(fl & 4), phase: fl >> 3 & 3, gear: d.getUint8(2), lift: d.getUint8(3), run: i16(34), pose: {}, tap: [Math.sign(d.getInt8(48)), d.getInt8(49) / 100], seat: Math.min(7, d.getUint8(50)), rt: f(52), clock: f(56) };
  if (![s.p.x, s.p.y, s.p.z, s.rt, s.clock].every(Number.isFinite) || Math.abs(s.p.x) > 2200 || Math.abs(s.p.z - 256) > 2800 || s.p.y < 1200 || s.p.y > 3600 || s.v.length() > 90 || s.q.lengthSq() < 1e8) return null; s.q.normalize(); s.pose.rail = !!(fl & 32); s.pose.backing = !!(fl & 64); s.pose.wipe = d.getUint8(51) ? clamp((d.getUint8(51) - 1) / 100) : -1; POSE.forEach((k, i) => { s.pose[k] = d.getInt8(36 + i) / 100; }); return s;
}
// ---------- the snow somebody else picked ----------
const num = (v, a, b) => typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : undefined, word = (v, n) => typeof v === 'string' ? v.slice(0, n) : undefined, one = (v, L) => L.includes(v) ? v : undefined, words = (v, n) => Array.isArray(v) ? v.slice(0, n).map(x => word(x, 60)).filter(Boolean) : undefined;
const MOST = { new24: 150, new48: 250, new72: 300, new5: 400, new7: 500, storm: 400, newLow: 150, depth: 600, depthLow: 600, season: 1500, wind: 200, gust: 250, level: 15000, el: 14000, slr: 80, given: 1, ahead: 20, midOnly: 1 };
export function cleanReport(r, deep = true) {
  if (!r || typeof r !== 'object') return {}; const o = {}; for (const [k, m] of Object.entries(MOST)) if (r[k] !== undefined && r[k] !== null) o[k] = num(+r[k], 0, m); for (const k of ['temp', 'hi', 'lo']) o[k] = num(r[k], -50, 100);
  o.sky = one(r.sky, Object.keys(SKY_WORDS)); o.surface = one(r.surface, Object.keys(SURFACE_WORDS)); o.dir = one(r.dir, WINDS); o.date = /^\d{4}-\d\d-\d\d$/.test(r.date) ? r.date : undefined; for (const [k, n] of [['place', 60], ['src', 80], ['past', 40]]) o[k] = word(r[k], n); for (const k of ['closed', 'groomed', 'read', 'open']) o[k] = words(r[k], 130);
  if (deep && Array.isArray(r.days)) o.days = r.days.slice(0, 12).map(d => { const q = cleanReport(d, false), e = { day: word(d?.day, 12) || '', n: num(d?.n, 1, 31), snow: num(d?.snow, 0, 150), hi: q.hi, lo: q.lo, wind: q.wind, gust: q.gust, dir: q.dir, sky: q.sky }; for (const k of Object.keys(e)) if (e[k] === undefined) delete e[k]; return e; }); for (const k of Object.keys(o)) if (o[k] === undefined) delete o[k]; return o;
}
const cleanHill = h => ({ useReport: h.use !== false, report: cleanReport(h.report), day: num(h.day, 0, 11) || 0, hour: word(h.hour, 12) || 'morning', sky: word(h.sky, 12) || 'report', skyOff: word(h.skyOff, 12) || 'report' });
const hill = () => { const g = X.game; return { k: 'hill', use: g.useReport, report: g.report, day: g.day, hour: g.hour, sky: g.sky, skyOff: g.skyOff }; };
/** A short name for a hill, to see at a glance whether two people ski the same snow. */
const stamp = () => { let h = 2166136261; for (const c of JSON.stringify(cleanHill(hill()))) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0).toString(36); };

// ---------- one friend ----------
const pv = V(), fv = V(), m4 = new THREE.Matrix4();
class Friend {
  constructor(q) { this.q = q; this.buf = []; this.heard = this.since = clockNow(); this.sk = new Skier(X.scene, { pal: PALETTES[1], level: 0 }); this.sk.group.visible = false; this.tr = [{}, {}]; this.p = this.sk.group.position; this.body = { p: V(), v: V(), speed: 0, h: 0, edge: 0, brake: 0, slide: 0, soft: 0, ice: 0 }; this.at = { loose: 0, cat: 0, ice: 0, wet: 0, scour: 0 }; this.slot = Math.random() * 9; const t = this.tag = el('div', 'tag'); t.append(el('i'), el('b'), el('span')); t.hidden = true; $('tags').append(t); this.know(q.card); }
  know(c) { this.name = cleanName(c.name); this.jacket = Math.floor(num(c.jacket, 0, PALETTES.length - 1) || 0); this.rank = num(c.rank, 0, 1e6) ?? 1e6; this.fresh = !!c.fresh; this.version = c.v; this.snow = word(c.snow, 12); this.dog = dogNumber(c.dog); this.colour = PALETTES[this.jacket][0]; this.sk.recolor(PALETTES[this.jacket]); this.tag.children[0].style.background = this.colour; this.tag.children[1].textContent = this.name; }
  take(b) {
    const s = unpack(b); if (!s) return; const now = this.heard = clockNow(), d = now - s.t; this.off = this.off === undefined || d < this.off || d > this.off + 4000 ? d : this.off + (d - this.off) * .004; this.jit = (this.jit || 0) * .95 + Math.min(400, d - this.off) * .05;
    const last = this.buf.at(-1); if (last && s.t <= last.t && last.t - s.t < 4000) return; if (last) this.gap = (this.gap || 50) * .9 + clamp(s.t - last.t, 16, 400) * .1; /* how often they report: less often by the detour */ if (last && s.t < last.t) this.buf.length = 0; this.buf.push(s); if (this.buf.length > 24) this.buf.shift();
  }
  /** Where they are this instant: between two reports, a tenth of a second late, so that small delays on the way never show. If nothing newer came, they keep going for a moment. */
  now(at = clockNow()) {
    const B = this.buf; if (!B.length) return null; const want = at - this.off - clamp(25 + (this.gap || 50) + (this.jit || 0) * 3, 90, 450), e = at - (this.at0 ?? at), slip = want - (this.shown ?? -1e9) - e; this.at0 = at; const t = this.shown = Math.abs(slip) > 400 ? want : this.shown + e + clamp(slip, e * -.06, e * .06); /* when the delay changes, catch up gently */ let i = B.length - 1; while (i > 0 && B[i].t > t) i--; const a = B[i], b = B[i + 1], s = this.s ??= { p: V(), q: new THREE.Quaternion(), v: V(), pose: {} }; s.air = a.air; s.down = a.down; s.riding = a.riding; s.phase = a.phase; s.gear = a.gear; s.lift = a.lift; s.seat = a.seat; s.tap = a.tap;
    if (!b) { const e = clamp((t - a.t) / 1000, 0, .3); s.p.copy(a.p).addScaledVector(a.v, a.riding ? 0 : e); if (!a.air && !a.riding && e) s.p.y += Math.max(0, G.height(s.p.x, s.p.z) - .35 - s.p.y); s.q.copy(a.q); s.v.copy(a.v); Object.assign(s.pose, a.pose); s.rt = a.rt + e * (a.riding ? rateOf(X.lifts[a.lift] || { upT: 62 }) : 0); return s; }
    const h = (b.t - a.t) / 1000, k = clamp((t - a.t) / (b.t - a.t)), k2 = k * k, k3 = k2 * k, far = a.p.distanceTo(b.p) > 9 + a.v.length() * h * 2; if (far || a.riding !== b.riding) { const c = k < .5 ? a : b; s.riding = c.riding; s.lift = c.lift; s.seat = c.seat; s.air = c.air; s.p.copy(c.p); s.q.copy(c.q); s.v.copy(c.v); Object.assign(s.pose, c.pose); s.rt = c.rt; this.tr = [{}, {}]; return s; }
    s.p.set(0, 0, 0).addScaledVector(a.p, 2 * k3 - 3 * k2 + 1).addScaledVector(a.v, (k3 - 2 * k2 + k) * h).addScaledVector(b.p, 3 * k2 - 2 * k3).addScaledVector(b.v, (k3 - k2) * h); s.q.slerpQuaternions(a.q, b.q, k); s.v.lerpVectors(a.v, b.v, k); for (const n of POSE) s.pose[n] = n === 'push' && b.pose.push < a.pose.push - .4 ? a.pose.push : lerp(a.pose[n], b.pose[n], k); s.pose.rail = a.pose.rail; s.pose.backing = a.pose.backing; s.pose.wipe = a.pose.wipe >= 0 && b.pose.wipe >= 0 ? lerp(a.pose.wipe, b.pose.wipe, k) : a.pose.wipe; if (a.tap[0] && a.tap[0] === b.tap[0]) s.tap = [a.tap[0], lerp(a.tap[1], b.tap[1], k)]; s.rt = lerp(a.rt, b.rt, k); return s;
  }
  update(dt, at) {
    const g = this.sk.group, s = this.now(at); this.here = !!s && !this.fresh; g.visible = this.here; this.lift = null; if (!this.here) return; const cam = X.game.cam, P = s.pose, L = s.riding ? X.lifts[s.lift] : null;
    if (L?.seats) { const ph = L.t % L.gap; this.rt = clamp(Math.round((s.rt - ph) / L.gap) * L.gap + ph, 0, L.lap); this.lift = L; this.seat = Math.min(s.seat, L.seats - 1); const hip = this.sk.rig.hip; chairFrame(L, this.rt, m4); g.position.set((this.seat - (L.seats - 1) / 2) * .53, -L.hang - hip.y + .13, -hip.z + .02).applyMatrix4(m4); g.quaternion.setFromRotationMatrix(m4); } /* they sit on one of the chairs of your own lift */
    else { g.position.copy(s.p); g.quaternion.copy(s.q); }
    const d = g.position.distanceTo(cam.position), b = this.body, sp = s.v.length(); g.visible = d < 25 || d < 1500 && pv.copy(g.position).sub(cam.position).dot(cam.getWorldDirection(fv)) > 0;
    if (g.visible) { this.sk.setLevel(d < 9 ? 0 : d < 32 ? 1 : d < 85 ? 2 : 3); this.sk.pose({ ...P, falling: s.down, wide: s.gear >> 4 & 1, air: s.air && !L, tap: s.tap[0] && s.tap[1] < 1 ? s.tap : null, sit: L ? 1 : 0, time: at / 1000 + this.slot }, dt); this.sk.un.uDust.value = (X.game.wx.snow || 0) * .2; this.sk.un.uGear.value.set(s.gear & 1, s.gear >> 1 & 1, s.gear >> 2 & 1, s.gear >> 3 & 1); this.sk.un.uWide.value = s.gear >> 4 & 1; /* powder skis */ }
    b.p.copy(g.position); b.v.copy(s.v); b.speed = sp; if (L || s.air || s.down || P.rail || G.rockAt(b.p.x, b.p.z) > .5 || sp < .6 || d > 90 || !g.visible) { this.tr = [{}, {}]; return; } // tracks, and the snow they throw
    pv.set(0, 0, -1).applyQuaternion(g.quaternion); const hd = Math.atan2(pv.x, -pv.z), A = G.snowAt(b.p.x, b.p.z, this.at); b.h = hd - P.slide; b.edge = P.edge; b.brake = P.brake; b.slide = P.slide; b.soft = clamp((A.loose - .02) / .34) * (1 - A.wet * .4); b.ice = A.ice; b.wide = s.gear >> 4 & 1; this.sk.rig.tracks(X.trails, this.tr, g, b); if (d < 60) X.throwSnow(b, dt, this.sk);
  }
  /** Their name over their head or, while you ski, at the edge of the screen on the side they are on. */
  label(cam, w, h, edges, used) {
    const t = this.tag, s = this.s; if (!this.here) { t.hidden = true; return; } pv.copy(this.sk.rig.eye); if (pv.y < .3) pv.set(0, 1.6, 0); pv.applyQuaternion(this.sk.group.quaternion).add(this.p).y += .42; const d = pv.distanceTo(cam.position); pv.applyMatrix4(cam.matrixWorldInverse); const back = pv.z > -.1, right = pv.x > 0; pv.applyMatrix4(cam.projectionMatrix); let x = (pv.x * .5 + .5) * w, y = (-pv.y * .5 + .5) * h; const out = back || x < 20 || x > w - 20 || y < -h * .3 || y > h * 1.3; t.hidden = out && !edges; if (t.hidden) return;
    const side = out ? (back ? right : x > w / 2) ? 'r' : 'l' : ''; if (out) { x = side === 'r' ? w - 12 : 12; y = h * .42; } y = clamp(y, 74, h - 30); for (let i = 0; i < used.length; i++) if (Math.abs(used[i][0] - x) < 130 && Math.abs(used[i][1] - y) < 32) { y = used[i][1] + (out ? 34 : -34); i = -1; if (used.length > 8 || y < 0 || y > h) break; } used.push([x, y]);
    const txt = [s.phase === 1 ? 'paused' : '', d > 18 || out ? X.feet(d) : ''].filter(Boolean).join(', '); if (t.dataset.side !== side) t.dataset.side = side; if (this.txt !== txt) { this.txt = txt; t.children[2].textContent = txt; } t.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(${side === 'r' ? '-100%' : side === 'l' ? '0' : '-50%'},-100%)`;
  }
  get where() { const s = this.buf.at(-1); if (this.fresh || !s) return 'Joining'; if (clockNow() - this.heard > 5000) return 'Out of reach for now'; const L = s.riding && X.lifts[s.lift], r = G.data.runs[s.run], W = !L && X.lifts.find(l => { const q = l.lanes, d = l.bottom?.d; if (!q?.deep || !d) return false; const x = s.p.x - l.bottom.x, z = s.p.z - l.bottom.z, a = -x * d[0] - z * d[1], o = z * d[0] - x * d[1]; return a > -1 && a < q.tail + 2 && o > q.left - .6 && o < q.right + .6; }); return L ? 'Riding ' + L.name : W && !s.phase ? 'In line for ' + W.name : s.phase === 1 ? 'Paused' + (r ? ' on ' + r.name : '') : s.phase === 2 ? 'Choosing a run' : r ? 'On ' + r.name : 'Off piste'; }
  gone() { const m = this.sk.mesh; X.scene.remove(this.sk.group); m.material.dispose(); m.customDepthMaterial.dispose(); this.tag.remove(); }
}

// ---------- the group ----------
let X, link = null, own = null, sent = 0, drawn = 0, last = null, led, beat = 0, tick = 0, asked = '', blocked = false; const ZERO = V(), list = [], ROW = [0, 1.8, -1.8, 3.6, -3.6, 5.4];
/** The same person after a reload: a window keeps its name while it is open, and a copy of the window gets a new one. */
const myId = () => { let id = ''; try { id = sessionStorage.skier || ''; sessionStorage.removeItem('skier'); } catch { /* private window */ } return /^[a-z0-9]{14}$/.test(id) ? id : Array.from(crypto.getRandomValues(new Uint8Array(14)), v => (v % 36).toString(36)).join(''); };
const me = { id: myId(), rank: 0, fresh: false, jacket: 0 }, myName = () => $('myname').value.trim().slice(0, 14), card = () => ({ v: VERSION, id: me.id, name: cleanName(myName()), jacket: me.jacket, rank: me.rank, fresh: me.fresh, snow: me.fresh ? '' : stamp(), dog: Dogs.kind }), tell = () => link?.sendAll({ k: 'hi', ...card() });
/** Everybody who is really in, longest first. Somebody who has only just come does not count until they have been given the snow. */
const members = () => [{ ...me, me: true }, ...list].filter(f => !f.fresh && (f.me || clockNow() - f.heard < 9000)).sort((a, b) => a.rank - b.rank), leader = () => members()[0], guest = () => !!link && !me.fresh && !leader()?.me;
const talk = t => { $('groupsay').textContent = t; if ($('group').hidden) X.say(t, 3); };
/** Everybody in a different colour: whoever came later changes. */
function wear() { const used = list.filter(f => f.rank < me.rank || f.rank === me.rank && f.q.id < me.id).map(f => f.jacket); if (!used.includes(me.jacket)) return; for (let i = 0; i < PALETTES.length; i++) if (!list.some(f => f.jacket === i)) { me.jacket = i; X.dress(i); tell(); return; } }
/** One person decides who gets in, so two people can never both take the last place. */
function admit(f) { if (!f.fresh || !leader()?.me) return; if (!f.in && 1 + list.filter(o => o !== f && (o.in || !o.fresh)).length >= PLACES) return link.send(f.q, { k: 'full' }); f.in = true; link.send(f.q, hill()); }
/** The leader's snow is not what I have: ask for it, once. */
function compare() { const L = leader(); if (!link || me.fresh || !L || L.me || !L.snow || L.snow === asked || L.snow === stamp()) return; asked = L.snow; link.send(L.q, { k: 'snow' }); }
async function takeHill(h) {
  const c = cleanHill(h), g = X.game, was = stamp(); if (c.useReport && !Object.keys(c.report).length) return; own ??= { useReport: g.useReport, report: g.report, day: g.day, hour: g.hour, sky: g.sky, skyOff: g.skyOff };
  if (me.fresh) { me.fresh = false; me.rank = Math.floor(Math.max(0, ...list.filter(f => !f.fresh).map(f => f.rank))) + 1 + Math.random() * .9; $('groupsay').textContent = ''; } Object.assign(g, c); guestly(); if (stamp() !== was) await X.lay(); tell(); paint();
}
function enter(code, host) {
  clearTimeout(tick); me.rank = host ? 0 : 1e5 + Math.random(); me.fresh = !host; me.jacket = X.mem.get('jacket', 0); asked = ''; blocked = false; const l = link = new Link(code, card, {
    join(q) { const f = q.friend = new Friend(q); list.push(f); if (!f.fresh) this.arrived(f); wear(); admit(f); if (me.fresh) { clearTimeout(tick); tick = setTimeout(alone, 6000); } paint(); },
    arrived(f) { talk(f.version === VERSION ? `${f.name} is here.` : `${f.name} has another version of the game. Reload the page, both of you.`); X.tick(); },
    change(q) { const f = q.friend, was = f.fresh; f.know(q.card); if (was && !f.fresh) this.arrived(f); wear(); admit(f); compare(); paint(); },
    leave(q) { const f = q.friend, i = list.indexOf(f); if (i < 0) return; list.splice(i, 1); f.gone(); if (!f.fresh) talk(`${f.name} has left.`); guestly(); paint(); },
    got(q, d) { const f = q.friend; if (d.k === 'hill' && (me.fresh || f === leader())) takeHill(d); else if (d.k === 'snow' && !f.fresh) link.send(q, hill()); else if (d.k === 'full' && me.fresh) { leave(); $('groupsay').textContent = `That group already has ${PLACES} people.`; } }, fast(q, b) { q.friend.take(b); },
    trouble(why) { if (why === 'peer-connect-failed') blocked = true; } /* then the detour has to do */ }, Friends.kinds);
  l.ready.then(ok => { if (!ok && link === l) { leave(); $('groupsay').textContent = 'Could not reach the networks that introduce players. Check your connection and try again.'; } }); history.replaceState(null, '', '#ski=' + code); clearInterval(beat); beat = setInterval(pulse, 1000); paint(); guestly();
}
/** Nobody here has been on the hill yet, as when a group starts again from an old link: the first of us picks the snow. */
function alone() { if (!link || !me.fresh || leader() || list.some(f => f.rank < me.rank)) return; me.fresh = false; tell(); for (const f of list) admit(f); guestly(); paint(); }
/** Once a second, also while this window is hidden and draws nothing: I am still here. A chair goes on without being drawn. */
function pulse() {
  const now = clockNow(); if (!link) return; if (list.length && now - sent > 900) { if (!last?.ride) { last = X.mine(); drawn = now; } const R = last.ride, e = R ? (now - drawn) / 1000 * rateOf(X.lifts[R.i]) : 0; sent = now; link.fastAll(pack({ ...last, v: ZERO, phase: R ? 0 : last.phase || 1, ride: R && { ...R, t: Math.min(R.t + e, X.lifts[R.i].upT - 2), clock: R.clock + e } }, now)); }
  const L = leader(), who = L?.me ? me.id : L?.q.id; if (who !== led) { led = who; guestly(); } compare(); paint(1);
}
async function leave() { const l = link; if (!l) return; link = null; clearInterval(beat); clearTimeout(tick); for (const f of list.splice(0)) f.gone(); history.replaceState(null, '', location.pathname + location.search); l.close(); $('groupsay').textContent = ''; me.fresh = false; me.jacket = X.mem.get('jacket', 0); X.dress(me.jacket); last = null; if (own) { const was = stamp(); Object.assign(X.game, own); own = null; if (stamp() !== was) await X.lay(); } guestly(); paint(); }
/** On somebody else's snow your own report, time and sky wait until you leave. */
function guestly() { const g = guest(), L = leader(); for (const s of ['#snowcard .acts', '#repdays', '#repon', '#hour', '#sky']) { const e = document.querySelector(s); if (e) { e.inert = g; e.style.opacity = g ? .45 : ''; } } $('repfrom').textContent = g && L ? `${L.name} picked the snow for your group.` : ''; $('repfrom').hidden = !g; }
const ride = (L, f) => { const taken = list.filter(o => o.lift === L && Math.abs(o.rt - f.rt) < L.gap * .5).map(o => o.seat).concat(Dogs.seatsOn(L, f.rt)); for (let i = 0; i < L.seats; i++) if (!taken.includes(i)) return { t: f.rt, seat: i, name: f.name }; return null; };

export const Friends = {
  kinds: undefined, clock: () => performance.now(), list, me, get on() { return !!link; }, get code() { return link?.code || ''; }, get link() { return link; }, /** On snow that somebody else picked: nothing of it is saved as your own. */ get borrowed() { return !!own; }, leader, guest, leave, enter, stamp, pack, unpack, cleanReport, guestly,
  init(x) {
    X = x; const say = t => { $('groupsay').textContent = t; }, named = () => { if (myName()) return true; say('Put in your name first, so your friends know who you are.'); $('myname').focus(); return false; }; $('myname').value = X.mem.get('name', ''); $('myname').oninput = () => { X.mem.set('name', myName()); say(''); };
    $('groupnew').onclick = () => { if (named()) { say(''); enter(newCode(), true); $('invite').focus({ preventScroll: true }); } };
    $('joinform').onsubmit = e => { e.preventDefault(); const c = tidyCode($('joincode').value); if (!named()) return; if (!isCode(c)) { say(c.length < 6 ? 'A group code has six letters and numbers.' : 'That is not a group code. They never use O, 0, I, 1 or L.'); $('joincode').focus(); return; } say(''); enter(c, false); tick = setTimeout(() => { if (link && !list.length) say(blocked ? 'Found your friend, but this network blocks every way to connect. Another Wi-Fi or a phone hotspot usually works.' : 'Nobody found yet. Check the code, and that your friend still has the game open.' + (link.nets.some(n => n.kind.startsWith('board')) ? '' : ' This network may be blocking it: another Wi-Fi or a phone hotspot usually works.')); }, 15000); $('groupleave').focus({ preventScroll: true }); };
    $('joincode').oninput = () => { const v = $('joincode').value, c = tidyCode(/ski=([a-z0-9]{6})/i.exec(v)?.[1] || v); /* the whole link works too */ $('joincode').value = c.length > 3 ? c.slice(0, 3) + ' ' + c.slice(3) : c; say(''); };
    $('invite').onclick = async () => { const u = location.origin + location.pathname + '#ski=' + link.code; try { await navigator.clipboard.writeText(u); $('invite').textContent = 'Link copied'; } catch { say(u); } setTimeout(() => { $('invite').textContent = 'Copy invite link'; }, 2200); };
    $('groupleave').onclick = () => { leave(); $('myname').focus({ preventScroll: true }); }; $('groupgo').onclick = () => { Friends.close(); X.go(); }; $('groupclose').onclick = () => Friends.close(); $('group').onclick = e => { if (e.target === $('group')) Friends.close(); }; $('group').addEventListener('keydown', e => { if (e.key === 'Escape') Friends.close(); e.stopPropagation(); });
    addEventListener('pagehide', () => { if (!link) return; try { sessionStorage.skier = me.id; } catch { /* private window */ } link.close(); }); addEventListener('pageshow', e => { if (e.persisted && link) location.reload(); });
    const invited = () => { const c = /#ski=([a-z0-9]{6})\b/i.exec(location.hash)?.[1].toUpperCase(); if (!c || link) return; $('joincode').value = c.replace(/(...)/, '$1 '); this.open(); say(myName() ? 'You are invited. Press Join to ski with them.' : 'You are invited. Put in your name, then press Join.'); }; addEventListener('hashchange', invited); invited(); paint();
  },
  open() { $('group').hidden = false; X.behind(true); paint(); (link ? $('group').firstElementChild : !myName() ? $('myname') : $('joincode').value ? $('groupjoin') : $('groupnew')).focus({ preventScroll: true }); },
  close() { if ($('group').hidden) return; $('group').hidden = true; X.behind(false); X.back(); },
  /** The leader changed the report, the day, the time or the sky: everybody gets it. */
  hillChanged() { if (link && leader()?.me) { link.sendAll(hill()); tell(); } },
  /** The next jacket that nobody in the group is wearing. */
  nextJacket() { let i = link ? me.jacket : X.mem.get('jacket', 0); do i = (i + 1) % PALETTES.length; while (list.some(f => f.jacket === i)); me.jacket = i; tell(); return i; },
  /** A lift turns faster while somebody in the group is on it; 0 if nobody is. */
  rate(L) { for (const f of list) if (f.lift === L) return rateOf(L); return 0; },
  /** Keep the chairs of everybody's hill in step while somebody rides: on each lift they all follow whoever on it has been in the group longest. */
  clocks(dt) {
    if (!list.length) return; const r = X.game.ride, at = clockNow(); for (const L of X.lifts) { let k = null; for (const f of list) if (f.lift === L && (!k || f.rank < k.rank)) k = f; if (!k || r?.L === L && me.rank < k.rank) continue; const n = k.buf.at(-1); if (!n.riding || X.lifts[n.lift] !== L) continue; const d = turn(n.clock + (at - k.off - n.t) / 1000 * rateOf(L) - L.t, L.gap) * (1 - Math.exp(-dt * 4)); L.t += d; if (r?.L === L) r.t += d; }
  },
  /** Called for every picture: tell the others where I am, and move them. */
  update(dt) {
    if (!link) return; const at = clockNow(), st = X.game.state; if (list.length && at - sent > (st === 'ski' || st === 'ride' ? 46 : 240)) { last = X.mine(); sent = drawn = at; link.fastAll(pack(last, at)); } for (const f of list) f.update(dt, at);
  },
  tags(cam) { const box = $('tags'), st = X.game.state, on = list.length > 0 && st !== 'map'; if (box.hidden === on) box.hidden = !on; if (!on) return; const used = [], edges = st === 'ski' || st === 'ride' || st === 'pause'; for (const f of list) f.label(cam, innerWidth, innerHeight, edges, used); },
  riders() { const o = []; for (const f of list) if (f.lift) o.push({ L: f.lift, t: f.rt, seat: f.seat }); return o; },
  /** A friend has only just sat down and there is room beside them: take the same chair. */
  chair(L) { for (const f of list) if (f.lift === L && f.rt < 60 && f.rt < L.upT * .4) { const c = ride(L, f); if (c) return c; } return null; },
  tell, /** Friends as the dogs see them: where they are, and which dog is theirs. */
  people() { const o = []; for (const f of list) if (f.here) { const s = f.s, g = f.sk.group, sp = s.v.length(); pv.set(0, 0, -1).applyQuaternion(g.quaternion); o.push({ key: f, dog: f.dog, p: f.p, v: s.v, h: Math.atan2(pv.x, -pv.z), speed: f.lift ? 0 : sp, air: s.air, down: s.down && sp < 3.5, eye: f.sk.rig.eye.clone().applyQuaternion(g.quaternion).add(f.p), ride: f.lift ? { L: f.lift, t: f.rt, seat: f.seat } : null, back: m => { g.updateMatrixWorld(); return m.multiplyMatrices(g.matrixWorld, f.sk.rig.m[2]); } }); } return o; },
  spots() { const o = []; for (const f of list) if (f.here) { pv.set(0, 0, -1).applyQuaternion(f.sk.group.quaternion); o.push({ p: f.p, h: Math.atan2(pv.x, -pv.z), colour: f.colour, name: f.name }); } return o; },
  /** Where to stand when somebody in the group may be there already: everyone has a place of their own in the row. */
  spot(p) { if (!list.length) return p; const n = Math.max(0, members().findIndex(f => f.me)), near = (x, z) => list.some(f => f.here && Math.hypot(f.p.x - x, f.p.z - z) < 1.4); for (const o of [ROW[n] || 0, ...ROW]) { const x = p.x - p.dz * o, z = p.z + p.dx * o; if (!near(x, z) && (!o || X.free(x, z))) return { ...p, x, z }; } return p; },
  /** Next to a friend: on the snow just behind them and already moving if they are, or on their chair. */
  goTo(f) {
    const s = f.buf.at(-1); if (!s || f.fresh) return false; if (s.riding) { const L = X.lifts[s.lift]; if (!L?.seats) return false; X.ride(L, f.lift === L && ride(L, f) || { t: s.rt, seat: 0 }); return true; }
    const sp = Math.hypot(s.v.x, s.v.z); pv.set(0, 0, -1).applyQuaternion(s.q); const h = sp > 2 ? Math.atan2(s.v.x, -s.v.z) : Math.atan2(pv.x, -pv.z), dx = Math.sin(h), dz = -Math.cos(h), y = G.height(s.p.x, s.p.z); for (const [b, o] of [[6, 2.5], [6, -2.5], [10, 0], [3, 5], [3, -5], [14, 4], [14, -4], [20, 0], [0, 9], [0, -9]]) { const x = s.p.x - dx * b - dz * o, z = s.p.z - dz * b + dx * o; if (X.free(x, z) && Math.abs(G.height(x, z) - y) < 11) { X.start({ x, z, dx, dz }, `Beside ${f.name}`, Math.min(8, sp * .8)); return true; } } return false;
  }
};
/** The card: first a name and a code, then who is here. */
function paint(quick) {
  const n = members().length, title = !link ? 'Ski with friends' : me.fresh ? 'Joining a group' : n > 1 ? `Your group (${n})` : 'Your group'; for (const id of ['friendsbtn', 'friendspause']) if ($(id).lastChild.textContent !== title) $(id).lastChild.textContent = title; if (quick && $('group').hidden) return;
  $('meet').hidden = !!link; $('seek').hidden = !link || !me.fresh; $('crew').hidden = !link || me.fresh; $('groupfoot').hidden = !link; $('groupgo').hidden = me.fresh; $('groupleave').textContent = me.fresh ? 'Cancel' : 'Leave the group'; if (!link) return; const code = link.code.slice(0, 3) + ' ' + link.code.slice(3); $('groupcode').textContent = $('seekcode').textContent = code; if (me.fresh) return; $('groupslow').hidden = !list.some(f => !f.fresh && link.slow(f.q) && clockNow() - f.since > 12000);
  const L = leader(), rows = [[cleanName(myName()), L?.me && list.length ? 'You. Everybody skis on your snow' : 'You', PALETTES[me.jacket][0]], ...list.filter(f => !f.fresh || f.in).map(f => [f.name, f.where, f.colour, f])], key = JSON.stringify(rows.map(r => [...r.slice(0, 3), r[3]?.fresh])); if (paint.key === key && $('crewlist').children.length) return; paint.key = key; const at = document.activeElement?.dataset?.to;
  $('crewlist').replaceChildren(...rows.map(([n, w, c, f]) => { const li = el('li'), i = el('i'), t = el('span'); i.style.background = c; t.append(el('b', '', n), el('small', '', w)); li.append(i, t); if (f) { const b = el('button', '', 'Go there'); b.dataset.to = f.q.id; b.setAttribute('aria-label', 'Go to ' + f.name); b.disabled = f.fresh || !f.buf.length; b.onclick = () => { Friends.close(); if (!Friends.goTo(f)) X.say(`No room beside ${f.name} right now`, 2.5); }; li.append(b); } return li; }), ...Array.from({ length: Math.max(0, PLACES - rows.length) }, () => { const li = el('li', 'free'); li.append(el('i'), el('span', '', 'Free place')); return li; })); if (at) document.querySelector(`[data-to="${at}"]`)?.focus();
}
