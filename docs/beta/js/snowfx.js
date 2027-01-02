// What skis do to snow: tracks pressed into the surface, spray, and flakes in the air.
import { THREE, V, clamp, U } from './core.js';
import { TG, height } from './terrain.js';
import { trees, wellR, wellD } from './forest.js';

/** Tracks are drawn into a map that wraps round the skier, and the ground shader reads it as depth. */
export class Trails {
  constructor(R, n = 4096, shared = null) {
    this.detail = !!shared;
    this.R = R; this.n = n; this.span = shared ? 32 : 102.4; this.max = 900; this.rt = shared || new THREE.WebGLRenderTarget(n, n, { depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); if (!shared) { TG.uTr.value = this.rt.texture; TG.uTrO.value.set(1e6, 1e6, this.span, 1 / n); }
    this.p = new Float32Array(this.max * 12); this.a = new Float32Array(this.max * 12); this.k = 0; const ix = []; for (let i = 0; i < this.max; i++) { const b = i * 4; ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }
    this.g = new THREE.BufferGeometry(); this.g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); this.g.setAttribute('a', new THREE.BufferAttribute(this.a, 3).setUsage(THREE.DynamicDrawUsage)); this.g.setIndex(ix);
    const vs = 'attribute vec3 a;varying vec3 q;void main(){q=a;gl_Position=vec4(position.xy*2.-1.,0.,1.);}', o = { transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, vertexShader: vs };
    this.draw = new THREE.ShaderMaterial({ ...o, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, fragmentShader: 'varying vec3 q;void main(){float s=abs(q.x);gl_FragColor=vec4(q.y*(1.-smoothstep(.50,.70,s)),q.z*smoothstep(.52,.72,s)*(1.-smoothstep(.76,1.,s)),0.,1.);}' }); this.wipe = new THREE.ShaderMaterial({ ...o, blending: THREE.NoBlending, fragmentShader: 'varying vec3 q;void main(){gl_FragColor=vec4(0.,0.,0.,1.);}' });
    this.sink = new THREE.ShaderMaterial({ ...o, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, fragmentShader: 'varying vec3 q;void main(){float r=length(q.xy);gl_FragColor=vec4(0.,0.,q.z*(1.-smoothstep(.12,1.,r)),1.);}' }); this.solid = null;
    // Both grids share one target. RGB stores regular trails and wells, A stores
    // a separate 32 m rolling map. Each grid clears only its own channels.
    const zero = THREE.ZeroFactor, one = THREE.OneFactor;
    Object.assign(this.wipe, { blending: THREE.CustomBlending, blendSrc: zero,
      blendDst: shared ? one : zero, blendSrcAlpha: zero, blendDstAlpha: shared ? zero : one });
    this.sink.blendEquationAlpha = THREE.AddEquation;
    this.sink.blendSrcAlpha = zero; this.sink.blendDstAlpha = one;
    if (shared) {
      this.draw.fragmentShader = `
        varying vec3 q;
        float oval(vec2 p, vec2 size){return 1.-smoothstep(.65,1.,length(p/size));}
        void main(){
          vec2 p=q.xy; float d;
          if(q.z>1.) {
            // Two narrow cuts along the edges of a ski base.
            float edge=abs(abs(p.x)-.48);
            gl_FragColor=vec4(0.,0.,0.,(q.z-1.)*(1.-smoothstep(.04,.21,edge)));
            return;
          }
          if(q.z<0.) {
            // Rounded pad and two pairs of toes. Positive Y follows travel.
            d=oval(p+vec2(0.,.31),vec2(.58,.43));
            p.x=abs(p.x);
            d=max(d,oval(p-vec2(.23,.49),vec2(.215,.32)));
            d=max(d,oval(p-vec2(.65,.21),vec2(.20,.29)));
          } else {
            float r=length(p);
            d=max(1.-smoothstep(.18,.44,r),.38*oval(vec2(r-.69,0.),vec2(.19,1.)));
          }
          gl_FragColor=vec4(0.,0.,0.,abs(q.z)*d);
        }`;
    } else {
      this.draw.blendEquationAlpha = THREE.AddEquation;
      this.draw.blendSrcAlpha = zero; this.draw.blendDstAlpha = one;
      this.fine = new Trails(R, n, this.rt);
    }
    this.m = new THREE.Mesh(this.g, this.draw); this.m.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(this.m); this.cam = new THREE.Camera(); this.cells = new Float64Array(512).fill(1e9); this.reset = true;
  }
  quad(x0, z0, x1, z1, x2, z2, x3, z3, d, b) { // corners in map units; copies across the seam
    const S = this.span, ox = Math.floor((x0 + x3) / 2 / S) * S, oz = Math.floor((z0 + z3) / 2 / S) * S, P = [x0, z0, x1, z1, x2, z2, x3, z3].map((v, i) => (v - (i & 1 ? oz : ox)) / S), X = [0], Z = [0]; if (Math.max(P[0], P[2], P[4], P[6]) > 1) X.push(-1); if (Math.min(P[0], P[2], P[4], P[6]) < 0) X.push(1); if (Math.max(P[1], P[3], P[5], P[7]) > 1) Z.push(-1); if (Math.min(P[1], P[3], P[5], P[7]) < 0) Z.push(1);
    for (const i of X) for (const j of Z) { if (this.k >= this.max) return; const o = this.k++ * 12; for (let c = 0; c < 4; c++) { this.p[o + c * 3] = P[c * 2] + i; this.p[o + c * 3 + 1] = P[c * 2 + 1] + j; this.a[o + c * 3] = c & 1 ? 1 : -1; this.a[o + c * 3 + 1] = this.detail ? (c < 2 ? -1 : 1) : d; this.a[o + c * 3 + 2] = b; } }
  }
  // One quad per contact, including all toes or the pole basket.
  print(x, z, dx, dz, size, depth, paw = false) {
    const f = this.fine;
    if (this.saver && !paw) {
      this.quad(x-size,z-size,x+size,z-size,x-size,z+size,x+size,z+size,depth*.7,.08);
      return;
    }
    if (!f || this.saver || Math.max(Math.abs(x - TG.uTrO.value.x), Math.abs(z - TG.uTrO.value.y)) > 13) return;
    const a = dz * size, b = -dx * size, c = dx * size, d = dz * size;
    f.quad(x-a-c,z-b-d,x+a-c,z+b-d,x-a+c,z-b+d,x+a+c,z+b+d,0,paw ? -depth : depth);
  }
  /** One ski from the last point to this one: half width, depth 0..1, ridge 0..1. */
  ski(L, x, z, rx, rz, w, d, b, edges = true) {
    const q = 1.9, gap = L.on ? Math.hypot(x - L.x, z - L.z) : Infinity;
    if (gap < 5) {
      if (gap < .12) return;
      if (edges && this.fine && !this.saver && Math.max(Math.abs(x - TG.uTrO.value.x), Math.abs(z - TG.uTrO.value.y)) < 9) {
        const a = L.w * q, r = w * q;
        this.fine.quad(L.x-L.rx*a,L.z-L.rz*a,L.x+L.rx*a,L.z+L.rz*a,
          x-rx*r,z-rz*r,x+rx*r,z+rz*r,0,1 + .36 * d);
      }
      this.quad(L.x - L.rx * L.w * q, L.z - L.rz * L.w * q, L.x + L.rx * L.w * q, L.z + L.rz * L.w * q, x - rx * w * q, z - rz * w * q, x + rx * w * q, z + rz * w * q, d, b);
    }
    L.on = 1; L.x = x; L.z = z; L.rx = rx; L.rz = rz; L.w = w; }
  /** A hollow in the snow round a trunk or a rock. */
  well(x, z, R, d) { const S = this.span, ox = Math.floor(x / S) * S, oz = Math.floor(z / S) * S; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const a = (x - ox + i * S) / S, b = (z - oz + j * S) / S, r = R / S; if (a + r < 0 || a - r > 1 || b + r < 0 || b - r > 1 || this.k >= this.max) continue; const o = this.k++ * 12; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([u, v], c) => { this.p[o + c * 3] = a + u * r; this.p[o + c * 3 + 1] = b + v * r; this.a[o + c * 3] = u; this.a[o + c * 3 + 1] = v; this.a[o + c * 3 + 2] = d; }); } }
  flush(mat) { if (!this.k) return; this.g.setDrawRange(0, this.k * 6); for (const a of ['position', 'a']) {
      const attr = this.g.attributes[a];
      attr.clearUpdateRanges(); attr.addUpdateRange(0, this.k * 12); attr.needsUpdate = true;
    } this.m.material = mat; this.R.render(this.s, this.cam); this.k = 0; }
  update(c) {
    if (this.fine) {
      TG.uFineTracks.value = !this.saver;
      if (this.reset) this.fine.reset = true;
      if (this.saver) { this.fine.reset = true; this.fine.k = 0; }
      else this.fine.update(c);
    }
    const R = this.R, C = this.span / 16, bx = Math.floor(c.x / C) - 8, bz = Math.floor(c.z / C) - 8, moved = this.reset || this.bx !== bx || this.bz !== bz; TG.uTrO.value.x = c.x; TG.uTrO.value.y = c.z; this.bx = bx; this.bz = bz;
    if (!moved && (!this.k || (this.beat = !this.beat) && this.k < 500)) return; // the map is big, so it is only touched every other picture, and not at all when nothing is new
    const o = R.getRenderTarget(), ac = R.autoClear, pend = this.k ? [this.p.slice(0, this.k * 12), this.a.slice(0, this.k * 12), this.k] : null, fresh = []; R.autoClear = false; R.setRenderTarget(this.rt); this.k = 0; for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const wx = bx + i, wz = bz + j, s = ((wz & 15) * 16 + (wx & 15)) * 2; if (this.cells[s] !== wx || this.cells[s + 1] !== wz || this.reset) { this.cells[s] = wx; this.cells[s + 1] = wz; const e = this.detail ? 0 : .02; this.quad(wx * C - e, wz * C - e, (wx + 1) * C + e, wz * C - e, wx * C - e, (wz + 1) * C + e, (wx + 1) * C + e, (wz + 1) * C + e, 0, 0); fresh.push([wx * C, wz * C]); } } this.reset = false; this.flush(this.wipe);
    if (!this.detail && trees.gs) { for (const [x, z] of fresh) { const m = C / 2; trees.each(x + m, z + m, m * 1.42 + 1.6, t => { const h = trees.h[t]; const d = h > 2 ? wellD(t) : 0; if (d > .004 && this.k < this.max - 12) this.well(trees.x[t], trees.z[t], wellR(h), d); }); if (this.solid) for (const s of this.solid(x, z, C)) if (this.k < this.max - 12) this.well(s.x, s.z, s.r, s.d); if (this.k > this.max - 60) this.flush(this.sink); } this.flush(this.sink); }
    if (pend) { this.p.set(pend[0]); this.a.set(pend[1]); this.k = pend[2]; this.flush(this.draw); } R.setRenderTarget(o); R.autoClear = ac;
  }
}
export class Spray {
  constructor(scene, n = 9000) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.a = new Float32Array(n * 3); this.l = new Float32Array(n); this.m = new Uint8Array(n); this.live = 0;
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('a', new THREE.BufferAttribute(this.a, 3).setUsage(THREE.DynamicDrawUsage)); this.u = { ...U, px: { value: 900 }, lit: { value: 1 } };
    const m = this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: `attribute vec3 a;varying float o,r,g,k,s;uniform float px;uniform vec3 uSun;uniform sampler2D uBake;
       void main(){vec4 q=modelViewMatrix*vec4(position,1.);r=a.z;g=step(.12,a.x);o=a.y*mix(smoothstep(.35,1.3,-q.z),smoothstep(.7,2.8,-q.z),g);gl_Position=projectionMatrix*q;gl_PointSize=clamp(a.x*px/max(.25,-q.z),1.2,260.);
       vec4 b=texture2D(uBake,(position.xz+vec2(1728.,2048.))/vec2(3456.,4608.));s=b.r*b.g;k=pow(max(dot(normalize(position-cameraPosition),uSun),0.),6.);}`, // lit only where the sun gets to, and glowing when it is behind
      fragmentShader: `varying float o,r,g,k,s;uniform vec3 uSun,uSunE,uSkyE;uniform float lit;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
       void main(){vec2 q=gl_PointCoord-.5;float d=length(q)*2.;float a=g>.5?smoothstep(1.,.1,d+(n(q*5.+r*40.)*.7+n(q*11.+r*90.)*.3-.5)*1.1)*o:smoothstep(1.,.45,d)*o;if(a<.006)discard;float up=.5-q.y+(n(q*4.+r*70.)-.5)*.8;vec3 c=uSkyE*(g>.5?.80+.35*up:.85+.3*r)+uSunE*lit*s*((g>.5?mix(.10,.62,smoothstep(.1,.9,up)):mix(.22,.80,r))+k*1.5);/* thrown snow shades itself, which is what makes it show against the slope */gl_FragColor=vec4(c,a);}` })); m.frustumCulled = false; m.renderOrder = 6; scene.add(m);
  }
  /** kind 0: grains that fall back; 1: powder that hangs in the air; 2: breath */
  emit(x, y, z, vx, vy, vz, kind, size = 1) { const i = this.i = (this.i + 1) % this.n; this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z; this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz; this.l[i] = 1; this.m[i] = kind; this.a[i * 3 + 2] = Math.random(); this.a[i * 3] = size; this.live = 3; }
  update(dt) {
    if (this.live <= 0) return; this.live -= dt; const wind = TG.uWindD.value, drift = .9 * dt * U.uWind.value;
    for (let i = 0; i < this.n; i++) { const o = i * 3; if (this.l[i] <= 0) { this.a[o + 1] = 0; continue; } const mist = this.m[i], breath = mist === 2, dr = Math.exp(-dt * (mist ? 2.7 : .75)); this.l[i] -= dt / (mist ? 1.5 : .95); this.v[o] = this.v[o] * dr + (mist ? drift * wind.x : 0); this.v[o + 1] = this.v[o + 1] * dr - (mist ? .55 : 9.2) * dt; this.v[o + 2] = this.v[o + 2] * dr + (mist ? drift * wind.y : 0); this.p[o] += this.v[o] * dt; this.p[o + 1] += this.v[o + 1] * dt; this.p[o + 2] += this.v[o + 2] * dt; const l = Math.max(0, this.l[i]), r = this.a[o + 2]; if (breath) { this.a[o] = .05 + (1 - l) * (.26 + .14 * r); this.a[o + 1] = l * l * .075; } else if (mist) { this.a[o] = .20 + Math.sqrt(1 - l) * (.75 + 1.0 * r); this.a[o + 1] = l * Math.sqrt(l) * .27; } else { this.a[o] = .012 + .052 * r * r * r; this.a[o + 1] = Math.min(1, l * 2.4) * .95; } }
    this.g.attributes.position.needsUpdate = this.g.attributes.a.needsUpdate = true;
  }
}
export class Flakes { // falling snow in a box that moves with the camera, and a glitter of drift on clear days
  constructor(scene, n = 15000) {
    const p = new Float32Array(n * 3).map(() => Math.random()), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); this.u = { ...U, o: { value: V() }, t: { value: 0 }, px: { value: 900 }, amt: { value: 1 }, sz: { value: 1 }, vel: { value: V() } };
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: 'uniform vec3 o,vel;uniform float t,px,amt,uWind,sz;varying float k;void main(){vec3 b=vec3(27.,17.,27.),r=position,q=r*b+vec3(sin(t*.7+r.y*20.)*.5,-t*(1.3+r.x*1.1),cos(t*.6+r.x*30.)*.5)+vel*t*(2.2+r.y*1.3);q=o+mod(q-o+b*.5,b)-b*.5;vec4 e=modelViewMatrix*vec4(q,1.);k=smoothstep(13.4,9.,-e.z)*smoothstep(.35,1.3,-e.z)*step(r.z,amt);gl_Position=projectionMatrix*e;gl_PointSize=clamp((.022+.040*r.x*r.x)*sz*px/-e.z,1.1,22.*sz);}', fragmentShader: 'varying float k;uniform vec3 uSkyE,uSunE;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.25,d)*k*.9;if(a<.01)discard;gl_FragColor=vec4(uSkyE*1.25+uSunE*.5,a);}' })); this.m.frustumCulled = false; this.m.renderOrder = 7; scene.add(this.m);
  }
}
