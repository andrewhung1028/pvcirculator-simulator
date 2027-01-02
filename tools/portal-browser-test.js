// Exercise the built application with isolated HTTP routing. No outgoing requests.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright'
import {fixtures,origin} from '../tests/portal-fixtures.js'
let today=8
const f=await fixtures(()=>new Date(Date.UTC(2027,3,today,2,0,count)))
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH||undefined})
const errors=[]
let count=0
const types={html:'text/html',js:'text/javascript',css:'text/css',woff2:'font/woff2',svg:'image/svg+xml'}
const csp=JSON.parse(readFileSync('vercel.json')).headers[0].headers.find(h=>h.key==='Content-Security-Policy').value
async function pageFor(who,staff,width=1340){
  const context=await browser.newContext({viewport:{width,height:950},timezoneId:'Asia/Taipei',serviceWorkers:'block'})
  if(who){
    const [name,value]=who.cookie.split('=')
    await context.addCookies([{name,value,url:origin,secure:true,sameSite:'Strict',httpOnly:true}])
  }
  await context.route('**/*',async route=>{
    const request=route.request()
    const url=new URL(request.url())
    if(url.origin!==origin){errors.push('External request');return route.abort()}
    if(url.pathname==='/api/ces'){
      const r=await f.http(request.postDataJSON(),await request.headerValue('cookie')||'',{'x-vercel-forwarded-for':'192.0.2.'+(++count)})
      const headers={...r.headers}
      if(headers['Set-Cookie']){headers['Set-Cookie']=headers['Set-Cookie'].join('\n')}
      return route.fulfill({status:r.statusCode,headers,json:r.data})
    }
    const name=url.pathname.slice(1)||'index.html'
    if(!/^(?:v-[0-9a-f]{16}-)?(index\.html|showroom\.js|app\.css|wordmark\.svg|portal\.(js|css|html)|Manrope\.woff2|brand\.svg)$/.test(name))return route.abort()
    await route.fulfill({path:'dist/'+name,contentType:types[name.split('.')[1]],headers:{'Content-Security-Policy':csp}})
  })
  context.setDefaultTimeout(9000)
  context.on('page',page=>{
    page.on('pageerror',err=>errors.push(err.message))
    page.on('dialog',dialog=>dialog.accept())
  })
  const page=await context.newPage()
  await page.goto(origin+'/portal.html'+(staff?'?staff':''))
  await page.locator('#orders,#login').first().waitFor({state:'attached'})
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  return page
}
async function openSettings(p,scope=''){
  await p.click('#account.signed-in')
  const link=p.locator('#profile #my-setting')
  await link.waitFor()
  assert.equal(await link.getAttribute('href'),'/portal.html?settings'+(scope?'#scope='+scope:''))
  const [tab]=await Promise.all([p.context().waitForEvent('page'),link.click()])
  await tab.locator('#settings-device').waitFor()
  assert.equal(await tab.innerText('#title'),'My Setting')
  assert.equal(await tab.locator('#settings-staff,#settings-order,#team,#orders').count(),0)
  assert(await tab.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  return tab
}
async function refresh(p){
  const ready=p.waitForResponse(r=>r.url().endsWith('/api/ces')&&['portal-overview','portal-customer'].includes(r.request().postDataJSON().action))
  await p.locator('#refresh').click()
  await ready
  await p.locator('#notice').filter({hasNotText:'Checking access'}).waitFor()
}
async function change(p,op,value,kind='CS02',reason){
  const form=p.locator('form[data-kind="'+kind+'"]')
  if(!await form.isVisible())await form.locator('..').locator('summary').click()
  await form.locator('[name=operation]').selectOption(op)
  if(value)await form.locator(kind==='CS04'?'[name=date]':'[name=value]').fill(value)
  if(reason){
    await form.locator('[name=cause]').fill(reason)
    await form.locator('[name=actionPlan]').fill('Repeat inspection and update the schedule')
  }
  await form.locator('[name=evidence]').fill(kind==='CS04'?'Schedule revision':'Private machining report')
  const saved=p.waitForResponse(r=>r.url().endsWith('/api/ces')&&r.request().postDataJSON().action==='portal-change')
  await form.locator('button').click()
  assert.equal((await saved).status(),200)
  await p.locator('#notice').filter({hasText:'Saved.'}).waitFor()
}
const shot=async(page,name)=>{if(process.env.PORTAL_CAPTURE)await page.screenshot({path:process.env.PORTAL_CAPTURE+'/'+name+'.png',fullPage:true})}
try{
  const guest=await pageFor(null,false,390)
  await guest.getByText('Sign in with a passkey',{exact:true}).waitFor()
  const cdp=await guest.context().newCDPSession(guest)
  await cdp.send('WebAuthn.enable')
  await cdp.send('WebAuthn.addVirtualAuthenticator',{options:{protocol:'ctap2',transport:'internal',
    hasResidentKey:true,hasUserVerification:true,isUserVerified:true,automaticPresenceSimulation:true}})
  const target=f.A,issuer=f.pm
  const contact=await target.control('prepare-activation',{issuer:issuer.id,org:target.org,firstOwner:false,verified:true,
    ms03:'Order',email:'member@setup.example',expires:new Date(Date.now()+3600000).toISOString()})
  const issued=await f.http({action:'portal-issue',contact:contact.id,scope:target.scope},issuer.cookie)
  assert.equal(issued.statusCode,200)
  await guest.locator('a[href*="activate"]').click()
  await guest.locator('#equipment').fill(issued.data.account)
  await guest.locator('#initial').fill(issued.data.password)
  await guest.locator('form button').click()
  await guest.locator('#proof').fill(contact.verificationCode)
  assert.equal(await guest.locator('#admin').count(),0)
  await guest.locator('form button').click()
  await guest.locator('#task-pane').getByText('No equipment assigned').waitFor()
  const settings=await openSettings(guest)
  assert.doesNotMatch(await settings.innerText('#view'),/SO-2027-001|Organization A/)
  await guest.goto(origin+'/portal.html')
  await guest.getByRole('heading',{name:'No equipment assigned',exact:true}).waitFor()
  assert.equal(await guest.locator('#orders').count(),0)
  const {rows:[member]}=await f.db.query('SELECT reader FROM pv_role_current WHERE customer=$1',[contact.id])
  const invitation=await f.http({action:'portal-member',scope:target.scope,operation:'invite',current:'pre',
    phase:'pre',revision:0,reader:member.reader,roles:['R03']},f.buyer.cookie)
  assert.equal(invitation.statusCode,200)
  await settings.bringToFront()
  await refresh(settings)
  await settings.getByText('Accept invitation',{exact:true}).click()
  await settings.getByText('Access updated.',{exact:false}).waitFor()
  assert.equal(await settings.locator('#team').count(),0)
  await settings.locator('#logout').click()
  await settings.getByText('Signed out.').waitFor()
  await settings.close()
  await guest.bringToFront()
  await guest.locator('#login').click()
  const overview=guest.locator('#task-pane')
  await overview.getByText(/SO-2027-001/).waitFor()
  await overview.locator('[data-overview-panel=orders] .ch-main[data-area=orders]').waitFor()
  assert.equal(await overview.locator('#my-support,[data-manual-help],[data-read],[data-manual-access],[data-quick-plc],.ch-more,[data-area=documents],[data-area=guide],[data-area=training],[data-area=support]').count(),0)
  for(const key of ['tasks','updates','orders']){
    await overview.locator('[data-overview-tab="'+key+'"]').click()
    await overview.locator('[data-overview-panel="'+key+'"]').waitFor()
    assert.equal(await overview.locator('[data-overview-panel]:visible').count(),1)
  }
  const memberSettings=await openSettings(guest,target.scope)
  assert.match(await memberSettings.innerText('#view'),/SO-2027-001/)
  await memberSettings.close()
  await guest.bringToFront()
  await guest.goto(origin+'/portal.html')
  await guest.getByText('SO-2027-001',{exact:true}).waitFor()
  const pm=await pageFor(f.pm,true)
  await change(pm,'record','34.40')
  await change(pm,'submit')
  const qa=await pageFor(f.qa,true)
  await change(qa,'verify')
  await refresh(pm)
  await change(pm,'publish')
  const buyer=await pageFor(f.buyer,false,390)
  await buyer.getByText('34.40%',{exact:true}).waitFor()
  for(const value of ['35.45','36.50','38.60']){today++;await change(pm,'record',value)}
  await pm.getByText('Draft · 3 changes').waitFor()
  await refresh(buyer)
  assert.doesNotMatch(await buyer.locator('body').innerText(),/38.60|Private|MS07|Draft/)
  await refresh(guest)
  await guest.getByText('34.40%',{exact:true}).waitFor()
  await guest.locator('#logout').click()
  await guest.getByText('Signed out.').waitFor()
  await shot(pm,'overview')
  await shot(buyer,'customer')
  const release=async(reason)=>{
    await change(pm,'submit',null,'CS02',reason)
    await refresh(qa)
    await change(qa,'verify')
    await refresh(pm)
    await change(pm,'publish')
    await refresh(buyer)
  }
  today=15
  await refresh(pm)
  await pm.getByText(/weekly review ·/i).waitFor()
  await shot(pm,'weekly')
  await release()
  await buyer.getByText('38.60%',{exact:true}).waitFor()
  today=18
  await change(pm,'record','44.90')
  await pm.getByText(/threshold reached/).waitFor()
  await shot(pm,'early')
  await release()
  await buyer.getByText('44.90%',{exact:true}).waitFor()
  today=19
  await change(pm,'record','43.85')
  await pm.getByText(/progress decrease/).first().waitFor()
  await shot(pm,'decrease')
  await release('Rework on one assembly')
  await buyer.getByText('43.85%',{exact:true}).waitFor()
  today=52
  await change(pm,'record','99.70')
  await release()
  today=53
  await change(pm,'record','100')
  await pm.getByText(/100% complete/).waitFor()
  await shot(pm,'completion')
  await shot(buyer,'prior')
  await release()
  await buyer.getByText('100.00%',{exact:true}).waitFor()
  const manager=await pageFor(f.manager,true)
  async function delivery(date,reason){
    await change(pm,'record',date,'CS04')
    if(reason){
      await shot(pm,'delay')
      await shot(buyer,'previous-date')
    }
    await change(pm,'submit',null,'CS04',reason)
    await refresh(qa)
    await change(qa,'verify',null,'CS04')
    await refresh(manager)
    await change(manager,'approve',null,'CS04')
    await refresh(pm)
    await change(pm,'publish',null,'CS04')
    await refresh(buyer)
    await buyer.getByText('Estimated · '+date,{exact:true}).waitFor()
  }
  await delivery('2027-06-30')
  today++
  await delivery('2027-07-07','Replacement component lead time')
  await shot(buyer,'released')
  const other=await pageFor(f.outsider,false)
  assert.doesNotMatch(await other.locator('body').innerText(),/34\.40|SO-2027-001|Organization A/)
  await f.A.revoke('readers',f.buyer.id)
  await refresh(buyer)
  await buyer.getByText('No equipment assigned').waitFor()
  assert.doesNotMatch(await buyer.locator('body').innerText(),/34\.40|SO-2027-001|Organization A/)
  await f.A.revoke('staff',f.pm.id)
  await pm.locator('#refresh').click()
  await pm.getByText('Sign in with Microsoft').waitFor()
  assert.doesNotMatch(await pm.locator('body').innerText(),/38\.60|SO-2027-001/)
  assert.deepEqual(errors,[])
  console.log('PASS · 6 isolated browser contexts · My Setting invitation and R03 access · weekly / early / rollback / 100% / delay · staff review / verification / publication / merging / customer isolation / revocation / virtual passkey registration, login and logout · no external requests')
}finally{
  await browser.close()
  await f.db.close()
}
