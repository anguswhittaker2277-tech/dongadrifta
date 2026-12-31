// Injected into the game module only by check-vehicles.cjs. Exercise the
// actual model loader, hinges, collision geometry and damage materials.
function installDoorChecks() {
  const expect=(ok,msg)=>{if(!ok) throw new Error(msg);};
  const pos=(v,d)=>v.model.root.worldToLocal(d.obj.localToWorld(doorBox(d).getCenter(new THREE.Vector3())));
  window.checkOpenings=()=>{
    resetAll();
    const counts={bmw:4,ute:4,suv:4,truck:2,mack:2,buggy:2,trophy:2,dozer:2,
      tractor:1,tele:1,picker:1,cx:1,exc:1,rx:1,gyro:1,duster:1,evion:1};
    expect(allDoors().length===31,'opening count');
    for(const [name,n] of Object.entries(counts)) {
      const v=VEH[name], doors=vehDoorList(v);
      expect(doors.length===n && doors.some(([,d])=>d===v.door),name+' driver');
      for(const [key,d] of doors) {
        const id=name+' '+key;
        const box=doorBox(d), start=pos(v,d);
        expect(!box.isEmpty() && box.getSize(new THREE.Vector3()).length()>.45,id+' empty');
        doorTo(v,true,d); updateDoors(.55);
        const end=pos(v,d);
        expect(d.a===1 && d.obj.rotation[d.axis]===d.max,id+' angle');
        expect(d.label==='door' ? Math.abs(end.x)>Math.abs(start.x)+.12 :
          d.label==='canopy' ? end.y>start.y+.1 : end.y<start.y-.1,id+' direction');
        expect(doors.every(([,other])=>other===d || !other.a),id+' linked hinges');
        doorTo(v,false,d); updateDoors(.55);
        expect(d.a===0 && start.distanceTo(pos(v,d))<1e-5,id+' alignment');
      }
    }
    for(const name of ['picker','gyro','duster']) {
      const v=VEH[name], bounds=vehicleOBB(v);
      const reach=bounds.hw+FOOT.r+.2;
      standFarmerAt({x:bounds.cx+reach*bounds.lx,y:bounds.bottom,z:bounds.cz+reach*bounds.lz},0);
      expect(doorControl(v)?.entries[0][1]===v.door,name+' inaccessible from beside vehicle');
    }
    const bmw=VEH.bmw;
    doorTo(bmw,true); updateDoors(.5);
    bmw.state.vx=3; updateDoors(.5);
    expect(!bmw.door.a && !doorControl(bmw),'moving vehicle allowed an open door');
    bmw.state.vx=0;
    rideSeatDoor(bmw,2,.9); updateDoors(.55);
    expect(bmw.doors.RR.a===1 && !bmw.door.a,'passenger used driver door');
    updateDoors(.55);
    expect(bmw.doors.RR.a===0,'passenger door stayed open');
    const ute=VEH.ute;
    // Looking down on Madman's cab, it's painted roof from side to side with nothing sat on it, doors open or shut
    const roof=()=>{
      const r=ute.model.root, ray=new THREE.Raycaster(), all=[]; r.updateWorldMatrix(true,true);
      const down=new THREE.Vector3(0,-1,0).transformDirection(r.matrixWorld);
      r.traverse(o=>{ if(o.isMesh && o.visible) all.push(o); });
      for(let x=-.5;x<.51;x+=.1) for(let z=.85;z<1.91;z+=.1) {
        ray.set(r.localToWorld(new THREE.Vector3(x,4,z)),down);
        const h=ray.intersectObjects(all,false)[0], y=h && r.worldToLocal(h.point.clone()).y;
        expect(h?.object.material.userData.wet && y>1.75 && y<1.88,'something on the ute’s roof at '+[x,z,y].map(n=>n?.toFixed(2)));
      }
    };
    roof();
    for(const d of Object.values(ute.doors)) doorTo(ute,true,d);
    updateDoors(.55); roof();
    for(const d of Object.values(ute.doors)) doorTo(ute,false,d);
    updateDoors(.55);
    for (const dir of ['in','out']) {
      startSeqAnim(ute,dir,DOORS.ute[dir==='in'?'inn':'out'](ute));
      seqStep(.55); updateDoors(.52);
      expect(ute.door.a===1,'automatic opening '+dir);
      seqStep(SEQ.end-SEQ.t); updateDoors(.55);
      expect(!ute.door.a,'automatic closing '+dir);
    }
    resetAll();
  };
  window.checkRanger=()=>{
    resetAll();
    // The Ranger's old scan had four empty hubs and tyres fused to its body.
    const {root,body,wheels,steerPivots}=VEH.buggy.model;
    root.updateWorldMatrix(true,true);
    expect(wheels.length===4 && steerPivots.length===2,'Ranger running gear');
    for(const {spin,rear,r} of wheels) {
      expect(rear ? spin.parent===root : steerPivots.includes(spin.parent),'Ranger steering');
      let radius=0;
      const p=new THREE.Vector3(), inv=spin.matrixWorld.clone().invert();
      spin.traverse(o=>{
        if(!o.isMesh) return;
        const a=o.geometry.attributes.position;
        for(let i=0;i<a.count;i++) {
          p.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
          radius=Math.max(radius,Math.hypot(p.y,p.z));
        }
      });
      expect(Math.abs(radius-r)<.005,'Ranger tyre radius '+radius);
    }
    const cast=(x,y,z,dy,dz)=>new THREE.Raycaster(
      root.localToWorld(new THREE.Vector3(x,y,z)),
      new THREE.Vector3(0,dy,dz).transformDirection(root.matrixWorld)
    ).intersectObject(body,true)[0]?.object.material;
    for(const x of [-.55,0,.55]) for(const z of [.51,.94,1.31])
      expect(cast(x,2.2,z,-1,0)?.isMeshStandardMaterial,'Ranger roof gap');
    expect(cast(.35,1.44,2.8,0,-1)?.transparent,'Ranger windscreen');
    const {headlamp,taillamp,glows}=VEH.buggy.model;
    const {hour,fog,storm}=WX;
    WX.hour=21; wxLighting();
    expect(!headlamp.material.emissiveIntensity,'parked Ranger lit');
    __game.enterNow('buggy');
    funPut(-181,-65,.75);
    const advance=n=>{while(n-->0) updateWorld(1/30);};
    advance(18);
    const spin=wheels.map(w=>w.spin.rotation.x);
    keys.add('w'); advance(42); keys.add('a'); advance(13);
    keys.delete('a'); keys.delete('w');
    expect(wheels.every((w,i)=>Math.abs(w.spin.rotation.x-spin[i])>1),'Ranger wheel spin');
    expect(steerPivots.every(p=>Math.abs(p.rotation.y)>.05),'Ranger steering while driving');
    wxLighting();
    const local=body.worldToLocal(workLight.position.clone());
    const dir=GROUND_LIGHT.lampDir.value.clone().transformDirection(body.matrixWorld.clone().invert());
    expect(local.distanceTo(new THREE.Vector3(0,.93,2.28))<.001 && dir.y<0 && dir.z>.98,'Ranger beam aim');
    expect(workLight.intensity>0 && headlamp.material.emissiveIntensity>1 &&
      taillamp.material.emissiveIntensity>0 && glows.visible,'Ranger night lights');
    VEH.buggy.wrecked=true; wxLighting();
    expect(!glows.visible && !headlamp.material.emissiveIntensity && !workLight.intensity,'wrecked Ranger lights');
    VEH.buggy.wrecked=false;
    WX.hour=12; WX.fog=WX.storm=0; wxLighting();
    expect(!workLight.intensity && !headlamp.material.emissiveIntensity,'Ranger daylight');
    WX.fog=1; wxLighting();
    expect(headlamp.material.emissiveIntensity>0 && workLight.intensity>0,'Ranger fog');
    Object.assign(WX,{hour,fog,storm});
    resetAll(); wxLighting();
    expect(!GROUND_LIGHT.lampOffset.value && !taillamp.material.emissiveIntensity,'Ranger lights after exit');
  };
  window.check8R=()=>{
    resetAll();
    const {body,wheels,steerPivots,weights,headlamp,taillamp}=VEH.tractor.model;
    expect(wheels.length===8 && wheels.every(w=>w.spin.children.length===1),'8R duals');
    expect(steerPivots.length===2 && steerPivots.every(p=>wheels.filter(w=>w.spin.parent===p).length===2),'8R front pivots');
    const {hour,fog,storm}=WX;
    WX.hour=21; wxLighting();
    expect(!headlamp.material.emissiveIntensity,'parked 8R lit');
    __game.enterNow('tractor');
    funPut(-181,-65,.75);
    const spin=wheels.map(w=>w.spin.rotation.x);
    keys.add('w'); keys.add('a');
    for(let i=0;i<65;i++) updateWorld(1/30);
    keys.delete('a'); keys.delete('w');
    expect(wheels.every((w,i)=>Math.abs(w.spin.rotation.x-spin[i])>1),'8R wheel spin');
    expect(steerPivots.every(p=>Math.abs(p.rotation.y)>.05) && Math.abs(body.getObjectByName('steer').quaternion.w)<.999,'8R steering');
    wxLighting();
    const source=()=>body.worldToLocal(workLight.position.clone());
    expect(source().distanceTo(new THREE.Vector3(0,2.16,4.48))<.001 && weights.visible,'8R beam aim');
    expect(workLight.intensity>0 && headlamp.material.emissiveIntensity>1 && taillamp.material.emissiveIntensity>0,'8R night lights');
    const running=taillamp.material.emissiveIntensity;
    keys.add(' '); updateWorld(1/30); wxLighting();
    expect(taillamp.material.emissiveIntensity>running,'8R stop lights at night');
    keys.delete(' '); updateWorld(1/30); wxLighting();
    expect(taillamp.material.emissiveIntensity===running,'8R brake release at night');
    const display=body.getObjectByName('8R monitor').material.map;
    const oldView=VIEW.cur, before=display.version;
    VIEW.cur='cab'; updateWorld(1/30);
    expect(display.version>before,'8R speed readout');
    const driving=display.version;
    IMPL.tank.on=true; tankPlace(); updateWorld(1/30); wxLighting();
    expect(display.version>driving,'8R tank readout');
    VIEW.cur=oldView;
    expect(!weights.visible && source().y>3.4,'8R work lights above tank');
    tankHome(); wxLighting();
    expect(weights.visible && source().y<2.2,'8R ballast restored');
    WX.hour=12; WX.fog=WX.storm=0; wxLighting();
    expect(!workLight.intensity && !headlamp.material.emissiveIntensity,'8R daylight');
    input.brake=true; updateWorld(1/30); WX.fog=WX.storm=0; wxLighting();
    expect(taillamp.material.emissiveIntensity>running && !workLight.intensity,'8R daytime stop lights');
    input.brake=false; setActive('foot'); wxLighting();
    expect(!taillamp.material.emissiveIntensity,'8R stop lights after exit');

    const v=VEH.tractor, previous=v.mp;
    v.mp=true;
    function remote(brake,flags,throttle,vz) {
      const packet=packCar('tractor',1,0,{x:-181,y:0,z:-65,brake,flags,throttle,vz,yaw:0,pitch:0,roll:0});
      mpDriveCopy(v,readCar(packet),1/30); wxLighting();
      return taillamp.material.emissiveIntensity;
    }
    expect(remote(1,0,0,2)>running && remote(0,FLAG.hand,0,0)>running,'8R remote pedal and key');
    expect(remote(0,0,-1,2)>running && !remote(0,0,-1,-2),'8R braking vs reversing');
    v.wrecked=true;
    expect(!remote(1,0,0,0),'wrecked 8R stop lights');
    v.wrecked=false;
    remote(0,0,0,0);
    v.mp=previous;
    Object.assign(WX,{hour,fog,storm});
    resetAll(); wxLighting();
  };
  window.parkBMW=(x,z)=>{
    const v=VEH.bmw, y=padHeight(-130,-110);
    v.state.pos.set(-130,y,-110); v.state.yaw=v.state.vx=v.state.vz=v.state.v=0;
    v.model.root.position.copy(v.state.pos); v.model.root.rotation.set(0,0,0);
    standFarmerAt({x:-130+x,y,z:-110+z},0);
    updateActions();
    return document.querySelector('#act [data-id="doors"]')?.textContent;
  };
  window.openBMW=()=>{
    updateDoors(.6); updateActions();
    return vehDoorList(VEH.bmw).filter(([,d])=>d.a===1).map(([key])=>key).sort();
  };
  window.checkDamage=()=>{
    resetAll();
    const hits={tractor:[.93,2.32,1.32],buggy:[.77,.81,1.19],bmw:[-.97,.94,1.43],ute:[-.87,.98,1.92],mack:[-.93,1.76,4.66],
      rx:[.86,2.38,2.76],picker:[.78,2.54,5.54],cx:[1.445,1.92,1.07]};
    let checked=0, packed=0;
    for (const [name,p] of Object.entries(hits)) {
      const v=VEH[name], r=v.model.root;
      r.updateWorldMatrix(true,true);
      const target=r.localToWorld(new THREE.Vector3(...p));
      const dir=new THREE.Vector3(-Math.sign(p[0]),0,0).transformDirection(r.matrixWorld);
      expect(dmgDent(name,target,dir,135)>0,name+' hit missed');
      const changed=[];
      for(const m of dmgMeshes(name)) {
        const u=m.userData.dmg;
        if (!u || !u.sc.some(s=>s<1)) continue;
        changed.push([m,u]);
        if (!u.n0 || m.material.isMeshBasicMaterial) continue;
        if(u.g0.attributes.normal?.normalized) packed++;
        const a=m.geometry.attributes.normal.array;
        expect(a instanceof Float32Array,name+' packed normals after dent');
        for(let i=0,j=0;i<u.sc.length;i++,j+=3) {
          if(Math.hypot(u.n0[j],u.n0[j+1],u.n0[j+2])<.9) continue;
          expect(Math.hypot(a[j],a[j+1],a[j+2])>.89,name+' lost shading');
          if(u.sc[i]===1) expect(a[j]===u.n0[j] && a[j+1]===u.n0[j+1] && a[j+2]===u.n0[j+2],name+' changed undamaged normals');
          checked++;
        }
      }
      if(name==='bmw') {
        const d=v.doors.FR;
        expect(d.obj.children.some(m=>m.material.vertexColors && m.userData.dmg?.mat0.vertexColors && m.userData.dmg.sc.some(s=>s<1)),'rigid BMW trim');
        doorKnock(v,'FR',d,null,true);
        const loose=DOFF.bits.at(-1).g;
        expect(!d.obj.visible && d.off && loose.children.length>0,'broken hinge');
        expect(loose.children.every(m=>!m.userData.dmg),'copied damage buffer');
        doorRestore(v);
        expect(d.obj.visible && !d.off && !d.a,'door repair');
      }
      dmgReset(name);
      expect(changed.length && changed.every(([m,u])=>m.material===u.mat0 && m.geometry===u.g0 && !m.userData.dmg),name+' reset');
    }
    expect(packed && checked>1000,'no compressed assets tested');
    mpwUteWreckIn(true,true);
    const d=vd('ute');
    expect(d.disabled && !d.burn && !d.mats,'disabled ute charred');
    mpwUteWreckIn(true,false);
    expect(!d.disabled && d.burn && d.mats?.length,'missing fire damage');
    mpwUteWreckIn(true,true);
    expect(d.disabled && !d.burn && !d.mats,'stale fire damage');
    mpwUteWreckIn(false);
    resetAll();
    return {checked,packed};
  };
  window.cabDoors=()=>{
    const v=activeVeh();
    updateDoors(.55); advanceWorld(1/30); updateActions();
    for(const [key,d] of vehDoorList(v)) {
      const hinge=v.model.root.getObjectByName('Cab hinge '+key);
      expect(hinge?.rotation[d.axis]===d.obj.rotation[d.axis],v.name+' interior '+key);
    }
    return vehDoorList(v).map(([,d])=>d.a);
  };
}
module.exports = installDoorChecks;
