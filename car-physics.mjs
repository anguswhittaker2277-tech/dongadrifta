// How the cars drive. Numbers in, numbers out: no renderer and no game state, so
// tools/check-car-physics.mjs tests exactly what the game runs.
//
// Units are metres, seconds, kilograms and radians. Yaw 0 faces +Z with +X on the
// car's left. A positive steering angle and a positive yaw rate both turn left.
// Position and velocity belong to the middle of the rear axle, where the models
// have their origin. The forces are added up at the centre of gravity.

export const RATE = 120, STEP = 1/RATE;
const G = 9.81, DEG = Math.PI/180, RPM = 30/Math.PI, AHEAD = .15, EASE = .03;
// What a steady car does with its grip: how much better the back tyres hold sideways, the
// extra steering that gets the front ones to bite, and the least the pedals are left with.
const HOLD = .2, LEAST = .5;
export const BITE = 3*DEG;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));

// Nearly all of the yard is gravel or grass, so they hold like a hard-packed road and a dry
// paddock. Loose gravel's figures (.62, B 7) and wet grass's (.45, B 6) felt like ice to drive on.
export const SURFACES = {
  tarmac: { grip: 1.00, B: 10, roll: .013 },
  gravel: { grip: 1.00, B: 12, roll: .030 },
  grass:  { grip: .85,  B: 10, roll: .060 },
};

// In the game every car has a third more grip than the real one. With real grip a player
// on a keyboard runs three times as wide round the yard's corners as before these physics.
export const GAME_GRIP = 1.35;
// Normal, or drift mode: all the power goes to the back, the tail is loose, and the grip in
// corners is up to the driver. There's a quarter more of it, so a slide doesn't run wide.
export const MODES = {
  normal: { grip: GAME_GRIP,      rearGrip: 1,  awd: 1, steady: 1 },
  drift:  { grip: 1.25*GAME_GRIP, rearGrip: .7, awd: 0, steady: 0 },
};

// One spec sheet per car.
//   mass kg with a driver aboard, wb wheelbase m, front share of the weight on the
//   front axle (where the centre of gravity sits along the car), h its height m,
//   R wheel radius m, cda drag area m2, grip the tyres' grip against the surface's
//   drive which wheels, torque [rpm, Nm], idle, launch revs held off the line, redline
//   gears, reverse, final, eff share of the engine's force that reaches the road
//   shift s, limit speed limiter km/h, back top speed in reverse km/h
//   to100 s and top km/h: what the car should measure on tarmac
export const CARS = {
  // BMW X5 M (E70): 4.4 twin-turbo V8, 408 kW, 6-speed automatic
  bmw: {
    mass: 2380, wb: 2.93, front: .52, h: .64, R: .364, cda: 1.10, grip: 1, drive: 'awd',
    torque: [[700,260],[1000,430],[1500,680],[5650,680],[6000,650],[6800,560]],
    idle: 720, launch: 2000, redline: 6800,
    gears: [4.171,2.340,1.521,1.143,.867,.691], reverse: 3.403, final: 3.909, eff: .68,
    shift: .2, limit: 250, back: 24, to100: 4.7, top: 250,
  },
  // The 4WD has no badge. A boxy body, a 3.0 straight-six diesel and these eight
  // gears make it an INEOS Grenadier: 183 kW. It has bigger tyres and 4.1 axles.
  suv: {
    mass: 2793, wb: 2.98, front: .50, h: .72, R: .43, cda: 1.6, grip: 1, drive: 'awd',
    torque: [[700,220],[1000,400],[1250,550],[3000,550],[3250,538],[4200,416],[4800,320]],
    idle: 700, launch: 1700, redline: 4800,
    gears: [5.000,3.200,2.143,1.720,1.314,1.000,.822,.640], reverse: 3.456, final: 4.1, eff: .76,
    shift: .2, limit: 160, back: 20, to100: 9.9, top: 160,
  },
  // Toyota HiLux SR5 (N80): 2.8 diesel four, 150 kW, 6-speed automatic, in two-wheel drive
  ute: {
    mass: 2185, wb: 3.1672, front: .56, h: .68, R: .3875, cda: 1.13, grip: 1, drive: 'rwd',
    torque: [[750,190],[1200,340],[1600,500],[2800,500],[3400,421],[4000,340],[4400,250]],
    idle: 760, launch: 1800, redline: 4400,
    gears: [3.600,2.090,1.488,1.000,.687,.580], reverse: 3.732, final: 3.909, eff: .71,
    shift: .35, limit: 175, back: 22, to100: 10.5, top: 175,
  },
  // The last three aren't real models. Their figures keep the pace they had before.
  // Buggy: a scaled-up side-by-side with a big V-twin
  buggy: {
    mass: 750, wb: 1.96, front: .47, h: .55, R: .41, cda: .85, grip: 1, drive: 'awd',
    torque: [[850,120],[2500,235],[4500,285],[6500,285],[7200,240]],
    idle: 850, launch: 3000, redline: 7200,
    gears: [2.90,1.80,1.30,1.00,.80], reverse: 2.60, final: 4.6, eff: .80,
    shift: .15, back: 24, to100: 3.5, top: 235,
  },
  // Trophy truck: big V8, 3-speed automatic, 40-inch tyres
  trophy: {
    mass: 2700, wb: 3.3, front: .47, h: .78, R: .51, cda: 1.6, grip: 1, drive: 'rwd',
    torque: [[950,420],[2500,610],[4200,680],[5600,650],[6400,570],[7000,460]],
    idle: 950, launch: 3000, redline: 7000,
    gears: [2.48,1.48,1.00], reverse: 2.07, final: 5.4, eff: .81,
    shift: .3, limit: 165, back: 25, to100: 5.7, top: 165,
  },
  // The diesel thieves' tired old sedan: 3.8 six, 4-speed automatic
  bomb: {
    mass: 1450, wb: 2.82, front: .55, h: .56, R: .34, cda: .75, grip: 1, drive: 'rwd',
    torque: [[640,190],[1600,275],[3600,305],[4400,295],[5100,270]],
    idle: 640, launch: 2000, redline: 5100,
    gears: [3.06,1.63,1.00,.70], reverse: 2.30, final: 3.08, eff: .84,
    shift: .4, limit: 165, back: 20, to100: 8.3, top: 165,
  },
};

export function torqueAt(spec, rpm) {
  const t = spec.torque;
  if (rpm <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++) {
    if (rpm > t[i][0]) continue;
    const [r0,n0] = t[i-1], [r1,n1] = t[i];
    return n0 + (n1-n0)*(rpm-r0)/(r1-r0);
  }
  return 0;
}

// Revs to change up at with the throttle flat: when the next gear pulls as hard,
// or the redline if it never does.
function changePoints(spec) {
  return spec.gears.map((ratio, i) => {
    const next = spec.gears[i+1];
    if (!next) return Infinity;
    for (let rpm = spec.idle*1.5; rpm < spec.redline; rpm += 25) {
      if (torqueAt(spec,rpm*next/ratio)*next >= torqueAt(spec,rpm)*ratio) return rpm;
    }
    return spec.redline*.985;
  });
}
for (const spec of Object.values(CARS)) spec.up = changePoints(spec);

export function newCar(spec, at = {}) {
  return { x: 0, z: 0, yaw: 0, vx: 0, vz: 0, r: 0, steer: 0, ax: 0, gear: 1, rpm: spec.idle, foot: 0, load: 0, shift: 0, pull: 0, slip: 0, slide: 0, workF: 0, workR: 0, spin: 0, ease: EASE, outX: 0, outZ: 0, ...at };
}

// The automatic. Returns the engine's force on the road, signed along the car.
function engineForce(c, spec, throttle, u, road, dt) {
  const back = throttle < 0 || (throttle === 0 && u < -.5);
  const push = c.foot = Math.abs(throttle), wheel = Math.abs(u)/spec.R*RPM;
  // It holds a gear for a moment when you lift off, then changes up to cruise.
  c.load += (push-c.load)*(1-Math.exp(-dt/(push > c.load ? .08 : .9)));
  if (back) c.gear = -1;
  else if (c.gear < 1) c.gear = 1;
  c.shift = Math.max(0,c.shift-dt);
  const last = spec.gears.length, cruise = spec.idle + .3*(spec.redline-spec.idle);
  const up = g => g < last ? cruise + (Math.min(spec.up[g-1],spec.redline)-cruise)*c.load**1.3 : Infinity;
  const revs = g => wheel*(g < 0 ? spec.reverse : spec.gears[g-1])*spec.final;
  if (c.gear > 0 && c.shift === 0) {
    let g = c.gear;
    if (revs(g) > up(g)) g++;
    else while (g > 1 && revs(g-1) < .86*up(g-1)) g--;
    if (g !== c.gear) { c.gear = g; c.shift = spec.shift; }
  }
  const ratio = (c.gear < 0 ? spec.reverse : spec.gears[c.gear-1])*spec.final;
  const turning = wheel*ratio, hold = spec.idle + (spec.launch-spec.idle)*push;
  // Below the launch revs the torque converter slips: the engine stays on them
  // and the wheels get up to 1.75 times its torque.
  const rpm = Math.max(turning,hold), boost = turning < hold ? 1 + .75*(1-turning/hold) : 1;
  c.rpm += (Math.min(rpm,spec.redline)-c.rpm)*(1-Math.exp(-dt*14));
  if (c.shift > 0 || turning > spec.redline) return 0;
  const cap = (back ? spec.back : spec.limit || spec.top*1.1)*road.top/3.6;
  const free = clamp((cap-Math.abs(u))/.5,0,1);
  if (push > .02) return Math.sign(throttle)*torqueAt(spec,rpm)*push*boost*free*road.power*ratio*spec.eff/spec.R;
  // Foot off: the engine holds the car back, until it's near idle.
  const drag = .09*torqueAt(spec,Math.min(2500,spec.redline))*clamp((turning-spec.idle)/spec.idle,0,1);
  return -Math.sign(u)*drag*ratio/spec.R;
}

// Advance one car by one step.
//   input { throttle -1..1, steer -1..1 (right is positive), brake 0..1, hand }
//   road  { front, rear: surfaces, grip, power, top: multipliers (1 is a sound car with
//           real grip in the dry), rearGrip, awd, steady: see MODES, help: slide help,
//           pitch, roll: the slope it's on }
export function stepCar(c, spec, input, road, dt = STEP) {
  const { mass, wb, h } = spec, b = wb*spec.front, a = wb-b;
  const weight = mass*G, inertia = 1.15*mass*(wb/2)**2;
  const sin = Math.sin(c.yaw), cos = Math.cos(c.yaw);
  let vx = c.vx + c.r*b*cos, vz = c.vz - c.r*b*sin;
  const u = vx*sin + vz*cos, w = vx*cos - vz*sin, speed = Math.hypot(u,w);

  // Slide help. It goes by the slip .15 s from now, so it catches a slide early and eases
  // off before the car swings back.
  const slipR = Math.atan2(w-c.r*b,Math.max(Math.abs(u),2)), going = (slipR-c.slip)/dt;
  const helped = at => u > 2 && road.help > 0 && at*slipR > 0 ? Math.abs(at)/DEG : 0;
  const soon = slipR + (input.hand ? 0 : AHEAD*going), slide = clamp((helped(soon)-6)/6,0,1);
  // A big slide it catches: the tail gets its grip back, the handbrake lets go and the nose
  // is pulled round after the car. So a long slide hangs there instead of ending in a spin.
  // That's from 44 degrees on loose, 32 on normal and 20 on tidy.
  const caught = clamp((helped(slipR+.1*going)-80+60*road.help)/16,0,1);
  const steady = Math.max((road.steady ?? 1)*clamp(2.5*road.help-1,0,1),caught), hand = input.hand ? 1-caught : 0;
  const grip = road.grip*spec.grip, gripF = grip*road.front.grip;
  const gripR = grip*road.rear.grip*(road.rearGrip+(1-road.rearGrip)*caught);

  // What the pedals ask for. Back while rolling forward is the brake, and the
  // same the other way round.
  let throttle = input.throttle, brake = input.brake;
  if (throttle < 0 && u > .5) { brake = Math.max(brake,-throttle); throttle = 0; }
  if (throttle > 0 && u < -.5) { brake = 1; throttle = 0; }
  if (brake > 0) throttle = 0;

  // Weight on each axle: braking loads the front, power loads the rear.
  const shift = mass*c.ax*h/wb;
  const loadF = clamp(weight*spec.front-shift,.1*weight,.9*weight), loadR = weight-loadF;
  const limF = gripF*loadF, limR = gripR*loadR;

  // Along the wheels: the engine, and what holds the car back.
  const drive = c.pull += (engineForce(c,spec,throttle,u,road,dt)-c.pull)*(1-Math.exp(-dt/.05));
  const share = spec.drive === 'awd' ? loadF/weight*road.awd : 0;
  let pullF = drive*share, pullR = drive-pullF;
  c.spin = throttle ? Math.max(0,Math.abs(pullF)/limF-1,Math.abs(pullR)/limR-1) : 0;
  // Steering comes first: in a steady car the pedals only get the grip that the corner
  // isn't using, or half of it if that's more.
  const spare = work => 1-steady*(1-Math.max(LEAST,Math.sqrt(1-work*work)));
  const mostF = limF*spare(c.workF), mostR = limR*spare(c.workR);
  pullF = clamp(pullF,-mostF,mostF);
  pullR = clamp(pullR,-mostR,mostR);
  // The brakes ease off while the tail slides, the rear ones altogether.
  const pedal = 1.05*weight*brake*(1-.8*c.slide), footF = Math.min(.66*pedal,mostF), footR = Math.min(.34*pedal,mostR)*(1-c.slide);

  // Across the wheels: the grip that's left over. Standing still, the brakes only use
  // what it takes to hold the car.
  const slope = mass*G*Math.sin(road.pitch), used = Math.min(1,Math.abs(u*mass/dt+slope)/Math.max(1,footF+footR));
  const left = (limit, along) => Math.max(.55*limit,Math.sqrt(Math.max(0,limit*limit-along*along)));
  // A steady car's tail holds better than its nose, and as well as ever when braking or
  // lifting off throws the weight forward.
  const rest = weight*(1-spec.front), hang = 1 + steady*(HOLD+Math.max(0,rest/loadR-1));
  const sideF = left(limF,Math.abs(pullF)+footF*used), sideR = left(limR,Math.abs(pullR)+footR*used)*hang;

  // Steering. Full lock asks for 1.25 times what the rear tyres can follow, so it
  // backs off under hard braking. The handbrake is for losing them, so not then.
  const follow = input.hand ? 1 : Math.min(1,sideR/(gripR*rest));
  const lock = Math.min(35*DEG,Math.atan(1.25*gripF*follow*G*wb/Math.max(speed*speed,.01))+BITE*steady*(1-slide));
  // From 6 to 12 degrees of slip at the rear, slide help fades in steering toward where
  // the car is really going.
  const want = clamp(road.help*slide*soon-input.steer*lock,-35*DEG,35*DEG);
  const rate = 100 - 75*clamp((speed-5.5)/30,0,1) + (slide > 0 ? 170 : 0);
  c.steer += clamp(want-c.steer,-rate*DEG*dt,rate*DEG*dt);
  const sd = Math.sin(c.steer), cd = Math.cos(c.steer), wf = w + c.r*a;
  const slipF = Math.atan2(wf*cd-u*sd,Math.max(Math.abs(u*cd+wf*sd),2));

  // Each axle's tyres push back against its slip. The handbrake nearly locks the
  // rear wheels: they drag, and lose most of their grip sideways.
  const holdF = footF, holdR = Math.max(footR,hand*.9*limR*Math.cos(slipR));
  const biteF = Math.sin(1.35*Math.atan(road.front.B*slipF)), biteR = Math.sin(1.35*Math.atan(road.rear.B*slipR));
  const latF = -sideF*biteF, latR = -(speed > .5 ? sideR+(.45*limR-sideR)*hand : sideR)*biteR;
  const rolling = weight*(road.front.roll*spec.front+road.rear.roll*(1-spec.front));

  const drag = .6*spec.cda*speed;
  let fu = pullF*cd - latF*sd + pullR - drag*u, fw = pullF*sd + latF*cd + latR - drag*w;
  let turn = a*(pullF*sd+latF*cd) - b*latR + .6*limF*caught*Math.sign(slipR);
  // Brakes and rolling resistance stop a car. They can't push it backwards.
  const hold = holdF*cd + holdR + rolling;
  const moving = u*mass/dt + fu + slope, k = Math.sign(moving)*Math.min(1,Math.abs(moving)/Math.max(1,hold));
  fu -= k*hold;
  fw -= k*holdF*sd;
  turn -= k*holdF*sd*a;
  // Weight moves with changes of speed. Going round a corner at a steady speed
  // moves none, however far the car is sliding.
  const gain = speed > 1 ? (fu*u+fw*w)*u/(speed*speed) : fu;
  c.ax += (gain/mass-c.ax)*(1-Math.exp(-dt/.06));
  c.ay = fw/mass;
  fu += slope;
  fw -= mass*G*Math.sin(road.roll);

  vx += (fu*sin+fw*cos)/mass*dt;
  vz += (fu*cos-fw*sin)/mass*dt;
  c.r = clamp(c.r + turn/inertia*dt,-6,6);
  c.slip = slipR; c.slide = slide; c.workF = Math.abs(biteF); c.workR = Math.abs(biteR);
  // Stopped with nothing pressed, it stays exactly where it is. Across a slope the tyres
  // creep at this speed before they hold it, so that counts as stopped.
  const tilt = Math.abs(Math.sin(road.roll))/Math.min(gripF,gripR);
  const creep = tilt < 1 ? 2*Math.tan(Math.asin(tilt)/1.35)/Math.min(road.front.B,road.rear.B) : 0;
  if (!throttle && Math.hypot(vx,vz) < .12+creep && Math.abs(c.r) < .08) {
    c.vx = c.vz = c.v = c.r = c.ax = c.ay = 0;
    return;
  }
  move(c,b,vx,vz,dt);
}

// One step through the air. There's nothing to push against, so the engine revs freely.
export function flyCar(c, spec, input, dt = STEP) {
  const b = spec.wb*spec.front;
  c.ax = c.ay = c.pull = c.slip = c.slide = c.workF = c.workR = c.spin = 0;
  c.foot = Math.abs(input.throttle);
  c.rpm += (spec.idle+(.97*spec.redline-spec.idle)*c.foot-c.rpm)*(1-Math.exp(-dt*(c.foot ? 5 : 1.5)));
  move(c,b,c.vx+c.r*b*Math.cos(c.yaw),c.vz-c.r*b*Math.sin(c.yaw),dt);
}

// Its centre of gravity travels at vx, vz and it turns about that.
function move(c, b, vx, vz, dt) {
  const x = c.x + b*Math.sin(c.yaw) + vx*dt, z = c.z + b*Math.cos(c.yaw) + vz*dt;
  c.yaw += c.r*dt;
  const sin = Math.sin(c.yaw), cos = Math.cos(c.yaw);
  c.x = x-b*sin; c.z = z-b*cos;
  c.vx = vx-c.r*b*cos; c.vz = vz+c.r*b*sin;
  c.v = c.vx*sin + c.vz*cos;
}

// Turns uneven frame times into whole steps. left is how far it is into the
// next one, for drawing between the last two.
export class Ticker {
  left = 0;
  take(dt) {
    this.left += dt*RATE;
    const n = Math.floor(this.left+1e-6);
    this.left = Math.max(0,this.left-n);
    return n;
  }
}

// ---------- walls ----------
// The distance to the nearest wall, every half metre. It's worked out in 16 m tiles, each
// one when a car first comes near it, and again when something in it moves or breaks.
const CELL = .5, SIDE = 32, NODES = SIDE+1, TILE = CELL*SIDE, FAR = 1.5;
const EDGE = { lo: -Infinity, hi: Infinity };

// Which faces of the scanned yard are walls: the steep ones with the ground stepping up
// behind them by more than a wheel can climb. Ruts, kerbs and banks don't count.
// tris holds nine numbers a triangle. Faces outside the given square are left out.
export function wallFaces(tris, x0, z0, size) {
  const bins = new Map(), key = (x, z) => Math.floor(x)*65536 + Math.floor(z);
  for (let i = 0; i < tris.length; i += 9) {
    const xs = [tris[i],tris[i+3],tris[i+6]], zs = [tris[i+2],tris[i+5],tris[i+8]];
    for (let x = Math.floor(Math.min(...xs)); x <= Math.max(...xs); x++) {
      for (let z = Math.floor(Math.min(...zs)); z <= Math.max(...zs); z++) {
        const k = key(x,z), bin = bins.get(k);
        if (bin) bin.push(i); else bins.set(k,[i]);
      }
    }
  }
  // The highest surface at a spot, no higher than top.
  const ground = (x, z, top) => {
    let best = -Infinity;
    for (const i of bins.get(key(x,z)) || []) {
      const ax = tris[i]-x, az = tris[i+2]-z, bx = tris[i+3]-x, bz = tris[i+5]-z, cx = tris[i+6]-x, cz = tris[i+8]-z;
      const u = bx*cz-bz*cx, v = cx*az-cz*ax, w = ax*bz-az*bx, all = u+v+w;
      if (Math.abs(all) < 1e-9 || u*all < 0 || v*all < 0 || w*all < 0) continue;
      const y = (u*tris[i+1]+v*tris[i+4]+w*tris[i+7])/all;
      if (y <= top && y > best) best = y;
    }
    return best;
  };
  const out = [];
  for (let i = 0; i < tris.length; i += 9) {
    const [ax,ay,az,bx,by,bz,cx,cy,cz] = tris.slice(i,i+9);
    const x = (ax+bx+cx)/3, z = (az+bz+cz)/3;
    if (x < x0 || z < z0 || x > x0+size || z > z0+size) continue;
    let nx = (by-ay)*(cz-az)-(bz-az)*(cy-ay), ny = (bz-az)*(cx-ax)-(bx-ax)*(cz-az), nz = (bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
    const flat = Math.hypot(nx,nz), area = Math.hypot(flat,ny);
    if (area < 1e-9 || Math.abs(ny) >= .55*area) continue;
    nx /= flat; nz /= flat; ny /= area;
    const low = Math.min(ay,by,cy), high = Math.max(ay,by,cy);
    let lo = 0, hi = -Infinity;
    for (const s of [1,-1]) {
      const foot = ground(x+nx*s*.35,z+nz*s*.35,low+3);
      if (high < foot+.3 || low > foot+1.4) continue;
      const top = Math.max(ground(x-nx*s*.15,z-nz*s*.15,foot+4),ground(x-nx*s*.6,z-nz*s*.6,foot+4));
      // You can mount a face that leans away from you higher than a sheer one.
      if (top-foot > (ny*s > .3 ? 1.4 : .66) && top > hi) { lo = foot; hi = top; }
    }
    if (hi === -Infinity) continue;
    // Its line across the ground.
    const along = [[ax,az],[bx,bz],[cx,cz]].map(([px,pz]) => (pz-z)*nx-(px-x)*nz);
    const from = Math.min(...along), to = Math.max(...along);
    out.push({ ax: x-nz*from, az: z+nx*from, bx: x-nz*to, bz: z+nx*to, lo, hi });
  }
  return out;
}

const lineGap = (s, x, z) => {
  const dx = s.bx-s.ax, dz = s.bz-s.az;
  const t = clamp(((x-s.ax)*dx+(z-s.az)*dz)/(dx*dx+dz*dz || 1),0,1);
  return Math.hypot(x-s.ax-dx*t,z-s.az-dz*t);
};
// Across the ground to a box, negative inside it.
const boxGap = (s, x, z) => {
  const m = s.inv, [p,q] = s.flat, y = s.mid;
  const a = Math.abs(m[p]*x+m[4+p]*y+m[8+p]*z+m[12+p])-s.h[p];
  const b = Math.abs(m[q]*x+m[4+q]*y+m[8+q]*z+m[12+q])-s.h[q];
  return Math.hypot(Math.max(a,0),Math.max(b,0)) + Math.min(Math.max(a,b),0);
};

// What stops a car: { triangles(x0,z0,x1,z1), inside(x,z), solid(part,lo,hi), ground(x,z,y) }.
// The scan's triangles in an area, whether a spot is on the map, whether a box can stop a
// car, and the height of the ground at a spot near height y.
export class Walls {
  tiles = new Map();
  boxes = new Map();
  constructor(world) { this.world = world; }

  // Call with everything built in the yard, before each step. Boxes have a 4x4 matrix m,
  // its inverse inv, half sizes h and alive.
  sync(groups) {
    let seen = 0;
    for (const g of groups) for (const part of g.parts) {
      const e = part.alive && part.m && part.m.elements;
      const is = e ? e[0]+3*e[1]+7*e[2]+11*e[4]+13*e[6]+17*e[8]+19*e[10]+23*e[12]+29*e[13]+31*e[14] : null;
      let box = this.boxes.get(part);
      seen++;
      if (box && box.is === is) continue;
      if (box) this.stale(box);
      else this.boxes.set(part,box = {});
      box.is = is;
      if (!e) { box.on = false; continue; }
      const size = k => Math.abs(e[k])*part.h[0]+Math.abs(e[4+k])*part.h[1]+Math.abs(e[8+k])*part.h[2];
      const w = size(0), d = size(2), tall = size(1), lo = e[13]-tall, hi = e[13]+tall;
      // Which way up it is: its top, and the two of its sides that lie flattest.
      const up = [1,5,9].map(k => Math.abs(e[k])), k = up.indexOf(Math.max(...up));
      Object.assign(box,{ on: true, checked: false, part, inv: part.inv.elements.slice(), h: part.h, flat: [0,1,2].filter(i => i !== k),
        x: e[12], z: e[14], crown: e[13]+part.h[k]/up[k], fall: [e[4*k]/e[4*k+1],e[4*k+2]/e[4*k+1]],
        mid: clamp(lo+.75,lo,hi), lo, hi, x0: e[12]-w-FAR, x1: e[12]+w+FAR, z0: e[14]-d-FAR, z1: e[14]+d+FAR });
      this.stale(box);
    }
    if (seen === this.boxes.size) return;
    const still = new Set(groups.flatMap(g => g.parts));
    for (const [part,box] of this.boxes) if (!still.has(part)) { this.stale(box); this.boxes.delete(part); }
  }
  stale(b) {
    if (!b.on) return;
    for (const t of this.tiles.values()) if (b.x0 <= t.x0+TILE && b.x1 >= t.x0 && b.z0 <= t.z0+TILE && b.z1 >= t.z0) t.stale = true;
  }

  tile(i, j) {
    const key = i*4096+j;
    let t = this.tiles.get(key);
    if (!t) this.tiles.set(key,t = this.scan(i*TILE,j*TILE));
    if (t.stale) this.fill(t);
    return t;
  }
  // Build one tile around a spot, if any there still need it. Called once a frame for
  // where a car is heading, it saves them all falling due at once.
  ahead(x, z) {
    const i = Math.floor(x/TILE-.5), j = Math.floor(z/TILE-.5);
    for (const [a,b] of [[i,j],[i+1,j],[i,j+1],[i+1,j+1]]) {
      const t = this.tiles.get(a*4096+b);
      if (!t || t.stale) { this.tile(a,b); return; }
    }
  }
  // A new tile with the walls that never change: the scan's, and the edge of the map.
  scan(x0, z0) {
    const { inside, triangles } = this.world, m = FAR+.5;
    const t = { x0, z0, gap: new Float32Array(NODES*NODES).fill(FAR), who: new Uint16Array(NODES*NODES), walls: [EDGE], stale: true };
    const n = TILE+4, on = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) on.push(inside(x0-2+i,z0-2+j));
    if (on.includes(false)) {
      // The edge crosses a square metre between corners on either side of it.
      const cross = (ax, az, bx, bz, a) => {
        let lo = 0, hi = 1;
        for (let k = 0; k < 7; k++) { const mid = (lo+hi)/2; if (inside(ax+(bx-ax)*mid,az+(bz-az)*mid) === a) lo = mid; else hi = mid; }
        return [ax+(bx-ax)*lo,az+(bz-az)*lo];
      };
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const x = x0-2+i, z = z0-2+j, k = j*(n+1)+i;
        const corners = [[x,z,on[k]],[x+1,z,on[k+1]],[x+1,z+1,on[k+n+2]],[x,z+1,on[k+n+1]]], at = [];
        corners.forEach(([ax,az,a],q) => { const [bx,bz,b] = corners[(q+1)%4]; if (a !== b) at.push(cross(ax,az,bx,bz,a)); });
        for (let q = 0; q+1 < at.length; q += 2) this.add(t,{ ...EDGE, ax: at[q][0], az: at[q][1], bx: at[q+1][0], bz: at[q+1][1] });
      }
      // Past it, it's wall all the way.
      for (let j = 0, k = 0; j < NODES; j++) for (let i = 0; i < NODES; i++, k++) if (!inside(x0+i*CELL,z0+j*CELL)) t.gap[k] *= -1;
    }
    for (const s of wallFaces(triangles(x0-m-1,z0-m-1,x0+TILE+m+1,z0+TILE+m+1),x0-m,z0-m,TILE+2*m)) this.add(t,s);
    t.fixed = { gap: t.gap.slice(), who: t.who.slice(), n: t.walls.length };
    return t;
  }
  // Put one wall's distances into a tile.
  add(t, s) {
    const { x0, z0, gap, who } = t, n = t.walls.push(s)-1, line = !s.inv, reach = line ? FAR : 0;
    const from = (a, o) => Math.max(0,Math.ceil((a-reach-o)/CELL)), to = (a, o) => Math.min(SIDE,Math.floor((a+reach-o)/CELL));
    const i0 = from(line ? Math.min(s.ax,s.bx) : s.x0,x0), i1 = to(line ? Math.max(s.ax,s.bx) : s.x1,x0);
    const j0 = from(line ? Math.min(s.az,s.bz) : s.z0,z0), j1 = to(line ? Math.max(s.az,s.bz) : s.z1,z0);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = (line ? lineGap : boxGap)(s,x0+i*CELL,z0+j*CELL), k = j*NODES+i;
      if (d < gap[k]) { gap[k] = d; who[k] = n; }
    }
  }
  // Add everything built to it.
  fill(t) {
    t.gap.set(t.fixed.gap);
    t.who.set(t.fixed.who);
    t.walls.length = t.fixed.n;
    for (const b of this.boxes.values()) {
      if (!b.on || b.x0 > t.x0+TILE || b.x1 < t.x0 || b.z0 > t.z0+TILE || b.z1 < t.z0) continue;
      if (!b.checked) { b.checked = true; b.stops = this.world.solid(b.part,b.lo,b.hi); }
      if (b.stops) this.add(t,b);
    }
    t.stale = false;
  }

  // The gap at one spot for a car standing at height y, and which way is clear.
  at(x, z, y, over, climb) {
    const i = Math.floor(x/CELL), j = Math.floor(z/CELL), ti = Math.floor(i/SIDE), tj = Math.floor(j/SIDE);
    const t = this.tile(ti,tj), k = (j-tj*SIDE)*NODES+i-ti*SIDE, u = x/CELL-i, v = z/CELL-j;
    let floor;
    const gap = n => {
      if (t.gap[n] >= FAR) return FAR;
      const s = t.walls[t.who[n]];
      let up = s.hi-y;
      // Something low, like a slab, goes by how far its top stands above the ground right
      // here. It may be laid on a slope, or the ground may come up to meet it.
      if (s.part && up > over && up < over+1) {
        up = Math.min(s.hi,s.crown-(x-s.x)*s.fall[0]-(z-s.z)*s.fall[1])-(floor ??= Math.max(y,this.world.ground(x,z,y)));
      }
      return up <= (s.part ? over : climb) || s.lo-y > 1.4 ? FAR : t.gap[n];
    };
    const a = gap(k), b = gap(k+1), c = gap(k+NODES), d = gap(k+NODES+1);
    const near = Math.min(a,b,c,d);
    return {
      gap: (a*(1-u)+b*u)*(1-v)+(c*(1-u)+d*u)*v,
      nx: (b-a)*(1-v)+(d-c)*v, nz: (c-a)*(1-u)+(d-b)*u,
      wall: near < FAR ? t.walls[t.who[near === a ? k : near === b ? k+1 : near === c ? k+NODES : k+NODES+1]] : null,
    };
  }

  // Where a car is too close to a wall: the deepest spot round its outline, or the middle
  // of several as deep, so hitting a wall square on doesn't spin it. y is the height of its
  // rear axle, rise and lean how that climbs along the car and toward its left.
  touch(c, body, y, rise = 0, lean = 0) {
    const sin = Math.sin(c.yaw), cos = Math.cos(c.yaw), hits = [];
    let deep = 0;
    for (const [side,along] of body.points) {
      const x = c.x+cos*side+sin*along, z = c.z-sin*side+cos*along;
      const p = this.at(x,z,y+rise*along+lean*side,body.over,body.climb), depth = body.inset-p.gap;
      if (depth <= 0) continue;
      // Toward the middle of the car, if it's so deep that the grid can't say or it has
      // gone right through.
      const tx = c.x+sin*body.middle-x, tz = c.z+cos*body.middle-z, size = Math.hypot(p.nx,p.nz), to = Math.hypot(tx,tz) || 1;
      let nx = p.nx/size, nz = p.nz/size;
      if (!(size > .1)) { nx = tx/to; nz = tz/to; }
      else if (nx*tx+nz*tz < -.5*to) { nx = -nx; nz = -nz; }
      hits.push({ x: x-nx*p.gap, z: z-nz*p.gap, nx, nz, depth, wall: p.wall });
      deep = Math.max(deep,depth);
    }
    if (!deep) return null;
    const first = hits.find(h => h.depth === deep);
    const facing = h => h.nx*first.nx+h.nz*first.nz;
    const same = hits.filter(h => deep-h.depth < .04 && facing(h) > .95);
    // Somewhere too narrow for it, it sits in the middle.
    const other = Math.max(0,...hits.map(h => facing(h) < -.5 ? h.depth : 0));
    return { ...first, push: other ? (deep-other)/2 : deep,
      x: same.reduce((a,h) => a+h.x,0)/same.length, z: same.reduce((a,h) => a+h.z,0)/same.length };
  }
}

// Spots round a car's outline to test for walls. front and rear are measured from the rear
// axle, over is the tallest thing it drives over, climb the biggest step in the ground.
export function outline(front, rear, half, over = .3, climb = .66) {
  const inset = .5, points = [], w = Math.max(.05,half-inset), f = front-inset, r = inset-rear;
  const across = Math.ceil(2*w/.5), down = Math.ceil((f-r)/.5);
  for (let i = 0; i <= across; i++) for (const z of [f,r]) points.push([w*(2*i/across-1),z]);
  for (let i = 1; i < down; i++) for (const x of [w,-w]) points.push([x,r+(f-r)*i/down]);
  return { inset, points, middle: (front-rear)/2, over, climb };
}

// Move a car out of the walls. was is its pose before this step. knock(hit) has to take
// off its speed into the wall. Returns whether it touched one.
export function hitWalls(c, was, body, walls, y, rise, lean, knock) {
  const dx = c.x-was.x, dz = c.z-was.z, dyaw = c.yaw-was.yaw;
  // Fast enough to go through something thin in one step, it looks on the way as well.
  const n = Math.max(1,Math.ceil(Math.hypot(dx,dz)/.25));
  for (let k = 1; k <= n; k++) {
    const at = k < n ? { x: was.x+dx*k/n, z: was.z+dz*k/n, yaw: was.yaw+dyaw*k/n } : c;
    let hit = walls.touch(at,body,y,rise,lean);
    if (!hit) continue;
    if (k < n) { c.x = at.x; c.z = at.z; c.yaw = at.yaw; }
    // Something it was already inside lets it out gently, and gentler still when two things
    // only push it back and forth, so it doesn't shake.
    c.ease = hit.nx*c.outX+hit.nz*c.outZ < 0 ? c.ease/2 : Math.min(EASE,c.ease*1.1);
    c.outX = hit.nx; c.outZ = hit.nz;
    let left = Math.hypot(dx,dz)/n+c.ease;
    for (let pass = 0; hit && pass < 4; pass++) {
      const out = Math.min(hit.push,left);
      c.x += hit.nx*out; c.z += hit.nz*out; left -= out;
      knock(hit);
      hit = walls.touch(c,body,y,rise,lean);
    }
    return true;
  }
  return false;
}
