import { THREE, V, clamp, lerp, damp, smooth, U, Sun, quality } from './core.js';
import * as G from './terrain.js';
import * as Sky from './sky.js';
import * as F from './forest.js';
import * as K from './skier.js';
import * as Lf from './lifts.js';
import * as Vi from './village.js';
import * as Rn from './runs.js';
import * as Pe from './people.js';
import * as Fx from './snowfx.js';
import * as Map2 from './map.js';
import * as A from './audio.js';
import * as Br from './brush.js';
import { Gear } from './gear.js';
import * as Lm from './landmarks.js';
import * as Sg from './signs.js';
import * as Fe from './fences.js';
import * as Wi from './winter.js';
import * as Pk from './parks.js';
import { Body, DT } from './physics.js';
import { Report } from './reportui.js';
import { Friends } from './friends.js';
import { Dogs } from './dogs.js';
import { Lines } from './lines.js';
import { settle, advance, upToDate, PLAIN } from './report.js';
import { cables, coat, lots, tidy, gather, CLOSE, cullBoardMeshes } from './parts.js';
import { sight, survey, look as lookOut } from './hills.js';

const $ = id => document.getElementById(id), mem = { get(k, d) { try { return JSON.parse(localStorage.getItem('alpine2beta.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('alpine2beta.' + k, JSON.stringify(v)); } catch { /* private window */ } } };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches, el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const game = window.game = { state: 'load', view: mem.get('view', 1), sky: mem.get('sky3', 'report'), skyOff: mem.get('skyOff', 'report'), useReport: mem.get('useReport', true), hour: mem.get('hour', 'morning'), report: mem.get('report', null), day: mem.get('day', 0), units: mem.get('units', 'mph'), labels: mem.get('labels', true), taught: mem.get('howto', false), detail: mem.get('detail', 'auto'), scale: 1 };
const inp = { steer: 0, brake: 0, push: 0, jump: 0 }, keys = new Set(), stick = { id: null, x: 0, y: 0 }, held = { brake: 0, jump: 0 };
let gear, R, scene, cam, terrain, sky, sun, sunMap, post, hero, crowd, standing, trails, spray, flakes, env, solidGrid = new Map(), postGrid = new Map(), time = 0, acc = 0, prev = V(), home, top, trip, ride = null, pick = null, tap = null, dust = 0, lifts = [];

const LETTERS = { easy: '<circle cx="12" cy="12" r="9.5" fill="#1a9850"/>', intermediate: '<rect x="3.5" y="3.5" width="17" height="17" fill="#1c74d8"/>', advanced: '<path d="M12 1.5 21.5 12 12 22.5 2.5 12Z" fill="#101214"/>', expert: '<path d="M7 3 14 12 7 21 0 12ZM17 3 24 12 17 21 10 12Z" fill="#101214"/>' };
const badge = d => { const s = el('i', 'badge'); s.innerHTML = `<svg viewBox="-1 -1 26 26" aria-hidden="true"><g stroke="#fff" stroke-width="1.7">${LETTERS[d]}</g></svg>`; return s; };
const WORD = { easy: 'Easy', intermediate: 'Intermediate', advanced: 'Advanced', expert: 'Expert only' };

boot().catch(e => { console.error(e); $('load').classList.add('bad'); $('loadmsg').textContent = document.createElement('canvas').getContext('webgl2') ? 'The mountain did not finish loading. Check your connection, then reload the page.' : 'This browser cannot show 3D graphics. Try a recent Chrome, Edge, Safari or Firefox.'; });
async function boot() {
  try { delete sessionStorage.alpineRetry; } catch { /* private window */ }
  let got = 0; const say = (p, t) => { $('bar').style.width = p * 100 + '%'; if (t) $('loadmsg').textContent = t; }, rest = () => new Promise(r => setTimeout(r, 12)), on = n => { got += n; say(Math.min(.62, got / 14.6e6 * .62)); };
  if (touch) { quality.smap = 1024; quality.smap2 = 1024; } else if (game.detail === 'saver') { quality.smap = 1024; quality.smap2 = 1024; }
  const [today] = await Promise.all([fetch('data/report.json', { cache: 'no-cache' }).then(r => r.json()).catch(() => ({})).then(r => game.useReport ? upToDate(r) : r), G.load(on), F.load(on), K.load(on), document.fonts?.load('900 40px Overpass').catch(() => {})]);
  R = new THREE.WebGLRenderer({ canvas: $('view'), antialias: false, depth: false, powerPreference: 'high-performance' }); R.outputColorSpace = THREE.LinearSRGBColorSpace; R.toneMapping = THREE.NoToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.info.autoReset = false; R.capabilities.maxTextures = R.getContext().getParameter(R.getContext().MAX_COMBINED_TEXTURE_IMAGE_UNITS); // the ground reads some textures in one stage and some in the other
  game.today = today; game.checked = game.useReport; if (!game.report?.date || (game.report.given === undefined && game.report.date < (today.date || ''))) { game.report = today; game.day = 0; }
  say(.66, 'Shaping the mountain'); await rest(); G.prepare(); scene = new THREE.Scene(); scene.matrixAutoUpdate = false; /* or three.js places every single thing anew for each picture */ scene.fog = new THREE.Fog(0xffffff, 1, 2); cam = new THREE.PerspectiveCamera(58, 1, .12, 90000); terrain = G.makeTerrain(!!R.getContext().getExtension('OES_texture_float_linear')); sky = Sky.makeSky(); scene.add(terrain, sky); sun = new Sun(scene);
  say(.74, 'Planting every tree'); await rest(); F.plant(R, scene); Br.sow(scene, F.leaves()); say(.82, 'Hanging the chairs'); await rest(); lifts = game.lifts = Lf.build(scene); Rn.connect(lifts); for (const L of lifts) L.t = Math.random() * 60;
  say(.88, 'Opening the lodge'); await rest(); Vi.build(scene, lifts); Vi.boulders(scene); Pk.plan(Rn.run); Lm.build(scene, Vi.solids); Wi.build(scene, Vi.solids); for (const s of [...Lf.solids, ...Vi.solids]) gridIn(solidGrid, s);
  say(.93, 'Waiting for first chair'); await rest(); hero = new K.Skier(scene, { pal: K.PALETTES[mem.get('jacket', 0)] || K.PALETTES[0], level: 0 }); crowd = new Pe.Crowd(scene, touch ? 34 : 72); standing = new Pe.Standing(scene); trails = new Fx.Trails(R, touch ? 2048 : 4096); trails.solid = (x, z, C) => { const L = []; for (const s of nearby(x + C / 2, z + C / 2)) { const d = rockWellD(s), r = rockWellR(s); if (d > .004 && Math.abs(s.x - x - C / 2) < C / 2 + r && Math.abs(s.z - z - C / 2) < C / 2 + r) L.push({ x: s.x, z: s.z, r, d }); } return L; }; spray = new Fx.Spray(scene, touch ? 3600 : 9000); flakes = new Fx.Flakes(scene); post = new Sky.Post(R, touch ? 2 : 4); sunMap = new Sky.SunMap(R, F.trees, touch ? 2 : 1);
  game.body = new Body(hits, wells); game.body.allowed = inRing; game.body.stone = Vi.rocks.rise; game.body.thin = Fe.touch; gear = game.gear = new Gear(scene, hero); say(.96, 'Laying the snow'); await rest(); Lines.init({ game, mem, called, hours: Sky.HOURS, say, map: () => pick?.T && choose(pick), cut: (x, z, h) => { const b = game.body; ride = null; A.start(); b.place(x, z, h); prev.copy(b.p); upN.copy(b.n); tracks = [{}, {}]; hero.rig.s.init = 0; resetGesture(); gear.reset(); rise = { t: 1, T: 0 }; tumble.on = false; } }); layFrom(); Map2.init(); Map2.parkMarks.push(...Pk.parks); Lm.paintMap(Map2.draw); ui(); size(); game.ready = true; const big = lifts.filter(l => l.seats && l.length > 900).sort((a, b) => b.top.g - a.top.g); goHome(lifts.find(l => l.name === mem.get('lift', '')) || big.find(l => !l.closed) || big[0]); /* the highest chair that is running, until you pick one yourself */ say(1); render(.016); show('home'); $('load').hidden = true; kennel(); meet();
  let last = performance.now(), broke = 0; new ResizeObserver(size).observe(document.documentElement); R.setAnimationLoop(now => { if (game.hold || !due(now, last)) return; const raw = (now - last) / 1000; last = now; if (raw > .1 && ride && Friends.list.length) { const e = (raw - .05) * ride.rate; ride.L.t += e; ride.t += e; } /* your friends saw the chair go on while you looked at another window */ try { frame(Math.min(.05, raw)); } catch (e) { if (broke++ % 600 === 0) console.error(e); } /* one bad picture must not stop the game */ pace(raw); });
}
// ---------- how often to draw, and how sharp: enough to look right, and no more ----------
const beat = { gaps: [], tick: 1000 / 60, at: 0, awake: 0, next: 0, step: 0 }; for (const e of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'input', 'resize']) addEventListener(e, () => { beat.awake = performance.now() + 500; }, { passive: true });
/** Milliseconds between pictures: sixty a second while you ski or ride, half that on the other screens, fewer behind another window, and none while nothing on the screen can change. With friends about, something always can. */
function every(now) { const st = game.state, slow = game.detail === 'saver' ? 1000 / 30 : 1000 / 60; if (st === 'pause' || st === 'map') return now < beat.awake ? 33.3 : !Friends.list.length ? 1e9 : st === 'map' ? 200 : document.hasFocus() ? 33.3 : 66; return !document.hasFocus() && st !== 'ski' ? 66 : ['ski', 'ride', 'line'].includes(st) ? slow : 33.3; }
/** Is it time for the next picture? Screens that refresh faster than sixty times a second skip some. */
function due(now, last) {
  if (beat.at && now > beat.at && now - beat.at < 250) { beat.gaps.push(now - beat.at); if (beat.gaps.length > 40) { beat.tick = clamp(beat.gaps.sort((a, b) => a - b)[8], 2, 34); beat.gaps.length = 0; } }
  beat.at = now; const step = every(now);
  if (step >= 1e9) { beat.next = 0; beat.step = step; return false; }
  // Keep the target clock, not the timestamp of the last drawn frame. At 90 Hz, for instance, alternate one and two refreshes instead of getting stuck at 45 fps.
  if (beat.step !== step || !beat.next) { beat.step = step; beat.next = last + step; }
  if (now - last > 250) beat.next = now; // resume without trying to catch up
  if (now + Math.min(beat.tick, step) / 2 + .5 < beat.next) return false;
  beat.next += step;
  if (beat.next <= now) beat.next = now + step; // no burst after a slow frame
  return true;
}
const run = { n: 0, t: 0, ok: 0, skip: 0 };
/** If the machine still cannot keep up, draw fewer pixels; try a few more once it has been keeping up for a while. */
function pace(dt) { if (document.hidden || dt > .2 || game.detail !== 'auto' || every(beat.at) > 17) { run.n = run.t = 0; return; } if (run.skip > 0) { run.skip--; return; } run.n++; run.t += dt; if (run.n < 45) return; const a = run.t / run.n * 1000, want = Math.max(16.7, beat.tick); run.n = run.t = 0; if (a > want * 1.17 && game.scale > .6) { game.scale = Math.max(.6, game.scale * clamp(want * 1.03 / a, .72, .94)); run.ok = -10; size(); } else if (a < want * 1.045 && game.scale < 1 && ++run.ok > 3) { game.scale = Math.min(1, game.scale * 1.06); run.ok = 0; size(); } }
/** How many pixels are worth drawing. A laptop screen has far more than the eye can use on a moving picture, and the last step sharpens it. */
const SHARP = { auto: 2.5e6, full: 1e9, saver: 1.2e6 };
const picture = { w: 0, h: 0 };
function size() { const w = innerWidth, h = innerHeight, d = game.dpr = Math.min(devicePixelRatio || 1, touch ? 1.6 : 2), s = game.scale * Math.min(1, Math.sqrt(SHARP[game.detail] / (w * h * d * d))); beat.awake = performance.now() + 500; const pw = Math.max(2, Math.round(w * d * s)), ph = Math.max(2, Math.round(h * d * s)); picture.w = pw; picture.h = ph; /* request the size without clearing the visible canvas */ cam.aspect = w / h; cam.updateProjectionMatrix(); if (game.state === 'map') drawMap(); }

// ---------- what is solid ----------
// A rock that is barely showing has no deep hollow, and signs, poles and other props have none.
const rockWellD = s => s.r < 1.8 && s.up > 0 ? .28 * F.trees.deep * smooth(.03, .55, s.up) : 0;
const rockWellR = s => s.r * 1.7 + .2;
const wells = (x, z) => { let d = F.wellAt(x, z); for (const s of nearby(x, z)) { const depth = rockWellD(s); if (depth <= .004) continue; const q = Math.hypot(s.x - x, s.z - z) / rockWellR(s); if (q < 1) d = Math.max(d, depth * F.WELL * (1 - smooth(.12, 1, q))); } return d > 0 ? d * G.wellKeepAt(x, z) : 0; };
const gridIn = (g, s) => { const k = Math.floor(s.x / 8) + ',' + Math.floor(s.z / 8); (g.get(k) || g.set(k, []).get(k)).push(s); };
const nearby = (x, z) => { const L = [], gx = Math.floor(x / 8), gz = Math.floor(z / 8); for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const k = (gx + i) + ',' + (gz + j); for (const g of [solidGrid, postGrid]) for (const s of g.get(k) || []) L.push(s); for (const b of Vi.rocks.grid.get(k) || []) if (b.up > 0) L.push(b); } return L; };
function hits(x, z, y, pad = 0) {
  let c = null; const me = .27 + pad, T = F.trees; T.each(x, z, 1.5 + pad, t => { if (F.buried(t)) return; const rr = .10 + T.h[t] * .011 + me; if (y < T.y[t] + Math.min(T.h[t], 14) && Math.hypot(T.x[t] - x, T.z[t] - z) < rr) c = { x: T.x[t], z: T.z[t], rr, why: 'Hit a tree' }; }); if (c) return c;
  const gx = Math.floor(x / 8), gz = Math.floor(z / 8); for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const k = (gx + i) + ',' + (gz + j), B = Vi.rocks.grid.get(k); for (const S of [solidGrid.get(k), postGrid.get(k)]) if (S) for (const s of S) if (Math.hypot(s.x - x, s.z - z) < s.r + me && y < G.heightBase(s.x, s.z) + s.h) return { x: s.x, z: s.z, rr: s.r + me, soft: s.soft, why: s.why }; if (B) for (const b of B) { if (b.up <= Vi.SOLID) continue; const rr = b.r * .84 + me; if (Math.hypot(b.x - x, b.z - z) < rr && y < b.top - .08) return { x: b.x, z: b.z, rr, why: 'Hit a boulder' }; } }
  const H = Vi.hitHouse(x, z, me); return H ? { ...H, why: 'Hit a building' } : null;
}
// ---------- the snow report ----------
/** Put the snow, the trees, the signs and the weather the way the report says they are. */
function layFrom() {
  const run = game.useReport ? advance(game.report, game.day) : PLAIN, c = game.c = settle(run, { groomers: G.data.runs.filter(q => q.g || q.usual).map(q => q.name), usual: G.data.runs.filter(q => q.usual).map(q => q.name) }); game.now = run; G.lay(c); F.setLoad(c.loadAt(6900), c.loadAt(8450), c.rime, c.windFrom); Br.Brush.dust.value = c.dust; Br.Brush.again(); F.trees.again?.(); Vi.rocks.again?.();
  for (const L of lifts) L.closed = c.closed.has(L.name); coat.value = clamp(Math.max(c.dust, (c.depthLow - .45) / .9 * (c.temp > 38 ? .55 : 1))); Vi.signs(scene, lifts, c); Lm.set(Vi.signs.root, Vi.posts); Vi.signs.root.matrixAutoUpdate = false; signsUp = false; survey(); game.body.rails = Pk.set(Vi.signs.root, Vi.posts); crowd.busy = clamp(1 - c.closed.size * .10 - c.snowing * .15, .22, 1); crowd.at = null; postGrid.clear(); for (const p of Vi.posts) gridIn(postGrid, p); for (const p of Lines.set(Vi.signs.root, Vi.posts)) gridIn(postGrid, p); for (const L of lifts) L.closed = c.closed.has(L.name); game.body.density = c.density; game.body.temp = c.temp; { const a = c.windFrom * Math.PI / 180, w = c.wind * .447; game.body.wind.set(-Math.sin(a) * w, 0, Math.cos(a) * w); } F.trees.deep = clamp(.25 + c.freshAt(7800) * 1.1 + c.depthAt(7800) * .08, .25, 1); weather();
}
function weather() {
  const c = game.c, pick = game.useReport ? game.sky : game.skyOff, s = game.wx = pick === 'report' ? Sky.skyFor(c, Sky.HOURS[game.hour]?.[1] ?? 10.5) : { ...Sky.SKIES[pick] }, d = Sky.sunDir(s); if (pick !== 'report') s.wind = Math.max(s.wind, c.wind / 40); U.uSun.value.copy(d); for (const [a, b] of [['uSunE', 'sun'], ['uSkyE', 'sky'], ['uGndE', 'gnd'], ['uHaze', 'haze'], ['uHazeSun', 'hs']]) U[a].value.copy(s[b]); U.uHz.value.set(s.dens, s.scale, s.fog, s.fogTop); U.uWind.value = s.wind; G.setHour(Sky.HOURS[game.hour]?.[1] ?? 10.5);
  sky.u.top.value.copy(s.top); sky.u.hor.value.copy(s.hor); sky.u.cloud.value = s.cloud; G.TG.uSkyC.value.copy(s.top).lerp(s.hor, .35); sun.set(d, s.sun, 1); post.out.uniforms.ex.value = s.ex; post.out.uniforms.sat.value = s.sat; G.TG.uSpark.value = s.cloud > .9 ? 0 : 1;
  sky.bake(R); env?.dispose(); env = scene.environment = Sky.envFrom(R, sky); sunMap.bake(s.cloud > .9); flakes.m.visible = !!s.snow || (c.newAt(8000) > .1 && c.wind > 12); flakes.u.amt.value = s.snow ? clamp(.30 + s.snow * .7) : .10; flakes.u.sz.value = s.snow ? 1 : .34; const a = c.windFrom * Math.PI / 180; flakes.u.vel.value.set(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(clamp(c.wind / 14, .2, 3.2)); spray.u.lit.value = s.cloud > .9 ? .3 : 1; trails.reset = true; Lines.again();
}

// ---------- moving between screens ----------
const SCREENS = { home: ['home'], board: ['board'], ski: ['hud'], pause: ['pause'], map: ['map'], done: ['done'], ride: ['rideui'], line: ['lineui'] };
function show(st) {
  if (st !== 'home') document.querySelector('#home dialog[open]')?.close();
  if (st === 'pause') {
    $('settingsMenu').open = $('gearMenu').open = false;
    $('pause').scrollTop = 0;
  }
  game.state = st; document.body.dataset.state = st; for (const id of ['home', 'board', 'hud', 'pause', 'map', 'done', 'rideui', 'lineui']) $(id).hidden = !(SCREENS[st] || []).includes(id); keys.clear(); held.brake = held.jump = 0; stick.id = null; $('nub').hidden = true; $('labels').hidden = st !== 'ski'; if (st !== 'ski') { if (st !== 'ride') A.quiet(); $('note').hidden = true; }
  if (st === 'home') $('lifts').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
const shownText = {}, put = (id, x) => { if (shownText[id] !== x) { shownText[id] = x; $(id).textContent = x; } }; // the page is only touched when a number changes
const feet = m => (game.units === 'mph' ? Math.round(m * 3.28084) : Math.round(m)).toLocaleString('en-US') + (game.units === 'mph' ? ' ft' : ' m'), fast = v => Math.round(v * (game.units === 'mph' ? 2.23694 : 3.6)) + (game.units === 'mph' ? ' mph' : ' km/h'), clock = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
function stand(L) { const s = Friends.spot(L.spawn); top = L; game.body.place(s.x, s.z, Math.atan2(s.dx, -s.dz)); prev.copy(game.body.p); upN.copy(game.body.n); tracks = [{}, {}]; camP.set(0, 0, 0); camH = game.body.h; hero.rig.s.init = 0; resetGesture(); gear.reset(); rise = { t: 1, T: 0 }; freshen(); }
const freshen = () => { crowd.busy = clamp((1 - game.c.closed.size * .10 - game.c.snowing * .15) * (top?.closed ? .4 : 1), .12, 1); if (!crowd.at || crowd.at.distanceTo(game.body.p) > 260) crowd.scatter(game.body.p); }; // only after a cut: people you can already see stay put
/** A chair's name as it is shown: one that is still rough says so. */
const BETA = new Set(['Scott']), called = L => L.name + (BETA.has(L.name) ? ' (beta)' : '');
function goHome(L) {
  home = L;
  for (const b of $('lifts').children) b.setAttribute('aria-pressed', b.dataset.n === L.name);
  $('liftname').textContent = called(L);
  $('liftinfo').textContent = `${feet(L.top.g)} at the top, ${feet(L.top.g - L.bottom.g)} of vertical, ${L.menu.length} runs`;
  $('closed').hidden = !L.closed;
  stand(L);
}
function cycleLift(step) {
  const buttons = [...$('lifts').children], i = buttons.findIndex(b => b.dataset.n === home.name);
  const next = buttons[(i + step + buttons.length) % buttons.length];
  next.click();
}
// How to ski, on one card. It opens by itself before your first run, and from its button after that.
let onward = null, meet = () => {}, kennel = () => {}; const BEHIND = ['home', 'pause', 'map', 'sound'];
function lesson(next = null) { onward = next; $('howgo').textContent = next ? 'Go skiing' : 'Got it'; $('howto').hidden = false; $('howto').scrollTop = 0; for (const id of BEHIND) $(id).inert = true; $('howto').firstElementChild.focus({ preventScroll: true }); }
function learned(go) { $('howto').hidden = true; for (const id of BEHIND) $(id).inert = false; pressed(); game.taught = true; mem.set('howto', true); const f = onward; onward = null; if (go && f) f(); else $({ pause: 'howpause', map: 'skithis' }[game.state] || (f ? 'go' : 'howbtn')).focus({ preventScroll: true }); }
const setOut = go => game.taught ? go() : lesson(go), pressed = (c, on) => { for (const k of $('howto').querySelectorAll('kbd[data-k]')) if (!c || k.dataset.k.split(' ').includes(c)) k.classList.toggle('on', !!on); }; // the keys on the card go down with yours
function openBoard(L) { // the board where the lift lets you off: choose a run, or just go
  const P0 = L.parent || L; $('stops').hidden = !P0.stop; if (P0.stop) for (const [id, q] of [['stoptop', P0], ['stopmid', P0.stop]]) { $(id).setAttribute('aria-pressed', q === L); $(id).onclick = () => openBoard(q); }
  stand(L); $('boardname').textContent = L.name; $('boardfeet').textContent = feet(L.top.g); const s = L.spawn, list = $('boardlist'); list.replaceChildren(...L.menu.map(r => { const n = Rn.near(r, s.x, s.z, r.length * .4), a0 = G.pointOn(r, Math.min(r.length, n.s + 24)), hike = tooFar(L, r), b = el('button'), ar = el('i', 'arrow'), tx = el('span'); ar.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21V4M5 10.5 12 3.5l7 7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'; ar.style.rotate = Math.round((Math.atan2(a0.x - s.x, -(a0.z - s.z)) - Math.atan2(s.dx, -s.dz)) * 57.3 / 45) * 45 + 'deg'; tx.append(el('b', '', r.name), el('small', '', `${WORD[r.d]}, ${r.g ? 'groomed' : 'ungroomed'}, ${feet(r.drop / 3.28084)} down${hike ? ', starts at its top' : ''}`)); b.append(ar, badge(r.d), tx); b.onclick = () => begin(L, r); b.onpointerenter = b.onfocus = () => route(L, r); return b; })); list.scrollTop = 0; show('board'); $('free').focus({ preventScroll: true }); route(L, L.menu[0]);
}
const rv = { x: 0, z: 0, s: .2, fit: .2 }; // where a run goes, drawn on the board as you point at it
function route(L, r) { const c = $('route'); if (!c.clientHeight || !r) return; const s = L.spawn, box = { pts: [...r.pts, [s.x, s.z]] }; rv.fit = .1; Map2.show(c, box, rv, 260); rv.fit = rv.s * .9; Map2.draw(c, { pick: r, me: { p: s, h: Math.atan2(s.dx, -s.dz) }, others: Friends.spots() }, rv); }
const tooFar = (L, r) => { const s = L.spawn, n = Rn.near(r, s.x, s.z, r.length * .35), p = G.pointOn(r, n.s); return n.d > 230 || G.heightBase(p.x, p.z) > G.heightBase(s.x, s.z) + 3; };
function begin(L, r = null) { pick = r; if (r && tooFar(L, r)) { const p = G.pointOn(r, Rn.startOf(r)); return startAt(p, L.name, `Top of ${r.name}`); } const s = L.spawn; let p = s; if (r) { const n = Rn.near(r, s.x, s.z, r.length * .35), q = G.pointOn(r, Math.min(r.length, n.s + 18 + n.d * .3)), a = q.x - s.x, b = q.z - s.z, l = Math.hypot(a, b) || 1; p = { x: s.x, z: s.z, dx: a / l, dz: b / l }; } startAt(p, L.name, touch ? 'Drag to steer. Pull up to push, down to brake.' : 'Push with the up arrow.'); }
function startAt(p0, from, msg = '', exact = false) { const p = exact ? p0 : Friends.spot(p0); A.start(); const b = game.body; b.place(p.x, p.z, Math.atan2(p.dx, -p.dz)); b.falls = 0; prev.copy(b.p); upN.copy(b.n); trip = { t: 0, top: b.p.y, drop: 0, max: 0, runs: [], from, moved: false, air: 0, start: p0, pick, ctx: {} }; tracks = [{}, {}]; camP.set(0, 0, 0); camH = b.h; hero.rig.s.init = 0; resetGesture(); lens.snow = 0; dust = 0; gear.reset(); rise = { t: 1, T: 0 }; tumble.on = false; lastRun = undefined; inp.steer = 0; freshen(); show('ski'); say(msg, 4); }
const canBoard = b => !(b.air || b.rail || b.down > 0 || gear.busy || rise.t < rise.T) && b.speed < 2.5;
function boardNearby() {
  const b = game.body, L = nearLift;
  if (game.state !== 'ski' || !L || L.closed || Math.hypot(L.bottom.x - b.p.x, L.bottom.z - b.p.z) >= 36) return;
  if (!canBoard(b)) { say('Stop beside the lift to board', 1.6); return; }
  lineUp(L);
}
const lineUp = L => Lines.join(L) || boardLift(L); // into the line if there is one, or else straight to the chair
function boardLift(L, at, place = 0) {
  gear.reset(); rise = { t: 1, T: 0 }; hero.rig.s.init = 0; game.body.down = 0; tap = null;
  L = L.parent || L; at ||= Friends.chair(L); const k = Math.ceil((L.on - L.phase) / L.gap); ride = { L, t: at ? at.t : k * L.gap + L.phase, seat: at ? at.seat : place, look: 0, pitch: 0, rate: clamp(L.upT / 62, 1, 5), off: L.stop && (game.c.report.midOnly || mem.get('off', 'top') === 'mid') ? 'mid' : 'top' }; $('ridename').textContent = called(L); $('offs').hidden = !L.stop; getOff(ride.off); show('ride'); A.start(); say(at?.name ? `On the chair with ${at.name}` : '', 3); }
/** Lifts with a station halfway let you choose where to get off, until the chair has gone past it. */
function getOff(w) { if (!ride?.L.stop) { $('skip').textContent = 'Skip to the top'; return; } if (ride.t > ride.L.midT - 2) w = 'top'; ride.off = w; mem.set('off', w); $('offmid').setAttribute('aria-pressed', w === 'mid'); $('offtop').setAttribute('aria-pressed', w === 'top'); $('offmid').disabled = ride.t > ride.L.midT - 2; $('skip').textContent = w === 'mid' ? 'Skip to the mid-station' : 'Skip to the top'; }
function endRide() { const L = ride.L, m = ride.off === 'mid' && L.stop; ride = null; openBoard(m || L); }
function finish(L) {
  const key = trip.from + '>' + L.name, bests = mem.get('best', {}), old = bests[key], clean = trip.from && !(old < trip.t); if (clean) { bests[key] = +trip.t.toFixed(2); mem.set('best', bests); }
  $('donehead').textContent = `Down at ${L.name}`; $('stats').replaceChildren(...[['Time', clock(trip.t)], ['Vertical', feet(trip.drop)], ['Top speed', fast(trip.max)], ['Longest air', trip.air < .2 ? 'None' : trip.air.toFixed(1) + ' s'], ['Falls', game.body.falls], ['Best time', trip.from ? clock(clean ? trip.t : old) : 'Lift starts only']].map(([a, b]) => { const d = el('div'); d.append(el('dt', '', a), el('dd', '', b)); return d; }));
  $('doneruns').textContent = trip.runs.length ? 'You skied ' + (trip.runs.length > 1 ? trip.runs.slice(0, -1).join(', ') + ' and ' + trip.runs.at(-1) : trip.runs[0]) + '.' : 'You stayed off the named runs.'; $('rideagain').textContent = 'Ride ' + called(L) + Lines.tail(L); $('rideagain').onclick = () => lineUp(L); game.doneAt = L; show('done'); $('rideagain').focus({ preventScroll: true });
}
const underfoot = b => { if (G.inPark(b.p.x, b.p.z)) return 'Terrain park'; const a = b.at, inch = Math.round(a.loose / .0508) * 2; return a.ice > .5 ? 'Ice' : a.cat > .45 ? (inch >= 2 ? `Groomed, ${inch}\u2033 on top` : game.c.corn ? 'Groomed, softening' : 'Groomed') : inch >= 4 ? `${a.wet > .45 ? 'Heavy snow' : 'Powder'}, ${game.units === 'mph' ? inch + '\u2033' : Math.round(inch * 2.54 / 5) * 5 + ' cm'} deep` : b.bump > .3 ? 'Moguls' : a.wet > .5 ? (game.c.corn ? 'Corn snow' : 'Wet snow') : a.scour > .45 ? 'Wind-packed' : game.c.ice > .4 ? 'Firm' : 'Packed snow'; };
let sayT = 0, lastRun, nearLift = null, tracks = [{}, {}], warned = 0; function say(t, s = 3) { $('note').textContent = t; $('note').hidden = !t; sayT = s; }

// ---------- the trail map ----------
const drawMap = () => Map2.draw($('sheet'), { pick, me: ['ski', 'pause'].includes(game.back) ? game.body : null, others: Friends.spots() });
function openMap() { game.back = game.state === 'pause' ? 'ski' : game.state; show('map'); Map2.reset($('sheet')); if (['ski', 'done'].includes(game.back)) { Map2.view.s = Map2.view.fit * 2.1; Map2.view.x = game.body.p.x; Map2.view.z = game.body.p.z; } choose(pick); fillList(); }
function choose(o, move) { pick = o; if (o && move) Map2.show($('sheet'), o); drawMap(); $('pickname').replaceChildren(...(o ? [o.lines ? badge(o.d) : '', document.createTextNode(o.name)] : ['Pick a run or a lift'])); $('pickinfo').textContent = !o ? 'Tap a line on the map, or find it by name.' : o.T ? `${feet(o.top.g - o.bottom.g)} of vertical. Starts at the top.${Lines.words(o)}` : `${WORD[o.d]}, ${o.g ? 'groomed' : 'ungroomed'}. ${feet(o.drop / 3.28084)} of vertical over ${feet(o.length)}, from ${feet(o.top / 3.28084)}.`; $('skithis').disabled = !o; for (const b of $('runlist').children) b.setAttribute('aria-pressed', b.dataset.n === o?.name); }
function fillList() { const q = $('find').value.trim().toLowerCase(); $('runlist').replaceChildren(...G.data.runs.filter(r => r.name.toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name)).map(r => { const b = el('button'); b.dataset.n = r.name; b.append(badge(r.d), el('span', '', r.name)); b.setAttribute('aria-pressed', pick === r); b.onclick = () => choose(r, true); return b; })); if (!$('runlist').children.length) $('runlist').append(el('p', '', 'No run by that name.')); }

// ---------- each frame ----------
const frameStart = V();
function frame(dt) {
  const b = game.body, st = game.state, still = st === 'pause' && !Friends.list.length; /* your pause does not stop your friends */ if (!still) time += dt; U.uTime.value = time; if (!still) for (const L of lifts) L.t += dt * (ride?.L === L ? ride.rate : Friends.rate(L) || Lines.rate(L) || (L.closed ? 0 : 1)); if (ride && st === 'ride') ride.t += dt * ride.rate; Friends.clocks(dt); if (st === 'line') { Lines.step(dt); if (game.state === 'line') A.ride(1); }
  if (st === 'ski') { frameStart.copy(b.p); read(); acc += dt; if (gear.busy || rise.t < rise.T) { acc = 0; prev.copy(b.p); } while (acc >= DT) { prev.copy(b.p); b.step(inp); events(); acc -= DT; if (game.state !== 'ski') break; } }
  if (!still && st !== 'map') {
    const riding = st === 'ride', skiing = st === 'ski' && game.state === 'ski';
    if (skiing || riding) crowd.at?.copy(riding ? cam.position : b.p);
    // Do not sweep a teleport, a menu preview or a gear recovery through the crowd.
    const start = skiing && !gear.busy && rise.t >= rise.T && frameStart.distanceToSquared(b.p) < 16 ? frameStart : null;
    crowd.update(dt, cam, riding ? { p: cam.position } : b, { start, trails, board: Lf.board, others: Friends.list });
    if (start && b.event) events();
    standing.update(dt, cam); spray.update(dt);
  }
  Fe.update(dt, cam.position);
  goggles(dt);
  drawHero(st === 'pause' || st === 'map' ? 0 : dt);
  if (st === 'ski') {
    play(dt);
    gear.update(dt);
    if (gear.found) { A.tick(.22); say('Gear back on', 1.2); gear.found = false; }
  }
  view(dt); Friends.update(dt); if (!still && st !== 'map') Dogs.update(dt); render(dt); Friends.tags(cam); if (st === 'map' && Friends.list.length) drawMap(); if (sayT > 0 && (sayT -= dt) <= 0) $('note').hidden = true;
}
const fwd = V(), lens = game.lens = { snow: 0, wipe: -1, pending: false, told: false };
function resetGesture() { nearLift = null; $('boardbtn').hidden = true; lens.wipe = -1; lens.pending = false; tap = null; look = 0; acc = 0; }
function wipe() {
  if (['ski', 'ride', 'line'].includes(game.state) && !game.body.down && lens.wipe < 0 && lens.snow > .03) lens.pending = true;
}
function onSnow(b) {
  return !b.air && !b.rail && b.rock < .5 && (!b.down || b.p.y - b.h_(b.p.x, b.p.z) < .12);
}
function goggles(dt) {
  const b = game.body, st = game.state;
  if (st === 'board') lens.snow = 0;
  if (!['ski', 'ride', 'line'].includes(st)) return;
  const s = b.speed;
  const spray = st === 'ski' && onSnow(b) && !gear.busy && rise.t >= rise.T
    ? (b.down > 0 ? .35 * smooth(.5, 4, s) : (b.soft * .5 + .06) * Math.abs(b.edge) * s * .0045) : 0;
  lens.snow = Math.min(1, lens.snow + dt * ((.016 + (st === 'ski' ? s * .0011 : 0)) * (game.wx.snow || 0) + spray));
  if (st === 'ski' && b.down > 0) { lens.wipe = -1; lens.pending = false; return; }
  if (touch && lens.snow > .7) wipe();
  // Finish a push first. The glove, sound and cleared part of the lens share one clock.
  if (lens.pending && (st !== 'ski' || (!b.air && !b.rail && b.plant <= 0 && !gear.busy && rise.t >= rise.T))) {
    lens.pending = false; lens.wipe = 0; tap = null;
  }
  if (lens.wipe >= 0) {
    const was = lens.wipe;
    lens.wipe += dt / .96;
    if (was < .34 && lens.wipe >= .34) {
      A.tick(.03);
      if ($('note').textContent === 'Press G to wipe your goggles') $('note').hidden = true;
    }
    if (was < .70 && lens.wipe >= .70) lens.snow = 0;
    if (lens.wipe >= 1) lens.wipe = -1;
  } else if (fpv && lens.snow > .55 && !lens.told && !touch) {
    lens.told = true; say('Press G to wipe your goggles', 3);
  }
}
let cullN = 0; const cullAt = V(1e9), cullBoards = () => { const p = cam.position; if (cullN++ % 12 && cullAt.distanceTo(p) < 40) return; cullAt.copy(p); cullBoardMeshes(Vi.signs.root, p); }; let signsUp = false; /** From some way off all signs are one thing to draw; one you are close to is drawn by itself. */ const closeBoards = () => { const r = Vi.signs.root; if (!r) return; if (!signsUp) { signsUp = true; gather(r); } for (const o of r.children) if (o.userData.far) o.visible = o.position.distanceTo(cam.position) < CLOSE + .05; };
function render(dt) {
  if (game.state === 'map') return; if (post.w !== picture.w || post.h !== picture.h) { post.size(picture.w, picture.h); run.skip = 2; /* don't treat buffer allocation as sustained load */ } const c = ['home', 'ride'].includes(game.state) ? cam.position : game.body.p; cam.updateMatrixWorld(); cam.getWorldDirection(fwd); fwd.y = 0; fwd.normalize(); sun.aim(game.state === 'home' ? cam.position : hero.group.position, fwd); F.trees.focus(cam.position); Br.focus(cam.position); Vi.rocks.focus(cam.position); for (const q of lots) q.focus(cam.position); lookOut(cam); tidy(); cullBoards(); closeBoards(); F.eye.value.copy(game.state === 'ski' ? hero.group.position : cam.position).y += 1; terrain.updatePatches(cam); cables.pix.value = 2 * Math.tan(cam.fov * Math.PI / 360) / post.h; /* how wide one pixel is, a metre away */ Lf.update(time, cam.position, [...(ride ? [ride] : []), ...Friends.riders(), ...Dogs.riders()], fwd); trails.saver = game.detail === 'saver' || game.scale < .7;
  trails.update(c);
  sky.position.copy(cam.position); sky.drift(R); const f = post.h / (2 * Math.tan(cam.fov * Math.PI / 360)); spray.u.px.value = flakes.u.px.value = f; flakes.u.o.value.copy(cam.position); flakes.u.t.value = time; const o = post.out.uniforms; o.time.value = time % 7; o.recovery.value = game.state === 'ski' ? gear.fade : 0; o.gog.value.set(fpv ? 1 : 0, lens.snow, K.stroke(lens.wipe), cam.aspect); o.speed.value = calm || game.state !== 'ski' ? 0 : smooth(13, 30, game.body.speed) * .075; R.info.reset(); post.render(scene, cam);
}
function read() {
  const k = (...a) => a.some(x => keys.has(x)) ? 1 : 0; let s = k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA'), br = k('ArrowDown', 'KeyS') || held.brake, pu = k('ArrowUp', 'KeyW'), ju = k('Space') || held.jump;
  if (stick.id !== null) { s = clamp(stick.x / 55, -1, 1); if (Math.abs(s) < .08) s = 0; if (stick.y < -30) pu = 1; if (stick.y > 38) br = 1; }
  const p = navigator.getGamepads?.()?.[0]; if (p) { if (Math.abs(p.axes[0]) > .12) s = p.axes[0]; br ||= p.buttons[6]?.value || 0; pu ||= p.buttons[7]?.pressed || p.axes[1] < -.6 ? 1 : 0; ju ||= p.buttons[0]?.pressed ? 1 : 0; }
  const o = Math.sign(inp.steer), n = Math.sign(s); if (n && n !== o && game.body.speed > 3.5 && !game.body.air && !game.body.rail && !game.body.down && lens.wipe < 0 && (!tap || tap.t > .8)) tap = { g: n, t: 0 }; inp.steer = s; inp.brake = +br; inp.push = pu; inp.handsBusy = lens.pending || lens.wipe >= 0; inp.jump = ju;
}
let breath = 1;
function burst(b, count, force, every) {
  if (!onSnow(b)) return;
  for (let i = 0; i < count; i++) {
    const x = b.p.x + Math.random() - .5, z = b.p.z + Math.random() - .5;
    spray.emit(x, b.h_(x, z) + .04 + Math.random() * .15, z,
      b.v.x * .5 + (Math.random() - .5) * force * 2, Math.random() * force,
      b.v.z * .5 + (Math.random() - .5) * force * 2, +(i % every === 0));
  }
}
let shake = 0;
function events() {
  const b = game.body, e = b.event; b.event = null; if (!e) return;
  if (e === 'fall') { const L = gear.crash(b), G4 = gear.items; tumble.on = false; tumble.lay = 0; say(L === 4 ? 'Yard sale! ' + b.why : L ? `${b.why}. Lost ${gone(G4)}` : b.why, 3.2); A.thump(.5 + b.hard * .5, 70); shake = .4 + b.hard * .7; if (onSnow(b)) dust = 1; burst(b, 50 + 130 * b.hard, 2 + b.hard * 2, 3); }
  else if (e === 'thud') { A.thump(.25 + (b.land || 0) * .6, 85); shake = Math.max(shake, .35 * (b.land || 0)); burst(b, 26, 2.2, 2); }
  else if (e === 'well') { say(touch ? 'Tree well! Pull up to climb out' : 'Tree well! Hold the up arrow to climb out', 5); A.thump(.4, 60); burst(b, 40, 1.4, 1); }
  else if (e === 'rail') { A.tick(.3); A.grind?.(1); } else if (e === 'offrail') { A.grind?.(0); if (b.railT > .5) say(`${b.railT.toFixed(1)} s on the rail`, 2); } else if (e === 'land') { if (b.airT < .1 && b.land < .35) return; A.thump(.2 + b.land * .5, 110); shake = Math.max(shake, b.land * .5); burst(b, 40 * b.land, 1 + 2 * b.land, 2); if (!b.down && b.trick >= 180) { say(`${b.trick}! ${b.airT.toFixed(1)} s of air`, 2.6); trip.tricks = Math.max(trip.tricks || 0, b.trick); } else if (b.airT > .7 && !b.down) say(b.airT.toFixed(1) + ' s of air', 2); trip.air = Math.max(trip.air, b.airT); }
  else if (e === 'bump') A.thump(.35, 140); else if (e === 'rope' || e === 'pole') { A.thump(e === 'rope' ? .22 : .12, 210); const w = Fe.said(); if (w) say(w, 3.4); } else if (e === 'scrape') { A.thump(.24, 170); shake = Math.max(shake, .22); } else if (e === 'up' || e === 'out') { tracks = [{}, {}]; prev.copy(b.p); rise = { t: 0, T: e === 'up' ? .75 : .5, q: hero.group.quaternion.clone(), p: hero.group.position.clone() }; if (e === 'up' && gear.lost) gear.gather(); if (e === 'out') say('Out. Give trees more room in deep snow', 3); } else if (e === 'edge') sendBack();
}
const gone = L => { const k = L.filter(o => !o.on && o.ski).length, p = L.filter(o => !o.on && !o.ski).length, w = (n, t) => n === 2 ? `both ${t}s` : n ? `a ${t}` : ''; return [w(k, 'ski'), w(p, 'pole')].filter(Boolean).join(' and '); };
let rise = { t: 1, T: 0 }; const tumble = { on: false, q: new THREE.Quaternion(), lay: 0 };
function sendBack() { const b = game.body, [x, z, h] = b.safe, f = b.falls, far = Math.hypot(x - b.p.x, z - b.p.z) > 3; b.place(x, z, far ? Math.atan2(x - b.p.x, -(z - b.p.z)) : h); b.falls = f; prev.copy(b.p); tracks = [{}, {}]; camP.set(0, 0, 0); say('Ski area boundary. Back you go.', 4); }
const inRing = (x, z) => { const B = G.data.boundary; let c = false; for (let i = 0, j = B.length - 1; i < B.length; j = i++) { const [a, d] = B[i], [e, f] = B[j]; if (d > z !== f > z && x < (e - a) * (z - d) / (f - d) + a) c = !c; } return c; };
const offRing = (x, z) => { if (inRing(x, z)) return 0; let d = 1e9; const B = G.data.boundary; for (let i = 1; i < B.length; i++) { const [ax, az] = B[i - 1], dx = B[i][0] - ax, dz = B[i][1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)); d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return d; };
/** Snow thrown up: a fan off the outside edges in a turn, a wave ahead of the skis in a hard stop, a trail of smoke in powder. */
const flake = V(), surface = V();
function fan(b, dt, sk = hero) {
  const s = b.speed, soft = b.soft, rx = Math.cos(b.h), rz = Math.sin(b.h);
  const plow = b.brake * smooth(2.5, 7, s), carve = Math.abs(b.edge);
  const w = carve * (.50 + soft * .85) + plow * 1.6 + soft * .40;
  const rate = Math.min(2400, Math.pow(s, 1.7) * 9 * w * (1 - (b.ice || 0) * .75)) * dt;
  let count = Math.floor(rate + Math.random());
  if (!count) return;
  const sd = carve > .08 ? -Math.sign(b.edge) : 0, lift = (1 + s * .13) * (1 + soft * .9 + plow * .7), smoke = .10 + soft * .20 + plow * .10;
  const g = sk.group, n = surface.set(0, 1, 0).applyQuaternion(g.quaternion);
  const across = -(rx * n.x + rz * n.z) / Math.max(.35, n.y);
  while (count--) {
    // Sample the loaded edge in the same pose as the tracks, even in a skid.
    const k = sd && Math.random() < .68 ? sd : Math.random() < .5 ? -1 : 1, out = sd || k;
    const p = flake.set(k * .115 + out * (b.wide ? .06 : .045), -.044, Math.random() * 1.32 - .68)
      .applyMatrix4(sk.rig.m[k < 0 ? 16 : 17]).applyQuaternion(g.quaternion).add(g.position);
    const y = G.height(p.x, p.z);
    if (p.y > y + .15) continue;
    const m = +(Math.random() < smoke), u = Math.random(), keep = plow > .3 ? .55 + Math.random() * .5 : .38 + Math.random() * .40;
    const th = out * ((sd ? carve : .35) * (.5 + Math.random() * (1.2 + s * .20)) + plow * (Math.random() - .5) * 2.4);
    spray.emit(p.x, y + .025 + Math.random() * .045, p.z, b.v.x * keep + rx * th,
      b.v.y * keep + across * th + .25 + u * Math.sqrt(u) * lift * (m ? .6 : 1), b.v.z * keep + rz * th, m);
  }
}
function play(dt) {
  if (game.state !== 'ski') return; const b = game.body, s = b.speed, n = game.tick = (game.tick || 0) + 1; if (s > 1) trip.moved = true; if (trip.moved) trip.t += dt; trip.max = Math.max(trip.max, s); trip.drop = Math.max(trip.drop, trip.top - b.p.y); const fx = Math.sin(b.h), fz = -Math.cos(b.h), down = b.down > 0;
  if (!down && onSnow(b) && !gear.busy && rise.t >= rise.T) {
    if (s > .5 || b.plant || hero.q?.push) hero.rig.tracks(trails, tracks, hero.group, b);
    fan(b, dt);
  } else tracks = [{}, {}];
  if (down && s > 2) burst(b, Math.floor(dt * 180 + Math.random()), 1.6, 2);
  if (!fpv && s < 7 && (breath -= dt) < 0) { if (breath < -.6) breath = 2.6 + Math.random() * .6; const m = V(0, 1.60, -.17).applyMatrix4(hero.rig.m[3]).applyQuaternion(hero.group.quaternion).add(hero.group.position); spray.emit(m.x, m.y, m.z, b.v.x * .90 + fx * .8, b.v.y * .9 - .12, b.v.z * .90 + fz * .8, 2); }
  let ln = 0; if (n % 6 === 0) { nearLift = null; let nd = 36; for (const L of lifts) if (L.seats && !L.closed) { const d = Math.hypot(L.bottom.x - b.p.x, L.bottom.z - b.p.z); if (d < nd) { nd = d; nearLift = L; } } $('boardbtn').hidden = !nearLift; if (nearLift) $('boardbtn').firstChild.textContent = 'Ride ' + nearLift.name + Lines.tail(nearLift) + ' '; } if (nearLift) ln = 1; A.update(b, game.wx.snow ? .16 : .04, ln);
  if (n % 5 === 0) { const ri = G.runAt(b.p.x, b.p.z); let r = ri < 0 ? null : G.data.runs[ri], pre = ''; if (!r) { let bd = 90; for (const q of G.data.runs) { const d = Rn.near(q, b.p.x, b.p.z).d - q.w; if (d < bd) { bd = d; r = q; } } pre = r ? 'Near ' : ''; } const nm = r ? pre + r.name : 'Off piste', gr = b.rail ? (b.rail.box ? 'Box' : 'Rail') : b.air && b.airT > .1 ? 'In the air' : b.rock > .5 ? 'Bare rock' : underfoot(b); if (nm + gr !== lastRun) { lastRun = nm + gr; $('run').textContent = nm; $('grade').textContent = gr; $('sym').replaceChildren(r ? badge(r.d) : ''); } if (r && !pre && s > 2 && !trip.runs.includes(r.name)) trip.runs.push(r.name); }
  put('speed', Math.round(s * (game.units === 'mph' ? 2.23694 : 3.6))); put('unit', game.units); if (n % 6 === 0) { put('clock', clock(trip.t)); put('drop', feet(trip.drop) + ' down'); } if (n % 4 === 0) Map2.mini($('mini'), b, trip.pick, Friends.spots());
  if (n % 6 === 0) { game.guide = Rn.guide(b, trip.pick, trip.ctx); const q = game.guide; $('guide').hidden = !q; if (q) { put('gkind', `${q.kind}, ${feet(Math.round(q.d / 5) * 5)}`); put('gname', q.name); } if (offRing(b.p.x, b.p.z) > 14) sendBack(); }
  if (game.guide) $('garrow').style.rotate = Math.atan2(game.guide.x - b.p.x, -(game.guide.z - b.p.z)) - b.h + 'rad';
  if (b.rock > .5 && !b.air && !b.rail && s > 2 && b.wob > .3 && time - warned > 3) { warned = time; say('Rock! Go straight and hold on', 1.4); } if (n % 8 === 0 && s > 6 && time - warned > 4 && !down && !b.air) for (let t = .5; t < 2.1; t += .2) { const x = b.p.x + b.v.x * t, z = b.p.z + b.v.z * t; if (G.rockAt(x, z) > .5 || hits(x, z, G.height(x, z), .5)?.why === 'Hit a boulder') { warned = time; say('Rocks ahead', 1.3); break; } }
  floats(n); if (nearLift && !nearLift.closed && canBoard(b) && trip.drop > 40 && Math.hypot(nearLift.bottom.x - b.p.x, nearLift.bottom.z - b.p.z) < 36) finish(nearLift);
}
// ---------- names floating over the runs ----------
const pool = []; let shownL = []; const pv = V();
function floats(n) {
  const box = $('labels'); if (!game.labels) { box.hidden = true; return; } box.hidden = false; while (pool.length < 7) { const d = el('div'); d.hidden = true; box.append(d); pool.push(d); }
  if (n % 12 === 0) { const b = game.body.p, c = cam.position, cur = G.runAt(b.x, b.z); shownL = Vi.marks.filter(m => m.r.id !== cur && Math.abs(m.x - b.x) < 300 && Math.abs(m.z - b.z) < 300).map(m => [Math.hypot(m.x - b.x, m.z - b.z), m]).filter(([d, m]) => { if (d < 14 || d > 290 || m.y < b.y - 160 || m.y > b.y + 30) return false; pv.set(m.x, m.y, m.z).project(cam); if (pv.z > 1 || Math.abs(pv.x) > 1.05 || Math.abs(pv.y) > 1) return false; for (let k = 1; k < 10; k++) { const f = k / 10; if (G.heightBase(lerp(c.x, m.x, f), lerp(c.z, m.z, f)) > lerp(c.y, m.y + 2, f)) return false; } return true; }).sort((a, b) => a[0] - b[0]).slice(0, 7).map(a => a[1]); pool.forEach((d, i) => { const m = shownL[i]; d.hidden = !m; if (m && d.dataset.n !== m.r.name) { d.dataset.n = m.r.name; d.replaceChildren(badge(m.r.d), el('span', '', m.r.name)); } }); }
  const used = []; shownL.forEach((m, i) => { pv.set(m.x, m.y + 1.5, m.z).project(cam); const x = (pv.x * .5 + .5) * innerWidth; let y = (-pv.y * .5 + .5) * innerHeight; for (const u of used) if (Math.abs(u[0] - x) < 150 && Math.abs(u[1] - y) < 34) y = u[1] - 36; used.push([x, y]); pool[i].style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; pool[i].hidden = pv.z > 1; });
}
// ---------- the skier on screen ----------
const shown = V(), upN = V(0, 1, 0), lay = V(), q4 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), e4 = new THREE.Euler(); let fpv = false, look = 0, skiDepth = 0;
function drawHero(dt) {
  const b = game.body, st = game.state, un = hero.un; dust = Math.max(0, dust - dt / 26); un.uDust.value = dust * .5 + (game.wx.snow ? .20 * game.wx.snow : 0); fpv = game.view === 2 && (st === 'ski' || st === 'ride' || st === 'line') && b.down <= 0 && (!gear.busy || !gear.lost) && (rise.t >= rise.T || gear.busy); un.uFP.value = fpv ? 1 : 0;
  if (st === 'ride') { Lf.chairFrame(ride.L, ride.t, m4); const L = ride.L, side = Math.min(ride.seat || 0, L.seats - 1) - (L.seats - 1) / 2; hero.pose(hero.q = { crouch: .3, sit: 1, time, wipe: lens.wipe, wide: b.wide, look: clamp(-ride.look * .5, -.7, .7) }, dt); hero.group.position.set(side * .53, -L.hang - hero.rig.hip.y + .13, -hero.rig.hip.z + .02).applyMatrix4(m4); hero.group.quaternion.setFromRotationMatrix(m4); return; }
  shown.lerpVectors(prev, b.p, st === 'ski' ? acc / DT : 1); if (b.air || b.down > 0) upN.lerp(b.air ? lay.set(0, 1, 0).lerp(b.n, 1 - .65 * smooth(.05, .95, b.airGap)) : b.n, damp(12, dt)).normalize(); const sp = b.speed, hockey = b.air || b.rail || b.down > 0 ? 0 : b.brake * smooth(4.5, 9, sp), side = Math.abs(b.edge) > .1 ? Math.sign(b.edge) : 1;
  // Both bases slide across a narrow rail. A box is wide enough for parallel skis.
  const angle = b.rail ? (b.rail.box ? b.edge * .9 : b.railSide * 1.06 + b.edge * .28) : hockey * .95 * side;
  b.slide += (angle - b.slide) * damp(b.rail ? 16 : b.air ? 12 : 6, dt);
  const sink = st === 'line' || b.air || b.rail || b.down > 0 ? 0 : Math.min(.46, b.sink), p = shown.clone(), hd = b.h + b.slide;
  skiDepth += (sink - skiDepth) * (!hero.rig.s.init || b.rail || b.down > 0 ? 1 : damp(b.air ? 23 : 15, dt));
  p.y -= skiDepth;
  if (b.rail) { upN.copy(b.n); p.addScaledVector(upN, b.rail.top || 0); }
  else if (!b.air && !(b.down > 0)) { // lay the skis on the ground under their tips and tails
    const fx = Math.sin(hd), fz = -Math.cos(hd), y = (f, r) => b.h_(p.x + fx * f - fz * r, p.z + fz * f + fx * r), y0 = y(0, 0), a = y(.72, 0), z = y(-.62, 0), sl = (a - z) / 1.34, sr = (y(0, .22) - y(0, -.22)) / .44; upN.copy(lay.set(-fx * sl + fz * sr, 1, -fz * sl - fx * sr).normalize().lerp(upN, Math.exp(-26 * dt))).normalize(); p.y += clamp((a * .62 + z * .72) / 1.34 - y0, 0, .10) * .9;
  }
  Pe.frame(hero.group, p, hd, upN);
  if (b.air || b.rail || b.down > 0 || b.plant > 0 || (tap && (tap.t += dt / .42) > 1)) tap = null;
  const push = b.plant > 0 && !b.air && !b.rail && !b.down ? 1 - b.plant : 0;
  if (push >= .22 && (hero.q?.push || 0) < .22 && st === 'ski') A.tick(.08);
  if (tap && !tap.s && tap.t > .5) { tap.s = 1; A.tick(.05); }
  const falling = b.down > 0, spin = falling ? b.w.length() : 0, getUp = rise.t < rise.T ? 1 - smooth(0, 1, (rise.t += dt) / rise.T) : 0;
  hero.pose(hero.q = {
    brake: b.brake, slide: b.slide,
    crouch: (b.crouch || .22) + (b.load - 1) * .22 + b.compress * .68 + (falling ? .3 : 0) + getUp * .6,
    lean: b.rail ? 0 : clamp(Math.atan((b.lat || 0) / 9.81) * .98 - b.slide * .30, -1, 1), edge: b.air ? 0 : b.edge || 0, tuck: b.tuck || 0,
    backing: b.backing && sp > .12, wedge: b.backing || falling || b.air || b.rail ? 0 : b.brake * (1 - smooth(3.5, 7, sp)) * (sp > .3 ? 1 : .4),
    push, tap: tap ? [tap.g, tap.t] : null, air: b.air,
    lie: falling ? smooth(.3, 1, tumble.lay) * (b.still ? 1 : .55) : 0, look: (b.edge || 0) * -.08 + b.slide * .78, counter: b.slide * .55,
    flail: falling ? clamp(.30 + spin * .09 + sp * .02) * (b.still ? .16 : 1) : Math.max(getUp * .3, (b.wob || 0) * .42),
    wipe: lens.wipe, wide: b.wide, falling, rail: !!b.rail, time,
  }, dt);
  if (falling) { // the body goes where the tumble takes it, turning about the hips, and ends up lying along the snow
    const g = hero.group; if (!tumble.on) { tumble.on = true; tumble.q.copy(g.quaternion); } g.quaternion.copy(b.q).multiply(tumble.q); tumble.lay = clamp(tumble.lay + dt * (b.still ? 3 : spin < 3.5 ? 1.7 : -2.5));
    if (tumble.lay > 0) { const sp1 = V(0, 1, 0).applyQuaternion(g.quaternion), bk = V(0, 0, 1).applyQuaternion(g.quaternion), rt = V(1, 0, 0).applyQuaternion(g.quaternion); sp1.addScaledVector(upN, -sp1.dot(upN)); if (sp1.lengthSq() < .02) sp1.copy(b.v).addScaledVector(upN, -b.v.dot(upN)).addScaledVector(bk, .01); sp1.normalize(); const face = Math.abs(bk.dot(upN)) > Math.abs(rt.dot(upN)) ? 0 : 1, sg = Math.sign((face ? rt : bk).dot(upN)) || 1, x = V(), z = V(); if (face) { x.copy(upN).multiplyScalar(sg); z.crossVectors(x, sp1); } else { z.copy(upN).multiplyScalar(sg); x.crossVectors(sp1, z); } g.quaternion.slerp(q4.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, sp1, z)), smooth(0, 1, tumble.lay)); }
    g.position.copy(p).addScaledVector(upN, .15 - Math.min(.12, b.at.loose * .32)).sub(V().copy(hero.rig.hip).applyQuaternion(g.quaternion));
    hero.rig.support(g, G.height, b.at.loose);
  } else { tumble.on = false; if (getUp > 0) { const g = hero.group; g.quaternion.slerp(rise.q, getUp); g.position.lerp(rise.p, getUp); hero.rig.support(g, G.height, b.at.loose, smooth(0, .25, getUp)); } }
}
let camP = V(), camL = V(), camH = 0, over = 0; const eyeW = V();
function clearView(L) { // try places round the top station; mark each down for trees close by or in the way, and up for looking out over the hill
  const T0 = F.trees, base = Math.atan2(L.top.d[0], -L.top.d[1]), signs = Sg.boards.filter(o => Math.hypot(o.x - L.top.x, o.z - L.top.z) < 90); let best = null; for (const o of [.46, -.46, .15, -.15, .85, -.85, 1.25, -1.25, 1.8, -1.8, 2.5, -2.5]) for (const D of [40, 30, 54]) for (const up of [7, 11, 16]) { const a = base + o, cx = L.top.x + Math.sin(a) * D, cz = L.top.z - Math.cos(a) * D; if (!G.inside(cx, cz, 60)) continue; const cy = Math.max(L.top.y + up, G.heightBase(cx, cz) + up - 1), fx = -Math.sin(a), fz = Math.cos(a); let bad = Math.abs(o) * 1.1 + (up - 7) * .22 + Math.abs(D - 40) * .02; T0.each(cx + fx * 24, cz + fz * 24, 44, t => { const dx = T0.x[t] - cx, dz = T0.z[t] - cz, f = dx * fx + dz * fz, s = Math.abs(dx * -fz + dz * fx), top = T0.y[t] + T0.h[t]; if (top < cy - 4 - Math.max(0, f) * .12) return; const d = Math.hypot(dx, dz); if (d < T0.r[t] + 3.5) bad += 30; else if (f > 0 && s < T0.r[t] + f * .62) bad += (top > cy ? 5 : 2) * Math.max(.1, 1 - f / 70) * (s < f * .25 + 2 ? 1.6 : .7); }); for (const o of signs) { const dx = o.x - cx, dz = o.z - cz, f = dx * fx + dz * fz, s = Math.abs(dx * -fz + dz * fx), back = dx * o.fx + dz * o.fz > 0; if (f > -2 && f < 46 && s < Math.max(3, f * .75)) bad += (back ? 4 : 1) * (1 - f / 50) * (o.panel ? 2.6 : 1.5); } /* nobody wants to look at the back of a sign */ const far = G.heightBase(cx + fx * 260, cz + fz * 260); bad += far > cy ? 7 : clamp((far - cy + 60) / 40, 0, 2); if (!best || bad < best.bad) best = { bad, a, D, up }; } return best || { a: base + .46, D: 40, up: 9 };
}
function view(dt) {
  const b = game.body, st = game.state; shake *= Math.exp(-dt * 5); if (st === 'ski' && b.rock > .5 && !b.air && !b.rail && b.speed > 1.5) shake = Math.max(shake, .10 + b.wob * .28); let fov = 57;
  if (st === 'home') { // drifts slowly past the top of the lift you have picked, from wherever the trees leave the clearest view of the hill
    const L = home, H = L.view ??= clearView(L), a = H.a + (calm ? 0 : Math.sin(time * .045) * .10), want = V(L.top.x + Math.sin(a) * H.D, 0, L.top.z - Math.cos(a) * H.D); want.y = Math.max(L.top.y + H.up, G.heightBase(want.x, want.z) + H.up - 1); if (!game.homeP || game.homeP.distanceTo(want) > 400) { game.homeP = want.clone(); game.homeL = null; } game.homeP.lerp(want, damp(1.7, dt)); game.homeP.y = Math.max(game.homeP.y, G.heightBase(game.homeP.x, game.homeP.z) + 4); cam.position.copy(game.homeP); const T0 = V(L.top.x - Math.sin(a) * 90, L.top.y - 17, L.top.z + Math.cos(a) * 90); game.homeL = game.homeL ? game.homeL.lerp(T0, damp(2.2, dt)) : T0; cam.up.set(0, 1, 0); cam.lookAt(game.homeL); fov = 52; }
  else if (st === 'ride') {
    const g = hero.group, d = m4.elements, f = V(-d[8], 0, -d[10]).normalize(), r = V(-f.z, 0, f.x), y = Math.atan2(f.x, -f.z) + ride.look + (calm ? 0 : Math.sin(time * .2) * .07), pi = ride.pitch, inside = Math.max(...[ride.L.bottom, ride.L.top, ...ride.L.T.filter(t => t.mid)].map(t => smooth(36, 22, Math.hypot(t.x - g.position.x, t.z - g.position.z)))); /* 1 in a station, where the camera has to follow close behind the chair */ cam.up.set(0, 1, 0);
    if (fpv) { eyeW.copy(hero.rig.eye).applyMatrix4(g.matrixWorld.compose(g.position, g.quaternion, g.scale)); cam.position.copy(eyeW); cam.lookAt(eyeW.x + Math.sin(y) * Math.cos(pi - .08), eyeW.y + Math.sin(pi - .08), eyeW.z - Math.cos(y) * Math.cos(pi - .08)); fov = 72; }
    else { const o = y + lerp(.92, .10, inside), h = clamp(lerp(.16, -.03, inside) - pi, -.25, 1.1), D = lerp(4.3, 3.6, inside); cam.position.copy(g.position).add(V(-Math.sin(o) * Math.cos(h) * D, .75 + Math.sin(h) * D, Math.cos(o) * Math.cos(h) * D)); cam.position.y = Math.max(cam.position.y, G.heightBase(cam.position.x, cam.position.z) + 1); cam.lookAt(g.position.x + Math.sin(y) * 2.9, g.position.y + .9 + ride.pitch * 1.5, g.position.z - Math.cos(y) * 2.9); fov = 62; }
    $('ridebar').style.width = clamp(ride.t / (ride.off === 'mid' ? ride.L.midT : ride.L.upT)) * 100 + '%'; if (ride.L.stop && !$('offmid').disabled && ride.t > ride.L.midT - 2 && ride.off === 'top') getOff('top'); A.ride(Math.min(ride.t, ride.L.upT - ride.t) < 8 ? 1 : 5); if (ride.t > (ride.off === 'mid' ? ride.L.midT + .4 : ride.L.upT - 1.5)) endRide();
  } else if (st === 'line') fov = Lines.view(cam, hero, fpv, calm ? 0 : Math.sin(time * .2) * .04);
  else if (st !== 'map') {
    const f = V(Math.sin(b.h), 0, -Math.cos(b.h)); look += ((b.edge || 0) * .22 - look) * damp(3.5, dt);
    if (fpv) { const g = hero.group; g.updateMatrixWorld(); eyeW.copy(hero.rig.eye).applyMatrix4(g.matrixWorld); cam.position.copy(eyeW); const h = b.h + look, sl = V(Math.sin(h), 0, -Math.cos(h)); sl.addScaledVector(upN, -sl.dot(upN)).normalize(); cam.up.set(0, 1, 0).applyAxisAngle(sl, calm ? 0 : hero.rig.s.th * .34); cam.position.addScaledVector(sl, -.035); cam.lookAt(cam.position.clone().add(sl).add(V(0, -.30, 0))); fov = 80 + Math.min(7, b.speed * .28); camP.copy(eyeW); camH = b.h; }
    else {
      const vh = b.speed > 2.5 ? Math.atan2(b.v.x, -b.v.z) : b.h, dh = Math.atan2(Math.sin(vh - camH), Math.cos(vh - camH)); camH += dh * damp(b.down > 0 ? 1 : 3.4, dt); const c = V(Math.sin(camH), 0, -Math.cos(camH)), sl = clamp(-(c.x * upN.x + c.z * upN.z) / upN.y, -.5, .12), bd = st === 'board' || st === 'done', D = bd ? 5.0 : 3.75 + Math.min(1.15, b.speed * .046), o = bd ? camH + .5 : camH, w = V(shown.x - Math.sin(o) * D, 0, shown.z + Math.cos(o) * D);
      w.y = Math.max(shown.y + 1.66 - sl * D * .62, G.height(w.x, w.z) + 1.0); if (!camP.lengthSq() || camP.distanceTo(w) > 30) camP.copy(w); else { camP.addScaledVector(b.v, st === 'ski' ? dt * .93 : 0); camP.lerp(w, damp(7.5, dt)); } camP.y = Math.max(camP.y, G.height(camP.x, camP.z) + .7); cam.position.copy(camP); { let up = 0; for (const k of [.3, .5, .7, .85]) { const y = lerp(camP.y, shown.y + 1, k), h = G.height(lerp(camP.x, shown.x, k), lerp(camP.z, shown.z, k)) + .2; if (h > y) up = Math.max(up, (h - y) / (1 - k)); } over += (Math.min(up, 7) - over) * damp(up > over ? 10 : 2, dt); cam.position.y += over; } /* you dropped over an edge: look over it */ if (!calm) cam.position.y += Math.sin(time * 58) * (shake * .07 + (b.bump > .3 && !b.air ? Math.min(.012, b.speed * .0012) : 0));
      camL.copy(shown).addScaledVector(c, 4.6 + b.speed * .11).add(V(Math.cos(b.h) * look * 3.4 + (bd ? -Math.cos(camH) * 1.6 : 0), .72 + sl * 4.7, Math.sin(b.h) * look * 3.4 + (bd ? -Math.sin(camH) * 1.6 : 0))); cam.up.set(0, 1, 0).applyAxisAngle(f, calm ? 0 : hero.rig.s.th * .12); cam.lookAt(camL); fov = 55 + Math.min(10, b.speed * .36);
    }
  }
  if (Math.abs(cam.fov - fov) > .05) { cam.fov += (fov - cam.fov) * damp(4, dt); cam.updateProjectionMatrix(); }
}
// ---------- controls ----------
function restart() { const f = trip.from, p = trip.pick; pick = p; startAt(trip.start, f); }
function ui() {
  const keep = (k, v) => { if (!Friends.borrowed) mem.set(k, v); };
  for (const trigger of $('home').querySelectorAll('[aria-controls]')) {
    const dialog = $(trigger.getAttribute('aria-controls'));
    trigger.onclick = () => {
      dialog.showModal();
      dialog.scrollTop = 0;
    };
    for (const close of dialog.querySelectorAll('.close')) close.onclick = () => dialog.close();
    dialog.onclick = e => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
    };
  }
  // Keep the current chair visible after rotating a phone.
  new ResizeObserver(() => {
    const strip = $('lifts'), selected = strip.querySelector('[aria-pressed=true]');
    if (!selected || !strip.clientWidth) return;
    const bounds = strip.getBoundingClientRect(), rect = selected.getBoundingClientRect();
    if (rect.left < bounds.left) strip.scrollLeft += rect.left - bounds.left;
    else if (rect.right > bounds.right) strip.scrollLeft += rect.right - bounds.right;
  }).observe($('lifts'));
  $('lifts').replaceChildren(...lifts.filter(l => l.seats && l.length > 900).sort((a, b) => b.top.g - a.top.g).map(L => { const b = el('button'); b.dataset.n = L.name; b.append(el('b', '', called(L)), el('i', 'wait'), el('span', '', feet(L.top.g))); b.onclick = () => { mem.set('lift', L.name); goHome(L); b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }; b.ondblclick = () => setOut(() => openBoard(L)); return b; }));
  Lines.paint();
  const fill = (id, o, k, key) => { const e = $(id); e.replaceChildren(...o.map(([v, x]) => new Option(x, v))); e.value = game[k]; e.onchange = () => { game[k] = e.value; keep(key, e.value); weather(); Friends.hillChanged(); }; }; fill('hour', Object.entries(Sky.HOURS).map(([v, x]) => [v, x[0]]), 'hour', 'hour');
  const skies = () => { const e = $('sky'), k = game.useReport ? 'sky' : 'skyOff'; e.replaceChildren(new Option(game.useReport ? 'From the report' : 'Clear', 'report'), ...Object.entries(Sky.SKIES).map(([v, x]) => new Option(x.name, v))); e.value = game[k]; e.onchange = () => { game[k] = e.value; keep(game.useReport ? 'sky3' : 'skyOff', e.value); weather(); Friends.hillChanged(); }; }; skies(); // each setting of the switch keeps its own sky
  const relay = async () => { $('load').hidden = false; $('loadmsg').textContent = 'Laying the snow'; $('bar').style.width = '100%'; await new Promise(q => setTimeout(q, 60)); const b = game.body, was = G.height(b.p.x, b.p.z); layFrom(); $('load').hidden = true; for (const b of $('lifts').children) b.dataset.shut = lifts.find(l => l.name === b.dataset.n).closed ? 1 : ''; if (home && game.state === 'home') goHome(home); else { b.p.y += G.height(b.p.x, b.p.z) - was; prev.copy(b.p); camP.set(0, 0, 0); freshen(); } /* somebody else changed the snow while you were out on it */ };
  Report.init({ game, mem, settle, names: G.data.runs.map(q => q.name), feet, apply: (rep, day = 0) => { game.report = rep; game.day = day; keep('report', rep); keep('day', day); return relay().then(Friends.hillChanged); },
    toggle: async on => { game.useReport = on; keep('useReport', on); skies(); if (on && !game.checked) { game.checked = true; const t = await upToDate(game.today); if (!game.report.given) { game.report = t; game.day = 0; } game.today = t; } return relay().then(Friends.hillChanged); }, back: () => $('feed').focus({ preventScroll: true }) }); for (const b of $('lifts').children) b.dataset.shut = lifts.find(l => l.name === b.dataset.n).closed ? 1 : '';
  $('go').onclick = () => setOut(() => openBoard(home)); $('howbtn').onclick = $('howpause').onclick = () => lesson(); $('howgo').onclick = () => learned(true); $('howto').onclick = e => { if (e.target === $('howto')) learned(false); }; $('free').onclick = () => begin(top); $('boardback').onclick = () => { show('home'); goHome(top.parent || top); }; $('homemap').onclick = $('pausemap').onclick = $('donemap').onclick = $('boardmap').onclick = $('mini').onclick = openMap; $('pausebtn').onclick = () => show('pause'); $('resume').onclick = () => show('ski'); $('restart').onclick = restart; $('tohome').onclick = $('donehome').onclick = () => { show('home'); goHome(home); }; $('boardbtn').onclick = boardNearby; $('skip').onclick = endRide; $('offmid').onclick = () => getOff('mid'); $('offtop').onclick = () => getOff('top'); $('keep').onclick = () => { trip.top = game.body.p.y; trip.drop = 0; show('ski'); };
  // the sheet: drag, wheel, pinch, tap
  const sh = $('sheet'), pt = new Map(); let moved = 0, gap = 0; sh.onpointerdown = e => { pt.set(e.pointerId, [e.offsetX, e.offsetY]); moved = 0; gap = 0; try { sh.setPointerCapture(e.pointerId); } catch { /* synthetic */ } }; sh.onpointermove = e => { const o = pt.get(e.pointerId); if (!o) return; const dx = e.offsetX - o[0], dy = e.offsetY - o[1]; pt.set(e.pointerId, [e.offsetX, e.offsetY]); moved += Math.hypot(dx, dy); if (pt.size === 1) Map2.pan(sh, dx, dy); else { const [a, b] = [...pt.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) Map2.zoom(sh, g / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); gap = g; } drawMap(); }; sh.onpointerup = sh.onpointercancel = e => { if (pt.size === 1 && moved < 7 && e.type === 'pointerup') { const o = Map2.hit(sh, e.offsetX, e.offsetY); choose(o); } pt.delete(e.pointerId); gap = 0; }; sh.addEventListener('wheel', e => { e.preventDefault(); Map2.zoom(sh, Math.exp(-e.deltaY * .0016), e.offsetX, e.offsetY); drawMap(); }, { passive: false }); $('zin').onclick = () => { Map2.zoom(sh, 1.5, sh.clientWidth / 2, sh.clientHeight / 2); drawMap(); }; $('zout').onclick = () => { Map2.zoom(sh, 1 / 1.5, sh.clientWidth / 2, sh.clientHeight / 2); drawMap(); };
  $('find').oninput = fillList; $('mapback').onclick = () => { pick = trip?.pick || null; show(game.back || 'home'); }; $('skithis').onclick = () => { const o = pick; if (o) setOut(() => o.T ? openBoard(o) : startAt(G.pointOn(o, Rn.startOf(o)), null, `Top of ${o.name}`)); };
  const words = () => { $('viewbtn').textContent = game.view === 1 ? 'Goggle view' : 'Chase view'; $('unitbtn').textContent = game.units === 'mph' ? 'Use km/h' : 'Use mph'; $('labelbtn').textContent = game.labels ? 'Hide run names' : 'Show run names'; }, setView = v => { game.view = v; mem.set('view', v); camP.set(0, 0, 0); words(); }; $('viewbtn').onclick = () => setView(3 - game.view); $('labelbtn').onclick = () => { game.labels = !game.labels; mem.set('labels', game.labels); words(); }; $('unitbtn').onclick = () => { game.units = game.units === 'mph' ? 'km/h' : 'mph'; mem.set('units', game.units); words(); for (const b of $('lifts').children) b.lastChild.textContent = feet(lifts.find(l => l.name === b.dataset.n).top.g); }; words();
  const dt = $('detail'); dt.value = game.detail; dt.onchange = () => { game.detail = dt.value; mem.set('detail', dt.value); game.scale = 1; size(); }; const dress = i => hero.recolor(K.PALETTES[i] || K.PALETTES[0]); const skis = () => { const w = game.body.wide; hero.un.uWide.value = w; for (const id of ['skibtn', 'skipause']) $(id).lastChild.textContent = w ? 'Skis: Powder' : 'Skis: All-mountain'; }; game.body.wide = mem.get('skis', 0) ? 1 : 0; skis(); $('skibtn').onclick = $('skipause').onclick = () => { game.body.wide = game.body.wide ? 0 : 1; mem.set('skis', game.body.wide); skis(); }; $('jacket').onclick = () => { const i = Friends.nextJacket(); mem.set('jacket', i); dress(i); };
  const vl = $('vol'); vl.value = mem.get('vol', 80); A.volume(vl.value / 100); vl.oninput = () => { A.volume(vl.value / 100); mem.set('vol', +vl.value); if (muted && +vl.value) $('sound').click(); }; let muted = mem.get('muted', false); const snd = () => { A.mute(muted); $('sound').title = muted ? 'Turn sound on (M)' : 'Mute sound (M)'; $('sound').setAttribute('aria-pressed', !muted); mem.set('muted', muted); }; $('sound').onclick = () => { muted = !muted; A.start(); snd(); }; snd();
  // friends: what their part of the game may ask of this one
  $('friendsbtn').onclick = $('friendspause').onclick = () => Friends.open(); const free = (x, z) => G.inside(x, z, 60) && inRing(x, z) && !hits(x, z, G.height(x, z), .6) && G.rockAt(x, z) < .4 && F.wellAt(x, z) < .1;
  meet = () => Friends.init({ game, mem, scene, lifts, trails, throwSnow: fan, say, feet, dress, free, tick: () => A.tick(.25), lay: async () => { $('hour').value = game.hour; skies(); await relay(); Report.card(); }, go: () => { if (['ski', 'ride'].includes(game.state)) return; if (game.state === 'pause') show('ski'); else setOut(() => openBoard(home)); },
    behind: on => { for (const id of BEHIND) $(id).inert = on; }, back: () => $(game.state === 'pause' ? 'friendspause' : 'friendsbtn').focus({ preventScroll: true }), start: (p, msg, v) => setOut(() => { ride = null; pick = null; startAt(p, null, msg, true); if (v) game.body.v.set(p.dx * v, 0, p.dz * v); }), ride: (L, at) => setOut(() => { ride = null; boardLift(L, at); }),
    mine: () => { const st = game.state, b = game.body, r = st === 'ride' ? ride : null; if (!hero.group.position.y) Pe.frame(hero.group, b.p, b.h, b.n); /* nothing drawn yet */ return { p: hero.group.position, q: hero.group.quaternion, v: st === 'ski' ? b.v : V(), pose: hero.q || {}, air: st === 'ski' && b.air, down: b.down > 0, phase: st === 'ski' || st === 'ride' || st === 'line' ? 0 : st === 'pause' || st === 'map' && game.back === 'ski' ? 1 : 2, gear: [...gear.items.map(o => o.on), game.body.wide], run: G.runAt(b.p.x, b.p.z), ride: r && { i: lifts.indexOf(r.L), t: r.t, seat: r.seat, clock: r.L.t % r.L.lap } }; } });
  // dogs: the same, for the ones that come along
  const eye = V(), item = () => gear.lost ? gear.items.filter(o => !o.on).map(o => o.g.position) : null; kennel = () => Dogs.init({ mem, scene, G, trails, spray, hits, chairFrame: Lf.chairFrame, cam: () => cam, friends: () => Friends.people(), changed: () => Friends.tell(), snowing: () => game.wx.snow || 0, behind: on => { for (const id of BEHIND) $(id).inert = on; }, back: () => $(game.state === 'pause' ? 'dogpause' : 'dogbtn').focus({ preventScroll: true }),
    people: (x, z, r, cb, self) => { for (const o of crowd.all) if (o.mode !== 'none' && Math.abs(o.p.x - x) < r && Math.abs(o.p.z - z) < r) cb(o.p.x, o.p.z); for (const { dog } of Dogs.pack.values()) if (dog && dog !== self && Math.abs(dog.p.x - x) < r && Math.abs(dog.p.z - z) < r) cb(dog.p.x, dog.p.z); },
    me: () => { const st = game.state, b = game.body, on = st === 'ski', g = hero.group; return { key: 'me', p: g.position, v: on ? b.v : V(), h: b.h, speed: on ? b.speed : 0, air: on && b.air, down: b.down > 0 && b.speed < 3.5, eye: eye.copy(hero.rig.eye).applyQuaternion(g.quaternion).add(g.position), ride: st === 'ride' ? ride : null, gear: item(), lead: fpv, back: m => { g.updateMatrixWorld(); return m.multiplyMatrices(g.matrixWorld, hero.rig.m[2]); } }; } });
  addEventListener('keydown', e => {
    const st = game.state, c = e.code; if (!$('group').hidden) { if (c === 'Escape') Friends.close(); return; } if (!$('dogs').hidden) { if (c === 'Escape') Dogs.close(); return; } if (!$('howto').hidden) { const b = e.target.closest?.('button,summary'); if (/^Arrow/.test(c) || c === 'Space' && !b) e.preventDefault(); pressed(c, true); if (!e.repeat && (c === 'Escape' || c === 'Enter' && !b)) learned(c === 'Enter'); return; }
    // Leave native controls and Escape to the open sheet. Never launch behind it.
    if (st === 'home' && (Report.isOpen || document.querySelector('dialog[open]'))) return;
    if (e.target.matches?.('select,input,textarea')) { if (c === 'Escape') e.target.blur(); return; } if (/^Arrow|Space/.test(c) && (st === 'ski' || st === 'ride')) e.preventDefault(); keys.add(c); if (e.repeat || e.metaKey || e.ctrlKey) return;
    if (c === 'KeyM') $('sound').click(); if (c === 'KeyF') { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch?.(() => {}); } if (c === 'KeyL' && st === 'ski') $('labelbtn').click(); if (c === 'KeyG') wipe(); if ((st === 'ski' || st === 'ride' || st === 'line') && (c === 'Digit1' || c === 'Digit2')) setView(+c.at(-1));
    if (st === 'home') {
      if (c === 'Enter' && !e.target.closest?.('button')) setOut(() => openBoard(home));
      if (c === 'KeyT') openMap();
      if (c === 'ArrowLeft' || c === 'ArrowRight') {
        e.preventDefault();
        cycleLift(c === 'ArrowRight' ? 1 : -1);
        $('go').focus({ preventScroll: true });
      }
    }
    else if (st === 'board') { const b = [$('free'), ...$('boardlist').children], i = b.indexOf(document.activeElement); if (c === 'KeyW' || c === 'ArrowUp' && i <= 0) { e.preventDefault(); begin(top); keys.add(c); } /* pushing off from the board just goes, and a held key is already the first push */ else if (/ArrowDown|ArrowUp/.test(c)) { e.preventDefault(); b[(i + (c === 'ArrowDown' ? 1 : b.length - 1)) % b.length].focus(); } if (c === 'Escape') $('boardback').click(); if (c === 'KeyT') openMap(); }
    else if (st === 'ski') { if (c === 'Escape' || c === 'KeyP') show('pause'); if (c === 'KeyT') openMap(); if (c === 'KeyR') restart(); if (c === 'Enter') boardNearby(); } else if (st === 'pause') { if (c === 'Escape' || c === 'KeyP') show('ski'); if (c === 'KeyR') restart(); } else if (st === 'map') { if (c === 'Escape' || c === 'KeyT') $('mapback').click(); } else if (st === 'line') { if (c === 'Escape' || c === 'Enter' && !e.target.closest?.('button')) { e.preventDefault(); Lines.leave(); } } else if (st === 'ride') { if (/Enter|Escape/.test(c) && !e.target.closest?.('button')) { e.preventDefault(); endRide(); } if (/ArrowUp|ArrowDown|KeyM/.test(c)) getOff(c === 'ArrowUp' ? 'top' : c === 'ArrowDown' ? 'mid' : ride.off === 'mid' ? 'top' : 'mid'); }
  });
  addEventListener('keyup', e => { keys.delete(e.code); pressed(e.code); }); addEventListener('blur', () => { keys.clear(); if (game.state === 'ski' && !game.testing) show('pause'); }); document.addEventListener('visibilitychange', () => { if (document.hidden && game.state === 'ski' && !game.testing) show('pause'); });
  const v = $('view'); let o = null; v.addEventListener('pointerdown', e => { if (game.state === 'ski' && e.pointerType !== 'mouse') { stick.id = e.pointerId; stick.x = stick.y = 0; o = [e.clientX, e.clientY]; $('nub').hidden = false; $('nub').style.translate = `${o[0]}px ${o[1]}px`; } else if (ride || Lines.q) o = [e.clientX, e.clientY]; try { v.setPointerCapture(e.pointerId); } catch { /* synthetic */ } });
  v.addEventListener('pointermove', e => { if (!o) return; if (e.pointerId === stick.id) { stick.x = e.clientX - o[0]; stick.y = e.clientY - o[1]; $('knob').style.translate = `${clamp(stick.x, -50, 50)}px ${clamp(stick.y, -50, 50)}px`; } else if (ride || Lines.q) { const r = ride || Lines.q; r.look -= (e.clientX - o[0]) * .005; r.pitch = clamp(r.pitch + (e.clientY - o[1]) * .003, -.9, .7); o = [e.clientX, e.clientY]; } });
  for (const t of ['pointerup', 'pointercancel']) v.addEventListener(t, e => { o = null; if (e.pointerId === stick.id) { stick.id = null; $('nub').hidden = true; } });
  for (const [id, k] of [['tbrake', 'brake'], ['tjump', 'jump']]) { $(id).onpointerdown = e => { e.preventDefault(); held[k] = 1; }; $(id).onpointerup = $(id).onpointercancel = $(id).onpointerleave = () => held[k] = 0; }
}
Object.defineProperties(game, Object.getOwnPropertyDescriptors({ // for tests: run the game without waiting for the screen
  Friends, Dogs, Lines, lineUp, due, beat, sight, begin, startAt, weather, layFrom, settle, advance, size, show, goHome, openBoard, boardLift, openMap, choose, frame, render, hits, inp, G, Rn, F, Lf, Vi, K, keys, setView(v) { game.view = v; }, offRing, get R() { return R; }, get cam() { return cam; }, get trip() { return trip; }, get crowd() { return crowd; }, get hero() { return hero; }, get post() { return post; }, get ride() { return ride; }, get scene() { return scene; },
}));
