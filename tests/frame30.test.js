import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {framePose,createFrame30} from '../web/frame30.js'

const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-7,actual+' vs '+expected)

test('Premium S04 sets two screws before entry, then weighs, centers and lifts',()=>{
  near(framePose(-1,2250).seat,0)
  near(framePose(-.45,2250).seat,.31)
  near(framePose(0,1630).seat,0)
  near(framePose(0,1540).seat,0)
  near(framePose(0,2300).seat,.311)
  assert.match(framePose(0).action,/W1/)
  near(framePose(.09).guide,1)
  near(framePose(.14).guide,0)
  near(framePose(.14).lift,0)
  near(framePose(.21).y,1.0965)
  near(framePose(.265).blade,1)
  near(framePose(.265).rotate,0)
  near(framePose(.303).rotate,1)
  near(framePose(.303).press,0)
  near(framePose(.33).press,1)
  near(framePose(.365).grip,1)
})

test('Short rails clear together before the long pair moves. All four stay up through W2 and panel exit',()=>{
  const start=framePose(.365),ends=framePose(.43),all=framePose(.52)
  for(const [i,s] of [-1,1].entries()){
    near(start.rails[i].x,start.x+s*.803)
    near(ends.rails[i].x,start.x+s*.895)
    near(ends.rails[i+2].z,-.11-s*.488)
    near(all.rails[i+2].z,-.11-s*.642)
  }
  assert.match(framePose(.64).action,/W2/)
  near(framePose(.64).y,1)
  near(framePose(.67).x,-.91)
  near(framePose(.85).x,161/74)
  for(const t of [.6,.64,.67,.72,.84,.85]){
    assert.deepEqual(framePose(t).rails,all.rails)
  }
})

test('The outlet holds the panel at Mill I while the lower belt turns only the short rails and resets',()=>{
  for(const t of [.86,.9,.94,.98,1])near(framePose(t).x,161/74)
  const p=framePose(1,1630,.22)
  for(const [i,rail] of p.rails.entries()){
    near(rail.y,.066+.22+.024*i)
    near(Math.abs(rail.yaw),i<2?Math.PI/2:0)
    assert.ok(Math.abs(rail.x+.757)<.6&&Math.abs(rail.z-1.49)<.4)
  }
  for(const key of ['guide','lift','blade','rotate','press','grip','short','long'])near(p[key],0)
})

function rig(){
  const line=new T.Group(),unit=new T.BoxGeometry(),parts=[]
  const update=createFrame30(line,(parent,color,x,y,z,w,h,d)=>{
    const mesh=new T.Mesh(unit,new T.MeshStandardMaterial({color}))
    mesh.position.set(x,y,z)
    mesh.scale.set(w,h,d)
    parent.add(mesh)
    parts.push(mesh)
    return mesh
  })
  const at=(u,length=1630)=>{
    const pose=framePose(u,length)
    update(true,pose)
    return pose
  }
  return {line,update,at,find:name=>parts.filter(o=>o.name===name)}
}

test('Six sensing cylinders and four hold-downs travel with their blades until the reed switches release',()=>{
  const {find,at}=rig()
  const points=name=>find(name).map(o=>Math.abs(o.matrixWorld.elements[14]))
  at(.21)
  const sets=['Long blade toe','Sensing cylinder','Rotary cylinder']
  const home=sets.map(points)
  assert.deepEqual(home.map(items=>items.length),[6,6,4])
  for(const t of [.232,.242,.249,.255,.43,.49,.52]){
    const pose=at(t)
    sets.forEach((name,j)=>points(name).forEach((z,i)=>near(z-home[j][i],pose.sideTravel)))
    assert.equal(pose.halfContact,t>=.242)
    assert.equal(pose.halfOpen,t>=.255)
    assert.equal(pose.reedOn,t<.255)
    const wall=Math.abs(pose.rails[2].z+.11)-.019/2
    for(const z of points('Sensing tip')){
      if(pose.halfContact)near(z+.002,wall)
      else assert.ok(z+.002<wall)
    }
    for(const indicator of find('Reed switch')){
      assert.equal(indicator.userData.tint.getHex(),pose.reedOn?0x70dd65:0x14212d)
    }
    for(const indicator of find('Half-open indicator')){
      assert.equal(indicator.userData.tint.getHex(),pose.halfOpen?0x00d9d3:0x14212d)
    }
  }
  near(at(.242).compression,0)
  assert.ok(at(.249).compression>0&&at(.249).compression<.014)
  near(at(.255).compression,.014)
  assert.match(at(.26).action,/Reed switches off/)
  assert.ok(at(.285).rotate>0&&at(.285).press===0)
  assert.ok(at(.31).rotate===1&&at(.31).press>0)
  assert.equal(at(.329).clamped,false)
  assert.equal(at(.33).clamped,true)
})

test('Blade toes push the lower inside faces, outside catches and rotary pads follow the level rails',()=>{
  const {at,find}=rig()
  const ends=find('Short blade toe'),sides=find('Long blade toe')
  const pads=find('Hold-down pad'),catches=find('Short rail catch')
  assert.deepEqual([ends.length,sides.length,pads.length,catches.length],[4,6,4,4])
  for(const mm of [1629,2000]){
    for(const t of [.365,.38,.393,.4,.42,.43,.46,.49,.52,.61,.74,.85]){
      const p=at(t,mm)
      const endX=p.rails[1].x+.91,sideZ=p.rails[2].z+.11
      assert.ok(p.clamped)
      assert.equal(p.shortContact,t>=.393)
      assert.ok(p.rails.every(o=>o.yaw===0&&o.y===p.rails[0].y))
      if(t<=.393)near(endX,.803)
      if(t<=.43)near(sideZ,.488)
      for(const toe of [...ends,...sides]){
        const [x,y,z]=toe.matrixWorld.elements.slice(12,15)
        assert.ok(y+toe.scale.y/2<p.rails[0].y)
        assert.ok(y-toe.scale.y/2>p.rails[0].y-.02)
        assert.ok(y-toe.scale.y/2>p.y+.018)
        if(sides.includes(toe))near(Math.abs(z)+toe.scale.z/2,sideZ-.019/2)
        else if(p.shortContact)near(Math.abs(x)+toe.scale.x/2,endX-.024/2)
        else assert.ok(Math.abs(x)+toe.scale.x/2<endX-.024/2)
      }
      for(const pad of pads){
        near(Math.abs(pad.matrixWorld.elements[14]),sideZ)
        near(pad.matrixWorld.elements[13]-pad.scale.y/2,p.rails[2].y+.02)
      }
      for(const jaw of catches)near(Math.abs(jaw.matrixWorld.elements[12])-jaw.scale.x/2,endX+.012)
    }
  }
  const release=at(.86)
  assert.equal(release.clamped,false)
  near(release.grip,0)
  near(release.press,0)
  assert.equal(at(.868).halfContact,false)
  near(at(.868).rails[0].y,release.rails[0].y)
  assert.ok(at(.88).rails.every(o=>o.y<release.rails[0].y))
  const reset=at(1)
  assert.ok(reset.reedOn&&!reset.halfOpen&&!reset.halfContact&&!reset.shortContact)
})

test('The two instanced draws are seekable and are hidden when the model changes',()=>{
  const {line,update}=rig()
  const draw=line.children[0]
  const sample=t=>{
    update(true,framePose(t))
    assert.equal(draw.children.length,2)
    return draw.children.flatMap(mesh=>[...mesh.instanceMatrix.array,...mesh.instanceColor.array])
  }
  const holding=sample(.52)
  assert.ok(holding.every(Number.isFinite))
  assert.notDeepEqual(holding,sample(.21))
  assert.deepEqual(holding,sample(.52))
  update(false)
  assert.equal(draw.visible,false)
})
