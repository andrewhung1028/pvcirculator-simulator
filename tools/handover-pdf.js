// Regenerate the three private reference sheets with node tools/handover-pdf.js.
import {chromium} from 'playwright'
import {library} from '../server/handover.js'
import assert from 'node:assert/strict'

const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH})
const page=await browser.newPage()
const layout=`<style>
@page{size:A4;margin:0}
*{box-sizing:border-box}
body{font:15px/1.48 Arial,sans-serif;margin:0;color:#162128}
main{width:210mm;height:296mm;padding:15mm 16mm 12mm;display:flex;flex-direction:column;border-top:11px solid #ffda00}
header,footer{display:flex;justify-content:space-between;align-items:center}
header{font-weight:bold;font-size:18px;letter-spacing:-.5px;margin-bottom:38px}
header span{font-size:32px;line-height:.5;color:#eeb100;vertical-align:-2px}
header small,footer small,b{font-size:12px;letter-spacing:1.35px;text-transform:uppercase}
h1{font-size:38px;line-height:1.1;letter-spacing:-1.4px;margin:0 0 13px}
p{margin:0;color:#394957}
section{margin:26px 0 19px}
article{border-bottom:1px solid #d5dbe0;padding:13px 0;display:grid;grid-template-columns:33% 1fr;gap:10px}
article:first-child{border-top:2px solid #1d282d}
strong{white-space:pre-wrap}
aside{margin:0 0 14px}
aside strong{display:block;margin-bottom:2px}
footer{padding-top:14px;border-top:1px solid #bcc6cc;font-size:12px;color:#52636e}
mark{background:#ffe36b;padding:3px 7px}
div{margin-top:auto;background:#eff3f5;padding:14px 16px;margin-bottom:16px;font-size:13px}
main{break-after:page}main:last-child{break-after:auto}
.chapter header{margin-bottom:23px}.chapter h1{font-size:26px;line-height:1.18}
.topic{margin-top:20px;border-top:1px solid #c7ced6;padding-top:12px;font-size:14px}
.topic strong{font-size:16px}.topic p{margin:5px 0}
.topic aside{background:#fff4d9;color:#844300;padding:8px 12px;margin:8px 0 0}
em{color:#903113;font-weight:bold;font-size:12px;font-style:normal}
</style>`
try{
  for(const file of library().files.filter(x=>x.ref)){
    const rows=file.rows.map(([title,text])=>'<article><strong>'+title+'</strong><p>'+text+'</p></article>').join('')
    const notes=file.notes.map(([title,text])=>'<aside><strong>'+title+'</strong><p>'+text+'</p></aside>').join('')
    const pages=file.chapters.flatMap(c=>{
      const n=Math.ceil(c.topics.length/4),length=Math.ceil(c.topics.length/n)
      return Array.from({length:n},(_,i)=>({title:c.title,rows:c.topics.slice(i*length,(i+1)*length)}))
    })
    const chapters=pages.map(({title,rows},i)=>{
      const topics=rows.map(t=>'<section class="topic" style="margin-bottom:0"><strong>'+t.id+' &nbsp; '+t.title+'</strong>'+
        (t.status==='Answered'?'':' <em> · SOURCE PENDING</em>')+'<p>'+t.body+'</p><aside><b>Assumption</b> &nbsp; '+t.assumption+'</aside></section>').join('')
      return '<main class="chapter"><header><label><span>∞</span> PV Circulator</label><small>3.0 Standard &nbsp; / &nbsp; Review draft</small></header><h1>'+title+'</h1><p>'+file.title+' · Technical Information List V1</p>'+topics+
        '<div>Sources · Technical Information V1, US sheet (31 Dec 2026), PV Circonomy module data and simulator guide. Amber text needs review. Use only approved procedures for equipment work.</div><footer>PV Circulator &nbsp; / &nbsp; 3.0 Standard<small>EN · '+(i+2)+' / '+(pages.length+1)+'</small></footer></main>'
    }).join('')
    await page.setContent(layout+'<main><header><label><span>∞</span> PV Circulator</label><small>3.0 Standard &nbsp; / &nbsp; Review draft &nbsp; 01</small></header><h1>'+file.title+'</h1><p>'+file.intro+'</p><section>'+rows+'</section>'+notes+
      '<div><b><mark>Reference only</mark></b> &nbsp; This sheet cannot authorize operation, maintenance or acceptance.</div><footer>Technical Information List V1 &nbsp; / &nbsp; '+file.ref+'<small>EN &nbsp; · &nbsp; 1 / '+(pages.length+1)+'</small></footer></main>'+chapters)
    assert(await page.evaluate(()=>[...document.querySelectorAll('main')].every(m=>m.querySelector('footer').getBoundingClientRect().bottom-m.getBoundingClientRect().top<1100)),file.id+' overflows')
    await page.pdf({path:'server/sheets/PV-30-Standard-'+file.id+'-v1.pdf',printBackground:true,preferCSSPageSize:true})
  }
}finally{await browser.close()}
