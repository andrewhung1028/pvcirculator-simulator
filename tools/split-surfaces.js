import {gzipSync,gunzipSync} from 'node:zlib'
import {surfaceData} from '../web/surfaceData.js'
import {componentSurfaces} from '../web/components30.js'

// Split by the indices actually used in Rendered, without decimating triangles.
// Preserve each vertex on its original integer grid and keep triangle order.
function stream(motion){
  const shapes=[],chunks=[]
  let offset=0
  function add(id,shape,ids,near,far,scale,remap,mask){
    const count=ids.length
    // An exact integer XYZ triple fits in 48 bits. Store a repeated
    // position once, retaining each vertex's distinct normal and index.
    const seen=new Map(),references=Buffer.alloc(count*5),points=[]
    let rp=0,cursor=0
    for(const j of ids){
      const x=Math.round(shape.p[3*j]*scale),y=Math.round(shape.p[3*j+1]*scale),z=Math.round(shape.p[3*j+2]*scale)
      const key=x*4294967296+y*65536+z
      const prev=seen.get(key)
      if(prev===undefined){
        references[rp++]=0
        points.push(x,y,z)
      }else{
        let distance=cursor-prev
        while(distance>=128){references[rp++]=128|(distance&127);distance>>>=7}
        references[rp++]=distance
      }
      seen.set(key,cursor++)
    }
    const unique=points.length/3,bytes=Buffer.alloc(6*unique+3*count+5*(near.length+far.length))
    for(let d=0;d<3;d++){
      for(let j=0;j<unique;j++){
        const q=points[3*j+d]
        bytes[d*unique+j]=q
        bytes[(3+d)*unique+j]=q>>8
      }
      let last=0
      for(let j=0;j<count;j++){
        const value=shape.normal[3*ids[j]+d]
        bytes[6*unique+d*count+j]=value-last
        last=value
      }
    }
    const indexStart=6*unique+3*count
    let ptr=indexStart,last=0
    for(const list of [near,far])for(const index of list){
      const next=remap?remap[index]:index,delta=next-last
      // Only the fine stream follows the original vertex numbering.
      last=mask?Math.max(last,next+1):next
      let value=(delta<<1)^(delta>>31)
      while(value>=128){bytes[ptr++]=128|(value&127);value>>>=7}
      bytes[ptr++]=value
    }
    shapes[id]=[offset,count,near.length,far.length,scale,unique,rp,!!mask]
    // Motion only needs the overview triangles. A direct Process view can
    // draw at full detail before those indices arrive. Keep rollers inline
    // because their full-detail perimeter is used even while panning.
    if(motion&&!near.length&&far.length){
      shapes[id].push(motion.length)
      motion.chunks.push(bytes.subarray(indexStart,ptr))
      motion.length+=ptr-indexStart
      ptr=indexStart
    }
    chunks.push(references.subarray(0,rp),bytes.subarray(0,ptr))
    offset+=ptr+rp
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
  const motion={chunks:[],length:0}
  const core=[stream(motion),stream()],junction=[stream(),stream()],rollers=new Set(),bounds={}
  const {box,...common}=sets
  const junctionIds=new Set(Object.values(box).flat().map(([id])=>id))
  for(const groups of Object.values(common))for(const list of Object.values(groups)){
    for(const [id] of list)junctionIds.delete(id)
  }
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
    const [base,extra]=junctionIds.has(i)?junction:core
    base.add(i,shape,first,round?fine:[],coarse,scale,remap)
    extra.add(i,shape,rest,round?[]:fine,[],scale,null,round?null:used)
  }
  return [core[0].pack(common,bounds),core[1].pack(),junction[0].pack({box}),junction[1].pack(),gzipSync(Buffer.concat(motion.chunks),{level:9})]
}
