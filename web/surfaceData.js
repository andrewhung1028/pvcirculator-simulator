export function decodeIndices(bytes,ptr,indices,highWater=false){
  let last=0
  for(let j=0;j<indices.length;j++){
    let b=0,value=0,shift=0
    do{
      b=bytes[ptr++]
      value|=(b&127)<<shift
      shift+=7
    }while(b&128)
    const index=last+((value>>>1)^-(value&1))
    indices[j]=index
    last=highWater?Math.max(last,index+1):index
  }
  return ptr
}

// Premium adds the junction station without changing any shared shape IDs.
export function surfaceData(buffer,motion){
  if(Array.isArray(buffer)){
    const [common,junction]=buffer.map(data=>surfaceData(data,motion))
    const shapes=Array.from({length:Math.max(common.shapes.length,junction.shapes.length)},
      (_,i)=>common.shapes[i]??junction.shapes[i])
    return {shapes,bounds:common.bounds,sets:{...common.sets,...junction.sets},
      unpack:i=>(common.shapes[i]?common:junction).unpack(i)}
  }
  const bytes=new Uint8Array(buffer)
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const start=4+view.getUint32(0,true)
  const [shapes,sets,bounds]=JSON.parse(new TextDecoder().decode(bytes.subarray(4,start)))
  function unpack(i){
    const [offset,count,near,far,scale,unique,refs,highWater]=shapes[i]
    const at=start+offset
    const p=new Float32Array(3*count),normal=new Int8Array(3*count)
    let ptr=at
    if(unique===undefined){
      // Original offline presentation, with delta-coded XYZ and raw normals.
      for(let d=0;d<3;d++){
        let q=0
        for(let j=0;j<count;j++){
          q=(q+view.getInt16(at+2*(d*count+j),true))<<16>>16
          p[3*j+d]=q/scale
          normal[3*j+d]=bytes[at+6*count+d*count+j]
        }
      }
      ptr=at+9*count
    }else{
      // A zero introduces an XYZ triple, otherwise copy an earlier position.
      // Normal deltas remain independent at seams and on double-sided parts.
      const xyz=at+refs,hi=xyz+3*unique,norm=hi+3*unique
      let next=xyz
      for(let j=0;j<count;j++){
        let back=0,b,shift=0
        do{
          b=bytes[ptr++]
          back|=(b&127)<<shift
          shift+=7
        }while(b&128)
        for(let d=0;d<3;d++){
          const k=3*j+d,t=next+d*unique
          p[k]=back?p[k-3*back]:((bytes[t]|(bytes[t+3*unique]<<8))<<16>>16)/scale
          normal[k]=(j?normal[k-3]:0)+bytes[norm+d*count+j]
        }
        if(!back)next++
      }
      ptr=norm+3*count
    }
    const indices=new Uint32Array(near+far)
    const motionOffset=shapes[i][8]
    if(motionOffset===undefined)ptr=decodeIndices(bytes,ptr,indices,highWater)
    else if(motion)decodeIndices(motion,motionOffset,indices)
    return {p,normal,indices,near,far,count,motionOffset,tail:bytes.subarray(ptr)}
  }
  return {shapes,sets,bounds,unpack}
}

// The second stream appends vertices and supplies the high-detail indices.
// The original single-file format remains valid for offline presentations.
export function surfaceLayers(buffer,extra,reuse=false,motion){
  return combineSurfaces(surfaceData(buffer,motion),extra,reuse)
}

export function combineSurfaces(base,extra,reuse=false){
  if(!extra)return base
  const fine=surfaceData(extra)
  const shapes=base.shapes.map((shape,i)=>{
    if(!shape)return null
    const [offset,count,near,far]=shape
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
    return {p,normal,indices,count,near:b.near,far:a.far,motionOffset:a.motionOffset}
  }
  return {...base,shapes,unpack}
}
