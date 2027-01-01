import matrix from '../server/staff-matrix.json' with {type:'json'}
import {$,api,icon,esc,notify,fragment} from './ui.js'
import {sections} from './workspace-data.js'

export function workspace({mobile,refresh,closeSide}){
  const dock=$('restore-pane'),pane=$('task-pane'),divider=$('task-pane-divider'),small=$('task-minimize'),avatar=$('account')
  let loggedIn=false,preferred=25,requested='closed'
  function resizeTasks(percent=preferred){
    const w=innerWidth
    const min=Math.min(25,Math.max(22,100*244/w))
    const max=Math.max(min,Math.min(51,100*(1-500/w)))
    preferred=Math.max(22,Math.min(51,percent))
    const width=Math.max(min,Math.min(max,preferred))
    $('exhibit').style.setProperty('--task-pane-width',width+'vw')
    divider.setAttribute('aria-valuenow',Math.round(width))
    divider.setAttribute('aria-valuemin',Math.round(min))
    divider.setAttribute('aria-valuemax',Math.round(max))
  }
  divider.onpointerdown=e=>{divider.setPointerCapture(e.pointerId);e.preventDefault()}
  divider.onpointermove=e=>{if(divider.hasPointerCapture(e.pointerId))resizeTasks(100*(1-e.clientX/innerWidth))}
  divider.ondblclick=()=>resizeTasks(25)
  divider.onkeydown=e=>{
   const n=Number(divider.getAttribute('aria-valuenow'))
   const val=({ArrowLeft:n+2,ArrowRight:n-2,Home:25,End:51})[e.key]
   if(val!=null){e.preventDefault();resizeTasks(val)}
  }
  addEventListener('resize',()=>resizeTasks())
  resizeTasks()
  const sideTools=['hmi','measure','quick-estimate','booking'].map(id=>$(id))
  function syncTasks(){
   const available=loggedIn&&!mobile.active&&sideTools.every(n=>n.hidden)
   const open=available&&requested==='open',mini=available&&requested==='mini'
   if(open===!pane.hidden&&mini===!dock.hidden)return
   pane.hidden=divider.hidden=!open
   dock.hidden=!mini
   document.body.classList.toggle('with-tasks',open)
   document.body.classList.toggle('with-dock',mini)
   refresh()
  }
  const watch=new MutationObserver(syncTasks)
  for(const el of sideTools)watch.observe(el,{attributes:true,attributeFilter:['hidden']})
  watch.observe(document.body,{attributes:true,attributeFilter:['class']})
  function setTasks(next){
   requested=next
   if(next==='open'){closeSide()}
   syncTasks()
  }
  small.onclick=()=>{setTasks('mini');dock.focus()}
  dock.onclick=()=>{setTasks('open');small.focus()}
  $('task-close').onclick=()=>{setTasks('closed');avatar.focus()}
  const list=$('workspace-list'),portal=$('workspace-portal')
  let data=null,section=fragment.get('section')||'',scope=fragment.get('scope')||'',version='',turn=0,kind='',busy=false
  const title=o=>[o.organization,o.site,o.order_ref,o.equipment,o.audience].join(' · ')
  const people=$('people'),fullBtn=$('people-full')
  let draft=null
  function full(on){
    document.body.classList.toggle('staff-full',on)
    for(const el of document.querySelectorAll('header,main,footer'))el.inert=on
    people.contentWindow?.postMessage({full:on},location.origin)
  }
  fullBtn.onclick=()=>full(false)
  function staffView(on){
    if(!on&&document.body.classList.contains('staff-full'))full(false)
    pane.classList.toggle('people',on)
    $('pane-title').textContent=on?'Staff & Roles':'My Overview'
    people.hidden=fullBtn.hidden=!on
    if(!on){people.removeAttribute('src');return}
    if(!people.hasAttribute('src'))people.src='/staff.html'
  }
  addEventListener('message',e=>{
    if(e.origin!==location.origin||e.source!==people.contentWindow||people.hidden||!data)return
    if(e.data==='ready'){
      if(draft)people.contentWindow.postMessage({draft},location.origin)
      draft=null
    }else if(e.data==='overview'){section='';render()}
    else if(e.data==='minimize'){full(false);small.click()}
    else if(e.data==='expand'||e.data==='shrink')full(e.data==='expand')
  })
  function render(){
    const {platform,orders,order,staff}=data
    const admin=platform?.role==='M01'
    $('workspace-tag').textContent=admin?'M01 · Active':staff?(platform?.role||'Staff'):'Customer'
    $('pane-sub').textContent=admin?'Manufacturer Administrator':platform?matrix.roles[Number(platform.role.slice(1))-1]:staff?'Microsoft · '+order.roles.join(' · '):'Customer workspace'
    const items=sections(data)
    const current=items.find(x=>x.id===section)
    if(current?.id!=='staff')draft=null
    staffView(current?.id==='staff')
    if(!people.hidden){
      $('pane-sub').textContent+=admin?' · MS08 included':' · MS08 delegated'
      list.replaceChildren()
      return
    }
    const link=new URL('/portal.html',location.origin)
    if(staff)link.search='?staff'
    link.hash=new URLSearchParams({scope,section:current?.id||''})
    portal.href=link.href
    portal.innerHTML=(staff?'Open Staff Portal':'Open Customer Portal')+icon('arrow',16)
    if(current){
      list.innerHTML='<button id="workspace-back">'+icon('left',16)+'My Overview</button><h3>'+esc(current.title)+'</h3>'+
        current.lines.map(x=>'<p class="ws-line">'+esc(x)+'</p>').join('')+
        (current.guide.length?'<h4>Role guide</h4><ul>'+current.guide.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'')
    }else{
      section=''
      const picker=orders.length>1?'<label class="ws-scope">'+icon('location',17)+'<select aria-label="Order and equipment" id="workspace-scope">'+
        orders.map(o=>'<option value="'+esc(o.id)+'" '+(o.id===scope?'selected':'')+'>'+esc(title(o))+'</option>').join('')+'</select></label>':
        '<div class="ws-scope">'+icon(order?'location':'box',17)+'<span title="'+esc(order?title(order):'')+'">'+
        (order?esc(order.site+' · '+order.equipment+' · '+order.order_ref):staff?'No orders assigned':'No equipment assigned')+'</span></div>'
      const action=(item,compact)=>'<button data-area="'+item.id+'">'+icon(item.icon,20)+
        (compact?item.title:'<span>'+item.title+'<small>'+item.caption+'</small></span>'+icon('next',16))+'</button>'
      list.innerHTML=picker+'<div class="ws-daily">'+items.slice(0,3).map(x=>action(x,true)).join('')+'</div>'+
        '<div class="ws-menu">'+items.slice(3).map(x=>action(x,false)).join('')+'</div>'
    }
  }
  list.onclick=e=>{
    const button=e.target.closest('button')
    if(!button||!data)return
    const last=section
    section=button.dataset.area||''
    render()
    const focus=$('workspace-back')||list.querySelector('[data-area="'+last+'"]')
    focus?.focus({preventScroll:true})
    $('workspace-body').scrollTop=0
  }
  pane.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||e.target.matches('select')||!data)return
    e.preventDefault()
    if(section==='staff'){section='';render()}
    else if(section)$('workspace-back').click()
    else small.click()
  })
  function clear(reset=true){
    if(reset)draft=null
    else if(!people.hidden)draft=people.contentWindow?.staffDraft?.()||null
    staffView(false)
    ++turn
    busy=loggedIn=false
    version=''
    data=null
    list.replaceChildren()
    portal.removeAttribute('href')
    portal.replaceChildren()
    $('pane-sub').textContent=$('workspace-tag').textContent=''
    if(reset){section=scope=kind='';requested='closed'}
    syncTasks()
  }
  async function load(staff,selection=scope){
    const id=++turn
    busy=true
    try{
      const result=await api(staff?'portal-orders':'portal-customer')
      if(id!==turn)return
      const order=result.orders.find(o=>o.id===selection)||result.orders[0]
      const detail=staff&&order?await api('portal-overview',{scope:order.id}):null
      if(id!==turn)return
      const next={...result,staff,order,detail}
      const key=JSON.stringify(next)
      if(key!==version||!portal.hasAttribute('href')){
        if(scope&&scope!==order?.id)section=''
        scope=order?.id||''
        data=next
        version=key
        render()
      }
      if(!kind)requested='open'
      kind=staff?'staff':'customer'
      loggedIn=true
      syncTasks()
      return true
    }catch(e){
      if(id!==turn)return
      clear()
      throw e
    }finally{if(id===turn)busy=false}
  }
  list.onchange=e=>{
    if(e.target.id!=='workspace-scope')return
    const target=e.target.value
    list.inert=true
    portal.removeAttribute('href')
    load(data.staff,target).finally(()=>{list.inert=false}).catch(()=>notify('Access changed. Reopen your account.'))
  }
  return {clear,load,open:()=>setTasks('open'),get staff(){return kind==='staff'},get active(){return !!kind},get busy(){return busy}}
}
