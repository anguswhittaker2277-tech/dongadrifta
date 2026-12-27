# John Deere 8R 410

The game loads `8r-410-v2.glb` through `tractor-8r.mjs`. The model is drawn
from the supplied photo of an 8R 410 on duals. The hidden sides, cab, lamp
optics and linkage are estimates. The GLB contains geometry and vertex
colours, with no embedded reference images or third-party vehicle model.

The origin is on the ground under the rear axle, +Z forward and +X to the
driver's left. The wheelbase is 3.1 m to match `SPECS.tractor`. The front
tyre radius is 0.78 m and the rear tyre radius is 1 m. The loader reuses one
mesh per tyre size and mirrors the right wheels. The front guards turn with
the steering pivots. The door and steering wheel have local pivot origins.
The game supplies the drawbar, the tank and the monitor face.

## Rear lamps

![8R rear view and a close-up with the brake applied](rear-lamps.png)

These are software renders of the packed mesh in daylight and under braking.
The fender profiles and lenses in `rear_lights()` are based on
[Deere's rear view](https://www.deere.ca/assets/images/region-4/products/tractors/row-crop-tractors/8r-8rt-row-crop-tractors/8r-410/8R_410_Rear_Studio_Graphic_1024x576_large_1096c1de97a3e80ce4aa41b281eb1ca780899a32.jpg) and
[a dual-wheel 8R 410](https://tractorzoom.com/equipment/2022-john-deere-8r-410-7497e625-289a-4de8-bf4e-52c4bcdb415f).
Only the lower red guides use the `taillamp` material. The amber inserts and
reflectors stay separate. The two rear work lights follow the headlights.
The tractor uses the existing pedal, handbrake, speed and throttle inputs
for local and remote drivers.

## Rebuild from the repository root

Use Python with NumPy, SciPy, matplotlib, shapely, mapbox_earcut and embreex.
The lettering uses DejaVu Sans Bold. The existing packer in `tools/ute`
uses @gltf-transform/{core,extensions,functions} v4, meshoptimizer and sharp.

```sh
python3 tools/8r/make.py /tmp/8r.glb
node tools/ute/pack.mjs /tmp/8r.glb 8r-410-v2.glb
```

The v2 asset was repacked from the v1 mesh with the new rear geometry.
A full rebuild from source also bakes ambient occlusion again. Expect some
differences in shading, edge bevels, triangulation and compressed size.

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
