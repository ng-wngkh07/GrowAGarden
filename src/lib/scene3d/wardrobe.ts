import * as T from "three";

// Independent shells with the source bind transform and a compact vertex palette.
// The UVs store the pattern before animation, so seams follow the cloth.
export function dress(root:T.Group,box:T.Box3,belt:number,animal:boolean,level:number,color:T.Color,posed?:Map<T.Mesh,Float32Array>) {
  const height=box.max.y-box.min.y;
  const width=animal?.23:.125;
  const center=box.getCenter(new T.Vector3());
  const sources:T.SkinnedMesh[]=[];
  root.traverse(o=>{if(o instanceof T.SkinnedMesh && o.visible) sources.push(o)});
  const material=new T.MeshStandardMaterial({
    color,roughness:.78,metalness:level>=4?.27:.06,side:T.DoubleSide,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
  });
  material.customProgramCacheKey=()=>'garden-cloth-v1';
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 patternUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\npatternUV=uv;');
    shader.fragmentShader='varying vec2 patternUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float edge=min(min(patternUV.y,1.-patternUV.y),1.-abs(patternUV.x));
      if(edge<0.) discard;
      float trim=1.-smoothstep(.055,.055+max(.008,fwidth(edge)),edge);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.76,.32),trim);
    `);
  };
  const v=new T.Vector3(), n=new T.Vector3(), transform=new T.Matrix4();
  for(const mesh of sources){
    const {position,normal,skinIndex,skinWeight}=mesh.geometry.attributes;
    if(!normal || !skinWeight)continue;
    const index=mesh.geometry.index;
    const pattern=new Float32Array(position.count*2);
    // Some exporters bake centimetres into the armature, not the mesh.
    // Bound displacement by the largest bone transform in the skin palette.
    let scale=0;
    const skeleton=mesh.skeleton;
    for(let i=0;i<skeleton.bones.length;i++){
      transform.multiplyMatrices(skeleton.bones[i].matrixWorld,skeleton.boneInverses[i]).multiply(mesh.bindMatrix);
      scale=Math.max(scale,transform.getMaxScaleOnAxis());
    }
    if(!scale)continue;
    const lift=height*(.0018+.00035*level)/scale;
    const points=posed?.get(mesh);
    for(let i=0;i<position.count;i++){
      if(points)v.fromArray(points,i*3);
      else mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld);
      const x=(v.x-center.x)/(height*width), y=(v.y-box.min.y)/height-belt;
      const u=Math.min(1,Math.abs(x));
      // Belt, diagonal sash, pointed bib, V-neck vest, long flared coat.
      let bottom=-.02, top=.02;
      if(level===2){bottom=.065*x-.026;top=bottom+.052}
      if(level===3){bottom=-.072+.056*u;top=.068}
      if(level===4){bottom=-.04;top=.04+.106*u}
      if(level===5){bottom=-.052-.068*u;top=.073+.099*u}
      if(animal){bottom*=.72;top*=.5}
      pattern[i*2]=x;
      pattern[i*2+1]=(y-bottom)/(top-bottom);
    }
    const positions:number[]=[], normals:number[]=[], uv:number[]=[], joints:number[]=[], weights:number[]=[], faces:number[]=[];
    const remap=new Uint32Array(position.count);
    function vertex(i:number){
      if(remap[i])return remap[i]-1;
      n.fromBufferAttribute(normal,i).normalize();
      v.fromBufferAttribute(position,i).addScaledVector(n,lift);
      positions.push(v.x,v.y,v.z);
      normals.push(n.x,n.y,n.z);
      uv.push(pattern[2*i],pattern[2*i+1]);
      for(let k=0;k<4;k++){
        weights.push(skinWeight.getComponent(i,k));
        joints.push(skinIndex.getComponent(i,k));
      }
      remap[i]=positions.length/3;
      return remap[i]-1;
    }
    for(let i=0;i<(index?.count??position.count);i+=3){
      const a=index?index.getX(i):i,b=index?index.getX(i+1):i+1,c=index?index.getX(i+2):i+2;
      const ax=pattern[a*2],bx=pattern[b*2],cx=pattern[c*2];
      const ay=pattern[a*2+1],by=pattern[b*2+1],cy=pattern[c*2+1];
      if(Math.min(ax,bx,cx)>1 || Math.max(ax,bx,cx)<-1 || Math.min(ay,by,cy)>1 || Math.max(ay,by,cy)<0)continue;
      faces.push(vertex(a),vertex(b),vertex(c));
    }
    if(!faces.length)continue;
    const g=new T.BufferGeometry();
    g.setIndex(faces);
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));
    g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
    const layer=new T.SkinnedMesh(g,material);
    layer.name='GardenOutfit-'+level;
    layer.bindMode=mesh.bindMode;
    layer.bind(mesh.skeleton,mesh.bindMatrix);
    layer.frustumCulled=false;
    mesh.add(layer);
  }
}
