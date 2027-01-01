import {esc,icon} from './ui.js'
import {titles} from './workspace-data.js'

const row=(label,value)=>value?'<div><dt>'+esc(label)+'</dt><dd>'+esc(value)+'</dd></div>':''
const jump=(id,label,i)=>'<button class="work-jump" data-jump="'+id+'">'+icon(i,17)+esc(label)+icon('next',15)+'</button>'
const lines=values=>'<ul class="work-lines">'+values.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>'
const states={tasks:'All caught up',alerts:'No new notifications',recent:'No recent activity',reviews:'No reviews pending',history:'No changes yet'}
const empty=(item,text)=>'<div class="work-empty">'+icon(item.icon,26)+'<h3>'+esc(states[item.id]||item.title)+'</h3><p>'+esc(text)+'</p></div>'
export function contents(item,data,items){
  const {order:o,staff,detail,platform}=data
  const {id,guide}=item
  const customer=!staff
  const can=key=>items.some(x=>x.id===key)
  const related=(key,title)=>can(key)?jump(key,title,items.find(x=>x.id===key).icon):''
  const stage=customer&&o?(o.phase==='pre'?'Before handover':'After handover'):''
  const record=o?'<div class="order-id">'+icon('box',25)+'<div><strong>'+esc(o.equipment)+'</strong><p>'+esc(o.organization)+'</p></div></div>'+
    '<dl class="work-data">'+row('Order',o.order_ref)+row('Site',o.site)+row('Scope',o.audience)+row('Stage',stage)+
    row(o.committed?'Committed delivery':'Estimated delivery',o.planned)+row('My roles',(o.roles||o.access?.roles)?.join(' · '))+'</dl>':''
  const notes=guide?.length?'<details class="work-guide"><summary>Role guide</summary>'+lines(guide)+'</details>':''
  const updates=customer?(o?.updates||[]).map(x=>[titles[x.kind],x.display]):
    (detail?.cards||[]).map(x=>[titles[x.kind],x.visible&&!x.hidden?x.visible.display:'Not published'])
  const timeline=updates.length?'<h3>Delivery updates</h3><dl class="work-data">'+updates.map(([k,v])=>row(k,v)).join('')+'</dl>':''
  const unassigned=staff?'No orders assigned':'No equipment assigned'
  let body='',settings=''
  if(id==='account'){
    if(customer)settings='Customer access settings'
    body='<dl class="work-data">'+row('Sign-in',staff?'Microsoft 365':'Personal passkey')+row('Work email',platform?.email)+
      row('Role',platform?.role||o?.access?.roles?.join(' · ')||o?.roles?.join(' · '))+row('Access until',platform?.until)+
      row('Staff administration',platform?.role==='M01'?'MS08 included':platform?.delegate?'Delegated':'')+'</dl><div data-profile></div>'
  }else if(id==='organization'){
    body=record+'<h3>Members</h3><div data-directory></div>'
    settings='Manage members & permissions'
  }else if(id==='staff'){
    return ''
  }else if(id==='activation'){
    body=(o?record:'')+(detail?.activation?.length?lines(item.lines):'<div class="work-note">'+icon('lock',18)+'<span>No approved recipients for you. Only a designated issuer can release an initial password.</span></div>')+
      notes+related('orders','Check order & equipment')+related('staff','Review staff assignments')
    if(detail?.activation?.length)settings='Initial password setup'
  }else if(['equipment','orders','customers','delivery'].includes(id)){
    if(o){
      body=record+(id==='delivery'||id==='orders'&&customer?timeline:'')+
        (o.invitation?lines(item.lines):'')+notes
      if(id==='equipment')body+=jump('plc','PLC Monitor · Simulation','plc')+related('orders','Orders & delivery')
      if(id==='orders')body+=related('delivery','Project delivery')+related('equipment','View equipment')
      if(id==='customers')body+=related('orders','Orders & equipment')
      if(id==='delivery'&&detail?.cards?.some(c=>c.options.length))settings='Edit delivery updates'
      if(o.invitation)settings='Review equipment invitation'
    }else body=empty(item,unassigned+'.')+notes+related('staff','Review staff assignments')
  }else if(['tasks','recent','alerts','reviews','history'].includes(id)&&!(!staff&&id==='history')){
    body=(item.lines.length===1&&item.lines[0].startsWith('No ')?empty(item,item.lines[0]):lines(item.lines))+notes
    if(id==='tasks'){
      if(detail?.activation?.length)body+=related('activation','Equipment accounts')
      if(detail?.cards?.some(c=>c.options.some(a=>['submit','verify','approve','publish'].includes(a))))body+=related('reviews','Review pending actions')
      if(platform?.role==='M01')body+=related('staff','Staff & Roles')+related('activation','Equipment Accounts')
      else if(o)body+=related('orders','Open order')
    }
    if(id==='reviews'&&item.lines.some(x=>!x.startsWith('No ')))settings='Review & sign off'
  }else body=lines(item.lines)+notes
  if(settings){
    const href='/portal.html'+(staff?'?staff':'')+'#'+new URLSearchParams({scope:o?.id||'',section:id})
    body+='<a class="button work-settings" data-settings href="'+esc(href)+'">'+esc(settings)+icon('arrow',16)+'</a>'
  }
  return body
}
