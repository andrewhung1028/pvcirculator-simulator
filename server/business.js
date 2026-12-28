// The official site owns the master data, engine, saved reports and delivery.
function fail(status=400){throw Object.assign(Error(status===400?'invalid_input':'calculator_unavailable'),{status})}
function scenario(input){
  const {regionCode,panelsPerMonth,processingFee,solutionCodes}=input||{}
  if(typeof regionCode!=='string'||!/^[A-Z0-9-]{2,15}$/.test(regionCode)||
     !Number.isFinite(panelsPerMonth)||panelsPerMonth<=0||!Number.isFinite(processingFee)||processingFee<0||
     !Array.isArray(solutionCodes)||solutionCodes.length!==2||solutionCodes[0]!=='PVCIRCULATOR'||
     !['HOT_KNIFE','CONVENTIONAL'].includes(solutionCodes[1]))fail()
  return {regionCode,panelsPerMonth,processingFee,solutionCodes}
}
export async function business({action,values},sandbox){
  let path='calculator-data/',body
  if(action==='calculate'){
    path='calculate/'
    body=scenario(values)
  }else if(action==='summary'){
    if(sandbox)fail(403)
    path='follow-up/'
    const {timeZone,name,email,company,customerCountry,intent,result}=values||{}
    if(!name||!email||![name,email,timeZone,company,customerCountry,intent].every(v=>v==null||typeof v==='string'&&v.length<=500))fail()
    body={timeZone,name,email,company,customerCountry,intent,result:{input:scenario(result?.input)}}
  }
  const response=await fetch('https://www.pvcirconomy.com/api/'+path,{
    method:body?'POST':'GET',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),
    redirect:'error',signal:AbortSignal.timeout(18000)
  }).catch(()=>fail(502))
  if(!response.ok)fail(response.status===400?400:502)
  const result=await response.json().catch(()=>fail(502))
  if(action==='summary')return {calculationId:result.calculationId,emailStatus:result.emailStatus}
  return result
}
