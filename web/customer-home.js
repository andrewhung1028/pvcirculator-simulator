import {manualLinks} from './manuals.js'
import {icon,esc} from './ui.js'
import {titles} from './workspace-data.js'
const value=(o,k)=>o?.updates?.find(v=>v.kind===k)?.display
const action=(key,title,main=false)=>'<button class="ch-action '+(main?'primary':'')+'" data-jump="'+key+'">'+title+icon('right',16)+'</button>'
const pair=(k,v)=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v||'No update yet')+'</dd></div>'
function info(o){
  const overall=value(o,'CS01'),raw=overall||value(o,'CS02'),post=o?.phase==='post'
  const percent=raw?Math.min(100,Math.max(0,parseFloat(raw))):null
  const date=value(o,'CS04')?.match(/(\d{4}-\d\d-\d\d)/)?.[0]
  const eta=date?new Date(date+'T00:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',year:'numeric',month:'short',day:'numeric'}):''
  const milestone=value(o,'CS03')
  const meter=post?'<div class="ch-accepted">'+icon('check',18)+'Handover complete</div>':
    (raw&&Number.isFinite(percent)?'<div class="ch-meter"><span>'+(overall?'Order progress':'Manufacturing progress')+'</span><strong>'+percent+'%</strong></div><progress aria-label="'+(overall?'Order progress':'Manufacturing progress')+'"  max="100" value="'+percent+'"></progress>':'<strong>Awaiting a progress update</strong>')+
    (milestone?'<p class="ch-milestone">'+icon('check',15)+esc(milestone)+'</p>':'')+
    (eta?'<p>'+icon('calendar',15)+(value(o,'CS04').startsWith('Committed')?'Confirmed delivery':'Estimated delivery')+'<b>'+esc(eta)+'</b></p>':'')
  return {meter,post,eta}
}
export function home({order:o},items,picker,select){
  const can=k=>items.some(i=>i.id===k)
  const row=(k,name,note,symbol)=>can(k)||k==='plc'?'<button class="ch-row" '+(k==='plc'?'data-quick-plc':'data-area="'+k+'"')+'>'+icon(symbol,20)+'<span>'+name+(note?'<small>'+note+'</small>':'')+'</span>'+icon('next',16)+'</button>':''
  if(!o?.access)return picker+row('orders','Review invitation','','truck')+row('tasks','My Tasks',o?.invitation?'Review your invitation':'','tasks')
  const {post,meter}=info(o)
  const pending=items.find(i=>i.id==='tasks').pending
  const pick='<div class="ch-pick"><span class="ch-kicker">Site &amp; equipment</span>'+
    '<div class="ch-location">'+icon('location',19)+'<div><strong>'+esc(o.site)+'</strong><small>'+esc(o.equipment)+'</small></div>'+
    (select?'<span>Switch '+icon('down',15)+'</span>'+select:'')+'</div></div>'
  const primaryManual=post&&can('documents')
  const summary='<div class="ch-summary"><div class="ch-order"><strong>'+esc(o.order_ref)+'</strong><span>'+(post?'After handover':'Before handover')+'</span></div>'+meter+
    (primaryManual?manualLinks('<button class="primary ch-main" data-area="documents">View handover &amp; manuals'+icon('right',17)+'</button>',o.manualPack):
      '<button class="primary ch-main" data-area="orders">Track my order'+icon('right',17)+'</button>')+'</div>'
  const shortcuts='<section class="ch-links"><h3>Quick access</h3>'+
    (primaryManual?row('orders','Order details','Delivery and acceptance','truck'):
      can('documents')?manualLinks(row('documents','Manuals &amp; handover','Operation, maintenance and SAT','folder'),o.manualPack):'<button class="ch-row" data-manual-access>'+icon('lock',19)+'<span>Manual access<small>Find out how to get access</small></span>'+icon('next',16)+'</button>')+
    row('tasks','My Tasks',pending?'Review assigned work':'Nothing due right now','tasks')+row('alerts','Order updates','Progress and delivery dates','bell')+
    row('plc','Try the PLC simulator','Simulation only','plc')+'</section>'
  const more='<details class="ch-more"><summary>'+icon('layers',19)+'More tools'+icon('down',16)+'</summary>'+
    row('equipment','Equipment details','','box')+row('organization','Members &amp; access','','users')+
    row('training','Training permissions','','training')+row('support','Support permissions','','support')+row('history','History permissions','','history')+row('recent','Activity','','clock')+'</details>'
  return pick+summary+shortcuts+more
}
export function customerPanel(id,{order:o,orders},items){
  const can=k=>items.some(i=>i.id===k)
  const {post,eta}=info(o)
  const context=o?'<p class="ch-context">'+esc(o.site)+' &nbsp;·&nbsp; '+esc(o.equipment)+'</p>':''
  const goHome='<button class="ch-action" data-home>'+icon('left',16)+'Back to My Overview</button>'
  const manual=can('documents')?action('documents','View manuals &amp; handover'):''
  if(id==='guide'){
    const topic=(title,desc,link='',open=false)=>'<details class="ch-faq" '+(open?'open':'')+'><summary>'+title+icon('down',16)+'</summary><p>'+desc+'</p>'+link+'</details>'
    const route=post&&can('documents')?action('documents','View handover &amp; manuals',true):can('orders')?action('orders',o?.invitation?'Review invitation':post?'View order details':'Track my order',true):goHome
    return '<div class="ch-guide"><h3>Using your workspace</h3>'+
      (o?.access?'<ol class="ch-steps"><li><strong>Check the equipment</strong><p>'+esc(o.site)+' · '+esc(o.equipment)+(orders.length>1?'. Use Switch in My Overview to choose another line.':'.')+'</p></li>'+
      '<li><strong>Choose an action</strong><p>Choose an order or task in My Overview. It opens in a tab without leaving the 3D view.</p></li>'+
      '<li><strong>Keep your place</strong><p>Switch tabs to continue where you left off. Use the minus button to minimize the panel.</p></li></ol>'+route:
      '<p>Accept your equipment invitation to see your order. If there is no invitation, ask your organization administrator to check your work email and equipment access.</p>'+route)+
      '<h3>Common questions</h3>'+
      (o?.access?topic('Where are my manuals?',can('documents')?'Use the arrow beside the manuals button in My Overview for shortcuts, or open the handover tab below. Select a chapter to read or open the parts list and search by station, name or code. Amber text marks assumptions. Downloads require a separate permission. “Not released” means a file is not available yet. Contact your project manager if you need it.':'Your current role cannot view documents for this equipment. Ask your organization administrator for document access.',manual,true):'')+
      topic('What do I need to do?', 'Select My Tasks to review work assigned to you. If the list is empty, no action is needed.',action('tasks','Check my tasks'))+
      topic('How do I use the PLC simulator?', 'Open PLC Monitor, select Start, review the simulated batch and choose automatic feed. Select Start automatic feed to begin. Use Pause to stop playback. The Guide at the bottom explains the controls. This simulator has no connection to live equipment.',action('plc','Open PLC Monitor'))+
      topic('Where are my account settings?', 'Select the account icon at the top right to see your current role, switch accounts or sign out. Choose My Setting to open your settings in a separate browser tab.')+
      topic('How do I return to My Overview?', 'On a small screen, tap My Overview above the tabs. If you minimized the workspace, select My Overview at the edge of the screen.',goHome)+'</div>'
  }
  if(id==='tasks'&&o?.access&&!items.find(i=>i.id==='tasks').pending)return context+'<div class="ch-done">'+icon('check',25)+'<h3>No action needed</h3><p>You have no open tasks for this equipment.</p></div>'+
    (o?.access?'<h3>What would you like to do?</h3>'+action('orders',post?'Review my order':'Check order progress',true)+manual:'')+action('guide','How to use this workspace')
  if(!o?.access)return ''
  if(id==='orders')return context+'<h3 class="ch-number">'+esc(o.order_ref)+'</h3><p>'+(post?'After handover':'Before handover')+'</p><h3>Latest updates</h3><dl class="ch-data">'+
    ['CS01','CS02','CS03','CS04','CS05','CS06'].filter(k=>value(o,k)).map(k=>k==='CS04'&&eta?pair(value(o,k).startsWith('Committed')?'Confirmed delivery':'Estimated delivery',eta):pair(titles[k],value(o,k))).join('')+'</dl>'+
    (!o.updates?.length?'<p>Your project manager has not published an update for this order yet.</p>':'')+
    '<h3>Next steps</h3>'+manual+action('tasks','Check my tasks')+action('guide','How to use this workspace')
  if(id==='documents'&&can('documents')&&o.access.rights.includes(30))return context+'<div data-library>Checking document access…</div><h3>Issued equipment manuals</h3>'+['Operation manual','Maintenance & repair manual'].map(t=>'<div class="ch-file">'+icon('folder',19)+'<strong>'+esc(t)+'</strong><small>Not released</small></div>').join('')+
    '<p>Final procedures are not yet available for this equipment. Contact your project manager if you need a copy.</p>'+
    '<h3>Site acceptance &amp; handover</h3><dl class="ch-data">'+pair('Stage',post?'After handover':'Before handover')+
    pair('Site acceptance test (SAT) and signed handover',value(o,'CS06')||'Awaiting confirmation')+'</dl>'+
    (value(o,'CS05')?'<p>Delivery readiness · '+esc(value(o,'CS05'))+'</p>':'')+action('orders','View order details')+action('guide','How to use this workspace')
  if(id==='alerts'||id==='recent')return context+'<h3>Published updates</h3><dl class="ch-data">'+(o.updates||[]).map(x=>pair(titles[x.kind],x.display)).join('')+'</dl>'+(!o.updates?.length?'<p>No updates yet.</p>':'')+action('orders','View order details')
  return ''
}
