import {combineSurfaces,surfaceData} from './surfaceData.js'

// Share exactly the same transforms and index order between the desktop
// decoder and the incremental, cached and offline paths on the main thread.
export function bufferBuilder(layers,previous,motion,channels){
  const {shapes,sets,bounds,unpack}=layers
  const cache=[],pending=[]
  function merge(key,name,list){
    let count=0,n=0,m=0
    for(const [id] of list){
      count+=shapes[id][1];n+=shapes[id][2];m+=shapes[id][3]
    }
    const size=count*3
    const Index=count>65535?Uint32Array:Uint16Array
    const high=new Index(n),low=new Index(m)
    const xyz=new Float32Array(size),color=new Uint8Array(size),normals=new Int8Array(size)
    const pieces=[]
    const prior=previous?.geometries[key][name]
    let cursor=0,fi=0,ci=0,oldCursor=0
    for(const [id,hue,x,y,z,a,b,c,d,e,f,g,h,i] of list){
      const {p,normal,indices,near,far,count,prefix,motionOffset}=cache[id]??=unpack(id)
      // The overview vertices form the prefix of each part. Reuse their
      // final GPU values, only transforming the additional Process vertices.
      if(prefix!==undefined){
        const start=3*oldCursor,end=start+3*prefix,at=3*cursor
        xyz.set(prior.attributes.position.array.subarray(start,end),at)
        normals.set(prior.attributes.normal.array.subarray(start,end),at)
        color.set(prior.attributes.color.array.subarray(start,end),at)
        const src=prior.index.array
        for(let j=0;j<far;j++,ci++)low[ci]=src[ci]+cursor-oldCursor
      }
      const r=channels[hue>>16&255],s=channels[hue>>8&255],t=channels[hue&255]
      for(let j=0,v=(cursor+(prefix??0))*3;j<p.length;j+=3,v+=3){
        const u=p[j],w=p[j+1],k=p[j+2]
        xyz[v]=(x+a*u+b*w+c*k)*.001
        xyz[v+1]=(y+d*u+e*w+f*k)*.001
        xyz[v+2]=(z+g*u+h*w+i*k)*.001
        const l=normal[j],o=normal[j+1],q=normal[j+2]
        normals[v]=Math.round(a*l+b*o+c*q)
        normals[v+1]=Math.round(d*l+e*o+f*q)
        normals[v+2]=Math.round(g*l+h*o+i*q)
        color[v]=r;color[v+1]=s;color[v+2]=t
      }
      for(let j=0;j<near;j++)high[fi++]=indices[j]+cursor
      if(!motion&&motionOffset!==undefined){
        pending.push([motionOffset,far,low,ci,cursor])
        ci+=far
      }else if(prefix===undefined)for(let j=near;j<near+far;j++)low[ci++]=indices[j]+cursor
      oldCursor+=prefix??count
      pieces.push([fi/3,ci/3,cursor,cursor+count])
      cursor+=count
    }
    return {xyz,normals,color,high,low,pieces}
  }
  return {sets,bounds,pending,merge,clear(){cache.length=0}}
}

// While Process detail is in flight, decode shared vertices once in the
// worker. Only the worker's copy is expanded, keeping retries independent.
export function prepareShared(buffer,motion){
  const base=surfaceData(buffer,motion)
  const decoded=base.shapes.map((shape,id)=>shape&&base.unpack(id))
  return {...base,unpack:id=>decoded[id]}
}

// Each mill uses the same buffers. Only the typed arrays change ownership,
// including the low indices referenced by the deferred motion patches.
export function prepareBuffers(base,extra,motion,channels){
  const {sets,bounds,pending,merge}=bufferBuilder(combineSurfaces(base,extra),null,motion,channels)
  const meshes={},transfer=[]
  for(const [key,bay] of Object.entries(sets)){
    meshes[key]={}
    for(const [name,rows] of Object.entries(bay)){
      const data=meshes[key][name]=merge(key,name,rows)
      for(const array of [data.xyz,data.normals,data.color,data.high,data.low])transfer.push(array.buffer)
    }
  }
  return {data:{sets:meshes,bounds,pending},transfer}
}
