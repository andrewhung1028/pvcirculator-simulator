// Only run against the in-memory test server. Chrome's test authenticator
// exercises both WebAuthn ceremonies without creating a real passkey.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const port=Number(process.env.PORT||4272)
const origin='http://localhost:'+port
const res=await fetch(origin+'/api/ces',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:'{"action":"info"}'})
assert.equal((await res.json()).sandbox,true)
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
 const p=await browser.newPage({viewport:{width:1366,height:850}})
 p.setDefaultTimeout(18000)
 await p.route('**/line.gz',r=>r.abort())
 p.on('pageerror',e=>errors.push(e.message))
 p.on('response',r=>{if(r.url().endsWith('/api/ces')&&!r.ok())errors.push([r.request().postDataJSON().action,r.status()])})
 const cdp=await p.context().newCDPSession(p)
 await cdp.send('WebAuthn.enable')
 await cdp.send('WebAuthn.addVirtualAuthenticator',{options:{protocol:'ctap2',transport:'internal',hasResidentKey:true,hasUserVerification:true,isUserVerified:true,automaticPresenceSimulation:true}})
 const click=s=>p.click(s)
 const wait=s=>p.waitForSelector(s)
 await p.goto(origin+'/?utm_source=qr&utm_medium=display',{waitUntil:'domcontentloaded'})
 await click('#account');await click('#register');await click('#save-line')
 await wait('#restore-line')
 await click('#logout');await click('#account');await click('#login');await wait('#restore-line')
 assert.match(await p.innerText('#profile'),/2.2 Premium/)
 await click('#logout')
 console.log('PASS passkey registration, save, logout, sign in and restore')
 for(const source of ['qr','linkedin','apollo']){
   await p.evaluate(()=>sessionStorage.clear())
   await p.goto(origin+'/?utm_source='+source+'&utm_campaign=us-trial',{waitUntil:'domcontentloaded'})
   await click('#pages [data-page=configure]');await click('#options button:nth-child(3)');await click('#get-sheet')
   await p.fill('#sheet [name=company]','Sandbox '+source);await p.fill('#sheet [name=email]',source+'@example.invalid')
   const download=p.waitForEvent('download')
   await click('#sheet button')
   assert.match((await download).suggestedFilename(),/Standard/)
   console.log('PASS sheet',source)
   await click('#close')
 }
 await click('#plc-toggle');await click('#hmi-materials');await click('#estimate-roi')
 await p.fill('#roi-volume','2468')
 await click('#roi-form button')
 const f=p.frameLocator('#calculator')
 await f.locator('option[value="US-CA"]').waitFor({state:'attached'})
 assert.equal(await f.locator('input[type=number]').first().inputValue(),'2468')
 await f.getByRole('button',{name:/calculate business case/i}).click()
 await f.getByText('Your operating case',{exact:false}).first().waitFor()
 await click('#close')
 console.log('PASS embedded calculator and Recovery volume')
 await p.goto(origin+'/#desk='+readFileSync('scratch/desk-'+port,'utf8'),{waitUntil:'domcontentloaded'})
 await wait('#body article')
 for(const source of ['qr','linkedin','apollo']){
   const lead=p.locator('#body article').filter({hasText:'Sandbox '+source}).first()
   assert.match(await lead.innerText(),new RegExp(source+' / us-trial .*3.0 Standard .*PDF'))
 }
 await p.getByRole('button',{name:'Marketing'}).click()
 await wait('.campaign')
 assert.match(await p.innerText('#body'),/[1-9] results/)
 console.log('PASS campaign attribution and gated sheets for QR, LinkedIn and Apollo')
 assert.deepEqual(errors,[])
}catch(e){console.log(errors);throw e}finally{await browser.close()}
