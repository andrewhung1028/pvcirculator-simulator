// These are the display meshes from the V5 viewer. No STEP or assembly files.
export async function modelData(part){
  const response=await fetch('/mobile-v5-'+part+'.gz')
  if(!response.ok)throw Error('Missing Mobile mesh: '+part)
  const bytes=new Uint8Array(await response.arrayBuffer())
  // Some static hosts decompress the response before it reaches fetch.
  if(bytes[0]!==0x1f||bytes[1]!==0x8b)return JSON.parse(new TextDecoder().decode(bytes))
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
}
