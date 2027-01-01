// Illustrative G4 lift in metres. The STEP playback uses a 36 mm frame.
// Keep the previous measurement separate from the simulated I052 edge.
// S02's LK/CL laminate measurement is not a framed stack pitch.
export const frameHeight=.036
const firstStop=.779,returnDistance=.050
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
export function liftPosition(p,plan=index){
  if(p<2){
    const f=fraction(p,.99,1.10)
    return firstStop*fraction(p,.11,.20)-returnDistance*f*f*(3-2*f)
  }
  const {fastDistance,edgeTravel,slowAt,stopAt}=plan
  if(p<slowAt)return bottom+fastDistance*fraction(p,2,slowAt)
  if(p<stopAt)return bottom+fastDistance+(edgeTravel-fastDistance)*fraction(p,slowAt,stopAt)
  return bottom+edgeTravel
}
