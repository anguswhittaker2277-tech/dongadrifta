// Run with node --test tools/check-impacts.mjs. No renderer or assets required.
import test from 'node:test';
import assert from 'node:assert/strict';
import { vehicleContact, impactBody, applyImpact, solveImpact } from '../vehicle-impact.mjs';

const box = (cx,cz,yaw=0) => ({
  cx,cz, fx:Math.sin(yaw), fz:Math.cos(yaw), lx:Math.cos(yaw), lz:-Math.sin(yaw), hw:1, hl:2
});
const body = (z,vz,mass=2000) => ({x:0,z,vx:0,vz,r:0,mass,inertia:mass*5/3});
const nose = {x:0,z:2,nx:0,nz:-1};
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const energy = ({mass,inertia,vx,vz,r},[dx=0,dz=0,dr=0]=[]) =>
  .5*(mass*((vx+dx)**2+(vz+dz)**2)+inertia*(r+dr)**2);

test('bumper overlap gives a point on the bumper, side contact gives a side normal', () => {
  assert.equal(vehicleContact(box(0,0),box(0,4.01)),null);
  const h = vehicleContact(box(0,0),box(1,3.9));
  near(h.x,.5); near(h.z,1.95); near(h.nx,0); near(h.nz,-1);
  const side = vehicleContact(box(0,0),box(1.98,1.2));
  near(side.nx,-1); near(side.nz,0); near(side.z,.6);
  const corner = vehicleContact(box(0,0),box(1.4,3.8,.24));
  assert.ok(corner && corner.x>0 && corner.x<=1 && corner.z<2);
});

test('a long step catches a narrow obstacle and chooses the entry face', () => {
  const rail = {...box(0,0),hl:.05};
  const car = box(0,4);
  assert.equal(vehicleContact(car,rail),null);
  const h = vehicleContact(car,rail,0,8);
  near(h.time,1.95/8); near(h.z,-.05); near(h.nz,-1);
  const corner = vehicleContact(box(1.99,3.5),box(0,0),0,-1);
  near(corner.time,.5); near(corner.x,.995); near(corner.nz,1);
  // On a diagonal the two axes can overlap at disjoint times.
  assert.equal(vehicleContact(box(5,0),box(0,0),5,10),null);
  assert.equal(vehicleContact(box(1.99,1),box(0,0),0,1),null);
  assert.equal(vehicleContact(box(2.01,1),box(0,0),.04,0),null);
});

test('no second bounce as cars separate or travel together', () => {
  assert.equal(solveImpact(body(0,9),body(4,10),nose),null);
  assert.equal(solveImpact(body(0,9),body(4,9),nose),null);
  assert.equal(solveImpact(body(0,-1),null,nose),null);
});

test('a head-on crash and a rear-end bump use relative closing speed', () => {
  const rear=solveImpact(body(0,20),body(4,18),nose);
  const head=solveImpact(body(0,20),body(4,-18),nose);
  near(rear.speed,2); near(head.speed,38);
  assert.ok(rear.damageA<10 && head.damageA>300);
  near(head.a[2],0); near(head.b[2],0);
  near(head.damageA,head.damageB);
});

test('a heavy truck pushes a light buggy, conserving linear momentum', () => {
  const a=body(0,16,26000), b=body(4,0,750);
  const hit=solveImpact(a,b,nose);
  near(a.mass*hit.a[1]+b.mass*hit.b[1],0);
  assert.ok(hit.b[1]>15 && Math.abs(hit.a[1])<1);
  assert.ok(hit.damageA<hit.damageB);
});

test('a glancing hit keeps most of the slide, a corner hit adds signed yaw', () => {
  const a={...body(0,3),vx:18};
  const dry=solveImpact(a,null,nose), wet=solveImpact(a,null,nose,.62);
  assert.ok(18+dry.a[0]>16 && dry.a[0]<wet.a[0] && wet.a[0]<0);
  const left=solveImpact(body(0,14),null,{...nose,x:.8});
  const right=solveImpact(body(0,14),null,{...nose,x:-.8});
  near(left.a[2],-right.a[2]); assert.ok(left.a[2]>0);
});

test('rear-axle velocity round-trips through the mass centre on a turn', () => {
  const state={pos:{x:7,z:1},yaw:1.1,vx:2,vz:-1,r:1.2};
  const a=impactBody(state,{wb:3,front:4,rear:1,halfW:1},2300,.53);
  applyImpact(state,a,0,0,0);
  near(state.vx,2); near(state.vz,-1); near(state.r,1.2);
});

test('angled impacts cannot create kinetic energy or net momentum', () => {
  for (let i=0;i<200;i++) {
    const a={...body(0,10+i%30,850),vx:12*Math.cos(i),r:Math.sin(i)};
    const b={...body(4,-i%7,2300),vx:3*Math.sin(i),r:Math.cos(i)};
    const hit=solveImpact(a,b,{...nose,x:Math.cos(i*.6)});
    near(a.mass*hit.a[0]+b.mass*hit.b[0],0);
    near(a.mass*hit.a[1]+b.mass*hit.b[1],0);
    assert.ok(energy(a,hit.a)+energy(b,hit.b) < energy(a)+energy(b));
  }
});
