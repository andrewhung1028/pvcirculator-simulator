// The PLC clock is in centiseconds, independent of playback speed. Moving
// the preview timeline clears lastExit and must not create production data.
export function hourlyRate({elapsed,lastExit,count}){
  return lastExit>0&&elapsed>=lastExit&&count>0 ? count*360000/elapsed : null
}

export function serviceImpact({elapsed,serviceTicks=0,count,lastExit}){
  const productive=elapsed-serviceTicks
  return {
    percent:elapsed>0?100*serviceTicks/elapsed:0,
    rate:count>0&&lastExit>0&&productive>0?count*360000/productive:null
  }
}

export function recoveredKg({recovered}){
  return recovered.reduce((sum,kg)=>sum+kg,0)
}

export function caseSummary(result){
  const pv=result?.solutions?.find(s=>s.code==='PVCIRCULATOR')
  const currency=result?.region?.currency
  const {regionCode,panelsPerMonth,processingFee,solutionCodes}=result?.input??{}
  if(!pv||!Number.isFinite(pv.annualEbitda)||!Number.isFinite(panelsPerMonth)||panelsPerMonth<=0||
    !Number.isFinite(processingFee)||!regionCode||!/^[A-Z]{3}$/.test(currency))return null
  const years=pv.simplePaybackYears
  return {
    inputs:{region:regionCode,volume:panelsPerMonth,fee:processingFee,compare:solutionCodes?.[1]},
    ebitda:pv.annualEbitda,currency,
    years:Number.isFinite(years)&&years>0?years:null
  }
}
