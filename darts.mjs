// All distances on the face are in mm relative to the bull. Canvas and
// pointer coordinates both run downwards, with 20 centred at twelve o'clock.
const sectors = [20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
const step = Math.PI / 10;
const radius = 225;
export const mark = 210;
const target = .65, tolerance = .075;

// All players see the same motion. Each round has a quicker backswing
// and a little more sway. Inside the band the error is at most 6 mm.
export function sampleThrow(now, index, held) {
  const round = Math.floor(index / 3);
  const cycle = held / (920 - round * 90) % 2;
  const power = 1 - Math.abs(1 - cycle);
  const error = target - power;
  const lift = error * 80 + Math.sign(error) * Math.max(0, Math.abs(error) - tolerance) * 400;
  const t = now * .003;
  return {
    dx: Math.sin(t) * (21 + 4 * round),
    dy: Math.sin(t * 1.63) * (14 + 3 * round),
    power, lift, onTarget: Math.abs(error) <= tolerance
  };
}

export function scoreDart(x, y) {
  const r = Math.hypot(x, y);
  if (r > 170) return {points:0, label:'Miss'};
  if (r <= 6.35) return {points:50, label:'Bullseye'};
  if (r <= 15.9) return {points:25, label:'Outer bull'};
  const value = sectors[(Math.round(Math.atan2(x,-y) / step) + 20) % 20];
  if (r >= 162) return {points:2*value, label:'Double '+value};
  if (r >= 99 && r <= 107) return {points:3*value, label:'Treble '+value};
  return {points:value, label:'Single '+value};
}

// The cabinet and the close-up share the very same face.
export function dartboard() {
  const face = document.createElement('canvas');
  face.width = face.height = 1024;
  const g = face.getContext('2d'), pi = Math.PI;
  g.translate(512,512);
  g.scale(512/radius,512/radius);
  const red = '#d73832', jade = '#008066', cream = '#f5dfb3', black = '#191c20';
  function ring(r, fill) {
    g.beginPath(); g.arc(0,0,r,0,2*pi);
    if (fill) { g.fillStyle=fill; g.fill(); }
    g.stroke();
  }
  g.strokeStyle='#a2987d'; g.lineWidth=2;
  ring(223,'#131719');
  g.textAlign='center'; g.textBaseline='middle'; g.font='600 26px sans-serif';
  for (const [i,n] of sectors.entries()) {
    const a = step*i;
    for (const [r,fill] of [[170,i%2?jade:red],[162,i%2?cream:black],
                            [107,i%2?jade:red],[99,i%2?cream:black]]) {
      g.beginPath(); g.moveTo(0,0);
      g.arc(0,0,r,a-pi/2-step/2,a-pi/2+step/2);
      g.fillStyle=fill; g.fill();
    }
    g.fillStyle='#f8ecd2';
    g.fillText(n,Math.sin(a)*195,-Math.cos(a)*195);
  }
  // Short fibres and fine, bevelled spider wires.
  for (let i=0;i<24000;i++) {
    const a=i*2.4, r=Math.sqrt(i/24000)*170;
    g.fillStyle=i%3 ? '#fff5cb23' : '#06070b36';
    g.fillRect(Math.sin(a)*r,Math.cos(a)*r,.65,1.2);
  }
  g.strokeStyle='#c6bca7'; g.lineWidth=.85;
  g.shadowColor='#000a'; g.shadowOffsetY=1.7; g.shadowBlur=1.4;
  for (let i=0;i<20;i++) {
    const a=step*(i+.5);
    g.beginPath(); g.moveTo(0,0);
    g.lineTo(Math.sin(a)*171,Math.cos(a)*171); g.stroke();
  }
  for (const r of [170,162,107,99]) ring(r);
  ring(15.9,jade); ring(6.35,red);
  return face;
}

export function createDarts({face, best, record, sound, release}) {
  const panel = document.createElement('dialog');
  panel.id='darts';
  panel.setAttribute('aria-labelledby','dartTitle');
  panel.innerHTML=`<div class="dartTable">
    <div class="dartEnd">
      <div class="dartFace" tabindex="0" autofocus role="group" aria-label="Dartboard" aria-describedby="dartHelp">
        <div class="dartHits"></div><div class="dartSight"></div>
      </div>
    </div>
    <section>
      <header><div><small>Wingfield · Rec room</small><h2 id="dartTitle">Knock-off darts</h2></div>
        <button type="button" aria-label="Leave darts" class="dartExit">×</button></header>
      <div class="dartScores"><div>You<b>0</b></div><div>Madman<b>${mark}</b></div><div>Best<b>–</b></div></div>
      <div class="dartRounds">${[1,2,3].map(n=>'<div><span>Round '+n+'</span><b>–</b><b>–</b><b>–</b><strong>–</strong></div>').join('')}</div>
      <output aria-live="polite"></output>
      <div class="dartPower" aria-hidden="true"><div><i></i></div></div>
      <p id="dartHelp"></p>
      <button type="button" class="dartAgain" hidden>Play again</button>
    </section>
  </div>`;
  document.body.appendChild(panel);
  const find = selector => panel.querySelector(selector);
  const board=find('.dartFace'), hits=find('.dartHits'), sight=find('.dartSight');
  const again=find('.dartAgain'), help=find('#dartHelp'), feedback=find('output');
  const [total,,pb]=panel.querySelectorAll('.dartScores b');
  const rows=panel.querySelectorAll('.dartRounds > div');
  board.prepend(face);
  const touch = matchMedia('(pointer:coarse)').matches;
  const meter=find('.dartPower'), needle=find('.dartPower i');
  meter.style.setProperty('--low',(target-tolerance)*100+'%');
  meter.style.setProperty('--high',(target+tolerance)*100+'%');
  let count, sum, round, aimX, aimY, frame, hold=null;

  function aim() {
    const now=performance.now();
    const {dx,dy,power,onTarget}=sampleThrow(now,count,hold ? now-hold.start : 0);
    sight.style.left=(50+(aimX+dx)/4.5)+'%';
    sight.style.top=(50+(aimY+dy)/4.5)+'%';
    if (hold) needle.style.left=power*100+'%';
    board.classList.toggle('sweet',onTarget);
    if (hold?.touch) {
      // A finger can cover the sight on small displays.
      const label='Aim · '+scoreDart(aimX+dx,aimY+dy).label;
      if (label!==feedback.textContent) feedback.textContent=label;
    }
    frame=requestAnimationFrame(aim);
  }
  function highlight() {
    rows.forEach((row,i)=>row.classList.toggle('turn',i===Math.floor(count/3)));
  }
  function start() {
    count=sum=round=aimX=aimY=0;
    total.textContent='0';
    pb.textContent=best||'–';
    for (const cell of panel.querySelectorAll('.dartRounds b,.dartRounds strong')) cell.textContent='–';
    feedback.textContent='9 darts to beat '+mark;
    help.textContent=touch ? 'Hold and drag to aim. Release in green.' : 'Aim with mouse or arrows. Hold mouse or Space. Release in green.';
    meter.hidden=false;
    again.hidden=true; help.hidden=false;
    sight.hidden=false; hits.replaceChildren();
    highlight();
    board.focus({preventScroll:true});
    aim();
  }
  function begin(id,touch=false) {
    hold={id,touch,start:performance.now(),previous:feedback.textContent};
    board.classList.add('aiming');
  }
  function cancel() {
    if (!hold) return;
    feedback.textContent=hold.previous;
    hold=null;
    board.classList.remove('aiming','sweet');
    needle.style.left='0%';
  }
  function throwDart() {
    const now=performance.now(), held=now-hold.start;
    cancel();
    if (held<130) {
      feedback.textContent='Hold to throw';
      return;
    }
    const {dx,dy,lift,onTarget}=sampleThrow(now,count,held);
    const x=aimX+dx, y=aimY+dy+lift;
    const {points,label}=scoreDart(x,y);
    const row=rows[Math.floor(count/3)];
    if (count%3===0) { round=0; hits.replaceChildren(); }
    const pin=document.createElement('i');
    pin.style.left=(50+x/4.5)+'%'; pin.style.top=(50+y/4.5)+'%';
    if (Math.hypot(x,y)<=205) hits.appendChild(pin);
    round+=points; sum+=points;
    row.children[1+count%3].textContent=points;
    row.lastElementChild.textContent=round;
    total.textContent=sum;
    count++;
    sound(points);
    const tip=onTarget ? '' : lift>0 ? 'Low · ' : 'High · ';
    feedback.textContent=tip+label+(points ? ' +'+points : '');
    highlight();
    if (count===9) {
      cancelAnimationFrame(frame);
      meter.hidden=sight.hidden=true;
      const result=sum>mark ? 'You beat Madman!' : sum===mark ? 'Dead heat' : 'Madman wins';
      feedback.textContent=result+(sum>best ? ' · New best' : '');
      best=Math.max(sum,best);
      record(sum,best);
      pb.textContent=best;
      again.hidden=false; help.hidden=true;
      again.focus({preventScroll:true});
    }
  }
  function point(e) {
    const r=board.getBoundingClientRect();
    const unit=v=>Math.max(-205,Math.min(205,(v/r.width-.5)*450));
    aimX=unit(e.clientX-r.left);
    aimY=unit(e.clientY-r.top);
  }
  board.addEventListener('pointerdown',e=>{
    if (hold || count>=9 || e.button!==0) return;
    board.focus({preventScroll:true});
    begin(e.pointerId,e.pointerType==='touch');
    board.setPointerCapture(e.pointerId);
    point(e);
  });
  board.addEventListener('pointermove',e=>{
    if (hold?.id===e.pointerId || (!hold && e.pointerType==='mouse')) point(e);
  });
  board.addEventListener('pointerup',e=>{
    if (hold?.id!==e.pointerId) return;
    const r=board.getBoundingClientRect();
    if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) return cancel();
    point(e);
    throwDart();
  });
  for (const type of ['pointercancel','lostpointercapture']) board.addEventListener(type,e=>{
    if (hold?.id===e.pointerId) cancel();
  });
  board.addEventListener('blur',cancel);
  board.addEventListener('keyup',e=>{
    if (hold?.id===e.key) {
      e.preventDefault();
      throwDart();
    }
  });
  panel.addEventListener('keydown',e=>{
    if (count>=9 || e.target!==board) return;
    if (e.key===' ' || e.key==='Enter') {
      e.preventDefault();
      if (!e.repeat && !hold) begin(e.key);
    } else if (e.key.startsWith('Arrow')) {
      e.preventDefault();
      const d=e.shiftKey?2:9;
      aimX=Math.max(-195,Math.min(195,aimX+d*((e.key==='ArrowRight')-(e.key==='ArrowLeft'))));
      aimY=Math.max(-195,Math.min(195,aimY+d*((e.key==='ArrowDown')-(e.key==='ArrowUp'))));
    }
  });
  find('.dartExit').onclick=()=>panel.close();
  again.onclick=start;
  panel.addEventListener('close',()=>{
    cancelAnimationFrame(frame);
    cancel();
    release();
  });
  window.addEventListener('blur',cancel);
  return {
    open() {
      if (panel.open) return;
      release();
      document.exitPointerLock?.();
      panel.showModal();
      start();
    },
    get playing() { return panel.open; },
    close() { panel.close(); }
  };
}
