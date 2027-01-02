import {esc,icon} from './ui.js'
import {overviewPages} from './overview.js'

export function staffHome(data,items,picker){
  return overviewPages(items,{picker,staff:true})
}
export function staffPanel(id,{order:o,detail,platform},items){
  const link=key=>{
    const x=items.find(x=>x.id===key)
    return x?'<button class="ch-action" data-jump="'+key+'">'+esc(x.title)+icon('right',16)+'</button>':''
  }
  if(id==='guide')return '<h3>Using the staff workspace</h3><ol class="ch-steps">'+
    '<li>Check your assigned order and equipment in My Overview. Use the selector to switch assignments.</li>'+
    '<li>Choose My Tasks to review assigned work. Use Updates to check notifications and activity.</li>'+
    '<li>Select the question mark, then My Support → Help &amp; manuals. Open Manuals &amp; Handover or use the arrow beside it for shortcuts. Search the parts list by station, name or code. Open a chapter to read it. Amber notes are assumptions for review. Download appears only with permission.</li></ol>'+
    link('tasks')+link('documents')+'<h3>Manage access</h3><p>Staff roles apply to a Microsoft identity. Initial passwords require an approved recipient and a designated issuer. Reviewing a document never grants customer access.</p>'+
    (platform?.role==='M01'||platform?.delegate?'<p>Open the account icon at the top right and select My Setting, then Manage staff &amp; roles.</p>':'')+
    link('activation')+'<h3>Delivery</h3><p>Review the released updates for your audience. Site acceptance and signed handover are both required before the project changes stage.</p>'+link('delivery')+link('reviews')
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
