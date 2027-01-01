// Every tree the laser survey found, at its own height and width. Close ones are built bough by bough;
// the rest are pictures of those same trees, taken from eight sides whenever the snow on them changes.
// They stand on the ground, not on the snow, so a deep winter buries their lower branches.
import { THREE, V, C, clamp, rng, bytes, image, tex, U, raw, stretches } from './core.js';
import { heightBase, inside, textures, groundAt, levelAt } from './terrain.js';
import { view, within, behind } from './hills.js';
const NEAR = 66, BAND = 5, CH = 384, COLS = 3456 / CH, KIND = 6, VIEWS = 8, TW = 256, TH = 512, WIDE = 1.3; // tile covers +-WIDE crown radii, and 1.06 heights
export const trees = { count: 0 };
export const eye = { value: V(0, -1e4, 0) };
const CLEAR = 'uniform vec3 uMe;bool blocked(vec3 p){vec3 a=cameraPosition,d=uMe-a;float l=length(d);if(distance(p,a)<1.6)return true;if(l>12.)return false;float t=clamp(dot(p-a,d)/(l*l),0.,1.);return t<.93&&distance(p,a+d*t)<1.15&&fract(52.9829189*fract(dot(floor(gl_FragCoord.xy*.5),vec2(.06711056,.00583715))))>.22;}';
const uf = { uMe: eye, uB: { value: null }, uS: { value: null }, uBark: { value: null }, uLoad: { value: new THREE.Vector4(.3, .3, 0, 0) }, uWindF: { value: new THREE.Vector2(0, 1) }, uAt: { value: null }, uAn: { value: null } }; // uLoad: snow in the trees at the lodge and at the top, plaster on the windward side

export async function load(onByte) {
  const [b, q, im, sn, bk] = await Promise.all([bytes('data/trees.bin', onByte), bytes('data/brush.bin', onByte), image('tex/bough.webp', onByte), image('tex/boughs.webp', onByte), image('tex/bark.webp', onByte)]);
  const n0 = new DataView(b.buffer, b.byteOffset).getUint32(0, true), p = k => b.subarray(4 + k * n0, 4 + (k + 1) * n0), [x0, x1, z0, z1, h, r, k] = [0, 1, 2, 3, 4, 5, 6].map(p), m = new DataView(q.buffer, q.byteOffset).getUint32(0, true), o = i => q.subarray(4 + i * m, 4 + (i + 1) * m), [a0, a1, b0, b1, bh, fir] = [0, 1, 2, 3, 4, 5].map(o), rn = rng(77);
  const L = []; for (let i = 0; i < n0; i++) L.push([(x0[i] | x1[i] << 8) * .0625 - 1728, (z0[i] | z1[i] << 8) * .0725 - 2048, h[i] / 4, Math.min(r[i] / 16, h[i] / 4 * .3 + .7), k[i], 0]);
  const B = { x: [], z: [], h: [] }; for (let i = 0; i < m; i++) { const x = (a0[i] | a1[i] << 8) * .0625 - 1728, z = (b0[i] | b1[i] << 8) * .0725 - 2048, t = bh[i] / 50; if (fir[i]) L.push([x, z, t, .25 + t * .30, i % 3 === 2 ? 3 : i % 3, 1]); else { B.x.push(x); B.z.push(z); B.h.push(t); } } trees.brush = B; // the survey's little firs grow with the rest; its bushes are drawn by brush.js
  const MASTS = [[-946, 482, 11], [-747, 724, 8], [-755, 730, 6], [-726, 729, 10], [-733, 730, 5]]; for (let i = L.length; i--;) if (MASTS.some(m => Math.hypot(L[i][0] - m[0], L[i][1] - m[1]) < m[2])) L.splice(i, 1); // the laser took these for trees
  for (const e of L) e.push(Math.floor((e[1] + 2048) / 192) * 18 + Math.floor((e[0] + 1728) / 192)); L.sort((a, c) => a[6] - c[6]); for (const e of L) { e.push(rn()); e[6] = Math.floor((e[1] + 2048) / CH) * COLS + Math.floor((e[0] + 1728) / CH); } { /* the cat roads along the Sherwood and Scott ridges, cleared after the laser flew */ const near = [[[70,507],[76,497],[84,486],[94,474],[106,463],[118,455],[131,446],[144,437],[157,426],[169,415],[181,406],[193,399],[203,395],[229,390],[241,388],[256,387],[272,386],[288,384],[304,383],[319,382],[334,385],[349,391],[363,399],[377,408],[390,417],[400,425],[404,433],[403,443],[397,454],[392,465],[391,477],[394,486],[397,492]],[[867,-588],[873,-587],[876,-581],[874,-575],[869,-573],[862,-573],[856,-574],[850,-574],[844,-573],[838,-572],[832,-569],[826,-567],[820,-564],[815,-562],[809,-559],[803,-557],[797,-557],[790,-558],[784,-559],[778,-562],[773,-565],[768,-568],[762,-571],[757,-575],[752,-578],[746,-581],[740,-583]],[[838,-572],[832,-572],[826,-574],[820,-576],[815,-580],[811,-584],[806,-588],[802,-593],[799,-598],[795,-603],[792,-608],[789,-614],[786,-619],[784,-625],[782,-631],[780,-637],[778,-643],[776,-649],[774,-654],[772,-660],[770,-666],[768,-672],[765,-677],[763,-683],[760,-689],[758,-694],[755,-700],[752,-705],[749,-710],[746,-716],[742,-721],[738,-726],[734,-730],[730,-735],[726,-740],[723,-745]],[[874,-577],[878,-572],[883,-567],[888,-562],[892,-558],[896,-553],[900,-547],[904,-542],[908,-536],[911,-530],[914,-524],[916,-518],[918,-512],[920,-505],[922,-499],[924,-492],[925,-486]]].map(R => ({ R, x0: Math.min(...R.map(p => p[0])) - 9, x1: Math.max(...R.map(p => p[0])) + 9, z0: Math.min(...R.map(p => p[1])) - 9, z1: Math.max(...R.map(p => p[1])) + 9 })); for (let i = L.length; i--;) { const [x, z] = L[i]; if (near.some(({ R, x0, x1, z0, z1 }) => { if (x < x0 || x > x1 || z < z0 || z > z1) return false; for (let s = 1; s < R.length; s++) { const [ax, az] = R[s - 1], bx = R[s][0] - ax, bz = R[s][1] - az, t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz)); if (Math.hypot(x - ax - bx * t, z - az - bz * t) < 6 + L[i][3] * .4) return true; } return false; })) L.splice(i, 1); } } L.sort((a, c) => a[6] - c[6]); /* the first order gives every tree the twist it has always had, the second puts neighbours together for drawing */ const n = trees.count = L.length, F = () => new Float32Array(n); trees.x = F(); trees.z = F(); trees.h = F(); trees.r = F(); trees.k = new Uint8Array(n); trees.small = new Uint8Array(n); trees.key = new Uint32Array(n); trees.yaw = F(); L.forEach((e, i) => { trees.x[i] = e[0]; trees.z[i] = e[1]; trees.h[i] = e[2]; trees.r[i] = e[3]; trees.k[i] = e[4]; trees.small[i] = e[5]; trees.key[i] = e[6]; trees.yaw[i] = e[7]; });
  uf.uB.value = tex(im, { srgb: true, repeat: false, aniso: 4 }); uf.uS.value = tex(sn, { repeat: false, aniso: 4 }); uf.uBark.value = tex(bk, { srgb: true });
}

// ---------- building one tree ----------
const FORM = [ // where boughs start, tiers, boughs per tier, reach by height, droop, picture row, bark tint
  { s: .13, t: 25, b: 8, f: y => .10 + .92 * (1 - y) ** .82, d: .34, row: 0, bark: '#6b5546', w: .74 },
  { s: .10, t: 24, b: 8, f: y => .09 + .95 * (1 - y) ** .95, d: .55, row: 0, bark: '#655a52', w: .74 },
  { s: .30, t: 18, b: 7, f: y => .26 + .76 * Math.sin(Math.min(1, (1 - y) * 1.65 + .10) * 1.9), d: .12, row: 1, bark: '#86695a', w: .84 },
  { s: .24, t: 20, b: 7, f: y => .18 + .82 * (1 - y) ** .62, d: .24, row: 1, bark: '#76685c', w: .8 },
  { s: .07, t: 12, b: 7, f: y => .42 + .62 * Math.sin(Math.min(1, (1 - y) * 1.4 + .2) * 1.8), d: -.05, row: 1, bark: '#8b8178', w: .9 },
  { s: .22, t: 13, b: 3, f: y => .62 * (1 - y) * (.5 + .5 * Math.abs(Math.sin(y * 23))) + .10, d: .05, row: -1, bark: '#a39a90', w: 0 }];
function build(kind, seed, lite) {
  const F = { ...FORM[kind] }, r = rng(seed), P = [], N = [], T = [], K = [], O = [], ix = []; if (seed > 130) F.s = Math.min(.5, F.s + .12); // K: shade, bough 0 / bark 1 / snow pillow 2, sway, how readily it holds snow
  const vert = (p, n, u, v, a, b, s, q, yo = 0) => { P.push(p.x, p.y, p.z); O.push(yo); // yo: rise or droop of a bough, which goes by its length and not by the height of the tree
     N.push(n.x, n.y, n.z); T.push(u, v); K.push(a, b, s, q); return P.length / 3 - 1; };
  const lean = kind === 4 ? .55 : kind === 1 ? .10 : .03, la = kind === 4 ? .9 : r() * 6.28, axis = y => { const q = y * y * lean * (kind === 1 ? Math.max(0, y - .7) * 9 : 1); return V(Math.cos(la) * q, y * (kind === 4 ? .94 : 1), Math.sin(la) * q); };
  const rings = lite ? 5 : 8, seg = lite ? 6 : 10; for (let j = 0; j <= rings; j++) { const y = j / rings, c = axis(y * .985), rad = (.060 * (1 - y) ** .75 + .006) * (j ? 1 : 1.35); for (let i = 0; i <= seg; i++) { const a = i / seg * 6.2832; vert(V(c.x + Math.cos(a) * rad, c.y - (j ? 0 : .02), c.z + Math.sin(a) * rad), V(Math.cos(a), .1, Math.sin(a)), i / seg * 2, y * 9, .35 + .5 * y, 1, y * .15, 0); } }
  for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  for (let t = 0; t < F.t; t++) {
    const y0 = F.s + (1 - F.s) * ((t + r() * .5) / F.t) ** .92, off = r() * 6.28, nb = Math.max(3, Math.round(F.b * (1 - .35 * y0) + r() * .8));
    for (let i = 0; i < nb; i++) {
      if (F.row >= 0 && r() < (F.row ? .10 : .03)) continue; const y = Math.min(.985, y0 + (r() - .5) * .05), a = off + (i + (r() - .5) * .55) / nb * 6.2832, L = F.f((y - F.s) / (1 - F.s)) * (.78 + r() * .4) * (F.row === 1 ? .8 + r() * .35 : 1), c = axis(y), dir = V(Math.cos(a), 0, Math.sin(a)), side = V(-Math.sin(a), 0, Math.cos(a)), dr = F.d * (1.15 - y * .7) * (.7 + r() * .6), rise = .22 * L * (.34), sn = r();
      if (F.row < 0) { const e = V(c.x + dir.x * L, c.y - .012 + .05 * r(), c.z + dir.z * L); for (const s of [side, Y1]) { const q = s === Y1 ? .0021 : .014, w = vert(c.clone().addScaledVector(s, q), dir, 0, 0, .7, 1, .2, 0); vert(c.clone().addScaledVector(s, -q), dir, .3, 0, .7, 1, .2, 0); vert(e, dir, .1, 3, .8, 1, .4, 0); ix.push(w, w + 1, w + 2, w, w + 2, w + 1); } continue; }
      // the spray itself, folded like a low roof; a second one hanging under it; and the pillow of snow that can lie on top
      const sheet = (roll, W, rows, cols, f0, drop, type, fold) => { const first = P.length / 3, S = side.clone().multiplyScalar(Math.cos(roll)).add(V(0, Math.sin(roll) * .32, 0)), cn = V().crossVectors(dir, S).normalize(); if (cn.y < 0) cn.negate();
        for (let q = 0; q < rows; q++) { const f = f0 + (1 - f0) * q / (rows - 1), o = V(c.x + dir.x * L * f, c.y, c.z + dir.z * L * f), yb = (rise * f - dr * f * f * L * .5) * .55 - drop; for (let u = 0; u < cols; u++) { const s = u / (cols - 1) * 2 - 1, p = o.clone().addScaledVector(S, s * W * (.8 + .2 * f)), yo = yb + p.y - c.y - s * s * W * fold * .35; p.y = c.y; const n = V(p.x * .8, .30 + .25 * f, p.z * .8).normalize().addScaledVector(cn, type === 2 ? 1.6 : .75).addScaledVector(S, s * fold * .9).normalize(); vert(p, n, f * .98 + .01, .5 + s * .49, (.14 + .86 * f ** .8) * (.58 + .42 * y), type, .25 + f * .75, sn, yo); } }
        for (let q = 0; q < rows - 1; q++) for (let u = 0; u < cols - 1; u++) { const b = first + q * cols + u; ix.push(b, b + cols, b + 1, b + 1, b + cols, b + cols + 1); } }, W = L * F.w * .5, tilt = (r() - .5) * .5;
      if (lite) sheet(tilt * 1.6, W * 1.1, 3, 2, 0, 0, 0, 0); else { sheet(tilt, W, 4, 3, 0, 0, 0, .55); sheet(tilt + (r() < .5 ? -1 : 1) * (.55 + r() * .3), W * .82, 3, 2, .12, .012, 0, 0); sheet(tilt, W * 1.02, 4, 3, .06, -.001, 2, .55); }
    }
  }
  // dead branches low on the trunk, under the live crown
  if (F.row >= 0 && !lite) for (let i = 0; i < 16; i++) { const y = .035 + (F.s + .05) * r(), a = r() * 6.28, L = .10 + .26 * r(), c = axis(y), d = V(Math.cos(a), 0, Math.sin(a)), s2 = V(-Math.sin(a), 0, Math.cos(a)), e = V(c.x + d.x * L, c.y - .012 + r() * .02, c.z + d.z * L); for (const s of [s2, Y1]) { const q = s === Y1 ? .0016 : .012, w = vert(c.clone().addScaledVector(s, q), d, 0, 0, .55, 1, .1, 0); vert(c.clone().addScaledVector(s, -q), d, .2, 0, .55, 1, .1, 0); vert(e, d, .1, 2, .65, 1, .3, 0); ix.push(w, w + 1, w + 2, w, w + 2, w + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('k', new THREE.Float32BufferAttribute(K, 4)); g.setAttribute('yo', new THREE.Float32BufferAttribute(O, 1)); g.setIndex(ix); g.userData = { row: Math.max(0, F.row), bark: C(F.bark) }; return g;
}
const Y1 = V(0, 1, 0);
/** How far up the trunk the first live branches start. */
export const bare = t => FORM[trees.k[t]].s * trees.h[t];
const HOLD = `uniform vec4 uLoad;float held(float y,float r){return clamp(mix(uLoad.x,uLoad.y,clamp((y-2110.)/480.,0.,1.))*(.62+.40*r),0.,.86);}`; // how much snow a tree holds, by how high it stands
const PLACE = `attribute vec3 at;attribute vec3 dim;attribute vec4 k;attribute float yo;uniform float uWind,uRow;varying vec3 vN;varying vec2 vT;varying vec4 vK;varying float vL;` + HOLD + `
vec3 spin(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);}`;
const LEAF = `uniform sampler2D uB,uS,uBark;uniform vec3 uTint;uniform vec4 uLoad;varying vec3 vN;varying vec2 vT;varying vec4 vK;varying float vL;
float lh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
/** colour and coverage; sn: how much of it is snow, bump: height of that snow in metres */
vec4 leaf(float top,vec3 wn,vec2 wf,out float sn,out float bump){sn=0.;bump=0.;
 if(vK.y>.5&&vK.y<1.5){vec4 b=texture2D(uBark,vT);vec3 c=b.rgb*uTint*2.2;float g=lh(floor(vT*vec2(9.,26.)));float moss=smoothstep(.55,.9,texture2D(uBark,vT*.23+.3).g+.25*g)*smoothstep(.10,.35,vK.x)*.55;c=mix(c,vec3(.20,.22,.055),moss);
  sn=smoothstep(.50,.72,(dot(wn.xz,wf)*.5+.5)*.72+texture2D(uBark,vT*vec2(1.7,.6)).g*.55)*uLoad.z;bump=b.g*.045;return vec4(mix(c,vec3(.88,.91,.95),sn),1.);}
 vec4 c=texture2D(uB,vT);vec3 s=texture2D(uS,vT).rgb;float L=vL;sn=smoothstep(s.r-.05,s.r+.035,L)*top*step(.02,L);bump=clamp((L-s.r)*3.,0.,1.)*.05+s.g*.035*sn;
 if(vK.y>1.5)return vec4(vec3(.885,.915,.955),sn);c.rgb*=mix(.62,1.,top);return vec4(mix(c.rgb,vec3(.885,.915,.955),sn),max(c.a,sn));}`;
const cell = 'vT=k.y>.5&&k.y<1.5?uv:vec2((clamp(uv.x,.004,.996)+uRow)*.5,clamp(uv.y,.004,.996));';

export function plant(R, scene) {
  const n = trees.count; trees.y = new Float32Array(n); trees.up = new Float32Array(n).fill(9); const at = new Float32Array(n * 3), dim = new Float32Array(n * 3); // heights in the file are above an ordinary January's snow
  for (let i = 0; i < n; i++) { const g = groundAt(trees.x[i], trees.z[i]), y = trees.y[i] = g - .10; if (!trees.small[i]) trees.h[i] += Math.max(0, levelAt(trees.x[i], trees.z[i]) - g); at.set([trees.x[i], y, trees.z[i]], i * 3); dim.set([trees.h[i], trees.r[i], trees.k[i] + trees.yaw[i] * .999], i * 3); }
  trees.at = new THREE.InstancedBufferAttribute(at, 3); trees.dim = new THREE.InstancedBufferAttribute(dim, 3);
  // small lookup grid for skis and boughs
  const GS = trees.gs = 12, gw = trees.gw = Math.ceil(3456 / GS), gh = Math.ceil(4608 / GS), cnt = new Uint32Array(gw * gh + 1), ci = new Uint32Array(n); for (let i = 0; i < n; i++) cnt[(ci[i] = Math.floor((trees.z[i] + 2048) / GS) * gw + Math.floor((trees.x[i] + 1728) / GS)) + 1]++; for (let i = 0; i < gw * gh; i++) cnt[i + 1] += cnt[i]; const fill = cnt.slice(), list = new Uint32Array(n); for (let i = 0; i < n; i++) list[fill[ci[i]]++] = i; trees.cnt = cnt; trees.list = list; trees.gh = gh;
  const kinds = Array.from({ length: KIND }, (_, k) => build(k, 31 + k * 7)), alt = Array.from({ length: KIND }, (_, k) => build(k, 131 + k * 11));
  snapshots(R, kinds);
  // ---- far: one upright picture each, turned to face the camera ----
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]);
  const FV = `
#define CO vec2(((gl_VertexID+1)&2)==0?-1.:1.,(gl_VertexID&2)==0?0.:1.)
    attribute vec3 at;attribute vec3 dim;uniform vec3 uFocus;varying vec2 vA,vB;varying float vF,vYaw,vH;varying vec3 vP;uniform float uTime2;` + HOLD + `
    float loaded(float yaw){float a=uLoad.x,b=uLoad.y,h=held(at.y,yaw);return abs(b-a)<.03?0.:step(fract(yaw*17.3),clamp((h-a)/(b-a),0.,1.));} // which of the two sets of pictures: snow as at the lodge, or as at the top
    void tile(float kind,float v,vec2 q,out vec2 o){v=mod(v,${VIEWS}.);o=vec2((v+.5+q.x*.49)/${VIEWS}.,(kind+.012+q.y*.976)/${KIND * 2}.);}`;
  const far = raw({ side: THREE.DoubleSide, alphaToCoverage: true, uniforms: { ...uf }, vertexShader: FV + `varying float vFade;
    void main(){vec2 co=CO;float kind=floor(dim.z)+${KIND}.*loaded(fract(dim.z)),yaw=fract(dim.z)*6.28318;vec3 c=cameraPosition-at;float d=length(c.xz);vFade=smoothstep(${(NEAR - BAND).toFixed(1)},${NEAR.toFixed(1)},distance(at,uFocus));vec2 f=c.xz/max(d,.01);vec3 r=vec3(f.y,0.,-f.x);float st=clamp(abs(c.y)/length(c)*1.15-.25,0.,.62);vec3 up=normalize(vec3(0.,1.,0.)+vec3(-f.x,0.,-f.y)*sign(c.y)*st);
     vP=at+r*co.x*dim.y*${WIDE}+up*(co.y*1.06-.02)*dim.x;float a=(atan(f.y,f.x)+yaw)/6.28318*${VIEWS}.;float v=floor(a);vF=smoothstep(.25,.75,a-v);tile(kind,v,co,vA);tile(kind,v+1.,co,vB);vYaw=yaw;vH=co.y;if(vFade<=0.)vP=vec3(0.,-9e3,0.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
    fragmentShader: `uniform sampler2D uAt,uAn;varying vec2 vA,vB;varying float vF,vYaw,vH,vFade;varying vec3 vP;
    void main(){float dist=distance(cameraPosition,vP);vec4 a=dist<520.?mix(texture2D(uAt,vA),texture2D(uAt,vB),vF):texture2D(uAt,vF<.5?vA:vB);float al=a.a*(1.+clamp(dist-250.,0.,1500.)/2400.);if(al<.30)discard;if(vFade<1.&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<1.-vFade)discard; // the pixels the close-up tree leaves out
     vec3 n=(dist<520.?mix(texture2D(uAn,vA),texture2D(uAn,vB),vF):texture2D(uAn,vF<.5?vA:vB)).rgb*2.-1.;float c=cos(vYaw),s=sin(vYaw);n=normalize(vec3(c*n.x+s*n.z,n.y,-s*n.x+c*n.z));vec3 alb=a.rgb/max(a.a,.05);
     vec4 b=baked(vP.xz),b2=baked(vP.xz+uSun.xz*3.5);float sh=b.r*mix(b2.g,1.,smoothstep(.15,.75,vH)),nl=max(dot(n,uSun)*.86+.14,0.),white=smoothstep(.25,.6,alb.g);
     vec3 L=alb*(uSunE*nl*sh*mix(1.,.9,white)+ambient(n)*(.50+.50*vH));vec3 v=normalize(cameraPosition-vP);L+=alb*uSunE*vec3(.5,.6,.25)*pow(max(dot(-v,uSun),0.),3.)*.35*sh*(1.-smoothstep(.2,.6,alb.g));gl_FragColor=vec4(haze(L,vP),clamp((al-.30)*3.2+.25,0.,1.));}` });
  const farD = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...uf, uSun: U.uSun, uFocus: U.uFocus, all: { value: 0 } }, vertexShader: '#include <common>\nuniform vec3 uSun;uniform float all;' + FV + `void main(){vec2 co=CO;float kind=floor(dim.z)+${KIND}.*loaded(fract(dim.z)),yaw=fract(dim.z)*6.28318;vec2 f=normalize(uSun.xz);vec3 r=vec3(f.y,0.,-f.x);vP=at+r*co.x*dim.y*${WIDE}+vec3(0.,(co.y*1.06-.02)*dim.x,0.);float a=(atan(f.y,f.x)+yaw)/6.28318*${VIEWS}.;tile(kind,floor(a+.5),co,vA);if(all<.5&&distance(at,uFocus)<${(NEAR - BAND / 2).toFixed(1)})vP=vec3(0.,-9e3,0.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
    fragmentShader: '#include <common>\n#include <packing>\nuniform sampler2D uAt;varying vec2 vA;void main(){if(texture2D(uAt,vA).a<.42)discard;gl_FragColor=packDepthToRGBA(gl_FragCoord.z);}' });
  const woods = [], chunk = (at, dim, cx, cz, lo, hi, half) => { const w = { at, dim, cx, cz, lo, hi, half: half + 7, n: at.length / 3 }; woods.push(w); return w; };
  outskirts(chunk);
  for (let i = 0; i < n;) { let j = i; const key = trees.key[i]; let lo = 1e9, hi = -1e9; while (j < n && trees.key[j] === key) { lo = Math.min(lo, trees.y[j]); hi = Math.max(hi, trees.y[j] + trees.h[j]); j++; }
    chunk(at.subarray(i * 3, j * 3), dim.subarray(i * 3, j * 3), (key % COLS + .5) * CH - 1728, (Math.floor(key / COLS) + .5) * CH - 2048, lo, hi, CH / 2).mine = true; i = j; }
  oneWood = () => { oneWood = null; gatherWoods(scene, woods, far, farD); };
  // ---- near: the real thing ----
  const near = [], MID = 27, lite = Array.from({ length: KIND }, (_, k) => build(k, 31 + k * 7, 1)); kinds.concat(alt, lite).forEach((g0, i) => {
    const g = new THREE.InstancedBufferGeometry(); for (const a of ['position', 'normal', 'uv', 'k', 'yo']) g.setAttribute(a, g0.attributes[a]); g.setIndex(g0.index); const A = new THREE.InstancedBufferAttribute(new Float32Array(460 * 3), 3), D = new THREE.InstancedBufferAttribute(new Float32Array(460 * 3), 3); A.setUsage(THREE.DynamicDrawUsage); D.setUsage(THREE.DynamicDrawUsage); g.setAttribute('at', A); g.setAttribute('dim', D); g.instanceCount = 0;
    const un = { ...uf, uRow: { value: g0.userData.row }, uTint: { value: g0.userData.bark } }, VTX = PLACE + `uniform vec3 uFocus;varying vec3 vP;varying float vFade; // everything a close tree needs

      void body(){float yaw=fract(dim.z)*6.28318;vec3 p=vec3(position.x*dim.y,position.y*dim.x+yo*min(dim.x,dim.y*6.2),position.z*dim.y);p=spin(p,yaw);vec3 w=at+p;float s=k.z*(.4+.6*position.y)*uWind,ld=held(at.y,fract(dim.z*7.7));vL=k.y>.5&&k.y<1.5?ld:clamp(ld*1.12+(k.w-.5)*.42*smoothstep(0.,.2,ld)*(1.-ld*.5),0.,.93);
      if(k.y<.5||k.y>1.5){float u=uv.y*2.-1.;w.y-=vL*k.z*k.z*min(.42,dim.y*.13);if(k.y>1.5)w.y+=vL*(1.-u*u)*min(.17,dim.y*.052)*smoothstep(0.,.25,uv.x)*(1.15-uv.x*.5);} // boughs sag under their load; the pillow stands on them
      w.xz+=vec2(sin(uTime*1.7+at.x*.31+position.y*4.),cos(uTime*1.3+at.z*.27+k.w*6.))*s*.045+vec2(.9,.35)*s*(.03+.03*sin(uTime*.7+at.x*.05));vP=w;vN=spin(normal,yaw);${cell}vK=k;vFade=1.-smoothstep(${(NEAR - BAND).toFixed(1)},${NEAR.toFixed(1)},distance(at,uFocus));}`;
    const m = new THREE.Mesh(g, raw({ side: THREE.DoubleSide, alphaToCoverage: true, uniforms: un, vertexShader: VTX.replace('attribute vec3 at', 'uniform float uTime;uniform vec3 uSun;attribute vec3 at') + `void main(){body();
      #if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
      #pragma unroll_loop_start
      for(int i=0;i<NUM_DIR_LIGHT_SHADOWS;i++){vDirectionalShadowCoord[i]=directionalShadowMatrix[i]*vec4(vP+uSun*.22,1.);}
      #pragma unroll_loop_end
      #endif
      gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
      fragmentShader: LEAF + CLEAR + `uniform vec2 uWindF;varying vec3 vP;varying float vFade;void main(){vec3 v=normalize(cameraPosition-vP),n=normalize(vN),gx=dFdx(vP),gy=dFdy(vP),cn=normalize(cross(gx,gy));cn*=cn.y<0.?-1.:1.;float sn,bh,top=smoothstep(-.05,.06,dot(cn,v));vec4 a=leaf(top,n,uWindF,sn,bh);if(a.a<.30||blocked(vP))discard;if(vFade<1.&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>=vFade)discard;
       if(sn>.02||vK.y>.5){vec3 r1=cross(gy,n),r2=cross(n,gx);float dt=dot(gx,r1);vec3 gr=sign(dt)*(dFdx(bh)*r1+dFdy(bh)*r2);n=normalize((abs(dt)+1e-9)*n-clamp(gr,-abs(dt)*1.6,abs(dt)*1.6)*(vK.y>.5&&vK.y<1.5?.8:1.));}
       float sh=leafShade(vP),ao=vK.x,wrap=mix(.80,.92,sn),nl=max(dot(n,uSun)*wrap+(1.-wrap),0.);vec3 alb=a.rgb;ao=mix(ao,min(1.,ao+.35),sn);
       vec3 L=alb*(uSunE*nl*sh*(.50+.50*ao)+ambient(mix(n,vec3(0.,1.,0.),sn*.35))*(.18+.82*ao)*mix(.70,1.,max(top,1.-sn)));float th=(1.-step(.5,vK.y))*(1.-sn);L+=alb*uSunE*vec3(.85,.95,.45)*pow(max(dot(-v,uSun),0.),4.)*.5*sh*th;L+=alb*uSunE*vec3(.05,.06,.075)*sn*sh;gl_FragColor=vec4(haze(L,vP),clamp((a.a-.30)*3.+.3,0.,1.));}` }));
    m.customDepthMaterial = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...un, uTime: U.uTime, uWind: U.uWind, uFocus: U.uFocus }, vertexShader: '#include <common>\nuniform float uTime;' + VTX + 'void main(){body();gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}', fragmentShader: '#include <common>\n#include <packing>\n' + LEAF + 'varying float vFade;void main(){float q,w;if(leaf(1.,vec3(0.,1.,0.),vec2(0.),q,w).a<.4||vFade<.5)discard;gl_FragColor=packDepthToRGBA(gl_FragCoord.z);}' });
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false; skipTight(m); scene.add(m); near.push({ g, A, D, m });
  });
  let last = V(1e9); trees.again = () => { last = V(1e9); for (let i = 0; i < n; i++) trees.up[i] = trees.y[i] + trees.h[i] - heightBase(trees.x[i], trees.z[i]); }; /* how far each one stands out of today's snow */ trees.focus = p => { U.uFocus.value.copy(p); oneWood?.(); if (Math.hypot(p.x - last.x, p.z - last.z) < 3) return; last = p.clone(); const c = near.map(() => 0), hits = []; trees.each(p.x, p.z, NEAR + 4, i => { hits.push([(trees.x[i] - p.x) ** 2 + (trees.z[i] - p.z) ** 2, i]); }); hits.sort((a, b) => a[0] - b[0]); hits.forEach(([dd, i]) => { // nearest first, so the ones behind are skipped
      if (buried(i)) return; const far2 = dd > MID * MID, k = trees.k[i] + (far2 ? 2 * KIND : trees.yaw[i] > .5 ? KIND : 0), w = near[k]; if (c[k] < 460) { w.A.array.set(at.subarray(i * 3, i * 3 + 3), c[k] * 3); w.D.array.set(dim.subarray(i * 3, i * 3 + 3), c[k]++ * 3); } }); near.forEach((w, k) => { w.g.instanceCount = c[k]; w.m.visible = c[k] > 0; w.A.needsUpdate = w.D.needsUpdate = true; }); };
  trees.resnap = () => snapshots(R, kinds); return trees;
}
/** Limb the trees that reach into a chairlift's path, and fell the few that stand in it, the way a lift crew keeps its line open.
 *  path: x, z, -, half the width to clear, and the lowest and highest point of a passing chair. */
export function limb(path) {
  const D = trees.dim.array, B = trees.brush, out = { limbed: 0, felled: 0 }; for (let i = 0; i < path.length; i += 2) { const [x, z, , half, y0, y1] = path[i]; trees.each(x, z, half + 8.6, t => {
    const h = trees.h[t], by = trees.y[t]; if (h < .1 || by + h < y0) return; const F = FORM[trees.k[t]], room = Math.hypot(trees.x[t] - x, trees.z[t] - z) - half, lo = (y0 - by) / h, hi = Math.min(1, (y1 - by) / h); let reach = .36;
    for (let k = 0; k <= 4; k++) { const v = lo + (hi - lo) * k / 4; if (v >= F.s) reach = Math.max(reach, F.f((v - F.s) / (1 - F.s)) * 1.25); }
    if (room < .3 + h * .015) { trees.h[t] = trees.r[t] = .01; out.felled++; } else if (trees.r[t] * reach > room) { trees.r[t] = room / reach; out.limbed++; } else return; D[t * 3] = trees.h[t]; D[t * 3 + 1] = trees.r[t]; }); }
  const low = new Map(); for (const [x, z, , half, y0] of path) if (y0 < heightBase(x, z) + 3) { const k = Math.floor(x / 8) + ',' + Math.floor(z / 8); (low.get(k) || low.set(k, []).get(k)).push([x, z, half, y0]); }
  for (let i = 0; i < B.x.length; i++) { const cx = Math.floor(B.x[i] / 8), cz = Math.floor(B.z[i] / 8); for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) for (const [x, z, half, y0] of low.get((cx + u) + ',' + (cz + v)) || []) if (Math.hypot(x - B.x[i], z - B.z[i]) < half + B.h[i] * .6 && heightBase(B.x[i], B.z[i]) + B.h[i] > y0 - .1) B.h[i] = 0; } // bushes too, where the chairs hang low
  return trees.line = out;
}
function outskirts(chunk) { // from the winter satellite picture: ten metres to a pixel, trees where it is dark
  const im = textures.mid.image, c = document.createElement('canvas'), R0 = 3900, S = 780, r = rng(9); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 1024 - S / 2, 1024 + 25.6 - S / 2, S, S, 0, 0, S, S); const d = g.getImageData(0, 0, S, S).data, step = 12.5, CS = 780;
  for (let cz = -R0 + 256; cz < R0 + 256; cz += CS) for (let cx = -R0; cx < R0; cx += CS) { const A = [], D = []; let lo = 1e9, hi = -1e9;
    for (let z = cz; z < cz + CS; z += step) for (let x = cx; x < cx + CS; x += step) { const X = x + r() * step, Z = z + r() * step; if (inside(X, Z, 3)) { r(); r(); continue; } const k = ((Math.min(S - 1, (Z - 256 + R0) / 10 | 0)) * S + Math.min(S - 1, (X + R0) / 10 | 0)) * 4, v = d[k + 1], blue = d[k + 2] > d[k] * 1.6; const p = blue ? 0 : clamp((205 - v) / 120); if (r() > p * .92) continue; const y = heightBase(X, Z) - .3, high = clamp((y - 2300) / 250), h = (11 + r() * 17) * (1 - high * .5); A.push(X, y, Z); D.push(h, h * (.15 + r() * .07), (r() < .7 ? 0 : r() < .5 ? 1 : 3) + r() * .999); lo = Math.min(lo, y); hi = Math.max(hi, y + h); }
    if (A.length) { chunk(new Float32Array(A), new Float32Array(D), cx + CS / 2, cz + CS / 2, lo, hi, CS / 2); trees.extra = (trees.extra || 0) + A.length / 3; } }
}
let oneWood = null;
/** Every far tree in one mesh, once the lift lines have been cut. Woods that lie side by side on the hill lie side by side in it, so what is in view comes in a few long stretches. */
function gatherWoods(scene, woods, far, farD) {
  const bits = v => { let r = 0; for (let i = 0; i < 6; i++) r |= (v >> i & 1) << 2 * i; return r; }, key = w => bits((w.cx + 5000) / 390 | 0) | bits((w.cz + 5000) / 390 | 0) << 1; woods.sort((a, b) => key(a) - key(b)); let n = 0; for (const w of woods) { w.i = n * 6; n += w.n; } const A = new Float32Array(n * 12), D = new Float32Array(n * 12), ix = new Uint32Array(n * 6); let k = 0;
  for (const w of woods) { for (let i = 0; i < w.n; i++, k++) { for (let c = 0; c < 4; c++) for (let q = 0; q < 3; q++) { A[k * 12 + c * 3 + q] = w.at[i * 3 + q]; D[k * 12 + c * 3 + q] = w.dim[i * 3 + q]; } const o = k * 6, v = k * 4; ix[o] = v; ix[o + 1] = v + 1; ix[o + 2] = v + 2; ix[o + 3] = v; ix[o + 4] = v + 2; ix[o + 5] = v + 3; } w.n *= 6; w.at = w.dim = null; }
  const g = new THREE.BufferGeometry(); g.setAttribute('at', new THREE.BufferAttribute(A, 3)); g.setAttribute('dim', new THREE.BufferAttribute(D, 3)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.boundingSphere = new THREE.Sphere(V(), 9000); const m = new THREE.Mesh(g, far); m.customDepthMaterial = farD; m.castShadow = m.receiveShadow = true; m.frustumCulled = m.matrixAutoUpdate = false; m.renderOrder = 1;
  stretches(m, (L, cam, sc) => { if (sc && sc.right < 20) return 0; const p = view(sc || cam); let n = 0; for (const w of woods) { if (sc && !w.mine || !within(p, w.cx, (w.lo + w.hi) / 2 + 1, w.cz, w.half, (w.hi - w.lo) / 2 + 1, w.half) || !sc && behind(w.cx, w.cz, w.half * 1.415, w.hi + 2)) continue; if (n && w.i - L[n - 2] - L[n - 1] < 3600) L[n - 1] = w.i + w.n - L[n - 2]; else { L[n++] = w.i; L[n++] = w.n; } } return n; });
  const first = m.onBeforeShadow; m.onBeforeShadow = (r, o, cam, sc) => { farD.uniforms.all.value = sc.right > 200 ? 1 : 0; farD.uniformsNeedUpdate = true; first(r, o, cam, sc); }; scene.add(m);
}
// The tightest shadow map only covers ten metres round the skier: trees are left to the wider two.
function skipTight(m) { m.onBeforeShadow = (r, o, c, sc) => { if (sc.right < 20 || sc.right > 200) { m.userData.n = m.geometry.instanceCount; m.geometry.instanceCount = 0; } }; m.onAfterShadow = (r, o, c, sc) => { if (sc.right < 20 || sc.right > 200) m.geometry.instanceCount = m.userData.n; }; }
trees.each = (x, z, r, f) => { const g = trees.gs, a = v => clamp(Math.floor((v + 1728) / g), 0, trees.gw - 1), b = v => clamp(Math.floor((v + 2048) / g), 0, trees.gh - 1); for (let j = b(z - r); j <= b(z + r); j++) for (let i = a(x - r); i <= a(x + r); i++) { const k = j * trees.gw + i; for (let q = trees.cnt[k]; q < trees.cnt[k + 1]; q++) { const t = trees.list[q]; if ((trees.x[t] - x) ** 2 + (trees.z[t] - z) ** 2 < r * r) f(t); } } };
/** Snow in the trees at the lodge and at the top of the hill, plaster on their windward side, and where the wind is from. */
/** The hollow round a trunk, in metres: deep loose snow never fills in under the branches. The ground is drawn with the same shape. */
trees.deep = .5; export const WELL = 1.15; const ease = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const wellR = h => .55 + Math.min(1.25, h * .055), wellD = t => (.35 + .5 * trees.yaw[t]) * trees.deep * ease(.12, 1.5, trees.up[t]); // the less of a tree shows, the shallower its hollow
/** A little tree the snow has covered: not drawn, no hollow round it and nothing to hit. */
export const buried = t => trees.small[t] && trees.up[t] < .12;
export const wellAt = (x, z) => { let d = 0; trees.each(x, z, 1.85, t => { if (trees.h[t] < 2) return; const r = Math.hypot(trees.x[t] - x, trees.z[t] - z) / wellR(trees.h[t]); if (r < 1) d = Math.max(d, wellD(t) * (1 - ease(.12, 1, r))); }); return d * WELL; };
export const leaves = () => uf.uB.value;
export const setLoad = (low, high, rime = 0, from = 225) => { uf.uLoad.value.set(low, high, rime, 0); const a = from * Math.PI / 180; uf.uWindF.value.set(Math.sin(a), -Math.cos(a)); trees.resnap?.(); };

let A, B, one, shot, blit;
function snapshots(R, kinds) { // twelve rows of eight views: every kind with the lodge's snow, then every kind with the summit's
  const w = VIEWS * TW, h = KIND * 2 * TH, o = { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
  if (!A) { A = new THREE.WebGLRenderTarget(w, h, o); B = new THREE.WebGLRenderTarget(w, h, o); A.texture.anisotropy = B.texture.anisotropy = 4; uf.uAt.value = A.texture; uf.uAn.value = B.texture; one = new THREE.WebGLRenderTarget(w, TH, { samples: 4 });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { t: { value: one.texture } }, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;uniform sampler2D t;void main(){gl_FragColor=texture2D(t,u);}' })); q.frustumCulled = false; blit = new THREE.Scene(); blit.add(q);
    shot = new THREE.Scene(); shot.g = kinds.map(g => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...uf, uRow: { value: g.userData.row }, uTint: { value: g.userData.bark }, mode: { value: 0 }, amt: { value: 0 } }, vertexShader: 'attribute vec4 k;attribute float yo;uniform float uRow,amt;varying vec3 vN,vO;varying vec2 vT;varying vec4 vK;varying float vL;void main(){vN=normal;vK=k;vL=k.y>.5&&k.y<1.5?amt:clamp(amt*1.12+(k.w-.5)*.42*smoothstep(0.,.2,amt)*(1.-amt*.5),0.,.93);' + cell + 'vec3 p=position;p.y+=yo;float u=uv.y*2.-1.;if(k.y<.5||k.y>1.5){p.y-=vL*k.z*k.z*.022;if(k.y>1.5)p.y+=vL*(1.-u*u)*.010*smoothstep(0.,.25,uv.x);}vO=p;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: LEAF + 'uniform float mode;uniform vec3 eyeAt;varying vec3 vO;void main(){vec3 cn=normalize(cross(dFdx(vO*vec3(1.,5.,1.)),dFdy(vO*vec3(1.,5.,1.))));cn*=cn.y<0.?-1.:1.;float sn,bh,top=smoothstep(-.10,.10,dot(cn,normalize(vec3(eyeAt.x,.16,eyeAt.z))));vec4 a=leaf(top,normalize(vN),vec2(0.),sn,bh);if(a.a<.3)discard;gl_FragColor=mode<.5?vec4(a.rgb*(.26+.74*min(1.,vK.x+sn*.3)),1.):vec4(normalize(mix(vN,vec3(0.,1.,0.),sn*.3))*.5+.5,1.);}' })); m.material.uniforms.eyeAt = { value: V() }; m.visible = false; shot.add(m); return m; }); }
  const cam = new THREE.OrthographicCamera(-WIDE, WIDE, 1.04, -.02, -9, 9), old = R.getRenderTarget(), ca = R.getClearAlpha(), cc = R.getClearColor(C(0)).clone(), ac = R.autoClear, sh = R.shadowMap.autoUpdate; R.autoClear = false; R.shadowMap.autoUpdate = false;
  for (const [t, mode, col] of [[A, 0, 0x10201a], [B, 1, 0x80ff80]]) for (let row = 0; row < KIND * 2; row++) { const k = row % KIND, amt = row < KIND ? uf.uLoad.value.x : uf.uLoad.value.y; R.setRenderTarget(one); R.setClearColor(col, 0); one.scissorTest = false; one.viewport.set(0, 0, w, TH); R.setRenderTarget(one); R.clear();
    shot.g.forEach((m, i) => { m.visible = i === k; const u = m.material.uniforms; u.mode.value = mode; u.amt.value = amt; }); for (let v = 0; v < VIEWS; v++) { const a = v / VIEWS * 6.28318; cam.position.set(Math.cos(a) * 4, 0, Math.sin(a) * 4); cam.up.set(0, 1, 0); cam.lookAt(0, 0, 0); shot.g[k].material.uniforms.eyeAt.value.set(Math.cos(a), 0, Math.sin(a)); one.viewport.set(v * TW, 0, TW, TH); one.scissor.set(v * TW, 0, TW, TH); one.scissorTest = true; R.setRenderTarget(one); R.render(shot, cam); }
    one.scissorTest = false; one.viewport.set(0, 0, w, TH); t.viewport.set(0, row * TH, w, TH); t.scissor.set(0, row * TH, w, TH); t.scissorTest = true; const gm = t.texture.generateMipmaps; t.texture.generateMipmaps = row === KIND * 2 - 1; R.setRenderTarget(t); R.render(blit, cam); t.texture.generateMipmaps = gm; }
  R.autoClear = ac; R.shadowMap.autoUpdate = sh; R.setRenderTarget(old); R.setClearColor(cc, ca);
}
