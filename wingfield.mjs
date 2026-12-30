import {coverage} from './field-state.mjs';

// North is -Z. The printed 1,500 m bar and the listed areas give a scale of
// about one game metre per three real metres after correcting the photo's
// perspective. The east ends of 4, 6 and 8 fit the scanned yard and homestead.
// Preserve the working wheat and cotton rows at the east end of Field 6.
export const rowAngle=.043;
const field=(id,ha,t,at,poly)=>({id,ha,t,at,poly,row:rowAngle});
// ha is the printed area. t uses the ground shader's cotton, beds and stubble.
export const fields=[
  field(1,36.2,3,[-804,569],[[-903,506],[-717,464],[-715,513],[-686,517],[-678,656],[-801,683],[-897,649]]),
  field(2,114.6,2,[-238,467],[[-546,432],[-108,326],[-88,332],[45,299],[84,495],[-535,637]]),
  field(3,69.6,2,[-738,345],[[-914,287],[-905,272],[-577,195],[-566,420],[-903,495]]),
  field(4,117.3,1,[-270,259],[[-564,189],[-109,85],[-83,137],[13,146],[41,281],[-548,417]]),
  field(5,50.1,3,[-684,84],[[-932,34],[-594,-49],[-581,184],[-762,226],[-769,105],[-792,90],[-926,116]]),
  field(6,100.8,1,[-342,14],[[-578,-51],[-82,-161],[-82,-41],[-99,-26],[-100,65],[-566,178]]),
  field(7,68.4,2,[-767,-130],[[-944,-197],[-603,-299],[-594,-61],[-932,21]]),
  field(8,143.3,1,[-271,-267],[[-591,-302],[88,-498],[48,-242],[-579,-64]]),
  field(9,100.3,3,[-622,-416],[[-872,-483],[-393,-614],[-377,-383],[-855,-258]]),
  field(10,100.5,2,[-143,-565],[[-382,-617],[86,-748],[100,-517],[-365,-386]]),
  field(11,103.2,2,[-643,-679],[[-885,-734],[-412,-866],[-395,-628],[-873,-495]]),
  field(12,101.7,3,[-161,-813],[[-401,-869],[71,-998],[85,-761],[-384,-631]]),
  field(13,94.3,3,[-660,-926],[[-898,-948],[-430,-1104],[-413,-879],[-887,-747]]),
  field(14,102.4,2,[-178,-1069],[[-419,-1107],[52,-1263],[70,-1011],[-402,-882]])
];
const dam=(ml,poly)=>({ml,poly,t:5,row:0});
export const storages=[
  dam(1400,[[-1005,-939],[-914,-967],[-894,-587],[-985,-566]]),
  dam(850,[[-926,124],[-794,98],[-777,110],[-771,226],[-915,261]]),
  dam(null,[[-710,465],[-691,461],[-690,509],[-709,505]])
];

// The northern centre road joins the cross road partway along Field 8.
// Leave turning space outside the crop for headers and long drawbars.
export const lanes=[
  [[-906,-955],[-426,-1116],[61,-1276],[78,-1004],[93,-755],[109,-509],[60,-236],[-78,-194],[-80,-170]],
  [[-906,-955],[-880,-488],[-864,-234]],
  [[-425,-1116],[-407,-874],[-388,-621],[-371,-371]],
  [[-893,-740],[-407,-874],[78,-1004]],
  [[-880,-488],[-388,-621],[93,-755]],
  [[-958,-205],[-597,-313],[-371,-371],[109,-509]],
  [[-597,-313],[-586,-55],[-572,186],[-556,426],[-544,650]],
  [[-957,-205],[-941,30],[-928,271],[-912,500],[-907,656],[-802,694],[-542,650],[95,503],[52,291],[21,130]],
  [[-941,30],[-586,-55],[-78,-170],[-64,-126]],
  [[-928,271],[-572,186],[-94,74],[-81,64]],
  [[-912,503],[-702,455],[-556,426],[-108,321],[-88,326],[52,291],[100,272]],
  [[-78,-170],[-74,-100],[-75,-38],[-93,-20],[-93,46],[-94,74],[-75,125],[21,130],[75,161]],
  [[95,503],[155,481],[193,443]]
];
// Keep the existing yard, eastern lakes and access to the Warren road.
// Give the 25 m mother bin a full headland beyond each perimeter track.
export const farmBounds={x0:-1056,z0:-1312,x1:216,z1:736};
export function onFarm(x,z){
  return (x>farmBounds.x0 && x<144 && z>farmBounds.z0 && z<farmBounds.z1) ||
    (x>=144 && x<214 && z>422 && z<511);
}
export function contains(poly,x,z){
  let inside=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[i],b=poly[j];
    if((a[1]>z)!==(b[1]>z) && x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
  }
  return inside;
}
export const storageAt=(x,z)=>x< -680 && storages.find(s=>contains(s.poly,x,z));
export const fieldAt=(x,z)=>onFarm(x,z) && fields.find(f=>contains(f.poly,x,z));

// Drone strips follow the beds. The longer duster passes follow the long
// edges of 4 and 8 so the flags stay in the cotton and clear of the yard.
export const jobs={
  spray:[[-161,208,30,55],[-334,261,30,55],[-415,33,30,55],[-258,-10,30,55],[-182,-298,30,55]],
  duster:[[-256,-272,90,210,1.85],[-334,-250,90,210,1.85],[-296,246,90,160,1.803],[-300,253,90,200,1.803]]
};

// RG8 at one metre per sample. Red stores the exact soil type and tint,
// green the soft edges of the fields and tracks. Only green is filtered.
export function farmMask(blocks=[]){
  const {x0,z0,x1,z1}=farmBounds, width=x1-x0,height=z1-z0;
  const soil=new Uint8Array(width*height);
  function fill(poly,value){
    const ys=poly.map(p=>p[1]), end=Math.min(z1,Math.ceil(Math.max(...ys)));
    const cuts=[];
    for(let z=Math.max(z0,Math.floor(Math.min(...ys)));z<end;z++){
      const y=z+.5;
      cuts.length=0;
      for(let i=0,j=poly.length-1;i<poly.length;j=i++){
        const a=poly[i],b=poly[j];
        if((a[1]>y)!==(b[1]>y))cuts.push(a[0]+(y-a[1])*(b[0]-a[0])/(b[1]-a[1]));
      }
      cuts.sort((a,b)=>a-b);
      const base=(z-z0)*width;
      for(let k=0;k<cuts.length;k+=2){
        const lo=Math.max(0,Math.ceil(cuts[k]-x0-.5)),hi=Math.min(width,Math.ceil(cuts[k+1]-x0-.5));
        if(hi>lo)soil.fill(value,base+lo,base+hi);
      }
    }
  }
  function stroke(points,r,value){
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],[a,b]=points[i],k=r/Math.hypot(a-x,b-z),dx=(a-x)*k,dz=(b-z)*k;
      fill([[x-dx+dz,z-dz-dx],[a+dx+dz,b+dz-dx],[a+dx-dz,b+dz+dx],[x-dx-dz,z-dz+dx]],value);
    }
  }
  // Dry headlands beneath field boundaries, including the offset between 1 and 2.
  fill([[-1027,-946],[86,-1299],[134,-461],[67,-222],[-57,-157],[-70,101],
    [35,110],[121,520],[-804,718],[-930,672],[-978,-210],[-886,-242],[-903,-526],[-1004,-523]],13);
  for(const {id,t,poly} of fields)fill(poly,32*t+7+(id*7)%18);
  for(const {poly} of storages){
    stroke([...poly,poly[0]],4,20);
    fill(poly,5*32+14);
  }

  for(const {t,poly} of blocks)fill(poly,32*t+16);
  const pixels=new Uint8Array(2*soil.length);
  // Green runs from 0 in a field to 64 on the headland and 255 on
  // the track centre. Distances stay smooth along diagonals, without
  // ever interpolating two terrain IDs into a third one.
  for(let i=0;i<soil.length;i++){
    pixels[2*i]=soil[i];
    pixels[2*i+1]=soil[i]>=32 && soil[i]<128 ? 0 : 64;
  }
  function proximity(line,r,base,peak){
    for(let i=1;i<line.length;i++){
      const [ax,az]=line[i-1],[bx,bz]=line[i],dx=bx-ax,dz=bz-az;
      const len2=dx*dx+dz*dz;
      const endX=Math.min(x1,Math.max(ax,bx)+r),endZ=Math.min(z1,Math.max(az,bz)+r);
      for(let z=Math.max(z0,Math.min(az,bz)-r);z<endZ;z++){
        for(let x=Math.max(x0,Math.min(ax,bx)-r);x<endX;x++){
          const u=x+.5-ax,v=z+.5-az,k=Math.min(1,Math.max(0,(u*dx+v*dz)/len2));
          const d2=(u-dx*k)**2+(v-dz*k)**2;
          if(d2>=r*r)continue;
          const n=2*((z-z0)*width+x-x0)+1;
          pixels[n]=Math.max(pixels[n],Math.round(peak-(peak-base)*Math.sqrt(d2)/r));
        }
      }
    }
  }
  for(const {poly} of fields)proximity([...poly,poly[0]],2,0,64);
  for(const line of lanes)proximity(line,6,64,255);
  return {pixels,width,height,x0,z0};
}

// Keep the old 12 m cells and their 3 m sub-samples. On the first load
// after resizing Wingfield, sample the same relative place in each of
// the three former cotton paddocks. Subsequent saves use the new grid.
const oldCotton=[
  {id:8,poly:[[-1712,-901],[400,-1363],[277,-527],[-1681,-131]]},
  {id:6,poly:[[-1681,-131],[-128,-395],[-97,322],[-1637,595]]},
  {id:4,poly:[[-1637,595],[101,278],[277,960],[-1593,1264]]}
];
function sprayGrid(fields,saved) {
  const pts=fields.flatMap(f=>f.poly),xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]);
  const x0=Math.min(...xs),z0=Math.min(...zs);
  const nx=Math.ceil((Math.max(...xs)-x0)/12),nz=Math.ceil((Math.max(...zs)-z0)/12);
  const mask=new Uint8Array(nx*nz);
  for(let k=0;k<mask.length;k++){
    const x=x0+12*(k%nx)+6,z=z0+12*Math.floor(k/nx)+6;
    mask[k]=fields.find(f=>contains(f.poly,x,z))?.id||0;
  }
  return coverage(mask,nx,x0,z0,saved);
}
export function farmCoverage(saved){
  const cotton=fields.filter(f=>f.t===1),c=sprayGrid(cotton,saved);
  if(!saved || saved.bits?.length===4*Math.ceil(c.bits.length/3))return c;
  const old=sprayGrid(oldCotton,saved);
  if(!old.done)return c;
  // Interpolate between the two headlands, then along a row. The yard
  // cut-outs are deliberately excluded by the new coverage mask.
  const extent=f=>{
    const p=f.poly;
    return [p[0],p[1],p.at(-1),p.at(-2)];
  };
  const map=cotton.map(f=>[f.id,extent(f),extent(oldCotton.find(o=>o.id===f.id))]);
  // Keep projected samples in the old field. Its outer half cells may
  // have been excluded by the old 12 m mask, even on a completed save.
  const clamp=n=>Math.max(.02,Math.min(.98,n)), mix=(a,b,k)=>a+(b-a)*k;
  for(let k=0;k<c.mask.length;k++){
    if(!c.mask[k])continue;
    const [, [a,b,d,e], [A,B,D,E]]=map.find(([id])=>id===c.mask[k]);
    for(let n=0;n<16;n++){
      const x=c.x0+12*(k%c.nx)+3*(n%4)+1.5,z=c.z0+12*Math.floor(k/c.nx)+3*(n>>2)+1.5;
      let u=0,v=.5;
      for(let j=0;j<3;j++){
        const left=mix(a[0],d[0],v),top=mix(a[1],b[1],u);
        u=clamp((x-left)/(mix(b[0],e[0],v)-left));
        v=clamp((z-top)/(mix(d[1],e[1],u)-top));
      }
      const i=Math.floor((mix(mix(A[0],B[0],u),mix(D[0],E[0],u),v)-old.x0)/3);
      const j=Math.floor((mix(mix(A[1],B[1],u),mix(D[1],E[1],u),v)-old.z0)/3);
      const t=(j>>2)*old.nx+(i>>2);
      if(old.mask[t]===c.mask[k] && old.bits[t*2+((j&3)>>1)] & 1<<((j&1)*4+(i&3))){
        c.bits[k*2+(n>>3)]|=1<<(n&7);
        c.done++;
      }
    }
  }
  return c;
}
