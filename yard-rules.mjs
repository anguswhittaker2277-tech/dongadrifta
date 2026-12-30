// What the game and the yard server have to agree on: which vehicle is which in a car update,
// how fast each one goes, the timed laps, and what a name may look like. The server checks
// players against the same numbers the game plays with. Nothing in here belongs to a browser
// or a server, so both can load it, and so can the tests.

// Bump this when old and new copies of the game can no longer play together.
export const VERSION = 1;

// Most that one player may send. A car update is under 150 bytes. Only the host, who keeps
// the shared yard, sends anything long. far is as many metres from the yard as anybody can be:
// Warren is the best part of 9 km down the road (see WB in index.html).
export const LIMITS = { car: 150, message: 16000, hostMessage: 200000, players: 24, far: 10000 };

// A car update is a list of whole numbers, in this order. Time is ms on the shared clock, places are
// cm, angles are thousandths of a radian, speeds are tenths of a metre a second, pedals are percent,
// rpm is tens and slip is degrees. The last three are how the body sits on its springs.
// Aircraft leave those off, and use steer to slip for tank, motor, engine, rotor and airspeed.
export const AT = { seq: 0, t: 1, x: 2, y: 3, z: 4, yaw: 5, pitch: 6, roll: 7, vx: 8, vy: 9, vz: 10,
  steer: 11, throttle: 12, brake: 13, rpm: 14, slip: 15, flags: 16, car: 17, dive: 18, lean: 19, heave: 20 };
export const FLAG = { hand: 1, air: 2, spin: 4, jump: 8, landed: 16, spray: 32 };
// Sounds, shots and lines that are over in a moment. Nobody wants a pile of old ones when they're back from a dropout.
export const PASSING = new Set(['snd', 'say', 'sh', 'fl', 'hit', 'bump', 'ptum', 'swing', 'clk']);

// Metres a second. A car update names its vehicle by its place in this list, so add new ones at the end.
const SPEEDS = [
  ['bmw', 69.4], ['buggy', 65.3], ['tractor', 11.1], ['suv', 44.4], ['tele', 13.3], ['scooter', 6.9], ['bike', 9.7],
  ['dozer', 2.9], ['dirtbike', 34.7], ['trophy', 45.8], ['truck', 27.8], ['ute', 48.6], ['picker', 6.9], ['rx', 11.1],
  ['mack', 27.8], ['exc', 2.5], ['cx', 1.5], ['monster', 30], ['bomb', 45.8],
  ['drone', 18], ['flyer', 28.3], ['spray', 13], ['duster', 73.6], ['gyro', 44], ['racer', 42], ['para', 14], ['evion', 8.34], ['deereA', 5.84],
];
export const FLEET = SPEEDS.map(([name]) => name);
export const TOP = Object.fromEntries(SPEEDS);
// Room for a steep hill, a fall or a shunt from someone else.
export const speedLimit = name => TOP[name]*1.2 + 10;

// The timed laps. Start at the first point, pass the rest in order and finish back at the first.
// Points are [x, z] or [x, z, metres above whatever's below]. Passing means getting within r.
// bends: seconds to get round with only 1 m/s2 of grip, on the best line there is. Four times the grip takes half as long.
export const COURSES = {
  ground: { key: 'ground', label: 'Yard loop', who: ['suv', 'bmw', 'tractor', 'tele', 'scooter', 'bike', 'dirtbike', 'trophy', 'dozer', 'buggy'], r: 4.6, bends: 45,
            pts: [[26, 40], [35, 60], [20, 85], [-15, 80], [-40, 66], [-37, 30], [-33, -1], [-5, -3], [18, -12], [36, 5], [34, 25]] },
  air:    { key: 'air', label: 'Shed run', who: ['drone', 'flyer', 'spray', 'racer', 'gyro'], r: 4.3, bends: 40,
            pts: [[20, 30, 6], [-4, 26, 14], [-30, 0, 9], [-30, -36, 13], [-10, -62, 8], [15, -40, 4], [35, -5, 6]] },
};

// The least time each leg and the whole lap could take, in ms. Nothing beats flat out in a straight line
// from one checkpoint to the next. And nothing gets round the bends faster than its grip allows: 1.8 g is
// more than any of the cars have, even in drift mode. The aircraft can lean harder.
const GRIP = { ground: 18, air: 40 };
export function quickest(course, car) {
  // A bit wider than the markers. The game looks once a frame, and the flyer's size counts too.
  const { pts } = course, r = course.r + .8, n = pts.length, top = TOP[car]*1.05, legs = [];
  let round = 0;
  for (let i = 0; i < n; i++) {
    const [ax, az] = pts[(i+n-1)%n], [bx, bz] = pts[i], [cx, cz] = pts[(i+1)%n];
    const leg = Math.hypot(cx-bx, cz-bz), turn = Math.atan2(cx-bx, cz-bz) - Math.atan2(bx-ax, bz-az);
    legs.push(1000*Math.max(0, leg - 2*r)/top);
    round += leg - 2*r*Math.abs(Math.sin(turn/2));            // cutting every corner by all that's allowed
  }
  return { legs, lap: 1000*Math.max(round/top, course.bends/Math.sqrt(GRIP[course.key])) };
}

// Is this a lap somebody could have driven? Returns what's wrong with it, or nothing.
//   c course, a vehicle, ms the lap time, cp the time at every checkpoint in order, the finish last
export function lapFault({ c, a, ms, cp } = {}) {
  const course = Object.hasOwn(COURSES, c) && COURSES[c];
  if (!course) return 'no such course';
  if (!course.who.includes(a)) return 'wrong vehicle';
  if (!Array.isArray(cp) || cp.length !== course.pts.length) return 'missed a checkpoint';
  if (!cp.every(Number.isFinite) || !Number.isFinite(ms) || Math.abs(ms - cp.at(-1)) > 1) return 'times don’t add up';
  if (ms > 3600e3) return 'too slow';
  const least = quickest(course, a);
  for (let i = 0; i < cp.length; i++) {
    const leg = cp[i] - (i ? cp[i-1] : 0);
    if (!(leg > 0)) return 'checkpoints out of order';
    if (leg < least.legs[i]) return 'too fast between checkpoints';
  }
  return ms < least.lap ? 'too fast' : '';
}

// Letters, numbers, simple punctuation and emoji, up to 12 long. Two people never show the same name.
export function cleanName(name, taken = []) {
  const plain = String(name ?? '').normalize('NFKC').replace(/[^\p{L}\p{M}\p{N}\p{Extended_Pictographic} _.!?'’()-]/gu, '').replace(/\s+/g, ' ').trim();
  const cut = (text, most) => [...text].slice(0, most).join('').trim();
  const base = cut(plain, 12) || 'Player', used = taken.map(t => t.toLowerCase());
  let out = base;
  for (let i = 2; used.includes(out.toLowerCase()); i++) out = cut(base, 11 - String(i).length) + ' ' + i;
  return out;
}
