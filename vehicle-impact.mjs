// Horizontal contact geometry in metres. The normal always points from B to A.
// The incident edge is clipped against the reference face, so a centred hit
// doesn't spin either car and a corner hit has a real moment arm.
const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));
function radius(b, x, z) {
  return b.hl * Math.abs(b.fx*x + b.fz*z) + b.hw * Math.abs(b.lx*x + b.lz*z);
}
// A is the proposed footprint at the end of the step. Sweep its translation
// at that heading, intersecting the time intervals on all four face axes.
// crush is how far the panels give, in metres. The hit is centred on the stretch
// that folds, so cars meeting almost square don't take it all on one corner.
export function vehicleContact(a, b, moveX = 0, moveZ = 0, crush = 0) {
  const dx = a.cx - b.cx, dz = a.cz - b.cz;
  const limit = a.hl + a.hw + b.hl + b.hw;
  if (Math.abs(dx) > limit + Math.abs(moveX) || Math.abs(dz) > limit + Math.abs(moveZ)) return null;
  let nx, nz, ref, depth = Infinity, time = 0, exit = 1;
  for (let i = 0; i < 4; i++) {
    const box = i < 2 ? a : b;
    const x = i % 2 ? box.lx : box.fx, z = i % 2 ? box.lz : box.fz;
    const travel = moveX*x + moveZ*z;
    const d = dx*x + dz*z - travel;
    const extent = radius(a,x,z) + radius(b,x,z);
    const overlap = extent - Math.abs(d);
    if (Math.abs(travel) < 1e-9) {
      if (overlap < 0) return null;
    } else {
      const mid = -d/travel, half = extent/Math.abs(travel);
      exit = Math.min(exit,mid+half);
      if (mid-half > time) {
        time = mid-half; ref = box; depth = 0;
        nx = travel > 0 ? -x : x; nz = travel > 0 ? -z : z;
      }
      if (time > exit) return null;
    }
    if (time === 0 && overlap < depth) {
      depth = overlap; ref = box;
      nx = d < 0 ? -x : x; nz = d < 0 ? -z : z;
    }
  }
  if (moveX || moveZ) {
    // Already touching and sliding past or reversing away.
    if (time === 0 && moveX*nx + moveZ*nz >= -1e-7) return null;
    const start = a;
    a = { ...a, cx:a.cx-moveX*(1-time), cz:a.cz-moveZ*(1-time) };
    if (ref === start) ref = a;
  }
  const inc = ref === a ? b : a;
  const rx = ref === a ? -nx : nx, rz = ref === a ? -nz : nz;
  const along = inc.fx*rx + inc.fz*rz, across = inc.lx*rx + inc.lz*rz;
  const end = Math.abs(along) >= Math.abs(across);
  const size = end ? inc.hl : inc.hw;
  const ex = end ? inc.fx : inc.lx, ez = end ? inc.fz : inc.lz;
  const offset = -size * Math.sign(end ? along : across);
  const cx = inc.cx + ex*offset - ref.cx, cz = inc.cz + ez*offset - ref.cz;
  const length = end ? inc.hw : inc.hl;
  const t = cx*rz - cz*rx, slope = ez*rz + ex*rx;
  const width = radius(ref,rz,-rx);
  const u = (-width-t)/slope, v = (width-t)/slope;
  let lo = Math.max(-length, Math.min(u,v)), hi = Math.min(length, Math.max(u,v));
  const face = radius(ref,rx,rz), k = ez*rx - ex*rz;
  const gap = face + crush - cx*rx - cz*rz;
  if (k > 1e-7) hi = Math.min(hi,gap/k);
  if (k < -1e-7) lo = Math.max(lo,gap/k);
  const mid = clamp((lo+hi)/2, -length, length);
  const x = cx + ez*mid, z = cz - ex*mid;
  const half = (face - x*rx - z*rz)/2;
  return { nx, nz, depth, time, x: ref.cx + x + rx*half, z: ref.cz + z + rz*half };
}

// carMotion stores the velocity of the rear axle. Work at the centre of
// mass for collision impulses, then return to the rear axle for the tyres.
export function impactBody(state, spec, mass, frontWeight) {
  const fx = Math.sin(state.yaw), fz = Math.cos(state.yaw);
  const b = spec.wb * frontWeight;
  const r = state.r || 0;
  const inertia = mass * ((spec.front+spec.rear)**2 + 4*spec.halfW**2) / 12;
  return {
    fx, fz, b, mass, inertia, r,
    x: state.pos.x + fx*b, z: state.pos.z + fz*b,
    vx: state.vx + r*b*fz, vz: state.vz - r*b*fx
  };
}
export function applyImpact(state, body, dvx, dvz, dr) {
  const { fx, fz, b } = body;
  state.r = clamp(body.r + dr, -4.5, 4.5);
  state.vx = body.vx + dvx - state.r*b*fz;
  state.vz = body.vz + dvz + state.r*b*fx;
  state.v = state.vx*fx + state.vz*fz;
  // Longitudinal deceleration compresses the front suspension. A lateral
  // strike loads the springs on the opposite side.
  state.bpV = clamp((state.bpV || 0) - .095*(dvx*fx + dvz*fz), -1.25, 1.25);
  state.rollV = clamp((state.rollV || 0) + .105*(dvx*fz - dvz*fx), -1.4, 1.4);
  const delta = Math.hypot(dvx,dvz);
  if (delta > .6) state.shake = Math.min(1,(state.shake || 0) + delta/10);
}

// Rigid body impulse at a single contact. A null B represents a fixed wall.
// Solve normal first and cap sliding friction by the normal impulse. The
// second solve uses the resulting slip, including the change in yaw.
// With no grip and no bounce it only takes off the speed into B.
// give is the share of the speed they come apart with, up to 5 m/s, in place of what panels really give back.
export function solveImpact(a, b, { x, z, nx, nz }, grip = 1, bounce = 1, give = 0) {
  const ax = x-a.x, az = z-a.z, bx = b ? x-b.x : 0, bz = b ? z-b.z : 0;
  const vx = a.vx + a.r*az - (b ? b.vx + b.r*bz : 0);
  const vz = a.vz - a.r*ax - (b ? b.vz - b.r*bx : 0);
  const speed = -(vx*nx + vz*nz);
  if (speed <= 0) return null;
  const inv = 1/a.mass + (b ? 1/b.mass : 0);
  const ia = 1/a.inertia, ib = b ? 1/b.inertia : 0;
  const an = az*nx - ax*nz, bn = bz*nx - bx*nz;
  const at = az*nz + ax*nx, bt = bz*nz + bx*nx;
  const kn = inv + an*an*ia + bn*bn*ib;
  const kt = inv + at*at*ia + bt*bt*ib;
  const cross = an*at*ia + bn*bt*ib;
  const rebound = speed < 1 ? 0 : give ? Math.min(give,5/speed) : bounce*(.06 + .20*Math.exp(-speed/7));
  const normal = (1+rebound)*speed / kn;
  const slip = vx*nz - vz*nx;
  const limit = .29 * grip * normal;
  const friction = clamp(-(slip + cross*normal)/kt, -limit, limit);
  const jx = normal*nx + friction*nz, jz = normal*nz - friction*nx;
  // kJ lost to deformation, excluding sliding friction. Divide damage
  // according to the two masses, so a light vehicle takes the harder hit.
  const loss = .0005 * (1-rebound*rebound) * speed*speed / kn;
  const share = b ? b.mass / (a.mass + b.mass) : 1;
  return {
    speed, slip, loss,
    a: [jx/a.mass, jz/a.mass, (normal*an + friction*at)*ia],
    b: b ? [-jx/b.mass, -jz/b.mass, -(normal*bn + friction*bt)*ib] : null,
    damageA: loss * share * Math.min(1,3500/a.mass),
    damageB: b ? loss * (1-share) * Math.min(1,3500/b.mass) : 0
  };
}
