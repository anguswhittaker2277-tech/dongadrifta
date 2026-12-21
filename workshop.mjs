import * as THREE from 'three';

// Local metres. Centre the hoist on the second 6.26 m opening.
export const bay = {u:-6.26,v:-2.3,halfWidth:2.4,halfLength:3.9};
export const layout = {
  engine:[-11.95,-6.6], crane:[-9.95,-6.3],
  project:[-12.58,11.15], water:[-11.45,7.65],
  pallets:[[-13.65,5.8,3],[-13.65,7.65,2],[-11.45,5.8,4]]
};
const cream='#ffedc8', gold='#ffbb35', teal='#123c44', ink='#101f29';

function paint(w,h,draw) {
  const c=document.createElement('canvas');
  c.width=w; c.height=h;
  draw(c.getContext('2d'));
  const map=new THREE.CanvasTexture(c);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}

function type(g,str,x,y,size,color,width,italic=false) {
  g.fillStyle=color;
  g.textAlign='center';
  g.textBaseline='middle';
  g.font=(italic?'italic ':'')+'900 '+size+'px sans-serif';
  g.fillText(str,x,y,width);
}

// Use the existing terrain-following shed mesh, including the apron.
// Bake the pools of light, tyre wear and contact shadows once.
export function workshopSlab(eu,ev) {
  const map=paint(1536,1536,g=>{
    let seed=724;
    const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const px=768/eu, pz=768/ev;
    g.translate(768,768);
    g.fillStyle='#9c9a91'; g.fillRect(-768,-768,1536,1536);
    const rect=(x,z,w,h,colour)=>{
      g.fillStyle=colour; g.fillRect(x*px,z*pz,w*px,h*pz);
    };
    function pool(x,z,w,h,colour) {
      g.save(); g.translate(x*px,z*pz); g.scale(w*px,h*pz);
      const v=g.createRadialGradient(0,0,.1,0,0,1);
      v.addColorStop(0,colour); v.addColorStop(1,colour.slice(0,7)+'00');
      g.fillStyle=v; g.fillRect(-1,-1,2,2); g.restore();
    }
    for (let i=0;i<350;i++)
      pool(rand()*33-16.5,rand()*34-17,.2+rand()*2,.2+rand()*2,i%2?'#40332713':'#fff7dd12');
    for (const u of [-10,0,10]) for (const v of [-12,-4,9]) pool(u,v,8,7,'#fff7d960');
    for (const u of [-15.5,15.5]) pool(u,-9,2.6,23,'#071218b0');
    pool(0,-16,33,3,'#071218d0');
    for (const [u,v,w,d] of [[-5,-15,6,1.5],[-12.4,-15,2,1.2],[-10,-15,1.4,.9],[-14.7,-10,1.6,6],
      [-9.2,-10.4,2.4,1.4],[...layout.engine,1,.7],[...layout.crane,1,1.3],[0,-8,1.45,1.4],[4.8,-15.2,2,.9],
      [8,-11,2.4,1.3],[11.4,-10,1.2,2],[13,-15,2.4,1.1],[14.8,-6.7,1,2],[9.2,9.6,3.2,1.8],
      [8.6,-15.25,2,.9],[-14.78,-4.55,1,1.85],[-12.5,6.7,3.6,3.25],[...layout.project,3.35,1.75]]) pool(u,v,w,d,'#0f1a20ad');
    for (let i=-4;i<=4;i++) {
      rect(i*4,-17,.03,34,'#363b3e90'); rect(i*4+.03,-17,.02,34,'#ece9d980');
      rect(-17,i*4,34,.03,'#383e4290'); rect(-17,i*4+.03,34,.02,'#ece9d980');
    }
    const yellow='#ffd052d9', white='#fff5dacc';
    const {u,v,halfWidth:w,halfLength:d}=bay;
    rect(u-w,v-d,2*w,2*d,'#233f4f48');
    // The stop line and approach share their edges with the actual posts.
    for (let i=0;i<32;i++) rect(u-w+i*w/16,v-d+.06,w/16,.29,i%2?ink:yellow);
    for (const s of [-1,1]) {
      for (let z=v+d+.38;z<16;z+=1.38) rect(u+s*w-.04,z,.08,.84,white);
      rect(u+s*w-.05,v-d,.1,d*2,yellow);
      rect(u-w,v+s*d-.05,w*2,.1,yellow);
      pool(u+s*w,v,.9,1.8,'#15212ad9');
      for (let i=0;i<30;i++) rect(1.05*s,-9+i*.84,.08,.47,yellow);
      for (let i=0;i<110;i++) rect(u+s*.85+rand()*.24-.12,v+rand()*16-2,.055,.5+rand()*2,'#27241f12');
      for (let i=0;i<4;i++) {
        g.strokeStyle=white; g.lineWidth=6; g.beginPath();
        g.moveTo(u*px, (4.65+3.35*i)*pz); g.lineTo((u+.72*s)*px,(5.1+3.35*i)*pz); g.stroke();
      }
    }
    for (const [x,z,str,size] of [[u,2.55,'SERVICE',34],[0,1.5,'KEEP',27],[0,2.15,'CLEAR',25]]) {
      type(g,str,x*px,z*pz,size,white,155);
    }
    for (let i=0;i<200;i++) {
      const a=rand()*6.28, r=rand()**2;
      pool(u+Math.sin(a)*r,v-1+Math.cos(a)*r,rand()*.11+.02,rand()*.12+.02,'#3823195e');
    }
    // Break up both the paint and concrete without a separate detail map.
    const image=g.getImageData(0,0,1536,1536), data=image.data;
    for (let i=0;i<data.length;i+=4) {
      const grain=(rand()-.5)*27-(rand()<.026?42:0);
      data[i]+=grain; data[i+1]+=grain; data[i+2]+=grain;
    }
    g.putImageData(image,0,0);
  });
  return new THREE.MeshLambertMaterial({map,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
}

function enamel(g) {
  g.fillStyle=teal; g.fillRect(0,0,1024,256);
  g.strokeStyle=cream; g.lineWidth=4; g.strokeRect(9,9,1006,238);
  // Sunrise behind the windpump, with two outriggers and the tail vane.
  g.fillStyle=gold; g.beginPath(); g.arc(135,129,96,0,Math.PI*2); g.fill();
  g.save(); g.translate(119,99); g.strokeStyle=teal; g.lineWidth=8;
  for (const d of [-1,1]) {
    g.beginPath(); g.moveTo(0,0); g.lineTo(d*31,117); g.stroke();
    g.beginPath(); g.moveTo(-d*15,65); g.lineTo(d*25,100); g.stroke();
  }
  g.fillStyle=teal; g.fillRect(0,-3,78,7); g.fillRect(69,-13,27,26);
  for (let i=0;i<14;i++) {
    g.rotate(Math.PI/7); g.beginPath(); g.moveTo(0,-8); g.lineTo(0,-55); g.lineTo(18,-52); g.fill();
  }
  g.restore();
  type(g,"MATT'S",625,105,176,cream,665,true);
  type(g,'W O R K S H O P',618,202,47,gold,655);
  for (const x of [24,1000]) for (const y of [24,232]) {
    g.fillStyle=ink; g.beginPath(); g.arc(x,y,8,0,Math.PI*2); g.fill();
    g.fillStyle='#abb3b0'; g.beginPath(); g.arc(x,y-2,6,0,Math.PI*2); g.fill();
  }
}

function drawing(g) {
  g.fillStyle='#123354'; g.fillRect(0,0,768,384);
  g.fillStyle='#8ee4ff37';
  for (let i=0;i<768;i+=24) {g.fillRect(i,0,1,384);g.fillRect(0,i,768,1);}
  g.strokeStyle='#e2fffc'; g.lineWidth=3; g.strokeRect(12,12,744,360);
  type(g,'WINGFIELD    /    FLIGHT TEST',313,55,35,cream,570);
  type(g,'WF-01',661,337,32,gold,140);
  type(g,'FIN JIG     •     4 × 90°',210,335,24,cream,400);
  g.strokeRect(15,302,738,1); g.strokeRect(563,304,1,64);
  const line=coords=>{g.beginPath();for (const [x,y] of coords) g.lineTo(x,y);g.stroke();};
  for (const s of [-1,1]) {
    line([[40,180],[130,180+s*32],[470,180+s*32],[470,180],[40,180]]);
    line([[351,180+s*32],[461,180+s*82],[485,180+s*82],[456,180+s*32]]);
    for (const x of [130,162,345,424,447]) line([[x,180],[x,180+s*32]]);
  }
  for (const r of [19,41,91]) {g.beginPath();g.arc(625,178,r,0,Math.PI*2);g.stroke();}
  g.setLineDash([9,5]); line([[520,178],[730,178]]); line([[625,70],[625,285]]);
}

// All the hardware is static. Box, cylinder and pipe meshes stay direct
// children of the workshop, so the game's weldKids can batch by material.
export function fitWorkshop({root,box,cyl,solid,M,fy}) {
  const sheet=(w,h,draw)=>{
    const map=paint(w,h,draw);
    return new THREE.MeshLambertMaterial({map,emissiveMap:map,emissive:0x757575});
  };
  function panel(material,w,h,u,y,v,angle=0) {
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),material);
    mesh.position.set(u,y,v); mesh.rotation.y=angle; root.add(mesh);
    return mesh;
  }
  function ring(x,y,z,r,t,m) {
    const mesh=new THREE.Mesh(new THREE.TorusGeometry(r,t,6,20),m);
    mesh.position.set(x,y,z); root.add(mesh);
    return mesh;
  }
  fitStorage({box,cyl,solid,M,fy,panel,sheet,ring});
  fitLeanTo({box,cyl,solid,M,fy,ring});
  const petrol=new THREE.MeshLambertMaterial({color:0x145564});
  const back=fy(0,-15);
  // Steel kick plates, air line and frames along the corrugated walls.
  for (const [h,y,m] of [[1.1,.55,petrol],[.09,1.2,M.yellow],[.09,2.84,M.dark]]) {
    box(31,h,.08,m,0,back+y,-16.1);
    for (const d of [-1,1]) box(.08,h,18.4,m,d*15.55,back+y,-6.9);
  }
  for (const u of [-15.5,-9.39,-3.13,3.13,9.39,15.5]) {
    box(.13,6.15,.15,M.dark,u,back+3.075,-16);
  }
  const badge=sheet(1024,256,enamel);
  for (const [x,y,z,w] of [[-5,back+4.25,-15.8,8],[0,fy(0,2)+6.84,2.67,8.4]]) {
    box(w+.1,w/4+.1,.1,M.dark,x,y,z);
    panel(badge,w,w/4,x,y,z+.055);
  }
  panel(sheet(768,384,drawing),4.6,2.3,8.5,back+4.23,-15.83);
  const binTag=(number,title)=>sheet(640,128,g=>{
    g.fillStyle=ink; g.fillRect(0,0,640,128);
    g.fillStyle=gold; g.fillRect(0,0,145,128);
    type(g,number,72,67,94,ink,122,true);
    type(g,title,390,68,74,cream,445,true);
  });
  panel(binTag('02','STORES'),4.8,.96,-15.39,back+3.74,-10.3,Math.PI/2);
  panel(binTag('03','FABRICATION'),5,1,15.39,back+3.98,-10,-Math.PI/2);
  panel(binTag('04','MACHINING'),5,1,-12.3,back+3.7,-15.8);

  // A lighted tool wall with punched steel, drawer banks, bin lips and
  // labels. Keep the desktop clear for the belt and mission parts.
  const f=fy(-5,-15.2);
  const peg=sheet(1536,240,g=>{
    const c=g.createLinearGradient(0,0,0,240);
    c.addColorStop(0,'#ffefcd'); c.addColorStop(.4,'#989a8e'); c.addColorStop(1,'#465a5f');
    g.fillStyle=c; g.fillRect(0,0,1536,240);
    g.fillStyle='#192632b5';
    for (let y=5;y<240;y+=10) for (let x=5;x<1536;x+=10) g.fillRect(x,y,3,3);
    for (let x=0;x<1536;x+=384) g.fillRect(x,0,4,240);
  });
  panel(peg,7.99,1.19,-5,f+1.78,-15.613);
  for (const x of [-8,-6,-4,-2]) {
    box(1.98,.13,.35,petrol,x,f+2.47,-15.5);
    box(1.82,.045,.07,M.fluoro,x,f+2.41,-15.3);
  }
  for (let i=0;i<9;i++) {
    const x=-8.6+i*.12;
    ring(x,f+2.12,-15.59,.023+i*.001,.008,M.chrome);
    ring(x,f+1.98-i*.024,-15.59,.018,.007,M.chrome);
    cyl(.012,.012,.06,M.dark,x,f+2.13,-15.58,8).rotation.x=Math.PI/2;
  }
  for (const x of [-8,-5.98,-4.02,-2]) {
    box(1.82,.59,.64,M.dark,x,f+.56,-15.16);
    for (const d of [-1,1]) for (let i=0;i<4;i++) {
      const a=x+d*.45, y=f+.35+i*.14;
      box(.88,.128,.04,M.red,a,y,-14.825);
      box(.81,.022,.047,M.chrome,a,y+.039,-14.796);
      box(.13,.04,.01,M.cream,a-.28,y-.014,-14.80);
    }
  }
  for (const x of [-8.14,-3.63]) {
    const base=x<-5?1.26:1.76;
    for (let j=0;j<2;j++) {
      const y=f+base+j*.18;
      box(1.45,.026,.19,M.dark,x,y,-15.53);
      for (let i=0;i<7;i++) {
        const a=x-.6+i*.2;
        box(.18,.14,.16,[M.yellow,M.red,M.blue][(j+Math.floor(i/3))%3],a,y+.08,-15.52);
        box(.165,.044,.008,M.black,a,y+.123,-15.434);
        box(.105,.04,.01,M.cream,a,y+.047,-15.433);
      }
    }
  }
  for (const x of [-10.35,-11.56]) {
    box(.2,.15,.38,M.dark,x,back+2.15,-15.85);
    for (let k=0;k<5;k++) ring(x,back+1.84,-15.84+.038*k,.32,.023,x<-11?M.orange:M.black);
    box(.038,.57,.038,M.dark,x+.32,back+1.59,-15.66);
    box(.06,.16,.06,M.chrome,x+.32,back+1.27,-15.66);
  }

  // Machine tools and the fume extractor, well above the fin jig camera.
  const lathe=fy(4.8,-15.2);
  for (const x of [3.6,4.4,5.2,6]) {
    box(.79,.78,.41,petrol,x,lathe+2.28,-15.77);
    box(.73,.71,.03,M.green,x,lathe+2.28,-15.55);
    box(.21,.036,.045,M.chrome,x,lathe+1.99,-15.52);
    for (let i=0;i<3;i++) box(.3,.023,.02,M.dark,x,lathe+2.54-i*.045,-15.53);
  }
  box(2.9,.05,.09,M.fluoro,4.8,lathe+1.86,-15.53);
  box(2.25,.08,.14,M.dark,4.8,lathe+.7,-15.02);
  for (const x of [4.91,5.61]) {
    ring(x,lathe+1.03,-14.93,.112,.015,M.chrome);
    box(.21,.026,.032,M.chrome,x,lathe+1.03,-14.93).rotation.z=.54;
    cyl(.023,.023,.095,M.black,x+.096,lathe+1.09,-14.89).rotation.x=Math.PI/2;
  }
  const safety=sheet(512,192,g=>{
    g.fillStyle=gold; g.fillRect(0,0,512,192);
    g.lineWidth=6; g.strokeStyle=ink; g.strokeRect(10,10,492,172);
    type(g,'MIND THE SWARF',256,73,55,ink,450);
    type(g,'EYE PROTECTION REQUIRED',256,133,27,ink,450);
  });
  panel(safety,2.2,.825,4.43,back+3.86,-15.83);
  const weld=fy(8,-11);
  cyl(.145,.145,4.42,M.grey,8,weld+5.23,-11,16);
  for (let i=0;i<8;i++) cyl(.16,.16,.065,M.dark,8,weld+3.14+i*.145,-11,16);
  cyl(.21,.59,.38,petrol,8,weld+2.87,-11,16);
  cyl(.59,.59,.065,M.yellow,8,weld+2.65,-11,16);
  cyl(.555,.555,.04,M.dark,8,weld+2.595,-11,16);
  ring(8,weld+2.57,-11,.455,.024,M.fluoro).rotation.x=Math.PI/2;
  box(.41,.29,.022,M.dark,9.55,weld+.63,-11.38);
  for (let i=0;i<4;i++) box(.27,.017,.018,M.grey,9.55,weld+.55+i*.04,-11.36);
  for (const x of [9.49,9.61]) cyl(.041,.041,.04,M.red,x,weld+.72,-11.35).rotation.x=Math.PI/2;
  for (let i=0;i<3;i++) ring(8.62,weld+.58,-10.47+i*.032,.212,.018,M.rubber);
  for (const d of [-1,1]) {
    box(.23,.14,.4,M.blue,7.4+d*.16,weld+.29,-10.81);
    box(.18,.07,.025,M.cream,7.4+d*.16,weld+.3,-10.6);
  }
  // The rebuild on the engine stand. Rocker covers, exhaust primaries
  // into collectors and a round air cleaner with a chrome lid.
  const [stand,ez]=layout.engine, ey=fy(stand,ez), ex=stand+.38;
  for (const d of [-1,1]) {
    box(.64,.15,.2,M.red,ex,ey+1.19,ez+d*.178).rotation.x=d*.32;
    for (const offset of [-.04,0,.04]) box(.54,.018,.012,M.chrome,ex,ey+1.267-offset*d*.32,ez+d*.19+offset);
    for (let i=0;i<4;i++) {
      const x=ex-.23+.15*i;
      cyl(.033,.033,.28,M.steel,x,ey+.885,ez+d*.285,8).rotation.x=-d*.43;
    }
    cyl(.058,.058,.6,M.dark,ex,ey+.76,ez+d*.34).rotation.z=Math.PI/2;
  }
  cyl(.12,.11,.18,M.steel,ex,ey+1.24,ez);
  cyl(.204,.204,.09,M.cream,ex,ey+1.36,ez,24);
  for (const h of [1.31,1.41]) cyl(.22,.22,.018,M.chrome,ex,ey+h,ez,24);
  for (const r of [.15,.105]) ring(ex+.32,ey+.84,ez,r,.022,M.black).rotation.y=Math.PI/2;

  // Two-post service hoist, parked with the arms folded out of the lane.
  const {u,v,halfWidth:w}=bay, y=fy(u,v);
  const hazard=sheet(256,64,g=>{
    g.fillStyle=gold; g.fillRect(0,0,256,64); g.fillStyle=ink;
    g.transform(1,0,-.65,1,0,0);
    for (let x=0;x<320;x+=64) g.fillRect(x,0,32,64);
  });
  for (const d of [-1,1]) {
    const x=u+w*d, base=fy(x,v);
    box(.68,.08,.8,M.dark,x,base+.04,v);
    box(.35,4.05,.44,M.blue,x,y+2.04,v);
    box(.29,3.68,.025,petrol,x,y+1.98,v+.225);
    for (const h of [.3,1.94,3.7]) panel(hazard,.31,.107,x,y+h,v+.245);
    box(.08,3.64,.32,M.dark,x-d*.19,y+2.04,v);
    cyl(.038,.038,3.58,M.chrome,x-d*.247,y+2.06,v);
    box(.19,.72,.55,M.blue,x-d*.26,y+.51,v);
    box(.08,.63,.36,M.rubber,x-d*.36,y+.54,v);
    solid(x,y+2.04,v,.4,2.04,.275);
    for (const s of [-1,1]) {
      const a=x-d*.27;
      box(.16,.11,1.18,M.yellow,a,y+.16,v+s*.74);
      box(.12,.075,.45,M.steel,a,y+.165,v+s*1.42);
      cyl(.105,.11,.065,M.rubber,a,y+.233,v+s*1.6);
      cyl(.085,.085,.2,M.steel,a,y+.20,v+s*.24);
      for (const t of [-1,1]) cyl(.043,.043,.04,M.chrome,x+t*.26,base+.1,v+s*.31,6);
    }
    box(.28,.62,.22,M.grey,x,y+1.39,v+.32);
    for (const [h,m] of [[1.54,M.bottle],[1.32,M.red]])
      cyl(.066,.066,.085,m,x,y+h,v+.45).rotation.x=Math.PI/2;
  }
  box(2*w+.36,.35,.45,M.blue,u,y+4.08,v);
  solid(u,y+4.08,v,w+.18,.175,.23);
  box(2*w-.64,.055,.12,M.fluoro,u,y+3.88,v);
  panel(binTag('01','SERVICE'),2.55,.51,u,y+4.08,v+.25);
  for (const d of [-1,1]) panel(hazard,w-1.28,.24,u+(w/2+.69)*d,y+4.08,v+.24);
}

// Stores on the left, steel stock beside the lathe. Shelf heights are
// measured to the top of each deck so every item sits on its support.
function fitStorage({box,cyl,solid,M,fy,panel,sheet,ring}) {
  const u=-14.93, levels=[.24,.91,1.51,2.08];
  const tags=sheet(512,512,g=>{
    g.fillStyle=cream; g.fillRect(0,0,512,512);
    ['OILS','FILTERS','FITTINGS','BELTS','FUEL','HOSES','ELECTRICAL','SPARES'].forEach((name,i)=>{
      g.fillStyle=ink; g.fillRect(0,i*64,100,64);
      type(g,(i<4?'A':'B')+(i%4+1),50,i*64+34,42,gold,90);
      type(g,name,305,i*64+34,43,ink,390);
    });
  });
  function tag(i,y,z) {
    const m=panel(tags,.69,.086,u+.48,y,z,Math.PI/2);
    const uv=m.geometry.attributes.uv;
    for (let j=0;j<uv.count;j++) uv.setY(j,(7-i+uv.getY(j))/8);
  }
  function tub(z,y,m) {
    box(.57,.34,.63,m,u,y+.17,z);
    box(.6,.055,.66,M.dark,u,y+.365,z);
    box(.02,.055,.24,M.black,u+.29,y+.26,z);
    box(.012,.095,.2,M.cream,u+.29,y+.127,z);
  }
  function carton(z,y,w,h) {
    box(.51,h,w,M.timber,u,y+h/2,z);
    box(.52,.009,.067,M.cream,u,y+h+.004,z);
    box(.01,.09,.067,M.cream,u+.257,y+h-.045,z);
    box(.01,.1,.14,M.white,u+.257,y+.12,z+w*.22);
  }
  function tin(z,y,m) {
    cyl(.145,.145,.35,m,u+.08,y+.175,z);
    cyl(.148,.148,.11,M.cream,u+.08,y+.2,z);
    for (const h of [.012,.35]) cyl(.15,.15,.024,M.steel,u+.08,y+h,z);
    cyl(.044,.044,.026,M.dark,u+.16,y+.375,z);
  }
  for (const [i,v] of [-8.62,-12.05].entries()) {
    const f=fy(u,v);
    for (const s of [-1,1]) {
      const z=v+s*1.62;
      for (const x of [u-.4,u+.4]) {
        const foot=fy(x,z);
        box(.16,.054,.17,M.dark,x,foot+.026,z);
        box(.085,2.5+f-foot,.083,M.blue,x,(foot+f+2.5)/2,z);
      }
      for (const d of [-1,1]) {
        box(.042,Math.hypot(.8,1.14),.038,M.steel,u,f+1.3+d*.57,z).rotation.z=d*.612;
      }
      box(.036,.045,Math.hypot(3.24,1.86),M.grey,u-.4,f+1.17,v).rotation.x=s*.521;
    }
    for (const [k,h] of levels.entries()) {
      const y=f+h;
      box(.8,.055,3.19,M.timber,u,y-.028,v);
      for (const s of [-1,1]) {
        box(.07,.128,3.24,M.orange,u+s*.415,y-.086,v);
        box(.8,.085,.06,M.blue,u,y-.085,v+s*1.62);
        box(.034,.125,.12,M.blue,u+.452,y-.086,v+s*1.58);
      }
      tag(4*i+k,y-.086,v);
    }
    const [bottom,middle,upper,top]=levels.map(h=>f+h);
    for (const s of [-1,1]) {
      tub(v+1.12*s,bottom,M.dark);
      carton(v+.99*s,top,.8,.44);
    }
    if (!i) {
      for (const dz of [-.54,-.18,.18,.54]) tin(v+dz,bottom,dz<0?M.red:M.blue);
      for (let j=0;j<5;j++) tin(v-1.29+.36*j,middle,M.red);
      carton(v+.59,middle,.49,.34); carton(v+1.18,middle,.59,.44);
      for (const dz of [-1.15,-.38,.38,1.15]) tub(v+dz,upper,dz<0?M.green:M.blue);
      tub(v,top,M.green);
    } else {
      // Spare jerry cans with pressed sides and carry handles.
      for (const dz of [-.56,-.19,.18,.55]) {
        const z=v+dz, m=dz<0?M.green:M.red;
        box(.19,.38,.33,m,u+.12,bottom+.19,z);
        for (const d of [-1,1]) {
          box(.016,.31,.022,m,u+.22,bottom+.19,z).rotation.x=d*.77;
          box(.08,.064,.035,m,u+.12,bottom+.41,z+.04+d*.075);
        }
        box(.08,.034,.19,m,u+.12,bottom+.453,z+.04);
        cyl(.037,.037,.055,M.dark,u+.12,bottom+.404,z-.108,8);
      }
      for (const dz of [-1.12,-.35,.41,1.17]) tub(v+dz,middle,M.grey);
      for (const dz of [-1.17,-.54,.09]) carton(v+dz,upper,.59,.33);
      for (const dz of [.68,1.12]) tin(v+dz,upper,M.yellow);
      carton(v,top,.89,.29);
    }
    solid(u,f+1.26,v,.47,1.26,1.67);
  }
  for (const x of [-14.35,-13.65]) {
    const z=-15.07, f=fy(x,z);
    cyl(.29,.29,.88,M.blue,x,f+.44,z,20);
    for (const h of [.02,.29,.6,.87]) cyl(.301,.301,.029,M.steel,x,f+h,z,20);
    cyl(.05,.05,.042,M.dark,x+.13,f+.9,z+.1);
    box(.16,.14,.012,M.cream,x,f+.44,z+.29);
  }
  solid(-14,fy(-14,-15.07)+.45,-15.07,.66,.45,.31);

  // Two cradles support the tyres at the open end of the parts store.
  const rack=-14.78, centre=-4.55, floor=fy(rack,centre);
  for (const d of [-1,1]) {
    const x=rack+d*.28;
    for (const s of [-1,1]) {
      const z=centre+s*.94, foot=fy(x,z);
      box(.075,2+floor-foot,.075,M.blue,x,(floor+foot)/2+1,z);
      box(.13,.045,.14,M.dark,x,foot+.023,z);
    }
    for (const h of [.21,1.16]) {
      box(.07,.08,1.88,M.orange,x,floor+h,centre);
      box(.62,.07,.07,M.blue,rack,floor+h,centre+d*.94);
    }
  }
  for (const [h,count] of [[.21,6],[1.16,4]]) {
    const y=floor+h+.347;
    for (let i=0;i<count;i++) {
      const z=centre-.73+i*.292;
      cyl(.392,.392,.206,M.rubber,rack,y,z,20).rotation.x=Math.PI/2;
      for (const s of [-1,1]) ring(rack,y,z+s*.077,.309,.062,M.black);
      cyl(.249,.249,.253,M.grey,rack,y,z,20).rotation.x=Math.PI/2;
      cyl(.107,.107,.265,M.dark,rack,y,z,12).rotation.x=Math.PI/2;
    }
  }
  solid(rack,floor+1,centre,.395,1,.985);

  const x=8.57, z=-15.65, f=fy(x,z);
  for (const dx of [-1.28,0,1.28]) {
    const base=fy(x+dx,z);
    box(.14,.09,.83,M.dark,x+dx,base+.045,z+.29);
    box(.11,2.28+f-base,.12,M.blue,x+dx,(base+f+2.28)/2,z);
  }
  for (let k=0;k<4;k++) {
    const y=f+.33+k*.5;
    for (const dx of [-1.28,0,1.28]) {
      box(.078,.073,.59,M.orange,x+dx,y-.0365,z+.34);
      box(.078,.15,.05,M.orange,x+dx,y+.045,z+.61);
    }
    for (let j=0;j<3;j++) {
      const length=3.07+j*.18-k*.047, a=z+.17+j*.16;
      if (k%2) {
        cyl(.057,.057,length,M.steel,x,y+.057,a,10).rotation.z=Math.PI/2;
        for (const d of [-1,1]) cyl(.043,.043,.012,M.dark,x+d*length/2,y+.057,a,10).rotation.z=Math.PI/2;
      } else box(length,.095,.115,k?M.brown:M.grey,x,y+.0475,a);
    }
  }
  solid(x,f+1.14,z+.3,1.73,1.14,.41);
}

// All the project work and deliveries stay in the outermost opening.
function fitLeanTo({box,cyl,solid,M,fy,ring}) {
  for (const [u,v,count] of layout.pallets) {
    const f=fy(u,v);
    for (const d of [-.49,0,.49]) box(.12,.1,1,M.timber,u+d,f+.05,v);
    for (let i=-2;i<=2;i++) box(1.2,.04,.175,M.peg,u,f+.12,v+i*.202);
    for (let i=0;i<count;i++) {
      const x=u+(i%2?.27:-.27), z=v+(i<2?-.23:.23);
      box(.51,.49,.43,M.timber,x,f+.385,z);
      box(.058,.008,.44,M.cream,x,f+.632,z);
      box(.058,.14,.009,M.cream,x,f+.56,z+.215);
      box(.145,.087,.009,M.white,x-.09,f+.29,z+.215);
    }
    solid(u,f+.32,v,.6,.32,.5);
  }
  const [a,b]=layout.water, base=fy(a,b);
  box(1.12,.13,1.12,M.dark,a,base+.065,b);
  box(1,1,1,M.cream,a,base+.63,b);
  for (const d of [-1,1]) for (let i=-2;i<=2;i++) {
    box(.024,1.04,.024,M.steel,a+i*.26,base+.64,b+d*.52);
    box(.024,1.04,.024,M.steel,a+d*.52,base+.64,b+i*.26);
    box(1.08,.025,.025,M.steel,a,base+.64+i*.25,b+d*.52);
    box(.025,.025,1.08,M.steel,a+d*.52,base+.64+i*.25,b);
  }
  cyl(.12,.12,.06,M.red,a,base+1.16,b);
  cyl(.053,.053,.16,M.dark,a,base+.235,b+.55).rotation.x=Math.PI/2;
  solid(a,base+.6,b,.56,.6,.56);

  // A stripped cab, open windows, bare hubs and a spare beside the stands.
  const [u,v]=layout.project, f=fy(u,v);
  const rust=new THREE.MeshLambertMaterial({color:0xa45332});
  for (const d of [-1,1]) {
    box(4.32,.16,.105,M.dark,u,f+.62,v+d*.49);
    for (const s of [-1,1]) {
      const x=u+s*1.34, z=v+d*.49, y=fy(x,z);
      box(.28,.045,.28,M.red,x,y+.022,z);
      cyl(.046,.125,.45,M.red,x,y+.26,z,4);
      box(.074,.17,.074,M.steel,x,y+.48,z);
      cyl(.155,.155,.095,M.grey,x,f+.51,v+d*.79).rotation.x=Math.PI/2;
      cyl(.07,.07,.12,M.brown,x,f+.51,v+d*.8,8).rotation.x=Math.PI/2;
    }
    cyl(.068,.068,1.52,M.dark,u+d*1.34,f+.51,v).rotation.x=Math.PI/2;
    box(.11,.13,1.08,M.steel,u+d*1.87,f+.61,v);
    const z=v+d*.785;
    box(1.51,.48,.056,rust,u+.03,f+.98,z);
    box(.075,.68,.075,rust,u-.69,f+1.54,z);
    box(.074,.75,.074,rust,u+.59,f+1.54,z).rotation.z=.45;
    box(1.51,.05,.065,M.dark,u+.03,f+1.224,z);
    box(.21,.033,.035,M.chrome,u-.44,f+1.115,z+d*.038);
    box(.44,.54,.52,M.rubber,u-.27,f+1.13,v+d*.38).rotation.z=.14;
  }
  box(1.53,.075,1.62,rust,u+.03,f+.725,v);
  box(.07,.52,1.57,rust,u-.69,f+.98,v);
  box(.07,.52,1.57,rust,u+.75,f+.98,v);
  box(.28,.18,1.5,M.dark,u+.55,f+1.16,v);
  box(1.24,.072,1.68,rust,u-.15,f+1.88,v);
  box(1.07,.034,1.52,M.brown,u-.15,f+1.93,v);
  box(.22,.085,1.04,M.dark,u+1.31,f+.66,v);
  box(.62,.44,.56,M.grey,u+1.31,f+.92,v);
  box(.65,.12,.59,M.red,u+1.31,f+1.2,v);
  cyl(.15,.15,.09,M.steel,u+1.31,f+1.295,v,16);
  for (const d of [-1,1]) {
    box(.58,.09,.08,M.dark,u+1.31,f+1.075,v+d*.31);
    box(.48,.03,.02,M.chrome,u+1.31,f+1.085,v+d*.35);
  }
  box(.085,.63,1.15,M.dark,u+1.93,f+1.015,v);
  for (let i=-3;i<=3;i++) box(.018,.043,1,M.steel,u+1.98,f+1.015+i*.077,v);
  solid(u,f+.96,v,2.16,.96,.86);
  const x=u+1.52, z=v+1.24, y=fy(x,z)+.38;
  cyl(.38,.38,.23,M.black,x,y,z,24).rotation.x=Math.PI/2;
  cyl(.217,.217,.25,M.grey,x,y,z,20).rotation.x=Math.PI/2;
  ring(x,y,z+.126,.202,.017,M.steel);
  cyl(.08,.08,.26,M.dark,x,y,z).rotation.x=Math.PI/2;
  solid(x,y,z,.38,.38,.13);
}
