# Warren, NSW

Leave Wingfield through the south gate and follow the sign past the spray pad. Stay on the gravel as it bends east. The seal connects to the Oxley Highway. Follow Coonamble Road and turn right onto Burton Street to cross the Macquarie. Dubbo Street is the first roundabout.

![The Burton Street approach to Dubbo Street in the game](../docs/warren-burton.jpg)

## Scale and coverage

The farm link is about 3.8 km long. The town uses one game metre per mapped metre. Coordinates are projected into MGA Zone 55 (GDA2020, EPSG 7855) with the Dubbo Street roundabout as the local origin. East is positive x and south is positive z. The playable extract extends 3,820 m west, 2,450 m east, 2,620 m north and 2,550 m south of the roundabout.

![Buildings and roads around the town centre](../docs/warren-centre.jpg)

The road centre lines, river bends and building outlines are map data. Road widths, bridge grades, vegetation, shopfronts, roof forms and many heights are estimates. The terrain is flat outside the farm and bridge approaches. The buildings are exterior models. Some sheds and newer buildings may be absent from the source maps. The game uses its own models, textures and signs.

![Macquarie River, the racecourse and Warren from above](../docs/warren-river.jpg)

## Data and credits

- [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) supplied the streets, rail alignments, waterways, land use, recreation areas and 117 building polygons. The projected and clipped database in [streets.mjs](streets.mjs) is available under the [Open Database License 1.0](ODbL-1.0.txt). The extract covers Warren and its approaches from the [OSM map API](https://api.openstreetmap.org/api/0.6/map?bbox=147.765,-31.773,147.907,-31.624). Paths are distinct from motor roads. Private driveway service ways are excluded.
- [Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints) supplied 1,145 additional outlines and height estimates in [footprints.mjs](footprints.mjs), under [CDLA Permissive 2.0](CDLA-Permissive-2.0.txt). The source is Australia quadkey 311212232. The extract excludes tiny polygons and prioritises mapped buildings where the footprints overlap.
- Visual reference for the junction came from the May 2025 [Google Street View on Burton Street](https://www.google.com/maps/@-31.699931,147.8364533,199a,75y,224.73h,90t/data=!3m7!1e1!3m5!1sj9pifBMmHiZwyVXqajlI7w!2e0!6shttps:%2F%2Fstreetviewpixels-pa.clients6.google.com%2Fv1%2Fthumbnail%3Fcb_client%3Dmaps_sv.tactile%26w%3D900%26h%3D600%26pitch%3D0%26panoid%3Dj9pifBMmHiZwyVXqajlI7w%26yaw%3D224.73337814733173!7i16384!8i8192?entry=ttu&g_ep=EgoyMDI2MTIxNi4wIKXMDSoASAFQAw%3D%3D) and the [Warren Shire Village Plan](https://www.warren.nsw.gov.au/development/1.%20Village%20Plan%20Warren%20FINAL%20May%202018.pdf). No Street View imagery is bundled or requested at runtime.

## Checks

Run `node tools/check-warren-map.mjs` to sample the road centre lines at two-metre intervals, verify the connection to the farm and check the bridge gradients.

Serve the checkout on port 3000 and run `node tools/check-warren.cjs` and `node tools/check-warren.cjs --mobile`. The tests use Chromium and the game's ute physics. They follow the road from the end of the scan to Burton Street, drive the Dubbo Street, Hale Street, Thornton Avenue and Readford Street circuit, then drive back to Wingfield. The mobile test uses touch emulation with analogue steering. Neither run contacts a public multiplayer room.
