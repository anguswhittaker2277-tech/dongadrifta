// Trailed equipment, in metres. The pin is at x=z=0 and +Z points to the tractor.
// Batch the paint, weldments and hardware of each rigid part in vertex colours.
import * as T from 'three';
import { bladeWidth } from './road-maintenance.mjs';
import { mergeGeometries, RoundedBoxGeometry } from './vendor/loaders.mjs';

const half = Math.PI/2, steel = 0x383b3e, silver = 0xc8cbd0, black = 0x1c2025;
const finish = new T.MeshPhongMaterial({vertexColors:true, specular:0x484848, shininess:38});
const iron = new T.MeshPhongMaterial({vertexColors:true, specular:0x373839, shininess:17, side:T.DoubleSide});
const sides = [-1,1];
const vec = p => new T.Vector3(...p);
export function assembly(parent, centres) {
  const parts = [];
  function add(g,colour,x=0,y=0,z=0,rx=0,ry=0,rz=0) {
    if (!g.attributes.color) {
      const c=new T.Color(colour), rgb=new Float32Array(g.attributes.position.count*3);
      for (let i=0;i<rgb.length;i+=3) c.toArray(rgb,i);
      g.setAttribute('color',new T.BufferAttribute(rgb,3));
    }
    g.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x,y,z);
    g.deleteAttribute('uv');
    // Keep the index buffers on turned parts and discs. Flattening them
    // duplicates every colour and normal at every triangle corner.
    if (!g.index) g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));
    parts.push(g);
  }
  function box(c,w,h,d,...at) { add(new T.BoxGeometry(w,h,d),c,...at); }
  function rail(c,w,h,d,...at) { add(new RoundedBoxGeometry(w,h,d,1,.009),c,...at); }
  // A profile seen side-on, with its local horizontal axis along Z.
  function plate(c,x,thickness,outline,bevel=.004) {
    const shape=new T.Shape(outline.map(([z,y])=>new T.Vector2(z,y)));
    const g=new T.ExtrudeGeometry(shape,{depth:thickness-2*bevel,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1});
    g.translate(0,0,bevel-thickness/2).rotateY(-half);
    add(g,c,x);
  }
  function hose(points,r=.014,colour=black) {
    add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(vec)),points.length*4,r,6,false),colour);
  }
  return {add,box,rail,plate,hose,
    pin:(c,r,len,...at)=>add(new T.CylinderGeometry(r,r,len,12),c,...at),
    bolt:(x,y,z,...angles)=>add(new T.CylinderGeometry(.024,.024,.026,6),silver,x,y,z,...angles),
    build(name,x=0,y=0,z=0,mat=finish) {
      const geometry=mergeGeometries(parts);
      // Row units share one geometry per moving part. Rotation about X
      // spins every wheel on its own axle without moving its row centre.
      const mesh=centres ? new T.InstancedMesh(geometry,mat,centres.length) : new T.Mesh(geometry,mat);
      if (centres) centres.forEach((cx,i)=>mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(cx,0,0)));
      mesh.name=name;
      mesh.position.set(x,y,z);
      parent.add(mesh);
      return mesh;
    }
  };
}

// Each label is readable from outside the frame. All copies use the same texture.
const labels = new Map();
function decal(parent,text,x,y,z,w,h,yaw,colour='#fff') {
  if (!labels.has(text)) {
    const c=document.createElement('canvas'); c.width=512; c.height=64;
    const p=c.getContext('2d');
    if (text==='GESSNER') {
      p.fillStyle='white'; p.beginPath(); p.roundRect(0,0,512,64,31); p.fill();
      p.fillStyle='#171c21'; p.beginPath(); p.roundRect(5,5,502,54,26); p.fill();
    }
    p.fillStyle=colour; p.font='italic 900 54px sans-serif'; p.textAlign='center';
    p.translate(256,0); p.scale(440/p.measureText(text).width,1); p.fillText(text,0,52);
    const map=new T.CanvasTexture(c); map.colorSpace=T.SRGBColorSpace; map.anisotropy=4;
    labels.set(text,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
  }
  const m=new T.Mesh(new T.PlaneGeometry(w,h),labels.get(text));
  m.position.set(x,y,z); m.rotation.y=yaw; parent.add(m);
}

// Rod and barrel swivel at their pins. The chrome rod retracts into the barrel.
function ram(parent,x,barrelLength) {
  const b=assembly(parent), r=assembly(parent), L=barrelLength;
  b.pin(black,.054,L,0,L/2,0);
  for (const y of [.05,L-.04]) {
    b.pin(steel,.062,.043,0,y,0);
    b.pin(silver,.02,.09,0,y,.047,half);
  }
  b.pin(steel,.056,.09,0,0,0,0,0,half);
  r.pin(silver,.03,1,0,.5,0);
  const barrel=b.build('Hydraulic cylinder',x), rod=r.build('Piston',x);
  return (y,z,endY,endZ)=>{
    barrel.position.set(x,y,z); rod.position.copy(barrel.position);
    barrel.rotation.x=rod.rotation.x=Math.atan2(endZ-z,endY-y);
    rod.scale.y=Math.hypot(endY-y,endZ-z);
  };
}

// Truck-pattern dual wheels on the ripper, wider flotation singles on the plough.
// The tyre shoulders, recessed rim, centre disc and both bead seats are turned profiles.
function wheels(parent,D) {
  const rip=D.id==='ripper', till=D.id==='tiller', paint=D.color;
  const b=assembly(parent), R=rip ? .50 : .444, sw=rip ? .116 : till ? .199 : .163, rim=rip ? .254 : .229;
  const xs=rip ? [-1.94,-1.55,1.55,1.94] : till ? [-.984,.984] : [-1.24,1.24];
  const hub=rip || till ? 0xe5e5e1 : paint;
  for(const x of xs) {
    function turn(colour,profile) {
      b.add(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),32),colour,x,0,0,0,0,half);
    }
    turn(0x242529,[[rim,-sw*.88],[rim+.06,-sw],[R-.08,-sw],[R-.032,-sw*.9],[R-.012,-sw*.77],
      [R-.012,sw*.77],[R-.032,sw*.9],[R-.08,sw],[rim+.06,sw],[rim,sw*.88]]);
    turn(hub,[[rim+.017,-sw*.92],[rim-.005,-sw*.93],[rim-.03,-sw*.78],[rim-.055,-sw*.55],
      [rim-.055,sw*.55],[rim-.03,sw*.78],[rim-.005,sw*.93],[rim+.017,sw*.92]]);
    b.pin(hub,rim-.05,.072,x,0,0,0,0,half);
    b.pin(paint,.097,sw*1.62,x,0,0,0,0,half);
    b.pin(steel,.056,sw*1.88,x,0,0,0,0,half);
    b.pin(paint,.046,sw*1.94,x,0,0,0,0,half);
    for (let i=0;i<8;i++) {
      const a=i*Math.PI/4, c=Math.cos(a), s=Math.sin(a);
      b.pin(steel,.022,.078,x,.152*c,.152*s,0,0,half);
      b.pin(silver,.013,sw*1.7,x,.076*c,.076*s,0,0,half);
    }
    for (const side of sides) {
      b.add(new T.TorusGeometry(R-.08,.005,4,32),steel,x+side*sw,0,0,0,half);
      b.add(new T.TorusGeometry(rim,.012,6,32),hub,x+side*sw*.91,0,0,0,half);
    }
    // Four bands of short, staggered tread blocks with continuous circumferential grooves.
    for (let lane=0;lane<4;lane++) for (let i=0;i<36;i++) {
      const a=(i+.45*(lane%2))*Math.PI/18, r=R-.012;
      const g=new T.BoxGeometry(sw*.38,.024,.067);
      g.rotateY(lane%2 ? .17 : -.17).translate((lane-1.5)*sw*.412,r,0).rotateX(a);
      b.add(g,0x2c2e31,x);
    }
  }
  for (const s of sides) b.pin(paint,.088,rip ? .4 : .43,s*(rip ? 1.745 : till ? .863 : 1.05),0,0,0,0,half);
  return b.build(rip?'Dual compactor wheels':'Transport wheels',0,R,0,iron);
}

// Slim, curved shanks with replaceable shin guards and worn chisel points.
// The stock is 32 mm plate. The four pairs sweep back from the centre tine.
function rhino(frame,D) {
  const b=assembly(frame), green=D.color;
  const sweep=Math.atan(.92), railLength=2.12/Math.cos(sweep);
  b.rail(green,4.25,.25,.15,0,0,-4.86);
  for (const s of sides) {
    b.rail(green,.15,.25,railLength,s*1.06,0,-3.715,0,-s*(half-sweep));
    b.rail(green,.13,.2,1.44,s*.69,0,-4.11);
    // The two wheel rams mount to the diagonal beam on plate ears.
    for (const offset of [-.065,.065]) {
      b.plate(green,s*1.745+offset,.027,[[-4.59,.06],[-4.46,.59],[-4.37,.65],[-4.28,.61],[-4.09,.08]]);
    }
    b.pin(silver,.046,.19,s*1.745,.551,-4.36,0,0,half);
    b.box(green,.24,.055,.34,s*1.745,.123,-4.34);
    for (const z of [-4.46,-4.22]) b.bolt(s*1.65,.158,z);
    b.box(0xb52816,.18,.066,.012,s*1.88,.02,-4.943);
    decal(frame,'RHINO',s*1.017,.002,-3.563,.51,.133,s*sweep);
    // Central headstock, braced back to the drawbar pivot.
    b.plate(green,s*.087,.043,[[-3.23,.06],[-2.95,.6],[-2.87,.65],[-2.79,.62],[-2.53,-.04]]);
    b.rail(green,.14,.19,.85,s*.65,0,-3.05);
    b.plate(0xffcd1a,s*.114,.012,[[-3.02,.18],[-2.92,.39],[-2.82,.18]]);
    b.box(black,.008,.072,.023,s*.122,.271,-2.92);
    b.box(black,.008,.021,.023,s*.122,.211,-2.92);
    b.hose([[s*.12,.13,-2.72],[s*.135,.42,-2.8],[s*.08,.55,-2.9],[s*.28,.31,-3.08],[s*.72,.168,-3.42],[s*1.16,.166,-3.81],
      [s*1.49,.18,-4.13],[s*1.62,.65,-4.38],[s*1.745,.59,-4.29]]);
  }
  b.pin(silver,.033,.255,0,.55,-2.875,0,0,half);
  b.rail(green,1.42,.22,.19,0,0,-2.69);
  b.box(green,.51,.24,.48,0,-.02,-2.84);
  b.pin(silver,.052,.55,0,0,-2.69,0,0,half);
  for (let i=-4;i<=4;i++) {
    const x=i*.5, z=-2.85-.46*Math.abs(i);
    b.plate(0x665e54,x,.032,[[z-.095,.23],[z+.056,.21],[z+.091,.1],[z+.065,-.38],
      [z+.086,-.55],[z+.145,-.694],[z+.27,-.846],[z+.38,-.96],[z+.25,-.993],
      [z+.055,-.845],[z-.039,-.7],[z-.093,-.54],[z-.112,-.25]]);
    b.plate(0xa9a092,x,.053,[[z+.069,-.36],[z+.09,-.52],[z+.16,-.69],[z+.26,-.81],
      [z+.226,-.848],[z+.10,-.694],[z+.042,-.54],[z+.026,-.36]]);
    b.plate(0x989184,x,.087,[[z+.204,-.845],[z+.51,-1.023],[z+.273,-1.015],[z+.156,-.90]]);
    b.plate(0xbdb8ac,x,.092,[[z+.39,-.956],[z+.52,-1.02],[z+.42,-1.02]]);
    for (const s of sides) {
      b.plate(green,x+s*.038,.035,[[z-.18,-.15],[z-.119,.212],[z-.061,.255],[z+.08,.192],[z+.175,-.15]]);
      for (const y of [-.094,.16]) b.bolt(x+s*.06,y,z-.035,0,0,half);
    }
    b.pin(silver,.036,.124,x,-.05,z+.059,0,0,half);
  }
  decal(frame,'GESSNER',0,.01,-4.939,.64,.13,Math.PI);
  b.build('Rhino frame and nine shanks');
}

// A dished 28-inch plate seen along its axle. Cut the scallops into the rim
// and follow those same notches with a narrow, polished cutting edge.
const radius=.3556;
function plateDisc(side,R=radius,steps=80) {
  const pos=[], colour=[], idx=[];
  for (let i=0;i<steps;i++) {
    const a=i*Math.PI*2/steps, r=R*(1-.118*Math.max(0,Math.cos(a*10))**.65);
    for (const [j,dist] of [.041,R*.65,r-.012,r].entries()) {
      const depth=.236*dist*dist/R;
      pos.push(side*depth,dist*Math.cos(a),dist*Math.sin(a));
      const col=new T.Color([0x27272a,0x17191d,0x373333,0x948d82][j]);
      col.toArray(colour,colour.length);
      if (j<3) {
        const v=i*4+j, n=(i+1)%steps*4+j;
        idx.push(v,v+1,n,n,v+1,n+1);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colour,3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function gang(frame,paint,side,count,pitch,z) {
  const pivot=new T.Group(), angle=side*.35, length=pitch*(count-1);
  pivot.position.set(side*.095,0,z);
  pivot.rotation.y=angle;
  frame.add(pivot);
  const shaft=assembly(pivot), rack=assembly(pivot), blade=plateDisc(side);
  rack.rail(paint,length+.24,.14,.15,0,-.19,0);
  shaft.pin(0x242326,.051,length+.16,0,0,0,0,0,half);
  for (let i=0;i<count;i++) {
    const x=i*pitch-length/2;
    shaft.add(blade.clone(),null,x,0,0,(i%3)*.105);
    shaft.pin(steel,.074,.07,x,0,0,0,0,half);
    if (i===0 || i===count-1 || i===Math.floor(count/2)) {
      // A pressed hanger between plates, with the bearing centred on the shaft.
      const u=x+(i===count-1 ? -.5 : .5)*pitch;
      rack.plate(paint,u,.05,[[-.08,-.24],[.085,-.24],[.081,-.72],[0,-.804],[-.075,-.72],[-.118,-.39]]);
      rack.pin(steel,.09,.092,u,-.74,0,0,0,half);
      rack.box(paint,.158,.036,.26,u,-.111,0);
      for (const s of sides) rack.bolt(u,-.08,s*.09);
    }
    // A slim scraper runs just inside the dish of each plate.
    rack.box(steel,.03,.34,.047,x+side*.079,-.405,-.101,.18);
    rack.box(0x695f50,.074,.111,.02,x+side*.069,-.55,-.141,.26);
  }
  for (const s of sides) {
    rack.box(paint,.15,.055,.49,s*.98,-.106,0);
    for (const k of sides) rack.bolt(s*.98,-.068,k*.187);
    shaft.pin(silver,.037,.095,s*(length/2+.074),0,0,0,0,half);
  }
  rack.build('Gang hangers and scrapers');
  return shaft.build(side>0?'Front discs':'Rear discs',0,-.74,0,iron);
}

// Shared tongue pivots and clevis for the levelling cylinder.
function headstock(b,paint) {
  for (const s of sides) {
    b.plate(paint,s*.48,.05,[[-2.90,.072],[-2.66,.098],[-2.42,-.02],[-2.47,-.17],[-2.83,-.13]]);
    b.pin(steel,.029,.142,s*.074,.123,-2.57);
  }
  b.plate(paint,0,.102,[[-3.18,.056],[-2.9,.376],[-2.75,.375],[-2.64,.05]]);
  b.pin(silver,.043,.143,0,.32,-2.83,0,0,half);
}

function countrywide(frame,D) {
  const b=assembly(frame), paint=D.color;
  // Two long chassis rails and an open centre with a depth cylinder and rockshaft.
  for (const s of sides) {
    const x=.92*s;
    b.rail(paint,.10,.20,4.63,x,0,-4.88);
    for (const z of [-2.72,-4.02,-5.81,-7.06]) {
      b.box(paint,.175,.026,.194,x,.106,z);
      for (const k of sides) b.bolt(x,.13,z+k*.068);
    }
    for (const z of [-3.47-s*.337,-6.29+s*.337]) {
      b.box(paint,.255,.03,.32,x,.114,z);
      for (const k of sides) b.bolt(x+k*.089,.14,z);
    }
    b.box(0xbd221a,.143,.064,.016,x,.007,-7.207);
    decal(frame,'Countrywide  Industries',s*.973,0,-4.92,2.38,.166,s*half,'#221e1a');

    const end=s===1 ? -4.14 : -4.89;
    b.hose([[s*.074,.15,-2.57],[s*.12,.19,-2.95],[s*.13,.116,-3.56],
      [s*.115,.15,-3.88],[s*.08,.31,end+.06],[s*.015,.3,end]]);
  }
  for (const z of [-2.67,-7.09]) b.rail(paint,2.16,.2,.15,0,0,z);
  headstock(b,paint);
  b.rail(paint,1.8,.14,.14,0,.01,-4.04);
  b.rail(paint,.115,.112,1.39,0,0,-3.35);
  b.pin(paint,.105,2.31,0,-.133,-5.55,0,0,half);
  b.box(paint,.16,.33,.17,0,.16,-4.045);
  b.pin(silver,.048,.19,0,.3,-4.045,0,0,half);
  b.build('Offset disc plough chassis');
  // 9 inch spacing in front, 10½ at the rear. Opposite dish and gang angles
  // return the soil displaced by the first rank.
  return [gang(frame,paint,1,19,.2286,-3.47),gang(frame,paint,-1,17,.2667,-6.29)];
}

function tongue(root,paint,length,rip) {
  const pivot=new T.Group();
  root.add(pivot);
  const b=assembly(pivot), spread=rip ? .65 : .48, start=rip ? .36 : .52;
  const angle=Math.atan2(spread,length-start);
  b.add(new T.TorusGeometry(.085,.028,7,18),steel,0,0,0,half);
  b.rail(paint,.154,.155,start+.17,0,0,-.155-start/2);
  for (const s of sides) {
    b.rail(paint,.125,.17,Math.hypot(spread,length-start),spread*s/2,0,-(start+length)/2,0,-s*angle);
    b.box(paint,.176,.2,.19,s*spread,0,-length);
    b.pin(silver,.043,.22,s*spread,0,-length,0,0,half);
    // Leave enough hose at the pin for the tractor to turn.
    const end=rip ? [s*.12,.15,-length-.03] : [s*.074,.156,-length-.04];
    b.hose([[s*.06,.114,-.18],[s*.131,.24,-.077],[s*.127,.34,-.20],[s*.104,.15,-.59],
      [s*.18,.105,-1.07],[s*(spread-.12),.103,-length+.48],[s*.24,.124,-length+.16],end],.017);
    b.pin(silver,.024,.105,s*.06,.116,-.18,.33);
    if (rip) decal(pivot,'GESSNER',s*(spread*.62+.067),0,-start-(length-start)*.62,
      .53,.088,s*(half-angle));
    b.plate(paint,s*.058,.034,[[-1.27,0],[-1.02,.19],[-.90,.16],[-.74,0]]);
  }
  b.rail(paint,spread*2,.14,.16,0,0,-length+.16);
  b.box(paint,.43,.14,.16,0,0,-1.02);
  b.pin(silver,.038,.186,0,.12,-1.02,0,0,half);
  if (rip) {
    // Sloping top member above the tow rails.
    b.rail(paint,.106,.119,1.23,0,.36,-1.58,.35);
    b.pin(silver,.043,.145,0,.57,-2.15,0,0,half);
    b.hose([[.14,.104,-1.07],[0,.36,-1.25],[0,.65,-2.06],[0,.59,-2.19]],.019);
  }
  b.build('Drawbar');
  const leg=assembly(root);
  leg.box(steel,.082,1,.082,0,.5,0);
  leg.box(steel,.26,.036,.20,0,.018,0);
  leg.box(paint,.107,.4,.11,0,.82,0);
  const stand=leg.build('Jack stand',0,0,-1.02);
  const adjust=ram(root,0,rip ? .43 : .99);
  return (h,y,tow)=>{
    const a=Math.asin((y-h)/length);
    pivot.position.y=h; pivot.rotation.x=a;
    stand.visible=!tow; stand.scale.y=h+1.02*Math.tan(a);
    const z=length*(1-Math.cos(a)), d=rip?2.15:1.02, u=rip ? .57 : .12;
    adjust(h+u*Math.cos(a)+d*Math.sin(a),u*Math.sin(a)-d*Math.cos(a),y+(rip ? .55 : .32),z-(rip?2.875:2.83));
    return z;
  };
}

// The Speedtiller's rolling baskets are open all the way through. Rings and
// spokes tie the bars to the shaft and the end plates carry the bearings.
const basketR=.29, speedR=.2794;
const sectionWidth=3, pitch=.25, hingeY=.1, bladeDrop=.675;
// In transport the underside of each wing faces out. Its lowest disc tip
// becomes the outer edge of the machine.
export const speedtillerSize={
  width:3*sectionWidth, foldWidth:sectionWidth+2*(hingeY+bladeDrop+speedR)
};
function basket(section,width) {
  const b=assembly(section), length=width-.15, earth=0x624d3a;
  b.pin(steel,.047,width-.024,0,0,0,0,0,half);
  const ribs=Math.ceil(length/.52);
  for (let i=0;i<=ribs;i++) {
    const x=length*(i/ribs-.5);
    b.add(new T.TorusGeometry(.247,.013,4,20),earth,x,0,0,0,half);
    if (!i || i===ribs || i===Math.floor(ribs/2)) {
      for (const a of [0,half]) b.box(steel,.03,.5,.042,x,0,0,a+.46);
      b.pin(steel,.084,.04,x,0,0,0,0,half);
    }
  }
  for (let i=0;i<10;i++) {
    const a=i*Math.PI/5;
    b.add(new T.CylinderGeometry(.022,.022,length+.016,7),i%2 ? earth : 0x79614c,
      0,.268*Math.cos(a),.268*Math.sin(a),0,0,half);
  }
  return b.build('Cage roller',0,-.58,-6.01);
}

// One bearing and sprung arm per blade. Share the notched disc across all
// three sections, with one instanced draw per section, even as the wings fold.
function speedSection(frame,paint) {
  const section=new T.Group(), width=sectionWidth, count=width/pitch;
  section.name='Speedtiller section';
  frame.add(section);
  const b=assembly(section), roller=basket(section,width), blade=plateDisc(1,speedR,60);
  const plates=new T.InstancedMesh(blade,iron,count*2), matrix=new T.Matrix4();
  plates.name='Speedtiller blades';
  plates.instanceMatrix.setUsage(T.DynamicDrawUsage);
  section.add(plates);
  const mounts=[], rotation=new T.Matrix4();
  for (const side of sides) {
    const z=side>0 ? -3.15 : -5.19;
    b.rail(paint,width-.035,.176,.158,0,0,z+.18);
    b.box(black,width-.013,.105,.11,0,-.148,z+.18);
    for (let i=0;i<count;i++) {
      const x=(i-(count-1)/2)*pitch, bearing=x+side*.052;
      // Offset the rear blades by half a pitch to cut between front blades.
      mounts.push({x:x-side*pitch/4,z,side});
      b.box(steel,.112,.108,.196,x,-.148,z+.18);
      b.box(black,.052,.507,.085,bearing,-.416,z+.092,.39);
      b.pin(steel,.071,.149,bearing-side*.05,-bladeDrop,z,0,side*.285,half);
      b.bolt(bearing-side*.133,-bladeDrop,z+side*.024,0,0,half);
    }
  }
  b.rail(paint,.126,.151,2.13,0,0,-3.997);
  b.hose([[0,.06,-3.01],[0,.13,-3.39],[.18,.174,-3.92],[.03,.103,-4.21],[0,.091,-5.01]]);
  b.rail(paint,width-.026,.146,.118,0,-.107,-5.78);
  b.rail(paint,width-.056,.135,.134,0,.009,-4.08);
  for (const s of sides) {
    const x=s*(width/2-.095), tip=s*(width/2-.045);
    b.rail(paint,.129,.167,2.14,x,0,-4.01);
    b.plate(paint,tip,.063,[[-5.02,.061],[-5.38,.073],[-5.9,-.05],[-6.118,-.619],
      [-5.945,-.66],[-5.771,-.212],[-5.06,-.103]]);
    b.pin(steel,.076,.113,tip,-.58,-6.01,0,0,half);
    b.bolt(tip+s*.064,-.58,-6.01,0,0,half);
    b.pin(silver,.043,.145,tip,0,-5.10,0,0,half);
    for (const z of [-2.96,-4.08,-5.01]) {
      b.box(paint,.176,.023,.27,x,.091,z);
      for (const k of sides) b.bolt(x,.114,z+k*.095);
    }
    // Depth adjusters run down to the roller beam.
    const u=x*.64;
    b.plate(paint,u,.054,[[-5.2,.02],[-5.08,.24],[-4.91,.254],[-4.81,.02]]);
    b.pin(silver,.026,.865,u,.067,-5.395,half-.35);
    b.pin(black,.056,.5,u,.124,-5.244,half-.35);
    b.pin(silver,.038,.154,u,.196,-5.04,0,0,half);
    b.box(steel,.12,.143,.18,u,-.106,-5.78);
    for (const k of sides) b.pin(silver,.009,.164,u+.045*k,-.108,-5.89,-.25);
    b.hose([[u,.17,-5.13],[u*.89,.267,-5.06],[u*.8,.129,-4.91],[x,.116,-4.73],[x,.099,-4.08]]);
  }
  b.build('Speedtiller frame and individual disc arms');
  // All three sections roll at the same speed. Share the rigid geometry
  // and the animated instance buffer, keeping each wing on its own pivot.
  const rollers=[roller];
  function addWing(hinge,s) {
    const wing=section.clone();
    wing.getObjectByName(plates.name).instanceMatrix=plates.instanceMatrix;
    rollers.push(wing.getObjectByName(roller.name));
    wing.position.set(s*width/2,-hingeY,0);
    hinge.add(wing);
    return wing;
  }
  let spin=0;
  function roll(distance) {
    for (const r of rollers) r.rotation.x+=distance/basketR;
    spin+=distance*Math.cos(.285)/speedR;
    for (let i=0;i<mounts.length;i++) {
      const {x,z,side}=mounts[i];
      // Flip the dish for the second rank without reversing its travel.
      matrix.makeRotationY(side*.285+(side<0 ? Math.PI : 0));
      matrix.multiply(rotation.makeRotationX(side*spin+i*.07)).setPosition(x,-bladeDrop,z);
      plates.setMatrixAt(i,matrix);
    }
    plates.instanceMatrix.needsUpdate=true;
  }
  roll(0);
  return {roll,addWing};
}

function speedtiller(frame,D) {
  const b=assembly(frame), paint=D.color, wings=[], pivot=sectionWidth/2;
  const sections=speedSection(frame,paint);
  headstock(b,paint);
  b.rail(paint,sectionWidth-.03,.18,.165,0,0,-2.67);
  b.pin(paint,.091,2.1,0,-.105,-4.96,0,0,half);
  // The folding rams pivot on the central mast in the transverse plane.
  const mast=new T.Group();
  mast.rotation.y=half; mast.position.z=-4.08; frame.add(mast);
  for (const s of sides) {
    b.rail(paint,.117,.17,1.42,s*.477,0,-3.33);
    b.plate(paint,s*.043,.042,[[-4.53,.045],[-4.14,.89],[-4.017,.89],[-3.62,.04]]);
    b.rail(paint,.084,.098,1.22,s*.045,.406,-3.62,.68);
    b.pin(silver,.04,.223,s*.069,.824,-4.08,half);
    b.hose([[s*.074,.15,-2.57],[s*.114,.18,-2.86],[s*.39,.154,-3.23],
      [s*.39,.185,-3.73],[s*.13,.501,-3.99],[s*.146,.817,-4.08]]);
    const hinge=new T.Group(), lug=assembly(hinge);
    hinge.name='Speedtiller wing';
    hinge.position.set(s*pivot,hingeY,0);
    frame.add(hinge);
    const section=sections.addWing(hinge,s);
    for (const z of [-2.97,-4.08,-5.01]) {
      b.box(paint,.14,.119,.112,s*(pivot-.064),.084,z);
      b.pin(steel,.061,.228,s*pivot,hingeY,z,half);
      b.pin(silver,.032,.274,s*pivot,hingeY,z,half);
      for (const k of sides) lug.box(paint,.142,.125,.04,s*.066,-.015,z+k*.079);
    }
    lug.box(paint,.174,.176,.158,s*.68,.038,-4.08);
    lug.pin(silver,.041,.191,s*.68,.079,-4.08,half);
    lug.box(0xc3361e,.159,.06,.011,s*(sectionWidth-.22),-.201,-5.845);
    decal(section,'SPEEDTILLER',0,-.103,-5.842,.94,.105,Math.PI);
    decal(section,'K-LINE',s*(pivot-.029),0,-3.55,.51,.12,s*half);
    lug.build('Wing pivot plates');
    wings.push({s,hinge,move:ram(mast,0,1.18)});
  }
  decal(frame,'K-LINE',0,-.1,-5.842,.51,.118,Math.PI);
  b.build('Speedtiller mast and headstock');
  return (fold,distance)=>{
    const a=fold*half;
    for (const {s,hinge,move} of wings) {
      hinge.rotation.z=s*a;
      move(.824,s*.069,hingeY+.68*Math.sin(a)+.079*Math.cos(a),
        s*(pivot+.68*Math.cos(a)-.079*Math.sin(a)));
    }
    if (distance && fold===0) sections.roll(distance);
  };
}

// The wheel arms swing in an arc as the frame lifts. Keep the hitch eye on
// the tractor, tyres on the ground and the correct pins at both ends of each ram.
export function buildTrailedTool(D) {
  const root=new T.Group(), body=new T.Group(), rip=D.id==='ripper', till=D.id==='tiller';
  root.add(body);
  const discs=D.id==='disc' ? countrywide(body,D) : [];
  if (rip) rhino(body,D);
  const speed=till && speedtiller(body,D);
  const towBar=tongue(root,D.color,rip ? 2.69 : 2.53,rip);
  const tyres=wheels(root,D), R=tyres.position.y;
  const mount=rip ? -4.36 : till ? -4.96 : -5.55;
  const pivot=rip ? -.04 : till ? -.105 : -.133;
  const armLength=rip ? 1.12 : till ? .925 : .94;
  const axle=assembly(body), lift=[];
  for (const s of sides) {
    const x=s*(rip ? 1.745 : till ? .754 : 1.06);
    axle.rail(D.color,.12,.14,armLength,x,0,armLength/2);
    axle.pin(steel,.09,.145,x,0,0,0,0,half);
    axle.pin(silver,.044,.17,x,0,0,0,0,half);
    axle.pin(D.color,.12,.125,x,0,armLength,0,0,half);
    if (rip) lift.push(ram(body,x,.79));
  }
  // The central wheel ram pulls a crank on the rockshaft.
  const depth=discs.length && ram(body,0,.91);
  if (depth) {
    axle.box(D.color,.133,.5,.122,0,.193,-.118,-.55);
    axle.pin(silver,.048,.19,0,.47*Math.cos(.55),-.47*Math.sin(.55),0,0,half);
  }
  const arms=axle.build('Wheel arms',0,pivot,mount);
  return {root,pose(low,tow,distance,fold) {
    const y=rip ? 1.25-.62*low : till ? 1.24-.37*low : 1.37-.38*low;
    body.position.y=y;
    body.position.z=towBar(tow==='rx' ? .751 : .57,y,tow);
    const drop=y+pivot-R;
    const run=Math.sqrt(armLength*armLength-drop*drop);
    arms.rotation.x=Math.atan2(drop,run);
    tyres.position.z=body.position.z+mount+run;
    tyres.rotation.x+=distance/R;
    for (const move of lift) move(.551,mount,R-y,mount+run);
    if (depth) {
      const a=arms.rotation.x-.55;
      depth(.3,-4.045,pivot+.47*Math.cos(a),mount+.47*Math.sin(a));
      if (low>.68) for (const d of discs) d.rotation.x+=distance*Math.cos(d.parent.rotation.y)/radius;
    }
    if (speed) speed(fold,low>.85 ? distance : 0);
  }};
}

// The little tractor carries its tank on a separate front cradle. The two
// stands stay with it when parked and the mounting rails follow the bonnet.
export function buildFrontTank() {
  const root=new T.Group(), b=assembly(root), feet=assembly(root), mount=assembly(root);
  const white=0xe5e7e0, green=0x265537, brass=0xb1955d, y=1.7, R=.626;
  const profile=[];
  for (const s of sides) {
    for (let i=0;i<=10;i++) {
      const a=half*(s<0 ? 1-i/10 : i/10);
      profile.push(new T.Vector2(R*Math.cos(a),s*(1.16+.372*Math.sin(a))));
    }
  }
  b.add(new T.LatheGeometry(profile,44),white,0,y,0,0,0,half);
  for (const s of sides) {
    b.add(new T.TorusGeometry(R,.009,5,44),0xc4c5bc,s*1.16,y,0,0,half);
    b.pin(white,.083,.031,s*1.531,y,0,0,0,half);
    b.bolt(s*1.554,y,0,0,0,half);
    // Saddles, retaining bands, tie-down eyes and two low work lamps.
    b.plate(white,s*.805,.103,[[-.52,.904],[-.515,1.38],[-.384,1.194],[-.207,1.08],[.208,1.08],
      [.385,1.195],[.514,1.38],[.52,.904]]);
    b.add(new T.CylinderGeometry(.635,.635,.053,44,1,true),0xd7d9d4,s*.805,y,0,0,0,half);
    b.add(new T.TorusGeometry(.058,.019,6,16),white,s*.91,y+.657,0);
    b.box(white,.18,.04,.086,s*.91,y+.624,0);
    b.rail(green,.14,.136,1.184,s*.806,.939,0);
    b.pin(black,.122,.10,s*.512,.976,.577,half);
    b.pin(0xfff9ce,.095,.021,s*.512,.976,.635,half);
    for (let k=0;k<6;k++) b.pin(silver,.014,.018,s*.512+.06*Math.sin(k*1.047),.976+.06*Math.cos(k*1.047),.652,half);
    b.pin(steel,.021,.204,s*.512,.94,.53);
    // Painted handles and the narrow guards visible over the bonnet.
    b.plate(white,s*.455,.032,[[-.23,2.285],[-.115,2.511],[.05,2.497],[.20,2.283]]);
    b.pin(steel,.033,.17,s*.239,2.39,-.048);
    b.pin(brass,.049,.072,s*.239,2.394,-.048);
    b.add(new T.TorusGeometry(.071,.014,6,14),0xad2820,s*.239,2.51,-.048,half);
    b.box(0xab271b,.151,.018,.023,s*.239,2.51,-.048);
    for (const k of sides) {
      feet.box(steel,.076,.937,.076,s*.805,.469,k*.391);
      feet.box(0x626a65,.11,.31,.11,s*.805,.794,k*.391);
    }
    feet.box(steel,.163,.052,1.01,s*.805,.026,0);
    mount.rail(green,.151,.144,1.58,s*.365,.937,-.638);
    mount.plate(green,s*.365,.105,[[-1.445,.93],[-1.45,1.4],[-1.24,1.42],[-.639,.997]]);
    mount.hose([[s*.125,2.398,-.04],[s*.21,2.369,-.31],[s*.286,2.082,-.63],
      [s*.428,1.748,-.928],[s*.525,1.44,-1.19]],.032,s<0 ? 0x297655 : 0x216147);
  }
  b.rail(green,1.824,.142,.185,0,.944,.426);
  b.rail(green,1.825,.147,.175,0,.946,-.461);
  b.box(steel,.59,.078,.112,0,2.379,-.043);
  b.pin(silver,.062,.103,0,2.454,-.042);
  b.build('BIG N ammonia tank');
  const legs=feet.build('Tank parking stands'), rails=mount.build('Front mounting rails');
  // Curve the front lettering around the shell.
  const c=document.createElement('canvas'); c.width=768; c.height=384;
  const p=c.getContext('2d');
  p.fillStyle='#141c20'; p.font='italic 1000 217px serif'; p.fillText('BIG',48,227,436);
  p.lineJoin='round'; p.lineWidth=44; p.strokeStyle='#172327'; p.beginPath();
  p.moveTo(68,252); p.lineTo(512,252); p.lineTo(527,73); p.lineTo(665,251); p.lineTo(686,58);
  p.stroke(); p.lineWidth=27; p.strokeStyle='#51b793'; p.stroke();
  p.font='900 46px sans-serif'; p.fillText('ANHYDROUS AMMONIA',47,344,645);
  const map=new T.CanvasTexture(c); map.colorSpace=T.SRGBColorSpace; map.anisotropy=4;
  const front=new T.PlaneGeometry(1.456,.726,1,22), pos=front.attributes.position;
  for (let i=0;i<pos.count;i++) {
    const a=pos.getY(i)/R;
    pos.setXYZ(i,pos.getX(i),(R+.005)*Math.sin(a),(R+.005)*Math.cos(a));
  }
  front.computeVertexNormals();
  const mark=new T.Mesh(front,new T.MeshPhongMaterial({map,transparent:true,depthWrite:false}));
  mark.position.y=y; root.add(mark);
  return {root,legs,rails};
}

// Cotton is grown on one-metre rows. Keep the outer half-row on each
// side in the working width, including when checking for standing plants.
const rowCount=8, rowPitch=1, rowWidth=rowCount*rowPitch;
const rowCentres=Array.from({length:rowCount},(_,i)=>(i+.5)*rowPitch-rowWidth/2);
export const gasRigSize={
  label:`${rowCount}-row gas rig`, mounted:true, rows:rowCount, width:rowWidth, transport:rowWidth
};

// Three-point toolbar. Its short headstock stays square to the tractor,
// including in reverse. The row units lift together at the headland.
export function buildGasRig() {
  const root=new T.Group(), bar=new T.Group();
  root.add(bar);
  const b=assembly(bar), wheels=assembly(bar), coulters=assembly(bar);
  const grey=0x849492, rust=0x72523d, worn=0x54483e;
  const edge=rowWidth/2;
  for (const z of [-.65,-1.56]) b.rail(grey,rowWidth-.02,.175,.163,0,0,z);
  for (const s of sides) {
    for (const x of [.41,1.23,2.77,edge-.23]) {
      b.rail(grey,.17,.149,1.068,s*x,.034,-1.105);
      for (const z of [-.65,-1.56]) {
        b.box(worn,.216,.026,.24,s*x,.117,z);
        for (const k of sides) b.bolt(s*x,.143,z+k*.085);
      }
    }
    b.plate(grey,s*.347,.087,[[-.84,-.09],[-.686,.416],[-.563,.53],[-.48,.516],[.036,-.128],[.036,-.212]]);
    b.pin(silver,.046,.196,s*.346,-.147,-.014,0,0,half);
    b.pin(steel,.044,.195,s*.27,.334,-.415,0,0,half);
    b.hose([[s*.132,.334,-1.01],[s*.146,.548,-.83],[s*.229,.567,-.476],[s*.212,.334,-.415]],.025);
    // White-rim gauge wheels on the front corners of the toolbar.
    const x=s*(edge-.21);
    b.plate(grey,x,.104,[[-.825,.028],[-.534,.06],[-.216,-.448],[-.378,-.529]]);
    b.pin(rust,.081,.245,x,-.425,-.329,0,0,half);
    wheels.add(new T.LatheGeometry([[.16,-.113],[.286,-.123],[.326,-.088],[.326,.088],[.286,.123],[.16,.113]]
      .map(p=>new T.Vector2(...p)),26),0x252426,x,0,0,0,0,half);
    wheels.pin(0xe1dfd1,.187,.213,x,0,0,0,0,half);
    wheels.pin(rust,.066,.256,x,0,0,0,0,half);
    for (let i=0;i<6;i++) wheels.pin(steel,.023,.224,x,.124*Math.cos(i*1.047),.124*Math.sin(i*1.047),0,0,half);
    for (let i=0;i<24;i++) {
      const a=i*Math.PI/12;
      wheels.box(steel,.184,.014,.03,x,.326*Math.cos(a),.326*Math.sin(a),a);
    }
    b.box(0xb12719,.175,.069,.014,s*(edge-.186),.012,-1.648);
  }
  b.pin(steel,.067,.877,0,.43,-.625,0,0,half);
  b.rail(grey,.155,.125,.954,0,.015,-1.12);
  b.pin(grey,.124,.272,0,.176,-1.12);
  b.pin(0x39534f,.171,.082,0,.32,-1.12);
  for (const x of rowCentres) {
    b.hose([[.035*x,.331,-1.14],[.41*x,.478,-1.23],[.78*x,.226,-1.26],
      [x,.187,-1.48],[x+.057,.024,-1.854],[x+.04,-.588,-1.897]],.017);
    b.box(rust,.177,.224,.263,x,.007,-1.56);
    b.plate(worn,x,.065,[[-1.638,.085],[-1.867,.044],[-1.947,-.415],[-1.878,-.694],
      [-1.672,-.761],[-1.772,-.49],[-1.776,-.215],[-1.576,-.071]]);
    b.plate(0xa69d8f,x,.103,[[-1.895,-.677],[-1.792,-.587],[-1.5,-.754],[-1.88,-.756]]);
    b.pin(rust,.066,.216,x,-.024,-1.69,0,0,half);
    b.pin(silver,.035,.239,x,-.024,-1.69,0,0,half);
    b.pin(rust,.059,.655,x,.06,-1.121,half);
    for (let k=0;k<9;k++) b.pin(worn,.073,.032,x,.06,-.88-k*.055,half);
    b.plate(steel,x+.064,.046,[[-.788,-.021],[-.621,-.021],[-.884,-.592],[-1.003,-.572]]);
    coulters.pin(worn,.221,.017,x,0,0,0,0,half);
    coulters.add(new T.TorusGeometry(.218,.007,4,24),0xb8aa96,x,0,0,0,half);
    coulters.pin(rust,.069,.207,x,0,0,0,0,half);
  }
  b.build(gasRigSize.label);
  const tyre=wheels.build('Gauge wheels',0,-.425,-.329,iron);
  const discs=coulters.build('Coulters',0,-.536,-.923);
  const links=sides.map(s=>ram(root,s*.347,.18));
  return {root,pose(low,tow,distance) {
    const lift=tow ? 1-low : 0;
    bar.position.y=.757+.475*lift;
    bar.rotation.x=.09*lift;
    for (const move of links) move(.605,.145,bar.position.y-.142,-.058);
    if (lift<.12) {
      tyre.rotation.x+=distance/.332;
      discs.rotation.x+=distance/.224;
    }
  }};
}

// Deere 1705 wide-row integral planter set up for GPS guidance.
export const planterSize={
  label:'JD 1705 planter', mounted:true, rows:rowCount, width:rowWidth, transport:rowWidth
};
const deere=0x138139, darkGreen=0x12542c, maize=0xffcf14, rubber=0x222328;

// Two bead seats and rounded shoulders, with the axle along local X.
function planterTyre(b,x,r,w,rim,colour) {
  const h=w/2;
  const profile=[[rim,-h*.88],[r*.84,-h],[r*.96,-h*.86],[r,-h*.56],
    [r,h*.56],[r*.96,h*.86],[r*.84,h],[rim,h*.88]];
  b.add(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),24),rubber,x,0,0,0,0,half);
  b.pin(colour,rim+.003,w*.86,x,0,0,0,0,half);
  b.pin(steel,r*.26,w*.97,x,0,0,0,0,half);
  b.pin(silver,r*.105,w+.014,x,0,0,0,0,half);
  for (let i=0;i<5;i++) {
    const a=i*2*Math.PI/5;
    b.pin(silver,.009,w*.91,x,r*.44*Math.cos(a),r*.44*Math.sin(a),0,0,half);
  }
}

function planterUnits(bar) {
  const u=assembly(bar,rowCentres), openers=assembly(bar,rowCentres), closing=assembly(bar,rowCentres);
  // Parallel links and the downforce bellows behind each toolbar clamp.
  u.box(darkGreen,.246,.3,.08,0,.708,-.786);
  for (const s of sides) {
    for (const y of [.54,.742]) {
      u.box(deere,.042,.066,.588,s*.102,y+.049,-1.072,-.17);
      for (const z of [-.824,-1.32]) u.pin(silver,.022,.05,s*.11,y+(z> -1 ? .091 : .008),z,0,0,half);
    }
    u.box(deere,.041,.31,.075,s*.105,.588,-1.322);
    u.plate(deere,s*.085,.038,[[-1.28,.55],[-1.79,.52],[-1.944,.38],[-1.832,.35],[-1.52,.432],[-1.291,.416]]);
  }
  for (const y of [.585,.635,.685]) u.pin(black,.081,.041,0,y,-1.095);
  u.box(deere,.23,.073,.5,0,.513,-1.565);
  u.pin(black,.173,.216,0,.676,-1.538,0,0,half);
  u.pin(steel,.127,.236,0,.676,-1.538,0,0,half);
  u.pin(black,.066,.249,0,.676,-1.538,0,0,half);
  // Seed tube, vacuum hose and tapered yellow bin with a rolled lip and lid.
  u.box(black,.054,.406,.064,0,.31,-1.635,.18);
  u.hose([[.122,.691,-1.54],[.217,.752,-1.35],[.215,.984,-.867],[.152,1.268,-.665]],.035);
  u.pin(steel,.044,.127,.152,1.23,-.665);
  const bin=new RoundedBoxGeometry(.451,.498,.698,2,.052);
  const pos=bin.attributes.position;
  for (let k=0;k<pos.count;k++) {
    const t=pos.getY(k)/.498+.5;
    pos.setX(k,pos.getX(k)*(.78+.22*t));
    pos.setZ(k,pos.getZ(k)*(.63+.37*t)+.048*(1-t));
  }
  bin.computeVertexNormals();
  u.add(bin,maize,0,1.032,-1.535);
  u.rail(0xe7a50c,.46,.028,.704,0,1.265,-1.535);
  u.rail(black,.48,.055,.73,0,1.302,-1.535);
  u.rail(steel,.413,.014,.661,0,1.335,-1.535);
  u.box(black,.113,.054,.036,0,1.288,-1.897);
  u.box(0xf3edc8,.148,.063,.009,0,1.093,-1.854,-.16);
  u.box(black,.142,.015,.01,0,1.11,-1.857,-.16);
  // Paired opener discs between the rubber depth wheels, followed by
  // the narrower closing wheels on the spring-loaded tail.
  for (const s of sides) {
    openers.pin(0x565554,.218,.012,s*.021,0,0,0,s*.074,half);
    planterTyre(openers,s*.129,.207,.161,.136,steel);
    u.plate(deere,s*.094,.028,[[-1.76,.469],[-1.78,.377],[-2.18,.124],[-2.246,.188],[-2.012,.41]]);
    planterTyre(closing,s*.051,.164,.082,.111,0x313235);
  }
  u.box(deere,.194,.044,.233,0,.343,-2.026,.47);
  u.pin(steel,.025,.21,0,.404,-2.023,-.67);
  u.pin(silver,.016,.14,0,.523,-2.116,-.67);
  u.pin(black,.022,.097,0,.568,-2.153,0,0,half);
  u.box(deere,.052,.278,.051,-.106,.614,-1.83);
  u.box(0xff6630,.045,.217,.012,-.106,.638,-1.862);
  u.build('1705 row units');
  return [openers.build('Planter gauge wheels',0,.207,-1.554,iron),
    closing.build('Closing wheels',0,.164,-2.162,iron)];
}

export function buildPlanter() {
  const root=new T.Group(), bar=new T.Group();
  root.add(bar);
  const b=assembly(bar), drive=assembly(bar), legs=assembly(bar);
  const [gauge,press]=planterUnits(bar);
  b.rail(deere,rowWidth-.036,.229,.237,0,.703,-.651);
  b.pin(black,.055,rowWidth-.45,0,1.269,-.665,0,0,half);
  for (const x of rowCentres) {
    b.pin(steel,.062,.094,x+.152,1.269,-.665,0,0,half);
    b.rail(deere,.064,.504,.064,x-.076,1.02,-.656);
  }
  // Central vacuum blower, ducting and slow-moving vehicle triangle.
  b.rail(darkGreen,.37,.636,.211,0,1.121,-.648);
  b.pin(deere,.286,.215,0,1.375,-.619,half);
  b.pin(black,.222,.24,0,1.375,-.619,half);
  b.pin(steel,.152,.254,0,1.375,-.619,half);
  b.hose([[0,1.55,-.612],[.27,1.622,-.636],[.442,1.28,-.663]],.062);
  for (const [r,c,z] of [[.244,0xc5361c,-.809],[.194,0xff6c1a,-.82]]) {
    b.add(new T.CylinderGeometry(r,r,.018,3),c,0,1.548,z,-half);
  }
  for (const s of sides) {
    // Lower pins and top link mast.
    b.plate(deere,s*.347,.07,[[-.76,.637],[-.69,1.05],[-.48,1.152],[.048,.615],[.04,.517]]);
    b.pin(silver,.036,.223,s*.347,.592,-.03,0,0,half);
    b.pin(steel,.038,.181,s*.347,1.04,-.515,0,0,half);
    b.box(steel,.053,.876,.061,s*.891,1.241,-.65);
    for (const [y,c] of [[1.668,0xf9a41b],[1.55,0xcf2218]]) {
      b.box(black,.17,.115,.09,s*.891,y,-.65);
      b.box(c,.135,.079,.103,s*.891,y,-.65);
    }
    // Ground drive wheels and tread bars sit in the gaps between rows.
    const x=s*3;
    b.plate(deere,x,.095,[[-.544,.624],[-.706,.788],[-1.36,.36],[-1.224,.274]]);
    b.pin(steel,.054,.266,x,.348,-1.292,0,0,half);
    planterTyre(drive,x,.337,.207,.19,maize);
    for (let i=0;i<18;i++) {
      const a=i*Math.PI/9;
      drive.box(0x2b2c2c,.204,.021,.043,x,.337*Math.cos(a),.337*Math.sin(a),a,0,0);
    }
    // Flush end caps and reflective strips keep the toolbar ends low.
    const tip=s*rowWidth/2;
    b.box(darkGreen,.014,.225,.232,tip-s*.011,.703,-.651);
    b.box(0xff6522,.004,.068,.181,tip-s*.002,.702,-.651);
    b.box(0xff6522,.226,.062,.016,tip-s*.142,.704,-.775);
    legs.box(deere,.067,.652,.064,tip-s*.14,.35,-.619);
    legs.box(darkGreen,.161,.038,.164,tip-s*.14,.019,-.619);
  }
  b.pin(steel,.038,.898,0,1.04,-.515,0,0,half);
  b.build('John Deere 1705');
  const tyres=drive.build('Planter drive tyres',0,.348,-1.292,iron);
  const stands=legs.build('Parking legs');
  for (const s of sides) {
    decal(bar,'JOHN DEERE',s*3.715,1.063,-1.547,.478,.139,s*half,'#0d5f2c');
    decal(bar,'1705',s*2.432,.706,-.528,.448,.129,0,'#ffdc27');
  }
  const links=sides.map(s=>ram(root,s*.347,.19));
  return {root,pose(low,tow,distance) {
    const lift=tow ? 1-low : 0;
    stands.visible=!tow;
    bar.position.y=.43*lift;
    bar.rotation.x=.058*lift;
    for (const move of links) move(.605,.145,.592+bar.position.y,-.03);
    if (lift<.12) {
      gauge.rotation.x+=distance/.207;
      press.rotation.x+=distance/.164;
      tyres.rotation.x+=distance/.348;
    }
  }};
}

// A three-point cotton lister. A shared middlebuster throws soil both ways
// between beds. Half bodies on the ends throw only into the working width.
export const listerSize={
  label:'8-row lister',mounted:true,rows:rowCount,width:rowWidth,transport:rowWidth+.19
};
const enamel=0xb0def4, primer=0x76aabe, rust=0x945334;

// Both box beams share a small paint map. Chip the folded edges and the
// steel under the clamps, leaving most of the sun-faded blue intact.
function listerBeams(frame,h,front,rear){
  const c=document.createElement('canvas'),p=c.getContext('2d');
  c.width=2048;c.height=128;
  let seed=1821;
  const random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
  for(let row=0;row<2;row++){
    p.save();p.translate(0,row*64);
    p.beginPath();p.rect(0,0,c.width,64);p.clip();
    const paint=p.createLinearGradient(0,0,0,64);
    paint.addColorStop(0,'#85b4c9');paint.addColorStop(.08,'#bfe7f9');
    paint.addColorStop(.74,'#a9d9f2');paint.addColorStop(1,'#83a7b3');
    p.fillStyle=paint;p.fillRect(0,0,c.width,64);
    for(let i=0;i<96;i++){
      const x=i<17?i*128:random()*c.width,top=random()<.5;
      const y=i<17?2:random()<.83?(top?1:62):random()*64;
      const size=i<17?5+random()*8:2+random()*8;
      const stain=p.createRadialGradient(x,y,0,x,y,size*1.65);
      stain.addColorStop(0,'#995025bd');stain.addColorStop(1,'#bc723700');
      p.fillStyle=stain;p.fillRect(x-size*2,y-size*2,4*size,4*size);
      // Thin rust bleeds run down from the bolts. Scuffs follow the tube.
      if(y<4 && random()<.46){
        const drip=p.createLinearGradient(x,y,x,y+6+random()*32);
        drip.addColorStop(0,'#8c4b28ad');drip.addColorStop(1,'#9c5e3600');
        p.fillStyle=drip;p.fillRect(x,y,1+random()*2,38);
      }
      for(let j=0;j<size*3;j++){
        const dx=(random()-random())*size,dy=(random()-random())*size;
        p.fillStyle=j%3===0?'#a7592c':j%3===1?'#6a402e':'#743e23ca';
        p.beginPath();p.ellipse(x+dx*1.8,y+dy*.68,.5+random()*2.8,.5+random(),dx*.034,0,Math.PI*2);p.fill();
      }
    }
    p.restore();
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const rails=[front,rear].map((z,i)=>{
    const g=new RoundedBoxGeometry(8,.185,.189,1,.009),uv=g.attributes.uv;
    for(let j=0;j<uv.count;j++)uv.setY(j,(i+.01+.98*uv.getY(j))*.5);
    return g.translate(0,h,z);
  });
  const tubes=new T.Mesh(mergeGeometries(rails),new T.MeshPhongMaterial({map,shininess:21,specular:0x252b30}));
  tubes.name='Lister box beams';frame.add(tubes);
}

// A point on the rolled steel wing, measured from the shank. The inner
// edge follows the shin. The tip sweeps back, then curls over the hill.
function wingPoint(side,t,v){
  const roll=Math.sin(Math.PI*v);
  // Clip the top corner back towards the shank to round the outer tip.
  t-=.092*Math.max(0,10*t-9)*Math.max(0,6*v-5)**2;
  const x=.026+t*(.423-.045*roll-.065*v*v);
  const y=-.116+.19*t*t+v*(.345+.19*t*(1-t))+.013*t*v;
  const z=.03-.544*t-v*(.27-.183*t)-roll*(.037+.045*t);
  return new T.Vector3(x*side,y,z);
}

function mouldboard(side){
  // Separate the scoured share, joint and mouldboard with closely spaced
  // bands. The back is darker, with more retained dirt under the lip.
  const bands=[0,.04,.17,.19,.2,.22,.4,.62,.78,.93,.985,1];
  const face=[0xdad8c9,0xaca89e,0x89857c,0x3e3935,0x332c29,0x969796,
    0xabaea8,0x97948a,0x807869,0x705745,0x644635,0xae9580];
  const back=[0xb9b4ab,0x807871,0x736458,0x433932,0x392d25,0x5d4b40,
    0x695548,0x685348,0x5d514a,0x765440,0x834b2e,0x9e8068];
  const pos=[],rgb=[],idx=[],steps=10,n=bands.length;
  for(const rear of [false,true]){
    const start=pos.length/3;
    for(let i=0;i<=steps;i++)for(let j=0;j<n;j++){
      const v=bands[j],p=wingPoint(side,i/steps,v);
      p.z+=rear?-.009:v<.19?.006:0;
      p.toArray(pos,pos.length);
      const colour=new T.Color((rear?back:face)[j]);
      colour.multiplyScalar(.94+.11*Math.cos(7*i+5*j)-.26*(1-i/steps)**3).toArray(rgb,rgb.length);
      if(i && j){
        const b=start+i*n+j,a=b-n;
        if(rear===(side>0))idx.push(a-1,b,b-1,a-1,a,b);
        else idx.push(a-1,b-1,b,a-1,b,a);
      }
    }
  }
  // Close the perimeter without smoothing the edge into the broad faces.
  const count=(steps+1)*n;
  function rim(a,b){
    const k=pos.length/3;
    for(const i of [a,b,b+count,a+count]){
      pos.push(pos[3*i],pos[3*i+1],pos[3*i+2]);
      rgb.push(.19,.146,.115);
    }
    idx.push(k,k+1,k+2,k,k+2,k+3);
  }
  for(let i=0;i<steps;i++){
    rim(i*n,(i+1)*n);rim((i+2)*n-1,(i+1)*n-1);
  }
  for(let j=0;j<n-1;j++){
    rim(j+1,j);rim(steps*n+j,steps*n+j+1);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.setIndex(idx);g.computeVertexNormals();
  return g;
}

// A stay carries the wing load back to the standard. Place its mounting
// bolts on the curve itself so the heads sit flush on the working face.
function listerWing(body,s){
  body.add(mouldboard(s));
  const start=new T.Vector3(s*.026,.248,-.382);
  const end=wingPoint(s,.7,.62);
  end.z-=.043;
  const centre=start.clone().lerp(end,.5),dir=end.clone().sub(start);
  const stay=new T.BoxGeometry(.022,.047,dir.length()+.043);
  stay.lookAt(dir);
  body.add(stay,0x48433e,...centre);
  for(const [t,v] of [[.23,.1],[.72,.1],[.24,.55],[.7,.62]]){
    const p=wingPoint(s,t,v);
    const normal=wingPoint(s,t+.001,v).sub(p).cross(wingPoint(s,t,v+.001).sub(p)).normalize().multiplyScalar(s);
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),normal);
    const cap=new T.CylinderGeometry(.014,.019,.007,8).applyQuaternion(q);
    body.add(cap,0x514c46,...p.clone().addScaledVector(normal,v<.19?.005:.001));
    // The outer bolt also passes through the stay.
    const throughStay=t===.7;
    if(throughStay){
      const boss=new T.CylinderGeometry(.025,.025,.038,8).applyQuaternion(q);
      body.add(boss,0x574538,...p.clone().addScaledVector(normal,-.025));
    }
    const nut=new T.CylinderGeometry(.017,.017,.021,6).applyQuaternion(q);
    body.add(nut,0xa08e7a,...p.addScaledVector(normal,throughStay?-.054:-.016));
  }
}

export function buildLister(){
  const root=new T.Group(), frame=new T.Group();
  root.add(frame);
  const b=assembly(frame),legs=assembly(frame),w=assembly(frame);
  const front=-.84, rear=-1.71, h=.81, axle=.353;
  listerBeams(frame,h,front,rear);
  for(const z of [front,rear]){
    for(const s of sides)b.box(steel,.014,.161,.168,s*4,h,z);
  }
  for(const s of sides){
    for(const x of [.51,1.52,2.5,3.57]){
      b.rail(enamel,.123,.143,.707,s*x,h,-1.275);
      for(const z of [front,rear]){
        b.box(primer,.188,.015,.25,s*x,h+.101,z);
        for(const k of sides){
          b.pin(rust,.037,.009,s*x,h+.112,z+.082*k);
          b.bolt(s*x,h+.126,z+.082*k);
        }
      }
    }
    // Lower ears, central mast and the long braces taking draft into the back beam.
    b.plate(enamel,.36*s,.077,[[.018,.55],[.049,.642],[-.67,1.321],[-.87,1.301],[-.93,.694],[-.29,.564]]);
    b.plate(primer,.402*s,.015,[[-.157,.663],[-.733,1.215],[-.782,.778]]);
    b.pin(silver,.036,.218,s*.36,.60,-.018,0,0,half);
    b.pin(steel,.048,.12,s*.36,1.237,-.753,0,0,half);
    b.plate(enamel,s*.36,.073,[[-.795,1.287],[-.812,1.175],[-1.67,.844],[-1.8,.907]]);
    b.pin(silver,.025,.115,s*.36,.948,-1.58,0,0,half);
    // Screw-adjusted gauge wheels ride ahead of the two staggered ranks.
    const x=3.47*s;
    b.rail(primer,.108,.51,.102,x,.79,-.66);
    b.plate(enamel,x,.099,[[-.72,.72],[-.59,.682],[-.306,.406],[-.407,.307],[-.717,.462]]);
    b.pin(silver,.024,.254,x,1.045,-.66);
    b.pin(black,.017,.226,x,1.17,-.66,0,0,half);
    b.pin(steel,.069,.345,x,axle,-.38,0,0,half);
    planterTyre(w,x,.34,.235,.185,0xe4ddc1);
    for(let i=0;i<24;i++){
      const a=Math.PI*i/12;
      w.box(0x393331,.207,.022,.042,x,.34*Math.cos(a),.34*Math.sin(a),a,0,0);
    }
    b.box(0x242226,.254,.107,.038,s*3.72,h,rear-.107);
    b.box(0xffb026,.083,.076,.018,s*3.783,h,rear-.133);
    b.box(0xe9391e,.104,.076,.018,s*3.672,h,rear-.133);
    legs.rail(enamel,.074,.75,.081,s*2.55,.397,-1.31);
    legs.box(steel,.219,.044,.273,s*2.55,.023,-1.31);
    decal(frame,'8 ROW   •   1 m',s*2.48,h,rear-.097,.761,.109,Math.PI,'#163957');
  }
  b.pin(steel,.052,.822,0,1.237,-.753,0,0,half);
  b.box(enamel,.6,.117,.118,0,1.115,-.771);
  b.rail(0x294759,.899,.19,.06,0,.978,-1.725);
  decal(frame,'LISTER',0,.978,-1.758,.778,.131,Math.PI,'#dfefef');
  b.build('Lister toolbar');
  // Stagger the shanks so stalks can flow between them. Use one instanced
  // mesh per rank and share the wing profiles between all eight beds.
  const shanks=[[],[]],wings=[[],[]];
  for(let i=0;i<=rowCount;i++){
    const x=(i-rowCount/2)*rowPitch,rank=i%2;
    shanks[rank].push(x);
    for(const s of sides)if(Math.abs(x+s*rowPitch/2)<rowWidth/2)wings[rank].push([x,s]);
  }
  for(const rank of [0,1]){
    const z=rank?front:rear, u=assembly(frame,shanks[rank]);
    u.box(primer,.161,.22,.25,0,h,0);
    u.box(enamel,.184,.023,.316,0,.909,0);
    for(const s of sides){
      u.box(enamel,.022,.321,.241,s*.066,.75,-.126);
      u.pin(rust,.043,.012,s*.08,.701,-.149,0,0,half);
      u.pin(rust,.033,.008,s*.056,.924,.119);
      u.pin(steel,.013,.268,s*.056,.824,.119);
      u.bolt(s*.056,.94,.119);
    }
    u.pin(silver,.029,.18,0,.701,-.149,0,0,half);
    u.pin(black,.033,.18,0,.623,-.203,0,0,half);
    // Swept standard, cast frog, replaceable spear point and shin.
    u.plate(steel,0,.068,[[-.08,.744],[-.238,.732],[-.327,.512],[-.386,.341],
      [-.397,.197],[-.345,.087],[-.212,.04],[-.259,.219],[-.249,.401]]);
    u.plate(0x654431,0,.096,[[-.394,.272],[-.376,.081],[-.253,-.027],
      [-.055,-.092],[-.006,-.054],[-.222,.246]]);
    u.plate(0x6b6560,0,.118,[[-.199,.072],[-.305,-.019],[-.053,-.127],[.112,-.131],[.081,-.096]]);
    u.plate(0xb8b6ac,0,.121,[[.112,-.131],[.079,-.097],[-.087,-.024],[-.079,-.052]]);
    u.plate(0x9d9689,0,.087,[[.028,-.081],[-.114,.114],[-.219,.271],[-.269,.24],[-.162,.067],[-.05,-.074]]);
    for(const y of [.118,.209])u.pin(0x443b35,.016,.025,0,y,-.037-.663*y,half-.58);
    u.pin(0x847364,.024,.128,0,.254,-.35,0,0,half);
    u.build('Lister standards',0,0,z,iron);
    for(const s of sides){
      const xs=wings[rank].filter(([,side])=>side===s).map(([x])=>x);
      const body=assembly(frame,xs);
      listerWing(body,s);
      body.build(s>0?'Lister left wings':'Lister right wings',0,0,z,iron);
    }
  }
  const tyres=w.build('Lister gauge wheels',0,axle,-.38,iron);
  const stands=legs.build('Lister stands');
  const linkage=new T.Group();
  root.add(linkage);
  const links=sides.map(s=>ram(linkage,s*.36,.19));
  const topLink=ram(linkage,0,.54);
  return {root,pose(low,tow,distance){
    const lift=tow?1-low:0;
    frame.position.y=.46*lift;
    frame.rotation.x=.062*lift;
    stands.visible=!tow;
    linkage.visible=!!tow;
    const c=Math.cos(frame.rotation.x),s=Math.sin(frame.rotation.x);
    for(const move of links)move(.605,.145,.6*c+.018*s+frame.position.y,.6*s-.018*c);
    topLink(1.12,.32,1.237*c+.753*s+frame.position.y,1.237*s-.753*c);
    if(tow && lift<.08)tyres.rotation.x+=distance/axle;
  }};
}

// Roadking 3600 dragbucket. The bowl pivots about the tractor pin while
// the trailing arms swing down so all four gauge tyres stay on the road.
export const dragbucketSize={label:'Roadking 3600',width:bladeWidth,transport:bladeWidth+.08,blade:3.04};
export function buildDragbucket() {
  const root=new T.Group(), bowl=new T.Group(), axle=new T.Group(), arms=new T.Group();
  root.add(bowl,arms,axle);
  const b=assembly(bowl), a=assembly(arms), wheels=assembly(axle);
  const lime=0xb7e940, shade=0x8eb828, edge=0x504941, ink='#192117';
  const halfBlade=dragbucketSize.width/2;
  // Rolled mouldboard with a replaceable, bolted cutting edge and skids.
  const back=[[-3.04,.014],[-3.13,.19],[-3.225,.37],[-3.267,.525],
    [-3.25,.69],[-3.2,.845],[-3.14,.94]];
  b.plate(lime,0,bladeWidth,[...back,...back.slice().reverse().map(([z,y])=>[z-.052,y])]);
  b.rail(lime,bladeWidth,.187,.17,0,.914,-3.166);
  b.plate(edge,0,bladeWidth,[[-3.025,0],[-3.072,0],[-3.156,.165],[-3.103,.17]]);
  b.box(0x969184,3.59,.026,.018,0,.018,-3.029,-.44);
  for (let i=-9;i<=9;i++) b.bolt(i*.183,.095,-3.064,half-.45);
  for (const s of sides) {
    const x=s*(halfBlade-.028);
    b.plate(lime,x,.056,[[-1.985,.054],[-2.017,.43],[-2.144,.736],[-2.355,.908],
      [-2.59,.98],[-3.31,.98],[-3.365,.08],[-3.246,.018]]);
    b.rail(steel,.101,.068,1.43,x,.039,-2.672);
    b.box(silver,.104,.058,.08,x,.069,-1.965,-.43);
    for (const z of [-2.2,-2.51,-2.85,-3.16]) b.pin(steel,.018,.077,x,.1,z,0,0,half);
    b.rail(shade,.118,.101,1.13,s*1.707,.144,-2.635);
    b.plate(lime,s*1.682,.114,[[-2.405,.137],[-3.204,.48],[-3.2,.56],[-2.216,.142]]);
    // Box-section A frame, pinned rear lift brackets and gussets.
    const angle=s*.815;
    b.rail(lime,2.315,.195,.147,s*.846,.693,-2.154,0,angle);
    b.box(shade,.218,.224,.238,s*1.69,.69,-2.953);
    b.rail(lime,.104,.128,1.066,s*.84,.817,-2.635);
    b.rail(shade,.165,.036,.222,s*.84,.789,-2.153,0,angle);
    b.bolt(s*.84,.885,-2.173);
    b.bolt(s*1.69,.807,-2.953);
    b.plate(shade,s*.84,.116,[[-3.113,.91],[-3.339,.476],[-3.557,.47],[-3.418,.692],[-3.288,.946]]);
    b.pin(steel,.065,.226,s*.84,.483,-3.419,0,0,half);
    b.plate(lime,s*.84,.084,[[-3.23,.93],[-3.296,1.17],[-3.407,1.17],[-3.45,.922]]);
    b.pin(silver,.04,.148,s*.84,1.109,-3.363,0,0,half);
    a.rail(shade,.133,.124,.86,s*.84,0,-.43);
    a.box(lime,.136,.183,.121,s*.84,.069,-.79);
    b.rail(shade,.116,.135,.81,s*1.44,.51,-3.319,half);
    b.box(black,.235,.107,.056,s*1.44,.867,-3.397);
    b.box(0xe42a13,.189,.075,.012,s*1.44,.866,-3.431);
    b.box(0xff9911,.048,.076,.017,s*1.510,.866,-3.434);
    for (const offset of [-.171,.171]) {
      const cx=s*(.84+offset);
      planterTyre(wheels,cx,.356,.241,.197,0x363735);
      for (let i=0;i<32;i++) {
        const t=i*Math.PI/16;
        wheels.box(0x2a2a27,.211,.014,.041,cx,.354*Math.cos(t),.354*Math.sin(t),t,.085*s);
      }
      for(const d of [-.083,.083])
        wheels.add(new T.TorusGeometry(.343,.013,5,32),rubber,cx+d,0,0,0,half);
    }
  }
  a.pin(steel,.086,2.357,0,0,-.86,0,0,half);
  b.rail(lime,.201,.217,1.88,0,.676,-2.222);
  b.rail(lime,.185,.208,1.279,0,.623,-.786,-.086);
  b.plate(lime,0,.235,[[-.144,.548],[-.598,.539],[-.517,.719],[-.331,.692]]);
  b.box(lime,.221,.052,.186,0,.55,-.166);
  b.add(new T.TorusGeometry(.081,.038,8,30),lime,0,.551,0,half);
  b.add(new T.TorusGeometry(.043,.009,6,24),steel,0,.569,0,half);
  // Twin hoses run down the drawbar, loop over it and split to the rams.
  for (const s of sides) {
    b.hose([[s*.032,.788,-1.01],[s*.035,.819,-1.59],[s*.04,.819,-2.43],
      [s*.05,1.039,-3.036],[s*.576,1.054,-3.171],[s*.82,1.098,-3.38]],.018);
    b.pin(silver,.031,.128,s*.037,.82,-1.881,half);
    for (let i=0;i<2;i++) b.add(new T.TorusGeometry(.257+i*.017,.016,6,36),black,s*.028,.844+.03*i,-1.32,half+.13*s,.12);
  }
  b.build('Roadking bowl');
  a.build('Lift arms');
  const tyres=wheels.build('Rear gauge tyres',0,0,0,iron);
  decal(bowl,'ROADKING',-1.057,.923,-3.077,.818,.14,0,ink);
  decal(bowl,'3600',.64,.923,-3.077,.42,.125,0,ink);
  decal(bowl,'ULTIMATE AG',-.902,.693,-2.101,1.13,.163,-.815,ink);
  decal(bowl,'ROADKING 3600',0,.914,-3.255,1.22,.153,Math.PI,ink);
  const lift=sides.map(s=>ram(root,s*.84,.46));
  return {root,pose(low,tow,distance) {
    const t=tow ? (1-low)*.093 : 0, c=Math.cos(t), sn=Math.sin(t);
    bowl.rotation.x=t;
    bowl.position.set(0,.55*(1-c),-.55*sn);
    const pinY=.55-.067*c+3.419*sn, pinZ=-.067*sn-3.419*c;
    arms.position.set(0,pinY,pinZ);
    arms.rotation.x=-Math.asin((pinY-.362)/.86);
    axle.position.set(0,.362,pinZ-.86*Math.cos(arms.rotation.x));
    for (const move of lift) move(.55+.559*c+3.363*sn,.559*sn-3.363*c,.464,axle.position.z+.047);
    tyres.rotation.x+=distance/.362;
  }};
}
