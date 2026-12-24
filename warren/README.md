# Warren, NSW

Leave Wingfield through the south gate and follow the sign past the spray pad. Stay on the gravel as it bends east. The seal connects to the Oxley Highway. Uncle Clarrie's is on the left as you approach Johns Avenue on Coonamble Road. Look for the blue dot on the map. Continue past the servo and turn right onto Burton Street to cross the Macquarie. Dubbo Street is the first roundabout.

![The Burton Street approach to Dubbo Street in the game](../docs/warren-burton.jpg)

## Uncle Clarrie's

![Uncle Clarrie's on the way into Warren](../docs/warren-servo.jpg)

Both driveways and the lane under the canopy are open. In the game a hard collision, a weapon hit on the forecourt props or a nearby blast can trigger an explosion. The canopy and pumps disappear, leaving a burnt forecourt. The shop stays standing. The wreck lasts until the world resets. In multiplayer, players joining later see the wreck without replaying the explosion.

![The in-game forecourt blast at sunset](../docs/warren-blast.jpg)

## Scale and coverage

The farm link is 2.38 km long, down from about 3.8 km. The town uses one game metre per mapped metre. Coordinates are projected into MGA Zone 55 (GDA2020, EPSG 7855) with the Dubbo Street roundabout as the local origin. East is positive x and south is positive z. The playable extract extends 3,820 m west, 2,450 m east, 2,620 m north and 2,550 m south of the roundabout.

![Buildings and roads around the town centre](../docs/warren-centre.jpg)

The road centre lines, river bends and building outlines are map data. The town centre follows the shire's 2023 streetscape plan: the roundabout and its islands, the zebra crossings, the kerb build-outs and street trees, and the 60° bays that cars reverse into along both sides of Dubbo Street. Traffic lanes there are 3.35 m wide. Other streets in town are 11.7 m from kerb to kerb, which is an estimate. So are the bridge grades, vegetation, roof forms and many heights. The terrain is flat outside the farm and bridge approaches.

Forty-four outlines that sat on a road or its verge stand a few metres further back, and two that blocked a lane are left out. Shops carry generic or heritage names, and private houses are made up. The parked utes, wagons and sedans are static scenery with collision boxes. The buildings are exterior models. Some sheds and newer buildings may be absent from the source maps. The game uses its own models, textures and signs.

![BMW between the angled parking bays on Dubbo Street](../docs/warren-parking.jpg)

![Macquarie River, the racecourse and Warren from above](../docs/warren-river.jpg)

## How it is built

| File | What it makes |
| --- | --- |
| `town.mjs` | Puts the town together and handles lighting and distance |
| `tiles.mjs`, `kit.mjs` | Wall, roof and ground textures, building parts and lettering |
| `ground.mjs` | Roads, kerbs, footpaths, paint and the bridge approaches |
| `main-street.mjs`, `houses.mjs`, `landmarks.mjs` | Shops, homes and sheds, churches, parks and town entries |
| `verges.mjs`, `scenery.mjs`, `signs.mjs` | Trees, poles and wires, plants, road signs, the yards behind the shops |

The people who live here are in [townsfolk.mjs](../townsfolk.mjs).

Every random choice comes from one seeded generator, so all players see the same houses, fences and parked cars. Don't use `Math.random` in these files.

Browsers keep the files for up to ten minutes. After changing one, raise the `?v=` number on every Warren import, in `index.html` as well as here, so nobody loads half of an old town. `streets.mjs` and `footprints.mjs` have no number because they haven't changed.

## Data and credits

- [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) supplied the streets, rail alignments, waterways, land use, recreation areas and 117 building polygons. The projected and clipped database in [streets.mjs](streets.mjs) is available under the [Open Database License 1.0](ODbL-1.0.txt). The extract covers Warren and its approaches from the [OSM map API](https://api.openstreetmap.org/api/0.6/map?bbox=147.765,-31.773,147.907,-31.624). Paths are distinct from motor roads. Private driveway service ways are excluded.
- [Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints) supplied 1,145 additional outlines and height estimates in [footprints.mjs](footprints.mjs), under [CDLA Permissive 2.0](CDLA-Permissive-2.0.txt). The source is Australia quadkey 311212232. The extract excludes tiny polygons and prioritises mapped buildings where the footprints overlap.
- Visual reference for the junction came from the May 2025 [Google Street View on Burton Street](https://www.google.com/maps/@-31.699931,147.8364533,199a,75y,224.73h,90t/data=!3m7!1e1!3m5!1sj9pifBMmHiZwyVXqajlI7w!2e0!6shttps:%2F%2Fstreetviewpixels-pa.clients6.google.com%2Fv1%2Fthumbnail%3Fcb_client%3Dmaps_sv.tactile%26w%3D900%26h%3D600%26pitch%3D0%26panoid%3Dj9pifBMmHiZwyVXqajlI7w%26yaw%3D224.73337814733173!7i16384!8i8192?entry=ttu&g_ep=EgoyMDI2MTIxNi4wIKXMDSoASAFQAw%3D%3D) and the [Warren Shire Village Plan](https://www.warren.nsw.gov.au/development/1.%20Village%20Plan%20Warren%20FINAL%20May%202018.pdf). The layout and finishes at the servo were estimated from the [May 2025 view on the Oxley Highway](https://www.google.com/maps/@-31.6966053,147.8401658,199a,85y,100h,90t/data=!3m7!1e1!3m5!1sFlO4tu9r1wLGtokBRazCMg!2e0!6shttps:%2F%2Fstreetviewpixels-pa.clients6.google.com%2Fv1%2Fthumbnail%3Fcb_client%3Dmaps_sv.tactile%26w%3D900%26h%3D600%26pitch%3D0%26panoid%3DFlO4tu9r1wLGtokBRazCMg%26yaw%3D100!7i16384!8i8192?entry=ttu&g_ep=EgoyMDI2MTIxNi4wIKXMDSoASAFQAw%3D%3D). No Street View imagery is bundled or requested at runtime.
- The streets in the centre were laid out from the shire's [July 2023 streetscape plan](https://www.warren.nsw.gov.au/230731_5188_July%2023_Masterplan%20v4-compressed.pdf). Shopfronts, churches and landmarks were modelled by eye from street photographs on [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Warren,_New_South_Wales). None of those drawings or photographs are bundled.

## Checks

Run `node tools/check-warren-map.mjs` to sample the road centre lines at two-metre intervals, verify the connection to the farm and check the bridge gradients.

Serve the checkout on port 3000 and run `node tools/check-warren.cjs` and `node tools/check-warren.cjs --mobile`. The tests use Chromium and the game's ute physics. They look along every lane for anything solid standing in it, follow the road from the end of the scan to Burton Street, drive the Dubbo Street, Hale Street, Thornton Avenue and Readford Street circuit, then drive back to Wingfield. The mobile test uses touch emulation with analogue steering. Neither run contacts a public multiplayer room.

`node tools/check-warren-people.cjs` checks the people: that everyone's home and nobody's stuck in a wall, that you can talk to them, all four jobs from start to finish, the police, and that nobody walks on the road.
