import {decodeIndices,surfaceLayers} from './surfaceData.js'
import {bufferBuilder} from './componentBuffers.js'
import * as T from 'three'
import {extrusionMaterial} from './processStyle.js'

// The original Three.js sRGB conversion is separable by channel. Share all
// 256 exact byte results with the decoder without bundling Three.js twice.
export const channels=Uint8Array.from({length:256},(_,i)=>Math.round(255*new T.Color(i).b))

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

export function* componentSteps(buffer,extra,previous,motion,prepared){
  const builder=prepared??bufferBuilder(surfaceLayers(buffer,extra,!!previous,motion),previous,motion,channels)
  const {sets,bounds,pending}=builder
  const geometries={},detail=[]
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
    const {xyz,color,normals,high,low,pieces}=builder.merge?builder.merge(key,name,list):list
    const geo=new T.BufferGeometry()
    const fine=new T.BufferAttribute(high,1),coarse=new T.BufferAttribute(low,1)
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
  builder.clear?.()
  return {groups,setDetail,geometries,attachMotion}
}
