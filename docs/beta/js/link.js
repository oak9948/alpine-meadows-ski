// Joins friends' browsers to each other, with no server of our own. Free public networks introduce them: two at once, in case one is down. From then on everything goes straight from player to player.
// Where a network lets no two computers talk directly, it goes round by a public message board instead. Everything that strangers pass on is encrypted with the group's code.
const CDN = 'https://cdn.jsdelivr.net/npm/', KINDS = { mqtt: CDN + '@trystero-p2p/mqtt@0.27.1/+esm', nostr: CDN + 'trystero@0.27.1/+esm' };
export const PLACES = 4, LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // nothing that looks like something else when read aloud: no O, 0, I, 1 or L
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), v => LETTERS[v % LETTERS.length]).join('');
export const tidyCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
export const isCode = s => s.length === 6 && [...s].every(c => LETTERS.includes(c));
const buf = d => d instanceof ArrayBuffer ? d : d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength), DOOR = 8; // a few more than four may knock; the group decides who stays

/** One way of meeting. cb: up(peer), down(peer), got(peer, message), fast(peer, bytes), trouble(why). */
async function viaNetwork(kind, code, cb) {
  const M = await import(KINDS[kind]), room = M.joinRoom({ appId: 'oak9948/alpine-meadows-ski/beta', password: 'hill ' + code, maxUsers: DOOR, identity: 'none', relayConfig: { warnOnRelayFailure: false } }, 'group ' + code), sure = room.makeAction('sure'), slow = room.makeAction('slow'), lanes = new Map();
  sure.onMessage((d, { peerId }) => cb.got(peerId, d)); slow.onMessage((d, { peerId }) => cb.fast(peerId, buf(d)));
  room.onPeerJoin(({ peerId }) => {
    try { // a second lane beside the library's own, where a lost packet is simply skipped: the next one is newer anyway
      const c = room.getPeers()[peerId]?.connection?.createDataChannel('fast', { negotiated: true, id: 77, ordered: false, maxRetransmits: 0 }); if (c) { c.binaryType = 'arraybuffer'; c.onmessage = e => cb.fast(peerId, e.data); lanes.set(peerId, c); }
    } catch { /* then the sure lane carries everything */ } cb.up(peerId);
  });
  room.onPeerLeave(({ peerId }) => { lanes.delete(peerId); cb.down(peerId); }); room.onError(e => cb.trouble(e?.code || 'unknown'));
  return { kind, lanes, send: (to, d) => { sure.send(d, { target: to }).catch(() => {}); }, fast: (to, b) => { const c = lanes.get(to); if (c?.readyState === 'open') { if (c.bufferedAmount < 2000) try { c.send(b); } catch { /* closing */ } } else slow.send(new Uint8Array(b), { target: to }).catch(() => {}); }, close: () => room.leave().catch(() => {}) };
}
// ---------- the detour: a message board, for when nothing else gets through ----------
const BOARDS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt', 'wss://test.mosquitto.org:8081/mqtt'], enc = new TextEncoder(), dec = new TextDecoder(), hex = b => Array.from(b, v => v.toString(16).padStart(2, '0')).join(''), unhex = h => Uint8Array.from(h.match(/../g), x => parseInt(x, 16)), some = n => crypto.getRandomValues(new Uint8Array(n));
/** The key, and the board's name, both worked out from the code in a way that does not give it away. */
const known = new Map(), secrets = code => { if (!known.has(code)) known.set(code, (async () => { const k = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']), b = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('oak9948/alpine-meadows-ski/beta'), iterations: 150000 }, k, 384)); return { key: await crypto.subtle.importKey('raw', b.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']), topic: 'ams/' + hex(b.slice(32)) }; })()); return known.get(code); };
/** As much MQTT as the game needs: open one board, write on it, read from it, stay awake, and come back after a break. */
function board(url, topic, on) {
  const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; }, packet = (type, ...parts) => { const n = parts.reduce((a, p) => a + p.length, 0), head = [type]; let x = n; do { head.push(x % 128 + (x > 127 ? 128 : 0)); x >>= 7; } while (x); const o = new Uint8Array(head.length + n); o.set(head); let at = head.length; for (const p of parts) { o.set(p, at); at += p.length; } return o; }; let ws, up = false, dead = false, tries = 0, ping;
  const open = () => {
    ws = new WebSocket(url, 'mqtt'); ws.binaryType = 'arraybuffer'; let rest = new Uint8Array(0); const slow = setTimeout(() => ws.close(), 9000), me = ws; ws.onopen = () => me.send(packet(0x10, str('MQTT'), [4, 2, 0, 60], str('ams' + hex(some(8)))));
    const take = (h, p) => { const t = h >> 4; if (t === 2) { if (p[1]) me.close(); else me.send(packet(0x82, [0, 1], str(topic), [0])); } else if (t === 9) { clearTimeout(slow); up = true; tries = 0; clearInterval(ping); ping = setInterval(() => { if (me.readyState === 1) me.send(packet(0xC0)); }, 25000); on.up(); } else if (t === 3) on.got(p.slice(2 + (p[0] << 8 | p[1]) + (h & 6 ? 2 : 0))); };
    ws.onmessage = e => { const a = new Uint8Array(e.data), b = new Uint8Array(rest.length + a.length); b.set(rest); b.set(a, rest.length); let i = 0; while (b.length - i > 1) { let n = 0, m = 1, j = i + 1, v; do { v = b[j++]; n += (v & 127) * m; m *= 128; } while (v & 128 && j < b.length); if (v === undefined || v & 128 || b.length < j + n) break; take(b[i], b.subarray(j, j + n)); i = j + n; } rest = b.slice(i); };
    ws.onclose = () => { clearTimeout(slow); clearInterval(ping); up = false; on.down?.(); if (!dead && tries++ < 8) setTimeout(() => dead || open(), Math.min(20000, 1000 * 2 ** tries)); };
  }; open(); return { send: b => { if (up && ws.readyState === 1 && ws.bufferedAmount < 30000) ws.send(packet(0x30, str(topic), b)); }, close: () => { dead = true; clearInterval(ping); ws.close(); } };
}
/** Meeting on a board. Each note says who wrote it and for whom; it takes about a sixth of a second to get across. */
async function viaBoard(kind, code, cb) {
  const { key, topic } = await secrets(code), me = some(8), mine = hex(me), ALL = '0'.repeat(16), [HERE, TOO, BYE, SURE, FAST] = [0, 1, 2, 3, 4], seen = new Map(), gone = new Set(), none = new Uint8Array(0); let B, clock;
  const write = async (type, to, body = none) => { const p = new Uint8Array(17 + body.length); p[0] = type; p.set(me, 1); p.set(unhex(to), 9); p.set(body, 17); const iv = some(12), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, p)), o = new Uint8Array(12 + c.length); o.set(iv); o.set(c, 12); B.send(o); };
  const read = async m => {
    let p; try { p = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: m.subarray(0, 12) }, key, m.subarray(12))); } catch { return; } const from = hex(p.subarray(1, 9)), to = hex(p.subarray(9, 17)); if (from === mine || to !== ALL && to !== mine || gone.has(from)) return; if (p[0] === BYE) { gone.add(from); /* whatever of theirs still comes in is old */ if (seen.delete(from)) cb.down(from); return; }
    const fresh = !seen.has(from); seen.set(from, performance.now()); if (fresh) { if (p[0] !== TOO) write(TOO, from); cb.up(from); } if (p[0] === SURE) { let d; try { d = JSON.parse(dec.decode(p.subarray(17))); } catch { return; } cb.got(from, d); } else if (p[0] === FAST) cb.fast(from, p.slice(17).buffer);
  };
  await new Promise((yes, no) => { const t = setTimeout(() => { B.close(); no(new Error('no answer')); }, 15000); B = board(BOARDS[+kind.slice(5)], topic, { got: read, up: () => { clearTimeout(t); yes(); setTimeout(() => write(HERE, ALL), 0); } }); });
  clock = setInterval(() => { write(HERE, ALL); for (const [id, t] of seen) if (performance.now() - t > 20000) { seen.delete(id); cb.down(id); } }, 6000);
  return { kind, send: (to, d) => write(SURE, to, enc.encode(JSON.stringify(d))), fast: (to, b) => write(FAST, to, new Uint8Array(b)), cast: b => write(FAST, ALL, new Uint8Array(b)), close: async () => { clearInterval(clock); await write(BYE, ALL); setTimeout(() => B.close(), 200); } };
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
  constructor(code, card, on, kinds = ['mqtt', 'nostr', 'board0', 'board1', 'board2']) { Object.assign(this, { code, card, on, people: new Map(), nets: [], alive: true, missed: new Map(), left: new Map(), cast: 0 }); this.ready = Promise.all(kinds.map(k => this.add(k))).then(r => r.some(Boolean)); this.clock = setInterval(() => this.reach(), 2000); }
  async add(kind) {
    const met = new Map(), road = p => { let r = met.get(p); if (!r) met.set(p, r = { kind, p, q: null, rank: kind.startsWith('board') ? 2 + kind.slice(5) * .1 : 0, send: d => net.send(p, d), fast: b => net.fast(p, b), cast: b => net.cast(b), get net() { return net; } }); return r; };
    const cb = { up: p => road(p).send({ k: 'hi', ...this.card() }), got: (p, d) => this.hear(road(p), d), fast: (p, b) => this.quick(road(p), b), down: p => { const r = met.get(p); met.delete(p); if (r) this.cut(r); }, trouble: why => this.alive && this.on.trouble(why) };
    let net; try { net = await (kind === 'tabs' ? viaTabs : kind.startsWith('board') ? viaBoard : viaNetwork)(kind, this.code, cb, this.card().id); } catch { return false; } if (!this.alive) { net.close(); return false; } this.nets.push(net); return true;
  }
  /** The road straight to somebody, if there is one. Every person's roads stand in order: straight, through a friend, by the board. */
  straight(q) { return q?.roads.find(r => !r.rank); }
  /** The road to somebody that goes through a friend. */
  round(b, id) { const M = b.round ??= new Map(); let r = M.get(id); if (!r) M.set(id, r = { via: b, id, q: null, gap: 0, rank: 1, send: d => this.straight(b)?.send({ k: 'pass', to: id, d }), fast: x => this.straight(b)?.fast(label(x, 0, id)) }); return r; }
  hear(r, d) {
    if (!this.alive || !d || typeof d !== 'object') return; if (d.k === 'hi') return this.greet(r, d); const q = r.q; if (!q) return; if (d.k === 'bye') { this.left.set(q.id, performance.now()); return this.drop(q); }
    if (r.via || !['sees', 'pass', 'from'].includes(d.k)) return this.on.got(q, d);
    if (d.k === 'sees') q.sees = Array.isArray(d.ids) ? d.ids.slice(0, DOOR).map(String) : []; else if (d.k === 'pass') this.straight(this.people.get(d.to))?.send({ k: 'from', id: q.id, d: d.d }); else this.hear(this.round(q, String(d.id).slice(0, 24)), d.d);
  }
  greet(r, d) {
    const id = String(d.id || '').slice(0, 24); if (!id || id === this.card().id || r.via && r.id !== id || performance.now() - (this.left.get(id) ?? -1e9) < 2500) return; /* a greeting that was still on its way when they said goodbye */ let q = this.people.get(id); const fresh = !q; if (fresh) { if (this.people.size >= DOOR) return; this.people.set(id, q = { id, roads: [], sees: [] }); } clearTimeout(q.gone); q.gone = 0;
    let answer = d.ask; if (!q.roads.includes(r)) { r.q = q; r.gap = 0; q.roads.unshift(r); q.roads.sort((a, b) => a.rank - b.rank); answer ||= r.via; } if (answer) r.send({ k: 'hi', ...this.card() }); q.card = d; this.on[fresh ? 'join' : 'change'](q);
  }
  quick(r, b) {
    if (!this.alive || !r.q || !(b instanceof ArrayBuffer) || b.byteLength > 200) return; const v = new Uint8Array(b); if (v[0] !== 255) return this.on.fast(r.q, b); const n = v[2], id = String.fromCharCode(...v.subarray(3, 3 + n)), inner = b.slice(3 + n);
    if (v[1]) { const q = r.q.round?.get(id)?.q; if (q) this.on.fast(q, inner); } else this.straight(this.people.get(id))?.fast(label(inner, 1, r.q.id));
  }
  cut(r) { const q = r.q; r.q = null; if (!q) return; q.roads = q.roads.filter(x => x !== r); if (!this.straight(q)) for (const x of q.round?.values() || []) this.cut(x); if (!q.roads.length && !q.gone) q.gone = setTimeout(() => this.drop(q), 6000); } // a short gap in the connection is not a goodbye
  /** Now and then, tell everybody I reach directly who that is. Somebody I cannot reach but one of them can, I talk to through them: some networks let two computers connect and not the third. */
  reach() {
    const near = [...this.people.values()].filter(q => this.straight(q)), ids = near.map(q => q.id), me = this.card().id, lost = new Map();
    for (const q of near) { this.straight(q).send({ k: 'sees', ids }); for (const [id, r] of q.round || []) { r.gap = q.sees.includes(id) ? 0 : r.gap + 1; if (r.q && r.gap > 2) this.cut(r); } for (const id of q.sees) if (id !== me && !this.people.get(id)?.roads.some(r => r.rank < 2) && !lost.has(id)) lost.set(id, q); }
    for (const id of this.missed.keys()) if (!lost.has(id)) this.missed.delete(id); for (const [id, b] of lost) { const n = (this.missed.get(id) || 0) + 1; this.missed.set(id, n); if (n > 2) this.round(b, id).send({ k: 'hi', ...this.card(), ask: 1 }); }
  }
  drop(q) { clearTimeout(q.gone); for (const x of q.round?.values() || []) this.cut(x); for (const r of q.roads) r.q = null; q.roads = []; if (this.people.delete(q.id) && this.alive) this.on.leave(q); }
  send(q, d) { q.roads[0]?.send(d); }
  sendAll(d) { for (const q of this.people.values()) this.send(q, d); }
  /** Where I am, to everybody: twenty times a second on the straight roads, ten on a board, and there one note does for everyone who reads it. */
  fastAll(b) { const boards = new Map(); for (const q of this.people.values()) { const r = q.roads[0]; if (r?.rank >= 2) boards.set(r.net, r); else r?.fast(b); } const now = performance.now(); if (boards.size && now - this.cast > 90) { this.cast = now; for (const r of boards.values()) r.cast(b); } }
  /** Is this one only reached by the board? */
  slow(q) { return q.roads[0]?.rank >= 2; }
  async close() { if (!this.alive) return; this.sendAll({ k: 'bye' }); this.alive = false; clearInterval(this.clock); for (const q of this.people.values()) clearTimeout(q.gone); await new Promise(r => setTimeout(r, 120)); await Promise.all(this.nets.map(n => n.close())); }
}
