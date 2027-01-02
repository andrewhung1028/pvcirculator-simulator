// npm run dev first. Only simulate network failures on the local test server.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const url='http://127.0.0.1:4272/'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage()
  const errors=[],requests=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.on('request',r=>requests.push(r.url()))
  const count=part=>requests.filter(s=>s.endsWith('-'+part+'.gz')||s.endsWith('-'+part+'.bin')).length
  const shown=mark=>page.waitForFunction(name=>performance.getEntriesByName(name).length>0,mark)
  const first=await page.goto(url)
  assert.match(first.headers()['cache-control'],/no-store/)
  await shown('rendered-3d')
  assert.equal(count('line'),1)
  assert.equal(count('motion'),1)
  assert.equal(count('rendered'),1)
  await shown('process-ready')
  assert.equal(count('components'),1)
  assert.equal(count('junction-detail'),0)
  assert.equal(await page.getAttribute('#rendered','aria-pressed'),'true')
  assert.ok(await page.isHidden('#component-load'))
  assert.ok(await page.evaluate(()=>{
    const [paint]=performance.getEntriesByName('rendered-3d')
    const [ready]=performance.getEntriesByName('process-ready')
    const file=performance.getEntriesByType('resource').find(r=>r.name.endsWith('-components.bin'))
    return file.startTime>=paint.startTime&&file.responseEnd<=ready.startTime&&!performance.getEntriesByName('process-3d').length
  }))
  await page.evaluate(()=>{
    window.loadingShown=false
    const el=document.querySelector('#component-load')
    new MutationObserver(()=>{if(!el.hidden)window.loadingShown=true}).observe(el,{attributes:true})
    document.querySelector('#process').click()
  })
  await shown('process-3d')
  assert.equal(await page.evaluate(()=>window.loadingShown),false)
  assert.equal(count('components'),1)
  console.log('PASS automatic detail after Rendered, no action, view change or loading flash')
  await page.goto(url)
  await shown('process-ready')
  const files=await page.evaluate(()=>performance.getEntriesByType('resource')
    .filter(e=>new URL(e.name).pathname.startsWith('/v-')).map(e=>[e.name,e.transferSize]))
  assert.ok(files.length>=7)
  for(const [name,n] of files)assert.equal(n,0,name)
  console.log('PASS one line preload and cached repeat including Process')
  requests.length=0
  await page.route('**/*-showroom.js',r=>r.fulfill({status:404}),{times:1})
  await page.goto(url)
  await shown('rendered-3d')
  assert.equal(requests.filter(path=>path===url+'showroom.js').length,1)
  assert.equal(await page.locator('#stage canvas').count(),1)
  console.log('PASS stale HTML during a rollout uses the current bundle once')
  await shown('process-ready')
  requests.length=0
  // A failed speculative transfer leaves Rendered usable. The click
  // retries automatically, then exposes Retry only on foreground failure.
  const failure=page.waitForEvent('requestfailed',r=>r.url().endsWith('-components.bin'))
  await page.route('**/*-components.bin',r=>r.abort(),{times:2})
  await page.goto(url)
  await failure
  await page.waitForTimeout(150)
  assert.ok(await page.isVisible('#stage canvas'))
  assert.ok(await page.isHidden('#component-load'))
  assert.equal(count('components'),1)
  await page.evaluate(()=>document.querySelector('#process').click())
  await page.waitForSelector('#component-load button:visible')
  await page.click('#component-load button')
  await shown('process-3d')
  assert.ok(await page.isVisible('#stage canvas'))
  const attempts=count('components')
  assert.equal(attempts,3)
  await page.click('#rendered')
  await page.click('#process')
  await page.waitForSelector('#stage canvas:visible')
  assert.equal(count('components'),attempts)
  console.log('PASS retry and reuse of Process detail')
  requests.length=0
  // Click while the shared bytes are still on the wire. Keep the
  // motion-only stream stalled until the full Process frame is visible.
  let share,move
  const sharedGate=new Promise(resolve=>share=resolve)
  const motionGate=new Promise(resolve=>move=resolve)
  await page.route('**/*-rendered.bin',async route=>{
    await sharedGate
    await route.continue()
  },{times:1})
  await page.route('**/*-motion.bin',async route=>{
    await motionGate
    await route.continue()
  },{times:1})
  const fineRequest=page.waitForRequest('**/*-components.bin')
  const motionRequest=page.waitForRequest('**/*-motion.bin')
  const motionResponse=page.waitForResponse('**/*-motion.bin')
  await page.goto(url,{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>document.querySelector('#loading').hidden)
  await page.evaluate(()=>document.querySelector('#process').click())
  await fineRequest
  share()
  await shown('process-3d')
  await motionRequest
  assert.ok(await page.isVisible('#stage canvas'))
  assert.ok(await page.isHidden('#component-load'))
  await page.click('#in')
  await page.click('#rendered')
  await shown('rendered-3d')
  move()
  await (await motionResponse).finished()
  await page.click('#process')
  await page.waitForSelector('#stage canvas:visible')
  assert.ok(await page.evaluate(()=>{
    const end=performance.getEntriesByName('process-3d')[0].startTime
    return performance.getEntriesByType('resource').find(r=>r.name.endsWith('-motion.bin')).startTime>=end
  }))
  for(const file of ['rendered','components','motion'])assert.equal(count(file),1,file)
  console.log('PASS first-frame Process completes before motion-only indices, including zoom and return')
  requests.length=0
  // Hold the shared layer until after a real zoom repaint. Zoom alone
  // must not switch modes. A blocked decoder must reuse the same downloads.
  await page.addInitScript(()=>{
    window.decoderStarts=window.decodedLines=0
    window.Worker=class extends Worker{
      constructor(url,options){
        const decoder=String(url).endsWith('-decoder.js')
        if(decoder){
          window.decoderStarts++
          if(sessionStorage.getItem('test-decoder')==='blocked')throw new DOMException('Worker blocked','SecurityError')
        }
        super(url,options)
        if(decoder)this.addEventListener('message',event=>{
          if(event.data?.sets?.intake)window.decodedLines++
        })
      }
    }
  })
  for(const mode of ['zoom','blocked','stay']){
    let releaseBase
    const pendingBase=new Promise(resolve=>{releaseBase=resolve})
    await page.route('**/*-rendered.bin',async route=>{
      await pendingBase
      await route.continue()
    },{times:1})
    await page.evaluate(mode=>sessionStorage.setItem('test-decoder',mode),mode)
    const requested=page.waitForRequest('**/*-components.bin')
    await page.goto(url,{waitUntil:'domcontentloaded'})
    await page.waitForFunction(()=>document.querySelector('#loading').hidden&&document.querySelector('#pins .pin:not([hidden])')?.style.transform)
    await page.evaluate(async()=>{
      const pin=document.querySelector('#pins .pin:not([hidden])')
      const prev=pin.style.transform
      document.querySelector('#in').click()
      while(prev===pin.style.transform)await new Promise(requestAnimationFrame)
      await new Promise(requestAnimationFrame)
      document.querySelector('#out').click()
    })
    await requested
    assert.equal(await page.getAttribute('#rendered','aria-pressed'),'true')
    assert.ok(await page.isHidden('#component-load'))
    if(mode!=='stay'){
      await page.evaluate(()=>document.querySelector('#process').click())
      await page.waitForSelector('#component-load:visible')
    }
    releaseBase()
    if(mode==='stay'){
      await shown('rendered-3d')
      await shown('process-ready')
      assert.ok(await page.isVisible('#stage canvas'))
      assert.equal(await page.getAttribute('#rendered','aria-pressed'),'true')
      await page.click('#process')
    }
    await shown('process-3d')
    assert.ok(await page.isVisible('#stage canvas'))
    for(const file of ['components','rendered'])assert.equal(count(file),1,file)
    assert.equal(await page.evaluate(()=>window.decoderStarts),mode==='stay'?0:1)
    assert.equal(await page.evaluate(()=>window.decodedLines),mode==='zoom'?1:0)
    console.log('PASS desktop zoom and Process, '+mode)
    requests.length=0
  }
  // Force fine data to arrive first. Switching back mid-download must
  // leave Rendered usable and must not issue a second request for either.
  let release
  const gate=new Promise(resolve=>release=resolve)
  await page.route('**/*-rendered.bin',async route=>{
    await gate
    await route.continue()
  },{times:1})
  await page.goto(url)
  const received=page.waitForResponse('**/*-components.bin')
  await page.click('#process')
  await (await received).finished()
  await page.click('#rendered')
  release()
  await shown('rendered-3d')
  await page.click('#process')
  await shown('process-3d')
  assert.equal(count('rendered'),1)
  assert.equal(count('components'),1)
  console.log('PASS early Process switch, reversed response order and rapid return')
  assert.equal(count('junction'),0)
  assert.equal(count('junction-detail'),0)
  const select=async label=>{
    await page.click('[data-page=configure]')
    await page.getByRole('button',{name:label,exact:true}).click()
    await page.click('#apply')
    await page.locator('h1').filter({hasText:label}).waitFor()
  }
  await select('3.0 Premium')
  await page.click('#process')
  await page.waitForSelector('#stage canvas:visible')
  assert.equal(count('junction'),1)
  assert.equal(count('junction-detail'),1)
  await select('3.0 Standard')
  await select('3.0 Premium')
  await page.waitForSelector('#stage canvas:visible')
  for(const file of ['rendered','components','junction','junction-detail'])assert.equal(count(file),1,file)
  console.log('PASS Premium adds only its own station and reuses the common layers')
  requests.length=0
  let finish
  const held=new Promise(resolve=>finish=resolve)
  const started=page.waitForRequest('**/*-components.bin')
  await page.route('**/*-components.bin',async route=>{
    await held
    await route.continue()
  },{times:1})
  await page.goto(url)
  await started
  await shown('rendered-3d')
  assert.ok(await page.isVisible('#stage canvas'))
  assert.ok(await page.isHidden('#component-load'))
  await page.click('#in')
  await page.click('#process')
  await page.waitForSelector('#component-load:visible')
  finish()
  await shown('process-3d')
  assert.equal(count('components'),1)
  console.log('PASS click while downloading reuses one in-flight request')
  requests.length=0
  await page.goto(url)
  await shown('process-ready')
  await select('3.0 Premium')
  await page.waitForFunction(()=>performance.getEntriesByName('process-ready').length===2)
  assert.equal(await page.getAttribute('#rendered','aria-pressed'),'true')
  await page.click('#process')
  await shown('process-3d')
  for(const file of ['rendered','components','junction','junction-detail'])assert.equal(count(file),1,file)
  console.log('PASS Premium preloads the additional junction after its Rendered frame')
  requests.length=0
  await page.addInitScript(()=>Object.defineProperty(navigator,'connection',{value:{saveData:true}}))
  await page.goto(url,{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>document.querySelector('#loading').hidden)
  await page.evaluate(()=>document.querySelector('#in').click())
  await shown('rendered-3d')
  await page.hover('#process')
  await page.waitForTimeout(220)
  assert.equal(count('components'),0)
  await page.click('#process')
  await shown('process-3d')
  assert.equal(count('components'),1)
  console.log('PASS data saver fetches only after a click')
  requests.length=0
  await page.route('**/*-rendered.bin',route=>route.fulfill({status:404}),{times:1})
  await page.goto(url)
  await shown('rendered-3d')
  assert.ok(requests.some(path=>path.endsWith('-rendered.gz')))
  console.log('PASS gzip mirror fallback')
  requests.length=0
  await page.goto(url+'?model=mobile')
  await page.waitForSelector('#mobile-busy',{state:'hidden'})
  assert.equal(count('line'),0)
  assert.equal(count('motion'),0)
  assert.equal(count('rendered'),0)
  assert.equal(count('components'),0)
  assert.equal(count('mobile-dc10'),1)
  assert.deepEqual(errors,[])
  console.log('PASS independent Mobile entry')
}finally{await browser.close()}
