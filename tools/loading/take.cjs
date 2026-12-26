// Sets up each picture in the game and photographs it, ready for posters.py to paint: node take.cjs [--look] [name...]
// All of them if none are named. It wants the game on port 3000 (or BASE). They go in $WORK, a folder in the temporary directory unless you say.
// --look only takes a quick snap of each, as the game draws it, for getting somebody's arms right.
const S = require('./studio.cjs'), fs = require('node:fs'), path = require('node:path'), args = process.argv.slice(2), look = args.includes('--look'), read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const html = read('../../index.html'), MOD = n => html.match(new RegExp(`\\./${n}\\.mjs(\\?v=\\d+)?`))[0];      // the same copy of a file that the game's using
(async () => {
  let names = args.filter(a => !a.startsWith('--')); if (!names.length) names = [...read('scenes.js').matchAll(/^    (?:async )?(\w+)\(\) \{$/gm)].map(m => m[1]); fs.mkdirSync(S.WORK, { recursive: true });
  for (const name of names) { const t0 = Date.now(), s = await S.boot(); try {
    await s.ev(`window.MOD = n => (${JSON.stringify(Object.fromEntries(['story-acts', 'story-place', 'fun-props'].map(n => [n, MOD(n)])))})[n]; (async () => { SY.acts = await import(MOD('story-acts')); })()`);
    for (const f of ['hands.js', 'wear.js', 'pose.js', 'rig.js', 'scenes.js']) await s.ev(read(f)); await s.ev('STU.time(16.5); void 0');
    fs.writeFileSync(path.join(S.WORK, name + '.json'), await s.ev(`(async () => { window.SC = await SCENES.${name}(); return JSON.stringify({ ...SC, figs: SC.figs.length }); })()`));
    if (look) fs.writeFileSync(path.join(S.WORK, name + '-look.jpg'), Buffer.from(await s.ev('PEEK({ ...SC, W: 1280, H: 720 })'), 'base64'));
    else for (const [w, code] of [['b', "{ ...SC, mid: SC.midb || SC.mid, box: SC.boxb || SC.box, W: 2400, H: 1350, only: 'rest' }"], ['f', "{ ...SC, W: 2400, H: 1350, only: 'figs' }"]]) await s.take(`${name}-${w}`, code);
    console.log(name, ((Date.now() - t0) / 1000).toFixed(1) + ' s', s.logs.slice(0, 3).join(' | ')); } catch (e) { console.error(name, String(e.message).slice(0, 700)); process.exitCode = 1; } await s.browser.close(); }
})();
