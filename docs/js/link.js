// Joins friends' browsers to each other, with no server of our own. Free public networks only introduce them: two at once, in case one is down.
// What they pass on is encrypted with the group's code. From then on everything goes straight from player to player.
const CDN = 'https://cdn.jsdelivr.net/npm/', KINDS = { mqtt: CDN + '@trystero-p2p/mqtt@0.27.1/+esm', nostr: CDN + 'trystero@0.27.1/+esm' };
export const PLACES = 4, LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // nothing that looks like something else when read aloud: no O, 0, I, 1 or L
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), v => LETTERS[v % LETTERS.length]).join('');
export const tidyCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
export const isCode = s => s.length === 6 && [...s].every(c => LETTERS.includes(c));
const buf = d => d instanceof ArrayBuffer ? d : d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength), DOOR = 8; // a few more than four may knock; the group decides who stays

/** One way of meeting. cb: up(peer), down(peer), got(peer, message), fast(peer, bytes), trouble(why). */
async function viaNetwork(kind, code, cb) {
  const M = await import(KINDS[kind]), room = M.joinRoom({ appId: 'oak9948/alpine-meadows-ski', password: 'hill ' + code, maxUsers: DOOR, identity: 'none', relayConfig: { warnOnRelayFailure: false } }, 'group ' + code), sure = room.makeAction('sure'), slow = room.makeAction('slow'), lanes = new Map();
  sure.onMessage((d, { peerId }) => cb.got(peerId, d)); slow.onMessage((d, { peerId }) => cb.fast(peerId, buf(d)));
  room.onPeerJoin(({ peerId }) => {
    try { // a second lane beside the library's own, where a lost packet is simply skipped: the next one is newer anyway
      const c = room.getPeers()[peerId]?.connection?.createDataChannel('fast', { negotiated: true, id: 77, ordered: false, maxRetransmits: 0 }); if (c) { c.binaryType = 'arraybuffer'; c.onmessage = e => cb.fast(peerId, e.data); lanes.set(peerId, c); }
    } catch { /* then the sure lane carries everything */ } cb.up(peerId);
  });
  room.onPeerLeave(({ peerId }) => { lanes.delete(peerId); cb.down(peerId); }); room.onError(e => cb.trouble(e?.code || 'unknown'));
  return { kind, lanes, send: (to, d) => { sure.send(d, { target: to }).catch(() => {}); }, fast: (to, b) => { const c = lanes.get(to); if (c?.readyState === 'open') { if (c.bufferedAmount < 2000) try { c.send(b); } catch { /* closing */ } } else slow.send(new Uint8Array(b), { target: to }).catch(() => {}); }, close: () => room.leave().catch(() => {}) };
}
/** The same between windows of one browser, with no network at all. The tests use it; `apart` holds the names of two that cannot hear each other, as "a b". */
export const apart = new Set();
async function viaTabs(kind, code, cb, me) {
  const c = new BroadcastChannel('ski ' + code), seen = new Set(), post = m => c.postMessage({ ...m, from: me }), deaf = id => apart.has(me + ' ' + id) || apart.has(id + ' ' + me);
  c.onmessage = ({ data: m }) => { if (m.to && m.to !== me || deaf(m.from)) return; if (m.t === 'here' || m.t === 'here too') { if (!seen.has(m.from)) { seen.add(m.from); cb.up(m.from); } if (m.t === 'here') post({ t: 'here too', to: m.from }); } else if (m.t === 'bye') { if (seen.delete(m.from)) cb.down(m.from); } else if (m.t === 'sure') cb.got(m.from, m.d); else if (m.t === 'fast') cb.fast(m.from, m.d); };
  setTimeout(() => post({ t: 'here' }), 0); return { kind, send: (to, d) => post({ t: 'sure', to, d }), fast: (to, d) => post({ t: 'fast', to, d }), close: async () => { post({ t: 'bye' }); c.close(); } };
}
// A position that a friend hands on for somebody else carries a label: 255, whether the name says where it is going (0) or where it is from (1), then the name.
const label = (b, way, id) => { const o = new Uint8Array(3 + id.length + b.byteLength); o.set([255, way, id.length]); for (let i = 0; i < id.length; i++) o[3 + i] = id.charCodeAt(i); o.set(new Uint8Array(b), 3 + id.length); return o.buffer; };

/** Everybody in the group, whichever way they were met. card(): what the others should know about me. on: join, change, leave, got, fast, trouble. */
export class Link {
  constructor(code, card, on, kinds = ['mqtt', 'nostr']) { Object.assign(this, { code, card, on, people: new Map(), nets: [], alive: true, missed: new Map() }); this.ready = Promise.all(kinds.map(k => this.add(k))).then(r => r.some(Boolean)); this.clock = setInterval(() => this.reach(), 2000); }
  async add(kind) {
    const met = new Map(), road = p => { let r = met.get(p); if (!r) met.set(p, r = { kind, p, q: null, send: d => net.send(p, d), fast: b => net.fast(p, b) }); return r; };
    const cb = { up: p => road(p).send({ k: 'hi', ...this.card() }), got: (p, d) => this.hear(road(p), d), fast: (p, b) => this.quick(road(p), b), down: p => { const r = met.get(p); met.delete(p); if (r) this.cut(r); }, trouble: why => this.alive && this.on.trouble(why) };
    let net; try { net = await (kind === 'tabs' ? viaTabs : viaNetwork)(kind, this.code, cb, this.card().id); } catch { return false; } if (!this.alive) { net.close(); return false; } this.nets.push(net); return true;
  }
  /** The road straight to somebody, if there is one. */
  straight(q) { return q?.roads.find(r => !r.via); }
  /** The road to somebody that goes through a friend. */
  round(b, id) { const M = b.round ??= new Map(); let r = M.get(id); if (!r) M.set(id, r = { via: b, id, q: null, gap: 0, send: d => this.straight(b)?.send({ k: 'pass', to: id, d }), fast: x => this.straight(b)?.fast(label(x, 0, id)) }); return r; }
  hear(r, d) {
    if (!this.alive || !d || typeof d !== 'object') return; if (d.k === 'hi') return this.greet(r, d); const q = r.q; if (!q) return; if (d.k === 'bye') return this.drop(q);
    if (r.via || !['sees', 'pass', 'from'].includes(d.k)) return this.on.got(q, d);
    if (d.k === 'sees') q.sees = Array.isArray(d.ids) ? d.ids.slice(0, DOOR).map(String) : []; else if (d.k === 'pass') this.straight(this.people.get(d.to))?.send({ k: 'from', id: q.id, d: d.d }); else this.hear(this.round(q, String(d.id).slice(0, 24)), d.d);
  }
  greet(r, d) {
    const id = String(d.id || '').slice(0, 24); if (!id || id === this.card().id || r.via && r.id !== id) return; let q = this.people.get(id); const fresh = !q; if (fresh) { if (this.people.size >= DOOR) return; this.people.set(id, q = { id, roads: [], sees: [] }); } clearTimeout(q.gone); q.gone = 0;
    let answer = d.ask; if (!q.roads.includes(r)) { r.q = q; r.gap = 0; q.roads[r.via ? 'push' : 'unshift'](r); answer ||= r.via; } if (answer) r.send({ k: 'hi', ...this.card() }); q.card = d; this.on[fresh ? 'join' : 'change'](q);
  }
  quick(r, b) {
    if (!this.alive || !r.q || !(b instanceof ArrayBuffer) || b.byteLength > 200) return; const v = new Uint8Array(b); if (v[0] !== 255) return this.on.fast(r.q, b); const n = v[2], id = String.fromCharCode(...v.subarray(3, 3 + n)), inner = b.slice(3 + n);
    if (v[1]) { const q = r.q.round?.get(id)?.q; if (q) this.on.fast(q, inner); } else this.straight(this.people.get(id))?.fast(label(inner, 1, r.q.id));
  }
  cut(r) { const q = r.q; r.q = null; if (!q) return; q.roads = q.roads.filter(x => x !== r); if (!this.straight(q)) for (const x of q.round?.values() || []) this.cut(x); if (!q.roads.length && !q.gone) q.gone = setTimeout(() => this.drop(q), 6000); } // a short gap in the connection is not a goodbye
  /** Now and then, tell everybody I reach directly who that is. Somebody I cannot reach but one of them can, I talk to through them: some networks let two computers connect and not the third. */
  reach() {
    const near = [...this.people.values()].filter(q => this.straight(q)), ids = near.map(q => q.id), me = this.card().id, lost = new Map();
    for (const q of near) { this.straight(q).send({ k: 'sees', ids }); for (const [id, r] of q.round || []) { r.gap = q.sees.includes(id) ? 0 : r.gap + 1; if (r.q && r.gap > 2) this.cut(r); } for (const id of q.sees) if (id !== me && !this.people.get(id)?.roads.length && !lost.has(id)) lost.set(id, q); }
    for (const id of this.missed.keys()) if (!lost.has(id)) this.missed.delete(id); for (const [id, b] of lost) { const n = (this.missed.get(id) || 0) + 1; this.missed.set(id, n); if (n > 2) this.round(b, id).send({ k: 'hi', ...this.card(), ask: 1 }); }
  }
  drop(q) { clearTimeout(q.gone); for (const x of q.round?.values() || []) this.cut(x); for (const r of q.roads) r.q = null; q.roads = []; if (this.people.delete(q.id) && this.alive) this.on.leave(q); }
  send(q, d) { q.roads[0]?.send(d); }
  sendAll(d) { for (const q of this.people.values()) this.send(q, d); }
  fastAll(b) { for (const q of this.people.values()) q.roads[0]?.fast(b); }
  async close() { if (!this.alive) return; this.sendAll({ k: 'bye' }); this.alive = false; clearInterval(this.clock); for (const q of this.people.values()) clearTimeout(q.gone); await new Promise(r => setTimeout(r, 120)); await Promise.all(this.nets.map(n => n.close())); }
}
