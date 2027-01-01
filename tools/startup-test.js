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
  const count=part=>requests.filter(s=>s.endsWith('-'+part+'.gz')).length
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
  await page.route('**/*-components.gz',r=>r.abort(),{times:1})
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
  await page.goto(url+'?model=mobile')
  await page.waitForSelector('#mobile-busy',{state:'hidden'})
  assert.equal(count('line'),0)
  assert.equal(count('rendered'),0)
  assert.equal(count('components'),0)
  assert.equal(count('mobile-dc10'),1)
  assert.deepEqual(errors,[])
  console.log('PASS independent Mobile entry')
}finally{await browser.close()}
