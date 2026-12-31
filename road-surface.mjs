import * as T from 'three';
import { stripWidth } from './road-maintenance.mjs';

// A single mesh on the unsealed stretches. Its four vertices per track
// segment stay put. Only the repair flags change as the blade goes by.
export function roadSurfaceMesh(road,height,soil,lighting,shadows) {
  const n=road.cells.length, pos=new Float32Array(n*12), uv=new Float32Array(n*8);
  const status=new T.BufferAttribute(new Uint8Array(n*4),1).setUsage(T.DynamicDrawUsage);
  const idx=new Uint16Array(n*6);
  const heights=new Map();
  for (let i=0;i<n;i++) {
    const {a,b,offset,along}=road.cells[i];
    for (let k=0;k<4;k++) {
      const row=k>>1, p=row ? b : a, u=(k%2-.5)*stripWidth;
      const x=p.x+p.nx*(offset+u), z=p.z+p.nz*(offset+u), j=i*4+k;
      // Adjacent bands share their ground sample, including at bends.
      const key=Math.round(x*1000)*1e7+Math.round(z*1000);
      if (!heights.has(key)) heights.set(key,height(x,z));
      pos[j*3]=x; pos[j*3+1]=heights.get(key); pos[j*3+2]=z;
      uv[j*2]=u; uv[j*2+1]=along+row;
    }
    const j=i*4;
    idx.set([j,j+2,j+1,j+1,j+2,j+3],i*6);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(pos,3));
  g.setAttribute('uv',new T.BufferAttribute(uv,2));
  g.setAttribute('graded',status);
  g.setIndex(new T.BufferAttribute(idx,1));
  const mat=new T.ShaderMaterial({
    uniforms:soil.uniforms,side:T.DoubleSide,depthWrite:false,fog:true,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3,
    vertexShader:`
      #include <fog_pars_vertex>
      attribute float graded;
      varying vec3 world, track;
      void main() {
        world=position;
        track=vec3(uv,graded);
        vec4 mvPosition=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:lighting+shadows+`
      #include <fog_pars_fragment>
      varying vec3 world, track;
      uniform float wet;
      uniform sampler2D grain;
      void main() {
        vec4 dirt=texture2D(grain,world.xz*.51);
        vec4 patchiness=texture2D(grain,world.xz*.065);
        float s=track.y, x=track.x;
        float noise=dirt.r-.34, graininess=.25*noise+.19*(dirt.a-.36);
        vec3 base;
        float water=0.;
        if(track.z>.5) {
          // Broad, freshly drawn gravel and fine, parallel blade scratches.
          float comb=sin(78.54*x+noise*1.2)*(1.-smoothstep(.018,.083,fwidth(x)));
          // Only break up the two outside edges of the pass. Adjacent
          // repaired wheel tracks form a single continuous surface.
          float edge=x<0. ? mod(floor(track.z*.5),2.) : floor(track.z*.25);
          float bank=edge*smoothstep(.58,.83,abs(x)+.14*noise+.055*sin(s*2.3));
          if(bank>.89-.24*patchiness.r) discard;
          base=vec3(.683,.556,.455)*(1.+graininess+.031*comb+.19*(patchiness.r-.34)-.14*bank);
        } else {
          float drift=.047*sin(s*.67)+.10*(patchiness.r-.34);
          float d=x-drift+.085*noise;
          float w=.106+.14*patchiness.r+.023*sin(s*3.8)+.012*sin(s*7.1);
          float rim=abs(d)-w;
          if(rim>.112+.087*noise) discard;
          float cut=1.-smoothstep(-.092,.022,rim);
          float bank=1.-smoothstep(.015,.11,abs(rim));
          base=mix(vec3(.62,.504,.433),vec3(.398,.318,.254),cut)
            *(1.+graininess+bank*(.12+.13*sign(d))+.19*noise+.24*(patchiness.r-.34));
          float pit=.62+.34*sin(s*1.44+patchiness.r)+.21*sin(s*.49)+.08*noise;
          water=smoothstep(.41,.67,pit*wet)*(1.-smoothstep(-.108,-.055,rim));
        }
        vec3 lit=groundLight(world);
        ${shadows ? 'lit*=ddSun(world);' : ''}
        vec3 road=sRGBTransferEOTF(vec4(base*(1.-wet*.28),1.)).rgb;
        float glint=1.-abs(normalize(cameraPosition-world).y);
        gl_FragColor=vec4(mix(road,vec3(.117,.119,.115)+glint*glint*.22,water)*lit,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });
  const mesh=new T.Mesh(g,mat);
  mesh.renderOrder=2;
  mesh.name='Rain ruts and graded gravel';
  mesh.userData.noMap=true;
  const repaired=new Set();
  mesh.refresh=()=>{
    repaired.clear();
    let first=n, last=-1;
    for(let i=0;i<n;i++) {
      // 1 = graded, 2 and 4 mark exposed left and right edges.
      let v=0;
      if (road.fixed(i)) {
        v=1;
        if (road.cells[i-1]?.a!==road.cells[i].a || !road.fixed(i-1)) v+=2;
        if (road.cells[i+1]?.a!==road.cells[i].a || !road.fixed(i+1)) v+=4;
      }
      if (v===status.array[i*4]) continue;
      if (!status.array[i*4]) repaired.add(i);
      first=Math.min(first,i); last=i;
      status.array.fill(v,i*4,i*4+4);
    }
    if (first<=last) {
      status.addUpdateRange(first*4,(last-first+1)*4);
      status.needsUpdate=true;
    }
    return repaired;
  };
  return mesh;
}
