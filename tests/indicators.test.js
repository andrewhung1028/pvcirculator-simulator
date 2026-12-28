import {test} from 'node:test'
import assert from 'node:assert/strict'
import {hourlyRate,recoveredKg,caseSummary} from '../web/indicators.js'

test('throughput uses the simulated run clock and requires an actual exit',()=>{
  const run={count:12,elapsed:90000,lastExit:89321}
  assert.equal(hourlyRate({...run,speed:1}),48)
  assert.equal(hourlyRate({...run,speed:32}),48)
  assert.equal(hourlyRate({...run,lastExit:0}),null)
  assert.equal(hourlyRate({...run,count:0,elapsed:0}),null)
})
test('cumulative weight excludes practice bins and queued material',()=>{
  assert.equal(recoveredKg({recovered:[1.5,2,0,0,1,0,3],bins:[100,100],pending:[3,5]}),7.5)
})
test('the financial strip uses the PV line, preserves currency and handles no payback',()=>{
  const result={region:{currency:'CAD'},input:{regionCode:'CA-ON',panelsPerMonth:3500,processingFee:0,solutionCodes:['PVCIRCULATOR','HOT_KNIFE']},
    solutions:[{code:'HOT_KNIFE',annualEbitda:12345},{code:'PVCIRCULATOR',annualEbitda:-123,simplePaybackYears:0}]}
  assert.deepEqual(caseSummary(result),{currency:'CAD',ebitda:-123,years:null,inputs:{region:'CA-ON',volume:3500,fee:0,compare:'HOT_KNIFE'}})
  result.solutions[1].simplePaybackYears=3.14
  result.solutions[1].annualEbitda=456
  assert.equal(caseSummary(result).years,3.14)
  assert.equal(caseSummary({...result,solutions:result.solutions.slice(0,1)}),null)
  assert.equal(caseSummary(null),null)
})
