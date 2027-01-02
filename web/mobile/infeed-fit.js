import * as T from 'three'
import {baseHeight,deckShift,infeedCenter,deckX,stopOffset,beamOrigin} from './infeed-position.js'

// All transforms are in the G4 assembly coordinate system. Install before
// cloning the folded lift for Deploy. The G4 source mesh remains unchanged.
export function fitInfeed({lift0,Intake},steel,ghost,switchFinish){
  lift0.position.set(deckShift,baseHeight,0)
  // Raised seat bridges over the container sill. Keep the legs outside it.
  const beam=(x,y,z,w,h,d)=>{
    const m=new T.Mesh(new T.BoxGeometry(w,h,d),steel)
    m.name='S01 lift plinth'
    m.position.set(deckX+x,y-baseHeight,z)
    m.userData={fixed:true,parts:0}
    lift0.add(m)
    switchFinish(m,ghost)
  }
  for(const z of [-.54,.54]){
    beam(-.025,baseHeight-.035,z,1.95,.070,.10)
    for(const x of [-.90,0,.79])beam(x,(baseHeight-.070)/2,z,.10,baseHeight-.070,.10)
  }
  for(const x of [-.90,0,.79])beam(x,baseHeight-.035,0,.10,.070,.98)

  // G4 packs both end stops and the rear datums in one batch. Re-seat
  // each rigid stop around the narrower pallet runners under the top skin.
  const stops=lift0.children.find(m=>m.userData.ids?.includes('End stop 1 1'))
  const geo=stops.geometry.clone(),v=geo.attributes.position
  for(let i=0;i<v.count;i++){
    const x=v.getX(i)-deckX
    const shift=v.getZ(i)>.49?0:Math.sign(x)*(stopOffset-.830)
    v.setX(i,infeedCenter-deckShift+x+shift)
  }
  geo.computeBoundingBox();geo.computeBoundingSphere()
  stops.geometry=geo

  // I052 looks towards the operator-side corner of the leading frame.
  // Shorten only the hanger, retaining the mounting plane under I438.
  for(const part of Intake.children.filter(m=>m.userData.unit==='S01 I052 horizontal')){
    const dx=beamOrigin[0]+10.05,dy=beamOrigin[1]-1.3144
    if(part.userData.ids.includes('I052 mounting arm')){
      const arm=part.geometry.clone(),p=arm.attributes.position
      for(let i=0;i<p.count;i++){
        if(p.getY(i)<1.3699)continue
        p.setY(i,p.getY(i)-dy)
        if(Math.abs(Math.abs(p.getZ(i)+.570)-.024)<.00001)p.setX(i,p.getX(i)+.106-dx)
      }
      arm.computeBoundingBox();arm.computeBoundingSphere()
      part.geometry=arm
    }
    part.position.set(dx,dy,beamOrigin[2]+.556)
  }
}
