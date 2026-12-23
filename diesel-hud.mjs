// The tracker follows one actionable target. Extra information is opt-in,
// including the two suspects' individual states and multiplayer assignments.
const secured = n => n.st === 'thTied' || n.st === 'thLed' || n.caught;
const ready = n => ['ko','down','thGiveUp'].includes(n.st);
const distance = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);

export function objective(mission, me, car, tank, gate) {
  const {ph, role, copPh, copPos} = mission;
  if (ph === 'done') return {title:mission.res?.win ? 'Caught' : 'Escaped', hint:'Check the results for your score.'};
  if (ph === 'cops') {
    return copPh === 'drive'
      ? {title:'Police', target:copPos, hint:'Police are on the way to collect the suspects.'}
      : {title:'Pickup', hint:'The officers are taking over. Finish now or stay to watch.'};
  }
  if (mission.tAlert < 0) return {title:'Diesel thieves', hint:'It’s 11:47 pm. Something’s happening at the diesel tank.'};
  const raid = ph === 'raid';
  if (role === 'gate' && !mission.gate.closed && ph !== 'foot' && (raid || car.z < gate.z)) {
    return {title:'Shut gate', target:gate, hint:'Follow the road south and shut the gate before the car arrives.'};
  }
  if (raid) {
    const hint = role === 'chase' ? 'Get a vehicle ready to intercept the thieves on the south road.'
      : role === 'flood' || mission.gate.closed ? 'Use the floodlight to catch them in the act.'
      : 'Switch on the floodlight or block the south gate first.';
    return {title:role === 'flood' ? 'Light yard' : 'Fuel alert', target:tank,
      hint:'Someone’s draining the tank. '+hint};
  }
  if (ph === 'chase' || ph === 'escape') {
    return {title:'Stop car', target:car,
      hint:'Block the road, ram the car or aim for the tyres or radiator.'};
  }
  let nearest = null;
  for (const n of mission.n) {
    if (secured(n) || n.st === 'thGone') continue;
    if (!nearest || distance(me,n.pos) < distance(me,nearest.pos)) nearest = n;
  }
  if (!nearest) return {title:'Secured', hint:'Waiting for the police.'};
  return ready(nearest)
    ? {title:'Cable-tie', target:nearest.pos, hint:'Get out and walk up to the suspect to use a cable tie.'}
    : {title:'Catch up', target:nearest.pos, hint:'Corner the suspect on foot. Tilly can help hold them.'};
}

function status(n) {
  if (secured(n)) return 'caught';
  if (n.st === 'thGone') return 'escaped';
  if (ready(n)) return 'down';
  return 'running';
}

export function missionHud(mission, {tank, gate, flood, call}) {
  const root = document.getElementById('thfHud');
  const button = document.getElementById('thfchip');
  const panel = document.getElementById('thfPhone');
  const brief = document.getElementById('thfBrief');
  const arrow = button.querySelector('svg');
  const title = button.querySelector('strong');
  const range = button.querySelector('b');
  const light = panel.querySelector('[data-a=flood]');
  const phone = panel.querySelector('[data-a=call]');
  const stats = brief.querySelector('small');
  const hint = brief.querySelector('p');
  let mode = 'closed', phase, quickUntil, next, goal;

  function display(state) {
    mode = state;
    panel.classList.toggle('show', state !== 'closed');
    brief.hidden = state !== 'details';
    button.setAttribute('aria-expanded', String(state === 'details'));
    if (state === 'quick') quickUntil = mission.clock + 5.5;
    if (goal) populate();
    next = 0;
  }
  function populate() {
    if (mode === 'closed') return;
    light.hidden = mission.ph !== 'raid' || mission.flood;
    phone.hidden = mission.tAlert < 0 || mission.called || ['cops','done'].includes(phase);
    if (mode === 'details') {
      const fuel = 'Tank ' + (4820-Math.round(mission.stolen)).toLocaleString() + ' L';
      const info = phase === 'foot' || phase === 'cops'
        ? mission.n.map(n=>n.name+' '+status(n)).join(' · ')
        : [fuel, mission.gate.closed ? 'Gate shut' : 'Gate open', mission.dropped ? mission.dropped+(mission.dropped===1 ? ' can dropped' : ' cans dropped') : ''].filter(Boolean).join(' · ');
      if (stats.textContent !== info) stats.textContent = info;
      if (hint.textContent !== goal.hint) hint.textContent = goal.hint;
    }
  }
  function toggle() {
    display(mode === 'details' ? 'closed' : 'details');
  }
  button.addEventListener('click', toggle);
  panel.addEventListener('click', e => {
    const action = e.target.closest('button')?.dataset.a;
    if (!action) return;
    if (action === 'flood') flood();
    if (action === 'call') call();
    display('closed');
  });
  document.addEventListener('pointerdown', e => {
    if (mode === 'details' && !root.contains(e.target)) display('closed');
  });
  root.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') e.stopPropagation();
  });
  return {
    show(on) {
      root.hidden = !on;
      document.documentElement.classList.toggle('diesel', on);
      goal = null;
      phase = '';
      display('closed');
    },
    alert() {
      phase = mission.ph;
      display('quick');
    },
    toggle,
    update(dt, me, car, camera) {
      if (mission.ph !== phase || (mode === 'quick' && mission.clock >= quickUntil)) {
        phase = mission.ph;
        display('closed');
      }
      next -= dt;
      if (next > 0) return;
      next = .1;
      goal = objective(mission, me, car, tank, gate);
      const target = goal.target;
      if (title.textContent !== goal.title) title.textContent = goal.title;
      const meters = target ? Math.round(distance(me,target)) + ' m' : '';
      if (range.textContent !== meters) range.textContent = meters;
      button.classList.toggle('tracking', !!target);
      if (target) {
        // Project onto the horizontal camera axes, including when looking
        // backwards from the cab. Pitch must not change the bearing.
        const dx = target.x-me.x, dz = target.z-me.z, m = camera.matrixWorld.elements;
        const angle = Math.atan2(dx*m[0]+dz*m[2], dx*m[2]-dz*m[0]);
        arrow.style.transform = 'rotate('+angle.toFixed(3)+'rad)';
      } else arrow.style.transform = '';
      populate();
    }
  };
}
