import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createIntake30,intakePose} from '../web/intake30.js'

const near=(actual,expected,epsilon=1e-7)=>assert.ok(Math.abs(actual-expected)<epsilon,
  actual+' vs '+expected)
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
function fixture(){
  const line=new T.Group(),box=new T.BoxGeometry(),paint=new T.MeshStandardMaterial()
  const keys='frame utility cabinet deck belts motor drive idler jawP jawN camA camB linkAP linkAN linkBP linkBN travel pick range eyeExit eyeStart xLink yLink nipSeat arm nipRod nipBody'
  const groups=Object.fromEntries(keys.split(' ').map(k=>[k,new T.Mesh(box,paint)]))
  const draw=createIntake30(line,(parent,color,x,y,z,w,h,d)=>{
    const mesh=new T.Mesh(box,paint)
    mesh.position.set(x,y,z)
    mesh.scale.set(w,h,d)
    parent.add(mesh)
    return mesh
  },groups)
  const root=line.children[0],get=s=>root.getObjectByName(s)
  const local=(obj,x,y,z)=>root.worldToLocal(obj.localToWorld(vec(x,y,z)))
  const at=(t,inspect=false,plan='Premium')=>{
    const pose=intakePose(t,0,20,plan)
    draw(true,pose,inspect)
    root.updateMatrixWorld(true)
    return pose
  }
  return {line,groups,draw,root,get,local,at}
}

test('S01 limits are stationary while the stock sensor follows the outside lift',()=>{
  const {get,local,draw}=fixture()
  for(const t of [.65,.68,.71,.5]){
    const p=intakePose(t,0,12)
    draw(true,p)
    near(local(get('SI-01')).y,.060)
    near(local(get('SI-02')).y,.855)
    near(local(get('SI-03')).y,.175+p.lift)
    near(local(get('SI-03')).z,.300)
  }
})

test('S02 STEP support, belt datum, pickup pads, stop eye, range sensor and scan plane',()=>{
  const {groups:g,get,local,at,root,draw}=fixture()
  assert.equal(get('Measurement bay enclosure'),undefined)
  assert.equal(get('Vacuum carriage'),undefined)
  for(const t of [.55,.62,.71,.74,.78,.82,.85,.87,1.17,1.19,1.32,1.66,2,.74]){
    const p=at(t)
    near(local(g.belts,0,.9991).y,1+p.table)
    near(local(g.frame).y,0)
    near(local(g.travel,-1.64094).x,p.cupX)
    const pad=local(get('PATS 120 pickup pads'))
    near(pad.x,p.cupX)
    near(pad.y,1+p.table+p.cupY)
    near(local(g.pick,0,1.20814).y-pad.y,.1485)
    if(t===.74){
      near(pad.y,p.y+.018)
      near(local(g.range,0,1.20814).y-pad.y,.22)
    }
    near(local(g.eyeExit,0,0,.4486).z,.4886)
    near(local(g.eyeStart,0,0,.16155).z,.165)
    near(local(get('Fixed line scanner')).x,-.05)
    assert.equal(get('Line scan fan').visible,p.scan)
    if(t===.87)near(local(get('Frame pressure roller')).y-.042,1.04+p.table,.001)
  }
  at(.55,true)
  for(const obj of [g.frame,g.utility,g.cabinet,get('Lift cable carrier')])assert.equal(obj.visible,false)
  assert.equal(get('S02 screw-driven scissor lift').visible,true)
  for(const plan of ['Basic','Economic','Premium']){
    at(1.5,false,plan)
    assert.equal(g.frame.visible,true)
    assert.equal(get('Premium width sensors').visible,plan==='Premium')
    assert.equal(get('Premium line camera and thickness gauges').visible,plan==='Premium')
  }
  draw(false)
  assert.equal(root.visible,false)
})

test('S02 STEP jaws, crank links and nip clevis stay pinned through the stroke',()=>{
  const {groups:g,local,at}=fixture()
  for(const t of [.86,.864,.87,1,1.025,1.05,1.085,1.27,1.3,1.32,2,.5]){
    const p=at(t)
    for(const [id,x] of [['A',-.19],['B',.7]])for(const s of [-1,1]){
      const side=s===1?'P':'N',link=g['link'+id+side],jaw=g['jaw'+side]
      const inner=[x-s*Math.SQRT2*.05,.9091,s*Math.SQRT2*.05]
      const outer=[x,.9091,s*Math.SQRT2*.4]
      near(local(link,...inner).distanceTo(local(g['cam'+id],...inner)),0)
      near(local(link,...outer).distanceTo(local(jaw,...outer)),0)
      if(p.guide===1)near(Math.abs(local(jaw,x,.998,s*.62669).z)-.025,.4975)
    }
    const pin=[-.71808,.99662,.7],pivot=[-.928,.9051,.7]
    near(local(g.nipRod,...pin).distanceTo(local(g.arm,...pin)),0)
    near(local(g.nipBody,...pivot).distanceTo(local(g.nipSeat,...pivot)),0)
  }
})

test('STEP link instances follow both moving cable carrier ends on seek',()=>{
  const {get,at}=fixture()
  const anchor=(name,xyz)=>{
    const chain=get(name),m=new T.Matrix4()
    chain.getMatrixAt(chain.count-1,m)
    return vec(...xyz).applyMatrix4(m)
  }
  for(const t of [.55,.57,.6,.75,.82,.85,.89,1.32,.58,.75]){
    const p=at(t)
    const x=anchor('Pickup cable carrier',[-.3216,1.1746,-.7505])
    const y=anchor('Lift cable carrier',[1.2875,1.2497,-.7085])
    near(x.x,-1.06767+p.cupX+1.64094,.00001)
    near(x.y,1.2746,.00001)
    near(y.x,1.1375,.00001)
    near(y.y,.84861+.0009+p.table,.00001)
  }
})

test('S02 internal lift mounts to the actual crossmembers without stretching the arms or drive',()=>{
  const {get,at,local}=fixture()
  const lift=get('S02 screw-driven scissor lift'),arm=get('Operator rising arm')
  const shoe=get('Driven crosshead'),top=get('Upper slides'),motor=get('1.5 kW servo motor')
  const length=Math.hypot(1.94,.773-.65925)
  for(const t of [.5,.52,.55,.6,.71,1.17,1.24,1.32,.52]){
    const p=at(t)
    const bounds=new T.Box3().setFromObject(lift)
    near(bounds.min.y,.5311)
    near(bounds.max.y,.836+p.table)
    near(local(arm,length).x,local(shoe).x)
    near(local(arm,length).y,local(top).y)
    near(local(arm).distanceTo(local(arm,length)),length)
    near(local(motor).y,local(shoe).y)
    near(local(motor,0,.1).y-local(motor).y,.1)
    near(.97-local(shoe).x,get('Lead screw').rotation.x*.018/(2*Math.PI))
  }
})
