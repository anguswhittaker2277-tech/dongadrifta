import * as THREE from 'three';
import { TOWN, lines, roadSurface, roadAccess, approachRise, onForecourt } from '../warren-road.mjs?v=2';
import { ribbon, runs } from './ground.mjs?v=2';
import { frame } from './kit.mjs?v=2';
import { areas, streams, rails } from './streets.mjs';

const PI=Math.PI, xy=(u,v)=>[.6*u-.8*v,.8*u+.6*v];
// Trees read off the shire plan, in street metres: [v or u, side, positions].
const PLANTED=[
  ['v',94,[-201,-177,-151,-124,-100,-81,-59.5,-46,-33,-20.7,23,37.5,58.8,72.4,88,123.7,157,180.6,206.8]],
  ['v',-125.7,[-160,-152.5,-145,-137,-79.5,-50,-36.5,37,103,124,146,166,174,200]],
  ['v',-149.9,[-221,-170,-133.5,-123.5,-113,-103,-74.5,-51,81,103,124,146,170,191]],
  ['u',-242.9,[-141.5,-127.6,-115.7,-70,-40.7,51.4,65,83]], ['u',-219,[38.5,55.6,83]],
  ['u',-12.4,[-114.7,-95.3,21,34,49,80]], ['u',11.6,[-114,-95.6,24,33.6,48,80]],
  ['u',220.7,[28.8,44,58.8,79.8,-40,-56]], ['u',244,[43,57.8,74.3,-44,-60]]
];
const inTown=([x,z])=>{ const u=.6*x+.8*z,v=-.8*x+.6*z; return u>-262 && u<341 && v>-153 && v<109; };

// Everything between the kerb and the fence, and the country beyond it.
export function makeVerges({cellOf,paint,solid,scenery,houses,gaps,random,rise}) {
  const {tree,bush,parked,pools,pick}=scenery, wires=[];
  const free=(x,z,gap=1.2)=>houses.clear(x,z,gap);
  const open=(x,z)=>roadAccess(TOWN.x+x,TOWN.z+z) && !roadSurface(TOWN.x+x,TOWN.z+z) && !onForecourt(x,z) && !approachRise(TOWN.x+x,TOWN.z+z);
  // Walk along one side of a line, `off` metres out from the seal.
  function walk(line,side,off,start,step,draw,margin=0) {
    for (const {points,half} of runs(line,side,gaps.get(line)||[],margin)) {
      let d=0,next=start;
      for (let i=1;i<points.length;i++) {
        const [x,z]=points[i-1],[u,v]=points[i], l=Math.hypot(u-x,v-z), dx=(u-x)/l,dz=(v-z)/l;
        while (next<d+l-1) { const s=(next-d)/l, k=side*(half[i-1]+(half[i]-half[i-1])*s+off); draw(x+(u-x)*s+dz*k,z+(v-z)*s-dx*k,Math.atan2(dx,dz)); next+=typeof step==='function'?step():step; }
        d+=l;
      }
    }
  }

  // Parks, water and the railway, under everything else.
  function country() {
    const {flat}=paint;
    const tint={residential:0xa9a26b,industrial:0xb09a7c,park:0x89a94f,pitch:0x8fae55,wetland:0x74845a,recreation_ground:0x9c9c5f,golf_course:0x8aa057,cemetery:0x98985f,water:0x7c8f7a,sports_centre:0x8fa65a,playground:0xc9a878};
    // The town's own outline covers everything, so parks have to follow it.
    for (const first of [true,false]) for (const [type,,p] of areas) if (tint[type] && (type==='residential')===first) flat(p,type==='water'?'water':type==='industrial'?'dirt':'grass',tint[type],{low:true});
    for (const [w,p] of streams) ribbon(flat,p,w/2+(w>20?11:3),'grass',0x7d8a52,{low:true});
    for (const [w,p] of streams) ribbon(flat,p,w/2+(w>20?3.4:1),'dirt',0x8d7a5f,{low:true});
    for (const [w,p] of streams) { ribbon(flat,p,w/2+.5,'dirt',0x5d5342,{low:true}); ribbon(flat,p,w/2,'water',0x7c8f78,{low:true}); }
    for (const line of rails) { ribbon(flat,line,2.1,'dirt',0x9a8468,{low:true}); for (const s of [-.72,.72]) ribbon(flat,line,line.map(()=>s+.05),'plain',0x6f5a4c,{low:true,from:line.map(()=>s-.05)}); }
  }

  function planting() {
    for (const [axis,at,list] of PLANTED) for (const p of list) { const [x,z]=axis==='v'?xy(p,at):xy(at,p); if (free(x,z,.6)) tree(random()<.8?'shade':'round',x,z,.72+random()*.36,{hard:true}); }
    // Each street keeps mostly to one kind of tree.
    for (const line of lines) {
      if (!line.kerb || line.bridge || line.name==='Cobb Street') continue;
      let k=0; for (const c of line.name) k=k*31+c.charCodeAt(0)>>>0;
      const kinds=[['shade','shade','round'],['shade','round','round'],['shade','shade','gum'],['round','bushy','shade'],['jacaranda','shade','round']][k%5];
      for (const side of [1,-1]) walk(line,side,2.7,7+random()*12,()=>13+random()*19,(x,z)=>{
        if ((inTown([x,z]) && Math.abs(-.8*x+.6*z)<152) || !free(x,z,1.4)) return;
        const kind=pick(kinds), purple=kind==='jacaranda';
        tree(purple?'shade':kind,x,z,kind==='gum'?.5+random()*.25:kind==='round'?.8+random()*.5:.62+random()*.42,{hard:true,tint:purple?pick([0xc6a2ff,0xb794ff,0xd4b4ff]):null});
      });
    }
  }

  // Behind the shops: utes and wagons, a few trees, the odd shipping container.
  function yards() {
    const taken=[], room=(x,z,r)=>taken.every(([a,b,q])=>Math.hypot(a-x,b-z)>q+r) && taken.push([x,z,r]);
    // Both sides have to clear the lanes and walls as well as the middle.
    const fits=(x,z,turn,gap,wide)=>[-wide,0,wide].every(s=>houses.fits(x+s*Math.sin(turn),z+s*Math.cos(turn),turn,gap,houses.beside(x,z)));
    for (const [u0,u1,v0,v1] of [[-214,-14,-59,-37],[14,216,-59,-37],[-214,-14,37,91],[14,216,37,91]]) for (let i=(u1-u0)*(v1-v0)/130|0;i>0;i--) {
      const [x,z]=xy(u0+random()*(u1-u0),v0+random()*(v1-v0)), kind=random(), turn=TOWN.yaw+pick([0,PI/2,PI,-PI/2])+(random()-.5)*.12;
      if (kind<.5) { if (free(x,z,2.2) && fits(x,z,0,.5,1) && room(x,z,3.2)) tree(pick(['bushy','shade','gum','round']),x,z,.5+random()*.45,{hard:true}); }
      else if (kind<.85) { if (fits(x,z,turn,1.3,1.5) && room(x,z,3.4)) parked(x,z,turn); }
      else if (fits(x,z,turn,1.8,1.8) && room(x,z,4)) {
        const f=frame(cellOf(x,z),x,z,turn), colour=pick([0x8a4a36,0x3f5f7a,0x5f7564,0xb9b4a6]);
        f.box(-3.03,3.03,0,2.6,-1.22,1.22,'ribbed',colour,'flrbt'); for (const t of [-.55,-.2,.2,.55]) f.box(3.03,3.08,.1,2.5,t-.025,t+.025,'plain',0xc9c6bc,'frb');
        solid(x,1.5,z,6.1,2.6,2.44,turn); cellOf(x,z).shade.skirt([[-3.03,-1.22],[3.03,-1.22],[3.03,1.22],[-3.03,1.22]].map(([a,t])=>{ const [p,,q]=f.at(a,0,t); return [p,q]; }),.24,1.1,.5);
      }
    }
  }

  // Timber poles with cross-arms and wires. Every other one has a street light.
  function power() {
    const pole=(x,z,yaw,lit,side)=>{
      const f=frame(cellOf(x,z),x,z,yaw,.2+rise(x,z)), wood=0x8b7663, h=9.4;
      f.drum(0,0,0,h,.16,.11,6,'bark',wood); for (const y of [h-.45,h-1.35]) f.box(-1.15,1.15,y-.06,y+.06,-.07,.07,'plain',0x75634f,'flrbtu');
      if (lit) { f.bar([0,7.2,0],[side*2.1,7.75,0],.035,0x9da3a3); const g=f.sub(side*2.35,0,0,7.7); g.box(-.34,.34,0,.13,-.12,.12,'plain',0xb9bebd,'flrbt'); g.under(-.3,.3,-.1,.1,-.005,'lamp',0xffffff,{glow:1,fit:true}); const [a,,b]=f.at(side*2.4,0,0); pools.push([a,.2+rise(a,b),b,8]); }
      solid(x,2.2,z,.3,4,.3,yaw); cellOf(x,z).shade.disc(x,.232+rise(x,z),z,.7,.7,0,.5,6);
      return [[-1.05,h-.4],[1.05,h-.4],[-1.05,h-1.3],[1.05,h-1.3]].map(([a,y])=>f.at(a,y,0));
    };
    for (const line of lines) {
      const country=!line.kerb && line.half[0]>4 && !line.kind;
      if (line.bridge || (!line.kerb && !country) || line.name==='Dubbo Street' && line.plan) continue;
      const side=line.name.length%2?1:-1; let last=null,n=0;
      walk(line,side,country?9:1.5,country?20:12,country?66:41,(x,z,yaw)=>{
        if (Math.hypot(x,z)>(country?2900:1000) || !open(x,z) || !free(x,z,.3) || (line.plan && Math.abs(-.8*x+.6*z)<70 && /Burton/.test(line.name))) { last=null; return; }
        const top=pole(x,z,yaw,!country && n++%2===0,-side);
        if (last && Math.hypot(last[0][0]-top[0][0],last[0][2]-top[0][2])<84) top.forEach((p,i)=>{ let a=last[i]; for (let k=1;k<=5;k++) { const s=k/5, b=[a0(i,0,s,p),0,a0(i,2,s,p)]; b[1]=last[i][1]+(p[1]-last[i][1])*s-(country?1.5:.9)*4*s*(1-s); wires.push(...a,...b); a=b; } });
        last=top;
        function a0(i,k,s,p) { return last[i][k]+(p[k]-last[i][k])*s; }
      },-8);
    }
  }

  // River gums on both banks, thickest behind the town, and reeds at the edge.
  function river() {
    for (const [w,p] of streams) {
      if (w<20) continue;
      let d=0,next=0;
      for (let i=1;i<p.length;i++) {
        const [x,z]=p[i-1],[u,v]=p[i], l=Math.hypot(u-x,v-z); if (l<.01) continue;
        while (next<d+l) {
          const s=(next-d)/l, cx=x+(u-x)*s,cz=z+(v-z)*s, near=Math.hypot(cx,cz)<1300;
          for (const side of [-1,1]) for (let j=0;j<(near?2:1);j++) {
            const k=side*(w/2+3+random()**1.6*(near?34:22)), a=cx+(v-z)/l*k+(random()-.5)*7,b=cz-(u-x)/l*k+(random()-.5)*7;
            if (open(a,b) && free(a,b,2)) tree('gum',a,b,.7+random()*.75);
            if (near && random()<.6) { const e=side*(w/2+.6+random()*1.8), g=cx+(v-z)/l*e,h=cz-(u-x)/l*e; bush(g,h,1.3+random(),'tuft',pick([0x9aa05c,0xb0a36a,0x85924f]),{y:.2}); }
          }
          next+=near?11+random()*7:24+random()*22;
        }
        d+=l;
      }
    }
    // The bush between the shops and the river.
    for (let i=0;i<150;i++) { const [x,z]=xy(208+random()*128,-165+random()*118); if (open(x,z) && free(x,z,2.4)) { tree(random()<.8?'gum':'bushy',x,z,.75+random()*.6); if (i%3===0) bush(x+2,z+1,1.2+random(),'tuft',0xa9a066); } }
  }

  // Scattered trees in the parks, stands of gums and dry grass along the roads.
  function paddocks() {
    for (const [type,,p] of areas) {
      if (!['park','golf_course','cemetery','sports_centre'].includes(type)) continue;
      const xs=p.map(q=>q[0]),zs=p.map(q=>q[1]), x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs), n=Math.min(130,(x1-x0)*(z1-z0)/(type==='park'?620:1500)|0);
      for (let i=0;i<n;i++) { const x=x0+random()*(x1-x0),z=z0+random()*(z1-z0); if (houses.inside(p,x,z) && open(x,z) && free(x,z,2.5) && !court(x,z)) tree(random()<.6?'gum':random()<.6?'shade':'bushy',x,z,.65+random()*.55); }
    }
    for (const line of lines) {
      if (line.kerb || line.bridge || line.kind===2 || line.half[0]<3.5) continue;
      const main=line.half[0]>4;
      for (const side of [1,-1]) {
        walk(line,side,main?14:9,15+random()*25,()=>main?30+random()*62:44+random()*90,(x,z)=>{
          if (Math.hypot(x,z)>3300) return;
          for (let j=0;j<2+random()*3;j++) { const a=x+(random()-.5)*26,b=z+(random()-.5)*26; if (open(a,b) && free(a,b,2.5) && clearOf(a,b,main?6:3)) tree('gum',a,b,.55+random()*.6); }
        });
        if (main) {
          walk(line,side,1.6,8,5.5,(x,z)=>{ if (Math.hypot(x,z)<2300 && random()<.8 && open(x,z)) bush(x+random()-.5,z+random()-.5,.6+random()*.8,'tuft',pick([0xc9b67c,0xb7a468,0xa39a5c]),{squash:.7}); });
          walk(line,side,1.15,30,62,(x,z,yaw)=>{ if (!open(x,z)) return; const f=frame(cellOf(x,z),x,z,yaw,.2+rise(x,z)); f.box(-.055,.055,0,1,-.03,.03,'plain',0xf3f2ec,'flrbt'); f.front(-.045,.045,.74,.88,.036,'plain',side>0?0xc8281e:0xe6e8e6); f.back(-.045,.045,.74,.88,-.036,'plain',side>0?0xe6e8e6:0xc8281e); });
        }
      }
    }
  }
  const pitches=areas.filter(([t])=>t==='pitch'||t==='swimming_pool').map(a=>a[2]), court=(x,z)=>pitches.some(p=>houses.inside(p,x,z));
  // Keep the trunks of roadside trees off the shoulder.
  const clearOf=(x,z,gap)=>[[gap,0],[-gap,0],[0,gap],[0,-gap]].every(([a,b])=>!roadSurface(TOWN.x+x+a,TOWN.z+z+b));

  function finish(group) {
    if (!wires.length) return null;
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(wires,3));
    const mesh=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0x2c2e30,transparent:true,opacity:.62}));
    group.add(mesh); return mesh;
  }
  return {country,planting,yards,power,river,paddocks,finish};
}
