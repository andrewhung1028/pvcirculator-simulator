import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {cycleState,progressAt,nextAction,starts} from '../web/mobile/cycle.js'
import {poseAt,bindMotion} from '../web/mobile/motion.js'
import {exchange} from '../web/mobile/platform.js'
import {unpack} from '../web/mobile/dc04.js'

test('G4 step control reaches all 63 main steps, including concurrent measurements',()=>{
  const expected=new Set(),seen=new Set()
  for(const [i,last] of [9,18,8,8,8,6,5].entries()){
    for(let j=i?1:0;j<=last;j++)expected.add('S0'+(i+1)+'-'+String(j).padStart(2,'0'))
  }
  for(let t=0;t<starts[7];){
    const {id,parallel}=cycleState(progressAt(t))
    for(const match of [id,...parallel].join(' ').matchAll(/S\d\d-\d\d/g))seen.add(match[0])
    const next=nextAction(t)
    assert.ok(next>t && next<=starts[7])
    t=next
  }
  assert.deepEqual(seen,expected)
  assert.deepEqual(cycleState(7).active,[])
  assert.equal(nextAction(starts[7]),0)
})
test('G4 CAD changes and mechanical order remain reversible',()=>{
 const raw=gunzipSync(readFileSync('web/static/mobile-dc10.gz'))
 const layers=unpack(Uint8Array.from(raw).buffer)
 const animate=bindMotion(layers)
 const run=p=>animate(p,poseAt(p))
 const count=g=>g.children.reduce((a,m)=>a+m.userData.parts,0)
 assert.equal(count(layers.Cart),60)
 for(const layer of [layers.Milling,layers.second]){
   const sprocket=layer.children.find(m=>m.userData.ids?.includes(98))
   sprocket.geometry.computeBoundingBox()
   assert.ok(Math.abs(sprocket.geometry.boundingBox.min.x+1.848)<.0001)
   assert.equal(count({children:layer.children.filter(m=>m.userData.unit==='Mill chain guide')}),10)
 }
 const q=layers.Q03.children.find(m=>m.userData.ids.includes(18))
 q.geometry.computeBoundingBox()
 assert.ok(Math.abs(q.geometry.boundingBox.min.x-2.682)<.0001)
 const pick=(group,role)=>layers[group].children.find(m=>m.userData.role===role)
 run(1.40)
 assert.ok(pick('Intake','topProbe').position.y===0)
 assert.equal(pick('Intake','gate').position.y,-.06)
 run(1.54)
 assert.ok(pick('Intake','topProbe').position.y<0 && pick('Intake','bottomProbe').position.y>0)
 run(2.21)
 assert.equal(pick('Deframe','gate').position.y,-.06)
 assert.equal(pick('Deframe','clamp').position.y,0)
 assert.ok(poseAt(2.59).grip>0)
 assert.ok(poseAt(2.64).grip===0 && poseAt(2.64).rails.every(r=>r.drop===0))
 for(const r of poseAt(3).rails)assert.ok(r.z< -1.249 && r.z> -2.749 && Math.abs(r.drop+1.195)<1e-6)
 for(const p of [4.5,4.82,4.6,5.4,5.9,4.5]){
   run(p)
   const x=[0,1,2,3].map(i=>pick('Exit',String(i)).position.x)
   assert.equal(x[0],x[2]);assert.equal(x[1],x[3]);assert.ok(!x[0]||!x[1])
 }
})
test('G4 upstream reservation, paused inspection and low-level transfer',()=>{
 assert.ok(cycleState(4.26).active.includes(6))
 assert.deepEqual(cycleState(4.65).active,[4,5,6])
 assert.ok(cycleState(4.76).parallel.some(s=>s.includes('Q05 paused')))
 assert.ok(cycleState(5.1).parallel.some(s=>s.includes('Q05 scanning')))
 assert.equal(poseAt(4.76).brushLift,1)
 assert.equal(poseAt(5.95).nip,0)
 assert.equal(exchange(6).rise,exchange(6.20).rise)
 assert.ok(Math.abs(exchange(6.30).rise-exchange(6).rise+.0032)<1e-8)
 for(let t=0;t<20510;t+=3){
   const p=progressAt(t/100),s=exchange(p)
   if(s.visible)assert.equal(s.rise,0)
   assert.ok(s.rise>=0&&s.rise+.153<=1.1)
   assert.ok(Number.isFinite(poseAt(p).x))
 }
})
