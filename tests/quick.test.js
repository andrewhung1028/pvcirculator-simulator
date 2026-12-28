import test from 'node:test'
import assert from 'node:assert/strict'
import {monthly,findVolume} from '../web/quick-math.js'
import {defaultPanelsForRegion} from '../web/calculator/defaults.ts'

test('monthly income, material and throughput use the official PV result and regional schedule',()=>{
  const result={region:{currency:'EUR'},input:{regionCode:'DE',panelsPerMonth:4200,processingFee:.35,
    inputMetricTons:1008,operatingDaysPerMonth:21.17},solutions:[{code:'HOT_KNIFE'},
      {code:'PVCIRCULATOR',annualEbitda:-1200,materialRevenue:24000}]}
  const value=monthly(result)
  assert.equal(value.ebitda,-100)
  assert.equal(value.materialRevenue,2000)
  assert.equal(value.daily,199)
  assert.equal(value.tonnes,84)
  delete result.input.operatingDaysPerMonth
  assert.throws(()=>monthly(result))
  assert.equal(defaultPanelsForRegion({japan:{defaultPanels:13888.89}},{code:'JP'}),13888.89)
  assert.equal(defaultPanelsForRegion({opex:[{parameter:'DE-DEFAULT_PANELS_PER_MONTH',value:4200,active:true,countryCode:'DE'}]},{countryCode:'DE'}),4200)
})

function quote(panels){
  const requiredShifts=Math.ceil(panels/10.5),equipmentLines=Math.ceil(requiredShifts/2)
  const opex={labor:30*requiredShifts,laborBurden:4*requiredShifts,workersComp:2*requiredShifts,
    facility:8*equipmentLines,maintenance:4*equipmentLines,handling:6,insurance:4,admin:2}
  const annualEbitda=12*panels-Object.values(opex).reduce((a,b)=>a+b,0)
  return {panels,ebitda:annualEbitda/12,pv:{annualEbitda,nominalCapacityPerShift:10.5,requiredShifts,equipmentLines,opex}}
}

test('inverse finds first feasible volume across shift and line cost jumps, even with a multi-line starting point',async()=>{
  for(const goal of [1,5,5.01,9,12,12.01,14,15,16,17.5,25,35]){
    let first=1
    while(quote(first).ebitda<goal)first++
    const checks=[]
    const result=await findVolume(quote(27),goal,2,n=>{checks.push(n);return quote(n)})
    assert.equal(result.panels,first)
    assert.deepEqual(checks,[first,first-1])
  }
})

test('unattainable or unverified goals do not display a projected volume',async()=>{
  assert.equal(await findVolume(quote(8),1e8,2,quote),null)
  await assert.rejects(findVolume(quote(8),5,2,()=>quote(1)))
  await assert.rejects(findVolume(quote(8),5,0,quote))
})
