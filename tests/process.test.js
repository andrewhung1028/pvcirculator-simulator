import {test} from 'node:test'
import assert from 'node:assert/strict'
import {phase,available,advance,stops,displayPosition,seek,projectX} from '../web/process.js'
import {plans} from '../web/layout.js'
test('All seven Premium stations align with camera targets and playback',()=>{
  assert.deepEqual(stops.map(s=>s.short),['Infeed','Measurement','Junction box','Frame','Milling I','Milling II','Glass outfeed'])
  stops.forEach((s,i)=>{
    assert.equal(phase(s.at),i)
    assert.equal(phase(s.at+.999),i)
    if(i>0)assert.ok(s.pin[0]>stops[i-1].pin[0])
  })
  assert.equal(phase(7),6)
  assert.equal(phase(1.5,'Basic'),0)
})
test('The displayed footprint and animation use the same removed lengths and timing',()=>{
  for(const plan of ['Premium','Basic','Economic']){
    const length=projectX(10.1,plan)-projectX(-10,plan)
    assert.ok(Math.abs(length-plans[plan].length)<.001)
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
  finish(parent,batches,geometry)
  const surface=color=>geometry[1+batches.findIndex(([style])=>style[2]===color)].obj
  const paint=surface(0xfcfcfb).material
  assert.equal(paint.color.getHex(),0xfcfcfb)
  assert.equal(paint.roughness,.52)
  assert.equal(paint.metalness,.055)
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
})
