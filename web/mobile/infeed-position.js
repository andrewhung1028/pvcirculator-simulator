// Illustrative G4 lift in metres. The STEP playback uses a 36 mm frame.
// Keep the previous measurement separate from the simulated I052 edge.
// S02's LK/CL laminate measurement is not a framed stack pitch.
export const frameHeight=.036
// Reference the measurement entrance, not the centre of the external lift.
// 2.2 STEP: top frame underside 4994.816, lowered deck 4084.816.
// Transfer that 910 mm difference to G4, not the absolute CAD origin.
// The 2.2 pallet is shorter than its load. Use a full-length Mobile skin.
export const beltTop=1.2909,frameFront=-9.9705-.012-.010 // G4 entrance skin + free gap
export const infeedCenter=frameFront-.815
export const deckX=-11.1105,deckShift=frameFront-1-deckX
export const palletHeight=.110,stopOffset=.800
export const lowDeck=beltTop-.910,baseHeight=lowDeck-.200
export const stackHeight=5*frameHeight // five panels below the tracked panel
export const lastSheet=new URLSearchParams(globalThis.location?.search).get('review')==='last'

export const dropStroke=.136,forwardStroke=.350,freeTravel=.106,backOff=.030
// Invert the smoothstep stroke at first contact, on the same clock as progressAt.
export const contactAt=Number((.30+.20*(.5-Math.sin(Math.asin(1-2*freeTravel/forwardStroke)/3))).toFixed(12))
export const beamOrigin=[-9.8505,beltTop+frameHeight,-.5279]
export const liftLimit=1.100-.153090411056
export const lastRise=beltTop-lowDeck-palletHeight
const firstStop=lastRise-stackHeight,returnDistance=.050

// A missing return is never evidence of an empty pallet. Height bands must
// come from calibration, not a count inferred from the display stack.
export function palletDecision({beforeFrame,backgroundStable,taken,home,stationary,heightBand}){
  if(!beforeFrame||!backgroundStable||!taken||!home||!stationary)return 'hold'
  return heightBand==='last'?'empty':heightBand==='multiple'?'short return':'hold'
}
const bottom=firstStop-returnDistance
const clamp=x=>Math.max(0,Math.min(1,x))
const fraction=(p,a,b)=>clamp((p-a)/(b-a))

// S02 issues a fresh acceptance at p=2. The first section of S03 is linear
// in animation time. These rates and the slow approach margin are for display.
export function indexPlan(measuredPitch,edgeTravel=returnDistance+frameHeight){
  const margin=.010
  const fastDistance=Number.isFinite(measuredPitch)&&measuredPitch>0?
    Math.min(edgeTravel,returnDistance+Math.max(0,measuredPitch-margin)):0
  const slowAt=Number((2+fastDistance/.10*.21/3.08).toFixed(12))
  const stopAt=Number((slowAt+(edgeTravel-fastDistance)/.020*.21/3.08).toFixed(12))
  return {fastDistance,edgeTravel,slowAt,stopAt}
}
export const index=indexPlan(frameHeight)
// Both review paths share the same I052 height and transfer checks.
export function returnAt(p,heightBand='multiple'){
  return palletDecision({beforeFrame:p>=.20,taken:p>=.84,home:p>=.96,
    stationary:p>=.96,backgroundStable:p>=.99,heightBand})
}
export function liftPosition(p,plan=index,heightBand='multiple'){
  const decision=returnAt(p,heightBand)
  if(heightBand==='last'){
    const f=decision==='empty'?fraction(p,.99,1.20):0
    return lastRise*fraction(p,.11,.20)*(1-f*f*(3-2*f))
  }
  if(p>=.96&&decision!=='short return')return firstStop
  if(p<2){
    const f=fraction(p,.99,1.10)
    return firstStop*fraction(p,.11,.20)-returnDistance*f*f*(3-2*f)
  }
  const {fastDistance,edgeTravel,slowAt,stopAt}=plan
  if(p<slowAt)return bottom+fastDistance*fraction(p,2,slowAt)
  if(p<stopAt)return bottom+fastDistance+(edgeTravel-fastDistance)*fraction(p,slowAt,stopAt)
  return bottom+edgeTravel
}
