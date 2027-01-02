import test from 'node:test'
import assert from 'node:assert/strict'
import {sections} from '../web/workspace-data.js'

const order={organization:'A',site:'B',equipment:'C',order_ref:'D',audience:'Owner'}
const ids=items=>items.map(x=>x.id)

test('M01 role guidance stays separate from pending work and never implies an order',()=>{
  const items=sections({staff:true,platform:{role:'M01',email:'staff@example.test'}})
  assert.deepEqual(ids(items),['tasks','alerts','recent','guide','documents','customers','orders','activation','delivery','reviews','history'])
  assert.doesNotMatch(JSON.stringify(items),/staff@example\.test/)
  assert.match(items[0].lines[0],/No pending/)
  assert(items[0].guide.some(x=>x.includes('M04')))
  assert.match(items.find(x=>x.id==='orders').lines[0],/No orders/)
  assert.match(items.find(x=>x.id==='activation').lines[0],/No contacts/)
})
test('Order staff see only their own eligible work and no platform administration',()=>{
  const data={staff:true,order:{...order,roles:['M04']},detail:{activation:[],history:[],
    cards:[{kind:'CS01',options:['verify']},{kind:'CS03',options:[],hidden:true,visible:{display:'hidden'}}]}}
  const items=sections(data)
  assert(!ids(items).includes('staff')&&!ids(items).includes('account'))
  assert(!ids(items).includes('activation'))
  assert.doesNotMatch(JSON.stringify(items),/hidden|CS03/)
  assert.deepEqual(items[0].lines,['Overall project progress · verify'])
  data.detail.activation.push({email:'issuer@example.test'})
  assert(ids(sections(data)).includes('activation'))
})
test('Invited and active customers see different modules as permissions change',()=>{
  const data={account:'user',staff:false,order:{...order,invitation:{}}}
  assert.deepEqual(ids(sections(data)),['tasks','alerts','recent','orders','guide'])
  data.order={...order,phase:'pre',access:{roles:['R03'],rights:[30,31,40]}}
  const keys=ids(sections(data))
  assert(keys.includes('documents')&&keys.includes('history'))
  assert(!keys.includes('staff')&&!keys.includes('account')&&!keys.includes('training')&&!keys.includes('organization'))
  data.order.management=1
  assert(ids(sections(data)).includes('organization'))
  delete data.order
  assert.deepEqual(ids(sections(data)),['tasks','alerts','recent','guide'])
})
test('Customer handover requires document view permission and an active assignment',()=>{
  const data={staff:false,order:{...order,phase:'pre',access:{roles:['R03'],rights:[31]}}}
  assert(!ids(sections(data)).includes('documents'))
  data.order.access.rights=[30]
  const view=sections(data)
  assert.equal(view.find(x=>x.id==='documents').title,'Manuals & Handover')
  assert.equal(view.find(x=>x.id==='orders').title,'Order Progress')
  assert(!ids(sections({staff:false,order:{...order,invitation:{}}})).includes('documents'))
})
test('Account settings and delegated staff management never become workspace tabs',()=>{
  for(const role of ['M01','M04']){
    const result=sections({staff:true,platform:{role,delegate:true,email:'staff@example.test'}})
    assert(!ids(result).includes('account')&&!ids(result).includes('staff'))
    assert.doesNotMatch(JSON.stringify(result),/staff@example\.test/)
    assert(ids(result).includes('guide'))
  }
})
