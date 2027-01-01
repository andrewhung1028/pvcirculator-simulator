import {gzipSync,gunzipSync} from 'node:zlib'
import {surfaceData} from '../web/surfaceData.js'
import {componentSurfaces} from '../web/components30.js'

// Split by the indices actually used in Rendered, without decimating triangles.
// Preserve each vertex on its original integer grid and keep triangle order.
function stream(){
  const shapes=[],chunks=[]
  let offset=0
  function add(shape,ids,near,far,scale,remap,mask){
    const count=ids.length
    const bytes=Buffer.alloc(9*count+5*(near.length+far.length))
    for(let d=0;d<3;d++){
      let prev=0
      for(let j=0;j<count;j++){
        const k=3*ids[j]+d,q=Math.round(shape.p[k]*scale)
        bytes.writeUInt16LE((q-prev)&65535,2*(d*count+j))
        prev=q
        bytes[6*count+d*count+j]=shape.normal[k]
      }
    }
    let ptr=9*count,last=0
    for(const list of [near,far])for(const id of list){
      const next=remap?remap[id]:id,delta=next-last
      last=next
      let value=(delta<<1)^(delta>>31)
      while(value>=128){bytes[ptr++]=128|(value&127);value>>>=7}
      bytes[ptr++]=value
    }
    shapes.push([offset,count,near.length,far.length,scale])
    chunks.push(bytes.subarray(0,ptr))
    offset+=ptr
    if(mask){
      const bits=Buffer.alloc(Math.ceil(mask.length/8))
      mask.forEach((v,j)=>bits[j>>3]|=v<<(j&7))
      chunks.push(bits)
      offset+=bits.length
    }
  }
  function pack(sets,bounds){
    const header=Buffer.from(JSON.stringify([shapes,sets,bounds]))
    const prefix=Buffer.alloc(4)
    prefix.writeUInt32LE(header.length)
    return gzipSync(Buffer.concat([prefix,header,...chunks]),{level:9})
  }
  return {add,pack}
}

export function splitSurfaces(source){
  const raw=gunzipSync(source)
  const {shapes,sets,unpack}=surfaceData(raw)
  const base=stream(),extra=stream(),rollers=new Set(),bounds={}
  for(const bay of Object.values(sets))for(const [name,list] of Object.entries(bay)){
    if(name.startsWith('roller'))for(const [id] of list)rollers.add(id)
  }
  const {groups}=componentSurfaces(raw)
  for(const bay of Object.values(groups))for(const root of Object.values(bay)){
    root.traverse(({name,geometry:{boundingBox:box,boundingSphere:s}})=>{
      bounds[name]=[box.min.toArray(),box.max.toArray(),s.center.toArray(),s.radius]
    })
  }
  for(const [i,[,count,near,,scale]] of shapes.entries()){
    const shape=unpack(i),fine=shape.indices.subarray(0,near),coarse=shape.indices.subarray(near)
    const used=new Uint8Array(count),remap=new Uint32Array(count)
    const round=rollers.has(i)
    for(const id of coarse)used[id]=1
    if(round)for(const id of fine)used[id]=1
    const first=[],rest=[]
    for(let j=0;j<count;j++)(used[j]?first:rest).push(j)
    first.forEach((id,j)=>remap[id]=j)
    base.add(shape,first,round?fine:[],coarse,scale,remap)
    extra.add(shape,rest,round?[]:fine,[],scale,null,round?null:used)
  }
  return [base.pack(sets,bounds),extra.pack()]
}
