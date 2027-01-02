// The skier: one sculpted figure on a twenty-bone skeleton, posed from how the skis are being used.
import { THREE, V, C, clamp, lerp, damp, smooth, bytes, std } from './core.js';
let M; const ring = Array.from({ length: 256 }, () => new THREE.Vector3()); let ri = 0;
const v = (x = 0, y = 0, z = 0) => ring[ri++ & 255].set(x, y, z), cp = a => v(a.x, a.y, a.z);
export async function load(onByte) {
  const b = await bytes('data/skier.bin', onByte), n = new DataView(b.buffer, b.byteOffset).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))), base = b.byteOffset + 4 + n; M = { J: {}, geo: [] };
  for (const [k, p] of Object.entries(head.joints)) M.J[k] = V(...p);
  for (const l of head.levels) {
    const at = (i, T, c) => new T(b.buffer.slice(base + l.off[i], base + l.off[i] + c * T.BYTES_PER_ELEMENT)), N = l.nv, q = at(0, Int16Array, N * 3), nn = at(1, Int8Array, N * 3), mt = at(4, Uint8Array, N), uv = at(5, Int16Array, N * 2), mu = new Float32Array(N * 3); for (let i = 0; i < N; i++) mu.set([uv[i * 2] / 16000, uv[i * 2 + 1] / 16000, mt[i]], i * 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(q, x => x / 8000), 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(nn, x => x / 127), 3)); g.setAttribute('bi', new THREE.BufferAttribute(at(2, Uint8Array, N * 4), 4)); g.setAttribute('bw', new THREE.BufferAttribute(at(3, Uint8Array, N * 4), 4, true)); g.setAttribute('mu', new THREE.BufferAttribute(mu, 3)); g.setIndex(new THREE.BufferAttribute(at(6, l.big ? Uint32Array : Uint16Array, l.ni), 1)); g.boundingSphere = new THREE.Sphere(V(0, .8, 0), 1.7); M.geo.push(g);
  }
}

// ---------- cloth, plastic, metal: painted from where each point sits on the resting figure ----------
/** Powder skis: 141 mm at the nose, 116 under the boot, 131 at the tail, 185 cm long, bent up early at both ends. Made from the usual pair (121, 87, 111, 176). mu.y runs from tail to nose. */
const SKIN = 'attribute vec4 bi,bw;attribute vec3 mu;uniform mat4 uB[20];uniform float uWide;vec3 wide(vec3 p){if(uWide<.5||mu.z<8.5||mu.z>9.5)return p;float a=mu.y,c=p.x<0.?-.115:.115;p.x=c+(p.x-c)*(1.33-.165*smoothstep(0.,.42,abs(a-.5)));p.z*=1.05;p.y+=.050*pow(smoothstep(.70,1.,a),1.5)+.034*pow(smoothstep(.22,0.,a),1.5);return p;}mat4 skinM(){return uB[int(bi.x)]*bw.x+uB[int(bi.y)]*bw.y+uB[int(bi.z)]*bw.z+uB[int(bi.w)]*bw.w;}';
const PAINT = `varying vec3 vR,vMu,vRN;uniform vec3 uC[9];uniform float uDust,uFP;uniform vec4 uGear;uniform float uWide;
float hh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}
float bd(float x,float a,float b){float w=fwidth(x)*.8+1e-5;return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));}
#define FPV (uFP>.5&&uFP<1.5)
void paint(inout vec3 c,out float r,out float m,out float h){float id=vMu.z+.5;vec3 p=vR;float y=p.y,ax=abs(p.x),sd=p.x<0.?-1.:1.;r=.8;m=0.;h=0.;
 float u=(ax-.180)*.6428-(y-1.435)*.766,arm=step(.212,ax)*step(-.110,(ax-.180)*.766+(y-1.435)*.6428);if(uFP>1.5&&id>9.&&id<12.)discard;if(id>9.&&id<12.&&(id<11.?(p.x<0.?uGear.x:uGear.y):(p.x<0.?uGear.z:uGear.w))<.5)discard;
 if(id<1.){if(FPV&&(arm<.5||u<.165))discard;c=uC[0];float yk=1.352+.014*cos(p.x*9.);c=mix(c,uC[1],bd(y,yk,2.));c=mix(c,uC[2],bd(y,1.262,1.312));c=mix(c,vec3(.80),bd(y,1.234,1.246));c*=1.-.45*(bd(y,yk-.0025,yk+.001)+bd(y,1.311,1.3135)+bd(y,1.2605,1.263));
  if(arm<.5&&p.z>-.03){float hd=smoothstep(.2,.4,vMu.y),rm=smoothstep(.70,.90,vMu.y);c=mix(c,uC[0]*1.08,hd);c=mix(c,mix(uC[1],vec3(.03),.55),rm);c*=1.-.35*hd*(1.-rm)*(bd(ax,-1.,.0022)+bd(ax,.0590,.0612));}c*=1.-.62*clamp(vMu.x,0.,1.)*(1.-arm);
  c=mix(c,c*.35,arm*bd(u,.500,.503));c=mix(c,vec3(.035),arm*bd(u,.508,1.));c*=1.-.26*bd(y,.7,.8055);if(p.z<-.04){c=mix(c,vec3(.03),bd(ax,-1.,.0042)*step(y,1.53));c*=1.-.35*bd(ax,.0125,.0145);float pk=(ax-.112)-(y-.97)*.34;c=mix(c,c*.25,bd(pk,-.0014,.0014)*bd(y,.90,1.045)*(1.-arm));c*=1.-.5*bd(y,1.196,1.1985)*bd(ax,.04,.128)*(1.-arm);}
  c*=1.-.32*bd(p.z,.004,.0065)*step(.13,ax)*(1.-arm);
  if(p.z>.02){float st=step(.45,fract(p.x*62.));c*=1.-(.45*bd(y,1.2015,1.2045)+.22*st*(bd(y,1.2085,1.2100)+bd(y,1.1955,1.1970)))*(1.-arm);if(y>1.335&&ax<.135&&p.z>.075){c=mix(c,uC[1],.75);c*=1.-.4*bd(length(vec2(p.x*.80,y-1.452)),.0905,.0930);}}
  if(arm>.5){float ob=dot(vRN,vec3(sd*.766,.6428,0.));c*=1.-.55*bd(p.z,-.0022,.0022)*bd(u,.135,.205)*step(.6,ob);c*=1.-.3*bd(u,.300,.3025);}
  if(y>1.516)c=vec3(.05);
  {vec3 q=arm>.5?vec3(p.z*14.,u*44.,p.y*5.):vec3(p.x*9.,y*34.+p.x*sd*9.,p.z*9.);float wr=n3(q)*.65+n3(q*2.3+4.)*.35;h=n3(p*vec3(62.,44.,62.))*.0008+n3(p*150.)*.0003+wr*wr*.0052*(arm>.5?1.:smoothstep(1.32,1.10,y)*.8+.3);c*=.90+.20*wr;}r=.58+.12*n3(p*30.);}
 else if(id<2.){if(y>.90)discard;c=uC[3];c*=1.-.28*bd(ax,.172,1.);c*=1.-.25*bd(y,.43,.63)*step(p.z,-.025);c=mix(c,vec3(.022),bd(y,-1.,.215));c=mix(c,vec3(.45),bd(p.z,.018,.0205)*step(.165,ax)*bd(y,.62,.80)*.7);c*=1.-.4*(bd(y,.2145,.2175)+bd(y,.630,.6325)*step(p.z,-.025)+bd(y,.4285,.431)*step(p.z,-.025));{vec3 q=vec3(p.x*13.,y*22.+p.z*16.,p.z*13.);float wr=n3(q)*.6+n3(q*2.4+9.)*.4;h=n3(p*vec3(52.,40.,52.))*.0009+n3(p*130.)*.0003+wr*wr*.0060;c*=.86+.28*wr;}r=.74;}
 else if(id<3.){vec3 s=vec3(sd*.766,.6428,0.);float b=dot(vRN,s);c=mix(vec3(.030),uC[2]*.55,smoothstep(.35,.6,b)*step(.555,u));c=mix(c,vec3(.17,.115,.07),smoothstep(-.35,-.65,b)*.8);if(u<.560)c=vec3(.028);h=n3(p*90.)*.0008;r=.66;}
 else if(id<4.){float q=max(max(bd(y,.1575,.1725),bd(y,.2075,.2225)),bd(y,.2605,.2755))*step(p.z,-.048);c=uC[7];c=mix(c,uC[7]*.32,bd(y,.028,.072)+bd(y,.128,.134)+bd(y,.302,.306));if(y>.316)c=vec3(.02);if(y<.028)c=vec3(.018);r=.30;if(q>.5){c=vec3(.62);m=.95;r=.28;}}
 else if(id<5.){if(FPV)discard;c=uC[4];c=mix(c,uC[2],bd(ax,-1.,.0175)*step(1.70,y)*.0);c=mix(c,vec3(.025),bd(y,-1.,1.598));c=mix(c,uC[2],bd(y,1.600,1.6075));c=mix(c,vec3(.006),vMu.x);r=mix(.26,.8,vMu.x);}
 else if(id<6.){if(FPV)discard;c=vec3(.022);r=.45;}
 else if(id<7.){if(FPV)discard;c=mix(vec3(1.,.40,.07),vec3(.42,.10,.62),smoothstep(-.10,.09,p.x+(1.645-y)*1.3));m=1.;r=.05;}
 else if(id<8.){if(FPV)discard;c=mix(vec3(.022),uC[2],bd(y,1.6340,1.6440));r=.85;h=sin(p.x*900.)*.0001;}
 else if(id<9.){if(FPV)discard;c=mix(vec3(.50,.31,.22),uC[8],bd(y,-1.,1.612));h=n3(p*120.)*.0006*step(y,1.612);r=.8;}
 else if(id<10.){float a=vMu.y,b=vMu.x;if(vRN.y>.5){float d=a*14.4+(b-.5)*.55;c=mix(uC[5],uC[6],bd(d,-9.,2.55)+bd(d,11.6,40.));c=mix(c,vec3(.86),bd(d,2.55,2.72)+bd(d,2.95,3.03)+bd(d,11.35,11.6));c=mix(c,uC[6],bd(b,.44,.56)*bd(d,3.4,5.3));c=mix(c,vec3(.86),bd(b,.30,.70)*(bd(d,9.35,9.5)+bd(d,9.7,9.85)+bd(d,10.05,10.35)));float s=n3(vec3(b*7.,a*330.,3.))*n3(vec3(b*120.,a*16.,1.));c=mix(c,c*.55+.18,smoothstep(.42,.6,s)*.6);if(uWide>.5){vec3 Y=vec3(.93,.56,.03),K=vec3(.018);float u=(b-.5)*2.,w=sin(a*9.5+.6)*.34,st=abs(u-w)-.20-.16*sin(a*21.),s2=abs(u+w*.9+.15)-.07;c=mix(Y,vec3(.90,.24,.05),smoothstep(.55,.95,a)*.75+smoothstep(.35,.05,a)*.6);c=mix(c,vec3(.90,.87,.80),smoothstep(.03,-.03,s2)*step(.10,a)*step(a,.93));c=mix(c,K,smoothstep(.03,-.03,st)*smoothstep(.05,.12,a)*smoothstep(.97,.90,a));c=mix(c,K,smoothstep(.955,.965,a)+smoothstep(.045,.035,a)+smoothstep(.93,.97,abs(u)));}if(a<.012)c=vec3(.03);r=.22;}else if(vRN.y<-.5){c=uWide>.5?mix(vec3(.93,.56,.03),vec3(.02),step(.30,vMu.y)*step(vMu.y,.72)):vec3(.028);r=.3;}else{c=vec3(.55);m=.9;r=.3;}}
 else if(id<11.){c=mix(vec3(.028),uC[6],bd(y,.020,1.));r=.38;}
 else if(id<12.){float t=vMu.y;c=t>-.079?mix(vec3(.02),uC[2],bd(t,.052,.06)):t>-.40?uC[6]:vec3(.70);m=t>-.079?0.:t>-.40?.3:.9;r=t>-.079?.8:.28;c=mix(c,vec3(.05),bd(t,-.62,-.605)+bd(t,-.42,-.40));if(t<-1.0){c=vec3(.03);m=0.;r=.6;}}
 else{if(FPV)discard;c=vec3(.040,.045,.052);c=mix(c,uC[2],bd(y,1.248,1.254)*step(.27,p.z)*bd(ax,-1.,.08));c*=1.-.5*bd(y,1.334,1.337);h=n3(p*70.)*.001;r=.72;}
 float w=uDust;if(id>9.&&id<10.&&vRN.y>.3)w=max(w,uWide>.5?.30+.20*smoothstep(.25,.6,abs(vMu.y-.45)):.55+.25*smoothstep(.25,.9,abs(vMu.y-.45)));if(id>3.&&id<4.)w=max(w,.42*smoothstep(.2,.7,vRN.y));if(id>10.&&id<11.)w=max(w,.5*smoothstep(.3,.8,vRN.y));if(id>1.&&id<2.)w=max(w,.45*smoothstep(.30,.18,y));
 if(w>.001){float d=smoothstep(.62,.80,n3(p*27.)*.30+n3(p*78.)*.27+n3(p*210.)*.23+vRN.y*.10+w*.52);c=mix(c,vec3(.86,.90,.95),d);r=mix(r,.92,d);m*=1.-d;h+=d*.0015*n3(p*200.);}}
`;
export function cloth(uB, pal, lite) {
  const un = { uB, uC: { value: pal.map(c => c.isColor ? c : C(c)) }, uDust: { value: 0 }, uFP: { value: 0 }, uGear: { value: new THREE.Vector4(1, 1, 1, 1) }, uWide: { value: 0 } };
  const m = std({ roughness: .7, envMapIntensity: 1 }, skinPatch); m.userData.un = un; m.defines.LITE = lite ? 1 : 0; const obc = m.onBeforeCompile; m.onBeforeCompile = s => { Object.assign(s.uniforms, un); obc(s); };
  const d = new THREE.ShaderMaterial({ uniforms: { uB, uGear: un.uGear, uWide: un.uWide }, vertexShader: '#include <common>\nuniform vec4 uGear;\n' + SKIN + 'void main(){vec4 q=skinM()*vec4(wide(position),1.);float id=mu.z+.5;if(id>9.&&id<12.&&(id<11.?(position.x<0.?uGear.x:uGear.y):(position.x<0.?uGear.z:uGear.w))<.5)q=vec4(0.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\ngl_Position=projectionMatrix*modelViewMatrix*q;}', fragmentShader: '#include <common>\n#include <packing>\nvoid main(){gl_FragColor=packDepthToRGBA(gl_FragCoord.z);}' });
  return { m, d, un };
}
function skinPatch(s) {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vR,vMu,vRN;uniform float uFP;' + SKIN).replace('#include <beginnormal_vertex>', 'mat4 sk=skinM();vec3 objectNormal=mat3(sk)*normal;').replace('#include <begin_vertex>', 'vec3 transformed=(sk*vec4(wide(position),1.)).xyz;vR=position;vMu=mu;vRN=normal;').replace('#include <project_vertex>', '#include <project_vertex>\nif(uFP>.5&&uFP<1.5&&-mvPosition.z<.3)gl_Position.z=gl_Position.w*(-.98-mvPosition.z*3.933);'); // your own sleeves are closer than the camera can normally see
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + PAINT).replace('#include <color_fragment>', 'float pR,pM,pH;paint(diffuseColor.rgb,pR,pM,pH);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=pR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=pM;')
    .replace('#include <normal_fragment_maps>', `#if LITE==0
      {vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),a=cross(sy,normal),b=cross(normal,sx);float dt=dot(sx,a);vec3 gr=sign(dt)*(dFdx(pH)*a+dFdy(pH)*b);normal=normalize((abs(dt)+1e-9)*normal-gr*.9);}
      #endif`);
}

// ---------- the skeleton ----------
const REST = { pelvis: V(0, .95, 0), spine: V(0, 1.08, .004), chest: V(0, 1.24, .006), head: V(0, 1.535, 0) }, UPV = V(0, 1, 0);
const bx = new THREE.Vector3(), by = new THREE.Vector3(), bz = new THREE.Vector3(), Ba = new THREE.Matrix4(), Bb = new THREE.Matrix4(), T = new THREE.Matrix4();
const basis = (o, d, s) => { bx.copy(d).normalize(); by.copy(s).addScaledVector(bx, -s.dot(bx)); if (by.lengthSq() < 1e-8) by.set(bx.y, bx.z, bx.x).addScaledVector(bx, -(bx.x * bx.y + bx.y * bx.z + bx.z * bx.x)); by.normalize(); bz.crossVectors(bx, by); return o.makeBasis(bx, by, bz); };
const eu = new THREE.Euler(), Qp = new THREE.Quaternion(), Qc = new THREE.Quaternion(), Qs = new THREE.Quaternion(), Qh = new THREE.Quaternion(), Qf = new THREE.Quaternion();
// Distances from the centre of the grip in the baked figure, in metres.
const POLE = 1.105;
function snowContact(d, height, plant) {
  const down = clamp((height + .012) / POLE, 0, 1);
  if (-d.y <= down && !plant) return;
  const y = Math.max(-down, lerp(d.y, -down, plant)), h = Math.hypot(d.x, d.z);
  if (h < 1e-6) d.z = 1;
  const k = Math.sqrt(1 - y * y) / (h < 1e-6 ? 1 : h);
  d.set(d.x * k, y, d.z * k);
}

// Swing the shaft to the outside tangent of the clothed leg. In the vertical
// plane containing its fore/aft motion, each section of the leg is a circle.
// Solve for sideways tilt, keeping the grip fixed and the shaft rigid.
function clearLeg(d, palm, side, hip, knee, ankle, foot, rotation) {
  const h = Math.hypot(d.y, d.z);
  if (h < .001) return;
  const y = d.y / h, z = d.z / h;
  let out = side * d.x;
  function miss(x, dy, dz, radius) {
    const along = dy * y + dz * z, across = dy * z - dz * y;
    if (along <= .01 || along > POLE + radius || Math.abs(across) >= radius) return;
    const r = Math.sqrt(radius * radius - across * across), dist2 = along * along + x * x;
    if (along * out - x * Math.sqrt(1 - out * out) >= r) return;
    out = Math.max(out, Math.min(.99, (x * Math.sqrt(Math.max(0, dist2 - r * r)) + along * r) / dist2));
  }
  for (let j = 0; j <= 8; j++) {
    const a = j < 4 ? hip : knee, b = j < 4 ? knee : ankle, t = (j < 4 ? j : j - 4) * .25;
    miss(side * (lerp(a.x, b.x, t) - palm.x), lerp(a.y, b.y, t) - palm.y, lerp(a.z, b.z, t) - palm.z, .132);
  }
  // Keep the basket outside the boot and the flared ski tail as well.
  for (let j = -7; j <= 6; j++) {
    const a = v(0, -.023, j * .13).applyQuaternion(rotation).add(foot);
    miss(side * (a.x - palm.x), a.y - palm.y, a.z - palm.z, .142);
  }
  if (out > side * d.x) {
    const k = Math.sqrt(1 - out * out);
    d.set(side * out, y * k, z * k);
  }
}

// The arm goes up, brushes from the far temple to the near one and comes down.
export const stroke = phase => smooth(.34, .70, phase);
export class Rig {
  constructor() { this.m = Array.from({ length: 20 }, () => new THREE.Matrix4()); this.u = { value: this.m }; this.s = { c: .3, e: 0, t: 0, th: 0, w: 0, look: 0, a: 0, h: [V(), V()], pd: [V(0, -1, 0), V(0, -1, 0)], pv: [V(), V()], hp: [V(), V()], hv: [V(), V()], tw: [0, 0], tip: [1.4, 1.4], init: 0 }; this.plants = [V(), V()]; this.eye = V(); this.hip = V(); this.tips = [V(), V()]; }
  // During a tumble the hip is not always the lowest part of the skier.
  // Probe the hard points of the posed body against the actual slope.
  support(group, height, soft, weight = 1) {
    let lift = -Infinity;
    const probe = (point, radius) => {
      point.applyQuaternion(group.quaternion).add(group.position);
      lift = Math.max(lift, height(point.x, point.z) + radius - point.y);
    };
    probe(cp(this.hip), .15);
    probe(v(0, 1.34, .01).applyMatrix4(this.m[2]), .16);
    probe(v(0, 1.665, -.012).applyMatrix4(this.m[3]), .145);
    for (let i = 0; i < 2; i++) {
      const side = i ? 'R' : 'L';
      probe(cp(M.J['sh' + side]).applyMatrix4(this.m[4 + i]), .083);
      probe(cp(M.J['el' + side]).applyMatrix4(this.m[6 + i]), .077);
      probe(cp(M.J['wr' + side]).applyMatrix4(this.m[8 + i]), .065);
      probe(cp(M.J['kn' + side]).applyMatrix4(this.m[12 + i]), .095);
      probe(cp(M.J['an' + side]).applyMatrix4(this.m[14 + i]), .10);
    }
    group.position.y += Math.max(0, lift - Math.min(.12, soft * .32)) * weight;
  }
  // Draw the tracks from the posed bases, including wedge and hockey stop angles.
  tracks(trails, tracks, group, b) {
    for (let i = 0; i < 2; i++) {
      const ski = this.m[16 + i], p = v(i ? .115 : -.115, -.044, .30).applyMatrix4(ski).applyQuaternion(group.quaternion).add(group.position);
      const right = v(1, 0, 0).transformDirection(ski).applyQuaternion(group.quaternion);
      right.y = 0; right.normalize();
      const soft = b.soft || 0, edge = Math.abs(b.edge || 0), brake = b.brake || 0;
      const cut = clamp(edge) * (1 - brake);
      const width = .051 + .015 * (b.wide || 0) + .035 * soft + .14 * brake - .014 * cut;
      const imprint = 1 - .85 * (b.ice || 0);
      const depth = clamp(.46 + .28 * cut + .40 * soft + .12 * brake) * imprint;
      trails.ski(tracks[i], p.x, p.z, right.x, right.z, width, depth, clamp(.22 + .43 * soft + .32 * cut + .36 * brake) * imprint);
      const tip = this.plants[i];
      if (tip.down && !tracks[i].planted && !(b.ice > .5)) {
        const hit = cp(tip).applyQuaternion(group.quaternion).add(group.position);
        trails.print(hit.x, hit.z, 0, 1, .055 + .018 * soft, clamp(.62 + .36 * soft));
      }
      tracks[i].planted = tip.down;
    }
  }
  turn(i, a, q, p) { this.m[i].makeRotationFromQuaternion(q).setPosition(p).multiply(T.makeTranslation(-a.x, -a.y, -a.z)); } // rest joint a goes to p, turned by q
  bone(i, a, d0, s0, p, d, s) { basis(Ba, d, s); basis(Bb, d0, s0).transpose(); this.m[i].multiplyMatrices(Ba, Bb).setPosition(p).multiply(T.makeTranslation(-a.x, -a.y, -a.z)); }
  /** crouch 0..1, lean in radians (+ right), edge -1..1, tuck, wedge, push 0..1 through a double pole push, tap [side,0..1] a pole plant, air, sit on a chair, flail in a fall */
  pose(q, dt) {
    const S = this.s, J = M.J, k = r => S.init ? damp(r, dt) : 1, tm = q.time || 0; S.c += (clamp(q.crouch ?? .22) - S.c) * k(11); S.e += ((q.edge || 0) - S.e) * k(9); S.t += ((q.tuck || 0) - S.t) * k(5); S.th += (clamp(q.lean || 0, -1.05, 1.05) - S.th) * k(10); S.w += ((q.wedge || 0) - S.w) * k(6); S.look += ((q.look || 0) - S.look) * k(5); S.a += ((q.air ? 1 : 0) - S.a) * k(8);
    S.li = (S.li || 0) + ((q.lie || 0) - (S.li || 0)) * k(4.5); const phase = q.wipe ?? -1, reach = smooth(0, .34, phase) * (1 - smooth(.70, 1, phase)), sweep = stroke(phase);
    const pu = q.air || q.lie || q.sit || q.rail || q.falling ? 0 : q.push || 0, pushing = smooth(0, .16, pu) * (1 - smooth(.76, 1, pu));
    const li = S.li, c = lerp(S.c, .27, pushing) * (1 - li * .9) * (1 - .28 * reach), e = S.e, t = S.t * (1 - reach * .75) * (1 - pushing), th = q.rail || q.sit ? 0 : S.th, ae = Math.abs(e), side = Math.sign(e) || 1, sit = q.sit || 0, fl = q.flail || 0, a = q.air ? S.a : 0, n = (i, f = 1) => Math.sin(tm * f * 5.1 + i * 2.4) * .6 + Math.sin(tm * f * 8.3 + i * 5.1) * .4;
    // A wobble throws the arms out, but only a fall can pull a boot off the snow.
    const loose = q.falling || li > .15 ? fl : 0, wedge = q.rail || q.air ? 0 : S.w;
    // Shuffle the skis in turn when stepping backwards from a stop.
    S.back = (S.back || 0) + ((q.backing ? Math.sin(tm * 7.6) : 0) - (S.back || 0)) * k(16);
    const stride = sit || q.falling || q.air || q.rail ? 0 : S.back * .115;
    const pw = pu ? (pu < .22 ? pu / .22 : pu < .62 ? 1 - (pu - .22) / .4 * 2 : -1 + (pu - .62) / .38) : 0, crunch = pu ? Math.max(0, -pw) * .7 + (pw > 0 ? .15 * pw : 0) : 0; // hands: forward 1, behind -1
    const H = sit ? .62 : lerp(.965, .60, clamp(c + crunch * .30 + a * .12 + fl * .35)) - .02 * ae + Math.sin(tm * 1.9) * .003, hip = this.hip.set(Math.sin(th) * H * .97, Math.cos(th) * H, .015 + .11 * c + .15 * t + crunch * .10 + a * .02);
    const pitch = sit ? -.02 : .16 + .46 * c + .66 * t + crunch * .75 - a * .06 + fl * .5 * (1 - li) - li * .12, rollP = th * .62, rollC = th * .40 - e * .05, yawP = -e * .14, yawC = -e * .32 + (q.counter || 0);
    Qp.setFromEuler(eu.set(-pitch * .55 - .05, yawP, -rollP, 'YZX')); Qc.setFromEuler(eu.set(-pitch, yawC + fl * n(7) * .4, -rollC + fl * n(8) * .3, 'YZX')); Qs.slerpQuaternions(Qp, Qc, .5);
    this.turn(0, REST.pelvis, Qp, hip); const sp = v(0, .13, .004).applyQuaternion(Qp).add(hip); this.turn(1, REST.spine, Qs, sp); const ch = v(0, .16, .002).applyQuaternion(Qs).add(sp); this.turn(2, REST.chest, Qc, ch);
    const hd = v(0, .295, -.006).applyQuaternion(Qc).add(ch); Qh.setFromEuler(eu.set(sit ? -.05 : -.06 - pitch * .22 + t * .06 + crunch * -.1, yawC * .3 + S.look - e * .18, -th * .16, 'YZX')); this.turn(3, REST.head, Qh, hd); this.eye.set(0, .118, -.105).applyQuaternion(Qh).add(hd);
    for (let i = 0; i < 2; i++) {
      const g = i ? 1 : -1, L = i ? 'R' : 'L', inside = g === side, hw = .130 + .030 * ae + wedge * .13 + a * .015 + loose * .06;
      // boots and skis
      // Even in a wedge the powder ski noses must fit between the boots.
      const yaw = g * wedge * .19 + loose * n(i + 6) * .065;
      const roll = sit ? 0 : th * (inside ? .98 : 1.06) * (1 - a * .6) - wedge * g * .16 + loose * n(i + 11) * .4;
      const base = .044 * Math.cos(roll) + (q.wide ? .062 : .05) * Math.abs(Math.sin(roll));
      const f = sit ? v(g * .125, hip.y - .475 + Math.sin(tm * 1.1 + i * 2) * .012, hip.z - .475 + Math.sin(tm * .8 + i) * .02) : v(g * hw + loose * n(i) * .04, base + a * (.03 + .03 * (inside ? 1 : 0)) + loose * (.10 + .09 * n(i + 2)), g * stride + (inside ? -.10 : .055) * ae + loose * n(i + 4) * .22);
      Qf.setFromEuler(eu.set(sit ? .12 + Math.sin(tm * .9 + i) * .03 : a * .10 + loose * n(i + 9) * .5, sit ? 0 : yaw, -roll, 'YXZ'));
      const o = v(g * .115, 0, 0); this.turn(14 + i, o, Qf, f); this.turn(16 + i, o, Qf, f); const ank = v(0, .105, .012).applyQuaternion(Qf).add(f), hj = v(g * .095, -.02, 0).applyQuaternion(Qp).add(hip); this.tips[i].set(0, -.03, -.92).applyQuaternion(Qf).add(f);
      const kh = v(th * .5 + g * (.05 - wedge * .15 + loose * .12) + loose * n(i + 13) * .07, sit ? .5 : .05, -1).normalize(), kn = joint(ank, hj, .4004, .4254, kh), up = v().subVectors(kn, ank), tu = v().subVectors(hj, kn);
      this.bone(12 + i, J['kn' + L], v().subVectors(J['kn' + L], J['an' + L]), v(0, 0, -1), kn, up, kh); this.bone(10 + i, J['hip' + L], v().subVectors(J['hip' + L], J['kn' + L]), v(0, 0, -1), hj, tu, kh);
      // arms, hands and poles
      // Both cameras use the same shoulder sockets, arm lengths and hands.
      const wipe = i ? reach : 0, sh = v().subVectors(J['sh' + L], REST.chest).applyQuaternion(Qc).add(ch);
      const tap = !pu && !sit && !q.air && q.tap?.[0] === g ? Math.sin(clamp(q.tap[1]) * Math.PI) * (1 - wipe) : 0;
      const plant = pu ? smooth(.13, .23, pu) * (1 - smooth(.55, .69, pu)) : smooth(.35, .95, tap);
      // Smooth in shoulder space so a fast edge change cannot leave a hand behind the body.
      const w = v(g * (.175 - .085 * t + .04 * ae) + .006 * Math.sin(tm * 1.3 + i * 2),
        -.24 + (inside ? .03 : -.05) * ae + .09 * t + .006 * Math.sin(tm * 1.7 + i), -.40 - .045 * t - .04 * c);
      w.z -= g * stride * .7;
      if (sit) w.set(g * .005, -.20, -.42);
      if (pu) w.lerp(v(g * (.18 - .025 * pw), lerp(-.44, -.20, pw * .5 + .5), lerp(.26, -.41, pw * .5 + .5)), pushing);
      if (tap) w.add(v(-g * .02, .025 * tap, -.11 * tap));
      if (li) w.lerp(v(g * (.40 + .06 * i), i ? -.02 : -.24, .05), li);
      if (a) w.add(v(g * .10 * a, .10 * a + .02 * a * n(i), -.02 * a));
      if (fl) w.add(v(g * .12 * fl + n(i + 20) * .16 * fl, .28 * fl + n(i + 22) * .18 * fl, n(i + 24) * .22 * fl));
      const h = S.h[i]; if (!S.init) h.copy(w); h.lerp(w, k(pu ? 22 : 13));
      const target = cp(h).add(sh);
      if (!sit) {
        target.x = hip.x + g * Math.max(.31 + .06 * ae + .08 * S.w, g * (target.x - hip.x));
        target.y = Math.max(target.y, kn.y + .24);
      }
      if (wipe) {
        const touch = v(lerp(-.085, .174, sweep), 1.621, -.267 + .026 * (1 - smooth(0, .26, sweep)) + .074 * sweep ** 3 + .012 * smooth(.50, .68, sweep)).applyMatrix4(this.m[3]);
        target.lerp(touch, wipe);
        target.z -= .105 * Math.sin(wipe * Math.PI);
      }
      const eh = v(g * (.62 - .2 * t), -.72, .50).applyQuaternion(Qc).lerp(v(g * .62, -.9, .25), .55);
      if (sit) eh.set(g * .18, -.95, .04);
      if (wipe) eh.lerp(v(.88, -.55, -.65).applyQuaternion(Qh), wipe);
      const el = joint(sh, target, .285, .262, eh), ch0 = v().subVectors(target, sh).normalize(), eo = cp(eh).addScaledVector(ch0, -eh.dot(ch0)).normalize(), wr = v().subVectors(target, el).setLength(.262).add(el), fd = v().subVectors(wr, el), ud = v().subVectors(el, sh), d0 = v(g * .6428, -.766, 0);
      this.bone(4 + i, J['sh' + L], d0, v(0, 0, 1), sh, ud, eo);
      const pd = v(g * (.17 + .04 * t), -1, .42 + .55 * c + 1.9 * t);
      if (sit) pd.set(g * .03, -.55, -.84);
      if (pu) pd.lerp(v(g * .13, -1, lerp(1.35, .22, pw * .5 + .5)), pushing);
      if (tap) pd.lerp(v(g * .14, -1, .08), tap);
      if (a) pd.z += .5 * a;
      if (q.rail) pd.z += 1.1;
      if (fl) pd.lerp(v(g * .85 + n(i + 30) * .65, -.3 + n(i + 32) * .6, .6 + n(i + 34)), fl);
      if (wipe) {
        // Carry the pole forward of the other hand before reaching across.
        pd.normalize().lerp(v(.48, -.60, -.85), smooth(0, .65, wipe));
      }
      pd.normalize();
      const keepAboveSkis = !sit && !q.lie && !q.falling;
      if (keepAboveSkis) snowContact(pd, wr.y - .045, plant);
      // The pole hangs from the grip and swings: it follows where the hand sends it, a little late, and keeps going when the hand stops.
      const P = S.pd[i], W = S.pv[i], hp = S.hp[i], hv = S.hv[i]; if (!S.init) { P.copy(pd); W.set(0, 0, 0); hp.copy(wr); hv.set(0, 0, 0); } else if (dt > 0) { const dt2 = Math.min(dt, .066), N = Math.ceil(dt2 / .012), e = dt2 / N, firm = tap || pu || sit || wipe, K = firm ? 260 : 105, D = firm ? 24 : 9.5, nv = v().subVectors(wr, hp).multiplyScalar(1 / dt2), dv = v().subVectors(nv, hv).clampLength(0, 2.4); W.addScaledVector(dv, firm ? -.12 : -.55); hv.copy(nv); hp.copy(wr); for (let k = 0; k < N; k++) { W.addScaledVector(v().subVectors(pd, P), K * e).multiplyScalar(Math.exp(-D * e)); P.addScaledVector(W, e).normalize(); } W.addScaledVector(P, -W.dot(P)); }
      if (wipe) P.lerp(pd, wipe).normalize();
      if (keepAboveSkis) snowContact(P, wr.y - .045, plant);
      const grip = cp(wr).addScaledVector(fd, .25); // approximate the hand until its rotation is known
      clearLeg(P, grip, g, hj, kn, ank, f, Qf);
      // The forearm turns a hand from thumb up (n0, away from where the elbow sticks out) about 70 degrees inward and 80 outward, and not in an instant. A pole along the forearm, or on the far side of it, says nothing about which way the hand should face, so then the hand stays easy.
      fd.normalize(); const G = cp(P).negate(), n0 = cp(eo).addScaledVector(fd, -eo.dot(fd)).normalize().negate(), b0 = v().crossVectors(fd, n0).multiplyScalar(g), c0 = G.dot(fd), x0 = G.dot(n0), y0 = G.dot(b0), a0 = Math.atan2(y0, x0), was = S.tw[i], to = lerp(.45, clamp(a0, -1.22, 1.4), smooth(.10, .42, Math.hypot(x0, y0)) * (1 - smooth(1.75, 2.6, Math.abs(a0)))), tw = S.tw[i] = S.init ? was + clamp((to - was) * k(13), -6.5 * dt, 6.5 * dt) : to, u0 = cp(n0).multiplyScalar(Math.cos(tw)).addScaledVector(b0, Math.sin(tw)); this.bone(6 + i, J['el' + L], d0, v(0, 0, 1), el, fd, cp(n0).multiplyScalar(-Math.cos(tw * .4)).addScaledVector(b0, -Math.sin(tw * .4)));
      // A wrist tips about 22 degrees toward the thumb and 36 toward the little finger, no further; past that the pole turns inside the loose grip instead.
      const s1 = G.dot(u0), ti = S.tip[i] += (clamp(s1 > 0 ? Math.atan2(s1, c0) : c0 > 0 ? 0 : 3.1416, .942, 1.955) - S.tip[i]) * k(16), Gh = cp(u0).multiplyScalar(Math.sin(ti)).addScaledVector(fd, Math.cos(ti)).normalize(), an = Math.acos(clamp(Gh.dot(G), -1, 1)), lo = .68 + .22 * t; /* looser in a tuck, where the pole lies along the forearm */ if (an > lo) { const s0 = Math.sin(an), k = lo / an; G.multiplyScalar(Math.sin(k * an) / s0).addScaledVector(Gh, Math.sin((1 - k) * an) / s0).normalize(); P.copy(G).negate(); }
      this.bone(8 + i, J['wr' + L], v(0, 0, -1), d0, wr, Gh, fd); const palm = v().copy(J['wr' + L]).add(v(g * .0333, -.0739, 0)).applyMatrix4(this.m[8 + i]);
      // The wrist and the spring both moved the tip. Enforce contacts on the
      // final shaft, measured from the palm rather than the wrist joint.
      if (keepAboveSkis) snowContact(P, palm.y, plant);
      clearLeg(P, palm, g, hj, kn, ank, f, Qf);
      this.plants[i].copy(palm).addScaledVector(P, POLE);
      this.plants[i].down = keepAboveSkis && plant > .35 && this.plants[i].y < .045;
      G.copy(P).negate();
      this.bone(18 + i, J['wr' + L], UPV, v(0, 0, -1), palm, G, fd);
    } S.init = 1; return this;
  }
}
function joint(a, b, l1, l2, hint) { const d = v().subVectors(b, a), L = clamp(d.length(), Math.abs(l1 - l2) + .003, l1 + l2 - .003); if (d.lengthSq() < 1e-8) d.set(0, 0, -1); d.normalize(); const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), n = cp(hint).addScaledVector(d, -hint.dot(d)); if (n.lengthSq() < 1e-6) n.set(1, 0, 0); n.normalize(); return cp(a).addScaledVector(d, x).addScaledVector(n, h); }

// jacket, yoke, stripe, trousers, helmet, ski, ski accent, boots, neck warmer
export const PALETTES = [
  ['#2457ab', '#17305f', '#f2a21c', '#1b2230', '#f1efe8', '#e9e6de', '#d8481f', '#e0561c', '#1a1d22'], ['#c23a22', '#7c1f16', '#f3ead6', '#2a2d33', '#22262b', '#20242a', '#e8b52a', '#23272d', '#2f6fb0'], ['#2f8a63', '#17503c', '#f0d24a', '#33302c', '#e8e6df', '#f0eee6', '#2f8a63', '#c9ccd0', '#262a2e'],
  ['#e7b02c', '#23292f', '#f7f4ea', '#232a31', '#1d2125', '#1f5fa8', '#f2ede0', '#eceae4', '#b43a22'], ['#7a3f97', '#46205c', '#8fd0c4', '#1f2329', '#ece9e2', '#2b2e33', '#8fd0c4', '#1e2227', '#33373c'], ['#e8e5dc', '#5b7f9a', '#d9552c', '#4b5a45', '#d9552c', '#31363b', '#d9552c', '#2a2e33', '#5b7f9a'],
  ['#23272d', '#3c434b', '#4fb0c6', '#8a8172', '#4fb0c6', '#e6e3da', '#23272d', '#e8e5dd', '#202428'], ['#3f9dbd', '#1f5f7c', '#fff4d8', '#e7e4dc', '#f4f2ec', '#d6446a', '#f2efe6', '#d6446a', '#f4f2ec'], ['#d6446a', '#8a2241', '#fbe9ec', '#22262c', '#f1eee7', '#f0ede4', '#3f9dbd', '#f1efe9', '#d6446a'], ['#cf6a1f', '#2c3136', '#f6e7cf', '#3b3f45', '#2a2d31', '#23272c', '#cf6a1f', '#d8d5cd', '#2a2d31'] ];
const nearShadowOne = m => { m.onBeforeShadow = (r, o, c, sc, g) => { if (sc.right > 200) { m.userData.r = [g.drawRange.start, g.drawRange.count]; g.setDrawRange(0, 0); } }; m.onAfterShadow = (r, o, c, sc, g) => { if (sc.right > 200) g.setDrawRange(...m.userData.r); }; };
export class Skier {
  constructor(scene, { pal = PALETTES[0], level = 0, lite } = {}) { this.rig = new Rig(); const { m, d, un } = cloth(this.rig.u, pal, lite ?? level > 0); this.un = un; this.group = new THREE.Group(); this.mesh = new THREE.Mesh(M.geo[level], m); this.mesh.customDepthMaterial = d; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = level > 0; nearShadowOne(this.mesh); this.level = level; this.group.add(this.mesh); scene.add(this.group); }
  setLevel(l) { if (l !== this.level) { this.level = l; this.mesh.geometry = M.geo[l]; } }
  pose(q, dt) { return this.rig.pose(q, dt); }
  /** The two skis and two poles as loose pieces, cut from the same figure. */
  pieces() {
    const g0 = M.geo[0], mu = g0.attributes.mu, ps = g0.attributes.position, ix = g0.index, sets = [[], [], [], []]; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), k = mu.getZ(a); if (k < 8.5 || k > 11.5) continue; sets[(k > 10.5 ? 2 : 0) + (ps.getX(a) < 0 ? 0 : 1)].push(a, ix.getX(i + 1), ix.getX(i + 2)); }
    const still = { value: Array.from({ length: 20 }, () => new THREE.Matrix4()) }; return sets.map((L, i) => { const g = new THREE.BufferGeometry(); for (const k in g0.attributes) g.setAttribute(k, g0.attributes[k]); g.setIndex(L); const { m, d, un } = cloth(still, this.un.uC.value, false); un.uC = this.un.uC; un.uWide = d.uniforms.uWide = this.un.uWide; const o = new THREE.Group(), q = new THREE.Mesh(g, m), s = i % 2 ? 1 : -1, w = M.J['wr' + (i % 2 ? 'R' : 'L')], c = i < 2 ? V(s * .115, -.030, -.05) : V(w.x, w.y - .50, w.z); q.position.copy(c).negate(); q.customDepthMaterial = d; q.castShadow = q.receiveShadow = true; q.frustumCulled = false; nearShadowOne(q); o.add(q); o.pivot = c; return o; });
  }
  recolor(p) { p.forEach((c, i) => this.un.uC.value[i].set(c)); }
}
/** People's shadows only matter close by. */
export const nearShadow = m => { m.onBeforeShadow = (r, o, c, sc) => { if (sc.right > 200) { m.userData.c = m.count; m.count = 0; } }; m.onAfterShadow = (r, o, c, sc) => { if (sc.right > 200) m.count = m.userData.c; }; return m; };
/** One posed figure repeated many times, in more or less detail depending on how close each one is. */
export function troop(scene, rig, pal, count, uFP = 0) {
  const { m, d, un } = cloth(rig.u, pal, true); un.uFP.value = uFP; const far = [13, 45, 1e9], ims = [[1, Math.min(count, 40)], [2, count], [3, count]].map(([lv, n]) => { const im = new THREE.InstancedMesh(M.geo[lv], m, n); im.customDepthMaterial = d; im.castShadow = lv < 3; im.receiveShadow = true; im.frustumCulled = false; im.count = 0; im.cap = n; scene.add(im); return lv < 3 ? nearShadow(im) : im; });
  return { rig, begin() { for (const im of ims) im.count = 0; }, add(q, dist) { for (let k = 0; k < 3; k++) if (dist < far[k] && ims[k].count < ims[k].cap) { ims[k].setMatrixAt(ims[k].count++, q); return; } }, end() { for (const im of ims) { im.visible = im.count > 0; im.instanceMatrix.needsUpdate = true; } } };
}
/** Seated riders for the chairs: a few people, repeated down every line. */
export const riders = (scene, count) => [3, 1, 6, 7, 2, 9].map((p, i) => { const r = new Rig(); r.pose({ crouch: .3, sit: 1, time: i * 3.7, look: [.3, -.25, 0, .4, -.4, .1][i] }, 1); return Object.assign(troop(scene, r, PALETTES[p], count), { hip: r.hip.clone() }); });
export const geometry = l => M.geo[l];
