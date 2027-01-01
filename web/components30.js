import {surfaceLayers,decodeIndices} from './surfaceData.js'
import * as T from 'three'
import {extrusionMaterial} from './processStyle.js'

// Compact, anonymous display surfaces. Neither the engineering tree nor
// product identifiers, constraints or STEP files are required by the viewer.
// The two index streams share vertices. Only the viewed bay needs fine detail.
// Foreground loads and the offline viewer drain the same builder in one pass.
// Background loads can yield between meshes without changing their order.
export function componentSurfaces(buffer,extra,previous,motion){
  const steps=componentSteps(buffer,extra,previous,motion)
  let result
  do{result=steps.next()}while(!result.done)
  return result.value
}

export function* componentSteps(buffer,extra,previous,motion){
  const {shapes,sets,bounds,unpack}=surfaceLayers(buffer,extra,!!previous,motion)
  const cache=[],geometries={},detail=[],pending=[]
  // Direct Process entry uses the full indices even during camera motion.
  // Fill just the inactive index buffers later, preserving part selections.
  function attachMotion(bytes){
    const decoded=new Map()
    for(const [offset,count,array,start,base] of pending){
      let indices=decoded.get(offset)
      if(!indices){
        indices=new Uint32Array(count)
        decodeIndices(bytes,offset,indices)
        decoded.set(offset,indices)
      }
      for(let j=0;j<count;j++)array[start+j]=base+indices[j]
    }
    pending.length=0
  }
  const metal=new T.MeshStandardMaterial({vertexColors:true,metalness:.24,roughness:.58,side:T.DoubleSide})
  const rail=extrusionMaterial(metal)
  const sheet=metal.clone()
  Object.assign(sheet,{transparent:true,depthWrite:false,opacity:.25,forceSinglePass:true})
  const cabinet=sheet.clone()
  cabinet.opacity=.15
  function merge(key,name,list){
    let count=0,n=0,m=0
    for(const [id] of list){
      count+=shapes[id][1];n+=shapes[id][2];m+=shapes[id][3]
    }
    const geo=new T.BufferGeometry(),size=count*3
    const Index=count>65535?Uint32Array:Uint16Array
    const fine=new T.BufferAttribute(new Index(n),1),coarse=new T.BufferAttribute(new Index(m),1)
    const xyz=new Float32Array(size),color=new Uint8Array(size),normals=new Int8Array(size)
    const pieces=[],ink=new T.Color()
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
        for(let j=0;j<far;j++,ci++)coarse.array[ci]=src[ci]+cursor-oldCursor
      }
      ink.setHex(hue)
      const r=Math.round(255*ink.r),s=Math.round(255*ink.g),t=Math.round(255*ink.b)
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
      for(let j=0;j<near;j++)fine.array[fi++]=indices[j]+cursor
      if(!motion&&motionOffset!==undefined){
        pending.push([motionOffset,far,coarse.array,ci,cursor])
        ci+=far
      }else if(prefix===undefined)for(let j=near;j<near+far;j++)coarse.array[ci++]=indices[j]+cursor
      oldCursor+=prefix??count
      pieces.push([fi/3,ci/3,cursor,cursor+count])
      cursor+=count
    }
    const pos=new T.BufferAttribute(xyz,3)
    geo.setAttribute('position',pos)
    geo.setAttribute('normal',new T.BufferAttribute(normals,3,true))
    geo.setAttribute('color',new T.BufferAttribute(color,3,true))
    geo.setIndex(pending.length?fine:coarse)
    // Keep pivots and shadow cutoffs identical before and after the upgrade.
    const bound=bounds?.[key+' '+name]
    if(bound){
      geo.boundingBox=new T.Box3(new T.Vector3(...bound[0]),new T.Vector3(...bound[1]))
      geo.boundingSphere=new T.Sphere(new T.Vector3(...bound[2]),bound[3])
    }else{
      geo.computeBoundingBox()
      geo.computeBoundingSphere()
    }
    // Remember a part by its row, since the face number changes when
    // the camera switches from whole-line to detailed tessellation.
    geo.userData.partRange=face=>{
      const level=geo.index===fine?0:1
      const row=pieces.findIndex(r=>face<r[level])
      if(row<0)return null
      return ()=>{
        const k=geo.index===fine?0:1
        const start=row?pieces[row-1][k]*3:0
        return {start,count:pieces[row][k]*3-start}
      }
    }
    geo.userData.partBounds=face=>{
      const level=geo.index===fine?0:1
      const range=pieces.find(row=>face<row[level])
      if(!range)return null
      if(!range[4]){
        const bounds=new T.Box3(),v=new T.Vector3()
        for(let i=range[2];i<range[3];i++)bounds.expandByPoint(v.fromBufferAttribute(pos,i))
        range[4]=bounds
      }
      return range[4]
    }
    // Round profiles need the fine perimeter even during an overview pan.
    if(name.startsWith('roller'))geo.setIndex(fine)
    else detail.push([key,geo,fine,coarse])
    return geo
  }
  function* build(bay){
    const groups={}
    geometries[bay]??={}
    for(const [key,rows] of Object.entries(sets[bay])){
      const geometry=geometries[bay][key]??=merge(bay,key,rows)
      const profile=key==='frame'||key.endsWith('Profile')
      const mat=profile?rail:key==='sheet'?sheet:key==='cabinet'?cabinet:metal
      const mesh=new T.Mesh(geometry,mat)
      mesh.castShadow=!mat.transparent&&geometry.boundingSphere.radius>.045
      mesh.receiveShadow=true
      mesh.name=bay+' '+key
      groups[key]=mesh
      yield
    }
    // Moving extrusions share the joint of the parent mechanism while
    // retaining their own single-layer transparent render pass.
    for(const key of Object.keys(groups)){
      if(!key.endsWith('Profile'))continue
      const joint=groups[key.slice(0,-7)]
      if(joint){
        joint.add(groups[key])
        delete groups[key]
      }
    }
    return groups
  }
  const setDetail=(focus,whole=false,cutaway=false)=>{
    sheet.visible=cabinet.visible=!cutaway
    const includes=key=>focus instanceof Set?focus.has(key):focus===key
    const mills=includes('bed1')||includes('bed2')
    for(const [key,geo,high,low] of detail){
      const active=pending.length||whole||includes(key)||key==='mill'&&mills
      geo.setIndex(active?high:low)
    }
  }
  // Build only one copy of each draw buffer for the two identical mills.
  const groups={}
  for(const bay of ['intake','box','frame','bed1','bed2','mill','mill2','exit']){
    if(bay==='box'&&!sets.box)groups.box=null
    else groups[bay]=yield* build(bay==='mill2'?'mill':bay)
  }
  cache.length=0
  return {groups,setDetail,geometries,attachMotion}
}
