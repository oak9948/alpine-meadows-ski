// The mountain: one height field shared by drawing, skiing, trees and lifts, with what covers it.
// The snow on it follows the report: lay(conditions) raises or lowers the surface, buries or bares the ground,
// and works out loose snow, ice, slush and wind texture for every few metres of hill.
import { THREE, V, C, clamp, lerp, smooth, rng, bytes, grids, image, tex, dataTex, U, raw } from './core.js';
import * as Lips from './lips.js';
export const CELL = 1.5, NX = 2304, NZ = 3072, X0 = -1728, Z0 = -2048, HX = 1728, HZ = 2304, CZ = 256;
export let data, cond = null; let h, h0, lo, hi, needL, groom, bump, bump0, rock, pave, sky, near, nearRun, road, mogT, nzT, mid, far, scenes, state, air;
const LV = [0, .18, .28, .40, .55, .75, 1.0, 1.3, 1.7, 2.2, 2.9, 3.8, 5, 7, 9]; // metres of snow it takes to bury a spot, in the steps the map is stored in
export const SW = 576, SH = 768, SC = 6; // the grid that holds the state of the snow, six metres to a cell
const T = {}; // textures
export const textures = T;

export async function load(onByte) {
  const g = n => bytes('data/' + n, onByte).then(grids), im = n => image(n, onByte);
  const [m, H, M, S, L, md, fr, mw, fw, mt, ft, nd, gd, , ...det] = await Promise.all([bytes('data/mountain.json', onByte).then(b => JSON.parse(new TextDecoder().decode(b))), g('height.bin'), g('mask.bin'), g('sky.bin'), g('lift.bin'), g('mid.bin'), g('far.bin'), im('data/mid.webp'), im('data/far.webp'), im('data/midthin.webp'), im('data/farthin.webp'), im('data/need.webp'), im('data/ground.webp'), bytes('data/lips.bin', onByte).then(Lips.read), ...['chop', 'crumb', 'wind', 'worn', 'rockn', 'soiln', 'rock', 'soil'].map(n => im('tex/' + n + '.webp'))]);
  data = m; h0 = H[0].a; gradeScottHairpin(h0, m); h = h0.slice(); [groom, bump, pave] = M.map(x => x.a); bump0 = bump; bump = bump.slice(); rock = new Uint8Array(NX * NZ); sky = S[0]; lo = L[0]; hi = L[1]; mid = md[0]; mid.half = 10240; far = fr[0]; far.half = 51200; scenes = [[mw, mt], [fw, ft]];
  const px = pixels(nd); needL = new Uint8Array(NX * NZ); for (let i = 0; i < NX * NZ; i++) { needL[i] = Math.round(px[i * 4] / 17); if (groom[i] > 127 && needL[i] > 3) needL[i] = 3; } // cats fill the holes in their way
 
  for (const r of m.runs) if (!r.g) { const cut = r.name === 'High Traverse' ? 7 : 3; for (const P of [r.pts, ...r.more]) for (let s = 1; s < P.length; s++) { const [ax, az] = P[s - 1], [bx, bz] = P[s], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 1.2); for (let k = 0; k < n; k++) { const x = lerp(ax, bx, k / n), z = lerp(az, bz, k / n); for (let dz = -3; dz <= 3; dz += CELL) for (let dx = -3; dx <= 3; dx += CELL) { if (dx * dx + dz * dz > 11) continue; const q = gj(z + dz) * NX + gi(x + dx); if (needL[q] < 32) needL[q] = 32 + Math.max(0, needL[q] - cut); } } } } for (let i = 0; i < NX * NZ; i++) if (needL[i] >= 32) needL[i] -= 32; // the lines people ski follow the snow, so rock shows on them last
  const n = 1024, all = new Uint8Array(n * n * 4 * det.length); det.forEach((d, i) => all.set(pixels(d), n * n * 4 * i)); const a = T.det = new THREE.DataArrayTexture(all, n, n, det.length); a.wrapS = a.wrapT = THREE.RepeatWrapping; a.minFilter = THREE.LinearMipmapLinearFilter; a.magFilter = THREE.LinearFilter; a.generateMipmaps = true; a.anisotropy = 4; a.needsUpdate = true;
  T.ground = tex(gd, { srgb: true, repeat: false });
}
const pixels = im => { const c = new OffscreenCanvas(im.width, im.height), g = c.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' }); g.drawImage(im, 0, 0); return g.getImageData(0, 0, im.width, im.height).data; };
export function prepare() {
  makeNoise(); makeBumps(); stampRuns();
  const F = THREE.FloatType, R = THREE.RedFormat; T.h = dataTex(h, NX, NZ, R, F); T.midH = dataTex(mid.a, mid.w, mid.h, R, F); T.farH = dataTex(far.a, far.w, far.h, R, F);
  T.n = normals(h, NX, NZ, CELL); T.midN = normals(mid.a, mid.w, mid.h, mid.half * 2 / mid.w); T.farN = normals(far.a, far.w, far.h, far.half * 2 / far.w);
  const mk = new Uint8Array(NX * NZ * 4); for (let i = 0; i < NX * NZ; i++) { mk[i * 4] = groom[i]; mk[i * 4 + 1] = bump[i]; mk[i * 4 + 3] = pave[i]; }
  T.m = dataTex(mk, NX, NZ, THREE.RGBAFormat, THREE.UnsignedByteType, { linear: 1, mip: 1, aniso: 8 }); T.near = dataTex(near, NX, NZ, R, F);
  state = new Uint8Array(SW * SH * 4); air = new Uint8Array(SW * SH * 2); T.state = dataTex(state, SW, SH, THREE.RGBAFormat, THREE.UnsignedByteType, { linear: 1 }); T.lip = dataTex(Lips.pixels, Lips.LW, Lips.LH, THREE.RGFormat, THREE.UnsignedByteType, { linear: 1 }); T.air = dataTex(air, SW, SH, THREE.RGFormat, THREE.UnsignedByteType, { linear: 1 });
  scenes = scenes.map(([deep, thin], i) => { const c = document.createElement('canvas'); c.width = deep.width; c.height = deep.height; return { deep, thin, c, g: c.getContext('2d'), t: T[i ? 'far' : 'mid'] = tex(c, { srgb: true, repeat: false, aniso: 16 }) }; });
}
// The cat has made a slightly more level turn above Winter Road. This is an estimated
// cut/fill in a narrow corridor; the surveyed height file and the road's plan are unchanged.
// Do this once, before the height field is used by drawing, skiing and the other objects.
function gradeScottHairpin(a, m) {
  const P = m.strips?.roads.find(P => P.some(([x, z]) => Math.hypot(x - 930.3, z + 488.7) < 1));
  const b = P?.findIndex(([x, z]) => Math.hypot(x - 930.3, z + 488.7) < 1) ?? -1;
  if (b < 5 || b + 8 >= P.length) return;
  const R = P.slice(b - 5, b + 9), S = measure(R), end = S.at(-1);
  const H = R.map(([x, z]) => spline(a, NX, NZ, (x - X0) / CELL - .5, (z - Z0) / CELL - .5));
  const edges = R.slice(1).map(([x, z], i) => {
    const [ax, az] = R[i], dx = x - ax, dz = z - az, l = Math.hypot(dx, dz);
    return { ax, az, dx, dz, l, i };
  });
  const x0 = gi(Math.min(...R.map(p => p[0])) - 12), x1 = gi(Math.max(...R.map(p => p[0])) + 12);
  const z0 = gj(Math.min(...R.map(p => p[1])) - 12), z1 = gj(Math.max(...R.map(p => p[1])) + 12);
  for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
    const x = X0 + (i + .5) * CELL, z = Z0 + (j + .5) * CELL, k = j * NX + i;
    let total = 0, sum = 0, nearest = 12;
    for (const { ax, az, dx, dz, l, i: s } of edges) {
      if (!l) continue;
      const t = clamp(((x - ax) * dx + (z - az) * dz) / (l * l)), d = Math.hypot(x - ax - dx * t, z - az - dz * t);
      if (d >= 12) continue;
      const along = S[s] + t * l, old = lerp(H[s], H[s + 1], t), goal = lerp(H[0], H.at(-1), along / end);
      const fade = smooth(0, 18, along) * (1 - smooth(end - 18, end, along)), w = (1 - smooth(0, 12, d)) ** 3;
      // Blend nearby legs at the tight bend, rather than switching abruptly to the nearest one.
      sum += w * fade * (goal - old + .5 * (old - a[k])); total += w; nearest = Math.min(nearest, d);
    }
    if (total) a[k] += .75 * (1 - smooth(4, 12, nearest)) * sum / total;
  }
}
// ---------- the cats' strips ----------
// The mask holds how far each spot lies inside (+) or outside (-) the nearest groomed strip, so that the edge is as crisp as a real one. Every pass is five metres wide.
export const PASS = 5; const reach = v => (v / 255 - .5) * 16, strip = (x, z) => reach(lin(groom, x, z)), within = e => smooth(-.3, .3, e);
/** What the tiller leaves beside a strip, e metres inside its edge: a low ridge, and after a storm the step up to the snow nobody has packed. */
const berm = e => e < .05 && e > -7 ? (cond?.berm ?? .1) * smooth(.05, -.4, e) * smooth(-7, -.6, e) : 0;
/** Skiers wear the corduroy off: h is the hour of the day. */
export const setHour = h => { TG.uSnow.value.w = clamp(smooth(8.6, 15.2, h) * (.75 + .25 * (cond?.skied ?? 1))); };
// ---------- laying the snow ----------
const E0 = 1750, EN = 1100; // one bin for every metre above sea level
function rows(g) { // coarse rows widened to the full grid, two at a time
  const A = [new Float32Array(NX), new Float32Array(NX)], at = [-1, -1]; const fill = (o, j) => { const b = j * g.w; for (let i = 0; i < NX; i++) { const u = clamp((i + .5) / 2 - .5, 0, g.w - 1.001), k = u | 0, f = u - k; o[i] = g.a[b + k] * (1 - f) + g.a[b + k + 1] * f; } };
  return j => { const v = clamp((j + .5) / 2 - .5, 0, g.h - 1.001), k = v | 0; if (at[0] !== k) { if (at[1] === k) { A.reverse(); at.reverse(); } else { fill(A[0], k); at[0] = k; } } if (at[1] !== k + 1) { fill(A[1], k + 1); at[1] = k + 1; } return [A[0], A[1], v - k]; };
}
// Under a chairlift the cats dig the snow out when it gets too deep: for each cell there, the highest it may stand.
let clearK = new Uint32Array(0), clearY = new Float32Array(0);
/** list: x, z, highest snow, half width of the cut, -, -, and the way the chair is going and how steeply; the sides of the cut slope up from there. Snow answers only to the chairs right above it. */
export function keepClear(list) {
  const M = new Map(); for (const [x, z, y, half, , , dx, dz, grade] of list) { const R = Math.ceil((half + 5) / CELL), i0 = Math.round((x - X0) / CELL - .5), j0 = Math.round((z - Z0) / CELL - .5); for (let j = j0 - R; j <= j0 + R; j++) for (let i = i0 - R; i <= i0 + R; i++) { if (i < 0 || j < 0 || i >= NX || j >= NZ) continue; const u = X0 + (i + .5) * CELL - x, v = Z0 + (j + .5) * CELL - z; const s = u * dx + v * dz; if (Math.abs(s) > 2) continue; const k = j * NX + i, lim = y + s * grade + Math.max(0, Math.abs(u * dz - v * dx) - half - 1.1) * .62; if (lim < h0[k] + 11 && lim < (M.get(k) ?? 1e9)) M.set(k, lim); } }
  clearK = Uint32Array.from(M.keys()); clearY = Float32Array.from(M.values());
}
// Fill only small enclosed pits in a packed lane, not the pitch, rolls or troughs of the mountain.
// Compare opposite points in four directions at 3 m and 6 m: a planar slope or open gully fails.
export function fillHollows(a, mask, w, hh, packed) {
  const changes = [];
  for (let j = 4; j < hh - 4; j++) for (let i = 4, k = j * w + i; i < w - 4; i++, k++) {
    if (mask[k] < 160) continue;
    const y = a[k], d = Math.min((a[k-2]+a[k+2])*.5, (a[k-2*w]+a[k+2*w])*.5, (a[k-2*w-2]+a[k+2*w+2])*.5, (a[k-2*w+2]+a[k+2*w-2])*.5) - y;
    if (d < .12) continue;
    const broad = Math.min((a[k-4]+a[k+4])*.5, (a[k-4*w]+a[k+4*w])*.5, (a[k-4*w-4]+a[k+4*w+4])*.5, (a[k-4*w+4]+a[k+4*w-4])*.5) - y;
    if (broad < .12) continue;
    const fill = Math.min(.60, .85 * Math.min(d, broad)) * smooth(.12, .30, d) * smooth(160, 195, mask[k]) * packed(i, j);
    if (fill > .005) changes.push(k, fill);
  }
  // Read the old surface throughout: the result cannot depend on traversal order or spread uphill.
  for (let i = 0; i < changes.length; i += 2) a[changes[i]] += changes[i+1];
  return changes.length / 2;
}
export function lay(c) {
  cond = c; const kD = new Float32Array(EN), RT = new Uint8Array(EN * 16);
  for (let i = 0; i < EN; i++) { const ft = (E0 + i) * 3.28084, d = c.depthAt(ft), ef = d + 1.6 * Math.min(.45, c.freshAt(ft)), w = .15 + .28 * ef; kD[i] = d < 1.8 ? -Math.min(1.25, (1.8 - d) / 1.35) : Math.min(1.5, (d - 1.8) / 2.8); for (let L = 1; L < LV.length; L++) RT[i * 16 + L] = clamp(.5 + (LV[L] - ef) / (2 * w)) * 255; }
  const rl = rows(lo), rh = rows(hi), mk = T.m.image.data; c.mog = 1 - .82 * smooth(.08, .5, c.freshAt(8120)); TG.uMogK.value = c.mog;
  for (let j = 0, k = 0; j < NZ; j++) { const [a0, a1, f] = rl(j), [b0, b1] = rh(j); for (let i = 0; i < NX; i++, k++) { const z = h0[k], e = clamp((z - E0) | 0, 0, EN - 1), q = kD[e]; h[k] = z + (q < 0 ? -q * (a0[i] * (1 - f) + a1[i] * f) : q * (b0[i] * (1 - f) + b1[i] * f)); mk[k * 4 + 2] = rock[k] = RT[e * 16 + needL[k]]; } }
  weather(c);
  fillHollows(h, groom, NX, NZ, (i, j) => smooth(.3, .7, cellAt(state, 4, 3, X0 + (i + .5) * CELL, Z0 + (j + .5) * CELL)));
  // The cats' repairs must never raise snow into a chair's required clearance.
  c.berm = .09 + .42 * Math.min(.75, c.freshAt(8000)) + .05 * c.skied; for (let i = 0; i < clearK.length; i++) { const k = clearK[i], e = reach(groom[k]), y = clearY[i] - (e < .8 && e > -7.8 ? c.berm : 0); if (h[k] > y) h[k] = y; } // the ridge beside a strip needs its room under a chair too
  TG.uBerm.value = c.berm; Lips.grow(c); for (let q = 0, P = Lips.pixels; q < Lips.LW * Lips.LH; q++) if (P[q * 2 + 1] > 6) { const i = q % Lips.LW * 2, j = (q / Lips.LW | 0) * 2; for (const k of [j * NX + i, j * NX + i + 1, (j + 1) * NX + i, (j + 1) * NX + i + 1]) if (rock[k]) mk[k * 4 + 2] = rock[k] *= 1 - smooth(.08, .4, Lips.lipHeight(X0 + (k % NX + .5) * CELL, Z0 + ((k / NX | 0) + .5) * CELL)); } /* a lip buries the rock it hangs from */ T.lip.needsUpdate = true; TG.uOver.value = Lips.over; for (let k = 0; k < NX * NZ; k++) if (bump0[k]) mk[k * 4 + 1] = bump[k] = groom[k] > 120 && state[((k / NX / 4 | 0) * SW + (k % NX / 4 | 0)) * 4 + 3] > 127 ? 0 : bump0[k]; /* no moguls where the cat has been */ T.h.needsUpdate = T.m.needsUpdate = true; const n2 = normals(h, NX, NZ, CELL); T.n.image.data = n2.image.data; T.n.needsUpdate = true;
  const deep = smooth(.55, 1.9, c.depthAt(6900)); for (const s of scenes) { s.g.globalAlpha = 1; s.g.drawImage(s.deep, 0, 0); s.g.globalAlpha = 1 - deep; if (deep < 1) s.g.drawImage(s.thin, 0, 0, s.c.width, s.c.height); s.t.needsUpdate = true; }
  const u = TG.uSnow.value; u.x = c.onGroomed; u.y = c.dust; u.z = c.skied; const a = c.windFrom * Math.PI / 180; TG.uWindD.value.set(-Math.sin(a), Math.cos(a)); // the way the wind blows
}
/** Loose snow, ice, slush and wind texture. Wind strips the slopes that face it and drops the snow behind the ridges. */
function weather(c) {
  const z = new Float32Array(SW * SH), W = new Float32Array(SW * SH), st = SC / CELL; for (let j = 0; j < SH; j++) for (let i = 0; i < SW; i++) z[j * SW + i] = h0[Math.min(NZ - 1, (j * st + st / 2) | 0) * NX + Math.min(NX - 1, (i * st + st / 2) | 0)];
  const a = c.windFrom * Math.PI / 180, ux = Math.sin(a), uz = -Math.cos(a), ws = clamp((c.gust - 12) / 48), D = [2, 4, 7, 12, 19, 30, 44]; // toward the wind
  for (let j = 0; j < SH; j++) for (let i = 0; i < SW; i++) { const k = j * SW + i; let up = -9; for (const d of D) { const x = clamp(Math.round(i + ux * d), 0, SW - 1), y = clamp(Math.round(j + uz * d), 0, SH - 1), t = (z[y * SW + x] - z[k]) / (d * SC); if (t > up) up = t; } const dn = (z[k] - z[clamp(Math.round(j - uz * 3), 0, SH - 1) * SW + clamp(Math.round(i - ux * 3), 0, SW - 1)]) / (3 * SC); W[k] = up > 0 ? smooth(.02, .42, up) * (.6 + .4 * smooth(-.1, .3, dn)) : -smooth(.02, .30, -up); }
  const B = W.slice(); for (let j = 1; j < SH - 1; j++) for (let i = 1; i < SW - 1; i++) { const k = j * SW + i; B[k] = (W[k] * 4 + W[k - 1] + W[k + 1] + W[k - SW] + W[k + SW]) / 8; }
  const night = data.runs.map(r => (r.g || r.go) && c.groomed.has(r.name) ? 255 : 0); for (let j = 0, k = 0; j < SH; j++) for (let i = 0; i < SW; i++, k++) {
    const l = k - (i ? 1 : 0), r = k + (i < SW - 1 ? 1 : 0), u = k - (j ? SW : 0), d = k + (j < SH - 1 ? SW : 0), nx = (z[l] - z[r]) / (2 * SC), nz = (z[u] - z[d]) / (2 * SC), q = 1 / Math.sqrt(1 + nx * nx + nz * nz), sun = clamp((nx * .25 + nz * .82 + .50) * q * 1.05), ft = z[k] * 3.28084, w = B[k] * ws, g = groom[Math.min(NZ - 1, (j * st + 2) | 0) * NX + Math.min(NX - 1, (i * st + 2) | 0)] / 255, steep = Math.hypot(nx, nz); let run = -1; for (let b = 0; b < 4 && run < 0; b++) for (let a2 = 0; a2 < 4; a2++) { const t = nearRun[(j * st + b | 0) * NX + (i * st + a2 | 0)]; if (t >= 0 && (data.runs[t].g || data.runs[t].go)) { run = t; break; } }
    const loose = c.freshAt(ft) * clamp(1 + 1.15 * w, .10, 2.1) * (1 - .55 * smooth(.95, 1.5, steep)), wet = clamp(c.wetAt(ft) * (.55 + .75 * sun)), ice = clamp((c.ice * (c.surface === 'spring' ? 1.25 - sun : .75 + .5 * sun) + Math.max(0, -w) * .30) * (1 - smooth(.04, .18, loose)));
    const o = k * 4; state[o] = clamp(loose / 1.2) * 255; state[o + 1] = ice * 255; state[o + 2] = wet * 255; state[o + 3] = road[Math.min(NZ - 1, (j * st + 2) | 0) * NX + Math.min(NX - 1, (i * st + 2) | 0)] ? 255 : run >= 0 ? night[run] : g > .5 ? 255 : 0; const sx = Math.min(sky.w - 1, (i + .5) / SW * sky.w | 0), sy = Math.min(sky.h - 1, (j + .5) / SH * sky.h | 0); air[k * 2] = sky.a[sy * sky.w + sx]; air[k * 2 + 1] = clamp(-w * 1.5 + .12 * ws) * 255; }
  T.state.needsUpdate = T.air.needsUpdate = true;
}
const cellAt = (a, n, o, x, z) => { const u = clamp((x - X0) / SC - .5, 0, SW - 1.001), v = clamp((z - Z0) / SC - .5, 0, SH - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, k = (j * SW + i) * n + o, d = SW * n; return ((a[k] * (1 - f) + a[k + n] * f) * (1 - g) + (a[k + d] * (1 - f) + a[k + d + n] * f) * g) / 255; };
// Groomers fill wells inside the packed lane; feather at its edge. Same expression in GLH.
export const wellKeep = (rim, night) => 1 - smooth(.25, .85, within(rim) * smooth(.3, .7, night));
export const wellKeepAt = (x, z) => cond && inside(x, z, 6) ? wellKeep(strip(x, z), cellAt(state, 4, 3, x, z)) : 1;
/** What is under your skis here: loose snow in metres, and 0..1 for groomed, ice and slush. The ground shader mixes them the same way. */
export function snowAt(x, z, o) { if (!cond || !inside(x, z, 6)) { o.loose = 0; o.cat = o.ice = o.wet = 0; return o; } const g = within(strip(x, z)); o.cat = g && g * smooth(.3, .7, cellAt(state, 4, 3, x, z)); o.loose = lerp(cellAt(state, 4, 0, x, z) * 1.2, cond.onGroomed, smooth(.25, .6, o.cat)); o.wet = cellAt(state, 4, 2, x, z); const ic = cellAt(state, 4, 1, x, z), i0 = noiseAt(x * 90 / 37 + 11.7, z * 90 / 37 + 11.7) * .7 + noiseAt(x * 90 / 11, z * 90 / 11) * .3; o.ice = clamp(ic * 1.6) * smooth(.74 - .24 * ic, .82 - .24 * ic, i0); o.scour = cellAt(air, 2, 1, x, z); return o; }
const half2 = (g, x, z) => { const u = clamp((x - X0) / 3 - .5, 0, g.w - 1.001), v = clamp((z - Z0) / 3 - .5, 0, g.h - 1.001), i = u | 0, j = v | 0, f = u - i, q = v - j, k = j * g.w + i; return (g.a[k] * (1 - f) + g.a[k + 1] * f) * (1 - q) + (g.a[k + g.w] * (1 - f) + g.a[k + g.w + 1] * f) * q; };
/** The bare ground under the snow, and how deep the snow on it is now. */
export const groundAt = (x, z) => inside(x, z, 4) ? lin(h0, x, z) + 1.333 * half2(lo, x, z) : heightBase(x, z) - 1.4;
export const levelAt = (x, z) => inside(x, z, 4) ? lin(h0, x, z) : heightBase(x, z); // where the snow lies in an ordinary January, for things built to stay put
export const depthAt = (x, z) => Math.max(0, heightBase(x, z) - groundAt(x, z)), needAt = (x, z) => LV[needL[at(x, z)]];
function normals(a, w, hh, c) { // slopes as half floats: eight bits would show as steps on smooth snow
  const o = new Uint16Array(w * hh * 2), hf = THREE.DataUtils.toHalfFloat, lut = new Uint16Array(4097); for (let i = 0; i <= 4096; i++) lut[i] = hf(i / 2048 - 1);
  for (let j = 0, k = 0; j < hh; j++) { const u = j ? w : 0, d = j < hh - 1 ? w : 0; for (let i = 0; i < w; i++, k++) { const x = (a[k - (i ? 1 : 0)] - a[k + (i < w - 1 ? 1 : 0)]) / (2 * c), z = (a[k - u] - a[k + d]) / (2 * c), q = 2048 / Math.sqrt(1 + x * x + z * z); o[k * 2] = lut[(x * q + 2048.5) | 0]; o[k * 2 + 1] = lut[(z * q + 2048.5) | 0]; } }
  return dataTex(o, w, hh, THREE.RGFormat, THREE.HalfFloatType, { linear: 1, mip: 1, aniso: 16 });
}
// ---------- moguls and the noise that breaks up rock edges: tiles read the same way here and in the shader ----------
const BN = 256, BT = 64; // 64 m of moguls at 25 cm
function makeBumps() {
  const r = rng(21), a = mogT = new Float32Array(BN * BN), S = []; const nx = 15, nz = 18;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) S.push([(i + .5 * (j & 1) + .5 + (r() - .5) * .55) / nx * BT, (j + .5 + (r() - .5) * .5) / nz * BT, 1.9 + r() * .8, .72 + r() * .4]);
  for (let j = 0; j < BN; j++) for (let i = 0; i < BN; i++) { const x = (i + .5) / BN * BT, z = (j + .5) / BN * BT; let v = 0; for (const s of S) { let dx = Math.abs(x - s[0]), dz = Math.abs(z - s[1]); if (dx > BT / 2) dx = BT - dx; if (dz > BT / 2) dz = BT - dz; const d = Math.hypot(dx, dz * .88) / (s[2] * 1.18); if (d < 1) v = Math.max(v, s[3] * (1 - d * d) ** 1.35); } a[j * BN + i] = v; }
  const o = new Uint8Array(BN * BN * 4), w = (i, j) => a[(j & 255) * 256 + (i & 255)]; for (let j = 0; j < BN; j++) for (let i = 0; i < BN; i++) { const k = (j * BN + i) * 4, dx = (w(i + 1, j) - w(i - 1, j)) / .5, dz = (w(i, j + 1) - w(i, j - 1)) / .5; o[k] = clamp(w(i, j) / 1.2) * 255; o[k + 1] = clamp(.5 - dx * .4) * 255; o[k + 2] = clamp(.5 - dz * .4) * 255; o[k + 3] = nzT[k >> 2]; }
  T.mog = dataTex(o, BN, BN, THREE.RGBAFormat, THREE.UnsignedByteType, { linear: 1, repeat: 1, mip: 1, aniso: 8 });
}
const NT = 90; // metres per noise tile
function makeNoise() {
  const r = rng(5), n = 256, a = new Float32Array(n * n); let amp = 1, tot = 0;
  for (const p of [8, 16, 32, 64, 128]) { const g = Float32Array.from({ length: p * p }, r), s = n / p; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = i / s, v = j / s, x = u | 0, y = v | 0, f = smooth(0, 1, u - x), q = smooth(0, 1, v - y), G = (a, b) => g[(b % p) * p + a % p]; a[j * n + i] += amp * ((G(x, y) * (1 - f) + G(x + 1, y) * f) * (1 - q) + (G(x, y + 1) * (1 - f) + G(x + 1, y + 1) * f) * q); } tot += amp; amp *= .62; }
  nzT = new Uint8Array(n * n); for (let i = 0; i < n * n; i++) nzT[i] = clamp((a[i] / tot - .5) * 2.1 + .5) * 255;
}
const tile = (a, n, u, v) => { u = u * n - .5; v = v * n - .5; const x = Math.floor(u), y = Math.floor(v), f = u - x, g = v - y, m = n - 1, p = (y & m) * n, q = (y + 1 & m) * n; return (a[p + (x & m)] * (1 - f) + a[p + (x + 1 & m)] * f) * (1 - g) + (a[q + (x & m)] * (1 - f) + a[q + (x + 1 & m)] * f) * g; };
export const noiseAt = (x, z) => tile(nzT, 256, x / NT, z / NT) / 255;

// ---------- runs ----------
function stampRuns() { // which run each cell belongs to, and how far across the cat's passes it lies
  near = new Float32Array(NX * NZ).fill(999); nearRun = new Int16Array(NX * NZ).fill(-1); road = new Uint8Array(NX * NZ); const best = new Float32Array(NX * NZ).fill(1e9);
  data.runs.forEach((r, ri) => {
    r.id = ri; r.lines = [r.pts, ...r.more]; r.len = measure(r.pts); r.length = r.len.at(-1); r.half = r.w;
    const cw = r.g ? r.w : r.go ? r.gw : 0, odd = Math.round(2 * cw / PASS) & 1 ? PASS / 2 : 0; /* seams fall on the edges of the strip */ r.lines.forEach((P, li) => { const W = r.g ? Math.max(20, r.w + 6, li ? 0 : r.reach || 0) : Math.max(r.w, li ? 0 : cw) + 3; for (let s = 1; s < P.length; s++) {
      const [ax, az] = P[s - 1], [bx, bz] = P[s], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, L = Math.sqrt(L2), i0 = gi(Math.min(ax, bx) - W), i1 = gi(Math.max(ax, bx) + W), j0 = gj(Math.min(az, bz) - W), j1 = gj(Math.max(az, bz) + W);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = X0 + (i + .5) * CELL, z = Z0 + (j + .5) * CELL, t = clamp(((x - ax) * dx + (z - az) * dz) / L2), d = Math.hypot(x - ax - dx * t, z - az - dz * t), k = j * NX + i; if (d > W) continue;
        const c = d / r.w + (r.g ? 0 : .5) + (li ? .25 : 0); if (c < best[k]) { best[k] = c; if (d < r.w + 3) nearRun[k] = ri; if (r.g || r.go && !li) { const q = (x - ax) * dz - (z - az) * dx; near[k] = ((s === 1 && t === 0) || (s === P.length - 1 && t === 1) ? q / L : Math.sign(q || 1) * d) + odd; } } // the cat drives straight on past the end of a run
      }
    } });
  });
  for (const P of data.strips?.roads || []) for (let s = 1; s < P.length; s++) { const [ax, az] = P[s - 1], [bx, bz] = P[s], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz; for (let j = gj(Math.min(az, bz) - 8); j <= gj(Math.max(az, bz) + 8); j++) for (let i = gi(Math.min(ax, bx) - 8); i <= gi(Math.max(ax, bx) + 8); i++) { const x = X0 + (i + .5) * CELL, z = Z0 + (j + .5) * CELL, t = clamp(((x - ax) * dx + (z - az) * dz) / L2), d = Math.hypot(x - ax - dx * t, z - az - dz * t), k = j * NX + i; if (d < 6) road[k] = 1; if (d < 8 && d / 5 < best[k]) { best[k] = d / 5; near[k] = Math.sign((x - ax) * dz - (z - az) * dx || 1) * d; } } } // roads the cats keep open that are nobody's run
}
export const measure = P => { const l = [0]; for (let i = 1; i < P.length; i++) l.push(l[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return l; };
export function pointOn(r, s, P = r.pts, L = r.len) { const n = L.length - 1; s = clamp(s, 0, L[n]); let a = 0, b = n; while (b - a > 1) { const m = a + b >> 1; L[m] <= s ? a = m : b = m; } const A = P[a], B = P[b], l = L[b] - L[a] || 1, f = (s - L[a]) / l; return { x: A[0] + (B[0] - A[0]) * f, z: A[1] + (B[1] - A[1]) * f, dx: (B[0] - A[0]) / l, dz: (B[1] - A[1]) / l }; }

// ---------- asking the mountain ----------
const gi = x => clamp(Math.floor((x - X0) / CELL), 0, NX - 1), gj = z => clamp(Math.floor((z - Z0) / CELL), 0, NZ - 1), at = (x, z) => gj(z) * NX + gi(x);
const lin = (a, x, z) => { const u = clamp((x - X0) / CELL - .5, 0, NX - 1.001), v = clamp((z - Z0) / CELL - .5, 0, NZ - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * NX + i; return (a[k] * (1 - f) + a[k + 1] * f) * (1 - g) + (a[k + NX] * (1 - f) + a[k + NX + 1] * f) * g; };
function spline(a, w, hh, u, v) { u = clamp(u, 1, w - 3); v = clamp(v, 1, hh - 3); const i = Math.floor(u), j = Math.floor(v), x = u - i, y = v - j, X = 1 - x, Yy = 1 - y, a0 = X * X * X / 6, a1 = (3 * x * x * x - 6 * x * x + 4) / 6, a2 = (-3 * x * x * x + 3 * x * x + 3 * x + 1) / 6, a3 = x * x * x / 6, b = [Yy * Yy * Yy / 6, (3 * y * y * y - 6 * y * y + 4) / 6, (-3 * y * y * y + 3 * y * y + 3 * y + 1) / 6, y * y * y / 6]; let s = 0; for (let q = 0; q < 4; q++) { const k = (j + q - 1) * w + i - 1; s += b[q] * (a[k] * a0 + a[k + 1] * a1 + a[k + 2] * a2 + a[k + 3] * a3); } return s; }
export const inside = (x, z, pad = 0) => Math.abs(x) < HX - pad && Math.abs(z - CZ) < HZ - pad;
export function heightBase(x, z) { if (!inside(x, z, 60)) { const m = mid, q = m.w / (2 * m.half); if (Math.max(Math.abs(x), Math.abs(z)) < m.half) { const o = spline(m.a, m.w, m.h, (x + m.half) * q - .5, (z + m.half) * q - .5); if (!inside(x, z, 2)) return o; const e = smooth(-90, -6, Math.max(Math.abs(x) - HX, Math.abs(z - CZ) - HZ)); return spline(h, NX, NZ, (x - X0) / CELL - .5, (z - Z0) / CELL - .5) * (1 - e) + o * e; } const f = far, k = f.w / (2 * f.half); return spline(f.a, f.w, f.h, (x + f.half) * k - .5, (z + f.half) * k - .5); } return spline(h, NX, NZ, (x - X0) / CELL - .5, (z - Z0) / CELL - .5); }
export const BUMP = .82;
// ---------- jumps: snow pushed up by the park cats ----------
const PN = 16; let pk = [], pb = []; export function setParks(F, B) { pk = F; pb = B; const u = TG.uPk.value, q = TG.uPkB.value; for (let i = 0; i < PN; i++) { const f = F[i] || [0, 0, 1, 0, 1, 0, 0, 1]; u[i * 2].set(f[0], f[1], f[2], f[3]); u[i * 2 + 1].set(f[4], f[5], f[6], f[7]); } for (let i = 0; i < 2; i++) q[i].set(...(B[i] || [1e6, 1e6, 1]), 0); }
export const inPark = (x, z) => pb.some(b => Math.hypot(x - b[0], z - b[1]) < b[2]);
export function parkAt(x, z) { if (!inPark(x, z)) return 0; let y = 0; for (const [ox, oz, dx, dz, a, h, b, c] of pk) { const s = (x - ox) * dx + (z - oz) * dz; if (s <= 0 || s >= a + b + c) continue; const t = Math.abs((x - ox) * -dz + (z - oz) * dx), w = 2.75 + h * .6, m = .7 + h * .9; if (t > w + m) continue; const p = s < a ? h * (s / a) * (s / a) : s < a + b ? h * (1 - .10 * (s - a) / b) : h * .9 * (1 - smooth(0, 1, (s - a - b) / c)); y = Math.max(y, p * (1 - smooth(w, w + m, t))); } return y; }
// Park crews grade the approaches and landings. A grooming ridge running
// across a kicker would launch a skier before the lip. Match ridgeScale below.
function ridgeScale(x, z) {
  if (!inPark(x, z)) return 1;
  let scale = 1;
  for (const [ox, oz, dx, dz, a, h, b, c] of pk) {
    const s = (x - ox) * dx + (z - oz) * dz, end = a + (b ? b + c : 11);
    const side = Math.abs((z - oz) * dx - (x - ox) * dz) - (2.75 + h * .6);
    scale = Math.min(scale, smooth(0, 3, Math.max(side, -s - 12, s - end - 3)));
  }
  return scale;
}
/** How much of the ground here is the ridge that a snowcat left beside its strip. */
export const ridgeAt = (x, z, e = inside(x, z, 4) ? strip(x, z) : -8) => e < .05 && e > -7 ? berm(e) * smooth(.3, .7, cellAt(state, 4, 3, x, z)) * ridgeScale(x, z) : 0;
export function height(x, z) { const I = inside(x, z, 4), m = I ? lin(bump, x, z) : 0, e = I ? strip(x, z) : -8; return heightBase(x, z) + ridgeAt(x, z, e) + (I ? Lips.lipHeight(x, z) : 0) + (m > 1 ? m / 255 * BUMP * (cond?.mog ?? 1) * tile(mogT, BN, x / BT, z / BT) : 0) + (pk.length ? parkAt(x, z) : 0); }
export function normal(x, z, out, e = .5) { return out.set(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize(); }
export function rockAt(x, z) { const m = lin(rock, x, z) / 255; if (m < .05) return 0; return smooth(.42, .58, m + (noiseAt(x, z) - .5) * .5 + (noiseAt(x * 5.3, z * 5.3) - .5) * .35); }
/** How boldly rock stands out here: about .5 where it just shows, 1 where it is all rock. */
export const rockBare = (x, z) => lin(rock, x, z) / 255;
export const groomAt = (x, z) => within(strip(x, z)), bumpAt = (x, z) => bump[at(x, z)] / 255 * (cond?.mog ?? 1), paveAt = (x, z) => pave[at(x, z)] / 255, rockCell = (x, z) => rock[at(x, z)] / 255;
export const runAt = (x, z) => inside(x, z, 4) ? nearRun[at(x, z)] : -1;
export function clearCells(fn) { fn({ groom, rock, bump, at }); }

// ---------- the same questions in the shader ----------
export const TG = {
  uH: { value: null }, uMid: { value: null }, uFar: { value: null }, uN: { value: null }, uMidN: { value: null }, uFarN: { value: null }, uM: { value: null }, uNear: { value: null }, uSkyV: { value: null }, uMidC: { value: null }, uFarC: { value: null }, 
  uPk: { value: Array.from({ length: 32 }, () => new THREE.Vector4()) }, uPkB: { value: [new THREE.Vector4(1e6, 1e6, 1, 0), new THREE.Vector4(1e6, 1e6, 1, 0)] }, uDet: { value: null }, uGround: { value: null }, uState: { value: null }, uMog: { value: null }, uFineTracks: { value: false }, uTr: { value: null }, uTrO: { value: new THREE.Vector4(0, 0, 102.4, 0) },
  uHC: { value: 0 }, uMogK: { value: 1 }, uBerm: { value: .1 }, uLip: { value: null }, uOver: { value: .1 }, uSnow: { value: new THREE.Vector4(0, 0, 1, 0) }, uSpark: { value: 1 }, uWindD: { value: new THREE.Vector2(1, 0) }, uSkyC: { value: C(0x88aaff) },
};
const GLH = `
uniform highp sampler2D uH,uMid,uFar;uniform sampler2D uM,uMog;
vec4 wb(float t){float s=1.-t;return vec4(s*s*s,3.*t*t*t-6.*t*t+4.,-3.*t*t*t+3.*t*t+3.*t+1.,t*t*t)/6.;}
float cub(highp sampler2D T,vec2 u,vec2 n){u=clamp(u,vec2(1.),n-3.);ivec2 i=ivec2(floor(u));vec2 f=u-vec2(i);vec4 a=wb(f.x),b=wb(f.y);float s=0.;
 for(int q=0;q<4;q++){ivec2 k=i+ivec2(-1,q-1);s+=b[q]*dot(a,vec4(texelFetch(T,k,0).r,texelFetch(T,k+ivec2(1,0),0).r,texelFetch(T,k+ivec2(2,0),0).r,texelFetch(T,k+ivec2(3,0),0).r));}return s;}
float edge(vec2 p){return smoothstep(-90.,-6.,max(abs(p.x)-1728.,abs(p.y-256.)-2304.));}
float edge2(vec2 p){return smoothstep(-900.,-60.,max(abs(p.x),abs(p.y))-10240.);}
float Hin(vec2 p){return cub(uH,(p-vec2(-1728.,-2048.))/1.5-.5,vec2(2304.,3072.));}
float Hout(vec2 p){float e=edge2(p),m=0.,f=0.;if(e<1.)m=cub(uMid,(p+10240.)/16.-.5,vec2(1280.));if(e>0.)f=cub(uFar,(p+51200.)/100.-.5,vec2(1024.));return mix(m,f,e);}
float H(vec2 p){float e=edge(p);if(e<=0.)return Hin(p);if(e>=1.)return Hout(p);return mix(Hin(p),Hout(p),e);}
vec2 muv(vec2 p){return(p-vec2(-1728.,-2048.))/vec2(3456.,4608.);}
uniform vec4 uPk[32],uPkB[2];bool inPark(vec2 p){return distance(p,uPkB[0].xy)<uPkB[0].z||distance(p,uPkB[1].xy)<uPkB[1].z;}
float ridgeScale(vec2 p){
  if(!inPark(p))return 1.;
  float scale=1.;
  for(int i=0;i<16;i++){
    vec4 o=uPk[i*2],q=uPk[i*2+1];if(q.y<=0.)continue;
    vec2 d=p-o.xy;float s=dot(d,o.zw),endPos=q.x+(q.z>0.?q.z+q.w:11.);
    float side=abs(dot(d,vec2(-o.w,o.z)))-(2.75+q.y*.6);
    scale=min(scale,smoothstep(0.,3.,max(side,max(-s-12.,s-endPos-3.))));
  }
  return scale;
}
float park(vec2 p,out float mk){float y=0.;mk=0.;for(int i=0;i<16;i++){vec4 o=uPk[i*2],q=uPk[i*2+1];if(q.y<=0.)continue;vec2 d=p-o.xy;float s=dot(d,o.zw);if(s<=0.||s>=q.x+q.z+q.w)continue;float t=abs(dot(d,vec2(-o.w,o.z))),w=2.75+q.y*.6,m=.7+q.y*.9;if(t>w+m)continue;float h=s<q.x?q.y*(s/q.x)*(s/q.x):s<q.x+q.z?q.y*(1.-.10*(s-q.x)/max(q.z,.01)):q.y*.9*(1.-smoothstep(0.,1.,(s-q.x-q.z)/q.w));h*=1.-smoothstep(w,w+m,t);if(h>y){y=h;if(q.y>.6&&t<w)mk=max(smoothstep(.16,.08,abs(s-q.x+.22)),smoothstep(.13,.06,abs(t-w+.25))*step(q.x*.35,s)*step(s,q.x));}}return y;}
uniform float uBerm;uniform sampler2D uState;float berm(float e){return uBerm*smoothstep(.05,-.4,e)*smoothstep(-7.,-.6,e);}
 float wellKeep(float e,float night){return 1.-smoothstep(.25,.85,smoothstep(-.3,.3,e)*smoothstep(.3,.7,night));}
`+Lips.GLLIP+`
float rockF(vec2 p,float m){if(m<.05)return 0.;return smoothstep(.42,.58,m+(texture2D(uMog,p/90.).a-.5)*.5+(texture2D(uMog,p*(5.3/90.)).a-.5)*.35);}
`;

const Q = 40, MIN = 12.5, ROOT = 102400, K = 3, MAX = 1100;
export function makeTerrain(flin = false) { // flin: the graphics chip can blend full-precision numbers itself
  if (flin) { T.near.magFilter = T.near.minFilter = THREE.LinearFilter; T.near.needsUpdate = true; }
  Object.assign(TG.uH, { value: T.h }); TG.uMid.value = T.midH; TG.uFar.value = T.farH; TG.uN.value = T.n; TG.uMidN.value = T.midN; TG.uFarN.value = T.farN; TG.uM.value = T.m; TG.uNear.value = T.near; TG.uSkyV.value = T.air; TG.uState.value = T.state; TG.uMidC.value = T.mid; TG.uFarC.value = T.far; TG.uDet.value = T.det; TG.uGround.value = T.ground; TG.uMog.value = T.mog; TG.uLip.value = T.lip;
  const g = new THREE.InstancedBufferGeometry(), p = [], ix = [], w = Q + 1; for (let j = 0; j <= Q; j++) for (let i = 0; i <= Q; i++) p.push(i / Q, 0, j / Q);
  for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; if ((i + j) & 1) ix.push(a, c, b, b, c, d); else ix.push(a, c, d, a, d, b); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const pa = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3); pa.setUsage(THREE.DynamicDrawUsage); g.setAttribute('patchAt', pa);
  const make = OUT => raw({ side: OUT ? THREE.FrontSide : THREE.DoubleSide, /* under a lip you look at the snow from below */ uniforms: TG, defines: OUT ? { OUTER: 1, SHADE: 'baked(vP.xz).r' } : { SHADE: 'sunShade(vP)', ...(flin ? { FLIN: 1 } : {}) }, vertexShader: `
attribute vec3 patchAt;varying vec3 vP;varying float vD,vF;uniform float uHC,uMogK;uniform sampler2D uTr;uniform vec4 uTrO;` + GLH + `
void main(){float s=patchAt.z;vec2 wp=patchAt.xy+position.xz*s;float d=length(vec3(wp-cameraPosition.xz,uHC)),r=s*${K}.;float k=clamp((d-r*.74)/(r*.22),0.,1.);wp-=fract(position.xz*${Q / 2}.)*2.*k*s/${Q}.;
 float y=H(wp),rk=0.;if(d<420.&&edge(wp)<=0.){vec4 m=textureLod(uM,muv(wp),0.);if(m.g>.004)y+=m.g*uMogK*${BUMP}*1.2*textureLod(uMog,wp/${BT}.,0.).r;if(d<110.){float e=(m.r-.5)*16.;if(e<.05&&e>-7.)y+=ridgeScale(wp)*berm(e)*smoothstep(.3,.7,textureLod(uState,muv(wp),0.).a)*(1.-smoothstep(80.,110.,d));}if(inPark(wp)){float k0;y+=park(wp,k0);}if(d<160.&&m.b>.05){rk=rockF(wp,m.b);y+=rk*(textureLod(uMog,wp*(3.1/90.),0.).a-.42)*.9*(1.-smoothstep(90.,160.,d));}}

 // a lip: the last points before its edge are drawn onto the edge, the next ones go back in under it, the ones after that stand at its foot
 vF=0.;if(d<450.&&edge(wp)<=0.){vec2 lp=textureLod(uLip,muv(wp),0.).rg;if(lp.y>.004){float A=lp.y*8.*(1.-smoothstep(300.,450.,d)),q=lp.x*34.-15.,c=s/${Q}.*(1.+k);float q1=q;vec3 lg=q>-.5*c&&q<2.7*c?lipG(muv(wp)):vec3(0.);if(lg.z>.72){bool fine=c<.7; /* in a tight bend the edge has no clear direction, and folding it would tear the surface */ q1=q<=.72*c?0.:fine&&q<=1.7*c?-uOver*A-.02:.12;vF=q<=.72*c?0.:fine&&q<=1.7*c?.45:1.;if(!fine&&q>1.72*c)q1=q;wp+=lg.xy*(q1-q);y=H(wp)+(vF<.1?.9*A:vF<.9?mix(.9*A,.26*A,.5):lipY(max(q1,.35+.05*A),A));}else{y+=lipY(q,A);vF=q>0.?1.:0.;}}}
 if(d<75.){vec2 tq=abs(wp-uTrO.xy);float tf=1.-smoothstep(40.,50.,max(tq.x,tq.y));if(tf>0.){float dep=textureLod(uTr,wp/uTrO.z,0.).b;if(dep>.004&&edge(wp)<=0.)dep*=wellKeep((textureLod(uM,muv(wp),0.).r-.5)*16.,textureLod(uState,muv(wp),0.).a);y-=dep*1.15*tf;}}
 vP=vec3(wp.x,y,wp.y);vD=d;vec4 worldPosition=vec4(vP,1.);vec3 transformedNormal=vec3(0.,1.,0.);
 #if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
 {vec3 sn=vec3(0.,1.,0.);
 #pragma unroll_loop_start
 for(int i=0;i<NUM_DIR_LIGHT_SHADOWS;i++){vDirectionalShadowCoord[i]=directionalShadowMatrix[i]*vec4(vP+sn*directionalLightShadows[i].shadowNormalBias,1.);}
 #pragma unroll_loop_end
 }
 #endif
 gl_Position=projectionMatrix*viewMatrix*worldPosition;}`,
  fragmentShader: `
varying vec3 vP;varying float vD,vF;uniform sampler2D uMidN,uMidC;
#ifdef OUTER
uniform sampler2D uFarN,uFarC;
#else
uniform highp sampler2D uNear;uniform sampler2D uN,uSkyV,uTr,uGround;uniform highp sampler2DArray uDet;uniform vec2 uWindD;uniform float uSpark,uMogK;
#endif
uniform bool uFineTracks;uniform vec4 uTrO,uSnow;uniform vec3 uSkyC;` + GLH + `                                                 // uSnow: x on the groomers since the cats, y dusting on rock, z how skied, w rime
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 up(vec2 n){return vec3(n.x,sqrt(max(.02,1.-dot(n,n))),n.y);}
#ifndef OUTER
float lane(vec2 p){
#ifdef FLIN
return texture2D(uNear,muv(p)).r;
#endif
vec2 u=clamp(muv(p)*vec2(2304.,3072.)-.5,vec2(0.),vec2(2302.9,3070.9));ivec2 i=ivec2(u);vec2 f=fract(u);return mix(mix(texelFetch(uNear,i,0).r,texelFetch(uNear,i+ivec2(1,0),0).r,f.x),mix(texelFetch(uNear,i+ivec2(0,1),0).r,texelFetch(uNear,i+ivec2(1,1),0).r,f.x),f.y);}
vec3 det(vec2 u,float k){return texture(uDet,vec3(u,k)).rgb;}
#endif
void main(){
 vec2 p=vP.xz;vec3 view=cameraPosition-vP;float dist=length(view);view/=dist;float e=edge(p);vec3 N,alb,emit=vec3(0.);float ao=1.,gloss=0.,rk=0.,spark=0.,wet=0.,micro=1.,soft=0.,slush=0.,lsh=1.;
 vec3 snowC=vec3(.905,.930,.965);
#ifndef OUTER
 if(e<1.){vec2 uv=muv(p);vec4 m=texture2D(uM,uv),st=texture2D(uState,uv);vec2 sv=texture2D(uSkyV,uv).rg;N=up(texture2D(uN,uv).xy);ao=sv.r;
  float rim=(m.r-.5)*16.,night=smoothstep(.3,.7,st.a),cat=smoothstep(-.12-dist*.0015,.12+dist*.0015,rim)*night,loose=mix(st.r*1.2,uSnow.x,smoothstep(.25,.6,cat));soft=smoothstep(.015,.30,loose);slush=st.b;rk=rockF(p,m.b);
  vec3 Nb=N;float n1=texture2D(uMog,p/41.).a,n2=texture2D(uMog,p/13.+.4).a,tanE=uSun.y/max(length(uSun.xz),.05),rough=(1.-cat)*(1.-m.a);vec2 sd=normalize(uSun.xz);
  float mg=m.g*uMogK;if(mg>.004&&dist<900.){vec4 b=texture2D(uMog,p/${BT}.);N=normalize(N+vec3(b.g-.5,0.,b.b-.5)*2.5*${BUMP}*mg*(1.-smoothstep(500.,900.,dist)));ao*=mix(1.,.72+.42*b.r,mg);}
  float dye=0.;if(dist<420.&&inPark(p)){float k0,c0=park(p,dye),e0=.10;vec2 gp=vec2(park(p+vec2(e0,0.),k0)-park(p-vec2(e0,0.),k0),park(p+vec2(0.,e0),k0)-park(p-vec2(0.,e0),k0))/(2.*e0);N=normalize(N-vec3(gp.x,0.,gp.y)*N.y);Nb=N;}
  // a cornice or a wind lip: the roll, the face with the hollow under the edge, and the shadow it throws on the slope below
  vec2 lp=texture2D(uLip,uv).rg;if(lp.y>.004){float A=lp.y*8.,q=lp.x*34.-15.,lf=1.-smoothstep(300.,450.,dist),e0=.05+dist*.0012,big=smoothstep(.1,.5,A);vec2 g=lipG(uv).xy;float fy=vF>.02&&vF<.98?vF:lf<.5&&q>0.&&q<.7*A?q/(.7*A):-1.;
   float sg=dot(sd,g),m0=dot(Nb.xz,g)/Nb.y,f0=.26*A*exp(-max(q,0.)/(1.+.9*A));
   if(fy>=0.){float u=clamp(fy,0.,1.);vec3 nf=normalize(vec3(g.x,0.,g.y)*(.55+.45*smoothstep(0.,.3,u))+vec3(0.,mix(.75,mix(-.38*lf,.7,smoothstep(.45,1.,u)),smoothstep(0.,.25,u)),0.));N=normalize(mix(N,nf,big));ao*=1.-.42*big*smoothstep(.05,.45,u)*(1.-.5*smoothstep(.7,1.,u));lsh=smoothstep(-.1,.25,sg)*(1.-.8*smoothstep(0.,.1,uOver*A*tanE/max(sg,.15)+.06-u*.64*A));alb*=1.-.05*smoothstep(.35,.65,texture2D(uMog,vec2(dot(p,vec2(-g.y,g.x))/70.,vP.y/5.)).a)*big;Nb=N;rough=0.;}
   else{float s1=q<0.?min(q+e0,-.001):q+e0,s2=q<0.?q-e0:max(q-e0,.36+.05*A),sl=s1>s2?(lipY(s1,A)-lipY(s2,A))/(s1-s2):0.;N=normalize(N-vec3(g.x,0.,g.y)*sl*N.y);Nb=N;if(q>0.){ao*=1.-.38*big*exp(-q/(.3+.45*A));if(sg<-.02)lsh=1.-smoothstep(-.10,.16+.05*q,.9*A-f0+m0*q-tanE*q/-sg)*big;}}if(!gl_FrontFacing){ao*=.55;lsh=0.;}}
  // soft swells in deep snow, and the lumps the wind leaves everywhere
  float fw=1.-smoothstep(260.,900.,dist);if(fw>0.){vec2 w2=vec2(texture2D(uMog,(p+vec2(.9,0.))/60.).a-texture2D(uMog,(p-vec2(.9,0.))/60.).a,texture2D(uMog,(p+vec2(0.,.9))/60.).a-texture2D(uMog,(p-vec2(0.,.9))/60.).a);N.xz-=w2*rough*(.45+soft*.75)*fw;}
  // tracks: everywhere a day or two after a storm, few and far between on the morning of one
  float am=rough*smoothstep(.10,.75,uSnow.z+(n1-.5)*.75)*(1.-.35*soft)*(1.-slush*.3),fc=1.-smoothstep(90.,360.,dist);
  if(fc>0.&&am>.01){vec2 q1=p/12.,q2=vec2(p.x*.83-p.y*.56,p.x*.56+p.y*.83)/17.3+.37;vec3 a=det(q1,0.),b=det(q2,0.);float w=smoothstep(.35,.65,n2);vec2 an=(a.rg-.5)*2.,bn=(b.rg-.5)*2.;bn=vec2(bn.x*.83+bn.y*.56,bn.y*.83-bn.x*.56);float hh=mix(a.b,b.b,w);N.xz+=mix(an,bn,w)*am*fc*1.05;ao*=1.-(.62-hh)*.55*am*fc;
   if(dist<70.){vec2 o=sd*.11;float h1=w<.5?det(q1+o/12.,0.).b:det(q2+vec2(o.x*.83-o.y*.56,o.x*.56+o.y*.83)/17.3,0.).b,h2=w<.5?det(q1+o*2.4/12.,0.).b:det(q2+vec2(o.x*.83-o.y*.56,o.x*.56+o.y*.83)*2.4/17.3,0.).b,c0=w<.5?a.b:b.b;micro=1.-.78*am*(1.-smoothstep(35.,70.,dist))*clamp(max((h1-c0)*.26-.11*tanE,(h2-c0)*.26-.264*tanE)*34.,0.,1.);}}
  // broken snow under your feet
  float ff=1.-smoothstep(5.,19.,dist);if(ff>0.){vec3 c=det(p/2.6,1.);float k=rough*mix(.30,1.,clamp(uSnow.z*1.1-soft*.35,0.,1.))+cat*.20+.08;N.xz+=(c.rg-.5)*2.*k*ff*1.35;ao*=1.-(.55-c.b)*.40*k*ff;if(dist<11.){float h1=det((p+sd*.03)/2.6,1.).b;micro*=1.-.7*k*(1.-smoothstep(6.,11.,dist))*clamp(((h1-c.b)*.045-.03*tanE)*170.,0.,1.);}}
  // where the wind has been at it
  float ws=sv.g*rough,fs=1.-smoothstep(120.,460.,dist);if(fs>0.&&ws>.02){vec2 wc=vec2(-uWindD.y,uWindD.x);vec3 c=det(vec2(dot(p,uWindD),dot(p,wc))/14.,2.);vec2 nn=(c.rg-.5)*2.;N.xz+=(uWindD*nn.x+wc*nn.y)*ws*fs*2.7;ao*=1.-(.5-c.b)*.35*ws*fs;}
  // the edge of a strip: a rounded ridge of crumbs, and the step up to loose snow after a storm
  if(night>.01&&rim<.3&&rim>-1.6&&dist<220.){vec2 ge=vec2(texture2D(uM,muv(p+vec2(1.,0.))).r-m.r,texture2D(uM,muv(p+vec2(0.,1.))).r-m.r)*16.;float q0=(berm(rim+.12)-berm(rim-.12))/.24,nr=ridgeScale(p)*(1.-smoothstep(120.,220.,dist));N.xz-=ge*q0*1.15*night*nr;ao*=1.-.35*smoothstep(-.35,.05,rim)*smoothstep(.5,.1,rim)*min(1.,uBerm*3.)*night*nr;if(dist<60.){vec3 c=det(p/1.7,1.);N.xz+=(c.rg-.5)*2.4*night*nr*smoothstep(-1.5,-.5,rim)*smoothstep(.1,-.25,rim)*(1.-smoothstep(30.,60.,dist));}}
  // corduroy: ridges, a seam where two passes of the cat overlap, a slightly different tone on each pass, and scratches once skiers have been on it
  float seam=0.,tone=1.;if(cat>.03&&dist<700.){float s=lane(p);if(abs(s)<200.){float hide=1.-smoothstep(.01,.09,uSnow.x),far=1.-smoothstep(350.,700.,dist),ps=(fract(s/5.+.5)-.5)*5.,th=hash(vec2(floor(s/5.),3.))-.5;tone=1.+th*.11*hide*far*(1.-.45*uSnow.w)*cat;
   if(dist<190.){vec4 q=vec4(lane(p+vec2(.75,0.)),lane(p-vec2(.75,0.)),lane(p+vec2(0.,.75)),lane(p-vec2(0.,.75)));vec2 gd=vec2(q.x-q.y,q.z-q.w)/1.5;float gl=length(gd),bend=abs(q.x+q.y+q.z+q.w-4.*s)/.5625;if(gl>.45&&gl<1.8){
    float ph=s/.085,fa=(1.-smoothstep(.16,.55,fwidth(ph)))*(1.-smoothstep(.07,.22,bend))*hide, /* no cat turns that tightly */ sm=(1.-smoothstep(.05,.16,bend))*cat*hide,sf=1.-smoothstep(60.,190.,dist),sw=.055+dist*.003;seam=exp(-ps*ps/(sw*sw))*sm*sf;float wear=smoothstep(.95-.85*uSnow.w,1.15-.60*uSnow.w,texture2D(uMog,p/33.+.7).a+.12)*.95;
    float c=cos(ph*6.2832);N.xz+=gd/gl*((c+.35*cos(ph*12.566+.8))*.42*fa*cat*(1.-seam)*(1.-wear)+ps/sw*seam*.34*(1.-wear*.6)+th*.085*sm);ao*=1.-(.5-.5*sin(ph*6.2832))*.12*fa*cat*(1.-wear);
    vec3 z=det(vec2(s,abs(gd.x)>abs(gd.y)?p.y:p.x)/8.,3.);float zk=cat*hide*(.10+.90*max(wear,uSnow.w*.6))*(1.-smoothstep(40.,150.,dist));N.xz+=gd/gl*(z.r-.5)*2.*zk*1.15;ao*=1.-(.5-z.b)*.22*zk;}}}}
  alb=snowC*(.965+.05*n1)*tone;alb*=1.-seam*.04;alb*=mix(1.,.975,uSnow.z*(1.-soft));
  alb=mix(alb,vec3(.10,.30,.78),dye*.72);
  // fresh ski tracks around the skier, and the wells round trees and rocks
  vec2 tq=abs(p-uTrO.xy);float tf=1.-smoothstep(40.,50.,max(tq.x,tq.y));if(tf>0.){vec2 tu=p/uTrO.z;float o=uTrO.w;vec4 t=texture2D(uTr,tu);float hx=texture2D(uTr,tu+vec2(o,0.)).r-texture2D(uTr,tu-vec2(o,0.)).r-(texture2D(uTr,tu+vec2(o,0.)).g-texture2D(uTr,tu-vec2(o,0.)).g)*.8,hz=texture2D(uTr,tu+vec2(0.,o)).r-texture2D(uTr,tu-vec2(0.,o)).r-(texture2D(uTr,tu+vec2(0.,o)).g-texture2D(uTr,tu-vec2(0.,o)).g)*.8;
    // Write close-up impressions to alpha. Keep coarse tracks
    // underneath so paw trails remain visible when the detail grid recycles.
    float nearPrint=1.-smoothstep(9.,12.,max(tq.x,tq.y));
    if(uFineTracks && nearPrint>0.){
      vec2 uv=p/32., dx=vec2(o,0.), dz=dx.yx;
      float mark=texture2D(uTr,uv).a*nearPrint;
      hx+=nearPrint*(texture2D(uTr,uv+dx).a-texture2D(uTr,uv-dx).a)*.65;
      hz+=nearPrint*(texture2D(uTr,uv+dz).a-texture2D(uTr,uv-dz).a)*.65;
      t.r=max(t.r,mark);
    }
    float wf=wellKeep(rim,st.a);if(t.b>.004&&wf>0.){float w=o*8.;N.xz+=vec2(texture2D(uTr,tu+vec2(w,0.)).b-texture2D(uTr,tu-vec2(w,0.)).b,texture2D(uTr,tu+vec2(0.,w)).b-texture2D(uTr,tu-vec2(0.,w)).b)*2.9*tf*wf;ao*=1.-t.b*tf*wf*.55;}N=normalize(mix(N,Nb,clamp(t.r*tf*1.1,0.,.9)));N.xz+=vec2(hx,hz)*(.75+soft*1.15)*tf;ao*=1.-t.r*tf*(.16+.20*soft);alb*=1.-t.r*tf*.035;}
  float ic=st.g;if(ic>.01){float i0=texture2D(uMog,p/37.+.13).a*.7+texture2D(uMog,p/11.).a*.3,ice=min(ic*1.6,1.)*smoothstep(.74-.24*ic,.82-.24*ic,i0)*(1.-rk);alb=mix(alb,vec3(.56,.70,.81),ice*.62);N=normalize(mix(N,Nb,ice*.72));gloss=ice*.9;}
  alb=mix(alb,alb*vec3(.90,.925,.96),slush*.8);gloss=max(gloss,slush*.14);
  // pavement and the grey snow beside it, white again while it is snowing
  if(m.a>.02){float pv=smoothstep(.45,.62,m.a+(n1-.5)*.35);alb=mix(alb,vec3(.60,.61,.62),smoothstep(.05,.5,m.a)*.5*(1.-uSnow.y*.7));vec3 road=mix(vec3(.10,.105,.115),mix(vec3(.55,.57,.60),snowC*.92,uSnow.y),smoothstep(.45,.75,texture2D(uMog,p/9.).a+uSnow.y*.55));alb=mix(alb,road,pv);N=normalize(mix(N,Nb,pv*.8));wet=pv*(1.-uSnow.y);}
  // bare ground in its own colour: rock where it is steep or stands up, soil and flattened brush where it is not
  if(rk>0.){vec3 bw=pow(abs(Nb),vec3(4.));bw/=bw.x+bw.y+bw.z;vec3 gc=texture2D(uGround,uv).rgb;float stone=max(smoothstep(.93,.77,Nb.y+(n2-.5)*.20),smoothstep(.70,1.,m.b)*.55);
    vec3 q=vP/4.2,nx=det(q.zy,4.),ny=det(q.xz,4.),nz=det(q.xy,4.),c=pow(det(q.zy,6.)*bw.x+det(q.xz,6.)*bw.y+det(q.xy,6.)*bw.z,vec3(2.2))*1.25*mix(vec3(1.),gc/vec3(.085,.066,.046),.45);vec3 rn=normalize(Nb+(vec3(0.,nx.g-.5,nx.r-.5)*bw.x+vec3(ny.r-.5,0.,ny.g-.5)*bw.y+vec3(nz.r-.5,nz.g-.5,0.)*bw.z)*2.3);float hh=nx.b*bw.x+ny.b*bw.y+nz.b*bw.z;
    vec3 sn=det(p/5.,5.);float sc=pow(det(p/5.,7.).g,2.2)/.33;c=mix(gc*sc*1.25,c*(.72+.62*texture2D(uMog,p/19.).a),stone);rn=normalize(mix(Nb+vec3(sn.r-.5,0.,sn.g-.5)*1.7,rn,stone));hh=mix(sn.b,hh,stone);
    float lie=rn.y+(.5-hh)*.55+(n2-.5)*.40,dust=smoothstep(1.02-.56*uSnow.y,1.16-.50*uSnow.y,lie)*.96;float ed=smoothstep(.25,.9,rk);N=normalize(mix(N,mix(rn,N,dust),ed));alb=mix(alb,mix(c,snowC*.96,dust),ed);ao*=mix(1.,.50+.62*hh,ed*(1.-dust));micro=mix(micro,1.,ed);rk*=1.-dust;slush*=1.-ed;gloss*=1.-ed;}
  N=normalize(N);
  if(dist<34.&&uSpark>0.&&rk<.4){vec2 c=p*46.;vec2 i=floor(c);float s=hash(i);vec3 R=reflect(-view,normalize(N+vec3(hash(i+7.)-.5,0.,hash(i+3.)-.5)*1.5));spark=step(.972-.02*soft,s)*pow(max(dot(R,uSun),0.),26.)*(1.-smoothstep(12.,34.,dist))*(1.-smoothstep(.12,.42,length(fract(c)-.5)))*uSpark*(3.2+3.2*soft);}
 }
#endif
 if(e>0.){vec2 u1=(p+10240.)/20480.;vec3 nm=up(texture2D(uMidN,u1).xy),c=texture2D(uMidC,u1).rgb;
#ifdef OUTER
  float e2=edge2(p);vec2 u2=(p+51200.)/102400.;nm=mix(nm,up(texture2D(uFarN,u2).xy),e2);c=mix(c,texture2D(uFarC,u2).rgb,e2);
#endif
float lk=smoothstep(2.6,4.2,c.b/max(c.r,.004))*(1.-smoothstep(.10,.2,c.g));
  float tr=1.-smoothstep(.10,.75,c.g);float n2=texture2D(uMog,p/330.).a,n3=texture2D(uMog,p/71.).a;nm=normalize(nm+vec3(n3-.5,0.,texture2D(uMog,p/71.+.5).a-.5)*(.25+tr*1.1)*(1.-smoothstep(4000.,14000.,dist)));
  c=mix(c,c*(.55+.9*n3),tr*(1.-smoothstep(2500.,9000.,dist)));float steep=smoothstep(.70,.52,nm.y+(n2-.5)*.25)*(1.-lk);c=mix(c,vec3(.17,.155,.145),steep*.75);float a2=mix(1.,.62,tr);
  if(lk>.4){nm=normalize(vec3((n3-.5)*.05,1.,(n2-.5)*.05));vec3 R=reflect(-view,nm);float fr=.03+.97*pow(1.-max(dot(view,nm),0.),5.);c=vec3(.006,.022,.045);emit=mix(uSkyC,uHaze*1.1,pow(1.-max(R.y,0.),4.))*fr*lk+uSunE*pow(max(dot(R,uSun),0.),220.)*14.*lk;}
  N=e>=1.?nm:normalize(mix(N,nm,e));alb=e>=1.?c:mix(alb,c,e);ao=mix(ao,a2,e);rk*=1.-e;}
 float nl=dot(N,uSun),sh=SHADE*lsh,d=max(nl,0.);d=mix((max(nl+.10,0.))/1.10,d,.5+.5*rk);
 vec3 L=alb*(uSunE*d*sh*micro+ambient(N)*ao);
 // light that enters the snow comes back a little warmer on the lit side and blue in the hollows
 L+=alb*uSunE*vec3(.030,.034,.040)*sh*(1.-rk)*(1.-wet);L=mix(L,L*vec3(.93,.985,1.06),(1.-ao)*(1.-rk)*.6);
 vec3 hv=normalize(uSun+view);float nh=max(dot(N,hv),0.);L+=uSunE*sh*(spark+pow(nh,18.)*.045*(1.-rk)*(1.-soft*.6)+gloss*(pow(nh,140.)*2.2+pow(nh,24.)*.25));
 if(gloss>.01){float fr=.04+.96*pow(1.-max(dot(view,N),0.),5.);L+=uSkyC*fr*gloss*.8;}
 L+=emit;gl_FragColor=vec4(haze(L,vP),1.);}` });
  const g2 = new THREE.InstancedBufferGeometry(), pb = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3); pb.setUsage(THREE.DynamicDrawUsage); g2.setAttribute('position', g.attributes.position); g2.setIndex(g.index); g2.setAttribute('patchAt', pb);
  const mesh = new THREE.Group(), A = new THREE.Mesh(g, make(0)), B = new THREE.Mesh(g2, make(1)); for (const m of [A, B]) { m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = 2; mesh.add(m); }
  const fr = new THREE.Frustum(), M = new THREE.Matrix4(), box = new THREE.Box3();
  mesh.updatePatches = cam => {
    let c = 0, c2 = 0; const o = cam.position, hc = TG.uHC.value = Math.max(0, o.y - heightBase(o.x, o.z)); fr.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const visit = (x, z, s) => {
      const cx = x + s / 2, cz = z + s / 2; if (s <= 12800) { const y = heightBase(cx, cz), r = Math.min(1500, s * .8 + 6); box.min.set(x, y - r, z); box.max.set(x + s, y + r, z + s); if (!fr.intersectsBox(box)) return; }
      const dx = Math.max(x - o.x, o.x - x - s, 0), dz = Math.max(z - o.z, o.z - z - s, 0), d = Math.hypot(dx, dz, hc);
      if (s > MIN && d < s * K / 2) { const q = s / 2, a = o.x > cx ? 1 : 0, b = o.z > cz ? 1 : 0; for (const [i, j] of [[a, b], [1 - a, b], [a, 1 - b], [1 - a, 1 - b]]) visit(x + i * q, z + j * q, q); return; }
      if (x >= HX || x + s <= -HX || z >= CZ + HZ || z + s <= CZ - HZ) { if (c2 < MAX) pb.setXYZ(c2++, x, z, s); } else if (c < MAX) pa.setXYZ(c++, x, z, s);
    }; visit(-ROOT / 2, -ROOT / 2, ROOT); g.instanceCount = c; g2.instanceCount = c2; pa.needsUpdate = pb.needsUpdate = true; mesh.count2 = c + c2; A.visible = c > 0; B.visible = c2 > 0;
  };
  return mesh;
}

/** The shaded relief under the trail map. */
export function relief(w) {
  const hh = Math.round(w * NZ / NX), c = document.createElement('canvas'); c.width = w; c.height = hh; const g = c.getContext('2d'), im = g.createImageData(w, hh), n = V(), step = NX / w;
  for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) {
    const a = Math.min(NX - 3, i * step | 0), b = Math.min(NZ - 3, j * step | 0), k = b * NX + a, sx = (h[k + 2] - h[k]) / 3, sz = (h[k + 2 * NX] - h[k]) / 3, q = 1 / Math.sqrt(1 + sx * sx + sz * sz), l = clamp((.62 * sx + .5 * sz + .8) * q, .2, 1.06), r = rock[k] / 255, p = (j * w + i) * 4, pv = pave[k] / 255;
    im.data[p] = (238 * l + 12) * (1 - r * .55) * (1 - pv * .35); im.data[p + 1] = (243 * l + 12) * (1 - r * .62) * (1 - pv * .34); im.data[p + 2] = (250 * l + 14) * (1 - r * .68) * (1 - pv * .3); im.data[p + 3] = 255;
  } g.putImageData(im, 0, 0); return c;
}
