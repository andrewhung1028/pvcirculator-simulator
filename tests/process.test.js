import {test} from 'node:test'
import assert from 'node:assert/strict'
import {phase,advance,stops,displayPosition,seek,projectX} from '../web/process.js'
import {plans} from '../web/layout.js'
test('Six production hotspots align with start/resume phases. PLUS is a separate option.',()=>{
  stops.slice(0,6).forEach((s,i)=>assert.equal(phase(s.at),i))
  assert.equal(stops.length,7)
})
test('The displayed footprint and animation use the same removed lengths and timing',()=>{
  for(const plan of ['Premium','Basic','Economic']){
    const length=projectX(10.1,plan)-projectX(-10,plan)
    assert.ok(Math.abs(length-plans[plan].length)<.001)
    for(let pos=0;pos<=displayPosition(7,plan);pos+=.25){
      assert.equal(displayPosition(seek(pos,plan),plan),pos)
    }
    let t=0,run=true,completed=0
    for(let i=0;i<700&&run;i++){
      const a=advance(t,.015,plan,false)
      t=a.time;run=a.run;completed+=a.completed
      if(plan!=='Premium')assert.equal(t>=2&&t<3,false)
      if(plan==='Economic')assert.equal(t>=5&&t<6,false)
    }
    assert.equal(t,7);assert.equal(completed,1)
    assert.equal(advance(6.99,.02,plan,true).run,true)
  }
})
