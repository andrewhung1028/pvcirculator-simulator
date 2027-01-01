import {customerSummary,contents} from './workspace-content.js'
import matrix from '../server/staff-matrix.json' with {type:'json'}
import {$,api,icon,esc,notify,fragment} from './ui.js'
import {sections} from './workspace-data.js'

export function workspace({mobile,refresh,closeSide,profile}){
  const dock=$('restore-pane'),pane=$('task-pane'),divider=$('task-pane-divider'),small=$('task-minimize'),avatar=$('account')
  let loggedIn=false,preferred=25,requested='closed'
  function resizeTasks(percent=preferred){
    const w=innerWidth
    const min=Math.min(25,Math.max(22,100*244/w))
    const two=document.body.classList.contains('ws-tool')
    const three=two&&document.body.classList.contains('ws-plc')
    const cap=three?(w<1191?25:29):two?36:document.body.classList.contains('ws-plc')?35:51
    const max=Math.max(min,Math.min(cap,100*(1-500/w)))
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
  const body=document.body,stage=$('exhibit'),hmi=$('hmi'),list=$('workspace-list')
  const staffPane=$('staff-panel'),people=$('people'),tabs=$('work-tabs')
  const other=['measure','quick-estimate','booking'].map($)
  const zone=document.createElement('section')
  zone.id='work-zone'
  zone.hidden=true
  zone.setAttribute('aria-label','Open workspace tools')
  stage.insertBefore(zone,pane)
  zone.innerHTML='<div class="tabbar"><button aria-label="Scroll tabs left" data-scroll="-1">'+icon('prev',15)+'</button><div id="work-strip" role="tablist" aria-label="Functions"></div><button aria-label="Scroll tabs right" data-scroll="1">'+icon('next',15)+'</button><button data-hide title="Minimize tools" aria-label="Minimize tools">'+icon('minus',17)+'</button></div><div id="work-panels"></div>'
  const panels=$('work-panels'),strip=$('work-strip')
  panels.append(staffPane)
  let data=null,items=[],scope=fragment.get('scope')||'',kind='',version='',turn=0,busy=false
  let opened=[],current='',face='overview',draft=null,wide=false,hiddenZone=false
  let incoming=fragment.get('section')
  const item=id=>items.find(x=>x.id===id)
  const narrow=()=>innerWidth<950
  const panel=id=>id==='staff'?staffPane:$('work-'+id)
  function alignTabs(){
    const active=strip.querySelector('[aria-selected=true]')?.parentElement
    if(!active||zone.hidden)return
    const x=active.getBoundingClientRect(),r=strip.getBoundingClientRect()
    if(x.left<r.left)strip.scrollLeft-=r.left-x.left
    else if(x.right>r.right)strip.scrollLeft+=x.right-r.right
  }
  function arrows(){
    const total=Array.from(strip.children).reduce((w,node)=>w+node.offsetWidth,0)
    const overflow=total>strip.parentElement.clientWidth-32
    for(const b of zone.querySelectorAll('[data-scroll]')){
      b.hidden=!overflow
      b.disabled=b.dataset.scroll==='1'?strip.scrollLeft+strip.clientWidth>=strip.scrollWidth-1:strip.scrollLeft<=1
    }
  }
  strip.onscroll=arrows
  new ResizeObserver(()=>{arrows();alignTabs()}).observe(strip)
  function layout(){
    const available=loggedIn&&!mobile.active&&other.every(el=>el.hidden)
    const open=available&&requested==='open',mini=available&&requested==='mini'
    const plc=!hmi.hidden,tool=!!current&&!hiddenZone
    if((face==='plc'&&!plc)||(face==='work'&&!tool))face=tool?'work':'overview'
    const compact=narrow()
    pane.hidden=!open||compact&&face!=='overview'
    zone.hidden=!open||!tool||compact&&face!=='work'
    dock.hidden=!mini
    divider.hidden=!open||compact
    const showPlc=open&&plc&&(!compact||face==='plc')
    const stretch=open&&!zone.hidden&&wide&&!compact&&!plc
    const states={'with-tasks':open,'with-dock':mini,'ws-plc':showPlc,'ws-tool':!zone.hidden,'ws-wide':stretch,'ws-tabs':open&&compact&&(plc||tool)}
    for(const [key,on] of Object.entries(states))body.classList.toggle(key,!!on)
    tabs.hidden=!states['ws-tabs']
    if(!tabs.hidden){
      const buttons=[['overview','My Overview'],...(tool?[['work',item(current)?.title]]:[]),...(plc?[['plc','PLC Monitor']]:[])]
      const html=buttons.map(([id,name])=>'<button data-face="'+id+'" aria-pressed="'+(face===id)+'">'+esc(name)+'</button>').join('')
      if(tabs.innerHTML!==html)tabs.innerHTML=html
    }
    if(!zone.hidden)arrows()
    if(people.hasAttribute('src')||people.hasAttribute('srcdoc'))people.contentWindow?.postMessage({full:stretch,allowWide:!compact&&!plc},location.origin)
    if(open&&compact)stage.dataset.face=face
    else delete stage.dataset.face
    const summary=[open,mini,plc,tool,stretch,compact,face].join('/')
    if(stage.dataset.work!==summary){stage.dataset.work=summary;resizeTasks();refresh()}
  }
  tabs.onclick=e=>{const target=e.target.closest('[data-face]');if(target){face=target.dataset.face;layout()}}
  let wasOpen=!hmi.hidden,wasFace='overview'
  const observe=new MutationObserver(()=>{
    if(wasOpen!==!hmi.hidden){
      wasOpen=!hmi.hidden
      if(wasOpen){wasFace=face;face='plc';wide=false}
      else if(face==='plc')face=wasFace
    }
    layout()
  })
  for(const el of [...other,hmi])observe.observe(el,{attributes:true,attributeFilter:['hidden']})
  observe.observe(body,{attributes:true,attributeFilter:['class']})
  addEventListener('resize',layout)
  function setTasks(next){
    requested=next
    if(next==='open'&&other.some(el=>!el.hidden))closeSide()
    if(next==='open')face=current&&!hiddenZone?'work':'overview'
    layout()
  }
  small.onclick=()=>{setTasks('mini');dock.focus()}
  dock.onclick=()=>setTasks('open')
  $('task-close').onclick=()=>{setTasks('closed');avatar.focus()}
  function menu(){
    const {platform,orders,order:o,staff}=data
    const role=platform?.role||o?.roles?.[0]
    const name=staff?(role?matrix.roles[Number(role.slice(1))-1]:'Microsoft staff'):(o?.access?.roles?.includes('OWN')?'Organization Owner':'Customer')
    $('pane-sub').textContent=staff?'Staff workspace':'Customer workspace'
    const label=o?[o.organization,o.site,o.order_ref,o.equipment,o.audience].join(' · '):''
    const region=o?'<strong>'+esc(o.organization)+'</strong><small>'+esc(o.equipment+' · '+o.order_ref)+'</small>':
      '<strong>'+(platform?.role==='M01'?'Platform administration':staff?'No orders assigned':'No equipment assigned')+'</strong>'+
      (platform?.role==='M01'?'<small>No orders assigned</small>':'')
    const picker='<div class="ws-scope" title="'+esc(label)+'">'+icon(o?'box':'shield',20)+'<div>'+region+'</div>'+
      (orders.length>1?icon('down',16)+'<select aria-label="Order and equipment" id="workspace-scope">'+orders.map(x=>'<option value="'+esc(x.id)+'" '+(scope===x.id?'selected':'')+'>'+esc([x.organization,x.site,x.order_ref,x.equipment,x.audience].join(' · '))+'</option>').join('')+'</select>':'')+'</div>'
    const action=(x,compact)=>'<button data-area="'+x.id+'" aria-pressed="false" title="'+esc(x.caption||x.title)+'">'+icon(x.icon,compact?19:18)+
      (compact?esc(x.title):'<span>'+esc(x.title)+'<small>'+esc(x.caption)+'</small></span>'+icon('prev',15))+'</button>'
    const lead=!staff&&o?.access?customerSummary(o,!!item('documents')):''
    const more=items.slice(3).filter(x=>x.id!=='account'&&(!lead||!['orders','documents'].includes(x.id)))
    list.innerHTML=picker+lead+'<div class="ws-daily">'+items.slice(0,3).map(x=>action(x,true)).join('')+'</div><div class="ws-menu">'+
      more.map(x=>action(x,false)).join('')+'</div>'
    $('ws-user').innerHTML='<button data-area="account" aria-label="My Account">'+icon('account',24)+'<span><strong>My Account</strong><small>'+esc(name)+'</small></span><b id="workspace-tag">'+esc(staff?(role?role+' · Active':'Staff'):'Customer')+'</b>'+icon('prev',14)+'</button>'
  }
  function paint(){
    for(const button of pane.querySelectorAll('[data-area]')){
      const id=button.dataset.area
      button.classList.toggle('in-use',opened.includes(id))
      button.setAttribute('aria-pressed',String(id===current&&!hiddenZone))
    }
    strip.innerHTML=opened.map(id=>{
      const x=item(id)
      return '<div class="work-tab"><button role="tab" aria-selected="'+(id===current)+'" aria-controls="'+panel(id).id+'" tabindex="'+(id===current?0:-1)+'" data-switch="'+id+'">'+icon(x.icon,16)+esc(x.title)+'</button><button data-dismiss="'+id+'" aria-label="Close '+esc(x.title)+'">'+icon('close',14)+'</button></div>'
    }).join('')
    for(const el of panels.children)el.hidden=el!==panel(current)
    layout()
    arrows()
    alignTabs()
  }
  function fill(id){
    if(id==='staff'){
      if(!people.hasAttribute('src'))people.src='/staff.html'
      return
    }
    const x=item(id)
    let el=panel(id)
    if(!el){
      el=document.createElement('section')
      el.id='work-'+id
      el.setAttribute('role','tabpanel')
      el.setAttribute('aria-label',x.title)
      el.className='work-panel'
      panels.append(el)
    }
    const scroll=el.querySelector('.work-body')?.scrollTop||0
    const expanded=el.querySelector('details')?.open
    el.innerHTML='<div class="work-head">'+icon(x.icon,20)+'<h2>'+esc(x.title)+'</h2></div><div class="work-body">'+contents(x,data,items)+'</div>'
    el.querySelector('.work-body').scrollTop=scroll
    if(expanded&&el.querySelector('details'))el.querySelector('details').open=true
    if(id==='account')profile(el.querySelector('[data-profile]'),data.user,data.staff)
    if(id==='organization'){
      const place=el.querySelector('[data-directory]')
      place.textContent='Checking members…'
      api('portal-team',{scope}).then(info=>{
        if(place.isConnected)place.innerHTML='<ul class="work-lines">'+info.members.map(m=>'<li><strong>'+esc(m.email)+'</strong><br>'+esc([m.owner?'Owner':m.admin?'Administrator':'Member',m.status].join(' · '))+'</li>').join('')+'</ul>'
      }).catch(()=>{place.textContent='Member list unavailable. Check your access.'})
    }
  }
  function open(id){
    if(id==='plc'){if(hmi.hidden)$('plc-toggle').click();face='plc';layout();return}
    if(!data||!item(id))return
    if(!opened.includes(id)){opened.push(id);fill(id)}
    else if(id==='organization'||id==='account')fill(id)
    if(current!==id)wide=false
    current=id
    hiddenZone=false
    setTasks('open')
    paint()
  }
  function drop(id){
    const i=opened.indexOf(id)
    if(i<0)return
    opened.splice(i,1)
    if(id==='staff'){people.removeAttribute('src');people.removeAttribute('srcdoc');draft=null}
    else panel(id)?.remove()
    if(current===id){wide=false;current=opened[i]||opened[i-1]||'';face=current?'work':'overview'}
    if(!item(id))return
    paint()
    const next=current?strip.querySelector('[aria-selected=true]'):pane.querySelector('[data-area="'+id+'"]')
    next?.focus({preventScroll:true})
  }
  function minimize(){hiddenZone=true;wide=false;face='overview';paint()}
  pane.onclick=e=>{const b=e.target.closest('[data-area]');if(b)open(b.dataset.area)}
  zone.onclick=e=>{
    const b=e.target.closest('button')
    if(!b)return
    if(b.dataset.switch){open(b.dataset.switch);strip.querySelector('[aria-selected=true]').focus({preventScroll:true})}
    if(b.dataset.dismiss)drop(b.dataset.dismiss)
    if(b.dataset.jump)open(b.dataset.jump)
    if(b.hasAttribute('data-hide'))minimize()
    if(b.dataset.scroll)strip.scrollBy({left:Number(b.dataset.scroll)*strip.clientWidth*.72})
  }
  strip.onkeydown=e=>{
    if(!e.target.matches('[role=tab]'))return
    const index=opened.indexOf(current),n=opened.length
    const i={ArrowLeft:(index+n-1)%n,ArrowRight:(index+1)%n,Home:0,End:n-1}[e.key]
    if(i!==undefined){e.preventDefault();open(opened[i]);strip.querySelector('[aria-selected=true]').focus()}
    if(e.key==='Delete')drop(current)
  }
  for(const el of [zone,pane])el.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||e.target.matches('input,select,textarea'))return
    e.preventDefault();e.stopPropagation()
    if(current&&!hiddenZone)minimize()
    else small.click()
  })
  addEventListener('message',e=>{
    if(e.origin!==location.origin||e.source!==people.contentWindow||!data||!opened.includes('staff'))return
    if(e.data==='ready'){
      if(draft)people.contentWindow.postMessage({draft},location.origin)
      draft=null;layout()
    }else if(current==='staff'){
      if(e.data==='overview'||e.data==='minimize')minimize()
      if(e.data==='expand'||e.data==='shrink'){
        wide=e.data==='expand'
        if(wide&&!hmi.hidden)wide=false
        layout()
      }
    }
  })
  function clear(reset=true){
    if(!reset&&opened.includes('staff'))draft=people.contentWindow?.staffDraft?.()||draft
    if(reset){draft=null;current=scope=kind='';opened=[];wide=hiddenZone=false;requested='closed'}
    ++turn
    busy=loggedIn=false
    data=null;items=[];version=''
    for(const el of [list,$('ws-user'),tabs,strip])el.replaceChildren()
    people.removeAttribute('src');people.removeAttribute('srcdoc')
    panels.replaceChildren(staffPane)
    $('pane-sub').textContent=''
    layout()
  }
  async function load(staff,selection=scope,user=data?.user){
    if(!staff&&!user)user={}
    const id=++turn
    busy=true
    try{
      const result=await api(staff?'portal-orders':'portal-customer')
      if(id!==turn)return
      const order=result.orders.find(o=>o.id===selection)||result.orders[0]
      const detail=staff&&order?await api('portal-overview',{scope:order.id}):null
      if(id!==turn)return
      const next={...result,staff,order,detail,user:staff?null:user}
      const key=JSON.stringify(next)
      loggedIn=true
      if(!kind)requested='open'
      kind=staff?'staff':'customer'
      if(key!==version){
        scope=order?.id||''
        data=next;version=key;items=sections(next)
        for(const old of [...opened])if(!item(old))drop(old)
        menu()
        for(const id of opened)fill(id)
        paint()
        if(incoming){const target=incoming;incoming='';open(target)}
      }
      layout()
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
    list.inert=zone.inert=true
    load(data.staff,target).finally(()=>{list.inert=zone.inert=false}).catch(()=>notify('Access changed. Reopen your account.'))
  }
  return {clear,load,open,back:minimize,get staff(){return kind==='staff'},get active(){return !!kind},get busy(){return busy}}
}
