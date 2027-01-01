import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {coat} from '../finish.js'

// Rendered overlay. Millimetres from the G4 uprights, not equal-width bays.
// Left and right rail faces, sill and lintel, station role.
export const bays=[
  [-9970.5,-7210.5,1199,1944,'intake'],
  [-7210.5,-4420.5,1224,1581,'deframe'],
  [-4420.5,-2060.5,1229,1630,'transfer'],
  [-2060.5,-1495.5,350,1825,'mill'],
  [-1494.5,401.5,1229,1630,'transfer'],
  [401.5,966.5,350,1825,'mill'],
  [967.5,1767.5,1229,1630,'brush']
]
export function renderedPanels(source,grain){
  const group=new T.Group(),batches=new Map()
  group.name='G4 · extrusion-mounted enclosure'
  const batch=(key,geo)=>{
    if(!batches.has(key))batches.set(key,[])
    batches.get(key).push(geo)
  }
  const box=(key,x,y,z,w,h,d)=>batch(key,new T.BoxGeometry(w/1000,h/1000,d/1000)
    .translate(x/1000,y/1000,z/1000))
  const plate=(l,r,b,t,z,key='enamel',d=14)=>{
    if(r-l>3&&t-b>3)box(key,(l+r)/2,(t+b)/2,z,r-l-3,t-b-3,d)
  }
  for(const [l,r,sill,lintel,role] of bays){
    const mid=(l+r)/2,span=r-l
    const mill=role==='mill'
    // Leave an open penetration above each extraction head.
    const slot=mill?mid+122.5:null
    const roof=(a,b,n,f)=>box('enamel',(a+b)/2,2292.5,(n+f)/2,b-a-3,5,f-n)
    if(mill){
      roof(l,slot-111,-846,846);roof(slot+111,r,-846,846)
      roof(slot-111,slot+111,-846,-220);roof(slot-111,slot+111,435,846)
    }else roof(l,r,-846,846)
    for(const side of [-1,1]){
      const op=side<0,z=side*839 // 830 mm extrusion + 2 mm stand-off + half sheet
      const seam=(y)=>box('82939e',mid,y,side*832,span-4,4,2)
      const bottom=role==='deframe'&&op
      if(bottom){
        // Retain the 390 mm clear path for the original discharge conveyor.
        plate(l,l+126,290,1184,z);plate(r-126,r,290,1184,z)
        plate(l+126,r-126,290,695,z);plate(l+126,r-126,1085,1184,z)
      }else if(!mill){
        for(const a of [l,mid])plate(a,a+span/2,290,sill-40,z)
      }
      if(mill){
        // The STEP already includes each mill door. Keep it and its hardware.
        plate(l,r,1845,2290,z);plate(l,l+38,310,1845,z);plate(r-38,r,310,1845,z)
        plate(l,r,310,350,z)
        seam(1845)
        continue
      }
      const low=sill-40,high=lintel+40
      seam(low);seam(high)
      for(const sign of [-1,1]){
        const a=sign<0?l:mid,b=sign<0?mid:r
        const left=a+(role==='intake'&&op&&sign===-1?388:55),right=b-55
        const bot=role==='intake'?1300:sill+34,top=role==='intake'?1660:lintel-34
        plate(a,b,high,2290,z)
        plate(a,b,low,bot,z);plate(a,b,top,high,z)
        plate(a,left,bot,top,z);plate(right,b,bot,top,z)
        // Continuous seals with separate glazing on the two door leaves.
        const pane=op?'window':'smoke'
        for(const y of [bot+5,top-5])box('314554',(left+right)/2,y,z,right-left,10,15)
        for(const x of [left+5,right-5])box('314554',x,(bot+top)/2,z,10,top-bot-20,15)
        box(pane,(left+right)/2,(bot+top)/2,z,right-left-20,top-bot-20,6)
        for(const y of [low+55,high-55])box('82939e',sign<0?a+17:b-17,y,side*851,22,58,10)
        box('314554',mid+sign*28,(bot+top)/2,side*856,13,130,20)
      }
    }
  }
  // The final 260 mm of the brush conveyor has only a lower extrusion.
  for(const side of [-1,1])plate(1767.5,2027.5,290,1229,side*839)
  for(const [x,top] of [[-9976.5,2290],[2033.5,1229]]){
    box('enamel',x,642.5,0,12,705,1660)
    if(top>1815)box('enamel',x,(1815+top)/2,0,12,top-1815,1660)
    for(const s of [-1,1])box('enamel',x,(995+Math.min(top,1815))/2,s*790,12,Math.min(top,1815)-995,80)
  }
  // Utility face remains at the CAD coupling plane, seated on a recessed box.
  box('enamel',-3288,624,-896,648,390,100)
  box('314554',-9780,1456,-870,300,520,48)
  box('hmi',-9780,1456,-896,264,452,4)
  for(const x of [-9874.5,-7100.5,1063.5]){
    for(const [i,key] of ['314554','42a373','eab630','ce392e'].entries()){
      batch(key,new T.CylinderGeometry(.027,.027,.041,32).translate(x/1000,2.3155+i*.041,-.788))
    }
  }
  for(const [key,items] of batches){
    const geo=mergeGeometries(items)
    const material=source.getObjectByName(key).material
    if(key==='enamel')coat(geo,material,grain)
    const mesh=new T.Mesh(geo,material)
    mesh.name=key;mesh.castShadow=mesh.receiveShadow=!material.transparent
    group.add(mesh)
    for(const item of items)item.dispose()
  }
  return group
}
