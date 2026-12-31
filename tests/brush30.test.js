import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createBrush30,brushCycle} from '../web/brush30.js'
import {projectX} from '../web/process.js'

const near=(a,b,eps=1e-7)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b)
function fixture(){
  const line=new T.Group(),box=new T.BoxGeometry(),coat=new T.MeshStandardMaterial()
  const draw=createBrush30(line,parent=>parent.add(new T.Mesh(box,coat)))
  const get=name=>line.getObjectByName(name)
  return {draw,get,base:line.children[0]}
}
const world=obj=>obj.getWorldPosition(new T.Vector3())

test('S07 first roller holds the brush over the glass for all three layouts',()=>{
  const {draw,get,base}=fixture()
  const head=get('Brush lift'),roller=get('Rotary brush')
  for(const plan of ['Premium','Economic','Basic']){
    const x=projectX(7.0635,plan)
    draw(true,plan,-100)
    const fixed=world(base)
    near(world(head).y,1.1082)
    for(const pos of [-.79,-.6,0,.32,.78999]){
      draw(true,plan,x+pos)
      near(world(base).distanceTo(fixed),0)
      near(world(roller).x,x)
      near(world(roller).z,-.11)
      near(world(roller).y-.05,1.0032)
    }
    draw(true,plan,projectX(663/74,plan),6.9)
    near(world(base).distanceTo(fixed),0)
    near(world(roller).y,1.1082)
  }
  draw(false)
  assert.equal(base.visible,false)
})

test('S07 293 component placements, rim clearance and actuator reach at both end positions',()=>{
  const {draw,base,get}=fixture()
  let n=0,teeth
  base.traverse(m=>{
    if(!m.isInstancedMesh)return
    n+=m.count
    if(m.count===200)teeth=m
  })
  assert.equal(n,293)
  assert.equal(teeth.count,200)
  teeth.geometry.computeBoundingBox()
  const size=teeth.geometry.boundingBox.getSize(new T.Vector3())
  near(size.x,29.95,1e-5)
  near(size.y,4)
  near(size.z,2)
  const comb=get('Four comb sections'),rods=get('Comb actuators')
  const axis=7.0635,clear=6+(2+((axis+.79)*74-577)/12)/48
  for(const seconds of [0,8,10.6,13.6,16.7,19,25.8,12.1]){
    const x=seconds?663/74:axis
    draw(true,'Premium',x,clear+(7-clear)*seconds/25.8)
    const p=brushCycle(seconds)
    near(comb.position.z,p.shift)
    near(comb.position.x,-8*p.engage)
    near(rods.position.x-15.3*rods.scale.x,92.7+5+comb.position.x)
    near(rods.position.z,comb.position.z)
    const m=new T.Matrix4()
    for(let i=0;i<200;i++){
      teeth.getMatrixAt(i,m)
      const c=new T.Vector3().setFromMatrixPosition(m)
      near(c.x+comb.position.x-size.x/2-50,7.75-8*p.engage,1e-5)
      near(c.z,-597+i*6)
    }
  }
})

test('S07 self-cleaning has six passes, each one full turn with no indexing during contact',()=>{
  const stops=[-2.5,-.5,1.5,-1.5,.5,2.5]
  for(let t=0;t<=2580;t++){
    const p=brushCycle(t/100)
    if(p.engage>0){
      near(p.lift,55)
      near(p.shift,stops[p.pass-1])
    }
  }
  for(let i=0;i<6;i++){
    const start=10+i*1.5
    near(brushCycle(start+.3).engage,0)
    near(brushCycle(start+.5).engage,1)
    near(brushCycle(start+1).engage,1)
    near(brushCycle(start+1.2).engage,0)
  }
  near(brushCycle(19.3).shift,0)
  near(brushCycle(25.8).engage,0)
})
