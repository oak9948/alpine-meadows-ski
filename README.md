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

**Picture**, in the pause menu, is on Automatic. That draws about as many dots as you can tell apart while moving, at most 60 pictures a second, and fewer dots if your laptop cannot keep up. Your browser stretches that picture over the screen. Full sharpness draws every dot your screen has. Battery saver halves the pictures and the dots. Paused, or with the trail map open, the game draws nothing until you touch something.

- **Speed:** air resistance and friction under your skis hold you back, and every turn costs speed. On a 15-degree groomer you settle at about 43 mph in a tuck, 37 standing and 26 in steady turns. Knee-deep powder on the same slope holds you to about half that. Wet snow is slower than dry, and ice is quicker.
- **Powder:** go slowly and you sink to the knee; pick up speed and your skis float.
- **Tree wells:** the snow is hollow round the trunks, less so the less of a tree sticks out, and not at all where one is buried. Drift in slowly and you are stuck until you climb out.
- **Rocks:** low rock slows and shakes you, and you may ride it out if you stay straight. Cliffs, boulders, trees and towers stop you.
- **Ropes and bamboo:** they are thin. Ski through one and it slows you and falls over. Signs on real posts stop you.
- **Crashes:** a slip stops within a few metres. A hard one takes your skis and poles, and you get them back once you are up.
- **Groomed runs:** the corduroy is fresh at first chair and worn by the afternoon. Each pass of the snowcat is five metres wide, with a seam between passes and a low ridge along the edge. Your legs soak up most of that ridge: ride over it and you hop a foot or so.
- **Cornices and wind lips:** they are real ground. Ski up to the edge, drop off and land below. Every run has a way through without one.
- **Parks:** jumps, boxes and rails at Tiegel Terrain Park and the Shreadows. Spins and air time are counted.

## Lift lines

Each chair shows its minutes in line: where you pick one, on its **Ride** button and on the trail map. Press Ride and you stand at the back of that line. Three seconds stand for a real minute, 25 seconds at the most, and **Skip the line** (or Enter, or Esc) takes you straight to the chair. **Lift lines** in the pause menu skips them always.

The minutes are typical ones for the day and hour you ski, not live: a line above the chairs says so.

Typical waits start from each chair's usual wait late on a quiet weekday morning. Weekends and holidays make it about twice as long, every closed chair adds 30 percent, ten inches of new snow add up to 60 percent and triple the line at Scott, and after lunch the lines get shorter. That was fitted to some 1,450 readings of the resort's public lift feed from 27 December 2025 to 9 January 2026, and it is right to within a factor of two in seven of ten recorded hours. No ordinary weekend is among those readings, and none for Alpine Bowl, Yellow or Meadow, so those are estimates.

## Skiing with friends

Press **Ski with friends**, put in your name and start a group. You get a six-character code and a link to send. Up to four people ski together, each on their own computer.

- Everybody skis the snow, day, time and sky of whoever has been in the group longest. Your own settings come back when you leave.
- Friends have their name over their head, or at the edge of the screen on the side they are on. Both maps show them too.
- **Go there**, on the card, puts you beside a friend. Board a lift soon after one and you share the chair.
- Your pause stops you, not them.
- If you reload the page, press Join again and you are back.

There is no game server. Free public networks introduce your browsers to each other, and what they pass on is encrypted with your code. After that the browsers talk directly, which means people in a group can see each other's internet address, so share the code only with people you know.

Many school, work and guest networks block direct connections. Then your positions go by way of public message boards (MQTT brokers) instead, encrypted with your code, and you see each other up to half a second late. If two of you cannot reach each other but a third can reach both, the third one's game passes things on.

## Powder skis

**Skis** on the home screen or in the pause menu switches between the all-mountain pair and powder skis: 141 mm wide at the nose, 116 under the boot and 131 at the tail, 185 cm long. Those are the measurements of a real freeride ski; the graphic is the game's own. They ride higher and faster in deep snow. On hard snow they are slower from edge to edge, turn wider and hold a little less. Friends see which pair you are on.

## Fixing the map

[draw.html](https://oak9948.github.io/alpine-meadows-ski/draw.html) is for people who know the hill: a map of every run, lift and cat track in the game to draw on, on a phone or a computer. Each drawing gets a reason and a note, and **Send** turns them all into a link. The drawings are written in the link itself, in the part after #, which browsers never send to a server.

## Bringing a dog

Press **Pick a dog** on the home screen or in the pause menu. Four are ski patrol dogs in their vests: golden retriever, black Labrador, border collie and German shepherd. Three are pets: husky, corgi, and Rooster, a black and white dog made after a real one.

- Your dog runs beside you, goes round trees and rocks, and sits down when you stop. In goggle view it runs ahead, where you can see it.
- It runs no faster than a real dog of its kind on snow, from 19 mph for the corgi to 27 for the border collie, and slower in powder. Ski faster and it drops behind, then catches up when you slow down.
- After a big drop or a hard bump it may fall. It rolls, gets up, shakes off the snow and runs after you.
- If you fall, it comes to you. Patrol dogs then look for the skis and poles you lost.
- On a chairlift it takes the seat beside you.
- The corgi gets into your backpack once you are faster than it can run, and out again when you slow down.
- In a group, everybody sees everybody's dog.

## Feeding it a snow report

Press **Paste a report** and paste the whole [OpenSnow page for Palisades Tahoe](https://opensnow.com/location/palisadestahoe/snow-report), the resort's report, or a line of your own such as "12 inches new, 80 inch base, 25 degrees and sunny". You see what was understood and can correct it. The game then changes:

- how deep the snow lies at each height, and which rocks, bushes and little trees show through
- how much snow the trees hold, and which side of them is plastered
- powder, packed snow, ice, slush or spring corn, and how each one skis
- which runs are groomed, and how much has fallen on them since
- how big the cornices are, which way they face and how far they hang out
- which chairs run, how busy it is, the wind, the cloud and the light
- what patrol puts out: rope across closed runs, gates to the bowls you hike to, slow zones, crossed bamboo over rock on the groomers, and plates that say what is open
- how the last storm left the signs and towers, how high the snow banks are, and which way the wind socks point

The switch on the card turns the report off. You then get good mid-winter snow with every chair running, and pick the sky yourself. Switch it back on and your report is still there.

Live snow sensors are switched off for now (`LIVE` in `report.js`). A report with a forecast lets you ski the next few days. Four past days are built in, from a 28-inch December to the 151 inches of March 2023.

The game starts with the resort's report for 31 December 2026.

## Where the mountain comes from

| | Source |
| --- | --- |
| Ground | USGS 3DEP one-metre elevation model, checked against the 2022 laser survey (middle error 7 cm) |
| Trees and bushes | Found one by one in the same laser survey, each at its real place and height |
| Where snow lies | 248 clear Sentinel-2 satellite passes from 2017 to 2026, each matched to the snow depth measured that day |
| Groomed strips | The mark that a snowcat leaves on the snow, measured on 88 Sentinel-2 passes in dry spells from 2018 to 2026, and the resort's own list |
| Cornices | Crest lines worked out from the laser ground. Their growth is fitted to one cornice on eleven dates from 2023 to 2026, seen by the resort's summit camera at a known snow depth |
| Lifts | Tower positions from OpenStreetMap, tower heights from the laser points. Each high-speed station has its measured length and place, with shapes and colours from aerial photographs |
| Run names and ratings | The resort's own list and trail maps |
| Run lines | OpenStreetMap, and the survey drawing in the resort's 2015 master plan |
| Lodges and buildings | OpenStreetMap outlines, roof shapes from the laser points |
| Signs, towers, fences, snow textures | The resort's summit camera and blog, people's ski videos, and the photo reports on remontees-mecaniques.net, liftblog.com and unofficialalpine.com. They were only looked at; nothing from them is in the game |
| Peaks and Lake Tahoe | Sentinel-2 pictures from 17 March 2023 and 16 December 2026, and Mapzen terrain tiles |

### What is not exact

- **How much ground shows.** On 27 satellite pictures kept back for checking, the game was right to within a quarter of each ten-metre square in 90% of the open ground. The misses are mostly light dustings.
- **Wind and drifts.** Where new snow blows to is worked out from the wind and the shape of the hill, not measured.
- **Groomed strips.** In the open they are measured to about five metres. Between trees a satellite cannot see them, so they fill the gap the trees leave. The same historical grooming layout is active every day, whatever a report names: the regularly groomed runs plus the measured occasional strips on Robin Hood, Scotty's Beam, Winter Road, Ray's Rut, D-8 and Wolverine Bowl. These are not necessarily groomed every day on the real hill. The resort [reported regular spring grooming on Robin Hood in April 2024](https://blog.palisadestahoe.com/general/inside-scoop-spring-skiing-alpine-meadows/); local ski reports documented [Scotty's Beam and Winter Road in February 2023](https://unofficialalpine.com/?p=17834) and [D-8 and Wolverine in March 2015](https://unofficialalpine.com/?p=7993). Ray's Rut is based on the existing satellite/resort grooming survey. The cat track to Wolverine Bowl along the ridge from Summit Six and the roads along the Sherwood ridge past Treeline Cirque and from the top of Scott to all its runs are also groomed, as somebody who skis there says; where exactly the track lies is worked out from the ground. Additional one-off grooming outside the measured strips is not modelled. Every pass follows the run's middle line; real drivers also turn and cross.
- **Cornices.** Measured: the crests, and the height of the wall between Wolverine and Beaver Bowls, 1 to 3 metres with 4 feet of snow and 4 to 7 with 9 feet. Worked out: every other cornice, from how sharply the ground drops, the winter's southwest storms, and today's wind and new snow. A guess: how fast a northeast wind wears them down, and where bombs and slides have left gaps. Lips that skiers build beside cat roads, and drifts behind single trees, are left out.
- **The parks.** Tiegel Terrain Park is Alpine's park in the resort's 2024 updates, and the Shreadows was the expert park on Kangaroo years ago. The resort listed neither as open on 31 December 2026, and where each jump and rail stands is my own layout.
- **Signs.** The boards at the top of Summit Six, Sherwood Express, Treeline Cirque and Scott, at the end of Wolverine Bowl and on Return Road carry what photographs from 2023 to 2026 show, as far as they can be read. At the other forks the look is right, but which planks hang there is my guess. Every run has a sign here; on the hill some do not.
- **Ropes, gates and banners.** A typical layout for a day like the one in the report, not a record of what stands there. Lift approach barriers at Lakeview and Sherwood use ropes instead of tall mesh; Scott and Roundhouse have low green mesh, as seen in [2026 ski footage](https://www.youtube.com/watch?v=W4dd13y_uR4) (4:55, 8:05, 10:30 and 13:37). Lakeview has entrances on both sides, consistent with a [local report](https://unofficialalpine.com/?p=24102); the lengths, widths and precise locations of the gaps are estimates. Which runs are closed is worked out from the new snow, the wind, the depth and how hard the snow is. Patrol decides on the day, so never take it from here.
- **Avalanche masts.** Five went up in summer 2026. Three are here, and only the two above Idiot's Delight were seen in a photograph. Snow cats and snow guns stand in likely places.
- **Around the lifts.** The operators, signs, shovels and snowmobiles at each station are typical ones, not a record of what stands there.
- **Room for the chairs.** So that no chair drags through snow or brushes anything, a few chairlift towers stand up to 1.5 metres taller than surveyed, trees that reach into a line are limbed, and the snow under it is dug out where it gets too deep. Two buildings beside the chairs are trimmed or moved over by a metre or so. The gondola has one tower fewer and three that are 9 to 15 metres taller, because its mapped line runs across buildings.
- **Speeds.** They follow published measurements of ski friction and air drag, for one skier of 82 kg with gear. Ski length, wax and clothing make no difference here.
- **Dogs** run a little too fast. A real one reaches about 28 mph; here the big ones find up to a third more when you outrun them, so that they stay with you.
- **Easy Return Road** is on the resort's list, but no map shows where it goes, so it is left out.
- These lines are placed by eye from the painted trail map: Chute That Seldom Slides, CK Bench, Grouse Saddle, Big Bend Keyhole, Sherwood Creek, Nottingham's Notch and Kangaroo Ridge.

If you ski here and something is in the wrong place, please open an issue.

## The code

`docs/` is the whole game: static files and no build step.

```
python3 -m http.server --directory docs
```

Then open http://localhost:8000. Opening `index.html` as a file will not work. After a change, raise the `v=` number throughout `index.html` so browsers fetch the new files.

`docs/beta/` is the [beta site](https://oak9948.github.io/alpine-meadows-ski/beta/), a second copy of the game for trying a change before it goes live. Do not edit it by hand: build it with `python3 tools/beta.py origin/BRANCH "What to test"` and commit the result. It keeps its own settings, drawings and friend groups.

Every draw costs about the same however small the thing is, so put things together: `Parts.split` adds to one mesh for everything built, and every sign made with `board` and put under `signs.root` joins one mesh once you are 34 metres away. `t.costTest()` tells you if a change made the picture heavier.

| File in `docs/js/` | |
| --- | --- |
| `report.js`, `reportui.js` | Reads snow reports and sensors, and works out the state of the snow at every height |
| `terrain.js` | Ground, snow, rock and grooming. The game and the picture read the same data, so the rock you see is the rock you hit |
| `lips.js` | Cornices and wind lips, grown from the report |
| `forest.js`, `brush.js` | Trees and bushes: modelled up close, pictures of the same models further away |
| `physics.js`, `gear.js` | Skiing and falling, at 120 steps a second, with air resistance, ski friction and the push of loose snow, and skis and poles that come off |
| `skier.js`, `people.js` | The figure, and everyone else on the hill |
| `lines.js` | Typical waits at the lifts, and standing in line |
| `lifts.js`, `stations.js`, `village.js`, `landmarks.js`, `parks.js`, `parts.js` | Lifts and their stations, lodges, boulders, signs, towers and jumps |
| `signs.js`, `fences.js`, `winter.js` | Run signs and where they point; ropes, gates, banners and bamboo for the day, and how they go down; snow banks, icicles, wind socks, snow cats |
| `runs.js`, `map.js` | How runs and lifts connect, and the trail map |
| `dogs.js`, `dog.js`, `dogpack.js` | The menu and whose dog is whose; one dog's figure, gaits and behaviour; the backpack for small ones. Nothing of it is fetched until somebody picks a dog |
| `friends.js`, `link.js` | Skiing with friends: who is in the group, whose snow it is and where everybody is; how the browsers find each other |
| `sky.js`, `snowfx.js`, `audio.js`, `core.js` | Light and weather, tracks and spray, sound, shared code |
| `hills.js` | What the camera can see. Woods, towers and buildings behind a hill are not drawn |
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
await t.lineTest()       // typical waits on every kind of day, and standing in line at every lift
await t.queueBarrierTest() // observed barrier types and Lakeview's two-sided approaches
await t.skiTest()        // powder skis float more, and turn wider on hard snow
await t.postTest()       // every post of every station reaches the ground
await t.lipTest()        // cornices: size and side for four kinds of weather, clear of runs and chairs, every tall one can be dropped, drawn as it is hit
t.rockTest()             // skis over rock at speed: it must always be felt
t.crashTest()            // how far each fall slides
t.powderTest()           // how deep the skis ride at each speed
t.wellTest()             // into a tree well and out again
await t.parkTest()       // every jump, box and rail
await t.wristTest()      // no wrist bends or turns further, or faster, than a real one
await t.dogTest()        // a dog stays with you, off trees and out of the ground, sits, rides the chair and the pack
await t.friendsTest()    // four in a group and a fifth refused, late and lost messages, sharing a chair, leaving
await t.friendsTest({ over: ['board0'] })   // the same, by way of a real message board
await t.signTest()       // signs point down the right run; nothing floats, is buried or stands in the way; the same report, the same ropes
t.solidTest()            // trees, towers, boulders, signs, buildings
t.people('Weasel Run')   // nobody may vanish while you can see them
t.speed('Weasel Run')    // milliseconds per frame
t.paceTest()             // how many pictures a second on each screen, from 60 to 240 Hz displays
t.costTest()             // draws, triangles, passes and milliseconds for a picture from three places; fails if they grow past the limits
r = await import('./test-reports.js')
r.check()                // thirteen ways of writing a snow report
r.groomingTest()         // historical strips, labels and the ungroomed runs
```

`tools/` holds the scripts that made the data. See [tools/README.md](tools/README.md).

## Credits and licences

- Terrain and laser survey: U.S. Geological Survey, public domain. Aerial photographs: USDA NAIP, public domain.
- `docs/data/mountain.json` is drawn partly from OpenStreetMap, © OpenStreetMap contributors, available under the [Open Database License](https://www.openstreetmap.org/copyright).
- Snow cover, ground colour and winter surroundings: contains modified Copernicus Sentinel data 2017 to 2026.
- Snow depth: USDA Natural Resources Conservation Service. Weather: [Open-Meteo](https://open-meteo.com/) (CC BY 4.0).
- Lift waits: the public feed of Palisades Tahoe. Typical waits were fitted to readings of it kept by [Ski Run Scraper](https://github.com/jacobschulman/ski-run-scraper).
- Distant heights: [Mapzen terrain tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).
- Online play uses [Trystero](https://github.com/dmotz/trystero) (MIT), which meets through public MQTT brokers and Nostr relays.
- Drawn with [Three.js](https://threejs.org/). Lettering is [Overpass](https://overpassfont.org/).
- Every model, texture and sound was made for this game.
