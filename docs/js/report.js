// Reads a snow report and works out what the hill is like. No drawing in here.
// parse(text) -> what the report says.  settle(report) -> what that means at every height on the mountain.
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const BASE_FT = 6950, MID_FT = 8120, TOP_FT = 8543; // where the resort measures snow at Alpine
export const SKY_WORDS = { storm: 'Snowing hard', snow: 'Snowing', flurries: 'Snow showers', rain: 'Rain', fog: 'Fog', cloudy: 'Cloudy', partly: 'Some cloud', clear: 'Clear' };
export const SURFACE_WORDS = { auto: 'Work it out', powder: 'Powder', packed: 'Packed powder', firm: 'Firm', icy: 'Icy', wet: 'Heavy and wet', spring: 'Spring corn' };
export const WINDS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
export const LIFT_ALIAS = { 'Summit Express': 'Summit Six', 'Summit Six': 'Summit Six', Summit: 'Summit Six', Roundhouse: 'Roundhouse', 'Alpine Bowl Chair': 'Alpine Bowl', Yellow: 'Yellow', Kangaroo: 'Kangaroo', 'Treeline Cirque': 'Treeline Cirque', 'Sherwood Express': 'Sherwood Express', Sherwood: 'Sherwood Express', Scott: 'Scott', Lakeview: 'Lakeview', Meadow: 'Meadow', Subway: 'Subway' };
const UPPER = ['Summit Six', 'Alpine Bowl', 'Sherwood Express', 'Scott', 'Lakeview', 'Yellow', 'Kangaroo'];

// ---------- reading ----------
const NUM = '(\\d{1,3}(?:\\.\\d+)?)', RANGE = NUM + '(?:\\s*(?:-|–|—|to)\\s*' + NUM + ')?', INCH = '\\s*(?:"|inches|inch|in\\b\\.?)', MON = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec', DAY = 'Mon|Tue|Wed|Thu|Fri|Sat|Sun';
const mean = (a, b) => b === undefined || b === '' ? +a : (+a + +b) / 2, esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** The number that goes with a label. OpenSnow puts the number on the line above its label; other reports put it after. */
function near(lines, label, { unit = INCH, max = 1200, feet } = {}) {
  const U = feet ? `(?:${unit}|\\s*(?:feet|foot|ft))` : unit, same = new RegExp(RANGE + '(' + U + ')', 'i'), alone = new RegExp('^\\s*' + RANGE + '(' + U + ')\\s*$', 'i'), get = m => { if (!m) return; const v = mean(m[1], m[2]) * (/f/i.test(m[3]) ? 12 : 1); return v <= max ? v : undefined; };
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(label); if (!m) continue; const before = lines[i].slice(0, m.index), after = lines[i].slice(m.index + m[0].length).split(/[,;(](?!\d{3})|\.(?!\d)/)[0]; let v; if (/next\s*(?:1\s*-\s*)?$/i.test(before) && !/next/i.test(label.source)) continue; // a label only speaks for its own clause, and "next 5 days" is not the last five
    v = get(after.slice(0, 60).match(same)); if (v !== undefined) return v;
    v = get([...before.slice(-28).matchAll(new RegExp(same.source, 'gi'))].at(-1)); if (v !== undefined) return v;
    if (/^\s*:?\s*$/.test(after) || after.length < 3) { v = get((lines[i - 1] || '').match(alone)); if (v !== undefined) return v; v = get((lines[i + 1] || '').match(alone)); if (v !== undefined) return v; }
  }
}
function skyWord(s) {
  s = s.toLowerCase(); if (/no (?:new )?snow/.test(s)) s = s.replace(/no (?:new )?snow\w*/g, ' ');
  if (/blizzard|heavy snow|snow,? heavy|snowing hard|dumping|nuking|puking|snow (?:&|and) wind|wind (?:&|and) snow/.test(s)) return 'storm';
  if (/snow showers|flurr|light snow|chance of snow|scattered snow/.test(s)) return 'flurries'; if (/\brain\b|drizzle/.test(s)) return 'rain'; if (/snowing|\bsnow\b(?! level| ratio| depth| report| quality| pack| total| summary)/.test(s)) return 'snow';
  if (/fog|low cloud|in the cloud/.test(s)) return 'fog'; if (/partly|partial|some cloud|mix of sun|mostly sunny|mostly clear|few clouds|high clouds/.test(s)) return 'partly'; if (/sunny|bluebird|\bclear\b|blue sk/.test(s)) return 'clear'; if (/cloud|overcast|grey|gray/.test(s)) return 'cloudy';
}
const compass = s => { const m = String(s).toUpperCase().replace(/NORTH/g, 'N').replace(/SOUTH/g, 'S').replace(/EAST/g, 'E').replace(/WEST/g, 'W').replace(/[^NSEW]/g, ''); return WINDS.includes(m) ? m : undefined; };
const DIRS = '(?:north|south|east|west|N|S|E|W)(?:[- ]?(?:north|south|east|west|N|S|E|W)){0,2}';

export function parse(raw, runNames = []) {
  const t = String(raw || '').replace(/[\u201c\u201d\u2033\u02ba]|''|\u2019\u2019/g, '"').replace(/[\u2018\u2019\u2032]/g, "'").replace(/\u00a0|\t/g, ' ').replace(/\r/g, ''), lines = t.split('\n').map(s => s.trim()).filter(Boolean), one = lines.join('\n'), r = { read: [] }, put = (k, v) => { if (v === undefined || v === null || Number.isNaN(v)) return; r[k] = v; r.read.push(k); }, low = one.toLowerCase();
  // where and when
  if (/opensnow|daily snow|bryan allegretto|forecast point/i.test(one)) r.src = 'OpenSnow'; else if (/palisades/i.test(one)) r.src = 'Palisades Tahoe';
  const pl = one.match(/^(Alpine Meadows|Palisades Tahoe|Palisades Base|Palisades Summit|Granite Chief|Olympic Valley)\b/im); if (pl) r.place = pl[1]; const fp = one.match(/Forecast Point\s*([\d,]{4,6})\s*(?:ft|')/i); if (fp) r.el = +fp[1].replace(',', '');
  const dt = one.match(new RegExp(`\\b(${MON})[a-z]*\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(20\\d\\d))?`, 'i')); if (dt) { const y = +(dt[3] || one.match(/\b(20[2-4]\d)\b/)?.[1] || new Date().getFullYear()), m = MON.split('|').indexOf(dt[1].toLowerCase()) + 1; r.date = `${y}-${String(m).padStart(2, '0')}-${dt[2].padStart(2, '0')}`; }
  // new snow
  const L24 = /(?:last|past|prev(?:ious)?|in)?\s*(?:the\s+)?(?:(?:last|past)\s+)?24[\s-]*(?:hours?|hrs?|h)\b(?:\s*(?:snowfall|snow|total|new|report))*|overnight(?:\s+snow(?:fall)?)?|new snow(?:fall)?(?:\s+today)?|snow(?:fall)? today/i;
  put('new24', near(lines, L24, { max: 90 }) ?? num(one, new RegExp(RANGE + INCH + '(?:\\s+of)?\\s+(?:new|fresh|overnight)', 'i')));
  put('new48', near(lines, /48[\s-]*(?:hours?|hrs?|h)\b|(?:last|past)\s+(?:2|two)\s+days/i, { max: 140 })); put('new72', near(lines, /72[\s-]*(?:hours?|hrs?|h)\b|(?:last|past)\s+(?:3|three)\s+days/i, { max: 200 }));
  put('new5', near(lines, /(?:(?:last|prev(?:ious)?|past)\s*(?:1\s*-\s*)?)?\b(?:5|five)[\s-]*days?/i, { max: 260, feet: 1 })); put('new7', near(lines, /(?:last|prev(?:ious)?|past)?\s*\b(?:7|seven)[\s-]*days?(?:\s+(?:total|snowfall))?|(?:last|past) week/i, { max: 300, feet: 1 })); put('storm', near(lines, /storm total/i, { max: 300, feet: 1 }));
  put('season', near(lines, /season(?:al)?\s*(?:snowfall|total|to date)?/i, { max: 900, feet: 1 }));
  // base depth, at one height or two
  const two = one.match(new RegExp('(?:base|snow)?\\s*depth[^\\n]{0,20}?' + NUM + '\\s*(?:"|in)?\\s*(?:-|–|to)\\s*' + NUM + INCH, 'i')) || one.match(new RegExp(NUM + '\\s*(?:-|–|to)\\s*' + NUM + INCH + '\\s+base', 'i')); if (two) { put('depth', +two[2]); r.depthLow = +two[1]; }
  else put('depth', near(lines, /(?:base|snow|settled)\s*depth(?:\s+at\s+\w+)?|settled base|snow\s*pack depth/i, { max: 420, feet: 1 }) ?? num(one, new RegExp(NUM + INCH + '\\s*(?:settled\\s+)?base\\b', 'i')) ?? num(one, new RegExp('\\bbase\\b(?:\\s+(?:is|of|at|now))*\\s*:?\\s*' + NUM + INCH, 'i')));
  for (const [k, re] of [['lo', /(?:^|\b)(?:alpine\s+)?(?:lower mountain|base(?: area)?(?:,?\s*(?:el\.?)?\s*[\d,]{4,5}\s*(?:'|ft))?)\s*[:\-]/i], ['hi', /(?:^|\b)(?:alpine\s+)?(?:upper mountain|mid[- ]?mountain|summit)(?:,?\s*(?:el\.?)?\s*[\d,]{4,5}\s*(?:'|ft))?\s*[:\-]/i]]) for (const l of lines) { const m = l.match(re); if (!m) continue; const v = near([l.slice(m.index)], /24[\s-]*(?:hours?|hrs?|h)\b/i, { max: 90 }), d = near([l.slice(m.index)], /depth|snowpack/i, { max: 420 }); if (v !== undefined) { r[k + 'New'] = v; r.new24 ??= v; r.read.includes('new24') || r.read.push('new24'); } if (d !== undefined) { r[k + 'Depth'] = d; r.depth ??= d; r.read.includes('depth') || r.read.push('depth'); } }
  if (r.hiNew !== undefined) r.new24 = r.hiNew; if (r.loNew !== undefined) r.newLow = r.loNew; if (r.hiDepth !== undefined) r.depth = r.hiDepth; if (r.loDepth !== undefined) r.depthLow = r.loDepth;
  if (r.new24 === undefined && /no new snow|no snow(?:fall)? in|zero new|0 new/i.test(one)) put('new24', 0);
  // the air
  const now = one.match(/(-?\d{1,3})\s*°\s*F?\s*\n?\s*([A-Za-z][A-Za-z &,/-]{2,40}?),?\s*feels like/i); if (now) { put('temp', +now[1]); const w = skyWord(now[2]); if (w) put('sky', w); }
  const bands = [...one.matchAll(new RegExp(`\\b(${DAY})[a-z]*\\.?\\s+(\\d{1,2})\\s+(-?\\d{1,3})\\s*°\\s*F?\\s+(-?\\d{1,3})\\s*°`, 'gi'))]; if (bands.length) { r.days = bands.map(m => ({ day: m[1], n: +m[2], hi: +m[3], lo: +m[4] })); put('hi', r.days[0].hi); r.lo = r.days[0].lo; }
  if (r.hi === undefined) { const h = one.match(/highs?\b[^.\n]{0,30}?(-?\d{1,3})(?:\s*(?:-|–|to)\s*(\d{1,3}))?\s*(?:°|deg|f\b|'?s\b)/i), l = one.match(/lows?\b[^.\n]{0,30}?(-?\d{1,3})(?:\s*(?:-|–|to)\s*(\d{1,3}))?\s*(?:°|deg|f\b|'?s\b)/i); if (h) put('hi', mean(h[1], h[2])); if (l) r.lo = mean(l[1], l[2]); }
  if (r.temp === undefined) { const m = one.match(/(-?\d{1,3})\s*(?:°\s*F?|degrees|deg\b)/i); if (m && r.hi === undefined) put('temp', +m[1]); else if (r.hi !== undefined) r.temp = Math.round(lerp(r.lo ?? r.hi - 9, r.hi, .6)); }
  const w1 = one.match(new RegExp('(\\d{1,3})\\s*mph\\s*\\n?\\s*(' + DIRS + ')\\s+gusts?\\s+(?:to|up to|of)\\s+(\\d{1,3})', 'i')), wd = one.match(new RegExp('\\b(' + DIRS + ')(?:erly)?\\s+(?:ridge\\w*\\s+)?winds?\\b', 'i')) || one.match(new RegExp('\\bwinds?\\s+(?:from the\\s+|out of the\\s+)?(' + DIRS + ')\\b', 'i'));
  if (w1) { put('wind', +w1[1]); r.dir = compass(w1[2]); r.gust = +w1[3]; } else {
    const s = one.match(/\bwinds?\b[^.\n]{0,60}?(\d{1,3})(?:\s*(?:-|–|to)\s*(\d{1,3}))?\s*(?:\+\s*)?mph/i) || one.match(/(\d{1,3})(?:\s*(?:-|–|to)\s*(\d{1,3}))?\s*(?:\+\s*)?mph[^.\n]{0,24}\bwinds?/i), q = one.match(/gust(?:s|ing)?\b[^.\n]{0,50}?(\d{1,3})(?:\s*(?:-|–|to)\s*(\d{1,3}))?\s*(?:\+\s*)?(?:mph|\b)/i) || one.match(/(\d{1,3})\s*mph\s+(?:recorded\s+)?gusts?/i); if (s) put('wind', mean(s[1], s[2])); if (q) { r.gust = +(q[2] || q[1]); if (r.wind === undefined) put('wind', Math.round(r.gust * .55)); } if (wd) r.dir = compass(wd[1]); if (r.wind === undefined && /calm|light winds?|no wind/i.test(one)) put('wind', 4); else if (r.wind === undefined && /strong winds?|very windy|high winds?/i.test(one)) put('wind', 35); else if (r.wind === undefined && /\bwindy\b|breezy/i.test(one)) put('wind', 22); }
  const lv = one.match(/snow levels?\b[^.\n]{0,70}?(\d{1,2},?\d{3})(?:\s*(?:-|–|to)\s*(\d{1,2},?\d{3}))?/i); if (lv) { const v = [lv[1], lv[2]].filter(Boolean).map(s => +s.replace(',', '')); const q = v.reduce((a, b) => a + b, 0) / v.length; if (q > 1500 && q < 13000) put('level', q); } const sr = one.match(/(?:snow ratio|slr|ratio)[^\n]{0,24}?(\d{1,2})(?:\s*:\s*1)/i); if (sr) put('slr', +sr[1]);
  if (r.sky === undefined) { const head = one.match(/(?:today|this morning|right now|currently|now)\b[^.\n]{0,90}/i)?.[0], sum = one.match(/summary\s*\n([^\n.]{5,160})/i)?.[1], w = skyWord(head || '') || skyWord(sum || '') || (lines.length < 9 ? skyWord(one) : undefined); if (w) put('sky', w); }
  // what it is like underfoot
  const su = [['powder', /fresh powder|deep powder|blower|cold smoke|bottomless|\bpowder (?:day|conditions)|conditions?\s*:?\s*powder/i], ['spring', /\bcorn\b|spring (?:conditions|snow|skiing)|freeze[- ]thaw/i], ['icy', /\bicy\b|\bice\b|bulletproof|boilerplate|frozen (?:solid|granular)|rain crust/i], ['firm', /\bfirm\b|hard ?pack|fast (?:and firm|groomers)|refrozen/i], ['wet', /heavy,? wet|wet snow|sierra cement|\bslush|\bsticky\b|mashed potato/i], ['packed', /packed powder|machine groomed|groomed|soft pack/i]].find(([, re]) => re.test(one)); if (su) put('surface', su[0]);
  const pq = low.match(/powder quality\s*\n?\s*(excellent|good|okay|ok|poor)/); if (pq) r.quality = pq[1];
  // the days ahead, when the report spells them out
  const fc = [...one.matchAll(new RegExp(`\\b(${DAY})[a-z]*\\b(?:\\s+(\\d{1,2})\\b(?!\\s*(?:"|in|-|–|°)))?([^\\n"]{0,46}?)${RANGE}${INCH}`, 'gi'))].map(m => ({ day: m[1][0].toUpperCase() + m[1].slice(1, 3).toLowerCase(), n: m[2] ? +m[2] : undefined, snow: mean(m[4], m[5]), sky: skyWord(m[3]) })).filter((d, i, a) => d.snow < 80 && a.findIndex(q => q.day === d.day) === i); if (fc.length) { r.days ??= []; for (const d of fc) { const o = r.days.find(q => q.day.slice(0, 3).toLowerCase() === d.day.toLowerCase()); if (o) Object.assign(o, { snow: d.snow, sky: d.sky }); else r.days.push(d); } }
  put('next5', near(lines, /next\s*(?:1\s*-\s*)?5[\s-]*days?/i, { max: 260 }));
  // which chairs are turning, which runs the cats have been down
  const state = n => { const m = one.match(new RegExp('(?:^|\\b)' + esc(n) + '\\b(?:\\s+(?:chair|lift|express|six|quad))*\\s*[:\\-–,\\n ]{0,3}\\s*(open(?:ed|ing)?\\b|closed|on (?:wind )?hold|wind hold|delayed|not (?:open|running)|scheduled)', 'im')); return m && m[1].toLowerCase(); }; const up = new Set(), dn = new Set(); for (const [a, l] of Object.entries(LIFT_ALIAS)) { const s = state(a); if (s) (/^open/.test(s) ? up : dn).add(l); } if (up.size + dn.size) { r.open = [...up]; r.closed = [...dn].filter(l => !up.has(l)); r.read.push('lifts'); }
  if (/(?:upper|summit|ridge)[^.\n]{0,40}(?:on )?wind hold|all (?:lifts|operations)[^.\n]{0,20}closed/i.test(one) && !r.closed) { r.closed = UPPER.slice(); r.open = []; r.read.push('lifts'); }
  const said = runNames.map(n => [n, one.search(new RegExp('(?:^|[^\\w])' + esc(n).replace(/\\?-/g, '[- ]?') + "(?![\\w'])", 'im'))]).filter(a => a[1] >= 0).sort((a, b) => a[1] - b[1]), gr = said.filter(([n, k], i) => { const s = one.slice(k + n.length + 1, Math.min(k + n.length + 60, said[i + 1]?.[1] ?? 1e9)); return /\bgroomed\b/i.test(s) && !/not groomed|un-?groomed/i.test(s); }).map(a => a[0]); if (gr.length > 1) { r.groomed = gr; r.read.push('groomed'); }
  if (/treeline[^\n]{0,40}mid[- ]station/i.test(one)) r.midOnly = true; const o = one.match(/(\d{1,2})\s+of\s+(\d{1,2})\s*\n?\s*lifts/i); if (o) r.lifts = [+o[1], +o[2]]; r.read = [...new Set(r.read)]; return r;
}
const num = (s, re) => { const m = s.match(re); return m ? mean(m[1], m[2]) : undefined; };

// ---------- understanding ----------
const IN = .0254;
/** Turn a report into the state of the mountain. Heights in feet, snow in metres. */
/** A historically groomed mountain: include the occasional strips already baked into mask.bin. */
export const historicalGroomers = runs => runs.filter(r => r.g || r.go).map(r => r.name);
/** The run may only have a narrow strip of corduroy, not its full mapped width. */
export const groomingLabel = (run, conditions) => conditions.groomed.has(run.name) ? (run.g ? 'groomed' : 'groomed strip') : 'ungroomed';
export function settle(r = {}, { groomers = [], usual = [] } = {}) {
  const c = { report: r, guess: [] }, miss = (k, v) => { c.guess.push(k); return v; }, month = +(r.date || '2026-01-15').slice(5, 7), elT = r.el || MID_FT, el = !r.el || r.place === 'Palisades Tahoe' ? MID_FT : r.el, up = Math.exp((MID_FT - el) * .00034), elN = Math.max(el, 7600); // the resort measures at mid-mountain; a forecast point has its own height
  const depth = r.depth ?? miss('depth', { 11: 24, 12: 40, 1: 70, 2: 95, 3: 115, 4: 100, 5: 60 }[month] ?? 60), mid = depth * up; c.depthMid = mid * IN; c.depthLow = (r.depthLow ?? mid * .86) * IN; if (c.depthLow > c.depthMid) c.depthLow = c.depthMid;
  c.depthAt = ft => clamp(c.depthLow * Math.exp(Math.log(c.depthMid / Math.max(.02, c.depthLow)) * (ft - BASE_FT) / (MID_FT - BASE_FT)), 0, 9);
  const temp = c.temp = r.temp ?? (r.hi !== undefined ? r.hi - 4 : miss('temp', { 11: 32, 12: 28, 1: 27, 2: 28, 3: 33, 4: 39, 5: 46 }[month] ?? 28)); c.tempAt = ft => temp - (ft - elT) * .003; c.hi = r.hi ?? temp + 5; c.lo = r.lo ?? temp - 9;
  const sky = c.sky = r.sky ?? miss('sky', (r.new24 || 0) >= 10 ? 'flurries' : 'partly'), wind = c.wind = r.wind ?? miss('wind', sky === 'storm' ? 25 : 8); c.gust = r.gust ?? Math.round(wind * 1.7); c.dir = r.dir || miss('dir', 'SW'); c.windFrom = WINDS.indexOf(c.dir) * 22.5;
  // new snow by age: today's is loose, what fell earlier in the week has settled and been skied
  const n24 = Math.max(0, r.new24 ?? miss('new24', 0)), n48 = Math.max(n24, r.new48 ?? n24 + Math.max(0, (r.new5 ?? r.new7 ?? r.storm ?? n24) - n24) * .3), n5 = Math.max(n48, r.new5 ?? r.new7 ?? r.storm ?? r.new72 ?? n48), lap = r.newLow !== undefined && n24 > 0 ? clamp(Math.log(n24 / Math.max(.3, r.newLow)) / (MID_FT - BASE_FT), .00005, .0016) : .00036, more = Math.exp((MID_FT - elN) * lap);
  const level = c.level = r.level ?? (temp > 34 ? elT + (temp - 33) / .0033 : 3500), wetAt = ft => smooth(level - 300, level + 500, ft < level + 500 ? level + (level - ft) : 0), at = (n, ft) => n * Math.exp((ft - elN) * lap) * smooth(level - 900, level + 250, ft);
  c.newAt = ft => at(n24, ft) * IN; const warm = clamp((c.hi - 30) / 16), old = clamp((n5 - n48) / 30); c.freshAt = ft => (at(n24, ft) + at(n48 - n24, ft) * lerp(.55, .2, warm) + at(n5 - n48, ft) * lerp(.22, .05, warm)) * IN * (r.surface === 'icy' || r.surface === 'firm' || r.surface === 'spring' ? .15 : 1);
  c.n24 = n24 * more; c.n5 = n5 * more; c.snowing = { storm: 1, snow: .62, flurries: .28 }[sky] || 0; c.raining = sky === 'rain' ? 1 : 0;
  // how it holds an edge
  const dry = n48 < 2, hint = r.surface; c.surface = hint && hint !== 'auto' ? hint : miss('surface', n24 >= 5 || n48 >= 9 ? 'powder' : temp > 36 && (sky === 'clear' || sky === 'partly' || c.raining) ? (month >= 3 && month < 7 && c.lo < 33 && n5 < 4 ? 'spring' : 'wet') : dry && n5 < 5 && c.hi > 34 && temp < 31 ? 'firm' : 'packed');
  c.ice = { icy: 1, firm: .5, spring: .12 }[c.surface] || (dry && n5 < 6 ? .18 : .04); c.wet = { wet: .85, spring: .6 }[c.surface] || clamp((temp - 32) / 10) * .7; c.wetAt = ft => clamp(Math.max(c.wet, (n24 > 0 ? wetAt(ft) * .8 : 0)) + (c.raining ? .3 : 0)); c.corn = c.surface === 'spring' ? 1 : 0;
  c.density = clamp(.055 + Math.max(0, temp - 12) * .0042 + (r.slr ? (1 / r.slr - .1) * .6 : 0), .04, .3);              // light and dry below 20 °F, Sierra cement near freezing
  // snow sitting in the trees and on the rocks: storms put it there, wind, sun and warmth take it off
  const n72 = Math.max(n48, r.new72 ?? n48 + (n5 - n48) * .35), hang = (n24 + (n48 - n24) * .55 + (n72 - n48) * .22) * more, shed = (sky === 'clear' ? .12 : sky === 'partly' ? .08 : 0) + clamp((c.hi - 29) / 9) * .6; c.loadAt = ft => clamp(1.08 - 1.08 * Math.exp(-hang * Math.exp((ft - MID_FT) * lap) / 8.5)) * (1 - shed) * (1 - clamp((c.gust - 24) / 60, 0, c.snowing ? .35 : .8) * smooth(7300, 8350, ft)); /* a gale strips the ridge first */ c.dust = clamp(1 - Math.exp(-(n24 + (n48 - n24) * .5) / 4)) * (1 - shed * .7); c.rime = clamp((c.gust - 28) / 40) * (['storm', 'snow', 'fog', 'flurries'].includes(sky) ? 1 : n24 > 5 ? .6 : 0) * (temp < 31 ? 1 : 0);
  c.skied = clamp(1 - n24 / 14, .15, 1); c.old = old;
  // which cats went out, which chairs turn
  c.groomed = new Set([...groomers, ...usual]); /* a fixed historical grooming layout for now, whatever a report names */ c.onGroomed = clamp(n24 / 26, 0, 1) * (c.snowing ? .16 : .05); // snow that has come down since the cats finished, metres
  c.closed = new Set(r.closed || (c.gust >= 75 ? UPPER : c.gust >= 60 ? ['Summit Six', 'Alpine Bowl', 'Sherwood Express', 'Scott'] : [])); return c;
}
/** The hill with the report switched off: a few inches overnight, groomed after, on a good mid-winter base. */
export const PLAIN = { date: '2026-02-01', place: 'Alpine Meadows', new24: 3, new48: 5, new72: 6, new5: 9, depth: 74, depthLow: 66, temp: 24, hi: 28, lo: 16, wind: 5, gust: 9, dir: 'SW', sky: 'clear', surface: 'packed', closed: [], read: [] };
/** The report for a day further on: what is forecast comes down, and the rest settles. */
export function advance(r, k) {
  if (!k || !r.days?.length) return r; const o = { ...r }; let d = r.depth ?? 60, h = [r.new24 || 0, Math.max(0, (r.new48 ?? r.new24 ?? 0) - (r.new24 || 0)), 0, 0, 0]; const rest = Math.max(0, (r.new5 ?? 0) - h[0] - h[1]); h[2] = rest * .5; h[3] = rest * .3; h[4] = rest * .2;
  for (let i = 1; i <= k && i < r.days.length; i++) { const q = r.days[i], s = q.snow || 0, warm = clamp(((q.hi ?? 30) - 30) / 15); d = Math.max(4, d + s * lerp(.62, .4, warm) - (1.2 + warm * 4)); h = [s, ...h.slice(0, 4)]; o.temp = q.hi !== undefined ? Math.round(lerp(q.lo ?? q.hi - 9, q.hi, .65)) : r.temp; o.hi = q.hi ?? r.hi; o.lo = q.lo ?? r.lo; o.sky = q.sky || (s >= 6 ? 'storm' : s >= 1.5 ? 'snow' : s > 0 ? 'flurries' : 'partly'); o.wind = q.wind ?? 10; o.gust = q.gust ?? Math.round(o.wind * 1.7); o.dir = q.dir || r.dir; }
  const day = new Date((r.date || '2026-01-15') + 'T12:00:00'); day.setDate(day.getDate() + k); o.date = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
  Object.assign(o, { depth: Math.round(d), new24: h[0], new48: h[0] + h[1], new72: h[0] + h[1] + h[2], new5: h.reduce((a, b) => a + b), new7: undefined, storm: undefined, surface: undefined, depthLow: r.depthLow && r.depth ? Math.round(d * r.depthLow / r.depth) : undefined, newLow: r.newLow !== undefined && r.new24 ? h[0] * clamp(r.newLow / r.new24, .2, 1) : undefined, closed: undefined, open: undefined, groomed: undefined, days: r.days, ahead: k }); return o;
}

// ---------- today's sensors ----------
/** Whether the game asks anybody for live snow and weather. Off for now: it skis the report it comes with, or the one you paste. */
export const LIVE = false;
/** Snow sensors run by the USDA beside the resort, and Open-Meteo's weather for the top of the hill. Nothing about the visitor is sent. */
export async function live(get = (u) => fetch(u).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })) {
  const day = (d, k = 0) => { d = new Date(d); d.setDate(d.getDate() + k); return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(d); }, now = new Date();
  const [om, sn] = await Promise.all([get('https://api.open-meteo.com/v1/forecast?latitude=39.146&longitude=-120.246&elevation=2475&current=temperature_2m,wind_speed_10m,wind_gusts_10m,wind_direction_10m,cloud_cover,snowfall,weather_code&daily=temperature_2m_max,temperature_2m_min,snowfall_sum,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant,weather_code&past_days=5&forecast_days=8&temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch&timezone=America%2FLos_Angeles'),
    get(`https://wcc.sc.egov.usda.gov/awdbRestApi/services/v1/data?stationTriplets=784:CA:SNTL,848:CA:SNTL&elements=SNWD&duration=DAILY&beginDate=${day(now, -9)}&endDate=${day(now)}`).catch(() => null)]);
  const depth = id => { const v = sn?.find(s => s.stationTriplet.startsWith(id))?.data?.[0]?.values?.filter(q => q.value !== null && q.value !== undefined); return v?.length ? v.at(-1).value : undefined; }, D = om.daily, i0 = D.time.indexOf(day(now)), code = (c, cc, s) => c >= 71 && c <= 77 || c === 85 || c === 86 ? (s > .25 || c === 75 || c === 86 ? 'storm' : s > .06 || c === 73 ? 'snow' : 'flurries') : c >= 51 && c <= 67 || c >= 80 && c <= 82 ? 'rain' : c === 45 || c === 48 ? 'fog' : cc > 80 || c === 3 ? 'cloudy' : cc > 25 || c === 2 ? 'partly' : 'clear', dir = a => WINDS[Math.round(a / 22.5) % 16], S = D.snowfall_sum, sum = (a, b) => S.slice(Math.max(0, a), b).reduce((x, y) => x + (y || 0), 0), hi = depth('784'), lo = depth('848'), C = om.current, DN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const top = Math.max(hi ?? 0, lo ?? 0) || undefined, r = { src: 'USDA snow sensors and Open-Meteo', place: 'Alpine Meadows, mid-mountain', date: day(now), read: ['new24', 'new5', 'temp', 'wind', 'sky'], new24: +sum(i0 - 1, i0 + 1).toFixed(1) && +Math.max(S[i0 - 1] || 0, S[i0] || 0).toFixed(1), new48: +sum(i0 - 1, i0 + 1).toFixed(1), new5: +sum(i0 - 4, i0 + 1).toFixed(1), temp: Math.round(C.temperature_2m), hi: Math.round(D.temperature_2m_max[i0]), lo: Math.round(D.temperature_2m_min[i0]), wind: Math.round(C.wind_speed_10m), gust: Math.round(C.wind_gusts_10m), dir: dir(C.wind_direction_10m), sky: code(C.weather_code, C.cloud_cover, C.snowfall * 4), el: MID_FT };
  if (top !== undefined) { r.depth = Math.round(top * 1.1); r.read.push('depth'); }
  r.days = D.time.slice(i0).map((d, k) => { const j = i0 + k, w = new Date(d + 'T12:00:00'); return { day: DN[w.getDay()], n: w.getDate(), snow: +(S[j] || 0).toFixed(1), hi: Math.round(D.temperature_2m_max[j]), lo: Math.round(D.temperature_2m_min[j]), wind: Math.round(D.wind_speed_10m_max[j] * .7), gust: Math.round(D.wind_gusts_10m_max[j]), dir: dir(D.wind_direction_10m_dominant[j]), sky: code(D.weather_code[j], 50, (S[j] || 0) / 14) }; }); return r;
}
/** The report that ships with the game gets old. After a day and a half, ask the sensors instead; if they do not answer in time, keep it. */
export async function upToDate(r, { now = Date.now(), wait = 6000, get } = {}) {
  if (!LIVE && !get || r?.date && now - new Date(r.date + 'T12:00:00') < 36 * 36e5) return r; let t; try { return await Promise.race([live(get), new Promise((_, no) => { t = setTimeout(() => no(new Error('slow')), wait); })]); } catch { return r || {}; } finally { clearTimeout(t); }
}
