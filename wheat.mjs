import {wheat,cropBits,readCrop} from './crop-grid.mjs?v=1';
export {wheat};

// Three litres per four-square-metre cell at 760 kg/m³ gives 5.7 t/ha.
export const capacity=8000, finchCapacity=50000, motherCapacity=220000;

export const motherSpout={x:4.55,y:4.636,z:-2.59};
export const combineHome={x:-150,z:534,yaw:Math.PI};
export const motherHome={hitch:[combineHome.x-26,combineHome.z-2.6],yaw:Math.PI/2};
// Discharge node at full extension (-105 degrees), measured from rear axle.
export const spout={x:6.04,y:4.85,z:3.56}, finchSpout={x:4.75,y:4.98,z:-2.122};
export const centre=6.16;
export const binHome={hitch:[combineHome.x-spout.x,combineHome.z-spout.z-centre],yaw:Math.PI};
export const receival={x:binHome.hitch[0]-finchSpout.x,z:binHome.hitch[1]-finchSpout.z};
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const move=(a,b,d)=>a+clamp(b-a,-d,d);
const count=wheat.count;
export function outlet(p,yaw,off) {
  const s=Math.sin(yaw),c=Math.cos(yaw);
  return {x:p.x+c*off.x+s*off.z,z:p.z+c*off.z-s*off.x};
}
export function overBin(p,bin) {
  const x=p.x-bin.hitch.x,z=p.z-bin.hitch.z,s=Math.sin(bin.yaw),c=Math.cos(bin.yaw);
  return Math.abs(x*c-z*s)<1.696 && Math.abs(x*s+z*c+centre)<3.616;
}
export function overMother(p,bin) {
  if(!bin)return false;
  const x=p.x-bin.hitch.x,z=p.z-bin.hitch.z,s=Math.sin(bin.yaw),c=Math.cos(bin.yaw);
  return Math.abs(x*c-z*s)<1.72 && Math.abs(x*s+z*c+14.02)<10.55;
}
export const overStore=p=>Math.hypot(p.x-receival.x,p.z-receival.z)<1.76;

export function harvestState(onCell,spill,locate) {
  const state={left:count}, bits=new Uint8Array(Math.ceil(count/8));
  const cut=k=>!!(bits[k>>3] & (1<<(k&7)));
  const controls=['on','down','extended','feeding','binExtended','binFeeding','motherExtended','motherFeeding','covered'];
  const amounts=['mother','litres','bin','stored','lost'];
  let encoded;
  function replace(next) {
    for(let byte=0;byte<bits.length;byte++){
      if(next[byte]===bits[byte])continue;
      for(let i=byte*8;i<Math.min(count,byte*8+8);i++){
        const picked=!!(next[byte] & (1<<(i&7)));
        if(picked===cut(i))continue;
        onCell(i,picked);state.left+=picked?-1:1;
      }
      bits[byte]=next[byte];
    }
    encoded=null;
  }
  function reset() {
    replace(new Uint8Array(bits.length));
    for(const key of controls)state[key]=false;
    for(const key of amounts)state[key]=0;
    Object.assign(state,{rotor:0,open:0,lift:1,pipe:0,arm:0,flow:0,binFlow:0,boom:0,motherFlow:0,crop:1});
  }
  reset();
  function toggle(key) {
    if(key==='next') {
      if(state.left || state.litres) return;
      replace(new Uint8Array(bits.length)); state.crop++;
      return;
    }
    if(!controls.includes(key))return;
    if(key==='feeding' && (!state.extended || !state.litres)) return;
    if(key==='binFeeding' && (!state.binExtended || !state.bin)) return;
    if(key==='motherFeeding' && (!state.motherExtended || !state.mother)) return;
    state[key]=!state[key];
    if(!state.extended)state.feeding=false;
    if(!state.binExtended)state.binFeeding=false;
    if(!state.motherExtended)state.motherFeeding=false;
  }
  function reap(st) {
    const s=Math.sin(st.yaw),c=Math.cos(st.yaw);
    const x=st.pos.x+6.71*s,z=st.pos.z+6.71*c;
    const u=wheat.row(x,z),v=wheat.section(x,z);
    for(let j=v-2;j<=v+2;j++)
      for(let i=u-2;i<=u+2;i++) {
        const k=wheat.index(i,j);
        if(k<0 || cut(k))continue;
        const dx=wheat.x(k)-x,dz=wheat.z(k)-z;
        const across=dx*c-dz*s;
        if(across< -3.1 || across>=3.1 || Math.abs(dx*s+dz*c)>.71)continue;
        if(state.litres+3>capacity)return;
        encoded=null;bits[k>>3]|=1<<(k&7);state.left--;state.litres+=3;
        onCell(k,true);
      }
  }
  function transfer(amount,p,aligned,target,limit) {
    const caught=aligned?Math.min(amount,limit-state[target]):0;
    state[target]+=caught;
    const waste=amount-caught;
    if(waste>0){state.lost+=waste;spill(p,waste);}
    return waste>0?2:target==='mother'?3:1;
  }
  // Only the host changes the crop, loads and piles. Other players animate
  // the moving parts locally and receive one atomic snapshot of the harvest.
  function tick(dt,st,bin,driven,towed,authoritative=true,mother=null,pulling=false) {
    if(authoritative) {
      if(!driven) state.on=state.feeding=false;
      if(!towed) state.binFeeding=false;
      if(!pulling) state.motherFeeding=false;
    }
    state.rotor=move(state.rotor,+state.on,dt*.77);
    state.lift=move(state.lift,state.down?0:1,dt*.88);
    state.open=move(state.open,+(state.on || state.extended || state.litres>0),dt*.73);
    state.pipe=move(state.pipe,+state.extended,dt/6);
    state.arm=move(state.arm,+state.binExtended,dt*.395);
    state.boom=move(state.boom,+state.motherExtended,dt/6);
    if(!authoritative)return;
    if(driven && state.on && state.rotor>.92 && state.lift<.08 && state.down && !st.air && st.v>.12)reap(st);
    state.flow=state.binFlow=state.motherFlow=0;
    if(driven && state.feeding && state.pipe===1 && state.litres) {
      const p=locate ? locate(false) : outlet(st.pos,st.yaw,spout);
      const amount=Math.min(state.litres,90*dt);
      state.flow=overMother(p,mother) ? transfer(amount,p,!state.covered,'mother',motherCapacity) :
        transfer(amount,p,overBin(p,bin),'bin',finchCapacity);
      state.litres-=amount;
      if(!state.litres)state.feeding=false;
    }
    if(towed && state.binFeeding && state.arm===1 && state.bin) {
      const p=locate ? locate(true) : outlet(bin.hitch,bin.yaw,finchSpout);
      const amount=Math.min(state.bin,300*dt);
      state.binFlow=overMother(p,mother) ? transfer(amount,p,!state.covered,'mother',motherCapacity) :
        transfer(amount,p,overStore(p),'stored',Infinity);
      state.bin-=amount;
      if(!state.bin)state.binFeeding=false;
    }
    if(pulling && state.motherFeeding && state.boom===1 && state.mother) {
      const p=locate ? locate('mother') : outlet(mother.hitch,mother.yaw,motherSpout);
      const amount=Math.min(state.mother,4000*dt);
      state.motherFlow=transfer(amount,p,overStore(p),'stored',Infinity);
      state.mother-=amount;
      if(!state.mother)state.motherFeeding=false;
    }
  }
  // Include positions for joining while the auger is already out or running.
  const flags=[...controls,'flow','binFlow','crop','rotor','lift','open','pipe','arm','boom','motherFlow'];
  function snapshot() {
    return [encoded??=cropBits(bits),...flags.map(k=>+state[k]),...amounts.map(k=>Math.round(state[k]*1000)/1000)];
  }
  function restore(row) {
    if(!Array.isArray(row)||row.length!==1+flags.length+amounts.length||!row.slice(1).every(v=>Number.isFinite(v)&&v>=0))return false;
    const next=readCrop(row[0],bits.length);
    if(!next||row.at(-5)>motherCapacity||row.at(-4)>capacity||row.at(-3)>finchCapacity)return false;
    replace(next);
    [...flags,...amounts].forEach((k,i)=>state[k]=i<controls.length?!!row[i+1]:row[i+1]);
    return true;
  }
  return {state,cut,reset,tick,toggle,snapshot,restore};
}
