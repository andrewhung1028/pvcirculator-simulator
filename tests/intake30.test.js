import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {intakePose,createIntake30,scanLineX,firstScanMm} from '../web/intake30.js'
import {palletView,advanceInfeed} from '../web/infeed.js'

const near=(a,b,eps=1e-8)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b)
test('3.0 searches with the inside table before raising the outside pallet',()=>{
  for(const size of [1,5,19,20]){
    let last=0
    for(let i=0;i<size;i++){
      const at=t=>intakePose(t,i,size)
      near(at(.5).lift,last)
      near(at(.5).table,0)
      assert.ok(at(.55).table>at(.65).table)
      near(at(.65).lift,last)
      if(at(.71).lift>last)near(at(.65).table,0)
      const pick=at(.74)
      near(pick.y+.018,1+pick.table+pick.cupY)
      near(at(.85).cupX-pick.cupX,.7)
      assert.ok(at(.92).x-.815>-8)
      last=at(2).lift
    }
    near(last,0)
  }
})

test('vacuum tracks the same spot and the trailing edge clears the stack',()=>{
  for(const size of [1,20]){
    const at=t=>intakePose(t,0,size)
    for(let k=740;k<850;k++){
      const p=at(k/1000)
      assert.ok(p.vacuum&&!p.nip)
      const c=Math.cos(p.tilt),s=Math.sin(p.tilt)
      near(p.x+.631*c-.018*s,-6.57+p.cupX)
      near(p.y+.631*s+.018*c,1+p.table+p.cupY,.00003)
      assert.ok(p.y-.815*s>=at(.74).y-1e-9)
    }
    assert.equal(at(.851).vacuum,false)
    near(at(.87).nip,1)
    assert.ok(at(.90).x>at(.87).x)
  }
})

test('SM-06 initiates centering while moving, SM-07 stops, then weigh and scan by model',()=>{
  for(const model of ['Premium','Basic','Economic']){
    const at=t=>intakePose(t,0,20,model)
    const premium=model==='Premium'
    assert.deepEqual(at(.98).eyes,[false,false])
    assert.deepEqual(at(1).eyes,[true,false])
    assert.ok(at(1.09).guide===1&&at(1.09).nip===0)
    assert.deepEqual(at(1.17).eyes,[true,true])
    near(at(1.17).x,at(1.32).x)
    near(at(1.26).table,0)
    near(at(1.32).guide,0)
    assert.ok(at(1.32).weigh)
    assert.equal(at(1.1).scan,premium)
    assert.equal(at(1.51).measure,premium)
    assert.equal(at(1.71).probe,premium?1:0)
    near(at(1.82).probe,0)
    const send=premium?1.82:1.42
    near(at(send).x,at(1.32).x)
    assert.ok(at(send+.05).x>at(send).x)
    near(at(2).x,premium?-3.84:-3.67)
    near(at(2).y,1)
    near(at(2).tilt,0)
    assert.deepEqual(at(2).eyes,[false,false])
  }
})

test('intake geometry hides Premium instruments on shorter lines and clears the roof',()=>{
  const line=new T.Group(),box=new T.BoxGeometry(),paint=new T.MeshStandardMaterial()
  const update=createIntake30(line,(parent,color,x,y,z,w,h,d)=>{
    const mesh=new T.Mesh(box,paint)
    mesh.scale.set(w,h,d)
    mesh.position.set(x,y,z)
    parent.add(mesh)
    return mesh
  })
  const root=line.children[0]
  for(const plan of ['Premium','Basic','Economic','Premium']){
    for(const t of [.5,.55,.74,.78,.85,.87,1.1,1.71,2]){
      update(true,intakePose(t,0,20,plan))
      root.updateMatrixWorld(true)
      const bounds=new T.Box3().setFromObject(root)
      assert.ok(bounds.max.y<2&&bounds.min.y>=-.13)
      assert.equal(root.getObjectByName('Premium width sensors').visible,plan==='Premium')
      assert.equal(root.getObjectByName('Premium line camera and thickness gauges').visible,plan==='Premium')
    }
  }
  const enclosure=root.getObjectByName('Measurement bay enclosure')
  const camera=root.getObjectByName('Premium line camera and thickness gauges')
  const lift=root.getObjectByName('S02 screw-driven scissor lift')
  for(const cutaway of [true,false]){
    update(true,intakePose(.53),cutaway)
    assert.equal(enclosure.visible,!cutaway)
    assert.equal(camera.visible,!cutaway)
    assert.equal(lift.visible,true)
  }
  update(false)
  assert.equal(root.visible,false)
})

test('The 3.0 pallet count and empty-pallet job wait for the trailing edge to clear',()=>{
  const state={version:'3.0',plan:'Premium',time:.875,batch:1,pallet:1,count:0,baseCount:0,run:true,infeedTicks:-1}
  const edge=intakePose(.5,0,1).x+.815
  assert.ok(intakePose(state.time,0,1).x-.815<edge)
  assert.equal(palletView(state).remaining,1)
  advanceInfeed(state,0,state.time)
  assert.equal(state.infeedTicks,-1)
  state.time=.92
  assert.ok(intakePose(state.time,0,1).x-.815>edge)
  assert.equal(palletView(state).remaining,0)
  advanceInfeed(state,0,state.time)
  assert.equal(state.infeedTicks,0)
})

test('S02 first scan covers the junction-box half for every length from 1500 to 2250 mm',()=>{
  near(scanLineX,-.05)
  near(firstScanMm,1241)
  for(let length=1500;length<=2250;length++){
    const at=t=>intakePose(t,0,20,'Premium',length)
    near(at(.5).nose,-1.457)
    near(at(.5).length*1000,length)
    near(at(.74).x+length/2000-.184,-6.57+at(.74).cupX)
    assert.equal(at(.90).scan,false)
    assert.equal(at(.904).scan,true)
    const stopped=at(1.17)
    near(stopped.nose,1.191)
    near(stopped.scannedMm,firstScanMm)
    assert.ok(stopped.scannedMm>=length/2+85)
    assert.equal(stopped.scan,false)
    near(at(1.65).scannedMm,stopped.scannedMm)
    assert.equal(at(1.83).scan,true)
    near(at(2).scannedMm,length)
    assert.equal(at(2).scan,false)
    near(at(2).x,-3.84)
  }
  for(const plan of ['Basic','Economic'])near(intakePose(1.17,0,20,plan).scannedMm,0)
})

test('S02 line camera stays fixed and the recorded area stays with the moving panel',()=>{
  const line=new T.Group(),unit=new T.BoxGeometry()
  const draw=createIntake30(line,(parent,color,x,y,z,w,h,d)=>{
    const part=new T.Mesh(unit,new T.MeshStandardMaterial({color}))
    part.position.set(x,y,z)
    part.scale.set(w,h,d)
    parent.add(part)
    return part
  })
  const world=obj=>obj.getWorldPosition(new T.Vector3())
  const fan=line.getObjectByName('Line scan fan'),field=line.getObjectByName('Captured panel area')
  const spindle=line.getObjectByName('Lead screw')
  const pos=world(fan)
  near(pos.x,-6.62)
  for(const length of [1500,1629,2000,2250]){
    let previous=0
    for(const t of [.5,.55,.71,.9,.92,1,1.17,1.32,1.7,1.82,1.86,1.94,2]){
      const pose=intakePose(t,0,20,'Premium',length)
      draw(true,pose)
      near(world(fan).distanceTo(pos),0)
      near(world(line.getObjectByName('Table saddles')).y,.651+pose.table)
      assert.equal(spindle.rotation.x>0,pose.table>1e-8)
      assert.equal(fan.visible,pose.scan)
      assert.ok(pose.scannedMm+1e-7>=previous)
      previous=pose.scannedMm
      if(t===1.32){
        assert.ok(field.visible)
        near(world(field).x-field.scale.x/2,pos.x)
        near(world(field).x+field.scale.x/2,pose.x+length/2000-.025)
      }
    }
  }
  draw(false)
  assert.equal(line.children[0].visible,false)
})
