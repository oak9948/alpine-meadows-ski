// Bare willow stems and low evergreen brush, each where the laser survey saw it. Snow buries them as it deepens.
import { THREE, V, U, rng, raw } from './core.js';
import { groundAt, heightBase } from './terrain.js';
import { trees } from './forest.js';
const REACH = 78, MAX = 850, CELL = 16; let B, set = [], last = V(1e9), cnt, list; const gw = 216, gh = 288;
function willow(seed) { // a clump of thin stems, leaning out from the root
  const r = rng(seed), P = [], N = [], T = [], ix = [], tube = (a, b, r0, r1, t0, t1) => { const d = V().subVectors(b, a).normalize(), x = V().crossVectors(d, Math.abs(d.y) > .9 ? V(1, 0, 0) : V(0, 1, 0)).normalize(), z = V().crossVectors(d, x), k = P.length / 3; for (const [c, q, t] of [[a, r0, t0], [b, r1, t1]]) for (let i = 0; i < 3; i++) { const an = i / 3 * 6.283, n = V().addScaledVector(x, Math.cos(an)).addScaledVector(z, Math.sin(an)); P.push(c.x + n.x * q, c.y + n.y * q, c.z + n.z * q); N.push(n.x, n.y, n.z); T.push(t, 0, 0); } for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; ix.push(k + i, k + 3 + i, k + j, k + j, k + 3 + i, k + 3 + j); } };
  for (let s = 0; s < 20; s++) { const a = r() * 6.283, out = .12 + .55 * r() ** .8, h = .62 + .42 * r(), p = [V(Math.cos(a) * .05, -.02, Math.sin(a) * .05)]; for (let k = 1; k <= 3; k++) { const f = k / 3; p.push(V(Math.cos(a) * (.05 + out * f ** 1.3) + (r() - .5) * .07, h * f ** .86, Math.sin(a) * (.05 + out * f ** 1.3) + (r() - .5) * .07)); } for (let k = 0; k < 3; k++) { tube(p[k], p[k + 1], .0105 * (1 - k * .28), .0105 * (.72 - k * .28), k / 3, (k + 1) / 3); if (k) for (let q = 0; q < 2; q++) { const c = p[k].clone().lerp(p[k + 1], r()), b2 = r() * 6.283, l = .10 + .16 * r(); tube(c, c.clone().add(V(Math.cos(b2) * l * .55, l, Math.sin(b2) * l * .55)), .0042, .0016, .7, 1); } } }
  return pack(P, N, T, ix);
}
function scrub(seed) { // a low dome of leafy sprays, cut from the same picture as the fir boughs
  const r = rng(seed), P = [], N = [], T = [], ix = []; for (let i = 0; i < 34; i++) { const a = i * 2.4 + r(), e = r() ** .7 * 1.25, d = V(Math.cos(a) * Math.cos(e), Math.sin(e) * .9, Math.sin(a) * Math.cos(e)), s = V(-Math.sin(a), 0, Math.cos(a)), L = .52 + .22 * r(), W = .17 + .08 * r(), o = V(Math.cos(a) * .12, .10 + .25 * r(), Math.sin(a) * .12), k = P.length / 3; for (let q = 0; q < 3; q++) for (const u of [-1, 1]) { const f = q / 2, p = o.clone().addScaledVector(d, L * f).addScaledVector(s, u * W); p.y -= f * f * .10; P.push(p.x, Math.max(-.02, p.y), p.z); const n = d.clone().multiplyScalar(.6).add(V(0, .8, 0)).normalize(); N.push(n.x, n.y, n.z); T.push(f * .96 + .02, .5 + u * .44, 1); } ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3, k + 2, k + 4, k + 3, k + 3, k + 4, k + 5); }
  return pack(P, N, T, ix);
}
const pack = (P, N, T, ix) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('t', new THREE.Float32BufferAttribute(T, 3)); g.setIndex(ix); return g; };
export function sow(scene, leaves) {
  B = trees.brush; const n = B.x.length; B.y = new Float32Array(n); for (let i = 0; i < n; i++) B.y[i] = groundAt(B.x[i], B.z[i]) - .03; const ci = new Uint32Array(n); cnt = new Uint32Array(gw * gh + 1); for (let i = 0; i < n; i++) cnt[(ci[i] = Math.floor((B.z[i] + 2048) / CELL) * gw + Math.floor((B.x[i] + 1728) / CELL)) + 1]++; for (let i = 0; i < gw * gh; i++) cnt[i + 1] += cnt[i]; const f = cnt.slice(); list = new Uint32Array(n); for (let i = 0; i < n; i++) list[f[ci[i]]++] = i;
  for (const [k, g] of [willow(3), willow(8), scrub(5), scrub(12)].entries()) { const at = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), q = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2); at.setUsage(THREE.DynamicDrawUsage); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute('at', at); g.setAttribute('q', q); g.instanceCount = 0;
    const m = new THREE.Mesh(g, raw({ side: THREE.DoubleSide, alphaToCoverage: true, uniforms: { uB: { value: leaves }, uDust: Brush.dust }, vertexShader: `attribute vec3 t;attribute vec4 at;attribute vec2 q;uniform vec3 uFocus;uniform float uTime,uWind;varying vec3 vP,vN,vT;varying float vR,vF;
      void main(){float a=q.x*6.283,c=cos(a),s=sin(a);vec3 p=position*vec3(q.y,at.w,q.y);p=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);p.xz+=sin(uTime*vec2(2.1,1.7)+at.xz)*.018*uWind*position.y*at.w;vP=at.xyz+p;vN=normalize(vec3(c*normal.x+s*normal.z,normal.y,-s*normal.x+c*normal.z));vT=t;vR=q.x;vF=1.-smoothstep(${REACH - 14}.,${REACH}.,distance(at.xz,uFocus.xz));
      #if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
      #pragma unroll_loop_start
      for(int i=0;i<NUM_DIR_LIGHT_SHADOWS;i++){vDirectionalShadowCoord[i]=directionalShadowMatrix[i]*vec4(vP,1.);}
      #pragma unroll_loop_end
      #endif
      gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
      fragmentShader: `uniform sampler2D uB;uniform float uDust;varying vec3 vP,vN,vT;varying float vR,vF;void main(){float al=1.;vec3 c;if(vT.z>.5){vec4 b=texture2D(uB,vec2(vT.x*.5,vT.y));al=b.a;c=b.rgb*mix(vec3(1.5,1.35,1.0),vec3(1.2,1.4,.95),fract(vR*7.))*1.15;}else c=mix(vec3(.085,.055,.042),mix(vec3(.24,.10,.052),vec3(.30,.20,.085),fract(vR*5.)),vT.x);if(al<.35||fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>vF)discard;
      vec3 n=normalize(vN);if(!gl_FrontFacing&&vT.z<.5)n=-n;float w=smoothstep(.95-uDust*.6,1.15-uDust*.45,n.y+fract(sin(dot(floor(vP*19.),vec3(12.9,78.2,37.7)))*43758.5)*.5);c=mix(c,vec3(.88,.91,.95),w);float nl=max(dot(n,uSun)*.8+.2,0.);gl_FragColor=vec4(haze(c*(uSunE*nl*sunShade(vP)+ambient(n)*.8),vP),clamp((al-.35)*3.+.35,0.,1.));}` })); m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); set.push({ g, at, q, m, k }); }
}
export const Brush = { dust: { value: 0 }, again() { last.set(1e9, 0, 0); } };
/** Gather the bushes round the camera that still show above the snow. */
export function focus(p) {
  if (!B || Math.hypot(p.x - last.x, p.z - last.z) < 5) return; last.copy(p); const c = [0, 0, 0, 0], ci = Math.floor((p.x + 1728) / CELL), cj = Math.floor((p.z + 2048) / CELL), R = Math.ceil(REACH / CELL);
  for (let q = 0; q <= R; q++) for (let j = -q; j <= q; j++) for (let i = -q; i <= q; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== q) continue; const x = ci + i, z = cj + j; if (x < 0 || z < 0 || x >= gw || z >= gh) continue; const k = z * gw + x; for (let e = cnt[k]; e < cnt[k + 1]; e++) { const t = list[e]; if (Math.hypot(B.x[t] - p.x, B.z[t] - p.z) > REACH || B.y[t] + B.h[t] < heightBase(B.x[t], B.z[t]) + .06) continue; const id = t * 2654435761 >>> 0, w = (id >>> 8 & 255) / 256, kd = (id >>> 16 & 1) + (w < .42 ? 2 : 0), s = set[kd]; if (c[kd] >= MAX) continue; s.at.array.set([B.x[t], B.y[t], B.z[t], B.h[t] * 1.05], c[kd] * 4); s.q.array.set([(id >>> 20 & 1023) / 1024, B.h[t] * (kd > 1 ? 1.15 : .85) + .15], c[kd]++ * 2); } }
  set.forEach((s, k) => { s.g.instanceCount = c[k]; s.m.visible = c[k] > 0; s.at.needsUpdate = s.q.needsUpdate = true; });
}
