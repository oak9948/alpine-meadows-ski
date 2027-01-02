// Checks for the snow report reader. In the console: (await import('./test-reports.js')).check()
import { parse, settle, advance, live, historicalGroomers, groomingLabel, PLAIN } from './js/report.js';
const S = {
  'OpenSnow, Alpine Meadows snow report': [`Alpine Meadows, CA\nCalifornia • United States\n Forecast Point 6,480 ft \nSnow Report\n• Live Snow\nPalisades Tahoe\nSNOTEL Station • 8,010 ft • 39.1899, -120.2658\nLocated: 2 mi WNW & 1,550 ft higher vs. forecast point\nLast 12-24 Hours\nLast 12 Hours\nRecent Snow\n\n25"\nLast 24 Hours\n61"\nLast 5 days\n43"\nBase Depth\nEstimated at Thu Dec 31 6:00am PST \nSnowfall History\nLast 5 days\n61"\nS\n27\nM\n28\nSeason Snowfall\n169"\nfrom Oct 1 2026 to Dec 31 2026`, { new24: 25, new5: 61, depth: 43, season: 169, date: '2026-12-31', el: 6480 }],
  'OpenSnow, Palisades Tahoe snow report': [`Open (8%)\nPalisades Tahoe\nCalifornia • United States\n Forecast Point 7,546 ft \nRecent Snow\n26"\nLast 24 Hours \n66"\nLast 5 days\n78"\nBase Depth\nResort Status: Open (8%)\nReported at Thu Dec 31 10:47am PST \nSeason Snowfall\n176"\nfrom Oct 1 2026 to Dec 31 2026\nResort Report\n8%\nArea Open\n25 of 296\nTrails Open\n3 of 39\nLifts Open\nFresh Powder\nConditions`, { new24: 26, new5: 66, depth: 78, surface: 'powder', season: 176 }],
  'OpenSnow, snow summary': [`Palisades Tahoe\n Forecast Point 7,546 ft \nSnow Summary\nPrev 11-15 Days\n10"\nT\n17\nF\n18\nPrev 6-10 Days\n12"\nT\n22\nPrev 1-5 Days\n66"\nS\n27\nW\n30\nT\n31\nLast 24 Hours\n26"\nThu 31 10:47a\nReported \nNext 1-5 Days\n52"\nT\n31\nF\n1\nNext 6-10 Days\n32"\nPowder Quality\nT\n17\nExcellent\nGood\nRight Now\n24\n°F\nSnow & Wind, feels like 12°F\n15\nmph\nWSW gusts to 30 mph\nThu Dec 31 12:05pm PST \nSnow Level ft\t4,400\t4,300\t4,200\nCloud Cover %\t100`, { new24: 26, new5: 66, next5: 52, temp: 24, sky: 'storm', wind: 15, gust: 30, dir: 'WSW', level: 4400 }],
  'OpenSnow, weather': [`Palisades Tahoe\nRight Now\n24\n°F\nSnow & Wind, feels like 12°F\n15\nmph\nWSW gusts to 30 mph\nThu Dec 31 12:10pm PST \nDaily Forecast\nThu 31\n25°F\n20°F\n\t\nFri 1\n25°F\n19°F\n\t\nSat 2\n23°F\n19°F\nSun 3\n27°F\n21°F`, { temp: 24, sky: 'storm', wind: 15, hi: 25, 'days.length': 4 }],
  'forecaster’s write-up': [`Tahoe Daily Snow\nDecember 31, 2026\nSummary\nSnow, heavy at times, on Thursday and tapering off. We picked up 14-20 inches over the last 24 hours, with a 7 day total of around 6 feet on the upper mountain. Snow levels 4500 ft. Ridge gusts over 100 mph.\nThursday: 10-15"\nFriday snow showers 3-6"\nSaturday mostly sunny\nSunday snow 6-10 inches`, { new24: 17, new7: 72, sky: 'storm', gust: 100, level: 4500, 'days.length': 3 }],
  'one line': [`20 inches new overnight, base is 78", 22 degrees and sunny. Winds SW 10-15 mph gusting to 35.`, { new24: 20, depth: 78, temp: 22, sky: 'clear', wind: 12.5, gust: 35, dir: 'SW' }],
  'nothing new': [`No new snow. Base depth: 54 inches. Firm and fast groomers. Highs in the 40s, lows 24F, clear skies, light winds.`, { new24: 0, depth: 54, surface: 'firm', hi: 40, sky: 'clear', wind: 4 }],
  'two heights': [`Alpine Meadows snow report\nBase 6950': 17" in 24 hours, 67" base depth\nMid-Mountain 8120': 26" in 24 hours, 78" base depth\nTemp 24F, snowing, wind S 20 mph`, { new24: 26, newLow: 17, depth: 78, depthLow: 67, sky: 'snow', dir: 'S', wind: 20 }],
  'ranges': [`24hr: 8-12"\nBase depth 65-78"\n5 day 40"\nPacked powder\nPartly cloudy 31°F`, { new24: 10, depth: 78, depthLow: 65, new5: 40, surface: 'packed', sky: 'partly', temp: 31 }],
  'spring': [`Alpine Meadows, April 12 2027. Spring conditions, corn by 10am. Base 96". No new snow in the last 24 hours. High 52F low 29F. Sunny.`, { depth: 96, surface: 'spring', sky: 'clear', new24: 0, hi: 52, date: '2027-04-12' }],
  'feet and rain': [`Rain to 8000 ft today, 38 degrees. Snow level 8,200 ft. 0 new. Snow depth 5 feet. Heavy, wet snow.`, { new24: 0, depth: 60, sky: 'rain', temp: 38, level: 8200, surface: 'wet' }],
  'lifts and grooming': [`Mountain status\nSummit Express Closed\nRoundhouse Open\nTreeline Cirque Open to Mid-Station Only\nScott - wind hold\nLakeview: closed\nMeadow Open\nWeasel Run\nIntermediate\nGroomed\nAlpine Bowl Groomed Closed\nWerner's Schuss Groomed Open\n24 hours: 6"\nbase depth 60"`, { new24: 6, depth: 60, 'open.length': 3, 'closed.length': 3, 'groomed.length': 3 }],
  'not a report': [`hello there`, { 'read.length': 0 }] };
const at = (o, p) => p.split('.').reduce((a, k) => a?.[k], o);
export function check(show) {
  const runs = window.game?.G.data.runs.map(r => r.name) || ['Weasel Run', 'Alpine Bowl', "Werner's Schuss"], bad = [], say = []; for (const [k, [t, want]] of Object.entries(S)) { const r = parse(t, runs), m = Object.entries(want).filter(([a, b]) => at(r, a) !== b).map(([a, b]) => `${a}: want ${b}, got ${JSON.stringify(at(r, a))}`); if (m.length) bad.push(k + ' -> ' + m.join('; ')); if (show) say.push(k + ': ' + line(r)); } return { tried: Object.keys(S).length, bad, say };
}
/** What a report comes to at the lodge, at mid-mountain and at the top. */
export function line(r) { const c = settle(r), q = (f, k = 1, d = 0) => [6950, 8120, 8543].map(h => (f(h) * k).toFixed(d)).join('/'); return `depth ${q(c.depthAt, 1 / .0254)} in, new ${q(c.newAt, 1 / .0254, 1)} in, loose ${q(c.freshAt, 100)} cm, ${c.surface}, ice ${c.ice}, wet ${c.wetAt(7000).toFixed(2)}, trees ${c.loadAt(7000).toFixed(2)}/${c.loadAt(8400).toFixed(2)}, rime ${c.rime.toFixed(2)}, ${c.sky}, closed ${c.closed.size}, guessed ${c.guess.join(' ') || 'nothing'}`; }
export async function sensors() { const r = await live(); return { r, now: line(r), 'in two days': line(advance(r, 2)) }; }

/** Every historical strip is active, but not surrounding moguls or backcountry. Both reports and plain snow use it. */
export function groomingTest(runs = window.game?.G.data.runs || []) {
  const occasional = ['D-8', 'Wolverine Bowl', 'Winter Road', "Scotty's Beam", 'Robin Hood', "Ray's Rut"], bad = [];
  const groomers = historicalGroomers(runs);
  for (const report of [PLAIN, { ...PLAIN, groomed: ['D-7'], new24: 12 }]) {
    const c = settle(report, { groomers });
    for (const name of occasional) {
      const r = runs.find(q => q.name === name);
      if (!r?.go || !(r.gw > 0) || !c.groomed.has(name) || groomingLabel(r, c) !== 'groomed strip') bad.push(name + ': historical strip missing');
    }
    for (const r of runs) {
      const expected = !!(r.g || r.go);
      if (c.groomed.has(r.name) !== expected || groomingLabel(r, c) !== (r.g ? 'groomed' : r.go ? 'groomed strip' : 'ungroomed')) bad.push(r.name + ': inconsistent grooming');
    }
    for (const name of ['D-7', 'Beaver Bowl', 'Scott Chute', 'South Face']) if (c.groomed.has(name)) bad.push(name + ': should stay ungroomed');
  }
  return { tried: runs.length, groomed: groomers.length, bad };
}
