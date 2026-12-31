import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createScissor30} from '../web/scissor30.js'
import {intakePose} from '../web/intake30.js'

function fixture(){
  const root=new T.Group(),cube=new T.BoxGeometry()
  const update=createScissor30(root,(parent,color,x,y,z,w,h,d)=>{
    const mesh=new T.Mesh(cube,new T.MeshStandardMaterial({color}))
    mesh.position.set(x,y,z)
    mesh.scale.set(w,h,d)
    parent.add(mesh)
    return mesh
  })
  const get=name=>root.getObjectByName(name)
  return {root,get,move(h){update(h);root.updateMatrixWorld(true)}}
}
function near(a,b,tolerance=1e-7){
  assert.ok(Math.abs(a-b)<tolerance,a+' vs '+b)
}
const at=(object,x=0)=>new T.Vector3(x,0,0).applyMatrix4(object.matrixWorld)

test('S02 paired scissors keep each bar length, axle and four end joints aligned',()=>{
  const {get,move}=fixture()
  const length=Math.hypot(1.94,.651-.203)
  for(const rise of [0,.026486,.135,.4,.49,0]){
    move(rise)
    const cross=at(get('Center tie shaft'))
    const slide=at(get('Driven crosshead'))
    const follow=at(get('Upper slides'))
    near(slide.x,follow.x)
    near(slide.y,.203)
    near(follow.y,.651+rise)
    for(const side of ['Operator','Service']){
      const up=get(side+' rising arm'),down=get(side+' falling arm')
      for(const bar of [up,down]){
        const left=at(bar),right=at(bar,length),middle=at(bar,length/2)
        near(left.x,-.97)
        near(right.x,slide.x)
        near(left.distanceTo(right),length)
        near(left.y,bar===up?slide.y:follow.y)
        near(right.y,bar===up?follow.y:slide.y)
        near(middle.x,cross.x)
        near(middle.y,cross.y)
        assert.equal(Math.sign(middle.z),side==='Operator'?1:-1)
      }
      assert.ok(Math.abs(up.position.z-down.position.z)>.042)
    }
  }
})

test('S02 screw rotation follows the nut without drift when pausing or seeking',()=>{
  const {get,move}=fixture()
  const motor=get('1.5 kW servo motor'),screw=get('Lead screw')
  const nut=get('Driven crosshead')
  const ridge=get('Helical ridge').geometry
  ridge.computeBoundingBox()
  let last=0
  for(const t of [.5,.52,.54,.55,.55,.59,.65,.72,.83,1.1,1.24,1.32,.52,.5]){
    move(intakePose(t).table)
    const turns=screw.rotation.x/(2*Math.PI)
    near(.97-at(nut).x,turns*.018)
    near(at(nut).y,at(screw).y)
    near(at(nut).z,at(screw).z)
    near(at(motor).x,.154)
    near(at(motor).y,at(screw).y)
    assert.ok(at(nut).x-.06>ridge.boundingBox.min.x&&at(nut).x+.06<ridge.boundingBox.max.x)
    if(t===.55&&last>2)near(turns,last)
    if(t===.55)assert.ok(turns>1)
    last=turns
  }
  near(last,0)
})

test('S02 lift is seated on the lower frame and meets the moving deck clear of the center and side rails',()=>{
  const {root,get,move}=fixture()
  for(const rise of [0,.01,.135,.4,.49]){
    move(rise)
    const all=new T.Box3().setFromObject(root)
    near(all.min.y,-.03)
    near(all.max.y,.801+rise)
    assert.ok(all.min.x> -1.25&&all.max.x<1.25)
    const contacts=[]
    const box=new T.Box3(),matrix=new T.Matrix4()
    root.traverse(mesh=>{
      if(!mesh.isMesh)return
      mesh.geometry.computeBoundingBox()
      for(let i=0;i<(mesh.isInstancedMesh?mesh.count:1);i++){
        if(mesh.isInstancedMesh)mesh.getMatrixAt(i,matrix)
        else matrix.identity()
        box.copy(mesh.geometry.boundingBox).applyMatrix4(matrix.premultiply(mesh.matrixWorld))
        if(Math.abs(box.max.y-(.801+rise))<1e-7){
          assert.equal(mesh.parent,get('Table saddles'))
          const z=.67*Math.sign(box.max.z)
          assert.ok(box.min.z<z&&box.max.z>z)
          contacts.push(z)
        }
        if(box.max.y>.06)assert.ok(box.min.z>-.71&&box.max.z<.71,mesh.parent.name)
        if(box.min.z<.5&&box.max.z>-.5)assert.ok(box.max.y<.762+rise,mesh.parent.name)
      }
    })
    assert.deepEqual(contacts.sort(),[-.67,.67])
  }
})
