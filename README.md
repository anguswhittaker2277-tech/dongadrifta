# Donga Drifta

**18+.** There's swearing, blood, booze, drugs and nudity (behind a few big pixels). Everybody in it is made up. The game says so the first time you open it on a device, and doesn't ask again.

Free roam around the Wingfield yard. [Play Donga Drifta on GitHub Pages](https://anguswhittaker2277-tech.github.io/dongadrifta/) or serve this directory with `python3 -m http.server 3000` and visit [localhost](http://localhost:3000/). The game serves its graphics libraries alongside the yard. If a map download stalls, the game retries the affected file twice. Choose **Try again** if the connection is still down when the retries finish.

## Things to do

Tap the **star** up the top (or **Menu → Things to do**) and pick a game. You're straight into it, in the right machine and at the right spot. Signs round the yard show where each one's played. Anything empty that's parked in the way goes back to its own spot, on everyone's screen.

| Game | What you do |
| --- | --- |
| **Skid attack** | One minute. Slide through the blue rings. The longer you keep the one skid going, the more each is worth. Straighten up to bank it: spin out or hit something and it's gone |
| **The big send** | Flat out at the big ramp. Hit the boost right on the yellow strip |
| **Trick jump** | Dirt bike, big ramp. Get a trick in and be done before you land |
| **Car crush** | One minute in the monster truck, with old wrecks to flatten |
| **Tin cans** | Forty-five seconds with the slug gun. Hits in a row are worth more. Leave the brown stubbies alone |
| **Backyard cricket** | Bat till you're out. The bin's the stumps |
| **Fishing** | The dam by the dongas. Cast, strike and reel it in without snapping the line |
| **Spot landing** | The paraglider's motor has cut out. Put it on the X |
| **Yard loop** and **Shed run** | Time trials on the ground and in the air. Your best lap goes round with you as a ghost, with the gap at every marker |
| **Darts** | Nine darts in the rec room |

Every game has three stars. The results say what the next one takes, and **Go again** (or **Space**) has you back at the start in a second. **Today's go** is a new target every day, the same one for everybody. Stars add up to a rank, from **Blow-in** to **Local legend**. With mates in the yard, their bests are beside yours and you hear about it when they beat you.

The board also has the **jobs** people have for you, 31 things **to try** that tick themselves off as you do them, and your **lap times** in every machine. **Show me** draws a blue line on the map to where something is.

Somebody new gets a card with a few games to pick from when they first wake up, then the first six things to try, one at a time. All of it can be shut. To see it again, add `?welcome=1` to the address. `?welcome=0` leaves it out.

Scores, stars and what's ticked off stay on your own device. [fun.mjs](fun.mjs) has the list, the stars and the ranks. [fun-games.mjs](fun-games.mjs) has the rules of the cricket, fishing and tin cans, [fun-props.mjs](fun-props.mjs) the signs, wrecks and gear, and [fun-ui.mjs](fun-ui.mjs) with [fun.css](fun.css) what the board and the cards look like.

## The story

Chapter one is **While the Boss Is Away**. You're **Dazza**, and the Boss has left you in charge. All you have to do is keep the place in one piece. Then somebody's in the diesel, the creek goes missing, and a bloke in a white suit turns up with a pen.

Your phone rings when there's a mission on. Head for the yellow letter on the map, or start it from **Things to do → Story**.

| Mission | For | What's going on |
| --- | --- | --- |
| **In One Piece** | The Boss | You're in charge, and somebody's in the diesel |
| **Piece of Cake** | Shaz | Run a wedding cake out to the bloke in the white suit. Slowly |
| **Night Shift** | Madman | Pig hunting in the wheat, off the back of his ute. Then the light lands on something that isn’t a pig |
| **Bird’s Eye** | Madman and Angus | Spy on Crispin’s lunch with the camera drone, then serve it from the crop duster, a course at a time. There’s nothing in the tank but pig shit |
| **Happy Hour** | Merv | Six blokes called Steve want to turn the Royal into a juice bar |
| **Home Brew** | Dima | His grandmother's mushroom soup. One bowl each, he said. Then the moon's got a hat on, a pig knows the way to town, and somebody's given the other pigs guns |
| **Valet Parking** | Madman | They've taken his ute. Take the monster truck |
| **Launch Day** | Robbo | They've come for the farm, and they're starting with the dunny |

Each one has three stars: one for getting it done and two for doing it well. If you stuff it up you go again from the last checkpoint, not from the start. **Skip** (or **Esc**) skips a scene, and what you wreck goes on the Boss's bill.

Had enough? **Give up** is in the **☰** menu, well away from the buttons you're playing with. So is stopping a game, a job in town or a lap.

Launch Day is played with a rocket launcher, off the roof of the dunny. Drag to aim and hold **FIRE** (on a computer, aim with the mouse and hold the left button). The rockets chase whatever's in the brackets, and one good hit can take out a whole bunch of golf buggies. Most of the big machines take more than one.

Night Shift starts on the back of Madman's ute with his nan's shotgun and a spotlight, after more pigs than he can run over. The big one's called Graham. Then White Suit's men turn up to burn the wheat. Fires and torches are the only light, so that's how you find them, and it's how they find you. Half the paddock's been stripped and the rest is still standing in one block, the way a header leaves it. Keep in the standing wheat and they won't see you till you're nearly on top of them. Harvest's on, so the header, the tractor and the chaser bin, the big mother bin, the field bins and the bags of grain are all still out there, and they're good to get behind. The Steves think so too: some of them hide behind them, some come round the side of you, some throw petrol bombs and one's got a road sign for a shield. Stand still and they'll get you.

They didn't have enough guns to go round, so they've each got something different: pistols, a revolver, a sawn-off, a pump shotgun, submachine guns, rifles and a nail gun. Whatever one of them drops is yours: walk over it. Tap the gun's name (or press G) to swap, and with three or more you get a list and everything slows down while you choose. Anything you've already got goes in your pockets as more bullets.

- You aim it yourself, and heads count for more. Only the rocket launcher finds its own way to anything. On a phone **FIRE** is the big one on the inside, with the roll (or jump) outside it, and you aim with the thumb that's on it. If it runs out of screen, leave it at the edge and the aim keeps going.
- A gun kicks, then comes straight back to where you were aiming.
- **Reload** (**R**) between lots. Shells and pies are on the ground where they dropped them. Walk over them to pick them up.
- **Roll** (**Space** while you're moving) gets you out of the way of whatever's coming.
- Walk up behind one who hasn't seen you to **knock him out**.
- The bar's how much wheat is left. Drop the ones with torches first. If too much of it burns, that's it.
- The last one's got a flamethrower and a suit that shot bounces off. The gas bottle on his back doesn't.

In Bird’s Eye you fly two things:

- **The drone**: the sticks fly it, like it does in the yard. Get a clear view for the photos, keep close enough to hear what Crispin’s telling them, and don’t hover about: they’re hitting golf balls out there, and it can only take four.
- **The crop duster**: the throttle looks after itself. Steer, **DIVE** and **CLIMB** with the stick, and hold **DUMP** (**Space**) to let some go. The ring on the ground is where it’ll land, and it goes red when that’s where you want it. Too high and it blows away. The tank’s only so big: run out, and you’ll be waiting while Angus stirs up some more.

In Home Brew you steer the pig with the stick (**A** and **D**) and **Jump** (**Space**) over what there's no way round. On the roundabout you get a minigun that never runs out: aim, hold **FIRE** and keep moving. A red ring on the ground is where something's about to land. The golf balls can be shot out of the air.

Simon, the young German who brings you vehicles when you ring him, turns up in five of them. He'll bring anything to anyone, and he never asks what for. That's how Madman's ute got to the golf resort.

Sometimes Dazza gets a choice of what to say. There are three.

It's for one player. If you're in the public yard it takes you out for the mission and puts you back after. If you're in a mate's yard, leave that first. Nothing else in the game waits on the story: it can all still be driven, flown and wrecked whenever you like.

On the cake run the potholes have a pink ring sprayed round them and a witch's hat in them. The blue line on the map shows you the way there.

[story.mjs](story.mjs) has the missions, the people and the saves, [story-acts.mjs](story-acts.mjs) what happens and what's said in each one, [story-night.mjs](story-night.mjs) Night Shift, with the pig hunt in [story-pigs.mjs](story-pigs.mjs), who shoots back in [story-guns.mjs](story-guns.mjs), what there is to hide behind and the way round it in [story-cover.mjs](story-cover.mjs) and the burning wheat in [story-fire.mjs](story-fire.mjs), [story-brew.mjs](story-brew.mjs) Home Brew, with what it looks like in [trip.mjs](trip.mjs), and [story-place.mjs](story-place.mjs) builds Dustwater Springs, the golf resort down the farm road. [story-eye.mjs](story-eye.mjs) is Bird’s Eye, with the lunch in [story-lunch.mjs](story-lunch.mjs), [story-paddock.mjs](story-paddock.mjs) says which wheat is still standing and which got burnt, [story-ship.mjs](story-ship.mjs) is the cruise ship the Boss rings from, and [story-kit.mjs](story-kit.mjs) is the radios, field glasses, umbrellas and so on that people hold. Stars and the bill are saved on your own device.

Whoever's talking in a scene is somewhere you can see them, on the phone or the radio included, and a caption top left says where you are. People's mouths move with what they say: [talk.mjs](talk.mjs) listens to the recording as it plays, and [tools/make-mouths.mjs](tools/make-mouths.mjs) is what gave everybody in `people-v1.bin` a jaw.

## Drive to Warren

Take the south gate past the spray pad and follow the Warren signs. The 2.38 km farm link meets the Oxley Highway. Look for Uncle Clarrie's on the left before Johns Avenue. Turn right onto Burton Street to cross the river and follow it to Dubbo Street. Open the map to see street names or zoom out for the whole route.

[Warren screenshots, coverage and data credits](warren/README.md) · [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · [Microsoft building footprints](https://github.com/microsoft/GlobalMLBuildingFootprints)

## Who lives in Warren

Walk up to somebody, or pull up beside them, and tap **Talk** (or press **E**).

| Who | Where | What they've got for you |
| --- | --- | --- |
| **Shaz** | Outside the bakery | **Pie run**: five hot pies, five hungry people. Pies cool with time and with every bump, but not while the police are after you. Or buy one: it fixes whatever's wrong with you |
| **Robbo** | The corner by the roundabout | **Burnout comp**: 45 seconds of skids round the roundabout. Drift mode comes on for it and goes back how you had it after |
| **Jaxon and Brayden**, the diesel thieves | Their caravan, at the south end of town | **Race them** round the block. What they've stolen off you is stacked by the van, so you can go and take it back |
| **Sgt Reid and Const. Nguyen** | The police station, at the east end of Dubbo Street | **Dare them to catch you** |
| **Merv** | The seat out the front of the Royal | He sees everything. Ask him what he's heard |
| **Nugget**, the urea truckie | Uncle Clarrie's | **Order a load of urea**. He drives it out to your grain shed, which takes about a minute |

Deb, Col, Thommo, Jodie, Wayne and Ness get about on the footpaths. They use the crossings, duck in and out of the shops, jump clear of cars and go in for the night. Knock somebody over and they get up again. Nobody dies and there's no blood.

**Things to do → Jobs** has your bests and puts you beside whoever you pick.

On a job, follow the **blue line** on the map. It keeps left, goes the right way round the roundabout and finds you a new way if you miss a turn. The yard loop has the same line from marker to marker. In the air an arrow over your head points straight there.

The police only care about what you do in town. Do a hundred past the station, hit somebody, ram their car, shoot, or do too many skids at the roundabout, and they come after you. Pull up with them behind you and you're booked, with a ticket that lists what you did. On a job, its panel shows how far back they are, and they don't end it. Get 230 metres ahead for a few seconds, get out of town, or stay ahead for a minute and 40 seconds, and you've lost them. They're slower on dirt.

With mates, the host runs the people, the race and the police, and everyone sees the same ones. Your jobs, bests, fines and stolen diesel stay on your own device.

[townsfolk.mjs](townsfolk.mjs) has who they are, what they say, where they walk and how the police drive. Far off, people are drawn with fewer triangles from `people-far-v1.bin`, made by [tools/make-people-far.mjs](tools/make-people-far.mjs).

## Controls

Tap the **hand** or **keyboard** icon beside the menu, or press **?** for help with the vehicle you're using. Tap **More** to see additional actions. Hold the button or its number key for continuous actions like extending a boom.

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Move or drive | WASD | Left stick, or steering buttons and pedals in a car |
| Look around | Click the yard, move the mouse, press Esc to release | Drag outside the controls |
| Interact or exit | E | Tap the action beside the vehicle |
| Change camera | Q in a vehicle | Camera icon |
| Open the map | N | Tap the minimap |
| Get a vehicle delivered | U | Phone icon |
| Tilly’s tricks | Y on foot | Tap the paw in the emote wheel |
| Throw the ball | Shift+N | Choose Fetch in the paw menu or Throw Tilly the ball in a vehicle |
| Open settings | P | Menu icon |
| Operate equipment | Arrow keys for the bucket or blade | Right stick |

On foot, use **Shift** to run, **Space** to jump, **Q** to punch and **X** to kick. **R** reloads when armed. Otherwise it asks before resetting the game. In a car, **Space** pulls the handbrake.

Choose **Menu → Driving** for touch steering, car slide and slide help. **Slide help** steers into a slide for you and catches it before it spins: **Loose** lets the back out a long way first, **Tidy** hardly at all. With it **Off**, the car can spin. Adjust look sensitivity in **Menu → Settings**. Steering and sensitivity are saved on this device.

In a solo yard, opening the main menu pauses play, including the clock on a job or time trial. A multiplayer yard stays live. Switching apps no longer resets a running yard. Reloading the page starts a new session. If your phone closed the page by itself, you come back to where you were instead: see [Phones that run out of memory](#phones-that-run-out-of-memory).

If you get stuck on foot, choose **Menu → Yard → Recover or reset → Return to start on foot**. You keep your jobs and leave the vehicles where you parked them. **Reset everything** still restarts the yard.

### Getting a vehicle delivered

Tap the **phone** up the top (or press **U**), pick anything in the yard, and a young German bloke called Simon brings it to you. He walks up to it if you can see it, drives it over from wherever it really is, by the road if you're in Warren or at Dustwater Springs, parks beside you, walks round and holds out the keys. The aircraft fly in and land. A trailer comes too, and so does whatever's hooked up behind a tractor, folded up for the road. If it's a wreck he fixes it first. The phone stays gold while he's coming, and the thing's name follows it on the screen. Tap the phone again to call it off. He'll tell you if you've walked off, if you're standing where he's trying to park, or if there's nowhere to put it.

Nobody else can pinch what he's brought you for the first few minutes. With mates online, one order at a time, and the host's device does the driving.

[delivery.mjs](delivery.mjs) has what he says, what he can bring, the list, how he lines up the last bit so it ends up beside you, and how the aircraft come in. The rest is under "GET IT DELIVERED" in `index.html`.

### Hands, seats and what people have on

[hands.mjs](hands.mjs) puts hands where they belong: on a wheel or a set of bars, round a tin, a gun or an axe, or flat on a boot lid that needs a shove. [seats.mjs](seats.mjs) has where each machine's wheel, levers, seat and floor are, and how anybody sits on a chair, a bench or a stool. [backpack.mjs](backpack.mjs) is the backpackers' packs, fitted to each of them by [tools/fit-packs.mjs](tools/fit-packs.mjs) (run it again if their builds in `NPC_LOOKS` change). Warren's shop doors and the rooms behind them are in [warren/doors.mjs](warren/doors.mjs). [tools/check-people.cjs](tools/check-people.cjs) looks over the lot.

## Wingfield fields

Tap the minimap and select **Fields** to open the north-up farm plan. Tap a paddock or use the arrows to see its number, ground cover, playable area and the hectares on the original plan. **Local map** returns to your previous zoom.

Wingfield is about one third of the real driving distances, with 14 paddocks covering roughly 144 playable hectares. Follow the two offset centre tracks and watch for numbered signs at the turn-ins. The smaller western fields wrap around the water storages. The yard and homestead stay on the eastern side. Open the rectangular minimap and zoom out to see the numbered paddocks. Choose **Fields** for the north-up plan. Harvest wheat in **Field 2** (gold) and pick cotton in **Fields 4, 6 and 8** (green). The crop follows the paddock boundaries with room to turn at the ends of the rows.

The field arrows point north, from the head ditches towards the tail drains. Look for the supply channels beside the centre tracks, the slide gates and the crossings at the entrances. The banks lift your wheels, water slows you down and implements stop working over the ditches. In cotton Fields 4, 6 and 8, black siphons arch over the bank into the one-metre furrows between raised rotorbucks.

### Route irrigation water

Open **Minimap → Fields**, pick a field, then choose **Irrigation**. You can also walk up to a slide gate or a siphon and use its action button. Choose **Irrigation** on foot to jump straight to that set.

1. The **850 ML** supply serves Fields 1–8. The **1,400 ML** supply serves Fields 9–14. Select a reservoir or the supply label to isolate or reopen a line. Both lines start on, with the field gates shut.
2. Choose **Half** or **Open** to fill a head ditch. Fields 1 and 5 have separate gates for their two runs. Opening several gates shares the flow on that supply. Closing a gate stops incoming water and lets the ditch drain.
3. In Fields **4, 6 and 8**, tap individual numbers, **Start set** for the 12 shown, or **Start all** for the field. The rows are numbered west to east. Use the slider, arrows or a tap across the field to find a set. Amber means primed and waiting. Blue means flowing. Each progress bar shows how far the water has reached.
4. Follow the blue lines on the plan and the count at the tail drain to time the changeover. **Stop set** and **Stop all** break the prime. Closing a gate alone leaves the siphons primed for when water returns. Wet soil dries gradually.

To start one by hand, open the gate and wait for water in the head ditch. Stand on the bank beside the pipe with both hands free and choose **Start siphon**. The farmer crouches, pumps twice and lowers the outlet between the rotorbucks. Water starts flowing when the pipe turns blue. Move away or choose **Cancel** before set-down to leave it off. Use **Stop siphon** to shut off a running pipe.

The field map keeps water moving while solo driving is paused. Settings and wet rows are saved on this device. In multiplayer, everyone works the host’s irrigation layout together. Leaving a shared yard restores the guest’s own settings. Timing and flow are scaled for gameplay and the reservoir sizes are labels, without a water balance or crop yield calculation.

## Harvesting wheat

Find the **EVION 450** pin on the southern headland of **Field 2**. The blue **Finch 38T** chaser bin and the silver field bin are beside it. The parked machines start lined up, so you can try the whole job on your own.

1. Choose **Start separator** and **Lower header**. Drive forward through the wheat. The VARIO 620 cuts a 6.2 m pass at up to 10 km/h. Use the header camera to follow the edge of the last cut.
2. Return to the blue bin or have a mate tow it alongside on your left. Choose **Pipe out**, then **Unload**. Check the pipe camera and the **Finch lined up** message. Use **More** if a control is tucked away.
3. Reverse the 8R or 9RX up to the eye on the Finch and **Hook up**. Choose **Auger out**, line up over the silver field bin, then **Unload Finch**. The display tracks tonnes stored.
4. For a deliberate spill, keep unloading as you pull away or run an auger over bare ground. **Off target** warns you before grain falls. Spilled wheat comes out of the load and builds a pile where it lands. **Stop unloading** shuts the flow off.
5. Clear the field and empty the combine to unlock **Next crop**. It regrows the wheat and keeps the haul and storage totals. Raise the table and stop the separator for 30 km/h road travel.

The EVION holds 8,000 L and unloads at 90 L/s. The game treats wheat as 760 kg/m³, so the 38 tonne Finch carries 50,000 L. Each cut cell yields three litres once per crop.

### Walkabout MotherBin 6000

The long blue and white **Walkabout** is parked along the edge of the wheat, just west of the silver field bin. Back up to the drawbar at the east end. With the tarp open, unload the EVION or Finch into the hopper anywhere along its length. You can leave the bin parked while filling. A closed tarp or full hopper means spilled grain.

To deliver the load, hitch a tractor and choose **Auger out**. The rear camera follows the spout. When you see **Field bin lined up**, choose **Unload Walkabout**. The bin holds 220,000 L and unloads at 4,000 L/s. Use **Stop unloading** before moving away.

### John Deere Model A

Look for **John Deere A** by the Walkabout. It’s the small 34 hp tractor with the paired front wheels. Try the seat view or pull the Roadking dragbucket after rain.

For a challenge, hook the Model A to the Walkabout and floor it. The front wheels lift as the bin starts moving. **Ease off to steer**, then feather the throttle through the turn. More grain makes it slower to get moving and harder to turn. The 8R and 9RX can tow the same bin without lifting.

## Tractor implements

Take the **tractor** or **9RX** across the road from the machinery shed to the east lot. Starting at the red shipping container, you’ll find the yellow disc plough, the folded Speedtiller, the green Rhino deep ripper and the lime Roadking dragbucket in that order. Across the lot by the far road, look for the white BIG N tank, the grey gas rig and the green John Deere planter with eight yellow seed boxes. Switch to the rear camera with **Q** or the camera button to line up the drawbar.

1. Reverse slowly towards the eye and choose **Hook up**. With the Speedtiller, stop and **Unfold** before lowering.
2. **Lower** the implement and drive forward. The tractor slows to working speed. Each tool counts the ground it covers once, including when you overlap a pass.
3. **Raise** at the headland. Reversing also lifts the tool. Stop to **Unhook** under **More**. Fold the tiller before you transport it.

| Implement | Width | Working speed | Finish on the ground |
| --- | --- | --- | --- |
| Green Speedtiller | 9 m | 14 km/h | Three rolling baskets press fine crosswise ribs into the seedbed |
| Yellow offset disc plough | 4.2 m | 9 km/h | The rear gang leaves 17 rough furrows in dark turned soil |
| Green Rhino deep ripper | 4.5 m | 7 km/h | Nine deep splits, each with a bank of broken soil on both sides |
| Gas rig with BIG N tank | 8 m | 10 km/h | Eight narrow fertiliser slots leave stubble and earlier work visible between rows |
| John Deere 1705 cotton planter | 8 m | 8 km/h | Eight closed seed rows on the same 1 m spacing as the gas rig, with paired press marks |
| Roadking 3600 dragbucket | 3.6 m | 10 km/h | Scrapes rain ruts flat and leaves a smoother gravel surface |

After a good rain, hitch the **Roadking 3600** to either tractor. Line up with a pair of muddy wheel tracks and tap **Lower**. Drive one pass along the donga track, or one in each direction on opposite sides of the main dirt road past the gate towards Warren. The sealed road needs no grading. The ruts still shake your vehicle once the road dries. Grading removes that extra bounce, though wet gravel stays slippery. Your mates see the same repairs and graded area until the next soaking rain or yard reset.

For **fertilising**, take the little wheeled tractor to the white BIG N tank beside the gas rig. Drive up to the tank nose-first, stop and choose **Mount tank**. Reverse up to the grey gas rig and choose **Hook up**. The two mounts are independent, so you can also pick up the rig first. Lower it on picked ground to start applying. The HUD counts the area fertilised, with no refill cycle. Stop and choose **More → Drop tank** to leave the tank on its stands.

For **planting**, back the little tractor up to the [John Deere 1705](https://www.deere.com/en-us/products-solutions/planters/mounted-planters/1705-eight-row-36-38-or-40-in-planter-mzuwweg) beside the gas rig. Choose **Hook up**, then **Lower** on picked ground and drive forward. The closing wheels leave eight seed furrows. The HUD tracks planted area separately from fertilising. You can plant without the BIG N tank. Seed boxes need no refills and planting leaves the existing harvest cycle unchanged.

The planter uses GPS in place of mechanical row markers. In the cotton fields, the implement display guides both the planter and gas rig along the nearest 8 m pass. Steer in the arrow’s direction until it reads **GPS on line**. Follow the same guidance on the return pass.

In **Fields 4, 6 and 8**, harvest a strip with the cotton picker first. It picks six rows at a time, so make two adjacent passes to clear enough room for the planter or gas rig. The tools automatically lift when they reach standing cotton or wheat. With a mate you can drive one tractor each and work down the paddock together. Resetting the yard clears the ground work.

The [K-Line Speedtiller](https://k-lineag.com.au/agricultural-machinery/speedtiller), [Gessner Rhino](https://www.gessner.com.au/products/rhino-ripper/) and [Countrywide 8-4](https://www.industrysearch.com.au/8-4-series-offset-disc-plough/p/71419) are modelled in Three.js from photo references. The Speedtiller has three equal 3 m sections, each with 24 individually mounted 22-inch blades and a cage roller. Allow 5.1 m of clearance with both wings folded up. The ripper has 500 mm tine spacing and dual wheels, and the plough uses 28-inch blades at 9-inch front and 10½-inch rear spacing.

## Around the dongas

### Out of the yard and into the paddocks

The yard is a drone scan, and the paddocks around it are built by the game. You can drive from one to the other anywhere. Only the river and the lakes stop you.

The scan used to end in torn edges, half trees and bits hanging in the air. [yard-edge.mjs](yard-edge.mjs) trims it along a clean line, brings the ground outside up to meet it and fades the last few metres of one into the other. The scan’s trees and bushes are laid flat and whole ones stand in their places, so they can be knocked over like the rest. What gets trimmed is in [yard-trim.mjs](yard-trim.mjs), which is made from the scan by [tools/trim-yard.cjs](tools/trim-yard.cjs) and [tools/trim-yard.py](tools/trim-yard.py). Don’t edit it by hand.

The crop duster lives off the road beside the spray pad, on Angus’s side, at the top of its own dirt strip with a windsock. Taxi straight ahead and go: [airstrip.mjs](airstrip.mjs).

### The dongas

The paraglider is on the open ground beside **Bunks**, past the 4WD end of the car park. Walk up to the harness, press **E** or tap the action, then choose **Take off**. The wing stays clear of the parked vehicles when you reset.

Walk into the **Rec Room** across the breezeway from Bunks. Use **Stereo** here or **Radio** in the BMW to play Pub Rock. The station rotates through four full songs. Tap again to turn it off, then back on to skip to the next song. Music stops when you leave or start a mission.

Press **E** or tap **Play darts** for a nine-dart challenge. Beat Madman’s mark of 210 in three rounds of three throws.

- Hold the mouse button or touch and drag to aim. Release as the needle crosses the middle of the green band. Low power drops the dart and too much sends it high. The meter speeds up each round and the sight sways more.
- On a keyboard aim with the arrow keys, hold **Shift** for small adjustments and hold then release **Space** or **Enter** to throw.
- The narrow outer ring doubles the number and the inner ring trebles it. The green bull scores 25 and the red centre scores 50.
- The TV shows your last completed game and your best timed score on this device. Earlier scores stay saved separately. Choose **Play again** for another go, or close with **Esc** or **×**.

## Matt’s workshop

Drive through the second opening from the left and follow the painted arrows into **01 Service**. After Matt’s parts run, stop a damaged vehicle between the blue posts and hop out. Choose **Repair** beside the bay to fix that vehicle, including flat tyres and lost doors. The hoist stays lowered. Matt still handles larger machines through his regular dialogue. Keep the striped centre lane clear for the rocket trolley. The launch pad and controls only appear in the yard during a launch job.

## The monster truck

**Cotton Crusher** is parked out the back of Matt's workshop, along the rear wall. Climb up between the tyres on the left.

- **GAS** goes. **BRAKE** stops, then reverses. The back wheels steer too at low speed, opposite to the front. Tap **Rear steer** to crab sideways instead.
- Stopped, hold **HANDBRAKE and GAS** together (**Space and W**) to build revs, then let the handbrake go for a wheelie.
- Tug the **HANDBRAKE**, then hold full lock and full gas for doughnuts. Ease off the steering to come out.
- In the air, gas lifts the nose and brake drops it. If it ends up on its roof it rocks itself back over.
- It drives over the cars, bikes and buggies and flattens them. It bounces off the big machinery. The FMX ramps south of the machinery shed are a good place to start.

Its physics are in [monster.mjs](monster.mjs), the model and paint in [monster-model.mjs](monster-model.mjs), and the build scripts for the model and sounds in [tools/monster](tools/monster). Run `node tools/check-monster.mjs` after changing how it drives.

## Performance and multiplayer

If the 3D view struggles to keep up, the game lowers its rendering resolution while the interface stays sharp. If the frame rate stays low at the minimum resolution, the game draws fewer distant details and raindrops. On High, it also updates sun shadows every other frame. Detail and resolution recover as the frame rate stabilises.

Once the yard's loaded, each machine gets a lighter version of itself, made on your device by a background worker ([machine-lod.mjs](machine-lod.mjs)). It takes over wherever you couldn't see the difference, with the wheels, booms and doors still going. That's what lets half a dozen machines chase you at once. Dent one or burn it out and you get the real one back until there's a new light one that shows it.

Explosions are drawn all in one go too: every flame, puff of smoke and flying bit of each kind is a single drawing job, however many there are ([bangs.mjs](bangs.mjs)). So a yard full of burning wrecks doesn't drag a phone down.

Choose **Low**, **Normal** or **High** graphics under **Menu → Settings**. The game keeps your choice and never changes it by itself. Phones that report 4 GB of memory or less, which includes 6 GB phones, start on Low until you choose.

Choose **Menu → Play with a mate** to host or join a yard. Open that menu again to check your connection and round-trip time. Everyone should refresh the game to the same version before joining.

Up to four players connect straight from phone to phone, or through a public relay if their phones can't reach each other. There's no server to run or pay for. A dropout of 10 seconds or so picks up where it left off. After a longer one, the public yard lets you back in by itself, but a private yard needs its code again.

Everyone's own phone or computer drives their own car, so your steering responds immediately. A moving car sends 20 updates a second, each a short list of whole numbers under 150 bytes. Other players' cars are drawn 150 ms in the past, in a straight line between the updates either side, or 200 ms when the connection is uneven. If updates are late, a car carries on at its last speed for up to 0.35 seconds. Corrections ease out over 0.1 seconds, and a car that's been silent for 5 seconds is hidden. When two players run into each other, each device moves only its own car, pushed out the shortest way, and they come apart at about half the speed they met at. Whichever device notices the hit tells the other what it got, so you feel it when someone rams you from behind, even though you see their car slightly in the past. [multiplayer.mjs](multiplayer.mjs) has the timing and playback, and [yard-rules.mjs](yard-rules.mjs) has the limits.

Your best time trial laps are saved on your own device, connected or not. The host decides who gets the driver's seat and releases it after eight seconds of silence. An abandoned airborne drone starts to land.

The host shares wheat cuts, grain loads and spills, weather, characters, nearby animals, vehicle condition, equipment, the grain shed, dirt and urea piles, and damage to the yard. A late arrival can see the pickup's open door, the picker load, modules on the trailer and the rows already harvested, cultivated or sprayed. Guests automatically request missing changes. Returning to the start as a guest leaves the shared yard intact. Only the host can reset it for everyone.

Leaving restores your solo wheat harvest, cotton rows, picker load, modules and spray coverage. Personal scores and timed picker jobs stay local, as do effects such as dust and loose debris. The host's game runs the yard. When the host leaves the public yard, or has the game in the background for 30 seconds, one of the others opens it again within about 10 seconds, as a fresh yard. A private yard closes when its host leaves. Recent ground marks and the last six panel impacts per vehicle are retained for players joining mid-game. Small differences in the appearance of a dent or debris are possible.

Matt skips healthy and moving vehicles when looking for a repair. Repairs carry across the connected yard.

### Phones that run out of memory

A phone only gives a web page so much memory. iPhones are the strictest: go over, or leave the game in the background for a while, and the page is closed without a word and loaded again. So the game keeps what it holds down, and if it's stopped anyway you carry on where you were.

- **Smaller pictures.** Photos and drawings are packed on the phone's own graphics chip as they load, into a format it can draw from directly, at a quarter of the size ([pictures.mjs](pictures.mjs)). The phone packs a test picture first. If it can't do it, or it comes out wrong, everything stays as it was. Long lists of numbers in the shapes are swapped for shorter ones once a shape's been left alone for a bit ([slim.mjs](slim.mjs)). Computers skip both.
- **Graphics taken away.** Phones take a page's graphics back when they're short, or when it's been in the background. The game waits, gets them back and carries on from the same spot. Only if they don't come back in eight seconds does the page load again, and that carries on where you were too.
- **Page closed.** Every few seconds the game notes where you are, what you're driving, what's in your hands, where every machine is, what you've wrecked, picked, cut, sprayed or knocked over, and which part of a mission you're up to ([keep-going.mjs](keep-going.mjs)). It stays on your device. If the page is closed on you, the next one puts it all back, and puts you back in your mates' yard if you were in one. Close it or reload it yourself and you get a fresh start, like always. After three quick stops in a row it starts fresh too, in case what it's putting back is the trouble, and offers Low.
- **Something goes wrong.** A mistake in one part of the game, or a sound that won't start after a phone call, doesn't stop the rest. If nothing but mistakes come out for three seconds, the page loads again and carries on.

If it's happened to you, **Menu → Settings** says when, how long you'd been playing and what you were doing. That's the bit to send with a bug report.

### The optional yard server

The game doesn't use a server yet, but there's a small one in [server](server), for bigger yards and less lag. With it:

- One yard holds up to 24 players. Each has one WebSocket to the server, which passes messages on and keeps the clock everyone shares.
- The server checks speeds, message sizes and rates, names, and that each lap passed every checkpoint in a possible time.
- Laps are sent until the server confirms them, so a lap finished with no signal still counts. **Things to do → Lap times** shows the yard's record beside your own best.
- A dropped player's place is kept for 30 seconds. When the host leaves, or has the game in the background for 15 seconds, whoever's been there longest takes over and the yard carries on as it was.

`SERVER` in [index.html](index.html) has its address. While that's empty, or if the server can't be reached, phones connect to each other directly.

To try it on your own computer, run `node server/node.mjs` and open [localhost:8787/?server](http://localhost:8787/?server) in two windows. Nothing needs installing.

To put it on the internet with Cloudflare's free plan:

1. The Cloudflare project `dongadrifta` is connected to this repository and builds whenever `main` changes. [wrangler.jsonc](wrangler.jsonc) tells it to put up the server. (To start from nothing: **Workers & Pages**, **Create**, **Import a repository**, name it `dongadrifta`, leave the build command empty and the deploy command as `npx wrangler deploy`.)
2. Open its address on each phone you play on, with the Wi-Fi off as well. It times the trip there and back, and says where Cloudflare takes you in. Under 80 ms is quick. Free sites can be sent to Singapore or Los Angeles on some Australian networks, and then it's no better than what the phones do by themselves.
3. If it's quick, put that address in `SERVER` in index.html, with `wss://` in place of `https://`.

If it isn't quick, run `node server/node.mjs` on a small rented computer near the players instead.

Each new build drops everyone for a second or so. To avoid that, set the project's build watch paths to `server/*` and `yard-rules.mjs`.

How much difference it makes: in two real games over a made-up line, a mate's car was drawn 150 ms late with 70 ms there and back, and 400 to 550 ms late with 570 ms, which is what it's like through a relay on the other side of the world.

The free plan allows 100,000 requests a day, and 20 messages from players count as one. That's about 7 hours a day for two players driving the whole time, 4 hours for four players or an hour for twenty. If it runs out, the server stops until midnight UTC and new games connect the phones directly instead.

## Sky and weather

Open **Menu → Weather** to change conditions while you play.

In multiplayer, the **host** controls weather, time of day and the day cycle. Everyone shares the same storm, wind and wet ground, including players joining mid-game. Guests can still switch lightning flashes off on their own screen. Leaving restores the guest’s previous solo weather and clock.

- **Auto** starts with scattered clouds and brings in weather fronts over time. Choose **Clear**, **Cloudy**, **Fog**, **Rain** or **Storm** to hold a particular forecast.
- Drag the clock slider or tap **Dawn**, **Day**, **Sunset** or **Night**. Enable **24-minute day cycle** for a full day every 24 minutes of game time. The browser saves your chosen time, cycle setting and weather.
- Work lights come on automatically at night, in fog and in storms. Watch the ground indicator. Wet soil reduces grip and stays slippery for a while after the rain stops.
- Turn off **Lightning flashes** to keep the thunder without the flashes. The game also respects the device’s reduced motion setting.

The cloud texture is generated offline. The build commands are in [tools/clouds.cpp](tools/clouds.cpp). The checked-in texture is ready to use.

## Diesel thieves (night mission)

Open **Things to do → Jobs** and tap **Go there** beside **Diesel thieves**. It goes to night and you wake up at the dongas.
Two townies are siphoning the diesel tank by the red container. The Agbot fuel monitor on the tank pings your phone. From the
alert you can switch on the yard floodlight or call 000. The buttons tuck away after a few seconds.
Tap the objective or press **I** to reopen the phone, see the tank level or check on both suspects. The arrow points toward your next target as you turn the camera.

- Jaxon and Brayden drive out from Warren for it, and so do the police. If they get away, your diesel ends up at their caravan.
- They spot you if you walk close, come in with an engine running, sound the horn, sweep past the lookout's torch, or put the floodlight on. They leave by themselves once the boot's full.
- They run for their car and head south down the main road, through the **front gate** and off the place. Jerry cans bounce out of the open boot as they go.
- Stop the car: ram it about four times, shoot out two tyres, or shoot the radiator (it steams and then cooks). You can also **shut the front gate** on the road south of the yard, or park a machine across the road.
- Once they bail they run for the scrub. Knock them over (shoot them, punch them, bump them with a vehicle) and they give up. Nobody dies and there's no blood. Walk up and tap **Cable-tie**.
- The cops come up the road with lights and siren. The siren fades as they park to take the suspects away. The score counts diesel saved, thieves caught, time taken from the alert, the damage bill on whatever you drove, and +250 if the gate stopped them. Your phone keeps the top ten.
- With mates, the host runs it and anyone can start it from the same menu. The objective shows your job (chase, shut the gate, floodlight), but anyone can do anything.

Tilly barks when the alert comes in. Once you're on foot she goes after the nearest thief who's running, gets him by the trackies and holds him till you've cable-tied him.

## Driving from the cab

Press **Q** or tap the **camera button** to cycle views: the usual chase camera, a close one that stays right behind you however fast you go, inside, and a cinematic one. In **Inside** view, use the mouse or drag to look around. The game remembers your camera choice for each vehicle.

The 4WD, ute, buggy, trophy truck and red truck have 3D interiors with steering wheels, instruments and side mirrors. The dashboard shows your speed, drive direction, revs, time and vehicle condition. Wipers run in the rain on the 4WD, ute and red truck. Both mirrors share a rear camera that updates up to eight times per second on desktop and four on phones.

The bike and scooter have rider views. The flyer has a pilot view. Existing machinery cameras are unchanged.

## How the cars drive

The BMW, 4WD, ute, buggy, trophy truck and the thieves' sedan drive on [car-physics.mjs](car-physics.mjs). It takes 120 steps a second whatever the frame rate, so a car drives the same on every device. Each car has a spec sheet at the top of that file: weight, wheelbase, centre of gravity, tyres, engine and gears. The BMW, ute and 4WD use figures for a BMW X5 M (E70), a Toyota HiLux SR5 and an INEOS Grenadier. The other three aren't real models and are about as quick as they were before.

Grip depends on what each axle is standing on. Concrete and the yard's packed dirt have the most, grass has less, and rain takes up to a quarter of it away. In the game every car has about a third more grip than the real one, set by `GAME_GRIP`. With real grip they feel like they're on ice. The tests check the real cars' figures without it.

Accelerating, braking and cornering share the grip, and steering comes first: the pedals get what the corner leaves over. Space or the handbrake button swings the back out, and slide help catches it before it spins unless you turn it off. Drift mode sends all the power to the back wheels, loosens the tail and leaves the grip to you, with a quarter more of it so slides don't run wide. The other machines keep their own simpler handling.

## Opening doors

Stand beside a parked vehicle and press **O** or tap **Open door**. On the BMW, ute and 4WD the button names the nearest door. Use the same control again to close it. While seated and stopped, press **O** or find **Open doors** in the action menu under **⋯** to move all the doors together.

The buggy has half-doors. The trophy truck releases its window nets, and the gyro and crop duster lift their canopies. Doors open during normal entry and exit and close when you drive off. An impact can tear off a door. Repairing the vehicle restores it.

## Collisions and repairs

A car that hits a wall loses its speed into the wall and keeps its speed along it.

Closing speed, vehicle mass and where you hit determine how much a ground vehicle slows, turns and crumples. A light nudge can move a parked car without damaging it. A hard front impact can crack a windscreen. A severe crash can disable the engine and leave the vehicle smoking. Fire and fuel tank explosions are separate hazards.

Matt can repair eligible machines near his shed. **Reset everything** restores all vehicles and restarts the whole game.

### Running the game checks

Run `node --test tools/check-car-physics.mjs` for how the cars drive, `node tools/check-impacts.mjs` for collisions, `node tools/check-field.mjs` for spray coverage, `node --test tools/check-fun.mjs` for the rules and scores of the games, `node --test tools/check-story.mjs` for the story's missions, lines and voices and `node tools/check-scan.mjs` for map downloads. The browser suite includes door movement, passenger access, crash lighting, repairs and camera checks. With the game served on port 3000, Playwright installed and Chromium available, run the browser checks below. Set `CHROMIUM_PATH` to use a system Chromium executable.

```sh
node tools/check-loading.cjs
node tools/check-startup.cjs
node tools/check-startup.cjs --mobile
node tools/check-graphics.cjs
node tools/check-keep-going.cjs
node tools/check-workshop.cjs
node tools/check-workshop.cjs --mobile
node tools/check-cars.cjs
node tools/check-warren.cjs
node tools/check-warren.cjs --mobile
node tools/check-warren-people.cjs
node tools/check-vehicles.cjs
node tools/check-vehicles.cjs --mobile
node tools/check-light-machines.cjs
node tools/check-light-machines.cjs --mobile
node tools/check-light-machines.cjs --high
node tools/check-delivery.cjs places
node tools/check-delivery.cjs awkward
node tools/check-people.cjs yard
node tools/check-people.cjs town
node tools/check-people.cjs mates
node tools/check-controls.cjs
node tools/check-controls.cjs --mobile
node tools/check-field.mjs
node tools/check-wingfield.mjs
node tools/check-water.mjs
node tools/check-multiplayer.cjs --water
node tools/check-wingfield.cjs
node tools/check-wingfield.cjs --mobile
node tools/check-road-maintenance.mjs
node tools/check-implements.cjs
node tools/check-implements.cjs --mobile
node tools/check-wheat.mjs
node tools/check-harvest.cjs
node tools/check-harvest.cjs --mobile
node tools/check-multiplayer.cjs --mobile --harvest
node tools/check-multiplayer.cjs --mobile --implements
node tools/check-games.cjs
node tools/check-games.cjs --mobile
node tools/check-story.cjs
node tools/check-story.cjs --mobile
node tools/check-cutscenes.cjs
node tools/check-sounds.cjs
node tools/check-yard-edge.cjs
node tools/check-weather.cjs
node tools/check-weather.cjs --mobile
node tools/check-frame-timing.cjs
node tools/check-scene.cjs
node tools/check-multiplayer.cjs
node tools/check-multiplayer.cjs --mobile
node tools/check-multiplayer.cjs --mobile --loss
node tools/check-yard.mjs
node tools/check-network.mjs
node tools/check-server.mjs
node tools/check-online.mjs
node tools/check-diesel.cjs
node tools/check-rec-room.cjs
node tools/check-rec-room.cjs --mobile
node tools/check-story.cjs music
node tools/check-story.cjs --mobile music
```

The startup check blocks external requests and deliberately interrupts a map download. On mobile it also exercises the retry button. The graphics check takes the graphics context away from an emulated phone, both during play and in the background, and makes sure the game comes back in the same spot, looks the same and keeps the player’s setting. The keep going check wrecks, picks, drives and knocks over a bit of everything, kills the page’s process and makes sure the next one puts it all back. It does the same in the middle of a mission, and breaks parts of the game on purpose while it runs. The scene check compares cached transforms with forced Three.js updates in the same yard. It reports matrix work and CPU time for that pass. The multiplayer check opens two local browser tabs over BroadcastChannel and exercises vehicle ownership, equipment, cotton harvesting, repairs, aircraft, timeouts and rejoining. It does not connect to the public yard. The games check has robots play every game on the board, go again and stop. It drives two laps against the ghost, walks somebody new through the welcome and every **Show me**, starts games from awkward places like up a silo or halfway through a lap, and shares scores between two players. The cutscenes check watches thirty of the story's scenes from start to finish, including the ones you only get when you come straight from the part before. Every cut has to be clean, the camera can't jump in the middle of a shot, nobody can be inside anybody else or off in the distance while they're talking, and the view goes straight back to yours when it's over. The sounds check turns the sound on and makes sure nothing that goes round and round keeps going after whatever makes it has stopped, whether the scene finishes, gets skipped or the mission's given up. The yard edge check drives two cars and a tractor out of the yard and back all the way round, looks for anything torn that's still standing or hanging, and takes off from the strip and lands on it. For the multiplayer check, add `--loss` to delay, reorder and drop movement, lose the first yard update, drop an acknowledgement and miss a reset. The check verifies that both players recover the same yard and the guest gets their solo farm back. The online check starts its own yard server and plays the real game in two windows over a line with 40 to 100 ms of lag each way and 220 ms stalls. It checks that no car visibly jumps, that a lap finished during a 10-second dropout still counts, that impossible laps are refused, that cars come apart properly, that 20 cars use under 60 KB a second each, and that the yard survives its host leaving. Run `node tools/check-network.mjs`, `node tools/check-server.mjs` and `node tools/check-yard.mjs` without a browser to exercise motion playback, the server's checks, seat ownership, state recovery and simulated relay disconnections.

## Chapter 1 music and Pub Rock

The Czech National Symphony Orchestra played these works for [Musopen’s 2012 public-domain recording project](https://musopen.org/blog/musopen-kickstarter-project-1-complete/). The game requests one excerpt when its action starts. The music dips under spoken dialogue. The main sound switch controls music independently of the voices setting.

| Mission | Action | Recording |
| --- | --- | --- |
| In One Piece | Diesel chase | Beethoven, *Egmont Overture*, Op. 84 |
| Night Shift | Pig hunt | Mendelssohn, *Italian Symphony*, IV. Saltarello |
| Night Shift | Graham | Beethoven, *Coriolan Overture*, Op. 62 |
| Night Shift | Gunfight in the wheat | Brahms, Symphony No. 4, IV. Allegro energico e passionato |
| Night Shift | Steve from Grounds | Tchaikovsky, Symphony No. 6, III. Allegro molto vivace |
| Home Brew | Pig ride | Mendelssohn, *Italian Symphony*, IV. Saltarello |
| Home Brew | Giant Steves | Beethoven, *Coriolan Overture*, Op. 62 |
| Home Brew | Giant Crispin | Grieg, *In the Hall of the Mountain King* |
| Valet Parking | Golf buggies | Brahms, Symphony No. 4, III. Allegro giocoso |
| Launch Day | Defend the dunny | Brahms, Symphony No. 4, IV. Allegro energico e passionato |
| Launch Day | Final pursuit | Tchaikovsky, Symphony No. 6, III. Allegro molto vivace |

The BMW and rec room play **HoliznaCC0**’s [Punk](https://freemusicarchive.org/music/holiznacc0/rock-montage/punk/), [Grunge](https://freemusicarchive.org/music/holiznacc0/rock-montage/grunge/), [Classic](https://freemusicarchive.org/music/holiznacc0/rock-montage/classic/) and [Americana](https://freemusicarchive.org/music/holiznacc0/rock-montage/americana-1/) from *Rock Montage* (2022). The artist released all four under [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Each song plays from the game server on demand.

To rebuild, unpack the [Musopen MP3 collection](https://archive.org/details/musopen-dvd) and put the four radio originals in a folder named `rock-montage`, with titles in lowercase as filenames. Run `python3 tools/cut-chapter-music.py "Musopen DVD" rock-montage` with NumPy and FFmpeg installed. This normalises loudness, crossfades each orchestral loop and encodes stereo MP3s.

## Sound credits

The metal crash sounds are cut from recordings by **Halleck** on Freesound
(metal medium hit, metal hits medium 1, metal hits light 1, metal thump, big metal side impact 1 and 2, metal crash 1:
freesound.org/people/Halleck), edited by **CryHam** for the game Stunt Rally (stuntrally.tuxfamily.org),
licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). They were level-matched and converted to MP3 here.

These are public domain ([CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)); credited anyway, with thanks:

- Water splashes (the cold tub, driving through water): splashes 03, 04, 05, 09, 11 and 14 from
  [40 CC0 water splash & slime SFX](https://opengameart.org/content/40-cc0-water-splash-slime-sfx) by **rubberduck**.
- Chopping and splitting wood, the tree falling: wood hits and wood 01–04 from
  [100 CC0 SFX #2](https://opengameart.org/content/100-cc0-sfx-2) by **rubberduck**; chop and creaks from
  [RPG Audio](https://kenney.nl/assets/rpg-audio) and heavy wood impacts from [Impact Sounds](https://kenney.nl/assets/impact-sounds) by **Kenney**.
- The bunks burning: [Fireplace Sound loop](https://opengameart.org/content/fireplace-sound-loop) by **PagDev**
  (one layer pitched down for the roar under one as recorded, looped), and pops cut from
  [Fire Crackling](https://opengameart.org/content/fire-crackling) by **AntumDeluge**.
- Everyday sounds, all from Freesound (freesound.org/s/&lt;number&gt;):
  - footsteps and shovelled dirt: Footsteps_6_Dirt_shoe (353799) by **monte32**;
  - explosions: Explosion_01 (235968) by **tommccann** and bad explosion (47252) by a deleted user;
  - thuds: BODY FALL - V HVY - DIRT (504626) by **leonelmail** and Body fall_01 (346695) by a deleted user;
  - breaking: Crack of branch 3 (164472) by a deleted user and Twig Snap (364699) by **alegemaate**;
  - punches: Realistic Punch (244513) by **JewTwinz** and Punch_1-2 (94778) by **taylorsyoung**;
  - swings: Whoosh (60013) and SWOSH-01 (59988) by **qubodup**, and Swing Woosh (389590) by **Jofae**;
  - doors:
    - car door close (208695) by **monotraum**;
    - car_door_closed (9876) by **Heigh-hoo**;
    - Car Door Handle (50697) by **RutgerMuller**;
    - Car_Door-Open_bulky (86229) by **nmscher**;
    - Truck door closed. (538947) by **SubwaySandwitch420**;
  - starter motors: 1970 VW Bug Engine Cranking 2 (579213) by **bowlingballout** and tractor-engine-start (256808) by **radwoc**;
  - Bike Bell (81875) by **bsumusictech**;
  - chimes:
    - bell ding 1 (611113) by **5ro4**;
    - service bell ring (221515) by **AlaskaRobotics**;
    - ding 3 (149268) by **organicmanpl**;
    - Ringing bell - happy (116779) by **domrodrig**;
  - microwave beep (242006) by **photogtony**;
  - hisses: Steam (398077) by **SukritSen** and air_brakes_loud_fade_out (504865) by **rabbydaw**.
- Loops, also from Freesound:
  - tyres rolling: Tires on Gravel Road 1 (251661) by **OBXJohn**;
  - tyres sliding: Gravel.ogg (536760) by **egomassive** and SLIDING ON GRAVEL (630008) by **trexlasso**, cut into short grains;
  - the rush behind the wind, turbo intake and fans: Waterfall 02 (loop) (215711) by **VKProduktion** and big_waterfall (44880) by **A.Deathy**;
  - the engine brake: Truck Revving Idling Engine Sound (680686) by **wesleywestmusic**;
  - the push bike's freewheel: bike-wheel-free-looped (274481) by **yurkobb**;
  - the tractor tyre lugs: thumps from the two body-fall recordings above.
- Engines, also from Freesound, each idling recording pitched with the revs (the BMW is Angus's own recording):
  - the road train: Diesel Truck Idling Front (128160) by **ibirdfilm** (the older truck loop, Truck Engine Idle Loops (187564) by **qubodup**, is still in the pack);
  - the Mack: FORD LTL 9000_engine start and idle (435656) by **YellowJacketStudios**, its start-up also the road train's and the Mack's starter;
  - the cotton picker: Combine Harvester.wav (352688) by **underscore_001** (the steady pass for idling, the close pass for working);
  - the tractor: tractor idling (149193) by **videog**;
  - the dozer: MB trac 1400 turbo running idle (440508) by **jmagiera**;
  - the telehandler: Back Hoe Tractor (462878) by **DrDufus**;
  - the ute: Diesel idle 1 (565598) by **C-V**;
  - the SUV: Car Arriving Idling And Pulling Away (429405) by **leonelmail**;
  - the trophy truck: Ford Mustang Engine (1985) (119449) by **lmbubec**;
  - the dirt bike and the buggy: Motocross bike starting and ticking over (175964) by **kristian321**;
  - the gyrocopter: Engine, motor (loopable) (398675) by **Dominik_W**.
- The rest, also from Freesound:
  - the pigs' dying squeals: Pig - Scream 2, 3 and 4 (233152, 233153, 233149) by **JarredGibb** and Pig Scream Loud Oink (365141) by **gibarroule**, softened, sagging in pitch and trailing off into grunts;
  - Madman's dogs: Agressive_Dog_Barks (332173) by **ivolipa** (Tank) and Small dog barking (635877) by **Wax_vibe** (Dusty);
  - casings: Brass bullet shell casing drop onto concrete, multiple takes (210102) by **GrayJoy**;
  - the rocket launcher: Rocket Launch (840511) by **qubodup**;
  - molotovs: Breaking a glass bottle (212698) by **dasebr** and Bottle Smash (118198) by **MegaPenguin13**;
  - crashes: Car Crash (237375) by **squareal**;
  - the dozer's tracks: tracked vehicle (121531) by **cognito perceptu**;
  - drones: UAS Drone Hover 01 (387985) by **DCPoke**;
  - the spray drone: Propeller.wav (457013) by **DylanTheFish**;
  - the crop duster and gyro prop: A small propeller plane (403316) by **straget**;
  - the gyro's rotor: MILITARY ROTOR LOOP (172667) by **UnderlinedDesigns**;
  - horns: car horn (182474) by **keweldog**, Industrial Air Horn (131930) by **mcpable** and 05 Horn (461679) by **15HPanska_Ruttner_Jan**;
  - the telehandler's beeper: truck backup beeps (196567) by **tambascot**;
  - the whines and whistles (turbo, hydraulics, motors, tyre hum): Wind Turbine Whine 2 (434101) by **DeVern** and
    Toy Drone Engine Different Speeds (188243) by **qubodup**, pitched as needed;
  - fires use the bunks' fire recording above.
- Warren, the night mission, tyres on sealed road and the paraglider, also from Freesound, in a small pack of their own that's fetched when it's first wanted (`town-sfx-v1.bin`, made by [tools/make-town-sounds.py](tools/make-town-sounds.py)):
  - the police siren: MISC_Police_Siren_Wailer_Static_001 (159753) and MISC_Police_Siren_Various_Stationary_001 (159754) by **conleec**;
  - eating a pie: Eating a Toastie (235905) by **squashy555**;
  - the crowd at the burnout comp: Voice_Crowd_Small_Expression_Applause_Cheer_Stereo (752709) by **Nox_Sound** and yay.wav (353923) by **dr_skitz**;
  - shop doors: Shop_Door_Opens_with_Bell_Rings_SFX (726253) by **bigspamtonfan69**;
  - the phone buzzing in the night mission: FX LuMu cellphone vibrating buzzing Huawei Y6 desk 200ms B (459065) by **LudwigMueller**;
  - tyres howling on sealed road: Chrysler LHS tire squeal 04 (71739) by **audible-edge**;
  - the paraglider's motor: Powered paraglider October 2026 (874504) by **kvgarlic**.
- The games on foot, also from Freesound, in another small pack fetched when it's first wanted (`fun-sfx-v1.bin`, made by [tools/make-fun-sounds.py](tools/make-fun-sounds.py)):
  - the slug gun: Daisy Powerline 880 fired 5 (750570) by **FOSSarts**;
  - the tins: Empty Soda Can Onto Concrete 02 (753529) by **HECKFRICKER**;
  - the bat: Cricket (Sport) (141249) by **OroborosNZ**, and an edge: Cricket ball bouncing on a bat (594342) by **GH0STY_XD**;
  - the bin getting hit: hitting a plastic bin outdoors (648723) by **itinerantmonk108**;
  - the fishing reel: Old fishing reel fast rewinding (716635) and slow rewinding fishing line (716634) by **AudioPapkin**.
- The story, also from Freesound, in a small pack fetched with the first mission (`story-sfx-v1.bin`, made by [tools/make-story-sounds.py](tools/make-story-sounds.py)):
  - the slide guitar when you pass: Country Guitar Twang (632723) by **blindhouse99**, and the trombone when you don't: wah wah sad trombone (175409) by **kirbydx**;
  - golf balls being hit: Driver hitting golf ball (593483) by **Scottrex05**;
  - the drone's camera: 35mm Film Camera #2 - Shutter (745483) by **artem_uanety**;
  - cake landing: Tomato Squish (684877) by **ominouswhoosh**;
  - the big golf ball: Balloon Pop (415125) by **Laumark** and balloon deflate (326756) by **hareball101**;
  - the marquee: Canvas Dropcloth Snap 1 (428337) by **zembacraftworks**;
  - the wheel nut on the rocket: Clang! (235440) by **TrygveN**;
  - the magpie's wings: bird_flapping_9 (543117) by **Clusman**;
  - Dima's soup: Slurping soup making noise (872130) by **levi_cunha**;
  - the leaf blower: Leaf Blower (594138) by **Kiano.ow**;
  - the crowd on the roundabout: Voice_Crowd_Small_Expression_Laugh_Stereo (752711) by **Nox_Sound**;
  - when nothing's what it was a second ago: Good answer harp glissando (610703) by **oggraphics**;
  - a Steve copping one: Male Grunting In Pain (464486) by **elynch0901**, Soft Male Vocal, Short Pained/Exhertion Groans (803168) by **salemaudio** and Male Screams Grunts (745726) by **JD_Brick_Productions**;
  - what the Steves brought with them: 357 Magnum Revolver Gunshot (683186) by **Shark_Anthony**, Saiga 12k Gunshot(12ga) (569309) by **Kobrakon47**, MP5 submachine gun down the street.aif (201671) by **Franki-01234** and air_nailer_single_shot_1.wav (131304) by **reg7783**;
  - the flamethrower: Gas Torch Burn (244230) by **SyntaxSeed**;
  - the paddock going out: Sauna Sizzle - Water on hot rocks (522882) by **Nakhas**;
  - the paddock at night: crickets (210540) by **Sclolex**;
  - what comes out of the crop duster: water pour dump from bucket onto street and into drain (451939) by **kyles**, and where it lands: Mud Splat (445109) and Muddy Boots (447928) by **Breviceps**, Wet Splat 2 (495117) by **nebulasnails** and splat2 (361030) by **gprosser**;
  - the fireworks: whistlingrocket_2 (140723), whistlingrocket_4 (140721), tiny_rocket (140726) and tinymortar (140727) by **j1987**, fireworks (774236) by **loganzsound**, Sammy's Best - Single Shot 6 (325667) by **sloppyjoe24** and Firework Crackle (750682) by **LukaCafuka**;
  - Little Steve's flute: Minuet in G on flute (735046) by **PanFlutist**;
  - the sea and the gulls, on the Boss’s cruise: Sea. Seagulls. Light surf. (843074) by **ReflektWave**;
  - the golf buggies: Car passes old golf cart BAHAMAS (573166) by **TRP**;
  - the guests: Crowd Gasping In Surprise (764102) by **ShangusBurger** and small crowd panic fear (173945) by **JohnsonBrandEditing**;
  - the dunny going over: Trash can falling (498434) by **Nestra**;
  - the swan: Breaking ice - small 1 and 2 (422618, 422619) by **Aurelon**;
  - a Steve being blown up: S38-01 Man eaten by alligator; screams [Wilhelm screams] (675810), the old Hollywood sound effect, digitised by **craigsmith**.
- Dance music (in `music/`, fetched when it's first played), also CC0 from Freesound, trimmed into seamless loops and loudness-matched:
  - Windmill: A Hectic Backpacker Trip (441150) by **dekstromoramid**;
  - Breakdance and Floor work: ElectroHouse Cheesy (51278) by **RutgerMuller**;
  - The Robot: ElectroDub01 (505) by **geekhorde**;
  - Sprinkler and Dad Point: Disco funk loops 001 remix 1 long loop 120 bpm (572781) by **josefpres**;
  - Boot Scoot: Denver Belle (135128) by **ecfike**;
  - Shearer's Shuffle: 60 Sec Commercial Music - Music for Pickup Trucks - Loopable (676484) by **NearTheAtmoshphere**;
  - Air Guitar: Punk_Rock_Short31 (679186) by **bainmack**.

They were trimmed, layered, compressed and level-matched, and converted to MP3 here.

## Voice credits

Madman's, the backpackers', Dima's and the urea truckie's voices were generated with [Kokoro-82M](https://github.com/hexgrad/kokoro)
(Apache-2.0), using phonemes from espeak-ng. See `tools/voices/README.md` for how the voice pack is made.
Matt's voice was made in Voicebox from his own voice profile (the recordings are in `tools/voices/rec_mt/`), and so were Angus's (`rec_ag/`), Dazza's (`rec_dz/`) and Simon's (`rec_si/`).
The diesel thieves and the cops were generated with Kokoro-82M too, into their own small pack (`voices-thf.bin`). The game loads it when the mission starts.
Everybody in Warren was too (`voices-town.bin`, fetched when you get near town), along with what the thieves, the cops and the truckie say while they're there.
So was everybody in the story (`voices-story-v1.bin`, fetched when you start a mission), except Matt, Angus, Dazza and Simon, who use their own recordings there as well.
What Simon says when he brings you a vehicle is in a pack of its own (`voices-simon.bin`, fetched the first time you ring him).

## The BMW

The BMW is an E70 X5, from the Sketchfab model ["1999 BMW X5"](https://sketchfab.com/3d-models/1999-bmw-x5-4d504448006b417ba6193d35adbe446d)
(an E70 despite the name), converted to `e70.glb` with its driver figure and its own wheels taken out. The paint is matched to
the owner's own car, the interior is mirrored to right-hand drive, and the 20" Style 214 wheels and tyres are made in the game.

## Madman's ute

Madman's HiLux (`ute-v2.glb`) is rebuilt from the owner's 3D scan of the real one. The panels are cut out of a smooth skin fitted through
the scan, and the lights, bull bar, inside, tray and wheels are built to its measurements. The number plate is made up. See `tools/ute/README.md`.

## The cotton picker

The John Deere CP690 / 7760 round-module cotton picker (`cp690.glb`) is from the Farming Simulator 25 mod
**"John Deere Roller Pickers 2008-2021"** by **Jolly Farms Modding** (v1.2.1.0), built on GIANTS Software's CP690.
Its model, sticker sheet, module and wrap textures, animations and moving parts come from the mod; the tyres, rims,
beacon and sounds are made in the game. The `.i3d.shapes` decoder in `tools/fs-mod/` is a Python port of
[I3DShapesTool](https://github.com/Donkie/I3DShapesTool) by **Donkie** (MIT). See `tools/fs-mod/README.md`.

## The 9RX

The John Deere 9RX quad-track (`rx9.glb`) is from the Farming Simulator 25 mod **"John Deere 9RX High-Horsepower
Series"** (US configuration), converted with `tools/fs-mod/build_vehicle.py`. The tracks, which are a base-game asset
in FS, are built in the game.

## The dirt bike

The Husqvarna FE501 (`fe501.glb`, `fe501-wheels.glb`) is from the Farming Simulator 25 mod **"Husqvarna FE501"**,
converted with `tools/fs-mod/build_vehicle.py` and scaled up to the real bike's size; it rides on the game's own
dirt bike handling.

## The telehandler

The Merlo P41.7 (`merlo-p417.glb`) is from the Farming Simulator 25 mod **"Merlo P41.7"**, converted with
`tools/fs-mod/build_vehicle.py`. Its own arm, telescope, tool carrier, rams and cab door move; the tyres and the dirt
bucket are made in the game.

## Harvest equipment credits

The supplied **FS25 CLAAS EVION Pack** v1.0.0.0 by **xGerExotic and Finanzamt31er** provides the EVION 450 and VARIO 620 models in `evion450.glb` and `vario620.glb`. The three machinery recordings under `machinery/` are the pack’s header, separator and discharge loops. The original ZIP stays outside this repository.

[harvest-machines.mjs](harvest-machines.mjs) adapts the cab and door, folding panels, unloading pipe, feeder and reel. The base game supplies the original pack’s external tyres and several decals. Here the wheels use Donga Drifta’s farm tread sized to the pack’s axle positions, and the badges are drawn in code. The VARIO stays mounted. The Finch and field bin are original models built in code. [wheat.mjs](wheat.mjs) handles crop coverage, the three augers and shared grain counts.

The supplied **John Deere A** v1.0.0.0 by **EY Modding** provides the tractor, rims, decals and two distinct engine recordings in `machinery/deere-a-*.ogg`. [deere-a.mjs](deere-a.mjs) adds the tyres, working steering and lights.

The supplied **Walkabout MotherBin 6000** v1.0.0.0 by **Hispano** provides the bin, drawbar, covers and auger. Donga Drifta supplies the 18 wheels, lettering, grain and weathering.

## The grain shed

The green barn (`grain-shed.glb`) is from the Farming Simulator 25 mod **"Grain Shed Pack"**, converted with
`tools/fs-mod/build_vehicle.py`. Its roller door works as in the mod.

## The Mack

The Mack Pinnacle 64R grain truck (`mack-pinnacle.glb`) is from the Farming Simulator 25 mod **"Mack Pinnacle 64R"**,
converted with `tools/fs-mod/build_vehicle.py`. Its grain box tips and its back door opens as in the mod; the tyres
are made in the game. It delivers urea to the grain shed when you order a load there.

## The module trailer

The Module 8 Express cotton trailer (`module8-trailer.glb`) is from the Farming Simulator 25 mod **"Module 8 Express
Cotton Trailer"** by **Jolly Farms Modding**, converted with `tools/fs-mod/build_vehicle.py`. It hitches to the prime
mover or, through a dolly made in the game, to the Mack; the tyres and the deck's timber colour are made in the game.

## The excavator

The John Deere 50G (`jd50g.glb`, `jd50g-bucket.glb`, `jd50g-track.glb`) is from the Farming Simulator 25 mod
**"John Deere 50G"**, converted with `tools/fs-mod/build_vehicle.py`. Its slew, boom, dipper, bucket, blade and boom swing
are the mod's moving tools with the mod's limits and speeds, and its rams are the mod's moving parts; the bucket linkage is
solved in the game. Its engine, crawler-track and hydraulic sounds are the mod's own recordings, cut into loops (the engine
loop is unpacked from the mod's `.gls` file, an Ogg stream behind a short header).

## The big excavator

The monster truck (`monster.glb`) is ["Monster Pickup" by vinish.dev](https://vinish.dev/free-3d-models/), licensed
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). It was changed for the game by `tools/monster/build.mjs`: split into moving axles, links and
shocks, simplified, its shading baked in, and given new paint and signwriting.

Its engine, supercharger, tyre and backfire sounds (`monster-sfx-v1.bin`) were made for this game by `tools/monster/sound.py`. Its landing, crunch and
glass sounds are layered from the recordings credited above, including the CC BY metal crash sounds, pitched and mixed.

The Case CX350D (`cx350.glb`) is from the Farming Simulator 25 ModHub mod **"Case CX350D"** by **kenny456**, converted with
`tools/fs-mod/build_vehicle.py` (Angus downloaded it from ModHub). The mod states no licence for reuse, the same footing as the
other Farming Simulator mods here. Its slew, boom, dipper and quick hitch are the mod's moving tools with the mod's limits
and speeds, its rams are the mod's moving parts, and the cab view is the mod's inside camera. The mod comes without a bucket,
so it carries the 50G's bucket scaled up; its steel tracks are drawn in the game because the mod's track needs a Farming
Simulator shader. Both excavators' arms knock into sheds, silos, tanks, trees and the other machines through the game's
damage code, the CX350D with 35 tonnes behind it.

## The people

Everyone's body (`people-v1.bin`) is the **MakeHuman** base mesh, male and female, with its shape keys for weight and muscle
and its skin weights, taken from [MPFB2](https://github.com/makehumancommunity/mpfb2) by the MakeHuman Community
(makehumancommunity.org), which releases these assets as public domain ([CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)).
It was cut down for phones (no textures: clothes, hair, brows, beards, lips and eyes are painted from masks baked into the mesh)
and skinned to the game's own joints. Because clothes are only painted on, the front of the woman's body is reshaped so that shirts
hang like cloth ([tools/fit-womens-shirts.mjs](tools/fit-womens-shirts.mjs)).

The breaking moves (`moves-v1.bin`: Breakdance, Toprock, Floor work, Windmill) are motion capture from the
**CMU Graphics Lab Motion Capture Database** (subjects 85 and 90), retargeted to those joints and cut into loops.
The walk and run (`gait-v1.bin`: a stroll, a brisk walk, a long-striding walk, a jog and a run) come from the same database
(subjects 7, 8, 16 and 35): one step cycle each, made to loop in place and played in step with the ground speed.
The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.

The odd characters that "Surprise me" sometimes rolls (an emu, a cane toad, a roo, a blowfly, a sheep, a drop bear and a galah)
are the game's own, built in code from simple shapes on the same joints. No outside models or textures.

## Tilly

Tilly is your black Labrador, in a red collar. She follows you on foot, jumps in whatever you drive (the passenger seat, the
ute's tray, the cab floor of the big machines, your lap in the aircraft), runs beside a bike or scooter, and sits by you while
you fly a drone. Tap the paw in the middle of the emote wheel (or press **Y**) for her tricks: sit, lie down, shake, high five,
roll over, play dead, spin, beg, speak, stay / come and fetch. **Shift+N** throws her the ball, on foot or out the window; she brings it
back to you, or to the machine and jumps back in. Mates see your Tilly, and you see theirs.

She is built in code (no outside models or textures): one smooth skinned body over a skeleton with a bending spine and three-part dog legs, and walk, trot and gallop gaits with the footfall order real dogs use.
Her barks are the CC0 dog recordings already credited above for Madman's dogs.

## The loading screen

Twelve pictures from around the yard flip past while it loads, each with a tip that goes with it. It carries on from where it got to last time, so you don't keep getting the same one. They never hold the game up: a picture only goes up once it's all there, the tips keep going without them on a slow line, and with data saver on there are only tips.

They're drawings of the game itself. The scripts in `tools/loading` pose its people and machines, photograph them and paint over the photos, so nothing is taken from anywhere else. Each picture is two sheets in `loading/`, what's behind and who's in front, that slide past each other. See `tools/loading/README.md`.

## Typeface

The instruments and menus use a local copy of Barlow Condensed ExtraBold Italic by the Barlow Project Authors, distributed under the [SIL Open Font License](fonts/OFL.txt).

## Libraries

The game ships with [three.js](https://threejs.org) (MIT), [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) (MIT),
and [meshoptimizer](https://github.com/zeux/meshoptimizer) (MIT, by Arseny Kapoulkine), which works out the lighter far-off
versions of the scan in the background once the game's running. See the [licences](vendor/LICENSES.txt) and [rebuild instructions](tools/vendor-graphics.cjs). Without the yard server, internet multiplayer uses PeerJS from jsDelivr.
