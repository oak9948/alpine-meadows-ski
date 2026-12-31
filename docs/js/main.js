import * as THREE from 'three';
import * as G from './terrain.js';
import * as W from './world.js';
import * as A from './audio.js';
import * as Map2 from './map.js';
import { Skier, Spray, Tracks, Flakes } from './skier.js';
import { Body, SNOWS, DT } from './physics.js';

const $ = id => document.getElementById(id), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), mem = { get(k, d) { try { return JSON.parse(localStorage.getItem('alpine.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('alpine.' + k, JSON.stringify(v)); } catch { /* private window */ } } };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;
const game = window.game = { state: 'load', lifts: [], view: mem.get('view', 1), sky: mem.get('sky', 'bluebird'), snow: mem.get('snow', 'packed'), units: mem.get('units', 'mph') };
const inp = { steer: 0, brake: 0, push: 0, jump: 0 }, keys = new Set(), stick = { id: null, x: 0, y: 0 }, held = { brake: 0, jump: 0 };
let R, scene, cam, terrain, trees, sky, sun, hemi, skier, spray, tracks, flakes, lifts, rocks, houses, solids, npcs = [], time = 0, liftClock = 0, trip, ride = null, pick = null, home = null, acc = 0, prev = V(), camP = V(), camL = V(), shake = 0;

boot().catch(e => { console.error(e); $('load').classList.add('bad'); $('loadmsg').textContent = 'The mountain did not finish loading. Check your connection, then reload the page.'; });
async function boot() {
  const say = (p, t) => { $('bar').style.width = p * 100 + '%'; $('loadmsg').textContent = t; }, rest = () => new Promise(r => setTimeout(r, 15));
  await Promise.all([G.load(p => say(p * .5, 'Fetching the survey')), document.fonts?.load('900 40px Overpass').catch(() => {})]);
  R = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.NeutralToneMapping;
  scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0xffffff, .0001); cam = new THREE.PerspectiveCamera(60, 1, .12, 45000);
  sky = W.makeSky(); scene.add(sky); hemi = new THREE.HemisphereLight(); sun = new THREE.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -52, right: 52, top: 52, bottom: -52, near: 1, far: 420 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .06; scene.add(hemi, sun, sun.target);
  say(.55, 'Grooming the runs'); await rest(); terrain = G.makeTerrain(); scene.add(terrain, G.makeFar());
  say(.65, 'Hanging the chairs'); await rest(); lifts = W.buildLifts(scene, G.data.lifts); game.lifts = lifts.live; solids = lifts.solids; houses = W.buildVillage(scene, G.data.buildings);
  for (const L of game.lifts) if (L.w) L.spawn = topOf(L);
  W.buildSigns(scene, G.data.runs, game.lifts, solids);
  say(.75, 'Planting the forest'); await rest();
  const keep = (x, z) => solids.some(s => Math.abs(s.x - x) < s.r + 4 && Math.abs(s.z - z) < s.r + 4) || houses.some(b => x > b.x0 - 4 && x < b.x1 + 4 && z > b.z0 - 4 && z < b.z1 + 4) || game.lifts.some(L => { if (Math.hypot(L.top.x - x, L.top.z - z) < 24 || Math.hypot(L.bottom.x - x, L.bottom.z - z) < 28) return true; for (let i = 1; i < L.tw.length; i++) { const a = L.tw[i - 1], b = L.tw[i], dx = b.x - a.x, dz = b.z - a.z, t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz))); if (Math.abs(x - a.x - dx * t) + Math.abs(z - a.z - dz * t) < 7.5) return true; } return false; });
  trees = W.plantForest(scene, keep); rocks = W.boulders(scene, keep); game.trees = trees;
  skier = new Skier(scene); spray = new Spray(scene); tracks = new Tracks(scene); flakes = new Flakes(scene);
  const JK = [['#c8452c', '#23282e'], ['#2f6fb0', '#e9e4da'], ['#3f8f6b', '#e8b52a'], ['#6b4c8a', '#d8703a'], ['#e9e4da', '#c8452c'], ['#274a63', '#7fb2c9']];
  npcs = JK.map(([jacket, trim], i) => ({ sk: new Skier(scene, { jacket, trim, npc: 1, ski: trim, helmet: i % 2 ? '#22272b' : '#f3f1ea', pants: i % 3 ? '#2a3238' : '#5a4a3a' }), r: null, s: 0, ph: i * 1.7, sp: 7 + i * .9 }));
  game.body = new Body(hits); Map2.init();
  say(.9, 'Waiting for the sun'); await rest(); weather(); ui(); size(); goHome(game.lifts.find(l => l.name === mem.get('lift', 'Summit Six')) || game.lifts[0]);
  show('home'); $('load').hidden = true; let last = performance.now(), slow = 0; new ResizeObserver(size).observe(document.documentElement);
  R.setAnimationLoop(now => { const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now; frame(dt); if (raw < .12) slow = slow * .97 + (raw > .024 ? .03 : 0); /* longer gaps are a hidden tab, not a slow one */ if (slow > .6 && game.px > 1 && !document.hidden) { game.px = Math.max(1, game.px * .85); slow = 0; size(); } });
}
// Anything solid touching a point: trunks, rocks, towers, walls.
function hits(x, z, y, pad = 0) {
  let c = null; const me = .28 + pad;
  trees.each(x, z, 1.4 + pad, t => { const rr = .16 + trees.h[t] * .012 + me; if (Math.hypot(trees.x[t] - x, trees.z[t] - z) < rr) c = { x: trees.x[t], z: trees.z[t], rr, why: 'Hit a tree' }; }); if (c) return c;
  for (const s of solids) if (Math.abs(s.x - x) < 4 && Math.abs(s.z - z) < 4 && Math.hypot(s.x - x, s.z - z) < s.r + me) return { x: s.x, z: s.z, rr: s.r + me, soft: s.soft, why: s.soft ? 'Hit a sign' : 'Hit a lift tower' };
  for (const b of rocks) { const rr = b.r * .8 * (game.snow === 'powder' ? .7 : 1) + me; if (Math.abs(b.x - x) < rr && Math.abs(b.z - z) < rr && Math.hypot(b.x - x, b.z - z) < rr && y < G.heightBase(b.x, b.z) + b.r * .75) return { x: b.x, z: b.z, rr, why: 'Hit a rock' }; }
  if (houses.hit(x, z)) { const v = game.body.v, l = Math.hypot(v.x, v.z) || 1, d = { x: x + v.x / l * .6, z: z + v.z / l * .6 }; return { ...d, rr: 1.6, why: 'Hit a building' }; }
  return null;
}
// Where a lift lets you off: the closest marked run that heads down from it.
function topOf(L) {
  let best = null, bc = 1e9; for (const r of G.data.runs) for (let s = 0; s < r.length - 90; s += 5) { const p = W.pointOn(r, s), d = Math.hypot(p.x - L.top.x, p.z - L.top.z), y = G.heightBase(p.x, p.z) - (L.top.y - 4.6); if (d < 13 || d > 260 || y > 4) continue; const lower = k => { const q = W.pointOn(r, s + k); return G.heightBase(p.x, p.z) - G.heightBase(q.x, q.z); }; if (lower(12) < .7 || lower(40) < 3 || lower(80) < 5) continue; const c = d + (r.g ? 0 : 70) + Math.max(0, -y) * 1.5; if (c < bc && !solids.some(q => Math.hypot(q.x - p.x, q.z - p.z) < q.r + 3)) { bc = c; best = { ...p, r }; } }
  if (best) return best; const n = G.normal(L.top.x, L.top.z, V(), 12), l = Math.hypot(n.x, n.z) || 1; return { x: L.top.x + n.x / l * 16, z: L.top.z + n.z / l * 16, dx: n.x / l, dz: n.z / l };
}
function weather() {
  const s = W.SKIES[game.sky], d = W.sunDir(s), lin = c => new THREE.Color(c); game.sunDir = d; G.U.uSun.value.copy(d); G.bakeLight(d, trees);
  sky.u.top.value = lin(s.top); sky.u.hor.value = lin(s.hor); sky.u.sun.value = lin(s.sun); sky.u.dir.value.copy(d); sky.u.cloud.value = s.cloud; scene.fog.color = lin(s.hor).lerp(lin(s.top), .22); scene.fog.density = s.fog;
  sun.color = lin(s.sun); sun.intensity = s.si; hemi.color = lin(s.hemi[0]); hemi.groundColor = lin(s.hemi[1]); hemi.intensity = s.hemi[2]; R.toneMappingExposure = s.ex; flakes.m.visible = !!s.snow; G.U.uSpark.value = s.cloud > .9 ? 0 : 1;
  G.U.uPowder.value = SNOWS[game.snow].soft; G.U.uIce.value = game.snow === 'icy' ? 1 : 0; game.body.snow = SNOWS[game.snow]; spray.u.col.value.copy(lin('#ffffff').lerp(lin(s.hemi[0]), .35).multiplyScalar(s.cloud > .9 ? .8 : 1)); tracks.m.material.opacity = (game.snow === 'powder' ? .42 : .3) * (s.cloud > .9 ? .6 : 1);
}
function size() { const w = innerWidth, h = innerHeight; game.px ??= Math.min(devicePixelRatio || 1, touch ? 1.5 : 2); R.setPixelRatio(game.px); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); const f = h * game.px / (2 * Math.tan(cam.fov * Math.PI / 360)); spray.u.px.value = flakes.u.px.value = f; if (game.state === 'map') drawMap(); }

// ---------- moving between screens ----------
function show(st) { game.state = st; document.body.dataset.state = st; for (const id of ['home', 'hud', 'pause', 'map', 'done', 'rideui']) $(id).hidden = !({ home: ['home'], ski: ['hud'], pause: ['pause'], map: ['map'], done: ['done'], ride: ['rideui'] }[st] || []).includes(id); keys.clear(); held.brake = held.jump = 0; stick.id = null; $('nub').hidden = true; if (st !== 'ski') { A.quiet(); $('note').hidden = true; } }
function goHome(L) { home = L; mem.set('lift', L.name); for (const b of $('lifts').children) b.setAttribute('aria-pressed', b.dataset.n === L.name); $('liftname').textContent = L.name; $('liftinfo').textContent = `${feet(L.top.y - 4.6)} at the top, ${feet(L.top.y - L.bottom.y, 1)} of vertical`; game.body.place(L.spawn.x, L.spawn.z, Math.atan2(L.spawn.dx, -L.spawn.dz)); tracks.cut(); }
const feet = (m, plain) => (game.units === 'mph' ? Math.round(m * 3.2808) : Math.round(m)).toLocaleString('en-US') + (game.units === 'mph' ? ' ft' : ' m');
function startAt(p, from) { A.start(); const b = game.body; b.place(p.x, p.z, Math.atan2(p.dx, -p.dz)); b.falls = 0; prev.copy(b.p); trip = { t: 0, top: b.p.y, drop: 0, max: 0, runs: [], from, moved: false, air: 0, start: p, pick }; tracks.cut(); camP.set(0, 0, 0); show('ski'); say(from ? touch ? 'Drag to steer. Pull up to push, down to brake.' : 'Point them downhill. Push with the up arrow.' : '', 4); lastRun = undefined; inp.steer = 0; }
function begin(L) { pick = null; startAt(L.spawn, L.name); }
function openMap() { if (game.state === 'home') game.back = 'home'; else if (game.state === 'ski' || game.state === 'pause') game.back = 'ski'; else if (game.state === 'done') game.back = 'done'; show('map'); drawMap(); choose(pick); }
const drawMap = () => Map2.full($('sheet'), game, pick);
function choose(o) { pick = o; drawMap(); const L = o?.tw; $('pickname').textContent = !o ? 'Pick a run or a lift' : o.name || (o.g ? 'Unnamed groomer' : 'Unnamed line'); $('pickinfo').textContent = !o ? 'Pick any line on the map to start there.' : L ? `${feet(o.top.y - o.bottom.y)} of vertical. Starts at the top.` : `${{ novice: 'Easiest', easy: 'Easy', intermediate: 'Intermediate', advanced: 'Advanced', expert: 'Expert', extreme: 'Extreme' }[o.d]}, ${o.g ? 'groomed' : 'ungroomed'}, ${feet(o.length)} long`; $('skithis').disabled = !o; }
function boardLift(L) { ride = { L, s: L.off % L.gap, look: 0, pitch: 0, rate: Math.max(1, L.length / 34 / (L.w > 3 ? 5 : 2.5)) }; $('ridename').textContent = L.name; show('ride'); A.start(); say('', 0); }
function endRide() { const L = ride.L; L.riding = 0; ride = null; begin(L); }
function finish(L) {
  const key = trip.from + '>' + L.name, bests = mem.get('best', {}), old = bests[key], clean = trip.from && !(old < trip.t); if (clean) { bests[key] = +trip.t.toFixed(2); mem.set('best', bests); }
  $('donehead').textContent = `Down at ${L.name}`; $('stats').replaceChildren(...[['Time', clock(trip.t)], ['Vertical', feet(trip.drop)], ['Top speed', fast(trip.max)], ['Longest air', trip.air.toFixed(1) + ' s'], ['Falls', game.body.falls], ['Best time', trip.from ? clock(clean ? trip.t : old) : 'Lift starts only']].map(([a, b]) => { const d = document.createElement('div'), t = document.createElement('dt'), v = document.createElement('dd'); t.textContent = a; v.textContent = b; d.append(t, v); return d; }));
  $('doneruns').textContent = trip.runs.length ? 'You skied ' + trip.runs.join(', ') + '.' : 'You stayed off the named runs.'; $('rideagain').textContent = 'Ride ' + L.name; $('rideagain').onclick = () => boardLift(L); game.doneAt = L; show('done'); $('rideagain').focus({ preventScroll: true });
}
const clock = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`, fast = v => Math.round(v * (game.units === 'mph' ? 2.23694 : 3.6)) + (game.units === 'mph' ? ' mph' : ' km/h');
let sayT = 0, lastRun, nearLift = null; function say(t, s = 3) { $('note').textContent = t; $('note').hidden = !t; sayT = s; }

// ---------- each frame ----------
function frame(dt) {
  time += dt; const b = game.body, st = game.state; liftClock += dt * (ride ? ride.rate : 1);
  if (st === 'ski') { read(dt); acc += dt; while (acc >= DT) { prev.copy(b.p); b.step(inp); events(); acc -= DT; if (game.state !== 'ski') break; } play(dt); } 
  if (st !== 'pause' && st !== 'map') { moveNpcs(dt); spray.update(dt); }
  lifts.update(liftClock, cam.position); drawSkier(dt); view(dt); render();
  if (sayT > 0 && (sayT -= dt) <= 0) $('note').hidden = true;
}
function render() {
  const f = game.state === 'home' ? cam.position : game.body.p, q = game.state === 'ride' ? cam.position : f; trees.focus(q.x, q.z); const c = game.state === 'home' ? V(home.top.x, home.top.y, home.top.z) : game.state === 'ride' ? cam.position : game.body.p;
  const t = 104 / 2048; sun.target.position.set(Math.round(c.x / t / 8) * t * 8, c.y, Math.round(c.z / t / 8) * t * 8); sun.position.copy(sun.target.position).addScaledVector(game.sunDir, 200); cam.updateMatrixWorld(); terrain.updatePatches(cam); sky.u.t.value = calm ? 0 : time; flakes.u.o.value.copy(cam.position); flakes.u.t.value = time; sky.position.copy(cam.position); R.render(scene, cam);
}
function read(dt) {
  const k = (...a) => a.some(x => keys.has(x)) ? 1 : 0; let s = k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA'), br = k('ArrowDown', 'KeyS') || held.brake, pu = k('ArrowUp', 'KeyW'), ju = k('Space') || held.jump;
  if (stick.id !== null) { s = Math.max(-1, Math.min(1, stick.x / 55)); if (Math.abs(s) < .08) s = 0; if (stick.y < -30) pu = 1; if (stick.y > 38) br = 1; }
  const p = navigator.getGamepads?.()?.[0]; if (p) { if (Math.abs(p.axes[0]) > .12) s = p.axes[0]; br ||= p.buttons[6]?.value || 0; pu ||= p.buttons[7]?.pressed || p.axes[1] < -.6 ? 1 : 0; ju ||= p.buttons[0]?.pressed ? 1 : 0; }
  inp.steer = s; inp.brake = +br; inp.push = pu; inp.jump = ju;
}
function events() {
  const b = game.body, e = b.event; b.event = null; if (!e) return; if (e === 'fall') { say(b.why, 2.6); A.thump(.9, 70); shake = 1; for (let i = 0; i < 90; i++) puff(b.p, 3, i % 3 === 0); } else if (e === 'land') { A.thump(.2 + b.land * .5, 110); shake = Math.max(shake, b.land * .5); for (let i = 0; i < 30 * b.land + 6; i++) puff(b.p, 2, i % 2); if (b.airT > .7) say(b.airT.toFixed(1) + ' s of air', 2); trip.air = Math.max(trip.air, b.airT); } else if (e === 'bump') A.thump(.35, 140); else if (e === 'edge') { const [x, z, h] = b.safe; b.place(x, z, h); tracks.cut(); camP.set(0, 0, 0); say('Ski area boundary. Back you go.', 4); }
}
const puff = (p, s, m) => spray.emit(p.x + (Math.random() - .5), p.y + .1 + Math.random() * .5, p.z + (Math.random() - .5), game.body.v.x * .5 + (Math.random() - .5) * s * 2, Math.random() * s, game.body.v.z * .5 + (Math.random() - .5) * s * 2, m);
function play(dt) {
  if (game.state !== 'ski') return; const b = game.body, s = b.speed; if (s > 1) trip.moved = true; if (trip.moved) trip.t += dt; trip.max = Math.max(trip.max, s); trip.drop = Math.max(trip.drop, trip.top - b.p.y);
  const f = V(Math.sin(b.h), 0, -Math.cos(b.h)), r = V(Math.cos(b.h), 0, Math.sin(b.h)), soft = b.snow.soft;
  if (!b.air && b.down <= 0) {
    if (s > .6) for (const k of [0, 1]) { const o = k ? .13 : -.13; tracks.add(k, b.p.x + r.x * o, b.p.z + r.z * o, r.x, r.z, .035 + .03 * Math.abs(b.edge) + soft * .03); } else tracks.cut();
    const w = Math.abs(b.edge) * .8 + b.brake * 1.4 + soft * .55, rate = Math.min(260, s * s * .42 * w * (1 - (b.ice || 0) * .7)) * dt; let c = Math.floor(rate) + (Math.random() < rate % 1 ? 1 : 0); const sd = b.edge ? -Math.sign(b.edge) : 0;
    while (c--) { const u = Math.random(), k = Math.random() < .5 ? -1 : 1, z = u * 1.3 - .5, o = sd ? sd * (.15 + Math.random() * .15) : k * .16, th = 1 + Math.random() * (1.5 + s * .16) * (.5 + w * .5), out = sd || k; spray.emit(b.p.x + r.x * o + f.x * z, b.p.y + .06, b.p.z + r.z * o + f.z * z, b.v.x * .62 + r.x * out * th, .4 + Math.random() * (1 + s * .13), b.v.z * .62 + r.z * out * th, Math.random() < .32 + soft * .3); }
  } else tracks.cut();
  A.update(b, W.SKIES[game.sky].snow ? .16 : .04);
  const ri = G.runIndexAt(b.p.x, b.p.z), run = ri < 0 ? null : G.data.runs[ri], nm = run ? run.name || (run.g ? 'Unnamed groomer' : 'Unnamed line') : 'Off piste';
  if (nm !== lastRun) { lastRun = nm; $('run').textContent = nm; $('grade').textContent = run ? (run.g ? 'Groomed' : 'Ungroomed') : 'Ungroomed'; const g = $('sym').getContext('2d'); g.clearRect(0, 0, 64, 40); if (run) W.symbol(g, run.d, 32, 20, 24); if (run?.name && !trip.runs.includes(run.name)) trip.runs.push(run.name); }
  $('speed').textContent = Math.round(s * (game.units === 'mph' ? 2.23694 : 3.6)); $('unit').textContent = game.units; $('clock').textContent = clock(trip.t); $('drop').textContent = feet(trip.drop) + ' down'; if ((game.tick = (game.tick || 0) + 1) % 3 === 0) Map2.mini($('mini'), b, trip.pick);
  let n = null, nd = 34; for (const L of game.lifts) { const d = Math.hypot(L.bottom.x - b.p.x, L.bottom.z - b.p.z); if (L.w && d < nd) { nd = d; n = L; } } if (n !== nearLift) { nearLift = n; $('board').hidden = !n; if (n) $('board').firstChild.textContent = 'Ride ' + n.name + ' '; }
  if (n && s < 3 && trip.drop > 40 && b.down <= 0) finish(n);
}
const basis = (g, p, h, n, lean) => { const f = V(Math.sin(h), 0, -Math.cos(h)); f.addScaledVector(n, -f.dot(n)).normalize(); const r = V().crossVectors(f, n).normalize(); g.position.copy(p); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(r, n, f.negate())).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -lean)); };
const shown = V(), upN = V(0, 1, 0);
function drawSkier(dt) {
  const b = game.body, st = game.state; skier.group.visible = st !== 'ride'; if (st === 'ride') return; shown.lerpVectors(prev, b.p, st === 'ski' ? acc / DT : 1); upN.lerp(b.air ? V(0, 1, 0).lerp(b.n, .5) : b.n.clone().lerp(V(0, 1, 0), .15), 1 - Math.exp(-dt * 12)).normalize();
  const lean = Math.max(-.85, Math.min(.85, Math.atan((b.lat || 0) / 9.81) * .95)); b.vlean = (b.vlean || 0) + (lean - (b.vlean || 0)) * (1 - Math.exp(-dt * 9)); const sink = b.snow.soft * (1 - G.maskAt(0, b.p.x, b.p.z) * .5) * (.22 * Math.exp(-b.speed / 6) + .05); const p = shown.clone(); p.y -= b.air ? 0 : sink;
  const slip = b.brake * Math.min(1, b.speed / 6) * .7 * (b.edge < 0 ? -1 : 1); basis(skier.group, p, b.h + slip, upN, b.vlean); skier.pose({ crouch: b.crouch || .25, edge: b.edge || 0, tuck: b.tuck || 0, plant: Math.max(0, b.plant || 0), air: b.air, lean: 0, time }, dt);
  if (b.down > 0) { const k = 2.6 - b.down, q = Math.min(1, k * 2.4), roll = Math.min(k, 1.3) * Math.min(5, b.speed) * .9; skier.group.position.y += .32 * q; skier.group.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.25 * q, roll, .9 * q))); }
  const fp = game.view === 2 && st !== 'home' && st !== 'done' && b.down <= 0; skier.firstPerson(fp); fpv = fp;
}
let fpv = false, look = 0;
function view(dt) {
  const b = game.body, st = game.state; shake *= Math.exp(-dt * 5); let fov = 58;
  if (st === 'home') { const L = home, a = Math.atan2(L.top.x - L.bottom.x, L.bottom.z - L.top.z) + .42 + (calm ? 0 : Math.sin(time * .05) * .3), D = 42, want = V(L.top.x + Math.sin(a) * D, 0, L.top.z - Math.cos(a) * D); want.y = Math.max(L.top.y + 9, G.heightBase(want.x, want.z) + 5); if (!game.homeP || game.homeP.distanceTo(want) > 2500) game.homeP = want.clone(); game.homeP.lerp(want, 1 - Math.exp(-dt * 1.7)); game.homeP.y = Math.max(game.homeP.y, G.heightBase(game.homeP.x, game.homeP.z) + 5); cam.position.copy(game.homeP); const T0 = V(L.top.x - Math.sin(a) * 60, L.top.y - 12, L.top.z + Math.cos(a) * 60); game.homeL = game.homeL ? game.homeL.lerp(T0, 1 - Math.exp(-dt * 2.2)) : T0; cam.up.set(0, 1, 0); cam.lookAt(game.homeL); }
  else if (st === 'ride') { ride.s += dt * ride.rate * (ride.L.w > 3 ? 5 : 2.5); ride.L.riding = ride.s; const p = W.along(ride.L, ride.s, 1, V()), y = Math.atan2(p.dx, -p.dz) + ride.look + (calm ? 0 : Math.sin(time * .22) * .22), pi = -.06 + ride.pitch; cam.position.set(p.x + p.dx * .1, p.y - 1.08, p.z + p.dz * .1); cam.up.set(0, 1, 0); cam.lookAt(cam.position.x + Math.sin(y) * Math.cos(pi), cam.position.y + Math.sin(pi), cam.position.z - Math.cos(y) * Math.cos(pi)); fov = 66; $('ridebar').style.width = ride.s / ride.L.length * 100 + '%'; if (ride.s > ride.L.length - 3) return endRide(); }
  else {
    const f = V(Math.sin(b.h), 0, -Math.cos(b.h)); look += ((b.edge || 0) * .22 - look) * (1 - Math.exp(-dt * 3.5));
    if (fpv) { const up = V(0, 1.5 - .3 * skier.s.c - .12 * skier.s.t, 0).applyQuaternion(skier.group.quaternion), eye = skier.group.position.clone().add(up).addScaledVector(f, -.42 + .1 * skier.s.t); cam.position.copy(eye); const h = b.h + look, slope = V(Math.sin(h), 0, -Math.cos(h)); slope.addScaledVector(upN, -slope.dot(upN)).normalize(); cam.up.set(0, 1, 0).applyAxisAngle(slope, calm ? 0 : (b.vlean || 0) * .3); cam.lookAt(eye.clone().add(slope).add(V(0, -.36, 0))); fov = 74 + Math.min(8, b.speed * .3); camP.copy(eye); }
    else { const sl = Math.max(-.45, Math.min(.1, -(f.x * upN.x + f.z * upN.z) / upN.y)), D = 4.9 + Math.min(1.8, b.speed * .07), want = shown.clone().addScaledVector(f, -D); want.y = shown.y + 1.95 - sl * D * .62; want.y = Math.max(want.y, G.height(want.x, want.z) + 1.15); if (!camP.lengthSq() || camP.distanceTo(want) > 30) camP.copy(want); else { camP.addScaledVector(b.v, st === 'ski' ? dt * .9 : 0); camP.lerp(want, 1 - Math.exp(-dt * 6.5)); } camP.y = Math.max(camP.y, G.height(camP.x, camP.z) + .8); cam.position.copy(camP); if (!calm) cam.position.y += Math.sin(time * 60) * shake * .07; camL.copy(shown).addScaledVector(f, 5 + b.speed * .12).add(V(Math.cos(b.h) * look * 4, .75 + sl * 5, Math.sin(b.h) * look * 4)); cam.up.set(0, 1, 0).applyAxisAngle(f, calm ? 0 : (b.vlean || 0) * .13); cam.lookAt(camL); fov = 58 + Math.min(12, b.speed * .42); }
  }
  if (Math.abs(cam.fov - fov) > .05) { cam.fov += (fov - cam.fov) * (1 - Math.exp(-dt * 4)); cam.updateProjectionMatrix(); }
}
function moveNpcs(dt) {
  const c = game.state === 'home' ? cam.position : game.body.p, nv = V(), p = V();
  for (const n of npcs) {
    if (n.r) { const q = W.pointOn(n.r, n.s); if (n.s >= n.r.length - 4 || Math.hypot(q.x - c.x, q.z - c.z) > 420) n.r = null; }
    if (!n.r) { const o = G.data.runs.filter(r => r.g && r.length > 160 && !npcs.some(m => m.r === r) && r.pts.some(p => { const d = Math.hypot(p[0] - c.x, p[1] - c.z); return d > 45 && d < 330; })); n.r = o[Math.floor(Math.random() * o.length)] || null; if (!n.r) { n.sk.group.visible = false; continue; } n.s = 0; for (let k = 0; k < 30; k++) { const s = Math.random() * n.r.length * .8, q = W.pointOn(n.r, s), d = Math.hypot(q.x - c.x, q.z - c.z); if (d > 45 && d < 330) { n.s = s; break; } } n.dir = null; }
    n.sk.group.visible = true; const a = W.pointOn(n.r, n.s); G.normal(a.x, a.z, nv, 2); const w = time * .95 + n.ph, sp = n.sp * Math.min(1.25, .45 + (1 - nv.y) * 14); n.s += dt * sp; n.dir = n.dir ? n.dir.lerp(V(a.dx, 0, a.dz), 1 - Math.exp(-dt * 1.5)).normalize() : V(a.dx, 0, a.dz); const o = Math.sin(w) * 6 + 2 * Math.sin(n.ph * 5), x = a.x - n.dir.z * o, z = a.z + n.dir.x * o, h = Math.atan2(n.dir.x, -n.dir.z) + Math.cos(w) * .72, e = -Math.sin(w) * .8;
    p.set(x, G.height(x, z), z); G.normal(x, z, nv, .8); basis(n.sk.group, p, h, nv, e * .45); n.sk.pose({ crouch: .35 + .2 * Math.abs(e), edge: e, tuck: 0, plant: 0, lean: 0, time: time + n.ph }, dt); n.p = p.clone(); const b = game.body; if (game.state === 'ski' && b.down <= 0 && b.p.distanceTo(p) < .8 && b.speed > 3) { b.fall('Ran into another skier'); n.r = null; }
  }
}
// ---------- controls ----------
function ui() {
  $('lifts').replaceChildren(...game.lifts.filter(l => l.w && l.length > 500).sort((a, b) => b.top.y - a.top.y).map(L => { const b = document.createElement('button'), n = document.createElement('b'), s = document.createElement('span'); b.dataset.n = L.name; n.textContent = L.name; s.textContent = feet(L.top.y - 4.6); b.append(n, s); b.onclick = () => goHome(L); b.ondblclick = () => begin(L); return b; }));
  const fill = (id, o, k) => { const e = $(id); e.replaceChildren(...Object.entries(o).map(([v, x]) => new Option(x.name, v))); e.value = game[k]; e.onchange = () => { game[k] = e.value; mem.set(k, e.value); weather(); }; }; fill('sky', W.SKIES, 'sky'); fill('snow', SNOWS, 'snow');
  $('lucky').onclick = () => { for (const [k, o] of [['sky', W.SKIES], ['snow', SNOWS]]) { const a = Object.keys(o).filter(v => v !== game[k]); $(k).value = game[k] = a[Math.floor(Math.random() * a.length)]; } weather(); };
  $('go').onclick = () => begin(home); $('homemap').onclick = $('pausemap').onclick = $('donemap').onclick = openMap; $('mini').onclick = openMap; $('pausebtn').onclick = () => show('pause'); $('resume').onclick = () => show('ski'); $('restart').onclick = restart; $('tohome').onclick = $('donehome').onclick = () => goHomeAgain(); $('board').onclick = () => nearLift && boardLift(nearLift); $('skip').onclick = endRide; $('keep').onclick = () => { trip.top = game.body.p.y; trip.drop = 0; show('ski'); };
  $('mapback').onclick = () => { show(game.back || 'home'); }; $('sheet').onclick = e => choose(Map2.hit($('sheet'), e, game)); $('skithis').onclick = () => { if (pick?.tw) begin(pick); else if (pick) { const p = W.pointOn(pick, W.startOf(pick)); startAt(p, pick.name || null); say(pick.name || 'Your line is marked in yellow on the small map', 4); } };
  const viewBtns = () => { $('viewbtn').textContent = game.view === 1 ? 'Goggle view' : 'Chase view'; $('unitbtn').textContent = game.units === 'mph' ? 'Use km/h' : 'Use mph'; }; const setView = v => { game.view = v; mem.set('view', v); camP.set(0, 0, 0); viewBtns(); }; $('viewbtn').onclick = () => setView(3 - game.view); $('unitbtn').onclick = () => { game.units = game.units === 'mph' ? 'km/h' : 'mph'; mem.set('units', game.units); viewBtns(); for (const b of $('lifts').children) b.lastChild.textContent = feet(game.lifts.find(l => l.name === b.dataset.n).top.y - 4.6); }; viewBtns();
  let muted = mem.get('muted', false); const snd = () => { A.mute(muted); $('sound').textContent = muted ? 'Sound off' : 'Sound on'; $('sound').setAttribute('aria-pressed', !muted); mem.set('muted', muted); }; $('sound').onclick = () => { muted = !muted; A.start(); snd(); }; snd();
  addEventListener('keydown', e => {
    if (e.target.matches?.('select')) return; const st = game.state, c = e.code; if (/^Arrow|Space/.test(c) && (st === 'ski' || st === 'ride')) e.preventDefault(); keys.add(c); if (e.repeat || e.metaKey || e.ctrlKey) return;
    if (c === 'KeyM') $('sound').click(); if (c === 'KeyF') { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch?.(() => {}); }
    if (st === 'home') { if (c === 'Enter' && !e.target.closest?.('button')) begin(home); if (c === 'KeyT') openMap(); if (/ArrowLeft|ArrowRight/.test(c)) { const b = [...$('lifts').children], i = b.findIndex(x => x.dataset.n === home.name); b[(i + (c === 'ArrowRight' ? 1 : b.length - 1)) % b.length].click(); } }
    else if (st === 'ski') { if (c === 'Escape' || c === 'KeyP') show('pause'); if (c === 'KeyT') openMap(); if (c === 'KeyR') restart(); if (c === 'Digit1') setView(1); if (c === 'Digit2') setView(2); if (c === 'Enter' && nearLift) boardLift(nearLift); }
    else if (st === 'pause') { if (c === 'Escape' || c === 'KeyP') show('ski'); if (c === 'KeyR') restart(); } else if (st === 'map') { if (c === 'Escape' || c === 'KeyT') $('mapback').click(); if (c === 'Enter' && pick && e.target.id !== 'mapback') { e.preventDefault(); $('skithis').click(); } } else if (st === 'ride') { if (/Enter|Escape/.test(c)) { e.preventDefault(); endRide(); } }
  });
  addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); if (game.state === 'ski') show('pause'); }); document.addEventListener('visibilitychange', () => { if (document.hidden && game.state === 'ski') show('pause'); });
  const v = $('view'); let o = null; v.addEventListener('pointerdown', e => { if (game.state === 'ski' && e.pointerType !== 'mouse') { stick.id = e.pointerId; stick.x = stick.y = 0; o = [e.clientX, e.clientY]; $('nub').hidden = false; $('nub').style.translate = `${o[0]}px ${o[1]}px`; } else if (game.state === 'ride') o = [e.clientX, e.clientY]; try { v.setPointerCapture(e.pointerId); } catch { /* synthetic */ } });
  v.addEventListener('pointermove', e => { if (!o) return; if (e.pointerId === stick.id) { stick.x = e.clientX - o[0]; stick.y = e.clientY - o[1]; $('knob').style.translate = `${Math.max(-50, Math.min(50, stick.x))}px ${Math.max(-50, Math.min(50, stick.y))}px`; } else if (game.state === 'ride') { ride.look -= (e.clientX - o[0]) * .004; ride.pitch = Math.max(-.9, Math.min(.7, ride.pitch + (e.clientY - o[1]) * .003)); o = [e.clientX, e.clientY]; } });
  for (const t of ['pointerup', 'pointercancel']) v.addEventListener(t, e => { o = null; if (e.pointerId === stick.id) { stick.id = null; $('nub').hidden = true; } });
  for (const [id, k] of [['tbrake', 'brake'], ['tjump', 'jump']]) { $(id).onpointerdown = e => { e.preventDefault(); held[k] = 1; }; $(id).onpointerup = $(id).onpointercancel = $(id).onpointerleave = () => held[k] = 0; }
}
function restart() { const f = trip.from; startAt(trip.start, f); }
function goHomeAgain() { show('home'); goHome(home); }
Object.defineProperties(game, Object.getOwnPropertyDescriptors({ // for tests: run the game without waiting for the screen
  begin, startAt, weather, show, goHome, boardLift, inp, W, G, openMap, choose, frame, render, setView(v) { game.view = v; }, get R() { return R; }, get cam() { return cam; }, get trip() { return trip; }, hits,
}));
