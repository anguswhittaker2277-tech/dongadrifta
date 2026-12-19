// DOM presentation stays separate from the simulation. Game callbacks use
// the same buttons, settings and commands as touch, keyboard and mouse.
const el = id => document.getElementById(id);
const paths = {
  close:'M6 6l12 12M6 18 18 6',
  help:'M3 6h18v13H3zM6 10h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M7 14h.1m3.9 0h6',
  touch:'M8 12V5a2 2 0 0 1 4 0v6-1a1.7 1.7 0 0 1 3.4 0v1a1.6 1.6 0 0 1 3 0v1a1.5 1.5 0 0 1 3 0v4l-3 6H10L3 14a2 2 0 0 1 3-2l2 2z',
  menu:'M3 6h18M3 12h18M3 18h13',
  out:'M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5',
  in:'M14 4h6v16h-6M3 12h12m-5-5 5 5-5 5',
  doors:'M3 19v-8l6-7h11v15H3zm0-8h17m-5 3h2',
  radio:'M3 8h18v12H3zM3 8l16-5M6 12h6m-6 4h3M18 15a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  horn:'M3 10h4l6-5v14l-6-5H3zM16 9q3 3 0 6m3-9q6 6 0 12',
  hook:'M12 3v11c0 6-9 6-9 0v-2l3 2m3-8h6m1 6h5m-2-2v4',
  more:'M4 12h.2m7.7 0h.2m7.7 0h.2',
  act:'m5 12 5 5L20 7',
  up:'M4 16l8-8 8 8',
  down:'M4 8l8 8 8-8',
  punch:'M5 10V6a2 2 0 0 1 4 0v4-6a2 2 0 0 1 4 0v6-5a2 2 0 0 1 4 0v6-4a2 2 0 0 1 4 0v7l-4 5v3H7v-3l-4-5v-4a2 2 0 0 1 2-2M5 10h6v3l-3 2',
  jump:'M5 10l7-7 7 7m-7-7v14m-7 4h14',
  kick:'M6 3h7l-1 8 8 4 1 4H4l-1-4 3-12M4 15l7 1h9',
  head:'M7 20v-3a7 7 0 1 1 11-6l2 3h-3v4h-5v2M20 4l2-2m-1 6h2',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4',
  moon:'M21 14A9.5 9.5 0 0 1 10 3a9.5 9.5 0 1 0 11 11Z',
  partly:'M6 15a5 5 0 1 1 9-5m-5-8v1M2 10H1m3-6L3 3m13 1 1-1M9 21a3 3 0 0 1 0-6 5 5 0 0 1 10 0 3 3 0 0 1 0 6z',
  right:'m10 6 6 6-6 6'
};
function icon(name) {
  return `<svg aria-hidden="true" class="gi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${name==='more'?4:2}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
}
const keys = list => list.map(([k,label])=>`<span><kbd>${k}</kbd>${label}</span>`).join('');

export function actionVisual(b,id,number,expanded) {
  let symbol=id.split(':')[0];
  if (id==='more') {
    b.setAttribute('aria-expanded',String(expanded));
    b.setAttribute('aria-label',expanded?'Fewer actions':'More actions');
    b.textContent=expanded?'Less':'More';
    if (expanded) symbol='close';
  }
  if (id==='extOut' || id==='to') symbol='up';
  if (id==='extIn' || id==='land' || id==='lower') symbol='down';
  if (id==='in' || id.startsWith('in:')) b.classList.add('enter');
  if (paths[symbol]) b.insertAdjacentHTML('afterbegin',icon(symbol));
  if (number<=9) {
    const k=document.createElement('kbd'); k.className='akey';
    k.setAttribute('aria-hidden','true'); k.textContent=String(number);
    b.prepend(k);
  }
}

// Sprite sizes are given in camera units. Lay them out in screen pixels to
// prevent overlap at either aspect ratio, with nearby vehicles taking priority.
const occupied=[];
export function placePins(pins,projectionY) {
  pins.sort((a,b)=>a.userData.distance-b.userData.distance);
  const unit=2/(innerHeight*projectionY);
  const compact=innerHeight<500 || innerWidth<540;
  let count=0;
  for (const sprite of pins) {
    const {projected:p,distance,full,badge}=sprite.userData;
    const x=(1+p.x)*innerWidth/2, y=(1-p.y)*innerHeight/2;
    let named=distance<36;
    for (let attempt=0;attempt<4;attempt++) {
      const tex=named?full:badge;
      const h=named ? (compact?26:32) : (compact?17:21);
      const w=h*tex.image.pinWidth/88;
      const lift=named ? attempt*h : 0;
      const top=y-lift-h, left=x-w/2;
      let fits=left>1 && left+w<innerWidth-1 && top>1;
      for (let i=0;fits && i<count;i++) {
        const r=occupied[i];
        if (left<r.right && left+w>r.left && top<r.bottom && top+h>r.top) fits=false;
      }
      if (fits) {
        const rect=occupied[count++] ||= {};
        rect.left=left-3; rect.right=left+w+3; rect.top=top-2; rect.bottom=top+h+2;
        sprite.center.y=-lift/h;
        sprite.scale.set(h*unit*320/88,h*unit,1);
        sprite.material.map=tex;
        sprite.material.opacity=Math.min(1,(distance-4)/4,(420-distance)/80)*(named?1:.86);
        sprite.visible=true;
        break;
      }
      if (!named) break;
      if (attempt===2) named=false;
    }
  }
}

function shortcuts(name) {
  if (name==='foot') return [['WASD','Move'],['Shift','Run'],['Space','Jump'],['E','Interact'],['O','Door'],['Q','Punch'],['X','Kick'],['Z','Headbutt'],['M','Emotes'],['Y','Tilly’s tricks'],['G','Cycle weapon'],['R','Reload when armed']];
  const common=[['Q','Camera'],['E','Exit']];
  const base=[['WASD','Drive'],...common];
  const drive=[...base,['Space','Brake'],['H','Horn']];
  switch (name) {
    case 'exc': case 'cx': return [...drive,['IJKL','Arm & swing'],['↑ ↓ ← →','Boom & bucket']];
    case 'tele': return [...drive,['↑ ↓','Lift boom'],['← →','Curl & dump'],['X / C','Extend & retract']];
    case 'dozer': return [...drive,['↑ ↓','Move blade']];
    case 'bike': case 'scooter': return [...base,['Space','Brake'],['H','Bell']];
    case 'dirtbike': return [...drive,['↑ ↓','Lean'],['Shift','Trick']];
    case 'truck': return [...drive,['B','Tip bin'],['J','Jake brake']];
    case 'gyro': case 'duster': return [['WASD','Pitch & bank'],['↑ ↓','Throttle'],['Z / X','Rudder'],...common,['V','Hold height'],...(name==='duster'?[['Space','Spray']]:[])];
    case 'para': return [['WASD','Fly'],['T','Take off / land'],...common];
    case 'flyer': case 'spray': case 'drone': case 'racer': return [['WASD','Lift & turn'],['Arrows','Fly'],['T','Take off / land'],...common,...(name==='spray'?[['Space','Spray']]:name==='racer'?[['B','Flip']]:name==='drone'?[['G','Sport mode']]:[])];
    case 'tractor': case 'picker': return drive;
    default: return [...base,['Space','Handbrake'],['H','Horn'],['[ / ]','Adjust slide']];
  }
}

function dialog(id,html) {
  const d=document.createElement('dialog');
  d.id=id; d.className='playDialog'; d.setAttribute('aria-labelledby',id+'Title');
  d.innerHTML=html;
  document.body.append(d);
  d.querySelector('[data-cancel]').onclick=()=>d.close();
  d.addEventListener('click',e=>{ if (e.target===d) d.close(); });
  return d;
}

export function createHud({names,hints,store,steering,release,reset,closeMap,collapse,closeEmotes,mobile}) {
  const panel=el('menuPanel'), tools=el('topright'), mini=el('minimap');
  const shortcut=document.createElement('button');
  shortcut.id='guideBtn'; shortcut.type='button'; shortcut.innerHTML=icon(mobile?'touch':'help');
  shortcut.setAttribute('aria-label','Controls'); shortcut.title='Controls (?)';
  tools.append(shortcut,el('menubtn'));
  el('menubtn').title='Menu (P)';
  el('menubtn').innerHTML=icon('menu');
  el('viewbtn').title='Camera (Q)'; el('emobtn').title='Emotes (M)';
  mini.setAttribute('role','button'); mini.tabIndex=0; mini.title='Open map (N)';
  mini.addEventListener('keydown',e=>{
    if (['Enter',' '].includes(e.key)) { e.preventDefault(); e.stopPropagation(); mini.click(); }
  });
  mini.insertAdjacentHTML('afterend',`
    <button id="conditions" class="ui" type="button" aria-label="Time and weather">
      <span id="skyIcon"></span><time id="gameTime"></time><span id="skyLabel"></span>
    </button>
    <button id="keyDock" type="button" class="ui" aria-label="Show all controls"></button>`);
  el('conditions').onclick=()=>el('wxbtn').click();
  el('speedo').insertAdjacentHTML('afterbegin','<span id="machineName"></span>');
  el('speedo').querySelector('svg text').textContent='';
  el('speedo').querySelector('svg').insertAdjacentHTML('beforeend','<path d="M20 30a9 9 0 0 1 18 0M29 30l5-8" stroke="currentColor" stroke-width="2.5" fill="none" stroke-linecap="round"/>');
  for (const id of ['jump','mPunch','mKick','mHead']) {
    const name=id==='jump'?id:id.slice(1).toLowerCase();
    el(id).innerHTML=icon(name)+'<span>'+(name==='head'?'Headbutt':name)+'</span>';
  }
  el('brake').innerHTML='<span class="ring">Brake<small>Rev</small></span>';
  el('hbrake').innerHTML='<span class="ring">Hand<br>brake</span>';
  const resetBox=dialog('resetBox',`<section>
    <h2 id="resetBoxTitle">Reset the yard?</h2>
    <p>This restarts the game, clears current jobs and returns all vehicles to their starting positions.</p>
    <footer><button data-cancel autofocus>Cancel</button><button id="confirmReset">Reset everything</button></footer>
  </section>`);
  el('confirmReset').onclick=()=>{resetBox.close();reset();};
  const guide=dialog('controlGuide',`<section>
    <header><div><small>Controls</small><h2 id="controlGuideTitle"></h2></div>
      <button data-cancel aria-label="Close controls" autofocus>${icon('close')}</button></header>
    <div id="keyList"></div><p id="tips"></p>
    <footer><button id="guideSwitch"></button><button id="guideDone">Back to game</button></footer>
  </section>`);
  let current='foot', touchGuide=mobile;
  function describe() {
    const list=shortcuts(current);
    if (!['foot','bike','scooter','dirtbike','drone','flyer','racer','spray','para'].includes(current)) list.push(['O','Doors when stopped']);
    if (!['bike','scooter','dirtbike','drone','spray','racer'].includes(current)) list.push(['Shift+N','Throw ball']);
    el('controlGuideTitle').textContent=current==='foot'?'On foot':names[current];
    el('keyList').hidden=touchGuide;
    el('keyList').innerHTML=keys([...list,['1–9','Actions'],['N','Map'],['P','Menu'],['Esc','Back / free mouse']]);
    el('tips').innerHTML=touchGuide ? hints[current] || '' :
      'Use the numbered actions to work equipment. Hold the key for continuous actions. Press <b>?</b> for this guide.';
    if (touchGuide && current==='foot') el('tips').innerHTML='Push the stick to walk. Hold it all the way to sprint. Drag outside the controls to look around. Walk up to a vehicle and tap its name to get in, or tap a door to open it. Tap the paw in the emote wheel for Tilly’s tricks and fetch.';
    if (!touchGuide && current==='foot') el('tips').innerHTML='Click the yard to capture the mouse. Move to look, left-click to punch or fire, and right-click to kick or aim. Press <b>Esc</b> to release the mouse.';
    el('guideSwitch').textContent=touchGuide?'Keyboard controls':'Touch controls';
  }
  el('guideSwitch').onclick=()=>{touchGuide=!touchGuide;describe();};
  el('guideDone').onclick=()=>guide.close();
  function showGuide() { release(); touchGuide=mobile; describe(); guide.showModal(); }
  shortcut.onclick=el('keyDock').onclick=showGuide;

  panel.insertAdjacentHTML('afterbegin',`<header>
    <strong>Donga <em>Drifta</em></strong>
    <button id="menuClose" type="button" aria-label="Close menu">${icon('close')}</button>
  </header><nav aria-label="Menu sections">
    <button data-page="yard">Yard</button><button data-page="driving">Driving</button><button data-page="settings">Settings</button>
  </nav>`);
  const cam=Number(store.get('wfy.lookSpeed',100));
  let speed=Number.isFinite(cam)?Math.max(40,Math.min(180,cam)):100;
  panel.insertAdjacentHTML('beforeend',`
    <div id="cameraRow"><label for="lookSpeed">Look sensitivity <output id="sensitivity"></output></label>
    <input type="range" min="40" max="180" step="5" value="${speed}" id="lookSpeed"></div>
    <div id="steerRow">Touch steering<div><button>Buttons</button><button>Stick</button></div></div>`);
  el('sensitivity').textContent=speed+'%';
  el('lookSpeed').oninput=e=>{
    speed=e.target.valueAsNumber;
    el('sensitivity').textContent=speed+'%';
    store.set('wfy.lookSpeed',speed);
  };
  const steerButtons=[...el('steerRow').querySelectorAll('button')];
  function selectSteering(on) {
    steering.on=on;
    steerButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===Number(!on))));
  }
  selectSteering(store.get('wfy.steering','buttons')!=='stick');
  steerButtons.forEach((b,i)=>b.onclick=()=>{
    release(); selectSteering(!i); store.set('wfy.steering',i?'stick':'buttons');
  });
  const voices=document.createElement('div');
  voices.id='voicesRow'; voices.append(el('stbRow').firstElementChild,el('stbV'));panel.append(voices);
  const pages={
    yard:['mpbtn','wxbtn','chal','lookbtn','helpbtn','startbtn','reset'],
    driving:['steerRow','sldRow','stbRow','fmxRow'],
    settings:['snd','voicesRow','gfxRow','andRow','fpbtn','cameraRow']
  };
  for (const [page,ids] of Object.entries(pages)) for (const id of ids) {
    const item=el(id);
    if (item) {item.dataset.section=page; panel.append(item);}
  }
  function selectPage(name) {
    for (const b of panel.querySelectorAll('[data-page]')) b.setAttribute('aria-pressed',String(b.dataset.page===name));
    for (const item of panel.querySelectorAll('[data-section]')) item.hidden=item.dataset.section!==name;
    panel.scrollTop=0;
  }
  for (const b of panel.querySelectorAll('[data-page]')) b.onclick=()=>selectPage(b.dataset.page);
  selectPage('yard');
  const closeMenu=()=>el('menuClose').click();
  const isMenu=()=>panel.classList.contains('show');
  const sheets='dialog[open], #menuPanel.show, [id$="Sheet"].show, #nameAsk.show, #cpcfg.show, #wWheel.show, #thfRes.show';
  function blockGame(event) {
    const k=event.key;
    const open=document.querySelector(sheets);
    if (k==='Escape' && !event.repeat) {
      if (open?.tagName==='DIALOG') return;
      if (isMenu()) closeMenu();
      else if (open?.id==='mapSheet') closeMap();
      else if (open?.id==='thfRes') open.querySelector('[data-a=x]').click();
      else if (open?.id==='wWheel') open.classList.remove('show');
      else if (open?.id==='mmSheet') return; // Madman's own shortcuts
      else if (open) open.querySelector('#mpX,#chalX,#wX,#lookX,[aria-label="Close"]')?.click();
      else if (document.body.classList.contains('em-open')) closeEmotes();
      else collapse();
      event.stopPropagation(); return;
    }
    if (isMenu() && k.toLowerCase()==='p' && !event.repeat) closeMenu();
    if (open?.id==='mapSheet' && k.toLowerCase()==='n' && !event.repeat) closeMap();
    if (open?.id==='mmSheet' && /^[1-4]$/.test(k) && !event.repeat) {
      open.querySelectorAll('[data-mm]')[Number(k)-1]?.click();
      event.preventDefault();
    }
    if (isMenu() && k==='Tab') {
      const list=[...panel.querySelectorAll('button,input')].filter(n=>!n.disabled && n.getClientRects().length);
      const i=list.indexOf(document.activeElement);
      if (i<0 || (event.shiftKey?i===0:i===list.length-1)) {
        event.preventDefault(); list[event.shiftKey?list.length-1:0].focus();
      }
    }
    if (open || event.ctrlKey || event.altKey || event.metaKey || event.target.matches?.('input,textarea,select,[contenteditable]')) event.stopPropagation();
  }
  document.addEventListener('keydown',blockGame);
  document.addEventListener('pointerdown',e=>{
    if (el('act').classList.contains('expanded') && !e.target.closest('#act')) collapse();
  });
  // Stop held input when a sheet opens, including a sheet opened by an NPC.
  const observer=new MutationObserver(()=>{ if (document.querySelector(sheets)) release(); });
  for (const node of document.querySelectorAll('dialog,#menuPanel,[id$="Sheet"],#nameAsk,#cpcfg,#wWheel'))
    observer.observe(node,{attributes:true,attributeFilter:['class','open']});
  let lastWeather;
  return {
    get sensitivity() {return speed/100;},
    showGuide,
    requestReset() { release(); resetBox.showModal(); },
    menuOpened() { selectPage('yard'); el('menuClose').focus({preventScroll:true}); },
    setMode(name) {
      current=name;
      el('machineName').textContent=names[name] || '';
      el('keyDock').innerHTML=keys(shortcuts(name).slice(0,4));
    },
    weather(wx) {
      const m=Math.floor(wx.hour*60+1e-6)%1440;
      const mode=wx.mode==='auto'?wx.front:wx.mode;
      const key=mode+m;
      if (key===lastWeather) return;
      lastWeather=key;
      const dark=wx.hour<6||wx.hour>=19;
      const time=String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
      el('gameTime').textContent=time;
      const node=document.querySelector('#wxModes [data-mode="'+mode+'"]');
      el('skyIcon').innerHTML=mode==='clear'||mode==='auto'?icon(dark?'moon':mode==='clear'?'sun':'partly'):node.querySelector('svg').outerHTML;
      const label=mode==='auto'?(dark?'Night':'Fair'):node.textContent.trim();
      el('skyLabel').textContent=label;
      el('conditions').setAttribute('aria-label','Weather, '+label+' '+time);
    }
  };
}
