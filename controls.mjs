// A thumb owns one control from press to release. A second finger can use a
// different control, but cannot move or release the first finger's control.
const active = new Set();
export function hold(element, start, stop, move) {
  let owner = null;
  const end = event => {
    if (owner === null || (event && event.pointerId !== owner)) return;
    const id = owner;
    owner = null;
    active.delete(end);
    if (element.hasPointerCapture(id)) element.releasePointerCapture(id);
    element.classList.remove('on');
    stop();
  };
  element.addEventListener('pointerdown', e => {
    if (owner !== null || e.button !== 0) return;
    e.preventDefault();
    owner = e.pointerId;
    active.add(end);
    try { element.setPointerCapture(owner); } catch {}
    element.classList.add('on');
    start(e);
  });
  if (move) element.addEventListener('pointermove', e => {
    if (owner === e.pointerId) move(e);
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) element.addEventListener(type,end);
  element.addEventListener('contextmenu', e => e.preventDefault());
}

export function releasePointers() {
  for (const end of active) end();
}

// Read layout once per gesture. A radial dead zone keeps diagonals smooth.
// Steering uses only horizontal travel, even when the thumb strays vertically.
export function stickControl(zone, stick, steerOnly, write) {
  const knob = stick.querySelector('div');
  let x, y, radius;
  const move = e => {
    const dx = e.clientX-x, dy = steerOnly() ? 0 : e.clientY-y;
    const length = Math.hypot(dx,dy);
    const amount = Math.min(1,length/radius);
    const travel = radius*amount/(length || 1);
    knob.style.transform = `translate(${dx*travel}px,${dy*travel}px)`;
    const scale = Math.max(0,(amount-.1)/.9)/(length || 1);
    write(dx*scale,-dy*scale);
  };
  hold(zone, e => {
    const r = stick.getBoundingClientRect();
    x = r.left+r.width/2;
    y = r.top+r.height/2;
    radius = Math.max(24,r.width*(steerOnly() ? .34 : .385));
    stick.classList.remove('idle');
    move(e);
  }, () => {
    write(0,0);
    knob.style.transform = '';
    stick.classList.add('idle');
  }, move);
}
