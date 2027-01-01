// Built pages, isolated database, test-only identity provider and a virtual WebAuthn device.
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {generateKeyPairSync,sign,randomUUID} from 'node:crypto'
import {chromium} from 'playwright'
import {fixtures,origin,hash} from '../tests/portal-fixtures.js'

const f=await fixtures()
const target=await f.makeScope({equipment:'PVC-22-US-001',organization:'Haven',order:'SO-US'})
const staff=await f.employee(target,['report'],['M04'])
const approval=await target.control('prepare-activation',{firstOwner:true,org:target.org,issuer:staff.id,
  verified:true,ms02:'Owner nomination',ms03:'Approved equipment',email:'buyer@haven.example',expires:new Date(Date.now()+3600000).toISOString()})
const tenant=f.env.PVC_ENTRA_TENANT_ID,client=f.env.PVC_ENTRA_CLIENT_ID
const issuer='https://login.microsoftonline.com/'+tenant+'/v2.0'
const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048})
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url')
let params,identity=staff.principal
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader'],executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH||undefined})
const real=globalThis.fetch
globalThis.fetch=async(url,init)=>{
  if(String(url).endsWith('openid-configuration'))return Response.json({issuer,authorization_endpoint:issuer+'/authorize',
    token_endpoint:issuer+'/token',jwks_uri:issuer+'/keys',id_token_signing_alg_values_supported:['RS256']})
  if(String(url)===issuer+'/keys')return Response.json({keys:[{...publicKey.export({format:'jwk'}),kid:'isolated',alg:'RS256',use:'sig'}]})
  assert.equal(String(url),issuer+'/token')
  const body=new URLSearchParams(init.body)
  assert.equal(body.get('redirect_uri'),origin+'/portal.html')
  assert.equal(Buffer.from(hash(body.get('code_verifier')),'hex').toString('base64url'),params.get('code_challenge'))
  const now=Math.floor(Date.now()/1000)
  const claims={iss:issuer,sub:'staff',aud:client,oid:identity,tid:tenant,nonce:params.get('nonce'),iat:now,exp:now+3600}
  const input=encode({alg:'RS256',kid:'isolated'})+'.'+encode(claims)
  const signature=sign('sha256',Buffer.from(input),privateKey).toString('base64url')
  return Response.json({id_token:input+'.'+signature,token_type:'Bearer',access_token:'test-only',expires_in:1800})
}
const csp=JSON.parse(readFileSync('vercel.json')).headers[0].headers.find(h=>h.key==='Content-Security-Policy').value
const errors=[]
const shot=async(p,name,element=p)=>{
  if(process.env.PORTAL_CAPTURE)await element.screenshot({path:process.env.PORTAL_CAPTURE+'/'+name+'.png'})
}
let lastCustomer
async function clientPage(width){
  const context=await browser.newContext({viewport:{width,height:852},serviceWorkers:'block'})
  await context.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url())
    if(url.origin+url.pathname===issuer+'/authorize'){
      params=url.searchParams
      assert.equal(params.get('redirect_uri'),origin+'/portal.html')
      assert.equal(params.get('code_challenge_method'),'S256')
      return route.fulfill({contentType:'text/html',body:'<script>location.replace('+JSON.stringify(origin+'/portal.html#code=test&state='+params.get('state'))+')</script>'})
    }
    if(url.origin!==origin)return route.abort()
    if(url.pathname==='/api/ces'){
      const body=req.postDataJSON()
      const r=await f.http(body,await req.headerValue('cookie')||'')
      if(body.action==='portal-customer'&&r.statusCode===200)lastCustomer=r.data
      const headers={...r.headers}
      if(headers['Set-Cookie'])headers['Set-Cookie']=headers['Set-Cookie'].join('\n')
      return route.fulfill({status:r.statusCode,headers,json:r.data})
    }
    const file=url.pathname.slice(1)||'index.html'
    if(file.endsWith('.gz'))return route.abort() // Skip unrelated 3D assets.
    if(!/^[\w.-]+$/.test(file)||!existsSync('dist/'+file))return route.abort()
    return route.fulfill({path:'dist/'+file,headers:{'Content-Security-Policy':csp}})
  })
  const p=await context.newPage()
  p.on('pageerror',err=>errors.push(err.message))
  p.on('dialog',d=>d.accept())
  p.setDefaultTimeout(12000)
  return p
}
async function checkAccountIcon(p){
  await p.waitForFunction(()=>{
    const account=document.querySelector('#account.signed-in')
    const icon=account?.querySelector('svg')
    return icon && getComputedStyle(account).backgroundColor==='rgb(0, 0, 0)' &&
      getComputedStyle(icon).stroke==='rgb(255, 255, 255)'
  })
}
async function open(p){
  await p.goto(origin,{waitUntil:'domcontentloaded'})
  await p.locator('#account').click()
  await p.locator('#signin').waitFor()
  assert.equal(await p.locator('#account.signed-in').count(),0)
  assert.equal(await p.locator('#register').count(),0)
  assert(await p.locator('dialog').evaluate(e=>e.scrollWidth<=e.clientWidth&&e.getBoundingClientRect().right<=innerWidth))
}
async function logout(p){
  await p.locator('#logout').click()
  await p.getByText('Signed out.').waitFor()
}
try{
  const p=await clientPage(1366)
  await open(p)
  await shot(p,'Sign-in',p.locator('dialog'))
  await p.getByRole('button',{name:'Sign in with Microsoft'}).click()
  await p.locator('[data-area="activation"]').waitFor()
  assert.equal(await p.locator('[data-area="staff"]').count(),0)
  await p.locator('[data-area="activation"]').click()
  await p.locator('#work-activation [data-settings]').click()
  await p.getByText('Issue initial password',{exact:true}).click()
  const account=await p.locator('#issued-account').innerText()
  const password=await p.locator('#issued-password').innerText()
  assert.equal(account,'pvc-22-US-001@pvcirculator.com')
  assert.equal(password.length,24)
  await p.locator('#done').click()
  await p.getByText('Reissue initial password',{exact:true}).waitFor()
  assert(!(await p.locator('body').innerText()).includes(password))
  await logout(p)
  console.log('PASS · Staff · shared entry, test OIDC, scoped issue, one-time display and logout')
  identity=randomUUID()
  const platform={tenant,client,principal:identity,email:'admin@example.test',verified:true,role:'M01'}
  await p.locator('#login').click()
  await p.getByText('Microsoft sign-in succeeded. This account has no active staff access.').waitFor()
  const targetId=await f.act('grant-platform',platform)
  await open(p)
  await p.locator('#staff-login').click()
  await p.getByText('Manufacturer Administrator',{exact:true}).waitFor()
  await p.getByText('No orders assigned',{exact:true}).waitFor()
  assert.equal(await p.innerText('#workspace-tag'),'M01 · Active')
  assert.equal(await p.locator('#orders,[data-issue],#team,#task-pane form,#task-toggle,#task-size').count(),0)
  assert.deepEqual(await p.locator('#task-pane [data-area]').evaluateAll(nodes=>nodes.map(n=>n.dataset.area).sort()),
    ['account','activation','alerts','customers','delivery','documents','guide','history','orders','recent','reviews','staff','tasks'])
  await p.click('[data-read=maintenance]')
  await p.locator('[data-book=maintenance][open]').waitFor()
  assert.equal(await p.locator('[data-file]').count(),0)
  await p.click('[data-dismiss=documents]')
  assert.doesNotMatch(await p.locator('#task-pane').innerText(),/Haven|SO-US|buyer@|Review queue|My account ID/)
  await checkAccountIcon(p)
  await shot(p,'M01-Overview')
  await p.click('[data-area="tasks"]')
  await p.getByText('Role guide').waitFor()
  await p.click('#task-minimize')
  await p.click('#restore-pane')
  await p.getByText('Role guide').waitFor()
  await p.click('[data-dismiss=tasks]')
  await p.click('#task-minimize')
  await p.click('#account')
  await p.click('#open-workspace')
  await p.setViewportSize({width:375,height:800})
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await shot(p,'M01-Mobile')
  await p.click('[data-area="staff"]')
  const staffUI=p.frameLocator('#people')
  const act=name=>staffUI.locator('[data-action="'+name+'"]').first().click()
  await staffUI.locator('#name').waitFor()
  await shot(p,'M01-Add-Mobile')
  await p.setViewportSize({width:1366,height:852})
  await p.locator('#task-pane').waitFor()
  assert(Math.abs((await p.locator('#task-pane').boundingBox()).width-1366/4)<2)
  await shot(p,'M01-Add')
  await staffUI.locator('#name').fill('Isolated PM')
  await p.click('#plc-toggle')
  await p.click('[data-area=orders]')
  await p.click('[data-area=activation]')
  await p.click('[data-area=orders]')
  assert.equal(await p.locator('[data-switch=orders]').count(),1)
  assert(await p.locator('#hmi').isVisible())
  assert(await p.locator('#task-pane').isVisible())
  assert.equal(await p.locator('dialog[open]').count(),0)
  await p.click('[data-area=staff]')
  assert.equal(await staffUI.locator('#name').inputValue(),'Isolated PM')
  await p.click('#hmi-close')
  await p.evaluate(()=>window.dispatchEvent(new Event('pagehide')))
  await p.locator('#people').waitFor({state:'hidden'})
  await p.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})))
  await staffUI.locator('#name').waitFor()
  await p.waitForFunction(()=>document.querySelector('#people').contentDocument.getElementById('name')?.value==='Isolated PM')
  await staffUI.locator('#mail').fill('pm@example.test')
  await staffUI.locator('#principal').fill(randomUUID())
  await staffUI.locator('#dept').selectOption('3')
  await act('next')
  assert.equal(await staffUI.locator('#r').inputValue(),'3')
  for(let i=0;i<12;i++){
    await staffUI.locator('#r').selectOption(String(i))
    assert.equal(await staffUI.locator('#r').inputValue(),String(i))
  }
  await staffUI.locator('#r').selectOption('3')
  await staffUI.locator('#scope').selectOption({index:1})
  await staffUI.locator('#end').fill(new Date(Date.now()+86400000*30).toISOString().slice(0,10))
  await staffUI.locator('#why').fill('Isolated role test')
  await act('next')
  await act('reduce')
  await shot(p,'M01-Permissions')
  await act('full')
  await p.locator('body.ws-wide').waitFor()
  await act('next')
  await staffUI.getByText('Confirm assignment').waitFor()
  await shot(p,'M01-Confirm')
  await act('next')
  await staffUI.getByText('Access activated').waitFor()
  await act('directory')
  await act('suspend-0')
  await act('apply-0')
  await staffUI.getByText('Suspended',{exact:true}).first().waitFor()
  await act('revoke-0')
  await act('apply-0')
  await staffUI.locator('.record').getByText('Revoked',{exact:true}).waitFor()
  await act('overview')
  await p.locator('[data-area="staff"]').waitFor()
  console.log('PASS · M01 direct assignment, restrict actions, suspend, revoke, 25% split and full view')
  await f.act('revoke-platform',{...platform,target:targetId})
  await p.click('#account')
  await p.locator('#signin').waitFor()
  assert.equal(await p.locator('#account.signed-in').count(),0)
  assert(await p.locator('#task-pane').isHidden())
  assert.equal(await p.locator('#workspace-list').textContent(),'')
  await p.goto(origin+'/portal.html?staff')
  await p.locator('#login').waitFor()
  await p.locator('#refresh').click()
  await p.locator('#login').waitFor()
  assert.equal(await p.locator('.staff-profile').count(),0)
  console.log('PASS · Microsoft staff · unassigned, M01 overview only, no customer data, live revocation')
  const g=await clientPage(390)
  const cdp=await g.context().newCDPSession(g)
  await cdp.send('WebAuthn.enable')
  await cdp.send('WebAuthn.addVirtualAuthenticator',{options:{protocol:'ctap2',transport:'internal',
    hasResidentKey:true,hasUserVerification:true,isUserVerified:true,automaticPresenceSimulation:true}})
  await open(g)
  await shot(g,'Mobile',g.locator('dialog'))
  await g.getByText('Use your equipment account').click()
  await g.locator('#equipment').waitFor()
  await shot(g,'First-sign-in')
  await g.locator('#equipment').fill(account)
  await g.locator('#initial').fill('invalid')
  await g.locator('form button').click()
  await g.getByText(/Check your equipment/).waitFor()
  await g.locator('#initial').fill(password)
  await g.locator('form button').click()
  await g.locator('#admin').check()
  await shot(g,'Personal-passkey')
  await g.locator('#proof').fill(approval.verificationCode)
  await g.locator('form button').click()
  const check=async()=>{
    if(!g.url().includes('/portal.html')||g.url().includes('activate')){
      await g.locator('[data-area=account]').click()
      assert.equal(await g.locator('[data-area="staff"]').count(),0)
      await g.locator('#work-account [data-settings]').click()
    }
    await g.getByText('SO-US',{exact:true}).waitFor()
    assert.equal(lastCustomer.account,approval.id)
    assert.deepEqual(lastCustomer.orders.map(o=>o.id),[target.scope])
    assert.deepEqual(lastCustomer.orders[0].access.roles,['OWN','R01'])
    assert(!lastCustomer.orders[0].access.special.some(x=>!x.endsWith('.0')))
  }
  await check()
  await g.goto(origin,{waitUntil:'domcontentloaded'})
  await checkAccountIcon(g)
  await g.locator('#account').click()
  await g.locator('#save-line').click()
  await g.locator('#restore-line').waitFor()
  await g.goto(origin+'/portal.html')
  await check()
  assert.equal((await f.http({action:'account-activation',equipment:account,password})).statusCode,401)
  await logout(g)
  console.log('PASS · First sign-in · equipment, email proof, personal passkey, Owner + R01, no reuse')
  await open(g)
  await g.locator('#login').click()
  await check()
  await g.goto(origin,{waitUntil:'domcontentloaded'})
  await checkAccountIcon(g)
  await g.locator('#account').click()
  await g.locator('#restore-line').waitFor()
  assert.match(await g.innerText('#profile'),/Saved line\s*3\.0 Standard/)
  await g.goto(origin+'/portal.html')
  await check()
  const {rows:[reader]}=await f.db.query('SELECT id FROM pv_portal_readers WHERE customer=$1',[approval.id])
  await target.revoke('readers',reader.id)
  await g.locator('#refresh').click()
  await g.getByText('No equipment assigned').waitFor()
  assert.equal(lastCustomer.orders.length,0)
  await logout(g)
  assert.deepEqual(errors,[])
  console.log('PASS · Returning customer · shared entry, verified passkey, same identity, saved configuration, revocation and logout')
}finally{
  globalThis.fetch=real
  await browser.close()
  await f.db.close()
}
