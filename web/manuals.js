import {api,esc,icon,notify} from './ui.js'

export const manualLinks=()=>'<div class="manual-links">'+[['orientation','Operation manual'],['maintenance','Maintenance & repair'],['handover','Handover & site']].map(([id,name])=>
  '<button data-read="'+id+'">'+esc(name)+icon('next',15)+'</button>').join('')+'</div>'
const detail=(title,body,attrs='')=>'<details class="ch-faq" '+attrs+'><summary>'+esc(title)+icon('down',16)+'</summary>'+body+'</details>'
const pairs=rows=>'<dl class="ch-data">'+rows.map(([a,b])=>'<div><dt>'+esc(a)+'</dt><dd>'+esc(b)+'</dd></div>').join('')+'</dl>'
function render({library,preview,canDownload}){
  if(!library)return '<p>No reference files have been linked to this equipment yet.</p>'
  const files=library.files.map(f=>{
    const format=f.columns?'CSV':'PDF'
    const button=canDownload?'<button class="ch-action" data-file="'+esc(f.id)+'">Download '+format+icon('down',16)+'</button>':''
    const chapters=(f.chapters||[]).map(c=>detail(c.title,c.topics.map(t=>
      '<article><strong>'+esc(t.id+' · '+t.title)+'</strong>'+(t.status==='Answered'?'':'<small class="manual-pending">Source document pending</small>')+
      '<p>'+esc(t.body)+'</p><p class="assumption"><b>Assumption</b> '+esc(t.assumption)+'</p></article>').join(''))).join('')
    return detail(f.title,'<p>'+esc(f.intro)+'</p>'+button+chapters+
      (f.rows?pairs(f.rows):'<p>'+f.columns.map(esc).join(' · ')+'</p>')+(f.notes?pairs(f.notes):''),'data-book="'+esc(f.id)+'"')
  }).join('')
  return '<h3>'+esc(library.model)+(preview?' · Model preview':' · Manuals')+'</h3>'+
    (preview?'<p>Generic customer materials only. This preview contains no customer records and grants no access.</p>':'')+
    '<p><strong>Review drafts</strong> · Choose a title, then a chapter. Use approved site procedures for equipment work.</p>'+
    '<p class="assumption"><b>Assumption</b> Amber notes need confirmation.</p>'+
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
