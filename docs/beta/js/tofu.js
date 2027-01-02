// Tofu: an original, small short-haired cat with her own skis. No model downloads.
// Static coloured geometry is batched into three meshes; the tail is the only moving part.
import { THREE as T, V, clamp, damp, std } from './core.js';

function batch() {
  const p = [], n = [], c = [];
  return {
    add(g, color, x, y, z, sx = 1, sy = 1, sz = 1, rz = 0, rx = 0) {
      g.scale(sx, sy, sz).rotateZ(rz).rotateX(rx).translate(x, y, z);
      const b = g.index ? g.toNonIndexed() : g, pos = b.getAttribute('position'), norm = b.getAttribute('normal'), col = new T.Color(color);
      for (let i = 0; i < pos.count; i++) {
        p.push(pos.getX(i), pos.getY(i), pos.getZ(i));
        n.push(norm.getX(i), norm.getY(i), norm.getZ(i));
        c.push(col.r, col.g, col.b);
      }
      if (b !== g) b.dispose(); g.dispose();
    },
    geometry() {
      const g = new T.BufferGeometry();
      for (const [name, a] of [['position', p], ['normal', n], ['color', c]]) g.setAttribute(name, new T.Float32BufferAttribute(a, 3));
      g.computeBoundingSphere(); return g;
    }
  };
}
const gray = '#777777', dark = '#626368', light = '#92918e', blue = '#419dd1';
let shared = null, users = 0;
function model() {
  const b = batch(), s = batch(), t = batch();
  const ball = (x,y,z,a,d,e,col=gray,rz=0,rx=0) => b.add(new T.SphereGeometry(1, 12, 8), col,x,y,z,a,d,e,rz,rx);
  // A long, compact body, rounded cheeks, large triangular ears, narrow muzzle.
  ball(0,.26,.045,.115,.125,.235);
  ball(0,.285,-.13,.10,.105,.13);
  ball(0,.36,-.235,.115,.109,.102);
  for (const k of [-1,1]) {
    ball(k*.046,.323,-.302,.049,.041,.041,light);
    b.add(new T.ConeGeometry(1,1,4),gray,k*.075,.475,-.222,.055,.136,.036,-k*.25);
    b.add(new T.ConeGeometry(1,1,3),'#a18b8b',k*.078,.481,-.254,.031,.083,.014,-k*.25);
    ball(k*.051,.383,-.323,.023,.015,.012,'#b1b37b',k*.18);
    ball(k*.051,.383,-.334,.006,.012,.004,'#1e2324');
    ball(k*.046,.389,-.336,.003,.003,.002,'#eeeece');
    for (const z of [-.14,.19]) {
      ball(k*.083,.155,z,.041,.105,.047,gray,0,z>0?.18:-.1);
      ball(k*.083,.067,z-.025,.043,.032,.06,light);
    }
    // Subtle cheek whiskers, merged with the coat.
    for (let i=0;i<3;i++) {
      const a=V(k*.065,.324-i*.009,-.326), q=V(k*(.144+i*.003),.33-i*.022,-.342), dir=q.clone().sub(a), g=new T.CylinderGeometry(.0012,.0012,dir.length(),4);
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),dir.normalize()));
      const m=a.add(q).multiplyScalar(.5); b.add(g,'#b3b0a9',m.x,m.y,m.z);
    }
    // Two tiny skis with upturned ends, bindings and a blue top strip.
    const x=k*.085;
    s.add(new T.BoxGeometry(.069,.022,.68),'#253747',x,.022,.012);
    s.add(new T.BoxGeometry(.059,.008,.64),blue,x,.036,.012);
    s.add(new T.BoxGeometry(.069,.023,.115),blue,x,.045,-.373,1,1,1,0,.30);
    s.add(new T.BoxGeometry(.069,.023,.075),blue,x,.035,.386,1,1,1,0,-.23);
    for (const z of [-.14,.19]) s.add(new T.BoxGeometry(.073,.014,.068),'#354853',x,.047,z);
  }
  ball(0,.336,-.341,.024,.017,.014,'#363135');
  ball(0,.305,-.331,.028,.011,.011,dark);
  // Dark collar with a little circular blue tag and silver edge, as in the photos.
  b.add(new T.TorusGeometry(.085,.009,6,18),'#303337',0,.294,-.17,1,1,.9,0,Math.PI/2);
  b.add(new T.CylinderGeometry(.026,.026,.006,16),'#b8babb',0,.239,-.251,1,1,1,0,Math.PI/2);
  b.add(new T.CylinderGeometry(.021,.021,.007,16),blue,0,.239,-.256,1,1,1,0,Math.PI/2);
  // Long, tapering tail with an upward curl; the root stays at the rump.
  const curve = new T.CatmullRomCurve3([V(0,0,0),V(0,.062,.102),V(.021,.12,.205),V(.043,.20,.248),V(.045,.235,.218)]);
  t.add(new T.TubeGeometry(curve,16,.025,7,false),gray,0,0,0);
  t.add(new T.SphereGeometry(.025,8,6),dark,.045,.235,.218);
  const canvas=document.createElement('canvas'); canvas.width=256; canvas.height=80;
  const ctx=canvas.getContext('2d'); ctx.fillStyle='#18333ee8'; ctx.beginPath(); ctx.roundRect(40,8,176,64,28); ctx.fill();
  ctx.fillStyle='#ffffff'; ctx.font='bold 42px sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText('Tofu',128,42);
  const tex=new T.CanvasTexture(canvas); tex.colorSpace=T.SRGBColorSpace;
  return { body:b.geometry(), skis:s.geometry(), tail:t.geometry(), mat:std({vertexColors:true,roughness:.91}), tag:new T.SpriteMaterial({map:tex,depthTest:true,depthWrite:false}) };
}
export class Tofu {
  constructor(X) {
    this.X=X; if (!shared) shared=model(); users++;
    const g=this.group=new T.Group(); this.fig={group:g};
    this.body=new T.Mesh(shared.body,shared.mat); this.skis=new T.Mesh(shared.skis,shared.mat); this.tail=new T.Mesh(shared.tail,shared.mat);
    this.tail.position.set(0,.29,.244);
    this.tag=new T.Sprite(shared.tag); this.tag.position.set(0,.67,0); this.tag.scale.set(.9,.28125,1);
    g.add(this.body,this.skis,this.tail,this.tag); X.scene.add(g); g.visible=false;
    this.p=V(); this.owner=V(); this.v=V(); this.n=V(0,1,0); this.a=V(); this.b=V(); this.matrix=new T.Matrix4(); this.q=new T.Quaternion();
    this.lost=true; this.side=1; this.h=0; this.time=0; this.sp=0; this.pad=.04; this.mode='rest';
  }
  clear(x,z) { const G=this.X.G; return (!G.inside || G.inside(x,z)) && !this.X.hits(x,z,G.height(x,z)+.16,this.pad); }
  target(o,side=this.side,extra=0) {
    const vx=o.v?.x||0,vz=o.v?.z||0,speed=Math.hypot(vx,vz),fx=speed>1?vx/speed:Math.sin(o.h),fz=speed>1?vz/speed:-Math.cos(o.h);
    const a=side*(1.5+Math.min(1,o.speed*.035)+extra), b=o.lead && o.speed>1?3.5+o.speed*.08 : o.speed>1?-1.15-o.speed*.06:.35;
    return [o.p.x-fz*a+fx*b,o.p.z+fx*a+fz*b];
  }
  place(o) {
    for (const k of [this.side,-this.side]) for(const e of [0,.8,1.6]) {
      const [x,z]=this.target(o,k,e);
      if (this.clear(x,z)){this.side=k;this.p.set(x,this.X.G.height(x,z),z);this.v.set(0,0,0);this.h=o.h;this.lost=false;return true;}
    }
    return false;
  }
  update(dt,o) {
    dt=clamp(dt,0,.1); this.time+=dt;
    const g=this.group, G=this.X.G;
    if(o.chair) {
      const {L,t,seat,lap}=o.chair;
      this.X.chairFrame(L,t,this.matrix);
      this.p.set((Math.min(seat,L.seats-1)-(L.seats-1)/2)*.53,-L.hang+(lap?.27:.055),lap?-.24:.04).applyMatrix4(this.matrix);
      g.position.copy(this.p);g.quaternion.setFromRotationMatrix(this.matrix);this.chair=L;this.mode='chair';this.skis.visible=false;this.sp=0;this.lost=true;
      this.tail.rotation.y=.24*Math.sin(this.time*2);g.visible=true;this.tag.visible=true;return;
    }
    this.chair=null; this.skis.visible=true;
    const jump=this.owner.distanceTo(o.p)>7+o.speed*dt*4;this.owner.copy(o.p);
    if(this.lost||jump||Math.hypot(this.p.x-o.p.x,this.p.z-o.p.z)>24) {
      if(!this.place(o)){g.visible=false;this.lost=true;return;}
      this.v.copy(o.v||this.v).y=0;
    }
    let [tx,tz]=this.target(o);
    if(!this.clear(tx,tz)) {
      const [x,z]=this.target(o,-this.side);
      if(this.clear(x,z)){this.side=-this.side;tx=x;tz=z;}
    }
    const ex=tx-this.p.x,ez=tz-this.p.z;
    this.a.set((o.v?.x||0)+ex*2.4,0,(o.v?.z||0)+ez*2.4);
    if(o.speed<.6&&Math.hypot(ex,ez)<.12)this.a.set(0,0,0);
    this.a.clampLength(0,Math.max(5,o.speed+5));this.v.lerp(this.a,damp(8,dt));
    // Avoid solid objects without modifying the owner's movement. Substeps prevent tunnelling.
    const len=this.v.length()*dt, steps=Math.max(1,Math.ceil(len/.28));
    for(let j=0;j<steps;j++){
      const x=this.p.x+this.v.x*dt/steps,z=this.p.z+this.v.z*dt/steps;
      if(this.clear(x,z)&&Math.hypot(x-o.p.x,z-o.p.z)>.65){this.p.x=x;this.p.z=z;}
      else {this.v.multiplyScalar(.35);break;}
    }
    this.sp=this.v.length(); this.mode=o.speed<.6?'rest':'ski';
    const h=this.sp>.35?Math.atan2(this.v.x,-this.v.z):o.h;
    this.h+=Math.atan2(Math.sin(h-this.h),Math.cos(h-this.h))*damp(9,dt);
    G.normal(this.p.x,this.p.z,this.n,.37);
    this.a.set(-Math.sin(this.h),0,Math.cos(this.h));this.a.addScaledVector(this.n,-this.a.dot(this.n)).normalize();this.b.crossVectors(this.n,this.a).normalize();
    this.matrix.makeBasis(this.b,this.n,this.a);this.q.setFromRotationMatrix(this.matrix);
    g.quaternion.copy(this.q);this.p.y=G.height(this.p.x,this.p.z)+.025;g.position.copy(this.p);
    this.tail.rotation.y=Math.sin(this.time*(this.sp>1?5:2))*.18;
    const distance=this.X.cam().position.distanceTo(this.p);g.visible=distance<120;this.tag.visible=distance<32;
  }
  remove() {
    this.X.scene.remove(this.group);
    if(--users===0){shared.body.dispose();shared.skis.dispose();shared.tail.dispose();shared.mat.dispose();shared.tag.map.dispose();shared.tag.dispose();shared=null;}
  }
}
