// Who has which dog: the menu, the choice that is kept for next time, and every dog in the group. The figure itself (dog.js and its data) is only fetched once somebody wants one.
import { clamp } from './core.js';
const $ = id => document.getElementById(id), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
/** top: how fast it runs flat out on snow, in metres a second, a little below what its kind reaches on grass. tail: how it is carried, joint by joint, up is plus.
 *  A dog's place in this list is its number in saved choices and in what friends send, so a dog that is taken out leaves a null behind and the others keep theirs. */
export const KINDS = [
  { id: 'golden', name: 'Golden retriever', short: 'Golden', note: 'Easygoing, with a long stride.', patrol: true, top: 11.2, tail: [.15, .05, .05, 0] },
  { id: 'labrador', name: 'Black Labrador', short: 'Labrador', note: 'Sturdy, and glad of deep snow.', patrol: true, top: 10.9, tail: [.22, .05, .02, 0] },
  { id: 'collie', name: 'Border collie', short: 'Border collie', note: 'The quickest of them all.', patrol: true, top: 12.1, tail: [-.25, 0, .28, .34], ears: 'up' },
  { id: 'shepherd', name: 'German shepherd', short: 'Shepherd', note: 'Alert, and nearly as quick.', patrol: true, top: 11.7, tail: [-.22, 0, .16, .24], ears: 'up' },
  { id: 'husky', name: 'Husky', short: 'Husky', note: 'Blue eyes, and a tail that curls.', top: 11.6, tail: [1.0, .80, .75, .55], ears: 'up' },
  { id: 'corgi', name: 'Corgi', short: 'Corgi', note: 'Short legs, big ears. Rides in your pack.', small: true, top: 8.6, tail: [.35, .10, .10, 0], ears: 'up' },
  null,
  null,
  { id: 'rooster', name: 'Rooster', short: 'Rooster', note: 'White collar, white tail tip, both ears up.', top: 11.3, tail: [1.22, .54, .68, .60], ears: 'up' },
  { id: 'tofu', name: 'Tofu', short: 'Tofu', note: 'A gray cat with tiny skis and a blue tag.', cat: true } ];
/** A dog's number from anywhere: its place in the list from 1, or 0 for none and for one that is no longer there. */
export const dogNumber = v => Number.isInteger(v) && v > 0 && KINDS[v - 1] ? v : 0;
let X = null, code = null, catCode = null, kind = 0; const pack = new Map(), onChairs = [], failed = new Map();
/** Fetch what is needed for this dog, once; a dropped connection is tried again after a while. */
function fetchDog(w, k) {
  const at = performance.now(), K = KINDS[k - 1];
  if (w.asked === k || at < (failed.get(k) || 0)) return; w.asked = k;
  const ready = K.cat ? (catCode ??= import('./tofu.js')).then(M => () => new M.Tofu(X)) : (code ??= import('./dog.js')).then(M => M.shape(K.id).then(D => () => new M.Dog(X, D, K)));
  ready.then(make => { if (w.asked !== k || w.gone) return; w.dog = make(); w.kind = k; }).catch(e => { console.warn('The companion did not arrive', e); if (K.cat) catCode = null; else code = null; failed.set(k, at + 8000); w.asked = 0; });
}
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
const label = () => { for (const id of ['dogbtn', 'dogpause']) $(id).textContent = kind ? (KINDS[kind - 1].cat ? 'Cat: ' : 'Dog: ') + KINDS[kind - 1].short : 'Pick a companion'; }, mark = () => { for (const b of $('dogpick').querySelectorAll('button')) b.setAttribute('aria-pressed', +b.dataset.k === kind); $('nodog').setAttribute('aria-pressed', !kind); };
function fill(box) { // the pictures are only asked for when the menu opens
  const v = new URL(import.meta.url).search; for (const [head, want] of [['Ski patrol dogs', true], ['Pets', false]]) { const g = el('div', 'kennel'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', head); g.append(el('h3', '', head)); KINDS.forEach((K, i) => { if (!K || !!K.patrol !== want) return; const b = el('button'), im = el('img'); im.src = K.cat ? `tex/tofu.png${v}` : `tex/dog-${K.id}.webp${v}`; im.width = 480; im.height = 360; im.alt = ''; b.dataset.k = i + 1; b.append(im, el('b', '', K.name), el('span', '', K.note)); b.onclick = () => { Dogs.pick(i + 1); mark(); }; b.ondblclick = () => Dogs.close(); g.append(b); }); box.append(g); }
}
function menu() {
  label(); $('dogbtn').onclick = $('dogpause').onclick = () => Dogs.open(); $('dogclose').onclick = () => Dogs.close(); $('nodog').onclick = () => { Dogs.pick(0); mark(); }; const box = $('dogs'); box.onclick = e => { if (e.target === box) Dogs.close(); };
  box.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { Dogs.close(); return; } const k = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 4, ArrowUp: -4 }[e.key]; if (!k) return; e.preventDefault(); const L = [...$('dogpick').querySelectorAll('button'), $('nodog'), $('dogclose')], i = L.indexOf(document.activeElement), n = KINDS.filter(Boolean).length, to = k === 4 ? i < 4 ? i + 4 : i < n ? n : i + 1 : k === -4 ? i < 4 ? i : i < n ? Math.min(i - 4, 3) : 4 : i + k; /* four patrol dogs, the pets under them, two buttons below */ L[i < 0 ? 0 : clamp(to, 0, L.length - 1)].focus(); });
}
