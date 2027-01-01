// Both files use the original quantized vertex and delta-index encoding.
export function surfaceData(buffer){
  const bytes=new Uint8Array(buffer)
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const start=4+view.getUint32(0,true)
  const [shapes,sets,bounds]=JSON.parse(new TextDecoder().decode(bytes.subarray(4,start)))
  function unpack(i){
    const [offset,count,near,far,scale]=shapes[i]
    const at=start+offset
    const p=new Float32Array(3*count),normal=new Int8Array(3*count)
    for(let d=0;d<3;d++){
      let q=0
      for(let j=0;j<count;j++){
        q=(q+view.getInt16(at+2*(d*count+j),true))<<16>>16
        p[3*j+d]=q/scale
        normal[3*j+d]=bytes[at+6*count+d*count+j]
      }
    }
    const indices=new Uint32Array(near+far)
    let ptr=at+9*count,last=0
    for(let j=0;j<indices.length;j++){
      let b=0,value=0,shift=0
      do{
        b=bytes[ptr++]
        value|=(b&127)<<shift
        shift+=7
      }while(b&128)
      last+=(value>>>1)^-(value&1)
      indices[j]=last
    }
    return {p,normal,indices,near,far,count,tail:bytes.subarray(ptr)}
  }
  return {shapes,sets,bounds,unpack}
}

// The second stream appends vertices and supplies the high-detail indices.
// The original single-file format remains valid for offline presentations.
export function surfaceLayers(buffer,extra,reuse=false){
  const base=surfaceData(buffer)
  if(!extra)return base
  const fine=surfaceData(extra)
  const shapes=base.shapes.map(([offset,count,near,far],i)=>{
    const [,more,high]=fine.shapes[i]
    return [offset,count+more,near+high,far]
  })
  function unpack(i){
    if(!fine.shapes[i][2])return base.unpack(i)
    const [,prefix,,far]=base.shapes[i]
    const b=fine.unpack(i),count=prefix+b.count
    // Keep fine index deltas in source order on the wire. A bit per
    // vertex maps them to the two contiguous vertex blocks on the GPU.
    const remap=new Uint32Array(count)
    let first=0,rest=prefix
    for(let j=0;j<count;j++)remap[j]=b.tail[j>>3]&(1<<(j&7))?first++:rest++
    for(let j=0;j<b.near;j++)b.indices[j]=remap[b.indices[j]]
    // A live upgrade already has transformed overview vertices and indices.
    if(reuse)return {prefix,count,far,near:b.near,indices:b.indices,p:b.p,normal:b.normal}
    const a=base.unpack(i)
    const p=new Float32Array(count*3),normal=new Int8Array(count*3)
    const indices=new Uint32Array(b.near+a.far)
    p.set(a.p);p.set(b.p,a.p.length)
    normal.set(a.normal);normal.set(b.normal,a.normal.length)
    indices.set(b.indices)
    indices.set(a.indices,b.near)
    return {p,normal,indices,count,near:b.near,far:a.far}
  }
  return {...base,shapes,unpack}
}
