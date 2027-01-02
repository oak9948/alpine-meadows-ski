// The things regulars steer by: the towers on Ward Peak and the summit, map boards, fences, banners, the avalanche pipe on Peril Ridge.
// Checked against the resort's own summit camera, aerial photographs and people's ski videos.
import { THREE, V, clamp, lerp, rng } from './core.js';
import { heightBase, levelAt, groomAt, pointOn } from './terrain.js';
import { Parts, board, facing, FONT } from './parts.js';
import { run, lifts } from './runs.js';
import { boards, hangAt, place } from './signs.js';
const SNOW = '#e9eef4', STEEL = '#8b9396', at = (x, z, ry = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, levelAt(x, z), z);
function lattice(P, h, w0, w1, c = STEEL, legs = 4) { // an open steel mast standing at the middle of the current frame
  const leg = (k, y) => { const a = (k + .5) / legs * 6.283, r = lerp(w0, w1, y / h) * .71; return V(Math.cos(a) * r, y, Math.sin(a) * r); }, n = Math.max(3, Math.round(h / ((w0 + w1) * .55))); for (let k = 0; k < legs; k++) { P.rod(leg(k, -2), leg(k, h), .05, c, { s: 5, m: .3 }); for (let i = 0; i < n; i++) { const y0 = i / n * h, y1 = (i + 1) / n * h; P.rod(leg(k, y0), leg((k + 1) % legs, y1), .022, c, { s: 4, m: .3 }).rod(leg((k + 1) % legs, y0), leg(k, y1), .022, c, { s: 4, m: .3 }).rod(leg(k, y1), leg((k + 1) % legs, y1), .026, c, { s: 4, m: .3 }); } }
}
/** Everything that stays where it was built, whatever the snow does. */
export function build(scene, solids) {
  const P = new Parts(), hit = (x, z, r, h, why) => solids.push({ x, z, r, h, why });
  // Ward Peak: a tall mast and its flat-roofed building on the west side, a shorter dish mast and a white cabin on the east
  P.at(at(-747, 724)); lattice(P, 17, 2.4, 1.1); P.rod(V(0, 17, 0), V(0, 20, 0), .035, STEEL, { s: 5 }); hit(-747, 724, 1.3, 17, 'Hit a radio mast');
  P.at(at(-750.5, 731, .22)).box(9.5, 4.2, 7.5, 0, 1.6, 0, '#8d8778', { r: .9 }).box(9.9, .35, 7.9, 0, 3.8, 0, SNOW, { r: .92 }).box(5.2, 1.3, 7.4, -2.1, 4.4, 0, '#4a4640', { r: .85 }).box(5.4, .25, 7.6, -2.1, 5.15, 0, SNOW, { r: .92 }); for (let i = 0; i < 4; i++) P.box(1.2, .9, .06, -3.3 + i * 2.2, 2.3, -3.78, '#1a2226', { r: .1 }); hit(-750.5, 731, 5, 6, 'Hit the building on Ward Peak');
  P.at(at(-731.5, 729.5)); lattice(P, 9.5, 3.0, 2.8); for (const [y, a] of [[8.2, .4], [6.4, 2.2], [8.8, 3.6]]) P.add(new THREE.CylinderGeometry(.75, .62, .35, 18), new THREE.Matrix4().makeRotationZ(Math.PI / 2).premultiply(new THREE.Matrix4().makeRotationY(a)).setPosition(Math.cos(a) * 1.9, y, -Math.sin(a) * 1.9), '#d6d9d8', .5); hit(-731.5, 729.5, 1.9, 9, 'Hit a radio mast');
  P.at(at(-726.5, 729, .1)).box(4.4, 4.6, 4.2, 0, 1.6, 0, '#dcdedb', { r: .6 }).box(4.6, .3, 4.4, 0, 4.0, 0, SNOW, { r: .92 }); hit(-726.5, 729, 2.9, 5, 'Hit the building on Ward Peak');
  P.at(at(-752, 755, .75)).box(5, 2.8, 5, 0, .9, 0, '#6b5a4a', { r: .9 }).box(5.4, .3, 5.4, 0, 2.4, 0, SNOW, { r: .92 }); hit(-752, 755, 3.3, 4, 'Hit the hut on Ward Peak');
  // the cell tower above the top of Summit Six, hung with aerials, and the sheds under it
  P.at(at(-945.5, 482)); lattice(P, 22, 3.4, 2.8, '#6d7679', 6); const r = rng(3); for (const y of [12.5, 14, 17.5, 19, 20.5]) for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283 + y, q = 2.35 + r() * .35; if (r() < .8) P.box(.32, 1.9, .16, Math.cos(a) * q, y, Math.sin(a) * q, r() < .7 ? '#c9cdc6' : '#8d9692', { ry: -a + Math.PI / 2, r: .55 }); P.rod(V(Math.cos(a) * 1.7, y - .5, Math.sin(a) * 1.7), V(Math.cos(a) * q, y - .5, Math.sin(a) * q), .03, '#6d7679', { s: 4 }); } P.add(new THREE.CylinderGeometry(.95, .8, .4, 20), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(.3, 16, -2.1), '#5b6467', .5).rod(V(0, 22, 0), V(0, 26, 0), .04, '#6d7679', { s: 5 }); hit(-945.5, 482, 2.1, 20, 'Hit the cell tower');
  P.at(at(-949.5, 475.5, .4)).box(5, 3, 3.6, 0, 1, 0, '#8a7a63', { r: .9 }).box(5.3, .28, 3.9, 0, 2.6, 0, SNOW, { r: .92 }); hit(-949.5, 475.5, 2.8, 3.5, 'Hit a shed'); P.at(at(-951.5, 488.5, .4)).box(6.4, 3.2, 4.4, 0, 1.1, 0, '#6e4b35', { r: .9 }).box(6.8, .3, 4.8, 0, 2.85, 0, SNOW, { r: .92 }); hit(-951.5, 488.5, 3.5, 3.6, 'Hit a shed');
  P.at(null); // the slatted wind fences at the top of Summit Six: dark flat boards on braced posts, a long one along the west side and a short one beside the station
  for (const F of [[[-947, 390], [-952.5, 403], [-953, 416], [-953, 430], [-953, 445]], [[-934.5, 391], [-931, 383.5]]]) for (let i = 1; i < F.length; i++) { const [ax, az] = F[i - 1], [bx, bz] = F[i], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 3.2)), ry = -Math.atan2(bz - az, bx - ax); for (let k = 0; k < n; k++) { const p = f => { const x = lerp(ax, bx, (k + f) / n), z = lerp(az, bz, (k + f) / n); return V(x, levelAt(x, z), z); }, a = p(0), b = p(1), c = '#2b2825', t = Math.atan2(b.y - a.y, l / n); for (const q of k === n - 1 && i === F.length - 1 ? [a, b] : [a]) P.box(.16, 4.9, .16, q.x, q.y + .75, q.z, c, { ry, r: .85 }); for (let y = .25; y < 3.1; y += .31) P.box(l / n + .05, .17, .045, (a.x + b.x) / 2, (a.y + b.y) / 2 + y, (a.z + b.z) / 2, y % .62 < .31 ? '#332f2b' : '#2d2a27', { ry, rz: t, r: .88 }); if (k % 2 === 0) P.rod(a.clone().setY(a.y + .1), b.clone().setY(b.y + 2.9), .05, c, { s: 5, r: .85 }); } for (let q = .5; q < l; q += 1.2) hit(lerp(ax, bx, q / l), lerp(az, bz, q / l), .32, 3, 'Hit the wind fence'); }
  gazex(P, hit); P.split(scene, 220);
}
function gazex(P, hit) { // the bent steel pipe above Pete's Peril that patrol fires to bring snow down
  const R = run("Pete's Peril"); if (!R) return; const p = pointOn(R, 3), x = p.x + p.dz * 7, z = p.z - p.dx * 7, ry = Math.atan2(-p.dx, -p.dz); P.at(at(x, z, ry)); const c = '#7f898d', o = { s: 18, m: .35, r: .45 }; P.rod(V(0, -1, 1.6), V(0, 2.4, 1.6), .16, '#5d666a', { s: 10 }).rod(V(0, -1.5, 3.4), V(0, 3.0, 3.0), .42, c, o); P.pipe([V(0, 2.8, 3.0), V(0, 3.7, 2.5), V(0, 3.95, 1.6), V(0, 3.7, .2), V(0, 3.0, -2.4)], .42, c, o); P.rod(V(0, 3.05, -2.2), V(0, 2.7, -3.2), .50, c, { ...o, r2: .56 }); P.box(1.3, .9, .5, 1.5, .8, 3.2, '#c7cbc8', { r: .6 }).at(null); hit(x, z, .8, 4, 'Hit the avalanche pipe');
}
/** Temporary approach barriers, in three-metre steps from 7.5 m behind the wheel (on either side).
 * Lakeview's two-sided access is confirmed by local skiers; the exact gap lengths and offsets are estimates.
 * Reference: Duke Outdoors Adventures, Alpine Meadows ski guide (2026), 4:55 Sherwood, 8:05 Scott,
 * 10:30 Lakeview, 13:37 Roundhouse: https://www.youtube.com/watch?v=W4dd13y_uR4
 * Lakeview: https://unofficialalpine.com/?p=24102 */
export function queueBarrierLayout(name) {
  if (name === 'Lakeview') return { kind: 'rope', sections: [[0, 2], [4, 8]] };
  if (name === 'Sherwood Express') return { kind: 'rope', sections: [[0, 8]] };
  if (name === 'Scott' || name === 'Roundhouse') return { kind: 'green', sections: [[0, 8]] };
  return { kind: 'mesh', sections: [[0, 8]] };
}
/** Boards, banners, fences and markers that patrol sets in the snow: put up again whenever its depth changes. */
export function set(root, posts) {
  const P = new Parts(), y = heightBase, post = (x, z, h, r = .07, c = '#2f2a26') => { P.rod(V(x, y(x, z) - 1, z), V(x, y(x, z) + h, z), r, c, { s: 8, r: .8 }); posts.push({ x, z, r: r + .05, h, soft: 1, why: 'Hit a sign' }); };
  // map boards: the front of the mountain over the back of it, in a black frame on two posts; the one at the top of Summit Six shares a big board with the planks
  const map = board.map ??= mapPanel(), hang = (x, yy, z, w, h, fx, fz) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), map.material); m.castShadow = m.receiveShadow = true; root.add(facing(m, x, yy, z, fx, fz)); };
  for (const B of boards) if (B.map) hang(B.map.x, B.map.y, B.map.z, B.map.w, B.map.h, B.map.fx, B.map.fz); for (const M of MAPS) { const { x, z, fx, fz } = M.at ??= place(...M.near, ...M.from, 1.3, 16), w = 2.6, h = 2.45, yy = hangAt(x, z, 2.0) + h / 2, ry = Math.atan2(fx, fz); hang(x, yy, z, w, h, fx, fz); P.box(w + .14, h + .14, .05, x - fx * .04, yy, z - fz * .04, '#15181a', { ry, r: .5 }); for (const k of [-1, 1]) { const px = x + fz * k - fx * .1, pz = z - fx * k - fz * .1, g = y(px, pz); P.rod(V(px, g - .8, pz), V(px, yy + h / 2, pz), .055, '#1c2023', { s: 8, r: .6 }); posts.push({ x: px, z: pz, r: .14, h: 4, soft: 1, why: 'Hit a sign' }); } }
  // Temporary approach fences: distinguish observed rope lines and low green mesh from the generic red net.
  // The gaps are separate strips, so neither mesh nor ropes bridge Lakeview's entrances.
  const net = green => {
    const key = green ? 'queueGreen' : 'mesh', mesh = (board[key] ??= board(1, 1, 128, (g, w) => {
      g.clearRect(0, 0, w, w); g.fillStyle = green ? 'rgba(38,85,66,.95)' : 'rgba(196,38,34,.95)';
      for (let k = 0; k < 16; k++) { g.fillRect(0, k * 8, w, green ? 3.5 : 2.6); g.fillRect(k * 8, 0, green ? 3.5 : 2.6, w); }
    }, { clear: 1 })).material;
    mesh.map.wrapS = THREE.RepeatWrapping; mesh.alphaTest = .2; mesh.side = THREE.DoubleSide; return mesh;
  };
  for (const L of lifts) {
    if (!L.seats || L.seats < 3) continue;
    const b = L.bottom, d = b.d, { kind, sections } = queueBarrierLayout(L.name), green = kind === 'green', rope = kind === 'rope', w = L.gauge + 1.4;
    for (const s of [-1, 1]) for (const [start, end] of sections) {
      const G = [], U = [], ix = []; let prev = null;
      for (let k = start; k <= end; k++) {
        const a = 7.5 + k * 3, o = s * (w + k * .55), x = b.x - d[0] * a - d[1] * o, z = b.z - d[1] * a + d[0] * o, yy = y(x, z);
        if (rope) {
          // Small red poles and a thin dark rope, in the same batched Parts mesh.
          const p = V(x, yy + 1.05, z);
          if (prev) {
            const mx = (prev.x + x) / 2, mz = (prev.z + z) / 2, mid = V(mx, Math.max((prev.y + p.y) / 2 - .08, y(mx, mz) + .6), mz);
            P.rod(prev, mid, .009, '#45403a', { s: 4 }).rod(mid, p, .009, '#45403a', { s: 4 });
          }
          prev = p;
        } else {
          G.push(x, yy + (green ? .55 : .05), z, x, yy + (green ? 1.02 : 1.15), z);
          U.push(k * 2.6, 0, k * 2.6, 1);
          if (k > start) { const i = (k - start) * 2; ix.push(i - 2, i, i - 1, i - 1, i, i + 1); }
        }
        if (rope || k % 2 === 0 || k === start || k === end) P.rod(V(x, yy - .3, z), V(x, yy + (rope ? 1.2 : 1.35), z), .025, '#c42622', { s: 6 });
      }
      if (!rope) {
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(G, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(ix); g.computeVertexNormals();
        const m = new THREE.Mesh(g, net(green)); m.receiveShadow = true; root.add(m);
      }
    }
  }
  // round orange markers beside the lift towers on the busiest line, blue pads are in lifts.js
  P.split(root, 200, { small: 1 });
}
const MAPS = [[[74, 482], [66, 508]], [[-418, 40], [-432, 46]], [[-92, -1062], [-88, -1044]], [[856, -603], [868, -592]]].map(([near, from]) => ({ near, from })), MW = 1180, MH = 1112, FRONT = .62; // where the other map boards stand, and the picture they share
/** The boards carry the same map you can open with T, once it has been drawn: the front side above, Sherwood and the back bowls below. */
export function paintMap(draw) { const M = board.map; if (!M) return; const im = M.material.map, g = im.image.getContext('2d'); for (const [y, h, x, z, across] of [[14, MH * FRONT - 20, -60, -330, 2900], [MH * FRONT + 6, MH * (1 - FRONT) - 20, 80, 1010, 2900]]) { const c = document.createElement('canvas'), W = MW - 28, s = W / 2 / across; Object.defineProperties(c, { clientWidth: { value: W / 2 }, clientHeight: { value: Math.round(h / 2) }, dpr: { value: 2 } }); draw(c, {}, { x, z, s, fit: s }); g.drawImage(c, 14, y, W, h); } im.needsUpdate = true; }
const mapPanel = () => board(2.6, 2.45, MW, (g, w, h) => { g.fillStyle = '#15181a'; g.fillRect(0, 0, w, h); g.fillStyle = '#dfe8ee'; g.fillRect(14, 14, w - 28, h * FRONT - 20); g.fillRect(14, h * FRONT + 6, w - 28, h * (1 - FRONT) - 20); });
