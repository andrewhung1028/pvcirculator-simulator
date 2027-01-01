import * as T from 'three'
import {ease} from './lift.js'

// DC04 exports the tray and both crossed links as one fused solid.
// At rest keep that solid untouched. For the animation separate the folded
// tray and the two 1100 mm pivot spans, retaining the original base plate.
export function platform(deck,x,infeed){
  const folded=deck.children.find(m=>m.name==='motor')
  const wire=deck.children.find(m=>m.userData.role==='drawWire')
  const ends=deck.children.filter(m=>m.userData.role==='terminal')
  const cylinder=deck.children.filter(m=>['rod','ram'].includes(m.userData.role))
  const pivot=new T.Vector3(-10.2,.1,-.34),anchor=new T.Vector3()
  const span=wire&&new T.Box3().setFromBufferAttribute(wire.geometry.attributes.position)
  const lift=new T.Group(),tray=new T.Group(),arms=[]
  lift.position.x=x
  deck.add(lift);lift.add(tray)
  const solid=(root,geo,material,a,y,z)=>{
    const m=new T.Mesh(geo,material);m.position.set(a,y,z)
    m.castShadow=m.receiveShadow=true;root.add(m);return m
  }
  const steel=new T.MeshStandardMaterial({color:0xbac6cd,metalness:.48,roughness:.38})
  const paint=folded.material
  const box=(g,w,h,d,y,z,m=paint)=>solid(g,new T.BoxGeometry(w,h,d),m,0,y,z)
  box(tray,2,.005,1.2,-.0025,0)
  for(const s of [-1,1]){
    box(tray,2,.05,.005,-.03,s*.5975)
    for(const k of [-1,1]){
      const link=box(lift,1.1,.03,.01,0,s*(.585+k*.005))
      for(const end of [-1,1]){
        solid(link,new T.CylinderGeometry(.015,.015,.01,24),paint,end*.55,0,0).rotation.x=Math.PI/2
      }
      arms.push([link,s*k])
    }
  }
  // Illustrative load of framed modules or recovered glass beneath the
  // tracked sheet. It keeps the linkage within its measured pin span.
  const stack=new T.Group()
  stack.position.x=x
  deck.add(stack)
  // The infeed stops locate the pallet, below the first panel. Forks enter from -Z.
  const pallet=infeed?.11:0
  if(infeed){
    const timber=new T.MeshStandardMaterial({color:0xc99c69,roughness:.9})
    const load=new T.Group()
    for(const y of [.009,.101])box(load,1.63,.018,.99,y,0,timber)
    for(const a of [-.755,0,.755])solid(load,new T.BoxGeometry(.12,.074,.99),timber,a,.055,0)
    stack.add(load);load.position.y=-pallet
  }
  for(let i=0;i<(infeed?4:20);i++){
    const pitch=infeed?.05:.01
    box(stack,1.63,pitch-.001,.99,pitch*(i+.5),0,steel)
  }
  return progress=>{
    const u=infeed?ease(0,.22,progress)-ease(1.12,1.76,progress):
      ease(4.83,5.23,progress)-ease(6.25,7,progress)
    const active=infeed?progress>0&&progress<1.76:progress>4.83
    folded.visible=!active;lift.visible=active
    const rise=(.889-pallet)*u,angle=Math.asin((.153+rise)/1.1)
    tray.position.y=.2+rise
    stack.position.y=tray.position.y+pallet
    for(const end of ends)end.position.y=rise
    // The lower reed follows the barrel. Extend the exposed rod from the gland.
    for(const m of cylinder){
      const rod=m.userData.role==='rod'
      m.rotation.z=-Math.atan2(rise,1.455)
      if(rod)m.scale.x=1+(Math.hypot(1.455,rise)-1.455)/.06
      anchor.copy(pivot)
      if(rod)anchor.x-=1.375
      m.position.copy(anchor).sub(pivot).applyQuaternion(m.quaternion).add(pivot)
        .sub(anchor.multiply(m.scale).applyQuaternion(m.quaternion))
    }
    if(wire){
      wire.scale.y=1+rise/(span.max.y-span.min.y)
      wire.position.y=span.min.y*(1-wire.scale.y)
    }
    for(const [link,sign]of arms){
      link.position.y=.1+rise/2;link.rotation.z=sign*angle
    }
    return .4+rise+pallet
  }
}
