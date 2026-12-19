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
    p.offS=p.playTime=null;
  }
  p.last=now;
  p.buf.push(m);
  if (p.buf.length>32) p.buf.shift();
  p.offs.push(offset);
  if (p.offs.length>30) p.offs.shift();
  const sorted=p.offs.slice().sort((a,b)=>a-b);
  p.off=sorted[0];
  p.dly=Math.min(.35,.10+sorted[Math.floor(sorted.length*.85)]-p.off);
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
  if (a.a!==b.a || a.px?.[0]!==b.px?.[0] || a.px?.[1]!==b.px?.[1]) return false;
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
  const t=p.playTime=Math.max(p.playTime ?? -Infinity,now-p.offS-p.dlyS);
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
  return queuedBytes>32768 && (message.k==='s' || message.k==='w' || message.k==='pg' || message.k==='pv');
}
