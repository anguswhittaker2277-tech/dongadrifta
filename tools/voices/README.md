# Voice pack (`voices-v1.bin`)

Madman's, the backpackers', Dima's and the urea truckie's voices are recorded offline with [Kokoro-82M](https://github.com/hexgrad/kokoro)
(Apache-2.0) and packed into `voices-v1.bin` in the repo root. The game loads that file the first time
someone speaks.

Rebuild it after changing any of their lines (`MM_L`, `MH_L`, Madman's crude `MM_C` and `MH_C`, `NPC_L`, `DIMA_L`, the truckie's `TK_L` in `index.html`):

1. Dump the lines from the running game to `lines.json` (`JSON.stringify({ MM_L, MH_L, MM_C, MH_C, NPC_L, DIMA_L, TK_L })` from `window.__game`).
2. `python3 clips.py` lists every clip to record (`clips.json`).
3. `python3 fr_ph.py <espeakng_loader dir> fr_ph.json` gets the French phonemes from espeak-ng
   (the `espeakng-loader` wheel on PyPI).
4. Put the Kokoro model and voices next to the scripts: `model_q8.onnx` (the six parts of the
   `kokoro-q8-shards` npm package joined in order) and `bm_lewis.bin`, `bm_george.bin`, `ff_siwis.bin`, `am_onyx.bin`, `am_fenrir.bin`, `bm_fable.bin`, `bm_daniel.bin`
   (from the `kokoro-js` npm package). `npm install --ignore-scripts onnxruntime-node phonemizer`.
5. `node render.mjs mm`, `node render.mjs fr`, `node render.mjs dm` and `node render.mjs tk` render the WAVs.
6. `python3 pack.py voices-v1.bin` adds the effects with ffmpeg and packs the MP3s.

To add only new lines without re-recording the rest: put just the new clips in a JSON shaped like `clips.json`, then
`CLIPS=new.json OUT=out_mm_new node render.mjs mm` and `python3 add_new.py ../../voices-v1.bin mm out_mm_new` (every other
clip in the pack is copied across untouched). Then change the `?v=` on `VOX.url` in `index.html` so browsers fetch the new pack.

Madman is `bm_lewis` and `bm_george` blended 60/40 at 0.86 speed, with the vowels pushed toward broad Australian
(FACE "mite", PRICE "roit", GOAT "naow", MOUTH "neow", raised TRAP, flapped t, open final schwa), then pitched down
about 2.6 semitones (formants too), with a heavy chest, the nasal band cut, a fast flutter and hard soft clipping for growl.
The backpackers are `ff_siwis`; Mathieu and Alexandre are pitched down.
The urea truckie is `bm_fable` and `bm_daniel` blended 55/45 at 1.06 speed with Madman's broad Australian vowels, pitched up a touch
with a nasal honk and squashed flat, like he's yelling over the engine.
Dima is `am_onyx` and `am_fenrir` blended 70/30 at 0.9 speed with a Russian accent put on the American phonemes
("ees", rolled r, v for w, z for th, kh for h, "liftink", word-final consonants devoiced), pitched down a little with a big chest.

`phonemize.js` is adapted from kokoro-js (Apache-2.0); `kokoro-config.json` is from kokoro-onnx (MIT).

## Recording Madman yourself

`madman-lines.csv` lists every Madman recording (`mm_001` ... `mm_213`) with the situation, the mood and the
line. Record each one to a file of that name (WAV or MP3) and they can replace the Kokoro clips: the
`game_key` column is the line exactly as the game looks it up.

## Matt

Matt's lines (`MATT_L` in `index.html`) are listed in `matt-lines.csv` (`mt_001` ... `mt_148`) with the situation, the mood
and the line. They're recorded in Voicebox off Matt's voice profile: save each as a file of that name (WAV or MP3) in
`rec_mt/`, then `python3 add_rec.py ../../voices-v1.bin` (from this folder) puts them in the pack without touching anyone
else's clips (a full `python3 pack.py voices-v1.bin` rebuild takes them too). The `game_key` column is the line exactly as the
game looks it up; until a line has a recording, Matt just says it in his speech bubble.
`matt-lines-to-record.csv` lists just the lines that don't have a recording yet, in the same columns without the mood.

## Angus

Angus at the spray pad (`AG_L` in `index.html`) is recorded the same way, off his own Voicebox profile: `angus-lines.csv`
(`ag_001` ... `ag_122`) has the situation, the mood and the line for each. Save each recording as a file of that name (WAV or MP3)
in `rec_ag/`, then `python3 add_rec.py ../../voices-v1.bin` (from this folder) puts Matt's and Angus's recordings in the pack and copies
every other voice across untouched. `angus-lines-to-record.csv` lists the ones still to do. Some of his early lines (the most scatterbrained ones) are
no longer in `AG_L`; their recordings stay in the pack unused. Lines over the
radio (`Over the radio: ...`) are heard wherever you are, so they're worth recording a little drier. Until a line has a recording,
Angus just says it in his speech bubble (or as a radio message at the top of the screen).

### Cutting a bit out of a line

When the game changes and a few words in a recording stop being true, they can come out without recording it again: put the
line's id in `CUTS` in `add_rec.py` with the seconds to leave out (`'ag_047': [(2.53, 3.122)]`), change the line in the CSV and in
`index.html`, and run `add_rec.py`. Only the copy in the pack is cut. The take in `rec_ag/` or `rec_mt/` stays as it is.

### Reusable takes

Angus checks in after an explanation (`rec_ag/ag_122.wav`). Matt sighs before
a complaint (`rec_mt/mt_148.wav`). Each is also a standalone line in Chapter 1.
The yard keeps playing the original line if the extra take is missing.

To replace a take, use the same filename and run `python3 add_rec.py ../../voices-v1.bin`
from this folder. Set the `VOX.url` version in `index.html` to the first eight characters
of the new pack’s MD5 checksum so returning players get the update.

## Dazza and Simon

Both are recorded, off Voicebox profiles like Matt's and Angus's: Dazza's ten lines (`dazza-lines.csv`, `rec_dz/`) and Simon's 65 (`simon-lines.csv`, `rec_si/`).
Simon's first 35 are for when he brings you something (`voices-simon.bin`) and the rest are in the story. For both of them the `game_key` is the line exactly as it is in the game.

Their recordings go over the top of the computer's in the packs that have them already. To add or replace one, put the file in its folder and its row in the CSV
(`dazza-lines-to-record.csv` and `simon-lines-to-record.csv` are for lines nobody's recorded yet) and, from this folder, run `python3 add_rec.py ../../voices-story-v1.bin`
and `python3 add_rec.py ../../voices-simon.bin`. Nobody else's clips change. It makes these as loud as everybody else, which the usual levelling gets wrong for a single word.
Then change the `?v=` of both packs in `index.html`.

Thirteen of Simon's start with a tenth of a second of "ee", left over from the clip his voice was made from. `CUTS` (see above) starts those where the word does.
If Dazza looks like a woman, the computer's voice is still used (`dazzaf`).

Dazza has three words and one speech, so his list is short and every recording gets used all over the place. The story also has `Yeah`, `Nah` and `Mate`
without the full stop (they're on the buttons when you pick what he says): those get the same recordings.

## Recording everybody else

`cast/` has a file for everybody who still has a computer voice, except Madman: who they are, what they should sound like, and every line they've got anywhere in the game,
numbered (`cr_001`, `cr_002` ... for Crispin). A recording is called after its number, so the numbers never change. After adding lines to the game, `node cast.mjs`
puts the new ones on the end of the right files (`node cast.mjs check` only lists them, and `tools/check-story.mjs` fails if there are any).

- The ordinary Steves have three voices between them (`steve-1`, `steve-2`, `steve-3`). A Steve with a number in the story always gets the same one.
- The moon is in Crispin's file, the pig in charge in Big Steve's and the giant in `steve-2`'s. They're the same voices, and the talking pig is Madman.
- The phone, the two-way, the welding mask and the echo on the moon get put on afterwards, so everybody's recorded clean.

## The diesel thieves and the cops

Their lines are `THF_L` in `index.html` and go in their own pack, `voices-thf.bin` (about 1.4 MB, fetched when the mission starts).
From this folder, with the Kokoro model and the voices next to the scripts as above (plus `am_puck`, `bf_emma` and `bf_isabella`):

1. `node thf-lines.mjs > thf-lines.json`
2. `node render_thf.mjs thf-lines.json out_thf`
3. `python3 pack_thf.py out_thf ../../voices-thf.bin`, then change the `?v=` on `THF_VOX.url` in `index.html`.

Jaxon is `bm_fable` and `am_puck` blended 60/40 at 1.08 speed, pitched up a touch and squashed. Brayden is `bm_lewis` and `am_fenrir`
blended 50/50 at 0.97 speed, pitched down with some gravel. Both get Madman's broad Australian vowels. The sergeant is `bm_george` and
`bm_daniel` blended 60/40, and the constable is `bf_emma` and `bf_isabella` blended 60/40.

## Warren

What people say in Warren is `LINES` in `townsfolk.mjs`. It goes in its own pack, `voices-town.bin` (about 1.6 MB, fetched when you get near town),
which also has the thieves', the cops' and the truckie's lines for when they're at home there. From this folder, with the model and voices as above (plus the others named in `WHO` in `render_thf.mjs`):

1. `node town-lines.mjs > town-lines.json`
2. `node render_thf.mjs town-lines.json out_town all town-soft.json`
3. `python3 pack_thf.py out_town ../../voices-town.bin`, then change the `?v=` on `TW_VOX.url` in `index.html`.

To redo only some people, give their keys in place of `all`, like `shaz,merv`. `WHO` has each person's two blended voices, their share and speed,
and `FX` in `pack_thf.py` has the pitch and tone. The broad accent garbles some lines, so everyone in town gets a milder one (`mild`).
`town-soft.json` lists the lines of the thieves, the cops and the truckie that need the milder one too.

## The story

What people say in the story is written straight into the missions in `story-acts.mjs` (and `ring` in `story.mjs`, for the phone calls). It goes in its own pack,
`voices-story-v1.bin` (5.7 MB, fetched when you start a mission). From this folder, with the model and voices as above:

1. `node story-lines.mjs > story-lines.json` (it leaves out Matt and Angus, and anything the other packs already have)
2. `node render_thf.mjs story-lines.json out_story all story-soft.json`
3. `python3 pack_thf.py out_story ../../voices-story-v1.bin`, then `python3 add_rec.py ../../voices-story-v1.bin` to put Dazza's and Simon's recordings back in, and change the `?v=` on `SY_VOX.url` in `index.html`.

Dazza has two voices, one for each look (`dazza` and `dazzaf`). `story-soft.json` lists the lines that were hard to follow in the broad accent. `SAID` in `render_thf.mjs`
spells out a few one-word lines ("Nah.") by sound, because the model runs them together, and `keep` in `accents.mjs` gives "cake" and "kale" an ordinary vowel: in the broad accent
"cake" comes out as a slur. Listen to anything new with that vowel in it before it goes in.

Matt's and Angus's lines in the story come out of the main pack, so a new one goes in their CSVs like any other.

## Simon

He's been recorded (see "Dazza and Simon"). This is the computer voice he had before, which any new line gets until it's recorded too.

What Simon says when you ring him for a vehicle is `LINES` in `delivery.mjs`. It goes in its own pack, `voices-simon.bin` (fetched the first time you ring him). What he says in the story
is with everybody else's in `voices-story-v1.bin`. He's from Germany: `dePhon` in `accents.mjs` puts the accent on British phonemes ("vot", "zis", "nassing", "ze whole chop"), and
`DE_WORD` spells out what he says in German, so a new German word has to go in there too.
From this folder, with the model and voices as above:

1. `node simon-lines.mjs > simon-lines.json`
2. `node render_thf.mjs simon-lines.json out_simon all`
3. `python3 pack_thf.py out_simon ../../voices-simon.bin`, then change the `?v=` on `DV_VOX.url` in `index.html`.

`node tools/check-delivery.cjs awkward` says so if there's a line with no recording.
