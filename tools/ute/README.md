# Madman's ute

`ute-v2.glb` in the repo root is Madman's ute. These scripts build it from the owner's 3D scan of the real one: the panels,
doors and windows are cut out of a smooth skin fitted through the scan, and the lights, bull bar, inside, tray and wheels are
built to the scan's measurements. So it has the real one's shape without the scan's holes, blur and ragged edges. Nothing is
cut out of a photo or taken from another model, and the number plate is made up.

## Rebuild

```sh
cd tools/ute
python3 make.py raw.glb                    # needs numpy, scipy, shapely, mapbox_earcut, opencv-python, embreex and Pillow
node pack.mjs raw.glb ../../ute-v2.glb     # needs @gltf-transform/{core,extensions,functions}@4, meshoptimizer, sharp
python3 poke.py                            # does anything in the cab stick out through the panels or the glass?
```

It takes about ten seconds and comes out the same every time. The lettering is drawn with Inter from
`/usr/share/fonts/opentype/inter` (`fonts-inter` on Debian and Ubuntu). When the file changes, change its name or put a new `?v=`
on it in the ute’s `buildRoadModel` call in `index.html`, or browsers that have the old one keep using it for a while.

## What's in here

| File | What it's for |
| --- | --- |
| `shell.npz` | The skin, measured off the scan: how far out it is from a line down the middle, every 2 cm along and every degree round |
| `bonnet.npz` | The same for the front of the bonnet, as heights |
| `skin.py` | Turns those into a surface. A place on it is how far along the ute, and the angle round it |
| `trace.py` | The lines the panels are cut on, traced off the scan: door gaps, windows, headlights, guards |
| `body.py` | Roof, bonnet, guards, doors, windows and what's behind the gaps |
| `cab.py` | Windscreen, wipers, back wall, sills, handles, mirrors, wheel arches and underneath |
| `nose.py` | Headlights, grille, bull bar, spotlights, side steps and snorkel |
| `inside.py` | Seats, dash, steering wheel, roof lining and door cards |
| `tray.py` | The tray, the frame and sign behind the cab, compressor, toolbox, tail-lights, mud flaps and tow bar |
| `wheel.py` | One wheel and tyre. The game uses it four times |
| `atlas.py` | The only picture on it: lamps, number plates, stickers, the sign and the tray's floor, all drawn here |
| `light.py` | How much sky each corner can see, worked out by casting rays, so gaps and arches go dark |
| `lib.py`, `glb.py` | The kit the parts are made with, and what writes the file |
| `make.py`, `pack.mjs` | Puts it all together, and packs it for the web |

## What the game expects

It's in metres. The ground is at y = 0 with the rear axle over the origin, +z is forward and +x is the left-hand side.

- `body`, and `door_FL`, `door_FR`, `door_RL` and `door_RR`, each with its origin on its hinge
- `box`: the toolbox. It comes off when there's a wedding cake to carry, and the tray's floor is lit so there's no black patch where it was
- `steer`: the steering wheel, its origin on the column. The column's direction is written in `buildRoadModel`, so if `make.py` prints a new one, change it there
- `wheel`: its origin on the hub and its face toward +x. The right-hand ones are mirrored in the game
- Materials are found by name: `paint`, `trim`, `alloy`, `chrome`, `decal` and `glass`. The colours are on the corners, and `glass` uses their alpha: darker for windows, nearly clear for lamps
