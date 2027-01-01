// DC10 S04-05, simulated first mill only. No field I/O or drive commands.
// The legacy display sheet is 1,617 mm after deframing. The programmable
// input below always takes *measured unframed* length, never framed length.
export const s04=Object.freeze({driver:17,inlet:16,outlet:14,roller:70,reduction:60,
  pitch:12.7,land:50,centres:204,referenceRpm:600,referenceLength:1617})

export function feedProfile(length,rpm){
  if(!Number.isFinite(length)||length<=s04.centres||!Number.isFinite(rpm)||rpm<=0)
    throw RangeError('Check unframed length and feed rpm')
  const base=Math.PI*s04.roller*rpm*s04.driver/(60*s04.reduction)
  const inlet=base/s04.inlet,outlet=base/s04.outlet,edge=(s04.centres-s04.land)/2
  const stop=length-s04.land,release=stop-edge
  return {inlet,outlet,edge,stop,release,seconds:release/inlet+edge/outlet}
}
export const reference=feedProfile(s04.referenceLength,s04.referenceRpm)

export function atTravel(profile,mm){
  const end=mm>=profile.stop,tail=mm>=profile.release
  return {zone:end?'stop':tail?'outlet':mm<profile.edge?'inlet':'both',
    speed:end?0:tail?profile.outlet:profile.inlet,askMill2:tail}
}

// Simulation of decision conditions. An encoder prediction alone cannot
// complete the pass. The caller must qualify each feedback on this panel.
export function assess(profile,input){
  const four=v=>Array.isArray(v)&&v.length===4&&[0,1,2,3].every(i=>v[i]===true)
  const hold={advance:false,complete:false,askMill2:false}
  if(!Number.isFinite(input.mm)||input.mm<0||input.validTravel!==true||
    input.vacA!==true||input.vacB!==true||input.held!==true||
    input.dust!==true||input.oil!==true||input.contained!==true||
    input.intact!==true||input.tailValid!==true||typeof input.tail!=='boolean'||
    !four(input.depth)||!four(input.engaged)||!four(input.atSpeed))
    return {...hold,zone:'hold'}
  const phase=atTravel(profile,input.mm)
  if(input.tail||phase.zone==='stop'){
    if(!input.tail||!phase.askMill2||input.stopWindowOK!==true)
      return {...hold,zone:'check-tail'}
    return {...hold,zone:'stop',askMill2:true,complete:input.xStopped===true}
  }
  return {advance:true,complete:false,askMill2:phase.askMill2,zone:phase.zone}
}

// Standalone replay of the approved motion. Feedback in the tour is synthetic.
export function replayFeed(seconds){
  const p=reference,t=Math.max(0,seconds)
  const mm=t>=p.seconds?p.stop:Math.min(p.release,t*p.inlet)+Math.max(0,t-p.release/p.inlet)*p.outlet
  return {mm,...atTravel(p,mm)}
}
