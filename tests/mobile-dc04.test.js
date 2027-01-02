import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {loadAssembly} from '../web/mobile/dc04.js'
import {installPusher} from '../web/mobile/infeed.js'
import {platform,infeedAt} from '../web/mobile/platform.js'
import {frameFront,infeedCenter,lowDeck,palletHeight,stackHeight,frameHeight,beltTop,beamOrigin} from '../web/mobile/infeed-position.js'
import {processColor} from '../web/processStyle.js'

const mm=value=>Math.round(value*1000)
const limits=o=>{o.updateWorldMatrix(true,false);return new T.Box3().setFromObject(o,true)}

test('Mobile assembly, twin ID100 to ID140 ducts, collectors and presentation layers',async t=>{
  const fetch=globalThis.fetch
  t.after(()=>{globalThis.fetch=fetch})
  globalThis.fetch=async path=>{
    assert.equal(path,'/mobile-dc10.gz')
    return new Response(readFileSync('web/static'+path))
  }
  const model=await loadAssembly(new T.Texture())
  const {layers,bridge,shell,style}=model
  // The DC10 web asset includes both pivot pins, 6,568 solids and 26 surface groups.
  assert.equal(Object.values(layers).flatMap(g=>g.children).reduce((n,m)=>n+(m.userData.parts||0),0),6594)
  for(const g of [layers.Intake,layers.Deframe,layers.Transport,layers.Exit]){
    for(const m of g.children){
      const {index,attributes:{position}}=m.geometry
      assert.equal(index.count%3,0)
      assert.ok(index.array.every(i=>i<position.count))
      assert.ok(position.array.every(Number.isFinite))
    }
  }

  const count=g=>g.children.reduce((a,m)=>a+(m.userData.parts||0),0)
  assert.deepEqual([count(layers.Intake),count(layers.Deframe),count(layers.Transport),count(layers.Milling),count(layers.Exit)],[549,951,654,865,284])
  assert.equal(count(layers.dust),240)
  assert.equal(count(layers.mainFeet),35*8)
  assert.equal(count(layers.supportFeet),32*11)
  assert.equal(layers.mainFeet.parent,model.line)
  assert.equal(layers.supportFeet.parent,model.support)
  assert.deepEqual(['Q01','lift1','Q03','scale','Q05'].map(k=>count(layers[k])),[5,10,14,18,3])
  for(const [k,y] of [['mainFeet',170],['supportFeet',173],['scale',-105]]){
    assert.equal(mm(limits(layers[k]).min.y),y)
  }
  assert.equal(mm(limits(layers.scale).max.y),0)
  assert.equal(count(layers.pusher)+count(layers.drop)+count(layers.stroke),56)
  assert.equal(mm(layers.second.position.x),2462)
  const endRoller=layers.Deframe.localToWorld(new T.Vector3(-4.6185,1.264,.64))
  assert.deepEqual(endRoller.toArray().map(n=>Math.round(n*10000)),[-70125,12640,6400])
  assert.ok(Math.abs(limits(layers.shortShell).min.x+3.9335)<.00015)
  model.support.updateMatrixWorld(true)
  const bags=layers.dust.children.filter(m=>m.isGroup)
  assert.equal(bags.length,4)
  for(const [i,bag] of bags.entries()){
    const size=i%2?800:1000
    const body=limits(bag.getObjectByName('fabric'))
    assert.deepEqual(body.getSize(new T.Vector3()).toArray().map(mm),[size,size,size])
    assert.equal(mm(body.min.y)-173,110)
    const deck=limits(bag.getObjectByName('pallet'))
    assert.deepEqual(deck.getSize(new T.Vector3()).toArray().map(mm),[size+40,110,size+40])
  }
  const barrel=layers.dust.getObjectByName('barrel')
  const p=barrel.geometry.attributes.position
  const boxes=[new T.Box3(),new T.Box3()],v=new T.Vector3()
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i)
    boxes[v.x< -1?0:1].expandByPoint(v)
  }
  for(const b of boxes){
    assert.deepEqual(b.getSize(v).toArray().map(mm),[400,1388,400])
    assert.equal(mm(b.min.y)-173,1207)
  }
  const cyclone=layers.dust.getObjectByName('enamel').geometry.attributes.position
  for(const x of [-1.0565,1.4585]){
    for(const [height,radius] of [[1030,100],[1530,225],[2230,225]]){
      let near=0
      for(let i=0;i<cyclone.count;i++){
        v.fromBufferAttribute(cyclone,i)
        if(mm(v.y)===height+173+231&&mm(Math.hypot(v.x-x,v.z+5.319))===radius)near++
      }
      assert.ok(near>=8,'Cyclone profile at '+height+' mm')
    }
  }
  // Sections at each open connection are in CAD coordinates, in mm.
  function checkBore(group,[x,y,z],axis,r){
    const a=new T.Vector3(),b=new T.Vector3(x,y,z)
    let hits=0
    for(const m of group.children){
      if(!m.isMesh)continue
      const pos=m.geometry.attributes.position
      for(let j=0;j<pos.count;j++){
        a.fromBufferAttribute(pos,j).multiplyScalar(1000).sub(b)
        if(Math.abs(a[axis])<.16&&Math.abs(a.length()-r)<.16)hits++
        if(hits>=8)return
      }
    }
    assert.fail('Missing bore at '+[x,y,z].join(','))
  }
  for(const z of [-280,280])checkBore(layers.Milling,[-1625.5,2242,z],'y',50)
  // Check the bore through the second R150 turn, not just at its ends.
  // A reversed far elbow can intersect its straight run with both ports intact.
  const bends=layers.Milling.getObjectByName('466177')
  const ray=new T.Raycaster()
  for(const side of [-1,1]){
    const turn=Math.PI/4+Math.asin(((side===1?40:100)/150-1)/Math.SQRT2)
    const cx=-1655.5+side*(70-150)
    const cz=-280*side-150*(Math.cos(turn)+Math.sin(turn))
    for(let j=0;j<=4;j++){
      const t=turn*j/4
      const radial=new T.Vector3(side*Math.cos(t),0,Math.sin(t))
      const center=new T.Vector3(cx,2450,cz).addScaledVector(radial,150).multiplyScalar(.001)
      for(let k=0;k<8;k++){
        const a=k*Math.PI/4
        const dir=radial.clone().multiplyScalar(Math.cos(a)).setY(Math.sin(a))
        ray.set(bends.localToWorld(center.clone()),dir.transformDirection(bends.matrixWorld))
        const hit=ray.intersectObject(bends,false)[0]
        assert.ok(hit&&Math.abs(hit.distance-.05)<.001,`ID100 bend ${side} section ${j} ray ${k}: ${hit?.distance}`)
      }
    }
  }
  for(const [main,filter] of [[-1655.5,-2234.5],[806.5,155.5]]){
    checkBore(layers.header,[main,2450,-934],'z',70)
    checkBore(layers.ducts,[main,2450,-1084],'z',70)
    checkBore(layers.ducts,[filter,2420,-3765],'z',70)
    checkBore(layers.dust,[filter,1683,-5124],'z',70)
    checkBore(layers.dust,[filter+315,2399,-5464],'x',70)
    checkBore(layers.dust,[filter+878+(filter>0?125:0),2399,-5464],'x',70)
  }
  const extrusion=layers.Deframe.getObjectByName('extrusion')
  style('process')
  const fixed=Object.values(layers).flatMap(g=>g.children.filter(m=>m.userData.fixed))
  for(const layer of ['Intake','Deframe','Transport','Milling','second','Exit','lift0','lift1','dust','air']){
    assert.ok(layers[layer].children.some(m=>m.userData.fixed),layer)
    assert.ok(layers[layer].children.some(m=>!m.userData.fixed&&m.visible),layer)
  }
  const ghosted=m=>m.visible&&m.material.transparent&&m.material.opacity===.25&&
    m.material.stencilWrite&&!m.material.depthWrite&&!m.castShadow
  assert.ok(fixed.every(ghosted))
  // Known DC04 cabinet and door corners, in local millimetres. The mill
  // doors share a finish with working parts, so check the actual vertices.
  const ghostedCorner=(group,x,y,z)=>{
    for(const mesh of group.children){
      const p=mesh.geometry.attributes.position
      for(let j=0;j<p.count;j++){
        if(Math.abs(p.getX(j)*1000-x)<.2&&Math.abs(p.getY(j)*1000-y)<.2&&Math.abs(p.getZ(j)*1000-z)<.2)
          return ghosted(mesh)
      }
    }
    return false
  }
  assert.ok(ghostedCorner(layers.Intake,-8790.5,370,-830))
  assert.ok(ghostedCorner(layers.Deframe,-6565.5,1661,370))
  for(const x of [-6987.5,-4643.5])assert.ok(ghostedCorner(layers.Deframe,x,944,-790))
  assert.ok(ghostedCorner(layers.Transport,-4300.5,370,430))
  assert.ok(ghostedCorner(layers.Exit,1087.5,370,190))
  for(const mill of [layers.Milling,layers.second]){
    assert.ok(ghostedCorner(mill,-2019.5,354,828.5))
    assert.ok(ghostedCorner(mill,-2019.5,354,-830))
    for(const name of ['motor','digital'])assert.ok(mill.children.some(m=>m.name===name&&m.visible&&m.material.opacity===1))
  }
  for(const g of [layers.Intake,layers.Deframe,layers.Transport,layers.Milling,layers.second,layers.Exit]){
    for(const mesh of g.children.filter(m=>m.visible&&!ghosted(m))){
      assert.notEqual(mesh.name,'extrusion')
      assert.ok(limits(mesh).min.y>.30,'Opaque foot or caster in '+g.name)
    }
  }
  for(const g of [layers.ducts,layers.utilities,layers.drop,layers.stroke]){
    assert.ok(g.children.every(m=>m.visible))
  }
  assert.ok(barrel.visible&&layers.dust.getObjectByName('enamel').visible)
  assert.ok(ghosted(layers.dust.getObjectByName('hooks')))
  assert.ok(!shell.visible&&!layers.panels.visible&&bridge.visible&&model.support.visible)
  assert.equal(extrusion.material.opacity,.25)
  assert.equal(extrusion.material.stencilWrite,true)
  assert.equal(barrel.material.opacity,.145)
  const cabinet=layers.dust.getObjectByName('enamel')
  const cycloneShell=layers.dust.getObjectByName('Cyclone jackets')
  assert.equal(cycloneShell.material,barrel.material)
  assert.equal(cabinet.material.opacity,1)
  const shellPoints=cycloneShell.geometry.attributes.position
  const sides=new Set()
  for(const i of cycloneShell.geometry.index.array){
    assert.ok(shellPoints.getZ(i)<-5.09)
    if(shellPoints.getY(i)>2.1)sides.add(Math.sign(shellPoints.getX(i)))
  }
  assert.equal(sides.size,2)
  assert.equal(layers.air.visible,false)
  assert.equal(layers.air.children.filter(m=>m.name==='Air equipment mounts').length,4)
  assert.ok(layers.supportFeet.children.every(ghosted))
  for(const g of [layers.header,layers.ducts,layers.dust,layers.Milling,layers.second]){
    const ducts=g.children.filter(m=>g===layers.header||['466177','flex'].includes(m.name))
    assert.ok(ducts.length&&ducts.every(m=>m.material.color.getHex()===0x116577))
  }
  const hood=layers.Exit.children.find(m=>m.userData.unit==='S06 Extraction')
  assert.equal(hood.material.color.getHex(),0x64bcc5)
  const clouds=model.support.children.filter(m=>m.isInstancedMesh)
  assert.equal(clouds.length,4)
  const visible=()=>clouds.filter(m=>m.visible).map(m=>m.name)
  assert.deepEqual(visible(),[])
  for(const n of [1,2]){
    const time=2.55+n
    model.flow(time)
    assert.deepEqual(visible(),['Mill '+n+' chips','Mill '+n+' fines'])
    const fines=clouds.find(m=>m.visible&&m.name.endsWith('fines'))
    const snapshot=fines.instanceMatrix.array.slice()
    const center=n===1?-1.0565:1.4585
    const points=Array.from({length:fines.count},(_,i)=>new T.Vector3().fromArray(snapshot,16*i+12))
    const cone=points.filter(p=>p.y<1.934&&Math.abs(p.x-center)<.24)
    assert.ok(cone.length>5)
    for(const p of cone)assert.ok(Math.hypot(p.x-center,p.z+5.319)<.1+Math.max(0,p.y-1.434)*.25)
    model.flow(time+.01)
    assert.notDeepEqual(fines.instanceMatrix.array,snapshot)
    model.flow(time)
    assert.deepEqual(fines.instanceMatrix.array.slice(0,fines.count*16),snapshot.slice(0,fines.count*16))
  }
  model.flow(7)
  assert.deepEqual(visible(),[])
  model.flow(3.5)
  const row=(g,i)=>g.children.find(m=>m.userData.ids?.includes(i))
  const color=(g,i)=>row(g,i).material.color.getHex()
  assert.equal(color(layers.stroke,45),processColor.air)
  assert.equal(layers.palletCheck,undefined)
  for(const g of [layers.Intake,layers.pusher,layers.drop,layers.stroke]){
    for(let id=48;id<=54;id++)assert.equal(row(g,id),undefined)
  }
  assert.equal(color(layers.Intake,'I052 HG-C horizontal'),0xc295f6)
  assert.equal(color(layers.drop,'I048 HG-C down'),0xc295f6)
  assert.equal(color(layers.lift0,'Cylinder envelope'),processColor.hydraulic)
  assert.equal(color(layers.lift0,'Piston rod'),0x8395a6)
  assert.equal(color(layers.lift0,'Rod end'),0x8395a6)
  assert.equal(color(layers.lift0,'Absolute encoder housing'),processColor.digital)
  assert.equal(color(layers.lift0,'Hydraulic cylinder lower reed'),processColor.digital)
  assert.equal(color(layers.Intake,323),processColor.digital)
  assert.equal(color(layers.Intake,'I323-IN CX-442'),processColor.digital)
  assert.equal(row(layers.Intake,508),undefined)
  for(const i of [558,565,572,579])assert.equal(color(layers.Deframe,i),0xd5a21f)
  assert.equal(color(layers.Deframe,243),0xe07b89)
  assert.equal(color(layers.Deframe,750),0x54a0df)
  for(const i of [899,903])assert.equal(color(layers.Deframe,i),processColor.digital)
  const active=layers.Deframe.children.filter(m=>m.userData.unit==='S03 Frame removal')
  assert.ok(active.length&&active.every(m=>m.material.color.getHex()===processColor.hydraulic))
  for(const mill of [layers.Milling,layers.second]){
    for(const i of [454,455,542,'M1-542 companion M1-454'])assert.equal(color(mill,i),0x2996a6)
    const mounts=mill.children.find(m=>!m.userData.unit&&!m.userData.fixed&&m.name==='air')
    assert.equal(mounts.userData.parts,8)
    assert.ok(ghosted(mounts))
    assert.equal(mill.children.find(m=>m.userData.unit==='Mill Dust shoe lift').material.color.getHex(),0x207e90)
    for(const i of [588,630])assert.ok(ghosted(row(mill,i)))
    for(const [unit,hex,n] of [['Spindle',0xe84c20,12],['DG400',0xe7b600,16],['Vacuum bed',0xffe161,1]]){
      const meshes=mill.children.filter(m=>m.userData.unit?.startsWith('Mill '+unit))
      assert.equal(meshes.reduce((total,m)=>total+m.userData.parts,0),n)
      assert.ok(meshes.every(m=>m.material.color.getHex()===hex))
    }
  }
  assert.equal(color(layers.Exit,1),0x454b52)
  assert.equal(color(layers.Exit,209),processColor.motor)
  assert.equal(color(layers.Exit,227),0x54a0df)
  assert.equal(color(layers.Exit,255),processColor.digital)
  const sensors=layers.brushSensors
  assert.equal(sensors.parent,model.drive)
  assert.ok(sensors.visible)
  assert.equal(count(sensors),226)
  const sets=new Set(sensors.children.map(m=>m.userData.unit))
  assert.equal(sets.size,25)
  for(let i=1;i<=25;i++){
    const unit='S06 S'+String(i).padStart(2,'0')
    const parts=sensors.children.filter(m=>m.userData.unit===unit)
    const name=i===1?'CX-442':i<=8?'PM-T45-P fork':i<=20?'Cylinder switch CS-9D fit':
      i<=22?'DP-101 fit':i<=24?'Pt100 head':'GD1 switch fit'
    const body=parts.find(m=>m.userData.ids.includes(name))
    assert.equal(body.material.color.getHex(),i===23||i===24?0x7d37d1:processColor.digital)
    assert.ok(parts.some(ghosted))
    assert.ok(parts.every(m=>m.geometry.attributes.position.array.every(Number.isFinite)))
  }
  style('rendered')
  const laser=row(layers.Intake,'I052 Optical window')
  const mount=row(layers.Intake,'I052 mounting arm')
  const port=limits(laser)
  assert.equal(mm(port.getCenter(new T.Vector3()).x),-9850)
  assert.equal(mm(limits(mount).min.x),-9940)
  const skin=layers.panels.getObjectByName('G4 · extrusion-mounted enclosure')
  assert.ok(skin.visible)
  for(const [key,side] of [['window',-1],['smoke',1]]){
    const glass=limits(skin.getObjectByName(key))
    assert.equal(mm(glass.min.z),side*839-3)
    assert.equal(mm(glass.max.z),side*839+3)
  }
  assert.ok(sensors.visible&&sensors.children.every(m=>m.material.opacity===1))
  assert.equal(color(layers.Exit,1),processColor.motor)
  assert.equal(color(layers.lift0,'Cylinder envelope'),processColor.hydraulic)
  assert.equal(color(layers.lift0,'Piston rod'),0x8395a6)
  assert.ok(fixed.every(m=>m.visible&&m.material.opacity===1))
  assert.equal(layers.dust.getObjectByName('hooks').visible,true)
  assert.ok(shell.visible&&layers.panels.visible&&bridge.visible&&model.support.visible)
  assert.equal(extrusion.material.opacity,1)
  assert.equal(barrel.material.metalness,.93)
  assert.equal(cycloneShell.material,cabinet.material)
  assert.equal(layers.air.visible,true)
  assert.deepEqual(visible(),[])
  assert.equal(hood.material.color.getHex(),processColor.frame)
  assert.equal(layers.panels.getObjectByName('smoke').material.opacity,.43)
  // Test the swept load against real shell triangles, including the
  // corner post which a centred, straight-in AGV path would cross.
  const prism=(l,b,n,r,t,f)=>new T.Box3(new T.Vector3(l,b,n),new T.Vector3(r,t,f))
  const approach=infeedAt(.05),front=frameFront+approach.offset
  const bottom=lowDeck+approach.carried,top=bottom+palletHeight+stackHeight+frameHeight
  const paths=[prism(front-1.63,bottom,-3.5,front,top,.5),
    prism(front-1.63,bottom,-.5,frameFront,top,.5),
    prism(frameFront-1.63,lowDeck,-.5,frameFront,beltTop+frameHeight,.5),
    prism(frameFront-2,lowDeck-.055,-.6,frameFront,beltTop-palletHeight,.6)]
  const tri=new T.Triangle()
  for(const root of [layers.mainShell,skin,layers.Intake]){
    root.updateWorldMatrix(true,true)
    for(const m of root.children){
      if(limits(m).min.x>frameFront)continue
      const {index,attributes:{position}}=m.geometry
      for(let i=0;i<index.count;i+=3){
        for(const [j,v] of [tri.a,tri.b,tri.c].entries())
          v.fromBufferAttribute(position,index.getX(i+j)).applyMatrix4(m.matrixWorld)
        for(const path of paths)assert.ok(!path.intersectsTriangle(tri),root.name+' '+m.name+' intersects the load')
      }
    }
  }
  assert.ok(Math.abs(beamOrigin[2]+(beamOrigin[0]-frameFront)*.28/.96)<.499)
  assert.ok(Math.abs(beamOrigin[1]-beltTop-frameHeight)<1e-8)
  assert.ok(Math.abs(infeedCenter+.815-frameFront)<1e-8)
  style('process')
  model.flow(4.5)
  style('deploy')
  assert.ok(!skin.visible)
  assert.equal(mm(limits(laser).getCenter(new T.Vector3()).x),-9850)
  assert.equal(cycloneShell.material,cabinet.material)
  assert.equal(layers.air.visible,true)
  assert.deepEqual(visible(),[])
  assert.ok(sensors.visible&&sensors.children.every(m=>m.material.opacity===1))
  assert.ok(fixed.every(m=>m.visible&&m.material.opacity===1))
  assert.ok(!shell.visible&&!bridge.visible&&!model.support.visible&&layers.panels.visible)
  const arms=installPusher(new T.Group(),layers)
  arms.place(1)
  const installed=limits(layers.pusher)
  assert.equal(mm(installed.max.x-installed.min.x),763)
  arms.place(.883)
  assert.equal(mm(layers.stroke.position.x),350)
  assert.equal(mm(layers.drop.position.y),-136)
  arms.place(.02);arms.place(1)
  assert.ok(installed.equals(limits(layers.pusher)))
  for(const [deck,x,feed] of [[layers.lift0,-11.1105,true],[layers.lift1,3.1675,false]]){
    const move=platform(deck,x,feed)
    assert.equal(mm(move(feed?.26:6)),feed?1291:1289)
    if(feed){
      const wire=row(deck,'Draw wire'),reed=row(deck,'Hydraulic cylinder lower reed')
      for(const t of [0,.12,.22,1.5,2,.22]){
        const rise=mm(move(t))-671
        assert.equal(mm(limits(wire).min.y),277)
        assert.equal(mm(limits(wire).max.y),358+rise)
        assert.equal(mm(limits(row(deck,'End stop 1 1')).min.y),381+rise)
        assert.equal(mm(limits(row(deck,'Absolute encoder housing')).min.y),189)
        assert.equal(mm(-1.455*Math.tan(reed.rotation.z)),rise)
        const joint=row(deck,'Rod end')
        assert.ok(Math.abs(joint.rotation.z-reed.rotation.z)<1e-9)
        const pin=joint.localToWorld(new T.Vector3(-11.655,.1,-.34))
        assert.equal(mm(pin.y),281+rise)
        const tip=row(deck,'Piston rod').localToWorld(new T.Vector3(-11.635,.1,-.34))
        assert.ok(Math.abs(mm(tip.y)-281-rise)<=11)
      }
      const pallet=deck.getObjectByName('S01 pallet'),stock=deck.getObjectByName('S01 stock')
      for(const last of [false,true,false]){
        for(const p of [0,.054,.058,.059,.06,.065,.08,.2,.3,.96,.99,1.1,1.2,2.1,.2]){
          const surface=move(p,last)
          const top=limits(pallet),load=limits(stock)
          assert.equal(mm(top.max.y-top.min.y),110)
          assert.equal(mm(top.max.x-top.min.x),1630)
          assert.equal(mm(top.max.z-top.min.z),1000)
          assert.equal(stock.visible,!last)
          if(!last){
            assert.ok(top.min.x<=load.min.x+1e-6&&top.max.x>=load.max.x-1e-6)
            assert.ok(top.min.z<=load.min.z&&top.max.z>=load.max.z)
          }
          if(p===.2){
            assert.equal(mm(surface),1291)
            assert.equal(mm(top.max.y),last?1291:1111)
            assert.equal(mm(limits(laser).getCenter(new T.Vector3()).y),1327)
            const guide=limits(row(deck,'End stop 1 1'))
            assert.ok(guide.max.x<=top.max.x)
            assert.ok(guide.max.y<top.max.y-.018)
          }
          if(p===1.2&&last)assert.equal(mm(top.min.y),381)
          deck.traverse(m=>assert.ok(m.matrixWorld.elements.every(Number.isFinite)))
        }
      }
    }else{
      const wire=deck.children.find(m=>m.userData.role==='drawWire')
      const terminal=deck.children.find(m=>m.userData.role==='terminal')
      for(const t of [0,4.98,6,6.66,7,6]){
        const rise=mm(move(t))-(t>=6.78?350:550)
        assert.equal(mm(limits(wire).min.y),96)
        assert.equal(mm(limits(wire).max.y),177+rise)
        assert.equal(mm(limits(terminal).min.y),177+rise)
        assert.equal(mm(limits(layers.scale).max.y),0)
      }
    }
    move(0);assert.equal(deck.getObjectByName('motor').visible,true)
  }
})
