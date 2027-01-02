# How the data was made

Python 3 with numpy, scipy, Pillow, scikit-image, laspy, rasterio, tifffile, PyMuPDF and fast_simplification. Set `WORK` to a folder for downloads and in-between files (about 9 GB). Run `geo`, `bake` and `far` from there, and `snow` from `$WORK/snow`. These are the working scripts, kept as they were used: some expect files with the names the earlier ones wrote.

World units are metres: x = (longitude + 120.2375) × 86435, east; z = (39.1545 − latitude) × 111018, south.

1. **`geo/`** fetches the raw material.
   - `dl.py` downloads the one-metre elevation tiles and `stitch.py` joins them. Ask the USGS server for `adjustAspectRatio=false`; without it, tiles come back stretched.
   - `ept_index.py`, `pts.py` and `pts_s.py` read the 2022 laser survey. `trees.py` finds the treetops in it.
   - `warp.py` and `chains.py` fit the survey drawing in the 2015 master plan to the ground and trace its run lines.
2. **`bake/`** makes the ski area.
   - `runs.py` is the list of runs: official name, rating, grooming, and where each line came from.
   - `lifts.py` measures tower heights. `terrain.py` adds snow, grooming and moguls.
   - `final.py OUT` threads ungroomed runs between trees and rock, then writes the files in `docs/data/`. `pack.py` is the compression it uses.
3. **`far/`** makes everything beyond the boundary, from satellite pictures and terrain tiles.
4. **`snow/`** works out how much snow it takes to hide each patch of the hill.
   - `stac.py` lists every Sentinel-2 pass and `scl.py` keeps the ones that are clear over the ski area. `sensors.py` gets the snow depth measured each day. `pick.py` chooses 248 passes at every depth and `get.py` downloads them.
   - `cover.py` and `need1.py` turn those into a curve for every ten metres: how much ground still shows at each depth. `needmap.py` adds the shape of the ground from the laser at 1.5 metres, and `needmap2.py` scales it to agree with the satellites and tests it on passes that were held back.
   - `drift.py` finds where snow lasts longest. `surface.py` makes the snow surface for a thin and a deep winter. `brush.py` finds bushes and little trees.
   - `groomdays.py`, `groomget.py`, `groomlit.py` and `groomsat.py` measure where the cats drive, from 88 passes in dry spells. `groom.py OUT` turns that and the run lines into strips of five-metre passes: it writes `mask.bin` and moves the lines in `mountain.json`. Run it last.
   - `lipbreak.py`, `liplines.py` and `lips.py OUT` find the crests where wind lips can hang, join them into lines and write `lips.bin`: how far the ground drops beyond each point, and the tallest lip that may stand there.
   - `needpack.py` and the `p_*.py` files write `need.webp`, `mask.bin`, `lift.bin`, `ground.webp`, `brush.bin`, `midthin.webp` and `farthin.webp`. `far2.py` gets the thin-snow picture of the surroundings.
5. **`tex/`** paints the textures: `snow.py` (chop, crumb, wind, worn), `rock.py` (rock, soil), `bough.py` (fir, pine) with `join.py`, and `bark.py OUT`. `ship.py` saves the snow and rock ones.
6. **`body/bake.py OUT`** sculpts the skier.
7. **`dog/bake.py OUT [breed ...]`** sculpts the dogs: one anatomy, eight breeds and Rooster, each with its own build and hair. Tofu is a cat sculpted from the same distance-field and skeletal pipeline. Run `python tools/dog/bake.py docs/data tofu` to rebuild only her model. The game has no Bernese or dachshund any more; their numbers are still here, so leave them out when you bake for `docs/data/`.
