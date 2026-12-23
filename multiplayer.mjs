import { batches } from './yard-sync.mjs';

// Times are in real seconds. Carry fractional frames across send deadlines.
// Drop missed ticks after a long stall instead of queuing a burst of updates.
export function nextSend(remaining, period) {
  return remaining <= -period ? period : period + remaining;
}

// Hold a small window of accepted snapshots. Use the lowest observed offset
// as the clock estimate and a high percentile for typical arrival jitter.
export function recordPlayer(p, m, now) {
  const last=p.buf[p.buf.length-1];
  if (!Number.isFinite(m.t) || (last && m.t<=last.t)) return false;
  const offset=now-m.t;
  // A backgrounded tab can miss seconds of real time. Rebase rather than
  // spending the next 30 updates trying to catch up to the other clock.
  if (last && (m.t-last.t>1 || now-p.last>1 || Math.abs(offset-p.off)>1)) {
    p.buf.length=p.offs.length=0;
    p.offS=p.playTime=p.motion=p.timeline=null;
  }
  p.last=now;
  p.buf.push(m);
  if (p.buf.length>32) p.buf.shift();
  p.offs.push(offset);
  if (p.offs.length>30) p.offs.shift();
  const sorted=p.offs.slice().sort((a,b)=>a-b);
  p.off=sorted[0];
  // Reserve just over a movement interval on a steady connection.
  // Restore the larger buffer when packets arrive unevenly.
  const jitter=sorted[Math.floor(sorted.length*.85)]-p.off;
  const reserve=sorted.length<6 ? .10 : (m.hz===20 ? .056 : .07)+Math.min(.03,jitter);
  p.dly=Math.min(.25,reserve+jitter);
  return true;
}

export function sampleAt(buf, t) {
  if (!buf?.length) return null;
  let i=buf.length-1;
  while (i>0 && buf[i].t>t) i--;
  const a=buf[i], b=buf[i+1];
  if (!b || t<=a.t) return {a,b:null,k:0};
  return {a,b,k:(t-a.t)/(b.t-a.t)};
}

function continuous(a,b) {
  if (!!a.g!==!!b.g || !!a.ai!==!!b.ai || a.a!==b.a || a.px?.[0]!==b.px?.[0] || a.px?.[1]!==b.px?.[1]) return false;
  const time=b.t-a.t;
  if (time>.5) return false;
  // Never draw a line through the yard for a reset or a teleport.
  const limit=2+time*100;
  for (const key of ['r','g','ai']) {
    const x=a[key], y=b[key];
    if (!x || !y) continue;
    if ((x[0]-y[0])**2+(x[1]-y[1])**2+(x[2]-y[2])**2>limit*limit) return false;
  }
  return true;
}

export function samplePlayer(p, now, dt) {
  if (!p.buf.length) return null;
  if (p.offS==null) {
    p.offS=p.off;
    p.dlyS=p.dly;
  } else {
    p.offS+=(p.off-p.offS)*Math.min(1,dt*2);
    p.dlyS+=(p.dly-p.dlyS)*Math.min(1,dt*1.5);
  }
  // A rise in ping may slow playback, but must never rewind a driver.
  const t=p.playTime=playbackTime(p.timeline??={},now-p.offS-p.dlyS,now);
  const s=sampleAt(p.buf,t);
  if (s.b && !continuous(s.a,s.b)) return {a:s.a,b:null,k:0};
  if (!s.b && t>s.a.t && p.buf.length>1) {
    const prev=p.buf[p.buf.length-2], gap=s.a.t-prev.t;
    // Bridge one lost movement packet. Keep rotations, joints, seat changes
    // and equipment on confirmed data and stop predicting after 90 ms.
    if (gap>=.025 && gap<=.18 && continuous(prev,s.a)) {
      s.prev=prev;
      s.lead=Math.min(.09,t-s.a.t)/gap;
    }
  }
  return s;
}

// Player and vehicle use the same time so the driver stays in the cab.
export function placeRemote(out, a, b, k, prev, lead) {
  if (prev && lead) {
    const dx=a[0]-prev[0], dy=a[1]-prev[1], dz=a[2]-prev[2];
    return out.set(a[0]+dx*lead,a[1]+dy*lead,a[2]+dz*lead);
  }
  if (!b) return out.set(a[0],a[1],a[2]);
  return out.set(a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k);
}

// Do not build a backlog of obsolete transforms on a congested connection.
// Each of these streams periodically refreshes in full. Never skip actions.
export function skipSnapshot(message, queuedBytes) {
  if (message.k==='pv' && message.full) return false;
  // Reserve space for driver input before shedding movement as well.
  // 32 KiB of old updates could leave a slow connection seconds behind.
  if (message.k==='s') return queuedBytes>8192;
  return queuedBytes>4096 && (message.k==='npc' || message.k==='wild' || message.k==='w' || message.k==='pg' || message.k==='pv');
}

// NPCs that hold their position only need occasional idle pose updates.
// Compare against the last transmitted pose, so small movements accumulate.
// A change of vehicle, behaviour, health, position or visibility always wins.
export function sendNpcPose(cache, pose, now) {
  const last=cache.get(pose[0]);
  if (last && now-last.t<.29 && last.pose.length===pose.length) {
    const prev=last.pose;
    let same=true;
    for (let i=1;i<pose.length;i++) {
      if (i===10 || pose[i]===prev[i]) continue;
      same=false;
      break;
    }
    const a=pose[10], b=prev[10];
    if (same && (a===b || (a && b && a.length===b.length && a.every((v,i)=>Math.abs(v-b[i])<.06)))) return false;
  }
  cache.set(pose[0],{t:now,pose});
  return true;
}

// Keep animations at the same point on the sender's timeline. Restrict
// clock corrections to small rate changes even on a sudden change of route.
export function playbackTime(clock,target,now) {
  const elapsed=now-clock.at;
  if (!(elapsed>=0) || elapsed>1 || Math.abs(target-clock.time)>1) clock.time=target;
  else {
    const next=clock.time+elapsed;
    clock.time=next+Math.max(-elapsed*.18,Math.min(elapsed*.12,target-next));
  }
  clock.at=now;
  return clock.time;
}

// Delay is measured on arrival using the same timestamps as interpolation.
// Recover from a missing burst without teleporting on the first good packet.
// One offset for the driver and vehicle keeps them locked together.
export function reconcileMotion(p,s,dt) {
  const a=s.a,b=s.b, key=a.g?'g':a.ai?'ai':'r', src=a[key];
  const out=p.motion??={delta:[0,0,0],xyz:[0,0,0]};
  const same=out.last && (out.last===a || continuous(out.last,a)) && dt>0 && dt<.25;
  const decay=Math.exp(-dt*14);
  const recover=same && out.starved && (b || out.last!==a);
  const dist=dt*(key==='r'?10:Math.max(6,Math.abs(a.g?.[10]||0),out.speed||0));
  let step=0;
  for (let i=0;i<3;i++) {
    const x=src[i]+(s.prev?(src[i]-s.prev[key][i])*s.lead:b?(b[key][i]-src[i])*s.k:0);
    const diff=out.xyz[i]-x;
    step+=diff*diff;
    if (!same) out.delta[i]=0;
    else if (recover && Math.abs(diff)>dist+.12) out.delta[i]=diff-Math.sign(diff)*dist;
    out.delta[i]*=decay;
    out.xyz[i]=x+out.delta[i];
  }
  if (recover && step>100) {
    for(let i=0;i<3;i++){out.xyz[i]-=out.delta[i];out.delta[i]=0;}
  }
  out.starved=!!s.prev && p.playTime-a.t>.075;
  out.last=a;
  out.speed=a.g?.[10];
  return out.delta;
}

// World updates can be larger than one safe WebRTC datagram. Give groups
// of NPCs independent sequence checks so a missing group affects only it.
export function poseGroups(rows,limit=910) {
  return batches(rows,limit);
}
