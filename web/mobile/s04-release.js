// DC10 R5. Review of ordered observations only. No equipment outputs.
// A failed or missing prerequisite cannot be substituted by a timer.
const four=a=>Array.isArray(a)&&a.length===4&&[0,1,2,3].every(j=>a[j]===true)
export function reviewRelease(step,id,f){
  const hold=()=>({step,blocked:true})
  if(!Number.isInteger(step)||step<60||step>71||!Number.isInteger(id)||id<=0||
    f.panel!==id||f.passLatched!==true||f.xStopped!==true||f.intact!==true||f.fixtureBack!==true)return hold()
  if(step<=61&&(f.hoodsDown!==true||f.sidesHeld!==true))return hold()
  if(step<=62&&f.sidesHeld!==true)return hold()
  if(step<=64&&f.rollersHeld!==true)return hold()
  if(step<=67&&(f.vacA!==true||f.vacB!==true||f.dust!==true||f.oil!==true))return hold()
  if(step>=61&&!four(f.retracted))return hold()
  if(step>=62&&(!four(f.zero)||f.yStopped!==true))return hold()
  if(step>=63&&f.hoodsUp!==true)return hold()
  if(step>=64&&f.sidesOpen!==true)return hold()
  if(step>=65&&(f.record!==id||f.image!==true||f.head!==true||f.tail!==true||f.weight!==true))return hold()
  if(step>=66&&!four(f.rollersOpen))return hold()
  if(step>=67&&f.innerOpen!==true)return hold()
  if(step>=68&&(f.outerOpen!==true||f.support!==true))return hold()
  if(step>=69&&(f.vacReleased!==true||f.localServicesOff!==true))return hold()
  if(step>=70&&(f.accepted!==id||f.speedMatched!==true))return hold()
  if(step===71&&f.handoffStarted!==id)return hold()
  const done=step===71&&f.clear===true&&f.arrived===id
  const ok=[four(f.retracted),four(f.zero)&&f.yStopped,f.hoodsUp,f.sidesOpen,
    f.record===id&&f.image===true&&f.head===true&&f.tail===true&&f.weight===true,
    four(f.rollersOpen),f.innerOpen,f.outerOpen===true&&f.support===true,
    f.vacReleased===true&&f.localServicesOff===true,f.accepted===id&&f.speedMatched,
    f.handoffStarted===id,done][step-60]
  return {step:ok===true&&step<71?step+1:step,blocked:ok!==true,done}
}

// Illustrative timing only. Keep separate from the interlock review.
export function releaseAt(p){
  if(p<3.72||p>=4)return null
  if(p<3.76)return 'Retract Z1–Z4 · X stopped · Y slowing'
  if(p<3.78)return 'Check all four spindles at zero speed'
  if(p<3.81)return 'Raise both dust hoods'
  if(p<3.82)return 'Open side clamps'
  if(p<3.84)return 'Inspect both ends · Record weight'
  if(p<3.85)return 'Open all four rollers'
  if(p<3.86)return 'Release inner guides'
  if(p<3.87)return 'Release outer guides · Check support'
  if(p<3.88)return 'Release vacuum · End local demand'
  if(p<3.89)return 'Wait for Mill II acceptance'
  return 'Transfer to Mill II · Matched speed'
}
