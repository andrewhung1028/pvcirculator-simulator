// Capture the public model with a clean, fixed 1200 x 630 social layout.
import {chromium} from 'playwright'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1200,height:630}})
  await page.addInitScript(()=>sessionStorage.setItem('no-metrics','1'))
  await page.goto('http://127.0.0.1:'+Number(process.env.PORT||4272),{waitUntil:'domcontentloaded'})
  await page.waitForSelector('#loading[hidden]',{state:'attached'})
  await page.addStyleTag({content:`
    header,footer,main>*:not(#stage){display:none!important}
    #exhibit{position:fixed;inset:71px -135px 70px 97px}
    #stage:after{display:none!important}
    body{background:white;border-top:12px solid #ffda18}
    #brandcard{position:fixed;inset:44px 52px auto;display:flex;align-items:center;gap:12px;font-size:21px;color:#546371}
    #brandcard span{margin-left:auto}
    #tagline{position:fixed;left:53px;bottom:38px;font-weight:800;font-size:38px;letter-spacing:-1.4px}
    #tagline b{color:#465864;font-size:25px;font-weight:550;letter-spacing:-.4px;margin-left:32px}
  `})
  await page.evaluate(async()=>{
    document.body.insertAdjacentHTML('beforeend','<div id="brandcard"><img width="55" src="/brand.svg"><img width="195" src="/wordmark.svg"><span>www.pvcirculator.com</span></div><div id="tagline">Solar panel recycling line<b>Interactive 3D tour</b></div>')
    await document.fonts.ready
    dispatchEvent(new Event('resize'))
  })
  await page.waitForTimeout(2000)
  await page.screenshot({path:'web/static/showroom.jpg',type:'jpeg',quality:95})
}finally{await browser.close()}
