// Transport skins, hinges and the animated coupling retain their V5 pivots.
export async function modelData(part){
  const response=await fetch(typeof __MOBILE_PARTS__==='undefined'?'/mobile-v5-'+part+'.gz':__MOBILE_PARTS__[part])
  if(!response.ok)throw Error('Missing Mobile mesh: '+part)
  const bytes=new Uint8Array(await response.arrayBuffer())
  // Some static hosts decompress the response before it reaches fetch.
  if(bytes[0]!==0x1f||bytes[1]!==0x8b)return JSON.parse(new TextDecoder().decode(bytes))
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
}
