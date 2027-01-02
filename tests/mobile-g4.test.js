import {frameHeight,index,indexPlan,liftPosition} from '../web/mobile/infeed-position.js'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {cycleState,progressAt,nextAction,starts} from '../web/mobile/cycle.js'
import {poseAt,bindMotion} from '../web/mobile/motion.js'
import {exchange,infeedAt} from '../web/mobile/platform.js'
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
 const lift=pick('Intake','lift'),gate=pick('Intake','gate')
 const y=(m,i)=>m.geometry.attributes.position.getY(i)
 const dy=(m,i)=>m.geometry.morphAttributes.position[0].getY(i)-y(m,i)
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6)
 run(1.17)
 near(lift.morphTargetInfluences[0],1)
 for(const [mesh,rods,stroke] of [[lift,[[2672,3316],[6002,6653],[9310,9960],[12609,13263]],.015],
                                  [gate,[[2194,2450],[4625,4881]],.030]]){
   for(const [start,end] of rods){
     near(dy(mesh,start-1),0)
     const top=Math.max(...Array.from({length:end-start},(_,j)=>y(mesh,start+j)))
     near(top,mesh===lift?1.304:1.316)
     for(let i=start;i<end;i++)near(dy(mesh,i),-stroke)
   }
 }
 run(1.31)
 for(const sign of ['+','-']){
   const jaw=pick('Intake','center'+sign),v=jaw.geometry.attributes.position
   let face=Infinity
   // The bottom vertices of the pad sit just below the raised frame.
   // Clip triangle edges at the frame underside before checking contact.
   const idx=jaw.geometry.index.array,base=1.2909+poseAt(1.31).panelRise
   for(let t=0;t<idx.length;t+=3)for(let k=0;k<3;k++){
     const a=idx[t+k],b=idx[t+(k+1)%3]
     const ya=v.getY(a),yb=v.getY(b),za=v.getZ(a)+jaw.position.z
     if(ya>=base)face=Math.min(face,Math.abs(za))
     if(ya<base&&yb>=base)face=Math.min(face,Math.abs(za+(v.getZ(b)-v.getZ(a))*(base-ya)/(yb-ya)))
   }
   assert.ok(Math.abs(face-.499)<.0001)
 }
 near(gate.morphTargetInfluences[0],0)
 near(lift.morphTargetInfluences[0],0)
 run(1.40)
 assert.ok(pick('Intake','topProbe').position.y===0)
 assert.equal(pick('Intake','gate').morphTargetInfluences[0],1)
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
 for(let t=0;t<starts[7]*100;t+=3){
   const p=progressAt(t/100),s=exchange(p)
   if(s.visible)assert.equal(s.rise,0)
   assert.ok(s.rise>=0&&s.rise+.153<=1.1)
   assert.ok(Number.isFinite(poseAt(p).x))
 }
})

test('S01 AGV sets down the complete load before fork withdrawal, lift and pusher motion',()=>{
 const at=t=>infeedAt(progressAt(t))
 const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8)
 let last=-3
 for(let tick=0;tick<=1150;tick++){
   const p=progressAt(tick/100),s=infeedAt(p)
   assert.equal(s.rise,0)
   assert.equal(poseAt(p).down,0)
   assert.equal(poseAt(p).push,0)
   assert.ok(s.z>=last&&s.z<=0)
   last=s.z
   if(p<.06)close(s.carried,.065)
   if(p<=.065)close(s.forkTop,.4729+s.carried)
   if(p<=.068)close(s.vehicleZ,s.z-.69)
   if(p>=.068){
     close(s.forkTop,.4529)
     close(s.carried,0)
     close(s.z,0)
   }
 }
 close(at(0).z,-3)
 close(at(4.6).z,0)
 assert.ok(at(8.15).vehicleZ+1.192<-.6)
 assert.equal(at(10.25).visible,false)
 assert.equal(cycleState(progressAt(10.25)).id,'S01-03')
 for(const t of [12.80,13.20,13.33]){
   close(at(t).rise,.620)
   assert.equal(poseAt(progressAt(t)).down,0)
 }
 assert.equal(cycleState(progressAt(12.8)).id,'S01-05')
 assert.equal(nextAction(11.5),12.8)
 assert.ok(poseAt(progressAt(13.8)).down>0)
 assert.deepEqual(at(0),infeedAt(0))
})

test('S01 lift uses constant speed on panel one, measured pitch for re-index and I052 for the final datum',()=>{
 const at=t=>infeedAt(progressAt(t)).rise
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b)
 for(let i=0;i<=130;i++)near(at(11.5+i/100),.620*i/130)
 for(const t of [12.8,13.33,14.14,17.9,18.23])near(at(t),.620)
 for(const t of [20,27,35.71,36.37,36.38])near(at(t),.570)
 const phase=t=>cycleState(progressAt(t)).parallel.join(' ')
 assert.match(phase(36.37),/Wait for new S02/)
 assert.match(phase(36.38),/Fast lift/)
 assert.equal(nextAction(36.97),37.14)
 assert.match(phase(37.14),/Slow approach/)
 assert.equal(nextAction(37.14),37.64)
 assert.match(phase(37.64),/Lift stopped/)
 near(at(37.14)-at(36.38),.076)
 near(at(37.64)-at(37.14),.010)
 near(at(37.64)-at(12.8),frameHeight)
 const thinner=indexPlan(.028),early=indexPlan(.036,.060)
 assert.ok(thinner.slowAt<index.slowAt)
 near(liftPosition(2.2,thinner),liftPosition(2.2))
 near(liftPosition(2.2,early),.630)
 assert.equal(indexPlan(null).fastDistance,0)
})
test('S01 holds the lowered head before belt-ready advance and raises it before full retraction',()=>{
 const check=poseAt(progressAt(nextAction(13.33)))
 assert.equal(check.down,1)
 assert.equal(check.push,0)
 for(const t of [.30,.40,.5,.84,.85])assert.equal(poseAt(t).down,1)
 assert.equal(poseAt(.5).push,1)
 assert.equal(Math.round(poseAt(.88).push*350),320)
 assert.equal(poseAt(.91).down,0)
 assert.equal(poseAt(.96).push,0)
})

test('S01 final panel reaches the same datum, then the empty pallet returns without a new lift',()=>{
 const last=p=>infeedAt(p,true)
 for(let i=0;i<=2000;i++){
   const p=i/1000
   assert.ok(last(p).rise>=0&&last(p).rise<=.800001)
   if(p>=.20&&p<=.99)assert.ok(Math.abs(last(p).rise-.800)<1e-9)
   if(p>=1.2)assert.equal(last(p).rise,0)
 }
 assert.match(cycleState(.99,true).title,/empty pallet/)
 assert.match(cycleState(1.1,true).parallel.join(' '),/Lower empty/)
 assert.match(cycleState(2.01,true).parallel.join(' '),/Await AGV/)
 assert.doesNotMatch(cycleState(2.01,true).parallel.join(' '),/Fast lift/)
})

test('G4 LK and CL share a measurement point between jaws with calibration tooling removed',()=>{
 const raw=gunzipSync(readFileSync('web/static/mobile-dc10.gz'))
 const {Intake}=unpack(Uint8Array.from(raw).buffer)
 const g=Intake.children.find(m=>m.userData.ids?.includes(422)).geometry
 const p=g.attributes.position,used=new Set(g.index.array)
 const x=(-8.8605-7.8605)/2,z=.3542
 const bounds=(a,b,axis)=>{
   const values=[]
   for(let i=a;i<b;i++)if(used.has(i))values.push(p.array[3*i+axis])
   return [Math.min(...values),Math.max(...values)]
 }
 for(const [a,b] of [[14872,18411],[18689,19365]]){
   for(const [axis,point] of [[0,x],[2,z]]){
     const [lo,hi]=bounds(a,b,axis)
     assert.ok(lo<point&&hi>point)
     if(a===14872)assert.ok(Math.abs((lo+hi)/2-point)<.00005)
   }
 }
 for(const i of used)assert.ok(i<19699||i>=20641)
 assert.ok(bounds(18689,19365,1)[0]>1.33805)
 assert.ok(bounds(14872,18411,1)[1]<1.2909)
 assert.ok(Math.abs(x-poseAt(1.37).x)<.792 && z<.4765)
 // The next row (I474) remains on its original load-cell mount.
 assert.ok(Math.abs(bounds(20750,21578,0)[0]+7.7625)<.00005)
})
