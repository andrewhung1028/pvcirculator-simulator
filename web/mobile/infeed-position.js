// Illustrative G4 lift in metres. The STEP playback uses a 36 mm frame.
// Keep the previous measurement separate from the simulated I052 edge.
// S02's LK/CL laminate measurement is not a framed stack pitch.
export const frameHeight=.036
// Reference the measurement entrance, not the centre of the external lift.
// G4 I214/215 belt crown and I042/043 end face. The stack offset and
// relocated optical head are review poses, not validated mounting dimensions.
export const beltTop=1.2909,frameFront=-9.9705-.010
export const infeedCenter=frameFront-.815
export const stackOffset=infeedCenter-(-11.1105)
export const dropStroke=.136,forwardStroke=.350,freeTravel=.118,backOff=.030
// Invert the smoothstep stroke at first contact, on the same clock as progressAt.
export const contactAt=Number((.30+.20*(.5-Math.sin(Math.asin(1-2*freeTravel/forwardStroke)/3))).toFixed(12))
export const beamOrigin=[-9.8505,1.3144,-.5279]
export const liftLimit=1.100-.153090411056
export const lastRise=beltTop-.200-.110
const firstStop=lastRise-.200,returnDistance=.050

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
// The displayed cycle starts with several panels. Only the qualified
// multi-panel branch can start another lift. Do not invent a last-sheet
// pose beyond the scissor travel available with the 110 mm pallet.
export function returnAt(p,heightBand='multiple'){
  return palletDecision({beforeFrame:p>=.20,taken:p>=.84,home:p>=.96,
    stationary:p>=.96,backgroundStable:p>=.99,heightBand})
}
export function liftPosition(p,plan=index,heightBand='multiple'){
  if(p>=.96&&returnAt(p,heightBand)!=='short return')return firstStop
  if(p<2){
    const f=fraction(p,.99,1.10)
    return firstStop*fraction(p,.11,.20)-returnDistance*f*f*(3-2*f)
  }
  const {fastDistance,edgeTravel,slowAt,stopAt}=plan
  if(p<slowAt)return bottom+fastDistance*fraction(p,2,slowAt)
  if(p<stopAt)return bottom+fastDistance+(edgeTravel-fastDistance)*fraction(p,slowAt,stopAt)
  return bottom+edgeTravel
}
