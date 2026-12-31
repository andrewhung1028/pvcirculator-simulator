import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import * as T from 'three'
import {processSurfaces} from '../web/line30.js'
import {componentFocus} from '../web/scene.js'
import {detach} from '../web/separation.js'
import {deckShift} from '../web/route30.js'

const [grid,,palette,,batches]=JSON.parse(gunzipSync(readFileSync(new URL('../web/static/line.gz',import.meta.url))))
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' vs '+b)
const v=(...args)=>new T.Vector3(...args)

// Use the same 2.2 triangles as the viewer, including the fixed base
// that shares its original vertex buffer with the detached cart.
function surface(id){
  const [,,points,faces]=batches[id],p=new Float32Array(points.length)
  for(let i=0;i<p.length;i++)p[i]=points[i]+(i<3?0:p[i-3])
  const pos=new Float32Array(faces.length/4*9),rgb=new Float32Array(pos.length)
  const colors=palette.map(c=>new T.Color(c))
  let base=0,k=0
  for(let f=0;f<faces.length;f+=4){
    base+=faces[f+1]
    let index=base
    for(let j=1;j<=3;j++){
      if(j>1)index+=faces[f+j]
      colors[faces[f]].toArray(rgb,k)
      for(let d=0;d<3;d++)pos[k++]=p[index*3+d]/grid
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(pos,3))
  geo.setAttribute('color',new T.BufferAttribute(rgb,3))
  geo.computeBoundingBox()
  const pivot=geo.boundingBox.getCenter(v())
  geo.translate(-pivot.x,-pivot.y,-pivot.z)
  const obj=new T.Mesh(geo,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true}))
  obj.position.copy(pivot)
  return {obj,pivot,pos:pos.slice()}
}

test('Both 3.0 lift bases stay aligned with their decks and remain selectable without the legacy assembly',()=>{
  const line=new T.Group(),base=surface(0),frame=surface(1)
  line.add(base.obj,frame.obj)
  detach(base.obj,(x,y,z)=>x>=-2.1&&x<=.59&&z>=.74&&y<=.87&&!(y>.47&&z<.97))
  const original=base.obj.geometry.index
  const select=processSurfaces(base,frame)
  const infeed=surface(3),outfeed=surface(132)
  select(false,'Premium')
  assert.equal(line.children.length,2)
  let follow
  for(const [plan,dx] of [['Basic',-2.76],['Economic',-5.925],['Premium',0],['Basic',-2.76]]){
    const view=select(true,plan)
    base.obj.visible=frame.obj.visible=false
    assert.equal(line.children.length,4)
    for(const shell of [false,true]){
      view(shell)
      line.updateMatrixWorld(true)
      for(const [name,deck,shift,count] of [
        ['S01 fixed lift base',infeed,deckShift,157],['S07 fixed lift base',outfeed,dx,119]
      ]){
        const plate=line.getObjectByName(name)
        assert.ok(plate.visible)
        const box=new T.Box3().setFromObject(plate)
        near(box.min.y,-9/grid)
        near(box.max.y,-4/grid)
        for(const y of [0,.8]){
          deck.obj.position.copy(deck.pivot).add(v(shift,y,0))
          const top=new T.Box3().setFromObject(deck.obj)
          near(top.min.x,box.min.x)
          near(top.max.x,box.max.x)
          near(top.max.z,box.max.z)
          near(new T.Box3().setFromObject(plate).min.y,box.min.y)
        }
        const ray=new T.Raycaster(v(box.getCenter(v()).x,-.09,1),v(0,0,-1))
        const [hit]=ray.intersectObject(plate)
        assert.ok(hit)
        assert.deepEqual(plate.geometry.userData.partRange(hit.faceIndex)(),{start:0,count:count*3})
        const focus=componentFocus(hit)
        assert.ok(focus.part.equals(plate.geometry.boundingBox))
        follow=focus.follow
        assert.ok(follow(v()))
      }
    }
  }
  select(false,'Premium')(false)
  base.obj.visible=frame.obj.visible=true
  assert.equal(follow(v()),false)
  assert.equal(line.getObjectByName('S01 fixed lift base').visible,false)
  assert.equal(line.getObjectByName('S07 fixed lift base').visible,false)
  assert.equal(base.obj.geometry.index,original)
  assert.deepEqual(base.obj.geometry.attributes.position.array,base.pos)
  assert.deepEqual(frame.obj.geometry.attributes.position.array,frame.pos)
})
