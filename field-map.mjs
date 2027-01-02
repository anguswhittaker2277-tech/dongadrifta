import {waterPanel,drawFlow} from './water-panel.mjs?v=1';
import {channels} from './irrigation.mjs?v=1';
import {fields,wheatField,storages,lanes,fieldAt,storageAt,rowAngle} from './wingfield.mjs?v=1';

const ink='#172b28', cream='#fff5d9', gold='#ffce5a';
const names=['','Cotton','Prepared beds','Stubble','Wheat','Water & channels'];
const type=f=>f===wheatField?4:f.t;
const colours=['','#79975b','#a36c4b','#ae8d66','#e7bd4a','#4298b2'];

export function fieldNumbers(ctx,me,radius,dpr,project,height){
  ctx.save();
  const size=Math.max(10,Math.min(14,90*height/(radius*dpr)))*dpr;
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='800 '+size+'px system-ui';
  for(const f of fields){
    const [x,z]=f.at,dist=Math.hypot(me.x-x,me.z-z);
    if(dist*height/(2*radius)<1.5*size)continue;
    const [u,v]=project(x,z,false);
    if(u<size || u>ctx.canvas.width-size || v<size || v>ctx.canvas.height-size)continue;
    ctx.beginPath();ctx.arc(u,v,.88*size,0,2*Math.PI);
    ctx.fillStyle='#132522dd';ctx.fill();ctx.fillStyle=cream;ctx.fillText(f.id,u,v);
  }
  ctx.restore();
}

// Trace field edges at screen resolution over the coarse world overview.
const mapPlots=[...fields,...storages].map(f=>{
  const xs=f.poly.map(p=>p[0]),zs=f.poly.map(p=>p[1]);
  return {f,x0:Math.min(...xs),x1:Math.max(...xs),z0:Math.min(...zs),z1:Math.max(...zs)};
});
export function localFields(ctx,me,ppm,dpr,reach){
  if(me.x-reach>120 || me.x+reach< -1005 || me.z-reach>700 || me.z+reach< -1290)return;
  ctx.save();ctx.scale(ppm,ppm);ctx.translate(-me.x,-me.z);
  ctx.lineWidth=1.3*dpr/ppm;ctx.lineJoin='round';
  for(const {f,x0,x1,z0,z1} of mapPlots){
    if(me.x+reach<x0 || me.x-reach>x1 || me.z+reach<z0 || me.z-reach>z1)continue;
    ctx.beginPath();
    for(const p of f.poly)ctx.lineTo(...p);
    ctx.closePath();ctx.fillStyle=colours[type(f)];ctx.fill();
    ctx.strokeStyle='#4b4235';ctx.stroke();
  }
  ctx.restore();
}

function hectares(poly){
  let area=0;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++)area+=poly[j][0]*poly[i][1]-poly[i][0]*poly[j][1];
  return (Math.abs(area)/20000).toFixed(1);
}

// Cache the north-up plan. Only the player and crew move between map ticks.
function plan(ctx,project,scale,pixel,selected){
  const {width,height}=ctx.canvas;
  ctx.fillStyle=ink;ctx.fillRect(0,0,width,height);
  function path(pts){
    ctx.beginPath();
    for(const p of pts)ctx.lineTo(...project(...p));
  }
  ctx.lineWidth=pixel*.7;ctx.strokeStyle='#ffffff0f';
  for(let n=-1500;n<=1000;n+=125){
    path([[n,-1500],[n,1000]]);ctx.stroke();
    path([[-1500,n],[500,n]]);ctx.stroke();
  }
  ctx.lineJoin='round';ctx.lineCap='round';
  ctx.lineWidth=Math.max(.8*pixel,scale*6);ctx.strokeStyle='#e9d8abac';
  for(const lane of lanes){path(lane);ctx.stroke();}
  for(const item of [...fields,...storages]){
    path(item.poly);ctx.closePath();
    ctx.fillStyle=colours[type(item)];ctx.fill();
    ctx.save();ctx.clip();
    ctx.strokeStyle='#142b2540';ctx.lineWidth=pixel*.8;
    ctx.beginPath();
    if(item.t===5){
      for(let y=0;y<height;y+=5*pixel){ctx.moveTo(0,y);ctx.lineTo(width,y);}
    }else{
      for(let x=-width;x<width;x+=4*pixel){ctx.moveTo(x,0);ctx.lineTo(x+Math.tan(rowAngle)*height,height);}
    }
    ctx.stroke();ctx.restore();
  }
  if(selected){
    path(selected.poly);ctx.closePath();ctx.fillStyle='#fff7b738';ctx.fill();
    ctx.strokeStyle=gold;ctx.lineWidth=2.5*pixel;ctx.stroke();
  }
  const size=Math.max(12*pixel,Math.min(height*.036,23*pixel));
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=3*pixel;ctx.strokeStyle=ink;
  const [x,y]=project(15,18);
  ctx.fillStyle=cream;ctx.font='800 '+Math.max(9*pixel,.62*size)+'px system-ui';
  ctx.fillText('YARD',x,y-14*pixel);
  const nx=width-24*pixel;
  ctx.fillText('N',nx,21*pixel);
  ctx.beginPath();ctx.moveTo(nx,30*pixel);ctx.lineTo(nx+6*pixel,49*pixel);
  ctx.lineTo(nx,45*pixel);ctx.lineTo(nx-6*pixel,49*pixel);ctx.fill();
  const sx=width-16*pixel-250*scale,sy=height-18*pixel;
  ctx.fillText('250 m',sx+125*scale,sy-11*pixel);
  ctx.strokeStyle=cream;ctx.lineWidth=1.5*pixel;
  ctx.beginPath();ctx.moveTo(sx,sy-3*pixel);ctx.lineTo(sx,sy);ctx.lineTo(sx+250*scale,sy);
  ctx.lineTo(sx+250*scale,sy-3*pixel);ctx.stroke();
}

// Labels and the direction arrow must stay above a fully watered block.
function mapLabels(ctx,project,pixel,selected){
  const size=Math.max(12*pixel,Math.min(ctx.canvas.height*.036,23*pixel));
  ctx.save();
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
  ctx.lineWidth=3*pixel;ctx.strokeStyle=ink;
  ctx.font='800 '+size+'px system-ui';
  for(const f of fields){
    const [x,y]=project(...f.at);
    ctx.strokeText(f.id,x,y);ctx.fillStyle=f===selected?gold:cream;ctx.fillText(f.id,x,y);
  }
  if(selected?.id){
    const [sx,sy]=project(...selected.at);
    ctx.save();ctx.translate(sx+size*1.55,sy);ctx.rotate(-rowAngle);
    ctx.lineWidth=3*pixel;ctx.strokeStyle=ink;ctx.beginPath();
    ctx.moveTo(0,.48*size);ctx.lineTo(0,-.48*size);ctx.lineTo(-.2*size,-.19*size);
    ctx.moveTo(0,-.48*size);ctx.lineTo(.2*size,-.19*size);ctx.stroke();
    ctx.lineWidth=1.55*pixel;ctx.strokeStyle=cream;ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

export function installFieldMap(box,redraw,state,send){
  const panel=box.querySelector('.mapC'),canvas=panel.querySelector('canvas');
  const label=canvas.getAttribute('aria-label'),base=document.createElement('canvas');
  panel.insertAdjacentHTML('beforeend',`
    <button class="fieldToggle" type="button" aria-pressed="false">Fields</button>
    <section class="fieldInfo">
      <header>FIELD MAP<h2>Wingfield</h2></header>
      <div class="fieldKey">${[1,4,2,3,5].map(t=>`<span><i style="background:${colours[t]}"></i>${names[t]}</span>`).join('')}</div>
      <div class="fieldDetail" aria-live="polite"></div>
      <button type="button" class="waterOpen">Irrigation</button>
      <div class="fieldNav"><button type="button" aria-label="Previous field">‹</button><span>SELECT FIELD</span><button type="button" aria-label="Next field">›</button></div>
    </section>`);
  const toggle=panel.querySelector('.fieldToggle'),detail=panel.querySelector('.fieldDetail');
  let selected=null,dirty=true,scale=1,ox=0,oy=0;
  const project=(x,z)=>[ox+scale*x,oy+scale*z];
  const controls=waterPanel(panel,state,send,redraw,(item,row,open)=>{select(item,row,open);redraw();});
  const watering=()=>box.classList.contains('watering');
  function select(f,row=-1,open=watering()){
    box.classList.toggle('watering',open);
    if(open)controls.show(f,row);
    selected=f;dirty=true;
    if(!f)detail.innerHTML='<b>14 fields</b>Tap a field or water storage for details';
    else if(f.t===5)detail.innerHTML='<b>Reservoir</b>'+(f.ml?f.ml.toLocaleString('en-AU')+' ML':'Field 1 storage');
    else detail.innerHTML=`<b>Field ${f.id}</b>${names[type(f)]} · ${hectares(f.poly)} ha<br>${f.ha.toFixed(1)} ha on farm plan`;
  }
  function show(on){
    box.classList.toggle('fields',on);
    toggle.setAttribute('aria-pressed',String(on));
    toggle.textContent=on?'Local map':'Fields';
    canvas.setAttribute('aria-label',on?'Wingfield field map, north up':label);
    box.classList.remove('watering');
    if(on)select(null);
  }
  const map={
    get active(){return box.classList.contains('fields');},
    close(){if(map.active)show(false);},
    irrigate(id,row=-1){
      show(true);select(fields[id-1],row,true);redraw();
    },
    draw(me,heading,crew){
      const pixel=Math.min(2,devicePixelRatio||1);
      const w=Math.round(canvas.clientWidth*pixel),h=Math.round(canvas.clientHeight*pixel);
      if(!w||!h)return;
      if(w!==base.width||h!==base.height){
        base.width=w;base.height=h;
        scale=Math.min(w/1320,h/2130);ox=w/2+410*scale;oy=h/2+288*scale;
        dirty=true;
      }
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
      if(dirty){plan(base.getContext('2d'),project,scale,pixel,selected);dirty=false;}
      const ctx=canvas.getContext('2d');
      ctx.drawImage(base,0,0);
      drawFlow(ctx,state,project,pixel);
      mapLabels(ctx,project,pixel,selected);
      if(watering())controls.draw(ctx,project,pixel);
      ctx.save();crew(ctx,project,pixel);
      ctx.translate(...project(me.x,me.z));ctx.rotate(-heading);ctx.scale(pixel,pixel);
      ctx.beginPath();ctx.moveTo(0,10);ctx.lineTo(-7,-7);ctx.lineTo(0,-4);ctx.lineTo(7,-7);ctx.closePath();
      ctx.fillStyle=gold;ctx.strokeStyle='#101d1b';ctx.lineWidth=2;ctx.fill();ctx.stroke();
      ctx.restore();
    }
  };
  panel.querySelector('.waterOpen').addEventListener('click',()=>{
    select(selected||fields[5],-1,true);redraw();
  });
  toggle.addEventListener('click',()=>{show(!map.active);redraw();});
  window.addEventListener('resize',()=>{if(map.active){dirty=true;redraw();}});
  canvas.addEventListener('click',e=>{
    if(!map.active)return;
    const r=canvas.getBoundingClientRect();
    const x=((e.clientX-r.left)*canvas.width/r.width-ox)/scale;
    const z=((e.clientY-r.top)*canvas.height/r.height-oy)/scale;
    const item=fieldAt(x,z)||storageAt(x,z)||null;
    if(watering()&&!item)return;
    select(item,watering()?controls.rowAt(item,x,z):-1);redraw();
  });
  panel.querySelectorAll('.fieldNav button').forEach((btn,i)=>btn.addEventListener('click',()=>{
    const current=selected?.id||(i?0:fields.length+1);
    select(fields[(current-1+(i?1:-1)+fields.length)%fields.length]);redraw();
  }));
  return map;
}

// The world texture is too coarse to show a narrow tail drain when the
// local dial is zoomed right in. Keep the channels in metre coordinates.
let waterways,waterRev=-1;
export function localWater(ctx,me,ppm,radius,state,reach=radius){
  if(radius>700 || me.x-reach>100 || me.z-reach>700 || me.z+reach< -1280)return;
  if(waterRev!==state.revision){
    waterRev=state.revision;
    waterways=new Map();
    for(const c of channels){
      const wet=state.level(c)>=.055,key=c.kind+wet;
      if(!waterways.has(key))waterways.set(key,{path:new Path2D(),width:2*c.water,wet});
      const {path}=waterways.get(key);
      path.moveTo(...c.a);path.lineTo(...c.b);
    }
  }
  ctx.save();ctx.scale(ppm,ppm);ctx.translate(-me.x,-me.z);
  for(const {path,width,wet} of waterways.values()){
    ctx.strokeStyle=wet?'#63b1c3':'#584536';
    ctx.lineWidth=Math.max(1/ppm,width);ctx.stroke(path);
  }
  ctx.restore();
}
