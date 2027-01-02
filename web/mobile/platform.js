import {createAGV} from '../agv.js'
import * as T from 'three'
import {ease} from './lift.js'
import {liftPosition,frameHeight,deckShift,baseHeight,infeedCenter,palletHeight,stackHeight,lowDeck} from './infeed-position.js'

// DC04 exports the tray and both crossed links as one fused solid.
// At rest keep that solid untouched. For the animation separate the folded
// tray and the two 1100 mm pivot spans, retaining the original base plate.
// Last sheet of a representative stack. Exchange travel and pallet heights
// are visual references, not field set-points. All dimensions in metres.
export function exchange(p){
  const returning=p>=6.78
  const distance=returning?1-ease(6.78,6.86,p):ease(6.67,6.78,p)
  const carry=returning?1-ease(6.86,6.87,p):ease(6.66,6.67,p)
  const approach=1-ease(6.61,6.66,p)+ease(6.87,6.91,p)
  const rise=(.739-.0032*ease(6.20,6.29,p))*(ease(4.01,4.22,p)-ease(6.47,6.60,p))
    +.939*ease(6.95,7,p)
  return {rise,returning,carry,z:-4.4*distance,approach,visible:p>=6.61&&p<6.91}
}
// S01: deck top 200 mm above the raised base. The 110 mm pallet has two 18 mm skins.
// Fork contact is under the upper skin. Drop a further 20 mm before
// withdrawing through the openings. Operator side is -Z in STEP space.
export function infeedAt(p,last=false){
  // Clear the corner post in Z before shifting the complete load towards S02.
  const z=-3*(1-ease(.05,.058,p))
  const offset=-.130*(1-ease(.058,.06,p))
  const carried=.065*(1-ease(.06,.065,p))
  const forkTop=lowDeck+palletHeight-.018+carried-.020*ease(.065,.068,p)
  const retreat=3.6*ease(.068,.08,p)
  const rise=liftPosition(p,undefined,last?'last':'multiple')
  return {rise,z,offset,carried,forkTop,vehicleZ:z-.69-retreat,
    visible:p<.08,opacity:1-ease(.077,.08,p)}
}
export function platform(deck,x,infeed){
  const folded=deck.children.find(m=>m.name==='motor')
  const wire=deck.children.find(m=>m.userData.role==='drawWire')
  const ends=deck.children.filter(m=>m.userData.role==='terminal')
  const eye=deck.children.find(m=>m.userData.role==='eye')
  const eyePin=new T.Vector3(-11.655,.1,-.34)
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
  stack.position.x=infeed?infeedCenter-deckShift:x
  deck.add(stack)
  // The infeed stops locate the pallet, below the first panel. Forks enter from -Z.
  const pallet=infeed?palletHeight:.15
  const vehicle=createAGV({lowMast:infeed})
  vehicle.chassis.rotation.y=Math.PI
  deck.add(vehicle.chassis)
  const finishes=new Set()
  if(infeed)vehicle.chassis.traverse(m=>{if(m.isMesh)finishes.add(m.material)})
  {
    const timber=new T.MeshStandardMaterial({color:0xc99c69,roughness:.9})
    const load=new T.Group()
    load.name=infeed?'S01 pallet':'S07 pallet'
    const width=infeed?1:.99,runner=infeed?.725:.755
    box(load,infeed?1.57:1.63,.018,width,.009,0,timber)
    box(load,1.63,.018,width,pallet-.009,0,timber)
    for(const a of [-runner,0,runner])solid(load,new T.BoxGeometry(.12,pallet-.036,width),timber,a,pallet/2,0)
    stack.add(load);load.position.y=-pallet
  }
  const sheets=new T.Group()
  stack.add(sheets)
  sheets.name=infeed?'S01 stock':'S07 stock'
  for(let i=0;i<(infeed?5:20);i++){
    const pitch=infeed?frameHeight:.01
    if(infeed&&i===4){
      // Show the next frame at the same datum as the tracked panel.
      const y=stackHeight-frameHeight/2
      box(sheets,1.584,.0046,.954,y-frameHeight/2+.00425,0,steel)
      for(const side of [-1,1]){
        box(sheets,1.584,frameHeight,.022,y,side*.488,steel)
        const end=box(sheets,.023,frameHeight,.998,y,0,steel)
        end.position.x=side*.803
      }
    }else box(sheets,infeed?1.63:1.617,pitch-.001,infeed?.99:.953,pitch*(i+.5),0,steel)
  }
  return (progress,last=false)=>{
    const state=infeed?infeedAt(progress,last):exchange(progress)
    const rise=state.rise
    const active=rise>0
    folded.visible=!active;lift.visible=active
    const angle=Math.asin((.153090411056+rise)/1.1)
    tray.position.y=.2+rise
    stack.position.y=tray.position.y+pallet
    stack.position.z=state.z
    vehicle.chassis.visible=state.visible
    if(infeed){
      sheets.visible=!last
      stack.position.x=infeedCenter-deckShift+state.offset
      vehicle.chassis.position.set(stack.position.x,-baseHeight,state.vehicleZ)
      vehicle.carriage.position.y=state.forkTop-.3755
      stack.position.y+=state.carried
      if(state.visible)for(const mat of finishes){
        const fade=state.opacity<1
        if(mat.transparent!==fade){mat.transparent=fade;mat.needsUpdate=true}
        mat.opacity=state.opacity
      }
    }else{
      vehicle.chassis.position.set(x,0,state.z-.69-4.4*state.approach)
      vehicle.carriage.position.y=-.070+.052*state.carry
      stack.position.y+=.026*state.carry
      sheets.visible=!state.returning
    }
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
    if(eye){
      // The rod end turns about the upper clevis pin as the deck rises.
      eye.rotation.z=-Math.atan2(rise,1.455)
      eye.position.copy(eyePin).sub(anchor.copy(eyePin).applyQuaternion(eye.quaternion))
      eye.position.y+=rise
    }
    if(wire){
      wire.scale.y=1+rise/(span.max.y-span.min.y)
      wire.position.y=span.min.y*(1-wire.scale.y)
    }
    for(const [link,sign]of arms){
      link.position.y=.1+rise/2;link.rotation.z=sign*angle
    }
    // The encoder follows the deck, independently of the AGV carriage.
    return infeed?lowDeck+rise+pallet+(last?0:stackHeight):stack.position.y+(state.returning?0:.2)
  }
}
