import {esc,icon} from './ui.js'
import {manualLinks} from './manuals.js'
const heading=(title,body)=>'<section class="ch-links"><h3>'+title+'</h3>'+body+'</section>'
export function staffHome({order,platform},items,picker){
  const get=id=>items.find(x=>x.id===id)
  const row=(id,caption)=>{
    const x=get(id)
    return x?'<button class="ch-row" data-area="'+id+'">'+icon(x.icon,20)+'<span>'+esc(x.title)+
      (caption?'<small>'+esc(caption)+'</small>':'')+'</span>'+icon('next',16)+'</button>':''
  }
  const count=get('tasks').pending
  const primary=count?'tasks':get('staff')?'staff':'tasks'
  const documents=get('documents')
  const catalogue=documents&&!order?.permissions?.includes(30)
  return '<span class="ch-kicker">Staff workspace · '+esc(platform?.role||order?.roles?.[0]||'Microsoft')+'</span>'+picker+
    '<div class="ch-summary"><div class="ch-order"><strong>'+(count?count+' pending '+(count===1?'action':'actions'):'No pending actions')+'</strong><span>'+esc(order?.audience||'Platform')+'</span></div>'+
    '<button class="primary ch-main" data-area="'+primary+'">'+(primary==='tasks'?'Review my tasks':'Manage staff & roles')+icon('right',17)+'</button></div>'+
    (documents?heading('Customer materials',manualLinks(
      row('documents',catalogue?'Preview model documents':order.manualPack?'Review customer copies':'Check document availability'),
      catalogue||order.manualPack)):'')+
    heading('Daily work',(primary==='tasks'?'':row('tasks'))+row('orders',order?'Check site and equipment':'Check assignments')+row('delivery')+row('reviews')+row('alerts'))+
    heading('People & access',(primary==='staff'?'':row('staff'))+row('customers')+row('activation'))+
    heading('Records',row('recent')+row('history'))
}
export function staffPanel(id,{order:o,detail},items){
  const link=key=>{
    const x=items.find(x=>x.id===key)
    return x?'<button class="ch-action" data-jump="'+key+'">'+esc(x.title)+icon('right',16)+'</button>':''
  }
  if(id==='guide')return '<h3>Using the staff workspace</h3><ol class="ch-steps">'+
    '<li>Check your assigned order and equipment in My Overview. Use the selector to switch assignments.</li>'+
    '<li>Open My Tasks for actions you can take. Switch tabs to keep your place while reviewing the order.</li>'+
    '<li>Open Manuals &amp; Handover under Customer materials, or use the arrow beside it for shortcuts. Search the parts list by station, name or code. Open a chapter to read it. Amber notes are assumptions for review. Download appears only with permission.</li></ol>'+
    link('tasks')+link('documents')+'<h3>Manage access</h3><p>Staff roles apply to a Microsoft identity. Initial passwords require an approved recipient and a designated issuer. Reviewing a document never grants customer access.</p>'+
    link('staff')+link('activation')+'<h3>Delivery</h3><p>Review the released updates for your audience. Site acceptance and signed handover are both required before the project changes stage.</p>'+link('delivery')+link('reviews')
  if(id!=='documents')return ''
  const scoped=o?.permissions?.includes(30)
  const sat=scoped&&detail?.cards?.find(c=>c.kind==='CS06')
  return '<p class="ch-context">'+(scoped?esc(o.equipment+' · '+o.audience):'Customer materials · Model catalogue')+'</p>'+
    '<div data-library>Checking document access…</div>'+
    '<h3>Release review</h3><p>Issued operation and maintenance manuals · Not released</p>'+
    (sat?'<p>Published handover · '+esc(sat.visible&&!sat.hidden?sat.visible.display:'Awaiting confirmation')+'</p>':'')+
    '<p>Confirm the equipment revision, approved drawings, signed reports and training records with the project manager. Previewing files does not publish an order update.</p>'+
    (scoped?link('delivery'):'')+link('guide')
}
