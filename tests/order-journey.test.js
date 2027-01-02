import test from 'node:test'
import assert from 'node:assert/strict'
import {journey,journeyList,nextActions,stages} from '../web/order-journey.js'
import {zh} from '../web/copy-zh.js'

const order=(updates=[],phase='pre')=>({phase,updates:updates.map(([kind,display])=>({kind,display}))})

test('A newly assigned order stays at Order confirmed until a verified update is published',()=>{
  const path=journey(order())
  assert.equal(path.current,'confirmed')
  assert.equal(path.title,'Order confirmed')
  assert.match(journeyList(order()),/aria-current="step"/)
  assert.match(journeyList(order()),/Order confirmed/)
  assert.doesNotMatch(journeyList(order()),/38/)
})

test('Published manufacturing progress, delivery dates and handover move the journey without inventing values',()=>{
  assert.equal(journey(order([['CS02','38.60%']])).current,'manufacturing')
  assert.equal(journey(order([['CS03','Manufacturing scheduled']])).current,'manufacturing')
  assert.equal(journey(order([['CS03','FAT date confirmed']])).current,'manufacturing')
  assert.equal(journey(order([['CS03','Project schedule confirmed']])).current,'confirmed')
  assert.equal(journey(order([['CS04','Estimated · 2027-06-30']])).current,'delivery')
  assert.equal(journey(order([['CS03','Equipment shipped']])).current,'delivery')
  assert.equal(journey(order([['CS05','80.00%']])).current,'delivery')
  assert.equal(journey(order([['CS06','Delivery accepted']])).current,'acceptance')
  assert.equal(journey(order([['CS06','Delivery accepted']],'post')).current,'handover')
  assert.equal(journey(order([],'post')).title,'Handover')
})

test('Customer next steps stay tied to the current published stage and granted tools',()=>{
  const start=nextActions(order(),key=>key==='documents'||key==='organization')
  assert(start.some(item=>item.includes('site and equipment')))
  assert(start.some(item=>item.includes('Invite the people')))
  assert(start.some(item=>item.includes('Manuals & Handover')))
  const later=nextActions(order([['CS02','12.00%']]),()=>false)
  assert(later.some(item=>item.includes('manufacturing progress')))
  assert(!later.some(item=>item.includes('Invite the people')))
})

test('Journey labels have Traditional Chinese copy and keep SAT in English',()=>{
  for(const stage of stages)assert.equal(typeof zh[stage.title],'string')
  assert.equal(zh['Installation & SAT'],'安裝與現場驗收')
  assert.equal(zh.SAT,undefined)
  assert.equal(zh['Order journey'],'訂單流程')
})
