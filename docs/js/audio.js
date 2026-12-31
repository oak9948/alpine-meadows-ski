// Wind, snow and edges, synthesised from one buffer of noise.
let ctx, out, wind, hiss, edge, muted = false;
const chan = (type, f, q) => { const s = ctx.createBufferSource(), n = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), d = n.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = .97 * b + .03 * w; d[i] = type === 'lowpass' ? b * 5 : w * .5; } s.buffer = n; s.loop = true; const k = ctx.createBiquadFilter(), g = ctx.createGain(); k.type = type; k.frequency.value = f; k.Q.value = q; g.gain.value = 0; s.connect(k).connect(g).connect(out); s.start(); return { k, g }; };
export function start() { try { if (!ctx) { ctx = new (self.AudioContext || self.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = muted ? 0 : .8; out.connect(ctx.destination); wind = chan('lowpass', 400, .4); hiss = chan('bandpass', 1500, .5); edge = chan('bandpass', 3200, 1.6); } ctx.resume(); } catch { /* silent is fine */ } }
export function mute(m) { muted = m; if (out) out.gain.setTargetAtTime(m ? 0 : .8, ctx.currentTime, .05); }
export function quiet() { if (ctx) for (const c of [wind, hiss, edge]) c.g.gain.setTargetAtTime(0, ctx.currentTime, .1); }
export function update(b, base) {
  if (!ctx) return; const s = b.speed, t = ctx.currentTime, on = b.air || b.down > 0 ? 0 : 1, set = (c, g, f) => { c.g.gain.setTargetAtTime(g, t, .06); c.k.frequency.setTargetAtTime(f, t, .08); };
  set(wind, base + Math.min(1, s / 28) ** 1.6 * .9, 260 + s * 26); const soft = b.snow.soft, ice = b.ice || 0, w = Math.abs(b.edge) * .7 + b.brake;
  set(hiss, on * Math.min(1, s / 14) * (.07 + .16 * w) * (1 - ice * .5), 900 + s * 45 - soft * 500); set(edge, on * Math.min(1, s / 12) * w * (1 - soft) * (.06 + ice * .2), 2300 + s * 40 + ice * 1500);
}
export function thump(g = .5, f = 90) { if (!ctx) return; const o = ctx.createOscillator(), k = ctx.createGain(), t = ctx.currentTime; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(35, t + .18); k.gain.setValueAtTime(g, t); k.gain.exponentialRampToValueAtTime(.001, t + .25); o.connect(k).connect(out); o.start(); o.stop(t + .3); }
