// The shape of the mountain: one height field shared by drawing, physics, trees and lifts.
import * as THREE from 'three';
export const T = { n: 0, cell: 0, half: 0, base: 0 };
let h, tree, mask, runAt, lightTex, lightData, normTex, hTex, mTex, far;
export let data;

async function pixels(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  const bmp = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0);
  return { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data };
}
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

export async function load(progress) {
  let done = 0; const tick = p => p.then(v => (progress(++done / 4), v));
  const [m, hp, rp, fp] = await Promise.all([
    tick(fetch('data/mountain.json').then(r => r.json())), tick(pixels('data/height.png')), tick(pixels('data/rock.png')), tick(pixels('data/far.png'))]);
  data = m; far = fp;
  const n = T.n = m.n; T.cell = m.cell; T.half = n * m.cell / 2; T.base = m.base;
  h = new Float32Array(n * n); tree = new Float32Array(n * n); mask = new Float32Array(n * n * 4); runAt = new Int16Array(n * n).fill(-1);
  for (let i = 0; i < n * n; i++) {
    h[i] = m.base + (hp.d[i * 4] * 256 + hp.d[i * 4 + 1]) * .02; tree[i] = hp.d[i * 4 + 2] / 255; mask[i * 4 + 3] = rp.d[i * 4] / 255;
  }
  // Runs, stamped into the mask: groomed cover, signed distance off the centreline (for corduroy), moguls.
  const near = new Float32Array(n * n).fill(99);
  m.runs.forEach((r, ri) => {
    r.len = [0]; for (let i = 1; i < r.pts.length; i++) r.len.push(r.len[i - 1] + Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]));
    r.length = r.len.at(-1);
    for (let s = 1; s < r.pts.length; s++) {
      const [ax, az] = r.pts[s - 1], [bx, bz] = r.pts[s], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, L = Math.sqrt(L2);
      const i0 = gi(Math.min(ax, bx) - 18), i1 = gi(Math.max(ax, bx) + 18), j0 = gi(Math.min(az, bz) - 18), j1 = gi(Math.max(az, bz) + 18);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = gx(i), z = gx(j), t = clamp(((x - ax) * dx + (z - az) * dz) / L2, 0, 1), d = Math.hypot(x - ax - dx * t, z - az - dz * t), k = j * n + i;
        if (d > 18) continue;
        if (r.g) {
          mask[k * 4] = Math.max(mask[k * 4], smooth(14.5, 12, d));
          if (d < near[k]) { near[k] = d; mask[k * 4 + 1] = Math.sign((x - ax) * dz - (z - az) * dx) * d; if (d < 15) runAt[k] = ri; }
        } else { mask[k * 4 + 2] = Math.max(mask[k * 4 + 2], smooth(18, 8, d)); if (near[k] > 15 && d < 16) runAt[k] = ri; }
      }
    }
  });
  const nm = new Uint16Array(n * n * 4), hf = THREE.DataUtils.toHalfFloat, v = new THREE.Vector3();
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i, sx = (h[j * n + Math.min(n - 1, i + 1)] - h[j * n + Math.max(0, i - 1)]) / (2 * m.cell), sz = (h[Math.min(n - 1, j + 1) * n + i] - h[Math.max(0, j - 1) * n + i]) / (2 * m.cell);
    v.set(-sx, 1, -sz).normalize(); nm[k * 4] = hf(v.x); nm[k * 4 + 1] = hf(v.y); nm[k * 4 + 2] = hf(v.z); nm[k * 4 + 3] = hf(1);
    const steep = Math.hypot(sx, sz); mask[k * 4 + 2] *= smooth(.28, .42, steep) * (1 - smooth(.75, .95, steep)) * (1 - mask[k * 4]);
    if (mask[k * 4] > 0) { tree[k] = 0; mask[k * 4 + 3] *= 1 - mask[k * 4]; }
  }
  const tex = (d, f, t) => { const x = new THREE.DataTexture(d, n, n, f, t); x.needsUpdate = true; return x; };
  hTex = tex(h, THREE.RedFormat, THREE.FloatType); mTex = tex(mask, THREE.RGBAFormat, THREE.FloatType);
  normTex = tex(nm, THREE.RGBAFormat, THREE.HalfFloatType); normTex.magFilter = THREE.LinearFilter; normTex.minFilter = THREE.LinearMipmapLinearFilter; normTex.generateMipmaps = true; normTex.anisotropy = 4;
  lightData = new Uint8Array(n * n * 4); lightTex = tex(lightData, THREE.RGBAFormat, THREE.UnsignedByteType); lightTex.magFilter = THREE.LinearFilter; lightTex.minFilter = THREE.LinearFilter;
}
const gx = i => (i + .5) * T.cell - T.half, gi = x => clamp(Math.floor((x + T.half) / T.cell), 0, T.n - 1);
const cellAt = (x, z) => gi(z) * T.n + gi(x);
export const treeAt = (x, z) => tree[cellAt(x, z)];
export const runIndexAt = (x, z) => runAt[cellAt(x, z)];
export const lightAt = (x, z) => lightData[cellAt(x, z) * 4] / 255;
export function maskAt(ch, x, z) { return mask[cellAt(x, z) * 4 + ch]; }
export const moguls = (x, z) => .55 * (.5 + .5 * Math.sin(x * .86 + 1.3 * Math.sin(z * .13)) * Math.sin(z * .81 + 1.1 * Math.sin(x * .11)));
function maskLin(ch, x, z) {
  const n = T.n, u = clamp((x + T.half) / T.cell - .5, 0, n - 1.001), v = clamp((z + T.half) / T.cell - .5, 0, n - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = (j * n + i) * 4 + ch;
  return (mask[k] * (1 - a) + mask[k + 4] * a) * (1 - b) + (mask[k + n * 4] * (1 - a) + mask[k + n * 4 + 4] * a) * b;
}
export function heightBase(x, z) { // cubic B-spline, the same sum as H() in the shader
  const n = T.n, u = clamp((x + T.half) / T.cell - .5, 1, n - 3), v = clamp((z + T.half) / T.cell - .5, 1, n - 3), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
  const w = t => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6], wx = w(a), wz = w(b);
  let s = 0; for (let q = 0; q < 4; q++) { const k = (j + q - 1) * n + i - 1; s += wz[q] * (h[k] * wx[0] + h[k + 1] * wx[1] + h[k + 2] * wx[2] + h[k + 3] * wx[3]); }
  return s;
}
export function height(x, z) { const m = maskLin(2, x, z); return heightBase(x, z) + (m > .001 ? m * moguls(x, z) : 0); }
export function normal(x, z, out, e = .5) { return out.set(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize(); }

// Sunlight reaching each cell, with the long shadows of ridges and trees.
export function bakeLight(sun, trees) {
  const n = T.n, q = 2, m = n / q, vis = new Float32Array(m * m), step = T.cell * q, hl = Math.hypot(sun.x, sun.z), dx = sun.x / hl, dz = sun.z / hl, rise = sun.y / hl;
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
    let y = h[j * q * n + i * q] + 2, c = 1;
    for (let s = 1, d = 1.5; s < 60; s++, d *= 1.09) {
      const a = Math.round(i + dx * d), b = Math.round(j + dz * d); if (a < 0 || b < 0 || a >= m || b >= m) break;
      const dh = y + rise * d * step - h[b * q * n + a * q]; c = Math.min(c, .5 + dh / (d * step * .05 + 2)); if (c <= 0) break;
    }
    vis[j * m + i] = clamp(c, 0, 1);
  }
  const shade = new Float32Array(n * n), len = Math.min(5, 1 / rise);
  for (let t = 0; t < trees.count; t++) {
    const H = trees.h[t], S = H * len, k = Math.ceil(S / 2.4);
    for (let s = 0; s < k; s++) { const f = s / k, x = trees.x[t] - dx * S * f, z = trees.z[t] - dz * S * f; if (Math.abs(x) < T.half && Math.abs(z) < T.half) shade[cellAt(x, z)] += .62 * (1 - f * .6); }
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i, u = clamp(i / q, 0, m - 1.001), v = clamp(j / q, 0, m - 1.001), a = u | 0, b = v | 0, fa = u - a, fb = v - b, p = b * m + a;
    lightData[k * 4] = 255 * ((vis[p] * (1 - fa) + vis[p + 1] * fa) * (1 - fb) + (vis[p + m] * (1 - fa) + vis[p + m + 1] * fa) * fb);
    lightData[k * 4 + 1] = 255 * Math.exp(-shade[k]); lightData[k * 4 + 2] = tree[k] * 255; lightData[k * 4 + 3] = 255;
  }
  lightTex.needsUpdate = true;
}

export const U = { uH: { value: null }, uM: { value: null }, uN: { value: null }, uL: { value: null }, uPowder: { value: 0 }, uIce: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uTC: { value: new THREE.Vector3() }, uSpark: { value: 1 } };
const GL = `
uniform highp sampler2D uH,uM,uN,uL;uniform float uPowder,uIce,uSpark;uniform vec3 uSun;
const float CELL=3.,N=1152.,HALF=1728.;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
vec4 mlin(vec2 p){vec2 u=clamp((p+HALF)/CELL-.5,0.,N-1.01);ivec2 i=ivec2(u);vec2 f=fract(u);
 return mix(mix(texelFetch(uM,i,0),texelFetch(uM,i+ivec2(1,0),0),f.x),mix(texelFetch(uM,i+ivec2(0,1),0),texelFetch(uM,i+ivec2(1,1),0),f.x),f.y);}
float mog(vec2 p){return .55*(.5+.5*sin(p.x*.86+1.3*sin(p.y*.13))*sin(p.y*.81+1.1*sin(p.x*.11)));}
vec4 wb(float t){float s=1.-t;return vec4(s*s*s,3.*t*t*t-6.*t*t+4.,-3.*t*t*t+3.*t*t+3.*t+1.,t*t*t)/6.;}
float Hb(vec2 p){vec2 u=clamp((p+HALF)/CELL-.5,1.,N-3.);ivec2 i=ivec2(floor(u));vec2 f=u-vec2(i);vec4 a=wb(f.x),b=wb(f.y);float s=0.;
 for(int q=0;q<4;q++){ivec2 k=i+ivec2(-1,q-1);s+=b[q]*dot(a,vec4(texelFetch(uH,k,0).r,texelFetch(uH,k+ivec2(1,0),0).r,texelFetch(uH,k+ivec2(2,0),0).r,texelFetch(uH,k+ivec2(3,0),0).r));}return s;}
`;

const Q = 48, ROOT = 3456, MAX = 900;
export function makeTerrain() {
  U.uH.value = hTex; U.uM.value = mTex; U.uN.value = normTex; U.uL.value = lightTex;
  const g = new THREE.InstancedBufferGeometry(), p = [], ix = [], w = Q + 3;
  for (let j = -1; j <= Q + 1; j++) for (let i = -1; i <= Q + 1; i++) p.push(clamp(i / Q, 0, 1), i < 0 || j < 0 || i > Q || j > Q ? 1 : 0, clamp(j / Q, 0, 1));
  for (let j = 0; j < w - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i; ix.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
  const patches = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3); patches.setUsage(THREE.DynamicDrawUsage); g.setAttribute('patchAt', patches);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .82, metalness: 0 });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 patchAt;varying vec3 vP;' + GL)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);')
      .replace('#include <begin_vertex>', `vec2 wp=patchAt.xy+position.xz*patchAt.z;float y=Hb(wp);if(patchAt.z<120.)y+=mlin(wp).b*mog(wp);
        vP=vec3(wp.x,y,wp.y);vec3 transformed=vec3(wp.x,y-position.y*(patchAt.z*.05+1.+step(1727.5,max(abs(wp.x),abs(wp.y)))*160.),wp.y);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;float gRock,gIce,gVis;' + GL)
      .replace('#include <normal_fragment_maps>', `{
        vec2 p=vP.xz;vec4 m=mlin(p),L=texture2D(uL,(p+HALF)/(2.*HALF));float dist=length(cameraPosition-vP),near=1.-smoothstep(25.,140.,dist);
        vec3 Nw=normalize(texture2D(uN,(p+HALF)/(2.*HALF)).xyz);float gr=m.r,cover=1.-uPowder*.85;
        if(m.b>.01&&dist<400.){float e=.35;vec2 d=vec2(mog(p-vec2(e,0))-mog(p+vec2(e,0)),mog(p-vec2(0,e))-mog(p+vec2(0,e)))/(2.*e);Nw.xz+=d*m.b;}
        float rough=1.-gr;                                  // wind and old tracks off the groomed runs
        if(dist<700.){float k=1.-smoothstep(200.,700.,dist);for(int o=0;o<3;o++){float f=o==0?.17:o==1?.55:1.9,a=(o==0?.11:o==1?.08:.045*near)*k*(rough*.9+.1);float e=.3/f;
          Nw.x+=(noise(p*f-vec2(e*f,0.))-noise(p*f+vec2(e*f,0.)))*a;Nw.z+=(noise(p*f+37.-vec2(0.,e*f))-noise(p*f+37.+vec2(0.,e*f)))*a;}}
        float line=0.;
        if(gr>.02){vec2 g=vec2(mlin(p+vec2(1.5,0)).g-mlin(p-vec2(1.5,0)).g,mlin(p+vec2(0,1.5)).g-mlin(p-vec2(0,1.5)).g);float gl=length(g);
          if(gl>.5&&gl<4.5){float ph=m.g/.11,fade=(1.-smoothstep(.12,.45,fwidth(ph)))*gr*cover;Nw.xz+=g/gl*cos(ph*6.2832)*.27*fade;
            float seam=abs(fract(m.g/5.6)-.5)*5.6;line=(1.-smoothstep(.0,.16+dist*.004,seam))*gr*cover*(1.-smoothstep(60.,260.,dist));}}
        Nw=normalize(Nw);
        float n1=noise(p*.09)*.6+noise(p*.35)*.3+noise(p*1.7)*.1;
        gRock=smoothstep(.42,.62,m.a*(1.-uPowder*.35)+(n1-.5)*.75)*step(.12,m.a);
        if(gRock>0.){Nw=normalize(Nw+(vec3(noise(p*1.1+vP.y*.7),.5,noise(p*1.3-vP.y*.9+9.))-.5)*1.1*gRock);}
        gIce=uIce*smoothstep(.56,.66,noise(p*.055+4.)*.7+noise(p*.23)*.3)*(1.-gRock);
        gVis=L.r*mix(L.g,1.,.75*(1.-smoothstep(35.,60.,dist)));
        vec3 snow=vec3(.90,.925,.965)*(1.-line*.10)*(.965+.035*n1);snow=mix(snow,vec3(.80,.86,.93),gr*.10);
        snow=mix(snow,vec3(.52,.68,.80),gIce*.75);
        snow=mix(snow,vec3(.20,.25,.24),smoothstep(.35,1.,L.b)*smoothstep(300.,1500.,dist)*.55);
        vec3 rk=mix(vec3(.20,.165,.14),vec3(.36,.31,.27),noise(p*1.9+vP.y*.8))*(.55+.5*noise(vec2(vP.y*2.2,(p.x+p.y)*.7))+.4*noise(p*7.));
        diffuseColor.rgb=mix(snow,rk,gRock);
        if(near>0.&&gRock<.5){vec2 c=p*38.;float s=hash(floor(c));vec3 V=normalize(cameraPosition-vP),R=reflect(-uSun,normalize(Nw+vec3(hash(floor(c)+7.)-.5,0.,hash(floor(c)+3.)-.5)*1.4));
          diffuseColor.rgb+=step(.975,s)*pow(max(dot(R,V),0.),24.)*near*near*uSpark*gVis*3.5*(1.-smoothstep(.2,.45,length(fract(c)-.5)));}
        normal=normalize((viewMatrix*vec4(Nw,0.)).xyz);}`)
      .replace('#include <color_fragment>', '').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness;')
      .replace('#include <lights_physical_fragment>', 'roughnessFactor=mix(mix(roughnessFactor,.95,gRock),.16,gIce);\n#include <lights_physical_fragment>')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse*=gVis;reflectedLight.directSpecular*=gVis;');
  };
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.receiveShadow = true;
  const fr = new THREE.Frustum(), M = new THREE.Matrix4(), box = new THREE.Box3();
  mesh.updatePatches = cam => {
    let c = 0; fr.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const o = cam.position;
    const visit = (x, z, s) => {
      const cx = x + s / 2, cz = z + s / 2, y = heightBase(cx, cz), r = Math.min(400, s * .9 + 8);
      box.min.set(x, y - r, z); box.max.set(x + s, y + r, z + s); if (!fr.intersectsBox(box)) return;
      const d = Math.max(Math.abs(o.x - cx) - s / 2, Math.abs(o.z - cz) - s / 2, Math.abs(o.y - y) - s * .5);
      if (s > 54 && d < s * 1.25) { const q = s / 2; visit(x, z, q); visit(x + q, z, q); visit(x, z + q, q); visit(x + q, z + q, q); }
      else if (c < MAX) patches.setXYZ(c++, x, z, s);
    };
    visit(-ROOT / 2, -ROOT / 2, ROOT); g.instanceCount = c; patches.needsUpdate = true;
  };
  return mesh;
}

// The country around the resort: Ward Canyon, the Truckee canyon and Lake Tahoe.
export function makeFar() {
  const { w, h: hh, d } = far, dx = 110, pos = new Float32Array(w * hh * 3), col = new Float32Array(w * hh * 3), ix = [], R = (i, j) => (d[(j * w + i) * 4] * 256 + d[(j * w + i) * 4 + 1]) / 10;
  for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) {
    const x = (i - 150) * dx, z = (j - 130) * dx, k = j * w + i; let y = R(i, j); const lake = x > 6500 && y < 1900.5 && y > 1880;
    const inside = Math.max(Math.abs(x), Math.abs(z)) < T.half - 4; if (inside) y -= 90;
    pos.set([x, y, z], k * 3);
    const sx = (R(Math.min(w - 1, i + 1), j) - R(Math.max(0, i - 1), j)) / 220, sz = (R(i, Math.min(hh - 1, j + 1)) - R(i, Math.max(0, j - 1))) / 220, s = Math.hypot(sx, sz);
    const n = Math.sin(x * .0031 + Math.sin(z * .0017) * 2) * Math.sin(z * .0029 + 1.7 * Math.sin(x * .0013)), f = clamp((2430 - y) / 260 + n * .45 - (sz < -.1 ? .25 : 0), 0, .92);
    if (lake) col.set([.035, .13, .25], k * 3); else { const r = s > .75 ? .5 : 0, a = 1 - f; col.set([(.86 * a + .055 * f) * (1 - r) + .25 * r, (.9 * a + .085 * f) * (1 - r) + .22 * r, (.95 * a + .085 * f) * (1 - r) + .2 * r], k * 3); }
    if (i < w - 1 && j < hh - 1) ix.push(k, k + w, k + 1, k + 1, k + w, k + w + 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vQ;float ha(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      float no(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ha(i),ha(i+vec2(1,0)),f.x),mix(ha(i+vec2(0,1)),ha(i+1.),f.x),f.y);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nif(diffuseColor.b<diffuseColor.r*2.5){float f=1.-smoothstep(.1,.85,diffuseColor.r),k=no(vQ.xz*.012)*.5+no(vQ.xz*.045)*.5,d=length(cameraPosition-vQ);
        f=clamp(mix(smoothstep(.62,.38,k-f*.75+.32),f,smoothstep(9000.,16000.,d)),0.,1.);diffuseColor.rgb=mix(vec3(.87,.91,.96),vec3(.05,.08,.08),f*.93);}`);
  };
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; return m;
}

export function hillshade(size) { // the paper under the trail map
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), im = g.createImageData(size, size), n = T.n;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const a = Math.min(n - 2, i * n / size | 0), b = Math.min(n - 2, j * n / size | 0), k = b * n + a, sx = (h[k + 1] - h[k]) / 3, sz = (h[k + n] - h[k]) / 3;
    const l = clamp(.86 + (sx * .55 + sz * .45) * .55, .35, 1.02), t = tree[k] * .62, r = mask[k * 4 + 3] * .5, p = (j * size + i) * 4;
    im.data[p] = 255 * l * (1 - t) * (1 - r * .5) + 40 * t; im.data[p + 1] = 255 * l * (1 - t * .8) * (1 - r * .6) + 62 * t; im.data[p + 2] = 262 * l * (1 - t * .85) * (1 - r * .65) + 58 * t; im.data[p + 3] = 255;
  }
  g.putImageData(im, 0, 0); return c;
}
