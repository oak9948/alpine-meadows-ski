// Who has which dog: the menu, the choice that is kept for next time, and every dog in the group. The figure itself (dog.js and its data) is only fetched once somebody wants one.
import { clamp } from './core.js';
const $ = id => document.getElementById(id), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
/** top: how fast it runs flat out on snow, in metres a second, a little below what its kind reaches on grass. tail: how it is carried, joint by joint, up is plus. */
export const KINDS = [
  { id: 'golden', name: 'Golden retriever', short: 'Golden', note: 'Easygoing, with a long stride.', patrol: true, top: 11.2, tail: [.15, .05, .05, 0] },
  { id: 'labrador', name: 'Black Labrador', short: 'Labrador', note: 'Sturdy, and glad of deep snow.', patrol: true, top: 10.9, tail: [.22, .05, .02, 0] },
  { id: 'collie', name: 'Border collie', short: 'Border collie', note: 'The quickest of them all.', patrol: true, top: 12.1, tail: [-.25, 0, .28, .34], ears: 'up' },
  { id: 'shepherd', name: 'German shepherd', short: 'Shepherd', note: 'Alert, and nearly as quick.', patrol: true, top: 11.7, tail: [-.22, 0, .16, .24], ears: 'up' },
  { id: 'husky', name: 'Husky', short: 'Husky', note: 'Blue eyes, and a tail that curls.', top: 11.6, tail: [1.0, .80, .75, .55], ears: 'up' },
  { id: 'corgi', name: 'Corgi', short: 'Corgi', note: 'Short legs, big ears. Rides in your pack.', small: true, top: 8.6, tail: [.35, .10, .10, 0], ears: 'up' },
  { id: 'bernese', name: 'Bernese mountain dog', short: 'Bernese', note: 'The biggest and the calmest.', top: 9.8, tail: [-.10, .05, .12, .12] },
  { id: 'dachshund', name: 'Dachshund', short: 'Dachshund', note: 'Tiny and brave. Rides in your pack.', small: true, top: 7.2, tail: [.38, .12, .06, 0] },
  { id: 'rooster', name: 'Rooster', short: 'Rooster', note: 'White collar, white tail tip, both ears up.', top: 11.3, tail: [.62, .30, .16, .10], ears: 'up' } ];
/** A dog's number from anywhere: 1 to 8, or 0 for none. */
export const dogNumber = v => Number.isInteger(v) && v > 0 && v <= KINDS.length ? v : 0;
let X = null, code = null, kind = 0; const pack = new Map(), onChairs = [], failed = new Map();
/** Fetch what is needed for this dog, once; a dropped connection is tried again after a while. */
function fetchDog(w, k) { const at = performance.now(); if (w.asked === k || at < (failed.get(k) || 0)) return; w.asked = k; (code ??= import('./dog.js')).then(M => M.shape(KINDS[k - 1].id).then(D => { if (w.asked !== k || w.gone) return; w.dog = new M.Dog(X, D, KINDS[k - 1]); w.kind = k; })).catch(e => { console.warn('The dog did not arrive', e); code = null; failed.set(k, at + 8000); w.asked = 0; }); }
/** Everybody on one chair, then their dogs: each dog takes the free seat nearest to its person, or its person's lap when the chair is full. Worked out the same way in every copy of the game. */
function seatDogs(L) {
  onChairs.length = 0; const R = L.filter(o => o.ride); for (const o of R) { if (o.done) continue; const mates = R.filter(q => q.ride.L === o.ride.L && Math.abs(q.ride.t - o.ride.t) < o.ride.L.gap * .5).sort((a, b) => (a.ride.seat || 0) - (b.ride.seat || 0)), taken = mates.map(q => q.ride.seat || 0), n = o.ride.L.seats; for (const q of mates) { q.done = true; if (!q.dog) continue; const at = q.ride.seat || 0; let seat = -1; for (const d of [1, -1, 2, -2, 3, -3, 4, -4, 5, -5]) { const s = at + d; if (s >= 0 && s < n && !taken.includes(s)) { seat = s; break; } } if (seat >= 0) { taken.push(seat); onChairs.push({ L: q.ride.L, t: q.ride.t, seat }); } q.chair = { L: q.ride.L, t: q.ride.t, seat: seat < 0 ? at : seat, lap: seat < 0 }; } }
}
export const Dogs = {
  get kind() { return kind; }, pack, KINDS,
  /** x: what the game lends: scene, cam, G, hits, trails, spray, chairFrame, me() and friends(), each a person with p v h speed air down eye ride gear dog. */
  init(x) { X = x; kind = dogNumber(X.mem.get('dog', 0)); menu(); },
  pick(k) { kind = dogNumber(k); X.mem.set('dog', kind); label(); X.changed?.(); },
  /** For every picture. Costs nothing while nobody has a dog. */
  update(dt) {
    if (!X) return; const F = X.friends(); let any = kind; for (const f of F) if (f.dog) any = 1; if (!any && !pack.size) return; const me = X.me(); me.dog = kind; const all = [me, ...F]; seatDogs(all);
    for (const [key, w] of pack) { const o = all.find(q => q.key === key); if (!o || o.dog !== w.want) { w.gone = true; w.dog?.remove(); pack.delete(key); } }
    for (const o of all) { if (!o.dog) continue; let w = pack.get(o.key); if (!w) pack.set(o.key, w = { want: o.dog }); if (w.dog) w.dog.update(dt, o); else fetchDog(w, o.dog); }
  },
  /** Seats that dogs are on, so nobody else is drawn there. */
  riders: () => onChairs, seatsOn: (L, t) => onChairs.filter(q => q.L === L && Math.abs(q.t - t) < L.gap * .5).map(q => q.seat),
  /** Cut to somewhere new: every dog stands beside its person again. */
  cut() { for (const w of pack.values()) if (w.dog) w.dog.lost = true; },
  open() { const box = $('dogpick'); if (!box.childElementCount) fill(box); mark(); $('dogs').hidden = false; $('dogs').scrollTop = 0; X.behind(true); (box.querySelector('[aria-pressed=true]') || $('nodog')).focus({ preventScroll: true }); },
  close() { if ($('dogs').hidden) return; $('dogs').hidden = true; X.behind(false); X.back(); },
};
const label = () => { for (const id of ['dogbtn', 'dogpause']) $(id).textContent = kind ? 'Dog: ' + KINDS[kind - 1].short : 'Pick a dog'; }, mark = () => { for (const b of $('dogpick').querySelectorAll('button')) b.setAttribute('aria-pressed', +b.dataset.k === kind); $('nodog').setAttribute('aria-pressed', !kind); };
function fill(box) { // the pictures are only asked for when the menu opens
  const v = new URL(import.meta.url).search; for (const [head, want] of [['Ski patrol dogs', true], ['Pets', false]]) { const g = el('div', 'kennel'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', head); g.append(el('h3', '', head)); KINDS.forEach((K, i) => { if (!!K.patrol !== want) return; const b = el('button'), im = el('img'); im.src = `tex/dog-${K.id}.webp${v}`; im.width = 480; im.height = 360; im.alt = ''; b.dataset.k = i + 1; b.append(im, el('b', '', K.id === 'bernese' ? 'Bernese' : K.name), el('span', '', K.note)); b.onclick = () => { Dogs.pick(i + 1); mark(); }; b.ondblclick = () => Dogs.close(); g.append(b); }); box.append(g); }
}
function menu() {
  label(); $('dogbtn').onclick = $('dogpause').onclick = () => Dogs.open(); $('dogclose').onclick = () => Dogs.close(); $('nodog').onclick = () => { Dogs.pick(0); mark(); }; const box = $('dogs'); box.onclick = e => { if (e.target === box) Dogs.close(); };
  box.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { Dogs.close(); return; } const k = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 4, ArrowUp: -4 }[e.key]; if (!k) return; e.preventDefault(); const L = [...$('dogpick').querySelectorAll('button'), $('nodog'), $('dogclose')], i = L.indexOf(document.activeElement), n = KINDS.length, to = k === 4 ? i < 4 ? i + 4 : i < n ? n : i + 1 : k === -4 ? i < 4 ? i : i < n ? Math.min(i - 4, 3) : 4 : i + k; /* four patrol dogs, the pets under them, two buttons below */ L[i < 0 ? 0 : clamp(to, 0, L.length - 1)].focus(); });
}
