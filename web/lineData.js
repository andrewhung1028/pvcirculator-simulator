// Inverse of tools/pack-line.js. Read directly into integer arrays, avoiding
// the allocation and parsing of several MB of decimal coordinates.
export function lineData(buffer){
  const bytes=new Uint8Array(buffer)
  let ptr=4+new DataView(bytes.buffer).getUint32(0,true)
  const data=JSON.parse(new TextDecoder().decode(bytes.subarray(4,ptr)))
  function columns(n,stride,delta){
    const result=new Int32Array(n)
    for(let d=0;d<stride;d++){
      let previous=0
      for(let j=d;j<n;j+=stride){
        let b,code=0,shift=0
        do{
          b=bytes[ptr++]
          code|=(b&127)<<shift
          shift+=7
        }while(b&128)
        result[j]=previous+((code>>>1)^-(code&1))
        if(delta)previous=result[j]
      }
    }
    return result
  }
  for(const row of data[4])if(row[0]!==2){
    row[2]=columns(row[2],3,false)
    row[3]=columns(row[3],4,false)
  }
  for(const row of data[5]){
    row[1]=columns(row[1],6,true)
    row[2]=columns(row[2],1,true)
  }
  if(ptr!==bytes.length)throw Error('Incomplete line data')
  return data
}
