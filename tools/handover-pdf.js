// Regenerate the role-gated illustrated review manuals. No remote fonts or assets.
import {chromium} from 'playwright'
import {library} from '../server/handover.js'
import parts from '../server/service-parts.json' with {type:'json'}
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH})
const page=await browser.newPage()
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const style=`<style>
@page{size:A4;margin:0}
*{box-sizing:border-box}
body{font:15px/1.46 Arial,sans-serif;margin:0;color:#172c3d}
main{width:210mm;height:296mm;position:relative;padding:14mm 16mm 12mm;display:flex;flex-direction:column;border-top:10px solid #ffda00;break-after:page}
main:last-child{break-after:auto}
main>*{flex-shrink:0}
header,footer{display:flex;justify-content:space-between;align-items:center}
header{font-weight:bold;font-size:18px;letter-spacing:-.5px;margin-bottom:28px}
header span{font-size:32px;line-height:.5;color:#eeb100;vertical-align:-2px}
small,b{font-size:11.5px;letter-spacing:1.15px;text-transform:uppercase}
h1{font-size:30px;line-height:1.1;letter-spacing:-.9px;margin:6px 0 13px}
.cover h1{font-size:40px;margin:15px 0}
p{margin:0;color:#364a58}
strong{white-space:pre-wrap;font-size:16px}
section{margin-top:16px;border-top:1px solid #b2c2ce;padding-top:11px}
article{display:grid;grid-template-columns:32% 1fr;gap:16px;border-top:1px solid #d1d9df;padding:11px 0}
article:first-of-type{border-top:2px solid #203547}
figure{margin:16px auto;width:100%}
figure svg{display:block}
section p{margin:6px 0}
aside{background:#fff2d4;color:#7c4100;padding:8px 12px;margin:7px 0 0;border-left:3px solid #edaa19}
aside b{margin-right:6px}
em{font-size:11px;font-style:normal;font-weight:700;color:#99330e}
.info{margin-top:auto;background:#edf4f7;padding:14px 16px;font-size:13px}
footer{margin-top:17px;padding-top:13px;border-top:1px solid #bcc6cc;font-size:12px;color:#465c6c}
a{color:#173750;text-decoration:none}
nav a{display:flex;justify-content:space-between;border-bottom:1px solid #dce4e9;padding:6px 0;line-height:1.2}
nav a span{font-weight:bold}
nav.dense a{font-size:13.5px;padding:5px 0}
div.field{display:block;margin-top:12px;border-bottom:1px solid #a0afbc;font-size:14px;font-weight:bold;height:86px}
tbody td,th{padding:10px 6px;text-align:left;border-bottom:1px solid #dce4e9;font-size:13px;overflow-wrap:anywhere}
table{table-layout:fixed;border-collapse:collapse;margin-top:18px;width:100%}
th{background:#1c3547;color:white}
.compact section{font-size:14px;margin-top:12px;padding-top:9px}
.compact header{margin-bottom:19px}
.compact h1{font-size:27px}
.compact figure{width:90%;margin:8px auto}
.compact article{padding:9px 0}
.compact aside{padding:6px 10px}
</style>`
function printable(file,book){
  const pages=[]
  const add=(name,html,info,kind='')=>pages.push({name,html,info,kind})
  const control='Use the current site-approved procedures and drawings for physical work. These review materials do not authorize installation, machine operation, repairs or formal acceptance.'
  const model='3.0 Standard'
  const ref='Technical Information List V1 · '+file.ref
  add('Overview','<small>Customer manual &nbsp; / &nbsp; '+book+' &nbsp; / &nbsp; '+model+'</small><h1>'+esc(file.title)+'</h1><p>'+esc(file.intro)+'</p><figure>'+file.figure+'</figure>'+
    file.rows.map(([t,d])=>'<article><strong>'+esc(t)+'</strong><p>'+esc(d)+'</p></article>').join(''),
    '<b>Review edition · 02</b><br>'+control,'cover')
  add('Contents','','<b>Reading this manual</b> &nbsp; Dark text describes source information and review tasks. Amber panels mark examples and assumptions. A pending item needs separate supplier evidence.')
  const notes=file.notes||[]
  add('Document control and scope','<h1>Document control and scope</h1><p>'+esc(file.title)+' · US configuration · Revision 02</p>'+
    [...notes,['Applicability','Standard refers to Basic in the December 2026 engineering records. Stations 01, 02, 04, 05, 06 and 07 are in scope. Confirm the serial-specific supply before use.'],
    ['Engineering basis','PV Circulator 2.3 design description, 29 Dec 2026. US planning sheet and classified BOM r4, 31 Dec 2026. Model information remains subject to commissioning.'],
    ['References',ref+'. FAT / SAT protocol template. PV Circonomy process guide and module catalogue. The training simulator illustrates sequences without controlling equipment.'],
    ['Required release','Match the machine tag and site with the signed drawings, work instructions, risk assessment, training record and commissioning evidence. Resolve document conflicts with the supplier.']].map(([t,d])=>'<section><strong>'+esc(t)+'</strong><p>'+esc(d)+'</p></section>').join('')+
    '<div class="field">Site / Equipment ID / Controlled copy</div>',control)
  for(const c of file.chapters){
    const count=Math.ceil(c.topics.length/4),length=Math.ceil(c.topics.length/count)
    for(let n=0;n<count;n++){
      const rows=c.topics.slice(n*length,(n+1)*length)
      const name=c.title+(count>1?' ('+(n+1)+'/'+count+')':'')
      const label=rows[0].status==='Simulation'?'Simulation training':c.title.startsWith('V1')?'Technical reference':'Review workflow'
      add(name,'<small>'+label+'</small><h1>'+esc(name)+'</h1>'+
        (c.figure?'<figure>'+c.figure+'</figure>':'')+rows.map(t=>
          '<section><strong>'+esc(t.id)+' &nbsp; '+esc(t.title)+'</strong>'+
          (t.status==='Document in preparation'?' <em> · SOURCE DOCUMENT PENDING</em>':'')+
          '<p>'+esc(t.body)+'</p><aside><b>Assumption / example</b> '+esc(t.assumption)+'</aside></section>').join(''),
        c.figure?'Station diagram for training only. Confirm the actual installation and its approved procedures.':ref+' &nbsp; / &nbsp; Amber notes require confirmation.')
    }
  }
  if(file.id==='maintenance'){
    for(const s of ['01','02','04','05','06','07']){
      const items=parts.filter(p=>p.station===s)
      const title='S'+s+' · Service parts'
      add(title,'<small>Planning BOM · r4</small><h1>'+title+'</h1><p>Selected service references. Verify the installed part, equipment ID and revision before ordering.</p><table><thead><tr><th style="width:36%">Part</th><th style="width:35%">Reference</th><th>Qty</th><th style="width:17%">BOM row</th></tr></thead><tbody>'+
        items.map(p=>'<tr><td>'+esc(p.name)+'</td><td>'+esc(p.code)+'</td><td>'+p.quantity+'</td><td>'+p.ref+'</td></tr>').join('')+
        '</tbody></table><div class="field">Installed part / position / serial number</div><div class="field">Difference from plan / evidence / reviewer</div>',
        'Each quantity is the planned installed count for this station. It does not determine spare stock. C1 references cover the brush assembly only.')
    }
  }
  for(const [title,...fields] of file.records){
    add(title,'<small>Copy for each record</small><h1>'+esc(title)+'</h1><p>Record actual values with units. Mark unavailable fields as pending.</p>'+
      fields.map(f=>'<div class="field">'+esc(f)+'</div>').join(''),'Working record only. Retain approved evidence separately in the controlled project file.')
  }
  pages[1].html='<h1>Contents</h1><nav class="'+(pages.length>22?'dense':'')+'">'+pages.map((p,i)=>i<2?'':'<a href="#p'+i+'">'+esc(p.name)+'<span>'+(i+1)+'</span></a>').join('')+'</nav>'
  return '<!DOCTYPE html><meta charset="utf-8"><title>PV Circulator 3.0 Standard | '+esc(file.title)+'</title>'+style+pages.map((p,i)=>
    '<main class="'+p.kind+'" id="p'+i+'"><header><label><span>∞</span> PV Circulator</label><small>'+model+' &nbsp; / &nbsp; Review edition &nbsp; 02</small></header>'+
    p.html+'<div class="info">'+p.info+'</div><footer><a href="#p1">'+esc(file.title)+' &nbsp; / &nbsp; Contents</a><small>EN &nbsp; · &nbsp; '+(i+1)+' / '+pages.length+'</small></footer></main>').join('')
}
try{
  const guides=library().files.filter(x=>x.ref)
  for(const [i,file] of guides.entries()){
    await page.setContent(printable(file,'0'+(i+1)))
    const overflow=await page.evaluate(()=>[...document.querySelectorAll('main')].flatMap(m=>{
      const offset=()=>m.querySelector('footer').getBoundingClientRect().bottom-m.getBoundingClientRect().top
      if(offset()>1088)m.classList.add('compact')
      return offset()>1096?[[m.id,offset()]]:[]
    }))
    assert.deepEqual(overflow,[],file.id+' overflow '+JSON.stringify(overflow))
    await page.pdf({path:'server/sheets/PV-30-Standard-'+file.id+'-v2.pdf',printBackground:true,preferCSSPageSize:true,outline:true,tagged:true})
    console.log(file.id,await page.locator('main').count())
  }
}finally{await browser.close()}
