// Weather: the sky dome, the light it gives, where the sun reaches, and the final picture.
import { THREE, V, C, U } from './core.js';
import { TG, textures } from './terrain.js';
const L = (r, g, b) => new THREE.Color().setRGB(r, g, b, THREE.LinearSRGBColorSpace);
// az/el: where the sun stands over Alpine Meadows. Colours are light, not paint: 1 is snow facing the noon sun.
export const SKIES = {
  morning: { name: 'Early morning', az: 122, el: 11, sun: L(1.02, .66, .36), sky: L(.115, .165, .285), gnd: L(.17, .15, .16), top: L(.045, .115, .30), hor: L(.62, .47, .36), haze: L(.42, .40, .44), hs: L(.55, .30, .12), dens: 3.4e-5, scale: 600, fog: 1.1e-3, fogTop: 2040, cloud: .30, snow: 0, ex: 2.55, sat: 1.06, wind: .5 },
  bluebird: { name: 'Bluebird', az: 157, el: 33, sun: L(1.10, 1.02, .90), sky: L(.112, .172, .318), gnd: L(.31, .31, .33), top: L(.022, .078, .285), hor: L(.27, .44, .70), haze: L(.27, .40, .62), hs: L(.18, .15, .10), dens: 2.0e-5, scale: 1100, fog: 0, fogTop: 0, cloud: .16, snow: 0, ex: 2.12, sat: 1.09, wind: .7 },
  sunset: { name: 'Last light', az: 237, el: 9.5, sun: L(1.10, .55, .24), sky: L(.125, .140, .255), gnd: L(.18, .14, .15), top: L(.040, .085, .245), hor: L(.72, .40, .25), haze: L(.44, .33, .36), hs: L(.80, .34, .10), dens: 3.2e-5, scale: 900, fog: 0, fogTop: 0, cloud: .52, snow: 0, ex: 2.5, sat: 1.10, wind: .6 },
  cloudy: { name: 'Overcast', az: 165, el: 34, sun: L(.12, .12, .125), sky: L(.50, .535, .60), gnd: L(.30, .315, .34), top: L(.30, .345, .41), hor: L(.50, .55, .62), haze: L(.46, .505, .57), hs: L(.03, .03, .03), dens: 6.5e-5, scale: 1500, fog: 0, fogTop: 0, cloud: 1, snow: 0, ex: 1.72, sat: .96, wind: .9 },
  storm: { name: 'Snowfall', az: 165, el: 34, sun: L(.05, .05, .052), sky: L(.52, .55, .60), gnd: L(.34, .355, .38), top: L(.46, .49, .54), hor: L(.55, .58, .63), haze: L(.54, .57, .615), hs: L(.02, .02, .02), dens: 1.25e-3, scale: 5000, fog: 0, fogTop: 0, cloud: 1, snow: 1, ex: 1.80, sat: .92, wind: 1.7 },
};
// ---------- the sky a report describes, with the sun where it stands over Alpine at that hour of that day ----------
export const HOURS = { first: ['First chair', 8.75], morning: ['Mid-morning', 10.5], noon: ['Noon', 12.2], afternoon: ['Afternoon', 14.6], last: ['Last run', 16.05] };
export function sunAt(date, hour) { const d = new Date((date || '2026-01-15') + 'T12:00:00'), N = Math.round((d - new Date(d.getFullYear(), 0, 0)) / 864e5), r = Math.PI / 180, dst = N > 70 && N < 306 ? 1 : 0, B = 2 * Math.PI * (N - 81) / 364, eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B), dec = 23.44 * Math.sin(2 * Math.PI * (284 + N) / 365) * r, H = (hour - dst - 12 + (eot - .95) / 60) * 15 * r, la = 39.15 * r, el = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H)), az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(la) - Math.tan(dec) * Math.cos(la)); return { el: el / r, az: (az / r + 180) % 360 }; }
const mix = (a, b, t) => { const o = {}; for (const k in a) o[k] = a[k]?.isColor ? a[k].clone().lerp(b[k], t) : typeof a[k] === 'number' ? a[k] + (b[k] - a[k]) * t : t < .5 ? a[k] : b[k]; return o; }, ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export function skyFor(c, hour) {
  const p = sunAt(c.report.date, hour), cover = { clear: 0, partly: .34, flurries: .66, cloudy: 1, snow: 1, storm: 1, fog: 1, rain: 1 }[c.sky] ?? .3; let s = mix(p.az < 180 ? SKIES.morning : SKIES.sunset, SKIES.bluebird, ss(8, 25, p.el)); s.fog = c.sky === 'partly' && p.az < 150 && p.el < 16 ? s.fog : 0; if (p.el > 33) s.sun.multiplyScalar(1 + (p.el - 33) * .006);
  s = mix(s, SKIES.cloudy, cover >= 1 ? 1 : ss(.35, 1.05, cover)); s.cloud = cover >= 1 ? 1 : Math.max(.08, cover * .95); if (c.snowing) { const d = { storm: 1.05e-3 + Math.min(6e-4, c.gust * 8e-6), snow: 4.8e-4, flurries: 1.3e-4 }[c.sky]; s = mix(s, SKIES.storm, { storm: 1, snow: .85, flurries: .35 }[c.sky]); s.dens = d; if (c.sky === 'flurries') s.cloud = .72; } if (c.sky === 'fog') s.dens = 2.4e-3; if (c.sky === 'rain') s.dens = 3.4e-4;
  s.snow = c.snowing; s.wind = Math.min(2.6, .35 + c.wind / 24); s.el = Math.max(3.5, p.el); s.az = p.az; s.name = 'From the report'; if (cover >= 1) s.ex *= 1 + .25 * ss(22, 6, p.el); return s;
}
export const sunDir = s => { const a = s.az * Math.PI / 180, e = s.el * Math.PI / 180; return V(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); };

const NOISE = `float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;mat2 m=mat2(.8,.6,-.6,.8);for(int i=0;i<6;i++){s+=a*n1(p);p=m*p*2.03+vec2(11.3,5.1);a*=.5;}return s;}`;
export function makeSky() {
  const u = { top: { value: C(0) }, hor: { value: C(0) }, cloud: { value: 0 }, uCl: { value: null }, clAt: { value: 0 }, uTime: U.uTime, uSun: U.uSun, uSunE: U.uSunE, uHaze: U.uHaze, plain: { value: 0 } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, uniforms: u,
    vertexShader: 'varying vec3 d;void main(){d=position;vec4 q=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);gl_Position=q.xyww;}',
    fragmentShader: `varying vec3 d;uniform vec3 top,hor,uSun,uSunE,uHaze;uniform float cloud,uTime,plain,clAt;uniform sampler2D uCl;
      void main(){vec3 v=normalize(d);float y=max(v.y,0.),s=max(dot(v,uSun),0.);vec3 c=mix(hor,top,1.-pow(1.-min(1.,y*1.05),3.2));c=mix(c,uHaze,smoothstep(.10,-.01,v.y)*.75);
        c+=uSunE*(pow(s,5.)*.055+pow(s,42.)*.16+pow(s,420.)*.5)*(1.-cloud*.75);
        if(plain<.5&&cloud<.95){float q=smoothstep(.999955,.999978,s);c+=uSunE*q*55.;c+=uSunE*pow(s,2600.)*4.;}
        vec3 q3=texture2D(uCl,(v.xz/(y+.10)*1.15+uTime*.0018-clAt)/24.+.5).rgb;if(v.y>.012&&cloud>.01){float a=q3.r,lift=(q3.g-.5)*.5,hi=q3.b;
          float k=smoothstep(.74-cloud*.46,1.02-cloud*.34,a),w=smoothstep(.52,.86,hi)*.32*(1.-cloud);vec3 lit=uSunE*(.42+clamp(lift*4.,-.32,.5))+top*.9+hor*.35;if(cloud>.95)lit=hor*(.80+.42*a);
          c=mix(c,lit*.95,w*smoothstep(.03,.25,v.y));c=mix(c,lit,k*smoothstep(.012,.17,v.y)*(cloud>.95?.75:.9));}
        c*=1.+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)*vec3(.0117,.0117,.0234);gl_FragColor=vec4(c,1.);}` })); m.frustumCulled = false; m.renderOrder = 3; m.u = u;
  // The clouds only drift, so their shapes are painted once on a sheet and the sheet is moved: how thick they are, how the sun lights them, and the high wisps.
  const n = 2048, rt = new THREE.WebGLRenderTarget(n, n, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }), s = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); rt.texture.anisotropy = 4; u.uCl.value = rt.texture;
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uSun: U.uSun, clAt: u.clAt }, vertexShader: 'varying vec2 w;void main(){w=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 w;uniform vec3 uSun;uniform float clAt;${NOISE}
      void main(){vec2 p=(w-.5)*24.+clAt;float a=fb(p*vec2(1.,1.55)),b=fb(p*vec2(1.,1.55)+uSun.xz*.16);gl_FragColor=vec4(a,.5+(a-b)*2.,fb(vec2(p.x*.9+p.y*.5,p.y*3.1-p.x)*.9+7.),1.);}` })); q.frustumCulled = false; s.add(q);
  m.bake = R => { const o = R.getRenderTarget(); u.clAt.value = U.uTime.value * .0018; R.setRenderTarget(rt); R.render(s, cam); R.setRenderTarget(o); };
  /** Paint a new sheet when this one has nearly drifted out of reach, every quarter of an hour. */
  m.drift = R => { if (U.uTime.value * .0018 - u.clAt.value > 1.5) m.bake(R); }; return m;
}

// ---------- where the sun reaches, worked out on the graphics card whenever the sky changes ----------
export class SunMap {
  constructor(R, trees, res = 1) {
    this.R = R; const w = 2304 / res, h = 3072 / res, o = { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter };
    this.a = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false }); this.b = new THREE.WebGLRenderTarget(w, h, o); this.b.texture.anisotropy = 2; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); U.uBake.value = this.b.texture;
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('at', trees.at); g.setAttribute('dim', trees.dim); g.instanceCount = trees.count;
    const hq = 'uniform highp sampler2D uH,uMid;uniform vec3 uSun;float Hn(vec2 p){vec2 u=(p-vec2(-1728.,-2048.))/1.5;if(u.x>=0.&&u.y>=0.&&u.x<2304.&&u.y<3072.)return texelFetch(uH,ivec2(u),0).r;vec2 m=(p+10240.)/16.;if(m.x>=0.&&m.y>=0.&&m.x<1280.&&m.y<1280.)return texelFetch(uMid,ivec2(m),0).r;return 0.;}', un = { uH: TG.uH, uMid: TG.uMid, uSun: U.uSun };
    this.trees = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: un, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation,
      vertexShader: `attribute vec3 at;attribute vec3 dim;varying vec2 q;${hq}
        void main(){vec2 d=-normalize(uSun.xz);float te=uSun.y/length(uSun.xz),L=dim.x/te;for(int i=0;i<3;i++){float r=Hn(at.xz+d*min(L,160.))-at.y;L=clamp((dim.x-r)/te,dim.x*.25,dim.x*7.);}L=min(L,190.);vec2 n=vec2(-d.y,d.x);float w=dim.y*1.15+.5;vec2 p=at.xz+d*(position.y*L)+n*position.x*w;q=vec2(position.x,position.y);gl_Position=vec4((p-vec2(0.,256.))/vec2(1728.,2304.),0.,1.);}`,
      fragmentShader: 'varying vec2 q;void main(){float w=pow(1.-q.y,.75);float k=smoothstep(w+.12,w*.55,abs(q.x))*smoothstep(1.,.86,q.y);gl_FragColor=vec4(k*.75,0.,0.,1.);}' })); this.trees.frustumCulled = false;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { ...un, uA: { value: this.a.texture } }, depthTest: false, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 u;uniform sampler2D uA;${hq}
        void main(){vec2 p=vec2(-1728.,-2048.)+u*vec2(3456.,4608.);float l=length(uSun.xz),te=uSun.y/l;vec2 d=uSun.xz/l;float y=Hn(p)+1.2,c=1.,t=3.5;for(int i=0;i<72;i++){float g=y+te*t-Hn(p+d*t);c=min(c,.5+g/(t*.022+1.6));if(c<=0.)break;t*=1.115;if(t>9000.)break;}
        gl_FragColor=vec4(smoothstep(0.,1.,c),exp(-texture2D(uA,u).r*1.9),0.,1.);}` })); this.s1 = new THREE.Scene(); this.s1.add(this.trees); this.s2 = new THREE.Scene(); this.s2.add(this.quad);
  }
  bake(clear) { const R = this.R, o = R.getRenderTarget(), a = R.getClearAlpha(), c = R.getClearColor(C(0)).clone(); R.setClearColor(0x000000, 1); R.setRenderTarget(this.a); R.clear(); if (!clear) R.render(this.s1, this.cam); R.setRenderTarget(this.b); R.render(this.s2, this.cam); R.setRenderTarget(o); R.setClearColor(c, a); }
}

// ---------- the picture: exposure, a little glow, tone, sharpening ----------
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Post {
  constructor(R, samples = 4) {
    this.R = R; this.samples = samples; this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(this.q); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const m = (f, u) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: 'varying vec2 u;' + f, depthTest: false, depthWrite: false });
    this.down = m('uniform sampler2D t;uniform vec2 px;uniform float th;void main(){vec3 c=texture2D(t,u).rgb*.25;for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);c+=texture2D(t,u+o*px).rgb*.125+texture2D(t,u+o*px*vec2(1.6,.2)).rgb*.0625;}if(th>0.){c=min(c,vec3(40.));float l=max(c.r,max(c.g,c.b));c*=smoothstep(th,th*2.4,l);}gl_FragColor=vec4(c,1.);}', { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } });
    this.up = m('uniform sampler2D t,b;uniform vec2 px;uniform float k;void main(){vec3 c=vec3(0.);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++)c+=texture2D(t,u+vec2(x,y)*px).rgb*(x==0?2.:1.)*(y==0?2.:1.)/16.;gl_FragColor=vec4(texture2D(b,u).rgb+c*k,1.);}', { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, k: { value: .8 } });
    this.out = m(`uniform sampler2D t,b;uniform vec2 px;uniform float ex,sat,time,speed;uniform vec3 tint;uniform vec4 gog;
      vec3 tone(vec3 c){c*=ex;c=c*(1.+c/9.)/(1.+c*.86);return pow(clamp(c,0.,1.),vec3(1./2.2));}
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec2 q=u-.5;vec3 c=texture2D(t,u).rgb;if(speed>.001){for(int i=1;i<6;i++){float f=float(i)/5.;c+=texture2D(t,u-q*f*speed*dot(q,q)).rgb;}c/=6.;}
        vec3 m=tone(c),n=tone(texture2D(t,u+vec2(0.,px.y)).rgb),s=tone(texture2D(t,u-vec2(0.,px.y)).rgb),e=tone(texture2D(t,u+vec2(px.x,0.)).rgb),w=tone(texture2D(t,u-vec2(px.x,0.)).rgb),lo=min(m,min(min(n,s),min(e,w))),hi=max(m,max(max(n,s),max(e,w)));
        vec3 am=sqrt(clamp(min(lo,1.-hi)/max(hi,.001),0.,1.))*-.155;m=clamp((m+(n+s+e+w)*am)/(1.+4.*am),0.,1.);
        vec3 gl=texture2D(b,u).rgb*ex*.055;m=1.-(1.-m)*(1.-clamp(pow(gl,vec3(.8)),0.,1.));float l=dot(m,vec3(.2126,.7152,.0722));m=mix(vec3(l),m,sat);m=mix(m,m*m*(3.-2.*m),.30);m*=1.-dot(q,q)*.34;m*=tint;
        if(gog.x>0.){ // through the goggles: a warm lens, the foam just in view at the corners, and whatever snow has stuck
          vec2 g=q*vec2(gog.w,1.);float r=pow(pow(abs(q.x)*2.,4.6)+pow(abs(q.y)*2.,4.6),1./4.6),nose=(1.-smoothstep(.0,.34,abs(g.x)))*smoothstep(-.42,-.50,g.y),L0=dot(m,vec3(.2,.7,.1));
          float wx=mix(-.72,.72,gog.z)*gog.w,keep=gog.z<0.?1.:smoothstep(-.03,.06,g.x-wx+g.y*.22),sn=gog.y*keep,a=0.;
          for(int i=0;i<3;i++){float sc=i==0?6.5:i==1?14.:31.;vec2 p=g*sc+float(i)*7.3,c=floor(p),f=fract(p)-.5;float e=h(c+.7),rd=(.13+.25*h(c+3.1))*(.55+.6*sn);vec2 o=f-(vec2(h(c+5.3),h(c+8.9))-.5)*.45;float an=atan(o.y,o.x),d=length(o*vec2(1.,.8+.4*h(c+1.9)))*(1.+.09*sin(an*2.+e*40.)+.07*sin(an*5.+e*90.)+.04*sin(an*9.+e*20.));a=max(a,step(e,sn*(i==0?.26:i==1?.34:.5)+.015*step(.05,sn))*(1.-smoothstep(rd*.30,rd,d))*(i==0?.70:.9));}
          vec3 ice=vec3(.90,.91,.92)*clamp(.50+L0*.55,.4,1.);m=mix(m,ice,a*min(1.,sn*6.));m=mix(m,ice,sn*sn*.45*smoothstep(.40,1.05,r));
          if(gog.z>=0.){vec2 k=(g-vec2(wx+.10-g.y*.22,-.02))/vec2(.17,.30);float hand=1.-smoothstep(.72,1.12,length(k)),arm=(1.-smoothstep(.085,.15,abs(g.x-wx-.12+g.y*.22)))*smoothstep(.0,-.16,g.y);m=mix(m,mix(vec3(.17,.12,.075),vec3(.05),smoothstep(-.10,-.24,g.y))*(.45+L0*.5),max(hand,arm)*.97);}
          m*=vec3(1.035,.985,.925);m=mix(m,vec3(.028,.028,.032),smoothstep(1.045,1.12,r+nose*.10)*.94);}
        m+=(h(u*917.+time)-.5)/200.;gl_FragColor=vec4(m,1.);}`,
      { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, ex: { value: 2 }, sat: { value: 1 }, time: { value: 0 }, speed: { value: 0 }, gog: { value: new THREE.Vector4(0, 0, -1, 1) }, tint: { value: V(1, 1, 1) } });
  }
  size(w, h) {
    if (this.w === w && this.h === h) return; this.w = w; this.h = h; this.main?.dispose(); this.b?.forEach(x => x.forEach(t => t.dispose())); const o = { type: THREE.HalfFloatType, depthBuffer: false };
    this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBFormat, internalFormat: 'R11F_G11F_B10F' /* half the size of four half floats; grain() in core.js hides the rounding */, samples: this.samples, resolveDepthBuffer: false /* nobody reads the depth afterwards */ }); this.b = []; let a = w, b = h; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.b.push([new THREE.WebGLRenderTarget(a, b, o), new THREE.WebGLRenderTarget(a, b, o)]); }
  }
  pass(m, to) { this.q.material = m; this.R.setRenderTarget(to); this.R.render(this.s, this.cam); }
  render(scene, cam) {
    const R = this.R, d = this.down.uniforms, p = this.up.uniforms, o = this.out.uniforms; R.setRenderTarget(this.main); R.clear(); R.render(scene, cam); let src = this.main; d.th.value = 1.5;
    for (const [t] of this.b) { d.t.value = src.texture; d.px.value.set(1 / src.width, 1 / src.height); this.pass(this.down, t); d.th.value = 0; src = t; }
    for (let i = this.b.length - 2; i >= 0; i--) { p.t.value = (i === this.b.length - 2 ? this.b[i + 1][0] : this.b[i + 1][1]).texture; p.b.value = this.b[i][0].texture; p.px.value.set(1 / this.b[i + 1][0].width, 1 / this.b[i + 1][0].height); this.pass(this.up, this.b[i][1]); }
    o.t.value = this.main.texture; o.b.value = this.b[0][1].texture; o.px.value.set(1 / this.w, 1 / this.h);
    // Resizing clears the WebGL drawing buffer. Leave the last picture intact until the new offscreen picture is ready, then resize and present together.
    if (R.domElement.width !== this.w || R.domElement.height !== this.h) R.setSize(this.w, this.h, false);
    this.pass(this.out, null);
  }
}
/** Reflections and soft light for painted metal, helmets and goggles. */
export function envFrom(R, sky) { const g = new THREE.PMREMGenerator(R), s = new THREE.Scene(), d = new THREE.Mesh(sky.geometry, sky.material), gr = new THREE.Mesh(new THREE.CircleGeometry(40, 32).rotateX(-Math.PI / 2).translate(0, -.6, 0), new THREE.MeshBasicMaterial({ color: U.uGndE.value.clone() })); s.add(d, gr); sky.u.plain.value = 1; const t = g.fromScene(s, 0, .1, 100); sky.u.plain.value = 0; g.dispose(); return t.texture; }
