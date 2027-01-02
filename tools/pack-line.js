// Preserve the integer grid, palette and original vertex order. Only the
// metadata (including floating point keyframes) needs a JSON parser at runtime.
export function packLine([grid,frames,colors,track,batches,surfaces,vehicleKeys]){
  const chunks=[]
  function columns(data,stride,delta){
    const bytes=Buffer.alloc(data.length*5)
    let ptr=0
    for(let d=0;d<stride;d++){
      let previous=0
      for(let j=d;j<data.length;j+=stride){
        const x=data[j],v=x-previous
        if((v|0)!==v)throw Error('Non-integer model delta')
        if(delta)previous=x
        let code=((v<<1)^(v>>31))>>>0
        while(code>=128){bytes[ptr++]=128|(code&127);code>>>=7}
        bytes[ptr++]=code
      }
    }
    chunks.push(bytes.subarray(0,ptr))
    return data.length
  }
  // Batch 2 is replaced by the dedicated collector surfaces in both views.
  // Keep its slot so all animation and part references retain their IDs.
  const parts=batches.map(([kind,keys,coords,indices])=>kind===2?[kind]:
    [kind,keys,columns(coords,3,false),columns(indices,4,false)])
  const skins=surfaces.map(([style,data,indices])=>{
    if(indices.some(v=>v<0||v>=65535))throw Error('Surface needs a wider index')
    return [style,columns(data,6,true),columns(indices,1,true)]
  })
  const header=Buffer.from(JSON.stringify([grid,frames,colors,track,parts,skins,vehicleKeys]))
  const length=Buffer.alloc(4)
  length.writeUInt32LE(header.length)
  return Buffer.concat([length,header,...chunks])
}
