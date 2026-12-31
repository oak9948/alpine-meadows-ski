# Alpine Meadows ski simulation

Ski the Alpine side of Palisades Tahoe in your browser: laser-surveyed terrain, 111,000 real trees, 12 lifts and 109 named runs.

**Play it: https://oak9948.github.io/alpine-meadows-ski/**

![Skiing down Alpine Bowl toward Scott Peak, with Lake Tahoe behind](docs/preview.jpg)

An unofficial fan game, not connected with Palisades Tahoe. Inspired by Nick Atkins' [Palisades Tahoe Ski Simulation](https://palisades.slippytoad.com/).

## Playing

Pick a chair, then a run from the board at the top. An arrow leads you to it. Ski to any lift and stop to ride back up.

| Key | |
| --- | --- |
| ← → | Carve |
| ↑ | Push off, then tuck |
| ↓ | Brake; hold from a standstill to back up |
| Space | Jump (hold for more) |
| 1, 2 | Chase view, goggle view |
| G | Wipe your goggles |
| T | Trail map, with a search box |
| L | Run names on or off |
| R, Esc | Restart, pause |

On a phone, drag to steer. A gamepad works too.

Rocks are solid. At any speed they will throw you, and so will trees, towers, boulders and buildings.

## Where the mountain comes from

| | Source |
| --- | --- |
| Ground | USGS 3DEP one-metre elevation model, checked against the 2022 laser survey (middle error 7 cm) |
| Trees | Found one by one in the same laser survey, each at its real place, height and width |
| Lifts | Tower positions from OpenStreetMap, tower heights from the laser points |
| Run names and ratings | The resort's own list and trail maps |
| Run lines | OpenStreetMap, and the survey drawing in the resort's 2015 master plan |
| Lodges and buildings | OpenStreetMap outlines, roof shapes from the laser points |
| Peaks and Lake Tahoe | Sentinel-2 satellite pictures from 17 March 2023, and Mapzen terrain tiles |

### What is not exact

- **Easy Return Road** is on the resort's list, but no map shows where it goes, so it is left out.
- These lines are placed by eye from the painted trail map: Chute That Seldom Slides, CK Bench, Grouse Saddle, Big Bend Keyhole, Sherwood Creek, Nottingham's Notch and Kangaroo Ridge.
- Snow depth, moguls and which rocks show through are estimated. They change from week to week on the real hill.

If you ski here and something is in the wrong place, please open an issue.

## The code

`docs/` is the whole game: static files and no build step.

```
python3 -m http.server --directory docs
```

Then open http://localhost:8000. Opening `index.html` as a file will not work.

| File in `docs/js/` | |
| --- | --- |
| `terrain.js` | Height field, snow, rock and grooming. The game and the picture read the same data, so the rock you see is the rock you hit |
| `forest.js` | Trees: modelled up close, pictures of the same models further away |
| `physics.js` | Skiing, at 120 steps a second |
| `skier.js`, `people.js` | The figure, and everyone else on the hill |
| `lifts.js`, `village.js`, `parts.js` | Lifts, lodges, signs and boulders |
| `runs.js`, `map.js` | How runs and lifts connect, and the trail map |
| `sky.js`, `snowfx.js`, `audio.js`, `core.js` | Light and weather, tracks and spray, sound, shared code |
| `main.js` | Screens, camera and controls |

Tests run in the browser console:

```js
t = await import('./test.js')
t.all()                  // an autopilot skis every run
t.rockTest()             // skis into rock at speed
t.solidTest()            // trees, towers, boulders, signs, buildings
t.people('Weasel Run')   // nobody may vanish while you can see them
t.speed('Weasel Run')    // milliseconds per frame
```

`tools/` holds the scripts that made the data. See [tools/README.md](tools/README.md).

## Credits and licences

- Terrain and laser survey: U.S. Geological Survey, public domain.
- `docs/data/mountain.json` is drawn partly from OpenStreetMap, © OpenStreetMap contributors, available under the [Open Database License](https://www.openstreetmap.org/copyright).
- Winter surroundings: contains modified Copernicus Sentinel data 2023.
- Distant heights: [Mapzen terrain tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).
- Drawn with [Three.js](https://threejs.org/). Lettering is [Overpass](https://overpassfont.org/).
- Every model, texture and sound was made for this game.
