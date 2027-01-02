import {test} from 'node:test'
import assert from 'node:assert/strict'
import {layoutHTML, measureLayout, equipmentSize, electricalSpec, footprintValues, powerKW} from '../web/layout.js'

const room = {plan: 'Premium', lines: 1, length: 30, roomWidth: 14, aisle: 3.5}
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} ≠ ${expected}`)

const siteModels=[
  [{version:'2.2',plan:'Premium'},'2.2 Premium'],
  [{version:'3.0',plan:'Premium'},'3.0 Premium'],
  [{version:'3.0',plan:'Basic'},'3.0 Standard'],
  [{version:'3.0',plan:'Economic'},'3.0 Economic'],
  [{mobile:true},'2.0 Mobile']
]

function checkSiteRows(table,name,columnCount=4){
  const rows=[...table.matchAll(/<tr(.*?)><th scope="row">([^<]+)<\/th>(.*?)<\/tr>/g)]
  assert.deepEqual(rows.map(row=>row[2]),siteModels.map(([,label])=>label))
  for(const [,attr,label,cells] of rows){
    assert.equal(attr,label===name?' aria-current="true"':'')
    assert.equal(cells,'<td></td>'.repeat(columnCount))
  }
}

test('Site utilities lists every base model with four empty cells until site ratings are confirmed',()=>{
  for(const [config,name] of siteModels){
    const html=layoutHTML(config)
    const table=html.match(/<div data-utilities>([\s\S]+?)<\/table>/)[1]
    assert.match(table,/Voltage<span>V.*Capacity<span>kVA.*Pressure<span>bar.*Flow<span>L\/min/s)
    checkSiteRows(table,name)
    assert.match(html,/Blank cells indicate unconfirmed requirements/)
    assert.doesNotMatch(html,/\d+ (?:kVA|kW|V|A|HP|bar|psi)\b/)
  }
})

test('Floor & Foundation keeps all four unconfirmed requirements blank for each base model',()=>{
  for(const [config,name] of siteModels){
    for(const market of ['US','JP']){
      const html=layoutHTML({...config,market})
      assert.match(html,/Site utilities.*Floor &amp; Foundation.*fit-sheet/s)
      const section=html.match(/<div data-foundation>([\s\S]+?)<\/details>/)[1]
      const units=market==='US'?['lb','lb/ft²','in']:['kg','kg/m²','mm']
      assert.deepEqual([...section.matchAll(/<th scope="col">([^<]+)/g)].map(m=>m[1]),
        ['Model','Weight','Floor capacity','Flatness','Fixing method'])
      assert.deepEqual([...section.matchAll(/<span>([^<]+)<\/span>/g)].map(m=>m[1]),units)
      checkSiteRows(section,name)
      assert.match(section,/Blank cells indicate unconfirmed requirements/)
      assert.doesNotMatch(section,/full configuration/)
    }
  }
})

test('Floor & Foundation keeps optional PLUS separate from base line ratings',()=>{
  const html=layoutHTML({version:'2.2',plan:'Premium',plus:true})
  const section=html.match(/<div data-foundation>([\s\S]+?)<\/details>/)[1]
  checkSiteRows(section,'2.2 Premium')
  assert.match(section,/foundation requirements for the full configuration/)
})

test('Installation Access shows the two clear door dimensions, unloading space, lifting and forklift needs per model',()=>{
  for(const [config,name] of siteModels){
    for(const [market,unit] of [['US','ft'],['JP','m']]){
      const html=layoutHTML({...config,market})
      assert.match(html,/Floor &amp; Foundation.*Installation Access.*<div class="fit-sheet">/s)
      const section=html.match(/<div data-access>([\s\S]+?)<\/details>/)[1]
      assert.match(section,/<th scope="colgroup" colspan="2">Min\. door opening<\/th>/)
      assert.deepEqual([...section.matchAll(/<th scope="col"[^>]*>([^<]+)/g)].map(m=>m[1]),
        ['Model','Unload area','Lifting needs','Forklift specs','Width','Height'])
      assert.deepEqual([...section.matchAll(/<span>([^<]+)<\/span>/g)].map(m=>m[1]),[`L × W (${unit})`,unit,unit])
      checkSiteRows(section,name,5)
      assert.match(section,/Blank cells indicate unconfirmed requirements/)
      assert.doesNotMatch(section,/PLUS|both lines/)
    }
  }
})

test('Installation Access leaves the base model values unchanged with PLUS selected',()=>{
  const html=layoutHTML({version:'3.0',plan:'Basic',plus:true})
  const section=html.match(/<div data-access>([\s\S]+?)<\/details>/)[1]
  checkSiteRows(section,'3.0 Standard',5)
  assert.match(section,/access route for PLUS/)
})

test('Measure selects air units by market and keeps PLUS outside base line requirements',()=>{
  const us=layoutHTML({market:'US',version:'2.2',plan:'Premium',plus:true})
  assert.match(us,/Pressure<span>psi.*Flow<span>ft³\/min/s)
  assert.match(us,/2\.2 Premium \+ PLUS · Per line/)
  assert.match(us,/additional utilities for PLUS/)
  assert.doesNotMatch(us,/138\.66|103\.66|380 V/)
  assert.match(layoutHTML({market:'JP'}),/Pressure<span>bar.*Flow<span>L\/min/s)
})

test('Measure keeps water, power and inlet guidance specific to the selected equipment',()=>{
  for(const plan of ['Basic','Economic','Premium']){
    const html=layoutHTML({version:'3.0',plan})
    assert.match(html,/Dry separation needs no process water.*cooling water and drainage/)
    assert.match(html,/three-phase power.*separate circuit/s)
    assert.match(html,/Compressed air.*pressure, normal and peak flow, and air quality/s)
    assert.doesNotMatch(html,/\bPLUS\b/)
  }
  const html=layoutHTML({mobile:true})
  assert.match(html,/2\.0 Mobile · Per line/)
  assert.match(html,/Confirm water supply and drainage/)
  assert.match(html,/total load for both containers/)
  assert.match(html,/support container houses the compressor/)
  assert.doesNotMatch(html,/no process water|three-phase|dry cold-air unit|\bHP\b|\bkW\b/)
})

test('Mobile uses the deployed envelope for both units and has no confirmed line power',()=>{
  const mobile={mobile:true}
  const size=equipmentSize(mobile)
  assert.deepEqual(footprintValues(size,'m'),[['Length × width','17.8 × 13.1 m'],['Footprint','233.2 m²']])
  assert.deepEqual(footprintValues(size,'ft'),[['Length × width','58.399 × 42.979 ft'],['Footprint','2509.9 ft²']])
  assert.deepEqual(electricalSpec(mobile).metrics,[])
})

test('power comparison leaves unknown kW blank regardless of panel and PLUS ratings',()=>{
  assert.deepEqual(powerKW({version:'2.2',plan:'Premium'}),[['Installed power','103.66'],['Average power','46.07']])
  assert.deepEqual(powerKW({mobile:true}),[])
  for(const plan of ['Premium','Basic','Economic']){
    for(const plus of [false,true])assert.deepEqual(powerKW({version:'3.0',plan,plus}),[])
  }
})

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

test('3D layout keeps the floor datum and station positions when the room or aisle changes', () => {
  for(const [version,plan,cart,outfeed] of [
    ['2.2','Premium',-.757,8.96],['3.0','Premium',-.757,8.96],
    ['3.0','Basic',-3.517,6.2],['3.0','Economic',-3.517,3.035]
  ]){
    const config={...room,version,plan}
    const one=measureLayout(config)
    const two=measureLayout({...config,lines:2,aisle:4,length:12,roomWidth:7})
    near(one.x+1.5,-10)
    near(one.z+1.5,version==='3.0'?-.9575:-.9415)
    assert.deepEqual(one.span,one.envelope)
    assert.deepEqual(two.span,two.required)
    assert.deepEqual(two.stops,one.stops)
    const positions=[[-8.649,2.941],[cart,1.49],[outfeed,-.11]]
    two.stops.forEach(({x,z},i)=>{
      near(x+two.x,positions[i][0])
      near(z+two.z,positions[i][1])
    })
    near(two.required.width-2*two.bay,4)
    assert.equal(two.fits,false)
  }
})

test('factory labels use the current units without scaling the equipment or route', () => {
  const metric=measureLayout({...room,length:30.48,roomWidth:30.48,unit:'m'})
  const imperial=measureLayout({...room,length:30.48,roomWidth:30.48,unit:'ft'})
  assert.deepEqual(metric.labels,['30.48 m','30.48 m','3.5 m'])
  assert.deepEqual(imperial.labels,['100 ft','100 ft','11.483 ft'])
  assert.deepEqual({...imperial,labels:metric.labels},metric)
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

test('Measure exposes only the factory plan and its unit selector', () => {
  const html = layoutHTML(room)
  assert.doesNotMatch(html, /data-mode=|Compare with|40′ HC|53′ trailer/)
  assert.match(html, /data-units/)
  assert.match(html, /data-size="aisle"/)
  for (const mode of ['container','trailer']) {
    assert.throws(() => measureLayout({...room,mode}), /factory layouts/)
  }
})

test('impossible inputs and unsupported comparisons cannot produce a positive result', () => {
  for (const invalid of [{lines: 3}, {length: 0}, {roomWidth: -1}, {length: Infinity},
    {aisle: NaN}, {aisle: '2'}, {mode: 'train'}, {mode: 'constructor'}]) {
    assert.throws(() => measureLayout({...room, ...invalid}))
  }
  assert.doesNotMatch(layoutHTML({plan: '<script>user()</script>'}), /<script>/)
})

test('Measure starts with a 100 ft square in the local units for every market', () => {
  const us = layoutHTML({...room,market:'US'})
  assert.match(us, /<option value="ft" selected>/)
  assert.match(us, /max="1640.42" data-size="length" value="100"/)
  assert.match(us, /data-size="roomWidth" value="100"/)
  assert.match(us, /data-size="aisle" value="11.483"/)
  assert.equal(us.match(/data-unit>ft/g).length,3)
  for(const market of ['UK','EU','JP','AU','CA',null]){
    const metric = layoutHTML({...room,market})
    assert.doesNotMatch(metric, /value="ft" selected/)
    assert.match(metric, /max="500" data-size="length" value="30\.48"/)
    assert.match(metric, /data-size="roomWidth" value="30\.48"/)
    assert.equal(metric.match(/data-unit>m/g).length,3)
  }
})
