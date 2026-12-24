import * as THREE from 'three';
import { SERVO, servoPoint, TOWN } from '../warren-road.mjs?v=2';
import { parked } from './detail.mjs?v=2';

const PI=Math.PI, white=0xece9df, teal=0x237884, grey=0x656963, iron=0x252727;
const roof=(pitch,roll=0)=>new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch,0,roll));

// Coonamble Road at Johns Avenue. Keep the mapped 10.6 x 25.4 m shop,
// adding the gabled apron, gas yard, verge island and two driveway cuts.
export function makeServo({sector,batch,label,wall,grainMap}) {
  const [x,z]=servoPoint(0,0);
  const parent=sector(x,z,60);
  parent.position.set(x,0,z); parent.rotation.y=SERVO.yaw;
  const whole=new THREE.Group(), wreck=new THREE.Group();
  parent.add(whole,wreck);
  const b=batch(parent), live=batch(whole), burnt=batch(wreck), parts=[];
  function solid(x,y,z,w,h,d,a=0) {
    const [u,v]=servoPoint(x,z);
    return wall(u-TOWN.x,y,v-TOWN.z,w,h,d,a+SERVO.yaw);
  }
  function breakable(...args) {
    const part=solid(...args);
    part.servo=true;
    parts.push(part);
  }
  const signs=[];
  function lit(...args) {
    const mat=label(...args);
    mat.emissive.setHex(0xb9dfef); mat.emissiveMap=mat.map;
    signs.push(mat);
  }
  // Use the street layer's depth bias even at aircraft altitude.
  const concrete=new THREE.MeshLambertMaterial({map:grainMap,color:0xb9b4aa,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-5});
  function slab(x,z,w,d) {
    const face=new THREE.PlaneGeometry(w,d), uv=face.attributes.uv;
    for (let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*w/6,uv.getY(i)*d/6);
    const apron=new THREE.Mesh(face,concrete);
    apron.rotation.x=-PI/2; apron.position.set(x,.26,z); apron.receiveShadow=true;
    parent.add(apron);
  }
  slab(-8.5,-5,29,48);
  for (const i of [-20,-14,-8,-2,4,10,16]) b.box(0x948e85,-11.5,.272,i,22.9,.012,.03);
  for (const [mid,len] of [[-20,18],[11,16]]) slab(-26,mid,6.1,len);
  b.box(0x988c79,-26,.27,-4,5.8,.15,14);
  b.box(0x8c8950,-26,.35,-4,5.4,.04,13.6);
  b.post(0x765947,-26,.3,-4,.18,9.5);
  b.box(iron,-26,8.66,-4,3,.17,.17);
  b.post(0xb8362e,-26,.36,-7,.35,1.05);
  b.post(0xedede0,-26,1.33,-7,.39,.09);
  solid(-26,4.86,-4,.36,9.2,.36);
  // Sign is readable from both directions, even before the turn into town.
  b.box(teal,-26,2.56,-9.65,.31,4.48,.31);
  b.box(white,-26,5.91,-9.65,5.4,2.25,.22);
  solid(-26,2.56,-9.65,.31,4.48,.31);
  for(const side of [-1,1]) {
    lit(parent,"UNCLE CLARRIE'S",'#156672','white',-26,6.27,-9.65+side*.135,side===1?0:PI,5.27,1.32);
    lit(parent,'FUEL   •   TAKEAWAY','#f3e9d6','#243a42',-26,5.19,-9.65+side*.135,side===1?0:PI,5.24,.75);
  }

  b.box(0xd4d3c8,5.3,2.08,0,10.6,3.75,25.4);
  solid(5.3,2.08,0,10.6,3.75,25.4);
  for (const s of [-1,1]) {
    b.box(0x9e6245,5.28+s*2.87,4.55,0,5.98,.23,26.2,roof(0,-s*.238));
  }
  for (let i=0;i<14;i++) b.box(0x4f5454,-.055,.63+i*.188,8,.12,.025,6.9);
  for (let j=0;j<6;j++) {
    b.box(0x243747,2.36,4.69,2.4+1.7*j,4.75,.09,1.61,roof(0,.238));
    b.box(0x324446,-.06,1.75,-10.9+2.56*j,.15,2.47,2.37);
    b.box(white,-.16,1.78,-10.9+2.56*j,.08,.08,2.4);
  }
  b.box(white,-.18,1.5,-3.2,.15,2.56,1.33);
  b.box(0x253644,-.28,1.48,-3.2,.065,2.36,1.14);
  b.box(0xcacbc9,-.36,1.53,-2.8,.06,.46,.044);
  b.box(teal,-.1,3.31,-4.3,.46,.66,16.7);
  lit(parent,'COLD DRINKS    •    HOT FOOD','#126272','white',-.35,3.31,-4.3,-PI/2,8.4,.63);
  b.shadow(-1,.28,-3,8,30);
  // Blue gas enclosure, bottle bank, corrugated fence and parked work utes.
  b.box(0x377fb4,-18,1.77,-27.3,6.3,3,3.5);
  solid(-18,1.77,-27.3,6.3,3,3.5);
  lit(parent,'AUTO GAS','#286c9a','white',-21.17,2.72,-27.3,-PI/2,3.4,.77);
  b.box(0xa4a6a0,4,1.34,-21,.18,2.19,16.52);
  solid(4,1.34,-21,.18,2.19,16.52);
  for (let k=0;k<13;k++) {
    b.post(0xc1c4c1,-14+k*.65,.25,-27,.278,1.63);
    b.post(grey,-14+k*.65,1.86,-27,.12,.18);
  }
  parked(b,solid,.43,-22,PI/2+.07,0,0xc4b294);
  parked(b,solid,.36,-18,PI/2-.015,0,0x47524a);
  parked(b,solid,-3,12.4,-PI/2,1,white);

  for(const s of [-1,1]) {
    // Sloping teal fascia, white trusses, lit soffit.
    live.box(teal,-9,5.64,-4+s*3.2,18.7,.24,6.65,roof(s*.24));
    live.box(white,-9,5.47,-4+s*3.2,18.7,.15,6.65,roof(s*.24));
    live.box(white,-9,4.79,-4+s*6.35,18.75,.36,.12);
    live.box(white,-18.36,5.55,-4+s*3.2,.15,.32,6.65,roof(s*.24));
    live.put('glow',white,-11,4.89,-4+s*4.8,7,.085,.26);
    live.box(teal,-9,4.59,-4+s*6.42,18.72,.25,.1);
    lit(whole,"UNCLE CLARRIE'S",'#176271','white',-11,4.79,-4+s*6.49,s===1?0:PI,10.5,.79);
    const lane=-12+s*3.8;
    live.box(0xb4b1a9,lane,.36,-4,1.16,.21,10.8);
    for(const k of [-1,1]) {
      const p=-4+k*2.55;
      live.box(white,lane,1.25,p,.75,1.82,1.04);
      live.box(teal,lane,.86,p,.765,.89,1.06);
      live.box(iron,lane,1.74,p,.785,.46,.91);
      live.box(0xc2d5b7,lane,1.8,p,.805,.23,.69);
      live.box(0xd6a83e,lane,2.15,p,.78,.16,1.075);
      // Flex loops hang at the outer edge of each dispenser.
      for (const side of [-1,1]) {
        const a=new THREE.Vector3(lane+side*.31,1.89,p+.54);
        const bend=new THREE.Vector3(lane+side*.48,.72,p+.73);
        live.beam(iron,a,bend,.041);
        live.beam(iron,bend,new THREE.Vector3(lane+side*.36,1.4,p+.39),.041);
      }
      live.post(white,lane,.38,-4+k*4.05,.134,5.18);
      live.post(0xe7b339,lane,.4,-4+k*5,.093,1.04);
      live.post(iron,lane,1.16,-4+k*5,.098,.09);
      breakable(lane,1.15,p,.85,1.82,1.24);
      breakable(lane,2.73,-4+k*4.05,.29,5,.29);
      burnt.box(0x322f2b,lane,.4,p,1,.28,1.4,roof(k*.2));
      burnt.box(0x4d4843,lane,.66,p+.4,.56,.73,.8,roof(-s*.52,k*.55));
      burnt.post(iron,lane,.26,-4+k*4.05,.14,k===1?1.34:.73);
    }
    burnt.shadow(lane,.29,-4,11,24);
    burnt.box(0x383534,lane,.47,-4,1.7,.13,4.2,roof(.065,s*.35));
  }
  live.box(teal,-18.43,5,-4,.17,1.06,12.6);
  lit(whole,"UNCLE CLARRIE'S",'#176271','white',-18.54,5,-4,-PI/2,12.55,1.02);
  breakable(-9,5.33,-4,18.65,.78,12.82);
  live.shadow(-10,.28,-4,27,22);
  b.finish(); live.finish(); burnt.finish();
  wreck.visible=false;
  return {
    light(day,wet) {
      concrete.color.setHex(0xb9b4aa).multiplyScalar(1-wet*.26);
      concrete.emissive.setHex(0x302823).multiplyScalar(whole.visible?1-day:0);
      for (const mat of signs) mat.emissiveIntensity=.67*(1-day);
    },
    get ruined() { return wreck.visible; },
    setRuined(down) {
      whole.visible=!down;
      wreck.visible=down;
      for (const part of parts) part.alive=!down;
    }
  };
}
