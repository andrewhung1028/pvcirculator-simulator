import {esc,icon} from './ui.js'

// Sections already reflect the selected assignment. Do not show an action that
// is absent from that list, including after a live permission change.
export function overviewPages(items,{picker,summary='',staff=false,invitation=false}){
  const get=id=>items.find(x=>x.id===id)
  const row=(id,title,note)=>{
    const item=get(id)
    if(!item)return ''
    const subtitle=note??item.caption
    return '<button class="ch-row" data-area="'+id+'">'+icon(item.icon,20)+
      '<span>'+esc(title||item.title)+(subtitle?'<small>'+esc(subtitle)+'</small>':'')+
      '</span>'+icon('next',16)+'</button>'
  }
  const group=(title,rows)=>rows?'<section class="ch-links"><h3>'+title+'</h3>'+rows+'</section>':''
  const count=get('tasks')?.pending||0
  const pending=count?count+' pending '+(count===1?'action':'actions'):'No pending actions'
  const orders=staff
    ?group('Order &amp; delivery',row('orders')+row('delivery'))+
      group('Customers &amp; access',row('customers')+row('activation'))
    :summary+(!summary?row('orders',invitation?'Review invitation':'Order details',''):'')+
      group('Equipment &amp; access',row('equipment','Equipment details')+row('organization','Members & access'))
  const tasks=row('tasks',invitation?'Review your invitation':'Assigned work',pending)+
    row('reviews',null,'Pending decisions and releases')
  const updates=row('alerts',staff?'Notifications':'Order updates',staff?'Delivery alerts and exceptions':'Progress and delivery dates')+
    row('recent','Activity',staff?'Latest order actions':'Published changes')+
    row('history',null,staff?'Order changes and decisions':'Record permissions')
  const panel=(key,html)=>'<div id="overview-'+key+'" data-overview-panel="'+key+'" role="tabpanel" aria-labelledby="overview-tab-'+key+'" hidden>'+html+'</div>'
  return picker+panel('orders',orders)+panel('tasks',tasks)+panel('updates',updates)
}
