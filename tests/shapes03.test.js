import test from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {junctionPose} from '../web/junction30.js'
import {bindJunctionShapes} from '../web/shapes03.js'

const [grid,,,,batches]=JSON.parse(gunzipSync(readFileSync(new URL('../web/static/line.gz',import.meta.url))))
const near=(actual,target,e=1e-7)=>assert.ok(Math.abs(actual-target)<e,actual+' vs '+target)
const vec=(...p)=>new T.Vector3(...p)
function fixture(){
  const line=new T.Group(),unit=new T.BoxGeometry(),paint=new T.MeshStandardMaterial()
  const keys='turnA turnB linkPA linkNA linkPB linkNB jawP jawN support stop raising belts bridge cross screw head knife tray trayHome trayEnd chainX chainY chainZ'
  const g=Object.fromEntries(keys.split(' ').map(k=>[k,new T.Mesh(unit,paint)]))
  line.position.set(-3.84,0,-.11)
  line.add(...Object.values(g))
  const geometry=[]
  for(const id of [22,23,24,25,27,28,35])geometry[id]={obj:new T.Object3D(),pivot:vec(-.4,.81,-.14)}
  const update=bindJunctionShapes(line,g,geometry,(parent,color,x,y,z,w,h,d)=>{
    const m=new T.Mesh(unit,paint)
    m.position.set(x,y,z)
    m.scale.set(w,h,d)
    parent.add(m)
    return m
  })
  function at(t){
    const pose=junctionPose(t??0)
    for(const [k,{obj,pivot}] of Object.entries(geometry)){
      const samples=batches[k][1],i=samples.findIndex(([frame])=>frame>pose.frame)
      const a=samples[i-1],b=samples[i]
      const f=(pose.frame-a[0])/(b[0]-a[0])
      const tr=row=>vec(...row.slice(1,4)).divideScalar(grid)
      const q=row=>new T.Quaternion(...row.slice(4).map(v=>v/1000)).normalize()
      obj.position.copy(tr(a)).lerp(tr(b),f).add(pivot)
      obj.position.x+=k==='22'||k==='35'?pose.headDX:pose.baseDX
      obj.quaternion.copy(q(a)).slerp(q(b),f)
    }
    update(t==null?null:pose)
    line.updateMatrixWorld(true)
    return pose
  }
  return {g,at,line}
}

test('S03 blade and spindle follow the box during lift and return, without drift on seek',()=>{
  const {g,at}=fixture()
  for(const t of [.42,.47,.5,.55,.57,.62,.65,.5,.62]){
    const {box}=at(t)
    const point=g.head.localToWorld(vec(-.65,1.1865,-.4095))
    near(point.x,box.x)
    near(point.z,box.z,.0014)
    near(point.y,box.y-.023,.002)
    near(g.screw.localToWorld(vec(-.68,1.55,-.4095))
      .distanceTo(g.head.localToWorld(vec(-.68,1.55,-.4095))),0)
    near(g.bridge.position.x,g.head.position.x)
    near(g.cross.position.z,g.head.position.z)
    near(g.cross.position.y,0)
    const stroke=g.knife.position.x-g.head.position.x
    if(t<=.57)near(stroke,t===.42?0:.16)
    else assert.ok(stroke>.13&&stroke<=.16)
  }
  at(null)
  near(g.head.position.x,0)
  near(g.head.position.y,.012)
  near(g.head.position.z,.5595)
})

test('S03 centering links remain pinned and the raised support reaches the panel bottom',()=>{
  const {g,at}=fixture()
  for(const t of [.02,.13,.14,.15,.16,.19,.35,.55,.66,.69,.72,.81]){
    at(t)
    for(const [id,x] of [['A',-.2705],['B',.7295]])for(const s of [1,-1]){
      const side=s===1?'P':'N',link=g['link'+side+id],jaw=g['jaw'+side]
      const pin=vec(x-s*.05361,.927,s*.03676)
      const end=vec(x+.0005,.927,s===1?.29618:-.29639)
      near(link.localToWorld(pin.clone()).distanceTo(g['turn'+id].localToWorld(pin)),0)
      near(link.localToWorld(end.clone()).distanceTo(jaw.localToWorld(end)),0)
      if(t===.35){
        near(.57318-Math.abs(jaw.position.z),.4975,.00002)
        near(g.support.position.y+.9785,1)
      }
    }
  }
})

test('S03 sensors remain at the stroke limits and three cable chains retain all links',()=>{
  const {g,line,at}=fixture()
  for(const t of [.01,.07,.2,.42,.61,.89,.925,.935,.955,.975,1]){
    const p=at(t)
    near(g.tray.position.z,-p.travel)
    near(g.trayHome.position.x-.7353764,-.8320004)
    near(g.trayEnd.position.x-.8310224,-.8320004)
    near(g.trayHome.position.z+.206,.15)
    near(g.trayEnd.position.z-.306,-.25)
    const m=new T.Matrix4()
    const {x,y,z}=g.head.position
    for(const [name,n,reference,tip] of [
      ['Longitudinal',51,vec(-.07259,1.7055,-.7),vec(-.88884+x,1.8855,-.7)],
      ['Transverse',31,vec(-1.08,1.4275,.20191),vec(-1.08+x,1.57816,-.1785+z)],
      ['Vertical',28,vec(-.6175,1.808,-.2887),vec(-.46134+x,1.42763+y,-.2887+z)]
    ]){
      const chain=line.getObjectByName(name+' cable carrier')
      assert.equal(chain.count,n)
      for(let i=0;i<n;i++){
        chain.getMatrixAt(i,m)
        near(m.determinant(),1,.000001)
      }
      near(reference.applyMatrix4(m).add(chain.position).distanceTo(tip),0,.000001)
    }
  }
})
