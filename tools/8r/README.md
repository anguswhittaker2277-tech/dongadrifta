# John Deere 8R 410

The game loads `8r-410-v1.glb` through `tractor-8r.mjs`. The model is drawn
from the supplied photo of an 8R 410 on duals. The hidden sides, cab, lamp
optics and linkage are estimates. The GLB contains geometry and vertex
colours, with no embedded reference images or third-party vehicle model.

The origin is on the ground under the rear axle, +Z forward and +X to the
driver's left. The wheelbase is 3.1 m to match `SPECS.tractor`. The front
tyre radius is 0.78 m and the rear tyre radius is 1 m. The loader reuses one
mesh per tyre size and mirrors the right wheels. The front guards turn with
the steering pivots. The door and steering wheel have local pivot origins.
The game supplies the drawbar, the tank and the monitor face.

## Rebuild from the repository root

Use Python with NumPy, SciPy, matplotlib, shapely, mapbox_earcut and embreex.
The lettering uses DejaVu Sans Bold. The existing packer in `tools/ute`
uses @gltf-transform/{core,extensions,functions} v4, meshoptimizer and sharp.

```sh
python3 tools/8r/make.py /tmp/8r.glb
node tools/ute/pack.mjs /tmp/8r.glb 8r-410-v1.glb
```

The radiator, lens and reflected highlights share the same curved surface
in `wrap()`. When moving the lamp clusters, update the beam origins in
`tractor-8r.mjs` as well. The high lamps take over with the BIG N tank fitted.

## Check in the game

Serve the repository on port 3000. With Playwright installed, run
`node tools/check-vehicles.cjs` and `node tools/check-implements.cjs`.
Append `--mobile` to each command for the touch-control checks. For visual
review, find the 8R 410 at the machinery shed, then cycle
through the chase and cab views. Fit the tank in the east machinery lot
and check that the front weights return when you drop it.
