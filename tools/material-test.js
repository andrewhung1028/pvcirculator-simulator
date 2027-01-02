// Regression coverage for the actual 3D hit targets. Only use the sandbox.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'

const origin='http://127.0.0.1:'+Number(process.env.PORT||4272)
const info=await fetch(origin+'/api/ces',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:'{"action":"info"}'})
assert.equal((await info.json()).sandbox,true)
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const errors=[]
async function open(width,height,touch=false){
  const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'})
  p.on('pageerror',e=>errors.push(e.message))
  p.setDefaultTimeout(10000)
  await p.goto(origin,{waitUntil:'domcontentloaded'})
  await p.waitForSelector('.pin:visible')
  return p
}
async function material(p,key){
  await p.waitForSelector('#card .sample[data-material="'+key+'"]')
  await p.locator('.sample img').evaluate(img=>img.decode())
  assert.equal(await p.locator('.sample figcaption').count(),0)
  assert.equal(await p.locator('.sample img').getAttribute('src'),'/sample-'+key+'.webp')
  const fields=await p.locator('.material-data div').evaluateAll(rows=>rows.map(row=>[row.querySelector('dt').textContent,row.querySelector('dd').textContent]))
  assert.equal(fields.length,10)
  for(const [label,value] of fields)assert.equal(value,label==='Sample photo'?'Shown above':'Pending verification',label)
}
try{
  const p=await open(1440,1000)
  // These seven collection targets belong to the 2.2 Premium Operator view.
  await p.click('[data-page=configure]')
  await p.getByRole('button',{name:'2.2 Premium',exact:true}).click()
  await p.click('#apply')
  await p.waitForSelector('#pins .pin:nth-child(3):visible')
  for(const [x,y,key] of [[455,535,'junction'],[643,541,'frames'],[813,509,'backsheet'],
    [874,505,'backsheet'],[969,487,'eva'],[1021,489,'powder'],[1097,453,'glass']]){
    await p.mouse.click(x,y)
    await material(p,key)
    assert.equal(await p.locator('#elapsed').innerText(),'0:00')
    await p.click('#back')
    await p.waitForSelector('.pin:visible')
  }
  await p.click('#pins .pin:nth-child(3)')
  assert.equal(await p.locator('#card h2').innerText(),'Junction box removal')
  await p.click('#bags')
  await p.click('#process')
  await p.waitForSelector('#stage:not(.studio) canvas')
  await p.mouse.dblclick(834,418)
  await p.waitForSelector('#detail-back:visible')
  await p.click('#detail-back')
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  await p.mouse.click(834,418)
  await material(p,'junction')
  await p.keyboard.press('Escape')
  assert.equal(await p.locator('#card h2').innerText(),'Junction box removal')
  assert.equal(await p.getAttribute('#bags','aria-pressed'),'true')
  const mobile=await open(390,844,true)
  await mobile.tap('#stations button:nth-child(6)')
  await mobile.tap('#bags')
  for(const key of ['eva','powder']){
    const label=mobile.locator('.bag-label[data-material="'+key+'"]')
    await label.waitFor({state:'visible'})
    const {x,y,width,height}=await label.boundingBox()
    await mobile.touchscreen.tap(x+width/2,y+height/2)
    await material(mobile,key)
  }
  await mobile.tap('#back')
  assert.equal(await mobile.locator('#card h2').innerText(),'Milling II · Cell layer')
  await mobile.close()
  await p.close()
  const tour=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'})
  tour.on('pageerror',e=>errors.push(e.message))
  await tour.goto(origin+'/?model=mobile&view=process',{waitUntil:'domcontentloaded'})
  await tour.waitForSelector('#mobile-labels .pin:visible')
  for(const [x,y,key,station] of [[575,530,'frames',3],[865,653,'backsheet',4],
    [956,645,'backsheet',4],[1047,641,'eva',5],[1141,639,'powder',5],[1217,390,'glass',7]]){
    await tour.mouse.click(x,y)
    await material(tour,key)
    assert.equal(await tour.innerText('#card .cardnum'),'0'+station+' / 07')
    assert.equal(await tour.innerText('#elapsed'),'0:00')
    await tour.click('#back')
  }
  await tour.click('#stations button:nth-child(5)')
  await tour.click('#mobile-dust')
  for(const [i,key] of ['backsheet','backsheet','eva','powder'].entries()){
    await tour.locator('#mobile-stage .bag-label').nth(i).click()
    await material(tour,key)
    await tour.keyboard.press('Escape')
    assert.equal(await tour.innerText('#card h2'),'Dust collection')
  }
  await tour.close()
  const phone=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'})
  phone.on('pageerror',e=>errors.push(e.message))
  await phone.goto(origin+'/?model=mobile&view=process',{waitUntil:'domcontentloaded'})
  await phone.waitForSelector('#mobile-labels .pin:visible')
  // The powder card close control sits almost directly over the glass tray.
  for(const [x,y,key] of [[309,423,'powder'],[342,360,'glass']]){
    await phone.touchscreen.tap(x,y)
    await material(phone,key)
    await phone.tap('#back')
    await phone.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
  }
  await phone.touchscreen.tap(342,360)
  await phone.touchscreen.tap(342,360)
  assert.equal(await phone.innerText('#card h2'),'Glass outfeed')
  assert.deepEqual(errors,[])
  console.log('PASS seven 3D outlets, original 03 card, Process detail, phone filter and cyclone, six Mobile outlets and bag labels')
}finally{
  await browser.close()
}
