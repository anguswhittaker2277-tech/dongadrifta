// One seamless relief map shared by the six tools. R holds broken clods,
// GB their slopes and A the fine grit and pieces of stalk. Mipmaps filter all four together.
import * as T from 'three';
import {DISC, RIP, GAS, PLANT, LISTER} from './cultivation.mjs?v=6';
import {rowAngle} from './wingfield.mjs';

// The original beds and fresh hills share the same wet fronts. Use world
// coordinates so a return pass cannot mirror the open siphons.
export const furrowWater=`
  uniform sampler2D furrows;
  vec3 waterRows(vec3 col,float u,float z,float fw,float n) {
    int row=int(floor(u+.5))+768;
    if(row>=0 && row<1024){
      for(int j=0;j<3;j++){
        vec4 f=texelFetch(furrows,ivec2(row,j),0);
        if(f.w>0. && z<=f.x && z>=f.y){
          float ph=fract(u);
          float trough=1.-smoothstep(.10,.32,min(ph,1.-ph));
          float water=mix(trough,.31,smoothstep(.08,.45,fw))*f.z;
          col=mix(col*vec3(.64,.68,.73),vec3(.30,.43,.42)+.05*n,water*.76);
        }
      }
    }
    return col;
  }`;

export function soilGrain(random) {
  const size=256, mask=size-1, n=size*size;
  const height=new Float32Array(n), texels=new Uint8ClampedArray(n*4);
  const at=(x,y)=>(y&mask)*size+(x&mask);
  // Lay smaller crumbs over the larger clods. Wrap the splats at both edges.
  for (const [count,radius,scale] of [[120,19,.7],[680,8,.54],[2900,3,.36]]) {
    for (let i=0;i<count;i++) {
      const x=random()*size, y=random()*size, r=radius*(.45+.55*random());
      const aspect=1+random(), a=6.283*random(), c=Math.cos(a)/r, s=Math.sin(a)/r;
      const peak=(.44+.56*random())*scale;
      for (let j=Math.ceil(y-r);j<=y+r;j++) for (let k=Math.ceil(x-r);k<=x+r;k++) {
        const u=(k-x)*c+(j-y)*s, v=((j-y)*c-(k-x)*s)*aspect;
        const h=1-u*u-v*v;
        if (h>0) {
          const p=at(k,j);
          height[p]=Math.max(height[p],peak*Math.sqrt(h))+.12*peak*h;
        }
      }
    }
  }
  for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
    const p=at(x,y), j=p*4;
    texels[j]=height[p]*306;
    texels[j+1]=128+365*(height[at(x-1,y)]-height[at(x+1,y)]);
    texels[j+2]=128+365*(height[at(x,y-1)]-height[at(x,y+1)]);
    texels[j+3]=random()*180;
  }
  // Chopped residue in the top quarter of the alpha channel, 3–14 cm.
  for (let i=0;i<240;i++) {
    const x=random()*size, y=random()*size, a=random()*6.283;
    const u=Math.cos(a), v=Math.sin(a), length=3+9*random();
    for (let j=0;j<length;j++) {
      const p=at(Math.floor(x+u*j),Math.floor(y+v*j));
      texels[p*4+3]=223+random()*32;
    }
  }
  const t=new T.DataTexture(new Uint8Array(texels.buffer),size,size);
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.magFilter=T.LinearFilter;
  t.minFilter=T.LinearMipmapLinearFilter;
  t.generateMipmaps=true;
  t.needsUpdate=true;
  return t;
}

// Distances across and along a pass are in metres. The profile travels with
// the tool while the clods stay in world space, including through a bend.
export function workedSoil(grain,widths,sun,light,lighting,shadows,shadowCode) {
  return new T.ShaderMaterial({
    // Test against terrain and vehicles, but let newer passes cover older
    // ones even when their samples lie at different heights on a slope.
    side:T.DoubleSide, fog:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2,
    uniforms:{
      ...T.UniformsUtils.clone(T.UniformsLib.fog), ...light, ...shadows,
      furrows:{value:null}, widths:{value:widths}, grain:{value:grain}, soilSun:{value:sun}, wet:{value:0}
    },
    vertexShader:`
      #include <fog_pars_vertex>
      attribute vec4 furrow;
      uniform float widths[${widths.length}];
      varying vec3 world;
      varying vec4 passUV;
      varying float acrossSun;
      uniform vec3 soilSun;
      void main() {
        world=position;
        passUV=vec4(furrow.xyz,widths[int(furrow.z)]);
        acrossSun=dot(soilSun.xz,vec2(cos(furrow.w),sin(furrow.w)));
        vec4 mvPosition=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:lighting+shadowCode+`
      #include <fog_pars_fragment>
      varying vec3 world;
      varying vec4 passUV;
      varying float acrossSun;
      uniform vec3 soilSun;
      ${furrowWater}
      uniform sampler2D grain;
      uniform float wet;
      // A filtered groove with a soft shoulder, even at a grazing angle.
      float groove(float d,float radius,float blur) {
        return 1.-smoothstep(max(0.,radius-blur),radius+blur,abs(d));
      }
      void main() {
        float x=passUV.x*passUV.w, y=passUV.y, op=passUV.z;
        float dx=fwidth(x), dy=fwidth(y);
        float lightSide=acrossSun*sunStrength;
        vec4 dirt=texture2D(grain,world.xz*.34);
        vec4 fine=texture2D(grain,world.zx*1.21);
        vec4 variation=texture2D(grain,world.xz*.072);
        float knoll=variation.r-.34;
        float chips=dirt.r-.34, dust=fine.r-.34;
        float rough=dot(dirt.gb-.5,soilSun.xz)*sunStrength;
        float sand=dot(fine.gb-.5,soilSun.zx)*sunStrength;
        float straw=smoothstep(.64,.89,dirt.a);
        float grainy=.26*(dirt.a-.37)+.32*(fine.a-.37)+.30*dust+.28*sand;
        float grit=chips*.35+rough*.30;
        float edge=.018+.052*chips+.03*knoll+.03*(dirt.a-.37);
        vec3 soil;
        float residue=0.;
        if (op<${DISC-.5}) {
          // Three 3 m baskets. Ten bars on a 580 mm roller
          // press crosswise ribs into fine crumb, broken at the section gaps.
          residue=.63;
          float section=mod(x,3.);
          float gap=groove(min(section,3.-section),.065,.032+dx);
          float ring=groove(mod(section-.075+.2375,.475)-.2375,.017,.016+dx);
          float bar=cos((10./.29)*y+1.3*floor(x/3.)+.76*chips+.36*dust);
          float rib=(.085*bar-.035*bar*bar)*(1.-smoothstep(.04,.15,dy));
          float pressed=mix(rib-.1*ring,.09+grit*.4,gap);
          soil=vec3(.445,.329,.231)*(1.+pressed+grainy+grit*.4+.13*knoll);
        } else if (op<${RIP-.5}) {
          // The angled rear gang turns rough, darker slabs. Its 17 scalloped
          // discs leave a lopsided furrow, with a broken crest on one side.
          residue=.17;
          float wave=6.283185*(passUV.x*17.+.17*chips+.07*dust+.19*knoll);
          float ridge=(.125*sin(wave)+.063*sin(2.*wave+.8)-.1*lightSide*cos(wave))
                     *(1.-smoothstep(.07,.2,dx));
          float scallop=sin(29.*y-12.*x+5.*chips)*(1.-smoothstep(.05,.2,dy));
          soil=vec3(.349,.225,.158)*(1.+ridge+.065*scallop+grit*1.6+.78*grainy+.19*knoll);
          edge*=2.2;
        } else if (op<${GAS-.5}) {
          // Nine shanks heave two ragged banks around each deep split.
          float d=mod(x,.5)-.25+.077*chips+.026*dust+.04*knoll;
          float bank=groove(abs(d)-.104,.052,.059+dx);
          float split=groove(d,.042+.024*chips,.019+dx);
          float lip=bank*(.14+sign(d)*lightSide*.4);
          residue=.85*(1.-split);
          soil=mix(vec3(.468,.341,.241),vec3(.21,.133,.092),split)
              *(1.+lip+grit*(.86+bank)+grainy+.17*knoll);
          edge*=1.7;
        } else if (op<${PLANT-.5}) {
          // Only disturb the eight knife slots. Stubble or a previous pass
          // is visible between them rather than painted over by a full strip.
          float d=fract(x)-.5+.024*chips+.01*dust;
          if (abs(d)>.103+edge) discard;
          float slot=groove(d,.034,.013+dx);
          soil=mix(vec3(.425,.293,.182),vec3(.16,.11,.075),slot)
              *(1.+grit+grainy+.2*lightSide*sign(d));
        } else if (op<${LISTER-.5}) {
          // A broad closed bed with a narrow crown and paired press marks,
          // distinct from the open cut of the ammonia knife on the same line.
          float d=fract(x)-.5;
          float bed=groove(d,.216,.11+dx);
          float press=groove(abs(d)-.063,.031,.016+dx);
          float crown=groove(d,.034,.01+dx);
          float slope=lightSide*sin(d*9.4)*bed;
          residue=.45*(1.-bed);
          soil=mix(vec3(.47,.34,.239),vec3(.608,.436,.282),bed)
              *(1.+.22*slope-.29*press+.072*crown+grainy*.65+grit*(.72-.47*bed)+.12*knoll);
        } else {
          // One raised crown per metre. Moist clods collect at the foot
          // of the ridge while the exposed top dries in the sun.
          float d=fract(x)-.5;
          float crown=groove(d,.172,.042+dx);
          float cut=groove(.5-abs(d),.062,.052+dx);
          float shoulder=(1.-crown)*(1.-cut);
          float slope=lightSide*sign(d)*shoulder*(1.-smoothstep(.1,.38,dx));
          vec3 bank=mix(vec3(.38,.238,.143),vec3(.56,.378,.221),crown);
          soil=mix(bank,vec3(.232,.148,.101),cut)
              *(1.+.33*slope+grit*(1.2-.67*crown)+.64*grainy+.19*knoll);
          residue=.25*shoulder;
        }
        if (min(x,passUV.w-x)<edge) discard;
        soil=mix(soil,vec3(.83,.69,.44),straw*residue);
        float u=dot(world.xz,vec2(${Math.cos(rowAngle)},${-Math.sin(rowAngle)}));
        float fw=fwidth(u);
        if(op>${PLANT-.5})soil=waterRows(soil,u,world.z,fw,dirt.r);
        soil*=1.-.28*wet;
        vec3 colour=sRGBTransferEOTF(vec4(soil,1.)).rgb*groundLight(world);
        ${shadowCode ? 'colour*=ddSun(world);' : ''}
        gl_FragColor=vec4(colour,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });
}
