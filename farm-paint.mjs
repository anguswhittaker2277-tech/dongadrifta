import * as T from 'three';

// A tiled film of red soil, straw dust, rain streaks and chipped paint. UVs are
// baked in the parked pose so the dirt stays on rotating rims and folding parts.
let patina;
export function weathered(env,wear=1) {
  if(!patina){
    const c=document.createElement('canvas');c.width=c.height=512;
    const ctx=c.getContext('2d');
    let seed=8327;
    const random=()=> (seed=seed*16807%2147483647)/2147483647;
    ctx.fillStyle='#888';ctx.fillRect(0,0,512,512);
    for(const size of [56,19,6,2,1]){
      for(let i=0;i<1e5/(size**1.5);i++){
        const x=random()*512,y=random()*512;
        ctx.fillStyle=random()<.5?'#faf1dd31':'#2018102b';
        if(size<4){ctx.fillRect(x,y,1+random()*size,1+random()*size);continue;}
        const r=size*random(), f=ctx.createRadialGradient(x,y,0,x,y,r);
        f.addColorStop(0,ctx.fillStyle);f.addColorStop(1,'transparent');
        ctx.fillStyle=f;ctx.fillRect(x-r,y-r,r*2,r*2);
      }
    }
    for(let i=0;i<1390;i++){
      const x=random()*512,y=random()*512;
      ctx.fillStyle='#2a211838';ctx.fillRect(x,y,random()*2,3+random()*52);
      ctx.fillStyle='#fbe4b576';ctx.fillRect(x,y,random()*4,1.5);
    }
    patina=new T.CanvasTexture(c);
    patina.wrapS=patina.wrapT=T.RepeatWrapping;
    patina.anisotropy=4;
  }
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.57,metalness:.16,
    envMap:env,envMapIntensity:.46,side:T.DoubleSide});
  mat.userData.dust=wear;      // (for its light version, see machine-lod.mjs)
  mat.onBeforeCompile=shader=>{
    shader.uniforms.soil={value:patina};
    shader.uniforms.wear={value:wear};
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        float muck = texture2D(soil,dustCoord).r;
        float dust = (1.0 - smoothstep(.08,2.5,vHeight)) * .51 + .08;
        diffuseColor.rgb *= mix(1.,.52 + muck*.81,wear);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.285,.167,.086),
          wear*clamp(dust*(.4+smoothstep(.38,.78,muck)) + .68*smoothstep(.73,.94,muck),0.,.86));
      `);
    shader.vertexShader='varying vec2 dustCoord; varying float vHeight;\n'+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\ndustCoord=uv; vHeight=(modelMatrix*vec4(transformed,1.)).y;');
    shader.fragmentShader='uniform sampler2D soil; uniform float wear; varying vec2 dustCoord; varying float vHeight;\n'+shader.fragmentShader;
  };
  return mat;
}
export function dustUV(g,transform) {
  const v=new T.Vector3(), p=g.attributes.position, uv=new T.BufferAttribute(new Float32Array(2*p.count),2);
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i).applyMatrix4(transform);
    uv.setXY(i,(v.z+.83*v.x)*.53,(v.y+.31*v.x-.24*v.z)*.49);
  }
  g.setAttribute('uv',uv);
}
export function painted(g,color) {
  const rgb=new T.BufferAttribute(new Float32Array(3*g.attributes.position.count),3);
  for(let i=0;i<rgb.count;i++)rgb.setXYZ(i,color.r,color.g,color.b);
  g.setAttribute('color',rgb);
}
