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
  assert.equal(count('rendered'),1)
  assert.equal(count('components'),0)
  await page.goto(url)
  await shown('rendered-3d')
  const files=await page.evaluate(()=>performance.getEntriesByType('resource')
    .filter(e=>new URL(e.name).pathname.startsWith('/v-')).map(e=>[e.name,e.transferSize]))
  assert.ok(files.length>=7)
  for(const [name,n] of files)assert.equal(n,0,name)
  console.log('PASS one line preload, no Process download and cached repeat')
  requests.length=0
  await page.route('**/*-showroom.js',r=>r.fulfill({status:404}),{times:1})
  await page.goto(url)
  await shown('rendered-3d')
  assert.equal(requests.filter(path=>path===url+'showroom.js').length,1)
  assert.equal(await page.locator('#stage canvas').count(),1)
  console.log('PASS stale HTML during a rollout uses the current bundle once')
  await page.route('**/*-components.bin',r=>r.abort(),{times:1})
  await page.click('#process')
  await page.waitForSelector('#component-load button:visible')
  await page.click('#component-load button')
  await shown('process-3d')
  assert.ok(await page.isVisible('#stage canvas'))
  const attempts=count('components')
  await page.click('#rendered')
  await page.click('#process')
  await page.waitForSelector('#stage canvas:visible')
  assert.equal(count('components'),attempts)
  console.log('PASS retry and reuse of Process detail')
  requests.length=0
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
  assert.equal(count('rendered'),0)
  assert.equal(count('components'),0)
  assert.equal(count('mobile-dc10'),1)
  assert.deepEqual(errors,[])
  console.log('PASS independent Mobile entry')
}finally{await browser.close()}
