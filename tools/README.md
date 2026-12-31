# How the data was made

Python 3 with numpy, scipy, Pillow, scikit-image, laspy, rasterio, tifffile, PyMuPDF and fast_simplification. Set `WORK` to a folder for downloads and in-between files (about 6 GB), and run everything from there.

World units are metres: x = (longitude + 120.2375) × 86435, east; z = (39.1545 − latitude) × 111018, south.

1. **`geo/`** fetches the raw material.
   - `dl.py` downloads the one-metre elevation tiles and `stitch.py` joins them. Ask the USGS server for `adjustAspectRatio=false`; without it, tiles come back stretched.
   - `ept_index.py`, `pts.py` and `pts_s.py` read the 2022 laser survey. `trees.py` finds the treetops in it.
   - `warp.py` and `chains.py` fit the survey drawing in the 2015 master plan to the ground and trace its run lines.
2. **`bake/`** makes the ski area.
   - `runs.py` is the list of runs: official name, rating, grooming, and where each line came from.
   - `lifts.py` measures tower heights. `terrain.py` adds snow, grooming, moguls and rock.
   - `final.py OUT` threads ungroomed runs between trees and rock, then writes the files in `docs/data/`. `pack.py` is the compression it uses.
3. **`far/`** makes everything beyond the boundary, from satellite pictures and terrain tiles.
4. **`tex/bake.py OUT snow`**, then `rock` and `bough`, paints the textures.
5. **`body/bake.py OUT`** sculpts the skier.
