// The signs of the hill as they hang there now: planks in the colour of the run, each with an arrow, the symbol and the name, stacked between two dark posts
// or screwed to a tree; gold for the easiest way, grey for the way to a chair. REAL lists the boards that photographs show; at the other forks they are typical.
// Everything printed, here and on the ropes and banners of fences.js, shares one picture, so a whole hillside of signs is drawn in a few goes.
import { THREE, V, C, clamp, std, rng } from './core.js';
import { heightBase, levelAt, rockAt, data, pointOn, inside } from './terrain.js';
import { Parts, symbol, FONT, coat, rime, board } from './parts.js';
import { trees, bare } from './forest.js';
import { chairGap } from './lifts.js';
import { run, near } from './runs.js';
import { hitHouse, posts, marks } from './village.js';

// ---------- the one picture that holds everything printed ----------
const ART = new Map(), SIZE = 2048; let mat = null;
/** Something to print: a name for it, its size in pixels, and how to draw it. Everything is drawn once, when the first sign goes up. */
export const art = (key, w, h, draw) => { if (!ART.has(key)) ART.set(key, { key, w, h, draw }); return key; };
function bake() {
  const L = [...ART.values()].sort((a, b) => b.h - a.h || b.w - a.w); let x = 0, y = 0, row = 0; for (const a of L) { if (x + a.w + 4 > SIZE) { x = 0; y += row + 4; row = 0; } a.x = x + 2; a.y = y + 2; x += a.w + 4; row = Math.max(row, a.h); } const H = Math.ceil((y + row + 4) / 256) * 256, c = document.createElement('canvas'); c.width = SIZE; c.height = H; const g = c.getContext('2d');
  for (const a of L) { g.save(); g.translate(a.x, a.y); g.beginPath(); g.rect(-2, -2, a.w + 4, a.h + 4); g.clip(); g.textBaseline = 'middle'; g.textAlign = 'left'; a.draw(g, a.w, a.h); g.restore(); a.uv = [a.x / SIZE, 1 - (a.y + a.h) / H, (a.x + a.w) / SIZE, 1 - a.y / H]; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; mat = { solid: std({ map: t, roughness: .82, alphaTest: .5 }, weather), cloth: std({ map: t, roughness: .8, transparent: true, alphaTest: .02, side: THREE.DoubleSide }, cloth) }; mat.solid.userData.keep = mat.cloth.userData.keep = 1;
}
export const printed = kind => { if (!mat) bake(); return mat[kind]; };
const NOISE = 'float ph(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float pn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(ph(i),ph(i+vec3(1,0,0)),f.x),mix(ph(i+vec3(0,1,0)),ph(i+vec3(1,1,0)),f.x),f.y),mix(mix(ph(i+vec3(0,0,1)),ph(i+vec3(1,0,1)),f.x),mix(ph(i+vec3(0,1,1)),ph(i+vec3(1,1,1)),f.x),f.y),f.z);}';
function weather(s) { // a little faded; a storm plasters the side that faces the wind, and bits of snow stay stuck to the rest
  s.uniforms.uCoat = coat; s.uniforms.uRime = rime; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uCoat;uniform vec4 uRime;' + NOISE).replace('#include <map_fragment>', `#include <map_fragment>
    {float q=pn(vWP*7.)*.45+pn(vWP*2.6)*.3+pn(vWP*31.)*.25,pl=uRime.z*smoothstep(.1,.85,dot(inverseTransformDirection(normalize(vNormal),viewMatrix).xz,uRime.xy))*mix(.45,1.,smoothstep(2150.,2450.,vWP.y));diffuseColor.rgb*=.62+.18*q;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.90,.95),max(smoothstep(.66,.78,q)*.5*smoothstep(.3,1.,uCoat),smoothstep(.68-.30*pl,.76-.25*pl,q)*.95*step(.02,pl)));}`);
}
function cloth(s) { // mesh banners and belts: the sun shines through them
  s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*uSunE*.22*baked(vWP.xz).r;');
}
/** Flat printed pieces, gathered into one mesh for each patch of ground. */
export class Prints {
  constructor() { this.L = []; }
  /** corners: bottom left, bottom right, top right, top left, as the reader sees them */
  quad(key, a, b, c, d, n) { this.L.push({ key, p: [a, b, c, d], n }); return this.L.length - 1; }
  /** A piece w by h metres with its middle at (x, y, z), facing (fx, fz). */
  face(key, x, y, z, fx, fz, w, h) { const r = V(fz, 0, -fx).multiplyScalar(w / 2), m = V(x, y, z), u = V(0, h / 2, 0), at = (i, j) => m.clone().addScaledVector(r, i).addScaledVector(u, j); return this.quad(key, at(-1, -1), at(1, -1), at(1, 1), at(-1, 1), V(fx, 0, fz)); }
  build(root, kind, cell = 300, o = {}) {
    const M = printed(kind), B = new Map(); for (const q of this.L) { const k = Math.floor(q.p[0].x / cell) + ',' + Math.floor(q.p[0].z / cell); (B.get(k) || B.set(k, []).get(k)).push(q); }
    for (const L of B.values()) { const p = new Float32Array(L.length * 12), n = new Float32Array(L.length * 12), u = new Float32Array(L.length * 8), ix = new Uint16Array(L.length * 6); L.forEach((q, i) => { const [x0, y0, x1, y1] = ART.get(q.key).uv; q.p.forEach((v, k) => { v.toArray(p, i * 12 + k * 3); q.n.toArray(n, i * 12 + k * 3); }); u.set([x0, y0, x1, y0, x1, y1, x0, y1], i * 8); ix.set([0, 1, 2, 0, 2, 3].map(k => k + i * 4), i * 6); q.at = i * 4; }); const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', p, 3], ['normal', n, 3], ['uv', u, 2]]) g.setAttribute(k, new THREE.BufferAttribute(a, s)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, M); m.castShadow = !o.flat; m.receiveShadow = true; m.matrixAutoUpdate = false; root.add(m); for (const q of L) q.mesh = m; }
  }
}

// ---------- planks ----------
export const INK = { gold: ['#e5a51f', '#16213a'], intermediate: ['#1f519f', '#fff'], advanced: ['#101317', '#fff'], expert: ['#101317', '#fff'], easy: ['#16803f', '#fff'], chair: ['#4b525a', '#fff'] }, PW = 2.3, PH = .37, GAP = .05, TILE = 64, STRIP = 400;
const SHORT = { "Bobby's Run": "Bobby's" }, CHAIR = { 'Summit Six': 'Summit Chair', Roundhouse: 'Roundhouse Chair', 'Treeline Cirque': 'Treeline Cirque', 'Sherwood Express': 'Sherwood Chair', Scott: 'Scott Chair', Lakeview: 'Lakeview Chair', 'Alpine Bowl': 'Alpine Bowl Chair', Yellow: 'Yellow Chair', Kangaroo: 'Kangaroo Chair', Meadow: 'Meadow Chair', Subway: 'Subway Chair' };
const fit = (g, t, w, s, wt = 700) => { do g.font = `${wt} ${s--}px ${FONT}`; while (g.measureText(t).width > w && s > 9); };
const ARROW = ['↑', '↗', '→', '↷', '↓', '↶', '←', '↖']; // what each eighth of a turn is called in tests; 3 and 5 are the bent arrows for something behind you
function arrowTile(c, k) { return art(`arrow ${c} ${k}`, TILE, TILE, (g, w, h) => { const [back, ink] = INK[c]; g.fillStyle = back; g.fillRect(-2, -2, w + 4, h + 4); g.strokeStyle = ink; g.lineWidth = 7.5; g.lineJoin = 'miter'; g.translate(w / 2, h / 2); g.beginPath(); if (k === 3 || k === 5) { g.scale(k === 3 ? 1 : -1, 1); g.moveTo(-13, 20); g.lineTo(-13, -2); g.arc(0, -4, 13, Math.PI, 0); g.lineTo(13, 14); g.moveTo(2, 5); g.lineTo(13, 17); g.lineTo(24, 5); } else { g.rotate(k * Math.PI / 4); g.moveTo(0, 21); g.lineTo(0, -18); g.moveTo(-15, -3); g.lineTo(0, -19); g.lineTo(15, -3); } g.stroke(); }); }
const people3 = (g, x, h, ink) => { g.fillStyle = g.strokeStyle = ink; g.lineWidth = 3; g.beginPath(); g.moveTo(x, h * .12); g.lineTo(x, h * .28); g.moveTo(x - 17, h * .50); g.lineTo(x - 17, h * .28); g.lineTo(x + 17, h * .28); g.lineTo(x + 17, h * .50); g.stroke(); for (const k of [-1, 0, 1]) { g.beginPath(); g.arc(x + k * 10, h * .44, 4, 0, 7); g.fill(); g.fillRect(x + k * 10 - 3.6, h * .55, 7.2, h * .29); } g.fillRect(x - 18, h * .66, 36, 3); };
const fork = (g, x, h, ink) => { g.fillStyle = ink; g.fillRect(x - 6, h * .2, 3, h * .6); for (const k of [-9, -3]) g.fillRect(x + k, h * .2, 2, h * .24); g.fillRect(x - 9, h * .42, 8, 3); g.fillRect(x + 4, h * .2, 5, h * .34); g.fillRect(x + 4, h * .2, 3, h * .6); };
/** One plank without its arrow: the symbol, then the name, and on gold a second line with the run to take. */
function strip(p) {
  const c = p.kind; return art(`${c} ${p.text} ${p.sub || ''} ${p.food ? 1 : ''} ${p.d || ''}`, STRIP, TILE, (g, w, h) => { const [back, ink] = INK[c]; g.fillStyle = back; g.fillRect(-2, -2, w + 4, h + 4); let x = 10; if (c === 'chair') { if (p.lodge) { fork(g, 22, h, ink); x = 42; } else { people3(g, 24, h, ink); x = 52; } } else if (c === 'gold') { g.fillStyle = INK[p.d][0]; const s = h * .56; g.fillRect(6, (h - s) / 2, s, s); x = 50; if (p.food) { fork(g, 58, h, ink); x = 76; } } else { symbol(g, p.d, 24, h / 2, h * .56); x = 54; }
    g.fillStyle = ink; if (p.sub) { fit(g, p.text, w - x - 8, 29, 800); g.fillText(p.text, x, h * .34); fit(g, p.sub, w - x - 8, 24); g.fillText(p.sub, x, h * .74); } else { fit(g, p.text, w - x - 8, c === 'chair' ? 31 : 38, 700); g.fillText(p.text, x, h * .55); } });
}

// ---------- which planks hang where ----------
const G = (by, text = 'Easiest Way Down', o = {}) => ({ kind: 'gold', text, sub: by, run: by, ...o }), R = (n, o = {}) => ({ run: n, ...o }), T = (L, by, o = {}) => ({ kind: 'chair', lift: L, run: by, text: 'To ' + CHAIR[L], ...o }), LODGE = 'Easiest Way to Lodge';
// at: about where it stands. from: where you are when you read it. by: the run you follow first to get there. tree: it hangs on a trunk.
const REAL = [
  { id: 'top of Summit Six', at: [-938, 463], from: [-929, 431], panel: 1, planks: [G('Alpine Bowl'), R('Sunspot'), R('Wolverine Bowl', { by: 'Alpine Bowl', far: 1 }), R('Lower Saddle', { text: 'Keyhole, Lower Saddle', by: 'Alpine Bowl', far: 1 })] },
  { id: 'top of Sherwood Express', at: [53, 488], from: [61, 510], planks: [G('Return Road', LODGE, { by: 'Sherwood Run', food: 1 }), R('Sherwood Run'), R('Robin Hood'), R("Art's Knob", { by: 'Sherwood Run', far: 1 }), R('Our Father'), R('Counterweight Gully'), T('Lakeview', "Reily's Run", { by: 'Sherwood Run' })] },
  { id: 'top of Treeline Cirque', at: [232, 378], from: [208, 391], planks: [G('Return Road', LODGE, { food: 1 }), R('Sherwood Run'), R('Expert Shortcut'), R("Art's Knob"), T('Lakeview', "Reily's Run")] },
  { id: 'top of Scott', at: [858, -570], from: [868, -586], planks: [G('Summer Road'), R('Mountain View', { far: 1 }), R("Bobby's Run"), T('Sherwood Express', 'Summer Road', { text: 'To Sherwood Chair', sub: '& Lakeview Chair' })] },
  { id: 'end of Wolverine Bowl', at: [-636, -206], from: [-664, -176], planks: [R("Werner's Schuss", { by: 'Wolverine', far: 1 }), R('Waterfall'), R('The Face'), { kind: 'chair', lodge: 1, run: 'Wolverine', text: 'To Lodge' }] },
  { id: 'fork on Return Road', at: [465, 562], from: [443, 529], planks: [G('Return Road', LODGE, { food: 1 }), R('Return Road'), T('Lakeview', "Reily's Run")] },
  { id: 'top of Alpine Bowl', at: [-766, 610], from: [-752, 629], planks: [G('Alpine Bowl'), R('High Traverse'), R('Lower Saddle', { text: 'Keyhole, Lower Saddle', by: 'High Traverse', far: 1 })] }, // typical, this one and the next
  { id: 'start of The Buttress', at: [-808, -1530], from: [-825, -1526], planks: [R('The Buttress'), R("Bernie's Bowl")] } ];
const HARD = { gold: 0, easy: 1, intermediate: 2, advanced: 3, expert: 4, chair: 5 }, len = (x, z) => Math.hypot(x, z) || 1;
/** The way a plank points: to where its run goes, a few turns from here. */
export function aim(p, x, z) { const r = run(p.by || p.run), n = near(r, x, z, Math.max(120, r.length * .6)), q = pointOn(r, Math.min(r.length, n.s + 24 + n.d * .35)); return [q.x - x, q.z - z]; }
/** A place for a board w metres to either side: off the runs, clear of trees, chairs, houses and rock, in plain view of somebody standing at (vx, vz). */
export function place(hx, hz, vx, vz, w, reach, tall = 4.6, off = 5.4) {
  let best = null; for (let d = 0; d <= reach; d += 1.5) for (let k = 0; k < (d ? 16 : 1); k++) { const a = k / 16 * 6.283 + d, x = hx + Math.cos(a) * d, z = hz + Math.sin(a) * d, l = len(vx - x, vz - z), fx = (vx - x) / l, fz = (vz - z) / l; if (l < 6 || l > 46 || !inside(x, z, 80)) continue; let bad = d * .6 + Math.abs(l - 17) * .25; if (best && bad >= best.bad) continue; let ok = true;
    for (const s of [-w, 0, w]) { const px = x + fz * s, pz = z - fx * s; if (chairGap(px, pz, tall) < .9 || rockAt(px, pz) > .45 || hitHouse(px, pz, 1) || Math.abs(levelAt(px, pz) - levelAt(x, z)) > 1.3) { ok = false; break; } } if (!ok) continue;
    for (const r of data.runs) for (const P of r.lines) { let q = 1e9; for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], dx = P[i][0] - ax, dz = P[i][1] - az; if (Math.abs(ax - x) > 60 || Math.abs(az - z) > 60) continue; const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)); q = Math.min(q, Math.hypot(x - ax - dx * t, z - az - dz * t)); } const need = (r.g ? clamp(r.w * .55, 6.5, 12) : off) + w * .6; if (q < need) { bad += 60 + (need - q) * 12; } } if (best && bad >= best.bad) continue;
    trees.each(x, z, w + 1.1, t => { if (trees.h[t] > 1.2) bad += 40; }); for (let s = 3; s < l - 1; s += 3) trees.each(x + fx * s, z + fz * s, 5, t => { const e = Math.hypot(trees.x[t] - x - fx * s, trees.z[t] - z - fz * s); if (trees.h[t] > 1.5 && e < (bare(t) < 4.5 ? trees.r[t] * .85 + .6 : .8)) bad += 10; }); const y = levelAt(x, z) + 2.8, yv = levelAt(vx, vz) + 1.7; for (let s = .2; s < 1; s += .2) if (levelAt(x + (vx - x) * s, z + (vz - z) * s) > y + (yv - y) * s - .2) bad += 30; if (!best || bad < best.bad) best = { x, z, fx, fz, bad }; }
  return best;
}
/** A trunk that could carry a board: tall, bare far enough up, and in view. */
function trunk(hx, hz, vx, vz, reach) { let best = null; trees.each(hx, hz, reach, t => { if (trees.h[t] < 9 || bare(t) < levelAt(trees.x[t], trees.z[t]) - trees.y[t] + 3.4) return; const x = trees.x[t], z = trees.z[t], l = len(vx - x, vz - z); if (l < 6 || l > 40 || chairGap(x, z, 4) < 1.6) return; let bad = Math.hypot(x - hx, z - hz) + Math.abs(l - 14) * .3; const fx = (vx - x) / l, fz = (vz - z) / l; for (let s = 2.5; s < l - 2; s += 2) trees.each(x + fx * s, z + fz * s, 1.1, q => { if (q !== t && trees.h[q] > 1.5) bad += 8; }); trees.each(x + fx * 4, z + fz * 4, 8, q => { const e = Math.hypot(trees.x[q] - x - fx * 4, trees.z[q] - z - fz * 4); if (q !== t && e < trees.r[q] * .9 + 2 && bare(q) < 4) bad += 20; }); const tr = .06 * trees.r[t] * .8 + .06; if (!best || bad < best.bad) best = { x: x + fx * (tr + .07), z: z + fz * (tr + .07), fx, fz, bad, tree: t }; }); return best && best.bad < reach + 9 ? best : null; }
export const boards = []; // every board: where it stands, which way it faces, its planks and the turn of each arrow
function plan(lifts) {
  const done = new Set(), put = (id, planks, hints, vx, vz, o = {}) => { planks = planks.filter(p => run(p.run)).map(p => { const r = run(p.run); return { ...p, kind: p.kind || r.d, d: r.d, text: p.text || SHORT[r.name] || r.name }; }); if (!planks.length) return null; const s = hints.map(([x, z]) => (o.tree && trunk(x, z, vx, vz, o.reach)) || place(x, z, vx, vz, o.panel ? 2.7 : PW / 2, o.reach, o.panel ? 5.6 : 4.6, o.off)).filter(Boolean).sort((a, b) => a.bad - b.bad)[0]; if (!s || s.bad > 200) return null;
    const ex = s.x + s.fx * 7, ez = s.z + s.fz * 7; for (const p of planks) { const [ax, az] = aim(p, ex, ez), turn = Math.atan2(ax * s.fz * -1 + az * s.fx, -(ax * s.fx + az * s.fz)); /* right of the way you look is plus */ p.turn = -turn; let k = Math.round(p.turn / (Math.PI / 4)); k = ((k % 8) + 8) % 8; p.k = k === 4 ? p.turn > 0 ? 3 : 5 : k; p.arrow = arrowTile(p.kind, p.k); p.face = strip(p); if (!p.lift && !p.lodge) done.add(p.run); } planks.sort((a, b) => HARD[a.kind] - HARD[b.kind]); const B = { id, planks, ...s, panel: o.panel }; boards.push(B); return B; };
  const start = r => { const q = pointOn(r, 0); return [q.x, q.z, q.dx, q.dz]; }, comes = (r, x, z) => { let b = null; for (const q of data.runs) { if (q === r) continue; const n = near(q, x, z); if (n.d > 34 || n.s < 16 || n.s > q.length + 1) continue; const c = n.d + (q.g ? 0 : 14) + (n.s > q.length - 20 ? 6 : 0); if (!b || c < b.c) b = { q, s: n.s, c }; } return b; };
  for (const B of REAL) put(B.id, B.planks, [B.at], ...B.from, { panel: B.panel, reach: 18, off: 3.4 });
  for (const L0 of lifts) for (const L of [L0, L0.stop]) { if (!L?.seats || !L.spawn) continue; const s = L.spawn, id = 'top of ' + L.name; if (boards.some(b => b.id === id)) continue; const close = L.menu.filter(r => near(r, s.x, s.z, r.length * .5).d < 90).slice(0, 5); if (!close.length) continue; const ez = [...close].sort((a, b) => HARD[a.d] - HARD[b.d] || !!b.g - !!a.g)[0], to = [...new Map(close.filter(r => r.lift && r.lift !== L0 && r.g).map(r => [r.lift.name, r])).entries()].slice(0, 1); const planks = [...(close.length > 1 ? [G(ez.name)] : []), ...close.filter(r => close.length < 2 || r !== ez || close.length < 4).map(r => R(r.name)), ...to.map(([n, r]) => T(n, r.name))]; put(id, planks, [8, -8, 13, -13].map(o => [s.x + s.dx * 15 - s.dz * o, s.z + s.dz * 15 + s.dx * o]), s.x, s.z, { reach: 12 }); }
  for (const r of [...data.runs].sort((a, b) => !!b.g - !!a.g || b.length - a.length)) { // every fork that is left
    if (done.has(r.name) || (r.w < 8 && !r.g && r.d === 'expert' && r.length < 90)) continue; const [x, z, dx, dz] = start(r), c = comes(r, x, z), u = c ? pointOn(c.q, Math.max(0, c.s - 10)) : { dx, dz }, more = data.runs.filter(q => q !== r && !done.has(q.name) && Math.hypot(q.pts[0][0] - x, q.pts[0][1] - z) < 36).slice(0, 3), on = c && c.q.length - c.s > 90 && !more.includes(c.q) ? [c.q] : []; const planks = [r, ...more, ...on].map(q => R(q.name)); if (r.lift && r.g && r.length > 150 && planks.length < 4) planks.push(T(r.lift.name, r.name));
    const sd = Math.sign(u.dx * dz - u.dz * dx) || 1, single = planks.length === 1; put('start of ' + r.name, planks, [[10, 5 * sd], [6, 11 * sd], [4, -11 * sd]].map(([a, b]) => [x + u.dx * a - u.dz * b, z + u.dz * a + u.dx * b]), x - u.dx * 10, z - u.dz * 10, { tree: single, reach: 14 }); }
}

// ---------- putting them up ----------
const STEEL = '#22272b', PAD = '#14171a', NAVY = '#16233c';
/** How high the lowest plank hangs: fixed to the ground, so it is near the snow in a deep winter and far above it in a thin one; patrol raises the ones that would drown. */
export const hangAt = (x, z, up = 2.15) => { const s = heightBase(x, z); return clamp(levelAt(x, z) + up, s + .85, s + 3.3); };
export function put(root, lifts, c, mapMat) {
  if (!boards.length) plan(lifts); const P = new Parts(), Q = new Prints(), up = V(0, 1, 0);
  for (const B of boards) { const { x, z, fx, fz } = B, n = B.planks.length, y0 = hangAt(x, z), ry = Math.atan2(fx, fz), rx = fz, rz = -fx, at = (o, f) => [x + rx * o + fx * f, z + rz * o + fz * f]; let top = y0 + n * (PH + GAP);
    const planks = (px, yb, w) => B.planks.forEach((p, i) => { const y = yb + (n - 1 - i) * (PH + GAP) + PH / 2, a = PH * w / PW * 1.02, [bx, bz] = at(px, -.02); P.box(w + .02, PH + .015, .03, bx, y, bz, INK[p.kind][0], { ry, r: .5 }); const [ax, az] = at(px - w / 2 + PH / 2, 0), [sx, sz] = at(px + PH / 2, 0); Q.face(p.arrow, ax, y, az, fx, fz, PH, PH); Q.face(p.face, sx, y, sz, fx, fz, w - PH, PH); });
    const post = (o, h) => { const [px, pz] = at(o, -.09), g = heightBase(px, pz); P.rod(V(px, g - .8, pz), V(px, h, pz), .05, STEEL, { s: 8, r: .6, m: .3 }); P.rod(V(px, g - .3, pz), V(px, g + 1.15, pz), .115, PAD, { s: 8, r: .85 }); for (const q of [.3, .85]) P.rod(V(px, g + q, pz), V(px, g + q + .04, pz), .122, '#3a4046', { s: 8 }); posts.push({ x: px, z: pz, r: .15, h: h - g, soft: 1, why: 'Hit a sign' }); };
    if (B.panel) { const w = 5.2, h = 2.9, ym = y0 + h / 2 - .1, [bx, bz] = at(0, -.05); P.box(w, h, .08, bx, ym, bz, NAVY, { ry, r: .6 }).box(w + .1, .12, .2, bx, ym + h / 2 + .05, bz, '#e9eef4', { ry, r: .92 }); planks(w / 2 - PW * .5 - .09, ym + h / 2 - n * (PH + GAP) - .08, PW); B.map = { x: at(-PW / 2 + .02, 0)[0], z: at(-PW / 2 + .02, 0)[1], y: ym, w: w - PW - .36, h: h - .24, fx, fz }; for (const o of [-1.7, 1.7]) post(o, ym + h / 2); top = ym + h / 2; }
    else { planks(0, y0, PW); if (B.tree !== undefined) for (const o of [-.12, .12]) { const [px, pz] = at(o, -.045); P.box(.06, n * (PH + GAP), .03, px, y0 + n * (PH + GAP) / 2, pz, STEEL, { ry }); } else if (n === 1) post(0, top + .02); else for (const o of [-.86, .86]) post(o, top + .03); }
    B.y = y0; B.top = top; const s = heightBase(x, z); if (y0 - s < 1.75 && n > 1) for (const o of [-.45, 0, .45]) { const [px, pz] = at(o, 0); posts.push({ x: px, z: pz, r: .2, h: top - s, soft: 1, why: 'Hit a sign' }); } /* hung this low you cannot pass under it */ }
  Q.build(root, 'solid'); P.split(root, 240, { small: 1 });
  for (const r of data.runs) { const q = pointOn(r, Math.min(10, r.length * .1)); marks.push({ r, x: q.x, z: q.z, y: heightBase(q.x, q.z) + 3.4 }); }
}
