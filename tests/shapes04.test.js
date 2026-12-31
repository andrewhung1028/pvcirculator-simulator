import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import * as T from 'three'
import {componentSurfaces} from '../web/components30.js'
import {framePose,createFrame30} from '../web/frame30.js'
import {modelFor} from '../web/models.js'
import {available,projectX} from '../web/process.js'
import {route30,replacedSurface} from '../web/route30.js'
import {referenceLength} from '../web/timing.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b)
const ends=[[-1,'A'],[1,'B']],sides=[[-1,'N'],[1,'P']]

test('3.0 Standard bypasses the box station and grips the four rails at the shifted S04 datum',()=>{
  const model=modelFor({version:'3.0',plan:'Basic'})
  assert.equal(model.label,'Standard')
  assert.equal(available(2,model.plan),false)
  for(let id=22;id<=74;id++)assert.ok(replacedSurface(id,model.plan))
  const route=time=>route30({...model,lengthMm:referenceLength},[time],{time,index:0,size:20})
  const {groups,setDetail}=componentSurfaces(gunzipSync(readFileSync(new URL('../web/static/components.gz',import.meta.url))))
  const bay=new T.Group(),g=groups.frame
  const update=createFrame30(bay,()=>assert.fail('unexpected demo geometry'),g)
  const offset=projectX(0,model.plan),cx=-3.67,cz=-.11
  bay.position.x=offset
  const arrival=route(2-1e-9)
  near(arrival.intake.x,cx)
  near(arrival.intake.y,1)
  near(route(3).removal.x+offset,cx)
  near(g.base.parent.getWorldPosition(new T.Vector3()).x,cx)
  // Cast from the rail centre toward each working face on the packed
  // surfaces. The bevel on one diagonal recedes by less than 0.1 mm.
  function contact(mesh,x,y,z,dx,dz,expected){
    const ray=new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(dx,0,dz),0,.1)
    const hit=ray.intersectObject(mesh,false)[0]
    assert.ok(hit&&Math.abs(hit.distance-expected)<.0001,mesh.name+' at '+hit?.distance+' vs '+expected)
  }
  setDetail('frame')
  for(const u of [.242,.249,.255,.303,.33,.393,.413,.43,.485,.52]){
    const {junction,removal:p}=route(3+u)
    assert.equal(junction,null)
    update(true,p)
    bay.updateMatrixWorld(true)
    assert.ok(g.base.parent.visible)
    assert.ok(p.halfContact)
    assert.equal(p.reedOn,u<.255)
    assert.equal(p.halfOpen,u>=.255)
    assert.equal(p.clamped,u>=.33)
    if(u<=.255)near(p.rotate,0)
    if(u>=.303)near(p.rotate,1)
    for(const [a,A] of ends)for(const [b,B] of sides){
      const rail=p.rails[b>0?2:3],end=p.rails[a>0?1:0]
      if(u<=.393)near(end.x+offset,cx+a*.803)
      if(u<=.43)near(rail.z,cz+b*.488)
      if(u>=.43)near(end.x+offset,cx+a*.895)
      if(u>=.52)near(rail.z,cz+b*.642)
      contact(g['tip'+B],cx+a*.487,1.12,rail.z,0,-b,.0095)
      if(u>=.255)contact(g['side'+B],cx+a*.575,1.12,rail.z,0,-b,.0095)
      if(u>=.303)contact(g['clamp'+A+B],cx+a*.5285,rail.y,rail.z,0,b,u===.303?.0395:.0095)
      if(u>=.393){
        contact(g['short'+A],end.x+offset,1.12,cz+b*.3935,-a,0,.012)
        contact(g['catch'+A],end.x+offset,end.y,cz+b*.3935,a,0,.012)
      }
    }
  }
  update(false)
  assert.equal(g.base.parent.visible,false)
})

function station(){
  const line=new T.Group(),groups={}
  // The STEP loader supplies untransformed meshes in station coordinates.
  // Use probe points on the working faces, without shipping any CAD here.
  const names=['base','upper','lift','obstacle','beamLensN','entry','gaugeB','beamP','beamN','chain04']
  for(const [,a] of ends){
    for(const k of ['cam','seat','short','catch','screw'])names.push(k+a)
    for(const [,b] of sides){
      for(const k of ['link','jaw','clamp'])names.push(k+a+b)
    }
  }
  for(const [,b] of sides)for(const k of ['clampEye','tip','side'])names.push(k+b)
  for(const name of names)groups[name]=new T.Mesh()
  const update=createFrame30(line,()=>assert.fail('duplicate demo geometry'),groups)
  const root=line.children[0],marks=root.getObjectByName('Frame removal contacts and indicators')
  function pose(t,mm){
    const p=framePose(t,mm)
    update(true,p)
    return p
  }
  function at(name,x,y,z){
    return groups[name].localToWorld(new T.Vector3(x,y,z)).sub(root.position)
  }
  function lit(hex){
    const color=new T.Color()
    let n=0
    for(let i=0;i<marks.count;i++){
      marks.getColorAt(i,color)
      if(color.getHex()===hex)n++
    }
    return n
  }
  return {root,groups,update,pose,at,lit}
}

test('The four STEP cable carriers bridge their fixed and moving mounts at every screw position',()=>{
  const {root,pose}=station()
  const batch=root.getObjectByName('Frame screw cable carriers')
  assert.equal(batch.count,104)
  const position=(chain,i,d)=>{
    const m=new T.Matrix4()
    batch.getMatrixAt(4*i+chain,m)
    return new T.Vector3(-.679804+d,1.3485,-.1695).applyMatrix4(m)
  }
  for(const t of [-1,-.75,-.45,-1]){
    const p=pose(t,2300)
    for(let j=0;j<4;j++){
      const first=position(j,0,0),last=position(j,25,.03)
      near(Math.abs(first.x),.949804)
      near(first.y,1.3365)
      near(Math.abs(last.x),.693+p.seat)
      near(last.y,1.5365)
      for(let i=1;i<26;i++)assert.ok(position(j,i-1,.03).distanceTo(position(j,i,0))<.00065)
    }
  }
})

test('STEP S04 lifts from the same pass line and maintains both pins of each centering arm',()=>{
  const {pose,at}=station()
  for(const t of [-1,-.45,0,.06,.075,.09,.125,.14,.21,.52,.61]){
    const p=pose(t,2250)
    near(at('lift',0,1.007,0).y,p.y)
    if(p.lift===1)near(at('upper',0,1.1095,0).y,p.y+.018)
    for(const [a,A] of ends){
      near(at('seat'+A,a*1.11,0,0).x,a*(1.11+p.seat))
      let closest=Infinity
      for(const [b,B] of sides){
        const pin=b*.065/Math.SQRT2,gap=b*(a===b?.53281:.53460)
        const axle=[a*.5455-pin,.92,pin],roller=[a*.555,.92,gap]
        near(at('cam'+A,...axle).distanceTo(at('link'+A+B,...axle)),0)
        near(at('jaw'+A+B,...roller).distanceTo(at('link'+A+B,...roller)),0)
        const wall=b*at('jaw'+A+B,a*.502,1.01,gap+b*.061).z-.025
        assert.ok(wall>=.4975-1e-7)
        closest=Math.min(closest,wall)
      }
      if(p.guide===1)near(closest,.4975)
    }
  }
})

test('STEP S04 sensing tips, rotary clamps, and blade faces stay with the correct rail',()=>{
  const {pose,at,lit}=station()
  for(const t of [.21,.232,.242,.249,.255,.27,.303,.32,.33,.365,.393,.413,.43,.485,.52,.68,.85,.86]){
    const p=pose(t)
    near(lit(0x70dd65),p.reedOn?6:0)
    near(lit(0x00d9d3),p.halfOpen?6:0)
    near(lit(0x7be871),p.clamped?4:0)
    for(const [b,B] of sides){
      const rail=p.rails[b>0?2:3],wall=b*(rail.z+.11)-.0095
      const tip=at('tip'+B,.487,1.114,b*.447)
      const blade=at('side'+B,.575,1.11,b*.432)
      if(p.halfContact)near(b*tip.z,wall)
      else assert.ok(b*tip.z<wall)
      if(p.halfOpen)near(b*blade.z,wall)
      assert.ok(blade.y<rail.y&&blade.y>p.y+.018)
      for(const [a,A] of ends){
        const jaw=at('clamp'+A+B,a*.5285,1.1115,b*.435)
        if(t<=.265)near(jaw.y,1.219)
        if(p.rotate===1)near(jaw.y,1.117)
        if(p.clamped)near(b*jaw.z,wall+.019)
        const end=a*(p.rails[a>0?1:0].x+.91)
        const edge=at('short'+A,a*.755,1.11,b*.362)
        near(edge.y,blade.y)
        if(p.shortContact)near(a*edge.x,end-.012)
        if(p.grip===1)near(a*at('catch'+A,a*.7655,1.128,b*.3935).x,end+.012)
      }
    }
  }
})

test('STEP S04 sensors follow their targets, including the reversed jam sensor and paired receiver',()=>{
  const {root,pose,at,groups,update}=station()
  pose(0)
  near(at('entry',-1.4756,1.236,.51265).x,-1.3856)
  near(at('gaugeB',.8002,1.208,.145).x,.8032)
  near(at('beamLensN',1.4733,1.04835,-.5809).z,-.6419)
  near(at('beamLensN',1.4798,1.0725,-.5809).x,1.4668)
  near(at('beamP',1.4668,1.0725,.5809).y,1.0605)
  const receiver=root.children.find(o=>o!==groups.obstacle&&o.geometry===groups.obstacle.geometry)
  near(receiver.localToWorld(new T.Vector3(0,1.0246,.59)).z-root.position.z,-.59)
  const count=root.children.length
  for(const t of [.255,.52,.86,1,.255]){
    const p=pose(t)
    for(const [b,B] of sides){
      const eye=at('clampEye'+B,b*.4884,1.229,b*.317)
      near(eye.x,b*.5285)
      near(eye.z,b*(.317+p.sideTravel))
      near(eye.y,1.3045)
    }
    assert.equal(count,root.children.length)
    assert.ok(root.visible)
  }
  update(false)
  assert.equal(root.visible,false)
})
