import test from 'node:test'
import assert from 'node:assert/strict'
import {monthly,findVolume,quickVolume,maxVolume} from '../web/quick-math.js'
import {defaultPanelsForRegion} from '../web/calculator/defaults.ts'

// Synthetic regional quote: 20 days, $10 per staffed hour, $200 per line
// and $100 shared overhead per month. Each panel contributes $2.
function businessCase(panels,days=20){
  const shifts=Math.ceil(panels/(60*8*days))
  const lines=Math.ceil(shifts/3)
  const hours=days*8*shifts*12
  const opex={labor:hours*8,laborBurden:hours*1.5,workersComp:hours*.5,
    facility:1800*lines,maintenance:600*lines,handling:600,insurance:360,admin:240}
  return {region:{currency:'EUR'},input:{regionCode:'DE',panelsPerMonth:panels,processingFee:.35,
    inputMetricTons:panels*.24,operatingDaysPerMonth:days},solutions:[{code:'HOT_KNIFE'},
    {code:'PVCIRCULATOR',annualRevenue:panels*36,annualEbitda:12*(panels*2-100-200*lines)-10*hours,materialRevenue:panels*24,
      requiredShifts:shifts,equipmentLines:lines,operatingHoursPerShift:8,opex}]}
}
const quote=panels=>monthly(businessCase(panels))

test('normal loads preserve the official operating days, costs and material revenue',()=>{
  const result=businessCase(4200,21.17)
  const value=monthly(result)
  assert.equal(value.ebitda,result.solutions[1].annualEbitda/12)
  assert.equal(value.materialRevenue,8400)
  assert.equal(value.daily,199)
  assert.equal(quote(1).ebitda,-1898)
  delete result.input.operatingDaysPerMonth
  assert.throws(()=>monthly(result))
  assert.equal(defaultPanelsForRegion({japan:{defaultPanels:13888.89}},{code:'JP'}),13888.89)
  assert.equal(defaultPanelsForRegion({opex:[{parameter:'DE-DEFAULT_PANELS_PER_MONTH',value:4200,active:true,countryCode:'DE'}]},{countryCode:'DE'}),4200)
})

test('full capacity charges 720 hours and one machine, preserving shared overhead',()=>{
  for(const days of [20,21.67,30]){
    const result=businessCase(43200,days)
    const original=structuredClone(result)
    const value=monthly(result)
    assert.deepEqual([value.days,value.shifts,value.hours,value.daily],[30,3,720,1440])
    assert.equal(value.ebitda,43200*2-720*10-200-100)
    assert.equal(value.operatingCost,43200+720*10+200+100)
    assert.equal(value.tonnes,864)
    assert.deepEqual(result,original)
  }
  assert.throws(()=>monthly(businessCase(43201)))
  assert.equal(quickVolume(55556),43200)
  assert.equal(quickVolume(13888.89),13889)
})

test('a fully staffed regional month extends to 30 days without a fourth shift',()=>{
  assert.equal(quote(9600).shifts,1)
  assert.equal(quote(9601).shifts,2)
  assert.equal(quote(19201).shifts,3)
  assert.equal(quote(28800).hours,480)
  assert.equal(quote(28801).shifts,3)
  assert.equal(quote(36000).days,25)
  assert.equal(quote(36000).ebitda,36000*2-600*10-300)
})

test('inverse finds the earliest feasible panel across shift changes and extended days',async()=>{
  const base=quote(maxVolume)
  for(const first of [951,9600,10401,19200,20001,28800,28801,36000,43200]){
    const checks=[]
    const result=await findVolume(base,quote(first).ebitda,n=>{checks.push(n);return quote(n)})
    assert.equal(result.panels,first)
    assert.deepEqual(checks,[first,first-1])
  }
  assert.equal(await findVolume(base,base.ebitda+1,quote),null)
  await assert.rejects(findVolume(base,100,()=>quote(1)))
  await assert.rejects(findVolume(base,0,quote))
})
