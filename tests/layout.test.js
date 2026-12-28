import {test} from 'node:test'
import assert from 'node:assert/strict'
import {layoutHTML, measureLayout, plans} from '../web/layout.js'

const room = {plan: 'Premium', lines: 1, length: 30, roomWidth: 14, aisle: 3.5}
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} ≠ ${expected}`)

test('one line allows 1.5 m around the equipment plus a separate AGV aisle', () => {
  const {required, spare, fits} = measureLayout(room)
  near(required.length, 23.1)
  near(required.width, 8.383)
  near(spare.length, 6.9)
  near(spare.width, 5.617)
  assert.ok(fits)
})

test('parallel lines keep individual clearances and share one additional aisle', () => {
  const pair = {...room, lines: 2, length: 23.1, roomWidth: 13.266}
  const result = measureLayout(pair)
  near(result.required.width, 13.266)
  near(result.required.length, 23.1)
  assert.equal(result.fits, true)
  assert.equal(measureLayout({...pair, aisle: 3.501}).fits, false)
  assert.equal(measureLayout({...pair, length: 23.099}).fits, false)
})

test('optional PLUS is inline on each line without doubling length for parallel lines', () => {
  for (const plan of ['Economic','Basic','Premium']) {
    const result = measureLayout({...room, plan, plus: true, lines: 2})
    near(result.machine, plans[plan].length + 5.147)
    near(result.required.length, plans[plan].length + 8.147)
    near(result.required.width, 13.266)
  }
})

test('a transport comparison uses one bare assembled line and internal vehicle dimensions', () => {
  const container = measureLayout({...room, mode: 'container', lines: 2})
  near(container.envelope.length, 12.032)
  near(container.envelope.width, 2.35)
  near(container.required.width, 1.883)
  near(container.spare.length, -8.068)
  assert.equal(container.fits, false)
  const trailer = measureLayout({plan: 'Economic', mode: 'trailer'})
  near(trailer.envelope.length, 16.002)
  near(trailer.envelope.width, 2.5146)
  assert.equal(trailer.fits, true)
  assert.equal(measureLayout({plan: 'Economic', mode: 'trailer', plus: true}).fits, false)
})

test('impossible inputs and unsupported comparisons cannot produce a positive result', () => {
  for (const invalid of [{lines: 3}, {length: 0}, {roomWidth: -1}, {length: Infinity},
    {aisle: NaN}, {aisle: '2'}, {mode: 'train'}, {mode: 'constructor'}]) {
    assert.throws(() => measureLayout({...room, ...invalid}))
  }
  assert.doesNotMatch(layoutHTML({plan: '<script>user()</script>'}), /<script>/)
})

test('Measure starts in feet for the US only, converting the same physical dimensions', () => {
  const us = layoutHTML({...room,market:'US'})
  assert.match(us, /<option value="ft" selected>/)
  assert.match(us, /max="1640.42" data-size="length" value="98.425"/)
  assert.match(us, /data-size="roomWidth" value="45.932"/)
  assert.match(us, /data-size="aisle" value="11.483"/)
  assert.equal(us.match(/data-unit>ft/g).length,3)
  for(const market of ['UK','EU','JP','AU','CA',null]){
    const metric = layoutHTML({...room,market})
    assert.doesNotMatch(metric, /value="ft" selected/)
    assert.match(metric, /max="500" data-size="length" value="30"/)
    assert.equal(metric.match(/data-unit>m/g).length,3)
  }
})
