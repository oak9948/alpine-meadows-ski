// Every tree the laser survey found, at its own height and width. Close ones are built bough by bough;
// the rest are pictures of those same trees, taken from eight sides when the game loads.
import { THREE, V, C, clamp, rng, bytes, image, tex, U, raw } from './core.js';
import { heightBase, inside, textures } from './terrain.js';
const NEAR = 66, BAND = 5, CH = 192, KIND = 6, VIEWS = 8, TW = 160, TH = 320, WIDE = 1.3; // tile covers +-WIDE crown radii, and 1.06 heights
export const trees = { count: 0 };
export const eye = { value: V(0, -1e4, 0) };
const CLEAR = 'uniform vec3 uMe;bool blocked(vec3 p){vec3 a=cameraPosition,d=uMe-a;float l=length(d);if(distance(p,a)<1.6)return true;if(l>12.)return false;float t=clamp(dot(p-a,d)/(l*l),0.,1.);return t<.93&&distance(p,a+d*t)<1.15&&fract(52.9829189*fract(dot(floor(gl_FragCoord.xy*.5),vec2(.06711056,.00583715))))>.22;}';
const uf = { uMe: eye, uB: { value: null }, uBark: { value: null }, uLoad: { value: .35 }, uAt: { value: null }, uAn: { value: null } };

export async function load(onByte) {
  const [b, im, bk] = await Promise.all([bytes('data/trees.bin', onByte), image('tex/bough.webp', onByte), image('tex/bark.webp', onByte)]);
  const n = trees.count = new DataView(b.buffer, b.byteOffset).getUint32(0, true), p = k => b.subarray(4 + k * n, 4 + (k + 1) * n), [x0, x1, z0, z1, h, r, k] = [0, 1, 2, 3, 4, 5, 6].map(p);
  const X = new Float32Array(n), Z = new Float32Array(n), key = new Uint32Array(n), rn = rng(77);
  for (let i = 0; i < n; i++) { X[i] = (x0[i] | x1[i] << 8) * .0625 - 1728; Z[i] = (z0[i] | z1[i] << 8) * .0725 - 2048; key[i] = Math.floor((Z[i] + 2048) / CH) * 18 + Math.floor((X[i] + 1728) / CH); }
  const o = Uint32Array.from({ length: n }, (_, i) => i).sort((a, c) => key[a] - key[c]); trees.x = new Float32Array(n); trees.z = new Float32Array(n); trees.h = new Float32Array(n); trees.r = new Float32Array(n); trees.k = new Uint8Array(n); trees.key = new Uint32Array(n); trees.yaw = new Float32Array(n);
  o.forEach((s, i) => { trees.x[i] = X[s]; trees.z[i] = Z[s]; trees.h[i] = h[s] / 4; trees.r[i] = Math.min(r[s] / 16, h[s] / 4 * .3 + .7); trees.k[i] = k[s]; trees.key[i] = key[s]; trees.yaw[i] = rn(); });
  uf.uB.value = tex(im, { srgb: true, repeat: false, aniso: 8 }); uf.uBark.value = tex(bk, { srgb: true });
}

// ---------- building one tree ----------
const FORM = [ // where boughs start, tiers, boughs per tier, reach by height, droop, picture row, bark tint
  { s: .09, t: 24, b: 7, f: y => .10 + .92 * (1 - y) ** .82, d: .34, row: 0, bark: '#6d5a4e', w: .72 },
  { s: .06, t: 23, b: 7, f: y => .09 + .95 * (1 - y) ** .95, d: .55, row: 0, bark: '#665d57', w: .72 },
  { s: .30, t: 17, b: 6, f: y => .26 + .76 * Math.sin(Math.min(1, (1 - y) * 1.65 + .10) * 1.9), d: .12, row: 1, bark: '#8a604a', w: .80 },
  { s: .22, t: 19, b: 6, f: y => .18 + .82 * (1 - y) ** .62, d: .24, row: 1, bark: '#76685c', w: .8 },
  { s: .07, t: 12, b: 7, f: y => .42 + .62 * Math.sin(Math.min(1, (1 - y) * 1.4 + .2) * 1.8), d: -.05, row: 1, bark: '#8b8178', w: .9 },
  { s: .3, t: 7, b: 3, f: y => .75 * (1 - y) + .15, d: .05, row: -1, bark: '#a39a90', w: 0 }];
function build(kind, seed, lite) {
  const F = FORM[kind], r = rng(seed), P = [], N = [], T = [], K = [], ix = []; // K: shade, bough 0 / bark 1, sway, snow chance
  const vert = (p, n, u, v, a, b, s, q) => { P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); T.push(u, v); K.push(a, b, s, q); return P.length / 3 - 1; };
  const lean = kind === 4 ? .55 : kind === 1 ? .10 : .03, la = kind === 4 ? .9 : r() * 6.28, axis = y => { const q = y * y * lean * (kind === 1 ? Math.max(0, y - .7) * 9 : 1); return V(Math.cos(la) * q, y * (kind === 4 ? .94 : 1), Math.sin(la) * q); };
  const rings = 6, seg = 6; for (let j = 0; j <= rings; j++) { const y = j / rings, c = axis(y * .985), rad = (.060 * (1 - y) ** .75 + .006) * (j ? 1 : 1.35); for (let i = 0; i <= seg; i++) { const a = i / seg * 6.2832; vert(V(c.x + Math.cos(a) * rad, c.y - (j ? 0 : .02), c.z + Math.sin(a) * rad), V(Math.cos(a), .1, Math.sin(a)), i / seg * 2, y * 9, .35 + .5 * y, 1, y * .15, 0); } }
  for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  for (let t = 0; t < F.t; t++) {
    const y0 = F.s + (1 - F.s) * ((t + r() * .5) / F.t) ** .92, off = r() * 6.28, nb = Math.max(3, Math.round(F.b * (1 - .35 * y0) + r() * .8));
    for (let i = 0; i < nb; i++) {
      if (F.row >= 0 && r() < (F.row ? .10 : .03)) continue; const y = Math.min(.985, y0 + (r() - .5) * .05), a = off + (i + (r() - .5) * .55) / nb * 6.2832, L = F.f((y - F.s) / (1 - F.s)) * (.78 + r() * .4) * (F.row === 1 ? .8 + r() * .35 : 1), c = axis(y), dir = V(Math.cos(a), 0, Math.sin(a)), side = V(-Math.sin(a), 0, Math.cos(a)), dr = F.d * (1.15 - y * .7) * (.7 + r() * .6), rise = .22 * L * (.34), sn = r();
      if (F.row < 0) { const e = V(c.x + dir.x * L, c.y + .06 * r(), c.z + dir.z * L), q = .012; for (const s of [side, Y1]) { const w = vert(c.clone().addScaledVector(s, q), dir, 0, 0, .7, 1, .2, 0); vert(c.clone().addScaledVector(s, -q), dir, .3, 0, .7, 1, .2, 0); vert(e, dir, .1, 3, .8, 1, .4, 0); ix.push(w, w + 1, w + 2, w, w + 2, w + 1); } continue; }
      for (let card = 0; card < (lite ? 1 : 2); card++) { // two crossed cards per bough, bending down toward the tip
        const roll = (card ? 1 : -1) * (.36 + r() * .40) * (lite && i & 1 ? -1 : 1), W = L * F.w * .5 * (card ? .85 : lite ? 1.12 : 1), rows = lite ? 3 : 4, first = P.length / 3, S = side.clone().multiplyScalar(Math.cos(roll)).add(V(0, Math.sin(roll) * .32, 0));
        for (let q = 0; q < rows; q++) { const f = q / (rows - 1), o = V(c.x + dir.x * L * f, c.y + (rise * f - dr * f * f * L * .5) * .55, c.z + dir.z * L * f); for (const s of [-1, 1]) { const p = o.clone().addScaledVector(S, s * W * (.8 + .2 * f)); const cn = V().crossVectors(dir, S).normalize(); if (cn.y < 0) cn.negate(); const n = V(p.x * .8, .30 + .25 * f, p.z * .8).normalize().addScaledVector(cn, .75).normalize(); vert(p, n, f * .98 + .01, .5 + s * .49, (.16 + .84 * f ** .8) * (.60 + .40 * y), 0, .25 + f * .75, sn); } }
        for (let q = 0; q < rows - 1; q++) { const b = first + q * 2; ix.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
      }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('k', new THREE.Float32BufferAttribute(K, 4)); g.setIndex(ix); g.userData = { row: Math.max(0, F.row), bark: C(F.bark) }; return g;
}
const Y1 = V(0, 1, 0);
const PLACE = `attribute vec3 at;attribute vec3 dim;attribute vec4 k;uniform float uLoad,uWind,uRow;varying vec3 vN;varying vec2 vT;varying vec4 vK;
vec3 spin(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);}`;
const LEAF = `uniform sampler2D uB,uBark;uniform vec3 uTint;varying vec3 vN;varying vec2 vT;varying vec4 vK;
vec4 leaf(){if(vK.y>.5){vec3 b=mix(vec3(.10),texture2D(uBark,vT).rgb*uTint*1.35,.8);return vec4(b,1.);}return texture2D(uB,vT);}`;
const cell = 'vT=k.y>.5?uv:vec2((clamp(uv.x,.004,.996)+step(k.w,uLoad))*.5,(clamp(uv.y,.004,.996)+uRow)*.5);';

export function plant(R, scene) {
  const n = trees.count; trees.y = new Float32Array(n); const at = new Float32Array(n * 3), dim = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const y = trees.y[i] = heightBase(trees.x[i], trees.z[i]) - .12; at.set([trees.x[i], y, trees.z[i]], i * 3); dim.set([trees.h[i], trees.r[i], trees.k[i] + trees.yaw[i] * .999], i * 3); }
  trees.at = new THREE.InstancedBufferAttribute(at, 3); trees.dim = new THREE.InstancedBufferAttribute(dim, 3);
  // small lookup grid for skis and boughs
  const GS = trees.gs = 12, gw = trees.gw = Math.ceil(3456 / GS), gh = Math.ceil(4608 / GS), cnt = new Uint32Array(gw * gh + 1), ci = new Uint32Array(n); for (let i = 0; i < n; i++) cnt[(ci[i] = Math.floor((trees.z[i] + 2048) / GS) * gw + Math.floor((trees.x[i] + 1728) / GS)) + 1]++; for (let i = 0; i < gw * gh; i++) cnt[i + 1] += cnt[i]; const fill = cnt.slice(), list = new Uint32Array(n); for (let i = 0; i < n; i++) list[fill[ci[i]]++] = i; trees.cnt = cnt; trees.list = list; trees.gh = gh;
  const kinds = Array.from({ length: KIND }, (_, k) => build(k, 31 + k * 7)), alt = Array.from({ length: KIND }, (_, k) => build(k, 131 + k * 11));
  snapshots(R, kinds);
  // ---- far: one upright picture each, turned to face the camera ----
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]);
  const FV = `attribute vec3 at;attribute vec3 dim;uniform vec3 uFocus;varying vec2 vA,vB;varying float vF,vYaw,vH;varying vec3 vP;uniform float uTime2;
    void tile(float kind,float v,vec2 q,out vec2 o){v=mod(v,${VIEWS}.);o=vec2((v+.5+q.x*.49)/${VIEWS}.,(kind+.012+q.y*.976)/${KIND}.);}`;
  const far = raw({ side: THREE.DoubleSide, alphaToCoverage: true, uniforms: { ...uf }, vertexShader: FV + `varying float vFade;
    void main(){float kind=floor(dim.z),yaw=fract(dim.z)*6.28318;vec3 c=cameraPosition-at;float d=length(c.xz);vFade=smoothstep(${(NEAR - BAND).toFixed(1)},${NEAR.toFixed(1)},distance(at,uFocus));vec2 f=c.xz/max(d,.01);vec3 r=vec3(f.y,0.,-f.x);float st=clamp(abs(c.y)/length(c)*1.15-.25,0.,.62);vec3 up=normalize(vec3(0.,1.,0.)+vec3(-f.x,0.,-f.y)*sign(c.y)*st);
     vP=at+r*position.x*dim.y*${WIDE}+up*(position.y*1.06-.02)*dim.x;float a=(atan(f.y,f.x)+yaw)/6.28318*${VIEWS}.;float v=floor(a);vF=smoothstep(.25,.75,a-v);tile(kind,v,position.xy,vA);tile(kind,v+1.,position.xy,vB);vYaw=yaw;vH=position.y;if(vFade<=0.)vP=vec3(0.,-9e3,0.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
    fragmentShader: `uniform sampler2D uAt,uAn;varying vec2 vA,vB;varying float vF,vYaw,vH,vFade;varying vec3 vP;
    void main(){float dist=distance(cameraPosition,vP);vec4 a=dist<520.?mix(texture2D(uAt,vA),texture2D(uAt,vB),vF):texture2D(uAt,vF<.5?vA:vB);float al=a.a*(1.+clamp(dist-250.,0.,1500.)/2400.);if(al<.30)discard;if(vFade<1.&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<1.-vFade)discard; // the pixels the close-up tree leaves out
     vec3 n=(dist<520.?mix(texture2D(uAn,vA),texture2D(uAn,vB),vF):texture2D(uAn,vF<.5?vA:vB)).rgb*2.-1.;float c=cos(vYaw),s=sin(vYaw);n=normalize(vec3(c*n.x+s*n.z,n.y,-s*n.x+c*n.z));vec3 alb=a.rgb/max(a.a,.05);
     vec4 b=baked(vP.xz),b2=baked(vP.xz+uSun.xz*3.5);float sh=b.r*mix(b2.g,1.,smoothstep(.15,.75,vH)),nl=max(dot(n,uSun)*.86+.14,0.);
     vec3 L=alb*(uSunE*nl*sh+ambient(n)*(.50+.50*vH));vec3 v=normalize(cameraPosition-vP);L+=alb*uSunE*vec3(.5,.6,.25)*pow(max(dot(-v,uSun),0.),3.)*.35*sh*(1.-smoothstep(.2,.6,alb.g));gl_FragColor=vec4(haze(L,vP),clamp((al-.30)*3.2+.25,0.,1.));}` });
  const farD = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...uf, uSun: U.uSun, uFocus: U.uFocus, all: { value: 0 } }, vertexShader: '#include <common>\nuniform vec3 uSun;uniform float all;' + FV + `void main(){float kind=floor(dim.z),yaw=fract(dim.z)*6.28318;vec2 f=normalize(uSun.xz);vec3 r=vec3(f.y,0.,-f.x);vP=at+r*position.x*dim.y*${WIDE}+vec3(0.,(position.y*1.06-.02)*dim.x,0.);float a=(atan(f.y,f.x)+yaw)/6.28318*${VIEWS}.;tile(kind,floor(a+.5),position.xy,vA);if(all<.5&&distance(at,uFocus)<${(NEAR - BAND / 2).toFixed(1)})vP=vec3(0.,-9e3,0.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
    fragmentShader: '#include <common>\n#include <packing>\nuniform sampler2D uAt;varying vec2 vA;void main(){if(texture2D(uAt,vA).a<.42)discard;gl_FragColor=packDepthToRGBA(gl_FragCoord.z);}' });
  const chunk = (at, dim, cx, cz, lo, hi, half) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', q.attributes.position); g.setIndex(q.index); g.setAttribute('at', new THREE.InstancedBufferAttribute(at, 3)); g.setAttribute('dim', new THREE.InstancedBufferAttribute(dim, 3)); g.instanceCount = at.length / 3; g.boundingSphere = new THREE.Sphere(V(cx, (lo + hi) / 2, cz), Math.hypot(half * 1.48, (hi - lo) / 2)); const m = new THREE.Mesh(g, far); m.matrixAutoUpdate = false; m.renderOrder = 1; scene.add(m); return m; };
  outskirts(chunk);
  for (let i = 0; i < n;) { let j = i; const key = trees.key[i]; let lo = 1e9, hi = -1e9; while (j < n && trees.key[j] === key) { lo = Math.min(lo, trees.y[j]); hi = Math.max(hi, trees.y[j] + trees.h[j]); j++; }
    const m = chunk(at.subarray(i * 3, j * 3), dim.subarray(i * 3, j * 3), (key % 18 + .5) * CH - 1728, (Math.floor(key / 18) + .5) * CH - 2048, lo, hi, CH / 2); m.customDepthMaterial = farD; m.castShadow = m.receiveShadow = true; skipTight(m); i = j; }
  // ---- near: the real thing ----
  const near = [], MID = 32, lite = Array.from({ length: KIND }, (_, k) => build(k, 31 + k * 7, 1)); kinds.concat(alt, lite).forEach((g0, i) => {
    const g = new THREE.InstancedBufferGeometry(); for (const a of ['position', 'normal', 'uv', 'k']) g.setAttribute(a, g0.attributes[a]); g.setIndex(g0.index); const A = new THREE.InstancedBufferAttribute(new Float32Array(460 * 3), 3), D = new THREE.InstancedBufferAttribute(new Float32Array(460 * 3), 3); A.setUsage(THREE.DynamicDrawUsage); D.setUsage(THREE.DynamicDrawUsage); g.setAttribute('at', A); g.setAttribute('dim', D); g.instanceCount = 0;
    const un = { ...uf, uRow: { value: g0.userData.row }, uTint: { value: g0.userData.bark } }, VTX = PLACE + `uniform vec3 uFocus;varying vec3 vP;varying float vFade;
      void body(){float yaw=fract(dim.z)*6.28318;vec3 p=vec3(position.x*dim.y,position.y*dim.x,position.z*dim.y);p=spin(p,yaw);vec3 w=at+p;float s=k.z*(.4+.6*position.y)*uWind;w.xz+=vec2(sin(uTime*1.7+at.x*.31+position.y*4.),cos(uTime*1.3+at.z*.27+k.w*6.))*s*.045+vec2(.9,.35)*s*(.03+.03*sin(uTime*.7+at.x*.05));vP=w;vN=spin(normal,yaw);${cell}vK=k;vFade=1.-smoothstep(${(NEAR - BAND).toFixed(1)},${NEAR.toFixed(1)},distance(at,uFocus));}`;
    const m = new THREE.Mesh(g, raw({ side: THREE.DoubleSide, alphaToCoverage: true, uniforms: un, vertexShader: VTX.replace('attribute vec3 at', 'uniform float uTime;uniform vec3 uSun;attribute vec3 at') + `void main(){body();
      #if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
      #pragma unroll_loop_start
      for(int i=0;i<NUM_DIR_LIGHT_SHADOWS;i++){vDirectionalShadowCoord[i]=directionalShadowMatrix[i]*vec4(vP+uSun*.22,1.);}
      #pragma unroll_loop_end
      #endif
      gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
      fragmentShader: LEAF + CLEAR + `varying vec3 vP;varying float vFade;void main(){vec4 a=leaf();if(a.a<.28||blocked(vP))discard;if(vFade<1.&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>=vFade)discard;vec3 n=normalize(vN),v=normalize(cameraPosition-vP);float sh=sunShade(vP),nl=max(dot(n,uSun)*.80+.20,0.),ao=vK.x;vec3 alb=a.rgb;
       vec3 L=alb*(uSunE*nl*sh*(.55+.45*ao)+ambient(n)*(.22+.78*ao));float th=(1.-vK.y)*(1.-smoothstep(.25,.6,alb.g));L+=alb*uSunE*vec3(.85,.95,.55)*pow(max(dot(-v,uSun),0.),4.)*.45*sh*th;gl_FragColor=vec4(haze(L,vP),clamp((a.a-.28)*3.+.3,0.,1.));}` }));
    m.customDepthMaterial = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...un, uTime: U.uTime, uWind: U.uWind, uFocus: U.uFocus }, vertexShader: '#include <common>\nuniform float uTime;' + VTX + 'void main(){body();gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}', fragmentShader: '#include <common>\n#include <packing>\n' + LEAF + 'varying float vFade;void main(){if(leaf().a<.4||vFade<.5)discard;gl_FragColor=packDepthToRGBA(gl_FragCoord.z);}' });
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false; skipTight(m, 1); scene.add(m); near.push({ g, A, D, m });
  });
  let last = V(1e9); trees.focus = p => { U.uFocus.value.copy(p); if (Math.hypot(p.x - last.x, p.z - last.z) < 3) return; last = p.clone(); const c = near.map(() => 0); trees.each(p.x, p.z, NEAR + 4, i => { const far2 = (trees.x[i] - p.x) ** 2 + (trees.z[i] - p.z) ** 2 > MID * MID, k = trees.k[i] + (far2 ? 2 * KIND : trees.yaw[i] > .5 ? KIND : 0), w = near[k]; if (c[k] < 460) { w.A.array.set(at.subarray(i * 3, i * 3 + 3), c[k] * 3); w.D.array.set(dim.subarray(i * 3, i * 3 + 3), c[k]++ * 3); } }); near.forEach((w, k) => { w.g.instanceCount = c[k]; w.m.visible = c[k] > 0; w.A.needsUpdate = w.D.needsUpdate = true; }); };
  trees.resnap = () => snapshots(R, kinds); return trees;
}
function outskirts(chunk) { // from the winter satellite picture: ten metres to a pixel, trees where it is dark
  const im = textures.mid.image, c = document.createElement('canvas'), R0 = 3900, S = 780, r = rng(9); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 1024 - S / 2, 1024 + 25.6 - S / 2, S, S, 0, 0, S, S); const d = g.getImageData(0, 0, S, S).data, step = 12.5, CS = 390;
  for (let cz = -R0 + 256; cz < R0 + 256; cz += CS) for (let cx = -R0; cx < R0; cx += CS) { const A = [], D = []; let lo = 1e9, hi = -1e9;
    for (let z = cz; z < cz + CS; z += step) for (let x = cx; x < cx + CS; x += step) { const X = x + r() * step, Z = z + r() * step; if (inside(X, Z, 3)) { r(); r(); continue; } const k = ((Math.min(S - 1, (Z - 256 + R0) / 10 | 0)) * S + Math.min(S - 1, (X + R0) / 10 | 0)) * 4, v = d[k + 1], blue = d[k + 2] > d[k] * 1.6; const p = blue ? 0 : clamp((205 - v) / 120); if (r() > p * .92) continue; const y = heightBase(X, Z) - .3, high = clamp((y - 2300) / 250), h = (11 + r() * 17) * (1 - high * .5); A.push(X, y, Z); D.push(h, h * (.15 + r() * .07), (r() < .7 ? 0 : r() < .5 ? 1 : 3) + r() * .999); lo = Math.min(lo, y); hi = Math.max(hi, y + h); }
    if (A.length) { chunk(new Float32Array(A), new Float32Array(D), cx + CS / 2, cz + CS / 2, lo, hi, CS / 2); trees.extra = (trees.extra || 0) + A.length / 3; } }
}
// The tightest shadow map only covers ten metres round the skier: trees are left to the wider two.
function skipTight(m, near) { m.onBeforeShadow = (r, o, c, sc) => { const wide = sc.right > 200; if (!near) { const u = m.customDepthMaterial; u.uniforms.all.value = wide ? 1 : 0; u.uniformsNeedUpdate = true; } if (sc.right < 20 || (near && wide)) { m.userData.n = m.geometry.instanceCount; m.geometry.instanceCount = 0; } }; m.onAfterShadow = (r, o, c, sc) => { if (sc.right < 20 || (near && sc.right > 200)) m.geometry.instanceCount = m.userData.n; }; }
trees.each = (x, z, r, f) => { const g = trees.gs, a = v => clamp(Math.floor((v + 1728) / g), 0, trees.gw - 1), b = v => clamp(Math.floor((v + 2048) / g), 0, trees.gh - 1); for (let j = b(z - r); j <= b(z + r); j++) for (let i = a(x - r); i <= a(x + r); i++) { const k = j * trees.gw + i; for (let q = trees.cnt[k]; q < trees.cnt[k + 1]; q++) { const t = trees.list[q]; if ((trees.x[t] - x) ** 2 + (trees.z[t] - z) ** 2 < r * r) f(t); } } };
export const setLoad = v => { uf.uLoad.value = v; trees.resnap?.(); };

let A, B, shot;
function snapshots(R, kinds) {
  const w = VIEWS * TW, h = KIND * TH, o = { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, samples: 4 };
  if (!A) { A = new THREE.WebGLRenderTarget(w, h, o); B = new THREE.WebGLRenderTarget(w, h, o); A.texture.anisotropy = B.texture.anisotropy = 4; uf.uAt.value = A.texture; uf.uAn.value = B.texture;
    shot = new THREE.Scene(); shot.g = kinds.map((g, i) => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...uf, uRow: { value: g.userData.row }, uTint: { value: g.userData.bark }, mode: { value: 0 } }, vertexShader: 'attribute vec4 k;uniform float uLoad,uRow;varying vec3 vN;varying vec2 vT;varying vec4 vK;void main(){vN=normal;vK=k;' + cell + 'gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: LEAF + 'uniform float mode;void main(){vec4 a=leaf();if(a.a<.3)discard;gl_FragColor=mode<.5?vec4(a.rgb*(.30+.70*vK.x),1.):vec4(normalize(vN)*.5+.5,1.);}' })); m.visible = false; shot.add(m); return m; }); }
  const cam = new THREE.OrthographicCamera(-WIDE, WIDE, 1.04, -.02, -9, 9), old = R.getRenderTarget(), ca = R.getClearAlpha(), cc = R.getClearColor(C(0)).clone(), ac = R.autoClear; R.autoClear = false;
  for (const [t, mode, col] of [[A, 0, 0x10201a], [B, 1, 0x80ff80]]) { R.setRenderTarget(t); R.setClearColor(col, 0); t.scissorTest = false; t.viewport.set(0, 0, w, h); R.setRenderTarget(t); R.clear();
    for (let k = 0; k < KIND; k++) { shot.g.forEach((m, i) => { m.visible = i === k; m.material.uniforms.mode.value = mode; }); for (let v = 0; v < VIEWS; v++) { const a = v / VIEWS * 6.28318; cam.position.set(Math.cos(a) * 4, 0, Math.sin(a) * 4); cam.up.set(0, 1, 0); cam.lookAt(0, 0, 0); t.viewport.set(v * TW, k * TH, TW, TH); t.scissor.set(v * TW, k * TH, TW, TH); t.scissorTest = true; R.setRenderTarget(t); R.render(shot, cam); } } t.scissorTest = false; t.viewport.set(0, 0, w, h); }
  R.autoClear = ac; R.setRenderTarget(old); R.setClearColor(cc, ca);
}
