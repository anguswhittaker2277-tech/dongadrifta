# The loading screen's pictures

The twelve pictures in `loading/` are drawings of the game. These scripts pose its own people and machines around the yard and in Warren,
photograph them, and paint over the photos: hard-edged light and shadow, ink lines, smoke and a made-up sky. Nothing is traced or taken from
another picture.

Each one is two sheets, 1600 × 900. `<name>-b.webp` is everything behind, and `<name>-f.webp` is who or what's in front, cut out. The loading
screen slides them past each other, which is what makes it look deep. They're all wide, because the game's played sideways.

## Make them again

```sh
python3 -m http.server 3000                  # from the repo root. The game has to be there to photograph
node tools/loading/take.cjs [name...]        # needs Playwright
python3 tools/loading/posters.py [name...]   # needs numpy, scipy and opencv-python
```

Leave the names out to do all twelve. It takes about five minutes, and most of that is starting the game for each one. The photos, and a proof
of each picture with its two sheets together, go in a `donga-loading` folder in the temporary directory. Set `WORK` to put them somewhere else.

## Change one, or add one

1. Give it a function in `scenes.js`: who's there, how they're standing, where it's looked at from and where the light is. `node tools/loading/take.cjs --look <name>` takes a quick snap as the game draws it, which is enough to get somebody's arms right.
2. Give it one in `posters.py`: its colours and sky, and any smoke, dust or lamps.
3. Leave the lower left quiet, because the name and the tip go there, and keep whoever it's about in the right-hand half. The edges get trimmed on some screens.
4. Put its name in the list in `index.html` (search for `const S = [['bang'`), with a tip that goes with the picture.
5. Run `node tools/check-loading.cjs`.

No real brands, number plates or surnames in them.

## What's in here

| File | What it's for |
| --- | --- |
| `studio.cjs` | Opens the game with its loop stopped, and photographs it as separate sheets: flat colour, surface, depth, shine and where the light falls |
| `scenes.js` | The pictures: who's where, doing what |
| `pose.js`, `hands.js`, `rig.js` | Put people, their hands and the machines where the picture wants them |
| `wear.js` | What people wear and hold, made properly for close up: caps, sunnies, shoes, vests, a suit, a cod |
| `take.cjs` | Takes them |
| `ink.py` | Turns the sheets into a drawing |
| `posters.py` | The colours, sky, smoke and lamps in each one |
