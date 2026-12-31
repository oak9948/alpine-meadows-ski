# Alpine Meadows ski simulation

Play it: https://oak9948.github.io/alpine-meadows-ski/

`docs/` is the whole game: static files, no build step. Serve it with `python3 -m http.server --directory docs` and open it (opening index.html as a file will not work).

- `js/terrain.js` height field, snow shader; `js/world.js` trees, lifts, lodges, signs, skies; `js/physics.js` skiing at 120 Hz; `js/skier.js` skier, spray, tracks; `js/map.js` trail map; `js/main.js` game loop and screens.
- `test.js` autopilot: in the console, `(await import('./test.js')).all()`.
- `tools/prep.py <raw> docs/data` rebakes the data from a USGS 3DEP tile, USGS imagery, OpenStreetMap JSON and Terrarium tiles (raw downloads not kept here).

Data: USGS (public domain), OpenStreetMap contributors (ODbL), Mapzen terrain tiles. Run names appear only where OpenStreetMap has them.
