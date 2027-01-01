# Alpine Meadows ski simulation

Ski the Alpine side of Palisades Tahoe in your browser, on the snow it has today. Laser-surveyed ground, 111,000 surveyed trees, 12 lifts and 109 named runs. Up to four friends can ski it together.

**Play it: https://oak9948.github.io/alpine-meadows-ski/** (made for a laptop, in Chrome or Edge)

![Powder turns in Beaver Bowl, with Lake Tahoe behind](docs/preview.jpg)

An unofficial fan game, not connected with Palisades Tahoe. Inspired by Nick Atkins' [Palisades Tahoe Ski Simulation](https://palisades.slippytoad.com/).

## Playing

Pick a chair, then a run from the board at the top. An arrow leads you to it. Ski to any lift and stop to ride back up. On Treeline Cirque you choose where to get off: the mid-station or the top.

A card with the basics opens the first time you go skiing. **How to ski** on the home screen or in the pause menu brings it back.

| Key | |
| --- | --- |
| ← → | Carve; spin in the air off a jump |
| ↑ | Start from the board at the top, push off, then tuck; climb out of a tree well |
| ↓ | Brake; hold from a standstill to back up |
| Space | Jump (hold for more) |
| 1, 2 | Chase view, goggle view |
| G | Wipe your goggles |
| T | Trail map, with a search box |
| L | Run names on or off |
| F | Full screen |
| R, Esc | Restart, pause |

A gamepad works too.

**Picture**, in the pause menu, is on Automatic. That draws about as many dots as you can tell apart while moving, at most 60 pictures a second, and fewer dots if your laptop cannot keep up. Full sharpness draws every dot your screen has. Battery saver halves the pictures and the dots. Paused, or with the trail map open, the game draws nothing until you touch something.

- **Speed:** air resistance and friction under your skis hold you back, and every turn costs speed. On a 15-degree groomer you settle at about 43 mph in a tuck, 37 standing and 26 in steady turns. Knee-deep powder on the same slope holds you to about half that. Wet snow is slower than dry, and ice is quicker.
- **Powder:** go slowly and you sink to the knee; pick up speed and your skis float.
- **Tree wells:** the snow is hollow round the trunks. Drift in slowly and you are stuck until you climb out.
- **Rocks:** low rock slows and shakes you, and you may ride it out if you stay straight. Cliffs, boulders, trees and towers stop you.
- **Crashes:** a slip stops within a few metres. A hard one takes your skis and poles, and you get them back once you are up.
- **Parks:** jumps, boxes and rails at Tiegel Terrain Park and the Shreadows. Spins and air time are counted.

## Skiing with friends

Press **Ski with friends**, put in your name and start a group. You get a six-character code and a link to send. Up to four people ski together, each on their own computer.

- Everybody skis the snow, day, time and sky of whoever has been in the group longest. Your own settings come back when you leave.
- Friends have their name over their head, or at the edge of the screen on the side they are on. Both maps show them too.
- **Go there**, on the card, puts you beside a friend. Board a lift soon after one and you share the chair.
- Your pause stops you, not them.
- If you reload the page, press Join again and you are back.

There is no game server. Free public networks introduce your browsers to each other, and what they pass on is encrypted with your code. After that the browsers talk directly, which means people in a group can see each other's internet address, so share the code only with people you know.

Many school, work and guest networks block direct connections. Then your positions go by way of public message boards (MQTT brokers) instead, encrypted with your code, and you see each other up to half a second late. If two of you cannot reach each other but a third can reach both, the third one's game passes things on.

## Feeding it a snow report

Press **Paste a report** and paste the whole [OpenSnow page for Palisades Tahoe](https://opensnow.com/location/palisadestahoe/snow-report), the resort's report, or a line of your own such as "12 inches new, 80 inch base, 25 degrees and sunny". You see what was understood and can correct it. The game then changes:

- how deep the snow lies at each height, and which rocks, bushes and little trees show through
- how much snow the trees hold, and which side of them is plastered
- powder, packed snow, ice, slush or spring corn, and how each one skis
- which runs are groomed, and how much has fallen on them since
- which chairs run, how busy it is, the wind, the cloud and the light
- the notices patrol hangs under each board: deep snow, thin cover, avalanche work

The switch on the card turns the report off. You then get good mid-winter snow with every chair running, and pick the sky yourself. Switch it back on and your report is still there.

**Live snow sensors** reads two government snow stations beside the resort and the weather for the top of the hill. A report with a forecast lets you ski the next few days. Four past days are built in, from a 28-inch December to the 151 inches of March 2023.

The game starts with the resort's report for 31 December 2026. Once that is more than a day and a half old, it reads the sensors instead.

## Where the mountain comes from

| | Source |
| --- | --- |
| Ground | USGS 3DEP one-metre elevation model, checked against the 2022 laser survey (middle error 7 cm) |
| Trees and bushes | Found one by one in the same laser survey, each at its real place and height |
| Where snow lies | 248 clear Sentinel-2 satellite passes from 2017 to 2026, each matched to the snow depth measured that day |
| Lifts | Tower positions from OpenStreetMap, tower heights from the laser points. Each high-speed station has its measured length and place, with shapes and colours from aerial photographs |
| Run names and ratings | The resort's own list and trail maps |
| Run lines | OpenStreetMap, and the survey drawing in the resort's 2015 master plan |
| Lodges and buildings | OpenStreetMap outlines, roof shapes from the laser points |
| Signs, towers, fences, snow textures | The resort's summit camera and people's ski videos. They were only looked at; nothing from them is in the game |
| Peaks and Lake Tahoe | Sentinel-2 pictures from 17 March 2023 and 16 December 2026, and Mapzen terrain tiles |

### What is not exact

- **How much ground shows.** On 27 satellite pictures kept back for checking, the game was right to within a quarter of each ten-metre square in 90% of the open ground. The misses are mostly light dustings.
- **Wind and drifts.** Where new snow blows to is worked out from the wind and the shape of the hill, not measured.
- **The parks.** Tiegel Terrain Park is Alpine's park in the resort's 2024 updates, and the Shreadows was the expert park on Kangaroo years ago. The resort listed neither as open on 31 December 2026, and where each jump and rail stands is my own layout.
- **Around the lifts.** The operators, signs, shovels and snowmobiles at each station are typical ones, not a record of what stands there.
- **Room for the chairs.** So that no chair drags through snow or brushes anything, a few chairlift towers stand up to 1.5 metres taller than surveyed, trees that reach into a line are limbed, and the snow under it is dug out where it gets too deep. Two buildings beside the chairs are trimmed or moved over by a metre or so. The gondola has one tower fewer and three that are 9 to 15 metres taller, because its mapped line runs across buildings.
- **Speeds.** They follow published measurements of ski friction and air drag, for one skier of 82 kg with gear. Ski length, wax and clothing make no difference here.
- **Easy Return Road** is on the resort's list, but no map shows where it goes, so it is left out.
- These lines are placed by eye from the painted trail map: Chute That Seldom Slides, CK Bench, Grouse Saddle, Big Bend Keyhole, Sherwood Creek, Nottingham's Notch and Kangaroo Ridge.

If you ski here and something is in the wrong place, please open an issue.

## The code

`docs/` is the whole game: static files and no build step.

```
python3 -m http.server --directory docs
```

Then open http://localhost:8000. Opening `index.html` as a file will not work. After a change, raise the `v=` number throughout `index.html` so browsers fetch the new files.

| File in `docs/js/` | |
| --- | --- |
| `report.js`, `reportui.js` | Reads snow reports and sensors, and works out the state of the snow at every height |
| `terrain.js` | Ground, snow, rock and grooming. The game and the picture read the same data, so the rock you see is the rock you hit |
| `forest.js`, `brush.js` | Trees and bushes: modelled up close, pictures of the same models further away |
| `physics.js`, `gear.js` | Skiing and falling, at 120 steps a second, with air resistance, ski friction and the push of loose snow, and skis and poles that come off |
| `skier.js`, `people.js` | The figure, and everyone else on the hill |
| `lifts.js`, `stations.js`, `village.js`, `landmarks.js`, `parks.js`, `parts.js` | Lifts and their stations, lodges, boulders, signs, towers and jumps |
| `runs.js`, `map.js` | How runs and lifts connect, and the trail map |
| `friends.js`, `link.js` | Skiing with friends: who is in the group, whose snow it is and where everybody is; how the browsers find each other |
| `sky.js`, `snowfx.js`, `audio.js`, `core.js` | Light and weather, tracks and spray, sound, shared code |
| `main.js` | Screens, camera and controls |

Tests run in the browser console:

```js
t = await import('./test.js')
t.all()                  // an autopilot skis every run
t.startTest()            // from every lift: buttons in sight, and the up arrow gets you moving
t.screenTest()           // every button on every screen in sight, at this window size
t.lessonTest()           // the how-to-ski card: opens once by itself, fits, and shows the keys you press
t.speedTest()            // the speed you settle at on groomed snow, packed snow and powder, by slope
t.liftTest()             // a chair round every lift: nothing in its way, and the same people from bottom to top
t.rockTest()             // skis over rock at speed: it must always be felt
t.crashTest()            // how far each fall slides
t.powderTest()           // how deep the skis ride at each speed
t.wellTest()             // into a tree well and out again
await t.parkTest()       // every jump, box and rail
await t.wristTest()      // no wrist bends or turns further, or faster, than a real one
await t.friendsTest()    // four in a group and a fifth refused, late and lost messages, sharing a chair, leaving
await t.friendsTest({ over: ['board0'] })   // the same, by way of a real message board
t.solidTest()            // trees, towers, boulders, signs, buildings
t.people('Weasel Run')   // nobody may vanish while you can see them
t.speed('Weasel Run')    // milliseconds per frame
t.paceTest()             // how many pictures a second on each screen, from 60 to 240 Hz displays
r = await import('./test-reports.js')
r.check()                // thirteen ways of writing a snow report
```

`tools/` holds the scripts that made the data. See [tools/README.md](tools/README.md).

## Credits and licences

- Terrain and laser survey: U.S. Geological Survey, public domain. Aerial photographs: USDA NAIP, public domain.
- `docs/data/mountain.json` is drawn partly from OpenStreetMap, © OpenStreetMap contributors, available under the [Open Database License](https://www.openstreetmap.org/copyright).
- Snow cover, ground colour and winter surroundings: contains modified Copernicus Sentinel data 2017 to 2026.
- Snow depth: USDA Natural Resources Conservation Service. Weather: [Open-Meteo](https://open-meteo.com/) (CC BY 4.0).
- Distant heights: [Mapzen terrain tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).
- Online play uses [Trystero](https://github.com/dmotz/trystero) (MIT), which meets through public MQTT brokers and Nostr relays.
- Drawn with [Three.js](https://threejs.org/). Lettering is [Overpass](https://overpassfont.org/).
- Every model, texture and sound was made for this game.
