import * as T from 'three'

// Fused, material-batched presentation surfaces. Keep the original normals on
// folded sheet edges and glazing instead of smoothing across adjacent panels.
export function finish(parent,batches,geometry){
  for(const [style,data,indices] of batches){
    const [layer,basic,color,metalness,roughness,opacity,side,depthWrite,toneMapped,emissive,emissiveIntensity]=style
    const pos=new Float32Array(data.length/2),normal=new Float32Array(pos.length)
    for(let i=0;i<data.length;i+=6){
      for(let j=0;j<3;j++){
        pos[i/2+j]=data[i+j]/100000
        normal[i/2+j]=data[i+3+j]/10000
      }
    }
    const surface=new T.BufferGeometry()
    surface.setAttribute('position',new T.BufferAttribute(pos,3))
    surface.setAttribute('normal',new T.BufferAttribute(normal,3))
    surface.setIndex(indices)
    const props={color,side,depthWrite,toneMapped,opacity,transparent:opacity<1}
    const material=basic?new T.MeshBasicMaterial(props):
      new T.MeshStandardMaterial({...props,metalness,roughness,emissive,emissiveIntensity})
    const obj=new T.Mesh(surface,material)
    if(layer===1&&opacity<1)obj.renderOrder=1
    parent.add(obj)
    geometry.push({obj,pos:pos.slice(),pivot:new T.Vector3(),fixed:true})
  }
}
