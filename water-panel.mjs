import {fields,storages,rowAngle} from './wingfield.mjs?v=1';
import {channels} from './irrigation.mjs?v=1';
import {feedFor,feeds,across} from './water-control.mjs?v=1';

const size=12;
const btn=(id,label,aria=label)=>`<button type="button" data-water="${id}" aria-label="${aria}">${label}</button>`;
const percent=n=>Math.round(n*100)+'%';
const names=['Closed','Half','Open'];
const say=(el,s)=>{if(el.textContent!==s)el.textContent=s;};
const pressed=(el,on)=>{
  const value=String(!!on);
  if(el.getAttribute('aria-pressed')!==value)el.setAttribute('aria-pressed',value);
};

// The north-up canvas stays live while the controls are open. Tap a field
// to switch outlets, or a point across its width to jump to that row set.
export function waterPanel(panel,state,send,redraw,select){
  const root=document.createElement('section');
  root.className='waterPanel';root.setAttribute('aria-label','Irrigation controls');
  panel.append(root);
  let field=null,run=null,start=0,focus=-1;
  const find=key=>root.querySelector('[data-water="'+key+'"]');
  const el=key=>root.querySelector('.'+key);
  const gates=()=>state.byField[field.id-1];
  function show(item,row=-1){
    field=item;
    run=item.id?state.runFor(item.id):null;
    root.innerHTML=`<div class="waterTitle">${btn('back','‹ Fields','Back to field details')}
      <h2>${run?'Field '+run.id:'Supply'}</h2></div>
      <div class="waterBody"></div>`;
    const body=el('waterBody');
    if(!run){
      body.innerHTML='<h3>Supply channels</h3><p>Turning off a supply cuts the feed to every gate on that line.</p>'+
        feeds.map((ml,i)=>`<div class="waterFeed"><span>${ml} reservoir<br>Fields ${i?'9–14':'1–8'}</span>${btn('feed'+i,'','Fields '+(i?'9 to 14':'1 to 8')+' supply')}</div>`).join('')+
        '<p>Select a field on the map to operate its gate.</p>';
    }else{
      body.innerHTML=gates().map((r,i)=>`<div class="waterGate">
        <strong>${gates().length>1?(i?'West':'East')+' gate':'Gate'}</strong>
        ${names.map((s,v)=>btn('gate'+r.key+'-'+v,s,'Gate '+(i+1)+' '+s)).join('')}</div>`).join('')+
        `<div class="waterStatus">${btn('source','','Manage supply channels')}<span aria-live="polite"></span></div>
        <div class="waterMeter" role="meter" aria-label="Head ditch level"><i></i></div>`;
      if(run.rows.length){
        body.insertAdjacentHTML('beforeend',`<div class="waterRange">
          ${btn('prev','‹','Previous siphons')}<strong></strong>
          <input type="range" min="0" max="${Math.ceil(run.rows.length/size)-1}" step="1" aria-label="Siphon set">
          ${btn('next','›','Next siphons')}</div>
          <div class="waterRows">${Array.from({length:size},(_,i)=>btn('row'+i,'')).join('')}</div>
          <div class="waterBulk">${btn('setOn','Start set')}${btn('setOff','Stop set')}${btn('allOn','Start all')}${btn('allOff','Stop all')}</div>
          <div class="waterNote"></div>`);
        el('waterRange').querySelector('input').oninput=e=>page(+e.target.value*size);
        page(Math.max(0,row),row);
      }else{
        body.insertAdjacentHTML('beforeend','<p>Open the gate to fill the head ditch. Siphons are fitted on the cotton fields.</p>'+
          '<div class="waterBulk">'+[4,6,8].map(id=>btn('field'+id,'Field '+id)).join('')+'</div>');
      }
    }
    update();
  }
  function page(index,mark=-1){
    focus=mark;
    start=Math.floor(index/size)*size;
    const end=Math.min(start+size,run.on.length);
    el('waterRange').querySelector('input').value=start/size;
    el('waterRange').querySelector('strong').textContent='Siphons '+(start+1)+'–'+end;
    find('prev').disabled=!start;find('next').disabled=end===run.on.length;
    for(let i=0;i<size;i++){
      const b=find('row'+i),j=i+start;
      b.disabled=j>=end;
      b.textContent=b.disabled?'–':j+1;
      b.setAttribute('aria-label','Siphon '+(j+1));
      b.classList.toggle('focusedRow',j===focus);
    }
    update();
  }
  function update(){
    if(!field)return;
    if(!run){
      state.sources.forEach((on,i)=>{
        const b=find('feed'+i);pressed(b,on);say(b,on?'Supply on':'Supply off');
      });
      return;
    }
    gates().forEach(r=>names.forEach((_,v)=>pressed(find('gate'+r.key+'-'+v),v===r.gate)));
    const feed=feedFor(run.id),live=state.sources[feed],h=Math.max(...gates().map(r=>r.level));
    say(find('source'),feeds[feed]+' · '+(live?'Supply on':'Supply off')+' ›');
    const info=el('waterStatus').querySelector('span');
    const status=!live?'Feed shut':!gates().some(r=>r.gate)?(h?'Draining':'Gate shut'):h<.14?'Filling':'Ditch';
    say(info,status+' · '+percent(h));
    const meter=el('waterMeter');
    meter.setAttribute('aria-valuenow',String(Math.round(100*h)));
    meter.firstChild.style.width=percent(h);
    if(!run.on.length)return;
    for(let i=0;i<size;i++){
      const b=find('row'+i),j=i+start;
      pressed(b,run.on[j]);
      b.classList.toggle('flowing',!!run.on[j] && run.running);
      b.style.setProperty('--wet',percent(run.wet[j]||0));
    }
    const count=run.count;
    say(el('waterNote'),!count?'Tap a siphon or start a set. Numbered west to east.':
      !run.running?count+' primed · '+(!live?'Turn on supply':!run.gate?'Open the gate':'Waiting for water'):
      count+' flowing · '+run.through+' at tail drain · '+percent(run.rate)+' flow');
  }
  function rowAt(item,x,z){
    const r=state.runFor(item.id);
    return r?.rows.length?Math.max(0,Math.min(r.rows.length-1,Math.round(across(x,z))-r.first)):-1;
  }
  root.addEventListener('keydown',e=>{
    if(e.key!=='Escape')e.stopPropagation();
  });
  root.addEventListener('click',e=>{
    const key=e.target.closest('button')?.dataset.water;
    if(!key)return;
    if(key==='back')return select(field,-1,false);
    if(key==='source')return select(storages[1-feedFor(run.id)]);
    if(key.startsWith('field'))return select(fields[+key.slice(5)-1]);
    if(key.startsWith('feed')){
      const i=+key.slice(4);
      send(['supply',i,1-state.sources[i]]);
    }else if(key.startsWith('gate')){
      send(['gate',...key.slice(4).split('-').map(Number)]);
    }else if(key==='prev'||key==='next'){
      page(start+(key==='next'?size:-size));
    }else if(key.startsWith('row')){
      focus=start+Number(key.slice(3));
      send(['rows',run.id,focus,1,1-run.on[focus]]);
      page(start,focus);
    }else{
      const all=key.startsWith('all'),n=run.on.length;
      send(['rows',run.id,all?0:start,all?n:Math.min(size,n-start),+key.endsWith('On')]);
    }
    update();redraw();
  });
  function draw(ctx,project,dpr){
    update();
    if(!run?.rows.length)return;
    ctx.save();
    ctx.strokeStyle='#ffde81';ctx.lineWidth=2*dpr;
    const a=run.rows[start],b=run.rows[Math.min(start+size-1,run.rows.length-1)];
    ctx.beginPath();ctx.moveTo(...project(...a));ctx.lineTo(...project(...b));ctx.stroke();
    ctx.beginPath();ctx.arc(...project(...run.rows[focus<0?start:focus]),3.6*dpr,0,2*Math.PI);
    ctx.fillStyle='#ffce5a';ctx.fill();ctx.strokeStyle='#12201e';ctx.stroke();ctx.restore();
  }
  return {show,draw,rowAt};
}

export function drawFlow(ctx,state,project,dpr){
  ctx.save();
  for(const c of channels){
    const h=state.level(c);
    ctx.lineWidth=(c.kind==='supply'?1.7:1.2)*dpr;
    ctx.strokeStyle=h>.055?'#71e1f7':'#806648';
    ctx.beginPath();ctx.moveTo(...project(...c.a));ctx.lineTo(...project(...c.b));ctx.stroke();
  }
  for(const r of state.runs){
    if(r.gate){
      ctx.beginPath();ctx.arc(...project(...r.gateAt),dpr*3.5,0,Math.PI*2);
      ctx.fillStyle=r.rate?'#92f3fc':'#e3af4a';ctx.fill();
      ctx.lineWidth=dpr;ctx.strokeStyle='#142626';ctx.stroke();
    }
    if(!r.running)continue;
    ctx.beginPath();ctx.lineWidth=Math.max(.75,dpr*.64);ctx.strokeStyle='#59c5e5b0';
    for(let i=0;i<r.rows.length;i++)if(r.on[i]){
      const [x,z]=r.rows[i],d=(z-r.ends[i])*r.wet[i];
      ctx.moveTo(...project(x,z));ctx.lineTo(...project(x-Math.tan(rowAngle)*d,z-d));
    }
    ctx.stroke();
  }
  ctx.restore();
}
