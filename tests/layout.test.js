import {test} from 'node:test'
import assert from 'node:assert/strict'
import {layoutHTML, measureLayout, equipmentSize, electricalSpec} from '../web/layout.js'

const room = {plan: 'Premium', lines: 1, length: 30, roomWidth: 14, aisle: 3.5}
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} ≠ ${expected}`)

test('3.0 uses the submitted main panel loads and excludes PLUS from electrical figures', () => {
  for (const [plan,kVA,amps] of [['Premium',169,256.2],['Basic',160,243.3],['Economic',99,150.3]]) {
    for (const plus of [false,true]) {
      const {metrics,notes}=electricalSpec({version:'3.0',plan,plus})
      assert.deepEqual(metrics,[['Connected load',kVA+' kVA'],['Full-load current',amps+' A']])
      assert.equal(notes.join(' ').includes('exclude PLUS'),plus)
      assert.match(notes.join(' '),/380Y\/220 V.*60 Hz.*separate 220 V, 15 A.*pending confirmation/)
    }
  }
  const premium={version:'2.2',plan:'Premium'}
  assert.deepEqual(electricalSpec(premium).metrics.map(row=>row[1]),['103.66 kW','46.07 kW'])
  assert.deepEqual(electricalSpec({...premium,plus:true}).metrics.map(row=>row[1]),['138.66 kW','74.07 kW'])
})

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

test('r1 STEP spans include the same 2.2 collection and bag support envelope for each 3.0 line', () => {
  for(const [plan,length,area,count] of [['Premium',19.96,73.6524,2],['Basic',17.2,63.468,2],['Economic',14.035,51.78915,1]]){
    const config={...room,version:'3.0',plan}
    const line=equipmentSize(config)
    near(line.length,length)
    near(line.width,3.69)
    near(line.area,area)
    assert.equal(line.sections.filter(n=>n===3.165).length,count)
    for(const plus of [false,true]){
      const one=measureLayout({...config,plus})
      near(one.required.length,length+3+(plus?5.147:0))
      near(one.required.width,10.19)
      const two=measureLayout({...config,plus,lines:2})
      near(two.required.width,16.88)
      assert.equal(two.fits,false)
      assert.equal(measureLayout({...config,plus,lines:2,roomWidth:16.88}).fits,true)
      for(const mode of ['container','trailer'])assert.equal(measureLayout({...config,mode,plus}).fits,false)
    }
  }
})

test('optional PLUS is inline on each line without doubling length for parallel lines', () => {
  for (const plan of ['Economic','Basic','Premium']) {
    const result = measureLayout({...room, plan, plus: true, lines: 2})
    near(result.machine, equipmentSize({plan}).length + 5.147)
    near(result.required.length, equipmentSize({plan}).length + 8.147)
    near(result.required.width, plan==='Premium'?13.266:16.88)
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
  assert.equal(trailer.fits, false)
  near(trailer.spare.width,2.5146-3.69)
  assert.ok(trailer.spare.length>0)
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
