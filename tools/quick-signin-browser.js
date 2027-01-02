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
let params,identity=staff.principal,oidcVisits=0,passkeyChecks=0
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
  const claims={given_name:'Alex',preferred_username:identity===staff.principal?'project@example.test':'admin@example.test',iss:issuer,sub:'staff',aud:client,oid:identity,tid:tenant,nonce:params.get('nonce'),iat:now,exp:now+3600}
  const input=encode({alg:'RS256',kid:'isolated'})+'.'+encode(claims)
  const signature=sign('sha256',Buffer.from(input),privateKey).toString('base64url')
  return Response.json({id_token:input+'.'+signature,token_type:'Bearer',access_token:'test-only',expires_in:1800})
}
const csp=JSON.parse(readFileSync('vercel.json')).headers[0].headers.find(h=>h.key==='Content-Security-Policy').value
const errors=[]
const shot=async(p,name,element=p)=>{
  if(process.env.PORTAL_CAPTURE)await element.screenshot({path:process.env.PORTAL_CAPTURE+'/'+name+'.png'})
}
let lastCustomer,lastStaff,stage=1
async function clientPage(width){
  const context=await browser.newContext({viewport:{width,height:852},serviceWorkers:'block'})
  await context.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url())
    if(url.origin+url.pathname===issuer+'/authorize'){
      ++oidcVisits
      params=url.searchParams
      assert.equal(params.get('redirect_uri'),origin+'/portal.html')
      assert.equal(params.get('code_challenge_method'),'S256')
      return route.fulfill({contentType:'text/html',body:'<script>location.replace('+JSON.stringify(origin+'/portal.html#code=test&state='+params.get('state'))+')</script>'})
    }
    if(url.origin!==origin)return route.abort()
    if(url.pathname==='/api/ces'){
      const body=req.postDataJSON()
      // Stages represent separate visits, each with the normal per-visit request budget.
      const r=await f.http(body,await req.headerValue('cookie')||'',{'x-vercel-forwarded-for':'192.0.2.'+stage})
      if(body.action==='portal-customer'&&r.statusCode===200)lastCustomer=r.data
      if(body.action==='portal-orders'&&r.statusCode===200)lastStaff=r.data
      if(body.action==='account-verify'&&r.statusCode===200)++passkeyChecks
      const headers={...r.headers}
      if(headers['Set-Cookie'])headers['Set-Cookie']=headers['Set-Cookie'].join('\n')
      return route.fulfill({status:r.statusCode,headers,json:r.data})
    }
    const file=url.pathname.slice(1)||'index.html'
    if(/\.(gz|bin)$/.test(file))return route.abort() // Skip unrelated 3D assets.
    if(!/^[\w.-]+$/.test(file)||!existsSync('dist/'+file))return route.abort()
    return route.fulfill({path:'dist/'+file,headers:{'Content-Security-Policy':csp}})
  })
  context.setDefaultTimeout(18000)
  context.on('page',page=>{
    page.on('pageerror',err=>errors.push(err.message))
    page.on('dialog',d=>d.accept())
  })
  return context.newPage()
}
const deviceName='__Host-pvc-device'
const staffName='__Host-pvc-employee'
const customerName='__Host-pvc-session'
const cookie=async(p,name)=>(await p.context().cookies(origin)).find(c=>c.name===name)
const asHeader=c=>c.name+'='+c.value
async function refused(c,action,status=401){
  assert.equal((await f.http({action},asHeader(c))).statusCode,status)
}
async function checkDevice(p){
  const c=await cookie(p,deviceName)
  assert(c&&c.httpOnly&&c.secure&&c.path==='/'&&c.sameSite==='Strict','Device preference should be private and same-site')
  const lifetime=c.expires-Date.now()/1000
  assert(lifetime>30*86400-120&&lifetime<=30*86400+5,'Device preference lifetime must be 30 days')
  assert(!c.value.includes('@')&&!c.value.includes('SO-US')&&!c.value.includes(approval.verificationCode))
  assert(!await p.evaluate(()=>document.cookie.includes('__Host-pvc-device=')))
  // A preference presented without any login session never grants workspace access.
  await refused(c,'portal-orders')
  await refused(c,'portal-customer')
}
async function checkSession(p,staffMode){
  const session=await cookie(p,staffMode?staffName:customerName)
  assert(session,'Expected an authenticated browser session')
  assert(session.expires-Date.now()/1000<=(staffMode?1800:28800)+5,'Device preference must not extend the login')
  assert.equal(await cookie(p,staffMode?customerName:staffName),undefined)
  return session
}
async function open(p){
  await p.goto(origin,{waitUntil:'domcontentloaded'})
  await p.click('#account')
  await p.locator('#signin').waitFor()
  assert(await p.locator('dialog').evaluate(e=>e.scrollWidth<=e.clientWidth&&e.getBoundingClientRect().right<=innerWidth))
  assert.equal(await p.locator('#account.signed-in').count(),0)
}
async function full(p){
  for(const sel of ['#staff-login','#login','#remember-device','a[href*="activate"]'])await p.locator('#signin '+sel).waitFor()
  assert.equal(await p.isChecked('#remember-device'),false)
}
async function end(p,button='#logout'){
  await p.click('#account')
  await p.locator('#profile').waitFor()
  await p.click(button)
  if(button==='#switch-account'){
    await full(p)
    assert.equal(await cookie(p,deviceName),undefined)
  }else await p.getByText('Signed out.').waitFor()
  assert.equal(await cookie(p,staffName),undefined)
  assert.equal(await cookie(p,customerName),undefined)
  assert.equal(await p.locator('#account.signed-in').count(),0)
}
async function enterStaff(p,quick=false){
  const visits=oidcVisits
  lastStaff=undefined
  await p.click(quick?'#quick-continue':'#staff-login')
  await p.locator('#account.signed-in').waitFor()
  assert.equal(oidcVisits,visits+1)
  if(quick)assert.notEqual(params.get('prompt'),'select_account')
  else assert.equal(params.get('prompt'),'select_account')
  if(identity===staff.principal)assert.deepEqual(lastStaff.orders.map(x=>x.id),[target.scope])
  else{
    assert.equal(lastStaff.platform.role,'M01')
    assert.equal(lastStaff.platform.email,'admin@example.test')
    assert.deepEqual(lastStaff.orders,[])
    assert.doesNotMatch(await p.innerText('#task-pane'),/Haven|SO-US|buyer@/)
  }
  return checkSession(p,true)
}
async function enterCustomer(p,quick=false){
  const before=passkeyChecks
  lastCustomer=undefined
  await p.click(quick?'#quick-continue':'#login')
  await p.locator('#account.signed-in').waitFor()
  assert.equal(passkeyChecks,before+1,'Passkey verification must run for each fresh login')
  assert.equal(lastCustomer.account,approval.id)
  assert.deepEqual(lastCustomer.orders.map(x=>x.id),[target.scope])
  assert.equal(await p.locator('[data-area=staff]').count(),0)
  assert.doesNotMatch(await p.innerText('#task-pane'),/M01|Staff & Roles|admin@example/)
  return checkSession(p,false)
}
try{
  const p=await clientPage(1366)
  const cdp=await p.context().newCDPSession(p)
  await cdp.send('WebAuthn.enable')
  await cdp.send('WebAuthn.addVirtualAuthenticator',{options:{protocol:'ctap2',transport:'internal',
    hasResidentKey:true,hasUserVerification:true,isUserVerified:true,automaticPresenceSimulation:true}})
  await open(p)
  await full(p)
  await shot(p,'Quick-Full',p.locator('dialog'))
  const original=await enterStaff(p)
  assert.equal(await cookie(p,deviceName),undefined)
  await end(p)
  await refused(original,'portal-orders')
  console.log('PASS · No automatic opt-in, full Microsoft selector, sign-out invalidates old staff session')

  identity=randomUUID()
  const platform={tenant,client,principal:identity,email:'admin@example.test',verified:true,role:'M01'}
  const grant=await f.act('grant-platform',platform)
  await open(p)
  await full(p)
  await p.check('#remember-device')
  await enterStaff(p)
  await checkDevice(p)
  await end(p)
  await open(p)
  await p.locator('#quick-continue').waitFor()
  assert.match(await p.innerText('#quick-continue'),/Microsoft/i)
  await shot(p,'Quick-Staff',p.locator('dialog'))
  await enterStaff(p,true)
  await checkDevice(p)
  await p.click('#account')
  assert.match(await p.innerText('#profile'),/Microsoft 365[\s\S]*M01[\s\S]*Manufacturer Administrator/)
  await p.click('#profile #forget-device')
  await p.locator('#profile #forget-device').waitFor({state:'hidden'})
  assert.equal(await cookie(p,deviceName),undefined)
  await checkSession(p,true)
  await p.check('#profile #remember-device')
  await p.locator('#profile #forget-device').waitFor()
  await checkDevice(p)
  await p.click('#logout')
  await p.getByText('Signed out.').waitFor()
  console.log('PASS · 30-day private staff preference, Microsoft authentication required, profile opt-in and forget')
  await open(p)
  identity=staff.principal
  const callback=p.waitForResponse(r=>r.url()===origin+'/api/ces'&&r.request().postDataJSON()?.action==='portal-return')
  await p.click('#quick-continue')
  const mismatch=await callback
  assert.equal(mismatch.status(),401)
  await p.getByText('Microsoft returned a different account.',{exact:false}).waitFor()
  assert.equal(await cookie(p,staffName),undefined)
  assert.equal(await cookie(p,customerName),undefined)
  identity=platform.principal
  await open(p)
  await p.click('#forget-device')
  console.log('PASS · An active but different Microsoft user cannot use the saved staff identity')

  await open(p)
  await full(p)
  await p.check('#remember-device')
  await enterStaff(p)
  await end(p)
  await open(p)
  await p.click('#use-another')
  await full(p)
  identity=staff.principal
  await p.check('#remember-device')
  const oldStaff=await enterStaff(p)
  await p.click('#account.signed-in')
  assert.match(await p.innerText('#profile'),/Microsoft 365[\s\S]*M04[\s\S]*Project Manager/)
  const [settings]=await Promise.all([p.context().waitForEvent('page'),p.click('#profile #my-setting')])
  await settings.locator('#settings-order').waitFor()
  assert.equal(await settings.locator('#settings-staff,#team').count(),0)
  await settings.click('#settings-device #forget-device')
  await settings.locator('#settings-device #remember-device').waitFor()
  assert.equal(await cookie(p,deviceName),undefined)
  await settings.check('#settings-device #remember-device')
  await settings.locator('#settings-device #forget-device').waitFor()
  await checkDevice(p)
  const peer=await p.context().newPage()
  await peer.goto(origin,{waitUntil:'domcontentloaded'})
  await peer.locator('#account.signed-in').waitFor()
  await p.bringToFront()
  await p.locator('#account.signed-in').waitFor()
  await end(p,'#switch-account')
  await refused(oldStaff,'portal-orders')
  await peer.locator('#account.signed-in').waitFor({state:'detached'})
  assert.equal(await peer.locator('#task-pane [data-area]').count(),0)
  await settings.bringToFront()
  await settings.locator('#login').waitFor()
  assert.equal(await settings.locator('#settings-order,#settings-device').count(),0)
  assert.doesNotMatch(await settings.innerText('#view'),/SO-US|Haven/)
  await settings.close()
  await peer.close()
  await p.bringToFront()
  console.log('PASS · Quick Sign-in in My Setting, switching accounts clears other workspace and settings tabs')
  console.log('PASS · Another Microsoft identity, changed assignments, session and preference cleared by Switch account')

  stage=2
  const issue=await f.http({action:'portal-issue',scope:target.scope,contact:approval.id},staff.cookie)
  assert.equal(issue.statusCode,200)
  await p.setViewportSize({width:390,height:844})
  await p.getByText('Use your equipment account').click()
  await p.fill('#equipment',issue.data.account)
  await p.fill('#initial',issue.data.password)
  await p.click('form button')
  await p.check('#admin')
  await p.fill('#proof',approval.verificationCode)
  await p.click('form button')
  await p.locator('#account.signed-in').waitFor()
  await checkSession(p,false)
  assert.equal(await cookie(p,deviceName),undefined)
  await end(p)
  await open(p)
  await full(p)
  await p.check('#remember-device')
  await enterCustomer(p)
  await checkDevice(p)
  await end(p)
  await open(p)
  await p.locator('#quick-continue').waitFor()
  assert.match(await p.innerText('#quick-continue'),/passkey/i)
  await shot(p,'Quick-Customer-Mobile',p.locator('dialog'))
  const oldCustomer=await enterCustomer(p,true)
  await end(p,'#switch-account')
  await refused(oldCustomer,'portal-customer')
  console.log('PASS · Staff to customer, first activation, verified mobile passkey and quick reauthentication')

  stage=3
  identity=platform.principal
  await p.check('#remember-device')
  const admin=await enterStaff(p)
  await checkDevice(p)
  await f.act('revoke-platform',{...platform,target:grant})
  await refused(admin,'portal-orders')
  await p.click('#account')
  await p.locator('#signin').waitFor()
  assert.equal(await p.locator('#profile,#my-setting').count(),0)
  assert.equal(await p.locator('#account.signed-in').count(),0)
  assert.equal(await p.locator('#task-pane [data-area]').count(),0)
  if(await p.isVisible('#quick-continue')){
    await p.click('#quick-continue')
    await p.locator('#login:visible, #signin #staff-login:visible, #feedback:visible').first().waitFor()
    assert.equal(await p.locator('#account.signed-in').count(),0)
    assert.equal(await p.locator('[data-area=staff]').count(),0)
  }
  console.log('PASS · Customer to staff, remembered device cannot restore a revoked staff grant')

  await open(p)
  if(await p.isVisible('#use-another'))await p.click('#use-another')
  await full(p)
  await p.check('#remember-device')
  await enterCustomer(p)
  await end(p)
  await open(p)
  await p.click('#forget-device')
  await full(p)
  assert.equal(await cookie(p,deviceName),undefined)
  await p.check('#remember-device')
  await enterCustomer(p)
  await checkDevice(p)
  const {rows:[reader]}=await f.db.query('SELECT id FROM pv_portal_readers WHERE customer=$1',[approval.id])
  await target.revoke('readers',reader.id)
  await p.reload({waitUntil:'domcontentloaded'})
  await p.getByText('No equipment assigned',{exact:true}).first().waitFor()
  assert.deepEqual(lastCustomer.orders,[])
  assert.doesNotMatch(await p.innerText('#task-pane'),/SO-US|Haven|PVC-22-US-001/)
  assert.equal(await p.locator('[data-area=documents],[data-area=orders]').count(),0)
  await end(p)
  await open(p)
  if(await p.isVisible('#quick-continue')){
    await p.click('#quick-continue')
    await p.getByText('No equipment assigned',{exact:true}).first().waitFor()
    assert.deepEqual(lastCustomer.orders,[])
  }
  assert.deepEqual(errors,[])
  console.log('PASS · Forget while signed out, customer revocation removes all order and document access')
}finally{
  globalThis.fetch=real
  await browser.close()
  await f.db.close()
}
