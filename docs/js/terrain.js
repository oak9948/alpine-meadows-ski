// The mountain: one height field shared by drawing, skiing, trees and lifts, with what covers it.
import { THREE, V, C, clamp, smooth, rng, bytes, grids, image, tex, dataTex, U, raw } from './core.js';
export const CELL = 1.5, NX = 2304, NZ = 3072, X0 = -1728, Z0 = -2048, HX = 1728, HZ = 2304, CZ = 256;
export let data; let h, groom, bump, rock, pave, sky, near, nearRun, mogT, nzT, mid, far;
const T = {}; // textures
export const textures = T;

export async function load(onByte) {
  const g = n => bytes('data/' + n, onByte).then(grids), im = n => image(n, onByte);
  const [m, H, M, S, md, fr, mw, fw, chop, fine, rk, rn] = await Promise.all([bytes('data/mountain.json', onByte).then(b => JSON.parse(new TextDecoder().decode(b))), g('height.bin'), g('mask.bin'), g('sky.bin'), g('mid.bin'), g('far.bin'), im('data/mid.webp'), im('data/far.webp'), im('tex/chop.webp'), im('tex/fine.webp'), im('tex/rock.webp'), im('tex/rockn.webp')]);
  data = m; h = H[0].a; [groom, bump, rock, pave] = M.map(x => x.a); sky = S[0]; mid = md[0]; mid.half = 10240; far = fr[0]; far.half = 51200;
  T.chop = tex(chop); T.fine = tex(fine); T.rock = tex(rk, { srgb: true }); T.rockn = tex(rn);
  T.mid = tex(mw, { srgb: true, repeat: false, aniso: 16 }); T.far = tex(fw, { srgb: true, repeat: false, aniso: 16 });
}
export function prepare() {
  makeNoise(); makeBumps(); stampRuns();
  const F = THREE.FloatType, R = THREE.RedFormat; T.h = dataTex(h, NX, NZ, R, F); T.midH = dataTex(mid.a, mid.w, mid.h, R, F); T.farH = dataTex(far.a, far.w, far.h, R, F);
  T.n = normals(h, NX, NZ, CELL); T.midN = normals(mid.a, mid.w, mid.h, mid.half * 2 / mid.w); T.farN = normals(far.a, far.w, far.h, far.half * 2 / far.w);
  const mk = new Uint8Array(NX * NZ * 4); for (let i = 0; i < NX * NZ; i++) { mk[i * 4] = groom[i]; mk[i * 4 + 1] = bump[i]; mk[i * 4 + 2] = rock[i]; mk[i * 4 + 3] = pave[i]; }
  T.m = dataTex(mk, NX, NZ, THREE.RGBAFormat, THREE.UnsignedByteType, { linear: 1, mip: 1, aniso: 8 }); T.near = dataTex(near, NX, NZ, R, F);
  T.sky = dataTex(sky.a, sky.w, sky.h, R, THREE.UnsignedByteType, { linear: 1 });
}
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
  near = new Float32Array(NX * NZ).fill(999); nearRun = new Int16Array(NX * NZ).fill(-1); const best = new Float32Array(NX * NZ).fill(1e9);
  data.runs.forEach((r, ri) => {
    r.id = ri; r.lines = [r.pts, ...r.more]; r.len = measure(r.pts); r.length = r.len.at(-1); r.half = r.w;
    r.lines.forEach((P, li) => { const W = r.g ? Math.max(20, r.w + 6) : r.w + 3; for (let s = 1; s < P.length; s++) {
      const [ax, az] = P[s - 1], [bx, bz] = P[s], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, L = Math.sqrt(L2), i0 = gi(Math.min(ax, bx) - W), i1 = gi(Math.max(ax, bx) + W), j0 = gj(Math.min(az, bz) - W), j1 = gj(Math.max(az, bz) + W);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = X0 + (i + .5) * CELL, z = Z0 + (j + .5) * CELL, t = clamp(((x - ax) * dx + (z - az) * dz) / L2), d = Math.hypot(x - ax - dx * t, z - az - dz * t), k = j * NX + i; if (d > W) continue;
        const c = d / r.w + (r.g ? 0 : .5) + (li ? .25 : 0); if (c < best[k]) { best[k] = c; if (d < r.w + 3) nearRun[k] = ri; if (r.g) { const q = (x - ax) * dz - (z - az) * dx; near[k] = (s === 1 && t === 0) || (s === P.length - 1 && t === 1) ? q / L : Math.sign(q || 1) * d; } } // the cat drives straight on past the end of a run
      }
    } });
  });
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
export function height(x, z) { const m = inside(x, z, 4) ? lin(bump, x, z) : 0; return heightBase(x, z) + (m > 1 ? m / 255 * BUMP * tile(mogT, BN, x / BT, z / BT) : 0); }
export function normal(x, z, out, e = .5) { return out.set(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize(); }
export function rockAt(x, z) { const m = lin(rock, x, z) / 255; if (m < .05) return 0; return smooth(.42, .58, m + (noiseAt(x, z) - .5) * .5 + (noiseAt(x * 5.3, z * 5.3) - .5) * .35); }
export const groomAt = (x, z) => lin(groom, x, z) / 255, bumpAt = (x, z) => bump[at(x, z)] / 255, paveAt = (x, z) => pave[at(x, z)] / 255, rockCell = (x, z) => rock[at(x, z)] / 255;
export const runAt = (x, z) => inside(x, z, 4) ? nearRun[at(x, z)] : -1;
export function clearCells(fn) { fn({ groom, rock, bump, at }); }

// ---------- the same questions in the shader ----------
export const TG = {
  uH: { value: null }, uMid: { value: null }, uFar: { value: null }, uN: { value: null }, uMidN: { value: null }, uFarN: { value: null }, uM: { value: null }, uNear: { value: null }, uSkyV: { value: null }, uMidC: { value: null }, uFarC: { value: null }, 
  uChop: { value: null }, uFine: { value: null }, uRock: { value: null }, uRockN: { value: null }, uMog: { value: null }, uTr: { value: null }, uTrO: { value: new THREE.Vector4(0, 0, 102.4, 0) },
  uHC: { value: 0 }, uSnow: { value: new THREE.Vector4(0, 0, 0, 1) }, uSkyC: { value: C(0x88aaff) },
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
float rockF(vec2 p,float m){if(m<.05)return 0.;return smoothstep(.42,.58,m+(texture2D(uMog,p/90.).a-.5)*.5+(texture2D(uMog,p*(5.3/90.)).a-.5)*.35);}
`;

const Q = 40, MIN = 12.5, ROOT = 102400, K = 4, MAX = 1100;
export function makeTerrain() {
  Object.assign(TG.uH, { value: T.h }); TG.uMid.value = T.midH; TG.uFar.value = T.farH; TG.uN.value = T.n; TG.uMidN.value = T.midN; TG.uFarN.value = T.farN; TG.uM.value = T.m; TG.uNear.value = T.near; TG.uSkyV.value = T.sky; TG.uMidC.value = T.mid; TG.uFarC.value = T.far; TG.uChop.value = T.chop; TG.uFine.value = T.fine; TG.uRock.value = T.rock; TG.uRockN.value = T.rockn; TG.uMog.value = T.mog;
  const g = new THREE.InstancedBufferGeometry(), p = [], ix = [], w = Q + 1; for (let j = 0; j <= Q; j++) for (let i = 0; i <= Q; i++) p.push(i / Q, 0, j / Q);
  for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; if ((i + j) & 1) ix.push(a, c, b, b, c, d); else ix.push(a, c, d, a, d, b); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const pa = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3); pa.setUsage(THREE.DynamicDrawUsage); g.setAttribute('patchAt', pa);
  const make = OUT => raw({ uniforms: TG, defines: OUT ? { OUTER: 1, SHADE: 'baked(vP.xz).r' } : { SHADE: 'sunShade(vP)' }, vertexShader: `
attribute vec3 patchAt;varying vec3 vP;varying float vD;uniform float uHC;` + GLH + `
void main(){float s=patchAt.z;vec2 wp=patchAt.xy+position.xz*s;float d=length(vec3(wp-cameraPosition.xz,uHC)),r=s*${K}.;float k=clamp((d-r*.74)/(r*.22),0.,1.);wp-=fract(position.xz*${Q / 2}.)*2.*k*s/${Q}.;
 float y=H(wp),rk=0.;if(d<420.&&edge(wp)<=0.){vec4 m=textureLod(uM,muv(wp),0.);if(m.g>.004)y+=m.g*${BUMP}*1.2*textureLod(uMog,wp/${BT}.,0.).r;if(d<160.&&m.b>.05){rk=rockF(wp,m.b);y+=rk*(textureLod(uMog,wp*(3.1/90.),0.).a-.42)*.9*(1.-smoothstep(90.,160.,d));}}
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
varying vec3 vP;varying float vD;uniform sampler2D uMidN,uMidC;
#ifdef OUTER
uniform sampler2D uFarN,uFarC;
#else
uniform highp sampler2D uNear;uniform sampler2D uN,uSkyV,uChop,uFine,uRock,uRockN,uTr;
#endif
uniform vec4 uTrO,uSnow;uniform vec3 uSkyC;` + GLH + `
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 up(vec2 n){return vec3(n.x,sqrt(max(.02,1.-dot(n,n))),n.y);}
#ifndef OUTER
float lane(vec2 p){vec2 u=clamp(muv(p)*vec2(2304.,3072.)-.5,vec2(0.),vec2(2302.9,3070.9));ivec2 i=ivec2(u);vec2 f=fract(u);return mix(mix(texelFetch(uNear,i,0).r,texelFetch(uNear,i+ivec2(1,0),0).r,f.x),mix(texelFetch(uNear,i+ivec2(0,1),0).r,texelFetch(uNear,i+ivec2(1,1),0).r,f.x),f.y);}
#endif
void main(){
 vec2 p=vP.xz;vec3 view=cameraPosition-vP;float dist=length(view);view/=dist;float e=edge(p);vec3 N,alb,emit=vec3(0.);float ao=1.,gloss=0.,rk=0.,ice=0.,spark=0.,wet=0.;
 float soft=uSnow.x;                                                                     // x powder, y ice, z wet, w sparkle
 vec3 snowC=vec3(.905,.930,.965);
#ifndef OUTER
 if(e<1.){vec2 uv=muv(p);vec4 m=texture2D(uM,uv);N=up(texture2D(uN,uv).xy);ao=texture2D(uSkyV,uv).r;float g=m.r*(1.-soft*.85),rough=1.-m.r;rk=rockF(p,m.b);
  vec3 Nb=N;float n1=texture2D(uMog,p/41.).a;
  if(m.g>.004&&dist<900.){vec4 b=texture2D(uMog,p/${BT}.);N=normalize(N+vec3(b.g-.5,0.,b.b-.5)*2.5*${BUMP}*m.g*(1.-soft*.35)*(1.-smoothstep(500.,900.,dist)));ao*=mix(1.,.72+.42*b.r,m.g);}
  // skied-out snow off the groomed runs, smoother after a storm
  float fc=1.-smoothstep(120.,420.,dist);if(fc>0.){vec3 c=texture2D(uChop,p/22.).rgb;vec2 q=(c.rg-.5)*2.;float am=rough*(1.-soft*.8)*(.55+.6*n1)*(1.-m.a)+m.r*.16;N.xz+=q*am*.62*fc;ao*=1.-(.5-c.b)*.22*am*fc;}
  float fw=1.-smoothstep(260.,900.,dist);if(fw>0.){vec2 w=(texture2D(uMog,p/27.+.31).aa-texture2D(uMog,p/27.+vec2(.318,.31)).aa);vec2 w2=vec2(texture2D(uMog,(p+vec2(.9,0.))/60.).a-texture2D(uMog,(p-vec2(.9,0.))/60.).a,texture2D(uMog,(p+vec2(0.,.9))/60.).a-texture2D(uMog,(p-vec2(0.,.9))/60.).a);N.xz-=w2*rough*(.55+soft*.5)*fw;}
  float ff=1.-smoothstep(9.,46.,dist);if(ff>0.){vec2 f=(texture2D(uFine,p/2.4).rg-.5)*2.;N.xz+=f*(.34-.12*m.r+soft*.10)*ff;}
  // corduroy: ridges eleven centimetres apart, with a seam where two passes of the cat overlap
  float seam=0.;if(g>.03&&dist<190.){float s=lane(p);if(abs(s)<200.){vec4 q=vec4(lane(p+vec2(.75,0.)),lane(p-vec2(.75,0.)),lane(p+vec2(0.,.75)),lane(p-vec2(0.,.75)));vec2 gd=vec2(q.x-q.y,q.z-q.w)/1.5;float gl=length(gd),bend=abs(q.x+q.y+q.z+q.w-4.*s)/.5625;if(gl>.45&&gl<1.8){
    float ph=s/.112,fa=(1.-smoothstep(.14,.52,fwidth(ph)))*(1.-smoothstep(.07,.22,bend)), /* no cat turns that tightly */ ps=abs(fract(s/5.4)-.5)*5.4;seam=(1.-smoothstep(0.,.10+dist*.004,ps))*g*(1.-smoothstep(60.,190.,dist))*(1.-smoothstep(.05,.16,bend));float wear=smoothstep(.30,.62,texture2D(uMog,p/33.+.7).a)*.55;
    float c=cos(ph*6.2832);N.xz+=gd/gl*(c+.35*cos(ph*12.566+.8))*.40*fa*g*(1.-seam)*(1.-wear);ao*=1.-(.5-.5*sin(ph*6.2832))*.10*fa*g*(1.-wear);}}}
  alb=snowC*(.965+.05*n1);alb*=1.-seam*.05;
  // fresh ski tracks around the skier
  vec2 tq=abs(p-uTrO.xy);float tf=1.-smoothstep(40.,50.,max(tq.x,tq.y));if(tf>0.){vec2 tu=p/uTrO.z;float o=uTrO.w;vec4 t=texture2D(uTr,tu);float hx=texture2D(uTr,tu+vec2(o,0.)).r-texture2D(uTr,tu-vec2(o,0.)).r-(texture2D(uTr,tu+vec2(o,0.)).g-texture2D(uTr,tu-vec2(o,0.)).g)*.8,hz=texture2D(uTr,tu+vec2(0.,o)).r-texture2D(uTr,tu-vec2(0.,o)).r-(texture2D(uTr,tu+vec2(0.,o)).g-texture2D(uTr,tu-vec2(0.,o)).g)*.8;
    float w=max(t.r,t.g)*tf;N=normalize(mix(N,Nb,clamp(t.r*tf*1.1,0.,.9)));N.xz+=vec2(hx,hz)*(.75+soft*.9)*tf;ao*=1.-t.r*tf*(.16+.16*soft);alb*=1.-t.r*tf*.035;}
  if(uSnow.y>0.){float i0=texture2D(uMog,p/37.+.13).a*.7+texture2D(uMog,p/11.).a*.3;ice=uSnow.y*smoothstep(.54,.62,i0)*(1.-rk);alb=mix(alb,vec3(.55,.70,.82),ice*.7);N=normalize(mix(N,Nb,ice*.75));}
  alb=mix(alb,alb*vec3(.93,.95,.98),uSnow.z*.8);
  // pavement and the grey snow beside it
  if(m.a>.02){float pv=smoothstep(.45,.62,m.a+(n1-.5)*.35);alb=mix(alb,vec3(.60,.61,.62),smoothstep(.05,.5,m.a)*.5);vec3 road=mix(vec3(.10,.105,.115),vec3(.55,.57,.60),smoothstep(.45,.75,texture2D(uMog,p/9.).a+soft*.3));alb=mix(alb,road,pv);N=normalize(mix(N,Nb,pv*.8));wet=pv;}
  if(rk>0.){vec3 bw=pow(abs(Nb),vec3(4.));bw/=bw.x+bw.y+bw.z;vec3 q=vP/3.2;vec3 c=texture2D(uRock,q.zy).rgb*bw.x+texture2D(uRock,q.xz).rgb*bw.y+texture2D(uRock,q.xy).rgb*bw.z;vec3 nx=texture2D(uRockN,q.zy).rgb,ny=texture2D(uRockN,q.xz).rgb,nz=texture2D(uRockN,q.xy).rgb;
    vec3 rn=normalize(Nb+(vec3(0.,nx.g-.5,nx.r-.5)*bw.x+vec3(ny.r-.5,0.,ny.g-.5)*bw.y+vec3(nz.r-.5,nz.g-.5,0.)*bw.z)*1.9);float hh=nx.b*bw.x+ny.b*bw.y+nz.b*bw.z;c*=.82+.5*texture2D(uRock,vP.xz/19.).r*2.;
    float dust=smoothstep(.50,.78,rn.y+(hh-.5)*.5+soft*.22+(n1-.5)*.4)*.92;float ed=smoothstep(.25,.9,rk);N=normalize(mix(N,mix(rn,N,dust),ed));alb=mix(alb,mix(c,snowC*.96,dust),ed);ao*=mix(1.,.55+.6*hh,ed*(1.-dust));rk*=1.-dust;}
  N=normalize(N);gloss=ice;
  if(dist<34.&&uSnow.w>0.&&rk<.4){vec2 c=p*46.;vec2 i=floor(c);float s=hash(i);vec3 R=reflect(-view,normalize(N+vec3(hash(i+7.)-.5,0.,hash(i+3.)-.5)*1.5));spark=step(.965,s)*pow(max(dot(R,uSun),0.),26.)*(1.-smoothstep(12.,34.,dist))*(1.-smoothstep(.12,.42,length(fract(c)-.5)))*uSnow.w*5.;}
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
 float nl=dot(N,uSun),sh=SHADE,d=max(nl,0.);d=mix((max(nl+.10,0.))/1.10,d,.5+.5*rk);
 vec3 L=alb*(uSunE*d*sh+ambient(N)*ao);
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
