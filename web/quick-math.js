import {caseSummary} from './indicators.js'

const panelsPerHour=60
const shiftHours=8
const maxShifts=3
const maxDays=30
const dailyCapacity=panelsPerHour*shiftHours*maxShifts
export const maxVolume=dailyCapacity*maxDays
export const quickVolume=value=>Math.min(maxVolume,Math.max(1,Math.round(value)))

// Keep the local work month and full shifts for normal loads. Once all three
// shifts are occupied, extend the calendar in proportion to the extra hours.
function schedule(panels,standardDays){
  const shifts=Math.min(maxShifts,Math.ceil(panels/(panelsPerHour*shiftHours*standardDays)))
  const days=Math.max(standardDays,panels/dailyCapacity)
  const hours=days*shifts*shiftHours
  return {days,shifts,hours,daily:Math.min(dailyCapacity,Math.ceil(panels/days))}
}

// Start with the official annual income statement. Only staffing hours and
// per-line charges change. Regional prices, yield, variable costs and shared
// overhead stay at the same rates. Never mutate a full Business Case result.
export function monthly(result){
  const summary=caseSummary(result)
  const pv=result?.solutions?.find(s=>s.code==='PVCIRCULATOR')
  const {operatingDaysPerMonth:days,inputMetricTons}=result?.input??{}
  const panels=summary?.inputs.volume
  const {equipmentLines,requiredShifts,operatingHoursPerShift,opex}=pv??{}
  if(!Number.isInteger(panels)||panels<1||panels>maxVolume||!opex||
    ![days,operatingHoursPerShift,equipmentLines,requiredShifts].every(x=>Number.isFinite(x)&&x>0)||
    ![pv.annualRevenue,pv.materialRevenue,inputMetricTons,opex.labor,opex.laborBurden,opex.workersComp,opex.facility,
      opex.maintenance,opex.handling,opex.insurance,opex.admin].every(Number.isFinite))
    throw Error('Incomplete Business Case')

  const staffing=opex.labor+opex.laborBurden+opex.workersComp
  const lineCharges=opex.facility+opex.maintenance
  const shared=opex.handling+opex.insurance+opex.admin
  const standardDays=Math.min(days,maxDays)
  const plan=schedule(panels,standardDays)
  const originalHours=requiredShifts*days*operatingHoursPerShift
  const hourlyStaffing=staffing/(originalHours*12)
  const fixed=(lineCharges/equipmentLines+shared)/12
  const contribution=(summary.ebitda+staffing+lineCharges+shared)/(12*panels)
  const ebitda=(summary.ebitda+lineCharges*(1-1/equipmentLines))/12+(originalHours-plan.hours)*hourlyStaffing
  return {...plan,panels,ebitda,revenue:pv.annualRevenue/12,operatingCost:pv.annualRevenue/12-ebitda,
    materialRevenue:pv.materialRevenue/12,tonnes:inputMetricTons/12,
    costs:{standardDays,hourlyStaffing,fixed,contribution}}
}

// EBITDA may drop when adding a shift. Within each band the cost of staffing
// is either fixed or proportional to run time. Check the earliest crossing
// against fresh quotes for the candidate and its predecessor.
export async function findVolume(base,goal,calculate){
  const {standardDays,hourlyStaffing,fixed,contribution}=base.costs
  if(!Number.isFinite(goal)||goal<=0)throw Error('Invalid goal')
  const capacity=standardDays*shiftHours*panelsPerHour
  let low=1
  for(let shifts=1;shifts<=maxShifts+1&&low<=maxVolume;shifts++){
    const extended=shifts>maxShifts
    const high=extended?maxVolume:Math.floor(capacity*shifts)
    const margin=extended?contribution-hourlyStaffing/panelsPerHour:contribution
    const overhead=extended?fixed:fixed+hourlyStaffing*standardDays*shiftHours*shifts
    if(margin<=0)return null
    const candidate=Math.max(low,Math.ceil((goal+overhead)/margin-1e-8))
    if(candidate<=high){
      const [current,prior]=await Promise.all([calculate(candidate),candidate>1?calculate(candidate-1):null])
      if(current.ebitda>=goal&&(!prior||prior.ebitda<goal))return current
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
