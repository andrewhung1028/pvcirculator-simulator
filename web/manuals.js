import {api,esc,icon,notify} from './ui.js'

export const manualLinks=(entry,available,id='manual-links')=>!available?entry:
  '<div class="manual-heading">'+entry+
  '<button type="button" aria-controls="'+id+'" aria-expanded="false" aria-label="Manual and BOM shortcuts" title="Manual and BOM shortcuts">'+icon('down',18)+'</button></div>'+
  '<div class="manual-links" id="'+id+'" hidden>'+[['orientation','Operation manual'],['maintenance','Maintenance & repair'],['site','Site planning'],['installation','Installation'],['handover','Acceptance & handover'],['bom','Parts list · Service BOM']].map(([id,name])=>
  '<button data-read="'+id+'">'+esc(name)+icon('next',15)+'</button>').join('')+'</div>'
const detail=(title,body,attrs='')=>'<details class="ch-faq" '+attrs+'><summary>'+esc(title)+icon('down',16)+'</summary>'+body+'</details>'
const pairs=rows=>'<dl class="ch-data">'+rows.map(([a,b])=>'<div><dt>'+esc(a)+'</dt><dd>'+esc(b)+'</dd></div>').join('')+'</dl>'
function picture(svg){
  if(!svg)return ''
  const label=svg.match(/aria-label="([^"]+)"/)?.[1]||'Equipment diagram'
  return '<img class="manual-figure" alt="'+esc(label)+'" src="data:image/svg+xml;charset=utf-8,'+esc(encodeURIComponent(svg))+'">'
}
function render({library,preview,canDownload}){
  if(!library)return '<p>No reference files have been linked to this equipment yet.</p>'
  const files=library.files.map(f=>{
    const format=f.columns?'CSV':'PDF'
    const button=canDownload?'<button class="ch-action" data-file="'+esc(f.id)+'">Download '+format+icon('down',16)+'</button>':''
    const chapters=(f.chapters||[]).map(c=>detail(c.title,picture(c.figure)+c.topics.map(t=>
      '<article><strong>'+esc(t.id+' · '+t.title)+'</strong>'+(t.status==='Answered'?'':'<small class="manual-pending">'+esc(t.status)+'</small>')+
      '<p>'+esc(t.body)+'</p><p class="assumption"><b>Assumption / example</b> '+esc(t.assumption)+'</p></article>').join(''))).join('')
    const fields=f.records?detail('Record templates',pairs(f.records.map(([name,...fields])=>[name,fields.join(' · ')]))):''
    const parts=f.id==='bom'
    return detail(f.title,'<p>'+esc(f.intro)+'</p>'+picture(f.figure)+button+
      (parts?'<input type="search" class="manual-search" aria-label="Search service parts" placeholder="Station, part name or code"><p role="status">49 parts</p>':'')+
      chapters+fields+(f.rows?pairs(f.rows):'<p>'+f.columns.map(esc).join(' · ')+'</p>')+(f.notes?pairs(f.notes):''),'data-book="'+esc(f.id)+'"')
  }).join('')
  return '<h3>'+esc(library.model)+(preview?' · Model preview':' · Manuals')+'</h3>'+
    (preview?'<p>Generic customer materials only. This preview contains no customer records and grants no access.</p>':'')+
    '<p><strong>Review drafts · Rev. 02</strong> · Choose a title, then a chapter. Use approved site procedures for equipment work.</p>'+
    '<p class="assumption"><b>Assumption / example</b> Amber notes need confirmation.</p>'+
    (!canDownload?'<p>View only · Downloads require separate access.</p>':'')+files
}
function request(data){
  if(data.staff&&!data.order?.permissions?.includes(30))return {mode:'catalogue'}
  return {mode:data.staff?'staff':'customer',scope:data.order.id}
}
export function readBook(target,id){
  if(!target)return
  target.dataset.requested=id
  const book=Array.from(target.querySelectorAll('[data-book]')).find(el=>el.dataset.book===id)
  if(!book)return
  for(const el of target.querySelectorAll('[data-book]'))el.open=el===book
  book.querySelector('summary').focus({preventScroll:true})
  book.scrollIntoView({block:'start'})
}
export async function showLibrary(target,data){
  try{
    const pack=await api('portal-handover',request(data))
    if(!target.isConnected)return
    target.innerHTML=render(pack)
    const search=target.querySelector('.manual-search')
    if(search)search.oninput=()=>{
      const book=search.closest('details'),filter=search.value.toLowerCase().trim()
      let n=0
      for(const row of book.querySelectorAll('dl>div')){
        row.hidden=!row.textContent.toLowerCase().includes(filter)
        if(!row.hidden)n++
      }
      book.querySelector('[role=status]').textContent=n?n+' matching '+(n===1?'part':'parts'):'No matching parts'
    }
    if(target.dataset.requested)readBook(target,target.dataset.requested)
  }catch{
    if(target.isConnected)target.textContent='Files unavailable. Reopen this tab to check access again.'
  }
}
export async function saveManual(button,data){
  button.disabled=true
  try{
    const result=await api('portal-handover',{...request(data),file:button.dataset.file})
    if(!button.isConnected||button.closest('.work-panel').hidden)return
    const bytes=Uint8Array.from(atob(result.content),c=>c.charCodeAt(0))
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([bytes],{type:result.type}))
    a.download=result.name
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  }catch(e){
    if(button.isConnected){
      if([401,403].includes(e.status))button.closest('[data-library]').textContent='Access changed. Refresh your workspace.'
      notify('Download unavailable. Check your access and try again.')
    }
  }finally{button.disabled=false}
}
