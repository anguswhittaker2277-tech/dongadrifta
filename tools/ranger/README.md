# Polaris Ranger

The game loads `ranger-v1.glb`. The source scan in `buggy-v2.glb` stays in the
repository so the model can be rebuilt offline. Both use the original in-game
wheelbase of 1.96 m, +X to the driver's left and +Z forward. The origin is on
the ground below the rear axle.

The outlines in `make.py` were traced by hand against the scan's elevations.
`scan.py` aligns the single scanned mesh and samples the colours in its photo
atlas onto the doors, bonnet, wheel arches and tray. The roof, cab, lamps,
running gear and other details are modelled from the visible parts and Ranger
photo references. The exact year and trim are estimates. The XP-style markings
follow those visible on the original. There are no third-party model files
or photo textures in the output.

## Rebuild from the repository root

Use Python with numpy, scipy, Pillow, matplotlib, shapely, mapbox_earcut and
embreex. The packer in `tools/ute` uses @gltf-transform/core, extensions and
functions (v4), meshoptimizer and sharp.

```sh
python3 tools/ranger/make.py /tmp/ranger.glb
node tools/ute/pack.mjs /tmp/ranger.glb ranger-v1.glb
```

The build uses the ute modelling kit and its ambient occlusion bake.
It writes the body, two rear-hinged half-doors, steering wheel and one
reusable road wheel as separate nodes. The game mirrors and reuses the
wheel at the existing steering and suspension pivots. Keep `BUGGY_META` in
`index.html` aligned with those centres and with the midpoint of the lamps.
Bump the GLB filename in the loader when publishing a replacement.

## In-game checks

Serve the repository on port 3000, then run `node tools/check-vehicles.cjs`
and `node tools/check-vehicles.cjs --mobile` with Playwright installed.
The tests check the loaded wheels and steering, roof coverage, screen
transparency, doors, lighting in different conditions and damage recovery.
