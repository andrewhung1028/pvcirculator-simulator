import {caseSummary} from './indicators.js'

// Physical ceiling for Quick Estimate. The full Business Case still sizes
// the number of lines from the selected market's operating schedule.
export const maxVolume=43_200
export const quickVolume=value=>Math.min(maxVolume,Math.max(1,Math.round(value)))

// Only display amounts returned by Business Case. Its income statement and
// mass balance are annual, even though the requested volume is monthly.
export function monthly(result){
  const summary=caseSummary(result)
  const pv=result?.solutions?.find(s=>s.code==='PVCIRCULATOR')
  const {operatingDaysPerMonth:days,inputMetricTons}=result?.input??{}
  if(!summary||!Number.isFinite(pv.materialRevenue)||!Number.isFinite(inputMetricTons)||
    !Number.isFinite(days)||days<=0)throw Error('Incomplete Business Case')
  return {pv,days,panels:summary.inputs.volume,ebitda:summary.ebitda/12,
    materialRevenue:pv.materialRevenue/12,tonnes:inputMetricTons/12,
    daily:Math.ceil(summary.inputs.volume/days)}
}

// A new shift or line can lower EBITDA. Search each band in order using
// the cost breakdown of a live result, then verify with the same calculator.
export async function findVolume(base,goal,limit,calculate){
  const {pv,panels}=base
  const {nominalCapacityPerShift:capacity,requiredShifts,equipmentLines,opex}=pv
  const shift=(opex.labor+opex.laborBurden+opex.workersComp)/requiredShifts
  const line=(opex.facility+opex.maintenance)/equipmentLines
  const fixed=opex.handling+opex.insurance+opex.admin
  const contribution=(pv.annualEbitda+shift*requiredShifts+line*equipmentLines+fixed)/panels
  if(![goal,capacity,shift,line,fixed,contribution].every(Number.isFinite)||goal<=0||capacity<1||
    !Number.isSafeInteger(limit)||limit<1||limit>24)throw Error('Missing cost or capacity data')
  if(contribution<=0)return null
  for(let n=1,low=1;low<=maxVolume;n++){
    const high=Math.min(maxVolume,Math.floor(capacity*n))
    const needed=(goal*12+fixed+n*shift+Math.ceil(n/limit)*line)/contribution
    const candidate=Math.max(low,Math.ceil(needed-1e-8))
    if(candidate<=high){
      const [current,prior]=await Promise.all([calculate(candidate),candidate>1?calculate(candidate-1):null])
      if(current.ebitda>=goal&&(!prior||prior.ebitda<goal))return current
      // At a floating-point boundary even a sub-cent shortfall matters.
      if(current.ebitda<goal&&candidate<high){
        const next=await calculate(candidate+1)
        if(next.ebitda>=goal)return next
      }
      throw Error('Business Case changed during verification')
    }
    low=high+1
  }
  return null
}
