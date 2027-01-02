import {channels,cottonHeads,channelPoint,siphonRows} from './irrigation.mjs?v=1';
import {fields,rowAngle} from './wingfield.mjs?v=1';
import {packBits,readBits} from './field-state.mjs';

const cos=Math.cos(rowAngle),sin=Math.sin(rowAngle);
export const across=(x,z)=>x*cos-z*sin;
export const feedFor=id=>id<=8?0:1;
export const canPrime=r=>r.rate>0 && r.level>=.14;
export const feeds=['850 ML','1,400 ML'];
export const heads=channels.filter(c=>c.kind==='head');
export const gatePosition=c=>channelPoint(c,c.id%2?c.length-1.4:1.4);
const divide=(a,b,t)=>a+(b-a)*t;
const bit=n=>n===0||n===1;
const byte=n=>Number.isInteger(n)&&n>=0&&n<=255;

// Trace the bed to the opposite edge, including the stepped yard boundary.
// A row stops at the first tail drain it reaches, never in the next field.
function tailZ(c,x,z){
  const u=across(x,z),poly=fields[c.id-1].poly;
  let end=-Infinity;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[j],b=poly[i],v=across(...a),w=across(...b);
    if((v>u)===(w>u))continue;
    const hit=divide(a[1],b[1],(u-v)/(w-v));
    if(hit<z)end=Math.max(end,hit);
  }
  return Math.min(z,end+2.6);
}

export function createWater(){
  const sources=[1,1];
  const runs=heads.map((c,key)=>{
    const rows=cottonHeads.includes(c)?siphonRows(c):[];
    const ends=rows.map(([x,z])=>tailZ(c,x,z));
    const n=rows.length;
    return {c,id:c.id,key,gate:0,level:0,rate:0,tail:0,gateAt:gatePosition(c),
      rows,ends,first:n?Math.round(across(...rows[0])):0,
      on:new Uint8Array(n),wet:new Float32Array(n),count:0,running:false,through:0};
  });
  const byField=fields.map(f=>runs.filter(r=>r.id===f.id));
  const runFor=id=>byField[id-1]?.[0];
  const byHead=new Map(runs.map(r=>[r.c,r]));
  let revision=0,change=0,elapsed=0;
  function level(c){
    if(c.kind==='supply')return sources[feedFor(c.id)];
    return (c.kind==='head'?byHead.get(c).level:runFor(c.id).tail);
  }
  // Two independent supplies. Spare capacity goes to the other open
  // gates when a farmer throttles or shuts a branch.
  function distribute(){
    const load=[0,0];
    for(const r of runs)load[feedFor(r.id)]+=r.gate/2;
    for(const r of runs){
      const f=feedFor(r.id);
      r.rate=sources[f]*r.gate/Math.max(2,load[f]);
      r.running=canPrime(r) && r.count>0;
    }
  }
  // Commands are absolute, so a repeated request cannot undo a change.
  function apply(op){
    if(!Array.isArray(op))return false;
    const [kind,k,a,b,value]=op;
    if(!Number.isSafeInteger(k))return false;
    if(kind==='supply' && bit(k) && bit(a))sources[k]=a;
    else if(kind==='gate' && runs[k] && (bit(a)||a===2))runs[k].gate=a;
    // A hand start needs water at the instant of release, including when
    // the host receives a delayed guest command after a gate was closed.
    else if(kind==='prime'){
      const r=runFor(k);
      if(!r || !canPrime(r) || !Number.isInteger(a) || r.on[a]!==0)return false;
      r.on[a]=1;r.count++;
    }else if(kind==='rows'){
      const r=runFor(k);
      if(!r||!bit(value)||!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||
          a<0||b<1||a+b>r.on.length)return false;
      r.on.fill(value,a,a+b);
      r.count=r.on.reduce((sum,n)=>sum+n,0);
    }else return false;
    distribute();revision++;change++;
    return true;
  }
  // Simulated seconds are deliberately shorter than farm watering times.
  // The wet soil recedes more slowly than the moving water when cut off.
  function step(dt){
    elapsed+=dt;
    if(elapsed<.1)return;
    dt=elapsed;elapsed=0;
    let moved=false;
    for(const r of runs){
      const full=r.rate>0?Math.min(1,.22+.78*r.rate):0;
      const old=r.level;
      r.level=old<full?Math.min(full,old+dt*r.rate*.44):Math.max(full,old-dt*.26);
      if(r.level!==old)moved=true;
      const started=r.running;
      r.running=canPrime(r) && r.count>0;
      if(started!==r.running)change++;
      let through=0;
      const distance=dt*17*Math.min(r.level,r.rate)/(1+r.count*.001);
      for(let i=0;i<r.wet.length;i++){
        const before=r.wet[i];
        if(r.running && r.on[i]){
          r.wet[i]=Math.min(1,before+distance/Math.max(1,r.rows[i][1]-r.ends[i]));
          if(r.wet[i]===1)through++;
        }else if(before)r.wet[i]=Math.max(0,before-dt/90);
        if(before!==r.wet[i])moved=true;
      }
      r.through=through;
      const runoff=through?Math.min(1,.32+through/180):0;
      const tail=r.tail;
      r.tail=tail<runoff?Math.min(runoff,tail+dt*.4):Math.max(runoff,tail-dt*.15);
      if(tail!==r.tail)moved=true;
    }
    if(moved)revision++;
  }
  // One byte per furrow. Keep the start/stop bit separate from the wet
  // front, so shutting a siphon doesn't instantly erase worked rows.
  function snapshot(){
    return [1,...sources,...runs.map(r=>[r.gate,Math.round(255*r.level),Math.round(255*r.tail),
      packBits(r.on.map((on,i)=>128*on+Math.round(127*r.wet[i])))])];
  }
  function restore(data){
    if(!Array.isArray(data)||data.length!==runs.length+3||data[0]!==1||!bit(data[1])||!bit(data[2]))return false;
    const bytes=[];
    for(const r of runs){
      const a=data[r.key+3];
      if(!Array.isArray(a)||a.length!==4||!byte(a[0])||a[0]>2||!byte(a[1])||!byte(a[2]))return false;
      const v=readBits(a[3],r.on.length);
      if(!v)return false;
      bytes.push(v);
    }
    sources[0]=data[1];sources[1]=data[2];
    for(const r of runs){
      const [gate,h,tail]=data[r.key+3];
      r.gate=gate;r.level=h/255;r.tail=tail/255;r.count=0;r.through=0;
      bytes[r.key].forEach((v,i)=>{
        r.on[i]=v>>7;r.count+=r.on[i];r.wet[i]=(v&127)/127;
        if(r.on[i]&&r.wet[i]===1)r.through++;
      });
    }
    elapsed=0;distribute();revision++;change++;
    return true;
  }
  function nearby(x,z){
    let best=null,dist=4.5;
    for(const r of runs){
      const d=Math.hypot(x-r.gateAt[0],z-r.gateAt[1]);
      if(d<dist){best={r,row:-1};dist=d;}
      if(!r.rows.length)continue;
      const i=Math.round(across(x,z))-r.first;
      if(i<0||i>=r.rows.length)continue;
      const [a,b]=r.rows[i],s=Math.hypot(x-a+1.6*sin,z-b+1.6*cos);
      if(s<dist){best={r,row:i};dist=s;}
    }
    return best;
  }
  return {sources,runs,byField,runFor,level,apply,step,snapshot,restore,nearby,
    get revision(){return revision;},get change(){return change;}};
}
