// Run with node --test tools/check-car-physics.mjs. No renderer or assets required.
// Drives every car on the physics the game runs, against its spec sheet and what we want of them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CARS, MODES, RATE, SURFACES, STEP, Ticker, Walls, hitWalls, newCar, outline, stepCar } from '../car-physics.mjs';
import { applyImpact, impactBody, solveImpact } from '../vehicle-impact.mjs';

const G = 9.81, DEG = Math.PI/180, KMH = 1/3.6;
const names = Object.keys(CARS);
// Real grip unless it says otherwise, so the figures can be held against the real cars.
const on = (surface, more) => ({ front: SURFACES[surface], rear: SURFACES[surface],
  ...MODES.normal, grip: 1, power: 1, top: 1, help: .8, pitch: 0, roll: 0, ...more });
const inGame = (surface, mode = 'normal') => on(surface,MODES[mode]);
const pedals = more => ({ throttle: 0, steer: 0, brake: 0, hand: false, ...more });

// Speed, and the angle between where the car points and where it's going, at its centre of gravity.
function motion(c, spec) {
  const b = spec.wb*spec.front, sin = Math.sin(c.yaw), cos = Math.cos(c.yaw);
  const x = c.vx+c.r*b*cos, z = c.vz-c.r*b*sin, speed = Math.hypot(x,z);
  return { speed, slide: speed > 1 ? Math.abs(Math.atan2(x*cos-z*sin,x*sin+z*cos))/DEG : 0 };
}
// Start a car at a speed and drive it for a while. plan(t, car) gives the pedals, or false to stop early.
function drive(name, speed, seconds, plan, road = on('tarmac'), see = () => {}) {
  const spec = CARS[name], c = newCar(spec,{ vz: speed, v: speed });
  for (let k = 0; k < seconds*RATE; k++) {
    const input = plan(k*STEP,c);
    if (!input) break;
    stepCar(c,spec,pedals(input),road);
    see((k+1)*STEP,c,motion(c,spec));
  }
  return c;
}
// Keeps to a speed.
const cruise = (c, speed) => Math.max(0,Math.min(1,.15+.8*(speed-Math.hypot(c.vx,c.vz))));
const within = (value, lo, hi, what) => assert.ok(value >= lo && value <= hi,`${what}: ${value.toFixed(2)}, not ${lo.toFixed(2)} to ${hi.toFixed(2)}`);

for (const name of names) {
  const spec = CARS[name];

  test(`${name}: 0 to 100 and top speed within 5% of its figures`, () => {
    let to100 = Infinity;
    const c = drive(name,0,90,() => ({ throttle: 1 }),on('tarmac'),(t,car) => { if (car.v >= 100*KMH) to100 = Math.min(to100,t); });
    within(to100,.95*spec.to100,1.05*spec.to100,'seconds to 100 km/h');
    within(c.v/KMH,.95*spec.top,1.05*spec.top,'top speed in km/h');
  });

  test(`${name}: stops from 100 on tarmac in 38 to 42 m`, () => {
    within(drive(name,100*KMH,8,(t,c) => c.v > 0 && { brake: 1 }).z,38,42,'metres');
  });

  test(`${name}: full steering holds .9 to 1 g and never spins`, () => {
    for (const kmh of [40,80,130]) for (const side of [1,-1]) {
      const speed = kmh*KMH, g = [];
      drive(name,speed,6,(t,c) => ({ throttle: cruise(c,speed), steer: side }),on('tarmac'),(t,c,{ slide }) => {
        assert.ok(slide < 15,`${kmh} km/h: ${slide.toFixed(0)} degrees sideways`);
        if (t > 2) g.push(-side*c.ay/G);
      });
      within(g.reduce((a,x) => a+x,0)/g.length,.9,1,`g at ${kmh} km/h`);
    }
  });

  test(`${name}: a handbrake flick at 60 slides 30 to 50 degrees and recovers`, () => {
    for (const road of [on,inGame]) for (const surface of Object.keys(SURFACES)) for (const side of [1,-1]) {
      // Handbrake and full steering until the tail is well out, then hands off.
      let out = Infinity, most = 0, back = Infinity;
      const c = drive(name,60*KMH,7,t => t < out ? { steer: side, hand: true } : {},road(surface),(t,car,{ slide }) => {
        if (slide > 27) out = Math.min(out,t);
        if (t > out && slide < 5 && Math.abs(car.r) < .2) back = Math.min(back,t-out);
        most = Math.max(most,slide);
      });
      within(most,30,50,`degrees on ${surface}`);
      assert.ok(back < 3 && c.v > 1,`straight again on ${surface} after ${back} s at ${c.v} m/s`);
    }
  });

  test(`${name}: a handbrake pull of any length hangs there and never spins`, () => {
    for (const surface of Object.keys(SURFACES)) for (const kmh of [40,60,90]) for (const pull of [.5,1,1.5,2.5]) {
      let back = Infinity;
      drive(name,kmh*KMH,pull+4,t => t < pull ? { steer: 1, hand: true } : {},inGame(surface),(t,c,{ slide }) => {
        assert.ok(slide < 75,`${pull} s at ${kmh} on ${surface}: ${slide.toFixed(0)} degrees sideways`);
        if (t > pull && slide < 5 && Math.abs(c.r) < .2) back = Math.min(back,t-pull);
      });
      assert.ok(back < 3,`straight again ${back} s after ${pull} s at ${kmh} on ${surface}`);
    }
  });

  test(`${name}: steers with a foot flat on either pedal`, () => {
    // How far round it has gone, against what the tyres could do with no pedals at all.
    const turned = (kmh, seconds, foot, surface) => {
      const c = drive(name,kmh*KMH,seconds,() => ({ steer: -1, ...foot }),inGame(surface));
      return Math.atan2(c.vx,c.vz)/DEG;
    };
    for (const surface of ['gravel','grass']) {
      const free = turned(50,1.5,{},surface), power = turned(50,1.5,{ throttle: 1 },surface), brakes = turned(60,1,{ brake: 1 },surface);
      assert.ok(free > 55 && power > 35 && brakes > 24,`${surface}: ${[free,power,brakes].map(Math.round)} degrees with no pedals, power and brakes`);
    }
    // Let go of the steering and it straightens up, foot down or not.
    const c = drive(name,50*KMH,2,t => ({ throttle: 1, steer: t < 1 ? 1 : 0 }),inGame('gravel'));
    assert.ok(motion(c,CARS[name]).slide < 3 && Math.abs(c.r) < .06);
  });

  test(`${name}: drift mode holds a long slide without spinning`, () => {
    for (const surface of ['gravel','grass']) {
      let sliding = 0;
      drive(name,60*KMH,6,t => t < .7 ? { steer: 1, hand: true } : { throttle: 1, steer: .3 },inGame(surface,'drift'),(t,c,{ slide }) => {
        assert.ok(slide < 60,`${surface}: ${slide.toFixed(0)} degrees sideways`);
        if (slide > 20) sliding += STEP;
      });
      assert.ok(sliding > 4,`${sliding.toFixed(1)} s sliding on ${surface}`);
    }
  });

  test(`${name}: stays put when parked, on any slope it can stand on`, () => {
    for (const surface of Object.keys(SURFACES)) for (const [pitch,roll] of [[0,0],[.12,0],[-.35,0],[-.25,.1],[.05,-.3]]) {
      // Pull up there, then hands off.
      const c = newCar(spec,{ vz: 5, yaw: .3 }), road = on(surface,{ pitch, roll });
      for (let k = 0; k < 6*RATE; k++) stepCar(c,spec,pedals({ brake: k < 5*RATE ? 1 : 0 }),road);
      const at = [c.x,c.z,c.yaw,c.steer];
      for (let k = 0; k < 60*RATE; k++) {
        stepCar(c,spec,pedals(),road);
        assert.deepEqual([c.x,c.z,c.yaw,c.steer],at,`moved after ${(k*STEP).toFixed(1)} s on ${surface}`);
      }
    }
  });

  test(`${name}: ends at the same spot at 30, 60 and 144 frames a second`, () => {
    // Round corners, a handbrake turn, the brakes, backing up. The pedals change every sixth of a second,
    // when all three frame rates have a frame.
    const plan = t => ({ throttle: t < 3 ? 1 : t < 6 ? .4 : t > 9 ? -1 : 0, steer: Math.sin(t*1.7), hand: t > 4.4 && t < 5, brake: t > 7 && t < 9 ? 1 : 0 });
    const ends = [30,60,144].map(fps => {
      const c = newCar(spec), ticks = new Ticker();
      for (let f = 0; f < 12*fps; f++) {
        const input = pedals(plan(Math.floor(f*6/fps)/6));
        for (let n = ticks.take(1/fps); n > 0; n--) stepCar(c,spec,input,on('gravel'));
      }
      return [c.x,c.z,c.yaw];
    });
    assert.deepEqual(ends[1],ends[0]);
    assert.deepEqual(ends[2],ends[0]);
    assert.ok(Math.hypot(...ends[0]) > 20);
  });

  test(`${name}: panicking doesn't spin it`, () => {
    const plans = {
      'power and steering': () => ({ throttle: 1, steer: -1 }),
      'lifting off in a corner': t => ({ throttle: t < 1 ? 1 : 0, steer: -1 }),
      'braking in a corner': t => ({ brake: t < .5 ? 0 : 1, steer: -1 }),
      'braking into a corner': () => ({ brake: 1, steer: -1 }),
      'swerving': t => ({ throttle: .5, steer: t < .6 ? -1 : t < 1.4 ? 1 : t < 2.2 ? -1 : 0 }),
    };
    for (const road of [on,inGame]) for (const surface of Object.keys(SURFACES)) for (const kmh of [20,60,100,160]) for (const [what,plan] of Object.entries(plans)) {
      // By the back tyres: at walking pace on full lock the middle of the car isn't going where it points either.
      drive(name,kmh*KMH,6,plan,road(surface),(t,c) => { const slip = Math.abs(c.slip)/DEG; assert.ok(slip < 15,`${what} at ${kmh} on ${surface}: the tail slides ${slip.toFixed(0)} degrees`); });
    }
    // Stamping on the brake halfway through a slide.
    for (const road of [on,inGame]) for (const surface of Object.keys(SURFACES)) {
      let out = Infinity;
      drive(name,60*KMH,5,t => t < out ? { steer: 1, hand: true } : { brake: 1 },road(surface),(t,c,{ slide }) => {
        if (slide > 25) out = Math.min(out,t);
        assert.ok(slide < 50,`braking in a slide on ${surface}: ${slide.toFixed(0)} degrees sideways`);
      });
    }
  });
}

test('an axle keeps a tenth of the weight and the wheels stop at 35 degrees', () => {
  // A car so tall that it would stand on its nose. The front brakes do 66% of 1.05 times
  // its weight, the rear ones what a tenth of the weight will hold.
  const spec = { ...CARS.bmw, h: 4, cda: 0 }, c = newCar(spec,{ vz: 20, v: 20 });
  for (let k = 0; k < RATE; k++) stepCar(c,spec,pedals({ brake: 1 }),on('tarmac'));
  const g = .66*1.05 + .1*spec.grip + SURFACES.tarmac.roll;
  within(-c.ax/G,.98*g,1.02*g,'g of braking');
  const slow = drive('bmw',2,2,(t,car) => ({ throttle: cruise(car,2), steer: -1 }));
  assert.ok(Math.abs(slow.steer-35*DEG) < 1e-9);
});

test('off the line the engine holds its launch revs and pulls 1.75 times as hard', () => {
  const spec = { ...CARS.ute, launch: 2000, torque: [[0,100],[9000,100]] }, c = newCar(spec);
  const force = 1.75*100*spec.gears[0]*spec.final*spec.eff/spec.R;
  for (let k = 0; k < 30; k++) { stepCar(c,spec,pedals({ throttle: 1 }),on('tarmac')); c.vx = c.vz = 0; }
  within(c.pull,.98*force,1.001*force,'newtons');
  within(c.rpm,1900,2001,'revs');
});

test('more slide help makes a slide smaller, and it can be turned off', () => {
  // Long enough on the handbrake to need some catching.
  const slide = help => {
    let most = 0;
    drive('bmw',60*KMH,5,t => t < .75 ? { steer: -1, hand: true } : {},on('tarmac',{ help }),(t,c,m) => { most = Math.max(most,m.slide); });
    return most;
  };
  const [off,loose,normal,tidy] = [0,.6,.8,1].map(slide);
  assert.ok(off > 90 && loose < 60 && loose > normal && normal > tidy,[off,loose,normal,tidy].map(Math.round).join());
});

// ---------- walls ----------
const FLAT = { triangles: () => [], inside: () => true, solid: () => true, ground: (x, z, y) => y };
const matrix = elements => ({ elements });
function box(x, z, yaw, hx, hz, hy = 1.5) {
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  return { alive: true, h: [hx,hy,hz], m: matrix([cos,0,-sin,0, 0,1,0,0, sin,0,cos,0, x,hy,z,1]),
    inv: matrix([cos,0,sin,0, 0,1,0,0, -sin,0,cos,0, sin*z-cos*x,-hy,-sin*x-cos*z,1]) };
}
// front, rear and half width of a car's body, from its rear axle.
const SIZE = [3.9,1.1,1.05];
function crash(name, at, seconds, plan, parts, world, see = () => {}) {
  const spec = CARS[name], walls = new Walls({ ...FLAT, ...world }), body = outline(...SIZE), c = newCar(spec,at);
  let hardest = 0;
  for (let k = 0; k < seconds*RATE; k++) {
    const was = { x: c.x, z: c.z, yaw: c.yaw };
    stepCar(c,spec,pedals(plan(k*STEP)),on('gravel'));
    walls.sync([{ parts }]);
    hitWalls(c,was,body,walls,0,0,0,hit => {
      const state = { pos: { x: c.x, z: c.z }, yaw: c.yaw, vx: c.vx, vz: c.vz, r: c.r };
      const a = impactBody(state,{ wb: spec.wb, front: SIZE[0], rear: SIZE[1], halfW: SIZE[2] },spec.mass,spec.front);
      const knock = solveImpact(a,null,hit,0,0);
      if (!knock) return;
      hardest = Math.max(hardest,knock.speed);
      applyImpact(state,a,...knock.a);
      c.vx = state.vx; c.vz = state.vz; c.r = state.r;
    });
    see(k*STEP,c);
  }
  return { ...c, hardest };
}
const nothing = () => ({});

test('a wall stops a car dead, with its nose on the wall', () => {
  const c = crash('bmw',{ vz: 60*KMH },3,nothing,[box(0,20,0,10,.05)],{},(t,car) => assert.ok(car.z+SIZE[0] < 20,'through it'));
  within(c.hardest,14,17,'m/s into the wall');
  within(c.z+SIZE[0],19.85,19.96,'nose');
  assert.ok(Math.hypot(c.vx,c.vz) < .01 && Math.abs(c.yaw) < .02);
});

test('a glancing wall takes the speed into it and leaves the speed along it', () => {
  const v = 60*KMH, angle = 15*DEG;
  let after = 0;
  const c = crash('bmw',{ x: -20, z: 13, yaw: Math.PI/2-angle, vx: v*Math.cos(angle), vz: v*Math.sin(angle) },2.2,nothing,[box(0,20,0,60,.05)],{},(t,car) => { if (!after && car.vz < .5) after = car.vx; });
  within(c.hardest,.8*v*Math.sin(angle),1.6*v*Math.sin(angle),'m/s into the wall');
  within(after,.85*v*Math.cos(angle),v*Math.cos(angle),'m/s along the wall');
  assert.ok(c.z < 20);
});

test('no car gets through a thin post at any speed', () => {
  const [front,rear,half] = SIZE;
  for (const kmh of [40,150,250]) for (const x of [0,.4,.8,-1]) {
    const c = crash('buggy',{ vz: kmh*KMH },1.5,nothing,[box(x,12,0,.1,.1)],{},(t,car) => {
      // Where the post is, from the car's seat.
      const dx = x-car.x, dz = 12-car.z, sin = Math.sin(car.yaw), cos = Math.cos(car.yaw), side = dx*cos-dz*sin, along = dx*sin+dz*cos;
      assert.ok(Math.abs(side) > half-.25 || along > front-.25 || along < .25-rear,`inside the car at ${kmh} km/h, ${x} m off centre`);
    });
    assert.ok(c.hardest > 2,`missed it at ${kmh} km/h, ${x} m off centre`);
  }
});

test('a car pushing on a wall or stuck between posts does not shake', () => {
  for (const parts of [[box(0,12,0,10,.05)],[box(-.8,12,0,.1,.1),box(.8,12,0,.1,.1)]]) {
    const seen = [];
    crash('suv',{ vz: 5 },9,t => t < 7 ? { throttle: 1 } : {},parts,{},(t,c) => { if (t > 5 && t < 7 || t > 8.5) seen.push([t > 7,c.x,c.z,c.yaw]); });
    for (const off of [false,true]) for (const k of [1,2,3]) {
      const v = seen.filter(s => s[0] === off).map(s => s[k]), jumps = v.slice(1).map((x,i) => Math.abs(x-v[i]));
      assert.ok(Math.max(...jumps) < (off ? 1e-9 : .004),`${off ? 'at rest' : 'pushing'}: ${Math.max(...jumps)}`);
    }
  }
});

test('a fence that turns up in the nose of a car lets it out smoothly', () => {
  const [front,rear,half] = SIZE;
  for (const x of [0,.12,-.31,.55,-.8]) for (const slant of [0,.15,-.15]) {
    const fence = box(x,4,slant,.05,1), run = [];
    const c = crash('bmw',{},3,nothing,[fence],{},(t,car) => run.push([car.x,car.z]));
    const where = `fence ${x} m off centre, slanting ${slant}`, moved = run.slice(1).map(([a,b],i) => [a-run[i][0],b-run[i][1]]);
    const big = moved.map(([a,b]) => Math.hypot(a,b));
    assert.ok(!moved.some(([a,b],i) => i && Math.min(big[i],big[i-1]) > .002 && a*moved[i-1][0]+b*moved[i-1][1] < -.5*big[i]*big[i-1]),`shakes with a ${where}`);
    assert.ok(Math.max(...big) < .035,`jumps with a ${where}`);
    const walls = new Walls(FLAT);
    walls.sync([{ parts: [fence] }]);
    const still = walls.touch(c,outline(...SIZE),0);
    assert.ok(!still || still.push < .01,`${still?.push} m into a ${where}`);
  }
});

test('a broken wall is gone and a moved one is where it went', () => {
  const wall = box(0,20,0,10,.05);
  let c = crash('ute',{ vz: 15 },3,t => { if (t > .5) wall.alive = false; return { throttle: 1 }; },[wall]);
  assert.ok(c.z > 30 && c.hardest === 0);
  const moved = box(0,60,0,10,.05);
  c = crash('ute',{ vz: 15 },4,t => { if (t > .5) Object.assign(moved,box(0,25,0,10,.05)); return { throttle: 1 }; },[moved]);
  assert.ok(c.hardest > 5 && c.z+SIZE[0] < 25);
});

test('the scan: steep banks and the edge of the map are walls, kerbs and slopes are not', () => {
  // A step up of this height at z = 20, right across.
  const bank = high => () => {
    const quad = (a, b, c, d) => [...a,...b,...c, ...a,...c,...d], tris = [];
    for (let x = -20; x < 20; x += 4) {
      tris.push(...quad([x,0,0],[x,0,20],[x+4,0,20],[x+4,0,0]),...quad([x,0,20],[x,high,20.1],[x+4,high,20.1],[x+4,0,20]),
        ...quad([x,high,20.1],[x,high,40],[x+4,high,40],[x+4,high,20.1]));
    }
    return tris;
  };
  const go = world => crash('suv',{ vz: 10 },3,() => ({ throttle: .5 }),[],world);
  assert.ok(go({ triangles: bank(1.2) }).z+SIZE[0] < 20.2);
  assert.ok(go({ triangles: bank(.3) }).z > 25);
  // Side on to one, it's in the way of a level car but not of one with its wheels up there.
  const walls = new Walls({ ...FLAT, triangles: bank(.9) }), side = { x: 0, z: 19.3, yaw: -Math.PI/2 };
  assert.ok(walls.touch(side,outline(...SIZE),0,0,0));
  assert.ok(!walls.touch(side,outline(...SIZE),.2,0,.4));
  within(go({ inside: (x, z) => z < 20 }).z+SIZE[0],19.5,20.1,'nose at the edge of the map');
});
