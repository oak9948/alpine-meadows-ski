// What the camera can see: the frame of its view, and which hills stand in the way. Things out of sight are not drawn.
import { THREE, V } from './core.js';
import { TG } from './terrain.js';
const C = 32, W = 320, O = -W * C / 2, N = 360, M = 74, NEAR = 24, GROW = 1.07; // squares of 32 m, ten kilometres across; 360 ways to look, 74 steps out in each, every step 7% longer
const low = new Float32Array(W * W).fill(-1e9), out = Float32Array.from({ length: M }, (_, i) => NEAR * GROW ** i), far = out.map(d => 1 / d), cs = Float64Array.from({ length: N }, (_, k) => Math.cos((k + .5) / N * 2 * Math.PI)), sn = Float64Array.from({ length: N }, (_, k) => Math.sin((k + .5) / N * 2 * Math.PI)), skyline = new Float32Array(N * M), fresh = new Uint32Array(N), eye = V();
export const sight = { n: 1, hills: true }; // n: the number of this picture. hills: false draws what is behind them too, to compare
/** The lowest the ground gets in each square and the squares round it, so that a hill never counts for more than it is. Worked out again whenever the snow is laid. */
export function survey() {
  const h = TG.uH.value.image.data, m = TG.uMid.value.image.data, q = new Float32Array(W * W).fill(1e9), put = (x, z, y) => { const i = Math.floor((x - O) / C), j = Math.floor((z - O) / C); if (i >= 0 && j >= 0 && i < W && j < W && y < q[j * W + i]) q[j * W + i] = y; };
  for (let j = 0; j < 1280; j++) for (let i = 0; i < 1280; i++) put((i + .5) * 16 - 10240, (j + .5) * 16 - 10240, m[j * 1280 + i]);
  const col = Int32Array.from({ length: 1152 }, (_, i) => Math.floor(((i * 2 + .5) * 1.5 - 1728 - O) / C)); for (let j = 0; j < 3072; j += 2) { const r = Math.floor(((j + .5) * 1.5 - 2048 - O) / C) * W, b = j * 2304; for (let i = 0; i < 1152; i++) { const k = r + col[i], y = h[b + i * 2]; if (y < q[k]) q[k] = y; } }
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { let y = 1e9; for (let v = Math.max(0, j - 1); v <= Math.min(W - 1, j + 1); v++) for (let u = Math.max(0, i - 1); u <= Math.min(W - 1, i + 1); u++) if (q[v * W + u] < y) y = q[v * W + u]; low[j * W + i] = y - 2; }
}
/** A new picture, seen from here. */
export function look(cam) { sight.n++; eye.copy(cam.position); }
function march(k) { // how high the ground reaches this way, as a slope from the eye, up to each step
  const a = cs[k], b = sn[k], x0 = (eye.x - O) / C, z0 = (eye.z - O) / C; let top = -1e9; for (let i = 0, o = k * M; i < M; i++) { const d = out[i] / C, u = x0 + a * d | 0, v = z0 + b * d | 0; if (u >= 0 && v >= 0 && u < W && v < W) { const s = (low[v * W + u] - eye.y) * far[i]; if (s > top) top = s; } skyline[o + i] = top; } fresh[k] = sight.n;
}
/** Is something that stands within r metres of (x, z), and no higher than top, hidden from the eye by a hill? */
export function behind(x, z, r, top) {
  if (!sight.hills) return false; const X = x - eye.x, Z = z - eye.z, d = Math.hypot(X, Z), near = d - r; if (near < 60) return false; const i = Math.min(M - 1, Math.floor(Math.log(near / NEAR) / Math.log(GROW))), s = (top - eye.y) / (top > eye.y ? near : d + r), a = Math.atan2(Z, X) / (2 * Math.PI) * N, w = Math.asin(r / d) / (2 * Math.PI) * N;
  for (let k = Math.floor(a - w), e = Math.floor(a + w); k <= e; k++) { const q = ((k % N) + N) % N; if (fresh[q] !== sight.n) march(q); if (skyline[q * M + i] < s) return false; } return true;
}
const P4 = new THREE.Matrix4(), F = new THREE.Frustum(), views = new WeakMap();
/** The six sides of a camera's view, worked out once for each picture. */
export function view(cam) { let v = views.get(cam); if (!v) views.set(cam, v = { n: 0, p: new Float64Array(24) }); if (v.n !== sight.n) { v.n = sight.n; F.setFromProjectionMatrix(P4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); F.planes.forEach((q, i) => { v.p[i * 4] = q.normal.x; v.p[i * 4 + 1] = q.normal.y; v.p[i * 4 + 2] = q.normal.z; v.p[i * 4 + 3] = q.constant; }); } return v.p; }
/** Does a box, given by its middle and half its size, reach into the view? */
export function within(p, x, y, z, a, b, c) { for (let i = 0; i < 24; i += 4) if (p[i] * x + p[i + 1] * y + p[i + 2] * z + p[i + 3] + Math.abs(p[i]) * a + Math.abs(p[i + 1]) * b + Math.abs(p[i + 2]) * c < 0) return false; return true; }
