import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import * as T from 'three'
import {componentSurfaces} from '../web/components30.js'
import {createMachines30} from '../web/machines30.js'
import {junctionPose} from '../web/junction30.js'
import {processColor,extrusionMaterial} from '../web/processStyle.js'

const bytes=gunzipSync(readFileSync(new URL('../web/static/components.gz',import.meta.url)))
const {groups,setDetail}=componentSurfaces(bytes)
const vector=(...p)=>new T.Vector3(...p)
const near=(a,b,epsilon=.00001)=>assert.ok(Math.abs(a-b)<epsilon,a+' vs '+b)
const center=mesh=>mesh.geometry.boundingBox.getCenter(vector())
const triangles=bay=>Object.values(bay).reduce((n,m)=>n+m.geometry.index.count/3,0)

test('Process matches the reference colours and blends fixed and moving profiles only once',()=>{
  assert.deepEqual(processColor,{
    frame:0x9ca9b3,air:0xe88420,motor:0x247bc3,hydraulic:0xd13d52,
    digital:0x582398,analog:0xc295f6,vision:0x009980
  })
  const solid=new T.MeshStandardMaterial()
  const rail=extrusionMaterial(solid)
  assert.equal(solid.transparent,false)
  assert.equal(rail.color.getHex(),processColor.frame)
  const moving=[groups.intake.deck,groups.intake.travel,groups.frame.head,groups.frame.deck,groups.frame.outlet]
  const profiles=moving.map(joint=>joint.children.find(o=>o.name.endsWith('Profile')).material)
  setDetail('frame',false,true)
  try{
    assert.equal(groups.frame.cabinet.material.visible,false)
    for(const m of [rail,...profiles,...Object.values(groups).map(bay=>bay.frame.material)]){
      assert.ok(m.visible&&m.transparent&&m.stencilWrite&&m.forceSinglePass)
      assert.equal(m.opacity,.25)
      assert.equal(m.depthWrite,false)
      assert.equal(m.stencilFunc,T.NotEqualStencilFunc)
      assert.equal(m.stencilZPass,T.ReplaceStencilOp)
    }
    assert.equal(groups.frame.head.material.transparent,false)
  }finally{setDetail(null)}
})

// Walk the actual selection ranges, including the last face of each part.
// A selected range is a callback because its offsets change with detail.
function pieces(geo){
  const {partBounds,partRange}=geo.userData
  const rows=[]
  for(let start=0;start<geo.index.count;){
    const range=partRange(start/3),box=partBounds(start/3)
    const coarse=range()
    assert.equal(coarse.start,start)
    assert.ok(coarse.count>0&&coarse.count%3===0)
    assert.ok(!box.isEmpty()&&geo.boundingBox.containsBox(box))
    rows.push({range,box,coarse})
    start+=coarse.count
  }
  assert.equal(partRange(geo.index.count/3),null)
  assert.equal(partBounds(geo.index.count/3),null)
  return rows
}

test('Packed 3.0 part selection survives whole-line, bay detail and return to overview',()=>{
  setDetail(null)
  const bays=Object.keys(groups).filter(k=>k!=='mill2')
  const overview=Object.fromEntries(bays.map(k=>[k,triangles(groups[k])]))
  for(const key of bays){
    const meshes=Object.values(groups[key])
    const parts=meshes.map(m=>pieces(m.geometry))
    setDetail(key)
    assert.ok(triangles(groups[key])>overview[key])
    for(const other of bays){
      if(other===key||other==='mill'&&['bed1','bed2'].includes(key))continue
      assert.equal(triangles(groups[other]),overview[other])
    }
    meshes.forEach(({geometry:geo},i)=>{
      let end=0
      for(const {range,box} of parts[i]){
        const {start,count}=range()
        assert.equal(start,end)
        assert.ok(count>0&&count%3===0)
        end+=count
        for(const face of [start/3,end/3-1]){
          assert.ok(geo.userData.partBounds(face).equals(box))
          assert.deepEqual(geo.userData.partRange(face)(),{start,count})
          const vertex=geo.index.getX(face*3)
          assert.ok(box.containsPoint(vector().fromBufferAttribute(geo.attributes.position,vertex)))
        }
      }
      assert.equal(end,geo.index.count)
    })
    setDetail(null)
    for(const {range,coarse} of parts.flat())assert.deepEqual(range(),coarse)
  }
  setDetail(null,true)
  for(const key of bays)assert.ok(triangles(groups[key])>overview[key])
  setDetail(null)
})

test('All 22 shafts retain the round tread profile while panning, including the rear platform',()=>{
  setDetail(null)
  for(const [key,count] of [['bed1',10],['bed2',10],['exit',2]]){
    const shafts=Object.values(groups[key]).filter(m=>m.name.includes('roller'))
    assert.equal(shafts.length,count)
    for(const mesh of shafts){
      const {attributes:{position:p},index}=mesh.geometry
      const c=center(mesh),angles=new Set()
      for(const i of index.array){
        const x=p.getX(i)-c.x,y=p.getY(i)-c.y
        if(Math.hypot(x,y)>.0249&&p.getZ(i)>.4)angles.add(Math.atan2(y,x))
      }
      const a=[...angles].sort((a,b)=>a-b)
      assert.ok(a.length>=100)
      a.push(a[0]+2*Math.PI)
      for(let i=1;i<a.length;i++)assert.ok(a[i]-a[i-1]<.055)
    }
  }
  setDetail(new Set(['frame','bed1']))
  const first=triangles(groups.bed1),frame=triangles(groups.frame)
  setDetail(null)
  assert.ok(first>triangles(groups.bed1)&&frame>triangles(groups.frame))
})

test('Mill I and II share every draw buffer but keep independent moving objects',()=>{
  for(const [name,first] of Object.entries(groups.mill)){
    const second=groups.mill2[name]
    assert.notEqual(first,second)
    assert.equal(first.geometry,second.geometry)
  }
  setDetail(null)
  const low=triangles(groups.mill)
  for(const bed of ['bed1','bed2']){
    setDetail(bed)
    assert.ok(triangles(groups.mill)>low)
    assert.equal(triangles(groups.mill),triangles(groups.mill2))
  }
  setDetail(null)
})

const bays=['box','bed1','mill','bed2','mill2','exit']
// Station datums from the three assemblies with a common infeed origin.
const layout={
  Premium:[-3.84,1.94,3.5225,5.105,6.6875,7.445],
  Basic:[null,-.82,.7625,2.345,3.9275,4.685],
  Economic:[null,-.82,.7625,null,null,1.52]
}

function fixture(){
  const line=new T.Group(),cube=new T.BoxGeometry()
  function part(parent,color,x,y,z,w,h,d){
    const obj=new T.Mesh(cube,new T.MeshStandardMaterial({color}))
    obj.position.set(x,y,z)
    obj.scale.set(w,h,d)
    parent.add(obj)
    return obj
  }
  const g={}
  for(const key of bays){
    g[key]=Object.fromEntries(Object.entries(groups[key]).map(([k,o])=>[k,o.clone()]))
  }
  const drivers=Array.from({length:130},()=>({pivot:vector(),obj:new T.Object3D()}))
  const move=createMachines30(line,part,g,drivers)
  const draw=(plan,mills=[],u=0)=>{
    move(true,plan,{junction:junctionPose(u)},mills)
    line.updateMatrixWorld(true)
  }
  return {g,draw,hide:()=>move(false),motor:id=>drivers[id].obj}
}

test('Changing model repositions S03 and S05–07 and hides omitted stations in both directions',()=>{
  const {g,draw,hide}=fixture()
  for(const plan of ['Premium','Economic','Basic','Premium']){
    draw(plan)
    for(const [i,key] of bays.entries()){
      const root=g[key].base.parent,x=layout[plan][i]
      assert.equal(root.visible,x!==null)
      if(x!==null){
        near(root.position.x,x)
        near(root.position.y,0)
        near(root.position.z,-.11)
      }
    }
  }
  hide()
  for(const key of bays)assert.equal(g[key].base.parent.visible,false)
})

test('S03 tray moves between both fixed switch centres and returns to the home eye',()=>{
  const {g:{box},draw}=fixture()
  for(const u of [0,.93,1]){
    draw('Premium',[],u)
    const home=box.trayHome.localToWorld(center(box.trayHome))
    const end=box.trayEnd.localToWorld(center(box.trayEnd))
    const tray=box.tray.localToWorld(center(box.tray))
    near(home.x,end.x)
    near(home.z,.04)
    near(end.z,-.36)
    near(tray.z,u===.93?end.z:home.z)
  }
})

test('3.0 cutters sweep about four distinct shaft axes and stop above the next layer',()=>{
  const {g,draw,motor}=fixture()
  const mills=[]
  for(const [i,sign] of [[4,1],[5,-1]]){
    mills[i]={angle:sign*Math.PI/2,rise:.12,shift:-sign*.12}
    for(let j=0;j<4;j++)motor((i===4?95:120)+j).rotation.y=sign*(j+1)*.52
  }
  for(const plan of Object.keys(layout)){
    for(const down of [false,true,false]){
      for(const id of [91,119])motor(id).position.y=down?-.095:0
      draw(plan,mills)
      for(const [i,m] of [[4,g.mill],[5,g.mill2]]){
        if(!m.base.parent.visible)continue
        const x=layout[plan][i===4?2:4],{angle,shift,rise}=mills[i]
        const tip=down?(i===4&&plan!=='Economic'?1.01435:1.00355):1.05535
        near(m.crank.rotation.x,angle)
        near(m.pin.position.y,rise)
        near(m.slide.position.z,shift)
        for(const [key,y] of [['proxLow',1.251],['proxHome',1.306],['proxHigh',1.332]]){
          near(m[key].localToWorld(center(m[key])).y,y)
          near(m[key].position.z,shift)
        }
        for(let j=0;j<4;j++){
          const bit=m['bit'+j],z=-.42+.28*j
          const point=bit.localToWorld(vector(.0675,bit.geometry.boundingBox.min.y,z))
          near(point.x,x+.0675)
          near(point.y,tip)
          near(point.z,-.11+z+shift)
          near(bit.rotation.y,motor((i===4?95:120)+j).rotation.y)
        }
      }
    }
  }
})

test('Rollers stay concentric, opposing rolls counterrotate and the exit uses the last installed drive',()=>{
  const {g,draw,motor}=fixture()
  for(const plan of Object.keys(layout)){
    for(const angle of [0,Math.PI/2,Math.PI,0]){
      motor(89).rotation.z=angle
      motor(115).rotation.z=-angle
      for(const id of [75,106,129])motor(id).rotation.y=angle?-1.466:0
      draw(plan)
      for(const [name,feed] of [['bed1',angle],['bed2',-angle],['exit',plan==='Economic'?angle:-angle]]){
        const bed=g[name]
        if(!bed.base.parent.visible)continue
        for(const [key,roll] of Object.entries(bed)){
          if(!key.startsWith('roller'))continue
          const c=center(roll),axis=roll.localToWorld(c.clone()).sub(roll.parent.position)
          near(axis.x,c.x)
          near(axis.y,.975)
          near(roll.rotation.z,feed*1.5)
        }
        near(bed.turnA.rotation.y,angle?-Math.PI/2:0)
        if(angle)assert.ok(bed.jawP.position.z<0&&bed.jawN.position.z>0)
        else for(const side of ['P','N'])near(bed['jaw'+side].position.z,0)
      }
      for(const [mill,feed] of [[g.mill,angle],[g.mill2,-angle]]){
        if(!mill.base.parent.visible)continue
        for(const end of ['In','Out']){
          for(const tag of ['upper','lower']){
            const roll=mill[tag+end],upper=tag==='upper'
            // The gears extend beyond the cylinder. Use the part spanning
            // the full panel width to check the actual roller centre.
            const body=pieces(roll.geometry).find(({box})=>box.getSize(vector()).z>1)
            const axis=roll.localToWorld(body.box.getCenter(vector())).sub(roll.parent.position)
            near(axis.x,end==='In'?-.0345:.1695)
            near(axis.y,upper?1.12473:.965,.00004)
            near(roll.rotation.z,upper?-feed:feed)
          }
        }
      }
    }
  }
})

test('S07 photoeye windows are centred on the 3.2 mm glass and both rays clear the conveyor',()=>{
  const {g:{exit},draw}=fixture()
  setDetail('exit')
  const windows=[new T.Box3(),new T.Box3()]
  // Select the two recessed openings on the front face of the actual eye.
  // The merged mesh also contains its offset mounting bracket.
  const pos=exit.beam.geometry.attributes.position
  for(let i=0;i<pos.count;i++){
    if(Math.abs(pos.getZ(i)+.6581)>.00002)continue
    windows[pos.getX(i)<-.194?0:1].expandByPoint(vector().fromBufferAttribute(pos,i))
  }
  for(const plan of Object.keys(layout)){
    draw(plan)
    for(const box of windows){
      assert.ok(!box.isEmpty())
      const lens=exit.beam.localToWorld(box.getCenter(vector()))
      near(lens.y,1.0016)
      near(lens.z,-.7681)
      const ray=new T.Raycaster(lens,vector(0,0,1),.0002,.1806)
      assert.equal(ray.intersectObjects(Object.values(exit)).length,0)
    }
  }
  setDetail(null)
})
