// Bird's Eye. Crispin's got investors over for a very long lunch, and by three o'clock they'll have given him ten million dollars. You have a
// look over his fence with Angus's camera drone, and then you take the crop duster over and serve them something. Who's at the table, what they
// say, the flying, and the four courses. The table itself and the muck are in story-lunch.mjs, the resort's in story-place.mjs, and what G can do
// is in syHost in index.html, as it is for the rest of the story (see story-acts.mjs).
import * as THREE from 'three';
import { voice, shot, must, pick, play, Quips } from './story.mjs?v=8';
import * as PL from './story-place.mjs?v=5';
import { Kit } from './fun-props.mjs?v=5';
import { PERCH, perch } from './seats.mjs?v=8';
import { toChest } from './hands.mjs?v=3';
import { smokePool } from './story-fire.mjs?v=5';
import { Lunch, Muck, Stars, TABLE, SEATS, SPOT, COLOURS, grub, rocket, sight } from './story-lunch.mjs?v=2';

const PI = Math.PI, HP = PI / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), rnd = (a, b) => a + Math.random() * (b - a), face = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]), over = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), any = L => L[Math.floor(Math.random() * L.length)], ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
// (the end of a scene that's going somewhere else: dark before it's over, so there's never a flash of anything in between)
const FADE = G => G.shut();
function* tick() { return yield dt => dt || false; }
const V = new THREE.Vector3(), W = new THREE.Vector3(), X = new THREE.Vector3();
// the resort's own places, as [x, y, z] in the world, and the way somebody faces there
const G3 = (a, b, h) => { const [x, z] = PL.spot(a, b); return [x, PL.PLACE.y + h, z]; }, UP = PL.facing(0), DOWN = PL.facing(PI), IN = PL.facing(HP), OUT = PL.facing(-HP);

/* ---------- who's at the table ---------- */
const bits = (par, list) => { const k = new Kit(); list(k); const m = k.mesh(false); m.userData.trim = true; par.add(m); return m; };
const bow = c => k => { for (const s of [-1, 1]) k.tube(.012, .055, c, s * .034, .415, .148, 0, 0, s * HP, 7, .03); k.ball(.016, c, 0, .415, .152, 1, 1, .8, 7); }, pearls = y => k => { for (let i = 0; i < 17; i++) { const t = i / 17 * 2 * PI; k.ball(.0115, 0xfbf6ea, Math.sin(t) * .088, y - (1 + Math.cos(t)) * .022, .018 + Math.cos(t) * .108, 1, 1, 1, 6); } };
const shade = (c, band) => k => k.tube(.25, .012, c, 0, .3, .012, -.06, 0, 0, 24).tube(.142, .09, c, 0, .35, .008, -.02, 0, 0, 18, .125).tube(.145, .026, band, 0, .322, .009, -.03, 0, 0, 18, .142), bib = k => k.box(.19, .2, .012, 0xffffff, 0, .29, .186, -.1).box(.1, .07, .012, 0xffffff, 0, .405, .158, -.35);
const guest = (name, top, legs, shoe, look, extra, o = {}) => ({ name, size: o.size || 1, paint: { top, legs, shoe, sleeve: o.sleeve ?? .97 }, extra: (T, P) => extra?.(P), look: { m: .15, w: .5, skin: 0, hc: 0, hat: 'none', shirt: 'drill', sc: 5, legs: 'long', lc: 4, shoes: 'boots', shc: 2, gl: 'none', fh: 0, ...look } });
const hatOn = (P, list) => { P.hat.clear(); bits(P.hat, list); };
export const GUESTS = {
  barnaby: guest('Barnaby', 0xf7df86, 0xf2aebb, 0xa8713f, { h: .34, w: 1, m: 0, hair: 'bald', hc: 4, gl: 'reading', fh: 1 }, P => { bits(P.torso, bow(0xc2385a)); bits(P.torso, bib); }),
  prudence: guest('Prudence', 0xc8c3dc, 0xbdb8d2, 0x3c3a48, { g: 'f', h: .72, w: .18, hair: 'bob', hc: 2, gl: 'reading' }, P => bits(P.torso, pearls(.452))),
  percy: guest('Percy', 0xbfe9d2, 0xf7f3e6, 0xf2efe4, { h: .92, w: .15, hair: 'crop', hc: 1, hat: 'cap', hatc: 1, shirt: 'tee' }, P => hatOn(P, shade(0xf7f3e6, 0x3a9a78)), { sleeve: .4 }),
  cordelia: guest('Cordelia', 0xdcc6f4, 0xf7efe6, 0xe8d6b8, { g: 'f', h: .5, w: .4, hair: 'long', hc: 0, hat: 'cap' }, P => { hatOn(P, shade(0xf4e8cf, 0xb07fd6)); bits(P.torso, pearls(.45)); }),
  hugo: guest('Hugo', 0xb7dbf7, 0xf3ead2, 0xffffff, { h: .6, w: .75, m: .2, hair: 'crop', hc: 3, fh: 2, shirt: 'tee' }, P => bits(P.torso, bow(0x2f62a0)), { sleeve: .4 }),
  venetia: guest('Venetia', 0xffc7ae, 0xfbe6d8, 0xd98f74, { g: 'f', h: .35, w: .7, hair: 'curls', hc: 4, gl: 'sunnies' }, P => bits(P.torso, pearls(.45))),
  rupert: guest('Rupert', 0xf9c6d6, 0xcfe3f4, 0xf6f2ea, { h: .78, w: .5, m: .3, skin: 4, hair: 'buzz', hc: 2, shirt: 'drill' }, P => bits(P.torso, bow(0x35304a))),
  imogen: guest('Imogen', 0xfdf3ab, 0xffffff, 0xf2efe4, { g: 'f', h: .66, w: .3, skin: 2, hair: 'pony', hc: 1, shirt: 'tee' }, P => bits(P.torso, pearls(.45)), { sleeve: .4 }),
};
const WHO = Object.keys(GUESTS), SHOOT = ['steve1', 'steve2', 'steve3'];

/* ---------- what they say ---------- */
const phone = who => (text, o) => voice(who)(text, { phone: true, ...o });
const madman = voice('madman'), dazza = voice('dazza'), crispin = voice('crispin'), big = voice('bigsteve'), lil = voice('lilsteve'), steve = voice('steve'), simon = voice('simon'), angus = voice('angus'), boss = phone('boss'), prudence = voice('prudence'), barnaby = voice('barnaby'), radio = phone('madman'), waiter = phone('simon'), shed = phone('angus');
const OPEN = [
  madman('Jeez, Angus. It’s still dripping.', { gap: .4 }), angus('Hey! Perfect timing. I need someone to fly something, and I need someone to remind me what I was doing.', { gap: .2 }), madman('The drone, Angus.', { gap: .2 }), angus('The drone! Yes. It’s got a camera. It’s also got half my lunch in it, so fly it level.', { gap: .2 }),
  simon('Good afternoon. I come from the gentleman with the hat. I have delivered two hundred oysters, one cheese, and a swan.', { gap: .4 }), madman('A swan?', { gap: .25 }), simon('It is made of ice. It is also a rental.', { gap: .4 }),
  madman('Bastard tried to burn us out last night, and today he’s having oysters.', { gap: .2 }), simon('He has investors. An investor is a person who has so much money that he must have lunch about it.', { gap: .35 }), simon('At three o’clock they give him ten million dollars. There is a very large cheque. It did not fit in the car.', { gap: .4 }),
  madman('Get that thing over his fence, Dazza. I wanna know what he’s selling ’em.', { gap: .15 }), dazza('Yeah.', { gap: .15 }), angus('Loaded and ready. Go get it.'),
];
const GO = radio('Over the fence and down to the green. Get us a photo of whoever he’s feeding.'), THEM = [radio('Who the hell are they? One of ’em’s wearing pink pants.'), radio('Get in close. I wanna hear what he’s telling ’em.')], FAR = new Quips([radio('You’ve drifted off. I can’t hear him.'), radio('Closer, Dazza. All I’m getting is cutlery.'), radio('Get back in there. It was just getting good.')], 3);
const BEE = [big('What’s that buzzing?', { gap: .2 }), lil('It’s a big bee.', { gap: .3 }), big('That’s not a bee, Steve.', { gap: .2 }), lil('…It’s a really big bee.')];
const PITCH = [
  crispin('Ladies. Gentlemen. Barnaby. Look around you. What do you see?', { gap: .35 }), barnaby('Dirt.', { gap: .3 }), crispin('Potential! In one year, every farm from here to the river will be golf.', { gap: .35 }), prudence('And the farmers?', { gap: .3 }), crispin('They adore us. One of them waved at me last night. With a shotgun.', { gap: .4 }),
  crispin('I give you… the Back Nine! The machinery sheds. The silos. And the ninth: a place of quiet reflection.', { gap: .4 }), prudence('What is the large grey one?', { gap: .35 }), crispin('Ah. That’s Mummy’s.', { gap: .3 }), prudence('What is it?', { gap: .35 }), crispin('I’ve no idea. It has no windows, and I’m told it hums.', { gap: .5 }), barnaby('Will there be pudding?', { gap: .35 }), crispin('And when I have your cheque, I shall have their farm by Friday.', { gap: .3 }),
];
const FRIDAY = radio('Friday? He’s selling ’em our bloody farm! Get a photo of those plans!'), GOTCHA = [crispin('That is not a bee. Steve! My seven iron!'), radio('They’ve seen you. Don’t sit still!')], BOMBS = [radio('Angus. Is your lunch still in that thing?', { gap: .2 }), radio('Dazza. Drop it on him.')], MISS = new Quips([radio('Left a bit. There’s plenty more in there.'), radio('That was a good pie, too. Go again.'), radio('Wait till he’s under the ring, mate.')], 2), BREAD = [crispin('Ah! The bread.', { gap: .6 }), barnaby('Is there gravy?', { gap: .3 })], RUN = radio('Ha! Now piss off out of there before they work out how to hit it!'), IDEA = [radio('…Angus.', { gap: .4 }), radio('How much bigger can we go?')];
const FORE = new Quips([steve('Fore!', { as: 'steve1' }), steve('Fore! Sorry! Fore!', { as: 'steve2' }), crispin('Keep your head down, Steve!'), steve('It’s the wind!', { as: 'steve3' }), crispin('That’s a forty-dollar ball!'), steve('I used to be good at this!', { as: 'steve1' }), lil('Can we keep it?'), crispin('You’re fired! Not you, Steve. The other Steve.')], 6.5), OUCH = [radio('It’s all right! It only dented the lunch!'), radio('One more of them and it’s gone!')];
const TOLD = [
  madman('And that’s the yard. That’s our whole yard, with golf all over it.', { gap: .15 }), madman('First hole, the sheds. Fourth hole, the silos. And the ninth…', { gap: .6 }), madman('The ninth hole’s the dunny.', { gap: .6 }), dazza('Nah.', { gap: .4 }), madman('And what’s that big grey thing?', { gap: .2 }), simon('It says: Mummy’s. It is a shed with no windows.', { gap: .3 }), madman('Who needs a shed with no windows?', { gap: .35 }), simon('Mushrooms, perhaps.', { gap: .6 }),
  madman('If he gets that cheque, we’re golf by Friday.', { gap: .7 }), madman('Angus. What’s left in the plane?', { gap: .3 }), angus('Pig shit. It’s all that was mixed.', { gap: .45 }), madman('How much?', { gap: .2 }), angus('Nineteen hundred litres. It’s been in the sun all day.', { gap: .5 }), madman('…So it’s warm.', { gap: .5 }), simon('I have here also the menu. Entrée, main course, dessert, and coffee.', { gap: .6 }), madman('Dazza. Can you fly that thing?'),
], BEAUTY = madman('Beauty.'), ENOUGH = madman('Near enough. Hop in.'), THOUGHT = madman('That’s what I thought.'), LOW = angus('Stay low, go slow, and don’t breathe in.');
const ENTREE = waiter('Ladies and gentlemen. The entrée.'), RIGHT = radio('Right along the table, Dazza. Put the ring on it and let it go!'), HIGH = new Quips([radio('You’re too high! It’s just blowing away!'), radio('Lower, mate! Get down amongst it!')], 7), SHORT = new Quips([radio('You’ve missed half of ’em! Go round again!'), radio('That’ll grow nice grass. Have another go!'), radio('Close! Bring it round!')], 5), EMPTY = shed('Hang on. I’ll stir up some more.');
const SERVED = [lil('That’s not rain, sir.', { gap: .9 }), crispin('…Nobody panic. It’s organic.', { gap: .7 }), barnaby('Mm. Is that the truffle?', { gap: .6 }), crispin('Into the tent! Everyone into the tent!')];
const MAIN = waiter('The main course will be served in the tent.'), FILL = radio('They’re all in the tent! Fill it up!'), DARK = [barnaby('Who’s turned the lights out?', { gap: .5 }), prudence('Crispin. The roof.', { gap: .5 })], BANGER = [big('Permission to use the fireworks, sir?', { gap: .2 }), crispin('They’re for the CHEESE, Steve!', { gap: .6 }), crispin('…Oh, fire them!')];
const DUCK = radio('Fireworks! He’s shooting bloody fireworks at you!'), RACK = radio('Get the little bloke! Dump it on his rockets!'), AHA = [big('Steve… is it meant to be sideways?')], AWAY = [waiter('Dessert is leaving.', { gap: .3 }), prudence('Drive, you imbecile!'), radio('They’ve got the cheque! Don’t let ’em get to the bank!')];
const CHASE = [[barnaby('I’ve still got a spoon!'), 1], [prudence('Faster, Percy!'), 0], [barnaby('Is this the scenic route?'), 1], [radio('The front one’s got the cheque on it! Get it!'), 0]], HALF = radio('They’re halfway to town, mate!'), TIPPED = new Quips([radio('That’s one off the road!'), radio('Ha! Look at ’em go!'), radio('Served!')], 2), CLEAR = [prudence('…It won’t clear.', { gap: .7 }), barnaby('I thought it was a marvellous lunch.')];
const WHERE = [lil('He’s in the dunny, sir. I mean, you’re in the dunny, sir.', { gap: .3 }), crispin('It’s OCCUPIED, Steve!')], HIDING = [waiter('Would the gentleman like coffee?', { gap: .3 }), radio('He’s hiding in the bloody dunny! Give him the lot!')];

/* ---------- how they hold themselves ---------- */
const sat = (Q, n) => { perch(n.P, n.s || .9, PERCH.bench, Q); if (n.root) Q.bodyY += .78; };
// a hand on the flute, k: how far along it. It's held across their mouth and out to the right
const keys = k => (P, s, t) => { toChest(P, 1, 'head', t.at.set(-k, .078, .185)); t.at.x *= s; t.f.set(s > 0 ? -.35 : -.2, .55, s > 0 ? -.6 : .55); t.p.set(s > 0 ? -.3 : -.55, -.2, s > 0 ? -.9 : -.75); t.e.set(.75, -.6, .1); t.part = 'bar'; return ['hold', .9]; };
const KL = keys(.19), KR = keys(.42);
export const POSES = {
  // at the table, having lunch. (What's in their hands goes up and down by itself: see eat)
  dine: (Q, t, k, m, n) => { sat(Q, n); const b = Math.max(m.bite || 0, m.sip || 0); Object.assign(Q, { L: 'thigh', R: 'thigh', headX: .1 - .14 * b, torsoX: .06 - .05 * b }); return [0, 0]; },
  // at the table, when it lands on them. And stood there after it has: arms out, dripping
  agog: (Q, t, k, m, n) => { sat(Q, n); const w = Math.sin(t * 15) * .1; Object.assign(Q, { shLx: -2.3 + w, shRx: -2.2 - w, shLz: .5, shRz: -.5, elL: -.7, elR: -.7, gL: 'flat', gR: 'flat', headX: -.3, torsoX: -.16 }); return [0, 0]; },
  stew: (Q, t, k, m, n) => { sat(Q, n); Object.assign(Q, { shLx: -.5, shRx: -.5, shLz: .75, shRz: -.75, elL: -.7, elR: -.7, gL: ['flat', .8], gR: ['flat', .8], headX: .12, torsoX: .02 }); return [.3, -.3]; },
  drip: (Q, t) => { Object.assign(Q, { shLx: -.15, shRx: -.15, shLz: .62 + Math.sin(t * 2) * .02, shRz: -.62 - Math.sin(t * 2) * .02, elL: -.25, elR: -.25, gL: ['flat', .8], gR: ['flat', .8], headX: .18, torsoX: .05 }); return [0, 0]; },
  flute: (Q, t) => { Object.assign(Q, { L: KL, R: KR, headX: .06 + Math.sin(t * 1.7) * .03, torsoX: .02, torsoY: Math.sin(t * .9) * .08, torsoZ: Math.sin(t * 1.3) * .03 }); return [0, 0]; },
  // looking up at something they don't like the look of; and then it's coming down
  gawp: (Q, t) => { Object.assign(Q, { shLx: -.15, shRx: -.15, shLz: .5, shRz: -.5, elL: -.35, elR: -.35, headX: -.55, torsoX: -.1 }); return [0, 0]; },
  help: (Q, t) => { const w = Math.sin(t * 14) * .08; Object.assign(Q, { shLx: -2.7 + w, shRx: -2.7 - w, shLz: .25, shRz: -.25, elL: -.35, elR: -.35, haL: [0, 0, .9], haR: [0, 0, .9], gL: 'flat', gR: 'flat', headX: -.45, torsoX: -.08 }); return [0, 0]; },
};
for (const k of ['dine', 'agog', 'stew']) POSES[k].sits = true;      // (so a close-up of them's lower down)
const FLAP = { shLx: -2.6, shRx: -2.6, shLz: .5, shRz: -.5, elL: -.6, elR: -.6, gL: 'flat', gR: 'flat' };

/* ================================================================
   THE LUNCH, all set out, and everybody at it
   ================================================================ */
let E = null;      // (the lot of it, for as long as the mission's on)
const ROOF = [75, 6, 8.4];
// how high the top of whatever's there is, in the world: the tent's roof, the table, or the grass. Nothing, if it's out of the resort
function heights(G) {
  const P = G.GOLF.place, y = PL.PLACE.y; return (a, b) => {
    if (!P.tent.down && Math.abs(a - ROOF[0]) < ROOF[1] && Math.abs(b) < ROOF[2]) { const m = Math.max(Math.abs(a - ROOF[0]) / ROOF[1], Math.abs(Math.abs(b) - ROOF[2] / 2) / (ROOF[2] / 2)); return y + 3.3 + 3.1 * (1 - m) ** 1.75 - ease(P.tent.full || 0) * 1.5 * Math.sin(PI * Math.min(1, m * 1.05)); }
    if (Math.abs(a - TABLE.a) < TABLE.w / 2 && Math.abs(b - TABLE.b) < TABLE.half) return y + TABLE.h; if (Math.hypot(a - 54, b) < 2.4) return y + .6; return PL.inside(...PL.spot(a, b)) ? y + .03 : null; };
}
class Do {
  constructor(G) { this.G = G; G.resort(); this.lunch = new Lunch(G); this.muck = new Muck(G, smokePool(G), heights(G)); this.stars = new Stars(G); this.sight = sight(G); this.holds = []; this.eating = new Set(); this.hums = {}; G.paints(smokePool(G).mesh, G.GOLF.place.root); }      // (the lot of it ready to draw while it's dark, so the first splash doesn't stop the game)
  step(dt) { const l = this.G.S0.ppl.get('lilsteve'); if (l?.sy.flute) l.sy.flute.visible = l.sy.pose === 'flute'; this.lunch.chairs.step(dt); this.muck.step(dt); this.stars.step(dt); eat(this, dt); this.lumpsGo?.(dt); }
  clear() { this.lunch.clear(); this.muck.clear(); this.stars.clear(); this.sight.material.dispose(); this.holds = []; if (this.bare) this.bare.visible = true; }
}
// (there's only ever one of it. Another go at it starts with a clean table)
function lunchOn(G) { if (E && E.G !== G) E = null; if (!E) { const e = E = G.feast = new Do(G); G.after = () => { if (E === e) E = null; e.clear(); G.muck(null, false); }; } G.also((function* () { const e = E; for (;;) { const dt = yield* tick(); e.step(dt); } })()); return E; }
// everybody in their chairs, with an oyster in one hand and something cold in the other
function seated(G) {
  WHO.forEach((k, i) => { const [a, b, q] = SEATS[i], n = G.put(k, ...PL.spot(a, b), PL.facing(q), 'dine'); n.sy.seat = i; n.sy.due = 1 + i * .7; n.sy.solid = true; if (!n.sy.shell) {
    const o = G.prop(new Kit().ball(.045, 0x7d7a72, 0, 0, 0, 1.3, .36, .9, 9).ball(.03, 0xded9cd, 0, .012, 0, 1.2, .4, .85, 8).mesh(false)), g = G.prop(new Kit().tube(.03, .006, 0xe6eef0, 0, -.1, 0, 0, 0, 0, 9).tube(.005, .09, 0xe6eef0, 0, -.055, 0, 0, 0, 0, 6).tube(.012, .1, 0xe9cd7a, 0, .04, 0, 0, 0, 0, 9, .027).tube(.027, .03, 0xe6eef0, 0, .105, 0, 0, 0, 0, 9, .029).mesh(false));
    n.sy.shell = G.give(k, 'R', ['tin', 0], o, [0, 0, 0], [0, .01, 0]); n.sy.cup = G.give(k, 'L', ['tin', 0], g, [0, 0, 0], [0, 0, 0]); } n.sy.shell.visible = n.sy.cup.visible = true; E.eating.add(k); });
  const c = G.put('crispin', ...PL.spot(...SPOT.crispin), DOWN, ''); c.sy.solid = true; const b = G.put('bigsteve', ...PL.spot(...SPOT.clip), DOWN + .2, 'clip'); clipboard(G); b.sy.solid = true;
  const l = G.put('lilsteve', ...PL.spot(...SPOT.flute), OUT - .2, 'flute'); if (!l.sy.flute) { const f = G.prop(new Kit().tube(.0115, .67, 0xc9ced2, 0, 0, 0, 0, 0, HP, 9).tube(.014, .05, 0xaab0b4, .3, 0, 0, 0, 0, HP, 9).ball(.012, 0xd9a534, .22, .008, .004, 1.4, .6, 1, 6).mesh(false)); f.position.set(-.24, .078, .182); G.own('lilsteve').head.add(f); l.sy.flute = f; } l.sy.flute.visible = true;
  return c;
}
function clipboard(G) {
  const m = G.who('bigsteve').sy; if (m.list?.parent) return; m.list = G.give('bigsteve', 'L', 'clip', G.prop(new Kit().box(.22, .3, .014, 0xb98a55, 0, 0, 0).box(.19, .26, .006, 0xffffff, 0, -.01, .01).box(.09, .03, .02, 0x9aa1a5, 0, .135, .012).mesh()), [HP - .5, PI, 0], [-.02, .02, .06]);
  G.give('bigsteve', 'R', ['pen', 0], G.prop(new Kit().tube(.006, .14, 0x2456c9, 0, 0, 0, 0, 0, 0, 8).mesh()), [-.7, 0, -.35], [0, .03, .05], true);
}
// an oyster, and then a drink, over and over. Barnaby's twice as fast at it as anybody
function eat(e, dt) {
  for (const k of e.eating) { const n = e.G.S0.ppl.get(k), s = n?.sy; if (!s || s.pose !== 'dine') continue; if ((s.due -= dt) < -2.4) { s.due = k === 'barnaby' ? rnd(.1, .5) : rnd(1.5, 4.5); s.turn = !s.turn; } const u = s.due > 0 ? 0 : ease(-s.due / .7) * (1 - ease((-s.due - 1.5) / .8)); s.bite = s.turn ? u : 0; s.sip = s.turn ? 0 : u; const H = s.has; if (H?.R) H.R.how[1] = s.bite; if (H?.L) H.L.how[1] = s.sip; }
}
// hands off the food. how: what they do instead
function stopEating(G, how) { for (const k of WHO) { const s = G.who(k).sy; E.eating.delete(k); if (s.shell) s.shell.visible = s.cup.visible = false; s.pose = how; } }
const brown = (G, k, much = 1) => { G.muck(k, much); G.who(k).sy.brown = Math.max(G.who(k).sy.brown || 0, much); };

/* ================================================================
   THE DRIVING RANGE, once they've noticed. They hit it at where you're going to be, so be somewhere else: hang about and they've got you.
   Each one's a real ball on a real arc, and anything in the way of it stops it.
   o: at, vel (whatever they're hitting it at), r (how big that is), far (how far they'll have a go from), go() (how long between them), off() (how
   far out they are), on() (are they?), ouch(v, p) (it's hit)
   ================================================================ */
const T_OFF = [[41, 'steve1'], [46, 'steve2'], [51, 'steve3']];
// both hands on a golf club, u: how far round they've got it (-1 right back, 0 at the ball, 1 all the way through), a: the size of that
export function swing(c, u, a) { const q = u * 2.6, d = V.set(Math.sin(q), -.88 * Math.cos(q), .47 * Math.cos(q)).normalize(); c.hold.at.set(u * .12, -.02 + .5 * a, .33 - .1 * a); c.hold.q.setFromUnitVectors(X.set(0, -1, 0), d); c.quaternion.copy(c.hold.q); c.position.copy(c.hold.at); }
// m.sw: how long till they hit it (less than nothing) and since they did
POSES.golf = (Q, t, k, m) => { const s = m.sw ?? 9, u = s < -.8 || s > 1.5 ? 0 : s < -.2 ? -ease((s + .8) / .6) : s < 0 ? -ease(-s / .2) : s < .28 ? ease(s / .28) : s < .8 ? 1 : ease((1.5 - s) / .7), a = Math.abs(u); Object.assign(Q, { torsoX: .32 * (1 - a * .55), torsoY: u * 1.1, hipL: -.16, hipR: -.16, kneeL: .24, kneeR: .24, headX: .28 * (1 - a) }); if (m.club) { swing(m.club, u, a); Q.L = Q.R = ['stick', m.club.hold]; Q.lock = 1; } return [0, 0]; };
function golfers(G, list = T_OFF) {
  return list.map(([a, k]) => { const n = G.put(k, ...PL.spot(a, -61.5), UP - HP, 'golf'); if (!n.sy.club) { const c = new Kit().tube(.009, .93, 0xb9c0c4, 0, -.465, 0, 0, 0, 0, 8).tube(.014, .26, 0x1c1d21, 0, -.13, 0, 0, 0, 0, 8).box(.12, .05, .03, 0x9aa1a5, -.04, -.93, .01).mesh(); G.own(k).torso.add(G.prop(c)); c.hold = { at: new THREE.Vector3(), q: new THREE.Quaternion(), way: -1, L: .06, R: .19, e: [.5, -.85, -.1] }; swing(c, 0, 0); n.sy.club = c; } n.sy.club.visible = true; n.sy.sw = 9; return { n, a, sw: 9 }; });
}
function* range(G, clubs, o) {
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff }), pale = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .5, depthWrite: false }), geo = new THREE.SphereGeometry(o.size || .12, 10, 7), tail = new THREE.CylinderGeometry(.075, .01, 3.4, 6, 1, true).rotateX(HP).translate(0, 0, -1.7), balls = [], p = new THREE.Vector3(), q = new THREE.Vector3(), from = new THREE.Vector3(); let next = o.first ?? 2.2, turn = 0;
  const strike = g => {
    from.set(...G3(g.a, -60.6, .25)); let t = 1; for (let i = 0; i < 3; i++) { p.copy(o.at).addScaledVector(o.vel, t); t = clamp(p.distanceTo(from) / (o.hard || 40), .75, 3.4); } const off = o.off(), a = Math.random() * 2 * PI; p.x += Math.cos(a) * off; p.z += Math.sin(a) * off; p.y += (Math.random() - .5) * off;
    let b = balls.find(b => !b.on); if (!b) { if (balls.length > 11) return; b = { m: G.prop(new THREE.Mesh(geo, white)), v: new THREE.Vector3() }; b.m.add(b.tail = new THREE.Mesh(tail, pale)); b.tail.frustumCulled = false; balls.push(b); } b.on = true; b.t = 0; b.far = 1e9; b.m.visible = b.tail.visible = true; b.m.position.copy(from); b.v.copy(p).sub(from).divideScalar(t); b.v.y += 4.9 * t; G.sySfx('drive', from, 1, .94 + Math.random() * .12, 45); o.say?.();
  };
  try { for (;;) {
    const dt = yield* tick(), on = o.on(); next -= dt; for (const g of clubs) { const s = g.n.sy; if (!s || s.pose !== 'golf') continue; s.face = Math.atan2(o.at.x - g.n.pos.x, o.at.z - g.n.pos.z) - HP; const was = g.sw; g.sw = s.sw = was + dt; if (was < 0 && g.sw >= 0) strike(g); }
    if (next <= 0 && on) { const g = clubs[turn++ % clubs.length]; if (g.n.sy?.pose === 'golf' && Math.hypot(o.at.x - g.n.pos.x, o.at.z - g.n.pos.z) < o.far) { g.sw = -.8; next = o.go(); } else next = .4; }
    for (const b of balls) {
      if (!b.on) continue; b.t += dt; const m = b.m.position; q.copy(m); b.v.y -= 9.8 * dt; m.addScaledVector(b.v, dt); if (b.tail.visible) b.m.lookAt(p.copy(m).add(b.v)); if (b.t > 7) { b.on = b.m.visible = false; continue; }
      // the closest it got on the way, to where whatever it's after was by then
      const L = p.copy(m).sub(q).length() || 1e-6; p.divideScalar(L); const u = clamp((o.at.x - q.x) * p.x + (o.at.y - q.y) * p.y + (o.at.z - q.z) * p.z, 0, L), near = Math.hypot(q.x + p.x * u - o.at.x, q.y + p.y * u - o.at.y - .06, q.z + p.z * u - o.at.z);
      if (b.tail.visible && near < o.r && on) { b.v.multiplyScalar(-.18); b.tail.visible = false; o.ouch(b.v, m); continue; } if (b.tail.visible && near > b.far && b.far < o.r + 2.6) { G.sfx('m_swish', m, .8, 1.5, 6); b.far = -1; } else if (b.far >= 0) b.far = near;
      const h = b.t > .12 && L > .02 ? G.cast(q, p, L + .1) : null; if (h) { m.copy(q).addScaledVector(p, Math.max(0, h.distance - .12)); b.v.multiplyScalar(-.28); b.v.y = Math.abs(b.v.y) * .5; b.tail.visible = false; if (L / dt > 9) G.sfx('thud', m, .4, 2.1, 12); } const y = G.h(m.x, m.z) + .12; if (m.y < y) { m.y = y; b.v.multiplyScalar(.45); b.v.y = Math.abs(b.v.y); if (b.v.y < .5) b.v.y = 0; b.tail.visible = false; }
    }
  } } finally { white.dispose(); pale.dispose(); geo.dispose(); tail.dispose(); }
}

/* ================================================================
   THE CROP DUSTER
   It looks after itself: it always goes the same speed, it stops at the height you leave it at, and it won't fly into the ground. All you do is
   steer, go up and down, and hold the big button. Let go of the stick and it comes round for another go by itself, but never quite on the line.
   ================================================================ */
const SPEED = 31, TANK = 8, BALL = [36, 41, 11.5, 6.4];      // (metres a second; how long a full tank lasts; the big golf ball, and how big that is)
class Duster {
  constructor(G) {
    Object.assign(this, { G, w: 0, vy: 0, idle: 0, hp: 1, cy: 0, aim: null, away: false, off: rnd(5, 9), script: null, pow: 1, jolt: 0, dead: false, good: null, hits: 0, land: [0, 0], high: 0, t: 0, v: SPEED, s: null });
    G.plane('duster', ...PL.spot(-34, -250), UP); G.into('duster'); this.st = G.fly('duster', (st, dt) => this.step(dt)); this.tank = G.pour({ left: 1 }); this.hum = G.hum('gush', 30);
  }
  // put it somewhere, going that way: a, b, how high, and which way it's pointing
  put(a, b, h = 12, q = 0) { const [x, z] = PL.spot(a, b), A = this.st; A.pos.set(x, this.G.h(x, z) + h, z); A.yaw = this.cy = PL.facing(q); this.fresh(); }
  at(x, z, yaw, h = 14) { const A = this.st; A.pos.set(x, this.G.h(x, z) + h, z); A.yaw = this.cy = yaw; this.fresh(); }
  fresh() { const A = this.st; A.roll = A.pitch = this.w = this.vy = this.idle = this.jolt = 0; this.v = SPEED; this.s = null; this.away = false; this.script = null; A.landed = false; A.crashed = false; this.move(0); }
  move(dt) { const A = this.st; A.vel.set(Math.sin(A.yaw) * this.v, this.vy, Math.cos(A.yaw) * this.v); A.pos.addScaledVector(A.vel, dt); A.landed = false; A.spd = this.v; A.thr = .85; A.ng = .92; A.motor = 1; }
  // the lowest it'll go: whatever's under it or coming up, and a bit
  floor() {
    const { G, st: A } = this, s = Math.sin(A.yaw), k = Math.cos(A.yaw); let h = -1e9; for (const d of [2, 14, 27, 42]) { const x = A.pos.x + s * d, z = A.pos.z + k * d, [a, b] = PL.local(x, z); let y = G.h(x, z); if (!G.GOLF.place.tent.down && Math.abs(a - 75) < 9 && Math.abs(b) < 12) y = Math.max(y, PL.PLACE.y + 6.4); if (Math.hypot(a - 54, b) < 4) y = Math.max(y, PL.PLACE.y + 4.4); h = Math.max(h, y); } return h + 5.6; }
  // which way to lean to come round on it again. T: where it is, and yaw if it's best come at along a line
  round(T) {
    const A = this.st, dx = T.x - A.pos.x, dz = T.z - A.pos.z, d = Math.hypot(dx, dz), err = wrap(Math.atan2(dx, dz) - A.yaw); if (!this.away && Math.abs(err) > 1.1 && d < 150) { this.away = true; this.off = rnd(5, 10) * (Math.random() < .5 ? -1 : 1); } if (this.away && d > (T.out || 165)) this.away = false; if (this.away || d < (T.near || 70)) return 0;
    let to = err; if (T.yaw !== undefined && Math.abs(err) < 1.3) { const s = Math.cos(T.yaw - A.yaw) < 0 ? -1 : 1, ax = Math.sin(T.yaw) * s, az = Math.cos(T.yaw) * s, u = -(dx * ax + dz * az) + 75; to = wrap(Math.atan2(T.x + ax * u + az * this.off - A.pos.x, T.z + az * u - ax * this.off - A.pos.z) - A.yaw); } return clamp(-to * 2.2, -1, 1); }
  // the same, for something that's off down a road: up behind it along the road, over the top of it, and when it's gone past, round and back in behind
  chase(T) {
    const A = this.st, W = T.way, s = this.s = W.find(A.pos.x, A.pos.z, this.s), [x, z, y] = W.at(s), side = (A.pos.x - x) * Math.cos(y) - (A.pos.z - z) * Math.sin(y); if (!this.away && s > T.s + 14) { this.away = true; this.off = (side < 0 ? -1 : 1) * 62; } if (this.away && s < T.s - 46) this.away = false;
    const [px, pz, py] = W.at(this.away ? s - 50 : s + clamp(Math.abs(side) * 1.1, 42, 100)), o = this.away ? this.off : 0; return clamp(-wrap(Math.atan2(px + Math.cos(py) * o - A.pos.x, pz - Math.sin(py) * o - A.pos.z) - A.yaw) * 2.2, -1, 1);
  }
  step(dt) {
    const { G, st: A, tank } = this, I = G.input, c = q => clamp(q || 0, -1, 1), e = q => Math.sign(q) * Math.abs(q) ** 1.4, mine = !G.S0.scene && !this.script && !G.S0.end && !this.dead; this.t += dt; if (this.dead) return;
    if (this.script) { this.script(dt); this.move(dt); this.out(dt); return; }
    const lx = mine ? e(c(c(I.x) + c(I.kAD))) : 0, ly = mine ? -e(c(c(I.y) + c(I.kWS))) : 0, T = this.aim?.(); this.idle = Math.abs(lx) > .03 ? 0 : this.idle + dt; if (Math.abs(lx) > .2) this.away = false; let turn = lx;
    if (T && this.idle > .7) turn = (T.way ? this.chase(T) : this.round(T)) * clamp((this.idle - .7) / .6, 0, 1) * (T.way ? 1 : .88); this.v += ((T?.v?.(this) ?? SPEED) - this.v) * (1 - Math.exp(-1.3 * dt)); const far = T ? Math.hypot(T.x - A.pos.x, T.z - A.pos.z) : 0; if (T && !T.way && far > 330 && !(Math.abs(wrap(Math.atan2(T.x - A.pos.x, T.z - A.pos.z) - A.yaw)) < .5)) turn = this.back ||= wrap(Math.atan2(T.x - A.pos.x, T.z - A.pos.z) - A.yaw) > 0 ? -1 : 1; else this.back = 0;
    this.w += (turn - this.w) * (1 - Math.exp(-4.2 * dt)); A.yaw = wrap(A.yaw - this.w * .92 * dt); A.roll += (this.w * .98 - A.roll) * (1 - Math.exp(-7 * dt));
    // up and down. It won't go lower than it should, and somebody's told it 60 metres is high enough
    const low = this.floor(), y = A.pos.y; this.vy += (ly * 12 - this.vy) * (1 - Math.exp(-4 * dt)); this.vy = y < low ? Math.max(this.vy, (low - y) * 2.4 + .6) : Math.max(this.vy, (low - y) * 1.9); if (y > low + 34) this.vy = Math.min(this.vy, 0); A.pitch += (-Math.atan2(this.vy, this.v) * 1.15 - A.pitch) * (1 - Math.exp(-8 * dt)); this.move(dt);
    // the big golf ball's full of air, so you bounce off it
    { const [x, z] = PL.spot(BALL[0], BALL[1]), dx = A.pos.x - x, dy = A.pos.y + 1 - PL.PLACE.y - BALL[2], dz = A.pos.z - z, d = Math.hypot(dx, dy, dz) || 1, r = BALL[3] + 2.6; if (d < r && !G.GOLF.place.popped) { const k = (r - d) / d; A.pos.x += dx * k; A.pos.y += Math.max(0, dy * k); A.pos.z += dz * k; if (!(this.boing > this.t)) { this.boing = this.t + .6; G.sfx('m_punch', A.pos, 1, .45, 40); G.pop('Boing!', 'bad'); this.ouch(.08); this.vy += 7; } A.yaw = wrap(A.yaw + clamp(wrap(Math.atan2(dx, dz) - A.yaw), -1, 1) * Math.min(1, dt * 6)); } }
    this.out(dt); if (this.hp < .45 && Math.random() < dt * 14) G.smoke(G.VEH.duster, .08, 2, 2.4);
  }
  // what's coming out of it, and where that's going to land
  out(dt) {
    const { G, st: A, tank, script } = this, M = E.muck, on = script ? !!script.pour : G.pouring && tank?.left > 0; if (tank) tank.on = on;
    const [t, h] = M.fall(A.pos.x, A.pos.y - .9, A.pos.z, A.vel.x * .9, A.vel.y - 3.2, A.vel.z * .9), up = A.pos.y - h; let x = A.pos.x + A.vel.x * .9 * t, z = A.pos.z + A.vel.z * .9 * t; this.pow = clamp(1 - (up - 17) / 13, .08, 1);
    if (on) { M.pour(dt, A.pos, A.yaw, A.vel, this.pow); if (!script) { tank.left = Math.max(0, tank.left - dt / TANK); this.high = this.pow < .55 ? this.high + dt : 0; } } this.hum.at(A.pos, on ? 1.1 : 0, 1);
    const q = this.aim?.()?.vel; if (q) { x -= q[0] * t; z -= q[1] * t; } const s = E.sight; s.visible = !script && !G.S0.scene && !G.S0.end && !!this.aim; if (s.visible) { this.land = [x, z]; s.position.set(x, h + .15, z); s.rotation.y = A.yaw; const good = this.good?.(x, z) && this.pow > .5; s.material.color.setHex(good ? 0xff4a32 : 0xffffff); s.material.opacity = (good ? .95 : .72) * (.35 + .65 * this.pow); s.scale.setScalar(1 + (1 - this.pow) * .9); }
  }
  ouch(k) { if (this.dead || this.safe) return; this.hp = Math.max(0, this.hp - k); this.jolt = Math.min(1, this.jolt + .35 + k * 2); this.hits++; this.G.sfx('crack', this.st.pos, .9, 1.1, 12); }
  // behind it and well above, looking down at where the ring is
  view(dt) { const { G, st: A } = this, P = A.pos; this.cy = wrap(this.cy + wrap(A.yaw - this.cy) * (1 - Math.exp(-3.6 * dt))); this.jolt = Math.max(0, this.jolt - dt * 1.6); const s = Math.sin(this.cy), k = Math.cos(this.cy), j = this.jolt * .7; V.set(P.x - s * 13.5 + rnd(-j, j), P.y + 14.2 + rnd(-j, j), P.z - k * 13.5 + rnd(-j, j)); W.set(P.x + s * 31, P.y - 8.4, P.z + k * 31); G.eye(V, W, 62, -this.w * .12, .3); }
  done() { this.hum.stop(); this.G.pour(null); this.G.fly('duster', null); E.sight.visible = false; }
}

/* ---------- fireworks, at you ---------- */
// They go up at where you'll be by the time they get there, and go off: near enough, and it's in your wing
class Battery {
  constructor(G, F) { this.G = G; this.F = F; this.list = []; this.i = 0; }
  // from there to there in t seconds. loose: it's got away from him, so it's along the ground and it isn't after anybody
  send(from, to, t, loose) { const i = this.i++, m = this.G.prop(rocket(i)), v = to.clone().sub(from).divideScalar(t); m.position.copy(from); this.list.push({ m, v, t, c: COLOURS[i % COLOURS.length], s: Math.random() * 6, loose }); this.G.sySfx('whizz', from, 1, rnd(.9, 1.15), 50); this.G.dust(from.x, from.y, from.z, 3, .7); }
  // at the plane, that far out
  shoot(from, off) { const P = this.F.st.pos, v = this.F.st.vel; let t = 1.4; for (let i = 0; i < 3; i++) { V.copy(P).addScaledVector(v, t); t = clamp(V.distanceTo(from) / 62, .7, 3.2); } const a = Math.random() * 2 * PI; V.x += Math.cos(a) * off; V.z += Math.sin(a) * off; V.y += rnd(-.4, .8) * off; this.send(from, V.clone(), t); }
  burst(r) { const { G, F } = this, p = r.m.position; E.stars.burst(p.x, p.y, p.z, r.c); for (let i = 0; i < (G.lite ? 3 : 6); i++) E.muck.puff(p.x + rnd(-1.5, 1.5), p.y + rnd(-1.2, 1.2), p.z + rnd(-1.5, 1.5), rnd(-2, 2), rnd(0, 1.5), rnd(-2, 2), rnd(2.4, 4), rnd(.9, 1.7), .6, i ? 0xe9e4da : r.c); G.sySfx('burst', p, 1.5, rnd(.85, 1.15), 70); if (Math.random() < .5) G.sySfx('crackle', p, .7, rnd(.9, 1.2), 60); r.m.removeFromParent(); r.m.geometry.dispose(); this.list.splice(this.list.indexOf(r), 1); r.then?.(p); if (r.loose || !F || F.dead) return; const d = p.distanceTo(F.st.pos); if (d < 9) { F.ouch(.05 + .07 * (1 - d / 9)); G.shake(.5); if (d < 6) G.pop('Hit!', 'bad'); } }
  step(dt) {
    for (const r of [...this.list]) { const p = r.m.position; r.t -= dt; p.addScaledVector(r.v, dt); const w = Math.sin(r.t * 9 + r.s) * (r.loose ? 4 : 1.6) * dt; p.x += w * r.v.z / 60; p.z -= w * r.v.x / 60; r.m.lookAt(W.copy(p).add(r.v)); for (r.e = (r.e || 0) + dt * (this.G.lite ? 32 : 70); r.e >= 1; r.e--) { const i = this.i2 = (this.i2 || 0) + 1 & 1; E.stars.one(p.x, p.y, p.z, -r.v.x * .08 + rnd(-1, 1), -r.v.y * .08 + rnd(-1, 1), -r.v.z * .08 + rnd(-1, 1), i ? 0xfff0c8 : 0xffb04a, rnd(.2, .42)); } if (r.t <= 0 || !r.loose && this.F && p.distanceTo(this.F.st.pos) < 3.4) this.burst(r); } }
}

/* ---------- what happens where it lands ---------- */
const LOO = PL.spot(...SPOT.loo), RACKED = PL.spot(...SPOT.rack);
let wet = 0;
function splash(G, p, a, b) {
  const { lunch } = E, P = G.GOLF.place, k = p.pow; lunch.dirt.land(a, b, 3.1, .92 * k); lunch.chairs.dirty(a, b, 2.4, .9 * k); if (!P.tent.down) P.tentDirt(a, b, 3.6, .85 * k); if (G.t > wet) { wet = G.t + .1; G.sySfx('slop', V.set(p.x, p.y, p.z), .35 + .6 * k, rnd(.75, 1.15), 34); }
  for (const [w, n] of G.S0.ppl) { if (n.veh || n.sy.out === false || w === 'lilsteve' || n.sy.dry) continue; const d = Math.hypot(n.pos.x - p.x, n.pos.z - p.z); if (d > 2.7 || n.pos.y > p.y + 2.6 || p.y > n.pos.y + 2.6) continue; brown(G, w, clamp(k * (1.35 - d / 4), .3, 1)); if (k > .5 && !n.sy.solid && !['tumble', 'down', 'getup'].includes(n.st)) { const t = Math.atan2(n.pos.x - p.x, n.pos.z - p.z); n.vel.set(Math.sin(t) * 2.4, 2.6, Math.cos(t) * 2.4); n.st = 'tumble'; n.t = 0; n.ko = false; n.hp = 60; if (w.startsWith('steve')) G.pop('Steve’s had some', 'good'); } }
}
// what you've been told about it lately, and the other things that go on all the time you're up there
function minder(G, F, done) {
  let was = 0, dry = 0, shy = 0; return G.also((function* () {
    for (;;) {
      const dt = yield* tick(); if (F.hp <= 0 && !F.dead) { F.dead = true; F.hum.at(F.st.pos, 0); G.ditch('duster'); E.sight.visible = false; yield 1.5; G.fail(F.why || 'They got you. Angus wants his plane back'); return; }
      if (G.S0.scene) { was = dry = shy = 0; continue; }
      if (F.high > .45 && HIGH.say(G, G.t)) F.high = 0;
      // (a go at it that didn't do it)
      if (F.tank.on) { was = Math.max(was, .01); dry = 0; shy += dt; } else if (was && !E.muck.pails.length && (dry += dt) > .7) { const d = done(); if (d < 1 && shy > .12) SHORT.say(G, G.t); was = shy = 0; }
      if (F.tank.left <= 0 && !E.muck.pails.length) { G.star(1, false); E.ran = true; G.hush(); G.line(EMPTY.who, EMPTY.text, EMPTY); for (let t = 0; t < 2.6;) t += yield* tick(); while (F.tank.left < .6) { const dt = yield* tick(); F.tank.left += dt * .35; } }
    }
  })());
}
const plate = (G, F, n, text, done, o = {}) => { F.safe = false; return G.goal(text, { right: () => 'Plane ' + Math.ceil(F.hp * 100) + '%', urgent: () => F.hp < .3, bar: [n, () => clamp(done(), 0, 1), 'good'], ...o }); };
// till that course is done. Nothing can hurt you from then till the next one, and if they'd only just got you there's no scene coming: you're on your way down
function* finish(F, done) { yield done; F.safe = true; while (F.dead || F.hp <= 0) yield; }
// the plane going over by itself, for the camera: from there, that high, and pouring from one place to another
function sweep(F, a, b, h, b0, b1, up = 24) { F.put(a, b, h); const f = () => { const [, q] = PL.local(F.st.pos.x, F.st.pos.z); f.pour = q > b0 && q < b1; F.vy += ((q > b1 + up ? 9 : 0) - F.vy) * .06; F.st.pitch = -F.vy / SPEED; }; F.script = f; }
// away it goes, out of the shot
const gone = F => { F.put(-120, 200, 40); const f = () => {}; f.pour = false; F.script = f; };

/* ---------- where everybody is, a course at a time ---------- */
const INSIDE = i => [[71, -6], [71.1, -4.3], [72.6, -5.4], [72.9, -3.2], [71.2, -2.5], [72.7, -1.1], [71.1, -.6], [73.2, 1]][i];
function inTent(G, k, i) { const n = G.put(k, ...PL.spot(...INSIDE(i)), OUT, 'drip'); n.sy.solid = true; return n; }
// fresh: you've started from here, so everything that's already been served has been
function messed(G, n) {
  const { lunch } = E, P = G.GOLF.place; for (let b = TABLE.b - 6; b <= TABLE.b + 6; b += 1.2) { lunch.dirt.land(TABLE.a + Math.sin(b) * .8, b, 3, .9); for (let i = 0; i < 2; i++) E.muck.stain(...PL.spot(TABLE.a + rnd(-4, 4), b), rnd(2, 4)); } lunch.chairs.list.forEach((c, i) => { lunch.chairs.over(i); lunch.chairs.dirty(c.a, c.b, 1, .9); }); stopEating(G, 'drip'); for (const k of WHO) brown(G, k); brown(G, 'crispin');
  if (n > 1) { for (let i = 0; i < 26; i++) P.tentDirt(75 + rnd(-5, 5), rnd(-8, 8), 3.6, .85); P.tentSag(.9); P.tentFall(.2, 1); for (const k of WHO) { const m = G.who(k); m.sy.out = false; m.root.visible = false; } }
  if (n > 2) { E.lunch.rack.rotation.set(1.45, SPOT.rack[2], 0, 'YXZ'); E.lunch.rack.position.y = .4; grub(E.lunch.rack, .9); }
}

/* ================================================================
   ENTRÉE, and MAIN. The table, and then the tent
   ================================================================ */
function* eyeServe(G, fresh) {
  let F, clubs, bat; G.star(1, true); yield* G.black(function* () { G.time(14.95); G.meUp(); lunchOn(G); E.ran = false; G.muck(null, false); E.lunch.dirt.clean(); E.muck.clean(); seated(G); clubs = golfers(G); F = new Duster(G); F.put(TABLE.a - 9, -262, 15); G.cam(dt => F.view(dt)); bat = new Battery(G, F); yield .35; }); G.locked = true; E.F = F; const tone = E.hums.flute ||= G.hum('flute', 16); G.also((function* () { for (;;) { yield* tick(); const n = G.S0.ppl.get('lilsteve'); if (n && !E.hit) tone.at(n.pos, .9); } })());
  let go = [2.6, 1.5]; G.also(range(G, clubs, { at: F.st.pos, vel: F.st.vel, r: 2.5, size: .2, hard: 52, far: 190, first: 7.5, go: () => rnd(...go), off: () => rnd(.5, 7.5), on: () => !G.S0.scene && !F.dead, ouch: () => { F.ouch(.05); if (F.hits < 3) G.pop('Golf ball!', 'bad'); }, say: () => FORE.say(G, G.t) })); G.also((function* () { for (;;) { const dt = yield* tick(); bat.step(dt); } })());
  // the table: most of the way along it has to get some
  const cells = new Float32Array(10), one = () => cells.reduce((s, c) => s + c, 0) / 6.4, near = (x, z) => { const [a, b] = PL.local(x, z); return Math.abs(a - TABLE.a) < 2.6 && Math.abs(b - TABLE.b) < 6; }; const [tx, tz] = PL.spot(TABLE.a, TABLE.b); let course = one; const watch = minder(G, F, () => course());
  E.muck.hit = (p, a, b) => { splash(G, p, a, b); if (Math.abs(a - TABLE.a) < 3.3) for (let i = 0; i < 10; i++) if (Math.abs(TABLE.b - 4.5 + i - b) < 2.3) cells[i] = Math.min(1, cells[i] + p.pow); if (one() > .15 && !E.hit) { E.hit = true; stopEating(G, 'agog'); } }; E.hit = false;
  F.aim = () => ({ x: tx, z: tz, yaw: UP }); F.good = near; G.tags([() => { const p = G3(TABLE.a, TABLE.b, 2.6); return p; }]); G.hush(); G.line(ENTREE.who, ENTREE.text, ENTREE); plate(G, F, 'Entrée', () => F.pow < .5 ? 'Get lower' : 'Hold DUMP along the table', one); G.toast(G.pc ? 'W and S go down and up, A and D turn. Hold Space to dump it where the ring is' : 'Pull the stick back to climb. Hold DUMP, and it lands where the ring is', 6); G.music('buggies'); G.also((function* () { yield 2.2; yield () => !G.talking(); G.line(RIGHT.who, RIGHT.text, RIGHT); })());
  yield* finish(F, () => one() > .999); yield .25; G.goal(null); G.tags(); yield* servedEntree(G, F);
  // the tent: they've all run in there, so fill the roof up till it can't take any more
  let full = 0; const two = () => full, P = G.GOLF.place, tent = PL.spot(75, 0); course = two; E.muck.hit = (p, a, b) => { splash(G, p, a, b); if (!P.tent.down && Math.abs(a - 75) < 6.4 && Math.abs(b) < 8.8) { full += .1 * p.pow; P.tentSag(Math.min(1, full) * .85); if (G.t > (E.creak || 0)) { E.creak = G.t + 1.1; G.sfx('tree_creak', F.st.pos, .7, 1.4, 40); } } };
  go = [1.9, 3]; F.aim = () => ({ x: tent[0], z: tent[1], yaw: UP }); F.good = (x, z) => { const [a, b] = PL.local(x, z); return Math.abs(a - 75) < 5.4 && Math.abs(b) < 8.6; }; G.tags([() => G3(75, 0, 9)]); G.line(MAIN.who, MAIN.text, MAIN); plate(G, F, 'Main course', () => F.pow < .5 ? 'Get lower' : 'Fill the tent’s roof till it gives way', two); G.also((function* () { yield 2; yield () => !G.talking(); G.line(FILL.who, FILL.text, FILL); })());
  yield* finish(F, () => full > .999); yield .2; G.goal(null); G.tags(); yield* servedMain(G, F);
  // the fireworks. He's got the lot of them pointed at you, so they've got to go
  let rack = 0; const three = () => rack / 3, R = new THREE.Vector3(...G3(SPOT.rack[0], SPOT.rack[1], 1.9)); course = three; E.muck.hit = (p, a, b) => { splash(G, p, a, b); if (Math.hypot(p.x - RACKED[0], p.z - RACKED[1]) < 3.6) rack += p.pow; };
  F.aim = () => ({ x: RACKED[0], z: RACKED[1] }); F.good = (x, z) => over([x, z], RACKED) < 3.4; G.tags([() => G3(SPOT.rack[0], SPOT.rack[1], 3)]); G.hush(); G.line(DUCK.who, DUCK.text, DUCK); plate(G, F, 'Cheese', () => F.pow < .5 ? 'Get lower' : 'Dump it on Big Steve’s fireworks', three); let next = .8; const fire = G.also((function* () { for (;;) { next -= yield* tick(); if (next > 0 || G.S0.scene || F.dead) continue; next = rnd(1, 2); if (F.st.pos.distanceTo(R) < 260) { bat.shoot(R, rnd(2, 15)); G.pose('bigsteve', 'up'); } } })()); G.also((function* () { yield 4; yield () => !G.talking(); G.line(RACK.who, RACK.text, RACK); })());
  yield* finish(F, () => rack > 2.99); fire.stop(); yield .15; G.goal(null); G.tags(); yield* servedCheese(G, F, bat); watch.stop(); F.done(); G.cam(null); E.muck.hit = null;
}
// he's not wasting it
const nosh = G => { const s = G.who('barnaby').sy; G.also((function* () { s.pose = 'dine'; s.shell.visible = true; for (let t = 0; t < 2.8 && s.pose === 'dine';) { t += yield* tick(); s.bite = ease(t / .7) * (1 - ease((t - 1.9) / .6)); if (s.has?.R) s.has.R.how[1] = s.bite; } s.shell.visible = false; })()); };
function* servedEntree(G, F) {
  const at = G3, e = E; stopEating(G, 'dine');
  yield* play(G, [G => { G.hush(); G.music(false); sweep(F, TABLE.a, -100, 8.6, -74, -56); },
    shot('at', at(48.5, -30.5, 1.5), at(48, -40, 1.35), { to: [at(48.35, -31, 1.4), at(48, -40, 1.05)], secs: 2.6, fov: 56 }), function* () { let t = 0, b = -1e9; while (t < 1.75 && !G.skipped()) { const dt = yield* tick(); t += dt; if (t > .3 && b === -1e9) { b = 0; stopEating(G, 'agog'); G.pose('crispin', 'head'); G.sySfx('panic', null, .8, 1.04); } if (t > .95 && b === 0) { b = 1; G.slow(1.5); } } },
    must(G => { stopEating(G, 'stew'); for (const k of [...WHO, 'crispin', 'bigsteve']) brown(G, k); for (let b = TABLE.b - 5; b <= TABLE.b + 5; b++) e.lunch.dirt.land(TABLE.a, b, 2.6, .8); e.lunch.chairs.list.forEach(c => e.lunch.chairs.dirty(c.a, c.b, .5, .8)); G.pose('crispin', 'drip'); G.pose('bigsteve', 'drip'); gone(F); }),
    shot('at', at(51.5, -31.3, 1.95), at(47.9, -38, .85), { to: [at(51.3, -31.9, 1.8), at(47.9, -38, .85)], secs: 4, fov: 50 }), 1.5, shot('close', 'lilsteve'), SERVED[0], shot('close', 'crispin'), SERVED[1], shot('close', 'barnaby'), nosh, .35, SERVED[2],
    G => { WHO.forEach((k, i) => { const n = G.who(k), [a, b] = SEATS[i]; G.sfx('m_swish', n.pos, .5, 1, 12); n.sy.pose = ''; n.sy.carry = FLAP; e.lunch.chairs.over(i, 1.5); G.walk(k, [...(a < TABLE.a ? [[46.2, b < TABLE.b ? -43.4 : -31 + i * .1], [50, b < TABLE.b ? -43.8 : -30.9]] : []), [56 + i % 3, -24 + i], [67, -5 + i * 1.2], INSIDE(i)].map(q => PL.spot(...q)), 5 + i % 3 * .3, { thru: true }); }); G.pose('crispin', 'wild'); G.sySfx('panic', null, .6, .95); }, shot('at', at(58, -30, 2), at(50, -32.5, 1), { to: [at(61.5, -23.5, 2.2), at(57.5, -25, 1)], secs: 3.4, fov: 54 }), SERVED[3], 1,
    must(G => { WHO.forEach((k, i) => { e.lunch.chairs.over(i, 1.5); G.who(k).sy.carry = null; inTent(G, k, i); brown(G, k); }); const c = G.put('crispin', ...PL.spot(71.7, 1.9), OUT, 'drip'); c.sy.solid = true; c.sy.seat = 8; G.put('bigsteve', ...PL.spot(...RACK_AT), PL.facing(SPOT.rack[2]), 'arms').sy.solid = true; F.put(66, -262, 16); })]); G.music('buggies');
}
const RACK_AT = [SPOT.rack[0] + Math.sin(SPOT.rack[2]) * -1.2, SPOT.rack[1] + Math.cos(SPOT.rack[2]) * -1.2];
function* servedMain(G, F) {
  const at = G3, P = G.GOLF.place; const sag = (from, to) => G.also((function* () { for (let t = 0; t < 1.4;) { t += yield* tick(); if (!P.tent.down) P.tentSag(from + (to - from) * ease(t / 1.4)); } })());
  yield* play(G, [G => { G.hush(); G.music(false); gone(F); P.tentSag(.56); G.lamp(at(69.9, 1.5, 1.8), 2.8, 0xffe2b0); for (const k of [...WHO, 'crispin']) G.pose(k, 'gawp'); }, shot('at', at(69.4, 5.4, 1.45), at(72.2, -2.6, 1.7), { to: [at(69.6, 4.9, 1.4), at(72.2, -2.6, 1.9)], secs: 3, fov: 52 }), .5, G => { G.sfx('tree_creak', null, 1, 1.2); sag(.56, .68); }, .9, shot('close', 'barnaby', { up: -.08 }), DARK[0], G => { G.sfx('tree_creak', null, 1, 1); sag(.68, .78); }, shot('close', 'prudence', { up: -.08, side: -1 }), DARK[1], shot('at', at(69.5, 5, 1.35), at(72.2, -2.6, 1.8), { to: [at(69.7, 4.6, 1.3), at(72.2, -2.6, 1.7)], secs: 2, fov: 54 }), G => { G.sfx('tree_creak', null, 1, .8); sag(.78, .92); for (const k of [...WHO, 'crispin']) G.pose(k, 'help'); }, 1,
    G => { G.lamp(null); }, shot('at', at(57.5, 11.5, 2.4), at(74, 0, 2.3), { to: [at(58.3, 10.4, 2.1), at(74, 0, 1.6)], secs: 4, fov: 48 }), .35, must(G => { G.lamp(null); for (const k of [...WHO, 'crispin']) { const n = G.who(k); n.sy.pose = ''; n.sy.out = false; n.root.visible = false; } P.tentFall(-.25, 1); }), G => { G.slow(.9); G.sfx('tree_creak', null, 1, .7); G.sfx('tree_thud', null, 1, .8); for (let i = 0; i < 9; i++) { const [x, z] = PL.spot(75 + rnd(-4, 4), rnd(-7, 7)); E.muck.pails.push({ x, z, y: PL.PLACE.y + 1, t: .5 + i * .09, pow: 1 }); } }, 2.3, must(G => { lumps(G, 7); }), G => { G.sySfx('gasp', null, .9); }, 1.6,
    must(G => { const c = G.put('crispin', ...PL.spot(66.6, 1.2), OUT - .3, 'puffed'); c.sy.out = true; brown(G, 'crispin'); }), shot('at', at(63.6, 3, 1.5), at(67, .8, .95), { fov: 44 }), 1.3, G => { G.pose('crispin', ''); G.face('crispin', 'bigsteve'); }, shot('close', 'bigsteve'), BANGER[0], shot('close', 'crispin'), BANGER[1], shot('at', at(79.4, 21.4, 1.6), at(84, 26.1, 1.05), { to: [at(80.2, 22.1, 1.35), at(84, 26.1, .95)], secs: 2.6, fov: 46 }), 1.5, shot('close', 'crispin', { side: -1 }), G => { G.pose('crispin', 'wild'); }, BANGER[2],
    must(G => { G.put('crispin', ...PL.spot(66, -2), IN, 'wild').sy.solid = true; F.put(70, -262, 16); })]); G.music('buggies');
}
// people under a fallen-down tent, trying to find the way out. (Their bumps, anyway)
function lumps(G, n) {
  if (E.lumps) return; const g = new THREE.SphereGeometry(.62, 12, 6, 0, 2 * PI, 0, HP), c = new Float32Array(g.attributes.position.count * 3).fill(1); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const mat = new THREE.MeshLambertMaterial({ color: 0x8a7350 }), m = E.lumps = G.prop(new THREE.InstancedMesh(g, mat, n)); m.frustumCulled = false; E.lunch.own.push(mat, m); const L = Array.from({ length: n }, (_, i) => ({ a: 75 + rnd(-3.5, 3.5), b: rnd(-6.5, 6.5), q: Math.random() * 6, t: Math.random() * 9 })), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(); E.lumpsGo = dt => { L.forEach((l, i) => { l.t += dt; l.q += Math.sin(l.t * .9 + i) * dt * 1.6; l.a += Math.sin(l.q) * dt * .8; l.b += Math.cos(l.q) * dt * .8; if (Math.abs(l.a - 75) > 4.2 || Math.abs(l.b) > 7) l.q += PI * dt * 2; l.a = clamp(l.a, 70.6, 79.4); l.b = clamp(l.b, -7.2, 7.2); const [x, y, z] = G3(l.a, l.b, .18); M.compose(V.set(x, y, z), Q.setFromAxisAngle(X.set(0, 1, 0), l.q), S.set(1, 1 + Math.sin(l.t * 6) * .16, 1.25)); m.setMatrixAt(i, M); }); m.instanceMatrix.needsUpdate = true; }; E.lumpsGo(0);
}
function* servedCheese(G, F, bat) {
  const at = G3, L = E.lunch, R = L.rack, [ra, rb, rq] = SPOT.rack, dir = (a, b, t) => bat.send(new THREE.Vector3(...at(ra + rnd(-1, 1), rb + rnd(-1, 1), .8)), new THREE.Vector3(...at(a, b, rnd(.7, 1.6))), t, true); let tip = 0; const fall = function* () { R.rotation.order = 'YXZ'; for (let t = 0; t < .5;) { t += yield* tick(); tip = Math.min(1, t / .5) ** 2; R.rotation.x = 1.45 * tip; R.position.y = .4 * tip; } };
  yield* play(G, [G => { G.hush(); G.music(false); sweep(F, ra, -60, 8.2, rb - 30, rb - 16, 12); G.pose('bigsteve', 'up'); }, shot('at', at(76.2, 26.2, 1.7), at(84, 25.4, 1.5), { to: [at(76.9, 26, 1.5), at(84, 25.6, 1.15)], secs: 3.2, fov: 50 }), function* () { let t = 0; while (t < 2.1 && !G.skipped()) { t += yield* tick(); if (t > 1.4 && t < 1.5) G.slow(.6); } },
    must(G => { brown(G, 'bigsteve'); grub(R, .9); G.pose('bigsteve', 'drip'); gone(F); }), AHA[0], G => { G.also(fall()); G.sfx('tree_thud', null, .8, 1.3); }, .5, G => { G.sfx('fuse', null, .8); G.pose('bigsteve', 'dodge'); G.also((function* () { for (const [a, b, t] of [[67, 8, .7], [72, 2, .9], [79, 5, .7], [56, 0, 1], [76, 6, .8], [70, 12, .6], [43, 13.5, .9], [70, -3, 1], [66, 3, .9], [74, 9, .7], [62, -4, 1], [80, -4, 1], [64, 2, .9], [46, -12, 1.2], [75, 13, .6], [58, -8, 1.1], [77, 2, .8], [69, 7, .7]]) { if (G.skipped()) return; dir(a, b, t); yield rnd(.1, .26); } })()); G.walk('bigsteve', [PL.spot(90, 30), PL.spot(99, 44)], 5.4, { thru: true }); }, .75, shot('at', at(59.5, 19, 1.1), at(72, 7.5, 3.1), { to: [at(58.4, 16.5, 1.4), at(71, 3.5, 3.4)], secs: 3.4, fov: 44 }), .5, G => { G.slow(.7); G.bang(...at(74, 4, .8)); }, .8, G => { G.bang(...at(66, 1, 1)); }, 1, G => { G.bang(...at(77, -3, .8)); }, .9,
    must(G => { R.rotation.set(1.45, rq, 0, 'YXZ'); R.position.y = .4; G.free('bigsteve'); bat.list.forEach(r => r.m.removeFromParent()); bat.list.length = 0; }), FADE]); yield* G.shut();
}

/* ================================================================
   DESSERT, and COFFEE. They're off to the bank in the golf buggies, and he's locked himself in the dunny
   ================================================================ */
const CARTS = [['percy', 'prudence'], ['hugo', 'barnaby'], ['venetia', 'cordelia'], ['imogen', 'rupert'], ['steve4', 'bigsteve']], AWAY_V = 11.5, BANK = 1150;      // (the first one's got the cheque, and the last one's got what's left of the fireworks; how fast they go; and how far it is to the bank)
// the way they go: out from where they're parked, down the drive, out of the gate, and up the left of the road for Warren
function wayOut(G) {
  const p = [[30, 10], [30.5, 4.6], [27.5, 2.2], [13, 1.7], [6.4, 3.2], [2.6, 9]].map(q => PL.spot(...q)); for (const q of G.farmRoad) if (q.distance > PL.PLACE.at + 16 && q.distance < PL.PLACE.at + BANK + 260) p.push([q.x + Math.cos(q.yaw) * 1.7, q.z - Math.sin(q.yaw) * 1.7]); const s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + over(p[i], p[i - 1]));
  return { len: s.at(-1), find(x, z, was) { let best = 0, near = 1e9; const look = (a, b, k) => { for (let d = Math.max(0, a); d <= Math.min(b, this.len); d += k) { const [X, Z] = this.at(d), q = Math.hypot(X - x, Z - z); if (q < near) { near = q; best = d; } } }; if (was == null) look(0, this.len, 12); else { best = was; look(was - 50, was + 50, 10); } const m = best; look(m - 9, m + 9, 2); return best; }, at(d) { let a = 0, b = s.length - 1; d = clamp(d, 0, s.at(-1)); while (b - a > 1) { const m = a + b >> 1; if (s[m] <= d) a = m; else b = m; } const u = (d - s[a]) / (s[b] - s[a] || 1); return [p[a][0] + (p[b][0] - p[a][0]) * u, p[a][1] + (p[b][1] - p[a][1]) * u, face(p[a], p[b])]; } };
}
class Carts {
  // from: how far along the first of them is
  constructor(G, from) {
    this.G = G; this.way = wayOut(G); this.bugs = G.bugs(CARTS.length); G.GOLF.place.take(); this.list = CARTS.map((who, i) => { const w = this.bugs[i]; G.mend(w); w.root.rotation.order = 'YXZ'; const [d, p] = who; for (const k of who) { const n = G.who(k); n.sy.out = true; n.root.visible = true; n.sy.pose = ''; n.sy.carry = null; } G.seat(d, w.v, -1); G.seat(p, w.v, 0); if (p !== 'bigsteve') brown(G, p); if (i < 4) brown(G, d); return { w, who, i, s: from - i * 9.5, v: AWAY_V, off: 0, to: 0, due: rnd(.5, 3), muck: 0, ph: 'go', t: 0, x: 0, z: 0, yaw: 0 }; });
    const q = E.lunch.cheque; this.list[0].w.body.add(q); q.position.set(0, .62, -1.28); q.rotation.set(-.06, PI, 0); q.scale.setScalar(.82); this.list.forEach(c => this.put(c, 0)); this.bus = G.hum('cart', 26);
  }
  put(c, dt) {
    const [x, z, yaw] = this.way.at(c.s), X = x + Math.cos(yaw) * c.off, Z = z - Math.sin(yaw) * c.off, y = this.G.h(X, Z), st = c.w.st; if (dt) { st.vx = (X - c.x) / dt; st.vz = (Z - c.z) / dt; } c.x = X; c.z = Z; const turn = dt ? clamp(wrap(Math.atan2(st.vx, st.vz) - yaw), -.5, .5) : 0; c.yaw = dt ? c.yaw + wrap(yaw + turn - c.yaw) * Math.min(1, dt * 5) : yaw; st.pos.set(X, y, Z); st.yaw = c.yaw; c.w.root.rotation.set(0, c.yaw, Math.sin(c.t * 9 + c.i) * .02 + (c.to - c.off) * .02);
  }
  get left() { return this.list.filter(c => c.ph === 'go'); }
  // it's had enough: off the side it goes, and over, and everybody's out
  off(c) { const { G } = this, st = c.w.st, d = c.off >= 0 ? 1 : -1; c.ph = 'off'; c.t = 0; c.d = d; c.vx = st.vx + Math.cos(c.yaw) * d * 4.5; c.vz = st.vz - Math.sin(c.yaw) * d * 4.5; G.sfx('skid', st.pos, .9, 1.3, 30); }
  tip(c) { const { G } = this, p = c.w.st.pos, s = c.w.root.rotation; c.out = true; G.sfx('crash', p, .9, 1.25, 40); G.sfx('mk_glass', p, .6, 1.1, 30); G.dust(p.x, p.y + .3, p.z, 9, 1.4); c.who.forEach((k, i) => { G.eject(k, c.vx * .55 + Math.cos(c.yaw) * c.d * rnd(1, 3), rnd(3, 5), c.vz * .55 - Math.sin(c.yaw) * c.d * rnd(1, 3)); brown(G, k); G.who(k).sy.pose = 'drip'; }); if (c.i === 4) { G.bang(p.x, p.y + .8, p.z); for (let i = 0; i < 5; i++) E.stars.burst(p.x + rnd(-2, 2), p.y + rnd(1, 4), p.z + rnd(-2, 2), COLOURS[i], 40, 11); G.sySfx('crackle', p, 1, 1, 60); } this.gone?.(c); }
  step(dt) {
    let near = 1e9, at = null; for (const c of this.list) { c.t += dt; const p = c.w.st.pos, d = this.G.camera.position.distanceTo(p);
      if (c.ph === 'go') { if (d < near) { near = d; at = p; } if ((c.due -= dt) <= 0) { c.due = rnd(1.4, 3.2); c.to = this.wild ? rnd(-3.4, 2.6) : rnd(-1.2, .8); } c.off += clamp(c.to - c.off, -3.4 * dt, 3.4 * dt); c.s += c.v * (c.muck ? .9 : 1) * dt; this.put(c, dt); if (c.muck && Math.random() < dt * 9) E.muck.lump(p.x, p.y + .9, p.z, rnd(-2, 2), rnd(1, 3), rnd(-2, 2), rnd(.05, .13), p.y, .9); }
      else if (c.ph === 'off') { const k = Math.exp(-(c.out ? 1.7 : .5) * dt); c.vx *= k; c.vz *= k; p.x += c.vx * dt; p.z += c.vz * dt; p.y = this.G.h(p.x, p.z); c.yaw += c.d * 1.5 * k * dt * (c.t < 1.6 ? 1 : 0); c.w.st.yaw = c.yaw; if (c.t > .45 && !c.out) this.tip(c); const u = ease((c.t - .32) / .6); c.w.root.rotation.set(0, c.yaw, -c.d * 1.62 * u); c.w.root.position.y = p.y + Math.sin(u * PI) * .5 + u * .55; if (c.t > 3.2) c.ph = 'done'; } } if (at) this.bus.at(at, .8, 1.25); else this.bus.at(this.list[0].w.st.pos, 0); }
  // a bucketful's landed at x, z
  hit(p) { for (const c of this.list) { if (c.ph !== 'go') continue; const q = c.w.st.pos, d = Math.hypot(q.x - p.x, q.z - p.z); if (d > 3.7) continue; c.muck += p.pow * (1.15 - d * .17); grub(c.w.root, Math.min(1, c.muck * .45)); for (const k of c.who) brown(this.G, k, Math.min(1, c.muck * .6)); this.wild = true; if (c.muck > 1.7) this.off(c); } }
  end() { for (const c of this.list) c.w.root.rotation.order = 'XYZ'; this.bus.stop(); }
}
function* eyeDessert(G, fresh) {
  let F, C, bat, hit = 0;
  // off they go, out of the gate
  yield* G.black(function* () { G.meUp(); lunchOn(G); if (fresh) { G.time(15.1); E.ran = false; seated(G); messed(G, 3); } C = new Carts(G, 44); C.list.forEach((c, i) => { c.s = 30 - i * 5.4; c.v = 8.4; c.due = 12; C.put(c, 0); }); yield .3; }); const go = G.also((function* () { for (;;) C.step(yield* tick()); })());
  // (hanging off the side of the first of them, looking at what's on the back)
  const eye = [0, 0, 0], look = [0, 0, 0], ride = () => { const c = C.list[0], s = Math.sin(c.yaw), k = Math.cos(c.yaw), y = c.w.st.pos.y, P = (q, f, l, h) => { q[0] = c.x + s * f + k * l; q[1] = y + h; q[2] = c.z + k * f - s * l; }; P(eye, -4.7, -2.5, 1.75); P(look, .4, .3, 1); };
  yield* play(G, [G => { G.music('pig'); },
    shot('at', G3(6.2, -3.6, 1.15), G3(17, 1.6, 1.2), { to: [G3(5.4, -2.8, 1.3), G3(6, 8, 1.2)], secs: 3.4, fov: 54 }), AWAY[0], AWAY[1], G => { ride(); G.also((function* () { for (;;) { yield; ride(); } })()); }, shot('at', eye, look, { fov: 50 }), AWAY[2], .5,
    FADE]); yield* G.shut();
  yield* G.black(function* () { C.list.forEach(c => { c.v = AWAY_V; c.due = rnd(.5, 3); c.s = 96 - c.i * 11; C.put(c, 0); }); F = E.F = new Duster(G); const [rx, rz] = PL.spot(1.5, -215); F.at(rx, rz, UP, 14); G.cam(dt => F.view(dt)); bat = new Battery(G, F); yield .3; }); G.locked = true; G.music('pig'); G.also((function* () { for (;;) { const dt = yield* tick(); bat.step(dt); } })()); let course = () => 1 - C.left.length / CARTS.length; const watch = minder(G, F, () => course());
  E.muck.hit = (p, a, b) => { splash(G, p, a, b); C.hit(p); }; C.gone = c => { hit++; TIPPED.say(G, G.t, true); G.pop(c.i ? c.i === 4 ? 'Fireworks: served' : `Served! ${hit} of ${CARTS.length}` : 'Got the cheque!', 'good'); };
  // (whichever's the next one along in front of you, or if you've gone past the lot of them, the last in the line)
  F.aim = () => { const L = C.left; if (!L.length) return null; const at = F.s ?? 0, c = L.filter(c => c.s > at - 6).sort((p, q) => p.s - q.s)[0] || L.reduce((p, q) => p.s < q.s ? p : q), w = c.w.st, lead = clamp(F.st.pos.distanceTo(w.pos) / F.v * .5, 0, 3); F.s = C.way.find(F.st.pos.x, F.st.pos.z, F.s); return { x: c.x + w.vx * lead, z: c.z + w.vz * lead, yaw: C.way.at(c.s)[2], vel: [w.vx, w.vz], way: C.way, s: c.s, v: f => { const d = c.s - f.s; return f.away ? 34 : d > 95 ? 40 : d < 62 && d > -12 ? 24 : 31; } }; };
  F.good = (x, z) => C.left.some(c => Math.hypot(c.x - x, c.z - z) < 3.3); const far = () => BANK - Math.max(...C.left.map(c => c.s), 0);
  G.tags(CARTS.map((_, i) => () => { const c = C.list[i]; return c.ph === 'go' ? [c.x, c.w.st.pos.y + 2.5, c.z] : null; })); plate(G, F, 'Dessert', () => F.pow < .5 ? 'Get lower' : 'Cover the buggies before they reach town', () => course(), { right: () => C.left.length ? `${Math.max(0, Math.round(far() / 10) * 10)} m` : '', urgent: () => far() < 260 || F.hp < .3 });
  let due = 3; const shooter = C.list[4], R = new THREE.Vector3(), fire = G.also((function* () { for (;;) { due -= yield* tick(); if (shooter.ph !== 'go') return; if (due > 0 || F.dead) continue; due = rnd(1.3, 2.6); R.copy(shooter.w.st.pos); R.y += 1.7; if (F.st.pos.distanceTo(R) < 230) bat.shoot(R, rnd(4, 17)); } })());
  // (what you can hear of them, and only if they're still on the road)
  G.also((function* () { let i = 0, half = false; for (;;) { yield half ? 7 : 5; if (G.talking()) continue; if (!half && far() < BANK * .5) { half = true; G.line(HALF.who, HALF.text, HALF); continue; } for (let k = 0; k < CHASE.length; k++) { const [l, c] = CHASE[i++ % CHASE.length]; if (C.list[c].ph === 'go') { G.line(l.who, l.text, l); break; } } } })());
  while (C.left.length) { yield; if (far() < 0) { G.fail('They got to the bank, and it cleared'); while (true) yield; } } yield* finish(F, () => true); fire.stop(); yield 1.5; G.goal(null); G.tags();
  // what it's worth now
  const c0 = C.list[0], spot = c0.w.st.pos.clone(), q = c0.yaw, near = (f, l, h) => { const x = spot.x + Math.sin(q) * f + Math.cos(q) * l, z = spot.z + Math.cos(q) * f - Math.sin(q) * l; return [x, G.h(x, z) + h, z]; }, put = (k, f, l, y, pose) => { const p = near(f, l, 0); G.put(k, p[0], p[2], q + y, pose); brown(G, k); }; let did = 0;
  const bank = () => { if (did++) return; gone(F); go.stop(); C.bus.at(spot, 0); G.music(false); const k = E.lunch.cheque; E.lunch.root.add(k); k.scale.setScalar(1); const p = near(-3.4, 0, 0), [a, b] = PL.local(p[0], p[2]); k.position.set(a, p[1] - PL.PLACE.y, b); k.rotation.set(-.05, q - PL.PLACE.yaw + PI, .05); grub(k, .1); E.lunch.spoil(); G.lamp(near(-6.6, .6, 1.7), 9, 0xfff0d8); put('prudence', -3.5, 1.8, PI + .45, 'drip'); put('barnaby', -3.6, -1.85, PI - .45, 'drip'); put('percy', 1.2, 3.4, 2, 'head'); };
  const hide = () => { bank(); if (did > 8) return; did = 9; for (const [k] of [...G.S0.ppl]) if (WHO.includes(k) || k === 'bigsteve' || k === 'steve4') G.free(k); C.end(); G.bugs(0); G.put('crispin', ...PL.spot(67.2, -25.2), DOWN + .7, '').sy.carry = FLAP; brown(G, 'crispin'); G.walk('crispin', [PL.spot(72.55, -30.4)], 4.6, { thru: true }); G.put('lilsteve', ...PL.spot(67.2, -27.6), PL.facing(PI - .8), ''); G.lamp(null); }, door = (from, to, secs) => G.also((function* () { for (let t = 0; t < secs;) { t += yield* tick(); E.lunch.door(from + (to - from) * ease(t / secs)); } E.lunch.door(to); })());
  yield* play(G, [G => G.black(function* () { bank(); yield .25; }), shot('at', near(-8.9, .7, 1.6), near(-3.4, 0, 1), { to: [near(-8.1, .3, 1.5), near(-3.4, 0, .95)], secs: 5, fov: 44 }), 1.5, CLEAR[0], shot('close', 'barnaby'), CLEAR[1], .2,
    // and him
    G => G.black(function* () { hide(); G.music('pig'); yield .15; }),
    shot('at', G3(70.9, -23.3, 1.65), G3(71.4, -29.6, 1.05), { to: [G3(71, -24.2, 1.6), G3(72.9, -31, 1.2)], secs: 2, fov: 50 }), .95, G => { G.sfx('carOpen', null, .6, .8); door(0, 1, .35); }, .75, G => { const n = G.who('crispin'); n.sy.out = false; n.root.visible = false; n.sy.carry = null; door(1, 0, .22); }, .2, G => { G.sfx('carClose', null, .9, .8); }, .5, shot('close', 'lilsteve'), WHERE[0], shot('at', G3(70.6, -27.6, 1.7), G3(73.3, -31.2, 1.35), { to: [G3(71.1, -28.2, 1.65), G3(73.3, -31.2, 1.3)], secs: 3, fov: 40 }), WHERE[1], .3, FADE]); yield* G.shut();
  // the last of it
  let pan = 0; yield* G.black(function* () { hide(); E.lunch.door(0); const n = G.who('crispin'); n.sy.out = false; n.root.visible = false; n.sy.carry = null; n.sy.path = null; F.put(SPOT.loo[0] + 6, -262, 15); G.tags([() => G3(SPOT.loo[0], SPOT.loo[1], 3.4)]); golfers(G); yield .25; }); G.music('pig'); course = () => pan / 4; G.also(range(G, T_OFF.map(([a, k]) => ({ n: G.who(k), a, sw: 9 })), { at: F.st.pos, vel: F.st.vel, r: 2.5, size: .2, hard: 52, far: 190, first: .8, go: () => rnd(1.6, 2.8), off: () => rnd(.5, 7), on: () => !G.S0.scene && !F.dead, ouch: () => { F.ouch(.05); }, say: () => FORE.say(G, G.t) }));
  E.muck.hit = (p, a, b) => { splash(G, p, a, b); if (over([p.x, p.z], LOO) < 2.9) { pan += p.pow; grub(E.lunch.looBody, Math.min(1, pan / 4)); E.lunch.tip(.02 * Math.random()); } }; F.aim = () => ({ x: LOO[0], z: LOO[1] }); F.good = (x, z) => over([x, z], LOO) < 2.8; plate(G, F, 'Coffee', () => F.pow < .5 ? 'Get lower' : 'Dump the rest on Crispin’s dunny', () => course()); G.also((function* () { for (const l of HIDING) { yield () => !G.talking(); G.line(l.who, l.text, l); yield () => !G.talking(); yield l.gap ?? .2; } })());
  yield* finish(F, () => pan > 3.99); yield .1; G.goal(null); G.tags(); yield* servedCoffee(G, F); watch.stop(); F.done(); G.cam(null); E.muck.hit = null;
}
function* servedCoffee(G, F) {
  const L = E.lunch, at = G3, [a, b] = SPOT.loo; yield* play(G, [G => { G.hush(); G.music(false); sweep(F, a, -96, 8.4, b - 30, b - 15, 14); G.face('lilsteve', LOO); }, shot('at', at(68.2, -26.4, 1.5), at(73.9, -31.7, 1.35), { to: [at(68.4, -26.8, 1.5), at(74.6, -32.3, 1.1)], secs: 3.4, fov: 48 }), function* () { let t = 0; while (t < 2.05 && !G.skipped()) { t += yield* tick(); if (t > 1.35 && t < 1.45) G.slow(.8); } },
    function* () { G.sySfx('bins', null, 1, .9); for (let t = 0; t < 1.15 && !G.skipped();) { t += yield* tick(); L.tip(Math.min(1, t / 1.05) ** 2.4); } }, must(G => { grub(L.looBody, .8); L.tip(1); gone(F); }), G => { G.sfx('fa_splash', null, 1, .6); G.sfx('fa_splash', null, 1, .85); const [x, y, z] = at(a + 1.3, b - 1.3, 0); G.spray(x, y, z, 1.5); G.slow(.5); G.shake(.4); }, function* () { for (let t = 0; t < 1.5 && !G.skipped();) { const dt = yield* tick(); t += dt; L.tip(1, .34 * ease(t / 1.4)); } }, must(G => { L.tip(1, .34); }), .9, FADE]); yield* G.shut();
}

/* ================================================================
   OVER THE FENCE. Angus's camera drone, from the side of the road. First a look, then a listen, and then there's his lunch
   ================================================================ */
const PAD = [196.2, 341.8], SPY = [10.5, -229], LAST = 4;      // (where Angus is; where you fly the drone from; how many golf balls it can take)
// where they all are, on the side of the road
function* roadside(G) { const at = (a, b) => PL.spot(SPY[0] + a, SPY[1] + b); G.time(14.9); G.car('suv', ...at(-1.2, -6.5), UP); G.stand(...at(1.6, -1), UP); G.put('madman', ...at(3.1, -1.3), UP - .1, 'hips'); G.put('angus', ...at(.1, -1.6), UP + .1, 'clip').sy.tab = true; G.plane('drone', ...at(1.6, 2.4), UP); yield .2; }
// half of what Angus packed: a sandwich, a pie, a banana, a boiled egg. In that order, and then again
const LUNCH = [k => k.box(.13, .022, .13, 0xe8d3a4, 0, .03, 0).box(.13, .022, .13, 0xe8d3a4, 0, -.012, 0).box(.14, .018, .135, 0xd9654e, 0, .008, 0).box(.145, .01, .14, 0x6fae3c, 0, .02, 0), k => k.tube(.075, .05, 0xc98b3e, 0, 0, 0, 0, 0, 0, 16, .088).ball(.084, 0xd9a050, 0, .024, 0, 1, .32, 1, 14), k => { for (let i = 0; i < 5; i++) k.tube(.021, .05, 0xf2d33a, Math.sin((i - 2) * .32) * .1, Math.cos((i - 2) * .32) * .1 - .09, 0, 0, 0, HP - (i - 2) * .32, 8); }, k => k.ball(.04, 0xf6efe2, 0, 0, 0, 1, 1.25, 1, 12)];
function* eyeSpy(G, fresh) {
  const v = G.VEH.drone, A = v.st, BRD = G3(SPOT.board[0], SPOT.board[1], 1.45), MID = G3(TABLE.a, TABLE.b, 1.1), pics = G.pics = []; let clubs, hits = 0, n = 0, up = false, seen = false;
  yield* G.black(function* () { yield* roadside(G); lunchOn(G); E.lunch.dirt.clean(); seated(G); clubs = golfers(G); G.into('drone'); A.sport = true; yield .3; }); G.locked = G.aloft = true; const tone = E.hums.flute ||= G.hum('flute', 16), home = [A.home.pos.x, A.home.pos.z], far = q => Math.hypot(A.pos.x - q[0], A.pos.y - q[1], A.pos.z - q[2]), him = () => G.who('crispin').pos;
  const ouch = (d, p) => { hits++; A.vel.addScaledVector(d, -1.1); A.yawRate += hits % 2 ? 6 : -6; A.roll = hits % 2 ? .7 : -.7; G.sfx('crack', A.pos, .9, 1.5, 9); G.shake(.4); if (hits >= LAST) { G.ditch('drone'); return; } G.pop(hits < LAST - 1 ? 'Hit!' : 'Hit! One more and it’s gone', 'bad'); const l = hits === 1 ? OUCH[0] : hits === LAST - 1 && OUCH[1]; if (l) { words?.stop(); G.hush(); G.line(l.who, l.text, l); } };
  const aim = (p, r, also = []) => { const d = far(p), a = Math.atan2(p[0] - A.pos.x, p[2] - A.pos.z) - A.yaw, eye = X.set(A.pos.x, A.pos.y + .08, A.pos.z).clone(); return { d, near: d < r, clear: d < r && [p, ...also].some(q => G.los(eye, new THREE.Vector3(...q))), square: Math.cos(a) > .62 }; };
  G.also((function* () { for (;;) { const dt = yield* tick(); if (!A.landed) up = true; tone.at(G.who('lilsteve').pos, seen ? 0 : .9); for (const k of ['lilsteve', 'bigsteve']) if (seen) G.face(k, [A.pos.x, A.pos.z]); if (A.crashed) { yield 1.1; G.fail(hits >= LAST ? 'They got it. It’s in the rough' : 'You’ve pranged the drone'); return; } } })());
  // one thing said after another; whatever's left of it goes when there's something newer to say
  let words = null; const tell = L => { words?.stop(); G.hush(); words = G.also((function* () { for (const l of L) { yield () => !G.talking(); G.line(l.who, l.text, l); yield () => !G.talking(); yield l.gap ?? .25; } })()); return words; };
  const goal = (text, o = {}) => G.goal(text, { r: 3, h: 9, line: false, urgent: () => hits === LAST - 1, bar: ['Damage', () => hits / LAST], ...o });
  tell([GO]); G.also((function* () { yield () => over([A.pos.x, A.pos.z], [MID[0], MID[2]]) < 75; yield () => !G.talking(); if (!n) tell(BEE); })());
  goal('Fly over to Crispin’s lunch', { to: [MID[0], MID[2]] }); yield () => up;
  // somebody practising: they're not after you, but they're not good at it either
  let keen = false, still = 0; G.also((function* () { for (;;) { const dt = yield* tick(); still = A.vel.length() < 2.5 ? Math.min(5, still + dt) : Math.max(0, still - dt * 3); } })()); G.also(range(G, clubs, { at: A.pos, vel: A.vel, r: .62, far: 125, first: 4, go: () => keen ? rnd(1.4, 2.2) : rnd(2.6, 4), off: () => keen ? rnd(.25, 3.4 - still * .5) : rnd(1.5, 7), on: () => up && !A.landed && !A.crashed && !G.S0.scene && (keen || A.pos.y < 30), ouch, say: () => { if (keen && !FORE.say(G, G.t) && Math.random() < .5) G.pop('Fore!', 'up'); } }));
  const photo = function* (text, p, r, also, tall, cap, front) { let q = { d: 1e9 }; G.tags([() => [p[0], p[1] + 1.2, p[2]]]); goal(() => q.near && !q.front ? `Get round the front of ${text}` : q.near && !q.clear ? `Get a clear view of ${text}` : q.near && !q.square ? `Turn to face ${text}` : `Get a photo of ${text}`, { to: () => q.d > 60 ? [p[0], p[2]] : null }); const go = G.btn('Take the photo', () => q.front && q.clear && q.square), look = G.also((function* () { for (;;) { q = aim(p, r, also); q.front = !front || (A.pos.x - p[0]) * front[0] + (A.pos.z - p[2]) * front[1] > q.d * .55; yield .1; } })()); yield go; look.stop(); G.tags(); const pic = G.photo([A.pos.x, A.pos.y + .1, A.pos.z], p, clamp(Math.atan(tall / far(p)) * 114.6, 7, 50)); pics.push(pic); n++; G.flash(); G.sySfx('snap', null, 1); G.snap(pic, cap); G.also((function* () { yield 3.4; if (pics.at(-1) === pic) G.snap(null); })()); };
  yield* photo('the lunch', MID, 32, [G3(TABLE.a, TABLE.b - 3, 1.2), G3(TABLE.a, TABLE.b + 3, 1.2)], 4.7, 'Who are they?'); tell(THEM);
  // what he's telling them. Only as long as you're close enough to hear it
  let i = 0; const NEAR = 15, close = () => far([him().x, him().y + 1.5, him().z]) < NEAR; G.tags([() => { const p = him(); return close() ? null : [p.x, p.y + 2.6, p.z]; }]); goal(() => close() ? 'Stay close and listen' : 'Get in close enough to hear Crispin', { bar: ['Heard', () => i / PITCH.length, 'good'], small: () => hits ? `Hit ${hits}/${LAST}` : '' }); yield () => close(); yield () => !G.talking() || (words?.done ?? true); G.pose('crispin', 'welcome');
  while (i < PITCH.length) { if (!close()) { FAR.say(G, G.t, true); yield close; yield () => !G.talking(); } const l = PITCH[i]; if (i === 2) G.walk('crispin', PL.spot(44.9, -40.4), 1.5, { thru: true }); if (i === 3) G.face('crispin', 'prudence'); if (i === 4) G.also((function* () { yield 1.2; yield G.walk('crispin', PL.spot(...SPOT.crispin), 1.75, { thru: true }); G.face('crispin', DOWN); })()); G.pose('crispin', i === 5 || i === 8 ? 'point' : i % 3 === 2 ? 'hips' : 'welcome'); G.line(l.who, l.text, l); let gone = 0; yield dt => { gone = close() ? 0 : gone + dt; return !G.talking() || gone > 1.1; }; if (gone > 1.1) { G.hush(); G.sfx('click', null, .6); continue; } i++; yield l.gap ?? .2; } G.pose('crispin', 'hips'); tell([FRIDAY]);
  yield* photo('the plans', BRD, 12.5, [G3(SPOT.board[0], SPOT.board[1] - .1, 1.9)], 1.45, 'Whose FARM?', [Math.sin(DOWN), Math.cos(DOWN)]);
  // and now they know it isn't a bee
  seen = keen = true; G.sySfx('gasp', him(), .9); stopEating(G, 'agog'); tell([...GOTCHA, ...BOMBS]); G.also((function* () { yield 2.2; for (const k of WHO) if (G.who(k).sy.pose === 'agog') G.who(k).sy.pose = 'stew'; })()); G.pose('crispin', 'wild'); G.pose('bigsteve', 'point'); const pace = G.also((function* () { for (let k = 0; ; k++) { yield G.walk('crispin', PL.spot(...[[50.2, -28], [45, -28.4], [44.2, -33], [45.4, -29.4]][k % 4]), 1.9, { thru: true }); G.pose('crispin', 'wild'); yield rnd(.5, 1.4); } })());
  let got = null, tries = 0; const fallen = [], S = E.sight; G.tags([() => { const p = him(); return [p.x, p.y + 2.4, p.z]; }]); goal('Drop Angus’s lunch on Crispin'); let drop = G.btn('Drop it', () => far([him().x, him().y, him().z]) < 42);
  while (!got) {
    const dt = yield* tick(), y = G.h(A.pos.x, A.pos.z), t = Math.sqrt(Math.max(.05, (A.pos.y - y) / 4.9)), x = A.pos.x + A.vel.x * t * .92, z = A.pos.z + A.vel.z * t * .92, p = him(), on = over([x, z], [p.x, p.z]) < 1.9; S.visible = !A.landed && !A.crashed; S.scale.setScalar(.42); S.position.set(x, y + .12, z); S.material.color.setHex(on ? 0xff4a32 : 0xffffff); S.material.opacity = .9;
    if (drop()) { const m = G.prop((q => { LUNCH[tries % 4](q); return q.mesh(); })(new Kit())); m.scale.setScalar(1.7); m.position.copy(A.pos); fallen.push({ m, v: A.vel.clone().multiplyScalar(.92), w: rnd(-7, 7) }); tries++; G.sfx('m_swish', A.pos, .7, 1.4, 10); drop = G.btn('Drop it', () => fallen.every(f => f.down) && far([p.x, p.y, p.z]) < 42); }
    for (const f of fallen) { if (f.down) continue; f.v.y -= 9.8 * dt; f.m.position.addScaledVector(f.v, dt); f.m.rotation.x += f.w * dt; f.m.rotation.z += f.w * .7 * dt; const q = f.m.position; if (over([q.x, q.z], [p.x, p.z]) < 1.25 && q.y < p.y + 2 && q.y > p.y) { got = f; break; } const h = Math.max(G.h(q.x, q.z), Math.abs(PL.local(q.x, q.z)[0] - TABLE.a) < .6 && Math.abs(PL.local(q.x, q.z)[1] - TABLE.b) < TABLE.half ? PL.PLACE.y + TABLE.h : 0) + .05; if (q.y < h) { f.down = true; q.y = h; G.sySfx('slop', q, .5, 1.6, 14); MISS.say(G, G.t); } }
  } S.visible = false; pace.stop(); drop.off(); G.tags(); G.goal(null); words?.stop(); G.sySfx('splat', him(), 1, .9, 20); const f = got.m, P = G.own('crispin'); f.removeFromParent(); f.scale.setScalar(1.2); f.position.set(.015, .36, .01); f.rotation.set(.07, .6, .12); P.head.add(f);
  const keep = A.pos.clone(), yaw = A.yaw; yield* play(G, [G => { const n = G.who('crispin'); n.sy.path = null; G.put('crispin', ...PL.spot(44.6, -32.4), UP, 'drip'); G.slow(.35); },      // (a step or two over, out from behind the plans)
     shot('close', 'crispin', { tall: .86, wide: 1 }), .5, BREAD[0], shot('close', 'barnaby'), BREAD[1]]); A.pos.copy(keep); A.yaw = yaw; A.vel.set(0, 0, 0);
  // home. That's near enough: they can't hit it that far
  tell([RUN, ...IDEA]); G.pose('crispin', 'wild'); goal('Get out of there, back to Madman', { to: home }); yield () => over([A.pos.x, A.pos.z], home) < 46; G.star(0, !hits); G.lunch = tries; G.goal(null); G.hold(true); G.pop('Got away with it!', 'good'); yield 1.1;
}

/* ================================================================
   AT ANGUS'S, before and after. The plane's parked there, and nobody's hosed it out
   ================================================================ */
const PLANE = [178, 352], STAND = { dazza: [186.2, 346.4], angus: [184.3, 344.5], madman: [187.9, 344.9], simon: [186.1, 342.6] };
const A3 = (G, x, z, h) => [x, G.h(x, z) + h, z];
// the plane, with last night all over it still, and the flies that like it
function dripping(G) { const st = G.VEH.duster.st, h = st.home, s = Math.sin(h.yaw), k = Math.cos(h.yaw), M = E?.muck; if (!M) return; for (let i = 0; i < 16; i++) { const f = rnd(-3.5, 2.2), l = rnd(-5, 5); M.stain(h.pos.x + s * f + k * l, h.pos.z + k * f - s * l, rnd(.5, 1.7)); } G.also((function* () { for (let n = 0; ; n++) { yield rnd(.12, .4); const l = rnd(-4.6, 4.6), x = h.pos.x + k * l - s * .2, z = h.pos.z - s * l - k * .2, y = G.h(x, z); M.lump(x, y + 1.02, z, 0, -.2, 0, rnd(.035, .075), y, 2.6); } })()); }
// flies: a few dozen specks that can't make their minds up (and they keep it to themselves: nobody wants that noise all through a scene). Gives back something to stop them with
function flies(G, mid, r = 2.2, n = 26) {
  const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), F = Array.from({ length: n }, () => [Math.random() * 9, Math.random() * 9, rnd(1.5, 4), rnd(.3, 1)]); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const mat = new THREE.PointsMaterial({ color: 0x14120e, size: .05, map: E?.stars.tex, transparent: true, depthWrite: false }), m = G.prop(new THREE.Points(g, mat)); E?.lunch.own.push(mat); let t = 0; const th = G.also((function* () { try { for (;;) { t += yield* tick(); const c = mid(); F.forEach(([a, b, v, k], i) => { p[i * 3] = c[0] + Math.sin(t * v + a) * r * k + Math.sin(t * 9 + b) * .12; p[i * 3 + 1] = c[1] + Math.sin(t * v * .8 + b) * .6 * k + Math.cos(t * 11 + a) * .07; p[i * 3 + 2] = c[2] + Math.cos(t * v * .9 + b) * r * k + Math.cos(t * 8 + a) * .12; }); g.attributes.position.needsUpdate = true; } } finally { m.visible = false; } })()); return th;
}
function* eyeOpen(G) {
  G.time(14.8); const at = (x, z, h) => A3(G, x, z, h), P = STAND, near = [P.dazza[0], P.dazza[1]]; lunchOn(G); G.me0(...P.dazza, face(P.dazza, P.angus)); G.put('angus', ...P.angus, face(P.angus, P.dazza), '').sy.tab = true; G.put('madman', ...P.madman, face(P.madman, PLANE), 'hips'); G.put('simon', ...P.simon, face(P.simon, P.madman), '').sy.out = true; G.plane('drone', 185.1, 345.9, -2); dripping(G); const buzz = flies(G, () => at(PLANE[0] + .5, PLANE[1] - 1, 1.5), 3.4, 30); yield .3;
  yield* play(G, [shot('at', at(182.6, 347.4, .55), at(178.6, 352, 1.5), { to: [at(183.6, 346.5, 1.1), at(178.9, 351.6, 1.6)], secs: 4.4, fov: 52 }), 1.1, OPEN[0], shot('group', ['dazza', 'angus', 'madman'], { from: 0 }), OPEN[1], shot('close', 'madman'), G => { G.face('madman', 'angus'); }, OPEN[2], shot('close', 'angus'), OPEN[3], shot('over', 'madman', 'simon'), G => { G.face('madman', 'simon'); G.face('angus', 'simon'); }, OPEN[4], shot('close', 'madman', { side: -1 }), OPEN[5], shot('close', 'simon'), OPEN[6], shot('two', 'madman', 'simon'), OPEN[7], G => { G.pose('madman', 'hips'); }, OPEN[8], shot('close', 'simon', { side: -1 }), G => { G.pose('simon', 'welcome'); }, OPEN[9], G => { G.pose('simon', ''); }, shot('over', 'dazza', 'madman'), G => { G.face('madman', 'dazza'); G.pose('madman', 'point'); }, OPEN[10], shot('close', 'dazza'), G => { G.pose('madman', ''); }, OPEN[11], shot('two', 'angus', 'dazza'), G => { G.face('angus', 'dazza'); }, OPEN[12], FADE]); yield* G.shut(); buzz.stop();
}
function* eyeTalk(G, fresh) {
  if (fresh || !G.pics?.length) { yield* roadside(G); lunchOn(G); seated(G); yield .2; G.pics = [G.photo(G3(40, -47, 5), G3(TABLE.a, TABLE.b, .9), 40), G.photo(G3(47, -35.4, 2), G3(SPOT.board[0], SPOT.board[1], 1.42), 27)]; } const pics = G.pics, at = (x, z, h) => A3(G, x, z, h), P = STAND, st0 = { yaw: G.S0.homes.get('duster')?.yaw ?? G.VEH.duster.st.home.yaw }; let st;
  yield* G.black(function* () { G.out(); G.snap(null); G.hush(); lunchOn(G); stopEating(G, 'dine'); E.muck.clean(); for (const k of [...WHO, 'crispin', 'bigsteve', 'lilsteve', ...SHOOT]) G.free(k); G.time(14.93); G.home?.('suv'); G.me0(...P.dazza, face(P.dazza, P.madman)); G.put('angus', ...P.angus, face(P.angus, P.madman), '').sy.tab = true; G.put('madman', ...P.madman, face(P.madman, P.dazza), 'hips'); G.put('simon', ...P.simon, face(P.simon, P.dazza), ''); G.plane('drone', 189.9, 347.2, -2); const v = G.plane('duster', PLANE[0], PLANE[1], st0.yaw); st = v.st; dripping(G); yield .3; }); const buzz = flies(G, () => at(PLANE[0] + .5, PLANE[1] - 1, 1.5), 3.4, 30);
  yield* play(G, [shot('at', at(190.6, 342.4, 1.9), at(186, 345, 1.2), { to: [at(189.7, 342.9, 1.75), at(186, 345, 1.25)], secs: 4, fov: 46 }), .5, G => { G.snap(pics.at(-1), 'Whose FARM?', true); G.sfx('m_swish', null, .5, 1.6); }, TOLD[0], TOLD[1], TOLD[2], must(G => { G.snap(null); }), shot('close', 'dazza'), TOLD[3], shot('close', 'madman'), TOLD[4], shot('over', 'madman', 'simon'), G => { G.face('madman', 'simon'); }, TOLD[5], TOLD[6], shot('close', 'simon'), TOLD[7], shot('group', ['dazza', 'madman', 'angus'], { from: 0 }), TOLD[8], G => { G.face('madman', PLANE); G.mind('dazza', PLANE); }, shot('at', at(191, 340.5, 1.95), at(181.5, 349.2, 1.35), { to: [at(190.5, 341, 1.9), at(181.5, 349.2, 1.35)], secs: 3, fov: 44 }), 1.1, TOLD[9], shot('close', 'angus'), G => { G.face('angus', 'madman'); G.face('madman', 'angus'); G.mind('dazza', null); }, TOLD[10], TOLD[11], TOLD[12], shot('close', 'madman', { side: -1 }), TOLD[13], shot('close', 'simon', { side: -1 }), TOLD[14], shot('over', 'dazza', 'madman'), G => { G.face('madman', 'dazza'); }, TOLD[15],
    pick({ 'Yeah.': [BEAUTY], 'Nah.': [ENOUGH], 'Mate.': [THOUGHT] }), shot('close', 'angus'), G => { G.face('angus', 'dazza'); G.pose('angus', 'point'); }, LOW, G => { G.pose('angus', ''); },
    // and off it goes, over the top of them
    G => G.black(function* () { buzz.stop(); G.meUp(); G.into('duster'); const h = st.home, s = Math.sin(h.yaw), k = Math.cos(h.yaw), hum = E.hums.fly ||= G.hum('duster', 60); let v = 21, d = -52, y = 0; G.fly('duster', (A, dt) => { v = Math.min(36, v + dt * 9); d += v * dt; if (d > -18) y += Math.min(9, (d + 18) * .3) * dt; const x = h.pos.x + s * d, z = h.pos.z + k * d; A.pos.set(x, G.h(x, z) * (y < .5 ? 1 : 0) + (y < .5 ? 0 : h.pos.y) + y, z); A.yaw = h.yaw; A.pitch = -Math.min(.24, y * .05); A.roll = Math.sin(d * .05) * .03; A.landed = false; A.spd = v; A.ng = .95; A.thr = .9; A.motor = 1; A.vel.set(s * v, 0, k * v); hum.at(A.pos, 1.2, .9 + v * .005); }); for (const [q, n] of [['angus', -10.6], ['madman', -9.1], ['simon', -7.6]]) { const x = h.pos.x + k * n + s * 9.5, z = h.pos.z - s * n + k * 9.5; G.put(q, x, z, h.yaw + PI, q === 'simon' ? 'wave' : ''); } yield .1; }),
    G => { const h = st.home, s = Math.sin(h.yaw), k = Math.cos(h.yaw), W = (f, l, up) => at(h.pos.x + s * f + k * l, h.pos.z + k * f - s * l, up); G.shot('at', W(20, -3.4, 1.1), W(-30, 0, 1.8), { to: [W(20, -3.4, 1.1), W(6, 0, 4.2)], secs: 2.4, fov: 50 }); }, 2.5,
    G => { const h = st.home; for (const q of ['angus', 'madman', 'simon']) G.face(q, h.yaw - .25); }, shot('group', ['angus', 'madman', 'simon'], { from: st0.yaw - .25, turn: .1 }), .45, G => { const p = G.who('simon').pos; for (let i = 0; i < 3; i++) E.muck.lump(p.x + rnd(-.1, .1), p.y + 4 + i * .5, p.z + rnd(-.1, .1), 0, -5, 0, .09 + i * .02, p.y + 1.6, 1.2); }, .5, G => { G.muck('simon', .6); G.pose('simon', 'drip'); G.sySfx('splat', G.who('simon').pos, .8, 1.1, 14); }, .55, G => { G.face('madman', 'simon'); G.face('angus', 'simon'); }, 1.1, FADE]);
  E.hums.fly?.at(st.pos, 0); E.hums.fly?.stop(); E.hums.fly = null; yield* G.shut(); G.muck(null, false); G.fly('duster', null); for (const k of ['angus', 'madman', 'simon']) G.free(k);
}

/* ---------- how it ends ---------- */
const BLUE = [lil('Sir, you’ve gone blue.', { gap: .5 }), crispin('…I’m aware, Steve.', { gap: .5 }), crispin('It’s a setback! It’s GOOD for golf! Grass adores it!', { gap: .4 }), prudence('The golf is finished, Crispin.', { gap: .5 }), prudence('But the water. How much did you say is down there?', { gap: .3 }), crispin('Oh, heaps. Why?', { gap: .5 }), prudence('It’s Prudence. He’s lost the cheque… Yes, ma’am. The water’s real.', { gap: .5 }), crispin('Who was that?', { gap: .35 }), prudence('Your mother.', { gap: .6 }), crispin('…Not Mummy.', { gap: .4 }), barnaby('Earthy.', { gap: .5 })];
const BOOK = angus('That’s textbook. I’m writing that down. On paper this time, not my hand.', { gap: .25 }), SWAN = [simon('I must now return the swan. There is not much swan.', { gap: .35 }), madman('Ten million bucks, Dazza. And it still wouldn’t come out of the carpet.', { gap: .5 })], HOME = [boss('Dazza! Quick one. How’s me dunny?', { gap: .3 }), dazza('…Yeah.', { gap: .3 }), boss('Built that meself, you know. Best seat on the farm.', { gap: .6 }), madman('You gonna tell him?', { gap: .3 }), dazza('Nah.')];
function* eyeEnd(G, fresh) {
  const at = G3, [a, b] = SPOT.loo, near = [a - 1.2, b + 1.6], P = STAND, W = (x, z, h) => A3(G, x, z, h); let buzz;
  yield* G.black(function* () { G.time(15.7); G.out(); G.me0(...P.dazza, face(P.dazza, P.angus)); lunchOn(G); G.cam(null); if (fresh) { seated(G); messed(G, 3); } const L = E.lunch; L.tip(1, .34); grub(L.looBody, .85); if (fresh) { const k = L.cheque; L.root.add(k); k.visible = false; } for (const k of [...WHO, 'bigsteve', 'steve4', ...SHOOT]) if (!['prudence', 'barnaby'].includes(k)) G.free(k); for (let i = 0; i < 24; i++) E.muck.stain(...PL.spot(a + rnd(-4, 3), b + rnd(-3, 4)), rnd(1, 3.4));
    for (const k of ['prudence', 'barnaby']) { G.put(k, ...PL.spot(...(k === 'prudence' ? [a - 3.4, b + 2.1] : [TABLE.a + 1.05, TABLE.b - 1.2])), k === 'prudence' ? PL.facing(HP + .5) : OUT, k === 'prudence' ? 'drip' : 'nibble'); brown(G, k); } { const n = G.who('barnaby'); n.sy.out = false; n.root.visible = false; } const l = G.put('lilsteve', ...PL.spot(a - 2.5, b + 3.5), PL.facing(2.5), 'flute'); if (l.sy.flute) l.sy.flute.visible = true; const c = G.put('crispin', ...PL.spot(a + 1.5, b - 1.2), PL.facing(-.85), 'drip'); c.sy.out = false; c.root.visible = false; c.sy.solid = true; G.muck('crispin', 1, 0x24507e); blued(G); buzz = flies(G, () => at(TABLE.a + .8, TABLE.b - 1, 1.2), 1.5, 34); yield .3; }); G.music(false); const tone = E.hums.flute ||= G.hum('flute', 16);
  yield* play(G, [shot('at', at(45.7, -35.5, 1.7), at(48, -36.9, 1.3), { to: [at(46.1, -35.8, 1.6), at(48, -36.9, 1.25)], secs: 4, fov: 36 }), 1.9, function* () { const h = E.lunch.swanHead, y = h.position.y; G.sySfx('ice', null, .9); for (let v = 0; h.position.y > PL.PLACE.y * 0 + TABLE.h + .08 && !G.skipped();) { const dt = yield* tick(); v += 9 * dt; h.position.y -= v * dt; h.position.x += .25 * dt; h.rotation.x += 3 * dt; } G.sySfx('ice', null, .6, 1.3); }, must(G => { const h = E.lunch.swanHead; h.position.y = TABLE.h + .08; h.rotation.set(1.9, .3, .5); }), .9,
    shot('at', at(a - 1.1, b + 5.3, 1.8), at(a + 1.2, b - 1.2, 1.0), { to: [at(a - .9, b + 4.8, 1.7), at(a + 1, b - .9, 1.1)], secs: 4.4, fov: 50 }), .9, G => { G.sfx('carOpen', null, .8, .7); G.also((function* () { for (let t = 0; t < .3;) { t += yield* tick(); E.lunch.door(ease(t / .3)); } })()); }, .35, must(G => { const c = G.who('crispin'); c.sy.out = true; c.root.visible = true; E.lunch.door(1); }), function* () { yield* climb(G, a, b); }, must(G => { const c = G.who('crispin'); c.sy.think = null; G.put('crispin', ...PL.spot(...near), PL.facing(-.85), 'drip'); }),
    shot('over', 'crispin', 'lilsteve'), G => { G.pose('lilsteve', ''); G.face('lilsteve', 'crispin'); G.face('crispin', 'lilsteve'); }, .3, BLUE[0], shot('close', 'crispin'), BLUE[1], .2, G => { G.face('crispin', 'prudence'); G.pose('crispin', 'welcome'); }, BLUE[2], shot('close', 'prudence'), G => { G.face('prudence', 'crispin'); G.pose('crispin', 'drip'); G.put('lilsteve', ...PL.spot(...SPOT.flute), OUT - .2, 'flute'); }, BLUE[3], shot('two', 'crispin', 'prudence'), BLUE[4], BLUE[5], shot('close', 'prudence', { side: -1 }), G => { G.pose('prudence', 'phone'); G.twSfx('buzz', null, .5, 1.1, 20); }, .9, BLUE[6], G => { G.pose('prudence', 'drip'); }, shot('close', 'crispin', { side: -1 }), BLUE[7], shot('over', 'crispin', 'prudence'), BLUE[8], shot('close', 'crispin'), G => { G.pose('crispin', 'head'); }, BLUE[9], .3,
    must(G => { const n = G.who('barnaby'); n.sy.out = true; n.root.visible = true; }), shot('at', at(46.4, -39.2, 1.45), at(49, -38.2, 1.1), { to: [at(46.5, -39, 1.4), at(49, -38.2, 1.15)], secs: 3.4, fov: 34 }), .9, BLUE[10], G => { G.also((function* () { G.put('lilsteve', ...PL.spot(...SPOT.flute), OUT - .2, 'flute'); for (let t = 0; t < 9;) { t += yield* tick(); tone.at(G.who('lilsteve').pos, 1); } })()); }, shot('at', at(40, -26, 3), at(50, -37, .8), { to: [at(37, -23, 5.4), at(50, -36, .6)], secs: 4, fov: 46 }), 3.2,
    // and back at Angus's
    must(G => G.black(function* () { buzz.stop(); for (const k of ['crispin', 'prudence', 'barnaby', 'lilsteve']) G.free(k); G.time(17.2); G.plane('duster', ...PLANE, G.S0.homes.get('duster')?.yaw ?? G.VEH.duster.st.home.yaw); G.plane('drone', 189.9, 347.2, -2); G.me0(...P.dazza, face(P.dazza, P.angus)); G.put('angus', ...P.angus, face(P.angus, P.dazza), 'clip').sy.tab = true; G.put('madman', ...P.madman, face(P.madman, P.dazza), 'hips'); const s = G.put('simon', ...P.simon, face(P.simon, P.dazza), 'offer'); const k = new Kit(); k.ball(.06, 0xdff2fa, 0, .06, 0, .9, .9, 1.3, 10).tube(.03, .12, 0xffe0a8, 0, .05, .13, HP, 0, 0, 7, .008).tube(.19, .012, 0xc6ccd0, 0, 0, 0, 0, 0, 0, 20); G.give('simon', 'R', 'offer', G.prop(k.mesh(false)), [0, 0, 0], [0, .03, .07]); dripping(G); yield .3; })),
    shot('at', W(190.4, 342.6, 1.9), W(186, 345, 1.2), { to: [W(189.6, 343.1, 1.75), W(186, 345, 1.25)], secs: 4, fov: 46 }), .6, BOOK, shot('close', 'simon', { tall: 1.3, up: .1 }), SWAN[0], shot('over', 'dazza', 'madman'), SWAN[1], G => { G.twSfx('buzz', null, .8, 1, 20); }, .9, G => { G.pose('dazza', 'phone'); }, shot('close', 'dazza', { side: -1 }), HOME[0], HOME[1], HOME[2], G => { G.pose('dazza', ''); G.face('madman', 'dazza'); }, shot('over', 'dazza', 'madman'), HOME[3], shot('close', 'dazza'), HOME[4]]);
  G.bill('One swan, ice (rental)', 640); G.bill('One marquee', 8200); G.bill('Five golf buggies', 21000); G.bill('Angus’s lunch', 14); G.bill('Pig shit, 1,900 litres', 0);
}
// what the stuff in a posh dunny does to a white suit. And no hat
function blued(G) { const P = G.own('crispin'); if (P.hat) { P.hat.visible = false; E.bare = P.hat; } }
// out of the door, which is on top now: up through it, a look round, and down off the end of it
function* climb(G, a, b) { const n = G.who('crispin'), q = SPOT.loo[2], s = Math.sin(q), k = Math.cos(q), TOP = .97; let t = 0; n.sy.think = () => {}; G.pose('crispin', 'help'); while (t < 3 && !G.skipped()) { t += yield* tick(); const u = ease(t / 1.1), w = clamp((t - 2.1) / .6, 0, 1), f = -2.2 + w * 2.9, [x, z] = PL.spot(a + s * f, b + k * f); if (t > 1.3) n.sy.pose = 'drip'; n.pos.set(x, PL.PLACE.y + .03 + (w ? TOP * (1 - w * w) + Math.sin(w * PI) * .3 : TOP - 1.85 * (1 - u)), z); n.gy = n.pos.y; n.yaw = PL.facing(q); } n.sy.think = null; }
POSES.nibble = (Q, t, k, m) => { const o = ease(Math.sin(t * 1.6) * 1.4); Object.assign(Q, { R: ['tin', o], shLx: .05, shLz: .3, elL: -.2, headX: .12 - .2 * o }); return [0, 0]; };

export const EYE = [eyeOpen, eyeSpy, eyeTalk, eyeServe, eyeDessert, eyeEnd];
