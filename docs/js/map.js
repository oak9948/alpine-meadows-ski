// The trail map: the full sheet, and the small one in the corner while you ski.
import * as G from './terrain.js';
import { symbol, DIFF } from './world.js';
const LINE = { novice: '#17a05a', easy: '#17a05a', intermediate: '#1766c9', advanced: '#16181a', expert: '#b3261e', extreme: '#b3261e' }, W = 3300;
let paper; const X = v => (v + W / 2) / W;
export function init() { paper = G.hillshade(1100); }
function crop() { const k = 1100 / (G.T.half * 2), o = (G.T.half - W / 2) * k; return [o, o, W * k, W * k]; }
function trace(g, pts, s) { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p[0]) * s, X(p[1]) * s)); g.stroke(); }
export function full(cv, game, pick) {
  const s = cv.clientWidth || 700, dpr = Math.min(2, devicePixelRatio || 1); cv.width = cv.height = s * dpr; const g = cv.getContext('2d'); g.scale(dpr, dpr); g.imageSmoothingQuality = 'high'; g.drawImage(paper, ...crop(), 0, 0, s, s); g.lineCap = g.lineJoin = 'round'; const u = s / 700;
  for (const pass of [0, 1]) for (const r of G.data.runs) { if (r === pick) continue; g.setLineDash(r.g ? [] : [5 * u, 4 * u]); g.lineWidth = pass ? 2.1 * u : 4.4 * u; g.strokeStyle = pass ? LINE[r.d] : 'rgba(255,255,255,.8)'; trace(g, r.pts, s); }
  g.setLineDash([]);
  for (const L of game.lifts) { g.lineWidth = 5 * u; g.strokeStyle = '#fff'; const q = L.tw.map(t => [t.x, t.z]); trace(g, q, s); g.lineWidth = 2.6 * u; g.strokeStyle = L === pick ? '#e2571e' : '#c43d10'; trace(g, q, s); for (const t of [q[0], q.at(-1)]) { g.fillStyle = '#c43d10'; g.beginPath(); g.arc(X(t[0]) * s, X(t[1]) * s, 3.4 * u, 0, 7); g.fill(); } }
  if (pick?.pts && !pick.tw) { g.lineWidth = 9 * u; g.strokeStyle = '#f5b700'; trace(g, pick.pts, s); g.lineWidth = 3 * u; g.strokeStyle = LINE[pick.d]; trace(g, pick.pts, s); }
  const boxes = [], label = (t, x, y, c, w, d) => { const fs = Math.max(10.5, 11.5 * u); g.font = `${w} ${fs}px Overpass, Arial, sans-serif`; const tw = g.measureText(t).width + (d ? fs * 1.5 : 0), px = Math.min(s - tw - 6, Math.max(4, x - tw / 2)); for (const dy of [0, -fs * 1.3, fs * 1.3, fs * 2.6, -fs * 2.6]) { const b = [px - 3, y + dy - fs * .8, tw + 6, fs * 1.5]; if (boxes.some(o => b[0] < o[0] + o[2] && o[0] < b[0] + b[2] && b[1] < o[1] + o[3] && o[1] < b[1] + b[3])) continue; boxes.push(b); g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,.94)'; g.textBaseline = 'middle'; const tx = px + (d ? fs * 1.5 : 0); g.strokeText(t, tx, y + dy); g.fillStyle = c; g.fillText(t, tx, y + dy); if (d) symbol(g, d, px + fs * .6, y + dy - 1, fs * .85); return; } };
  for (const L of game.lifts) if (L.w) label(L.name, X(L.top.x) * s, X(L.top.z) * s - 11 * u, '#a8330b', 800);
  const seen = new Set(); for (const r of G.data.runs) if (r.name && !seen.has(r.name)) { seen.add(r.name); const m = r.pts[r.pts.length >> 1]; label(r.name, X(m[0]) * s, X(m[1]) * s, '#13201b', 700, r.d); }
  if (game.body && game.state !== 'home') me(g, X(game.body.p.x) * s, X(game.body.p.z) * s, game.body.h, 11 * u);
}
function me(g, x, y, h, r) { g.save(); g.translate(x, y); g.rotate(h); g.beginPath(); g.moveTo(0, -r); g.lineTo(r * .7, r * .8); g.lineTo(0, r * .4); g.lineTo(-r * .7, r * .8); g.closePath(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#e2571e'; g.fill(); g.restore(); }
export function mini(cv, body, pick) {
  const s = cv.width, g = cv.getContext('2d'), R = 520, k = 1100 / (G.T.half * 2), { x, z } = body.p, Q = v => v / R * s + s / 2; g.fillStyle = '#dfe7ee'; g.fillRect(0, 0, s, s); g.drawImage(paper, (x - R / 2 + G.T.half) * k, (z - R / 2 + G.T.half) * k, R * k, R * k, 0, 0, s, s); g.lineCap = 'round';
  for (const r of G.data.runs) { if (!r.pts.some(p => Math.abs(p[0] - x) < R && Math.abs(p[1] - z) < R)) continue; g.setLineDash(r.g ? [] : [8, 7]); g.beginPath(); r.pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](Q(p[0] - x), Q(p[1] - z))); if (r === pick) { g.lineWidth = 12; g.strokeStyle = '#f5b700'; g.stroke(); } g.lineWidth = 4.5; g.strokeStyle = LINE[r.d]; g.stroke(); }
  g.setLineDash([]); me(g, s / 2, s / 2, body.h, 15);
}
export function hit(cv, ev, game) {
  const b = cv.getBoundingClientRect(), x = ((ev.clientX - b.left) / b.width - .5) * W, z = ((ev.clientY - b.top) / b.height - .5) * W; let best = null, bd = 60;
  const test = (o, pts, bias) => { for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], dx = pts[i][0] - ax, dz = pts[i][1] - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(x - ax - dx * t, z - az - dz * t) + bias; if (d < bd) { bd = d; best = o; } } };
  for (const r of G.data.runs) if (r.length > 60) test(r, r.pts, r.name ? 0 : 8); for (const L of game.lifts) if (L.w) test(L, L.tw.map(t => [t.x, t.z]), 4); return best;
}
