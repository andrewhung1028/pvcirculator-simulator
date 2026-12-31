import {dispatch,deliver,canPlay} from '../web/transfers.js'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {phase,available,advance,tickLine,stops,stopsFor,displayPosition,seek,projectX} from '../web/process.js'
import {equipmentSize} from '../web/layout.js'
import {models,modelFor,modelName} from '../web/models.js'

test('version labels match the station sets and preserve the Standard layout',()=>{
  assert.deepEqual(models.map(modelName),['2.2 Premium','3.0 Premium','3.0 Standard','3.0 Economic'])
  assert.deepEqual(models.map(m=>stops.filter((_,i)=>available(i,m.plan)).length),[7,7,6,5])
  assert.equal(modelFor({plan:'Basic'}),models[2])
  assert.equal(modelName({plan:'Basic',plus:true}),'3.0 Standard + PLUS')
  assert.equal(modelName({plan:'Premium'}),'2.2 Premium')
  assert.equal(modelName({plan:'Premium',version:'3.0'}),'3.0 Premium')
  assert.deepEqual(stops.filter(s=>available(s.at,'Basic')).map(s=>s.at+1),[1,2,4,5,6,7])
  assert.deepEqual(stops.filter(s=>available(s.at,'Economic')).map(s=>s.at+1),[1,2,4,5,7])
  assert.match(stopsFor('Basic')[1].description,/encoder.*length/)
  assert.match(stopsFor('Economic')[4].description,/backsheet and EVA together.*only the backsheet.*shredder/)
  assert.equal(stopsFor('Economic')[6].title,'Panel outfeed')
  assert.equal(stopsFor('Basic')[6].title,'Glass outfeed')
})

test('3.0 station cards never reuse old infeed, measurement or frame footage',()=>{
  const legacy=stopsFor('Premium','2.2')
  assert.ok(legacy.every(s=>s.video))
  for(const {plan,version} of models.filter(m=>m.version==='3.0')){
    const line=stopsFor(plan,version)
    for(const i of [0,1,3]){
      assert.equal(line[i].video,null)
      assert.ok(line[i].title && line[i].description && line[i].output)
    }
    for(const i of [2,4,5]){
      if(!available(i,plan))continue
      if(plan==='Economic' && i===4){
        assert.equal(line[i].video,null) // Single-pass process
        continue
      }
      assert.equal(line[i].video,legacy[i].video)
      assert.equal(line[i].clip,legacy[i].clip)
    }
  }
})

test('3.0 has one tricolor light seated on the roof for each installed station',async()=>{
  const {BoxGeometry,Group,Matrix4,Mesh,MeshStandardMaterial,Raycaster,Vector3}=await import('three')
  const {enclosures30}=await import('../web/line30.js')
  const line=new Group(),paint=new MeshStandardMaterial()
  const select=enclosures30(line,paint,(bay,color,x,y,z,w,h,d)=>{
    const part=new Mesh(new BoxGeometry(w,h,d),paint)
    part.position.set(x,y,z)
    bay.add(part)
  })
  const lights=line.getObjectByName('3.0 station lights')
  const roof=line.children[0],matrix=new Matrix4(),ray=new Raycaster()
  const lenses=['Red','Amber','Green'].map(name=>lights.getObjectByName(name))
  assert.deepEqual(lenses.map(l=>l.material.emissiveIntensity>0),[false,false,true])
  for(const [plan,count] of [['Premium',7],['Basic',6],['Economic',5],['Premium',7]]){
    select(true,plan)
    assert.ok(lights.visible)
    line.updateMatrixWorld()
    const panels=roof.children.filter(b=>b.visible).flatMap(b=>b.children.filter(m=>m.isMesh))
    for(const part of lights.children)assert.equal(part.count,count)
    let previous=-Infinity
    for(let i=0;i<count;i++){
      lights.getObjectByName('Foot').getMatrixAt(i,matrix)
      const base=new Vector3().setFromMatrixPosition(matrix)
      assert.ok(base.x>previous+.1)
      previous=base.x
      for(const lens of lenses){
        lens.getMatrixAt(i,matrix)
        assert.ok(base.equals(new Vector3().setFromMatrixPosition(matrix)))
      }
      ray.set(new Vector3(base.x,3,base.z),new Vector3(0,-1,0))
      const [hit]=ray.intersectObjects(panels,false)
      assert.ok(hit&&hit.point.distanceTo(base)<.00001)
    }
  }
  select(false,'Premium')
  assert.equal(lights.visible,false)
})

test('3.0 S04 has two service leaves with a clear sightline across each former post',async()=>{
  const {Group,Mesh,BoxGeometry,MeshStandardMaterial,Raycaster,Vector3}=await import('three')
  const {enclosures30}=await import('../web/line30.js')
  const line=new Group()
  const select=enclosures30(line,new MeshStandardMaterial(),(bay,color,x,y,z,w,h,d)=>{
    const part=new Mesh(new BoxGeometry(w,h,d),new MeshStandardMaterial({color}))
    part.position.set(x,y,z)
    bay.add(part)
  })
  const frame=line.children[0].children[2]
  for(const plan of ['Premium','Basic','Economic']){
    select(true,plan)
    line.updateMatrixWorld()
    const hits=x=>new Raycaster(new Vector3(projectX(x,plan),1.12,-1),new Vector3(0,0,1),0,.1)
      .intersectObjects(frame.children.filter(o=>o.isMesh))
    for(const x of [-1.89,-1.45,-1.08,-.74,-.37,.07]){
      assert.deepEqual(hits(x).map(h=>h.object.name),['S04 service PC'])
    }
    for(const x of [-.955,-.865])assert.ok(hits(x).some(h=>!h.object.material.transparent))
  }
})

test('3.0 exterior panels stay aligned when stations are removed and the 2.2 case is restored',async()=>{
  const {Group,Box3,MeshStandardMaterial}=await import('three')
  const {enclosures30}=await import('../web/line30.js')
  const line=new Group()
  const select=enclosures30(line,new MeshStandardMaterial(),()=>{})
  const [cover]=line.children
  const measurement=cover.children[0]
  const pane=measurement.getObjectByName('S02 operator window')
  assert.equal(pane.geometry.parameters.width,1.75)
  assert.equal(pane.geometry.parameters.height,.15)
  assert.equal(pane.position.z,.723)
  assert.ok(pane.material.transparent)
  for(const [i,count] of [2,2,2,2,2,1].entries()){
    const pc=cover.getObjectByName('S0'+(i+2)+' service PC')
    const bounds=new Box3().setFromObject(pc)
    assert.equal(pc.geometry.attributes.position.count,count*6)
    assert.equal(bounds.min.z,bounds.max.z)
    assert.ok(Math.abs(bounds.max.z+.938)<.00001)
    assert.ok(pc.material.transparent&&pc.material.opacity>0&&pc.material.opacity<.3)
    assert.ok(!pc.castShadow&&!pc.material.depthWrite)
  }
  for(const name of ['operator panel','operator window']){
    const bounds=key=>new Box3().setFromObject(cover.getObjectByName(key+' '+name))
    const a=bounds('S02'),b=bounds('S03')
    assert.equal(a.min.y,b.min.y)
    assert.equal(a.max.y,b.max.y)
    assert.equal(a.max.z,b.max.z)
  }
  for(const [plan,ids] of [['Premium',[2,3,4,5,6,7]],['Basic',[2,4,5,6,7]],['Economic',[2,4,5,7]],['Premium',[2,3,4,5,6,7]]]){
    select(true,plan)
    const bays=cover.children.filter(b=>b.visible)
    assert.deepEqual(bays.map(b=>cover.children.indexOf(b)+2),ids)
    let edge=-7.922
    for(const bay of bays){
      const bounds=new Box3().setFromObject(bay)
      assert.ok(Math.abs(bounds.min.x-edge)<.005)
      edge=bounds.max.x
    }
    assert.ok(Math.abs(edge-projectX(7.922,plan))<.001)
  }
  select(false,'Premium')
  assert.equal(cover.visible,false)
})

test('Economic sends all milled layers through its first mill and conserves the reference mass',()=>{
  const yieldAt=(plan,i)=>yieldKg(i,plan,19)
  const total=plan=>emptyBins().reduce((n,_,i)=>n+yieldAt(plan,i),0)
  assert.ok(Math.abs(total('Basic')-total('Economic'))<1e-8)
  for(const i of [2,3])assert.ok(Math.abs(yieldAt('Economic',i)-yieldAt('Basic',i)-yieldAt('Basic',i+2))<1e-8)
  assert.equal(yieldAt('Economic',6),yieldAt('Basic',6))
  for(const i of [4,5])assert.equal(yieldAt('Economic',i),0)
})

test('All seven Premium stations align with camera targets and playback',()=>{
  assert.deepEqual(stops.map(s=>s.short),['Infeed','Measurement','Junction box','Frame','Milling I','Milling II','Glass outfeed'])
  stops.forEach((s,i)=>{
    assert.equal(phase(s.at),i)
    assert.equal(phase(s.at+.999),i)
    if(i>0)assert.ok(s.pin[0]>stops[i-1].pin[0])
  })
  assert.equal(phase(7),6)
  assert.equal(phase(1.5,'Basic'),1)
  assert.equal(phase(1.5,'Economic'),1)
})
test('The displayed footprint and animation use the same removed lengths and timing',()=>{
  for(const plan of ['Premium','Basic','Economic']){
    const length=projectX(9.96,plan)-projectX(-10,plan)
    assert.ok(Math.abs(length-equipmentSize({version:'3.0',plan}).length)<.001)
    for(let pos=0;pos<=displayPosition(7,plan);pos+=.25){
      assert.equal(displayPosition(seek(pos,plan),plan),pos)
    }
    let t=0,run=true,completed=0
    for(let i=0;i<700&&run;i++){
      const a=advance(t,.015,plan,false)
      assert.ok(available(phase(a.time,plan),plan))
      t=a.time;run=a.run;completed+=a.completed
      if(plan!=='Premium')assert.equal(t>=2&&t<3,false)
      if(plan==='Economic')assert.equal(t>=5&&t<6,false)
    }
    assert.equal(t,7);assert.equal(completed,1)
    assert.equal(advance(6.99,.02,plan,true).run,true)
  }
})

test('still renders increase detail within pixel and device budgets',async()=>{
  const {resolution}=await import('../web/scene.js')
  for(const [w,h,dpr] of [[1440,675,1],[1920,1080,2],[390,633,3],[7680,4320,1]]){
    const still=resolution(w,h,dpr,true,8192)
    assert.ok(w*h*still*still<=9200001)
    assert.ok(Math.max(w,h)*still<=8192)
    if(w===1440)assert.equal(Math.floor(w*still),3840)
    if(w!==390)assert.ok(still>=resolution(w,h,dpr,false,8192))
  }
})

test('collection sets follow each line configuration and retain an open mouth',async()=>{
  const {Group,Box3,Vector3,Raycaster}=await import('three')
  const {receivers}=await import('../web/receivers.js')
  const line=new Group()
  const arrange=receivers(line)
  const initial=line.children.map(g=>g.position.x)
  for(const [plan,count] of [['Premium',5],['Basic',4],['Economic',2],['Premium',5]]){
    arrange(plan)
    line.updateMatrixWorld(true)
    assert.equal(line.children.filter(g=>g.visible).length,count)
    line.children.forEach((g,i)=>{
      if(!g.visible)return
      const fabric=new Box3().setFromObject(g.getObjectByName('fabric'))
      const size=i===0?.8:1
      assert.ok(fabric.getSize(new Vector3()).distanceTo(new Vector3(size,size,size))<.001)
      assert.equal(Boolean(g.getObjectByName('stand')),i===2||i===4)
      const hooks=new Box3().setFromObject(g.getObjectByName('hooks'))
      assert.ok(hooks.min.y>fabric.max.y)
      const box=new Box3().setFromObject(g)
      assert.ok(Math.abs(box.min.y+.12)<.001)
      assert.equal(g.position.x,projectX(initial[i],plan))
      const from=new Vector3(g.position.x,1,g.position.z)
      const ray=new Raycaster(from,new Vector3(0,-1,0))
      const hits=ray.intersectObject(g,true)
      assert.ok(hits.length>0&&hits[0].point.y<.01)
    })
  }
})

test('Rendered preserves the enclosure finish and uses stainless collectors with painted cyclones',async()=>{
  const {Group}=await import('three')
  const {finish}=await import('../web/finish.js')
  const {readFileSync}=await import('node:fs')
  const {gunzipSync}=await import('node:zlib')
  const batches=JSON.parse(gunzipSync(readFileSync(new URL('../web/static/line.gz',import.meta.url))))[5]
  const parent=new Group(),geometry=[]
  const process=new Group()
  const {select}=finish(parent,batches,geometry,process)
  const surface=color=>geometry[1+batches.findIndex(([style])=>style[2]===color)].obj
  const paint=surface(0xfcfcfb).material
  assert.equal(paint.color.getHex(),0xfcfcfb)
  assert.equal(paint.roughness,.52)
  assert.equal(paint.metalness,.055)
  assert.ok(paint.bumpMap&&paint.roughnessMap)
  assert.equal(paint.bumpMap,surface(0xbbc1c3).material.bumpMap)
  assert.equal(surface(0xbbc1c3).material.color.getHex(),0xbbc1c3)
  const jacket=surface(0x8eb6c4).material
  assert.equal(jacket.transparent,false)
  assert.ok(jacket.metalness>.85&&jacket.roughness<.3)
  const cabinet=surface(0xd9e2e6).material
  assert.equal(surface(0xf2f5f6).material,cabinet)
  assert.ok(cabinet.metalness<.4&&cabinet.roughness>jacket.roughness)
  assert.equal(cabinet.transparent,false)
  const hose=surface(0x789eb1).geometry
  assert.equal(hose.attributes.color.count,hose.attributes.position.count)
  assert.ok(hose.attributes.position.array.every(Number.isFinite))
  const original=hose.index
  select(true,'Economic')
  assert.equal(hose.index.count,original.count/2)
  assert.equal(surface(0xfcfcfb).visible,false)
  for(const {geometry:g} of process.children){
    for(const i of g.index.array)assert.ok(g.attributes.position.getX(i)<4.43)
  }
  select(true,'Basic')
  assert.equal(hose.index,original)
  select(false,'Premium')
  assert.equal(surface(0xfcfcfb).visible,true)
  assert.equal(hose.index,original)
})

test('Step holds on the next installed station and stops after one panel with continuous feed enabled',()=>{
  for(const plan of ['Premium','Basic','Economic']){
    const active=stops.map(s=>s.at).filter(i=>available(i,plan))
    for(const [j,i] of active.entries()){
      const next=active[j+1]??7
      assert.equal(advance(i,.25,plan,true,true).run,true)
      assert.deepEqual(advance(i+.95,.11,plan,true,true),{time:next,run:false,completed:next===7?1:0})
    }
  }
})

test('AGV forks track the pallet while the chassis stays grounded and resets for the next panel',async()=>{
  const {createAGV,placeAGV}=await import('../web/agv.js')
  const {readFileSync}=await import('node:fs')
  const {gunzipSync}=await import('node:zlib')
  const [grid,,,stock,,,keys]=JSON.parse(gunzipSync(readFileSync(new URL('../web/static/line.gz',import.meta.url))))
  const agv=createAGV()
  for(const frame of [0,6,9,12,14,15]){
    placeAGV(agv,keys,grid,frame)
    const {position}=agv.chassis
    assert.ok(Math.abs(position.x-stock[frame][7]/grid)<.015)
    assert.ok(Math.abs(position.z-stock[frame][9]/grid-.657)<.015)
    assert.equal(position.y,-.12)
  }
  placeAGV(agv,keys,grid,17)
  assert.ok(agv.carriage.position.y<-.09)
  placeAGV(agv,keys,grid,21.5)
  assert.ok(agv.chassis.position.z>5)
  placeAGV(agv,keys,grid,24)
  assert.equal(agv.chassis.visible,false)
  placeAGV(agv,keys,grid,0)
  assert.equal(agv.chassis.visible,true)
  assert.equal(agv.carriage.position.y,0)
})

import {beginBatch,palletView,palletLift,panelTimes} from '../web/process.js'
import {frameCart,levelFrames,level,emptyBins,signals,blocked,yieldKg,startExchange,advanceExchange,byAGV} from '../web/recovery.js'

function start(plan='Premium'){
  const state={time:0,plan,loop:true,run:true,exchange:-1,mass:19,bins:emptyBins(),recovered:emptyBins()}
  beginBatch(state)
  return state
}
function untilStop(s){
  for(let i=0;i<2000&&s.run;i++)tickLine(s,1)
  assert.equal(s.run,false)
}
test('20 sheets share a pallet, advance concurrently and empty once on each layout',()=>{
  for(const plan of ['Premium','Basic','Economic']){
    const s=start(plan),seen=new Set()
    let overlap=0
    for(let i=0;i<2000&&s.run;i++){
      const feed=palletView(s)
      seen.add(feed.remaining)
      if(feed.index>0)assert.ok(feed.time>=.5)
      if(feed.time>.65&&feed.time<.7)assert.ok(Math.abs(palletLift(feed)-.04*feed.index)<1e-6)
      const times=panelTimes(s).map(t=>displayPosition(t,plan))
      overlap=Math.max(overlap,times.length)
      for(let j=1;j<times.length;j++)assert.ok(Math.floor(times[j-1])>Math.floor(times[j]))
      tickLine(s,1)
      assert.ok(!s.frameHeld)
    }
    assert.ok(overlap>=3)
    assert.equal(seen.size,21)
    assert.equal(s.count,20)
    assert.ok(!s.run&&s.loop&&!s.batch&&palletView(s).empty)
    assert.equal(palletLift(palletView(s)),0)
    s.bins.forEach((kg,i)=>assert.ok(Math.abs(kg-20*yieldKg(i,plan,19))<1e-6))
    assert.deepEqual(s.bins,s.recovered)
  }
})
test('manual feed holds the same pallet and stopping clears only admitted panels',()=>{
  const s=start()
  s.loop=false
  untilStop(s)
  assert.equal(s.count,1)
  assert.equal(palletView(s).remaining,19)
  Object.assign(s,{time:.5,loop:true,run:true})
  for(let i=0;i<120;i++)tickLine(s,1)
  const admitted=s.count+panelTimes(s).length
  s.draining=true
  untilStop(s)
  assert.equal(s.count,admitted)
  assert.equal(palletView(s).remaining,20-admitted)
  assert.ok(!s.draining&&!s.batch)
})
test('signal levels, lockout and timed changeovers keep production totals intact',()=>{
  assert.deepEqual([74.99,75,89.99,90,99.99,100].map(v=>level(v,100)),[0,1,1,2,2,3])
  for(let i=0;i<7;i++){
    const s=start()
    s.bins[i]=900;s.recovered[i]=10
    s.bins[(i+1)%7]=2
    assert.ok(blocked(s))
    assert.equal(Math.max(...signals(s)),3)
    tickLine(s,.1)
    assert.ok(!s.run&&s.time===0)
    assert.ok(startExchange(s,i))
    assert.ok(!startExchange(s,(i+1)%7))
    assert.equal(byAGV(i),[1,6].includes(i))
    advanceExchange(s,5)
    assert.equal(s.bins[i],900)
    assert.deepEqual(advanceExchange(s,i===6?70.37:5),{i,load:900})
    assert.equal(s.recovered[i],10)
    assert.equal(s.bins[(i+1)%7],2)
    assert.ok(!blocked(s)&&!s.run)
  }
})
function deliverAndResume(s){
  assert.equal(dispatch(s),'Infeed pallet')
  assert.ok(s.delivery&&!s.run&&!canPlay(s))
  assert.equal(deliver(s,120),true)
  assert.equal(s.time,.5)
  assert.ok(!s.run&&s.resumeRequired&&!canPlay(s,true)&&canPlay(s))
  Object.assign(s,{run:true,resumeRequired:false})
}
test('a 45-panel order loads 20 + 20 + 5 at 32× without counting a pallet as a batch',()=>{
  const s=start()
  s.mass=10
  beginBatch(s,45)
  const pallets=new Map()
  for(let k=0;k<2000&&s.run;k++){
    const {index,size,remaining}=palletView(s)
    if(!pallets.has(s.baseCount)){
      assert.equal(index,0)
      assert.equal(size,remaining)
      pallets.set(s.baseCount,size)
    }
    if(!s.time&&s.count===s.baseCount)deliverAndResume(s)
    tickLine(s,.3*32)
    if(s.batch&&s.resumeRequired){
      assert.equal(s.run,false)
      assert.equal(s.time,.5)
      assert.equal(s.count,s.baseCount)
      Object.assign(s,{run:true,resumeRequired:false})
    }
    assert.ok(!s.frameHeld)
  }
  assert.deepEqual([...pallets.values()],[20,20,5])
  assert.equal(s.count,45)
  assert.equal(s.batch,0)
  assert.ok(!s.run&&palletView(s).empty)
  s.bins.forEach((kg,i)=>assert.ok(Math.abs(kg-45*yieldKg(i,s.plan,10))<1e-6))
})

test('frame leveling preserves the 348 mm cart load and adds no delay, with or without Auto Resume',()=>{
  for(const autoResume of [false,true]){
    const s=start()
    Object.assign(s,{autoResume,time:3.2,frameSets:14,mass:10,timingSeed:12345})
    s.bins[1]=45
    const before=frameCart(s)
    assert.equal(before.height,348)
    assert.equal(before.next,370)
    assert.equal(before.action,'level')
    assert.equal(signals(s)[3],2)
    const manual=structuredClone(s)
    assert.ok(levelFrames(manual))
    assert.equal(manual.elapsed,0)
    assert.equal(manual.serviceTicks,0)
    assert.equal(manual.bins[1],45)
    for(const state of [s,manual]){
      tickLine(state,.5)
      assert.equal(state.elapsed,50)
      assert.equal(state.frameLeveled,14)
      assert.equal(state.bins[1],45)
      assert.ok(state.run&&!state.resumeRequired&&!blocked(state))
      assert.equal(dispatch(state),undefined)
      assert.equal(state.exchange,-1)
      untilStop(state)
      assert.equal(state.serviceTicks,0)
      assert.equal(state.count,20)
      assert.ok(Math.abs(state.recovered[1]-20*yieldKg(1,state.plan,10))<1e-6)
    }
    assert.equal(s.lastExit,manual.lastExit)
    assert.deepEqual(s.recovered,manual.recovered)
  }
})

test('frame cart requires AGV before the next whole set would exceed the weight limit',()=>{
  const s=start()
  beginBatch(s,32)
  deliverAndResume(s)
  untilStop(s)
  while(s.batch&&s.resumeRequired){
    Object.assign(s,{run:true,resumeRequired:false})
    untilStop(s)
  }
  const cart=frameCart(s)
  assert.ok(cart.held&&cart.overWeight&&cart.kg<100&&cart.nextKg>100)
  assert.equal(cart.action,'change')
  assert.equal(s.frameSets,30)
  assert.equal(dispatch(s),'Frame cart')
  advanceExchange(s,8)
  assert.ok(s.resumeRequired&&!canPlay(s,true))
  s.resumeRequired=false
  assert.equal(s.frameSets,0)
  assert.equal(frameCart(s).height,0)
  assert.equal(s.bins[1],0)
  assert.ok(!blocked(s)&&!s.run)
  s.run=true
  untilStop(s)
  assert.equal(s.count,32)
  assert.equal(s.frameSets,2)
  assert.ok(Math.abs(s.bins[1]+cart.kg-s.recovered[1])<1e-6)
})

test('weight-only practice calls for a replacement and fully stacked light frames cannot be leveled forever',()=>{
  const s=start()
  s.bins[1]=80
  assert.equal(frameCart(s).action,'change')
  assert.equal(signals(s)[3],1)
  s.bins[1]=90
  assert.equal(signals(s)[3],2)
  s.frameSets=71
  assert.equal(frameCart(s).canLevel,false)
  s.bins[1]=100
  assert.ok(blocked(s))
  assert.equal(signals(s)[3],3)
})

test('the walk-behind truck uses the AGV yellow and black body finishes',async()=>{
  const {operator}=await import('../web/operator.js')
  const {createAGV,carrierFinish}=await import('../web/agv.js')
  const worker=operator()
  worker.pose(1,1,0,.014)
  for(const group of [worker.root,createAGV().chassis]){
    const materials=[]
    group.traverse(obj=>{if(obj.material)materials.push(obj.material)})
    for(const [color,metalness,roughness] of [carrierFinish.yellow,carrierFinish.black]){
      assert.ok(materials.some(m=>m.color.getHex()===color&&m.metalness===metalness&&m.roughness===roughness))
    }
  }
})

test('Infeed counts panels at departure, including work in flight and a partial last pallet',()=>{
  const s={recipeSize:25,count:0,time:0,baseCount:0,tail:[],pallet:0,run:false}
  const check=(remaining,size)=>{
    const view=palletView(s)
    assert.deepEqual([view.remaining,view.size],[remaining,size])
  }
  check(20,20)
  Object.assign(s,{pallet:20,count:8,time:5.2,tail:[3.8,41/48],run:true})
  check(10,20)
  s.tail[1]=42/48
  check(9,20)
  s.run=false
  check(9,20)
  Object.assign(s,{count:19,time:4.2,tail:[]})
  check(0,20)
  Object.assign(s,{baseCount:20,count:20,pallet:5,time:0})
  check(5,5)
  Object.assign(s,{count:21,time:0})
  check(4,5)
  Object.assign(s,{count:25,time:7})
  check(0,5)
  Object.assign(s,{pallet:0,time:0,count:0,baseCount:0,recipeSize:3})
  check(3,3)
})
