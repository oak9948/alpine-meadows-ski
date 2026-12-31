// The trail map: a sheet you can drag and zoom, and the small one in the corner while you ski.
import { clamp } from './core.js';
import { data, relief } from './terrain.js';
import { symbol, DIFF } from './parts.js';
import { trees } from './forest.js';
import { lifts } from './runs.js';
const PW = 1536, PH = 2048, K = PW / 3456, px = x => (x + 1728) * K, pz = z => (z + 2048) * K, LINE = { easy: '#12924a', intermediate: '#1766c9', advanced: '#15181b', expert: '#15181b' }, F = '"Overpass","Helvetica Neue",Arial,sans-serif';
const PLACES = [['Ward Peak  8,637 ft', -689, 726], ['Scott Peak  8,289 ft', 1236, -384], ['Estelle Peak', -1330, -1166], ['Alpine Lodge', -107, -1111], ['The Chalet', 183, -551], ['Ice Bar', 730, 1300], ['Estelle Lake', -1080, -1000], ['F Tree', -158, 640]];
let paper; const main = { x: 0, z: 256, s: .2, fit: .2 }; export const view = main;
export function init() {
  paper = relief(PW); const g = paper.getContext('2d', { willReadFrequently: true }), im = g.getImageData(0, 0, PW, PH), d = im.data;
  for (let i = 0; i < trees.count; i++) { const x = px(trees.x[i]), y = pz(trees.z[i]), r = Math.max(.7, trees.r[i] * K * 1.15), R = Math.ceil(r), sh = .72 + .28 * trees.yaw[i]; for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) { const X = Math.round(x + a), Yy = Math.round(y + b); if (X < 0 || Yy < 0 || X >= PW || Yy >= PH) continue; const q = clamp(r + .5 - Math.hypot(X - x, Yy - y)) * .8, o = (Yy * PW + X) * 4, l = sh * (1.12 - .10 * (a + b)); d[o] = d[o] * (1 - q) + 58 * l * q; d[o + 1] = d[o + 1] * (1 - q) + 92 * l * q; d[o + 2] = d[o + 2] * (1 - q) + 72 * l * q; } }
  g.putImageData(im, 0, 0);
}
const trace = (g, P, X, Z) => { g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p[0] ?? p.x), Z(p[1] ?? p.z))); g.stroke(); };
export function reset(cv) { const w = cv.clientWidth || 600, h = cv.clientHeight || 800; view.fit = Math.min(w / 2950, h / 4200); view.s = view.fit; view.x = 0; view.z = 285; }
export function draw(cv, o, view = main) { // o: pick, me
  const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2.5, devicePixelRatio || 1); if (!w) return; if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const g = cv.getContext('2d'), s = view.s, X = x => (x - view.x) * s + w / 2, Z = z => (z - view.z) * s + h / 2, u = clamp(s / .26, .8, 2.1); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#e8eef3'; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = 'high'; g.drawImage(paper, X(-1728), Z(-2048), 3456 * s, 4608 * s); g.lineCap = g.lineJoin = 'round';
  g.setLineDash([9 * u, 5 * u]); g.lineWidth = 2.6 * u; g.strokeStyle = '#f0b400'; trace(g, data.boundary, X, Z); g.setLineDash([]);
  for (const pass of [0, 1]) for (const r of data.runs) for (const [i, P] of r.lines.entries()) { g.setLineDash(r.g ? [] : [5 * u, 3.6 * u]); g.lineWidth = (pass ? 2.0 : 4.4) * u * (i ? .75 : 1); g.strokeStyle = pass ? LINE[r.d] : 'rgba(255,255,255,.85)'; trace(g, P, X, Z); }
  g.setLineDash([]); if (o.pick?.lines) { g.lineWidth = 9 * u; g.strokeStyle = '#ffc21a'; trace(g, o.pick.pts, X, Z); g.lineWidth = 3 * u; g.strokeStyle = LINE[o.pick.d]; trace(g, o.pick.pts, X, Z); }
  for (const L of lifts) { const P = L.T, on = o.pick === L; g.lineWidth = (on ? 9 : 5) * u; g.strokeStyle = on ? '#ffc21a' : '#fff'; trace(g, P, X, Z); g.lineWidth = 2.6 * u; g.strokeStyle = '#9c1230'; trace(g, P, X, Z); for (const t of [P[0], P.at(-1)]) { g.fillStyle = '#9c1230'; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.arc(X(t.x), Z(t.z), 3.8 * u, 0, 7); g.fill(); g.stroke(); } }
  const boxes = [], put = (t, x, y, c, wt, d, fs = 12.5, force) => { if (x < -60 || y < -20 || x > w + 60 || y > h + 20) return; g.font = `${wt} ${fs}px ${F}`; const tw = g.measureText(t).width, sw = d ? fs * (d === 'expert' ? 1.75 : 1.25) : 0, W = tw + sw; for (const [dx, dy] of [[0, 0], [0, -fs * 1.35], [0, fs * 1.35], [W * .55, 0], [-W * .55, 0], [W * .5, fs * 1.4], [-W * .5, -fs * 1.4], [0, fs * 2.7], [0, -fs * 2.7]]) { const X0 = clamp(x + dx - W / 2, 4, Math.max(4, w - W - 4)), b = [X0 - 2, y + dy - fs * .66, W + 4, fs * 1.3]; if (boxes.some(q => b[0] < q[0] + q[2] && q[0] < b[0] + b[2] && b[1] < q[1] + q[3] && q[1] < b[1] + b[3])) { if (!force) continue; } boxes.push(b); g.lineWidth = 3.6; g.lineJoin = 'round'; g.strokeStyle = 'rgba(255,255,255,.95)'; g.textBaseline = 'middle'; g.strokeText(t, X0 + sw, y + dy + .5); g.fillStyle = c; g.fillText(t, X0 + sw, y + dy + .5); if (d) symbol(g, d, X0 + sw * .43, y + dy - .5, fs * .78); return; } };
  if (o.pick?.name) { const p = o.pick.T ? [o.pick.top.x, o.pick.top.z] : o.pick.pts[o.pick.pts.length >> 1]; put(o.pick.name, X(p[0]), Z(p[1]) - 14, '#0e1a15', 900, o.pick.lines && o.pick.d, 15, 1); }
  for (const L of lifts) if (L !== o.pick && (L.seats || s > view.fit * 1.6)) { const m = L.T[Math.floor(L.T.length * .55)]; put(L.name, X(m.x), Z(m.z), '#8b0f2a', 800, null, 12.5); }
  for (const r of [...data.runs].sort((a, b) => (b.g - a.g) * 400 + b.length - a.length)) if (r !== o.pick && r.length * s > 26) { const m = r.pts[Math.floor(r.pts.length * .45)]; put(r.name, X(m[0]), Z(m[1]), '#12201a', 700, r.d, 12); }
  for (const [t, x, z] of PLACES) put(t, X(x), Z(z), '#12382c', 900, null, 12); if (o.me) arrow(g, X(o.me.p.x), Z(o.me.p.z), o.me.h, 12);
}
function arrow(g, x, y, h, r) { g.save(); g.translate(x, y); g.rotate(h); g.beginPath(); g.moveTo(0, -r); g.lineTo(r * .72, r * .8); g.lineTo(0, r * .4); g.lineTo(-r * .72, r * .8); g.closePath(); g.lineWidth = 3.5; g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#e2571e'; g.fill(); g.restore(); }
export function zoom(cv, f, mx, my) { const w = cv.clientWidth, h = cv.clientHeight, s0 = view.s, s = clamp(s0 * f, view.fit * .9, 2.2), x = (mx - w / 2) / s0 + view.x, z = (my - h / 2) / s0 + view.z; view.s = s; view.x = x - (mx - w / 2) / s; view.z = z - (my - h / 2) / s; pan(cv, 0, 0); }
export function pan(cv, dx, dy) { view.x = clamp(view.x - dx / view.s, -1600, 1600); view.z = clamp(view.z - dy / view.s, -1950, 2450); }
export function show(cv, r, view = main, pad = 420) { const P = r.T ? r.T.map(t => [t.x, t.z]) : r.pts, x0 = Math.min(...P.map(p => p[0])), x1 = Math.max(...P.map(p => p[0])), z0 = Math.min(...P.map(p => p[1])), z1 = Math.max(...P.map(p => p[1])); view.s = clamp(Math.min(cv.clientWidth / (x1 - x0 + pad), cv.clientHeight / (z1 - z0 + pad)), view.fit, 1.1); view.x = (x0 + x1) / 2; view.z = (z0 + z1) / 2; }
export function hit(cv, mx, my) {
  const x = (mx - cv.clientWidth / 2) / view.s + view.x, z = (my - cv.clientHeight / 2) / view.s + view.z; let best = null, bd = 15 / view.s; const test = (o, P, k) => { for (let i = 1; i < P.length; i++) { const ax = P[i - 1][0] ?? P[i - 1].x, az = P[i - 1][1] ?? P[i - 1].z, dx = (P[i][0] ?? P[i].x) - ax, dz = (P[i][1] ?? P[i].z) - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)), d = Math.hypot(x - ax - dx * t, z - az - dz * t) + k / view.s; if (d < bd) { bd = d; best = o; } } };
  for (const r of data.runs) r.lines.forEach((P, i) => test(r, P, i ? 3 : 0)); for (const L of lifts) if (L.seats) test(L, L.T, 2); return best;
}
export function mini(cv, b, pick, to) {
  const n = cv.width, g = cv.getContext('2d'), R = 460, { x, z } = b.p, Q = v => v / R * n + n / 2; g.fillStyle = '#e8eef3'; g.fillRect(0, 0, n, n); g.drawImage(paper, px(x - R / 2), pz(z - R / 2), R * K, R * K, 0, 0, n, n); g.lineCap = g.lineJoin = 'round';
  for (const pass of [0, 1]) for (const r of data.runs) for (const P of r.lines) { if (!P.some(p => Math.abs(p[0] - x) < R * .8 && Math.abs(p[1] - z) < R * .8)) continue; g.setLineDash(r.g ? [] : [9, 8]); g.lineWidth = pass ? 4.5 : r === pick ? 13 : 8; g.strokeStyle = pass ? LINE[r.d] : r === pick ? '#ffc21a' : 'rgba(255,255,255,.75)'; g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](Q(p[0] - x), Q(p[1] - z))); g.stroke(); }
  g.setLineDash([]); g.lineWidth = 4; g.strokeStyle = '#9c1230'; for (const L of lifts) { g.beginPath(); L.T.forEach((t, i) => g[i ? 'lineTo' : 'moveTo'](Q(t.x - x), Q(t.z - z))); g.stroke(); } arrow(g, n / 2, n / 2, b.h, 16);
}
