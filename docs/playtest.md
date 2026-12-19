# Donga Drifta playtest

I ranked these by how often players encounter them, how much they affect control or progress, and how strong the evidence is. This branch addresses items 1, 8 and 10. The remaining items are proposals for the existing yard, machinery and missions.

## Ranked opportunities

| Rank | Improvement | Evidence and player impact |
| --- | --- | --- |
| 1 | **Keep the world moving at low frame rates** | The old frame loop discarded time below 30 FPS. At 15 FPS, two seconds of throttle gave the tractor just one second of acceleration. This affected every drive, NPC and harvest. The patch splits long frames into two safe steps. |
| 2 | **Reduce the cost of wide field views** | A sample Normal view behind the picker drew about 1.47 million triangles in 1,232 calls on the phone profile. Profile the cost of distant crops, yard equipment and terrain separately. Extend the existing distance culling to the most expensive groups and measure frame times on a midrange phone. |
| 3 | **Show the next six rows from the picker** | The rear view hides the header. Use the existing cut cells in `CF.cut` to outline the working width, mark missed strips on the map and guide the next turn. Leave steering and harvest rules in the player's hands. |
| 4 | **Make small steering corrections easier** | In `carMotion`, a held key reaches full steering input in about 0.11 seconds. In the tractor, a thumb also controls speed on the same stick. Offer a precision setting for lining up rows, trailers and implements, with a gentle response near centre and full lock still available. |
| 5 | **Separate overlapping machinery markers** | In both starting views the BMW label obscured part of the neighbouring ute label. The small map also stacks distant machines on its rim. Prioritise the nearest usable vehicle, cluster distant badges and let players highlight one machine. |
| 6 | **Let pedestrians anticipate reversing machines** | `npcWalk` pushes people out of vehicle footprints and `npcThink` checks for impacts. Give ordinary walkers a short look ahead along the vehicle's path so they can wait before crossing. Keep the scripted chases intact. |
| 7 | **Make High graphics scale down gracefully** | Desktop defaults to a 2,048-pixel shadow map, multisampling and bloom. At device pixel ratio 1, the resolution controller has no room to step down. Test cheaper shadow and bloom settings under sustained load while preserving the player's explicit quality choice. |
| 8 | **Confirm the first cotton pass immediately** | After 12 of 2,640 cells were cut, the picker still displayed “0% picked”. Show “<1%” or metres picked, and distinguish running drums from cotton entering the basket. |
| 9 | **Recover NPC drivers sooner when blocked** | `npcDriveBack` has a reverse-and-retry manoeuvre. In `npcDriveAI`, free-driving modes mostly wait for a mode change. Check progress against the current goal and reuse recovery when a machine is pinned, excluding intentional stops and stunts. |
| 10 | **Clear held input when resetting** | Resetting just after releasing W gave a longer first drive than expected. `resetAll` clears the key set but its settling steps still read the previous keyboard axes. Clear those axes before parking the machines, then check that the tractor starts at rest after a reset during acceleration. |

## What changed

Each rendered frame advances the world up to three times (raised from two on 19 Dec). Each step is at most 1/30 second. This covers normal play down to 10 FPS without handing a large time step to collision detection. A frame longer than 250 ms uses a single capped step to avoid jumping ahead after a tab switch. There is no queued backlog. Intentional slow motion still scales the simulated interval.

Rendering, action prompts, the speed display, audio updates and multiplayer state publication use the final step. The extra simulation work can cost CPU time on slower machines. This fixes the pace of play and does not increase the number of frames a GPU can render.

## How I tested

I compared `f0853f4` with this branch in solo Chromium on Normal graphics, using a desktop keyboard at 1100 × 640 and Android touch emulation at 844 × 390 with a 2× device pixel ratio. The touch profile activated the game's phone path. I walked, used the game's instant-entry test hook, drove from reset, lowered the picker header and started the drums in the cotton field. I checked the rendered picker and yard views separately from the timing runs.

For the table, I supplied known frame intervals to the game loop, held forward for two seconds and measured straight-line displacement. I skipped drawing between samples so software rendering could not change the timing. For the keyboard run I let the game process key release for one frame before each reset and checked the starting speed. This isolates the timing change from the reset issue above.

| Input and build | 15 FPS | 20 FPS | 30 FPS | 60 FPS |
| --- | ---: | ---: | ---: | ---: |
| Touch, original | 0.78 m | 1.37 m | 3.02 m | 3.02 m |
| Touch, patched | 3.02 m | 3.02 m | 3.02 m | 3.02 m |
| Keyboard, original | 0.78 m | 1.37 m | 3.02 m | 3.02 m |
| Keyboard, patched | 3.02 m | 3.02 m | 3.02 m | 3.02 m |

The patch also passed steering and braking checks at 20 FPS on both profiles. The tractor stopped within the one-second braking window. In both picker runs, the header lowered, the drums spun up and 12 cells were cut. Reset returned the player to foot and cleared the cut cells.

## Weather and farming follow-up

- Use **Menu → Weather** to compare the same view at different times. Check the sky, paddocks, yard scan and machinery together. Try the work lights on foot and in the picker at night.
- Select **Storm** and wait for puddles. Check the reflections and rain streaks while turning and moving. Return to **Clear** and check that the rain stops before the soil dries.
- In the picker, start the drums, lower the header and drive into uncut cotton. The status should move from **Starting** to **Ready** to **Picking** as the header takes in plants. Hand picking and machine picking both show **<1%** after the first cell and reserve **100%** for an empty field.
- Hold forward and steer, reset and enter the tractor. It should start at rest.

## Repeating the checks

Serve the repository on port 3000 with `python3 -m http.server 3000`. With Node, Playwright and Chromium available, run `node tools/check-frame-timing.cjs`. Set `CHROMIUM_PATH` if using a system Chromium. The game needs its usual CDN access.

The timing check controls the clock in an isolated browser page. It exercises 60, 30, 24, 20 and 15 FPS, a 100 ms frame, a five-second pause and the following frame. It checks the Yard loop timer, NPC clock, step size, and the number of calls to draw and publish state. The latter calls are counted with stand-ins. The test never joins a live game.

Run `node tools/check-weather.cjs` and `node tools/check-weather.cjs --mobile` with the same server. These tests open the weather panel, select presets, check a storm at night, move the camera relative to the rain, test reduced motion and verify the stored choices. They also reset with the throttle and steering keys held.

Desktop Chromium and Android touch emulation covered driving and picking in Normal graphics. I also rendered the picker in a storm and at sunset in High graphics at 650 × 375 using software rendering. These are visual checks. Physical phones, sustained hardware performance, live multiplayer and a full playthrough of every mission remain unverified.
