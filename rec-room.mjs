import * as THREE from 'three';
import { createDarts, dartboard, mark } from './darts.mjs';

const gold='#ffcb55', ivory='#ffefd1', ink='#102626';

function art(w,h,paint) {
  const c=document.createElement('canvas');
  c.width=w; c.height=h;
  paint(c.getContext('2d'),w,h);
  return c;
}

function text(g,s,x,y,size,colour) {
  g.textAlign='center'; g.textBaseline='middle';
  g.font='italic 900 '+size+'px sans-serif'; g.fillStyle=colour;
  g.fillText(s,x,y);
}

// A sunset over the paddocks, including the windpump and the grain sheds.
function paddock(g,w,h) {
  const sky=g.createLinearGradient(0,0,0,h);
  for (const [k,c] of [[0,'#17495b'],[.36,'#db6950'],[.63,'#ffa747'],[1,'#d38230']]) sky.addColorStop(k,c);
  g.fillStyle=sky; g.fillRect(0,0,w,h);
  g.fillStyle='#ffdf89'; g.beginPath(); g.arc(355,133,64,0,7); g.fill();
  function path(colour,...pts) {
    g.fillStyle=colour; g.beginPath();
    for (const [x,y] of pts) g.lineTo(x,y);
    g.closePath(); g.fill();
  }
  path('#9b4034',[0,146],[150,168],[260,133],[380,159],[512,139],[512,220],[0,220]);
  path('#633132',[0,156],[155,176],[362,161],[512,174],[512,210],[0,210]);
  for (const x of [86,113,140]) {
    g.fillStyle=ink; g.fillRect(x,128,24,51);
    path(ink,[x-1,128],[x+12,119],[x+25,128]);
  }
  path(ink,[164,177],[164,149],[219,134],[251,149],[251,178]);
  g.strokeStyle=ink; g.lineWidth=4;
  g.beginPath();
  for (const sign of [-1,1]) {
    g.moveTo(390,88); g.lineTo(390+sign*17,181);
    g.moveTo(390+sign*13,168); g.lineTo(390-sign*7,130);
  }
  g.stroke();
  g.save(); g.translate(390,87);
  for (let i=0;i<14;i++) {
    path(ink,[1,0],[6,30],[-5,32],[-1,18]);
    g.rotate(Math.PI/7);
  }
  g.restore();
  g.fillStyle=ink; g.fillRect(0,176,w,7);
  for (let x=-600;x<1300;x+=106) path('#753129',[275+(x-275)*.04,183],[x,h],[x+62,h]);
  text(g,'W I N G F I E L D',256,42,34,ivory);
}

function timber(g,w,h) {
  for (let i=0;i<w;i+=48) {
    g.fillStyle=['#744124','#854c29','#633823','#703f27','#83492d'][i/48%5];
    g.fillRect(i,0,48,h);
    g.fillStyle='#1b0a0a8c'; g.fillRect(i,0,3,h);
    g.fillStyle='#ffcb794a'; g.fillRect(i+3,0,2,h);
    for (let j=0;j<50;j++) {
      g.fillStyle=j%2 ? '#24070022' : '#fca65c1c';
      g.fillRect(i+(j*17%46),j*215%h,1,10+(j*14%156));
    }
  }
  const light=g.createRadialGradient(w/2,h*.16,5,w/2,h*.25,w*.72);
  light.addColorStop(0,'#ffdc8299'); light.addColorStop(.3,'#ff9f381a'); light.addColorStop(1,'#0d1419cf');
  g.fillStyle=light; g.fillRect(0,0,w,h);
}

function tv(g,score,best) {
  g.fillStyle='#0e2928'; g.fillRect(0,0,512,288);
  g.fillStyle='#184442'; g.fillRect(12,12,488,264);
  text(g,'KNOCK-OFF DARTS',256,55,40,gold);
  g.fillStyle='#719481'; g.fillRect(46,91,420,2);
  for (const [x,title,value] of [[103,'LAST',score],[256,'BEST',best],[409,'MADMAN',mark]]) {
    text(g,title,x,130,22,ivory);
    text(g,value??'–',x,206,59,x===256?gold:ivory);
  }
}

export function buildRecRoom({root,box,can,fl,M,store,sound,release,done}) {
  const face=dartboard();
  const best=store.get('wfy.darts.timedBest',0);
  const screen=art(512,288,g=>tv(g,null,best||null));
  const halfPi=Math.PI/2;
  function picture(canvas,w,h,x,y,z,yaw=0,floor=false) {
    const map=new THREE.CanvasTexture(canvas);
    map.colorSpace=THREE.SRGBColorSpace;
    map.anisotropy=4;
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map}));
    mesh.position.set(x,fl+y,z);
    if (floor) mesh.rotation.x=-halfPi;
    else mesh.rotation.y=yaw;
    root.add(mesh);
    return map;
  }
  const felt=new THREE.MeshLambertMaterial({color:0x155957,emissive:0x07211e});
  const leather=new THREE.MeshLambertMaterial({color:0x974126,emissive:0x3b190e});
  const brass=new THREE.MeshBasicMaterial({color:0xda9950});
  const build=(x,y,z,w,h,d,m)=>box(w,h,d,m,x,y+fl,z);
  const pin=(x,y,z,r,depth,m)=>{
    const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,depth,40),m);
    o.rotation.z=halfPi;
    o.position.set(x,fl+y,z); root.add(o);
  };

  // Throw along the long axis of the room. The line is 2.37 m from the face.
  picture(art(768,660,timber),2.92,2.51,-2.918,1.26,0,halfPi);
  build(-2.87,1.64,.08,.09,1.36,1.24,M.boot);
  build(-2.81,1.64,.08,.04,1.31,1.18,felt);
  for (const z of [-.51,.67]) build(-2.78,1.64,z,.04,1.32,.025,brass);
  pin(-2.76,1.71,.08,.47,.06,M.dark);
  pin(-2.715,1.71,.08,.432,.035,brass);
  pin(-2.68,1.71,.08,.42,.05,M.dark);
  const faceMap=new THREE.CanvasTexture(face);
  faceMap.colorSpace=THREE.SRGBColorSpace;
  const board=new THREE.Mesh(new THREE.CircleGeometry(.34,56),new THREE.MeshBasicMaterial({map:faceMap}));
  board.position.set(-2.648,fl+1.71,.08);
  board.rotation.y=halfPi;
  root.add(board);
  const badge=art(512,90,g=>{
    g.fillStyle='#0c211f'; g.fillRect(0,0,512,90); text(g,'KNOCK-OFF DARTS',256,46,45,gold);
  });
  picture(badge,1,.176,-2.775,1.115,.08,halfPi);
  build(-2.74,2.37,.08,.36,.08,1.39,M.dark);
  build(-2.59,2.32,.08,.055,.045,1.28,M.bulb);
  for (const z of [-.93,1.08]) {
    build(-2.84,1.6,z,.12,.82,.51,M.boot);
    build(-2.77,1.6,z,.03,.75,.45,M.dark);
    picture(art(224,350,(g,w,h)=>{
      g.fillStyle='#142c29';g.fillRect(0,0,w,h);
      if (z>0) {
        text(g,'MADMAN',112,77,32,ivory); text(g,mark,112,182,83,gold); text(g,'TO BEAT',112,285,30,ivory);
      } else {
        text(g,'3 ROUNDS',112,77,30,ivory); text(g,'×',112,177,72,gold); text(g,'3 DARTS',112,278,32,ivory);
      }
    }),.44,.7,-2.748,1.6,z,halfPi);
  }
  // Bake the shadows into the boards. No extra scene lights or shadow passes.
  picture(art(768,384,(g,w,h)=>{
    for (let y=0;y<h;y+=24) {
      g.fillStyle=['#8f6746','#936a49','#896144'][y/24%3];
      g.fillRect(0,y,w,24);
      g.fillStyle='#513321a0';
      g.fillRect(0,y,w,1.5);
      for (let x=y*5%295;x<w;x+=295) g.fillRect(x,y,1,24);
      for (let i=0;i<100;i++) {
        g.fillStyle=i%2?'#fabb7426':'#1807051f';
        g.fillRect((i*517+y*7)%w,y+i*7%24,12+i*49%130,1);
      }
    }
    g.shadowColor='#1b0f0a'; g.shadowBlur=27;
    g.fillStyle='#301b12';
    for (const area of [[250,12,326,95],[603,26,72,52],[708,21,80,300]]) g.fillRect(...area);
    g.shadowBlur=42; g.lineWidth=24; g.strokeStyle='#301b12';
    g.strokeRect(-12,-12,w+24,h+24);
  }),5.9,2.9,0,.004,0,0,true);
  // Woven throwing mat and the timber kickboard.
  build(-1.43,.008,.08,2.69,.016,.92,felt);
  for (const z of [-.352,.512]) build(-1.43,.018,z,2.68,.006,.02,brass);
  build(-.278,.026,.08,.06,.052,.93,M.wood);
  build(-.278,.054,.08,.025,.005,.93,M.tusk);

  // Timber panelling, framed print and an old three-seater.
  build(.0,.53,-1.408,5.85,1.03,.04,felt);
  for (let x=-2.78;x<2.9;x+=.29) build(x,.53,-1.38,.035,1.03,.035,M.trim);
  build(0,1.06,-1.38,5.84,.05,.09,M.wood);
  build(.12,1.69,-1.39,2.03,1.05,.065,M.boot);
  build(.12,1.69,-1.35,1.95,.97,.025,M.tusk);
  picture(art(512,256,paddock),1.84,.91,.12,1.69,-1.33);
  build(.25,.12,-1.02,2.38,.19,.77,M.boot);
  for (const x of [-.46,.25,.96]) {
    build(x,.32,-.96,.694,.22,.74,leather);
    const back=build(x,.633,-1.239,.694,.49,.2,leather);
    back.rotation.x=-.14;
    for (const off of [-.16,.16]) build(x+off,.61,-1.128,.03,.03,.02,M.boot);
  }
  for (const x of [-.9,1.4]) build(x,.38,-.99,.17,.59,.81,leather);
  build(-.56,.57,-1.01,.36,.36,.16,M.yellow).rotation.z=.24;
  build(1.08,.57,-.99,.36,.33,.17,felt).rotation.z=-.32;
  build(1.97,.24,-1.06,.6,.45,.48,M.blue);
  build(1.97,.484,-1.06,.62,.06,.5,M.white);
  can(1.8,fl+.58,-1.09); can(1.96,fl+.58,-1);

  // Stereo stack and TV. Only the score texture changes after a game.
  build(2.68,.32,-.18,.45,.62,2.3,M.boot);
  build(2.66,.66,-.18,.49,.08,2.35,M.wood);
  build(2.44,.36,-.18,.06,.31,.83,M.dark);
  build(2.404,.395,-.18,.018,.069,.37,M.bulb);
  for (const z of [-1.08,.72]) {
    build(2.64,1.075,z,.32,.75,.35,M.dark);
    for (const [y,r] of [[.925,.138],[1.265,.073]]) {
      pin(2.477,y,z,r,.03,M.steel); pin(2.452,y,z,r*.88,.025,M.dark);
      pin(2.43,y,z,r*.4,.03,M.trim);
    }
    pin(2.4,.37,z>0?.135:-.495,.06,.04,M.steel);
  }
  build(2.65,.78,-.18,.135,.18,.46,M.dark);
  build(2.64,1.26,-.18,.1,.82,1.42,M.dark);
  picture(art(768,660,timber),2.92,2.51,2.918,1.26,0,-halfPi);
  const live=picture(screen,1.34,.754,2.58,1.26,-.18,-halfPi);
  for (const z of [-1.34,1.32]) build(0,2.36,z,5.8,.046,.05,M.bulb);
  // A second sign beside the entrance, clear of the moving door.
  build(.49,1.78,1.575,1.1,.25,.045,M.dark);
  picture(badge,1.04,.183,.49,1.78,1.606);
  return createDarts({face,best,sound,release,record(score,high) {
    store.set('wfy.darts.timedBest',high);
    tv(screen.getContext('2d'),score,high);
    live.needsUpdate=true;
    done?.(score);
  }});
}
